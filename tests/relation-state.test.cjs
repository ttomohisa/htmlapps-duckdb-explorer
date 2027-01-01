const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

// Execute the production functions with a tiny DOM/query double. No database,
// WASM, browser, network, or duplicated application implementation is involved.
// Arrow-specific cases load the pinned library already embedded in the release.
const html = fs.readFileSync(process.env.APP_HTML || path.join(__dirname, '../src/index.template.html'), 'utf8');
const payload = html.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/);
const source = payload ? require('node:zlib').gunzipSync(Buffer.from(payload[1].trim(), 'base64')).toString('utf8') : html;
function actual(name, optional = false) {
  const start = source.search(new RegExp('^  (?:async )?function ' + name + '\\(', 'm'));
  if (optional && start < 0) return '';
  assert.ok(start >= 0, `Production function ${name} exists`);
  const next = source.slice(start + 1).search(/^  (?:async )?function /m);
  return source.slice(start, next < 0 ? source.length : start + 1 + next).trim();
}
const functions = ['t', 'applyLanguage', 'renderColumns', 'renderRelationHead', 'escapeHtml', 'formatCount', 'sqlIdent', 'arrowRows', 'normalizeValue', 'safeValue', 'disposeDatabase', 'selectObject', 'buildWhereClause', 'buildOrderClause', 'refreshQuery', 'loadPage', 'renderCell', 'renderRelationPanel', 'mobileSortHtml', 'countRelationRows', 'bindRowSearch', 'renderFilterSummary', 'renderData', 'renderDataFromCache', 'bindDataControls', 'csvCell', 'safeFilenamePart', 'downloadText', 'exportVisible', 'renderRelationError', 'exportSqlResult', 'downloadSqlText', 'openRowDetail', 'openSqlRowDetail'];
const stateHelpers = ['searchHighlighter', 'numericFilterType', 'isArrowRecord', 'arrowDecimalText', 'arrowCalendarDate', 'arrowTemporalText', 'arrowValueReader', 'arrowMapKeyReader', 'relationRequestKey', 'isRelationRequestCurrent', 'hasCurrentRelationResult', 'beginRelationLoad', 'renderRelationState', 'setRelationError', 'openCellDetail', 'openSqlCellDetail', 'renderSqlCell'];
function element() {
  const listeners = new Map();
  return { innerHTML: '', textContent: '', value: '', disabled: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, querySelectorAll() { return []; }, append() {}, remove() {}, click() { return this.fire('click'); }, close() {}, showModal() {}, focus() {}, addEventListener(type, fn) { listeners.set(type, fn); }, fire(type, event = {}) { return listeners.get(type)?.({target:this, ...event}); } };
}
function setup(Arrow) {
  const nodes = new Map(), dynamicNodes = [], timers = new Map(), downloads = [], blobs = new Map(), toasts = [];
  let timerId = 0;
  const dataPanel = element();
  function trackMarkup(container) {
    let markup = '';
    const children = new Map(), controls = [];
    Object.defineProperty(container, 'innerHTML', {
      get() {
        return markup.replace(/(<div\b[^>]*\bid="([^"]+)"[^>]*>)(<\/div>)/g,
          (whole, open, id, close) => open + (children.get(id)?.innerHTML || '') + close);
      },
      set(html) {
        for (const [id, child] of children) {
          if (child.clearMarkup) child.clearMarkup();
          nodes.delete(id);
        }
        children.clear();
        for (const entry of controls) dynamicNodes.splice(dynamicNodes.indexOf(entry), 1);
        controls.length = 0; markup = html;
        for (const match of html.matchAll(/<(button|th|input|select|div)\b([^>]*)>/g)) {
          const [, tag, attrs] = match, node = element(), selectors = [];
          const id = attrs.match(/\bid="([^"]+)"/)?.[1];
          if (id) {
            if (tag === 'div') trackMarkup(node);
            node.value = attrs.match(/\bvalue="([^"]*)"/)?.[1] || '';
            node.disabled = /\bdisabled\b/.test(attrs); nodes.set(id, node); children.set(id,node);
          }
          for (const attr of attrs.matchAll(/data-([a-z-]+)(?:="([^"]*)")?/g)) {
            node.dataset[attr[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = attr[2] || '';
            selectors.push('[' + 'data-' + attr[1] + ']');
          }
          if (/class="cell-btn"/.test(attrs)) selectors.push('.cell-btn');
          if (selectors.length) {const entry={node,selectors};dynamicNodes.push(entry);controls.push(entry);}
        }
      }
    });
    container.clearMarkup = () => { container.innerHTML = ''; };
  }
  trackMarkup(dataPanel);
  const el = { dataPanel, columnsPanel: element(), profileDialog: element(), overviewView: element(), comparisonView: element(), sqlView: element(), emptyRelation: element(), relationView: element(), relationKicker: element(), relationName: element(), rowCount: element(), columnCount: element(), detailTitle: element(), detailMeta: element(), detailValue: element(), detailDialog: element() };
  const context = vm.createContext({ el, Blob, Date, Map, ArrayBuffer, Uint8Array, window: { innerWidth: 1000, Arrow }, console: { error() {} }, StandaloneAssets: { revoke() {} }, URL: { createObjectURL(blob) { const url = 'blob:' + blobs.size; blobs.set(url, blob); return url; }, revokeObjectURL() {} }, setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); }, document: { documentElement: {}, querySelectorAll(selector) { return dynamicNodes.filter(item => item.selectors.includes(selector)).map(item => item.node); }, body: element(), createElement() { const a = element(); a.click = () => downloads.push({ name: a.download, blob: blobs.get(a.href) }); return a; } }, $: id => ['langBtn', 'helpBtn'].includes(id) ? element() : nodes.get(id), toast: message => toasts.push(message), renderObjectTree() {}, renderColumns() {}, renderRelationHead() {}, updateFilterDialogOptions() {}, setMobileSection() {} });
  const translations = source.slice(source.indexOf('  const I18N='), source.indexOf('  let lang='));
  assert.ok(translations.includes('helpTitle'), 'Real Japanese/English translations were extracted');
  const stateDeclaration = source.match(/^  const state=([^\n]+);$/m)[1];
  vm.runInContext(`${translations}\nlet lang='en'; globalThis.state=${stateDeclaration};\n${functions.map(name => actual(name)).join('\n')}\n${stateHelpers.map(name => actual(name, true)).join('\n')}`, context);
  const state = context.state;
  Object.assign(state, { selected: { schema: 'main', name: 'orders', type: 'table' }, columns: [{ column_name: 'id', data_type: 'INTEGER' }], file: { name: 'fictional.duckdb' }, totalRows: 2n, filteredRows: 2n, pageSize: 1n, viewMode: 'relation' });
  return { state, el, nodes, dynamicNodes, downloads, toasts, call: (name, ...args) => context[name](...args), language(lang) { vm.runInContext(`lang=${JSON.stringify(lang)}; applyLanguage()`, context); }, async flushTimers() { const pending = [...timers.values()]; timers.clear(); for (const fn of pending) await fn(); } };
}
function table(rows, fields = ['id']) { rows.schema = { fields: fields.map(name => ({ name })) }; return rows; }
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
async function ready(h, rows = [{ id: 1n }], fields = ['id']) { h.state.conn = { query: async () => table(rows, fields) }; await h.call('loadPage'); }
function assertUnavailable(h) { for (const format of ['json', 'csv']) h.call('exportVisible', format); assert.equal(h.downloads.length, 0, 'No stale rows may be downloaded'); }
function assertLoading(h) { assert.match(h.el.dataPanel.innerHTML, /spinner/); assert.doesNotMatch(h.el.dataPanel.innerHTML, /id="exportJson"|class="cell-btn"/); assertUnavailable(h); }

test('the relation title identifies the object and its separate context identifies its schema', async () => {
  const h = setup();
  await ready(h);
  assert.equal(h.el.relationName.textContent, 'orders');
  assert.match(h.el.relationKicker.textContent, /main/);
  assert.match(h.el.relationKicker.textContent, /table/i);
});

test('exports share a keyboard-accessible disclosure outside the search and filtering controls', async () => {
  const h = setup();
  await ready(h);
  const toolbar = h.nodes.get('relationActions').innerHTML;
  assert.doesNotMatch(toolbar, /exportJson|exportCsv|countRows/);
  assert.match(h.el.dataPanel.innerHTML, /<button[^>]*popovertarget="relationExportMenu"/);
  assert.match(h.el.dataPanel.innerHTML, /<div[^>]*id="relationExportMenu"[^>]*popover/);
  assert.ok(h.nodes.get('exportJson'));
  assert.ok(h.nodes.get('exportCsv'));
});

test('numeric table cells align by type and mobile records start with the first actual field', async () => {
  const h = setup();
  h.state.columns = [{column_name:'id',data_type:'BIGINT'}, {column_name:'label',data_type:'VARCHAR'}];
  await ready(h, [{id:23n,label:'sample'}], ['id','label']);
  const rows = h.nodes.get('relationRows').innerHTML;
  assert.match(rows, /<td class="numeric-cell"><button[^>]*data-column="id"/);
  assert.doesNotMatch(rows, /<td class="numeric-cell"><button[^>]*data-column="label"/);
  const mobile = rows.slice(rows.indexOf('class="record-list"'));
  assert.ok(mobile.indexOf('>23<') >= 0 && mobile.indexOf('>23<') < mobile.indexOf('data-row-detail'));
});

test('desktop and mobile highlight literal case-insensitive values and keep exports intact', async () => {
  const h=setup();
  h.state.search='a[+]<';
  const value='Before A[+]<script> and a[+]<after';
  await ready(h,[{id:value}]);
  const rows=h.nodes.get('relationRows').innerHTML;
  const expected='Before <mark>A[+]&lt;</mark>script&gt; and <mark>a[+]&lt;</mark>after';
  assert.equal(rows.split(expected).length-1,2);
  assert.doesNotMatch(rows,/<script>/i);
  h.call('exportVisible','json');
  assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()),[{id:value}]);
});

test('phone previews show a matching column beyond the fifth field and keep the row identifier', async () => {
  const h=setup(), row={id:17, customer:3, date:'2025-01-01', status:'paid', subtotal:20, tax:2, note:'Manual review'};
  h.state.search='review';
  await ready(h,[row],Object.keys(row));
  const mobile=h.nodes.get('relationRows').innerHTML.split('class="record-list"')[1];
  assert.match(mobile,/record-head[^]*?>17<\/span>/);
  assert.match(mobile,/Manual <mark>review<\/mark>/);
  assert.equal((mobile.match(/class="record-field"/g)||[]).length,5);
});

test('a very long matching cell keeps its full text and bounds the number of highlight elements', () => {
  const value='a'.repeat(100_000),h=setup();
  const html=h.call('searchHighlighter','a')(value);
  assert.ok((html.match(/<mark>/g)||[]).length<1000);
  assert.equal(html.replace(/<\/?mark>/g,''),value);
});

// Removing the state/identity guard would make these tests expose old rows,
// the wrong page filename, a hidden error, or an out-of-order query result.
test('language changes keep a pending page loading and block both exports', async () => {
  const h = setup(); await ready(h); const q = deferred(); h.state.conn.query = () => q.promise; h.state.page = 1n;
  const pending = h.call('loadPage');
  for (const lang of ['ja', 'en', 'ja']) { h.language(lang); assertLoading(h); }
  q.resolve(table([{ id: 2n }])); await pending;
  h.language('en'); assert.match(h.el.dataPanel.innerHTML, /Page 2 of 2/); h.call('exportVisible', 'json');
  assert.equal(h.downloads[0].name, 'fictional-main-orders-page-2.json');
  assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '2' }]);
});
test('opening a relation previews one extra row without running a full count', async () => {
  const h = setup(), issued = [];
  h.state.conn = { query: async sql => {
    issued.push(sql);
    if (sql.includes('information_schema')) return table([{column_name:'id', data_type:'INTEGER'}]);
    if (sql.includes('count(*)')) return table([{row_count:3n}], ['row_count']);
    return table([{id:1n},{id:2n}]);
  }};
  await h.call('selectObject', h.state.selected);
  assert.equal(issued.some(sql=>sql.includes('count(*)')), false);
  assert.match(issued.at(-1), /LIMIT 2 OFFSET 0/);
  assert.equal(h.state.filteredRows, null);
  assert.equal(h.nodes.get('nextPage').disabled, false);
  h.call('exportVisible','json');
  assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{id:'1'}]);
});

for (const total of [0, 99, 100, 101, 200]) test(`preview discovers the last page without COUNT for ${total} rows`, async () => {
  const h=setup(), issued=[];
  Object.assign(h.state,{totalRows:null,filteredRows:null,pageSize:100n});
  h.state.conn={query:async sql=>{
    issued.push(sql);
    const [,limit,offset]=sql.match(/LIMIT (\d+) OFFSET (\d+)$/);
    const n=Math.min(Number(limit),total-Number(offset));
    return table(Array.from({length:n},(_,i)=>({id:i+Number(offset)+1})));
  }};
  await h.call('loadPage');
  assert.equal(h.state.lastRows.length,Math.min(100,total));
  if(total>100){assert.equal(h.state.filteredRows,null);await h.nodes.get('nextPage').click()}
  assert.equal(h.state.filteredRows,BigInt(total));
  assert.equal(h.nodes.get('nextPage').disabled,true);
  assert.ok(issued.every(sql=>!sql.includes('count(*)')));
});

test('a late explicit count cannot replace newer search results or jump to the old last page',async()=>{
  const h=setup(),count=deferred();
  Object.assign(h.state,{filteredRows:null,totalRows:null});
  await ready(h,[{id:1n},{id:2n}]);
  h.state.conn.query=()=>count.promise;
  const pending=h.call('countRelationRows',true);
  h.state.search='new';
  h.state.conn.query=async()=>table([{id:10n}]);
  await h.call('refreshQuery');
  count.resolve(table([{row_count:42n}],['row_count']));await pending;
  assert.equal(h.state.page,0n);
  assert.equal(h.state.filteredRows,1n);
  assert.equal(h.state.lastRows[0].id,10n);
});

test('search box keeps its identity during and after a result refresh', async () => {
  const h = setup(); await ready(h);
  const input = h.nodes.get('rowSearch');
  input.value='pa'; input.fire('input');
  await h.flushTimers();
  assert.equal(h.nodes.get('rowSearch'), input);
});

test('mobile sorting uses the same column and direction as desktop sorting', async () => {
  const h = setup(); await ready(h);
  const sort = h.nodes.get('mobileSort'); assert.ok(sort);
  sort.value = 'desc:0'; await sort.fire('change');
  assert.equal(h.state.sort.column,'id'); assert.equal(h.state.sort.direction,'desc');
});

test('a failed page keeps its error across languages and can be retried', async () => {
  const h = setup(); await ready(h); h.state.page = 1n; h.state.conn.query = async () => { throw new Error('Fictional page failure'); }; await h.call('loadPage');
  for (const lang of ['ja', 'en']) { h.language(lang); assert.match(h.el.dataPanel.innerHTML, /error-card/); assert.match(h.el.dataPanel.innerHTML, /Fictional page failure/); assertUnavailable(h); }
  h.state.conn.query = async () => table([{ id: 2n }]); await h.call('loadPage'); h.language('ja');
  assert.doesNotMatch(h.el.dataPanel.innerHTML, /error-card/); h.call('exportVisible', 'json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '2' }]);
});
test('failed searches keep a query-specific error and never report a failed database open', async () => {
  const h = setup(); await ready(h);
  h.state.search = 'needle';
  h.state.conn.query = async () => { throw new Error('Fictional search failure'); };
  await h.call('refreshQuery');
  for (const [lang, message] of [['ja', /検索.*失敗/], ['en', /Could not search/]]) {
    h.language(lang);
    assert.match(h.el.dataPanel.innerHTML, message);
    assert.match(h.el.dataPanel.innerHTML, /Fictional search failure/);
    assert.doesNotMatch(h.el.dataPanel.innerHTML, /データベースを開けません|Could not open this database/);
    assertUnavailable(h);
  }
});
for(const condition of ['search','filter','sort']) test(`${condition} refresh previews the current rows through language changes`,async()=>{
  const h=setup(); await ready(h); h.state.page=1n;
  if(condition==='filter')h.state.filters=[{column:'id',operator:'equals',value:'2'}];
  else h.state.search='2';
  if(condition==='sort')h.state.sort={column:'id',direction:'desc'};
  const rows=deferred(),issued=[];
  h.state.conn.query=sql=>{issued.push(sql);return rows.promise};
  const pending=h.call('refreshQuery',condition!=='sort');h.language('ja');assertLoading(h);
  rows.resolve(table([{id:2n}]));await pending;
  assert.equal(issued.length,1);assert.match(issued[0],/ WHERE /);
  if(condition==='sort')assert.match(issued[0],/ORDER BY "id" DESC NULLS LAST LIMIT 1 OFFSET 1/);
  else assert.match(issued[0],/LIMIT 2 OFFSET 0/);
  h.call('exportVisible','json');assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()),[{id:'2'}]);
});
test('preview failure remains an error, never a cached successful page', async () => {
  const h = setup(); await ready(h); h.state.search = 'fictional'; h.state.conn.query = async () => { throw new Error('Fictional count failure'); }; await h.call('refreshQuery');
  h.language('ja'); assert.match(h.el.dataPanel.innerHTML, /Fictional count failure/); assertUnavailable(h);
});
for (const outcome of ['success', 'failure']) test(`stale page ${outcome} cannot replace a newer result`, async () => {
  const h = setup(); await ready(h); const first = deferred(), second = deferred(); let index = 0;
  h.state.conn.query = () => ++index === 1 ? first.promise : second.promise;
  const a = h.call('loadPage'); h.state.page = 1n; const b = h.call('loadPage'); second.resolve(table([{ id: 2n }])); await b;
  if (outcome === 'success') first.resolve(table([{ id: 1n }])); else first.reject(new Error('Old failure'));
  await a; h.language('en'); assert.doesNotMatch(h.el.dataPanel.innerHTML, /Old failure/); h.call('exportVisible', 'json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '2' }]);
});
test('a changed request identity rejects rows even before the next debounced query', async () => {
  const h = setup(); await ready(h); const q = deferred(); h.state.conn.query = () => q.promise; const pending = h.call('loadPage'); h.state.search = 'newer';
  q.resolve(table([{ id: 99n }])); await pending; h.language('en'); assertLoading(h);
});
test('editing search immediately prevents exporting or relabeling the previous result', async () => {
  const h = setup(); await ready(h); const search = h.nodes.get('rowSearch'); search.value = 'fictional'; search.fire('input');
  assertUnavailable(h); for (const id of ['exportCsv', 'exportJson', 'firstPage', 'prevPage', 'nextPage', 'lastPage']) assert.equal(h.nodes.get(id).disabled, true, `${id} is disabled while search is pending`); h.language('ja'); assertLoading(h);
});
test('stale preview cannot supply a row count after the filter changes', async () => {
  const h = setup(); await ready(h); const count = deferred(); let calls = 0; h.state.search = 'old'; h.state.conn.query = () => { calls++; return count.promise; };
  const pending = h.call('refreshQuery'); h.state.search = 'new'; count.resolve(table([{ row_count: 99n }], ['row_count'])); await pending;
  assert.equal(calls, 1); assert.notEqual(h.state.filteredRows, 99n); assertUnavailable(h);
});
test('metadata load/failure stays loading/error across language changes', async () => {
  const h = setup(); await ready(h); const metadata = deferred(); h.state.conn.query = () => metadata.promise;
  const pending = h.call('selectObject', { schema: 'archive', name: 'fictional', type: 'view' }); h.language('ja'); assertLoading(h);
  metadata.reject(new Error('Fictional metadata failure')); await pending; h.language('en');
  assert.match(h.el.columnsPanel.innerHTML, /Could not read this table or view/);
  assert.match(h.el.dataPanel.innerHTML, /Fictional metadata failure/); assert.match(h.el.columnsPanel.innerHTML, /Fictional metadata failure/); assertUnavailable(h);
});
test('database disposal invalidates exports before asynchronous cleanup completes', async () => {
  const h = setup(); await ready(h); const close = deferred(); h.state.conn.close = () => close.promise; const pending = h.call('disposeDatabase');
  assertUnavailable(h); close.resolve(); await pending; assert.equal(h.state.lastRows.length, 0);
});
test('an empty current page stays empty after language changes and cannot export', async () => {
  const h = setup(); await ready(h); h.state.filteredRows = 0n; h.state.totalRows = 0n; h.state.conn.query = async () => table([]); await h.call('loadPage');
  h.language('en'); assert.equal(h.nodes.get('exportCsv').disabled, true); assert.equal(h.nodes.get('exportJson').disabled, true); assert.match(h.el.dataPanel.innerHTML, /No matching rows/); assert.doesNotMatch(h.el.dataPanel.innerHTML, /class="cell-btn"/); assertUnavailable(h);
});
test('current-page CSV serialization retains BOM, CRLF, BigInt, quotes, null and nested values', async () => {
  const h = setup(); await ready(h, [{ id: 7n, note: 'a,"b\n', blank: null, nested: { n: 9n } }], ['id', 'note', 'blank', 'nested']); h.language('ja'); h.call('exportVisible', 'csv');
  const bytes = Buffer.from(await h.downloads[0].blob.arrayBuffer()); assert.deepEqual([...bytes.subarray(0, 3)], [239, 187, 191]);
  assert.equal(bytes.toString('utf8'), '\uFEFFid,note,blank,nested\r\n7,"a,""b\n",,"{""n"":""9""}"');
});

test('page buttons load the matching page and filename repeatedly', async () => {
  const h = setup(); await ready(h); h.state.conn.query = async sql => table([{ id: /OFFSET 1$/.test(sql) ? 2n : 1n }]);
  await h.nodes.get('nextPage').click(); h.language('ja'); await h.nodes.get('prevPage').click(); h.language('en');
  h.call('exportVisible', 'json'); assert.equal(h.downloads[0].name, 'fictional-main-orders-page-1.json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '1' }]);
});
test('a search debounce cannot run against a newly selected relation', async () => {
  const h = setup(); await ready(h); const search = h.nodes.get('rowSearch'); search.value = 'old search'; search.fire('input');
  const issued = []; h.state.conn.query = async sql => { issued.push(sql); if (sql.includes('information_schema')) return table([{ column_name: 'id', data_type: 'INTEGER' }]); if (sql.includes('count(*)')) return table([{ row_count: 2n }], ['row_count']); return table([{ id: 2n }]); };
  await h.call('selectObject', { schema: 'archive', name: 'new_orders', type: 'table' }); const calls = issued.length; await h.flushTimers(); assert.equal(issued.length, calls);
  h.language('en'); h.call('exportVisible', 'json'); assert.equal(h.downloads[0].name, 'fictional-archive-new_orders-page-1.json');
});
for (const change of ['page', 'size', 'schema', 'relation', 'filter', 'sort', 'file', 'connection']) test(`cached exports require the current ${change} identity`, async () => {
  const h = setup(); await ready(h);
  if (change === 'page') h.state.page = 1n;
  if (change === 'size') h.state.pageSize = 100n;
  if (change === 'schema') h.state.selected.schema = 'archive';
  if (change === 'relation') h.state.selected.name = 'other';
  if (change === 'filter') h.state.filters.push({ column: 'id', operator: 'equals', value: '9' });
  if (change === 'sort') h.state.sort = { column: 'id', direction: 'desc' };
  if (change === 'file') h.state.file = { name: 'other.duckdb' };
  if (change === 'connection') h.state.conn = { query: async () => table([{ id: 9n }]) };
  assertUnavailable(h); h.language('en'); assertLoading(h);
});

test('sort-header activation refreshes ownership and preserves its page offset', async () => {
  const h = setup(); h.state.page = 1n; await ready(h); const q = deferred(); let issued = ''; h.state.conn.query = sql => { issued = sql; return q.promise; };
  const header = h.dynamicNodes.find(item => item.selectors.includes('[data-sort]')).node; header.fire('keydown', { key: 'Enter', preventDefault() {} }); h.language('ja'); assertLoading(h); assert.match(issued, /ORDER BY "id" ASC NULLS LAST LIMIT 1 OFFSET 1/);
  q.resolve(table([{ id: 2n }])); await new Promise(setImmediate); h.call('exportVisible', 'json'); assert.equal(h.downloads[0].name, 'fictional-main-orders-page-2.json');
});
test('removing a filter chip resets the page and cannot resurrect the previous filtered rows', async () => {
  const h = setup(); h.state.filters = [{ column: 'id', operator: 'equals', value: '1' }]; await ready(h); const q = deferred(); let issued = ''; h.state.conn.query = sql => { issued = sql; return q.promise; };
  const remove = h.dynamicNodes.find(item => item.selectors.includes('[data-remove-filter]')).node; remove.click(); h.language('en'); assertLoading(h); assert.equal(h.state.filters.length, 0); assert.doesNotMatch(issued, / WHERE /); assert.match(issued, /OFFSET 0$/);
  q.resolve(table([{ id: 2n }])); await new Promise(setImmediate); h.call('exportVisible', 'json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '2' }]);
});
test('relation reselection recovers a failed page through metadata and row reload', async () => {
  const h = setup(); await ready(h); h.state.conn.query = async () => { throw new Error('Fictional failure'); }; await h.call('loadPage'); h.language('ja');
  h.state.conn.query = async sql => sql.includes('information_schema') ? table([{ column_name: 'id', data_type: 'INTEGER' }]) : sql.includes('count(*)') ? table([{ row_count: 2n }], ['row_count']) : table([{ id: 2n }]);
  await h.call('selectObject', h.state.selected); h.language('en'); assert.doesNotMatch(h.el.dataPanel.innerHTML, /error-card/); h.call('exportVisible', 'json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '2' }]);
});

// Current-use help copy is checked on every generated variant by the same CI path.
const help = source.match(/<dialog id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];
const translations = vm.runInNewContext('(' + source.match(/const I18N=(\{[\s\S]*?\n  \});/)[1] + ')');

test('help describes current use without version-scoped release notes', () => {
  assert.doesNotMatch(help.split('<details data-bk-about')[0], /v\d+\.(?:\d+|x)|helpVersion/);
  for (const language of ['ja', 'en']) {
    const text = Object.entries(translations[language]).filter(([key]) => key.startsWith('help')).map(([, value]) => value).join('\n');
    assert.doesNotMatch(text, /v\d+\.(?:\d+|x)|このバージョン|This version|stable release|正式版/);
    assert.match(translations[language].helpNote1, language === 'ja' ? /読み取り専用.*元のDuckDBファイルは変更しません/ : /read-only.*never modifies the original DuckDB file/);
  }
});

test('help keeps bilingual instructions and factual limitations', () => {
  for (const language of ['ja', 'en']) {
    for (const key of ['helpCanBody', 'helpPageExport', 'helpStep1', 'helpStep2', 'helpStep3', 'helpStep4', 'helpStep5', 'helpStep6', 'helpPrivacyBody', 'helpNote1', 'helpNote2', 'helpNote3']) {
      assert.ok(translations[language][key], `${language}.${key} remains available`);
    }
    for (const [, key] of help.matchAll(/data-i18n="([^"]+)"/g)) assert.ok(translations[language][key], `${language}.${key} has a translation`);
  }
  assert.match(translations.ja.helpStep3, /100行/);
  assert.match(translations.en.helpStep3, /100 rows/);
  assert.match(translations.ja.helpStep4, /読み取り専用SQLを1文ずつ/);
  assert.match(translations.en.helpStep4, /one read-only/);
  assert.match(translations.ja.helpPageExport, /現在のページだけ/);
  assert.match(translations.en.helpPageExport, /only the current successfully loaded page/);
  assert.match(translations.ja.helpNote3, /開けない場合/);
  assert.match(translations.en.helpNote3, /may not open/);
});

test('Help and desktop footer report the real embedded build', () => {
  assert.match(help, /class="build-details"/);
  assert.match(help, /id="buildVersion"/);
  assert.match(help, /id="builtAt"/);
  assert.ok(source.includes("'v' + BUILD_MANIFEST.app.version"));
  assert.ok(source.includes("$('footerVersion').textContent = $('buildVersion').textContent = buildVersion"));
  assert.ok(source.includes("buildTime.dateTime = BUILD_MANIFEST.generatedAtUtc"));
});

const pagerIds = ['firstPage', 'prevPage', 'nextPage', 'lastPage'];
function assertPager(h, disabled) {
  for (const [index, id] of pagerIds.entries()) {
    assert.ok(h.nodes.has(id), `${id} is rendered`);
    assert.equal(h.nodes.get(id).disabled, disabled[index], `${id} boundary state`);
  }
}
for (const total of [0n, 1n, 100n, 200n, 201n, 9007199254740993123n]) test(`first/last paging uses exact BigInt boundaries for ${total} rows`, async () => {
  const h = setup(), issued = [];
  Object.assign(h.state, { totalRows: total, filteredRows: total, pageSize: 100n });
  const lastPage = total === 0n ? 0n : (total - 1n) / 100n;
  h.state.conn = { query: async sql => { issued.push(sql); const offset = BigInt(sql.match(/OFFSET (\d+)$/)[1]); return table(total ? [{ id: offset + 1n }] : []); } };
  await h.call('loadPage');
  assertPager(h, [true, true, lastPage === 0n, lastPage === 0n]);
  await h.nodes.get('firstPage').click(); assert.equal(issued.length, 1, 'Current boundary does not query');
  await h.nodes.get('lastPage').click();
  assert.equal(h.state.page, lastPage);
  assert.equal(issued.length, lastPage ? 2 : 1);
  assert.match(issued.at(-1), new RegExp(`LIMIT 100 OFFSET ${lastPage * 100n}$`));
  assertPager(h, [lastPage === 0n, lastPage === 0n, true, true]);
  await h.nodes.get('lastPage').click(); assert.equal(issued.length, lastPage ? 2 : 1);
  if (total) {
    h.call('exportVisible', 'json');
    assert.equal(h.downloads[0].name, `fictional-main-orders-page-${lastPage + 1n}.json`);
    assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: String(lastPage * 100n + 1n) }]);
    h.call('exportVisible', 'csv');
    assert.equal(await h.downloads[1].blob.text(), `id\r\n${lastPage * 100n + 1n}`);
  } else assertUnavailable(h);
  await h.nodes.get('firstPage').click(); assert.equal(h.state.page, 0n);
  assertPager(h, [true, true, lastPage === 0n, lastPage === 0n]);
});
test('all four pager controls have Japanese and English accessible names and titles', async () => {
  const h = setup(); await ready(h);
  for (const language of ['ja', 'en']) {
    h.language(language);
    for (const id of pagerIds) {
      const label = translations[language][id]; assert.ok(label, `${language}.${id}`);
      const button = h.el.dataPanel.innerHTML.match(new RegExp(`<button[^>]*id="${id}"[^>]*>`))[0];
      assert.ok(button.includes(`aria-label="${label}"`)); assert.ok(button.includes(`title="${label}"`));
    }
  }
});
test('repeated saved boundary controls cannot start another page during loading or error', async () => {
  const h = setup(); h.state.pageSize = 100n; h.state.totalRows = h.state.filteredRows = 201n; await ready(h);
  const first = h.nodes.get('firstPage'), last = h.nodes.get('lastPage'), q = deferred(); let calls = 0;
  h.state.conn.query = () => { calls++; return q.promise; };
  const pending = last.click(); await last.click(); await first.click();
  assert.equal(calls, 1); assert.equal(h.state.page, 2n);
  for (const language of ['ja', 'en']) { h.language(language); assertLoading(h); }
  q.reject(new Error('Boundary page failed')); await pending;
  await first.click(); await last.click(); assert.equal(calls, 1);
  h.language('ja'); assert.match(h.el.dataPanel.innerHTML, /Boundary page failed/); assertUnavailable(h);
  h.state.conn.query = async () => table([{ id: 201n }]); await h.call('loadPage');
  h.language('en'); assertPager(h, [false, false, true, true]);
});
test('debounced search disables boundary controls immediately and blocks saved listeners', async () => {
  const h = setup(); h.state.pageSize = 100n; h.state.totalRows = h.state.filteredRows = 201n; await ready(h);
  const saved = pagerIds.map(id => h.nodes.get(id)); let queries = 0; h.state.conn.query = async sql => { queries++; return table([{ id: 1n }]); };
  const search = h.nodes.get('rowSearch'); search.value = 'new'; search.fire('input');
  assertPager(h, [true, true, true, true]);
  for (const button of saved) await button.click(); assert.equal(queries, 0); assert.equal(h.state.page, 0n); assertUnavailable(h);
});
for (const outcome of ['success', 'failure']) test(`stale boundary page ${outcome} cannot replace a newer search/filter/sort result`, async () => {
  const h = setup(); h.state.pageSize = 100n; h.state.totalRows = h.state.filteredRows = 301n; await ready(h);
  const q = deferred(); h.state.conn.query = () => q.promise; const pending = h.nodes.get('lastPage').click();
  h.state.search = 'new'; h.state.filters = [{ column: 'id', operator: 'equals', value: '201' }]; h.state.sort = { column: 'id', direction: 'desc' };
  const issued = [];
  h.state.conn.query = async sql => { issued.push(sql); return sql.includes('count(*)') ? table([{ row_count: 201n }], ['row_count']) : /LIMIT 101 OFFSET 0$/.test(sql) ? table(Array.from({length:101},(_,i)=>({id:BigInt(i+1)}))) : table([{ id: /OFFSET 200$/.test(sql) ? 201n : 1n }]); };
  await h.call('refreshQuery'); await h.nodes.get('lastPage').click();
  if (outcome === 'success') q.resolve(table([{ id: 'stale' }])); else q.reject(new Error('stale boundary failure'));
  await pending; h.language('ja'); h.language('en');
  assert.equal(h.state.page, 2n); assert.match(issued.at(-1), /WHERE .*ORDER BY "id" DESC NULLS LAST LIMIT 100 OFFSET 200$/);
  assertPager(h, [false, false, true, true]); h.call('exportVisible', 'json');
  assert.equal(h.downloads[0].name, 'fictional-main-orders-page-3.json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [{ id: '201' }]);
});

function specialRecord() {
  const value = JSON.parse('{"__proto__":{"nested":"kept"},"constructor":"constructor data","toString":"string data"}');
  value.array = [JSON.parse('{"__proto__":"array data"}'), 9007199254740993n, null];
  value.map = new Map([['__proto__', JSON.parse('{"__proto__":"map data"}')], ['constructor', 7n]]);
  value.date = new Date('2026-10-06T00:00:00.000Z');
  value.binary = new Uint8Array([0, 128, 255]).subarray(1);
  return value;
}
const specialExpected = JSON.parse('{"__proto__":{"nested":"kept"},"constructor":"constructor data","toString":"string data","array":[{"__proto__":"array data"},"9007199254740993",null],"map":{"__proto__":{"__proto__":"map data"},"constructor":"7"},"date":"2026-10-06T00:00:00.000Z","binary":{"bytes":[128,255]}}');
test('normalization preserves own special keys recursively without changing object prototypes', () => {
  const h = setup(), input = specialRecord(), prototypeBefore = Object.getOwnPropertyDescriptors(Object.prototype);
  const normalized = h.call('normalizeValue', input);
  assert.ok(Object.hasOwn(normalized, '__proto__'));
  const descriptor = Object.getOwnPropertyDescriptor(normalized, '__proto__');
  assert.equal(descriptor.enumerable, true); assert.equal(descriptor.writable, true); assert.equal(descriptor.configurable, true); assert.equal(descriptor.get, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(normalized)), specialExpected);
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object.prototype), prototypeBefore);
  assert.equal(Object.getPrototypeOf(normalized), Object.getPrototypeOf(h.call('normalizeValue', {})), 'Result prototype was not replaced');
  assert.equal(Object.getPrototypeOf(input), Object.prototype, 'Input stays unchanged');
});
for (const sql of [false, true]) for (const protoValue of ['scalar data', 42n, null, specialRecord()]) test(`${sql ? 'SQL' : 'relation'} JSON and full record details retain own __proto__ (${protoValue === null ? 'null' : typeof protoValue})`, async () => {
  const h = setup(), prototypeBefore = Object.getOwnPropertyDescriptors(Object.prototype);
  const input = JSON.parse('{"__proto__":null,"constructor":"ordinary","toString":"also ordinary"}');
  input.__proto__ = protoValue;
  const expected = JSON.parse('{"__proto__":null,"constructor":"ordinary","toString":"also ordinary"}');
  expected.__proto__ = typeof protoValue === 'bigint' ? '42' : typeof protoValue === 'object' && protoValue !== null ? specialExpected : protoValue;
  await ready(h, [input], Object.keys(input));
  Object.assign(h.state, { sqlHasResult: true, sqlLastFields: Object.keys(input), sqlLastRows: [input] });
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'json');
  assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [expected]);
  h.call(sql ? 'openSqlRowDetail' : 'openRowDetail', 0);
  assert.deepEqual(JSON.parse(h.el.detailValue.textContent), expected);
  assert.equal(h.state.detailCopyText, h.el.detailValue.textContent);
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object.prototype), prototypeBefore);
});
for (const sql of [false, true]) test(`${sql ? 'SQL' : 'relation'} nested CSV preserves special keys, BOM, and quoted data`, async () => {
  const h = setup(), input = JSON.parse('{"__proto__":"quoted, value","nested":null}'); input.nested = specialRecord();
  await ready(h, [input], Object.keys(input));
  Object.assign(h.state, { sqlHasResult: true, sqlLastFields: Object.keys(input), sqlLastRows: [input] });
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'csv');
  const bytes = Buffer.from(await h.downloads[0].blob.arrayBuffer());
  assert.equal(bytes.toString('utf8'), '\uFEFF__proto__,nested\r\n"quoted, value","' + JSON.stringify(specialExpected).replaceAll('"', '""') + '"');
});

for (const sql of [false, true]) test(`${sql ? 'SQL' : 'relation'} record details independently preserve nested own data keys`, async () => {
  const h = setup(), input = specialRecord(); await ready(h, [input], Object.keys(input));
  Object.assign(h.state, { sqlHasResult: true, sqlLastFields: Object.keys(input), sqlLastRows: [input] });
  h.call(sql ? 'openSqlRowDetail' : 'openRowDetail', 0);
  assert.deepEqual(JSON.parse(h.el.detailValue.textContent), specialExpected);
});

test('pager can wrap its controls at narrow widths instead of widening the page', () => {
  assert.match(source, /\.pager\{[^}]*flex-wrap:wrap/);
});

// Load the actual pinned Arrow runtime from the standalone artifact. This works
// in a fresh checkout too: no npm install, cache, browser, or database is needed.
function embeddedArrow() {
  const built = source.includes('__EMBEDDED_ASSET_BUNDLE_JSON__') ? fs.readFileSync(path.join(__dirname, '../duckdb-explorer.html'), 'utf8') : source;
  const bundle = JSON.parse(built.match(/^  const assetBundle = (.*);$/m)[1]);
  const dependency = bundle.dependencies['apache-arrow']; assert.equal(dependency.version, '17.0.0');
  const asset = dependency.assets.umd, bytes = Buffer.from(asset.base64, 'base64');
  const script = asset.compression === 'gzip' ? require('node:zlib').gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
  const module = { exports: {} }; new Function('module', 'exports', script)(module, module.exports); return module.exports;
}
const Arrow = embeddedArrow();
function arrowRecord(values) {
  const fields = Object.keys(values).map(name => new Arrow.Field(name, new Arrow.Utf8(), true));
  const children = Object.values(values).map(value => Arrow.vectorFromArray([value], new Arrow.Utf8()).data[0]);
  const data = Arrow.makeData({ type: new Arrow.Struct(fields), length: 1, children });
  return new Arrow.Table(new Arrow.RecordBatch(new Arrow.Schema(fields), data));
}
for (const sql of [false, true]) test(`pinned Arrow StructRow ingestion preserves special fields in ${sql ? 'SQL' : 'relation'} exports and details`, async () => {
  const h = setup(Arrow), input = JSON.parse('{"__proto__":"kept","constructor":"ordinary","toString":"also ordinary","toJSON":"column data"}');
  const result = arrowRecord(input); h.state.conn = { query: async () => result }; await h.call('loadPage');
  const rows = h.call('arrowRows', result);
  assert.equal(rows[0].__proto__, 'kept'); assert.equal(rows[0].constructor, 'ordinary'); assert.equal(rows[0].toJSON, 'column data');
  Object.assign(h.state, { sqlHasResult: true, sqlLastFields: result.schema.fields.map(f => f.name), sqlLastRows: rows });
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'json'); assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [input]);
  h.call(sql ? 'openSqlRowDetail' : 'openRowDetail', 0); assert.deepEqual(JSON.parse(h.el.detailValue.textContent), input);
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'csv'); assert.equal(await h.downloads[1].blob.text(), '__proto__,constructor,toString,toJSON\r\nkept,ordinary,also ordinary,column data');
});
test('pinned Arrow StructRow and MapRow nested normalization preserves own special keys', () => {
  const h = setup(Arrow), input = JSON.parse('{"__proto__":"struct value","constructor":"struct constructor","toString":"struct string"}');
  const row = Array.from(arrowRecord(input))[0];
  const entryType = new Arrow.Struct([new Arrow.Field('key', new Arrow.Utf8(), false), new Arrow.Field('value', new Arrow.Utf8(), true)]);
  const type = new Arrow.Map_(new Arrow.Field('entries', entryType, false));
  const map = Arrow.vectorFromArray([new Map([['__proto__', 'map value'], ['constructor', 'map constructor']])], type).get(0);
  const expectedMap = JSON.parse('{"__proto__":"map value","constructor":"map constructor"}');
  const prototype = Object.getPrototypeOf(h.call('normalizeValue', {})), before = Object.getOwnPropertyDescriptors(prototype);
  const actual = h.call('normalizeValue', { row, map, array: [row, map], plain: specialRecord() });
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), { row: input, map: expectedMap, array: [input, expectedMap], plain: specialExpected });
  assert.deepEqual(Object.getOwnPropertyDescriptors(prototype), before);
});

// Real Arrow DECIMAL values are signed unscaled Uint32Array subclasses, not
// BLOBs. Removing schema-aware ingestion must fail these end-to-end assertions.
function decimalVector(integers, scale = 2, precision = 38) {
  const data = new Uint32Array(integers.length * 4), nullBitmap = new Uint8Array(Math.ceil(integers.length / 8));
  let nullCount = 0;
  integers.forEach((integer, row) => {
    if (integer === null) { nullCount++; return; }
    nullBitmap[row >> 3] |= 1 << (row % 8);
    let bits = BigInt.asUintN(128, integer);
    for (let word = 0; word < 4; word++) { data[row * 4 + word] = Number(bits & 0xffffffffn); bits >>= 32n; }
  });
  return Arrow.makeVector(Arrow.makeData({ type: new Arrow.Decimal(scale, precision, 128), length: integers.length, data, nullBitmap, nullCount }));
}
function typedTable(columns) {
  const fields = columns.map(([name, vector]) => new Arrow.Field(name, vector.type, true));
  return new Arrow.Table(new Arrow.RecordBatch(new Arrow.Schema(fields), Arrow.makeData({
    type: new Arrow.Struct(fields), length: columns[0][1].length, children: columns.map(([, vector]) => vector.data[0])
  })));
}
test('Arrow batches with omitted nested children contribute zero rows without dropping populated batches', async () => {
  const h = setup(Arrow);
  const type = new Arrow.Struct([new Arrow.Field('channel', new Arrow.Utf8(), true)]);
  const full = typedTable([['metadata', Arrow.vectorFromArray([{channel:'web'}], type)]]);
  const { schema } = full;
  const empty = new Arrow.RecordBatch(schema, Arrow.makeData({type:new Arrow.Struct(schema.fields), length:0, children:[]}));
  assert.equal(empty.data.children[0].children.length, 0, 'Arrow 17 omitted the nested vector');
  const mixed = {schema, batches:[empty, ...full.batches, empty]};
  assert.deepEqual(Array.from(h.call('arrowRows', mixed), row => row.metadata.channel), ['web']);
  h.state.conn = { query: async () => new Arrow.Table(schema, empty) };
  h.state.search = 'zzzzqq';
  await h.call('refreshQuery');
  assert.equal(h.state.relationStatus, 'ready');
  assert.equal(h.state.filteredRows, 0n);
  assert.deepEqual(Array.from(h.state.lastFields), ['metadata']);
  assert.match(h.el.dataPanel.innerHTML, /No matching rows/);
  assert.equal(h.nodes.get('exportMenuButton').disabled, true);
});
test('real Arrow decimals retain sign, exact precision, scale, nulls and sliced offsets', () => {
  const h = setup(Arrow);
  const source = decimalVector([999n, 2435n, 0n, 1n, 120n, -1n, -12345n, null, 99999999999999999999999999999999999999n, -99999999999999999999999999999999999999n]);
  const result = typedTable([['value', source.slice(1)]]);
  const expected = ['24.35', '0.00', '0.01', '1.20', '-0.01', '-123.45', null, '999999999999999999999999999999999999.99', '-999999999999999999999999999999999999.99'];
  assert.deepEqual(Array.from(h.call('arrowRows', result), row => row.value), expected);
  assert.equal(h.call('arrowRows', typedTable([['value', decimalVector([9007199254740993123456n], 4)]]))[0].value, '900719925474099312.3456');
  assert.equal(h.call('arrowRows', typedTable([['value', decimalVector([-42n], 0)]]))[0].value, '-42');
  assert.equal(h.call('arrowRows', typedTable([['value', decimalVector([1n], 38)]]))[0].value, '0.' + '0'.repeat(37) + '1');
});

for (const sql of [false, true]) test(`${sql ? 'SQL' : 'relation'} details and downloads preserve exact decimals, BLOB bytes and timestamp text`, async () => {
  const h = setup(Arrow), timestamp = new Arrow.TimestampMicrosecond();
  const result = typedTable([
    ['subtotal', decimalVector([2435n], 2, 12)], ['tax', decimalVector([244n], 2, 12)], ['total', decimalVector([2679n], 2, 12)],
    ['blob', Arrow.vectorFromArray([new Uint8Array([131, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])], new Arrow.Binary())],
    ['ordered_at', Arrow.makeVector(Arrow.makeData({ type: timestamp, length: 1, data: new BigInt64Array([1735729200000000n]) }))],
    ['id', Arrow.vectorFromArray([9007199254740993n], new Arrow.Int64())]
  ]);
  h.state.conn = { query: async () => result }; await h.call('loadPage');
  Object.assign(h.state, { sqlHasResult: true, sqlLastFields: result.schema.fields.map(f => f.name), sqlLastRows: h.call('arrowRows', result) });
  const expected = { subtotal: '24.35', tax: '2.44', total: '26.79', blob: { bytes: [131, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, ordered_at: '2025-01-01T11:00:00', id: '9007199254740993' };
  for (const language of ['ja', 'en']) {
    h.language(language);
    const rows = sql ? h.state.sqlLastRows : h.state.lastRows;
    const cell = h.call(sql ? 'renderSqlCell' : 'renderCell', rows[0].subtotal, 0, 'subtotal');
    assert.match(cell, />24\.35<\/button>/); assert.doesNotMatch(cell, /nested-badge|bytes/);
    h.call(sql ? 'openSqlCellDetail' : 'openCellDetail', 0, 'subtotal'); assert.equal(h.el.detailValue.textContent, '24.35'); assert.equal(h.state.detailCopyText, '24.35');
    h.call(sql ? 'openSqlRowDetail' : 'openRowDetail', 0); assert.deepEqual(JSON.parse(h.el.detailValue.textContent), expected);
  }
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'json');
  assert.deepEqual(JSON.parse(await h.downloads[0].blob.text()), [expected]);
  h.call(sql ? 'exportSqlResult' : 'exportVisible', 'csv');
  const csv = Buffer.from(await h.downloads[1].blob.arrayBuffer()).toString('utf8');
  assert.equal(csv, '\uFEFFsubtotal,tax,total,blob,ordered_at,id\r\n24.35,2.44,26.79,"' + JSON.stringify(expected.blob).replaceAll('"', '""') + '",2025-01-01T11:00:00,9007199254740993');
});

test('typed nested decimals preserve scale and own special keys in LIST, ARRAY, STRUCT and MAP', () => {
  const h = setup(Arrow), decimals = decimalVector([120n, null, -1n]);
  const listType = new Arrow.List(new Arrow.Field('item', decimals.type, true));
  const list = Arrow.makeVector(Arrow.makeData({ type: listType, length: 1, valueOffsets: new Int32Array([0, 3]), child: decimals.data[0] }));
  const arrayType = new Arrow.FixedSizeList(3, new Arrow.Field('item', decimals.type, true));
  const array = Arrow.makeVector(Arrow.makeData({ type: arrayType, length: 1, child: decimals.data[0] }));
  const structFields = [new Arrow.Field('__proto__', decimals.type, true), new Arrow.Field('constructor', listType, true)];
  const struct = Arrow.makeVector(Arrow.makeData({ type: new Arrow.Struct(structFields), length: 1, children: [decimalVector([2435n]).data[0], list.data[0]] }));
  const entryType = new Arrow.Struct([new Arrow.Field('key', new Arrow.Utf8(), false), new Arrow.Field('value', decimals.type, true)]);
  const entries = Arrow.makeData({ type: entryType, length: 3, children: [Arrow.vectorFromArray(['__proto__', 'constructor', 'toJSON'], new Arrow.Utf8()).data[0], decimals.data[0]] });
  const mapType = new Arrow.Map_(new Arrow.Field('entries', entryType, false));
  const map = Arrow.makeVector(Arrow.makeData({ type: mapType, length: 1, valueOffsets: new Int32Array([0, 3]), child: entries }));
  const before = Object.getOwnPropertyDescriptors(Object.prototype);
  const result = h.call('arrowRows', typedTable([['__proto__', decimalVector([244n])], ['list', list], ['array', array], ['struct', struct], ['map', map]]));
  assert.deepEqual(JSON.parse(JSON.stringify(h.call('normalizeValue', result[0]))), JSON.parse('{"__proto__":"2.44","list":["1.20",null,"-0.01"],"array":["1.20",null,"-0.01"],"struct":{"__proto__":"24.35","constructor":["1.20",null,"-0.01"]},"map":{"__proto__":"1.20","constructor":null,"toJSON":"-0.01"}}'));
  assert.deepEqual(Object.getOwnPropertyDescriptors(Object.prototype), before);
});

test('DECIMAL MAP keys retain scale without changing nondecimal complex key serialization', () => {
  const h = setup(Arrow);
  function mapWithKeys(keys, values) {
    const entriesType = new Arrow.Struct([new Arrow.Field('key', keys.type, false), new Arrow.Field('value', new Arrow.Utf8(), true)]);
    const entries = Arrow.makeData({ type: entriesType, length: keys.length, children: [keys.data[0], Arrow.vectorFromArray(values, new Arrow.Utf8()).data[0]] });
    const type = new Arrow.Map_(new Arrow.Field('entries', entriesType, false));
    return Arrow.makeVector(Arrow.makeData({ type, length: 1, valueOffsets: new Int32Array([0, keys.length]), child: entries }));
  }
  const decimalMap = mapWithKeys(decimalVector([120n, -1n, 9007199254740993123456n]), ['one', 'two', 'large']);
  const complexType = new Arrow.Struct([new Arrow.Field('toString', new Arrow.Utf8(), false)]);
  const complexKeys = Arrow.makeVector(Arrow.makeData({ type: complexType, length: 1, children: [Arrow.vectorFromArray(['not callable'], new Arrow.Utf8()).data[0]] }));
  const complexMap = mapWithKeys(complexKeys, ['kept']);
  const actual = h.call('normalizeValue', h.call('arrowRows', typedTable([['decimal', decimalMap], ['complex', complexMap]]))[0]);
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), { decimal: { '1.20': 'one', '-0.01': 'two', '90071992547409931234.56': 'large' }, complex: { [String(complexKeys.get(0))]: 'kept' } });
});

function loadProductions(context, ...names) {
  vm.runInContext(names.map(name => actual(name)).join('\n'), context);
}

test('structure comparison keeps SQL literal whitespace while ignoring formatting whitespace', () => {
  const ctx = vm.createContext({});
  loadProductions(ctx, 'normalizeViewSql', 'compareSnapshots');
  const before = { schemas: ['main'], objects: [{schema:'main', name:'v', type:'view', sql:"CREATE VIEW v AS SELECT 'a  b' AS value"}], columns: [] };
  const changed = { ...before, objects: [{...before.objects[0], sql:"CREATE VIEW v AS SELECT 'a b' AS value"}] };
  const formatted = { ...before, objects: [{...before.objects[0], sql:"CREATE   VIEW v AS SELECT 'a  b' AS value"}] };
  assert.equal(ctx.compareSnapshots(before, changed).summary.changed, 1, 'Two spaces in a string literal are meaningful');
  assert.equal(ctx.compareSnapshots(before, formatted).summary.changed, 0, 'Formatting-only whitespace may be ignored');
  const dollar = { ...before, objects: [{...before.objects[0], sql:"CREATE VIEW v AS SELECT $$a  b$$ AS value"}] };
  const dollarChanged = { ...before, objects: [{...before.objects[0], sql:"CREATE VIEW v AS SELECT $$a b$$ AS value"}] };
  assert.equal(ctx.compareSnapshots(dollar, dollarChanged).summary.changed, 1, 'Dollar-quoted strings keep their contents');
});

test('structure comparison reports reordered columns even when names and types match', () => {
  const ctx = vm.createContext({});
  loadProductions(ctx, 'normalizeViewSql', 'compareSnapshots');
  const column = (name, position) => ({schema:'main', relation:'t', name, position, type:'INTEGER', nullable:true, defaultValue:null});
  const before = { schemas:['main'], objects:[], columns:[column('a',1),column('b',2)] };
  const after = { ...before, columns:[column('b',1),column('a',2)] };
  const diff = ctx.compareSnapshots(before, after);
  assert.equal(diff.summary.changed, 2);
  assert.deepEqual(Array.from(diff.columnChanges, item=>item.changes[0].field), ['position','position']);
});

test('SQL guard accepts dollar-quoted values and continues to reject real writes', () => {
  const ctx = vm.createContext({t: key => key});
  loadProductions(ctx, 'sqlTokens', 'validateReadOnlySql');
  for (const sql of [
    'SELECT $$a; UPDATE b$$ AS payload;',
    'SELECT $item$CREATE TABLE x; DROP x;$item$ AS payload;',
    'SELECT $$nested \'literal\'$$ AS payload;',
    "SELECT 'a; DROP TABLE nope' AS text;",
    "SELECT E'it\\'s; still text' AS note;",
    'SELECT 1 /* outer /* inner */ ; DROP */ AS "a"";b"; -- done'
  ]) assert.equal(ctx.validateReadOnlySql(sql).first, 'SELECT', sql);
  for (const sql of ['SELECT 1; DROP TABLE t;', 'UPDATE t SET value=1;', 'SELECT 1; SELECT 2']) {
    assert.throws(() => ctx.validateReadOnlySql(sql), undefined, sql);
  }
});

test('SQL guard distinguishes command words in identifier positions from statements', () => {
  const ctx = vm.createContext({});
  loadProductions(ctx, 'sqlTokens', 'validateReadOnlySql');
  for (const sql of [
    'SELECT 1 AS load', 'SELECT * FROM t ORDER BY delete', 'SELECT "load" FROM t',
    'SELECT load, t.update FROM t WHERE t.delete = 1 GROUP BY load, t.update',
    'WITH load AS (SELECT 1 AS update) SELECT sum(update + 1) FROM load WHERE (update = 1)',
    'WITH t AS (SELECT 1 AS delete) SELECT * FROM t ORDER BY delete',
    'SELECT read_csv, "read_json", load_extension, query FROM t',
    'SELECT count(*) AS update FROM t', 'EXPLAIN SELECT 1 AS load',
    'SHOW TABLES', 'DESCRIBE main.orders', 'VALUES (1), (2)'
  ]) assert.doesNotThrow(() => ctx.validateReadOnlySql(sql), sql);
  for (const sql of [
    'DELETE FROM t', 'LOAD httpfs', 'UPDATE t SET x=1', 'DROP TABLE t', 'SET threads=2',
    'WITH t AS (SELECT 1) DELETE FROM data', 'WITH t AS (UPDATE data SET x=1) SELECT * FROM t',
    'EXPLAIN ANALYZE DELETE FROM t', 'EXPLAIN (FORMAT JSON) UPDATE t SET x=1',
    'SELECT * INTO new_table FROM t', 'SELECT 1; DROP TABLE t', 'SELECT 1; VALUES (2)', "SELECT 1; 'extra'"
  ]) assert.throws(() => ctx.validateReadOnlySql(sql), undefined, sql);
  assert.equal(ctx.validateReadOnlySql('SELECT 1 AS load; -- done').sql, 'SELECT 1 AS load -- done');
});

test('SQL guard checks external and dynamic function calls, including qualified and quoted names', () => {
  const ctx = vm.createContext({});
  loadProductions(ctx, 'sqlTokens', 'validateReadOnlySql');
  for (const sql of [
    "SELECT install_extension('httpfs')", "SELECT load_extension('httpfs')",
    "SELECT * FROM read_csv('orders.csv')", "SELECT * FROM read_csv_auto ('orders.csv')",
    "SELECT * FROM main.ReAd_Parquet /* comment */ ('orders.parquet')",
    "EXPLAIN SELECT * FROM parquet_scan('orders.parquet')",
    `SELECT * FROM "read_json" ('data.json')`, "SELECT * FROM read_blob('data')",
    "WITH t AS (SELECT * FROM read_text('notes')) SELECT * FROM t",
    "SELECT * FROM query('SELECT 1')", `SELECT * FROM "query_table"('t')`
  ]) assert.throws(() => ctx.validateReadOnlySql(sql), {userMessageKey:'sqlBlockedFunction'}, sql);
  for (const sql of [
    'SELECT 1 AS read_csv, 2 AS "install_extension"', 'SELECT "read_csv", read_json FROM t',
    'WITH "read_csv"(id) AS (SELECT 1) SELECT * FROM "read_csv"',
    'SELECT * FROM (VALUES (1)) AS read_parquet(id)',
    "SELECT 'read_csv(' AS msg, $$load_extension()$$ AS example",
    "SELECT count(*) FROM t /* read_csv('example') */ -- query('example')",
    "SELECT json_extract('{\"id\": 1}', '$.id')"
  ]) assert.doesNotThrow(() => ctx.validateReadOnlySql(sql), sql);
});

test('Explain adds one prefix, keeps the original history entry and never executes rejected SQL', async () => {
  const issued = [];
  const state = {
    conn: { query: async sql => { issued.push(sql); return table([]); } },
    sqlRequestToken:0, sqlHistory:[]
  };
  const el = { sqlEditor:element(), runSqlBtn:element(), explainSqlBtn:element(), clearSqlBtn:element() };
  const ctx = vm.createContext({state, el, performance, renderSqlState(){}, renderSqlHistory(){}});
  loadProductions(ctx, 'sqlTokens', 'validateReadOnlySql', 'addSqlHistory', 'setSqlRunning', 'runSql', 'arrowRows');
  for (const sql of ['SELECT 1', '/* plan */ EXPLAIN SELECT 1;', 'SHOW TABLES', 'EXPLAIN DELETE FROM t', "SELECT read_csv('a')"]) {
    el.sqlEditor.value = sql;
    await ctx.runSql('explain');
  }
  assert.deepEqual(issued, ['EXPLAIN SELECT 1', '/* plan */ EXPLAIN SELECT 1']);
  assert.deepEqual(Array.from(state.sqlHistory), ['/* plan */ EXPLAIN SELECT 1', 'SELECT 1']);
  assert.equal(el.explainSqlBtn.disabled, false);
});

test('stale column analysis cannot populate a replacement database cache', async () => {
  const first = deferred(), second = deferred(), work = [first, second], rendered = [];
  const column = {column_name:'value'};
  const state = {profileToken:0,profileCache:new Map(),selected:{schema:'main',name:'t'},conn:{id:'A'},activeProfile:null};
  const el = {profileTitle:{textContent:''},profileBody:{innerHTML:''},profileDialog:{open:false,showModal(){this.open=true}}};
  const ctx = vm.createContext({
    state,el,t:key=>key,escapeHtml:s=>String(s),console:{error(){}},
    profileKey:col=>[state.selected.schema,state.selected.name,col.column_name].join('\\0'),
    loadColumnProfile:()=>work.shift().promise,
    renderProfile:profile=>rendered.push(profile.source)
  });
  loadProductions(ctx, 'openColumnProfile');
  const old = ctx.openColumnProfile(column);
  state.profileToken++;state.conn={id:'B'};state.profileCache=new Map();
  first.resolve({source:'A',column});await old;
  assert.equal(state.profileCache.size,0,'A must not be inserted into B cache');
  const fresh = ctx.openColumnProfile(column);
  second.resolve({source:'B',column});await fresh;
  assert.deepEqual(rendered,['B']);assert.equal(state.profileCache.size,1);
});

test('two rapid file choices only register and open the latest database', async () => {
  const waiting = deferred(), initializing = deferred(), actions = [];
  const state = {requestToken:0,profileToken:0,sqlRequestToken:0,compareToken:0,searchTimer:null,profileCache:new Map()};
  const dialog = () => ({close(){}});
  const el = {profileDialog:dialog(),detailDialog:dialog(),filterDialog:dialog(),fileName:{},fileMeta:{},headerFile:null};
  let count = 0, dictionaryResets = 0;
  const sharedDialog = {open:true,close(){this.open=false}};
  const ctx = vm.createContext({
    $:id=>{assert.equal(id,'shareDictionaryDialog');return sharedDialog},resetSharedDictionary(){dictionaryResets++},
    state,el,Promise,Date,Map,clearTimeout(){},t:key=>key,formatBytes:()=>'',showWorkspace(){},
    renderFullState(){},toast:message=>actions.push(['toast',message]),console:{error(e){throw e}},
    disposeDatabase:async()=>{actions.push(['dispose']);state.db=null;state.conn=null},
    loadDuckDBApi:async()=>({DuckDBDataProtocol:{BROWSER_FILEREADER:7},DuckDBAccessMode:{READ_ONLY:1}}),
    initializeDuckDBRuntime:async()=>{
      const id=++count;
      state.db={
        registerFileHandle:async(_name,file)=>actions.push(['register',id,file.name]),
        open:async()=>actions.push(['open',id]),
        connect:async()=>({id})
      };
      if(id===1){initializing.resolve();await waiting.promise}
    },
    hardenDuckDBSession:async()=>{},loadObjects:async()=>actions.push(['objects',state.conn.id])
  });
  assert.match(source,/let openFileGeneration=0,openFileQueue=Promise.resolve\(\)/);
  vm.runInContext('let openFileGeneration=0,openFileQueue=Promise.resolve();\n'+actual('openLocalDatabase')+'\n'+actual('openFile'),ctx);
  const a=ctx.openFile({name:'a.duckdb',size:1});
  await initializing.promise;
  const b=ctx.openFile({name:'b.duckdb',size:2});
  waiting.resolve();
  await Promise.all([a,b]);
  assert.deepEqual(actions.filter(a=>a[0]==='register').map(a=>a.slice(1)),[[2,'b.duckdb']]);
  assert.deepEqual(actions.filter(a=>a[0]==='open').map(a=>a[1]),[2]);
  assert.equal(state.conn.id,2);
  assert.equal(state.file.name,'b.duckdb');
  assert.equal(sharedDialog.open,false);assert.equal(dictionaryResets,2,'Every new file selection drops the previous share selection');
});
