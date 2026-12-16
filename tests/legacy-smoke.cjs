'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {chromium}=require('playwright');
const source=fs.readFileSync(require('node:path').join(__dirname,'../frontend/index.html'),'utf8');
const data=JSON.parse(source.match(/<script id="game-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(source)});
const errorList=[];
async function click(page,selector){await page.locator(selector).click({timeout:8000})}
async function tab(page,t){await click(page,'.nav [data-tab="'+t+'"]')}
async function doc(page,d,save=false){await tab(page,'files');await page.locator('#docsearch input').fill(d.name);await click(page,'#docsearch button');await click(page,'[data-doc="'+d.id+'"]');assert.equal(await page.locator('.doc-scale').count(),1);if(save)await click(page,'[data-action="save"]');}
async function role(page,r){if(!(await page.locator('.header .small').textContent()).startsWith(r==='A'?'Śledczy':'Analityk'))await click(page,'header [data-action="switch"]')}
async function fits(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow')}
async function main(){
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true});
try{
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
const p=await ctx.newPage();p.on('pageerror',e=>errorList.push(String(e)));await p.goto(url);await fits(p);await click(p,'[data-action="start"]');
const aDocs=data.docs.filter(x=>x.role==='A'&&!x.gate);assert(aDocs.length>=2);
await doc(p,aDocs[0],true);await fits(p);await click(p,'[data-action="doczoom"]');await fits(p);await doc(p,aDocs[1],true);await tab(p,'notes');await p.locator('#notes').fill('Test lokalnych notatek');await click(p,'[data-action="board"]');await p.locator('#boardform [name="when"]').fill('17.11, 20:30');await p.locator('#boardform [name="text"]').fill('Test wspólnej chronologii');await p.locator('#boardform [name="proof"]').selectOption(aDocs[0].id);await click(p,'#boardform button');assert.equal(await p.locator('.board-card').count(),1);
await click(p,'[data-action="back"]');await click(p,'[data-action="compare"]');await p.locator('[data-compare="0"]').selectOption(aDocs[0].id);await p.locator('[data-compare="1"]').selectOption(aDocs[1].id);assert.equal(await p.locator('.compare-grid .paper,.compare-grid .digital').count(),2);await fits(p);
await click(p,'header [data-action="sync"]');await click(p,'[data-action="export"]');const code=await p.locator('#outcode').inputValue();assert(code.startsWith('PZ1.'));
const ctx2=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});const q=await ctx2.newPage();q.on('pageerror',e=>errorList.push(String(e)));await q.goto(url);await click(q,'[data-role="B"]');await click(q,'[data-action="start"]');await click(q,'header [data-action="sync"]');await q.locator('#importform textarea').fill(code);await click(q,'#importform button');await tab(q,'notes');assert((await q.locator('#partner-notes').textContent()).includes('Test lokalnych notatek'));await click(q,'[data-action="board"]');assert.equal(await q.locator('.board-card').count(),1);await fits(q);await q.reload();await tab(q,'notes');assert((await q.locator('#partner-notes').textContent()).includes('Test lokalnych notatek'));await ctx2.close();
console.log('PASS mobile, document search, zoom, comparison, board, manual co-op and persistence');
for(const g of data.gates){await role(p,g.role);await tab(p,'tools');await p.locator('[data-gate="'+g.id+'"] input').fill(g.code);await click(p,'[data-gate="'+g.id+'"] button[type="submit"]');assert.equal(await p.locator('[data-gate="'+g.id+'"]').count(),0,'gate unlock');}
for(const r of ['A','B']){await role(p,r);for(const d of data.docs.filter(x=>x.role===r)){await doc(p,d);if(d.kind==='camera'){await p.locator('#frames').evaluate(el=>{el.value='25';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});await click(p,'[data-action="zoom"]');}}}
await tab(p,'report');for(const qn of data.questions)await p.locator('#q-'+qn.id).selectOption(String(qn.answer));for(const cb of await p.locator('#reportform input[name="proof"]').all())await cb.check();await click(p,'#reportform button[type="submit"]');assert.equal(await p.locator('.completed').count(),1);await p.reload();await tab(p,'report');assert.equal(await p.locator('.completed').count(),1);console.log('PASS all gated resources, evidence views, camera, final report and persistence');
const desktop=await browser.newContext({viewport:{width:1440,height:900}});const d=await desktop.newPage();d.on('pageerror',e=>errorList.push(String(e)));await d.addInitScript(()=>{window.Peer=class{constructor(id){this.id=id;this.open=false;this.handlers={}}on(k,v){this.handlers[k]=v}destroy(){} reconnect(){}}});await d.goto(url+'?room=testroom01&role=B');assert((await d.locator('.role.chosen').textContent()).includes('Analityk'));await click(d,'[data-action="start"]');await click(d,'header [data-action="sync"]');assert((await d.locator('.room-code').textContent()).includes('TESTROOM01'));await fits(d);assert.equal(errorList.length,0,errorList.join('\n'));console.log('PASS desktop, invitation role and JavaScript error check (live signalling not tested)');
await desktop.close();
const pv=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const v=await pv.newPage();v.on('pageerror',e=>errorList.push(String(e)));
await v.route('https://**/*',route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#334444"/></svg>'}):route.fulfill({contentType:'text/html',body:'<!doctype html><title>Map stub</title>'}));
await v.goto(url+'?preview=trojmiasto');assert.equal(await v.locator('#pz3-root .p3-cinema').count(),1);await fits(v);
for(let i=0;i<3;i++){await click(v,'[data-p3="next"]');assert.equal(await v.locator('.p3-shot img').count(),1)}await click(v,'[data-p3="next"]');assert.equal(await v.locator('.p3-table .p3-object').count(),5);await fits(v);
await click(v,'[data-p3="archive"]');assert.equal(await v.locator('.p3-paper img').count(),1);await click(v,'header [data-p3="desk"]');
await click(v,'[data-p3="map"]');for(let i=0;i<3;i++){await click(v,'[data-city="'+i+'"]');assert.equal(await v.locator('.p3-mapframe').count(),1)}await click(v,'header [data-p3="desk"]');
await click(v,'[data-p3="photos"]');await click(v,'[data-p3="zoom"]');assert.equal(await v.locator('.p3-photo.zoom').count(),1);await click(v,'[data-p3="mono"]');assert.equal(await v.locator('.p3-photo.monoimg').count(),1);await click(v,'[data-p3="nextphoto"]');await click(v,'header [data-p3="desk"]');
await click(v,'[data-p3="notes"]');await v.locator('#pz3-notes').fill('Test preview notes');await v.reload();await click(v,'[data-p3="desk"]');await click(v,'[data-p3="notes"]');assert.equal(await v.locator('#pz3-notes').inputValue(),'Test preview notes');await fits(v);
assert.equal(errorList.length,0,errorList.join('\n'));console.log('PASS Tricity cinematic preview, desk navigation, archive, map controls, image tools and separate notes (external media mocked)');await pv.close();await ctx.close();
}finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e.message);server.close();process.exitCode=1});
