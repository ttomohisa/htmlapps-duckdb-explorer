const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { gunzipSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.env.APP_HTML || path.join(root, 'src/index.template.html'), 'utf8');
const payload = html.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/);
const source = payload ? gunzipSync(Buffer.from(payload[1].trim(), 'base64')).toString() : html;
const bundle = source.match(/^  const assetBundle = (.*);$/m)[1];

test('the standalone demo expands to the repository sample database', { skip: bundle.startsWith('__') }, () => {
  const asset = JSON.parse(bundle).demoDatabase;
  assert.ok(asset, 'The release contains an embedded demo database');
  assert.equal(asset.compression, 'gzip');
  const sample = fs.readFileSync(path.join(root, 'test-data/browser-kitty-sample.duckdb'));
  assert.equal(asset.originalBytes, sample.length);
  assert.deepEqual(gunzipSync(Buffer.from(asset.base64, 'base64')), sample);
});

function opening(inflateAsset) {
  const start = source.indexOf('  async function openFile(');
  const end = source.indexOf('\n  async function ', start + 1);
  const state = {}, errors = [];
  const context = vm.createContext({
    state, el: { fileName: {}, fileMeta: {} }, $:()=>({open:false}), resetSharedDictionary(){}, clearTimeout, console: { error() {} },
    inflateAsset, assetBundle: { demoDatabase: {} }, File: require('node:buffer').File,
    t: key => key,
    showWorkspace() {}, renderFullState() {}, formatBytes() {}, disposeDatabase() {},
    loadDuckDBApi: () => ({ DuckDBDataProtocol: { BROWSER_FILEREADER: 1 }, DuckDBAccessMode: { READ_ONLY: 1 } }),
    initializeDuckDBRuntime() {
      state.db = { registerFileHandle() {}, open() {}, connect() { return {}; } };
    },
    hardenDuckDBSession() {}, loadObjects() {}, toast() {}, renderOpenError(error, demo) { errors.push({message:error.message, demo}); }
  });
  vm.runInContext('let openFileGeneration=0,openFileQueue=Promise.resolve();\n' + source.slice(source.indexOf('  async function openLocalDatabase('), end), context);
  return { open: context.openFile, state, errors };
}

test('a sample failure offers recovery and a user file can still open', async () => {
  const page = opening(async () => { throw new Error('Invalid gzip'); });
  await page.open(null, true);
  assert.deepEqual(page.errors, [{message:'Invalid gzip',demo:true}]);
  page.errors.length=0;
  await page.open({ name: 'selected.duckdb', size: 4 });
  assert.equal(page.state.file.name, 'selected.duckdb');
  assert.deepEqual(page.errors, []);
});

test('a late sample decoding failure cannot interrupt a subsequently selected file', async () => {
  let rejectSample;
  const page = opening(() => new Promise((resolve, reject) => { rejectSample = reject; }));
  const sample = page.open(null, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof rejectSample, 'function', 'The demo started decompressing');
  const file = page.open({ name: 'latest.duckdb', size: 4 });
  rejectSample(new Error('Replaced during decoding'));
  await Promise.all([file, sample]);
  assert.equal(page.state.file.name, 'latest.duckdb');
  assert.deepEqual(page.errors, []);
});

// Exercise the production reader without allocating a large database. Its caller
// owns the worker, and terminates it when an open fails or a newer file wins.
function localReader({protocol='file:',size=8,error=null,staleAt=null,bufferError=null}={}) {
  const src=source.slice(source.indexOf('  async function openLocalDatabase('),source.indexOf('  async function openFile('));
  let current=true;const calls=[];
  const seen=key=>{calls.push(key);if(staleAt===key)current=false;};
  const context=vm.createContext({location:{protocol},Uint8Array});
  vm.runInContext(src,context);
  const db={
    async registerFileHandle(_name,_file,_protocol,direct){assert.equal(direct,true);seen('handle')},
    async open(options){
      assert.equal(options.accessMode,47);assert.equal(options.query.castBigIntToDouble,false);
      assert.equal(options.query.castDecimalToDouble,false);assert.equal(options.query.castTimestampToDate,false);
      seen('open:'+options.path);if(options.path==='test.duckdb'&&error)throw error;
      if(options.path.startsWith('buffer-')&&bufferError)throw bufferError;
    },
    async registerFileBuffer(name,data){assert.equal(name,'buffer-test.duckdb');assert.deepEqual([...data],[42]);seen('buffer')}
  };
  return {calls,run:()=>context.openLocalDatabase(db,7,47,'test.duckdb',{size,async arrayBuffer(){seen('read');return Uint8Array.from([42]).buffer}},()=>current)};
}
const unreadable=new Error('NotReadableError: The I/O read operation failed.');
test('working handles are read-only and never copied, regardless of database size',async()=>{
  const r=localReader({size:100*1024*1024});assert.equal(await r.run(),true);assert.deepEqual(r.calls,['handle','open:test.duckdb']);
});
test('file-origin I/O fallback uses a fresh alias, opens it read-only once, and includes 32 MiB',async()=>{
  const r=localReader({error:unreadable,size:32*1024*1024});assert.equal(await r.run(),true);
  assert.deepEqual(r.calls,['handle','open:test.duckdb','read','buffer','open:buffer-test.duckdb']);
});
test('a failed file-origin handle above 32 MiB gives specific guidance without allocating a copy',async()=>{
  const r=localReader({error:unreadable,size:32*1024*1024+1});
  await assert.rejects(r.run,err=>err.helpKey==='fileHandleLimit');assert.deepEqual(r.calls,['handle','open:test.duckdb']);
});
for(const [label,opts] of [
  ['hosted database',{protocol:'https:',error:unreadable}],
  ['invalid file',{error:new Error('Invalid database header')}],
  ['permission denied',{error:new DOMException('Denied','NotAllowedError')}],
])test(label+': a different failure is not retried',async()=>{
  const r=localReader(opts);await assert.rejects(r.run,err=>err===opts.error);assert.deepEqual(r.calls,['handle','open:test.duckdb']);
});
for(const boundary of ['handle','read','buffer'])test('a file switch while awaiting '+boundary+' stops the superseded read',async()=>{
  const r=localReader({error:unreadable,staleAt:boundary});assert.equal(await r.run(),false);
  assert.equal(r.calls.at(-1),boundary);assert.ok(!r.calls.includes('open:buffer-test.duckdb'));
});
test('a failed buffer retry is not repeated',async()=>{
  const last=new Error('Cannot read file');const r=localReader({error:unreadable,bufferError:last});
  await assert.rejects(r.run,err=>err===last);assert.equal(r.calls.filter(c=>c==='read').length,1);
});
