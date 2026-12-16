'use strict';
// Abstract training data, not a campaign and not real-world legal rules.
module.exports={
 schemaVersion:1,id:'training_engine',version:1,title:'Ćwiczenie techniczne silnika',
 facts:[{id:'f_public',text:'Byłem w pracowni.'},{id:'f_hidden',text:'Neutralna informacja testowa B.'}],
 npcs:[{id:'npc_a',name:'Osoba A',knowledge:['f_public'],replies:[{match:'pracownia',fact:'f_public'}]},
 {id:'npc_b',name:'Osoba B',knowledge:['f_hidden'],replies:[{match:'materiał',fact:'f_hidden'}]}],
 posts:[{id:'post_a',author:'npc_a',text:'Neutralny wpis ćwiczeniowy.',at:1}],
 evidence:[{id:'ev_a',title:'Dokument A',text:'Przykład materiału jawnego.',tags:['basis_protect'],subject:'npc_a'},
 {id:'ev_b',title:'Dokument B',text:'Przykład późniejszego materiału.',tags:['basis_detain'],subject:'npc_b'}],
 initialEvidence:['ev_a'],
 events:[{id:'e1',at:1,type:'post.publish',target:'post_a'},{id:'e2',at:3,type:'post.delete',target:'post_a'},
 {id:'e3',at:4,type:'evidence.reveal',target:'ev_b'}],
 rubric:{responsible:'npc_b',requiredEvidence:['ev_a','ev_b']}
};
