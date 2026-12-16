'use strict';
// Server-owned deterministic background simulation. No external publishing or model.
const {createHash}=require('node:crypto');
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(code)=>{throw Object.assign(Error(code),{code});};
const check=(v,code='invalid_input')=>{if(!v)fail(code);};
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(x)&&!['constructor','prototype'].includes(x);
const text=(x,n=2000)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
function validate(p,npcs,evidence,posts){
 const w=p.world;if(!w)return null;
 check(Number.isSafeInteger(w.seed)&&w.seed>=0,'bad_package');
 check(Array.isArray(w.profiles)&&w.profiles.length<=150,'bad_package');
 const seen=new Set();
 for(const x of w.profiles){
  check(id(x.id)&&!seen.has(x.id)&&!own(npcs,x.id)&&text(x.name,100)&&Array.isArray(x.topics)&&x.topics.length>0&&x.topics.every(t=>text(t,100)),'bad_package');seen.add(x.id);
 }
 check(Array.isArray(w.relations)&&w.relations.every(r=>own(npcs,r.from)&&own(npcs,r.to)&&r.from!==r.to&&['friend','family','colleague','conflict'].includes(r.kind)),'bad_package');
 check(Array.isArray(w.routines)&&w.routines.every(r=>own(npcs,r.npc)&&Number.isSafeInteger(r.at)&&r.at>=0&&text(r.location,100)),'bad_package');
 check(Array.isArray(w.recovery)&&w.recovery.every(r=>id(r.id)&&own(evidence,r.source)&&own(evidence,r.unlock)&&(r.label===undefined||text(r.label,150))),'bad_package');
 check(w.authored===undefined||typeof w.authored==='boolean','bad_package');
 check(w.epoch===undefined||Number.isSafeInteger(w.epoch)&&Math.abs(w.epoch)<8e15,'bad_package');
 const people=new Set([...seen,...Object.keys(npcs)]);
 check(w.reactions===undefined||Array.isArray(w.reactions)&&w.reactions.every(r=>
  own(evidence,r.after)&&own(posts,r.post)&&posts[r.post].at===0&&posts[r.post].published===undefined
  &&!posts[r.post].comments?.length&&!p.events.some(e=>e.target===r.post&&e.type==='post.publish')),'bad_package');
 for(const profile of [...w.profiles,...Object.values(npcs).map(x=>x.social).filter(Boolean)]){
  check((profile.bio===undefined||text(profile.bio,400))&&(profile.area===undefined||text(profile.area,100)),'bad_package');
 }
 check(w.links===undefined||Array.isArray(w.links)&&w.links.every(x=>people.has(x.from)&&people.has(x.to)&&x.from!==x.to&&text(x.label,100)),'bad_package');
 check(w.comparisons===undefined||Array.isArray(w.comparisons)&&w.comparisons.every(x=>
  own(evidence,x.source)&&own(evidence,x.unlock)&&(x.kind==='evidence'?own(evidence,x.target)&&x.target!==x.source:
   x.kind==='capture'&&own(posts,x.target)&&(x.version===undefined||Number.isSafeInteger(x.version)&&x.version>0))),'bad_package');
 return structuredClone(w);
}
function pick(seed,key,n){return createHash('sha256').update(seed+':'+key).digest().readUInt32BE(0)%n;}
function init(s,p){
 if(!p.world)return null;
 if(!s.world)s.world={locations:{},trust:{},hypotheses:{},generated:0,recovered:[],observations:[]};
 return s.world;
}
const openers=['Dzisiaj','Po pracy','Wczoraj wieczorem','W drodze do domu','W wolnej chwili','W weekend'];
const verbs=['wracam do tematu','mam ochotę na','rozmawialiśmy o','przypomniało mi się','planuję coś związanego z','czytałem o'];
const endings=['Może ktoś ma podobnie?','Zostawiam to tutaj.','Jeszcze do tego wrócę.','Miłego dnia wszystkim.','Bez pośpiechu.','Dajcie znać, co myślicie.'];
function generate(s,p,sequence){
 const profiles=p.world.profiles;if(!profiles.length)return;
 const i=sequence,seed=p.world.seed,a=profiles[pick(seed,'profile'+i,profiles.length)];
 const topic=a.topics[pick(seed,'topic'+i,a.topics.length)];
 const key='bg_'+i;
 if(!own(s.posts,key))s.posts[key]={id:key,author:a.id,text:openers[pick(seed,'o'+i,openers.length)]+' '+verbs[pick(seed,'v'+i,verbs.length)]+' '+topic+'. '+endings[pick(seed,'e'+i,endings.length)],version:1,at:s.minute,deleted:false,background:true};
}
function bootstrap(s,p){
 const w=init(s,p);if(!w)return;
 // Synthetic load fixture, not authored campaign content.
 if(p.world.authored)return;
 const initial=p.world.initialPosts??0;
 check(Number.isSafeInteger(initial)&&initial>=0&&initial<=1500,'bad_package');
 for(let i=0;i<initial;i++)generate(s,p,w.generated++);
}
function advance(s,p){
 const w=init(s,p);if(!w)return;
 // A reaction belongs to the first active minute after the discovery, even after a restart.
 for(const r of p.world.reactions||[]){
  if(own(s.posts,r.post)||!s.revealed.includes(r.after))continue;
  const {id,author,text}=p.posts[r.post];
  s.posts[id]={id,author,text,at:s.minute,version:1,deleted:false};
  s.eventLog.push({type:'post.publish',target:id,minute:s.minute});
 }
 for(const r of p.world.routines.filter(x=>x.at===s.minute))if(s.npcStatus[r.npc]!=='unavailable')w.locations[r.npc]=r.location;
 if(!p.world.authored&&s.minute>0&&s.minute%5===0)generate(s,p,w.generated++);
 // Simulated pressure changes cooperation only when the scenario defines a conflict.
 // No random changes to facts or critical evidence.
 const measures=s.procedure?.measures||{};
 for(const r of p.world.relations){
  if(r.kind!=='conflict')continue;
  const protectedTarget=Object.values(measures).some(m=>m.active&&m.kind==='protect'&&m.target===r.to);
  const sourceIsolated=s.npcStatus[r.from]==='unavailable';
  w.trust[r.to]=protectedTarget||sourceIsolated?'reassured':'cautious';
 }
}
function apply(s,p,actor,c){
 const w=init(s,p);if(!w)return false;
 switch(c.type){
 case 'evidence.compare':{
  check(id(c.source)&&s.revealed.includes(c.source)&&id(c.target),'invalid_evidence');
  const capture=c.kind==='capture'&&own(s.captures,c.target)?s.captures[c.target]:null;
  if(c.kind==='capture')check(capture&&(capture.owner===actor||capture.visibility==='team'),'not_found');
  else check(c.kind==='evidence'&&s.revealed.includes(c.target)&&c.source!==c.target,'invalid_evidence');
  const rule=p.world.comparisons?.find(r=>r.kind===c.kind&&(capture?
   r.source===c.source&&r.target===capture.source&&(!r.version||capture.version===r.version):
   r.source===c.source&&r.target===c.target||r.target===c.source&&r.source===c.target));
  if(rule&&!s.revealed.includes(rule.unlock))s.revealed.push(rule.unlock);
  w.observations.push({actor,source:c.source,kind:c.kind,target:c.target,result:rule?.unlock??null});
  return true;}
 case 'hypothesis.create':
  check(id(c.key)&&!own(w.hypotheses,c.key),'duplicate_id');check(text(c.title,150)&&text(c.text)&&Array.isArray(c.evidence)&&c.evidence.every(x=>s.revealed.includes(x)),'invalid_input');
  w.hypotheses[c.key]={id:c.key,author:actor,title:c.title,text:c.text,evidence:[...new Set(c.evidence)],status:'open',version:1};return true;
 case 'hypothesis.update':{
  check(id(c.key)&&own(w.hypotheses,c.key),'not_found');const h=w.hypotheses[c.key];check(c.version===h.version,'version_conflict');check(['open','supported','rejected'].includes(c.status)&&text(c.text)&&Array.isArray(c.evidence)&&c.evidence.every(x=>s.revealed.includes(x)));
  h.status=c.status;h.text=c.text;h.evidence=[...new Set(c.evidence)];h.version++;return true;}
 case 'evidence.follow_up':{
  const r=p.world.recovery.find(x=>x.id===c.key);check(r&&s.revealed.includes(r.source),'not_found');
  if(!s.revealed.includes(r.unlock))s.revealed.push(r.unlock);if(!w.recovered.includes(r.id))w.recovered.push(r.id);return true;}
 case 'npc.confront':{
  check(own(p.npcs,c.npc)&&(s.city||s.npcStatus[c.npc]!=='unavailable'),'unavailable');check(s.revealed.includes(c.evidence),'invalid_evidence');
  const reply=(p.npcs[c.npc].confrontations||[]).find(x=>x.evidence===c.evidence);
  if(reply?.unlock&&!s.revealed.includes(reply.unlock))s.revealed.push(reply.unlock);
  s.conversations.push({npc:c.npc,actor,minute:s.minute,presented:c.evidence,question:'Okazano materiał „'+p.evidence[c.evidence].title+'”',answer:reply?p.facts[reply.fact].text:'Nie mam nic do dodania w sprawie tego materiału.'});return true;}
 default:return false;
 }
}
function project(s,p,actor){
 const w=s.world;if(!w||!p.world)return null;
 const cast=p.world.authored?Object.values(p.npcs).map(x=>({id:x.id,name:x.name,bio:x.social?.bio||x.role,area:x.social?.area,topics:[],face:x.social?.face,cover:x.social?.cover})):[];
 return {profiles:[...p.world.profiles,...cast].map(({id,name,bio,area,topics,face,cover})=>({id,name,bio,area,topics:[...topics],face,cover})),
  epoch:p.world.epoch,links:(p.world.links||[]).map(({from,to,label})=>({from,to,label})),
  observations:w.observations.filter(x=>x.actor===actor).map(x=>structuredClone(x)),
  hypotheses:Object.values(w.hypotheses).map(x=>structuredClone(x)),locations:s.city?{}:structuredClone(w.locations),cooperation:structuredClone(w.trust),followUps:s.city?[]:p.world.recovery.filter(x=>s.revealed.includes(x.source)&&!w.recovered.includes(x.id)).map(x=>({id:x.id,source:x.source,label:x.label}))};
}
module.exports={validate,bootstrap,advance,apply,project};
