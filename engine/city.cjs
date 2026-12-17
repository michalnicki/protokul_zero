'use strict';
// A single shared clock, with a separate physical position for every investigator.
const {estimate,validRoad}=require('./travel.cjs'),ambient=require('./ambient.cjs');
const check=(v,code='invalid_input')=>{if(!v)throw Object.assign(Error(code),{code});};
const id=x=>typeof x==='string'&&/^[a-z0-9_-]{1,60}$/i.test(x);
const fmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'});
function hour(s,p){const [h,m]=fmt.format(p.world.epoch+s.minute*60000).split(':').map(Number);return h+m/60;}
function validate(city,npcs,evidence,posts){
 if(!city)return;
 const places=new Set(city.places.map(x=>x.id));
 check(places.size===city.places.length&&places.has(city.base),'bad_package');
 for(const a of city.places){
  check(id(a.id)&&a.name&&a.lat>=54.1&&a.lat<=54.8&&a.lng>=18&&a.lng<=19.2&&a.open>=0&&a.close<=24&&a.open<a.close,'bad_package');
  check(!a.requires||a.requires.every(k=>Object.hasOwn(evidence,k)),'bad_package');
  for(const x of a.items)check(id(x.id)&&x.label&&x.text&&(!x.unlock||Object.hasOwn(evidence,x.unlock))&&(!x.needs||Object.hasOwn(evidence,x.needs)),'bad_package');
 }
 for(const x of city.clips)check(places.has(x.place)&&x.frames.length&&x.frames.every(f=>!f.unlock||Object.hasOwn(evidence,f.unlock)),'bad_package');
 for(const n of Object.values(npcs)){
  const a=city.people[n.id];check(a&&places.has(a.work)&&places.has(a.rest)&&a.from<a.to,'bad_package');
 }
 for(const x of Object.values(posts))if(x.share)check(Object.hasOwn(posts,x.share),'bad_package');
}
function init(s,p){
 if(!p.world?.city)return;
 s.city={at:{},visits:[],findings:[],frames:[],acquired:Object.fromEntries(s.revealed.map(k=>[k,{at:0,via:'intake'}])),seen:{}};
}
function known(s,a){
 return !a.requires||a.requires.some(k=>s.revealed.includes(k))||
   a.spoken?.some(x=>s.conversations.some(t=>t.npc===x.npc&&(t.topic===x.topic||!t.unmatched&&t.question===x.topic)))||
   a.shared?.some(id=>Object.values(s.captures).some(x=>x.source===id&&x.visibility==='team'));
}
function available(a,h){return h>=a.open&&h<a.close;}
function current(s,p,actor){const c=p.world.city;return c.places.find(a=>a.id===(s.city.at[actor]||c.base));}
function travel(a,b,s,p,road){return estimate(a,b,p.world.epoch,s.minute,road);}
function contact(s,p,actor,npc){
 const c=p.world.city,who=c.people[npc],here=current(s,p,actor),h=hour(s,p);
 const held=s.npcStatus[npc]==='unavailable'&&Object.values(s.procedure?.measures||{}).some(m=>m.active&&m.target===npc&&['detain','remand'].includes(m.kind));
 const awake=h>=who.from&&h<who.to;
 const local=here.id===(awake?who.work:who.rest);
 const allowed=available(here,h)&&(held?here.space==='custody':s.npcStatus[npc]!=='unavailable'&&
   (here.id===c.base&&awake||local&&h>=7&&h<22));
 return {allowed,held,local,awake,from:who.from,to:who.to,face:who.face,context:local?(awake?'Na miejscu w godzinach pracy':'Na miejscu poza godzinami pracy'):held?'Rozmowa w areszcie':'Rozmowa w jednostce'};
}
function before(s,p,actor,c){
 if(!s.city)return;
 const here=current(s,p,actor),h=hour(s,p);
 if(['npc.ask','npc.confront'].includes(c.type)){
  check(Object.hasOwn(p.npcs,c.npc)&&contact(s,p,actor,c.npc).allowed,'unavailable');
 }
 const where={'pin.add':['base'],'pin.move':['base'],'hypothesis.create':['base'],'hypothesis.update':['base'],'procedure.submit':['prosecution','court'],'procedure.reconsider':['prosecution','court'],
 'procedure.execute':['prosecution','court'],'procedure.override':['prosecution','court'],
 'evidence.follow_up':['archive'],'evidence.compare':['lab'],'report.submit':['base']}[c.type];
 if(where)check(where.includes(here.space)&&available(here,h),'unavailable');
 if(['procedure.submit','procedure.reconsider','procedure.execute','procedure.override'].includes(c.type)){
  const kind=c.kind||s.procedure?.requests[c.key]?.kind;
  const rule=require('./procedure.cjs').RULES[kind];
  check(rule&&here.space===(rule.authority==='court'?'court':'prosecution'),'unavailable');
 }
}
function apply(s,p,actor,c,advance){
 if(!s.city)return false;
 const city=p.world.city,here=current(s,p,actor);
 const reveal=k=>{if(k&&!s.revealed.includes(k))s.revealed.push(k);};
 switch(c.type){
 case 'city.query':{
  check(here.space==='archive'&&available(here,hour(s,p)),'unavailable');
  check(s.revealed.includes(c.source)&&city.collections.includes(c.collection),'invalid_input');
  const rows=p.world.recovery.filter(r=>r.source===c.source&&r.collection===c.collection);
  for(const row of rows){
   reveal(row.unlock);
   if(!s.world.recovered.includes(row.id))s.world.recovered.push(row.id);
  }
  s.city.findings.push({actor,at:s.minute,place:here.id,item:'query',label:c.collection+' · '+p.evidence[c.source].title,
   text:rows.length?rows.map(r=>p.evidence[r.unlock].title).join(' · '):'W tym zbiorze nie ma powiązanego odpisu.'});
  return true;
 }
 case 'city.travel':{
  const dest=city.places.find(a=>a.id===c.place);
  check(dest&&known(s,dest),'not_found');
  check(c.road===undefined||validRoad(c.road),'invalid_input');
  const duration=travel(here,dest,s,p,c.road).minutes;
  if(duration)advance(duration);
  if(!s.finished&&!s.players[actor].removed){
   s.city.at[actor]=dest.id;
   s.city.visits.push({actor,place:dest.id,at:s.minute,duration});
   if(city.ambientEnabled&&['public','street'].includes(dest.space)){const visit=s.city.visits.filter(v=>v.actor===actor&&v.place===dest.id).length;const scene=ambient.encounter(dest,s.minute,visit);if(scene)s.city.findings.push({actor,at:s.minute,place:dest.id,item:'ambient',label:'Sytuacja na miejscu',text:scene});}
  }
  return true;
 }
 case 'city.wait':
  check(Number.isSafeInteger(c.minutes)&&c.minutes>=1&&c.minutes<=1440);
  check(c.minutes<=60||actor===s.hostId,'forbidden');advance(c.minutes);return true;
 case 'city.chat':{
  const r=ambient.atPlace(here,hour(s,p),s.minute,city.ambientEnabled).find(x=>x.id===c.person);check(r,'unavailable');
  const text=ambient.answer(r,c.topic);check(text,'invalid_input');
  s.city.findings.push({actor,at:s.minute,place:here.id,item:'chat',label:r.name,text});return true;
 }
 case 'city.inspect':{
  const item=here.items.find(x=>x.id===c.item);
  check(item&&available(here,hour(s,p)),'unavailable');
  const valid=!item.needs||s.revealed.includes(item.needs);
  if(valid)reveal(item.unlock);
  s.city.findings.push({actor,at:s.minute,place:here.id,item:item.id,label:item.label,
    text:valid?item.text:item.closed,source:valid?item.unlock:undefined});
  return true;
 }
 case 'city.frame':{
  check(here.space==='monitor'&&available(here,hour(s,p)),'unavailable');
  const clip=city.clips.find(x=>x.id===c.clip);
  check(clip&&known(s,city.places.find(a=>a.id===clip.place))&&Number.isInteger(c.frame)&&clip.frames[c.frame],'not_found');
  const frame=clip.frames[c.frame];
  if(!s.city.frames.some(f=>f.clip===c.clip&&f.frame===c.frame)){
   s.city.frames.push({actor,at:s.minute,clip:clip.id,frame:c.frame,time:frame.time,photo:frame.photo,name:clip.name,source:frame.unlock});
   reveal(frame.unlock);
  }
  return true;
 }
 }
 return false;
}
function after(s,p,actor,c){
 if(!s.city)return;
 for(const k of s.revealed)if(!Object.hasOwn(s.city.acquired,k))s.city.acquired[k]={at:s.minute,place:current(s,p,actor).id,via:c.type};
 if(c.type==='npc.ask'||c.type==='npc.confront'){
  const talk=s.conversations.at(-1),person=p.world.city.people[c.npc],prior=s.conversations.slice(0,-1).filter(t=>t.npc===c.npc);
  const old=prior.filter(t=>t.question===talk.question);
  // Never substitute an unrelated personality phrase for an unanswered question.
  // Repetition changes the conversational tone, not the content of testimony.
  talk.place=current(s,p,actor).id;
  talk.tone=c.type==='npc.confront'?person.pressure:old.length?'zniecierpliwienie':prior.length?'skupienie':person.tone;
 }
 if(c.type==='report.submit'&&s.report){
  const story=p.world.city.endings;
  s.report.epilogue=s.report.outcome!=='supported'?story[s.report.outcome]:
   s.report.procedure.violations?story.cost:story[story.extra.every(x=>s.revealed.includes(x))?'full':'supported'];
 }
}
function project(s,p,actor){
 if(!s.city)return;
 const c=p.world.city,here=current(s,p,actor),h=hour(s,p);
 const places=c.places.filter(a=>known(s,a)).map(a=>({
  id:a.id,name:a.name,address:a.address,city:a.city,lat:a.lat,lng:a.lng,space:a.space,
  tag:a.tag,open:a.open,close:a.close,available:available(a,h),travel:travel(here,a,s,p).minutes,trip:travel(here,a,s,p),outside:a.outside,ambient:!!a.ambient,photoReady:!!a.photoReady
 }));
 const hereNow=available(here,h);
 return {places,here:here.id,hour:h,description:here.description,inside:here.inside,collections:c.collections,
  residents:hereNow?ambient.atPlace(here,h,s.minute,c.ambientEnabled).map(({id,name,interest})=>({id,name,interest})):[],
  population:c.ambientEnabled?c.places.filter(x=>['public','street'].includes(x.space)).length*2:0,
  items:hereNow?here.items.map(({id,label,x,y})=>({id,label,x,y})):[],
  visits:structuredClone(s.city.visits),findings:structuredClone(s.city.findings),frames:structuredClone(s.city.frames),
  acquired:structuredClone(s.city.acquired),positions:Object.keys(s.players).filter(k=>!s.players[k].removed).map(k=>({actor:k,place:current(s,p,k).id})),
  people:Object.fromEntries(Object.keys(p.npcs).map(id=>[id,contact(s,p,actor,id)])),
  clips:c.clips.filter(x=>places.some(a=>a.id===x.place)).map(({id,place,name,date,frames})=>({id,place,name,date,
    frames:here.space==='monitor'&&hereNow?frames.map(({time,photo})=>({time,photo})):[]}))};
}
module.exports={validate,init,before,apply,after,project,current,known,travel};
