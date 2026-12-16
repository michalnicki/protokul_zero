'use strict';
const {validRoad}=require('./travel.cjs');
// One on-demand request for a selected route, no bulk matrix or background requests.
// Explicit opt-in; coordinates of fictional locations can be sent only after the player asks.
function createRouter({fetcher=globalThis.fetch,enabled=false,now=Date.now}={}){
 const cache=new Map();let last=-Infinity;
 const key=(a,b)=>a.lat+','+a.lng+'>'+b.lat+','+b.lng;
 const get=(a,b)=>cache.get(key(a,b))||null;
 async function quote(a,b){
  const existing=get(a,b);if(existing)return existing;
  if(!enabled||a.id===b.id||now()-last<1100)return null;
  last=now();
  try{
   const coords=[a,b].map(x=>x.lng.toFixed(5)+','+x.lat.toFixed(5)).join(';');
   const res=await fetcher('https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=simplified&geometries=geojson&steps=false',{signal:AbortSignal.timeout(4500),redirect:'error',headers:{'User-Agent':'ProtokolZero-private-playtest/0.4'}});
   if(!res.ok)return null;
   const body=await res.json(),r=body.routes?.[0];
   const road={seconds:Math.round(r?.duration),meters:Math.round(r?.distance)};
   if(body.code!=='Ok'||!validRoad(road)||!Array.isArray(r.geometry?.coordinates)||r.geometry.coordinates.length>10000||!r.geometry.coordinates.every(c=>Array.isArray(c)&&c.length===2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[0]>=17.8&&c[0]<=19.4&&c[1]>=53.9&&c[1]<=55))return null;
   const value={...road,geometry:r.geometry.coordinates.map(c=>[c[1],c[0]])};
   if(cache.size>=1000)cache.delete(cache.keys().next().value);cache.set(key(a,b),value);return value;
  }catch{return null;}
 }
 return {get,quote};
}
module.exports={createRouter};
