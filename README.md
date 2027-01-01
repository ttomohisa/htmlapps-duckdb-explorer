# DuckDB Explorer

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-duckdb-explorer/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-duckdb-explorer/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

[日本語版 README](README.ja.md)

Open a DuckDB file to browse its tables, run read-only SQL or compare it with a second database. The app and its database engine fit in one HTML file. Your data stays on your device.

## 🚀 Live demo

### [Open DuckDB Explorer on GitHub Pages](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

GitHub Pages delivers the initial HTML. After it loads, the selected DuckDB file is registered with the embedded DuckDB-Wasm runtime and processed locally in the browser. The database file is not uploaded by the app.

[![Desktop: matching values highlighted after searching the orders sample for paid](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-duckdb-explorer/)

In the sample database, searching `main.orders` for `paid` returns 50 orders. The matching status is highlighted in each row. [On a phone](assets/screenshot-mobile.png), matching fields move to the top of each record card.

## Features

- **Database overview** — Inspect schemas, tables, views, columns, estimated row counts, file size, and DuckDB version before opening a relation.
- **Read-only data browser** — Page through 100 rows at a time with First / Previous / Next / Last, search, filter, sort, and inspect nested LIST / STRUCT / MAP values without modifying the source database.
- **On-demand column analysis** — Run NULL counts, estimated distinct counts, numeric summaries, date ranges, text-length summaries, and common-value checks only when requested.
- **Guarded read-only SQL** — Run one `SELECT` / `WITH` / `VALUES` / `SHOW` / `DESCRIBE` / `DESC` / `EXPLAIN` statement at a time. SELECT-style results are capped at 1,000 rows.
- **Data dictionary HTML** — Save selected tables or views as a shareable list of columns, types and nullability. A separate full report includes the view definitions and profiles you have already run.
- **Structural database comparison** — Compare schemas, tables, views, column definitions (including order), view SQL, and estimated row-count changes between two local DuckDB files. This does not scan for changed rows. To check a known record, compare it separately by key.
- **Japanese / English UI** — Desktop and smartphone layouts are included.
- **Fully local runtime** — The distributed HTML contains the required runtime assets and uses a CSP with `connect-src 'none'`.

## Quick start

### Use the web demo

Open the [GitHub Pages demo](https://ttomohisa.github.io/htmlapps-duckdb-explorer/). No installation or account is required.

### Download for offline use

Download either HTML file from the [latest GitHub Release](https://github.com/ttomohisa/htmlapps-duckdb-explorer/releases/latest) and open it in Chrome or Edge. The readable and self-extracting versions contain the same app and runtime. Both include the orders sample. The release includes `SHA256SUMS.txt` for verifying either download.

### Build the release-equivalent standalone HTML

On Windows:

```bat
build-standalone.bat
```

The release preparation flow:

1. validates PowerShell scripts and repository contracts,
2. verifies the pinned npm dependency lock,
3. generates the two DuckDB regression fixtures,
4. downloads the pinned `explorer-minimal` artifact from the `ttomohisa/htmlapps-duckdb-wasm-builder` **v0.1.2 GitHub Release**,
5. verifies the Release ZIP SHA-256 and the matched browser API / EH Worker / WASM hashes and browser-smoke record,
6. builds `dist/index.html` and `dist/index.self-extract.html`, and
7. verifies that the generated release contains the pinned Builder runtime and blocks runtime network connections.

The exact Builder Release URL and SHA-256 values are pinned in [`duckdb-wasm-runtime.lock.json`](duckdb-wasm-runtime.lock.json). The first release build needs network access to obtain pinned build dependencies and the Builder Release archive. Cached copies are reused on later builds.

After building, `dist/index.html` can be opened directly with `file://` and used without a network connection.

## Usage

[See the file chooser](assets/start-desktop.png). Use **?** for instructions, limitations and app information. The version, license and build time (UTC) are at the end of Help.

1. Choose or drop your `.duckdb` / `.db` file. **Open sample database** opens the bundled `main.orders` table directly.
2. Your own file opens in **Overview**, where you can select a table or view. The overview uses catalog estimates for table sizes.
3. Press `/` to search tables and views by name or schema. Enter `main.orders` and press Enter to open the first match and focus the value search.
4. Type `paid` in the value search to find matching rows across all columns. Matches are highlighted in the table and on phone record cards. Use the filter for numeric bounds or inclusive dates, and sort using a column header or the phone’s sort control.
5. Run column analysis only for columns you want to inspect.
6. Use **SQL** for guarded read-only statements.
7. Use **Overview** to export a dictionary, compare database structures or look up a particular record in two files.

The first page displays up to 100 rows. Choose **Count rows** or **Last** to calculate an exact count when needed. Dates and timestamps share the same text representation across the viewer, SQL, CSV and JSON. For example, the first order was placed at `2025-01-01T11:00:00`. Timezone-aware timestamps use UTC with a `Z` suffix. For a `TIME WITH TIME ZONE` column, use `CAST(column_name AS VARCHAR)` in SQL to inspect its original offset.

### Viewer export

Choose **Export** below the results and select CSV or JSON. Paging and the optional exact row count are also below the results.

CSV / JSON export from the data viewer saves only the current successfully loaded page. Export is unavailable while a page, search, filter, or sort request is pending, after a failure, or when no rows match. Switching Japanese/English preserves loading and error states. Select the relation again to reload after a failure. Nested values are serialized safely, including own keys such as `__proto__` in JSON exports and full record details; CSV includes a UTF-8 BOM. First / Previous / Next / Last page controls are unavailable while search or loading is pending.

DECIMAL values retain their exact precision and scale in displayed values, details, and CSV. JSON exports them as strings, including nested LIST / ARRAY / STRUCT / MAP values. BLOB values retain their binary representation.

### Read-only SQL

The SQL workspace accepts one statement at a time and allows `SELECT`, `WITH`, `VALUES`, `SHOW`, `DESCRIBE` / `DESC`, and `EXPLAIN`. Choose **Explain** for a query even if it already starts with `EXPLAIN`. You can use names such as `SELECT 1 AS load` and `ORDER BY delete`. Put ambiguous names in double quotes.

DuckDB opens the database read-only. The app checks for writes, schema and settings changes, database attachments and multiple statements before execution. It also blocks calls to functions such as `read_csv`, `install_extension` and `query`. Empty results in Data and SQL disable CSV and JSON export.

Query history is memory-only and is cleared when another database is opened.

### Data dictionary HTML

For a handoff, choose **Shareable dictionary** in Overview, tick the tables or views the recipient needs, then choose **Save HTML**. Nothing is selected by default. Open the downloaded `dictionary.html` in any browser, even offline. The HTML lists only their qualified names and each column’s name, type and nullability. It omits the database filename, row counts, defaults, view definitions, profiles and row values, including from the HTML source. The export gives the type without its embedded details (for example, an ENUM without its list of values). Check the names you selected: a table or column name can itself be sensitive.

[Choose tables and views](assets/dictionary-selection-en.png) · [See the saved dictionary](assets/dictionary-report-en.png)

Keep the full dictionary for your own inspection. It includes database and file details, column defaults, view SQL and any profiles already run. It does not export rows, but a default, SQL expression or common-value list can reveal data.

### Structural comparison

Use the comparison action in **Overview** to select the second file. Dropping a file onto the workspace replaces the primary database instead.

Structural comparison uses catalog metadata rather than comparing rows. If a later comparison fails, any structural results still on screen are labeled as the previous comparison.

### Look up a record in two databases

After selecting the second database, expand **Compare one record by key**. Choose a table with the same schema and name in both files (not a view), then a common scalar key column. The open database is the “before” side; the selected file is “after”. With the [sample](test-data/browser-kitty-sample.duckdb) and [after file](test-data/browser-kitty-sample-after.duckdb), choose the shared table `main.orders` and `order_id` = `1`. The status changed from `paid` to `shipped`, and the subtotal from `24.35` to `20.00`.

Enter the key as DuckDB displays it as text; case, spaces and an empty string matter. To look up SQL NULL, select the NULL option instead. Only a key that matches exactly one record on each side yields a field comparison. The result lists changed columns, not every field. Long values are compared in full; very long ones appear as excerpts. No match is not a row full of NULLs; more than one match is not a reason to pick the first. This lookup does not find all changes between the files or modify either database. [See the result for order 1](assets/record-lookup-en.png).

## Release runtime provenance

The release build does **not** take only a WASM file and combine it with unrelated npm assets. It uses the matched set published by `htmlapps-duckdb-wasm-builder` v0.1.2:

- `duckdb-browser.cjs`
- `duckdb-browser-eh.worker.js`
- `duckdb-eh.wasm`

The GitHub Release archive is pinned by SHA-256. Its Builder manifest, verification record, browser smoke-test status, manifest hash, and the SHA-256 of all three runtime files are checked again before they are embedded.

The runtime download happens only during the build. The generated application itself still requires no external runtime connection and keeps `connect-src 'none'`.

For Builder development, `build-standalone.ps1` still accepts an explicit `-DuckDBWasmArtifactDir`, but official CI and GitHub Pages builds use `scripts/prepare-release.ps1`, which resolves the pinned GitHub Release artifact.

## GitHub Pages

The repository workflow builds the same pinned release runtime used by the local release flow and deploys `dist/` to GitHub Pages.

1. In the repository, open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Merge the reviewed pull request into `main`. An initial Pages-only deployment of an untagged version can be run manually from `main`; this does not publish a Release.

See [docs/GITHUB_PAGES.md](docs/GITHUB_PAGES.md).

## Development and build layout

```text
.
├─ src/index.template.html
├─ dependencies.json
├─ dependencies.lock.json
├─ duckdb-wasm-runtime.lock.json        # Pinned Builder Release + hashes
├─ build-standalone.bat                 # Canonical release-equivalent Windows build
├─ build-standalone.ps1                 # Low-level development build engine
├─ test-data/                           # Base + comparison fixtures
├─ scripts/
│  ├─ prepare-release.ps1
│  ├─ fetch-duckdb-wasm-runtime.ps1
│  ├─ verify-custom-duckdb-wasm.ps1
│  └─ check-release.ps1
├─ assets/
│  ├─ favicon.svg
│  ├─ screenshot.png
│  ├─ screenshot-en.png
│  ├─ screenshot-mobile.png
│  └─ start-desktop.png
└─ dist/
```

`build-standalone.bat` is the canonical Windows build entry point and produces the release-equivalent standalone files with the pinned Builder runtime. The underlying `build-standalone.ps1` remains available for low-level development builds.

To force re-download of pinned build inputs:

```bat
build-standalone.bat -ForceDownload
```

## Privacy and runtime network protection

The selected database is processed inside the browser. The app does not upload database files, search text, filters, SQL text, query history, or SQL results.

The runtime CSP contains `connect-src 'none'`. There is no analytics or telemetry. Only the language preference is saved. If browser storage is unavailable, language switching still works for the current session.

Build-time downloads from npm and the Builder GitHub Release are development/release operations and are separate from runtime processing of user files.

## Limitations

- The app is read-only and does not edit DuckDB files.
- Viewer CSV / JSON export is limited to the currently displayed page.
- SELECT-style SQL display/export is capped at 1,000 rows.
- The record lookup checks one key at a time. There is no whole-database row diff.
- Column profiling is on demand and does not automatically analyze every column.
- Only the full dictionary includes completed column profiles and their common values.
- Databases that depend on incompatible DuckDB versions or optional extensions may not open in the browser build.
- Large databases, expensive views, searches, profiles, or comparisons can consume substantial memory/CPU.
- When you open the downloaded HTML directly (`file://`), some browsers cannot pass a local database file to the worker. On a file-read error (`NotReadableError`), the app can retry with a read-only in-memory copy of a file up to 32 MiB. Larger files are not copied: use Chrome/Edge or open the app via HTTPS and select the file again. **32 MiB is not a general database size limit.**
- Chrome and Edge are the primary targets. Firefox and Safari are best-effort.

## Dependencies

| Library / runtime | Version | License | Purpose |
| --- | ---: | --- | --- |
| DuckDB-Wasm API baseline | 1.32.0 | MIT | Browser DuckDB API compatibility |
| `htmlapps-duckdb-wasm-builder` `explorer-minimal` | v0.1.2 | generated from DuckDB-Wasm/DuckDB | Matched browser API / EH Worker / WASM used by release builds |
| `apache-arrow` | 17.0.0 | Apache-2.0 | Arrow result decoding and browser-side data handling |

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Automatic GitHub Release after merging

A release merge to `main` builds the readable and self-extracting HTML once and deploys them to GitHub Pages. To publish a release, increment `app.config.json` to a new `MAJOR.MINOR.PATCH` and add its notes to `CHANGELOG.md`. GitHub Pages must use **GitHub Actions**, and the publishing job needs permission to write releases.

Before publishing, the workflow compares both live Pages files with that build. The version tag must point to the exact merge commit. The Release contains the two verified HTML files and `SHA256SUMS.txt` (no ZIP).

If publishing stops after a successful build, re-run **failed jobs** to reuse the same artifacts and build time. A documentation-only merge or manual run must not replace a tagged version with fresh build bytes. A conflicting tag or asset is an error, not a reason to overwrite a release.

## Release validation

Before merging a release PR, check that the version in `app.config.json` has a matching changelog section and is newer than the published release. Run `build-standalone.bat -ForceDownload` and complete the [release checklist](RELEASE_CHECKLIST.md) and [offline checks](VERIFY_OFFLINE.md).

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

### Relation-state regression tests

Run `node --test` from the repository root with Node.js 18 or later. The release build checks the template, both generated HTML variants and the tracked `duckdb-explorer.html` copy. The PR browser tests also open real DuckDB fixtures in Chromium at desktop and phone widths and exercise search, exports, SQL, comparison and offline sample loading.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## Accessibility

Screen readers can identify the tables and views panel and announce status messages. The navigation labels follow the language you select.
