'use strict';
const serveOfficeAsset=require('../backend/office-assets.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright');const {start}=require('../backend/server.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-lab-test-'));
let app,browser;
async function api(url,route,cred,body,expect=200){const res=await fetch(url+route+(cred?'?room='+cred.room:''),{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(cred?{Authorization:'Bearer '+cred.token}:{})},body:body===undefined?undefined:JSON.stringify(body)});assert.equal(res.status,expect);return res.json()}
async function test(){
app=await start({dir});let url=app.url;
const a=await api(url,'/api/rooms',null,{},201),b={room:a.room,token:a.invite};
const other=await api(url,'/api/rooms',null,{},201);
let av=await api(url,'/api/session',a),bv=await api(url,'/api/session',b);
assert.equal(av.role,'A');assert.equal(bv.role,'B');assert.deepEqual(av.docs.map(x=>x.id),['T-A1','T-A3','T-A5']);assert.deepEqual(bv.docs.map(x=>x.id),['T-B1','T-B3','T-B5']);
await api(url,'/api/session',{room:other.room,token:a.token},undefined,401);
await api(url,'/api/action',a,{id:'wrong-role1',type:'read',doc:'T-B1'},403);
await api(url,'/api/action',a,{id:'locked-doc1',type:'read',doc:'T-A2'},403);
await api(url,'/api/action',a,{id:'early-guess1',type:'gate',answer:'F-27',evidence:['T-A1','T-B1']},422);
const e={id:'same-event1',type:'read',doc:'T-A1'};const r1=await api(url,'/api/action',a,e),r2=await api(url,'/api/action',a,e);assert.equal(r1.revision,r2.revision);
await api(url,'/api/action',a,{id:'same-event1',type:'note',text:'collision',expected:0},409);
await api(url,'/api/action',a,{id:'save-note1',type:'note',text:'First note',expected:0});
await api(url,'/api/action',a,{id:'stale-note1',type:'note',text:'Stale',expected:0},409);
assert.equal((await api(url,'/api/session',b)).notes.A.text,'First note');
await api(url,'/api/action',b,{id:'read-b001',type:'read',doc:'T-B1'});
await api(url,'/api/action',b,{id:'observe1x',type:'observe',doc:'T-B1',object:'training-bag'});
await api(url,'/api/action',a,{id:'gate-old1',type:'gate',answer:'F-27',evidence:['T-A1','T-B1']},422);
await api(url,'/api/action',a,{id:'read-a003',type:'read',doc:'T-A3'});await api(url,'/api/action',b,{id:'read-b003',type:'read',doc:'T-B3'});
await api(url,'/api/action',a,{id:'gate001x',type:'gate',answer:'F-27',evidence:['T-A1','T-B1','T-A3','T-B3']});
assert.equal((await api(url,'/api/session',b)).stage,1);
await app.close();app=await start({dir});url=app.url;
assert.equal((await api(url,'/api/session',a)).stage,1);
assert.equal((await api(url,'/api/session',a)).notes.A.text,'First note');
assert.equal((await api(url,'/api/session',other)).stage,0);
console.log('PASS role permissions, room isolation, gated data, evidence requirements, idempotency, note conflicts, durable restart');
browser=await chromium.launch({headless:true});
const ca=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cb=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
const A=await ca.newPage(),B=await cb.newPage();const errors=[];for(const p of [A,B])p.on('pageerror',e=>errors.push(String(e)));
async function click(p,s){await p.locator(s).click({timeout:15000})}
async function wait(p,s){await p.locator(s).waitFor({state:'visible',timeout:20000})}
async function fits(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow')}
async function checkOffice(page,mobile){
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const tool of ['docs','camera','web','map','pins','board','report']){
    const source=page.locator(mobile?'[data-access="'+tool+'"]':'.office-target[data-go="'+tool+'"]');
    if(mobile) await source.tap();
    else await source.click();
    await wait(page,'.closeup-'+tool);
    await fits(page);
    assert(await page.locator('.scene-photo').evaluate((scene,id)=>{
      const img=scene.querySelector('img');
      const surface=scene.querySelector('.surface');
      const header=document.querySelector('header');
      return img.naturalWidth===1672 && img.naturalHeight===941 &&
        img.src.endsWith('/assets/'+(id==='camera'?'monitor.png':id+'.webp')) &&
        !scene.contains(header) && !surface.querySelector('.physical-back') &&
        getComputedStyle(document.querySelector('.closeup'),'::before').backgroundImage.indexOf('/assets/assets/')<0;
    },tool),'photograph and external navigation: '+tool);
    if(tool==='camera'){
      assert(await page.locator('.monitor-scene').evaluate(scene=>{
        const flight=document.querySelector('.office-flight');
        if(!flight || !scene.getAnimations().length) return false;
        const office=flight.getBoundingClientRect();
        const glass=scene.querySelector('.monitor-display').getBoundingClientRect();
        return Math.abs(glass.x-office.x-616*office.width/1536)<1 &&
          Math.abs(glass.y-office.y-426*office.height/1024)<1 &&
          Math.abs(glass.width-350*office.width/1536)<1;
      }),'Monitor must follow the screen in the office shot');
      await page.locator('.office-flight').waitFor({state:'detached'});
      const bounds=await page.locator('.monitor-scene').evaluate(scene=>{
        const img=scene.querySelector('img');
        const rect=img.getBoundingClientRect();
        const display=scene.querySelector('.monitor-display');
        const glass=display.getBoundingClientRect();
        const x=img.naturalWidth/rect.width,y=img.naturalHeight/rect.height;
        return [img.naturalWidth,img.naturalHeight,Math.round((glass.left-rect.left)*x),
          Math.round((glass.top-rect.top)*y),Math.round(glass.width*x),Math.round(glass.height*y),
          glass.left>=0 && glass.right<=innerWidth && glass.top>=0 && glass.bottom<=innerHeight,
          display.scrollWidth<=display.clientWidth];
      });
      assert.deepEqual(bounds,[1672,941,197,73,1276,716,true,true]);
    }
    if(tool==='docs'){
      assert(await page.evaluate(()=>document.querySelector('.office-flight')?.getAnimations().some(a=>
        a.effect.getKeyframes().some(k=>k.transform.includes('scale')))));
      await page.locator('.office-flight').waitFor({state:'detached'});
    }
    await page.locator('.office-flight').waitFor({state:'detached'});
    assert(await page.locator('.surface').evaluate(el=>{
      const r=el.getBoundingClientRect(),photo=el.previousElementSibling.getBoundingClientRect();
      return r.left>=Math.max(0,photo.left)-1 && r.right<=Math.min(innerWidth,photo.right)+1 &&
        r.top>=Math.max(document.querySelector('header').getBoundingClientRect().bottom,photo.top)-1 &&
        r.bottom<=Math.min(innerHeight,photo.bottom)+1 && el.scrollWidth<=el.clientWidth+1;
    }),'surface must stay inside the photo and below game navigation: '+tool);
    await page.keyboard.press('Escape');
    assert(await source.evaluate(el=>document.activeElement===el));
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const tool of ['docs','web','pins','board','report']){
    await page.locator('.office-target[data-go="'+tool+'"]').press('Enter');
    await wait(page,'.closeup-'+tool);
    assert.equal(await page.locator('.office-flight').count(),0);
    assert.equal(await page.locator('.scene-photo').evaluate(el=>el.getAnimations({subtree:true}).length),0);
    await page.keyboard.press('Escape');
  }
  await page.locator('.office-target[data-go="camera"]').press('Enter');
  await wait(page,'.monitor-display');
  assert.equal(await page.locator('.office-flight').count(),0);
  assert.equal(await page.locator('.monitor-scene').evaluate(el=>el.getAnimations({subtree:true}).length),0);
  await page.keyboard.press('Escape');
  await page.locator('.office-target[data-go="map"]').press('Enter');
  await wait(page,'.closeup-map');
  assert.equal(await page.locator('.office-flight').count(),0);
  assert.equal(await page.locator('.closeup').evaluate(el=>el.getAnimations().length),0);
  await click(page,'header [data-go="desk"]');
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS office zoom, seven tools, viewport, focus, Escape and reduced motion',page.viewportSize());
}
await A.goto(url);await fits(A);assert.equal(await A.locator('.hero-art svg').count(),1);await click(A,'#intro-play');await click(A,'#intro-play');assert((await A.locator('h1').textContent()).includes('Ostatni transport'));await click(A,'#next');await click(A,'#next');await click(A,'#start');await wait(A,'#invite-url');await A.waitForFunction(()=>document.querySelector('#office-photo')?.naturalWidth===1536);assert.equal(await A.locator('.office-target[data-go="camera"]').count(),0);await click(A,'#office-guides');assert.equal(await A.locator('#office-scene.guides').count(),1);await click(A,'[data-go="map"]');await click(A,'[data-city="2"]');assert.equal(await A.locator('.map-paper h3').textContent(),'Gdynia');await fits(A);await click(A,'header [data-go="desk"]');const invite=await A.locator('#invite-url').inputValue();await B.goto(invite);await wait(B,'[data-go="camera"]');await B.waitForFunction(()=>document.querySelector('#office-photo')?.naturalWidth===1536);await fits(B);
await click(A,'[data-go="docs"]');await click(A,'[data-doc="T-A1"]');await wait(A,'.paper');assert.equal(await A.locator('.doc-table').count(),1);await click(A,'[data-doc="T-A3"]');await wait(A,'.paper');
await click(B,'[data-go="docs"]');await click(B,'[data-doc="T-B3"]');await wait(B,'.paper');await click(B,'header [data-go="desk"]');await click(B,'[data-go="camera"]');await click(B,'#generate');await B.waitForFunction(()=>document.querySelector('#camlabel')?.textContent.includes('Wygenerowano klip'),{},{timeout:20000});assert(await B.locator('#clip').evaluate(el=>el.src.startsWith('blob:')));await wait(B,'#hotspot');await click(B,'#hotspot');await wait(B,'#camera-result');await fits(B);await click(B,'#cam-zoom');assert.equal(await B.locator('#screen.zoomed').count(),1);await click(B,'#cam-mono');assert.equal(await B.locator('#screen.mono').count(),1);await click(B,'#cam-still');await click(B,'header [data-go="desk"]');await click(B,'[data-go="pins"]');assert((await B.locator('#pins').textContent()).includes('T-B1'));await fits(B);
await click(A,'header [data-go="board"]');await A.locator('#note').fill('Test: first context');await click(A,'#note-form button');await click(B,'header [data-go="board"]');await B.waitForFunction(()=>document.querySelector('#partner-note')?.textContent.includes('first context'));
await cb.setOffline(true);await B.locator('#note').fill('Test: queued offline');await click(B,'#note-form button');await B.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('Brak połączenia'));await cb.setOffline(false);await A.waitForFunction(()=>document.querySelector('#partner-note')?.textContent.includes('queued offline'),{},{timeout:15000});
await click(A,'header [data-go="report"]');await A.locator('[name=answer]').fill('F-27');for(const id of ['T-A1','T-B1','T-A3','T-B3'])await A.locator('[value="'+id+'"]').check();await click(A,'#gate button');await A.waitForFunction(()=>document.querySelector('h2')?.textContent.includes('Gdzie odłożono'));await click(A,'[data-go="desk"]');await click(A,'[data-go="docs"]');await click(A,'[data-doc="T-A2"]');await click(A,'[data-doc="T-A4"]');await wait(A,'.paper');
await click(B,'[data-go="desk"]');await click(B,'[data-go="docs"]');await click(B,'[data-doc="T-B4"]');await wait(B,'.paper');await click(B,'header [data-go="desk"]');await click(B,'[data-go="web"]');await B.locator('#query').fill('F-27');await click(B,'#search button');await wait(B,'#read-social');await click(B,'#read-social');
await click(A,'[data-go="desk"]');await A.waitForFunction(()=>document.querySelector('#progress')?.textContent.includes('B 4'));await click(A,'header [data-go="report"]');await A.locator('[name=answer]').fill('C4');for(const id of ['T-A2','T-B2','T-A4','T-B4'])await A.locator('[value="'+id+'"]').check();await click(A,'#gate button');await wait(A,'#approve');await click(A,'#approve');await click(B,'header [data-go="report"]');await wait(B,'#approve');await click(B,'#approve');await wait(A,'.complete');await wait(B,'.complete');
await B.reload();await wait(B,'header [data-go="report"]');await click(B,'header [data-go="report"]');await wait(B,'.complete');
assert.equal(errors.length,0,errors.join('\n'));console.log('PASS two independent browser contexts, actual MediaRecorder clip, clickable object, notes sync, offline queue, search, shared report, reload');
await ca.close();await cb.close();
const solo=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true});const S=await solo.newPage();S.on('pageerror',e=>errors.push(String(e)));await S.goto(url);await click(S,'#start-solo');await wait(S,'#office-photo');await S.waitForFunction(()=>document.querySelector('#office-photo')?.naturalWidth===1536);assert.equal(await S.locator('#switch-seat').count(),0);assert.equal(await S.locator('#invite-url').count(),0);assert.equal(await S.locator('.office-target').count(),7);await fits(S);
await checkOffice(S,true);
await S.locator('.office-target[data-go="board"]').click();
await S.fill('#note','QA');
S.once('dialog',dialog=>dialog.dismiss());
await S.keyboard.press('Escape');
assert.equal(await S.inputValue('#note'),'QA');
await click(S,'header [data-go="board"]');
assert.equal(await S.inputValue('#note'),'QA');
S.once('dialog',dialog=>dialog.dismiss());
await click(S,'header [data-go="report"]');
assert.equal(await S.inputValue('#note'),'QA');
S.once('dialog',dialog=>dialog.accept());
await click(S,'header [data-go="report"]');
await wait(S,'.closeup-report');
await click(S,'header [data-go="desk"]');
console.log('PASS unsaved note guard, cancel, discard and same-tool navigation');
await click(S,'[data-go="docs"]');await click(S,'[data-doc="T-A1"]');await wait(S,'.paper');await click(S,'[data-doc="T-A3"]');await wait(S,'.paper');
await click(S,'header [data-go="board"]');await S.locator('#note').fill('Solo shared note');await click(S,'#note-form button');await S.waitForFunction(()=>document.querySelector('#status')?.textContent==='Zapisano');
await click(S,'header [data-go="desk"]');await click(S,'header [data-go="board"]');assert.equal(await S.locator('#note').inputValue(),'Solo shared note');await click(S,'header [data-go="desk"]');
await click(S,'[data-go="docs"]');await click(S,'[data-doc="T-B3"]');await wait(S,'.paper');await click(S,'header [data-go="desk"]');await click(S,'[data-go="camera"]');await click(S,'#fallback');await wait(S,'#hotspot');await click(S,'#hotspot');await wait(S,'#camera-result');
await click(S,'header [data-go="report"]');await S.locator('[name=answer]').fill('F-27');for(const id of ['T-A1','T-B1','T-A3','T-B3'])await S.locator('[value="'+id+'"]').check();await click(S,'#gate button');await S.waitForFunction(()=>document.querySelector('h2')?.textContent.includes('Gdzie odłożono'));
await click(S,'header [data-go="desk"]');await wait(S,'[data-go="docs"]');await click(S,'[data-go="docs"]');await click(S,'[data-doc="T-A2"]');await wait(S,'.paper');await click(S,'[data-doc="T-A4"]');await wait(S,'.paper');
await click(S,'header [data-go="desk"]');await wait(S,'[data-go="web"]');await click(S,'[data-go="docs"]');await click(S,'[data-doc="T-B4"]');await wait(S,'.paper');await click(S,'header [data-go="desk"]');await click(S,'[data-go="web"]');await S.locator('#query').fill('sopot');await click(S,'#search button');assert((await S.locator('.network-profile').count())>=2);await S.locator('#query').fill('nieistniejacy123');await click(S,'#search button');assert.equal(await S.locator('.network-profile').count(),0);await S.locator('#query').fill('F-27');await click(S,'#search button');await click(S,'#read-social');await S.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('Wpis dołączony'));
await click(S,'header [data-go="report"]');await S.locator('[name=answer]').fill('C4');for(const id of ['T-A2','T-B2','T-A4','T-B4'])await S.locator('[value="'+id+'"]').check();await click(S,'#gate button');await wait(S,'#approve');await click(S,'#approve');await wait(S,'.complete');await S.reload();await wait(S,'#office-photo');assert.equal(await S.locator('#switch-seat').count(),0);await click(S,'header [data-go="report"]');await wait(S,'.complete');await fits(S);assert.equal(errors.length,0,errors.join('\n'));console.log('PASS solo full investigation, unified document access, shared notebook, photographic scene, no seat switch, single report approval and reload');await solo.close();
const http=require('node:http'),previewSource=fs.readFileSync(path.join(__dirname,'../frontend/lab-preview.html'),'utf8');
const previewServer=http.createServer((req,res)=>{
  if(req.method==='GET' && serveOfficeAsset(req.url,res))return;
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(previewSource)});
await new Promise(r=>previewServer.listen(0,'127.0.0.1',r));const previewUrl='http://127.0.0.1:'+previewServer.address().port;
const pc=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});try{
const P=await pc.newPage();P.on('pageerror',e=>errors.push(String(e)));const requests=[];P.on('request',r=>requests.push(r.url()));
await P.goto(previewUrl);await click(P,'#start-solo');await wait(P,'#office-photo');await P.waitForFunction(()=>document.querySelector('#office-photo')?.naturalWidth===1536);assert.equal(await P.locator('#switch-seat').count(),0);assert.equal(await P.locator('#invite-url').count(),0);
await checkOffice(P,false);
const desktop=await browser.newPage({viewport:{width:1366,height:850}});
try {
  await desktop.route('**/assets/monitor.png',route=>route.abort());
  await desktop.goto(previewUrl);
  await click(desktop,'#start-solo');
  await desktop.waitForFunction(()=>document.querySelector('#office-photo')?.naturalWidth===1536);
  await click(desktop,'.office-target[data-go="camera"]');
  await desktop.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('zdjęcia monitora'));
  assert.equal(await desktop.locator('.monitor-scene').count(),0);
  await desktop.unroute('**/assets/monitor.png');
  await checkOffice(desktop,false);
} finally { await desktop.close() }
await click(P,'[data-go="docs"]');await click(P,'[data-doc="T-A1"]');await P.waitForFunction(()=>document.querySelector('.paper h3')?.textContent==='Zlecenie transportu');await click(P,'[data-doc="T-A3"]');await P.waitForFunction(()=>document.querySelector('.paper h3')?.textContent==='Protokół wydania');
await click(P,'header [data-go="desk"]');await wait(P,'[data-go="camera"]');await click(P,'[data-go="docs"]');await click(P,'[data-doc="T-B3"]');await wait(P,'.paper');await click(P,'header [data-go="desk"]');await click(P,'[data-go="camera"]');await click(P,'#fallback');await wait(P,'#hotspot');await click(P,'#hotspot');await wait(P,'#camera-result');
await click(P,'header [data-go="report"]');await P.locator('[name=answer]').fill('F-27');for(const id of ['T-A1','T-B1','T-A3','T-B3'])await P.locator('[value="'+id+'"]').check();await click(P,'#gate button');await P.waitForFunction(()=>document.querySelector('h2')?.textContent.includes('Gdzie odłożono'));
await click(P,'header [data-go="desk"]');await wait(P,'[data-go="docs"]');await click(P,'[data-go="docs"]');await click(P,'[data-doc="T-A2"]');await P.waitForFunction(()=>document.querySelector('.paper h3')?.textContent==='Rejestr przyjęcia');await click(P,'[data-doc="T-A4"]');await P.waitForFunction(()=>document.querySelector('.paper h3')?.textContent==='Komunikat o zmianie układu');
await click(P,'header [data-go="desk"]');await wait(P,'[data-go="web"]');await click(P,'[data-go="docs"]');await click(P,'[data-doc="T-B4"]');await wait(P,'.paper');await click(P,'header [data-go="desk"]');await click(P,'[data-go="web"]');await P.locator('#query').fill('F-27');await click(P,'#search button');await click(P,'#read-social');await P.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('Wpis dołączony'));
await click(P,'header [data-go="report"]');await P.locator('[name=answer]').fill('C4');for(const id of ['T-A2','T-B2','T-A4','T-B4'])await P.locator('[value="'+id+'"]').check();await click(P,'#gate button');await wait(P,'#approve');await click(P,'#approve');await wait(P,'.complete');await P.reload();await wait(P,'#office-photo');assert.equal(await P.locator('#switch-seat').count(),0);await click(P,'header [data-go="report"]');await wait(P,'.complete');await fits(P);assert.equal(requests.filter(u=>u.includes('/api/')).length,0,'standalone preview should not call API over network');assert.equal(errors.length,0,errors.join('\n'));console.log('PASS standalone local solo preview, expanded evidence chain, persistence and no network API');
}finally{await pc.close();await new Promise(r=>previewServer.close(r))}

}
test().catch(e=>{console.error(e.stack||e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(app)await app.close().catch(()=>{});fs.rmSync(dir,{recursive:true,force:true})});
