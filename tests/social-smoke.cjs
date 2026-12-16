'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../frontend/social-lab.html'),'utf8');
(async()=>{const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(source)});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true});try{
const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto('http://127.0.0.1:'+server.address().port);
assert((await p.locator('#stats').textContent()).includes('801 aktywnych wpisów'));assert.equal(await p.locator('#profiles button').count(),9);assert.equal(await p.locator('#posts article').count(),12);
await p.locator('[data-id="training-moderation"] [data-capture]').click();assert.equal(await p.locator('#archiveCount').textContent(),'1');
const downloadPromise=p.waitForEvent('download');await p.locator('[data-id="training-moderation"] [data-png]').click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'pz-zrzut-training-moderation.png');const png=fs.readFileSync(await download.path());assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
for(let i=0;i<3;i++)await p.locator('#advance').click();assert((await p.locator('#stats').textContent()).includes('803 aktywnych wpisów'));assert.equal(await p.locator('[data-id="training-moderation"]').count(),0);assert.equal(await p.locator('#profiles button').count(),10);
await p.locator('#archive').click();assert.equal(await p.locator('[data-id="training-moderation"]').count(),1);assert((await p.locator('[data-id="training-moderation"]').textContent()).includes('oryginał usunięty'));
await p.reload();assert.equal(await p.locator('#archiveCount').textContent(),'1');await p.locator('#archive').click();assert.equal(await p.locator('[data-id="training-moderation"]').count(),1);
await p.locator('#feed').click();await p.locator('#profiles [data-profile="marta_polnoc"]').click();assert((await p.locator('#page').textContent()).includes('101 wyników'));await p.locator('#q').fill('niemozliwafraza999');await p.locator('#search button').first().click();assert.equal(await p.locator('#posts article').count(),0);
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile overflow');assert.deepEqual(errors,[]);console.log('PASS 800 seeded posts, 8 core profiles, generated posts and profiles, deletion, persistent archive, PNG export, search and mobile pagination');
}finally{await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
