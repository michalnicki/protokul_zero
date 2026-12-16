import {mapMarkup,mountMap,destroyMap,updateMap} from '/map-ui.mjs';
import {EngineClient,capturePNG} from '/engine-client.mjs';
const app=document.querySelector('#app'), engine=new EngineClient(), sessionKey='pz-integrated-v2';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const vals=o=>Object.values(o||{});
let tab='desk',guides=false,busy=false,polling=false,searchText='',searchResult=null,searchOffset=0,displayedRevision=-1,caseId=null,notice='',selectedNote=null,noteEditVersion=null,dirty=false,groupMode=false;
let monitoringFrame=0;
const nav=officeNavigation(go);
const procedureKinds={detain:'Zatrzymanie',remand:'Tymczasowe aresztowanie',search:'Przeszukanie',seize:'Zabezpieczenie przedmiotów',protect:'Ochrona świadka',observe:'Obserwacja',records:'Dostęp do danych',examine:'Badanie materiału',confront:'Konfrontacja'};
const stateNames={pending:'W toku',approved:'Zgoda',denied:'Odmowa',executed:'Wykonano',expired:'Wygasło',awaiting_response:'Oczekuje na wyjaśnienia',decided:'Rozstrzygnięcie',appeal_pending:'Odwołanie',final:'Zakończono',upheld:'Uwzględniono'};
const authorities={duty_officer:'Oficer dyżurny',court:'Sąd',prosecutor:'Prokuratura',protection_unit:'Jednostka ochrony',supervisor:'Przełożony'};
const s=()=>engine.state;
// Prevent browser-native validation from erasing a form during background refresh.
const status=(msg,err=false)=>{notice=msg;const e=document.querySelector('#status');if(e){e.textContent=msg;e.classList.toggle('error',err);}};
function stored(){try{return JSON.parse(sessionStorage.getItem(sessionKey)||localStorage.getItem(sessionKey));}catch{return null;}}
function persist(){try{const saved=JSON.stringify({...engine.session,groupMode});sessionStorage.setItem(sessionKey,saved);if(!groupMode)localStorage.setItem(sessionKey,saved);}catch{}}
function title(){
 destroyMap(true);
 const resume=stored();
 app.innerHTML='<section class="title-screen"><div class="title-content"><div class="title-kicker">Symulator śledztwa / Trójmiasto</div><h1>PROTOKÓŁ<span>ZERO</span></h1><p class="title-sub">Każdy ślad ma znaczenie. Obserwuj, weryfikuj, łącz fakty. Decyzje należą do Ciebie.</p><div class="title-menu">'+(resume?'<button id="resume">Kontynuuj śledztwo <small>↗</small></button>':'')+'<button id="start-solo">Zagraj solo <small>01</small></button><button id="start-coop">Utwórz sesję grupową <small>02–08</small></button><button id="show-join">Dołącz do sesji <small>↗</small></button></div><form id="join-form" class="title-panel" hidden><label>Kod zaproszenia<input name="invite" required autocomplete="off" placeholder="Wklej link lub kod"></label><button>Dołącz</button></form><div id="status" role="status"></div></div><div class="title-foot">PROTOKÓŁ ZERO / ENGINE V2<br>WERSJA ROBOCZA · MATERIAŁY FIKCYJNE</div></section>';
}
function link(){return location.origin+'/#join='+engine.session.roomId+'.'+engine.session.invite;}
function saveView(){if(s())displayedRevision=s().revision;}
function header(){return '<header class="top"><div><div class="meta">PROTOKÓŁ ZERO</div><span id="session-info">'+sessionInfo()+'</span></div><div class="row"><button data-go="desk" class="physical-back">Wróć do biura</button><button id="refresh-view">Odśwież</button>'+(s().host&&!s().finished?'<button id="clock">'+(s().paused?'Wznów czas':'Pauza')+'</button>':'')+'<button id="leave">Menu</button></div></header>';}
function sessionInfo(){return esc('Minuta '+s().minute+' · '+(s().paused?'Pauza':'Czas aktywny')+' · '+s().players.filter(p=>!p.removed).length+'/8');}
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
const checks=(name)=>s().evidence.map(e=>'<label class="evidence-choice"><input type="checkbox" name="'+name+'" value="'+esc(e.id)+'">'+esc(e.title)+'</label>').join('');
const evidenceName=id=>s().evidence.find(e=>e.id===id)?.title||id;
const npcName=id=>s().npcs.find(e=>e.id===id)?.name||id;
const profileName=id=>s().world?.profiles.find(x=>x.id===id)?.name||npcName(id);
const form=(name,body,label)=>'<form class="form" data-form="'+name+'">'+body+'<button class="primary">'+label+'</button></form>';
function legal(){
 const l=s().procedure||{};if(!s().procedure)return '<p>Procedury niedostępne w tym pakiecie.</p>';
 const requests=vals(l.requests).map(r=>record(procedureKinds[r.kind]+' · '+npcName(r.target),(authorities[r.authority]||r.authority)+' · '+(stateNames[r.state]||r.state)+(r.explanation?'\n'+r.explanation:'')+(r.state==='pending'?'\nTermin: minuta '+r.due:'')+(r.state==='approved'?'\nWażne do minuty '+r.expires:''),r.state==='approved'?btn('procedure.execute',r.id,'Wykonaj'):r.state==='denied'?btn('reconsider',r.id,'Uzupełnij wniosek')+btn('override',r.id,'Wykonaj mimo odmowy'):'')).join('');
 const measures=vals(l.measures).filter(x=>x.active).map(x=>record(procedureKinds[x.kind]+' · '+npcName(x.target),'Do minuty '+x.until,btn('procedure.release',x.id,'Zakończ środek'))).join('');
 const reviews=vals(l.reviews).map(x=>record('Kontrola czynności',stateNames[x.state]||x.state,x.actor===engine.session.playerId&&x.state==='awaiting_response'?btn('respond',x.id,'Złóż wyjaśnienia'):x.actor===engine.session.playerId&&x.state==='decided'?btn('appeal',x.id,'Odwołaj się'):'')).join('');
 return '<h3>Wnioski i czynności</h3>'+form('procedure.submit','<label>Rodzaj czynności<select name="kind">'+options(Object.entries(procedureKinds),r=>r[0],r=>r[1])+'</select></label><label>Osoba'+npcSelect()+'</label><label>Uzasadnienie<textarea name="reason" required maxlength="2000"></textarea></label><div>Materiały uzasadniające</div>'+checks('evidence'),'Złóż wniosek')+requests+'<h3>Aktywne środki</h3>'+(measures||'<p>Brak.</p>')+'<h3>Kontrola i roszczenia</h3>'+(reviews||'<p>Brak.</p>')+vals(l.claims).map(x=>record('Roszczenie',stateNames[x.state]||x.state)).join('')+(l.notices||[]).slice(-12).map(x=>'<p class="small">'+esc('Minuta '+x.at+' · '+({defence_complaint:'Skarga obrony',supervisor_review:'Kontrola przełożonego',media_report:'Doniesienie medialne',compensation_claim_upheld:'Uwzględnienie roszczenia',investigator_removed:'Odsunięcie śledczego'}[x.type]||x.type))+'</p>').join('');
}
function docs(){return '<h2>Akta sprawy</h2>'+(s().case.briefing?'<section class="case-brief"><span class="meta">ODPRAWA / ZLECENIE</span><p>'+esc(s().case.briefing)+'</p></section>':'')+'<p class="small">Materiały dostępne dla całego zespołu.</p>'+s().evidence.map(e=>record(e.title,[e.kind,e.source,e.date].filter(Boolean).join(' · ')+'\n\n'+e.text,(e.hasAttachment?btn('evidence.open',e.id,'Otwórz dokument'):'')+btn('pin.evidence',e.id,'Przypnij'))).join('')+(s().world?.followUps||[]).map(x=>record(x.label||'Dalsza weryfikacja',evidenceName(x.source),btn('evidence.follow_up',x.id,'Sprawdź źródło'))).join('')+'<details><summary>Procedury prawne</summary>'+legal()+'</details>';}
function camera(){return '<h2>Terminal śledczy</h2><details open><summary>Przesłuchania i konfrontacje</summary>'+form('npc.ask','<label>Rozmówca'+npcSelect()+'</label><div class="interview-topics">'+s().npcs.map(n=>n.topics?.length?'<details><summary>'+esc(n.name)+(n.role?' · '+esc(n.role):'')+'</summary>'+n.topics.map(t=>'<button type="button" data-topic-npc="'+esc(n.id)+'" data-topic="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</details>':'').join('')+'</div><label>Pytanie<textarea name="question" maxlength="1000" required></textarea></label>','Zadaj pytanie')+form('npc.confront','<label>Rozmówca'+npcSelect()+'</label><label>Materiał'+evidenceSelect()+'</label>','Przedstaw dowód')+s().conversations.slice(-30).map(c=>record(npcName(c.npc)+' · minuta '+c.minute,c.question+'\n'+c.answer)).join('')+'<p class="small">Wybierz temat rozmowy lub wpisz pytanie samodzielnie. Wypowiedzi w tej wersji są autorskie.</p></details><details><summary>Monitoring szkoleniowy</summary><canvas id="cam-demo" class="camera-demo" width="640" height="360" aria-label="Syntetyczny podgląd techniczny"></canvas><div class="row"><button id="cam-play">Odtwórz próbkę</button><button id="cam-stop">Stopklatka</button></div><p class="small">Rekonstrukcja testowa, nie materiał z rzeczywistej kamery ani dowód sprawy.</p></details><details><summary>Wnioski procesowe</summary>'+legal()+'</details>';}
function web(){const posts=searchResult?.items||s().posts.slice(0,20);return '<h2>Sieć lokalna</h2>'+form('search','<label>Wyszukiwanie<input name="q" value="'+esc(searchText)+'" placeholder="Profil lub fraza"></label>','Szukaj')+'<p class="small">'+(searchResult?searchResult.total:s().posts.length)+' wpisów</p>'+posts.map(p=>record(profileName(p.author)+' · v'+p.version,p.text,btn('capture.post',p.id,'Zachowaj kopię'))).join('')+(searchResult?'<div class="row">'+(searchOffset?'<button id="search-prev">Wstecz</button>':'')+(searchOffset+20<searchResult.total?'<button id="search-next">Dalej</button>':'')+'</div>':'')+'<h3>Archiwum</h3>'+s().captures.map(c=>record(profileName(c.author)+' · wersja '+c.version,c.text,btn('download',c.id,'PNG')+(c.visibility==='private'?btn('capture.share',c.id,'Udostępnij'):btn('pin.capture',c.id,'Przypnij')))).join('');}
function map(){return mapMarkup()+'<details><summary>Chronologia i lokalizacje postaci</summary>'+Object.entries(s().world?.locations||{}).map(([id,loc])=>record(npcName(id),loc)).join('')+'<h3>Chronologia</h3>'+form('timeline.add','<label>Materiał'+evidenceSelect()+'</label><label>Minuta zdarzenia<input type="number" min="0" name="at" required></label><label>Opis<textarea name="text" maxlength="500" required></textarea></label>','Dodaj zdarzenie')+[...s().timeline].sort((a,b)=>a.at-b.at).map(t=>record('Minuta '+t.at,t.text+' · '+evidenceName(t.source))).join('')+'</details>';}
function pins(){return '<h2>Tablica śledcza</h2>'+s().pins.map(p=>{const c=s().captures.find(x=>x.id===p.source);return record(p.kind==='evidence'?evidenceName(p.source):'Kopia · '+p.source,c?.text||'Pozycja: '+p.x+', '+p.y,btn('pin.move',p.id,'Zmień położenie'));}).join('')+'<h3>Hipotezy</h3>'+form('hypothesis.create','<label>Tytuł<input name="title" maxlength="150" required></label><label>Treść<textarea name="text" required></textarea></label>'+checks('evidence'),'Dodaj hipotezę')+(s().world?.hypotheses||[]).map(h=>record(h.title,h.text+' · '+h.status,btn('hypothesis.update',h.id,'Zaktualizuj'))).join('');}
function board(){const chosen=s().notes.find(n=>n.id===selectedNote);noteEditVersion=chosen?.version??null;return '<h2>Notatnik</h2>'+form(chosen?'note.edit':'note.create','<label>Notatka<textarea id="note" name="text" maxlength="4000" required>'+esc(chosen?.text||'')+'</textarea></label>'+(chosen?'':'<label>Widoczność<select name="visibility"><option value="private">Prywatna</option><option value="team">Wspólna</option></select></label>'),chosen?'Zapisz zmiany':'Zapisz notatkę')+(chosen?'<button id="new-note">Nowa notatka</button>':'')+s().notes.map(n=>record(n.visibility==='private'?'Prywatna':'Wspólna',n.text,btn('note.select',n.id,'Edytuj')+(n.visibility==='private'&&n.owner===engine.session.playerId?btn('note.share',n.id,'Udostępnij'):''))).join('');}
function report(){if(s().report)return '<h2>Raport złożony</h2><p>'+esc(({supported:'Wniosek poparty materiałem',insufficient:'Niewystarczający materiał',unsupported:'Wniosek niepotwierdzony',team_removed:'Zespół odsunięty'}[s().report.outcome]||s().report.outcome))+'</p>'+Object.entries(s().report.sections||{}).map(([k,v])=>record(({motivation:'Motyw',chronology:'Chronologia',alternatives:'Weryfikacja alternatyw'}[k]||k),v.supported?'Materiał wystarczający':'Materiał niewystarczający')).join('')+'<p class="small">Ocena dotyczy powiązanych materiałów, nie analizy semantycznej uzasadnienia.</p>';return '<h2>Raport końcowy</h2>'+form('report.submit','<label>Osoba odpowiedzialna'+npcSelect()+'</label><label>Uzasadnienie<textarea name="reason" required></textarea></label><h3>Materiały</h3>'+checks('evidence')+[['motivation','Motyw'],['chronology','Chronologia'],['alternatives','Alternatywne hipotezy']].map(([k,n])=>'<h3>'+n+'</h3><textarea name="'+k+'" required></textarea>'+checks(k+'Evidence')).join(''),'Złóż raport');}
const tools={docs,camera,web,map,pins,board,report};
function render(preserve=false){
 if(!s()){title();return;}
 const previous=preserve?document.querySelector('.surface'):null;
 const scroll=previous?.scrollTop||0,opened=previous?[...previous.querySelectorAll('details')].map(d=>d.open):[];
 destroyMap();saveView();dirty=false;
 app.innerHTML=header()+(tab==='desk'?desk():sceneHTML(tab,'<div class="integrated-tools">'+tools[tab]()+'</div>'));
 if(preserve){const surface=document.querySelector('.surface');if(surface){[...surface.querySelectorAll('details')].forEach((d,i)=>{if(i<opened.length)d.open=opened[i];});surface.scrollTop=scroll;}}
 if(tab==='camera')drawCamera(0);
 if(tab==='map')mountMap({state:s(),session:engine.session,command:async(type,fields)=>await act(type,fields,false)?s():null,onDirty:v=>{dirty=v;}});
 if(notice)status(notice);
}
let navigating=false;
async function go(tool,trigger){if(navigating||!s()||(!tools[tool]&&tool!=='desk'))return;notice='';if(tool===tab)return;if(dirty&&!document.querySelector('#note')&&!confirm('Porzucić niezapisane zmiany?'))return;
 navigating=true;
 try{try{await engine.refresh();if(tool==='web'&&searchResult)searchResult=await engine.search(searchText,{offset:searchOffset,limit:20});}catch{notice='Offline — ostatni dostępny stan.';}
 await nav.transition(tool,trigger,()=>{tab=tool;render();});}finally{navigating=false;}
}
function drawCamera(t){const c=document.querySelector('#cam-demo');if(!c)return;const x=c.getContext('2d');x.fillStyle='#414945';x.fillRect(0,0,640,360);x.fillStyle='#252e2b';x.fillRect(0,0,640,80);x.fillRect(25,90,160,200);x.fillRect(460,95,160,190);x.fillStyle='#777d71';x.fillRect(205,240,240,65);x.fillStyle='#a8b8b2';x.font='18px monospace';x.fillText('REKONSTRUKCJA SZKOLENIOWA',15,30);x.fillText('T+'+t.toFixed(1),15,345);}
async function start(mode){
 if(busy)return;busy=true;status('Uruchamianie sesji…');
 try{if(!caseId)caseId=(await engine.request('GET','/api/v1/case',undefined,null)).id;
 if(mode==='resume'){const saved=stored();groupMode=!!saved.groupMode;await engine.attach(saved);}else {groupMode=mode==='coop';await engine.create(caseId);}
 persist();tab='desk';notice='';render();if(mode!=='resume'&&s().paused)await act('clock.resume',{},false);
 }catch(e){status('Nie udało się uruchomić sesji: '+e.message,true);}finally{busy=false;}
}
async function join(raw){
 const value=raw.includes('#join=')?raw.split('#join=').pop():raw.replace(/^#join=/,'');
 const [room,invite]=value.trim().split('.');
 if(!/^[a-f0-9]{64}$/.test(room)||!/^[a-f0-9]{64}$/.test(invite)){status('Nieprawidłowe zaproszenie.',true);return;}
 try{await engine.join(room,invite);groupMode=true;persist();history.replaceState(null,'',location.pathname);tab='desk';notice='';render();}catch(e){status('Dołączenie nie powiodło się: '+e.message,true);}
}
const errors={version_conflict:'Materiał zmienił się na innym urządzeniu. Odśwież i spróbuj ponownie.',not_authorized:'Brak wymaganej zgody lub uprawnienia.',review_pending:'Najpierw zakończ otwartą kontrolę.',restricted:'Uprawnienia są czasowo ograniczone.',not_found:'Materiał nie jest już dostępny.',invalid_report:'Raport jest niekompletny.',case_closed:'Sprawa została zakończona.'};
let pendingWrites=0;
async function act(type,fields={},rerender=true){pendingWrites++;try{await engine.command(type,fields);notice='Zapisano.';if(rerender)render(true);else{const e=document.querySelector('#session-info');if(e)e.textContent=sessionInfo();}return true;}catch(e){status(errors[e.code]||('Nie udało się wykonać: '+e.message),true);return false;}finally{pendingWrites--;}}
async function search(offset=0){try{searchResult=await engine.search(searchText,{offset,limit:20});searchOffset=offset;render(true);}catch(e){status('Wyszukiwanie nie powiodło się.',true);}}
function value(fd,k){return String(fd.get(k)||'');}
app.addEventListener('input',e=>{if(s()&&e.target.closest('form')&&!e.target.closest('#join-form'))dirty=true;});
app.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,fd=new FormData(f),v=k=>value(fd,k),all=k=>fd.getAll(k);
 if(f.id==='join-form'){await join(v('invite'));return;}
 const type=f.dataset.form;if(!type)return;
 const key=uid(),text=v('text'),npc=v('npc');let fields;
 switch(type){
 case 'search':searchText=v('q');await search();return;
 case 'note.create':fields={key,text,visibility:v('visibility')};break;
 case 'note.edit':{const n=s().notes.find(x=>x.id===selectedNote);if(!n)return;fields={key:n.id,text,version:noteEditVersion};break;}
 case 'npc.ask':fields={npc,question:v('question')};break;
 case 'npc.confront':fields={npc,evidence:v('evidence')};break;
 case 'procedure.submit':fields={key,kind:v('kind'),target:npc,reason:v('reason'),evidence:all('evidence')};break;
 case 'timeline.add':fields={key,source:v('evidence'),at:Number(v('at')),text};break;
 case 'hypothesis.create':fields={key,title:v('title'),text,evidence:all('evidence')};break;
 case 'report.submit':if(!confirm('Złożyć raport i zakończyć śledztwo?'))return;fields={responsible:npc,reason:v('reason'),evidence:all('evidence')};for(const k of ['motivation','chronology','alternatives'])fields[k]={text:v(k),evidence:all(k+'Evidence')};break;
 default:return;
 }
 await act(type,fields);
});
app.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.topic){const f=document.querySelector('[data-form="npc.ask"]');f.elements.npc.value=b.dataset.topicNpc;f.elements.question.value=b.dataset.topic;dirty=true;return;}
 if(b.dataset.go||b.dataset.access){go(b.dataset.go||b.dataset.access,b);return;}
 if(b.id==='start-solo'||b.id==='start-coop'){await start(b.id==='start-coop'?'coop':'solo');return;}
 if(b.id==='resume'){await start('resume');return;}
 if(b.id==='show-join'){document.querySelector('#join-form').hidden=false;return;}
 if(!s())return;
 switch(b.id){
 case 'office-guides':guides=!guides;document.querySelector('#office-scene').classList.toggle('guides',guides);b.textContent=guides?'Ukryj oznaczenia':'Pokaż oznaczenia';b.setAttribute('aria-pressed',String(guides));return;
 case 'clock':await act(s().paused?'clock.resume':'clock.pause',{},false);b.textContent=s().paused?'Wznów czas':'Pauza';return;
 case 'refresh-view':if(dirty&&!confirm('Odświeżyć i porzucić niezapisane zmiany?'))return;try{await engine.refresh();if(tab==='web'&&searchResult)await search(searchOffset);else render(true);}catch(e){status('Brak połączenia.',true);}return;
 case 'leave':if(dirty&&!confirm('Porzucić niezapisane zmiany?'))return;persist();engine.clear();tab='desk';notice='';title();return;
 case 'copy-invite':try{await navigator.clipboard.writeText(link());status('Skopiowano zaproszenie.');}catch{document.querySelector('#invite-url').select();status('Skopiuj zaznaczony link.');}return;
 case 'search-prev':await search(Math.max(0,searchOffset-20));return;
 case 'search-next':await search(searchOffset+20);return;
 case 'new-note':if(dirty&&!confirm('Porzucić zmiany?'))return;selectedNote=null;render();return;
 case 'cam-play':cancelAnimationFrame(monitoringFrame);{const t=performance.now();const tick=now=>{drawCamera(Math.min(3,(now-t)/1000));if(now-t<3000&&tab==='camera')monitoringFrame=requestAnimationFrame(tick);};monitoringFrame=requestAnimationFrame(tick);}return;
 case 'cam-stop':cancelAnimationFrame(monitoringFrame);return;
 }
 const a=b.dataset.action,key=b.dataset.key;if(!a)return;
 if(dirty&&a!=='note.select'&&!confirm('Porzucić niezapisane zmiany w formularzu?'))return;
 switch(a){
 case 'evidence.open':{const item=s().evidence.find(x=>x.id===key);if(!item?.hasAttachment)break;try{const response=await fetch('/api/v1/rooms/'+encodeURIComponent(engine.session.roomId)+'/evidence/'+encodeURIComponent(key)+'/attachment',{headers:{Authorization:'Bearer '+engine.session.token},cache:'no-store'});if(!response.ok)throw Error();const url=URL.createObjectURL(await response.blob()),dialog=document.createElement('dialog');dialog.className='evidence-viewer';dialog.innerHTML='<header><strong>'+esc(item.title)+'</strong><button type="button">Zamknij</button></header><img alt="Dokument z akt" src="'+url+'">';document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{URL.revokeObjectURL(url);dialog.remove();},{once:true});dialog.showModal();}catch{status('Nie udało się otworzyć dokumentu.',true);}break;}
 case 'pin.evidence':case 'pin.capture':await act('pin.add',{key:uid(),kind:a.split('.')[1],source:key});break;
 case 'pin.move':{const p=s().pins.find(x=>x.id===key),x=prompt('Pozycja X',p.x),y=prompt('Pozycja Y',p.y);if(x!==null&&y!==null)await act(a,{key,version:p.version,x:Number(x),y:Number(y)});break;}
 case 'capture.post':await act(a,{key:uid(),source:key});break;
 case 'capture.share':case 'evidence.follow_up':case 'procedure.execute':case 'procedure.release':await act(a,{key});break;
 case 'note.select':if(dirty&&!confirm('Porzucić zmiany?'))return;selectedNote=key;render();break;
 case 'note.share':{const n=s().notes.find(x=>x.id===key);await act(a,{key,version:n.version});break;}
 case 'download':{const c=s().captures.find(x=>x.id===key);const url=URL.createObjectURL(await capturePNG(c));const a=document.createElement('a');a.href=url;a.download='material-'+key+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;}
 case 'hypothesis.update':{const h=s().world.hypotheses.find(x=>x.id===key),text=prompt('Treść hipotezy',h.text),state=prompt('Status: open / supported / rejected',h.status);if(text&&state)await act(a,{key,text,status:state,evidence:h.evidence,version:h.version});break;}
 case 'reconsider':{const r=s().procedure.requests[key],extra=s().evidence.filter(x=>!r.evidence.includes(x.id));if(!extra.length){status('Nie ma nowych materiałów.',true);break;}const ids=prompt('Wpisz identyfikatory nowych materiałów, oddzielone przecinkiem:\n'+extra.map(x=>x.id+' — '+x.title).join('\n'));const reason=ids&&prompt('Uzasadnienie ponownego wniosku');if(reason)await act('procedure.reconsider',{key,reason,evidence:ids.split(',').map(x=>x.trim())});break;}
 case 'override':{if(!confirm('W grze jest to świadome naruszenie procedury. Może doprowadzić do kontroli i sankcji. Kontynuować?'))break;const reason=prompt('Uzasadnienie decyzji');if(reason)await act('procedure.override',{key,reason,confirm:true});break;}
 case 'respond':case 'appeal':{const reason=prompt('Treść wyjaśnień / odwołania');if(reason)await act(a==='respond'?'procedure.respond':'procedure.appeal_review',{key,reason});break;}
 }
});
setInterval(async()=>{if(!s()||polling||document.hidden||navigating||busy||pendingWrites)return;polling=true;try{await engine.refresh();const i=document.querySelector('#session-info');if(i)i.textContent=sessionInfo();const stale=s().revision!==displayedRevision;
 if(tab==='map'&&stale){updateMap(s());displayedRevision=s().revision;return;}
 if(tab==='desk'&&stale){displayedRevision=s().revision;return;}
 // Do not replace active forms, in-flight zooms, or a playing CCTV canvas.
 if(stale&&!dirty&&tab!=='camera'&&!navigating&&!document.querySelector('.office-flight')&&!document.activeElement?.closest('form')&&!document.activeElement?.closest('button')){
  if(tab==='web'&&searchResult)searchResult=await engine.search(searchText,{offset:searchOffset,limit:20});
  if(!dirty&&!navigating&&!pendingWrites)render(true);
 }
}catch(e){if(e.status===403){status('Dostęp do sesji został cofnięty. Pozostali śledczy mogą kontynuować.',true);}else status('Brak połączenia. Spróbuj odświeżyć.',true);}finally{polling=false;}},2500);
function showInvite(){if(!location.hash.startsWith('#join='))return;const form=document.querySelector('#join-form');if(!form)return;form.hidden=false;form.querySelector('input').value=location.hash;}
window.addEventListener('hashchange',showInvite);title();showInvite();
// Keep the previous form state when the shared office navigation asks for confirmation.
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
