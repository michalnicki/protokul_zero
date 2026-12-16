'use strict';
const assert=require('node:assert/strict');
const core=require('../engine/core.cjs');
const raw=structuredClone(require('../engine/neutral-case-v2.cjs'));
raw.world.authored=true;
raw.posts.push({id:'feedback',author:'person_2',text:'Response',at:0});
raw.world.reactions=[{after:'doc_b',post:'feedback'}];
raw.world.links=[{from:'a',to:'person_0',label:'Klub testowy'}];
raw.world.comparisons=[
 {source:'doc_a',kind:'capture',target:'post_training',version:1,unlock:'doc_b'},
 {source:'doc_a',kind:'evidence',target:'doc_b',unlock:'doc_result'}
];
raw.posts[0].comments=[{author:'person_0',at:1,text:'First'},{author:'person_1',at:2,text:'Second'}];
raw.posts.push({id:'older',author:'person_0',at:0,published:-10,text:'Archive'});
raw.events.push({id:'first',type:'post.publish',at:0,target:'older'});
raw.npcs[0].replies.push({topic:'Supplement',fact:'fact_b',match:'supplement',requires:'doc_result'});
const p=core.validatePackage(raw);
let s=core.addPlayer(core.createState(p,'host'),'host','guest'),seq=0;
const view=(id='host')=>core.project(s,p,id);
function act(type,fields={},actor='host'){
 s=core.command(s,p,actor,{type,id:'c'+(++seq),...fields});
}
const ask=()=>act('npc.ask',{npc:'a',question:'Supplement'});
assert.equal(view().posts.length,1);
assert(!view().npcs[0].topics.includes('Supplement'));
ask();assert.notEqual(view().conversations.at(-1).answer,raw.facts[1].text);
act('clock.resume');s=core.tick(s,p,1);
assert.equal(view().posts[0].comments.length,1);
assert(!JSON.stringify(view()).includes('Second'));
assert(!Object.hasOwn(view().world,'comparisons'));
act('capture.post',{source:'post_training',key:'copy'});
s=core.tick(s,p,1);
assert.equal(view().posts[0].comments.length,2);
act('capture.post',{source:'post_training',key:'edited'});
s=core.tick(s,p,60);
assert.equal(view().posts.length,1);
assert.equal(view().captures[0].comments.length,1);
const compare=(target,actor)=>act('evidence.compare',{kind:'capture',source:'doc_a',target},actor);
assert.throws(()=>compare('copy','guest'),{code:'not_found'});
compare('edited');assert(!s.revealed.includes('doc_b'));
compare('copy');assert(s.revealed.includes('doc_b'));
assert(!s.posts.feedback);
s=core.tick(s,p,2);assert.equal(view().posts[0].id,'feedback');assert.equal(s.posts.feedback.at,s.minute-1);
assert.equal(view('guest').world.observations.length,0);
assert.throws(()=>act('evidence.compare',{kind:'evidence',source:'doc_a',target:'doc_result'}),{code:'invalid_evidence'});
act('evidence.compare',{kind:'evidence',source:'doc_b',target:'doc_a'});
assert(view().npcs[0].topics.includes('Supplement'));
ask();assert.equal(view().conversations.at(-1).answer,raw.facts[1].text);
assert.deepEqual(core.project(core.replay(p,'host',s.journal),p,'host'),view());
raw.posts[0].comments[0].author='missing';
assert.throws(()=>core.validatePackage(raw),{code:'bad_package'});
console.log('PASS authored chronology, comments, snapshots, comparisons, gated topics and replay');
