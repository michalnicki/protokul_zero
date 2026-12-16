'use strict';
const assert=require('node:assert/strict'),{once}=require('node:events'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright'),{start}=require('../engine/local-server.cjs'),fixture=require('../engine/neutral-case-v2.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-map-')),app=start({dir,packageData:fixture,autoClock:false,storage:'sqlite'});await once(app.server,'listening');const base='http://127.0.0.1:'+app.server.address().port;
 let browser;try{
 browser=await chromium.launch();
 const a=await browser.newContext({viewport:{width:1366,height:850},reducedMotion:'reduce'}),b=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true});
 // Network-independent functional QA. No claim about actual OSM tiles or their appearance.
 for(const ctx of [a,b])await ctx.route('https://tile.openstreetmap.org/**',r=>r.abort());
 const A=await a.newPage(),B=await b.newPage(),errors=[];for(const p of [A,B])p.on('pageerror',e=>errors.push(String(e)));
 await A.goto(base);await A.locator('#start-coop').click();await A.locator('#office-photo').waitFor();
 const invite=await A.locator('#invite-url').inputValue();await B.goto(invite);await B.locator('#join-form button').click();await B.locator('#office-photo').waitFor();
 for(const p of [A,B]){
  await p.locator('.office-target[data-go=map]').click();
  // Leaflet's absolute-positioned map pane deliberately has zero intrinsic dimensions.
  // Check the visible viewport and actual rendered layers/controls instead.
  await p.locator('#geo-map.leaflet-container').waitFor({state:'visible'});
  await p.locator('#geo-map .leaflet-map-pane').waitFor({state:'attached'});
  await p.locator('#map-expand').click();
  await p.waitForFunction(()=>{const m=document.querySelector('#geo-map');return m&&m.clientWidth>150&&m.clientHeight>=250&&m.querySelectorAll('.leaflet-overlay-pane path').length>=50;});
  await p.locator('#geo-map .leaflet-control-zoom-in').click();
  await p.locator('#geo-map .leaflet-control-zoom-out').click();
  await p.locator('#map-districts').uncheck();
  await p.waitForFunction(()=>document.querySelectorAll('#geo-map .leaflet-overlay-pane path').length===0);
  await p.locator('#map-districts').check();
  await p.waitForFunction(()=>document.querySelectorAll('#geo-map .leaflet-overlay-pane path').length>=50);
 }
 await A.locator('#map-add').click();await A.locator('#geo-map').click({position:{x:120,y:140}});
 await A.locator('#map-form').waitFor();await A.locator('#map-form [name=title]').fill('Punkt QA');await A.locator('#map-form [name=description]').fill('Neutralny opis');
 await A.locator('#map-form [name=evidence]').selectOption('doc_a');
 const png=await A.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');x.fillStyle='#445566';x.fillRect(0,0,64,64);return c.toDataURL('image/png').split(',')[1];});
 await A.locator('#map-form [name=photo]').setInputFiles({name:'training.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await A.locator('#map-photo-preview img').waitFor();
 await A.locator('#map-form [type=submit]').click();await A.locator('#map-editor .map-detail').waitFor();assert((await A.locator('#map-editor').innerText()).includes('Punkt QA'));await A.locator('#map-editor img').waitFor();
 await B.locator('[data-map-select]').first().waitFor({timeout:15000});await B.locator('[data-map-select]').first().click();assert((await B.locator('#map-editor').innerText()).includes('Punkt QA'));await B.locator('#map-editor img').waitFor();
 await A.locator('#map-edit').click();await A.locator('#map-form [name=status]').selectOption('verified');await A.locator('#map-form [type=submit]').click();await A.locator('#map-editor .map-detail').waitFor();await A.waitForFunction(()=>document.querySelector('#map-editor').textContent.includes('Potwierdzone'));
 await B.waitForFunction(()=>document.querySelector('#map-editor').textContent.includes('Potwierdzone'));
 await A.locator('#map-filter').selectOption('witness');assert.equal(await A.locator('[data-map-select]').count(),0);await A.locator('#map-filter').selectOption('');
 await A.locator('#map-add').click();await A.locator('#geo-map').click({position:{x:240,y:220}});
 await A.locator('#map-form [name=title]').fill('Punkt B');
 await A.locator('#map-form [name=description]').fill('Test');
 await A.locator('#map-form [name=evidence]').selectOption('doc_a');
 await A.locator('#map-form [type=submit]').click();
 await A.locator('.map-shared-link').waitFor({state:'attached'});
 await B.locator('.map-shared-link').waitFor({state:'attached'});
 const shot=process.env.PZ_QA_SCREENSHOTS;if(shot){fs.mkdirSync(shot,{recursive:true});await A.screenshot({path:path.join(shot,'map-desktop.png'),fullPage:true});await B.screenshot({path:path.join(shot,'map-mobile.png'),fullPage:true});}
 A.once('dialog',d=>d.accept());await A.locator('#map-delete').click();
 await A.locator('.map-shared-link').waitFor({state:'detached'});
 await B.locator('.map-shared-link').waitFor({state:'detached'});
 await A.locator('[data-map-select]').click();
 A.once('dialog',d=>d.accept());await A.locator('#map-delete').click();await A.locator('[data-map-select]').waitFor({state:'detached'});await B.locator('[data-map-select]').waitFor({state:'detached',timeout:15000});
 assert.deepEqual(errors,[]);console.log('PASS map browser: two devices, real districts, zoom control, pin photo upload and shared update, filter');
 }finally{if(browser)await browser.close();await new Promise(ok=>app.server.close(ok));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
