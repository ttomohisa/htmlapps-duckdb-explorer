# DuckDB Explorer — App Specification

## Version

v1.2.4

## Goal

Open a local DuckDB database file and quickly understand its structure and contents without installing a database client, creating an account, or uploading the file.

DuckDB Explorer is a file inspector first. It is not intended to become a full database IDE in this phase.

## Product scope

### Included

- `.duckdb` / `.db` file selection and drag & drop
- optional bundled sample database that opens directly to `main.orders` and works offline in both standalone variants
- verified `explorer-minimal` DuckDB-Wasm runtime embedded at release build time
- browser API, EH Worker, and WASM are downloaded together from the pinned `htmlapps-duckdb-wasm-builder` v0.1.2 GitHub Release artifact and verified before embedding
- On `file://`, a worker file-handle `NotReadableError` can retry from a read-only memory buffer for files ≤32 MiB, including a comparison file. Never buffer larger files, ordinary invalid databases, or unrelated errors as a fallback. The normal handle path has no 32 MiB cutoff.
- database opened read-only
- lightweight database overview before relation selection
- schema grouping
- tables and views
- exact row count on demand for the current result
- row viewer with 100-row pagination and First / Previous / Next / Last controls
- free-text search across the selected relation
- column filters:
  - contains
  - equals
  - does not equal
  - starts with
  - ends with
  - is NULL
  - is not NULL
  - numeric lower/upper bounds and inclusive ranges
  - inclusive calendar bounds for dates and timestamps
- column sorting by clicking a header or selecting a column and direction on mobile
- filtered row count and pagination using the same query conditions
- column name, data type, nullability, and default value
- on-demand analysis for a selected column:
  - total / non-NULL / NULL count and NULL rate
  - estimated distinct count with `approx_count_distinct`
  - numeric min / max / average / approximate median and quartiles
  - temporal min / max
  - text length statistics
  - common values for text, categorical, temporal, and low-cardinality numeric columns
- nested value rendering for LIST / STRUCT / MAP and similar Arrow values
- full cell detail dialog
- full mobile record detail dialog
- visible-page CSV export
- visible-page JSON export
- standalone schema/data-dictionary HTML report
  - lightweight DB/file summary
  - schemas, tables, views, column definitions
  - view SQL definitions from `duckdb_views()`
  - only column profiles already computed in the current session
  - no table row export
  - Japanese / English switch and print CSS
- separate shareable dictionary HTML: include only the qualified names of the selected tables/views and the name, data type and nullability of each of their columns
- guarded read-only SQL workspace
  - one statement at a time
  - SELECT / WITH / VALUES / SHOW / DESCRIBE / DESC / EXPLAIN
  - Explain action for SELECT / WITH / VALUES and already prefixed EXPLAIN statements, without adding a second EXPLAIN
  - memory-only query history, maximum 20 entries
  - SQL result display capped at 1,000 rows
  - CSV / JSON export of the current SQL result
- structural comparison against a second local DuckDB file
  - schema/table/view added and removed
  - object type and view-definition changes
  - column added/removed/position/type/nullability/default changes
  - estimated table row-count changes from catalog metadata
  - no exhaustive row-data diff
- read-only keyed lookup across two local files for a single record: distinguish missing and non-unique matches from two unique records; show field changes for a unique pair
- file size/name display
- Japanese / English UI
- desktop table layout
- search, export, and paging controls wrap within the data panel at desktop and smartphone widths in both Japanese and English; exports never overlap the pager, including long page counts
- mobile record-card layout
- user-facing loading and failure states

### Not included

- write SQL / DDL / database-changing SQL
- unrestricted arbitrary SQL
- automatic profiling of every column
- whole-table export
- Parquet export
- charts
- automatic adoption of an unverified custom DuckDB-Wasm binary

## Runtime/privacy contract

- The selected database file is registered with DuckDB-Wasm through the browser File API.
- The database is opened with `DuckDBAccessMode.READ_ONLY`.
- The application never uploads the selected database.
- Runtime HTTP/HTTPS/WebSocket access is not required or allowed.
- `blob:` is used for the embedded Worker and embedded script loading. DuckDB WASM bytes are transferred into the Worker and are not fetched through a Blob URL.
- No analytics or telemetry.
- No database contents, search text, filters, SQL text/history, or query results are persisted in localStorage.
- Only the UI language preference is persisted. If the browser blocks storage, opening a database and switching languages still work; the choice is not guaranteed to survive a reload.
- Release builds fetch the pinned `htmlapps-duckdb-wasm-builder` v0.1.2 `explorer-minimal` Release archive during the build step.
- The Release archive SHA-256 is pinned in `duckdb-wasm-runtime.lock.json`. After extraction, `manifest.json`, `verification.json`, browser-smoke status, profile/API compatibility, manifest hash, and the API / Worker / WASM SHA-256 values are rechecked.
- This build-time download does not change the runtime privacy contract: the generated app still uses `connect-src 'none'` and performs no runtime external network access.

## Main flow

1. Startup shows a file chooser with no database open and a short description of what can be inspected; the full instructions are in Help. Selecting or dropping a local file opens its overview. Choosing the sample explicitly opens `main.orders`. The DuckDB worker starts only after a source is selected.
2. The embedded DuckDB-Wasm runtime starts.
3. The file is registered and opened read-only.
4. Catalog metadata is read from `duckdb_tables()` / `duckdb_views()` and a lightweight database overview is shown.
5. No exact count is run across every table during database open.
6. The user can open a relation from the overview directory or search the catalog by schema and relation name. `/` focuses catalog search. Enter opens its first match and focuses value search. Clearing a catalog search restores the user's collapsed schema groups.
7. The viewer loads column metadata and previews up to 100 rows. An extra row establishes whether Next is available.
8. Value search filters rows across all columns and highlights matching text in visible scalar previews. The viewer also supports typed filters, sorting, full value details and column definitions. Paging, exact count and the current-page export menu sit below the results.
9. From Columns, user can explicitly analyze one column at a time.
10. User can export only the currently visible page to CSV or JSON.
11. User can open SQL from the global navigation and run one guarded read-only statement.
12. SELECT-style SQL results are capped at 1,000 displayed rows; Explain output and metadata statements are shown directly.
13. SQL history remains in memory only until another database file is opened.
14. From Overview, the user can save a full data dictionary or select relations for a shareable HTML dictionary.
15. Full report generation reads metadata only and reuses column profiles already present in memory; it does not automatically profile all columns or export table rows.
16. Dropping a file into the workspace replaces the primary database; while a dialog is open the app ignores file drops. From Overview, use the comparison action to select a second DuckDB file for structural metadata comparison. A separate, explicit record lookup compares values for one key, without computing a diff over every record.
17. The pinned Builder Release runtime is a build-time concern and is not exposed as an end-user setting.

## Search and filtering rules

- Free-text search converts each selected-relation column to `VARCHAR`, lowercases it, and checks for a literal substring with DuckDB `contains()`.
- Search terms are inserted as escaped SQL literals; `%` and `_` are treated as ordinary characters rather than wildcard syntax.
- Filters are built only from column names read from `information_schema.columns`.
- Column identifiers are always quoted.
- User-entered filter values are always escaped as SQL string literals.
- Search and filters are ANDed together; the free-text search itself matches if any column contains the term.
- Sorting is applied after filtering and before pagination.
- Filtered count and page rows use the same WHERE clause.

### Relation result ownership

- Relation data has explicit `idle`, `loading`, `ready`, and `error` phases.
- Starting a page, search/filter count, sort, or relation request clears cached rows and export readiness.
- A result belongs to its database connection/file, relation, page/page size, search, filters, sort, and request generation. Results and errors from older requests cannot replace the current state.
- Rapid source replacements serialize database opening and invalidate earlier operations; late catalog/profile results cannot update the newly opened database.
- First / Previous and Next / Last are disabled at their corresponding boundaries; all four controls are blocked during pending search/loading. Boundary navigation uses exact BigInt offsets, including a partial last page.
- Editing a debounced search immediately blocks stale exports and paging; switching relations or files cancels the pending search timer.
- Japanese/English changes re-render the current phase. They must not restore a previous page or hide the current error.
- CSV/JSON export and cell/record details require a successful current result. Empty successful results show no rows and disable exports in both Data and SQL. Skip zero-row Arrow batches even when a nested column (STRUCT, LIST, MAP or UNION) has no child buffers. Keep the schema and any rows from other batches.
- A failed search or filter shows a query error with technical details. Errors reading a relation or its columns are distinct from errors opening the file.
- A new request can recover from an error; selecting the relation again reloads its metadata and first page.
- Data dictionary creation captures the source connection, file, objects, overview and completed profiles before issuing asynchronous metadata queries. Changing the source invalidates the export; no old report may download or unlock a new report task.
- Column profiling passes the captured connection and selected relation into both the aggregate query and the follow-up top-values query; it never queries the replacement file mid-analysis.
- PR Chromium tests open both generated `.duckdb` fixtures in desktop and mobile layouts and cover rows, read-only SQL, data dictionary, schema comparison, database replacement, and no runtime external requests.

## SQL safety rules

- SQL is checked client-side before being passed to DuckDB.
- Exactly one statement is allowed. A single trailing semicolon is accepted.
- Allowed leading statement types: `SELECT`, `WITH`, `VALUES`, `SHOW`, `DESCRIBE`, `DESC`, `EXPLAIN`.
- Reject writes, DDL, attachment/extension commands, environment changes and transactions, including writes after WITH or EXPLAIN. Accept command words used as identifiers in contexts such as `SELECT 1 AS load`, `t.update` and `ORDER BY delete`. For ambiguous names, suggest double quotes.
- Reject calls to dynamic SQL, extension installation/loading and known external file readers (including `query`, `install_extension`, `read_csv`, `read_parquet`, `parquet_scan`, `read_json` and `read_blob`). Match the function name even when qualified or double-quoted. Ordinary columns and aliases can have the same names.
- Ignore comments and literal contents, including dollar-quoted strings (`$$...$$`, `$tag$...$tag$`). A trailing semicolon may be followed by comments.
- The source database remains opened with `DuckDBAccessMode.READ_ONLY`.
- DuckDB extension auto-install / auto-load, community extensions, and external access are disabled when the runtime supports those settings.
- Runtime CSP remains `connect-src 'none'`.

## Export rules

The data viewer exports the currently visible page only, keeping browser memory usage bounded for large relations.

CSV:

- includes a header row
- uses UTF-8 BOM for spreadsheet compatibility
- nested values are serialized as JSON text in a cell
- NULL becomes an empty CSV field

JSON:

- exports an array of objects
- DECIMAL values are materialized using Arrow field metadata before display/export, preserving sign, all digits, and declared scale without conversion to Number/DOUBLE; JSON uses strings, including nested LIST/ARRAY/STRUCT/MAP values
- Genuine BLOB values retain binary display and `{bytes:[...]}` JSON serialization; DATE uses calendar text, naive TIMESTAMP uses ISO local date/time, and timezone-aware TIMESTAMP uses a UTC `Z` suffix across display, CSV and JSON
- BigInt values are converted to decimal strings
- Date values are converted to ISO strings
- nested values are recursively normalized
- column names and nested object/Map keys such as `__proto__`, `constructor`, and `toString` remain own data properties in relation/SQL JSON exports and full record details; Arrow STRUCT/MAP entries are read before lossy `toJSON()` conversion and object prototypes are unchanged

Viewer exports include the source database name, schema, relation, and page number. SQL exports use the source database name plus `sql-result` and contain only the displayed SQL result (maximum 1,000 rows).

Full schema report HTML:

- contains file/DB summary, object metadata, column metadata, and view definitions
- reuses only column profiles already computed in this session
- does not trigger automatic profiling across all columns
- does not include table rows
- may include common values from completed column profiles
- contains no external runtime dependencies and uses its own `connect-src 'none'` CSP
- supports Japanese / English switching and printing

Shareable dictionary HTML uses a separate, allowlisted data model. Export only the selected schema-qualified relation names and their column names, SQL type labels and nullability. If a literal dot would obscure a schema/name boundary, quote the relevant name components in the chooser and report. Start with no selection and disable saving until at least one object is selected. Type labels omit ENUM members and nested STRUCT/MAP/UNION definitions, and unknown type names are not exported verbatim. The downloaded dictionary.html is static and needs no network connection. Exclude source filenames, unselected relations, row estimates, defaults, view SQL, profile results, common values and row data from both the visible output and its source. It is not an anonymizer: names themselves can disclose information.

## Pinned DuckDB-Wasm release build path

- `build-standalone.bat` is the canonical release entry point.
- `scripts/fetch-duckdb-wasm-runtime.ps1` downloads `duckdb-wasm-explorer-minimal-v0.1.2.zip` from the pinned `ttomohisa/htmlapps-duckdb-wasm-builder` v0.1.2 GitHub Release unless the exact archive is already cached.
- `duckdb-wasm-runtime.lock.json` pins the Release URL, archive SHA-256, Builder version/profile, and the expected API / Worker / WASM and manifest SHA-256 values.
- The artifact must target the official 1.32.0 browser API, EH, single-thread execution, no SharedArrayBuffer requirement, and no loadable extensions.
- `verification.json` must report a passed Chromium smoke test.
- The actual browser API, EH Worker, and WASM SHA-256 values must match both manifest/verification records and the Explorer runtime lock; the manifest itself is hash-checked.
- The release build replaces the browser API, EH Worker, and WASM together; mixing files from different builds is rejected.
- The Builder manifest and verification record are copied into `dist/` for traceability.
- `build-standalone.ps1` still supports an explicit `-DuckDBWasmArtifactDir` for development, but GitHub Actions and GitHub Pages use the pinned Release path through `prepare-release.ps1`.

## Performance decisions

- Do not calculate exact counts for every table during database open. The overview uses catalog metadata only.
- Fetch 100 rows per page.
- Preview unknown-size results with a 101-row query. Infer the count at the last page. Count explicitly when the user requests it or jumps to Last. Search input remains mounted during updates.
- Debounce free-text search by 350 ms.
- Register the browser File handle rather than eagerly copying the whole database into JS memory.
- Reuse one DuckDB connection until another file is opened.
- Cancel stale UI results with a request-generation token when the user switches objects or changes conditions quickly.
- Column analysis runs only after explicit user action and is cached per opened database/relation/column.
- Whole-table export remains out of scope to avoid unexpectedly large browser allocations.
- SQL SELECT / WITH / VALUES results are wrapped in an outer 1,001-row limit and only the first 1,000 rows are retained for display/export.
- SQL history is capped at 20 entries and is never persisted.

## Error states

The app must distinguish:

- runtime preparation
- database opening
- catalog reading
- relation data loading
- database overview metadata fallback
- column analysis loading/failure
- search/filter query failure
- unsupported/corrupt database failure
- SQL validation failure
- SQL execution failure

Technical details stay in a collapsible `Details` section.

## Mobile behavior

The mobile UI uses a bottom navigation with:

- Objects
- Overview
- Data
- Columns
- SQL

Only one primary pane is shown at a time.

On phones, the first SQL record starts directly below the export toolbar. Only the record list occupies the remaining result space. Scrolling must reveal the last record above the bottom navigation, including at 390 × 844 CSS pixels.

The Data pane does not render the wide desktop table. It renders record cards instead:

- the first field heads each card and up to four more fields appear underneath. When searching, matching scalar fields take priority, including fields beyond the first five columns
- long values remain truncated inside the card
- the detail button opens all fields as formatted JSON
- search/filter/export controls wrap without page-level horizontal scrolling

## Test fixture

`test-data/browser-kitty-sample.sql` generates a deterministic database covering:

- pagination
- multiple schemas
- tables/views
- empty tables
- NULL
- date/time/numeric/boolean data
- LIST/STRUCT/MAP values
- unusual identifiers
- Japanese text
- long cell values
- literal `%` and `_` characters for search regression
- binary/BLOB data for cell detail regression
- low-cardinality, numeric, date, nullable, and all-NULL columns for column-analysis regression

## Runtime hardening

The DuckDB session attempts to disable `autoinstall_known_extensions`, `autoload_known_extensions`, and community extension loading. CSP remains the final network boundary.


## Database comparison

The comparison reads metadata from the currently open database and a second local DuckDB file.

Included differences:

- schema added / removed
- table / view added / removed
- table ↔ view type changes
- view SQL definition changes
- column added / removed
- column type changes
- nullable changes
- default-value changes
- table estimated row-count changes from DuckDB catalog metadata

Outside the scope of structural comparison:

- full row-by-row comparison
- automatic discovery of all added, removed or updated records
- value-level change export
- automatic writes or migrations

Structural comparison reads the secondary database’s metadata in a separate DuckDB-Wasm runtime using `DuckDBAccessMode.READ_ONLY` and local-only settings, then closes that runtime. A keyed lookup opens a temporary read-only secondary connection for its query. Comparison state is memory-only. At narrow or short viewport sizes, the file pair and comparison differences scroll together so the body is not reduced to a few lines. If the latest attempt fails after an earlier success, the retained result is labeled as the previous comparison, with the failure shown separately.

### Single-record lookup

After a successful structural comparison, the user can explicitly open a key lookup for a base table having the same schema and name in both databases. Views and tables present on only one side are not selectable. Select a common scalar key column (not necessarily a declared primary key) and enter one exact value in DuckDB’s text representation, or choose SQL NULL separately. Case and whitespace are significant; an empty string is not NULL.

The open file is the before side; the comparison file is the after side. A lookup returns zero, one or at least two matches per side. Show field differences only for a unique pair; do not pick one of several rows or substitute a NULL row for a missing record. Distinguish an absent column, SQL NULL and an empty string. The lookup compares complete values; display long strings as excerpts, with the first changed portion when available. Values longer than 180 UTF-16 code units and no longer than 32,768 can be expanded; above that, the comparison view shows excerpts only. This is a read-only lookup, not an exhaustive data diff or an export; DuckDB may need to scan the selected table for a key.

## Brand icon consistency

- Keep the original DuckDB Explorer header surface, divider, title color and database icon. Both languages use the same title size and font. The header contains no version badge. The language and Help controls remain visible at 320 CSS pixels.
- On desktop the file chooser retains the local-processing shield beside its heading; on phones the shield and app footer are hidden. The file picker and sample button remain available on both. Short, touch-first landscape screens (up to 1000 × 500 CSS pixels) also omit the shield, footer and desktop drop hint without changing the wider workspace layout.
- Brand backgrounds use #16624f with corner radii equal to exactly 25% of each background axis. Preserve foreground artwork, placement, and existing canvas padding across SVG assets, app headers, and embedded favicons.

## Dialog layout acceptance

- Help, filters, details and profiles fit the dynamic viewport. Dialog bodies scroll independently while the background document is locked.
- Long column titles wrap within a bounded, scrollable heading; the close control keeps its size and remains visible.
- Close Help with its ×, Escape or a click on the backdrop. Clicking inside or dragging from the dialog onto the backdrop must not dismiss it. On dismissal, keyboard focus returns to the opener. The last section of Help lists the app version, MIT license and actual build time in UTC (not the date the user opened the file).

- At desktop widths the data workspace stays centered with 24px minimum side margins and a maximum width of 1180px. Its height follows the available space between the header and footer. Short windows can scroll the document. On phones, the open database uses the available space above the bottom navigation. The active source and a labeled file picker are visible at both sizes. The catalog shows the read-only status. The first Help heading has no additional top margin beyond the dialog-body padding.
- Exported schema-report footers are not application page footers and remain unchanged.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## Accessible navigation and status

The tables and views panel has a name for assistive technology. Assistive technology can announce status messages. The catalog and mobile navigation names switch with the language between データベース / 表示 and Database / Views.
