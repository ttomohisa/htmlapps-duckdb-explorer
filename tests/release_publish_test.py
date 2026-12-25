import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from urllib.error import HTTPError
from urllib.parse import urlsplit
from unittest.mock import Mock


spec = importlib.util.spec_from_file_location("release", Path(__file__).resolve().parents[1] / "scripts/publish-release.py")
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
SHA, OTHER, TAG = "a" * 40, "b" * 40, "v1.1.1"


def http_error(code):
    return HTTPError("https://example.invalid", code, "", {}, None)


class Fake(r.GitHub):
    def __init__(self):
        self.target, self.entry, self.writes = None, None, []
        self.delayed, self.collision = 0, None

    def wait_ref(self, tag, sha, sleep=None):
        super().wait_ref(tag, sha, lambda _: None)

    def call(self, route, method="GET", data=None, upload=False):
        if method == "GET":
            if route.startswith("git/ref/"):
                if not self.target or self.delayed:
                    if self.target:
                        self.delayed -= 1
                    raise http_error(404)
                return {"ref": "refs/tags/" + TAG, "object": {"type": "commit", "sha": self.target}}
            if route.startswith("releases?"):
                return [copy.deepcopy(self.entry)] if self.entry else []
            if route == "releases/12":
                return copy.deepcopy(self.entry)
        self.writes.append((method, route))
        if route == "git/refs":
            self.target = self.collision or data["sha"]
            if self.collision:
                raise http_error(422)
        elif route == "releases":
            self.entry = {"id": 12, **data, "assets": []}
            return copy.deepcopy(self.entry)
        elif upload and route.startswith("releases/12/assets?name="):
            asset = {"name": route.split("name=")[1], "digest": r.digest(data), "state": "uploaded"}
            self.entry["assets"].append(asset)
            return asset
        elif route == "releases/12" and method == "PATCH":
            self.entry.update(data)
            return copy.deepcopy(self.entry)
        else:
            raise AssertionError((method, route))


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.dest, self.build = self.root / "release", self.root / "dist"
        self.build.mkdir()
        (self.build / "index.html").write_bytes(b"normal\x00")
        (self.build / "index.self-extract.html").write_bytes(b"packed\xff")
        (self.build / "dependency-manifest.json").write_text('{"app":{"version":"1.1.1"}}')
        self.files = r.stage(self.build, self.dest, "1.1.1")
        self.api = Fake()

    def publish(self):
        r.publish(self.api, SHA, TAG, self.files, "Notes", self.dest)

    def test_new_release_matches_existing_three_file_contract(self):
        self.publish()
        self.assertEqual(self.api.target, SHA)
        self.assertFalse(self.api.entry["draft"])
        self.assertEqual(self.files.keys(), {"DuckDB-Explorer-v1.1.1.html",
                          "DuckDB-Explorer-v1.1.1-self-extract.html", "SHA256SUMS.txt"})
        self.assertEqual([name for name in (self.dest / "SHA256SUMS.txt").read_text().splitlines()],
                         [h[7:] + "  " + n for n, h in self.files.items() if n.endswith(".html")])

    def test_idempotent_already_published(self):
        self.publish()
        self.api.writes.clear()
        self.publish()
        self.assertFalse(self.api.writes)

    def test_wait_for_read_after_tag_creation(self):
        self.api.delayed = 3
        self.publish()
        self.assertEqual(self.api.writes.count(("POST", "git/refs")), 1)
        self.assertFalse(self.api.entry["draft"])

    def test_tag_never_visible_does_not_create_release_or_repeat_post(self):
        self.api.delayed = 100
        with self.assertRaisesRegex(ValueError, "not yet visible"):
            self.publish()
        self.assertEqual(self.api.writes, [("POST", "git/refs")])

    def test_tag_collision_rechecks_without_overwriting(self):
        self.api.collision = OTHER
        with self.assertRaisesRegex(ValueError, "points elsewhere"):
            self.publish()
        self.assertEqual(self.api.writes, [("POST", "git/refs")])

    def test_preexisting_valid_tag(self):
        self.api.target = SHA
        self.publish()
        self.assertNotIn(("POST", "git/refs"), self.api.writes)

    def test_foreign_tag_refused_even_on_published_release(self):
        self.publish()
        self.api.target, self.api.writes = OTHER, []
        with self.assertRaisesRegex(ValueError, "points elsewhere"):
            self.publish()
        self.assertFalse(self.api.writes)

    def test_resume_partial_draft_without_touching_existing_assets(self):
        self.publish()
        self.api.entry["draft"] = True
        kept = self.api.entry["assets"].pop()
        self.api.entry["assets"] = [kept]
        self.api.writes.clear()
        self.publish()
        self.assertFalse(self.api.entry["draft"])
        self.assertEqual(len(self.api.writes), 3)
        self.assertNotIn(("POST", "releases/12/assets?name=" + kept["name"]), self.api.writes)

    def test_reject_foreign_draft_corrupt_missing_or_unexpected_asset(self):
        self.publish()
        published = copy.deepcopy(self.api.entry)
        for case in ["foreign", "digest", "published-missing", "duplicate", "extra", "state", "no-tag"]:
            with self.subTest(case):
                self.api.entry = a = copy.deepcopy(published)
                self.api.target, self.api.writes = SHA, []
                if case == "foreign":
                    a.update(draft=True, target_commitish=OTHER)
                elif case == "digest":
                    a.update(draft=True)
                    a["assets"][0]["digest"] = "sha256:bad"
                elif case == "published-missing":
                    a["assets"].pop()
                elif case == "duplicate":
                    a["assets"].append(a["assets"][0])
                elif case == "extra":
                    a["assets"][0]["name"] += ".other"
                elif case == "state":
                    a["assets"][0]["state"] = "open"
                elif case == "no-tag":
                    self.api.target = None
                with self.assertRaises(ValueError):
                    self.publish()
                self.assertFalse(self.api.writes)

    def test_fresh_rebuild_cannot_replace_an_existing_release_on_pages(self):
        self.publish()
        self.api.writes.clear()
        self.assertTrue(r.protect_pages(self.api, TAG, SHA, self.files, True))
        different = dict(self.files)
        different["SHA256SUMS.txt"] = "sha256:changed"
        with self.assertRaisesRegex(ValueError, "differs"):
            r.protect_pages(self.api, TAG, SHA, different, False)
        self.assertFalse(self.api.writes)
        with self.assertRaisesRegex(ValueError, "another commit"):
            r.protect_pages(self.api, TAG, OTHER, self.files, True)
        self.assertFalse(r.protect_pages(self.api, TAG, OTHER, self.files, False))  # docs-only push
        self.api.entry = None  # hidden draft and propagation lag must both fail closed
        with self.assertRaisesRegex(ValueError, "no visible published"):
            r.protect_pages(self.api, TAG, SHA, self.files, False)
        self.api.target = None
        self.assertTrue(r.protect_pages(self.api, TAG, SHA, self.files, False))  # initial deployment

        self.assertFalse(self.api.writes)

    def test_transient_tag_read_errors_retry_but_permission_failure_does_not(self):
        self.api.ref = Mock(side_effect=[http_error(503), http_error(429), SHA])
        self.api.wait_ref(TAG, SHA)
        self.assertEqual(self.api.ref.call_count, 3)
        self.api.ref = Mock(side_effect=http_error(403))
        with self.assertRaises(HTTPError):
            self.api.wait_ref(TAG, SHA)
        self.assertEqual(self.api.ref.call_count, 1)

    def test_reject_wrong_staged_version_or_empty_file(self):
        with self.assertRaisesRegex(ValueError, "version"):
            r.stage(self.build, self.dest, "1.9.0")
        (self.build / "index.html").write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "Empty"):
            r.stage(self.build, self.dest, "1.1.1")

    def test_version_gate_and_notes(self):
        log = "## 1.1.10\nWrong\n## [1.1.1] - 2026-12-24\nrelevant\n## 1.1.0\nearlier\n"
        self.assertEqual(r.plan("1.1.0", "1.1.1", log), "relevant")
        self.assertIsNone(r.plan("1.1.1", "1.1.1", log))
        for a,b in [("1.1.1","1.1.0"),("1.1.0","1.1.01"),("1.1.0","2.0.0")]:
            with self.assertRaises(ValueError):
                r.plan(a,b,log)

    def test_pages_retry_until_both_match_not_only_http_200(self):
        attempts = []
        def read(url):
            attempts.append(url)
            if "attempt=0" in url:
                raise http_error(404)
            if "attempt=1" in url:
                return b"old deployment"
            return (self.build / Path(urlsplit(url).path).name).read_bytes()
        r.verify_pages("https://example.invalid/site/", SHA, self.build, read, lambda _: None)
        self.assertEqual(len(attempts), 4)
        with self.assertRaisesRegex(ValueError, "do not match"):
            r.verify_pages("https://example.invalid/", SHA, self.build, lambda _: b"bad", lambda _: None)

    def test_read_failures_are_not_absence(self):
        self.api.call = Mock(side_effect=http_error(403))
        with self.assertRaises(HTTPError):
            self.api.ref(TAG)
        with self.assertRaises(HTTPError):
            self.api.release(TAG)


if __name__ == "__main__":
    unittest.main(verbosity=2)
