# Changelog

## 1.2.4 - 2027-01-01

- Show empty search and SQL results correctly for tables with STRUCT, LIST or MAP columns. Disable CSV and JSON export for empty results and distinguish search errors from file-opening errors.
- Allow column names and aliases such as `ORDER BY delete` and `AS load`. Reject calls to external file readers, extension loaders and dynamic SQL functions before execution.
- Use **Explain** on a query that already starts with `EXPLAIN`.
- Translate the catalog and phone navigation names with the interface. On phones, show SQL records directly below the export controls.

## 1.2.3 - 2026-12-27

- The tables and views panel now has a name for assistive technology. Assistive technology can announce status messages.

## 1.2.2 - 2026-12-25

- Keep the dependency lock byte-for-byte unchanged when the verified values have not changed. This lets About link to the exact source commit on Windows and in GitHub Actions.
- Check the source revision in the built HTML before a main deployment.

## 1.2.1 - 2026-12-25

- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.
- Include DuckDB, Apache Arrow and bundled library license texts and notices in the offline app.

## 1.2.0 - 2026-12-24

### Added

- Look up one record across two local databases by key. When both sides have exactly one match, compare the fields side by side; a missing record and a non-unique key have separate outcomes. Neither database is modified.
- Save a shareable HTML dictionary for just the tables and views you choose. It lists names, column types and nullability without including source filenames, row counts, defaults, view SQL, profile statistics or data values. Type labels omit private details such as ENUM members. The existing full dictionary is still available.

### Changed

- Put the file picker and bundled sample first. The opening screen now explains the app in one short description; detailed instructions stay in Help.
- Keep the original DuckDB header and database icon. The header no longer shows the version. The end of Help lists the version, MIT license and build time in UTC.
- Keep the local-processing indicator on the desktop file chooser. On phones, leave the indicator and desktop footer out so the file actions and results have more room.
- Publish the two HTML downloads from the same build used by GitHub Pages. A version bump releases only after both live files match that build.

### Fixed

- If the worker cannot read a local file when opening the downloaded HTML directly, retry that read-only open for files up to 32 MiB. Larger files are not copied into memory. This also applies to the second file in a comparison.
- Open the app and switch languages even when the browser blocks access to the language preference.
- Keep Help open when a pointer starts inside the dialog and ends outside. Dropping a file while a dialog is open no longer replaces the active database.
- Let the comparison heading, filenames and differences scroll together in small or short windows. If a later comparison fails, identify any retained results as belonging to the previous comparison.
- Show the reason when SQL is rejected, translate the error details label and clarify when dropping a file replaces the open database rather than comparing it.

## 1.1.0 - 2026-11-29

### Added

- Open the bundled sample directly to `main.orders`, even offline. Opening your own file starts in the database overview.
- Press `/` to find a table or view by schema or name, then press Enter to open the first match and search its values. Matching text is highlighted in desktop tables and phone record cards.
- Filter numeric columns by minimum, maximum or range. Date and timestamp filters include the entire ending calendar day. Phone users can choose a sort column and direction.

### Changed

- Preview up to 100 rows immediately. Use **Count rows** for an exact result count or **Last** to jump to the final page. Paging and current-page exports are grouped below the results.
- Dates and timestamps in cells, record details, SQL results, CSV and JSON now use readable text. For example, `main.orders.ordered_at` for order 1 is `2025-01-01T11:00:00`. Fractional seconds are preserved and timezone-aware timestamps use UTC with a `Z` suffix.
- The file chooser introduces Data, Columns, SQL and Overview. The overview links directly to relations, and the centered desktop workspace gives long results the space above the footer. The original Browser Kitty header and version badge accompany a local-processing indicator in the page body.

### Fixed

- Keep keyboard focus and the caret in the value search as results refresh. Restore the catalog’s expanded and collapsed schemas after a search.
- Keep keyboard focus in the results when changing pages or sorting by a column.
- Paste a displayed timestamp such as `2025-01-01T11:00:00` into the value search to find the corresponding row.
- Allow the embedded DuckDB runtime to start in the self-extracting HTML while keeping external network access blocked.
- Resume an interrupted GitHub Release draft for the same commit using the verified HTML files and checksums.

## 1.0.5 - 2026-11-13

### Changed

- Use concise bilingual descriptions of table browsing, SQL queries, and schema comparison in the header and landing area.
- Hide the local-processing badge on narrow screens and remove excess top margin from the Help dialog's first heading.
- Create a version tag and GitHub Release automatically after a successful verified build of a new version on `main`, with both standalone HTML variants and SHA-256 checksums.

### Additional fixes

- Keep data-dictionary metadata and completed profile snapshots on the original database if another file is opened during report creation; discard stale exports.
- Bind both column-profile queries to the selected connection and relation throughout a database switch.
- Add source-ownership regressions for report export and column analysis, alongside the Chromium layout checks.

### Fixed

- Serialize rapid database-file replacements and reject stale catalog/overview updates, preventing overlapping open operations from mixing worker and connection handles.
- Drop stale column-analysis results before they can enter the next database's profile cache.
- Recognize dollar-quoted SQL string literals in the single-statement read-only SQL guard.
- Compare view SQL without collapsing whitespace inside quoted literals, and report column position changes.
- Synchronize the root standalone HTML alias, bilingual help, specification, and release version.

### Tests

- Cover file replacement, stale profile completion, dollar-quoted read-only SQL, literal whitespace, and column ordering with source-function regressions.

## 1.0.4 - 2026-10-10

- Keep long cell/profile titles inside dialog bounds without displacing the Close button or hiding the body.
- Use the dynamic viewport height and contain modal scrolling so short windows remain usable and the background stays still.

## 1.0.3 - 2026-10-09

- Normalize brand icon backgrounds to #16624f with exact 25% corner radii across SVG assets, header icons, and embedded favicons, preserving existing artwork.
- Add focused brand representation regression checks.

## [1.0.2] - 2026-10-06

### Fixed

- Materialize Arrow DECIMAL values with their schema scale before display, details, copying, and relation/SQL CSV or JSON export. Preserve exact digits, negative values, trailing zeros, NULLs, and nested LIST/ARRAY/STRUCT/MAP values instead of treating decimals as binary data. JSON stores decimals as strings.
- Keep true BLOBs, BigInts, timestamp representation, special object keys, and existing toolbar/result-ownership behavior unchanged.

### Tests

- Add real pinned-Arrow regressions for fixture prices, 38-digit precision, high scales, negatives, zero/NULL, sliced buffers, nested special keys, BLOB separation, and Japanese/English relation/SQL display, details, and exports.

## [1.0.1] - 2026-10-06

### Added

- First / Last page controls with localized accessible names, exact BigInt boundary offsets, and the existing pending-search/result-ownership guards.

### Fixed

- Wrap the data toolbar, export buttons, and paging controls to prevent overlap at intermediate desktop and narrow mobile widths in Japanese and English.
- Preserve own `__proto__` data keys, including nested Arrow STRUCT/MAP values, in normalization, relation/SQL JSON exports, and full record details without changing object prototypes.
- Rewrite Japanese/English help as current-use guidance and remove the duplicate release-history section, while retaining the app version and existing limitations.
- Keep relation loading and query errors visible when changing Japanese/English, instead of restoring cached rows under another page or filter.
- Tie displayed rows and CSV/JSON exports to the current database, relation, query conditions, page, and request generation; discard stale results and errors.
- Invalidate exports immediately while search is debouncing and cancel pending search timers on relation/file changes. Empty results disable exports.

### Tests

- Add CSS-contract regressions for toolbar wrapping, narrow export groups, pager hit-target sizing, and patch-version parity in all release variants.
- Add dependency-free production-function regressions for page/search/filter/sort transitions, language changes, failures/retry, stale requests, source disposal, empty rows, export filenames and CSV serialization.
- Run the suite in repository checks, the tracked root HTML, and both generated release variants. Verify root/source parity and refresh the root alias from the verified Windows release artifact.

## [1.0.0] - 2026-09-04

### Changed

- Promoted the validated v0.8.0 feature set to the first stable release without adding a new product area.
- Replaced historical version-specific release helpers with the standard `build-standalone.bat` entry point plus generic `scripts/prepare-release.ps1` and `scripts/check-release.ps1`.
- Made the canonical release build fetch the pinned `explorer-minimal` matched runtime from the `ttomohisa/htmlapps-duckdb-wasm-builder` v0.1.2 GitHub Release.
- Added `duckdb-wasm-runtime.lock.json` to pin the Builder Release URL, archive SHA-256, manifest SHA-256, and API / Worker / WASM SHA-256 values.
- Updated GitHub Actions and GitHub Pages builds to use the same pinned Builder Release runtime as local release builds.
- Updated README, release checklist, offline verification guide, GitHub Pages guidance, and screenshots for v1.0.0.

### Removed

- Removed historical `prepare-v*.bat`, `scripts/prepare-v*.ps1`, and `scripts/check-v*.ps1` files from the release repository.
- Removed the generated v0.8.0 verification-pack directory and duplicate `assets/screenshot-ja.png`.
- Removed dedicated local-Builder wrapper scripts; development builds can still pass `-DuckDBWasmArtifactDir` directly to `build-standalone.ps1`.

### Release integrity

- Release builds reject a Builder Release archive whose SHA-256 does not match the runtime lock.
- Extracted Builder artifacts are accepted only when manifest, verification, browser smoke-test status, and matched API / Worker / WASM hashes all pass.
- The generated application keeps the existing runtime privacy boundary with `connect-src 'none'`; GitHub/npm access remains build-time only.

## [0.8.0] - 2026-09-04

### Changed

- Finished the release-facing header and landing-page alignment with the current SQLite Explorer / Browser Kitty pattern while preserving the DuckDB-specific icon and read-only workflow.
- Rewrote `README.md` and `README.ja.md` to match the current Browser Kitty repository style used by PDF Organizer: badges, live demo, screenshots, quick start, usage, GitHub Pages, build details, privacy, limitations, dependencies, and release validation.
- Added `prepare-v0.8.0.bat`, `scripts/prepare-v0.8.0.ps1`, and `scripts/check-v0.8.0.ps1` as the release-preparation path.
- Updated the verified custom DuckDB-Wasm build entry point to run the v0.8.0 preparation flow.
- Added dedicated GitHub Pages deployment guides and a release checklist covering PC/mobile, Japanese/English, `file://`, fixtures, SQL, profiles, data dictionary, comparison, CSP/network behavior, standalone variants, and custom runtime regression.
- Added current Japanese/English release screenshots under `assets/`.

### Fixed

- Normal standalone builds now remove stale custom DuckDB-Wasm manifest/verification files before writing `dist/`, preventing metadata from an earlier custom build from being mistaken for the current official build.
- Repository validation now includes the v0.8.0 release contract and rejects accidental `__pycache__` / `*.pyc` files.
- CI artifacts now include `dist/build-size-report.json` for release-size review.
- Release documentation/assets now trigger pull-request validation, and `.gitignore` explicitly excludes Python bytecode/cache files.

## [0.7.0] - 2026-09-03

### Added

- Optional build-time integration for a verified `explorer-minimal` matched DuckDB runtime artifact from `htmlapps-duckdb-wasm-builder` v0.1.2.
- Strict artifact gate for builder/profile/API compatibility, EH/single-thread requirements, SharedArrayBuffer/loadable-extension flags, browser smoke-test status, manifest hash, and API / Worker / WASM SHA-256.
- `build-with-local-duckdb.bat` and `prepare-v0.7.0.bat` support for custom artifact builds.
- Custom DuckDB-Wasm build manifest and verification records are copied into `dist/` for traceability.

### Changed

- Normal builds continue to use the official `@duckdb/duckdb-wasm` 1.32.0 WASM; custom artifacts are never auto-discovered or auto-adopted.
- Custom builds replace the browser API, EH Worker, and WASM together from one verified matched artifact; normal builds continue to use the locked official package assets.
- Custom runtime verification now requires the v1.32.0 release-compatible Emscripten 3.1.71 / `relperf` build contract and a matched API / EH Worker / WASM artifact set.
- Custom artifact verification now follows the fixture-based Builder v0.1.2 smoke-test contract (`local DuckDB fixture loaded as Blob`, `local DuckDB opened read-only`, and `read-only write protection`).
- Fixed PowerShell syntax in the v0.4.0 / v0.5.0 regression marker checks used by the v0.7.0 preparation flow.
- Fixed test-fixture SHA-256 verification to use the existing .NET-compatible hashing approach instead of `Get-FileHash`, which is unavailable in some supported Windows PowerShell environments.
- Aligned the landing page and sticky header with the current SQLite Explorer layout: compact app metadata, inline version badge, text language switcher, local-processing badge, wider drop area, and selected-file chip.
- Fixed the v0.7.0 regression checker so its UI alignment markers and CSP/legacy-WASM checks remain parse-safe in Windows PowerShell.

## [0.6.0] - 2026-09-03

### Added

- Structural comparison between the currently open DuckDB file and a second local DuckDB file.
- Schema, table, view, and column added/removed detection.
- Column type, nullability, and default-value change detection.
- View definition change detection.
- Estimated table row-count change display using DuckDB catalog metadata.
- A second deterministic comparison fixture: `browser-kitty-sample-after.duckdb`.

### Changed

- Test-data generation now produces both the base and comparison fixtures.
- The comparison database is opened in a separate read-only DuckDB-Wasm runtime and released after metadata collection.

## [0.5.0] - 2026-09-03

### Added

- Added standalone data dictionary HTML export from Database Overview.
- Report includes file/database summary, schemas, tables, views, column definitions, and view SQL definitions.
- Reuses only column profiles already analyzed in the current session; report generation does not automatically profile every column.
- Added Japanese / English switching and print-friendly styling inside the generated report.

### Privacy

- Schema reports do not include table rows.
- Common values from completed column profiles are included and are disclosed in the Overview note before export.
- Generated reports have no external runtime dependency and use `connect-src 'none'`.

## [0.4.0] - 2026-09-03

### Added

- Added a global read-only SQL workspace.
- Added guarded one-statement execution for SELECT / WITH / VALUES / SHOW / DESCRIBE / DESC / EXPLAIN.
- Added Explain for SELECT-style statements.
- Added memory-only query history (up to 20 entries, cleared on file change).
- Added generic desktop/mobile SQL result rendering with full-value inspection.
- Added CSV / JSON export for the current SQL result.

### Changed

- SELECT-style SQL results are capped at the first 1,000 rows.
- Runtime hardening now also attempts to disable DuckDB external access.
- Mobile navigation now includes SQL as a fifth view.

## [0.3.0] - 2026-09-03

### Added

- Added a lightweight database overview shown immediately after opening a file.
- Added file size, schema/table/view/column counts, DuckDB version, and an object list to the overview.
- Added on-demand column analysis from the Columns view.
- Added NULL rate, estimated distinct count, numeric summary statistics, temporal ranges, text length statistics, and common-value summaries.
- Added a dedicated mobile Overview tab.
- Added profile-focused test fixture data and regression markers.

### Changed

- Opening a database no longer auto-selects the first relation; the overview is the initial post-open screen.
- Column analysis is explicit and cached so large databases are not profiled automatically.

## [0.2.2] - 2026-09-03

### Changed

- Updated the DuckDB Explorer icon to follow the SQLite Explorer-style layout more closely.
- Added a magnifying-glass motif to the icon while keeping the `DuckDB` label visible.
- Updated both `assets/favicon.svg` and the inline header icon to the same design.

## [0.2.1] - 2026-09-03

### Fixed

- Fixed standalone `file://` startup where a Blob Worker could not `fetch()` the embedded DuckDB WASM Blob URL (`blob:null/...`).
- Transfer the embedded WASM ArrayBuffer into the Worker and serve it through an in-worker Response bridge, so no WASM Blob fetch is required.
- Set runtime `connect-src` to `none` because DuckDB startup no longer requires Blob fetching.

### Changed

- Updated the favicon and header app icon so the icon itself includes the `DuckDB` name.

## [0.2.0] - 2026-09-03

### Added

- Free-text search across the selected table or view.
- Column filters for contains, equals, not-equals, prefix, suffix, NULL, and non-NULL conditions.
- Column sorting from the data table header.
- Filtered row counts and filter-aware pagination.
- Full cell detail dialog with copy support.
- Mobile record-card data view with full-record details.
- CSV export for the currently visible page.
- JSON export for the currently visible page.
- Explicit NULL and nested-value presentation.
- Additional test-fixture coverage for search literals and BLOB values.

### Changed

- Data controls now keep search, filters, sort order, count, and pagination on the same query state.
- Search uses literal substring matching rather than SQL LIKE wildcard semantics.
- Help, README, app metadata, and release preparation scripts updated for v0.2.0.

## [0.1.0] - 2026-09-03

### Added

- Initial DuckDB Explorer implementation.
- Local `.duckdb` / `.db` file opening with DuckDB-Wasm.
- Read-only database access.
- Schema, table, and view browser.
- 100-row paginated data viewer.
- Column definition viewer.
- Desktop and mobile layouts.
- Japanese and English UI.
- Embedded dependency configuration for DuckDB-Wasm and Apache Arrow.
- Deterministic DuckDB test fixture and Windows generation scripts.
