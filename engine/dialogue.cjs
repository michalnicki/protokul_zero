'use strict';
// Dialogue uses only authored facts and explicit prerequisites. Never guess a fact from a keyword.
const opening=[
 {key:'intro',question:'Dzień dobry. Czy możemy się poznać?'},
 {key:'context',question:'Co Pana lub Panią sprowadza w to miejsce?'},
 {key:'observe',question:'Czy coś ostatnio zwróciło Pana lub Pani uwagę?'}
];
const normalize=x=>String(x??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const same=(a,b)=>normalize(a)===normalize(b);
const hasPhrase=(q,t)=>(' '+q+' ').includes(' '+t+' ');
const own=(o,k)=>Object.hasOwn(o,k);
function history(s,n,actor){return s.conversations.filter(x=>x.npc===n.id&&(!actor||x.actor===actor));}
function available(s,n){
 const prior=history(s,n);
 return n.replies.filter(r=>(!r.requires||s.revealed.includes(r.requires))&&
   (!r.after||r.after.every(t=>prior.some(x=>x.topic===t||(!x.unmatched&&x.topic===undefined&&same(x.question,t))))));
}
function openingKey(q){return opening.find(o=>same(o.question,q))?.key;}
function opened(s,n,actor){
 const h=history(s,n,actor),keys=new Set(h.map(x=>x.opening||openingKey(x.question)).filter(Boolean));
 return keys.size>=2||h.some(x=>x.topic&&!x.opening)||h.some(x=>x.presented)||
   h.some(x=>!x.unmatched&&x.topic===undefined&&n.replies.some(r=>r.topic&&same(r.topic,x.question)));
}
function project(s,n,actor){
 const h=history(s,n,actor),ready=opened(s,n,actor);
 const topics=ready?available(s,n).filter(r=>r.topic&&!r.entry).map(r=>r.topic):[];
 return {opening:opening.map(x=>({question:x.question,asked:h.some(t=>t.opening===x.key||same(t.question,x.question))})),ready,
   topics:[...new Set(topics)],asked:h.map(x=>x.topic||x.question)};
}
function select(s,n,question){
 const q=normalize(question),rows=available(s,n),entry=openingKey(question);
 if(entry){const matches=rows.filter(r=>r.entry===entry);return {entry,reply:matches.length===1?matches[0]:null};}
 // A full authored question or explicit alias is the strongest signal.
 const exact=rows.filter(r=>[r.topic,...(r.aliases||[])].some(t=>t&&same(t,q)));
 if(exact.length===1)return {reply:exact[0]};
 if(exact.length>1)return {ambiguous:true};
 // Legacy match fields can still be entered literally. A one-word substring cannot answer an unrelated question.
 const literal=rows.filter(r=>same(r.match,q));
 if(literal.length===1)return {reply:literal[0]};
 if(literal.length>1)return {ambiguous:true};
 // Only authored multiword aliases or multiword legacy keys, with whole-word boundaries.
 const phrases=rows.filter(r=>[...(r.aliases||[]),r.match].some(t=>{const v=normalize(t);return v.split(' ').length>=2&&hasPhrase(q,v);}));
 return phrases.length===1?{reply:phrases[0]}:{ambiguous:phrases.length>1};
}
function basic(s,p,n,actor,entry){
 const h=history(s,n,actor),repeated=h.some(x=>x.opening===entry);
 if(entry==='intro')return repeated?'Przed chwilą się przedstawiałem. '+n.name+'.':'Dzień dobry. Nazywam się '+n.name+(n.role?'. '+n.role:'')+'.';
 if(entry==='context')return 'Spotykamy się tutaj. Proszę powiedzieć, jakiej sprawy dotyczy rozmowa.';
 return 'O jaki konkretnie czas albo zdarzenie chodzi? Bez tego trudno mi odpowiedzieć.';
}
function validate(n){
 const labels=new Set(n.replies.map(r=>r.topic).filter(Boolean));
 const entries=new Set();
 for(const r of n.replies){
  if(r.entry!==undefined){if(!opening.some(x=>x.key===r.entry)||entries.has(r.entry))return false;entries.add(r.entry);}
  if(r.aliases!==undefined&&(!Array.isArray(r.aliases)||r.aliases.length>20||!r.aliases.every(x=>typeof x==='string'&&x.trim()&&x.length<=100)))return false;
  if(r.after!==undefined&&(!Array.isArray(r.after)||r.after.length>20||!r.after.every(t=>typeof t==='string'&&labels.has(t)&&t!==r.topic)))return false;
 }
 // No prerequisite cycle. An author must provide an accessible entry into each chain.
 const pending=n.replies.filter(r=>r.topic),resolved=new Set();
 let progress=true;
 while(progress){progress=false;for(const r of pending)if(!resolved.has(r.topic)&&(!r.after||r.after.every(t=>resolved.has(t)))){resolved.add(r.topic);progress=true;}}
 return pending.every(r=>resolved.has(r.topic));
}
module.exports={opening,available,opened,project,select,basic,validate,normalize};
