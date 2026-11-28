DuckDB Explorer v1.1.0
======================

Open a release download

Open DuckDB-Explorer-v1.1.0.html or DuckDB-Explorer-v1.1.0-self-extract.html
in Chrome or Edge. Both files work offline. Choose a local .duckdb or .db
file to see its overview, or choose Open sample database to explore main.orders.
SHA256SUMS.txt lists the checksum for each release file.

Release build on Windows:

1. Read README.ja.md and RELEASE_CHECKLIST.md.
2. For the final release verification, run build-standalone.bat -ForceDownload.
   - validates PowerShell syntax and repository contracts
   - verifies dependencies.lock.json
   - generates both DuckDB regression fixtures
   - downloads the pinned htmlapps-duckdb-wasm-builder v0.1.2 GitHub Release artifact
   - verifies the Release ZIP SHA-256 and matched API / Worker / WASM hashes
   - builds dist/index.html and dist/index.self-extract.html
   - confirms the generated release uses the pinned Builder runtime
3. Open both generated HTML files directly with file:// and complete
   RELEASE_CHECKLIST.md and VERIFY_OFFLINE.md.
4. The release workflow builds the exact main commit after merge. For an
   unpublished version it creates the version tag and publishes the two
   verified HTML files with SHA256SUMS.txt and the matching changelog notes.

Data handling
- the application is read-only
- Overview, browsing, search, filters, sorting, column profiling, SQL, data dictionary HTML, and structural DB comparison are included
- viewer export is visible-page only; SELECT-style SQL results are capped at 1,000 rows
- row-by-row DB diff, write SQL, automatic all-column profiling, and whole-table export are out of scope
- release builds use the pinned explorer-minimal matched runtime from htmlapps-duckdb-wasm-builder v0.1.2
- the runtime GitHub download is build-time only; the generated app keeps connect-src 'none'

Do not edit generated files in dist manually.
