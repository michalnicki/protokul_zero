'use strict';
// Versioned wire command contract. Core checks authorization, semantics and references.
const F=Object.freeze({
 'clock.pause':[], 'clock.resume':[],
 'city.travel':['place','road'],'city.wait':['minutes'],'city.inspect':['item'],'city.frame':['clip','frame'],
 'city.query':['source','collection'],'city.chat':['person','topic'],
 'note.create':['key','text','visibility'],'note.edit':['key','version','text'],'note.share':['key','version'],
 'capture.post':['key','source'],'capture.share':['key'],
 'pin.add':['key','kind','source'],'pin.move':['key','version','x','y'],
 'timeline.add':['key','source','at','text'],
 'npc.ask':['npc','question'],'npc.confront':['npc','evidence'],
 'hypothesis.create':['key','title','text','evidence'],'hypothesis.update':['key','version','status','text','evidence'],
 'evidence.follow_up':['key'],
 'evidence.compare':['source','kind','target'],
 'legal.request':['key','kind','target','reason','evidence'],'legal.execute':['key'],'legal.violate_training':['key','confirm'],
 'procedure.submit':['key','kind','target','reason','evidence'],'procedure.reconsider':['key','reason','evidence'],
 'procedure.execute':['key'],'procedure.override':['key','reason','confirm'],'procedure.release':['key'],
 'procedure.respond':['key','reason'],'procedure.appeal_review':['key','reason'],
 'map.create':['key','title','description','lat','lng','category','status','visibility','evidence','npcs','notes','captures','photo'],
 'map.update':['key','version','title','description','lat','lng','category','status','visibility','evidence','npcs','notes','captures','photo'],
 'map.delete':['key','version'],
 'report.submit':['responsible','reason','evidence','motivation','chronology','alternatives']
});
const OPTIONAL=new Set(['motivation','chronology','alternatives','road']);
const fail=code=>{throw Object.assign(Error(code),{code});};
function validate(c){
 if(!c||typeof c!=='object'||Array.isArray(c)||typeof c.id!=='string'||typeof c.type!=='string')fail('invalid_command');
 if(!Object.hasOwn(F,c.type))fail('unknown_command');
 const fields=F[c.type],allowed=new Set(['id','type',...fields]);
 if(Object.keys(c).some(k=>!allowed.has(k)))fail('invalid_command');
 if(fields.some(k=>!OPTIONAL.has(k)&&!Object.hasOwn(c,k)))fail('invalid_command');
 return c;
}
function stable(value){
 if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
module.exports={fields:F,validate,stable};
