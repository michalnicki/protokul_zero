'use strict';
// On-demand public data. No player coordinates, notes or package content go upstream.
const tristar='https://api.zdiz.gdynia.pl/ri/rest/';
let catalog,until=0;
async function json(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(6000),redirect:'error'});
 if(!r.ok)throw Error('offline');
 return r.json();
}
async function load(op,u){
 if(op==='address'){
  const town=u.searchParams.get('town'),street=u.searchParams.get('street');
  if(!['Gdańsk','Gdynia','Sopot','Rumia','Reda','Kowale','Kosakowo','Pruszcz Gdański'].includes(town)||!street||street.length>90||!/^[\p{L}\d ./-]+$/u.test(street))return [];
  const data=await json('https://services.gugik.gov.pl/uug/?request=GetAddress&srid=4326&address='+encodeURIComponent(town+', '+street));
  return Object.values(data.results||{}).filter(x=>x.city===town&&Number(x.accuracy)>=.8)
   .map(x=>({name:[x.street,x.number,x.city].filter(Boolean).join(' '),lat:+x.y,lng:+x.x})).filter(x=>x.lat>=54.1&&x.lat<=54.8&&x.lng>=18&&x.lng<=19.2);
 }
 if(!catalog||Date.now()>until){
  const list=await json(tristar+'cameras');
  catalog=list.cameras.map(x=>({id:x.id,name:x.name,lat:x.location.coordinates[1],lng:x.location.coordinates[0]}))
   .filter(x=>Number.isSafeInteger(x.id)&&typeof x.name==='string'&&x.lat>=54.1&&x.lat<=54.8&&x.lng>=18&&x.lng<=19.2);
  until=Date.now()+3600000;
 }
 if(op==='cameras')return catalog;
 const id=Number(u.searchParams.get('id'));
 if(!catalog.some(x=>x.id===id))return [];
 const data=await json(tristar+'camera_image_data?cameraId='+id);
 const shots=Array.isArray(data)?data:data?.imageUrl?[data]:Object.values(data||{}).flat();
 return shots.filter(x=>Number(x?.cameraId)===id&&/^\/ri\/camera\/images\/\d+$/.test(x.imageUrl))
  .map(x=>({image:'https://api.zdiz.gdynia.pl'+x.imageUrl,date:String(x.insertTime)}))
  .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,1);
}
module.exports={load};
