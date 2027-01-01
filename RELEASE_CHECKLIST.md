# DuckDB Explorer release checklist

Use this checklist before merging a release candidate. Complete the publication checks after the verified build runs on `main`.

## Build and repository

- [ ] `build-standalone.bat -ForceDownload` completes on Windows PowerShell without syntax errors and freshly downloads the pinned Builder Release artifact.
- [ ] The build downloads or reuses the pinned `htmlapps-duckdb-wasm-builder` v0.1.2 GitHub Release archive defined in `duckdb-wasm-runtime.lock.json`.
- [ ] The Release archive SHA-256 matches `d6a04fb3acca409de2343e0139a221b6b4d76734f4cfc5afe1b6dfa507b4e480`.
- [ ] The matched browser API / EH Worker / WASM and Builder manifest hashes match the runtime lock.
- [ ] `dependencies.lock.json` contains the pinned `@duckdb/duckdb-wasm` 1.32.0 and `apache-arrow` 17.0.0 entries.
- [ ] `dist/index.html`, `dist/index.self-extract.html`, `dist/dependency-manifest.json`, `dist/build-size-report.json`, `dist/self-extract-manifest.json`, `dist/duckdb-wasm-build-manifest.json`, `dist/duckdb-wasm-verification.json`, and `dist/.nojekyll` are generated.
- [ ] `dist/dependency-manifest.json` contains `duckdbWasmOverride` for Builder v0.1.2 / `explorer-minimal` and browser smoke test `passed`.
- [ ] Historical `prepare-v*.bat`, `scripts/prepare-v*.ps1`, `scripts/check-v*.ps1`, generated verification packs, `.cache`, `__pycache__`, and `*.pyc` are not included in the release repository/ZIP.
- [ ] `assets/screenshot.png` (Japanese), `assets/screenshot-en.png`, `assets/screenshot-mobile.png` and `assets/start-desktop.png` were captured from the current app; duplicate `screenshot-ja.png` is not kept. The linked record comparison, dictionary selection and downloaded dictionary screenshots in both READMEs also match the current UI.

## DECIMAL values

- [ ] In `main.orders`, row 1 displays subtotal `24.35`, tax `2.44`, and total `26.79`; cell details and copy preserve these values.
- [ ] Relation and SQL CSV contain the same decimals; JSON uses exact strings.
- [ ] Zero, negative, NULL, trailing-zero, large-precision, and nested decimal results remain exact.
- [ ] Genuine BLOBs remain binary. In the viewer, SQL results and CSV/JSON output, order 1 has `ordered_at = 2025-01-01T11:00:00`. A timezone-aware timestamp uses UTC with a `Z` suffix.

## PC

- [ ] The header keeps the app’s original surface, icon and title styling in both languages, without a version badge. The file chooser retains the local-processing shield beside its heading. The desktop footer is visible.
- [ ] Header filename remains readable with a long database filename.
- [ ] No horizontal page scroll appears at common desktop widths.
- [ ] Choosing or dropping a local database opens Overview. **Open sample database** opens the bundled `main.orders` with up to 100 rows on its first page.
- [ ] Sidebar/object tree remains usable with long schema/table/view names.
- [ ] Data, Columns, SQL, comparison, dialogs, and saved-result actions do not overlap.

## Smartphone

- [ ] Test at approximately 390 × 844 and 360 × 800 CSS pixels.
- [ ] At 320px wide, the full app name, language control and Help button fit. The file chooser and sample action remain available without drag and drop. Confirm that the local-processing shield and app footer are hidden. Repeat in landscape.
- [ ] No horizontal page scroll.
- [ ] Bottom navigation does not hide content and respects `safe-area-inset-bottom`.
- [ ] Objects / Overview / Data / Columns / SQL are reachable without overlapping controls.
- [ ] Data and SQL results use mobile record cards instead of a squeezed desktop table.
- [ ] At 390 × 844, the first SQL record starts directly below the export toolbar. Scroll to the last record and check that the bottom navigation leaves it visible.
- [ ] Dialogs stay inside the viewport and remain scrollable.
- [ ] Long filenames, column names, and values do not break layout.
- [ ] Tap targets remain practical for touch use.

## Language

- [ ] Japanese initial UI and help text are complete.
- [ ] Switch to English and confirm header, overview, object browser, data, columns, SQL, comparison, dialogs, and help text update.
- [ ] Check the catalog and phone navigation names in both languages (データベース / 表示 and Database / Views).
- [ ] Open Help in both languages and check its last section: version, MIT license and actual UTC build time. Close it with ×, Escape and a backdrop click, and check that keyboard focus returns to Help. A drag starting inside the dialog and ending on the backdrop does not close it. Switch back to Japanese.
- [ ] Only the language preference persists across reloads; SQL/history/database state does not. Deny access to browser storage: the sample should still open and the language switch should still work in the current session.
- [ ] Drop a file with Help open: keep the current database and dialog. Then dismiss Help and confirm the workspace drop action clearly signals primary database replacement; for comparison, use the action in Overview.

## Primary fixture

Open `test-data/browser-kitty-sample.duckdb`.

- [ ] Overview shows `main` and `analytics` objects without auto-selecting a table.
- [ ] Open `main.odd names` and search `100%_complete`; `%` and `_` behave literally.
- [ ] Open `main.customers`; test `country contains Japan`, `email is NULL`, and `email is not NULL`.
- [ ] Combine free-text search and a column filter.
- [ ] Search `main.orders` for `zzzzqq`. Check that the result is empty, export is disabled and clearing the search restores the rows.
- [ ] In `main.orders`, export the unfiltered first page and confirm it contains 100 rows. Choose **Count rows** to see 250, then **Last** to see rows 201–250.
- [ ] Sort all 250 orders by `order_id` descending and go to the next page. Confirm order 150 is first on page 2. Repeat with the phone’s sort control.
- [ ] Use `/` to find `main.orders` and press Enter. Type `paid` in the value search and verify the caret stays in the field and matching values are highlighted.
- [ ] On `main.orders`, clear the search and combine an `order_id` range of 3–10 with `ordered_at` from 2025-01-01 through 2025-01-01. Only orders 3, 4 and 5 should remain.
- [ ] Inspect STRUCT, MAP, LIST, BLOB, NULL, long text, Japanese identifiers, and unusual column names.
- [ ] Export visible rows to CSV and JSON and confirm only the current page is included.

## Column profiling

Use `analytics.profile_cases`.

- [ ] `category`: NULL rate and common values.
- [ ] `score`: min / max / average / approximate quartiles / median.
- [ ] `event_date`: min / max date.
- [ ] `all_null`: 100% NULL without a profile crash.
- [ ] BLOB / complex-value profiling fails gracefully when an aggregate is unsupported.
- [ ] Opening a database or Columns view does not automatically profile every column.

## SQL

- [ ] SELECT aggregation works.
- [ ] WITH query works.
- [ ] DESCRIBE works.
- [ ] Explain works for SELECT / WITH / VALUES and for `EXPLAIN SELECT 1`.
- [ ] Run `SELECT * FROM main.orders WHERE 1=0` and repeat with `main.customers` and `main.order_items`. Check the zero-row message and disabled exports.
- [ ] Run `SELECT 1 AS load, 2 AS delete ORDER BY delete`. Check that `read_csv` and `install_extension` calls are rejected before reaching query history.
- [ ] SQL result CSV / JSON contains only displayed rows and never more than 1,000 rows.
- [ ] Query history remains memory-only and is capped.
- [ ] `UPDATE`, `DELETE`, `CREATE`, `DROP`, `ATTACH`, `INSTALL`, `LOAD`, `SET`, multiple statements, and other blocked forms are rejected before execution.
- [ ] The database remains usable after rejected SQL.

## Data dictionary

- [ ] Save the data dictionary before profiling columns and confirm it contains metadata but no table rows.
- [ ] Profile a column, save again, and confirm the completed profile appears.
- [ ] Confirm the report warns that common values from completed profiles can be included.
- [ ] Japanese / English switching and Print work in the generated report.
- [ ] The report works offline and its CSP uses `connect-src 'none'`.

### Shareable dictionary

- [ ] Select just `main.orders` from the sample. Save and reopen the HTML offline: check the qualified name and column names, types and nullability. Inspect the raw source as well: it must contain no input filename, unselected object names, defaults, view SQL, row counts, profiles, common values or row data.
- [ ] Use a synthetic table with a named ENUM and a nested type. The shareable type label must not include ENUM values or nested field names. Try a view as well as a table. Verify that omitting all objects does not produce a report. Cancel, change the input database and try again; prior selections or asynchronous results must not leak into the new export.
- [ ] The full report still contains its own file metadata and explicitly completed profiles, whether it is generated before or after a shareable export.

## Database comparison

Compare the primary fixture with `test-data/browser-kitty-sample-after.duckdb`.

- [ ] Added schema `archive` appears.
- [ ] Added table `main.products` appears.
- [ ] Removed table `main.order_items` appears.
- [ ] `main.customers` column changes appear.
- [ ] `main.customer_summary` view-definition change appears.
- [ ] UI states that row data is not exhaustively compared.
- [ ] In a `file://` browser affected by file-handle `NotReadableError`, open and compare two small local files. Verify identical rows and comparison metadata. Confirm the fallback does not copy a file above 32 MiB or silently accept an invalid database.
- [ ] After a successful comparison, pick an invalid comparison file. The failure should not relabel the previous result as a new one. At 320px and short landscape heights, scroll the file pair and all differences without losing access to the controls.
- [ ] The primary database remains usable after comparison.
- [ ] Opening another primary database clears the previous comparison state.

### Single-record lookup

- [ ] Use the two repository fixtures, choose `main.orders` on each side and look up `order_id` = `1`. Check `status` (`paid` → `shipped`) and `subtotal` (`24.35` → `20.00`). The result must not include unrelated orders.
- [ ] Key `251` is present only in the after file. Key `999` is absent from both. Use `status` = `paid` for a non-unique key. None may be treated as two unique records.
- [ ] With synthetic records, distinguish SQL NULL, an empty string and a missing column. Repeat lookup with different files/keys; stale values from the last comparison must not be presented as the new result.
- [ ] Repeat in English/Japanese, on desktop and at 320px, with the network disconnected. Confirm the keyboard can operate both forms; cancel the file picker and check that the original database remains usable.

## Fully local processing and CSP

- [ ] Open `dist/index.html` directly with `file://`.
- [ ] Load the primary fixture and use Overview, Data, Columns, SQL, data dictionary, and comparison.
- [ ] DevTools Network shows no HTTP/HTTPS/WebSocket/analytics/CDN request caused by app operation.
- [ ] Runtime CSP contains `connect-src 'none'`.
- [ ] DuckDB extension auto-install, auto-load, community extension loading, and external access are disabled where supported.
- [ ] Database files, filters, SQL, and query results are not written to `localStorage`.
- [ ] Build-time access to npm/GitHub is not confused with runtime data processing; after build, user DB operations require no external connection.

## Standalone variants

- [ ] `dist/index.html` opens and operates normally.
- [ ] `dist/index.self-extract.html` unpacks successfully in a supported Chromium browser.
- [ ] The self-extracting loader shows the same favicon and does not require a network request.
- [ ] Readable and self-extract file sizes are recorded in `dist/build-size-report.json`.

## GitHub Pages and release files

- [ ] `assets/favicon.svg` matches the app header icon.
- [ ] README / README.ja.md describe what the app can and cannot do and accurately explain build-time vs runtime networking.
- [ ] GitHub Actions build uses `scripts/prepare-release.ps1`, not an upstream/npm-only DuckDB-Wasm release build.
- [ ] GitHub Pages workflow builds successfully from a clean checkout and uses the pinned Builder Release runtime.
- [ ] Published page loads and does not introduce runtime CDN/network dependencies.
- [ ] Before merging, `app.config.json` specifies `1.2.2` and `CHANGELOG.md` has a nonempty `1.2.2` section. Check that the target version is unpublished.
- [ ] After merging, Pages serves both HTML files from the same verified build. Compare the public HTML checksums to the downloaded Release assets, not just the version number. Check that publication passed, tag `v1.2.2` points to the exact merge commit (compare to the merged PR SHA) and the GitHub Release uses the matching changelog notes. If the publish job alone failed, re-run failed jobs without rebuilding.
- [ ] A non-bump merge or manual run must not replace an already released version with newly timestamped HTML. For a partial publication, rerun only the failed jobs on the original run while its artifact is available.
- [ ] The release assets are `DuckDB-Explorer-v1.2.2.html`, `DuckDB-Explorer-v1.2.2-self-extract.html` and `SHA256SUMS.txt`. Both downloaded HTML files match their SHA-256 entries.
- [ ] Run the local release-publish regression with Bash: `bash tests/release-publish.sh`. It covers a retry of an interrupted draft for the same commit, an already published release, mismatched targets, missing published files and checksum failure.
