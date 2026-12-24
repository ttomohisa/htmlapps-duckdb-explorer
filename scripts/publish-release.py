"""Publish the already deployed Pages build. No dependencies beyond Python 3."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return "sha256:" + hashlib.sha256(data).hexdigest()


def version_tuple(value):
    require(re.fullmatch(r"(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}", value), "Invalid release version")
    return tuple(map(int, value.split(".")))


def plan(before, current, changelog):
    old, new = version_tuple(before), version_tuple(current)
    require(new >= old, "Version must not go backwards")
    if new == old:
        return None
    match = re.search(r"^##[ \t]+\[?" + re.escape(current) +
                      r"\]?(?=[ \t\r\n]|$)[^\n]*\n(.*?)(?=^##[ \t]+|\Z)", changelog, re.M | re.S)
    require(match and match[1].strip(), "Missing release notes for " + current)
    return match[1].strip()


def stage(build, destination, version):
    version_tuple(version)
    prefix = f"DuckDB-Explorer-v{version}"
    require(json.loads((build / "dependency-manifest.json").read_text(encoding="utf-8-sig"))["app"]["version"] == version,
            "Unexpected artifact version")
    destination.mkdir(parents=True, exist_ok=True)
    files = {}
    for src, dest in [("index.html", prefix + ".html"), ("index.self-extract.html", prefix + "-self-extract.html")]:
        require((build / src).stat().st_size > 0, "Empty " + src)
        shutil.copyfile(build / src, destination / dest)
        files[dest] = digest((destination / dest).read_bytes())
    (destination / "SHA256SUMS.txt").write_bytes("".join(
        f"{sha.removeprefix('sha256:')}  {name}\n" for name, sha in files.items()).encode())
    return files | {"SHA256SUMS.txt": digest((destination / "SHA256SUMS.txt").read_bytes())}


def verify_pages(base, sha, build, read, sleep=time.sleep):
    require(base.startswith("https://"), "Expected HTTPS Pages URL")
    # No GitHub token goes to the Pages origin. Poll CDN propagation for both variants.
    expected = {name: digest((build / name).read_bytes()) for name in ("index.html", "index.self-extract.html")}
    for attempt in range(15):
        try:
            if all(digest(read(f"{base.rstrip('/')}/{name}?build={sha}&attempt={attempt}")) == h for name, h in expected.items()):
                return
        except (URLError, TimeoutError, OSError):
            pass
        if attempt != 14:
            sleep(4)
    raise ValueError("Public Pages bytes do not match the build; nothing published")


def read_bytes(url):
    with urlopen(Request(url, headers={"Cache-Control": "no-cache", "User-Agent": "DuckDB-Explorer-release"}), timeout=20) as response:
        return response.read()


class GitHub:
    def __init__(self, repo, token):
        self.repo = repo
        self.headers = {"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                        "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "DuckDB-Explorer-release"}

    def call(self, route, method="GET", data=None, upload=False):
        host = "uploads.github.com" if upload else "api.github.com"
        url = "https://" + host + "/repos/" + self.repo + "/" + route
        body = data if upload or data is None else json.dumps(data).encode()
        request = Request(url, data=body, method=method, headers=self.headers | {
            "Content-Type": "application/octet-stream" if upload else "application/json"})
        with urlopen(request, timeout=60) as response:
            return json.load(response)

    def release(self, tag):
        # Authenticated collection also contains drafts. Distinguish an absent release from an API error.
        for page in range(1, 101):
            releases = self.call(f"releases?per_page=100&page={page}")
            for entry in releases:
                if entry["tag_name"] == tag:
                    return entry
            if len(releases) < 100:
                return None
        raise ValueError("Release list exceeds search limit")

    def ref(self, tag):
        try:
            ref = self.call("git/ref/tags/" + tag)
        except HTTPError as error:
            if error.code == 404:
                return None
            raise
        require(ref["ref"] == "refs/tags/" + tag and ref["object"]["type"] == "commit", "Unexpected tag/ref type")
        return ref["object"]["sha"]

    def wait_ref(self, tag, sha, sleep=time.sleep):
        for attempt in range(18):
            try:
                target = self.ref(tag)
            except HTTPError as error:
                if error.code not in {408, 429, 500, 502, 503, 504}:
                    raise
                target = None
            except (URLError, TimeoutError):
                target = None
            if target is not None:
                require(target == sha, "Tag points elsewhere; refusing to move it")
                return
            if attempt != 17:
                sleep(min(attempt + 1, 12))
        raise ValueError("Created tag not yet visible at exact commit; re-run failed jobs, no second write attempted")


def verify_assets(entry, files, complete):
    assets = entry.get("assets", [])
    names = set()
    for asset in assets:
        n = asset["name"]
        require(n in files and n not in names and asset["state"] == "uploaded" and asset["digest"] == files[n],
                "Existing release asset is unexpected or differs: " + n)
        names.add(n)
    require(not complete or names == files.keys(), "Published release missing verified assets")
    return names


def publish(api, sha, tag, files, notes, destination):
    require(re.fullmatch(r"[0-9a-f]{40}", sha), "Expected exact commit SHA")
    require(tag.startswith("v"), "Invalid tag")
    version_tuple(tag[1:])
    ref = api.ref(tag)
    require(ref is None or ref == sha, "Tag points elsewhere; refusing to move it")
    existing = api.release(tag)
    if existing is not None:
        if existing["draft"]:
            require(existing["target_commitish"] == sha, "Draft belongs to a different commit")
        else:
            require(ref == sha, "Published release does not have its exact tag")
        names = verify_assets(existing, files, not existing["draft"])
        if not existing["draft"]:
            return
    else:
        names = set()
    if ref is None:
        # Atomic create-only. A competing creator may win; read back, never PATCH a ref.
        try:
            api.call("git/refs", "POST", {"ref": "refs/tags/" + tag, "sha": sha})
        except HTTPError as error:
            if error.code != 422:
                raise
        api.wait_ref(tag, sha)
    release = existing or api.call("releases", "POST", {"tag_name": tag, "target_commitish": sha, "draft": True,
                                                        "name": "DuckDB Explorer " + tag, "body": notes})
    route = "releases/" + str(int(release["id"]))
    for name in files.keys() - names:
        uploaded = api.call(route + "/assets?name=" + quote(name, safe=""), "POST",
                            (destination / name).read_bytes(), upload=True)
        verify_assets({"assets": [uploaded]}, {name: files[name]}, True)
    # Check the tag and every asset again before making the draft public.
    api.wait_ref(tag, sha)
    active = api.call(route)
    require(active["draft"] and active["tag_name"] == tag and active["target_commitish"] == sha, "Draft changed")
    verify_assets(active, files, True)
    published = api.call(route, "PATCH", {"draft": False, "name": "DuckDB Explorer " + tag, "body": notes})
    require(not published["draft"] and published["tag_name"] == tag, "Release not published")
    verify_assets(published, files, True)


def protect_pages(api, tag, sha, files, bumped):
    # A fresh run has a new build timestamp. Do not replace Pages for a previously released
    # commit with different bytes (including on manual dispatch/re-run-all).
    target = api.ref(tag)
    if bumped:
        require(target is None or target == sha, "Existing version tag belongs to another commit")
    if not bumped and target is not None and target != sha:
        # A nonversion push or manual fresh build must not replace a tagged version with a new UTC.
        # Also preserve Pages for an interrupted release whose tag already exists.
        return False
    if target == sha:
        prior = api.release(tag)
        require(prior is not None and not prior["draft"], "Tag exists but no visible published release; re-run failed jobs on the original run")
        verify_assets(prior, files, True)
    return True


def main():
    version = json.loads(Path("app.config.json").read_text(encoding="utf-8-sig"))["version"]
    build, dest = Path("dist"), Path("release")
    mode, sha = sys.argv[1], os.environ["GITHUB_SHA"]
    if mode == "plan":
        before = os.environ["BEFORE_SHA"]
        require(re.fullmatch(r"[0-9a-f]{40}", before), "Expected previous main SHA")
        previous = subprocess.check_output(["git", "show", before + ":app.config.json"], encoding="utf-8-sig")
        notes = plan(json.loads(previous)["version"], version, Path("CHANGELOG.md").read_text(encoding="utf-8-sig"))
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
            print("bumped=" + ("true" if notes else "false"), file=out)
        return
    tag = "v" + version
    api = GitHub(os.environ["GITHUB_REPOSITORY"], os.environ["GH_TOKEN"])
    files = stage(build, dest, version)
    if mode == "guard":
        deploy = protect_pages(api, tag, sha, files, os.environ.get("VERSION_BUMP") == "true")
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:
            print("deploy=" + ("true" if deploy else "false"), file=out)
        if not deploy:
            print("Version already tagged at an earlier commit; leaving its deployed Pages build unchanged.")
        return
    require(mode == "publish", "Unknown command")
    require(re.fullmatch(r"[0-9a-f]{40}", os.environ["BEFORE_SHA"]), "Expected previous main SHA")
    notes = plan(json.loads(subprocess.check_output(["git", "show", os.environ["BEFORE_SHA"] + ":app.config.json"],
                                                   encoding="utf-8-sig"))["version"], version, Path("CHANGELOG.md").read_text(encoding="utf-8-sig"))
    require(notes is not None, "No increase in version")
    verify_pages(os.environ["PAGE_URL"], sha, build, read_bytes)
    publish(api, sha, tag, files, notes, dest)


if __name__ == "__main__":
    main()
