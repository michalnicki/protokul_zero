'use strict';
// Pure server-side domain model. Never bundle with the client. Neutral fixtures only.
const procedure=require('./procedure.cjs'), world=require('./world.cjs'), contract=require('./contract.cjs'), mapCore=require('./map-core.cjs');
const clone = x => structuredClone(x);
const city=require('./city.cjs'), dialogue=require('./dialogue.cjs');
const own = (o,k) => Object.hasOwn(o,k);
const fail = (code) => { throw Object.assign(new Error(code),{code}); };
const check = (v,code='invalid_input') => { if(!v) fail(code); };
const id = x => typeof x==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(x) && !['constructor','prototype'].includes(x);
const str = (x,n=4000) => typeof x==='string' && x.trim().length>0 && x.length<=n;
const integer = x => Number.isSafeInteger(x) && x>=0;
const dict = () => Object.create(null);
function index(rows,validate){
  check(Array.isArray(rows),'bad_package');
  const o=dict();
  for(const r of rows){check(r && id(r.id) && !own(o,r.id) && validate(r),'bad_package');o[r.id]=clone(r);}
  return o;
}
function validatePackage(p){
  check(p && p.schemaVersion===1 && id(p.id) && integer(p.version) && p.version>0 && str(p.title,150),'bad_package');
  const facts=index(p.facts,r=>str(r.text));
  const npcs=index(p.npcs,r=>str(r.name,100) && Array.isArray(r.knowledge) && r.knowledge.every(k=>own(facts,k)));
  const authors=new Set([...Object.keys(npcs),...(p.world?.profiles||[]).map(x=>x.id)]);
  const posts=index(p.posts,r=>authors.has(r.author) && str(r.text) && integer(r.at)
    && (r.published===undefined||(Number.isSafeInteger(r.published)&&r.published<=r.at&&r.published>=-525600))
    && (r.comments===undefined||(Array.isArray(r.comments)&&r.comments.length<=100&&r.comments.every(c=>
      authors.has(c.author)&&str(c.text,1000)&&Number.isSafeInteger(c.at)&&c.at>=(r.published??r.at)))));
  const evidence=index(p.evidence,r=>str(r.title,150) && str(r.text) && Array.isArray(r.tags) && r.tags.every(t=>id(t)) && (r.subject===undefined||own(npcs,r.subject)));
  const events=index(p.events,r=>integer(r.at)&&['post.publish','post.delete','post.edit','evidence.reveal','npc.status'].includes(r.type)&&(
    r.type==='evidence.reveal'?own(evidence,r.target):
    r.type==='npc.status'?own(npcs,r.target)&&['available','unavailable'].includes(r.value):
    own(posts,r.target)&&(r.type!=='post.edit'||str(r.value))));
  check(Object.values(events).every(e=>e.type!=='post.publish'||e.at>=posts[e.target].at),'bad_package');
  for(const e of Object.values(events)){
    if(e.when!==undefined){const w=e.when;check(w&&typeof w==='object'&&!Array.isArray(w)&&Object.keys(w).every(k=>['revealed','missing','measure','noMeasure','prior'].includes(k)),'bad_package');
      for(const k of ['revealed','missing'])check(w[k]===undefined||Array.isArray(w[k])&&w[k].every(x=>own(evidence,x)),'bad_package');
      for(const k of ['measure','noMeasure'])check(w[k]===undefined||w[k]&&own(npcs,w[k].target)&&own(procedure.RULES,w[k].kind),'bad_package');
      check(w.prior===undefined||Array.isArray(w.prior)&&w.prior.every(x=>own(events,x)&&events[x].at<e.at),'bad_package');
    }
    check(e.notice===undefined||str(e.notice,300),'bad_package');
    check(e.blockedNotice===undefined||str(e.blockedNotice,300),'bad_package');
  }
  for(const n of Object.values(npcs)){
    check(Array.isArray(n.replies) && n.replies.every(r=>str(r.match,100) && own(facts,r.fact) && n.knowledge.includes(r.fact)),'bad_package');
  }
  check(Array.isArray(p.initialEvidence)&&p.initialEvidence.every(k=>own(evidence,k)),'bad_package');
  check(p.rubric && Array.isArray(p.rubric.requiredEvidence) && p.rubric.requiredEvidence.every(k=>own(evidence,k)) && id(p.rubric.responsible) && own(npcs,p.rubric.responsible),'bad_package');
  if(p.rubric.sections!==undefined){check(p.rubric.sections&&typeof p.rubric.sections==='object'&&!Array.isArray(p.rubric.sections),'bad_package');for(const [k,v] of Object.entries(p.rubric.sections)){check(['motivation','chronology','alternatives'].includes(k)&&Array.isArray(v)&&v.length>0&&v.every(group=>Array.isArray(group)&&group.length>0&&group.every(e=>own(evidence,e))),'bad_package');}}
  if(p.briefing!==undefined)check(str(p.briefing,4000),'bad_package');
  for(const [section,q] of Object.entries(p.rubric.questions||{})){
    check(own(p.rubric.sections||{},section)&&str(q?.prompt,300)&&Array.isArray(q.choices)&&q.choices.length>=2
      &&q.choices.every(x=>id(x.id)&&str(x.label,450))&&new Set(q.choices.map(x=>x.id)).size===q.choices.length
      &&q.choices.some(x=>x.id===q.answer),'bad_package');
  }
  for(const n of Object.values(npcs)){
    check(n.role===undefined||str(n.role,120),'bad_package');
    for(const r of [...n.replies,...(n.confrontations||[])]){check(r.topic===undefined||str(r.topic,100),'bad_package');check(r.unlock===undefined||own(evidence,r.unlock),'bad_package');}
  }
  for(const e of Object.values(evidence)){check(e.source===undefined||str(e.source,200),'bad_package');check(e.date===undefined||str(e.date,100),'bad_package');check(e.kind===undefined||str(e.kind,60),'bad_package');if(e.attachment!==undefined){check(typeof e.attachment==='string'&&e.attachment.length<=700000&&/^[A-Za-z0-9+/]+={0,2}$/.test(e.attachment),'bad_package');const b=Buffer.from(e.attachment,'base64');check(b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217,'bad_package');}}
  const worldData=world.validate(p,npcs,evidence,posts);
  city.validate(worldData?.city,npcs,evidence,posts);
  for(const n of Object.values(npcs))check(dialogue.validate(n),'bad_package');
  for(const n of Object.values(npcs))for(const r of n.replies){
    check(r.requires===undefined||own(evidence,r.requires),'bad_package');
    check(!r.turn||(own(evidence,r.turn.evidence)&&str(r.turn.after)&&str(r.turn.again)),'bad_package');
  }
  for(const n of Object.values(npcs))check((n.confrontations||[]).every(r=>own(evidence,r.evidence)&&n.knowledge.includes(r.fact)),'bad_package');
  const procedureResults=p.procedureResults||[];
  check(Array.isArray(procedureResults)&&procedureResults.every(r=>own(procedure.RULES,r.kind)&&own(npcs,r.target)&&own(evidence,r.evidence)),'bad_package');
  check(p.procedureVersion===undefined||p.procedureVersion===2,'bad_package');
  return {id:p.id,version:p.version,title:p.title,briefing:p.briefing||null,facts,npcs,posts,evidence,events,initialEvidence:clone(p.initialEvidence),rubric:clone(p.rubric),world:worldData,procedureVersion:p.procedureVersion||1,procedureResults:clone(procedureResults)};
}
function createState(pkg,hostId){
  check(id(hostId));
  const state={schemaVersion:1,caseId:pkg.id,caseVersion:pkg.version,revision:0,minute:0,paused:true,hostId,
    players:{[hostId]:{id:hostId,removed:false}},notes:dict(),captures:dict(),pins:dict(),timeline:[],
    revealed:[...new Set(pkg.initialEvidence)],posts:dict(),npcStatus:dict(),conversations:[],requests:dict(),
    sanctions:[],reviews:[],report:null,finished:false,processed:[],eventLog:[],executed:[],journal:[],originHost:hostId};
  world.bootstrap(state,pkg);if(pkg.briefing||pkg.world?.authored){for(const e of Object.values(pkg.events).filter(e=>e.at===0).sort((a,b)=>a.id.localeCompare(b.id)))applyEvent(state,pkg,e);}city.init(state,pkg);return state;
}
function requireMember(s,actor){check(id(actor)&&own(s.players,actor)&&!s.players[actor].removed,'forbidden');}
function addPlayer(s,actor,playerId){
  requireMember(s,actor);check(actor===s.hostId,'forbidden');check(id(playerId)&&!own(s.players,playerId),'invalid_player');
  check(!s.finished,'case_closed');check(Object.keys(s.players).length<8,'room_full');
  const n=clone(s);n.players[playerId]={id:playerId,removed:false};append(n,{type:'join',actor,playerId});n.revision++;return n;
}
function append(s,entry){if(Array.isArray(s.journal))s.journal.push(clone(entry));}
function record(s,type,data={}){s.eventLog.push({minute:s.minute,type,...data});}
function condition(s,e){
  const w=e.when;if(!w)return true;const active=x=>Object.values(s.procedure?.measures||{}).some(m=>m.active&&m.target===x.target&&m.kind===x.kind);
  return (w.revealed||[]).every(k=>s.revealed.includes(k))&&(w.missing||[]).every(k=>!s.revealed.includes(k))&&(!w.measure||active(w.measure))&&(!w.noMeasure||!active(w.noMeasure))&&(w.prior||[]).every(k=>s.eventLog.some(x=>x.eventId===k&&x.type!=='event.prevented'));
}
function applyEvent(s,p,e){
  if(!condition(s,e)){s.executed.push(e.id);record(s,'event.prevented',{eventId:e.id,...(e.blockedNotice?{notice:e.blockedNotice}:{})});return;}
  if(e.type==='post.publish')s.posts[e.target]={id:e.target,author:p.posts[e.target].author,text:p.posts[e.target].text,version:1,at:s.minute,deleted:false};
  if(e.type==='post.delete'&&own(s.posts,e.target))s.posts[e.target].deleted=true;
  if(e.type==='post.edit'&&own(s.posts,e.target)&&!s.posts[e.target].deleted){s.posts[e.target].text=e.value;s.posts[e.target].version++;}
  if(e.type==='evidence.reveal'&&!s.revealed.includes(e.target)){
    s.revealed.push(e.target);if(s.city)s.city.acquired[e.target]={at:s.minute,via:'dispatch'};
  }
  if(e.type==='npc.status')s.npcStatus[e.target]=e.value;
  s.executed.push(e.id);record(s,e.type,{target:e.target,eventId:e.id,...(e.notice?{notice:e.notice}:{})});
}
function tick(s,p,minutes){
  check(integer(minutes)&&minutes<=60,'bad_tick');
  if(s.paused||s.finished||!minutes)return s;
  if(p.procedureVersion===2||p.world){
    const n=clone(s),end=n.minute+minutes;
    const executed=new Set(n.executed);
    const due=Object.values(p.events).filter(e=>e.at<=end&&!executed.has(e.id)).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0));
    let next=0;
    for(let minute=n.minute+1;minute<=end&&!n.finished;minute++){
      n.minute=minute;
      while(next<due.length&&due[next].at<=minute)applyEvent(n,p,due[next++]);
      if(p.procedureVersion===2)procedure.advance(n,p);
      world.advance(n,p);
    }
    append(n,{type:'tick',minutes});n.revision++;return n;
  }
  const n=clone(s),end=n.minute+minutes;
  const due=[...Object.values(p.events).filter(e=>e.at<=end&&!n.executed.includes(e.id)).map(e=>({...e,queue:'world'})),...n.reviews.filter(r=>!r.resolved&&r.at<=end).map(r=>({id:r.id,at:r.at,queue:'review'}))].sort((a,b)=>a.at-b.at||(a.queue<b.queue?-1:a.queue>b.queue?1:a.id<b.id?-1:a.id>b.id?1:0));
  for(const e of due){
    n.minute=Math.max(n.minute,e.at);
    if(e.queue==='world')applyEvent(n,p,e);
    else {const r=n.reviews.find(x=>x.id===e.id);r.resolved=true;
      if(r.kind==='unauthorized_action'){
        n.npcStatus[r.target]='available';
        n.sanctions.push({actor:r.actor,kind:'removed_from_case',reason:'Wykonano czynność pomimo odmowy w neutralnym ćwiczeniu.',minute:n.minute,request:r.request});
        n.players[r.actor].removed=true;
        record(n,'review.resolved',{request:r.request,actor:r.actor});
        const remaining=Object.values(n.players).filter(x=>!x.removed);
        if(!remaining.length){n.finished=true;n.paused=true;n.report={outcome:'team_removed'};break;}
        if(n.hostId===r.actor)n.hostId=remaining[0].id;
      }
    }
  }
  if(!n.finished)n.minute=end;append(n,{type:'tick',minutes});n.revision++;return n;
}
function availableEvidence(s,k){return typeof k==='string'&&s.revealed.includes(k);}
function visiblePost(s,p,x){
  const post=p.posts[x.id];
  if(!post)return clone(x);
  const comments=(post.comments||[]).filter(c=>c.at<=s.minute).map(({author,text,at})=>({author,text,at}));
  const shared=post.share&&s.posts[post.share];
  return {...x,published:post.published??x.at,comments,photo:post.photo,likes:post.likes,tags:post.tags,story:post.story,
    share:shared?(shared.deleted?{deleted:true}:{text:shared.text,author:shared.author}):undefined};
}
const topics=(s,n)=>dialogue.available(s,n);
const fold=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
function visibleNote(s,actor,k){return own(s.notes,k)&&(s.notes[k].visibility==='team'||s.notes[k].owner===actor);}
function visibleCapture(s,actor,k){return own(s.captures,k)&&(s.captures[k].visibility==='team'||s.captures[k].owner===actor);}
function addOwned(map,key,value){check(id(key)&&!own(map,key),'duplicate_id');map[key]=value;}
function command(state,p,actor,c){
  requireMember(state,actor);contract.validate(c);check(id(c.id)&&str(c.type,60),'invalid_command');
  const prev=state.processed.find(x=>x.actor===actor&&x.id===c.id);
  if(prev){check(contract.stable(JSON.parse(prev.payload))===contract.stable(c),'idempotency_conflict');return state;}
  check(!state.finished,'case_closed');
  const s=clone(state);
  if(p.procedureVersion===2&&c.type.startsWith('legal.'))fail('unknown_command');
  city.before(s,p,actor,c);
  function advance(minutes){
    const paused=s.paused;
    s.paused=false;
    while(minutes>0&&!s.finished){
      const step=Math.min(60,minutes),next=tick(s,p,step);
      next.journal.pop(); // Travel/wait replays its own ticks.
      Object.assign(s,next);minutes-=step;
    }
    if(!s.finished)s.paused=paused;
  }
  if(city.apply(s,p,actor,c,advance)||(p.procedureVersion===2&&procedure.apply(s,p,actor,c))||world.apply(s,p,actor,c)||mapCore.apply(s,p,actor,c)){
    city.after(s,p,actor,c);
    s.processed.push({actor,id:c.id,payload:contract.stable(c)});append(s,{type:'command',actor,command:c});s.revision++;return s;
  }
  switch(c.type){
    case 'clock.pause':case 'clock.resume':
      check(actor===s.hostId,'forbidden');s.paused=c.type==='clock.pause';record(s,c.type);break;
    case 'note.create':
      check(str(c.text)&&['team','private'].includes(c.visibility));
      addOwned(s.notes,c.key,{id:c.key,owner:actor,visibility:c.visibility,text:c.text,version:1});break;
    case 'note.edit':{
      check(visibleNote(s,actor,c.key),'not_found');
      const n=s.notes[c.key];check(c.version===n.version,'version_conflict');check(str(c.text));
      n.text=c.text;n.version++;break;}
    case 'note.share':{
      check(visibleNote(s,actor,c.key)&&s.notes[c.key].owner===actor,'forbidden');
      const n=s.notes[c.key];check(c.version===n.version,'version_conflict');n.visibility='team';n.version++;break;}
    case 'capture.post':{
      check(own(s.posts,c.source)&&!s.posts[c.source].deleted&&(!p.posts[c.source]?.story||s.minute-(p.posts[c.source].published??s.posts[c.source].at)<1440),'not_found');
      const x=visiblePost(s,p,s.posts[c.source]);addOwned(s.captures,c.key,{...x,id:c.key,owner:actor,visibility:'private',source:x.id,at:s.minute});break;}
    case 'capture.share':
      check(visibleCapture(s,actor,c.key)&&s.captures[c.key].owner===actor,'forbidden');s.captures[c.key].visibility='team';break;
    case 'pin.add':
      check(['evidence','capture'].includes(c.kind));
      check(c.kind==='evidence'?availableEvidence(s,c.source):visibleCapture(s,actor,c.source)&&s.captures[c.source].visibility==='team','not_found');
      addOwned(s.pins,c.key,{id:c.key,kind:c.kind,source:c.source,author:actor,x:0,y:0,version:1});break;
    case 'pin.move':{
      check(own(s.pins,c.key),'not_found');const pin=s.pins[c.key];check(c.version===pin.version,'version_conflict');
      check([c.x,c.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=100000));pin.x=c.x;pin.y=c.y;pin.version++;break;}
    case 'timeline.add':
      check(availableEvidence(s,c.source)&&integer(c.at)&&str(c.text,500));
      check(id(c.key)&&!s.timeline.some(t=>t.id===c.key),'duplicate_id');
      s.timeline.push({id:c.key,source:c.source,at:c.at,text:c.text,author:actor});break;
    case 'npc.ask':{
      check(own(p.npcs,c.npc)&&(s.city||s.npcStatus[c.npc]!=='unavailable'),'unavailable');
      check(str(c.question,1000));const n=p.npcs[c.npc],replies=topics(s,n),q=fold(c.question.trim());
      const choice=s.city?dialogue.select(s,n,c.question):{reply:replies.find(r=>r.topic&&q===fold(r.topic))||replies.sort((a,b)=>b.match.length-a.match.length).find(r=>q.includes(fold(r.match)))};
      const reply=choice.reply;
      if(reply?.unlock&&!s.revealed.includes(reply.unlock))s.revealed.push(reply.unlock);
      // Authored response only. No raw fact IDs, hidden knowledge, or model output.
      let answer=reply?p.facts[reply.fact].text:choice.entry?dialogue.basic(s,p,n,actor,choice.entry):s.city?(choice.ambiguous?'Który konkretnie wątek ma Pan lub Pani na myśli?':'Nie wiem, o czym dokładnie Pan lub Pani mówi. Proszę doprecyzować.'):'Nie potrafię odpowiedzieć na to pytanie.';
      if(reply?.turn&&s.conversations.some(x=>x.npc===c.npc&&x.presented===reply.turn.evidence)){
        answer=s.conversations.some(x=>x.npc===c.npc&&x.answer===reply.turn.after)?reply.turn.again:reply.turn.after;
      }
      s.conversations.push({npc:c.npc,actor,minute:s.minute,question:c.question,answer,...(s.city?{...(choice.entry?{opening:choice.entry}:{}),...(reply?.topic?{topic:reply.topic}:{}),...(!reply&&!choice.entry?{unmatched:true}:{})}:{})});break;}
    case 'legal.request':{
      // Fictional prototype, not a model of real jurisdiction or a final rule.
      check(['protect','detain','search'].includes(c.kind)&&own(p.npcs,c.target)&&str(c.reason,2000));
      check(Array.isArray(c.evidence)&&c.evidence.length<=20&&c.evidence.every(k=>availableEvidence(s,k)),'invalid_evidence');
      const supports=[...new Set(c.evidence)].filter(k=>p.evidence[k].subject===c.target&&p.evidence[k].tags.includes('basis_'+c.kind));
      const approved=supports.length>=1;
      addOwned(s.requests,c.key,{id:c.key,actor,kind:c.kind,target:c.target,reason:c.reason,evidence:[...new Set(c.evidence)],decision:approved?'approved':'denied',explanation:approved?'Podstawa udokumentowana w materiałach ćwiczenia.':'Brak udokumentowanej podstawy w materiałach ćwiczenia.',executed:false});
      record(s,'legal.decision',{request:c.key,decision:approved?'approved':'denied'});break;}
    case 'legal.execute':{
      check(own(s.requests,c.key),'not_found');const r=s.requests[c.key];
      check(r.decision==='approved'&&!r.executed,'not_authorized');r.executed=true;
      if(r.kind==='detain')s.npcStatus[r.target]='unavailable';
      record(s,'legal.executed',{request:c.key,kind:r.kind,target:r.target});break;}
    case 'legal.violate_training':{
      // Explicit neutral simulation of bypassing a denied action; no real emergency exception.
      check(own(s.requests,c.key),'not_found');const r=s.requests[c.key];
      check(r.decision==='denied'&&r.kind==='detain'&&!r.executed&&c.confirm===true,'not_authorized');
      r.executed=true;s.npcStatus[r.target]='unavailable';
      s.reviews.push({id:'review_'+c.id,request:r.id,actor,target:r.target,kind:'unauthorized_action',at:s.minute+2,resolved:false});
      record(s,'review.opened',{request:r.id,actor});break;}
    case 'report.submit':{
      check(!s.reviews.some(r=>!r.resolved)&&!procedure.pending(s),'review_pending');
      check(id(c.responsible)&&own(p.npcs,c.responsible)&&str(c.reason)&&Array.isArray(c.evidence)&&c.evidence.length<=200&&c.evidence.every(k=>availableEvidence(s,k)),'invalid_report');
      const supplied=[...new Set(c.evidence)].filter(k=>!s.procedure?.excluded.includes(k));const correct=c.responsible===p.rubric.responsible;
      const sections={};
      for(const [key,groups] of Object.entries(p.rubric.sections||{})){
        const part=c[key];check(part&&str(part.text,4000)&&Array.isArray(part.evidence)&&part.evidence.every(k=>supplied.includes(k)),'invalid_report');
        const q=p.rubric.questions?.[key];
        if(q)check(q.choices.some(x=>x.id===part.choice),'invalid_report');
        sections[key]={text:part.text,evidence:[...new Set(part.evidence)],...(q?{choice:part.choice}:{}),
          supported:(!q||q.answer===part.choice)&&groups.every(group=>group.some(k=>part.evidence.includes(k)))};
      }
      const sufficient=p.rubric.requiredEvidence.every(k=>supplied.includes(k))&&Object.values(sections).every(x=>x.supported);
      s.report={actor,responsible:c.responsible,reason:c.reason,evidence:supplied,sections,outcome:correct&&sufficient?'supported':correct?'insufficient':'unsupported',procedure:{violations:Object.values(s.procedure?.actions||{}).filter(x=>!x.lawful).length,sanctions:s.sanctions.length}};
      s.finished=true;s.paused=true;record(s,'report.submitted');break;}
    default:fail('unknown_command');
  }
  city.after(s,p,actor,c);
  s.processed.push({actor,id:c.id,payload:contract.stable(c)});append(s,{type:'command',actor,command:c});s.revision++;return s;
}
function project(s,p,actor){
  requireMember(s,actor);
  const filter=(o,f)=>Object.values(o).filter(f).map(clone);
  // Never send package, future events, raw processed commands, or private player records.
  return {schemaVersion:1,case:{id:p.id,version:p.version,title:p.title,briefing:p.briefing},revision:s.revision,minute:s.minute,worldNotices:s.eventLog.filter(x=>x.notice).map(x=>({minute:x.minute,text:x.notice})),paused:s.paused,host:s.hostId===actor,
    players:filter(s.players,()=>true),notes:filter(s.notes,n=>n.visibility==='team'||n.owner===actor),captures:filter(s.captures,n=>n.visibility==='team'||n.owner===actor),
    pins:filter(s.pins,()=>true),mapPins:mapCore.project(s,actor),timeline:clone(s.timeline),evidence:s.revealed.map(k=>({id:k,title:p.evidence[k].title,text:p.evidence[k].text,source:p.evidence[k].source,date:p.evidence[k].date,kind:p.evidence[k].kind,hasAttachment:!!p.evidence[k].attachment})),
    city:city.project(s,p,actor),
    posts:Object.values(s.posts).filter(x=>!x.deleted&&(!p.posts[x.id]?.story||s.minute-(p.posts[x.id].published??x.at)<1440)).map(x=>visiblePost(s,p,x)).sort((a,b)=>(b.published??b.at)-(a.published??a.at)),
    world:world.project(s,p,actor),procedure:p.procedureVersion===2?procedure.project(s):null,npcs:Object.values(p.npcs).map(n=>({id:n.id,name:n.name,role:n.role,topics:s.city?dialogue.project(s,n,actor).topics:[...new Set(topics(s,n).map(r=>r.topic).filter(Boolean))],...(s.city?{dialogue:dialogue.project(s,n,actor)}:{}),status:s.npcStatus[n.id]||'available'})),
    questions:Object.fromEntries(Object.entries(p.rubric.questions||{}).map(([section,q])=>[section,
      {prompt:q.prompt,choices:q.choices.map(({id,label})=>({id,label}))}])),
    conversations:clone(s.conversations),requests:filter(s.requests,()=>true),sanctions:clone(s.sanctions),reviews:s.reviews.map(r=>({request:r.request,actor:r.actor,resolved:r.resolved})),report:s.report?clone(s.report):null,finished:s.finished};
}
function systemPause(s){if(s.paused)return s;const n=clone(s);n.paused=true;append(n,{type:'systemPause'});n.revision++;return n;}
function replay(p,host,journal){check(Array.isArray(journal),'invalid_input');let s=createState(p,host);for(const e of journal){if(e.type==='join')s=addPlayer(s,e.actor,e.playerId);else if(e.type==='tick')s=tick(s,p,e.minutes);else if(e.type==='command')s=command(s,p,e.actor,e.command);else if(e.type==='systemPause')s=systemPause(s);else fail('invalid_input');}return s;}
module.exports={validatePackage,createState,addPlayer,tick,command,project,systemPause,replay};
