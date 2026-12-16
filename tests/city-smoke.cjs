'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{once}=require('node:events');
const {chromium}=require('playwright'),core=require('../engine/core.cjs');
const raw=structuredClone(require('../engine/neutral-case-v2.cjs'));
raw.world.authored=true;
raw.world.epoch=Date.parse('2026-03-10T09:00:00+01:00');
const place=(id,lat,lng,space,inside)=>({id,lat,lng,name:'Punkt '+id,space,open:8,close:20,city:'Gdańsk',address:'Aleja '+id,tag:'Katalog',outside:'b4',inside,description:'Wejście',items:[]});
raw.world.city={base:'a',places:[place('a',54.35,18.64,'base','r0'),place('b',54.45,18.56,'monitor','r2'),place('c',54.5,18.56,'court','r3')],
 people:Object.fromEntries(raw.npcs.map(x=>[x.id,{from:8,to:18,face:'p0',work:'b',rest:'c',refusal:'Test',repeat:'Test',tone:'neutralny'}])),
 clips:[{id:'one',place:'b',name:'Ulica',date:'2026-03-10',frames:[{time:'08:30:01',photo:'f0',unlock:'doc_b'}]}]};
raw.world.city.places[2].requires=['doc_b'];
raw.world.city.places[1].items=[{id:'look',label:'Obejrzyj',text:'Szafka',x:50,y:45}];
const p=core.validatePackage(raw);
let state=core.addPlayer(core.createState(p,'owner'),'owner','other');
const view=actor=>core.project(state,p,actor);
const act=(actor,id,type,data)=>state=core.command(state,p,actor,{id,type,...data});
assert.equal(view('owner').city.places.length,2);
assert.throws(()=>act('other','bad','city.travel',{place:'c'}),{code:'not_found'});
assert.throws(()=>act('other','bad','city.frame',{clip:'one',frame:0}),{code:'unavailable'});
act('owner','trip','city.travel',{place:'b'});
assert.equal(view('owner').city.here,'b');assert.equal(view('other').city.here,'a');
assert(state.minute>0&&state.paused);
const t=state.minute;act('owner','trip','city.travel',{place:'b'});assert.equal(state.minute,t);
act('owner','snap','city.frame',{clip:'one',frame:0});
assert.equal(view('other').city.places.length,3);
act('owner','skip','city.wait',{minutes:720});
assert.throws(()=>act('owner','night','city.inspect',{item:'look'}),{code:'unavailable'});
act('owner','again','city.wait',{minutes:720});act('owner','look','city.inspect',{item:'look'});
assert.deepEqual(view('owner'),core.project(core.replay(p,'owner',state.journal),p,'owner'));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-city-'));
 const app=require('../engine/local-server.cjs').start({dir,packageData:raw,autoClock:false,mediaDir:process.env.PZ_NEUTRAL_ART});
 await once(app.server,'listening');
 const base='http://127.0.0.1:'+app.server.address().port;
 let browser;
 try{
  browser=await chromium.launch();
  const a=await browser.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce'});
  const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const b=await mobile.newPage();
  const errors=[];
  for(const page of [a,b]){
   page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(11000);
   await page.route('https://**/*',r=>r.abort());
  }
  await a.goto(base);await a.click('#start-coop');await a.waitForSelector('#waypoints button');
  await b.goto(await a.inputValue('#invite-url'));await b.click('#join-form button');await b.waitForSelector('.place-pin.mine');
  await a.fill('#city-find','Aleja b');await a.click('#waypoints button');await a.click('[data-city=travel]');
  await a.click('.door');await a.click('[data-city=inspect]');await a.waitForSelector('.visit .record');
  await a.click('[data-go=monitor]');await a.click('[data-city=frame]');
  await b.waitForFunction(()=>document.querySelector('#session-info')?.textContent.includes('2/8'));
  await b.click('#refresh-view');await b.waitForFunction(()=>document.querySelectorAll('#waypoints button').length===3);
  assert((await b.locator('.city-bar strong').innerText()).includes('Punkt a'));
  b.once('dialog',d=>d.accept());await b.click('#remember-team');
  const resumed=await b.context().newPage();
  await resumed.route('https://**/*',r=>r.abort());
  await resumed.goto(base);await resumed.click('#resume-team',{timeout:5000});
  await resumed.waitForSelector('.place-pin.mine',{timeout:5000});
  await resumed.close();
  await b.click('[data-go=site]');await b.click('.door');await b.click('[data-go=camera]');await b.waitForSelector('.portrait');
  for(const page of [a,b])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  if(process.env.PZ_NEUTRAL_ART){
   for(const [page,name] of [[a,'video'],[b,'mobile']])await page.screenshot({path:path.join(process.env.PZ_NEUTRAL_ART,'../neutral-qa/'+name+'.png')});
  }
  await a.click('[data-go=map]');await a.fill('#city-find','Aleja c');await a.click('#waypoints button');
  await a.click('[data-city=travel]');await a.click('.door');await a.click('[data-go=law]');
  const request=a.locator('form[data-form="procedure.submit"]');
  await request.locator('[name=kind]').selectOption('remand');
  await request.locator('[name=npc]').selectOption('b');
  await request.locator('[name=reason]').fill('Pierwsze stanowisko');
  await request.locator('[value=doc_a]').check();await request.locator('.primary').click();
  await a.waitForSelector('.view-law .record');await a.click('[data-city=wait][data-id="5"]');
  const again=a.locator('form[data-form="procedure.reconsider"]');
  await a.locator('details:has(form[data-form="procedure.reconsider"]) summary').click();
  await again.locator('[value=doc_b]').check();await again.locator('textarea').fill('Drugi materiał');
  await again.locator('.primary').click();
  await a.waitForSelector('form[data-form="procedure.reconsider"]',{state:'detached'});
  await a.click('[data-city=wait][data-id="5"]');await a.waitForSelector('[data-action="procedure.execute"]');
  assert((await a.locator('.view-law .record').first().innerText()).includes('Pierwsze stanowisko'));
  assert.deepEqual(errors,[]);
  console.log('PASS city: travel, co-op, local inspection, archive, discovery, availability, replay');
 }finally{await browser?.close();await new Promise(r=>app.server.close(r));fs.rmSync(dir,{force:true,recursive:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
