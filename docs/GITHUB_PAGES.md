# GitHub Pages deployment

DuckDB Explorer includes `.github/workflows/deploy-pages.yml`, which rebuilds the standalone app from pinned dependencies and publishes `dist/`.

## One-time setup

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Merge the reviewed PR to `main`. For an initial Pages-only deployment of an untagged version, manually run the workflow from `main`. A manual run does not create a Release.

The workflow runs `scripts/prepare-release.ps1` to build and verify both HTML variants with the pinned DuckDB runtime. Once the build succeeds, the workflow checks the repository’s Pages settings and deploys `dist/` when Pages is enabled and the release guard permits it. A documentation-only merge or manual build does not replace previously tagged Pages files with a different build timestamp. For a version bump on `main`, the release uses both HTML files from this same build. The publishing step checks the live Pages files against the build before tagging the merge commit and publishing the downloads. Deploying Pages alone is not proof that a Release was published.

## Published URL

`https://ttomohisa.github.io/htmlapps-duckdb-explorer/`

## Local-processing note

Opening the GitHub Pages URL requires the initial HTML request. After the app has loaded, selected DuckDB files are processed in the browser and are not uploaded by the app. The generated app uses `connect-src 'none'`, so app runtime operations do not use external HTTP/HTTPS/WebSocket connections.

For use with the network completely disconnected, open a generated `dist/index.html` directly.

## Troubleshooting

If a release publish job fails after a successful Pages deployment, re-run **failed jobs** for that run. Rebuilding changes the embedded UTC timestamp and may not match a partially published release. Never move a tag to make the checks pass.

If the workflow says Pages is not enabled, repeat the one-time setup and re-run the workflow. If the build fails, run `build-standalone.bat` locally on Windows and fix the first reported release or build check before deploying again.
