'use strict';
const assert=require('node:assert/strict'),ambient=require('../engine/ambient.cjs'),core=require('../engine/core.cjs');
const raw=structuredClone(require('../engine/neutral-case-v2.cjs'));raw.world.authored=true;raw.briefing='Test neutralny';
raw.world.epoch=Date.parse('2026-03-10T09:00:00+01:00');
const place={id:'a',name:'Test',lat:54.35,lng:18.64,city:'Gdańsk',address:'test',tag:'Miasto',space:'base',open:0,close:24,items:[]};
raw.world.city={base:'a',places:[place],people:Object.fromEntries(raw.npcs.map(x=>[x.id,{from:0,to:24,work:'a',rest:'a'}])),clips:[]};
const catalog={rows:[['osm_n1','Park testowy',54.351,18.64,'Gdańsk','Test','Park','']]};
const p=core.validatePackage(ambient.expand(raw,catalog));assert.equal(p.world.city.places.length,2);assert.equal(raw.world.city.places.length,1);
let s=core.createState(p,'owner');s=core.command(s,p,'owner',{id:'go',type:'city.travel',place:'osm_n1'});
const v=core.project(s,p,'owner');assert.equal(v.city.population,2);assert.equal(v.city.here,'osm_n1');assert(v.city.residents.length>0);
const who=v.city.residents[0];s=core.command(s,p,'owner',{id:'talk',type:'city.chat',person:who.id,topic:'area'});assert.equal(s.city.findings.at(-1).label,who.name);
assert.throws(()=>core.command(s,p,'owner',{id:'bad',type:'city.chat',person:'bad',topic:'area'}),{code:'unavailable'});
assert.deepEqual(core.replay(p,'owner',s.journal),s);
const neutral=structuredClone(require('../engine/neutral-case-v2.cjs'));neutral.events.push({id:'guarded',at:4,type:'evidence.reveal',target:'doc_b',when:{missing:['doc_a']},blockedNotice:'Zdarzenie powstrzymane.'});
const p2=core.validatePackage(neutral);let t=core.createState(p2,'owner');t=core.command(t,p2,'owner',{id:'go',type:'clock.resume'});t=core.tick(t,p2,5);
assert(!t.revealed.includes('doc_b'));assert(core.project(t,p2,'owner').worldNotices.some(n=>n.text==='Zdarzenie powstrzymane.'));
console.log('PASS neutral ambient catalog, resident conversations, replay and conditional event.');

const archive=require('../engine/public-pois.json');assert.equal(archive.rows.length,500);const expanded=ambient.expand(raw,archive);assert(expanded.world.city.places.length>=480);assert(expanded.world.city.places.some(x=>x.city==='Gdynia'));assert(expanded.world.city.places.some(x=>x.city==='Sopot'));core.validatePackage(expanded);console.log('PASS offline archive integration, public geography and package validation');
