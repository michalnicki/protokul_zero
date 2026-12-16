'use strict';
const assert=require('node:assert/strict');
const {waitForGate}=require('../scripts/tunnel-ready.cjs');
(async()=>{
 const url='https://test-host.trycloudflare.com';
 let t=0,calls=0;
 const options={now:()=>t,delay:async ms=>{t+=ms;},request:async(u,init)=>{
  assert.equal(u,url+'/');assert.equal(init.redirect,'error');
  calls++;
  if(calls===1)throw Error('ENOTFOUND');
  if(calls===2)return new Response('',{status:502});
  return new Response(calls===3?'unrelated':'<form id="login"> /__alpha/login',{headers:{'content-type':'text/html'}});
 }};
 assert(await waitForGate(url,options));assert.equal(calls,4);
 await assert.rejects(waitForGate(url+'.example.org',options),/invalid_host/);
 const start=t;
 assert.equal(await waitForGate(url,{...options,timeout:7000,request:async()=>{throw Error('DNS');}}),false);
 assert.equal(t-start,7000);
 assert.equal(await waitForGate(url,{...options,signal:AbortSignal.abort()}),false);
 console.log('PASS offline gateway readiness, retry, deadline and cancellation');
})().catch(e=>{console.error(e);process.exitCode=1;});
