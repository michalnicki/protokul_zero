'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../engine/local-server.cjs'),fixture=require('../engine/neutral-case-v2.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-sqlite-'));
let app,base;
async function boot(storage,opts={}){app=start({dir,packageData:fixture,storage,autoClock:false,...opts});await once(app.server,'listening');base='http://127.0.0.1:'+app.server.address().port;}
async function stop(){if(app){await new Promise((ok,no)=>app.server.close(e=>e?no(e):ok()));app=null;}}
async function req(method,url,body,token,expected=200){
 const r=await fetch(base+url,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;
}
const route=(p,op)=>'/api/v1/rooms/'+p.roomId+'/'+op;
let seq=0;
const cmd=(p,type,fields={})=>req('POST',route(p,'commands'),{id:'seq_'+(++seq),type,...fields},p.token);
(async()=>{
 try{
  await boot('json');
  const a=await req('POST','/api/v1/rooms',{caseId:fixture.id},null,201);
  const b=await req('POST',route(a,'join'),{invite:a.invite},null,201);
  await cmd(a,'note.create',{key:'note_a',text:'Prywatna treść',visibility:'private'});
  await cmd(a,'clock.resume');app.advance(a.roomId,1);
  await cmd(b,'capture.post',{key:'saved',source:'post_training'});app.advance(a.roomId,2);
  const old=await req('GET',route(b,'state'),undefined,b.token);assert.equal(old.captures[0].text,'Wersja pierwotna.');
  await stop();
  await boot('sqlite');
  const migrated=await req('GET',route(b,'state'),undefined,b.token);
  assert(migrated.paused);assert.equal(migrated.minute,3);assert.deepEqual(migrated.captures,old.captures);
  assert(fs.existsSync(path.join(dir,a.roomId+'.json')),'original preserved');
  assert(fs.existsSync(path.join(dir,'engine.sqlite')));
  const first=await req('GET',route(a,'search')+'?limit=20',undefined,a.token);
  assert.equal(first.total,800);assert.equal(first.items.length,20);
  const second=await req('GET',route(a,'search')+'?limit=20&offset=20',undefined,a.token);
  assert(!second.items.some(x=>first.items.some(y=>x.id===y.id)));
  const found=await req('GET',route(a,'search')+'?kind=evidence&q='+encodeURIComponent('ochronny'),undefined,a.token);
  assert.equal(found.total,1);assert.equal(found.items[0].id,'doc_protection');
  await req('GET',route(a,'search')+'?limit=1000',undefined,a.token,400);
  await req('GET',route(a,'search'),undefined,null,403);
  await cmd(b,'capture.share',{key:'saved'});
  await cmd(a,'pin.add',{key:'pin',kind:'capture',source:'saved'});
  await cmd(a,'clock.resume');app.advance(a.roomId,3);
  const next=await req('GET',route(a,'state'),undefined,a.token);
  await stop();await boot('sqlite');
  const restored=await req('GET',route(a,'state'),undefined,a.token);
  assert.equal(restored.minute,next.minute);assert(restored.paused);assert.deepEqual(restored.pins,next.pins);
  assert.equal(restored.notes[0].text,'Prywatna treść');
  assert.equal((await req('GET',route(b,'state'),undefined,b.token)).notes.length,0);
  console.log('PASS SQLite: non-destructive JSON import, two clients, authenticated paginated search, versioned capture, persisted state and restart pause');
 }finally{await stop();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
