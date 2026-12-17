// Presentation of discovered places only. No campaign files in this client.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sets={b:['baltic',3],r:['rooms',2],i:['interiors',3],l:['life',4],p:['faces',4],y:['yards',2],f:['frames',2]};
export function photo(key,cls=''){
 if(!/^[brilpyf]\d{1,2}$/.test(key))return '';
 const [name,n]=sets[key[0]],v=Number(key.slice(1));
 return '<span class="shot '+cls+'" style="--art:var(--'+name+');--tiles:'+n+';--sx:'+v%n*100/(n-1)+'%;--sy:'+Math.floor(v/n)*100/(n-1)+'%" aria-hidden="true"></span>';
}
const action=(type,key,label)=>'<button type="button" data-city="'+type+'" data-id="'+esc(key)+'">'+esc(label)+'</button>';
const scenePhoto=(a,room,cls)=>{
 if(a?.photoReady)return '<span class="location-specific '+cls+'" data-location-photo="'+esc(a.id)+'" data-view="'+(room?'inside':'outside')+'"></span>';
 const mall=/galeri[aeęi]|centrum handlowe|shopping|mall/i.test((a?.name||'')+' '+(a?.tag||''));
 if(mall||a?.ambient)return '<div class="scene-unavailable '+cls+'"><span>'+esc(a?.name||'Lokalizacja')+'</span><small>'+esc(mall?'Centrum handlowe':'Widok miejsca')+' · brak dopasowanej fotografii</small></div>';
 return photo(room?a.inside:a.outside,cls);
};
const jump=(id,label)=>'<button type="button" data-go="'+id+'">'+esc(label)+'</button>';
const fold=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const spaces={base:['Pokój zespołu','desk'],monitor:['Stanowisko operatora','monitor'],archive:['Czytelnia','archive'],lab:['Stół porównawczy','lab'],court:['Sala posiedzeń','law'],prosecution:['Gabinet dyżurnego','law'],custody:['Sala widzeń','camera']};
const time=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round((h%1)*60)).padStart(2,'0');
const gameClock=(epoch,minute)=>new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(epoch+minute*60000);
let sound,hum,enabled=false;
function play(place,alert=false){
 if(!enabled)return;
 try{
  sound??=new AudioContext();sound.resume();const now=sound.currentTime;
  const gain=sound.createGain();gain.connect(sound.destination);
  if(alert){
   const tone=sound.createOscillator();tone.frequency.value=620;tone.frequency.setValueAtTime(930,now+.11);
   gain.gain.setValueAtTime(.035,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.36);tone.connect(gain);tone.start();tone.stop(now+.4);return;
  }
  hum?.stop();
  const waves=place?.tag==='Wybrzeże',samples=sound.createBuffer(1,sound.sampleRate*8,sound.sampleRate),d=samples.getChannelData(0);
  let prev=0;
  for(let i=0;i<d.length;i++){
   const a=i/d.length*Math.PI*2;
   prev=(prev+.025*(2*Math.random()-1))/1.022;
   d[i]=prev*(.42+.2*Math.sin(a*2)+.18*Math.cos(a*3))+(waves?0:.007*Math.sin(a*400));
  }
  hum=sound.createBufferSource();hum.buffer=samples;hum.loop=true;
  const low=sound.createBiquadFilter();low.frequency.value=waves?3600:place?.space==='street'?1100:350;
  hum.connect(low);low.connect(gain);gain.gain.value=.18;hum.start();
 }catch{enabled=false;}
}
export function createCity({app,s,engine,act,go,render,tab,tools,stamp,legal,compare,record,form,btn,evidenceName,profileName,invite}){
 const city=()=>s().city;
 const current=()=>({...city().places.find(a=>a.id===city().here),items:city().items,description:city().description,inside:city().inside});
 const placeName=id=>city().places.find(a=>a.id===id)?.name||'';
 const endpoint=op=>engine.route('city/'+op);
 const api=op=>engine.request('GET',endpoint(op));
 let active='',clipId='',frame=0,person='',timer,roomId='',loaded={},traveling=false,previous='',lastNotice='',key='',unread=0,noticeUntil=0,routeQuote=null,quoteSeq=0;
 function clear(){
  for(const [name,url] of Object.entries(loaded)){
   if(url)URL.revokeObjectURL(url);
   app.style.removeProperty('--'+name);
  }
  loaded={};roomId='';person=clipId=lastNotice=previous=key=active='';frame=unread=noticeUntil=0;routeQuote=null;quoteSeq++;
  clearInterval(timer);hum?.stop();hum=null;
 }
 async function load(name){
  if(name in loaded)return;
  const session=engine.session;loaded[name]=null;
  try{
   const res=await fetch(endpoint(name),{headers:{Authorization:'Bearer '+session.token},cache:'no-store'});
   if(session!==engine.session)return;
   if(!res.ok)throw Error();
   const blob=await res.blob();if(session!==engine.session)return;
   const url=loaded[name]=URL.createObjectURL(blob);
   app.style.setProperty('--'+name,'url("'+url+'")');
  }catch{if(session===engine.session){delete loaded[name];const el=document.querySelector('#status');if(el)el.textContent='Nie wczytano fotografii. Odśwież widok.';}}
 }
 const notices=()=>[
  ...(s().worldNotices||[]).map(x=>[x.minute,x.text]),
  ...s().posts.filter(x=>x.at>0).map(x=>[x.at,profileName(x.author)+' · nowa publikacja']),
  ...s().evidence.map(x=>[city().acquired[x.id]?.at||0,'Akta · '+x.title]).filter(x=>x[0]>0),
  ...(s().procedure?.notices||[]).map(x=>[x.at,'Sekretariat · '+({approved:'zgoda',denied:'odmowa'}[x.state]||'zmiana stanu czynności')])
 ].sort((a,b)=>b[0]-a[0]);
 function notify(){
  const rows=notices(),next=JSON.stringify(rows[0]||[]);
  if(previous&&next!==previous){unread++;lastNotice=rows[0]?.[1]||'';noticeUntil=Date.now()+7000;play(null,true);}
  previous=next;
  const b=document.querySelector('[data-city="messages"]');if(b)b.textContent='Telefon'+(unread?' • '+unread:'');
  const box=document.querySelector('#incoming');if(box){box.hidden=!(unread&&Date.now()<noticeUntil);if(!box.hidden){box.querySelector('span').textContent=lastNotice;const until=noticeUntil;setTimeout(()=>{if(noticeUntil===until&&box.isConnected)box.hidden=true;},Math.max(0,until-Date.now()));}}
  const clock=document.querySelector('#game-time');if(clock)clock.textContent=gameClock(s().world.epoch,s().minute);
 }
 function header(){
  const loc=current();
  return '<header class="city-bar"><div class="hud-location"><strong>'+esc(loc.name)+'</strong><span id="session-info">'+esc(stamp(s().minute))+'</span></div><div class="hud-clock"><time id="game-time">'+esc(gameClock(s().world.epoch,s().minute))+'</time><small>CZAS ŚWIATA</small></div><nav>'+
   jump('map','Mapa')+jump('site','Na miejscu')+jump('docs','Akta')+jump('web','Fala')+jump('board','Notatki')+(loc.space==='base'&&loc.available?jump('pins','Tablica'):'')+
   action('messages','','Telefon')+action('sound','',enabled?'Dźwięk ✓':'Dźwięk')+
   (s().host&&!s().finished?'<button id="clock">'+(s().paused?'Wznów czas':'Pauza')+'</button>':'')+
   '<button id="refresh-view">Odśwież</button><button id="leave">Menu</button></nav></header><aside id="incoming" role="status" aria-live="polite" hidden><button data-city="messages" data-id=""><b>Telefon · nowa wiadomość</b><span></span></button></aside>';
 }
 const wait=()=>'<div class="wait">'+[1,5,30,60,...(s().host?[240]:[])].map(m=>action('wait',m,'+'+m+' min')).join('')+'</div>';
 function map(){
  return '<section class="world-grid"><aside class="guide"><div class="eyebrow">TRÓJMIASTO / '+s().players.filter(p=>!p.removed).length+' W ZESPOLE</div><h1>Plan miasta</h1>'+
   '<details><summary>Odprawa • '+esc(s().case.title)+'</summary><p class="dispatch">'+esc(s().case.briefing)+'</p></details>'+
   '<input id="city-find" type="search" aria-label="Adres lub miejsce" placeholder="Ulica, adres, miejsce…">'+
   '<select id="layer" aria-label="Warstwa"><option value="">Wszystkie miejsca</option><option value="@">Kamery archiwum</option><option value="live">Gdynia • TRISTAR</option>'+
   [...new Set(city().places.map(a=>a.tag))].sort().map(k=>'<option>'+esc(k)+'</option>').join('')+'</select>'+
   '<details><summary>Adres spoza katalogu</summary><p>Zapytanie o ulicę i numer trafi do GUGiK. Nie wpisuj danych sprawy.</p><select id="town"><option>Gdańsk</option><option>Sopot</option><option>Gdynia</option><option>Rumia</option><option>Reda</option><option>Kowale</option><option>Kosakowo</option><option>Pruszcz Gdański</option></select><input id="street" placeholder="Ulica i numer">'+action('geocode','','Szukaj w GUGiK')+'<div id="geo-results"></div></details>'+
   '<div id="public-view"></div><div id="destination"></div><div id="waypoints"></div></aside><div class="world-map">'+tools.map()+'<small class="catalog-credit">Katalog archiwalny: <a href="https://ckan.multimediagdansk.pl/dataset/tristar" target="_blank" rel="noopener noreferrer">ZTM Gdańsk (CC BY)</a> · <a href="https://mkuran.pl/gtfs/" target="_blank" rel="noopener noreferrer">MZK Wejherowo (GTFS, CC0)</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap (ODbL)</a>. Przystanki nie oznaczają aktualnego rozkładu; punkty dzielnic są orientacyjne.</small></div></section>';
 }
 let liveMap,refreshPlaces,requestRoute;
 function mountMap(map){
  liveMap=map;
  const L=globalThis.L,group=L.layerGroup().addTo(map),route=L.layerGroup().addTo(map),traffic=L.layerGroup().addTo(map);
  const input=document.querySelector('#city-find'),layer=document.querySelector('#layer');
  const choose=(id,focus=true)=>{
   const a=city().places.find(x=>x.id===id);if(!a)return;const changed=active!==id||(routeQuote&&routeQuote.from!==city().here);active=id;route.clearLayers();if(changed){routeQuote=null;quoteSeq++;}
   if(focus)map.flyTo([a.lat,a.lng],Math.max(map.getZoom(),15),{duration:.42});
   if(a.travel){const points=routeQuote?.geometry||[[current().lat,current().lng],[a.lat,a.lng]];L.polyline(points,{color:'#105c88',dashArray:routeQuote?.geometry?null:'3 9',weight:4,interactive:false}).addTo(route);}
   if(routeQuote?.source==='osrm'&&routeQuote.seconds){routeQuote.minutes=Math.max(3,Math.ceil(3+routeQuote.seconds/60*a.trip.factor));}
   document.querySelector('#destination').innerHTML=scenePhoto(a,false,'preview')+'<small>'+esc(a.city)+' · '+(a.available?'czynne':'zamknięte')+' · '+time(a.open)+'–'+time(a.close)+'</small><h3>'+esc(a.name)+'</h3><div>'+esc(a.address)+'</div>'+
    (a.travel?'<div id="travel-details"><b>'+((routeQuote?.minutes)||a.travel)+' min · '+((routeQuote?.km)??a.trip?.km??'—')+' km</b><small>'+esc(routeQuote?.source==='osrm'?'OSRM · © OpenStreetMap · ruch symulowany':'Szacunek · ruch symulowany')+' · przyjazd '+esc(gameClock(s().world.epoch,s().minute+((routeQuote?.minutes)||a.travel)))+'</small></div>'+action('travel',id,'Jedź · '+((routeQuote?.minutes)||a.travel)+' min')+action('route',id,'Wyznacz trasę drogową')+'<small>OSRM otrzyma współrzędne wybranych miejsc gry.</small>':jump('site','Rozejrzyj się'))+
    (city().clips.some(x=>x.place===a.id)?'<small>Kamera • '+(current().space==='monitor'?action('clip',a.id,'Pokaż zapis'):'archiwum w centrali')+'</small>':'');
   loadLocationPhotos();
  };
  function draw(){
   group.clearLayers();
   const words=fold(input.value).trim().split(/\s+/);
   const spots=city().places.filter(a=>(!layer.value||layer.value===a.tag||layer.value==='@'&&city().clips.some(x=>x.place===a.id))&&words.every(w=>fold([a.name,a.city,a.address,a.tag].join(' ')).includes(w)));
   document.querySelector('#waypoints').innerHTML='<small>'+spots.length+' miejsc'+(spots.length>70?' · zawęź wyszukiwanie, aby zobaczyć więcej':'')+'</small>'+(spots.slice(0,70).map(a=>action('choose',a.id,a.city+'  /  '+a.name)).join('')||'<p>Brak w katalogu miejsc.</p>');
   for(const a of spots.some(x=>x.id===city().here)?spots:[...spots,current()]){
    const mine=a.id===city().here,players=city().positions.filter(x=>x.place===a.id).length;
    if(a.ambient&&!mine&&!players&&map.getZoom()<14){L.circleMarker([a.lat,a.lng],{radius:4,color:'#fff',weight:1,fillColor:'#265c69',fillOpacity:.9}).addTo(group).bindTooltip(esc(a.name)).on('click',()=>choose(a.id));continue;}
    const mark=mine?'●':layer.value==='@'?'◉':players?String(players):a.tag[0];
    const icon=L.divIcon({className:'place-pin'+(mine?' mine':players?' team':''),html:'<span>'+esc(mark)+'</span>',iconSize:[28,28],iconAnchor:[14,24]});
    L.marker([a.lat,a.lng],{icon,title:a.name,zIndexOffset:mine?550:20,riseOnHover:true}).addTo(group)
     .bindTooltip(esc(a.name)+(players?' · zespół '+players:''),{direction:'top',offset:[0,-22]}).on('click',()=>choose(a.id));
   }
  }
  input.oninput=draw;map.on('zoomend',draw);
  const panel=document.querySelector('#public-view');
  layer.onchange=async()=>{
   draw();traffic.clearLayers();panel.replaceChildren();
   if(layer.value!=='live')return;
   panel.textContent='Pobieranie kamer…';
   try{
    const list=await api('cameras');
    if(!panel.isConnected||layer.value!=='live')return;
    panel.textContent='TRISTAR • '+list.length+' kamer. Wybierz na mapie.';
    if(list.length)map.fitBounds(list.map(x=>[x.lat,x.lng]),{padding:[25,25]});
    for(const x of list){
     const icon=L.divIcon({className:'place-pin team',html:'<span>◉</span>',iconSize:[26,26]});
     L.marker([x.lat,x.lng],{icon,title:x.name}).addTo(traffic).bindTooltip(esc(x.name)).on('click',async()=>{
      panel.dataset.id=x.id;panel.textContent=x.name+'…';
      try{
       const [shot]=await api('image?id='+x.id);
       if(panel.dataset.id!==String(x.id)||layer.value!=='live')return;
       panel.innerHTML='<b>'+esc(x.name)+'</b><br>'+(shot?'<img referrerpolicy="no-referrer" alt="TRISTAR" src="'+esc(shot.image)+'"><small>'+esc(shot.date)+'</small>':'Brak obrazu u operatora.');
      }catch{panel.textContent='Brak połączenia z operatorem.';}
     });
    }
   }catch{panel.textContent='Katalog operatora niedostępny.';}
  };
  document.querySelector('#waypoints').onclick=e=>{const b=e.target.closest('button');if(b)choose(b.dataset.id);};
  requestRoute=async id=>{const seq=++quoteSeq,from=city().here;const el=document.querySelector('#travel-details');if(el)el.textContent='Wyznaczanie trasy…';try{const q=await api('route?place='+encodeURIComponent(id));if(seq!==quoteSeq||from!==city().here||id!==active)return;routeQuote=q;choose(id,false);}catch{if(seq===quoteSeq&&id===active)choose(id,false);}};
  refreshPlaces=()=>{draw();choose(city().places.some(a=>a.id===active)?active:city().here,false);};
  refreshPlaces();
 }
 function stage(room){
  const a=current(),target=spaces[a.space],h=city().hour;
  const people=s().npcs.filter(n=>city().people[n.id].local&&city().people[n.id].allowed);
  const residents=city().residents||[];
  const last=[...city().findings].reverse().find(x=>x.place===a.id);
  const hotspots=room&&a.available?a.items.map(i=>'<button class="hot" data-city="inspect" data-id="'+esc(i.id)+'" style="left:'+Number(i.x)+'%;top:'+Number(i.y)+'%">'+esc(i.label)+'</button>').join(''):'';
  return '<section class="visit '+(h<6||h>=20?'night':h<8||h>=17?'dusk':'day')+'"><div class="perspective">'+scenePhoto(a,room,'panorama')+hotspots+
  (!room&&a.available?'<button class="hot door" data-go="room">Wejdź</button>':'')+'</div><aside><small>'+esc(a.city+' • '+a.address)+'</small><h1>'+esc(a.name)+'</h1><p>'+esc(a.description)+'</p>'+(a.ambient?'<small>Widok poglądowy miejsca · godziny symulowane</small>':'')+'<p>'+time(a.open)+'–'+time(a.close)+' · '+(a.available?'czynne':'zamknięte')+'</p>'+
  (room&&a.available?(target?jump(...target.slice().reverse()):'')+(a.space==='base'?jump('camera','Pokój przesłuchań')+jump('pins','Tablica śledcza')+jump('report','Raport końcowy'):'')+
  people.map(n=>action('talk',n.id,n.name)).join('')+residents.map(r=>'<details class="local-resident"><summary>'+esc(r.name)+'</summary><small>'+esc(r.interest)+'</small>'+action('chat',r.id+'|intro','Przywitaj się')+action('chat',r.id+'|area','Zapytaj o okolicę')+action('chat',r.id+'|observe','Zapytaj o obserwacje')+'</details>').join('')+(last?record(last.label,last.text):'')+jump('site','Wyjdź'):
  a.available?jump('room','Wejdź do środka'):'')+wait()+'<small>Godziny otwarcia</small></aside></section>';
 }
 function interview(){
  const list=s().npcs.filter(x=>city().people[x.id].allowed);
  const n=list.find(x=>x.id===person)||list[0];person=n?.id||'';
  const recent=s().conversations.filter(x=>x.npc===person).reverse();
  return '<section class="conversation"><aside>'+photo(current().space==='custody'?'i2':current().space==='base'?'r0':current().inside,'setting')+
   '<div class="contacts">'+list.map(x=>action('talk',x.id,x.name)).join('')+'</div></aside><article>'+(n?
   '<div class="witness">'+photo(city().people[n.id].face,'portrait')+'<div><small>'+esc(city().people[n.id].context||'Rozmówca')+'</small><h2>'+esc(n.name)+'</h2>'+esc(recent[0]?.tone||'Początek rozmowy')+'</div></div>'+
   '<div class="dialogue-log" aria-live="polite">'+[...recent].reverse().map(x=>'<div class="speech player"><small>Ty</small><p>'+esc(x.question)+'</p></div><div class="speech npc"><small>'+esc(n.name)+'</small><p>'+esc(x.answer)+'</p></div>').join('')+'</div>'+
   form('npc.ask','<input type="hidden" name="npc" value="'+esc(person)+'">'+
   '<h3>Rozpoczęcie rozmowy</h3><div class="prompts">'+(n.dialogue?.opening||[]).map(o=>'<button type="button" data-topic-npc="'+esc(n.id)+'" data-topic="'+esc(o.question)+'">'+(o.asked?'✓ ':'')+esc(o.question)+'</button>').join('')+'</div>'+
   (n.dialogue?.ready?'<h3>Dopytaj</h3><div class="prompts">'+n.topics.map(t=>'<button type="button" data-topic-npc="'+esc(n.id)+'" data-topic="'+esc(t)+'">'+(n.dialogue.asked.includes(t)?'✓ ':'')+esc(t)+'</button>').join('')+'</div>':'<small>Zacznij od poznania rozmówcy. Szczegółowe tematy pojawią się w toku rozmowy.</small>')+
   '<textarea name="question" required maxlength="1000" placeholder="Zadaj własne pytanie"></textarea>','Zapytaj')+
   '<details><summary>Konfrontacja z materiałem</summary>'+form('npc.confront','<input type="hidden" name="npc" value="'+esc(person)+'"><select name="evidence">'+s().evidence.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title)+'</option>').join('')+'</select>','Przedstaw materiał')+'</details>'+
   '<div class="assessment"><small>Twoja ocena · prywatna notatka, nie werdykt silnika</small>'+['Wrócić do rozmowy','Zeznania do weryfikacji','Na razie brak tropu'].map(t=>action('assess',n.id+'|'+t,t)).join('')+'</div>':'<h2>Nikt nie czeka na rozmowę</h2>')+'</article></section>';
 }
 function timeline(){
  const clips=city().clips.filter(c=>c.frames.length);
  const selected=clips.find(c=>c.id===clipId)||clips[0];
  if(!selected)return '<p>Archiwum niedostępne.</p>';
  clipId=selected.id;frame=Math.min(frame,selected.frames.length-1);
  const f=selected.frames[frame];
  return '<section class="console"><div><small>MONITORING / ARCHIWUM FABULARNE</small><h2>'+esc(selected.name)+'</h2>'+
   '<div id="footage">'+photo(f.photo,'frame')+'<time>'+esc(selected.date+' '+f.time)+'</time></div>'+
   '<input type="range" min="0" max="'+(selected.frames.length-1)+'" value="'+frame+'" aria-label="Klatka" id="scrub">'+
   '<div class="row">'+(selected.frames.length>1?action('play','','Odtwórz')+action('pause','','Pauza'):'')+action('frame','','Zabezpiecz w aktach')+'</div>'+
   '<p>'+(selected.frames.length===1?'Pojedyncze ujęcie':'Rejestracja poklatkowa · odstępy wynikają z czasu rejestracji.')+'</p></div>'+
   '<aside><h3>Wybór źródła</h3>'+clips.map(c=>action('clip',c.place,c.name)).join('')+jump('map','Wybierz na mapie')+
   '<label>Data<input id="clip-date" type="date" value="'+selected.date+'"></label><label>Godzina<input id="clip-time" type="time" step="1" value="'+f.time+'"></label>'+action('seek','','Znajdź ujęcie')+
   '<h3>Miasto • poza sprawą</h3>'+action('live','','Gdynia · TRISTAR')+'<div id="live"></div>'+
   [['Gdańsk','https://www.gdansk.pl/tv/kamery'],['TASK','https://task.gda.pl/pl/multimedia/kamery'],['Trójmiasto','https://www.trojmiasto.pl/kamery/'],['Sopot • geoportal','https://sopot.mojgeoportal.pl/']].map(([n,u])=>'<a target="_blank" rel="noopener noreferrer" href="'+u+'">'+n+' ↗</a>').join('')+'</aside></section>';
 }
 function showFrame(i){
  const c=city().clips.find(x=>x.id===clipId),f=c?.frames[i];if(!f||!document.querySelector('#footage'))return;
  frame=i;document.querySelector('#scrub').value=i;document.querySelector('#clip-time').value=f.time;
  document.querySelector('#footage').innerHTML=photo(f.photo,'frame')+'<time>'+esc(c.date+' '+f.time)+'</time>';
 }
 function docs(){
  const kinds=[...new Set(s().evidence.map(e=>e.kind).filter(Boolean))].sort();
  return '<h1>Akta sprawy</h1><details class="brief"><summary>Odprawa</summary><p>'+esc(s().case.briefing)+'</p></details>'+
   '<div class="index-controls"><input type="search" id="doc-filter" placeholder="Szukaj w aktach"><select id="category"><option value="">Wszystkie kategorie</option>'+kinds.map(k=>'<option>'+esc(k)+'</option>').join('')+'</select></div>'+
   '<div class="evidence-grid" id="dossier">'+[...s().evidence].reverse().map(e=>{
    const a=city().acquired[e.id],f=city().frames.find(x=>x.source===e.id);
    return '<article data-category="'+esc(e.kind)+'"><div class="file-band">'+(f?photo(f.photo,'thumb'):e.hasAttachment?'<img data-thumb="'+esc(e.id)+'" alt="">':'')+
    '<div><small>'+esc(e.kind)+'</small><h3>'+esc(e.title)+'</h3>'+esc([e.source,e.date].filter(Boolean).join(' · '))+'</div></div><p>'+esc(e.text)+'</p>'+
    '<small>'+esc(a?'Pozyskano '+stamp(a.at)+' · '+(placeName(a.place)||'dyżurka'):'')+'</small>'+
    '<div class="row">'+(e.hasAttachment?btn('evidence.open',e.id,'Powiększ'):'')+(current().space==='base'&&current().available?btn('pin.evidence',e.id,'Przypnij'):'')+action('annotate',e.id,'Notatka')+'</div>'+
    s().notes.filter(n=>n.text.startsWith('['+e.title+'] ')).map(n=>'<p class="annotation">'+esc(n.text.slice(e.title.length+3))+'</p>').join('')+'</article>';
   }).join('')+'</div><h3>Stopklatki</h3><div class="evidence-grid">'+city().frames.map(f=>'<article>'+photo(f.photo,'frame')+esc(f.name+' · '+f.time)+'</article>').join('')+'</div>';
 }
 function lab(){
  return '<h2>Analiza porównawcza</h2>'+compare()+'<div class="compare-grid"></div><h3>Historia porównań</h3>'+[...s().world.observations].reverse().map(o=>record(evidenceName(o.source)+' × '+(o.kind==='capture'?'kopia':evidenceName(o.target)),o.result?evidenceName(o.result):'Bez rozstrzygnięcia')).join('');
 }
 function workspace(t){
  if(t==='map')return map();
  if(t==='site'||t==='room')return stage(t==='room');
  if(t==='camera')return interview();
  if(t==='monitor')return timeline();
  if(t==='docs')return docs();
  if(t==='messages')return '<h1>Telefon</h1>'+wait()+notices().map(([at,v])=>record(stamp(at),v)).join('')+'<h3>Dziennik terenowy</h3>'+[...city().findings].reverse().map(x=>record(placeName(x.place)+' · '+x.label,x.text)).join('')+'<h3>Przejazdy zespołu</h3>'+[...city().visits].reverse().map(x=>record(stamp(x.at),placeName(x.place)+' · '+x.duration+' min')).join('');
  if(t==='archive')return '<h2>Kwerendy i odpisy</h2>'+
   form('city.query','<label>Materiał odniesienia<select name="source">'+s().evidence.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join('')+'</select></label>'+
   '<label>Zbiór<select name="collection">'+city().collections.map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label>','Zamów odpis')+
   [...city().findings].reverse().filter(x=>x.item==='query').map(x=>record(x.label,x.text)).join('');
  if(t==='law')return '<h2>'+esc(current().name)+'</h2><p>'+esc(current().description)+'</p>'+wait()+legal();
  if(t==='lab')return lab();
  return tools[t]();
 }
 function markup(t){
  clearInterval(timer);
  if(roomId!==engine.session.roomId){clear();roomId=engine.session.roomId;}
  if(t==='desk')return header()+tools.desk();
  return header()+'<section class="city-screen view-'+t+'"><div class="city-content integrated-tools">'+
   (['archive','lab','law','monitor'].includes(t)?photo(current().inside,'banner'):'')+
   (t==='map'?invite():'')+workspace(t)+'</div><div id="status" role="status"></div></section>';
 }
 async function loadLocationPhotos(){
  for(const el of document.querySelectorAll('[data-location-photo]:not([data-loaded])')){
   el.dataset.loaded='1';try{const res=await fetch(endpoint('place-photo?place='+encodeURIComponent(el.dataset.locationPhoto)+'&view='+el.dataset.view),{headers:{Authorization:'Bearer '+engine.session.token},cache:'no-store'});if(!res.ok)throw Error();const blob=await res.blob();if(!el.isConnected)return;const url=URL.createObjectURL(blob),img=new Image();img.alt='Widok lokalizacji';img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;el.append(img);}catch{if(el.isConnected)el.textContent='Brak dopasowanej fotografii';}
  }
 }
 function mount(){
  for(const k of Object.keys(sets))if(k!=='f'||current().space==='monitor'||city().frames.length)load(sets[k][0]);
  notify();
  loadLocationPhotos();
  const log=document.querySelector('.dialogue-log');if(log)log.scrollTop=log.scrollHeight;
  if(key!==city().here){key=city().here;play(current());}
  const scrub=document.querySelector('#scrub');if(scrub)scrub.oninput=()=>{clearInterval(timer);showFrame(+scrub.value);};
  const category=document.querySelector('#category');
  if(category){
   const box=document.querySelector('#doc-filter');
   category.onchange=box.oninput=()=>{
    for(const a of document.querySelectorAll('#dossier article'))a.hidden=!!(category.value&&a.dataset.category!==category.value)||!fold(a.textContent).includes(fold(box.value.trim()));
   };
   const io=new IntersectionObserver(entries=>entries.forEach(async e=>{
    if(!e.isIntersecting)return;io.unobserve(e.target);
    const el=e.target;
    try{
     const res=await fetch(engine.route('evidence/'+encodeURIComponent(el.dataset.thumb)+'/attachment'),{headers:{Authorization:'Bearer '+engine.session.token}});
     if(!res.ok)return;const blob=await res.blob();if(!el.isConnected)return;
     const url=URL.createObjectURL(blob);el.onload=el.onerror=()=>URL.revokeObjectURL(url);el.src=url;
    }catch{el.remove();}
   }));
   document.querySelectorAll('[data-thumb]').forEach(x=>io.observe(x));
   thumbnails=io;
  }
  const f=document.querySelector('.view-lab form');
  if(f){
   const refresh=()=>{
    const [kind,id]=f.elements.target.value.split(':');
    document.querySelector('.compare-grid').innerHTML=[s().evidence.find(x=>x.id===f.elements.evidence.value),(kind==='capture'?s().captures:s().evidence).find(x=>x.id===id)].filter(Boolean).map(e=>record(e.title||profileName(e.author),e.text)).join('');
   };
   f.onchange=refresh;refresh();
  }
 }
 let thumbnails;
 function teardown(){thumbnails?.disconnect();clearInterval(timer);refreshPlaces=null;}
 function can(t){
  const a=current();
  if(t==='pins'||t==='desk')return a.space==='base'&&a.available;
  if(['map','site','room','board','docs','web','messages'].includes(t))return true;
  if(s().finished&&t==='report')return true;
  if(t==='camera')return a.space==='base'||a.space==='custody'||Object.values(city().people).some(x=>x.local&&x.allowed);
  return a.available&&(spaces[a.space]?.[1]===t||a.space==='base'&&t==='report');
 }
 async function click(b){
  const {city:type,id}=b.dataset;
  if(type==='choose')return;
  if(type==='route')return requestRoute?.(id);
  if(type==='sound'){enabled=!enabled;if(enabled)play(current());else hum?.stop();b.textContent=enabled?'Dźwięk ✓':'Dźwięk';return;}
  if(type==='messages'){unread=0;noticeUntil=0;const box=document.querySelector('#incoming');if(box)box.hidden=true;return go('messages');}
  if(type==='wait')return act('city.wait',{minutes:Number(id)});
  if(type==='travel'){
   if(traveling)return;traveling=true;
   try{if(await act('city.travel',{place:id},false)){active=id;await go('site');}}finally{traveling=false;}return;
  }
  if(type==='inspect')return act('city.inspect',{item:id});
  if(type==='chat'){const [person,topic]=id.split('|');return act('city.chat',{person,topic});}
  if(type==='talk'){person=id;if(tab()==='camera')render();else await go('camera');return;}
  if(type==='assess'){const [npc,label]=id.split('|'),name=s().npcs.find(x=>x.id===npc)?.name;if(name&&label)await act('note.create',{key:crypto.randomUUID(),text:name+' · '+label,visibility:'private'});return;}
  if(type==='annotate'){const text=prompt('Prywatna notatka do materiału');if(text?.trim())await act('note.create',{key:crypto.randomUUID(),text:'['+evidenceName(id)+'] '+text,visibility:'private'});return;}
  if(type==='clip'){
   clipId=city().clips.find(x=>x.place===id)?.id;frame=0;
   if(tab()==='monitor')render();else await go('monitor');return;
  }
  if(type==='frame'){clearInterval(timer);return act('city.frame',{clip:clipId,frame});}
  if(type==='pause'){clearInterval(timer);return;}
  if(type==='play'){
   clearInterval(timer);const last=city().clips.find(c=>c.id===clipId).frames.length-1;
   if(frame===last)showFrame(0);
   timer=setInterval(()=>{showFrame(frame+1);if(frame===last)clearInterval(timer);},1400);return;
  }
  if(type==='seek'){
   clearInterval(timer);const c=city().clips.find(x=>x.id===clipId),t=document.querySelector('#clip-time').value;
   const ix=c.frames.findIndex(x=>x.time>=t);
   if(document.querySelector('#clip-date').value!==c.date||ix<0||!t){document.querySelector('#status').textContent='Brak ujęcia w tym zakresie.';return;}
   showFrame(ix);return;
  }
  if(type==='live'){
   const el=document.querySelector('#live');el.textContent='Pobieranie katalogu…';
   try{
    const list=await api('cameras');el.innerHTML='<select aria-label="Kamera TRISTAR"><option value="">Wybierz kamerę</option>'+list.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select><div></div>';
    const sel=el.querySelector('select'),target=el.querySelector('div');
    sel.onchange=async()=>{
     const id=sel.value;target.textContent='Pobieranie…';
     try{
      const [shot]=await api('image?id='+encodeURIComponent(id));
      if(sel.value!==id)return;
      target.innerHTML=shot?'<img referrerpolicy="no-referrer" src="'+esc(shot.image)+'" alt="Gdynia TRISTAR"><small>'+esc(shot.date)+'</small>':'Operator nie udostępnia teraz obrazu.';
      const img=target.querySelector('img');if(img)img.onerror=()=>target.textContent='Obraz niedostępny.';
     }catch{target.textContent='Brak połączenia z operatorem.';}
    };
   }catch{el.textContent='Katalog operatora niedostępny.';}return;
  }
  if(type==='geocode'){
   const el=document.querySelector('#geo-results');el.textContent='Wyszukiwanie…';
   try{
    const rows=await api('address?'+new URLSearchParams({town:document.querySelector('#town').value,street:document.querySelector('#street').value.trim()}));
    el.innerHTML=rows.map((r,i)=>action('addr',i,r.name)).join('')||'Nie znaleziono adresu.';
    el.onclick=e=>{const row=rows[e.target.dataset.id];if(row){liveMap.setView([row.lat,row.lng],17);L.popup().setLatLng([row.lat,row.lng]).setContent(esc(row.name)).openOn(liveMap);}};
   }catch{el.textContent='Brak połączenia z GUGiK.';}
  }
 }
 return {markup,mount,mountMap,click,can,clear,notify,teardown,updatePlaces:()=>refreshPlaces?.()};
}
