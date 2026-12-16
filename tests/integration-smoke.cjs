'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../engine/local-server.cjs'),fixture=require('../engine/neutral-case-v2.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-integrated-'));
 const app=start({dir,packageData:fixture,autoClock:false,storage:'sqlite'});await once(app.server,'listening');
 const base='http://127.0.0.1:'+app.server.address().port;
 const shot=process.env.PZ_QA_SCREENSHOTS;
 if(shot)fs.mkdirSync(shot,{recursive:true});
 let browser;
 try{
  browser=await chromium.launch();
  const a=await browser.newContext({viewport:{width:1366,height:850},reducedMotion:'reduce'}),b=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const A=await a.newPage(),B=await b.newPage(),errors=[];
  for(const p of [A,B])p.on('pageerror',e=>errors.push(String(e)));
  const click=(p,sel)=>p.locator(sel).click({timeout:15000});
  const visible=(p,sel)=>p.locator(sel).waitFor({state:'visible',timeout:15000});
  const fit=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2);
  const open=async(p,tool)=>{await click(p,'.office-target[data-go="'+tool+'"]');await visible(p,'.closeup-'+tool);assert(await fit(p));assert(await p.locator('.scene-photo>img').evaluate(async el=>{await el.decode();return el.naturalWidth===1672&&el.naturalHeight===941;}));};
  const back=async p=>{await p.keyboard.press('Escape');await visible(p,'#office-photo');};
  await A.goto(base);await B.goto(base);
  await visible(A,'.title-screen');await visible(B,'.title-screen');assert(await fit(A));assert(await fit(B));
  assert.equal(await A.locator('.title-screen h1').innerText(),'PROTOKÓŁ\nZERO');
  if(shot){await A.screenshot({path:path.join(shot,'01-title-desktop.png'),fullPage:true});await B.screenshot({path:path.join(shot,'02-title-mobile.png'),fullPage:true});}
  await click(A,'#start-coop');await visible(A,'#office-photo');
  const invite=await A.locator('#invite-url').inputValue();
  const session=await A.evaluate(()=>JSON.parse(sessionStorage.getItem('pz-integrated-v2')));
  assert.equal(await A.locator('.office-target').count(),7);
  await B.goto(invite);await visible(B,'#join-form');await click(B,'#join-form button');await visible(B,'#office-photo');
  assert.equal(await B.locator('.office-target').count(),7);
  await A.waitForFunction(()=>document.querySelector('#session-info')?.textContent.includes('2/8'));
  if(shot)await A.screenshot({path:path.join(shot,'03-office.png'),fullPage:true,mask:[A.locator('#invite-url')]});
  for(const tool of ['docs','camera','web','map','pins','board','report']){
   await open(A,tool);if(shot)await A.screenshot({path:path.join(shot,'tool-'+tool+'.png'),fullPage:true});await back(A);
   await open(B,tool);await back(B);
  }
  await open(A,'docs');await click(A,'[data-action="pin.evidence"][data-key="doc_a"]');await A.waitForFunction(()=>document.querySelector('#status')?.textContent==='Zapisano.');await back(A);
  await open(B,'pins');await visible(B,'.record');assert((await B.locator('.record').first().innerText()).includes('Dokument A'));await back(B);
  await open(A,'board');await A.locator('#note').fill('Prywatna notatka QA');
  A.once('dialog',d=>d.dismiss());await A.keyboard.press('Escape');assert.equal(await A.locator('#note').inputValue(),'Prywatna notatka QA');
  await click(A,'[data-form="note.create"] button');await visible(A,'[data-action="note.share"]');
  await back(A);await open(B,'board');assert(!(await B.locator('.integrated-tools').innerText()).includes('Prywatna notatka QA'));await back(B);
  await open(A,'board');await click(A,'[data-action="note.share"]');await A.locator('[data-action="note.share"]').waitFor({state:'detached'});await back(A);await open(B,'board');await visible(B,'.record');assert((await B.locator('.record').first().innerText()).includes('Prywatna notatka QA'));await back(B);
  app.advance(session.roomId,1);
  await open(A,'web');await A.locator('[data-form="search"] input').fill('Wersja pierwotna');await click(A,'[data-form="search"] button');await visible(A,'[data-action="capture.post"][data-key="post_training"]');await click(A,'[data-action="capture.post"][data-key="post_training"]');await visible(A,'[data-action="capture.share"]');
  app.advance(session.roomId,2);
  await click(A,'[data-action="capture.share"]');await A.locator('[data-action="capture.share"]').waitFor({state:'detached'});await back(A);
  await open(B,'web');await visible(B,'[data-action="download"]');assert((await B.locator('.integrated-tools').innerText()).includes('Wersja pierwotna'));await back(B);
  await open(A,'docs');await click(A,'details summary');
  const form=A.locator('[data-form="procedure.submit"]');await form.locator('[name=kind]').selectOption('protect');await form.locator('[name=npc]').selectOption('a');await form.locator('[name=reason]').fill('Wniosek szkoleniowy');await form.locator('[name=evidence][value=doc_protection]').check();await form.locator('button').click();
  await A.waitForFunction(()=>document.querySelector('.integrated-tools').textContent.includes('W toku'));
  app.advance(session.roomId,2);await click(A,'#refresh-view');await visible(A,'[data-action="procedure.execute"]');await click(A,'[data-action="procedure.execute"]');await visible(A,'[data-action="procedure.release"]');assert((await A.locator('.integrated-tools').innerText()).includes('Aktywne środki'));await back(A);
  await A.reload();await visible(A,'#resume');await click(A,'#resume');await visible(A,'#office-photo');assert.equal(await A.locator('.office-target').count(),7);
  assert.deepEqual(errors,[]);console.log('PASS integrated UI: title, two devices, 7+7 photo tools, shared pins, note guard, private/shared notes, archive and procedural request, reload');
 }finally{if(browser)await browser.close();await new Promise(ok=>app.server.close(ok));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
