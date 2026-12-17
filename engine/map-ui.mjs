// Local state for viewport and tools; authoritative annotations come from the engine.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds={event:'Miejsce zdarzenia',witness:'Świadek',suspect:'Podejrzany',camera:'Monitoring',evidence:'Dowód',vehicle:'Pojazd',observation:'Obserwacja',other:'Inne'};
const states={unverified:'Do weryfikacji',verified:'Potwierdzone',excluded:'Wykluczone'};
const signs={event:'E',witness:'Ś',suspect:'P',camera:'M',evidence:'D',vehicle:'V',observation:'O',other:'+'};
const bounds=[[54.1,18],[54.8,19.2]],home=[54.44,18.55];
let instance=null,viewport=null,room=null;
export function mapMarkup(){return '<section id="map-workspace" class="map-workspace" aria-label="Mapa operacyjna"><header class="map-head"><div><span class="map-kicker">GEO / ANALIZA TERENU</span><h2>Trójmiasto</h2></div><div class="map-actions"><button type="button" id="map-expand" aria-pressed="false">Rozwiń</button><button type="button" id="map-add" class="map-primary">+ Punkt</button></div></header><div class="map-toolbar"><label><input type="checkbox" id="map-districts" checked> Dzielnice</label><label><input type="checkbox" id="map-roads" checked> Podkład uliczny</label><select id="map-filter" aria-label="Filtr punktów"><option value="">Wszystkie kategorie</option>'+Object.entries(kinds).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select><button type="button" id="map-home">Trójmiasto</button></div><div class="map-layout"><div class="map-frame"><div id="geo-map" aria-label="Interaktywna mapa Trójmiasta"></div><div class="map-hud"><span id="map-coordinates">54.4400° N / 18.5500° E</span><span id="map-hint">Przesuń mapę lub wybierz punkt.</span></div></div><aside class="map-side" aria-label="Szczegóły mapy"><div id="map-district-info">Wybierz dzielnicę lub pinezkę.</div><div id="map-list"></div><div id="map-editor"></div></aside></div><p id="map-message" role="status" aria-live="polite"></p><footer class="map-credit">Podkład: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>. Granice: <a href="https://ckan.multimediagdansk.pl/dataset/granice-dzielnic-w-gdansku" target="_blank" rel="noopener noreferrer">Gdańsk</a>, <a href="https://otwartedane.gdynia.pl/pl/dataset/mapa-gdyni" target="_blank" rel="noopener noreferrer">Gdynia</a> (uproszczone). Brak zweryfikowanych granic Sopotu. Oznaczenia graczy są fikcyjne.</footer></section>';}
export function destroyMap(reset=false){
 if(instance){instance.dispose();instance.map.stop();viewport={center:instance.map.getCenter(),zoom:instance.map.getZoom(),expanded:instance.expanded};instance.map.remove();instance=null;}
 if(reset){viewport=null;room=null;}
}
export function updateMap(state){instance?.update(state);}
async function jpeg(file){
 if(!file)return '';
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Wybierz JPG, PNG lub WebP do 10 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{img.src=url;await img.decode();const c=document.createElement('canvas'),ctx=c.getContext('2d');for(const size of [480,360,240,160]){
  const scale=Math.min(1,size/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
  for(const q of [.75,.55,.35]){const data=c.toDataURL('image/jpeg',q);if(data.length<=44000)return data;}
 }throw Error('Nie udało się zmniejszyć zdjęcia.');
 }finally{URL.revokeObjectURL(url);}
}
export function mountMap({state,session,command,onDirty,onReady}){
 const root=document.querySelector('#map-workspace');if(!root)return;
 if(room!==session.roomId){viewport=null;room=session.roomId;}
 const L=globalThis.L;if(!L){root.querySelector('#map-message').textContent='Nie wczytano biblioteki mapy.';return;}
 const $=id=>root.querySelector('#'+id);let data=state,selected=null,draft=null,placing=false,editing=false,filter='',photo='',photoBusy=false,disposed=false;
 const map=L.map($('geo-map'),{zoomControl:false,attributionControl:true,minZoom:10,maxZoom:19,maxBounds:bounds,maxBoundsViscosity:.85}).setView(viewport?.center||home,viewport?.zoom||12);
 L.control.zoom({position:'topright'}).addTo(map);L.control.scale({position:'bottomleft',imperial:false}).addTo(map);
 if(state.city&&!viewport)map.fitBounds(state.city.places.map(a=>[a.lat,a.lng]),{animate:false,padding:[30,30],maxZoom:13});
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxNativeZoom:19,maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',referrerPolicy:'strict-origin-when-cross-origin',keepBuffer:1});
 // No prefetching, caching or uploading investigation data. External service sees tile requests only.
 const original=tiles.createTile;tiles.createTile=function(coords,done){const t=original.call(this,coords,done);t.referrerPolicy='strict-origin-when-cross-origin';return t;};
 tiles.addTo(map);
 const message=(v)=>{if(!disposed)$('map-message').textContent=v;};
 tiles.on('tileerror',()=>message('Podkład uliczny chwilowo niedostępny. Punkty i lokalne granice nadal działają.'));
 const markers=L.layerGroup().addTo(map),districts=L.geoJSON(null,{style:{color:'#8295ad',weight:1.2,fillColor:'#2b455b',fillOpacity:.18},onEachFeature:(f,l)=>{
  l.bindTooltip(esc(f.properties.name),{sticky:true,className:'district-tooltip'});
  l.on('mouseover',()=>l.setStyle({color:'#dce3ed',weight:2,fillOpacity:.26}));l.on('mouseout',()=>districts.resetStyle(l));
  l.on('click',e=>{if(placing){L.DomEvent.stopPropagation(e);setPosition(e.latlng);return;}L.DomEvent.stopPropagation(e);$('map-district-info').innerHTML='<span class="map-kicker">DZIELNICA</span><strong>'+esc(f.properties.name)+'</strong><span>'+esc(f.properties.city)+'</span>';});
 }});
 if(state.city){$('map-districts').checked=false;}else districts.addTo(map);
 fetch('/districts.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(g=>{if(disposed)return;districts.addData(g);if(!g.features.length)message('Brak lokalnych granic dzielnic.');}).catch(()=>message('Nie udało się wczytać granic dzielnic.'));
 let expanded=false;
 function expand(v){expanded=v;instance.expanded=v;root.closest('.closeup')?.classList.toggle('map-expanded',v);$('map-expand').setAttribute('aria-pressed',String(v));$('map-expand').textContent=v?'Zwiń':'Rozwiń';requestAnimationFrame(()=>{if(!disposed)map.invalidateSize();});}
 function setPosition(p){if(!placing)return;placing=false;map.getContainer().classList.remove('placing');draft={lat:+p.lat.toFixed(6),lng:+p.lng.toFixed(6)};selected=null;photo='';edit(null);$('map-hint').textContent='Uzupełnij dane punktu.';}
 map.on('click',e=>setPosition(e.latlng));map.on('moveend',()=>{const p=map.getCenter();$('map-coordinates').textContent=p.lat.toFixed(4)+'° N / '+p.lng.toFixed(4)+'° E';});
 function label(id,rows){const item=rows.find(x=>x.id===id);return item?.title||item?.name||item?.text?.slice(0,80)||id;}
 const rows=()=>({evidence:data.evidence,npcs:data.npcs,notes:data.notes,captures:data.captures});
 function options(key,selected){return rows()[key].map(x=>'<option value="'+esc(x.id)+'"'+(selected.includes(x.id)?' selected':'')+'>'+esc(x.title||x.name||x.text?.slice(0,80)||x.id)+'</option>').join('');}
 function select(id){if(editing&&!confirm('Porzucić niezapisane zmiany punktu?'))return;editing=false;onDirty(false);selected=id;draft=null;renderList();details();}
 function renderList(){const all=data.mapPins||[],items=all.filter(p=>!filter||p.category===filter);markers.clearLayers();
 const focus=items.find(p=>p.id===selected);
 let count=0;
 if(focus)for(const other of items){
  if(other===focus)continue;
  const shared=Object.entries(rows()).flatMap(([key,records])=>focus[key].filter(id=>other[key].includes(id)).map(id=>label(id,records)));
  if(!shared.length)continue;
  L.polyline([[focus.lat,focus.lng],[other.lat,other.lng]],{weight:3,dashArray:'6 6',color:'#b34554',className:'map-shared-link'})
   .addTo(markers).bindTooltip(esc('Powiązanie · '+shared.join(' · ')));
  count++;
 }
 if(!placing)$('map-hint').textContent=focus?'Powiązane punkty: '+count:'Przesuń mapę lub wybierz punkt.';
 for(const p of items){const icon=L.divIcon({className:'geo-marker '+(p.id===selected?'active':'')+' '+p.status,html:'<span>'+signs[p.category]+'</span>',iconSize:[30,30],iconAnchor:[15,30]});const m=L.marker([p.lat,p.lng],{icon,title:p.title,keyboard:true}).addTo(markers);m.bindTooltip(esc(p.title),{direction:'top',offset:[0,-22]});m.on('click',()=>select(p.id));}
 $('map-list').innerHTML='<div class="map-count">PUNKTY / '+items.length+'</div>'+items.map(p=>'<button type="button" class="map-list-item'+(selected===p.id?' selected':'')+'" data-map-select="'+esc(p.id)+'"><span class="map-symbol">'+signs[p.category]+'</span><span><strong>'+esc(p.title)+'</strong><small>'+esc(kinds[p.category])+' · '+esc(states[p.status])+'</small></span></button>').join('');
 }
 function details(){const p=(data.mapPins||[]).find(x=>x.id===selected);if(!p){$('map-editor').innerHTML='<p class="map-empty">Wybierz punkt lub dodaj własny.</p>';return;}
 $('map-editor').innerHTML='<div class="map-detail"><span class="map-kicker">'+esc(kinds[p.category])+' / '+esc(states[p.status])+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.description)+'</p>'+(p.photo?'<img class="map-photo" src="'+esc(p.photo)+'" alt="Zdjęcie przypisane do punktu">':'')+'<p class="map-metadata">'+p.lat.toFixed(6)+' / '+p.lng.toFixed(6)+'<br>'+ (p.visibility==='private'?'Prywatny':'Wspólny')+' · wersja '+p.version+'</p>'+Object.entries(rows()).map(([k,r])=>p[k].length?'<p class="map-links"><strong>'+({evidence:'Dowody',npcs:'Osoby',notes:'Notatki',captures:'Archiwum'}[k])+'</strong><br>'+p[k].map(id=>esc(label(id,r))).join('<br>')+'</p>':'').join('')+'<div class="map-actions"><button type="button" id="map-edit">Edytuj</button><button type="button" id="map-delete">Usuń</button></div></div>';}
 function edit(p){editing=true;onDirty(true);photo=p?.photo||'';const xy=p||draft;if(!xy)return;
 $('map-editor').innerHTML='<form id="map-form"><h3>'+(p?'Edytuj punkt':'Nowy punkt')+'</h3><label>Nazwa<input name="title" maxlength="120" required value="'+esc(p?.title)+'"></label><label>Opis<textarea name="description" maxlength="3000">'+esc(p?.description)+'</textarea></label><div class="map-form-grid"><label>Szer. geogr.<input name="lat" type="number" step="any" min="54.1" max="54.8" required value="'+xy.lat+'"></label><label>Dł. geogr.<input name="lng" type="number" step="any" min="18" max="19.2" required value="'+xy.lng+'"></label></div><label>Kategoria<select name="category">'+Object.entries(kinds).map(([k,v])=>'<option value="'+k+'"'+(p?.category===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Status<select name="status">'+Object.entries(states).map(([k,v])=>'<option value="'+k+'"'+(p?.status===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label><label>Widoczność<select name="visibility"'+(p&&p.owner!==session.playerId?' disabled':'')+'><option value="team"'+(p?.visibility==='team'?' selected':'')+'>Wspólna</option><option value="private"'+(p?.visibility==='private'?' selected':'')+'>Prywatna</option></select></label>'+Object.keys(rows()).map(k=>'<label>'+({evidence:'Dowody',npcs:'Osoby',notes:'Notatki',captures:'Archiwum'}[k])+'<select multiple name="'+k+'" size="3">'+options(k,p?.[k]||[])+'</select></label>').join('')+'<label>Zdjęcie (miniatura)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="map-photo-preview">'+(photo?'<img class="map-photo" src="'+esc(photo)+'" alt="Podgląd zdjęcia">':'')+'</div><button type="button" id="map-remove-photo">Usuń zdjęcie</button><div class="map-actions"><button class="map-primary" type="submit">Zapisz punkt</button><button type="button" id="map-cancel">Anuluj</button></div></form>';
 const form=$('map-form');
 form.querySelector('[name=photo]').addEventListener('change',async e=>{if(!e.target.files[0])return;photoBusy=true;try{const next=await jpeg(e.target.files[0]);if(disposed||!form.isConnected)return;photo=next;$('map-photo-preview').innerHTML='<img class="map-photo" src="'+esc(photo)+'" alt="Podgląd zdjęcia">';}catch(err){message(err.message);}finally{photoBusy=false;}});
 form.addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();if(photoBusy)return;const fd=new FormData(form),v=k=>String(fd.get(k)||'');const fields={key:p?.id||crypto.randomUUID(),title:v('title'),description:v('description'),lat:Number(v('lat')),lng:Number(v('lng')),category:v('category'),status:v('status'),visibility:p&&p.owner!==session.playerId?p.visibility:v('visibility'),evidence:fd.getAll('evidence'),npcs:fd.getAll('npcs'),notes:fd.getAll('notes'),captures:fd.getAll('captures'),photo};if(p)fields.version=p.version;
  const submit=form.querySelector('[type=submit]');submit.disabled=true;
  try{const next=await command(p?'map.update':'map.create',fields);if(!next){message('Nie zapisano punktu. Sprawdź uprawnienia, prywatne powiązania i wersję.');return;}data=next;selected=fields.key;editing=false;onDirty(false);renderList();details();message('Punkt zapisany w sesji.');}finally{submit.disabled=false;}
 });
 }
 root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.mapSelect){select(b.dataset.mapSelect);const p=data.mapPins.find(x=>x.id===selected);if(p)map.panTo([p.lat,p.lng]);return;}
 switch(b.id){
 case 'map-expand':expand(!expanded);break;
 case 'map-home':map.fitBounds([[54.32,18.35],[54.58,18.72]],{padding:[10,10]});break;
 case 'map-add':if(editing&&!confirm('Porzucić zmiany?'))return;editing=false;onDirty(false);placing=true;map.getContainer().classList.add('placing');$('map-hint').textContent='Kliknij na mapie, aby dodać punkt.';$('map-editor').innerHTML='<p class="map-empty">Wskaż lokalizację na mapie.</p>';break;
 case 'map-edit':{const p=data.mapPins.find(x=>x.id===selected);if(p)edit(p);break;}
 case 'map-delete':{const p=data.mapPins.find(x=>x.id===selected);if(p&&confirm('Usunąć punkt z mapy?')){const next=await command('map.delete',{key:p.id,version:p.version});if(next){data=next;selected=null;renderList();details();}}break;}
 case 'map-cancel':editing=false;onDirty(false);details();break;
 case 'map-remove-photo':photo='';$('map-photo-preview').innerHTML='';break;
 }
 });
 $('map-filter').addEventListener('change',e=>{filter=e.target.value;renderList();});
 $('map-districts').addEventListener('change',e=>e.target.checked?districts.addTo(map):districts.remove());
 $('map-roads').addEventListener('change',e=>e.target.checked?tiles.addTo(map):tiles.remove());
 instance={map,expanded:false,update(next){data=next;renderList();if(!editing)details();},dispose(){disposed=true;}};
 expand(!!viewport?.expanded);renderList();details();onReady?.(map);requestAnimationFrame(()=>{if(!disposed)map.invalidateSize();});
}
