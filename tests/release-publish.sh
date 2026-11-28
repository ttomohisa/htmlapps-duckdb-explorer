#!/usr/bin/env bash
# Execute the publish job's actual Bash with local release files and a stand-in for gh.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
export GH_REPO=example/fixture GITHUB_REPOSITORY=example/fixture TAG=v1.1.0
export TARGET_SHA=0123456789012345678901234567890123456789
export MOCK_STATE="$work/state" MOCK_LOG="$work/log"
unset GH_TOKEN GITHUB_TOKEN
first="DuckDB-Explorer-$TAG.html"
second="DuckDB-Explorer-$TAG-self-extract.html"
mkdir "$work/release"
printf 'readable\n' > "$work/release/$first"
printf 'compact\n' > "$work/release/$second"
printf 'Changes for this version.\n' > "$work/release/RELEASE_NOTES.md"
(cd "$work/release" && sha256sum "$first" "$second" > SHA256SUMS.txt)

gh() {
  local state
  state="$(cat "$MOCK_STATE")"
  case "$1 $2" in
    'release view') [[ "$state" != missing ]] ;;
    'api --paginate')
      case "$state" in
        missing) ;;
        draft) printf 'draft\n%s\n' "$TARGET_SHA" ;;
        foreign) printf 'draft\n%s\n' 'different-commit' ;;
        published) printf 'published\nDuckDB-Explorer-%s.html\nDuckDB-Explorer-%s-self-extract.html\nSHA256SUMS.txt\n' "$TAG" "$TAG" ;;
        incomplete) printf 'published\nSHA256SUMS.txt\n' ;;
        *) return 1 ;;
      esac ;;
    'api repos/'*) printf '%s' "${MOCK_TAG_SHA:-}" ;;
    'release create'|'release upload'|'release edit')
      printf '%s\n' "$*" >> "$MOCK_LOG"
      if [[ "$2" != upload ]]; then printf 'published' > "$MOCK_STATE"; fi ;;
    *) echo "Unexpected gh command: $*" >&2; return 1 ;;
  esac
}
{
  declare -f gh
  sed -n '/^          set -euo pipefail$/,$p' "$root/.github/workflows/release-on-main.yml" | sed 's/^          //'
} > "$work/publish.sh"
run() { (cd "$work" && bash publish.sh); }
must_refuse() {
  : > "$MOCK_LOG"
  if run >/dev/null 2>&1; then echo "Publish unexpectedly succeeded: $1" >&2; exit 1; fi
  [[ ! -s "$MOCK_LOG" ]] || { echo "Release was modified: $1" >&2; exit 1; }
}
printf 'missing' > "$MOCK_STATE"
run
grep -Fq -- "--target $TARGET_SHA" "$MOCK_LOG"
grep -Fq -- "--repo $GH_REPO" "$MOCK_LOG"
for file in "$first" "$second" SHA256SUMS.txt; do grep -Fq -- "$file" "$MOCK_LOG"; done
run
[[ "$(wc -l < "$MOCK_LOG")" -eq 1 ]] || { echo 'Published twice' >&2; exit 1; }
printf 'draft' > "$MOCK_STATE"
: > "$MOCK_LOG"
run
grep -Fq 'release upload' "$MOCK_LOG" || { echo 'Interrupted draft was not resumed' >&2; exit 1; }
grep -Fq -- '--draft=false' "$MOCK_LOG"
printf 'foreign' > "$MOCK_STATE"; must_refuse 'draft targets another commit'
printf 'incomplete' > "$MOCK_STATE"; must_refuse 'published release missing files'
printf 'missing' > "$MOCK_STATE"
export MOCK_TAG_SHA=different-commit; must_refuse 'tag points elsewhere'; unset MOCK_TAG_SHA
printf 'changed bytes\n' >> "$work/release/$first"
must_refuse 'checksum mismatch'
echo 'Release dry run passed: create, repeat, resume own draft, mismatched targets, missing and corrupt assets.'
