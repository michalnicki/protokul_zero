'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../engine/local-server.cjs'),fixture=require('../engine/neutral-case.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-clock-'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const app=start({dir,packageData:fixture,autoClock:true,minuteMs:100,leaseMs:1500});
 await once(app.server,'listening');const base='http://127.0.0.1:'+app.server.address().port;
 try{
  const req=async(method,url,body,token)=>{const r=await fetch(base+url,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});assert(r.ok);return r.json();};
  const room=await req('POST','/api/v1/rooms',{caseId:fixture.id});
  const route=op=>'/api/v1/rooms/'+room.roomId+'/'+op;
  const get=()=>req('GET',route('state'),undefined,room.token);
  const c=await req('POST',route('commands'),{id:'resume',type:'clock.resume'},room.token);assert.equal(c.minute,0);
  let live;
  for(let i=0;i<20;i++){await delay(60);live=await get();if(live.minute>0)break;}
  assert(live.minute>0,'actual timer advanced');
  // Do not touch the room while lease expires.
  await delay(1900);
  const paused=await get();assert(paused.paused,'clock paused after no active clients');
  await delay(300);assert.equal((await get()).minute,paused.minute);
  console.log('PASS actual server timer and inactivity lease; no advancement after pause');
 }finally{await new Promise(ok=>app.server.close(ok));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
