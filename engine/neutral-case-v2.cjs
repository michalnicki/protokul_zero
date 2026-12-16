'use strict';
// Deliberately artificial data. This fixture is NOT a campaign or a spoiler.
module.exports={
 schemaVersion:1,procedureVersion:2,id:'engine_v2_training',version:1,title:'Neutralna próba mechanik v2',
 facts:[{id:'fact_a',text:'Byłem w pracowni.'},{id:'fact_b',text:'Widziałem dokument A.'},{id:'fact_c',text:'Informacja wyłącznie dla postaci C.'}],
 npcs:[
 {id:'a',name:'Osoba A',knowledge:['fact_a','fact_b'],replies:[{match:'pracownia',fact:'fact_a'}],confrontations:[{evidence:'doc_a',fact:'fact_b'}]},
 {id:'b',name:'Osoba B',knowledge:[],replies:[]},
 {id:'c',name:'Osoba C',knowledge:['fact_c'],replies:[]}],
 posts:[{id:'post_training',author:'a',text:'Wersja pierwotna.',at:1}],
 evidence:[
 {id:'doc_a',title:'Dokument A',text:'Materiał szkoleniowy A.',subject:'b',tags:['suspicion','interference_risk','strong_suspicion']},
 {id:'doc_b',title:'Dokument B',text:'Materiał szkoleniowy B.',subject:'b',tags:['alternatives_inadequate','location_link','evidence_expected']},
 {id:'doc_protection',title:'Wniosek ochronny',text:'Materiał szkoleniowy C.',subject:'a',tags:['witness_risk']},
 {id:'doc_result',title:'Wynik czynności',text:'Materiał szkoleniowy D.',subject:'b',tags:[]}],
 initialEvidence:['doc_a','doc_protection'],
 events:[{id:'publish',at:1,type:'post.publish',target:'post_training'},{id:'edit',at:2,type:'post.edit',target:'post_training',value:'Wersja po edycji.'},{id:'delete',at:3,type:'post.delete',target:'post_training'}],
 procedureResults:[{kind:'search',target:'b',evidence:'doc_result'}],
 world:{seed:821,initialPosts:800,
 profiles:Array.from({length:50},(_,i)=>({id:'person_'+i,name:'Profil testowy '+(i+1),topics:['fotografią','spacerami','muzyką','pracą','gotowaniem','książkami']})),
 relations:[{from:'b',to:'a',kind:'conflict'}],routines:[{npc:'a',at:1,location:'Miejsce A'}],
 recovery:[{id:'follow_a',source:'doc_a',unlock:'doc_b'}]},
 rubric:{responsible:'b',requiredEvidence:['doc_a','doc_result'],sections:{motivation:[['doc_a']],chronology:[['doc_b','doc_result']],alternatives:[['doc_result']]}}
};
