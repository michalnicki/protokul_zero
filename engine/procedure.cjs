'use strict';
// Fictional procedural rules for gameplay. Delays are simulation minutes, NOT statutory deadlines.
const RULES=Object.freeze({
 detain:{authority:'duty_officer',delay:2,valid:8,duration:12,groups:[['suspicion'],['flight_risk','interference_risk','identity_unknown']]},
 remand:{authority:'court',delay:5,valid:12,duration:40,groups:[['strong_suspicion'],['flight_risk','interference_risk'],['alternatives_inadequate']]},
 search:{authority:'prosecutor',delay:3,valid:12,duration:0,groups:[['location_link'],['evidence_expected']]},
 seize:{authority:'prosecutor',delay:3,valid:12,duration:0,groups:[['item_link'],['evidence_expected']]},
 protect:{authority:'protection_unit',delay:2,valid:12,duration:40,groups:[['witness_risk']]},
 observe:{authority:'supervisor',delay:3,valid:12,duration:20,groups:[['investigation_link'],['proportionality']]},
 records:{authority:'court',delay:5,valid:12,duration:0,groups:[['data_link'],['proportionality']]},
 examine:{authority:'prosecutor',delay:2,valid:12,duration:0,groups:[['item_link'],['analysis_needed']]},
 confront:{authority:'prosecutor',delay:2,valid:12,duration:0,groups:[['contradiction']]}
});
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(code)=>{throw Object.assign(Error(code),{code});};
const check=(v,code='invalid_input')=>{if(!v)fail(code);};
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(x)&&!['constructor','prototype'].includes(x);
const text=(x,n=2000)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const empty=()=>({requests:{},actions:{},reviews:{},claims:{},notices:[],measures:{},excluded:[],warnings:{},acquisitions:[]});
function init(s){s.procedure??=empty();s.procedure.acquisitions??=[];return s.procedure;}
function notice(s,l,type,details={}){l.notices.push({at:s.minute,type,...details});}
function evidenceList(s,p,values){
 check(Array.isArray(values)&&values.length<=50&&values.every(x=>typeof x==='string'&&s.revealed.includes(x)&&own(p.evidence,x)),'invalid_evidence');
 return [...new Set(values)];
}
function evaluate(s,p,r,l){
 const eligible=r.evidence.filter(k=>!l.excluded.includes(k)&&p.evidence[k].subject===r.target);
 const tags=new Set(eligible.flatMap(k=>p.evidence[k].tags));
 const missing=RULES[r.kind].groups.filter(group=>!group.some(t=>tags.has(t)));
 return {approved:!missing.length,missing,eligible};
}
function active(s,l,actor){check(!s.players[actor].removed,'forbidden');check(!(l.warnings[actor]?.restrictedUntil>s.minute),'restricted');}
function apply(s,p,actor,c){
 const l=init(s);
 if(c.type.startsWith('procedure.'))check(id(c.key));
 switch(c.type){
 case 'procedure.submit':{
  active(s,l,actor);check(id(c.key)&&!own(l.requests,c.key),'duplicate_id');
  check(own(RULES,c.kind)&&own(p.npcs,c.target)&&text(c.reason));
  const evidence=evidenceList(s,p,c.evidence), rule=RULES[c.kind];
  l.requests[c.key]={id:c.key,actor,kind:c.kind,target:c.target,reason:c.reason,evidence,authority:rule.authority,state:'pending',submittedAt:s.minute,due:s.minute+rule.delay,appeals:0};
  notice(s,l,'request_submitted',{request:c.key});return true;}
 case 'procedure.reconsider':{
  active(s,l,actor);const r=l.requests[c.key];check(r&&r.state==='denied'&&r.appeals<1,'not_authorized');
  const extra=evidenceList(s,p,c.evidence);check(extra.some(k=>!r.evidence.includes(k)),'invalid_evidence');
  check(text(c.reason));
  if(s.city){
   r.original={at:r.decidedAt,reason:r.reason,explanation:r.explanation,evidence:r.evidence};
   delete r.decidedAt;delete r.explanation;
  }
  r.evidence=[...new Set([...r.evidence,...extra])];r.appeals++;r.state='pending';r.due=s.minute+RULES[r.kind].delay;r.reason=c.reason;
  notice(s,l,'reconsideration',{request:r.id});return true;}
 case 'procedure.execute':case 'procedure.override':{
  active(s,l,actor);const r=l.requests[c.key];check(r,'not_found');
  const override=c.type==='procedure.override';
  if(override)check(r.state==='denied'&&c.confirm===true&&text(c.reason),'not_authorized');
  else check(r.state==='approved'&&s.minute<r.expires,'not_authorized');
  const actionId=r.id;check(!own(l.actions,actionId),'duplicate_id');
  const rule=RULES[r.kind];
  const coercive=['detain','remand'].includes(r.kind);
  // Prevent conflicting isolation measures; other measures may coexist.
  if(coercive){
   const current=Object.values(l.measures).filter(m=>m.target===r.target&&m.active&&['detain','remand'].includes(m.kind));
   if(!override&&r.kind==='remand'&&current.every(m=>m.kind==='detain'))for(const m of current)endMeasure(s,l,m);
   else check(!current.length,'measure_conflict');
  }
  l.actions[actionId]={id:actionId,request:r.id,actor,kind:r.kind,target:r.target,at:s.minute,lawful:!override,evidence:[...r.evidence],reason:override?c.reason:r.reason};
  r.state='executed';
  if(rule.duration)l.measures[actionId]={id:actionId,target:r.target,kind:r.kind,active:true,until:s.minute+rule.duration};
  if(coercive)s.npcStatus[r.target]='unavailable';
  if(!override){
   // Evidence results are authored in the private package, never inferred from true guilt.
   const results=(p.procedureResults||[]).filter(x=>x.kind===r.kind&&x.target===r.target);
   for(const x of results){if(!s.revealed.includes(x.evidence))s.revealed.push(x.evidence);l.acquisitions.push({evidence:x.evidence,action:actionId,at:s.minute,actor,source:'authorized_action'});}
  }else{
   l.reviews[actionId]={id:actionId,actor,target:r.target,state:'awaiting_response',due:s.minute+4,reason:'Czynność mimo odmowy',response:null,appealed:false};
   notice(s,l,'defence_complaint',{action:actionId});
   notice(s,l,'supervisor_review',{action:actionId});
   // An improper action never reveals privileged results or invalidates unrelated material.
   l.claims[actionId]={id:actionId,target:r.target,state:'pending',due:s.minute+6};
  }
  notice(s,l,'action_executed',{action:actionId,kind:r.kind});return true;}
 case 'procedure.release':{
  active(s,l,actor);const m=l.measures[c.key];check(m&&m.active,'not_found');endMeasure(s,l,m);return true;}
 case 'procedure.respond':{
  const r=l.reviews[c.key];check(r&&r.actor===actor&&r.state==='awaiting_response'&&s.minute<r.due,'not_authorized');check(text(c.reason));r.response=c.reason;
  notice(s,l,'response_received',{review:r.id});return true;}
 case 'procedure.appeal_review':{
  const r=l.reviews[c.key];check(r&&r.actor===actor&&r.state==='decided'&&!r.appealed&&text(c.reason),'not_authorized');
  check(s.minute<r.appealUntil,'not_authorized');r.appealed=true;r.state='appeal_pending';r.due=s.minute+3;r.appealReason=c.reason;
  notice(s,l,'appeal_received',{review:r.id});return true;}
 default:return false;
 }
}
function endMeasure(s,l,m){
 m.active=false;m.endedAt=s.minute;
 if(['detain','remand'].includes(m.kind)&&!Object.values(l.measures).some(x=>x.active&&x.target===m.target&&['detain','remand'].includes(x.kind)))s.npcStatus[m.target]='available';
 notice(s,l,'measure_ended',{measure:m.id});
}
function advance(s,p){
 const l=init(s);
 for(const r of Object.values(l.requests)){
  if(r.state==='pending'&&r.due<=s.minute){
   const decision=evaluate(s,p,r,l);r.state=decision.approved?'approved':'denied';r.decidedAt=s.minute;
   r.explanation=decision.approved?'Udokumentowano wymagane przesłanki w modelu gry.':'Nie udokumentowano wszystkich wymaganych przesłanek.';
   if(s.city){
    const grounds={
     search:'związek wskazanego miejsca z osobą oraz możliwość odnalezienia tam materiału',
     records:'związek danych z osobą oraz proporcjonalność zakresu żądania',
     seize:'związek przedmiotu ze sprawą oraz jego wartość dowodową',
     protect:'konkretne zagrożenie dla świadka',observe:'cel obserwacji i jej proporcjonalność',
     examine:'pochodzenie przedmiotu i potrzebę badania',
     confront:'sprzeczność wymagającą wyjaśnienia',
     detain:'podstawę podejrzenia i ryzyko utrudnienia czynności',
     remand:'wysokie prawdopodobieństwo udziału, ryzyko utrudnienia oraz niewystarczalność innych środków'
    };
    r.explanation=(decision.approved?'Uwzględniono wniosek. Materiał potwierdza ':'Odmowa. Materiał powinien łącznie wykazać ')+grounds[r.kind]+'.';
    if(!decision.approved){
     const issues={
      suspicion:'Na czym opiera się podejrzenie wobec tej osoby?',
      strong_suspicion:'Co wskazuje na wysokie prawdopodobieństwo udziału tej osoby?',
      flight_risk:'Jakie konkretne ryzyko uzasadnia izolację?',
      alternatives_inadequate:'Dlaczego łagodniejszy środek byłby niewystarczający?',
      location_link:'Co łączy osobę z miejscem opisanym we wniosku?',
      evidence_expected:'Dlaczego właśnie tam można spodziewać się materiału?',
      item_link:'Jak ustalono pochodzenie przedmiotu?',witness_risk:'Z czego wynika zagrożenie dla świadka?',
      investigation_link:'Czemu ma służyć obserwacja?',proportionality:'Dlaczego nie wystarczy węższy zakres czynności?',
      data_link:'Z czego wynika związek tej osoby z żądanymi danymi?',
      analysis_needed:'Jakiej kwestii nie da się ustalić bez badania?',contradiction:'W jakim punkcie relacje są sprzeczne?'
     };
     r.explanation+='\n'+decision.missing.map(([first])=>issues[first]).join(' ');
    }
   }
   // Do not leak hidden evidence IDs or missing internal rubric tags.
   if(decision.approved)r.expires=s.minute+RULES[r.kind].valid;
   notice(s,l,'decision',{request:r.id,authority:r.authority,state:r.state});
  }else if(r.state==='approved'&&r.expires<=s.minute){r.state='expired';notice(s,l,'authorization_expired',{request:r.id});}
 }
 for(const m of Object.values(l.measures))if(m.active&&m.until<=s.minute)endMeasure(s,l,m);
 for(const r of Object.values(l.reviews)){
  if(r.state==='awaiting_response'&&r.due<=s.minute){
   const w=l.warnings[r.actor]??={count:0,restrictedUntil:0};
   w.count++;w.restrictedUntil=s.minute+6;r.state='decided';r.appealUntil=s.minute+5;r.result=w.count>=2?'removal_pending':'restriction';
   const m=l.measures[r.id];if(m?.active)endMeasure(s,l,m);
   notice(s,l,'review_decision',{review:r.id,result:r.result});
   // Consequence is based on the action, not the person's true guilt.
   if(r.result==='removal_pending')r.finalAt=r.appealUntil;
  }
  if(r.state==='appeal_pending'&&r.due<=s.minute){
   r.state='final';notice(s,l,'appeal_decision',{review:r.id,result:'upheld'});
   if(r.result==='removal_pending')remove(s,l,r.actor);
  }else if(r.state==='decided'&&r.appealUntil<=s.minute){
   r.state='final';if(r.result==='removal_pending')remove(s,l,r.actor);
  }
 }
 for(const claim of Object.values(l.claims))if(claim.state==='pending'&&claim.due<=s.minute){
  claim.state='upheld';notice(s,l,'compensation_claim_upheld',{claim:claim.id});notice(s,l,'media_report',{claim:claim.id});
 }
}
function remove(s,l,actor){
 if(!s.players[actor]||s.players[actor].removed)return;
 s.players[actor].removed=true;s.sanctions.push({actor,kind:'removed_from_case',minute:s.minute,reason:'Powtórne świadome naruszenie reguł gry'});
 const remaining=Object.values(s.players).filter(x=>!x.removed);
 if(!remaining.length){s.finished=true;s.paused=true;s.report={outcome:'team_removed'};}else if(s.hostId===actor)s.hostId=remaining[0].id;
 notice(s,l,'investigator_removed',{actor});
}
function project(s){return structuredClone(s.procedure||empty());}
function pending(s){const l=s.procedure;return l&&Object.values(l.reviews).some(r=>r.state!=='final');}
module.exports={RULES,apply,advance,project,pending};
