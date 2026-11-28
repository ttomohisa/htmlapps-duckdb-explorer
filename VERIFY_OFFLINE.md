# Offline Verification — DuckDB Explorer

## Prepare once

For a source checkout, run `build-standalone.bat` on Windows while online. This resolves the pinned npm build inputs, prepares both test databases and caches the pinned `htmlapps-duckdb-wasm-builder` v0.1.2 runtime under `.cache/`. For an already published build, download an HTML file and `SHA256SUMS.txt` from [GitHub Releases](https://github.com/ttomohisa/htmlapps-duckdb-explorer/releases). The v1.1.0 sample works directly from either HTML file. The file-replacement and comparison checks below also use the two repository fixtures.

`build-standalone.bat` verifies the Builder Release archive SHA-256, Builder manifest, browser smoke-test record, and the API / Worker / WASM hashes before embedding them.

## Runtime offline checks

1. Open `dist/index.html` directly from Explorer (`file://`).
2. Open browser developer tools and clear the Network panel.
3. Enable offline mode or disconnect the device.
4. Reload the local HTML.
5. Select **Open sample database**. Confirm that `main.orders` opens without selecting a local file and displays the first 100 rows.
6. Use the file picker to open `test-data/browser-kitty-sample.duckdb`. Confirm that a user-selected file opens in Overview.
7. Confirm file size, schema/table/view/column counts, DuckDB version, and the object list appear.
8. Press `/`, enter `main.orders`, then press Enter. Verify the value-search field receives focus. Choose **Count rows** to see 250 and **Last** to see 50 rows on the final page.
9. Search `main.odd names` for `100%_complete`; confirm `%` and `_` are literal.
10. Filter `main.customers` by `country contains Japan`, then test `email is NULL`.
11. Inspect MAP / STRUCT / LIST / BLOB / NULL values in detail dialogs.
12. Use `analytics.profile_cases` and analyze `category`, `score`, `event_date`, and `all_null`.
13. Save the visible page as CSV and JSON and confirm only that page is included.
14. Run a read-only SQL aggregation and Explain.
15. Confirm `UPDATE`, `DROP`, `ATTACH`, `INSTALL`, `LOAD`, and multiple statements are rejected.
16. Save a SQL result as CSV/JSON and confirm no more than 1,000 rows are retained.
17. Save the data dictionary HTML; confirm it contains metadata and completed profiles but no table rows.
18. Compare `browser-kitty-sample.duckdb` with `browser-kitty-sample-after.duckdb` and confirm structural differences appear.
19. Switch Japanese / English and repeat the main flow at a smartphone viewport.
20. Confirm there is no horizontal page scroll and bottom navigation does not cover content.
21. Confirm DevTools Network has no HTTP, HTTPS, WebSocket, analytics, CDN, or DuckDB WASM fetch caused by app operation.

## Large-data sanity checks

- Search input is debounced.
- Opening a database does not exact-count every table.
- An unknown-size relation fetches up to 101 rows to preview 100. The last short page supplies the exact result size. **Count rows** or **Last** can request an exact count earlier.
- Column analysis runs only after explicit user action and is cached.
- Viewer CSV / JSON exports only the loaded page.
- SELECT / WITH / VALUES SQL results are capped by the outer 1,001-row query and only 1,000 rows are retained.
- SQL history stays memory-only and is capped at 20 entries.
- Data dictionary generation reads metadata and cached profiles only.

## CSP note

The app uses `connect-src 'none'`. Embedded DuckDB WASM bytes are transferred into the Worker as an ArrayBuffer and served through an in-worker Response bridge, so the Worker does not fetch a `blob:null/...` WASM URL. `worker-src blob:` remains necessary to start the embedded Worker.

## Self-extracting variant

Repeat the checks with `dist/index.self-extract.html`. The loader must unpack the page, start DuckDB-Wasm and display sample rows while offline. Verify that the favicon matches the readable version and the browser reports no decompression or CSP errors.

## DuckDB session hardening

Verify the source applies `autoinstall_known_extensions=false`, `autoload_known_extensions=false`, `allow_community_extensions=false`, and attempts `enable_external_access=false`, while CSP permits no external network scheme.

## Pinned Builder runtime provenance

After `build-standalone.bat`, confirm:

- `dist/dependency-manifest.json` contains `duckdbWasmOverride` with Builder `0.1.2`, profile `explorer-minimal`, and browser smoke test `passed`.
- `dist/duckdb-wasm-build-manifest.json` exists and its SHA-256 matches `duckdb-wasm-runtime.lock.json`.
- `dist/duckdb-wasm-verification.json` reports passed browser smoke tests.
- API / Worker / WASM SHA-256 values in the dependency manifest match the runtime lock.

The Builder GitHub Release download is a build-time operation only. It must not create a runtime network dependency in the generated HTML.
