import {createCity,photo} from '/city-ui.mjs';
import {mapMarkup,mountMap,destroyMap,updateMap} from '/map-ui.mjs';
import {EngineClient,capturePNG} from '/engine-client.mjs';
const app=document.querySelector('#app'), engine=new EngineClient();
let sessionKey='pz-integrated-v2';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const vals=o=>Object.values(o||{});
let tab='desk',guides=false,busy=false,polling=false,searchText='',searchOffset=0,displayedRevision=-1,caseId=null,notice='',selectedNote=null,noteEditVersion=null,dirty=false,groupMode=false;
const nav=officeNavigation(go);
const procedureKinds={detain:'Zatrzymanie',remand:'Tymczasowe aresztowanie',search:'Przeszukanie',seize:'Zabezpieczenie przedmiotów',protect:'Ochrona świadka',observe:'Obserwacja',records:'Dostęp do danych',examine:'Badanie materiału',confront:'Konfrontacja'};
const stateNames={pending:'W toku',approved:'Zgoda',denied:'Odmowa',executed:'Wykonano',expired:'Wygasło',awaiting_response:'Oczekuje na wyjaśnienia',decided:'Rozstrzygnięcie',appeal_pending:'Odwołanie',final:'Zakończono',upheld:'Uwzględniono'};
const authorities={duty_officer:'Oficer dyżurny',court:'Sąd',prosecutor:'Prokuratura',protection_unit:'Jednostka ochrony',supervisor:'Przełożony'};
const s=()=>engine.state;
// Prevent browser-native validation from erasing a form during background refresh.
const status=(msg,err=false)=>{notice=msg;const e=document.querySelector('#status');if(e){e.textContent=msg;e.classList.toggle('error',err);}};
function savedGroup(){try{return JSON.parse(localStorage.getItem(sessionKey+'-team'));}catch{return null;}}
function stored(){try{return JSON.parse(sessionStorage.getItem(sessionKey)||localStorage.getItem(sessionKey));}catch{return null;}}
function persist(){try{const saved=JSON.stringify({...engine.session,groupMode});sessionStorage.setItem(sessionKey,saved);if(!groupMode)localStorage.setItem(sessionKey,saved);}catch{}}
function title(){
 city.clear();app.classList.remove('in-city');
 searchText=profile='';searchOffset=0;network=oldest=false;selectedNote=null;
 destroyMap(true);
 const resume=stored();
 app.innerHTML='<section class="title-screen"><div class="title-content"><div class="title-kicker">Symulator śledztwa / Trójmiasto</div><h1>PROTOKÓŁ<span>ZERO</span></h1><p class="title-sub">Każdy ślad ma znaczenie. Obserwuj, weryfikuj, łącz fakty. Decyzje należą do Ciebie.</p><div class="title-menu">'+(resume?'<button id="resume">Kontynuuj śledztwo <small>↗</small></button>':'')+(savedGroup()&&savedGroup().roomId!==resume?.roomId?'<button id="resume-team">Wróć do zespołu</button>':'')+'<button id="start-solo">Zagraj solo <small>01</small></button><button id="start-coop">Utwórz sesję grupową <small>02–08</small></button><button id="show-join">Dołącz do sesji <small>↗</small></button></div><form id="join-form" class="title-panel" hidden><label>Kod zaproszenia<input name="invite" required autocomplete="off" placeholder="Wklej link lub kod"></label><button>Dołącz</button></form><div id="status" role="status"></div></div><div class="title-foot">PROTOKÓŁ ZERO / TRÓJMIASTO<br>REKONSTRUKCJA · MATERIAŁY FIKCYJNE</div></section>';
}
function link(){return location.origin+'/#join='+engine.session.roomId+'.'+engine.session.invite;}
function saveView(){if(s())displayedRevision=s().revision;}
function header(){return '<header class="top"><div><div class="meta">PROTOKÓŁ ZERO</div><span id="session-info">'+sessionInfo()+'</span></div><div class="row"><button data-go="desk" class="physical-back">Wróć do biura</button><button id="refresh-view">Odśwież</button>'+(s().host&&!s().finished?'<button id="clock">'+(s().paused?'Wznów czas':'Pauza')+'</button>':'')+'<button id="leave">Menu</button></div></header>';}
function sessionInfo(){return esc((s().world?.epoch?stamp(s().minute)+' · ':'')+'Minuta '+s().minute+' · '+(s().paused?'Pauza':'Czas aktywny')+' · '+s().players.filter(p=>!p.removed).length+'/8');}
function desk(){
 const tools=officeTools({mode:'solo'});
 return '<div class="office-shell"><div class="office-heading"><div><div class="source-label">PROTOKÓŁ ZERO / AKTYWNA SPRAWA</div><h2>Biuro detektywa</h2></div><p>'+esc(s().case.title)+'</p></div>'+
 (groupMode&&engine.session.invite&&!s().finished?'<div class="office-invite"><button id="copy-invite">Kopiuj zaproszenie</button><input id="invite-url" readonly value="'+esc(link())+'" aria-label="Link zaproszenia"></div>':'')+
 '<div class="office-scene'+(guides?' guides':'')+'" id="office-scene"><img id="office-photo" src="/assets/office.png" width="1536" height="1024" alt="Fotograficzne biuro detektywa">'+tools.map(t=>'<button class="office-target" data-go="'+t.go+'" aria-label="'+esc(t.label)+'" style="--x:'+t.x+'%;--y:'+t.y+'%;--w:'+t.w+'%;--h:'+t.h+'%"><span>'+esc(t.label)+'</span></button>').join('')+'</div><div class="office-guide"><span>Wybierz przedmiot, aby rozpocząć pracę.</span><button id="office-guides" aria-pressed="'+guides+'">'+(guides?'Ukryj oznaczenia':'Pokaż oznaczenia')+'</button></div><nav class="office-access" aria-label="Przedmioty w biurze">'+tools.map(t=>'<button data-access="'+t.go+'">'+esc(t.label)+'</button>').join('')+'</nav><div id="status" role="status"></div></div>';
}
const btn=(action,key,label)=>'<button data-action="'+action+'" data-key="'+esc(key)+'">'+esc(label)+'</button>';
const record=(title,body,controls='')=>'<article class="record"><strong>'+esc(title)+'</strong><p>'+esc(body)+'</p><div class="row">'+controls+'</div></article>';
const options=(rows,value,label)=>rows.map(r=>'<option value="'+esc(value(r))+'">'+esc(label(r))+'</option>').join('');
const npcSelect=()=>'<select name="npc" required>'+options(s().npcs,r=>r.id,r=>r.name+(r.role?' · '+r.role:''))+'</select>';
const evidenceSelect=()=>'<select name="evidence" required>'+options(s().evidence,r=>r.id,r=>r.title)+'</select>';
const checks=(name,selected=[])=>s().evidence.map(e=>'<label class="evidence-choice"><input type="checkbox" '+(selected.includes(e.id)?'checked ':'')+'name="'+name+'" value="'+esc(e.id)+'">'+esc(e.title)+'</label>').join('');
const evidenceName=id=>s().evidence.find(e=>e.id===id)?.title||id;
const npcName=id=>s().npcs.find(e=>e.id===id)?.name||id;
const profileName=id=>s().world?.profiles.find(x=>x.id===id)?.name||npcName(id);
const form=(name,body,label)=>'<form class="form" data-form="'+name+'">'+body+'<button class="primary">'+label+'</button></form>';
function docket(l){
 const court=s().city.places.find(a=>a.id===s().city.here).space==='court';
 const here=r=>(r.authority==='court')===court;
 const papers=list=>list.map(evidenceName).join(' · ')||'Bez załączników';
 const submission=(type,key,label,extra='')=>'<details><summary>'+label+'</summary>'+
  form('procedure.'+type,'<input type="hidden" name="key" value="'+esc(key)+'">'+extra+
    '<label>Uzasadnienie<textarea required maxlength="2000" name="reason"></textarea></label>',label)+'</details>';
 const decisions=vals(l.requests).filter(here).reverse().map(r=>{
  const head=court?'Protokół posiedzenia':'Dziennik czynności';
  const lines=[head+'  /  '+stamp(r.submittedAt),authorities[r.authority]+'  ·  '+stateNames[r.state]];
  if(r.original)lines.push('Pierwotny wniosek',r.original.reason,papers(r.original.evidence),stamp(r.original.at)+'  /  '+r.original.explanation);
  lines.push(r.original?'Uzupełnienie':'Stanowisko prowadzącego',r.reason,papers(r.evidence));
  if(r.state==='pending')lines.push('Rozpoznanie o '+stamp(r.due));
  if(r.explanation)lines.push(stamp(r.decidedAt)+'  /  '+r.explanation);
  if(r.state==='approved')lines.push('Ważne do '+stamp(r.expires));
  let controls='';
  if(r.state==='approved')controls=btn('procedure.execute',r.id,'Wykonaj');
  if(r.state==='denied'){
   const extra=s().evidence.filter(x=>!r.evidence.includes(x.id));
   if(!r.appeals)controls+=extra.length?submission('reconsider',r.id,'Uzupełnij wniosek','<p>Dołącz nowy materiał</p>'+extra.map(x=>'<label class="evidence-choice"><input type="checkbox" name="evidence" value="'+esc(x.id)+'">'+esc(x.title)+'</label>').join('')):'<p>Ponowne rozpoznanie wymaga nowego materiału.</p>';
   controls+=submission('override',r.id,'Wykonaj mimo odmowy','<label class="evidence-choice"><input type="checkbox" name="confirm" required>Świadomie naruszam procedurę. Czynność podlega kontroli i może skutkować odsunięciem od sprawy.</label>');
  }
  const a=l.actions[r.id];
  if(a)lines.push(stamp(a.at)+(a.lawful?'  /  Wykonano za zgodą':'  /  Wykonano mimo odmowy. '+a.reason));
  return record(procedureKinds[r.kind]+' · '+npcName(r.target),lines.join('\n'),controls);
 }).join('');
 const active=vals(l.measures).filter(x=>x.active).map(x=>record(procedureKinds[x.kind]+' · '+npcName(x.target),'Do '+stamp(x.until),btn('procedure.release',x.id,'Zakończ środek'))).join('');
 const reviews=vals(l.reviews).reverse().map(x=>{
  const me=x.actor===engine.session.playerId;
  const lines=[x.reason,stateNames[x.state]];
  if(x.response)lines.push('Wyjaśnienia prowadzącego',x.response);
  if(x.result)lines.push(x.result==='restriction'?'Czasowe ograniczenie uprawnień':'Decyzja o odsunięciu od sprawy');
  if(x.appealReason)lines.push('Odwołanie',x.appealReason);
  if(x.state==='decided')lines.push('Termin odwołania · '+stamp(x.appealUntil));
  if(x.state==='awaiting_response'||x.state==='appeal_pending')lines.push('Rozpoznanie · '+stamp(x.due));
  if(x.state==='final'&&x.appealed)lines.push('Utrzymano decyzję. Wyjaśnienia nie zastępują uprzedniej zgody.');
  if(l.claims[x.id])lines.push('Roszczenie • '+stateNames[l.claims[x.id].state]);
  return record('Kontrola · '+npcName(x.target),lines.join('\n'),!me?'':x.state==='awaiting_response'?submission('respond',x.id,'Złóż wyjaśnienia'):x.state==='decided'?submission('appeal_review',x.id,'Odwołaj się'):'');
 }).join('');
 const kinds=Object.entries(procedureKinds).filter(([k])=>['remand','records'].includes(k)===court);
 return '<h3>'+(court?'Wokanda':'Bieżące czynności')+'</h3>'+decisions+active+reviews+
   '<h3>Nowy wniosek</h3>'+form('procedure.submit','<label>Przedmiot<select name="kind">'+options(kinds,r=>r[0],r=>r[1])+'</select></label><label>Osoba'+npcSelect()+'</label><label>Uzasadnienie<textarea name="reason" required maxlength="2000"></textarea></label><fieldset><legend>Załączniki z akt</legend>'+checks('evidence')+'</fieldset>','Złóż wniosek');
}
function legal(){
 const l=s().procedure||{};if(!s().procedure)return '<p>Procedury niedostępne w tym pakiecie.</p>';
 if(s().city)return docket(l);
 const requests=vals(l.requests).map(r=>record(procedureKinds[r.kind]+' · '+npcName(r.target),(authorities[r.authority]||r.authority)+' · '+(stateNames[r.state]||r.state)+(r.explanation?'\n'+r.explanation:'')+(r.state==='pending'?'\nTermin · '+stamp(r.due):'')+(r.state==='approved'?'\nWażne do '+stamp(r.expires):''),r.state==='approved'?btn('procedure.execute',r.id,'Wykonaj'):r.state==='denied'?btn('reconsider',r.id,'Uzupełnij wniosek')+btn('override',r.id,'Wykonaj mimo odmowy'):'')).join('');
 const measures=vals(l.measures).filter(x=>x.active).map(x=>record(procedureKinds[x.kind]+' · '+npcName(x.target),'Do minuty '+x.until,btn('procedure.release',x.id,'Zakończ środek'))).join('');
 const reviews=vals(l.reviews).map(x=>record('Kontrola czynności',stateNames[x.state]||x.state,x.actor===engine.session.playerId&&x.state==='awaiting_response'?btn('respond',x.id,'Złóż wyjaśnienia'):x.actor===engine.session.playerId&&x.state==='decided'?btn('appeal',x.id,'Odwołaj się'):'')).join('');
 return '<h3>Wnioski i czynności</h3>'+form('procedure.submit','<label>Rodzaj czynności<select name="kind">'+options(Object.entries(procedureKinds),r=>r[0],r=>r[1])+'</select></label><label>Osoba'+npcSelect()+'</label><label>Uzasadnienie<textarea name="reason" required maxlength="2000"></textarea></label><div>Materiały uzasadniające</div>'+checks('evidence'),'Złóż wniosek')+requests+'<h3>Aktywne środki</h3>'+(measures||'<p>Brak.</p>')+'<h3>Kontrola i roszczenia</h3>'+(reviews||'<p>Brak.</p>')+vals(l.claims).map(x=>record('Roszczenie',stateNames[x.state]||x.state)).join('')+(l.notices||[]).slice(-12).map(x=>'<p class="small">'+esc('Minuta '+x.at+' · '+({defence_complaint:'Skarga obrony',supervisor_review:'Kontrola przełożonego',media_report:'Doniesienie medialne',compensation_claim_upheld:'Uwzględnienie roszczenia',investigator_removed:'Odsunięcie śledczego'}[x.type]||x.type))+'</p>').join('');
}
function compare(){
 const last=s().world?.observations?.at(-1);
 const choices=[...s().captures.map(c=>['capture:'+c.id,'Kopia · '+profileName(c.author)+' · '+c.text.slice(0,65)]),...s().evidence.map(e=>['evidence:'+e.id,e.title])];
 return '<section class="crosscheck"><h3>Porównanie źródeł</h3>'+
 form('evidence.compare','<label>Materiał z akt'+evidenceSelect()+'</label><label>Drugi materiał lub zachowana kopia<select name="target" required><option value="">Wybierz…</option>'+options(choices,r=>r[0],r=>r[1])+'</select></label>','Porównaj')+
 (last?'<p role="status">'+esc(last.result?'Wynik w aktach · '+evidenceName(last.result):'Nie ustalono związku dla tej pary.')+'</p>':'')+'</section>';
}
function docs(){
 const next=s().world?.followUps||[];
 return '<h2>Akta sprawy</h2>'+(s().case.briefing?'<section class="case-brief"><span class="meta">ODPRAWA / ZLECENIE</span><p>'+esc(s().case.briefing)+'</p></section>':'')+
 (s().world?compare():'')+
 '<label class="catalog">Indeks · '+s().evidence.length+' materiałów<input id="doc-filter" type="search" placeholder="Tytuł, źródło, data lub treść"></label><div id="dossier">'+
 [...s().evidence].reverse().map(e=>{
  const follow=next.filter(f=>f.source===e.id).map(f=>btn('evidence.follow_up',f.id,f.label||'Sprawdź źródło')).join('');
  return '<article class="record sheet"><small>'+esc([e.kind,e.source,e.date].filter(Boolean).join(' · '))+'</small><strong>'+esc(e.title)+'</strong><p>'+esc(e.text)+'</p><div class="row">'+
   (e.hasAttachment?btn('evidence.open',e.id,'Otwórz dokument'):'')+btn('pin.evidence',e.id,'Przypnij')+follow+'</div></article>';
 }).join('')+'</div><details><summary>Procedury prawne</summary>'+legal()+'</details>';
}
function camera(){
 const talks=[...s().conversations].reverse();
 const log=c=>record(npcName(c.npc)+' · '+stamp(c.minute),c.question+'\n'+c.answer);
 const media=s().evidence.filter(e=>/monitor|kamera|kadr|zdjęci|fotogr|nagrani|transkrypc|odsłuch/i.test([e.title,e.kind,e.text].join(' ')));
 return '<h2>Terminal śledczy</h2><section class="terminal"><small>PROTOKÓŁ ROZMÓW / '+talks.length+'</small>'+
 (talks.length?log(talks[0]):'<p>Wybierz temat lub wpisz pytanie. Po uzyskaniu dokumentów wróć do rozmówcy.</p>')+
 '<details open><summary>Przesłuchania i konfrontacje</summary>'+
 form('npc.ask','<label>Rozmówca'+npcSelect()+'</label><div class="interview-topics">'+s().npcs.map(n=>n.topics?.length?'<details><summary>'+esc(n.name)+(n.role?' · '+esc(n.role):'')+(n.status==='unavailable'?' · niedostępny':'')+'</summary>'+
 n.topics.map(t=>'<button type="button" data-topic-npc="'+esc(n.id)+'" data-topic="'+esc(t)+'">'+(talks.some(c=>c.npc===n.id&&c.question===t)?'✓ ':'')+esc(t)+'</button>').join('')+'</details>':'').join('')+
 '</div><label>Pytanie<textarea name="question" maxlength="1000" required></textarea></label>','Zadaj pytanie')+
 form('npc.confront','<label>Rozmówca'+npcSelect()+'</label><label>Materiał'+evidenceSelect()+'</label>','Przedstaw dowód')+'</details>'+
 '<details><summary>Historia rozmów · '+talks.length+'</summary>'+talks.map(log).join('')+'</details>'+
 '<details><summary>Monitoring i zapisy · '+media.length+'</summary>'+(media.map(e=>record(e.title,[e.date,e.source,e.text].filter(Boolean).join('\n'),e.hasAttachment?btn('evidence.open',e.id,'Otwórz dokument'):'')).join('')||'<p>W ujawnionych aktach brak zapisów.</p>')+'</details>'+
 '<details><summary>Wnioski procesowe</summary>'+legal()+'</details></section>';
}
let profile='',oldest=false,network=false;
const normalize=value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const dateFormat=new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Warsaw'});
const stamp=minute=>s().world?.epoch!=null?dateFormat.format(s().world.epoch+minute*60000):'min '+minute;
function authorButton(id){
 const face=s().world?.profiles.find(x=>x.id===id)?.face;
 return '<button class="byline" data-action="profile" data-key="'+esc(id)+'">'+(face?photo(face,'avatar'):'<span class="avatar">'+esc(profileName(id).split(' ').map(x=>x[0]).join(''))+'</span>')+esc(profileName(id))+'</button>';
}
function postMedia(p){
 return (p.photo?photo(p.photo,'feed-photo'):'')+
 (p.share?'<blockquote>'+(p.share.deleted?'Oryginalny wpis usunięto':authorButton(p.share.author)+esc(p.share.text))+'</blockquote>':'')+
 (p.tags?.length?'<div class="tagged">Z '+p.tags.map(authorButton).join('')+'</div>':'')+
 '<small class="hearts">♥ '+(p.likes||0)+' · komentarze '+(p.comments?.length||0)+'</small>';
}
function thread(p){
 return (p.comments||[]).map(c=>'<div class="reply">'+authorButton(c.author)+'<small>'+esc(stamp(c.at))+'</small><p>'+esc(c.text)+'</p></div>').join('');
}
function archive(){
 return '<section id="archive"><h3>Archiwum · '+s().captures.length+'</h3>'+[...s().captures].reverse().map(c=>
  '<article class="record">'+authorButton(c.author)+'<small>'+esc(stamp(c.published??c.at))+' · v'+c.version+'</small><p>'+esc(c.text)+'</p>'+postMedia(c)+thread(c)+
  '<div class="row">'+btn('download',c.id,'PNG')+(c.visibility==='private'?btn('capture.share',c.id,'Udostępnij'):(!s().city||s().city.places.find(a=>a.id===s().city.here)?.space==='base'?btn('pin.capture',c.id,'Przypnij'):''))+'</div></article>').join('')+'</section>';
}
function web(){
 const users=s().world?.profiles||[],person=users.find(x=>x.id===profile);
 const links=(s().world?.links||[]).filter(l=>l.to===profile||l.from===profile);
 const words=normalize(searchText).trim().split(/\s+/).filter(Boolean);
 const rows=s().posts.filter(p=>{
  if(profile&&profile!==p.author)return false;
  const hay=normalize([profileName(p.author),p.text,stamp(p.published??p.at),...(p.comments||[]).flatMap(c=>[c.text,profileName(c.author)])].join(' '));
  return words.every(w=>hay.includes(w));
 });
 if(oldest)rows.reverse();
 searchOffset=Math.min(searchOffset,Math.max(0,Math.floor((rows.length-1)/20)*20));
 const page='<nav class="feed-nav">'+(searchOffset?'<button id="search-prev">‹ Wstecz</button>':'')+'<small>'+(rows.length?searchOffset+1:0)+'–'+Math.min(searchOffset+20,rows.length)+' / '+rows.length+'</small>'+(searchOffset+20<rows.length?'<button id="search-next">Dalej ›</button>':'')+'</nav>';
 const head='<div class="social-head"><b>Fala</b>'+btn('network','',network?'Wpisy':'Profile')+btn('archive','','Kopie · '+s().captures.length)+'</div>';
 if(network)return head+'<h2>Katalog</h2>'+users.map(u=>'<div class="directory">'+authorButton(u.id)+'<small>'+esc(u.area||u.bio||'')+'</small></div>').join('');
 const stories=s().posts.filter(x=>x.story);
 const album=s().posts.filter(x=>x.author===profile&&x.photo);
 return head+(!profile&&stories.length?'<div class="stories">'+stories.map(x=>'<button data-action="story" data-key="'+esc(x.id)+'">'+photo(x.photo,'story-photo')+esc(profileName(x.author))+'</button>').join('')+'</div>':'')+(profile?'<section class="profile">'+photo(person?.cover,'cover')+photo(person?.face,'profile-pic')+btn('profile','','← Wszystkie wpisy')+'<h2>'+esc(profileName(profile))+'</h2><small>'+esc(person?.area)+'</small><p>'+esc(person?.bio)+'</p>'+
 (album.length?'<h3>Zdjęcia</h3><div class="album">'+album.map(x=>'<button data-action="story" data-key="'+esc(x.id)+'">'+photo(x.photo,'feed-photo')+'</button>').join('')+'</div>':'')+
 links.map(l=>'<div class="directory">'+authorButton(l.from===profile?l.to:l.from)+'<small>'+esc(l.label)+'</small></div>').join('')+'</section>':'')+
 form('search','<input type="search" aria-label="Szukaj w postach i komentarzach" name="q" maxlength="200" value="'+esc(searchText)+'" placeholder="Autor, fraza lub data">','Szukaj')+
 '<div class="row">'+btn('sort','',oldest?'Od najstarszych ↑':'Od najnowszych ↓')+(searchText?btn('clear','','Wyczyść'):'')+'</div>'+page+
 (rows.length?rows.slice(searchOffset,searchOffset+20).map(p=>'<article class="record post">'+authorButton(p.author)+
 '<small>'+esc(stamp(p.published??p.at))+(p.version>1?' · edytowano':'')+'</small><p>'+esc(p.text)+'</p>'+postMedia(p)+thread(p)+
 btn('capture.post',p.id,'Zachowaj kopię')+'</article>').join(''):'<p>Brak pasujących wpisów.</p>')+
 (rows.length>20?page.replace('id="search-prev"','data-action="prev"').replace('id="search-next"','data-action="next"'):'')+archive();
}
function map(){return mapMarkup()+'<details><summary>Chronologia i lokalizacje postaci</summary>'+Object.entries(s().world?.locations||{}).map(([id,loc])=>record(npcName(id),loc)).join('')+'<h3>Chronologia</h3>'+form('timeline.add','<label>Materiał'+evidenceSelect()+'</label><label>Minuta zdarzenia<input type="number" min="0" name="at" required></label><label>Opis<textarea name="text" maxlength="500" required></textarea></label>','Dodaj zdarzenie')+[...s().timeline].sort((a,b)=>a.at-b.at).map(t=>record('Minuta '+t.at,t.text+' · '+evidenceName(t.source))).join('')+'</details>';}
const lanes=['Do sprawdzenia','Potwierdzone','Wykluczone'];
const statuses={open:'Otwarta',supported:'Potwierdzona',rejected:'Odrzucona'};
function pins(){
 const columns=lanes.map((label,i)=>{
  const items=s().pins.filter(p=>([1,2].includes(p.x)?p.x:0)===i);
  return '<section><h3>'+label+' · '+items.length+'</h3>'+items.map(p=>{
   const copy=p.kind==='capture'?s().captures.find(x=>x.id===p.source):null;
   const source=s().evidence.find(x=>x.id===p.source);
   const actions=lanes.map((l,n)=>n===i?'':btn('pin.move',p.id+'|'+n,l)).join('');
   const body=copy?[copy.text,...(copy.comments||[]).map(c=>profileName(c.author)+' · '+c.text)].join('\n'):source?.text;
   return record(copy?'Kopia · '+profileName(copy.author):evidenceName(p.source),body,actions);
  }).join('')+'</section>';
 }).join('');
 const ideas=(s().world?.hypotheses||[]).map(h=>
  '<details><summary>'+esc(h.title)+' · '+statuses[h.status]+'</summary>'+
  form('hypothesis.update','<input type="hidden" name="key" value="'+esc(h.id)+'"><input type="hidden" name="version" value="'+h.version+'">'+
  '<label>Ocena<select name="status">'+Object.entries(statuses).map(([v,n])=>'<option value="'+v+'" '+(v===h.status?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
  '<label>Uzasadnienie<textarea name="text" required maxlength="2000">'+esc(h.text)+'</textarea></label>'+checks('evidence',h.evidence),'Zapisz hipotezę')+'</details>').join('');
 return '<h2>Tablica śledcza</h2><p class="small">Przypnij dokument z akt lub udostępnioną kopię z sieci. Wybierz na karcie, dokąd ją przenieść.</p>'+
 '<div class="lanes">'+columns+'</div><h3>Hipotezy</h3>'+ideas+
 form('hypothesis.create','<label>Tytuł<input name="title" maxlength="150" required></label><label>Treść<textarea name="text" required maxlength="2000"></textarea></label><details><summary>Powiąż materiały</summary>'+checks('evidence')+'</details>','Dodaj hipotezę');
}
function interpretation(section){
 const q=s().questions?.[section];
 if(!q)return '';
 return '<fieldset><legend>'+esc(q.prompt)+'</legend>'+q.choices.map(x=>'<label class="evidence-choice"><input type="radio" name="'+section+'Choice" value="'+esc(x.id)+'" required>'+esc(x.label)+'</label>').join('')+'</fieldset>';
}
function board(){const chosen=s().notes.find(n=>n.id===selectedNote);noteEditVersion=chosen?.version??null;return '<h2>Notatnik</h2>'+form(chosen?'note.edit':'note.create','<label>Notatka<textarea id="note" name="text" maxlength="4000" required>'+esc(chosen?.text||'')+'</textarea></label>'+(chosen?'':'<label>Widoczność<select name="visibility"><option value="private">Prywatna</option><option value="team">Wspólna</option></select></label>'),chosen?'Zapisz zmiany':'Zapisz notatkę')+(chosen?'<button id="new-note">Nowa notatka</button>':'')+s().notes.map(n=>record(n.visibility==='private'?'Prywatna':'Wspólna',n.text,btn('note.select',n.id,'Edytuj')+(n.visibility==='private'&&n.owner===engine.session.playerId?btn('note.share',n.id,'Udostępnij'):''))).join('');}
function report(){if(s().report)return '<h2>Raport złożony</h2><p>'+esc(({supported:'Wniosek poparty materiałem',insufficient:'Niewystarczający materiał',unsupported:'Wniosek niepotwierdzony',team_removed:'Zespół odsunięty'}[s().report.outcome]||s().report.outcome))+'</p>'+Object.entries(s().report.sections||{}).map(([k,v])=>record(({motivation:'Motyw',chronology:'Chronologia',alternatives:'Weryfikacja alternatyw'}[k]||k),v.supported?'Materiał wystarczający':'Brak uzasadnienia lub błędny wniosek')).join('')+'<p>'+esc(s().report.epilogue)+'</p><p class="small">Ocena obejmuje wybór materiałów i wniosków. Treść uzasadnienia pozostaje w aktach.</p>';return '<h2>Raport końcowy</h2>'+form('report.submit','<label>Osoba odpowiedzialna'+npcSelect()+'</label><label>Uzasadnienie<textarea name="reason" maxlength="4000" required></textarea></label><details><summary>Dodatkowe materiały</summary>'+checks('evidence')+'</details><p>Materiały zaznaczone w sekcjach zostaną dołączone automatycznie.</p>'+[['motivation','Motyw'],['chronology','Chronologia'],['alternatives','Alternatywne hipotezy']].map(([k,n])=>'<h3>'+n+'</h3>'+interpretation(k)+'<textarea aria-label="'+n+'" name="'+k+'" maxlength="4000" required></textarea><details><summary>Powiąż materiały</summary>'+checks(k+'Evidence')+'</details>').join(''),'Złóż raport');}
const tools={docs,camera,web,map,pins,board,report,desk};
const city=createCity({app,s,engine,act,go,render,tab:()=>tab,tools,stamp,legal,compare,record,form,btn,evidenceName,profileName,
 invite:()=>groupMode&&!s().finished?'<div class="invite">'+(engine.session.invite?'<button id="copy-invite">Kopiuj zaproszenie</button><input id="invite-url" readonly value="'+esc(link())+'">':'')+'<button id="remember-team">'+(savedGroup()?.token===engine.session.token?'Zapomnij na urządzeniu':'Zapamiętaj sesję')+'</button></div>':''});
const scrollArea=()=>app.querySelector('.city-screen,.surface');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&s()?.city&&!document.querySelector('dialog[open]')&&tab!=='map')go('map');});
function render(preserve=false){
 if(!s()){title();return;}
 const previous=preserve?scrollArea():null;
 const scroll=previous?.scrollTop||0,opened=previous?[...previous.querySelectorAll('details')].map(d=>d.open):[];
 destroyMap();saveView();dirty=false;
 city.teardown();app.classList.toggle('in-city',!!s().city);
 app.innerHTML=s().city?city.markup(tab):header()+(tab==='desk'?desk():sceneHTML(tab,'<div class="integrated-tools">'+tools[tab]()+'</div>'));
 if(s().city)city.mount();
 if(preserve){const surface=scrollArea();if(surface){[...surface.querySelectorAll('details')].forEach((d,i)=>{if(i<opened.length)d.open=opened[i];});surface.scrollTop=scroll;}}
 if(tab==='map')mountMap({state:s(),onReady:s().city?city.mountMap:null,session:engine.session,command:async(type,fields)=>await act(type,fields,false)?s():null,onDirty:v=>{dirty=v;}});
 if(notice)status(notice);
}
let navigating=false;
async function go(tool,trigger){
 if(navigating||!s()||(!s().city&&!tools[tool]))return;
 if(s().city&&!city.can(tool)){status('Czynność niedostępna w tym miejscu lub o tej porze.',true);return;}
 notice='';if(tool===tab)return;
 if(dirty&&(s().city||!document.querySelector('#note'))&&!confirm('Porzucić niezapisane zmiany?'))return;
 navigating=true;
 try{try{await engine.refresh();}catch{notice='Offline — ostatni dostępny stan.';}
 if(s().city){tab=tool;render();}else await nav.transition(tool,trigger,()=>{tab=tool;render();});}finally{navigating=false;}
}
async function start(mode){
 if(busy)return;busy=true;status('Uruchamianie sesji…');
 try{if(!caseId)caseId=(await engine.request('GET','/api/v1/case',undefined,null)).id;
 if(mode==='resume'||mode==='team'){const saved=mode==='team'?savedGroup():stored();groupMode=!!saved.groupMode;await engine.attach(saved);}else {groupMode=mode==='coop';await engine.create(caseId);}
 persist();tab=s().city?(s().finished?'report':'map'):'desk';notice='';render();if(!['team','resume'].includes(mode)&&s().paused){await act('clock.resume',{},false);const b=document.querySelector('#clock');if(b)b.textContent=s().paused?'Wznów czas':'Pauza';}
 }catch(e){status('Nie udało się uruchomić sesji: '+e.message,true);}finally{busy=false;}
}
async function join(raw){
 const value=raw.includes('#join=')?raw.split('#join=').pop():raw.replace(/^#join=/,'');
 const [room,invite]=value.trim().split('.');
 if(!/^[a-f0-9]{64}$/.test(room)||!/^[a-f0-9]{64}$/.test(invite)){status('Nieprawidłowe zaproszenie.',true);return;}
 try{await engine.join(room,invite);groupMode=true;persist();history.replaceState(null,'',location.pathname);tab=s().city?(s().finished?'report':'map'):'desk';notice='';render();}catch(e){status('Dołączenie nie powiodło się: '+e.message,true);}
}
const errors={unavailable:'Niedostępne w tym miejscu lub o tej godzinie.',version_conflict:'Materiał zmienił się na innym urządzeniu. Odśwież i spróbuj ponownie.',not_authorized:'Brak wymaganej zgody lub uprawnienia.',review_pending:'Najpierw zakończ otwartą kontrolę.',restricted:'Uprawnienia są czasowo ograniczone.',not_found:'Materiał nie jest już dostępny.',invalid_report:'Raport jest niekompletny.',case_closed:'Sprawa została zakończona.'};
let pendingWrites=0;
async function act(type,fields={},rerender=true){pendingWrites++;try{await engine.command(type,fields);notice='Zapisano.';if(rerender)render(true);else{const e=document.querySelector('#session-info');if(e)e.textContent=sessionInfo();}return true;}catch(e){status(errors[e.code]||('Nie udało się wykonać: '+e.message),true);return false;}finally{pendingWrites--;}}
function search(offset=0){searchOffset=offset;render();}
function value(fd,k){return String(fd.get(k)||'');}
app.addEventListener('input',e=>{
 if(!s()?.city&&e.target.id==='doc-filter'){
  const q=normalize(e.target.value.trim());
  for(const item of document.querySelectorAll('#dossier article'))item.hidden=!normalize(item.textContent).includes(q);
 }
 if(s()&&e.target.closest('form')&&!e.target.closest('#join-form'))dirty=true;
});
app.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,fd=new FormData(f),v=k=>value(fd,k),all=k=>fd.getAll(k);
 if(f.id==='join-form'){await join(v('invite'));return;}
 const type=f.dataset.form;if(!type)return;
 const key=uid(),text=v('text'),npc=v('npc');let fields;
 switch(type){
 case 'search':searchText=v('q');await search();return;
 case 'city.query':fields={source:v('source'),collection:v('collection')};break;
 case 'evidence.compare':{
  const [kind,target]=v('target').split(':');
  if(kind==='evidence'&&v('evidence')===target){status('Wybierz dwa różne materiały.',true);return;}
  fields={source:v('evidence'),kind,target};break;}
 case 'note.create':fields={key,text,visibility:v('visibility')};break;
 case 'note.edit':{const n=s().notes.find(x=>x.id===selectedNote);if(!n)return;fields={key:n.id,text,version:noteEditVersion};break;}
 case 'npc.ask':fields={npc,question:v('question')};break;
 case 'npc.confront':fields={npc,evidence:v('evidence')};break;
 case 'procedure.submit':fields={key,kind:v('kind'),target:npc,reason:v('reason'),evidence:all('evidence')};break;
 case 'procedure.reconsider':
  if(!all('evidence').length){status('Wybierz przynajmniej jeden nowy materiał.',true);return;}
  fields={key:v('key'),reason:v('reason'),evidence:all('evidence')};break;
 case 'procedure.respond':case 'procedure.appeal_review':fields={key:v('key'),reason:v('reason')};break;
 case 'procedure.override':
  if(!confirm('Wykonać czynność bez zgody mimo odmowy?'))return;
  fields={key:v('key'),reason:v('reason'),confirm:f.elements.confirm.checked};break;
 case 'timeline.add':fields={key,source:v('evidence'),at:Number(v('at')),text};break;
 case 'hypothesis.create':fields={key,title:v('title'),text,evidence:all('evidence')};break;
 case 'hypothesis.update':fields={key:v('key'),version:Number(v('version')),text,status:v('status'),evidence:all('evidence')};break;
 case 'report.submit':if(!confirm('Złożyć raport i zakończyć śledztwo?'))return;fields={responsible:npc,reason:v('reason'),evidence:all('evidence')};for(const k of ['motivation','chronology','alternatives'])fields[k]={text:v(k),...(s().questions?.[k]?{choice:v(k+'Choice')}:{}),evidence:all(k+'Evidence')};fields.evidence=[...new Set([...fields.evidence,...fields.motivation.evidence,...fields.chronology.evidence,...fields.alternatives.evidence])];break;
 default:return;
 }
 if(await act(type,fields)&&['npc.ask','npc.confront'].includes(type)){
  for(const select of document.querySelectorAll('select[name="npc"]'))select.value=npc;
  scrollArea().scrollTop=0;
 }
});
app.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(s()?.city&&b.dataset.city){
  if(dirty&&!['sound','choose','addr'].includes(b.dataset.city)&&!confirm('Porzucić niezapisane zmiany?'))return;
  await city.click(b);return;
 }
 if(b.dataset.topic){const f=document.querySelector('[data-form="npc.ask"]');f.elements.npc.value=b.dataset.topicNpc;f.elements.question.value=b.dataset.topic;f.elements.question.focus();dirty=true;return;}
 if(b.dataset.go||b.dataset.access){go(b.dataset.go||b.dataset.access,b);return;}
 if(b.id==='start-solo'||b.id==='start-coop'){await start(b.id==='start-coop'?'coop':'solo');return;}
 if(b.id==='resume'){await start('resume');return;}
 if(b.id==='resume-team'){await start('team');return;}
 if(b.id==='show-join'){document.querySelector('#join-form').hidden=false;return;}
 if(!s())return;
 switch(b.id){
 case 'office-guides':guides=!guides;document.querySelector('#office-scene').classList.toggle('guides',guides);b.textContent=guides?'Ukryj oznaczenia':'Pokaż oznaczenia';b.setAttribute('aria-pressed',String(guides));return;
 case 'clock':await act(s().paused?'clock.resume':'clock.pause',{},false);b.textContent=s().paused?'Wznów czas':'Pauza';return;
 case 'refresh-view':if(dirty&&!confirm('Odświeżyć i porzucić niezapisane zmiany?'))return;try{await engine.refresh();render(true);}catch(e){status('Brak połączenia.',true);}return;
 case 'leave':if(dirty&&!confirm('Porzucić niezapisane zmiany?'))return;persist();engine.clear();tab='desk';notice='';title();return;
 case 'remember-team':{
  if(!groupMode)return;
  try{
   if(savedGroup()?.token===engine.session.token){
    localStorage.removeItem(sessionKey+'-team');b.textContent='Zapamiętaj sesję';status('Usunięto zapis dostępu. Zamknij kartę, aby wyjść.');
   }else if(confirm('Zapamiętać dostęp do tej postaci w tej przeglądarce? Tylko na własnym urządzeniu. Zastąpi poprzedni skrót do zespołu i działa pod tym samym adresem gry.')){
    localStorage.setItem(sessionKey+'-team',JSON.stringify({...engine.session,groupMode}));b.textContent='Zapomnij na urządzeniu';status('Dostęp do zespołu zapisany na tym urządzeniu.');
   }
  }catch{status('Przeglądarka zablokowała zapis.',true);}return;
 }
 case 'copy-invite':try{await navigator.clipboard.writeText(link());status('Skopiowano zaproszenie.');}catch{document.querySelector('#invite-url').select();status('Skopiuj zaznaczony link.');}return;
 case 'search-prev':await search(Math.max(0,searchOffset-20));return;
 case 'search-next':await search(searchOffset+20);return;
 case 'new-note':if(dirty&&!confirm('Porzucić zmiany?'))return;selectedNote=null;render();return;
 }
 const a=b.dataset.action,key=b.dataset.key;if(!a)return;
 if(dirty&&a!=='note.select'&&!confirm('Porzucić niezapisane zmiany w formularzu?'))return;
 switch(a){
 case 'evidence.open':{const item=s().evidence.find(x=>x.id===key);if(!item?.hasAttachment)break;try{const response=await fetch('/api/v1/rooms/'+encodeURIComponent(engine.session.roomId)+'/evidence/'+encodeURIComponent(key)+'/attachment',{headers:{Authorization:'Bearer '+engine.session.token},cache:'no-store'});if(!response.ok)throw Error();const url=URL.createObjectURL(await response.blob()),dialog=document.createElement('dialog');dialog.className='evidence-viewer';dialog.innerHTML='<header><strong>'+esc(item.title)+'</strong><button type="button">Zamknij</button></header><img alt="Dokument z akt" src="'+url+'">';document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.remove();},{once:true});dialog.addEventListener('keydown',e=>e.stopPropagation());dialog.querySelector('img').onclick=e=>e.target.classList.toggle('magnified');dialog.showModal();}catch{status('Nie udało się otworzyć dokumentu.',true);}break;}
 case 'pin.evidence':case 'pin.capture':{
  const kind=a.split('.')[1];
  if(s().pins.some(p=>p.kind===kind&&p.source===key))status('Materiał jest już na tablicy.');
  else await act('pin.add',{key:uid(),kind,source:key});
  break;}
 case 'pin.move':{
  const [id,to]=key.split('|'),pin=s().pins.find(x=>x.id===id);
  if(pin)await act(a,{key:id,version:pin.version,x:Number(to),y:pin.y});
  break;}
 case 'story':{const post=s().posts.find(p=>p.id===key);if(!post)break;
  const dialog=document.createElement('dialog');dialog.className='photo-detail';dialog.innerHTML='<button>Zamknij</button>'+photo(post.photo,'feed-photo')+record(profileName(post.author),post.text,btn('capture.post',key,'Zachowaj kopię'));
  app.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.querySelector('[data-action]').onclick=e=>{e.stopPropagation();dialog.close();act('capture.post',{key:uid(),source:key});};dialog.onclose=()=>dialog.remove();dialog.showModal();break;}
 case 'network':network=!network;render();break;
 case 'archive':network=false;render();document.querySelector('#archive')?.scrollIntoView();break;
 case 'profile':profile=key;network=false;searchText='';search();break;
 case 'sort':oldest=!oldest;search();break;
 case 'clear':searchText='';search();break;
 case 'prev':search(Math.max(0,searchOffset-20));break;
 case 'next':search(searchOffset+20);break;
 case 'capture.post':if(await act(a,{key:uid(),source:key}))status(s().city?'Zapisano w kopiach. Porównanie źródeł jest dostępne w laboratorium.':'Zapisano w kopiach. W aktach możesz porównać wpis z materiałem.');break;
 case 'capture.share':case 'procedure.execute':case 'procedure.release':await act(a,{key});break;
 case 'evidence.follow_up':if(await act(a,{key}))scrollArea()?.scrollTo(0,0);break;
 case 'note.select':if(dirty&&!confirm('Porzucić zmiany?'))return;selectedNote=key;render();break;
 case 'note.share':{const n=s().notes.find(x=>x.id===key);await act(a,{key,version:n.version});break;}
 case 'download':{const c=s().captures.find(x=>x.id===key);const url=URL.createObjectURL(await capturePNG({...c,name:profileName(c.author),date:stamp(c.published??c.at),comments:(c.comments||[]).map(x=>({...x,name:profileName(x.author),date:stamp(x.at)}))}));const a=document.createElement('a');a.href=url;a.download='material-'+key+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;}
 case 'reconsider':{const r=s().procedure.requests[key],extra=s().evidence.filter(x=>!r.evidence.includes(x.id));if(!extra.length){status('Nie ma nowych materiałów.',true);break;}const ids=prompt('Wpisz identyfikatory nowych materiałów, oddzielone przecinkiem:\n'+extra.map(x=>x.id+' — '+x.title).join('\n'));const reason=ids&&prompt('Uzasadnienie ponownego wniosku');if(reason)await act('procedure.reconsider',{key,reason,evidence:ids.split(',').map(x=>x.trim())});break;}
 case 'override':{if(!confirm('W grze jest to świadome naruszenie procedury. Może doprowadzić do kontroli i sankcji. Kontynuować?'))break;const reason=prompt('Uzasadnienie decyzji');if(reason)await act('procedure.override',{key,reason,confirm:true});break;}
 case 'respond':case 'appeal':{const reason=prompt('Treść wyjaśnień / odwołania');if(reason)await act(a==='respond'?'procedure.respond':'procedure.appeal_review',{key,reason});break;}
 }
});
setInterval(async()=>{if(!s()||polling||document.hidden||navigating||busy||pendingWrites)return;polling=true;try{await engine.refresh();const i=document.querySelector('#session-info');if(i)i.textContent=s().city?stamp(s().minute)+' · '+s().players.filter(p=>!p.removed).length+'/8':sessionInfo();const stale=s().revision!==displayedRevision;
 if(s().city)city.notify();
 if(tab==='map'&&stale){updateMap(s());city.updatePlaces();displayedRevision=s().revision;return;}
 if(tab==='desk'&&stale){displayedRevision=s().revision;return;}
 // Do not replace active forms, in-flight zooms, or a playing CCTV canvas.
 if(stale&&!dirty&&!document.querySelector('dialog[open],#doc-filter:not(:placeholder-shown)')&&!['camera','monitor'].includes(tab)&&!navigating&&!document.querySelector('.office-flight')&&!document.activeElement?.closest('form')&&(tab==='web'||!document.activeElement?.closest('button'))){
  if(!dirty&&!navigating&&!pendingWrites)render(true);
 }
}catch(e){if(e.status===403){status('Dostęp do sesji został cofnięty. Pozostali śledczy mogą kontynuować.',true);}else status('Brak połączenia. Spróbuj odświeżyć.',true);}finally{polling=false;}},2500);
function showInvite(){if(!location.hash.startsWith('#join='))return;const form=document.querySelector('#join-form');if(!form)return;form.hidden=false;form.querySelector('input').value=location.hash;}
window.addEventListener('hashchange',showInvite);
try{
 const info=await engine.request('GET','/api/v1/case',undefined,null);
 caseId=info.id;
 if(info.version>1)sessionKey+='-'+info.id+'-'+info.version;
}catch{ /* start() retries if the server is still loading */ }
title();showInvite();
// Keep the previous form state when the shared office navigation asks for confirmation.
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
