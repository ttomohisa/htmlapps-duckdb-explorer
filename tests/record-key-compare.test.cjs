const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let source=fs.readFileSync(process.env.APP_HTML||path.resolve(__dirname,'../src/index.template.html'),'utf8');
const packed=source.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/);
if(packed)source=require('node:zlib').gunzipSync(Buffer.from(packed[1].trim(),'base64')).toString('utf8');
function actual(name){
  const start=source.search(new RegExp('^  (?:async )?function '+name+'\\(','m'));assert.ok(start>=0,name);
  const end=source.slice(start+1).search(/^  (?:async )?function /m);
  return source.slice(start,start+end+1);
}
const f=vm.createContext({Map,Set,arrowRows:data=>data.rows,t:k=>k});
for(const n of ['sqlIdent','escapeHtml','recordKeySupported','recordTables','recordQuery','lookupOneRecord','changedRecordColumns','recordCellHtml'])vm.runInContext(actual(n),f);
const plain=x=>JSON.parse(JSON.stringify(x));
const obj=(schema,name,type='table')=>({schema,name,type});
const column=(schema,relation,name,type='VARCHAR')=>({schema,relation,name,type});
const table={schema:'a.b',name:'北"表',keys:['k"ey']},cols=[{name:'k"ey',type:'VARCHAR'},{name:'amount',type:'DECIMAL(30,4)'},{name:'payload',type:'VARCHAR[]'}];
test('record lookup offers base tables and a common scalar key, without merging schema/name boundaries',()=>{
  const cmp={before:{objects:[obj('a','b.c'),obj('a.b','c'),obj('a','view','view')],columns:[column('a','b.c','id'),column('a.b','c','k"ey'),column('a.b','c','list','INTEGER[]'),column('a.b','c','removed')]},after:{objects:[obj('a.b','c'),obj('a','view')],columns:[column('a.b','c','k"ey'),column('a.b','c','list','INTEGER[]')]}};
  assert.deepEqual(plain(f.recordTables(cmp).map(t=>[t.schema,t.name,t.keys])),[['a.b','c',['k"ey']]]);
  for(const type of ['SMALLINT','HUGEINT','UBIGINT','DOUBLE','INTEGER','DECIMAL(38,12)','DATE','TIMESTAMP_NS','VARCHAR','UUID','BOOLEAN'])assert.equal(f.recordKeySupported(type),true,type);
  for(const type of ['BLOB','STRUCT(a INTEGER)','INTEGER[]','INTERVAL','MAP(VARCHAR, INTEGER)'])assert.equal(f.recordKeySupported(type),false,type);
});
test('key text is a bound parameter, identifiers quoted separately, and a nullable key never aliases an empty string',()=>{
  const v="  登録 '済み'  ",spec=f.recordQuery(table,cols,'k"ey',v,false);
  assert.deepEqual(plain(spec.params),[v]);assert.ok(!spec.sql.includes(v));assert.ok(spec.sql.includes('FROM "a.b"."北""表"'));assert.ok(spec.sql.includes('"k""ey"'));assert.match(spec.sql,/encode\(CAST\(\? AS VARCHAR\)\)/);assert.match(spec.sql,/ LIMIT 2$/);
  assert.deepEqual(plain(f.recordQuery(table,cols,'k"ey','',false).params),['']);
  const nil=f.recordQuery(table,cols,'k"ey','',true);assert.deepEqual(plain(nil.params),[]);assert.match(nil.sql,/"k""ey" IS NULL LIMIT 2$/);
  assert.throws(()=>f.recordQuery(table,cols,'unlisted','',false));
});
test('only a unique result materializes values, and statements close even on error',async()=>{
  const seen=[],conn=n=>({prepare:async sql=>({query:async (...args)=>{seen.push([sql,args]);if(n===-1)throw Error('input unavailable');return {numRows:n,rows:n===1?[{v0:'K',v1:'9007199254740993.0001',v2:"['a,b']",s2:'0011'}]:undefined}},close:async()=>seen.push('close')})});
  for(const n of [0,2])assert.deepEqual(plain(await f.lookupOneRecord(conn(n),table,cols,'k"ey','K',false)),{count:n});
  const out=await f.lookupOneRecord(conn(1),table,cols,'k"ey','K',false);
  assert.equal(out.cells.get('amount').value,'9007199254740993.0001');assert.equal(out.cells.get('payload').signature,'0011');
  await assert.rejects(f.lookupOneRecord(conn(-1),table,cols,'k"ey','K',false));assert.equal(seen.filter(x=>x==='close').length,4);
});
test('differences include type, missing side, NULL/empty, and equal-looking nested values, not unchanged fields',()=>{
  const cell=(value,type='VARCHAR',signature)=>({value,type,signature});
  const before={count:1,cells:new Map([['stable',cell('abc')],['__proto__',cell('')],['typed',cell('5','INTEGER')],['removed',cell(null)],['nested',cell('[1]','UNION[]','01')]])};
  const after={count:1,cells:new Map([['stable',cell('abc')],['__proto__',cell(null)],['typed',cell('5','BIGINT')],['added',cell(null)],['nested',cell('[1]','UNION[]','02')]])};
  assert.deepEqual(plain(f.changedRecordColumns(before,after).map(c=>c.name)),['__proto__','typed','removed','nested','added']);
  assert.deepEqual(plain(f.changedRecordColumns(before,{count:0})),[]);
  assert.deepEqual(plain(f.changedRecordColumns({count:2},after)),[]);
  assert.equal(f.recordCellHtml(undefined).includes('recordAbsentColumn'),true);assert.equal(f.recordCellHtml(cell('')).includes('recordEmptyString'),true);
  assert.equal(f.recordCellHtml(cell('<庭>')).includes('&lt;庭&gt;'),true);
});
test('accessible values and huge mid-string changes remain distinct without a giant live region',()=>{
  const cell=value=>({type:'VARCHAR',value});
  assert.match(f.recordCellHtml(cell(null)),/>SQL NULL</);
  assert.match(f.recordCellHtml(cell('NULL')), /&quot;NULL&quot;/);
  assert.match(f.recordCellHtml(cell('recordEmptyString')), /&quot;recordEmptyString&quot;/);
  const prefix='0'.repeat(53000),suffix='x'.repeat(54000);
  const b=cell(prefix+'B changed in the middle'+suffix),a=cell(prefix+'A changed in the middle'+suffix);
  const html=f.recordCellHtml(b,a);assert.ok(html.length<1200);assert.match(html,/B changed in the middle/);
  assert.match(html,/recordExcerpt/);assert.doesNotMatch(html,/record-full/);
  assert.match(f.recordCellHtml(cell('a'.repeat(1000)),cell('b')), /record-full/);
});
test('a busy comparison runtime is exclusive; superseded queued work never starts',async()=>{
  const state={},context=vm.createContext({state,Promise});vm.runInContext(actual('runComparisonTask'),context);
  let finish,entered,drop=false;const started=new Promise(r=>{entered=r}),events=[];
  const active=context.runComparisonTask(()=>true,async()=>{events.push('start A');entered();await new Promise(r=>{finish=r});events.push('stop A')});
  const stale=context.runComparisonTask(()=>!drop,async()=>{events.push('start B')});
  const next=context.runComparisonTask(()=>true,async()=>{events.push('start C');throw Error('read failed')});drop=true;
  await started;assert.deepEqual(events,['start A']);finish();await active;assert.equal(await stale,null);
  await assert.rejects(next,/read failed/);await context.runComparisonTask(()=>true,async()=>{events.push('start D')});
  assert.deepEqual(events,['start A','stop A','start C','start D']);
});
