const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(process.env.APP_HTML||path.join(__dirname,'../src/index.template.html'),'utf8');
const payload=html.match(/<script id="self-extract-payload"[^>]*>([\s\S]*?)<\/script>/);
const source=payload?require('node:zlib').gunzipSync(Buffer.from(payload[1],'base64')).toString():html;
const env=(names,extra={})=>{
  const ctx=vm.createContext({t:key=>key,lang:'en',arrowRows:rows=>rows,...extra});
  for(const name of names){
    const start=source.search(new RegExp('^  (?:async )?function '+name+'\\(','m'));
    assert.notEqual(start,-1,name);
    const tail=source.slice(start),end=tail.slice(1).search(/^  (?:async )?function /m);
    vm.runInContext(tail.slice(0,end+1),ctx);
  }
  return ctx;
};
const normalized=x=>JSON.parse(JSON.stringify(x));

test('shared data types preserve useful numeric and array types but never publish enum labels or other type parameters',()=>{
  const {sharedColumnType:clean}=env(['sharedColumnType']);
  const cases=[
    ['TIMESTAMP WITH TIME ZONE','TIMESTAMP WITH TIME ZONE'],['DECIMAL(18,3)[]','DECIMAL(18,3)[]'],
    ['INTEGER[3][2]','INTEGER[3][2]'],["ENUM('PRIVATE_A','PRIVATE_B')[]",'ENUM[]'],
    [`STRUCT("PRIVATE_FIELD" ENUM('PRIVATE_A'))[5]`,'STRUCT[5]'],
    [`MAP(VARCHAR, ENUM('PRIVATE_A'))[]`,'MAP[]'],[`UNION("PRIVATE_FIELD" VARCHAR)`,'UNION'],
    ['PRIVATE_CUSTOM_TYPE','USER-DEFINED'],['"PRIVATE_CUSTOM_TYPE"[]','USER-DEFINED[]']
  ];
  for(const [raw,wanted] of cases)assert.equal(clean(raw),wanted,raw);
});

test('share metadata reads only selected pairs in the bound catalog and typed allowlist; ignores unrelated query rows',async()=>{
  const calls=[];
  const connection={query:async sql=>{calls.push(sql);return [
    {table_schema:"s'",table_name:'a.b',column_name:'<&>',data_type:"ENUM('PRIVATE_A')",is_nullable:'YES',column_default:'PRIVATE_DEFAULT'},
    {table_schema:"s'",table_name:'a.b',column_name:'i',data_type:'INTEGER',is_nullable:'NO'},
    {table_schema:"s'",table_name:'a.b',column_name:'u',data_type:'VARCHAR',is_nullable:'UNKNOWN'},
    {table_schema:"s'",table_name:'PRIVATE_OBJECT',column_name:'PRIVATE_COLUMN',data_type:'INTEGER',is_nullable:'NO'}
  ]}};
  const ctx=env(['sqlIdent','sharedColumnType','loadSharedColumns','escapeHtml','qualifiedRelationLabel','buildSharedDictionaryHtml']);
  const groups=await ctx.loadSharedColumns(connection,[{schema:"s'",name:'a.b',estimated:9876543,sql:'PRIVATE_SQL'}],()=>true);
  assert.equal(calls.length,1);
  assert.match(calls[0],/table_catalog=current_database\(\)/);
  assert.match(calls[0],/\('s''','a\.b'\)/);
  assert.doesNotMatch(calls[0],/FROM\s+["']|\b(?:column_default|estimated|count|profile|duckdb_views)\b|SELECT\s+\*/i);
  assert.deepEqual(normalized(groups),[{schema:"s'",name:"a.b",columns:[{name:'<&>',type:'ENUM',nullable:'yes'},{name:'i',type:'INTEGER',nullable:'no'},{name:'u',type:'VARCHAR',nullable:null}]}]);
  const result=ctx.buildSharedDictionaryHtml(groups);
  assert.match(result,/&lt;&amp;&gt;/);assert.match(result,/s&#39;\.&quot;a\.b&quot;/);assert.match(result,/<td>—<\/td>/);
  assert.match(result,/default-src 'none'/);assert.doesNotMatch(result,/PRIVATE_|9876543|<script|href=|src=|\son\w+=/i);
});

test('missing metadata fails instead of silently exporting partial information',async()=>{
  const ctx=env(['sqlIdent','sharedColumnType','loadSharedColumns']);
  await assert.rejects(ctx.loadSharedColumns({query:async()=>[]},[{schema:'main',name:'gone'}],()=>true),/Missing column/);
});

test('closing/replacing the source during metadata reads cancels the old result and stops later batches',async()=>{
  let cancel=false,n=0;
  const groups=Array.from({length:65},(_,i)=>({schema:'main',name:'t'+i}));
  const ctx=env(['sqlIdent','sharedColumnType','loadSharedColumns']);
  const result=await ctx.loadSharedColumns({async query(){n++;cancel=true;return []}},groups,()=>!cancel);
  assert.equal(n,1);assert.equal(result,null);
});

test('download uses a fixed neutral filename only after positive selection and a current open dialog',async()=>{
  const names=['saveSharedDictionary'];
  for(const mode of ['empty','double','close','replace','current']){
    const logs=[],file={name:'PRIVATE_SOURCE.db'},conn={},dialog={open:true,close(){this.open=false}},state={conn,file};
    const session={generation:7,file,connection:conn,objects:[{schema:'main',name:'one'}],busy:mode==='double'};
    const context={state,shareSession:session,openFileGeneration:7,
      $:id=>id==='shareDictionaryDialog'?dialog:{querySelectorAll:()=>mode==='empty'?[]:[{value:'0'}]},
      updateShareSelection(){},async loadSharedColumns(){logs.push('metadata');if(mode==='close')dialog.close();if(mode==='replace')state.file={name:'another.db'};return [{}]},
      buildSharedDictionaryHtml:()=>'<html></html>',Blob,URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
      document:{body:{append(){}},createElement(){return {click(){logs.push(this.download)},remove(){}}}},toast(){},setTimeout(){}};
    await env(names,context).saveSharedDictionary();
    assert.deepEqual(logs,mode==='current'?['metadata','dictionary.html']:mode==='empty'||mode==='double'?[]:['metadata'],mode);
  }
});

test('qualified names with literal dots or quotes remain distinguishable in picker and exported heading',()=>{
  const ctx=env(['sqlIdent','qualifiedRelationLabel','escapeHtml','buildSharedDictionaryHtml']);
  assert.equal(ctx.qualifiedRelationLabel('main','orders'),'main.orders');
  assert.equal(ctx.qualifiedRelationLabel('org.sales','orders'),'"org.sales".orders');
  assert.equal(ctx.qualifiedRelationLabel('org','sales.orders'),'org."sales.orders"');
  assert.equal(ctx.qualifiedRelationLabel('org','sales"weekly'),'org.sales"weekly');
  assert.equal(ctx.qualifiedRelationLabel('org','sales."weekly"'),'org."sales.""weekly"""');
  const raw=ctx.buildSharedDictionaryHtml([{schema:'org.sales',name:'orders',columns:[]},{schema:'org',name:'sales.orders',columns:[]}]);
  assert.match(raw,/<h2>&quot;org.sales&quot;\.orders<\/h2>/);assert.match(raw,/<h2>org\.&quot;sales.orders&quot;<\/h2>/);
});
