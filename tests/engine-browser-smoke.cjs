'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../engine/local-server.cjs'),fixture=require('../engine/neutral-case-v2.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-browser-engine-'));
 const app=start({dir,packageData:fixture,autoClock:false,storage:'sqlite'});await once(app.server,'listening');
 const base='http://127.0.0.1:'+app.server.address().port;
 let browser;
 try{
  browser=await chromium.launch();
  const a=await browser.newContext(),b=await browser.newContext();
  const A=await a.newPage(),B=await b.newPage();
  for(const page of [A,B]){
   await page.goto(base+'/health');
   await page.evaluate(async()=>{const m=await import('/engine-client.mjs');window.engine=new m.EngineClient();window.capturePNG=m.capturePNG;});
  }
  const credentials=await A.evaluate(async id=>engine.create(id),fixture.id);
  await B.evaluate(async x=>engine.join(x.roomId,x.invite),credentials);
  await A.evaluate(()=>engine.command('clock.resume'));app.advance(credentials.roomId,1);
  await B.evaluate(async()=>{await engine.refresh();await engine.command('capture.post',{key:'snapshot',source:'post_training'});});
  const snapshot=await B.evaluate(async()=>{const c=engine.state.captures[0],blob=await capturePNG(c);return {type:blob.type,size:blob.size,header:[...new Uint8Array(await blob.slice(0,8).arrayBuffer())]};});
  assert.equal(snapshot.type,'image/png');assert(snapshot.size>1000);assert.deepEqual(snapshot.header,[137,80,78,71,13,10,26,10]);
  await A.evaluate(()=>engine.refresh());assert.equal(await A.evaluate(()=>engine.state.captures.length),0);
  app.advance(credentials.roomId,2);
  await B.evaluate(async()=>{await engine.refresh();await engine.command('capture.share',{key:'snapshot'});});
  await A.evaluate(async()=>{await engine.refresh();await engine.command('pin.add',{key:'pin',kind:'capture',source:'snapshot'});});
  assert.equal(await A.evaluate(()=>engine.state.captures[0].text),'Wersja pierwotna.');
  assert.equal(await B.evaluate(async()=>{await engine.refresh();return engine.state.pins[0].source;}),'snapshot');
  const search=await A.evaluate(()=>engine.search('ochronny',{kind:'evidence'}));assert.equal(search.total,1);
  console.log('PASS browser API adapter: two isolated contexts, authenticated sync, PNG archive, search and shared pin');
 }finally{if(browser)await browser.close();await new Promise(ok=>app.server.close(ok));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
