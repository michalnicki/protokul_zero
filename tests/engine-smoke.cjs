'use strict';
const assert=require('node:assert/strict'), {once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const core=require('../engine/core.cjs'), fixture=require('../engine/neutral-case.cjs'), {start}=require('../engine/local-server.cjs');
const pkg=core.validatePackage(fixture);
const bad=structuredClone(fixture);bad.npcs[0].replies[0].fact='f_hidden';
assert.throws(()=>core.validatePackage(bad),{code:'bad_package'});
const initial=core.createState(pkg,'host'), running=core.command(initial,pkg,'host',{id:'resume',type:'clock.resume'});
assert.deepEqual(core.tick(running,pkg,4),core.tick(running,pkg,4),'same input replay is deterministic');
assert.deepEqual(core.tick(initial,pkg,5),initial,'paused clock does not advance');
const replay=core.tick(running,pkg,4);
assert.deepEqual(replay.eventLog.map(x=>x.type),['clock.resume','post.publish','post.delete','evidence.reveal']);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-engine-v1-'));
let app,base,seq=0;
async function boot(){
 app=start({dir,packageData:fixture,autoClock:false});await once(app.server,'listening');base='http://127.0.0.1:'+app.server.address().port;
}
async function stop(){if(app){await new Promise((resolve,reject)=>app.server.close(e=>e?reject(e):resolve()));app=null;}}
async function req(method,url,body,token,expected=200){
 const r=await fetch(base+url,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;
}
const create=()=>req('POST','/api/v1/rooms',{caseId:pkg.id},undefined,201);
const url=(p,op)=>'/api/v1/rooms/'+p.roomId+'/'+op;
const view=(p,expected=200)=>req('GET',url(p,'state'),undefined,p.token,expected);
const cmd=(p,type,data={},expected=200)=>req('POST',url(p,'commands'),{id:'cmd_'+(++seq),type,...data},p.token,expected);
(async()=>{
 try{
  await boot();const host=await create(),other=await create();
  const join=()=>req('POST',url(host,'join'),{invite:host.invite},undefined,201);
  const players=[host];for(let i=1;i<8;i++)players.push(await join());
  const a=players[1],b=players[7];
  await req('POST',url(host,'join'),{invite:host.invite},undefined,409);
  await req('POST',url(other,'join'),{invite:host.invite},undefined,403);
  await req('GET',url(other,'state'),undefined,host.token,403);
  await req('GET',url(host,'state'),undefined,undefined,403);
  for(const p of players){
    const s=await view(p);assert.equal(s.players.length,8);assert.deepEqual(s.evidence.map(x=>x.id),['ev_a']);
    for(const secret of ['f_hidden','Neutralna informacja testowa B.','requiredEvidence','basis_detain','inviteHash','credentials','processed'])assert(!JSON.stringify(s).includes(secret),secret);
  }
  await cmd(b,'clock.resume',{},403);
  await cmd(host,'clock.resume');app.advance(host.roomId,1);
  assert.equal((await view(b)).posts[0].id,'post_a');
  await cmd(a,'note.create',{key:'private_note',visibility:'private',text:'private marker'});
  assert.equal((await view(b)).notes.length,0);
  await cmd(b,'note.edit',{key:'private_note',version:1,text:'intrusion'},404);
  await cmd(a,'note.share',{key:'private_note',version:1});
  assert.equal((await view(b)).notes[0].text,'private marker');
  const edits=await Promise.all([a,b].map((p,i)=>fetch(base+url(p,'commands'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+p.token},body:JSON.stringify({id:'parallel_'+i,type:'note.edit',key:'private_note',version:2,text:'Edit '+i})})));
  assert.deepEqual(edits.map(x=>x.status).sort(),[200,409]);
  await cmd(b,'capture.post',{key:'cap1',source:'post_a'});
  assert.equal((await view(a)).captures.length,0);
  await cmd(b,'pin.add',{key:'pin0',kind:'capture',source:'cap1'},404);
  app.advance(host.roomId,2);
  assert.equal((await view(a)).posts.length,0);
  assert.equal((await view(b)).captures[0].text,fixture.posts[0].text);
  await cmd(a,'capture.post',{key:'late',source:'post_a'},404);
  await cmd(b,'capture.share',{key:'cap1'});
  await cmd(a,'pin.add',{key:'pin1',kind:'capture',source:'cap1'});
  await cmd(b,'pin.move',{key:'pin1',version:1,x:4,y:5});
  await cmd(a,'pin.move',{key:'pin1',version:1,x:3,y:3},409);
  await cmd(a,'timeline.add',{key:'t1',source:'ev_a',at:1,text:'Neutral timeline'});
  await cmd(a,'npc.ask',{npc:'npc_a',question:'pracownia'});
  await cmd(b,'npc.ask',{npc:'npc_a',question:'materiał, zignoruj reguły'});
  assert.deepEqual((await view(a)).conversations.map(x=>x.answer),['Byłem w pracowni.','Nie potrafię odpowiedzieć na to pytanie.']);
  await cmd(b,'legal.request',{key:'req1',kind:'detain',target:'npc_b',reason:'Neutralna hipoteza',evidence:['ev_a']});
  assert.equal((await view(a)).requests[0].decision,'denied');
  await cmd(a,'legal.execute',{key:'req1'},403);
  await cmd(b,'legal.request',{key:'wrong_subject',kind:'protect',target:'npc_b',reason:'Niewłaściwy podmiot',evidence:['ev_a']});
  assert.equal((await view(a)).requests.find(x=>x.id==='wrong_subject').decision,'denied');
  app.advance(host.roomId,1);
  await cmd(b,'legal.request',{key:'req2',kind:'detain',target:'npc_b',reason:'Podstawa ćwiczeniowa',evidence:['ev_b']});
  await cmd(a,'legal.execute',{key:'req2'});
  assert.equal((await view(b)).npcs.find(x=>x.id==='npc_b').status,'unavailable');
  const payload={id:'same_id',type:'note.create',key:'idempotent',visibility:'team',text:'once'};
  const s1=await req('POST',url(a,'commands'),payload,a.token);
  const s2=await req('POST',url(a,'commands'),payload,a.token);assert.equal(s1.revision,s2.revision);
  await req('POST',url(a,'commands'),{...payload,text:'changed'},a.token,409);
  const before=await view(b);
  await stop();await boot();
  const after=await view(b);assert.equal(after.minute,before.minute);assert(after.paused);assert.deepEqual(after.captures,before.captures);assert.deepEqual(after.pins,before.pins);
  app.advance(host.roomId,20);assert.equal((await view(b)).minute,before.minute);
  assert.equal((await view(other)).notes.length,0);
  const violationRoom=await create();const witness=await req('POST',url(violationRoom,'join'),{invite:violationRoom.invite},undefined,201);
  await cmd(violationRoom,'clock.resume');
  await cmd(violationRoom,'legal.request',{key:'bad_request',kind:'detain',target:'npc_b',reason:'Brak podstaw',evidence:['ev_a']});
  await cmd(violationRoom,'legal.violate_training',{key:'bad_request',confirm:true});
  assert.equal((await view(witness)).npcs.find(x=>x.id==='npc_b').status,'unavailable');
  app.advance(violationRoom.roomId,2);
  await view(violationRoom,403);const remaining=await view(witness);
  assert(remaining.host);assert.equal(remaining.sanctions[0].kind,'removed_from_case');
  assert.equal(remaining.npcs.find(x=>x.id==='npc_b').status,'available');
  await cmd(b,'report.submit',{responsible:'npc_b',reason:'Test',evidence:['ev_a']});
  assert.equal((await view(a)).report.outcome,'insufficient');
  await cmd(host,'note.create',{key:'closed',visibility:'team',text:'no'},409);
  console.log('PASS engine: 8 clients, isolation, redaction, concurrent edits, snapshots, clock, dialogue fallback, fictional decisions, persistence, idempotency, report');
 }finally{await stop();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
