#!/usr/bin/env bash
# Exercise the same release implementation as the protected main workflow without any network writes.
set -euo pipefail
cd "$(dirname "$0")/.."
python -B tests/release_publish_test.py
