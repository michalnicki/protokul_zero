'use strict';
const {setTimeout:sleep}=require('node:timers/promises');

// A printed hostname can precede both DNS propagation and connector registration.
// Check the unauthenticated login page through the OS resolver, never send a secret.
async function waitForGate(url,{request=fetch,delay=sleep,timeout=120000,now=Date.now,signal}={}){
 if(!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(url))throw Error('invalid_host');
 const end=now()+timeout;
 let backoff=1000;
 while(!signal?.aborted&&now()<end){
  const limit=AbortSignal.timeout(Math.max(1,Math.min(6000,end-now())));
  try{
   const res=await request(url+'/',{redirect:'error',cache:'no-store',signal:signal?AbortSignal.any([signal,limit]):limit});
   if(res.status===200&&res.headers.get('content-type')?.startsWith('text/html')){
    const html=await res.text();
    if(html.includes('<form id="login">')&&html.includes('/__alpha/login'))return true;
   }else await res.body?.cancel();
  }catch{ /* Temporary DNS, TLS and connection failures are retried until the deadline. */ }
  if(now()>=end||signal?.aborted)break;
  await delay(Math.min(backoff,end-now()),undefined,{signal}).catch(e=>{if(!signal?.aborted)throw e;});
  backoff=Math.min(backoff*2,5000);
 }
 return false;
}
module.exports={waitForGate};
