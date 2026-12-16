'use strict';
// Neutral technical exercise; not the main case. Local development only.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), os=require('node:os');
const {URL}=require('node:url');
const DOCS=[
  {
    "id": "T-A1",
    "role": "A",
    "stage": 0,
    "title": "Zlecenie transportu",
    "kind": "ZLECENIE",
    "date": "16.12.2026 · 15:10",
    "body": "Zlecenie 08/12. Przedmiot: plansza wystawowa M-08. Opakowanie: niebieski futerał. Przekazano do strefy odbioru. Pole etykiety przewozowej nieuzupełnione. Uwaga: rejestr obrazu zawiera kilka przesyłek; sprawdź zgodność z czasem i opisem.",
    "rows": [
      [
        "Nr zlecenia",
        "08/12"
      ],
      [
        "Przedmiot",
        "M-08"
      ],
      [
        "Opakowanie",
        "niebieski futerał"
      ],
      [
        "Etykieta",
        "brak w zleceniu"
      ]
    ]
  },
  {
    "id": "T-B1",
    "role": "B",
    "stage": 0,
    "title": "Zapis kamery pracowni",
    "kind": "EKSPORT WIDEO",
    "date": "16.12.2026 · 15:09–15:12",
    "body": "Kontrolowany zapis rekonstrukcyjny T-01. Odtwórz i odszukaj niebieski futerał. Przyjrzyj się etykiecie. Rejestrator pokazuje czas od początku klipu, nie rzeczywisty zegar."
  },
  {
    "id": "T-A3",
    "role": "A",
    "stage": 0,
    "title": "Protokół wydania",
    "kind": "PROTOKÓŁ",
    "date": "16.12.2026 · 15:14",
    "body": "Pracownia T — fikcyjna. Wydano jeden niebieski futerał do transportu planszy M-08. Szare opakowanie z wcześniejszej dostawy pozostaje w strefie pakowania. Zgodność opakowania i przedmiotu musi wynikać z zestawienia protokołu, zlecenia i obrazu.",
    "rows": [
      [
        "15:02",
        "Szary pojemnik / materiały techniczne"
      ],
      [
        "15:10",
        "Niebieski futerał / M-08"
      ],
      [
        "15:14",
        "Potwierdzenie wydania"
      ]
    ]
  },
  {
    "id": "T-B3",
    "role": "B",
    "stage": 0,
    "title": "Indeks zapisów T-01",
    "kind": "METADANE",
    "date": "16.12.2026 · 15:20",
    "body": "Zestawienie zakresów rejestratora. Materiał 01 dotyczy poprzedniej dostawy; materiał 02 odpowiada wydaniu z 15:10. Nie opieraj identyfikacji na samym kolorze. Odczyt etykiety wymaga rekonstrukcji z właściwego zakresu.",
    "rows": [
      [
        "01",
        "15:02 · poprzednia dostawa"
      ],
      [
        "02",
        "15:10 · zlecenie 08/12"
      ],
      [
        "03",
        "15:18 · porządkowanie strefy"
      ]
    ]
  },
  {
    "id": "T-A5",
    "role": "A",
    "stage": 0,
    "title": "Notatka kuratorska",
    "kind": "NOTATKA",
    "date": "15.12.2026 · 12:45",
    "body": "Przygotowujemy niewielką wystawę poświęconą pamięci przemysłowej Trójmiasta. Plansza M-08 jest częścią zestawu o zmianach krajobrazu nad wodą. Materiał ćwiczeniowy; nie dotyczy żadnej prawdziwej instytucji."
  },
  {
    "id": "T-B5",
    "role": "B",
    "stage": 0,
    "title": "Katalog kopii cyfrowych",
    "kind": "KATALOG",
    "date": "16.12.2026 · 14:55",
    "body": "Kopie robocze plansz M-06, M-07 i M-08. Nazwa pliku nie jest numerem przewozowym. Nie ma podstaw, aby z nazwy obrazu wyprowadzać identyfikator fizycznego futerału."
  },
  {
    "id": "T-A2",
    "role": "A",
    "stage": 1,
    "title": "Rejestr przyjęcia",
    "kind": "REJESTR",
    "date": "16.12.2026 · 16:30",
    "body": "Etykieta F-27, obszar C. Pole półki pozostawiono do uzupełnienia w potwierdzeniu odbioru. Obszar D był wykorzystywany poprzedniego dnia.",
    "rows": [
      [
        "15.12",
        "Obszar D · archiwalny układ"
      ],
      [
        "16.12",
        "Obszar C · bieżący układ"
      ],
      [
        "F-27",
        "Półka: potwierdzenie odbioru"
      ]
    ]
  },
  {
    "id": "T-B2",
    "role": "B",
    "stage": 1,
    "title": "Wpis i komentarze pracowni",
    "kind": "ZAPIS PROFILU",
    "date": "16.12.2026 · 17:12",
    "body": "Archiwalny wpis pokazuje obszar D. Aktualny komentarz opiekuna: materiał F-27 przyjęty na półkę 4. Data komentarza odpowiada dzisiejszemu ćwiczeniu."
  },
  {
    "id": "T-A4",
    "role": "A",
    "stage": 1,
    "title": "Komunikat o zmianie układu",
    "kind": "KOMUNIKAT",
    "date": "16.12.2026 · 09:00",
    "body": "Od godz. 09:00 plansze odbierane tego dnia trafiają do obszaru C. Dokumentacja zdjęciowa z 15.12 przedstawia układ sprzed zmiany. Półki mają oddzielną numerację w każdym obszarze; sam numer nie określa pełnej lokalizacji.",
    "rows": [
      [
        "Obowiązuje od",
        "16.12 · 09:00"
      ],
      [
        "Nowe dostawy",
        "Obszar C"
      ],
      [
        "Zdjęcia z 15.12",
        "Układ archiwalny"
      ]
    ]
  },
  {
    "id": "T-B4",
    "role": "B",
    "stage": 1,
    "title": "Historia publikacji profilu",
    "kind": "METADANE WPISU",
    "date": "16.12.2026 · 17:20",
    "body": "Wpis pracowni opublikowano 15.12 o 19:25. Komentarz z potwierdzeniem odbioru dodano 16.12 o 17:12. Oba znaczniki czasu są niezależne. Zdjęcie z wpisu nie jest aktualną fotografią stanu magazynu.",
    "rows": [
      [
        "15.12 · 19:25",
        "Publikacja fotografii"
      ],
      [
        "16.12 · 17:12",
        "Komentarz opiekuna"
      ],
      [
        "16.12 · 17:20",
        "Eksport historii"
      ]
    ]
  },
  {
    "id": "T-A6",
    "role": "A",
    "stage": 1,
    "title": "Notatka po obchodzie",
    "kind": "NOTATKA",
    "date": "16.12.2026 · 17:40",
    "body": "Nie odnaleziono planszy w miejscu, w którym szukano według wczorajszej fotografii. Nie stwierdzono uszkodzenia ani braków innych materiałów. Należy porównać aktualny rejestr i chronologię wpisów przed wyciągnięciem wniosku."
  },
  {
    "id": "T-B6",
    "role": "B",
    "stage": 1,
    "title": "Archiwum komunikatów sieci",
    "kind": "KATALOG",
    "date": "16.12.2026 · 17:30",
    "body": "Wiadomości neutralne: przygotowania ekspozycji, wspomnienia dawnych klubów, rozmowy o dojazdach SKM. Komentarze są fikcyjne. Wyszukiwarka obejmuje treść, nazwę profilu, datę i tagi; nie wszystkie wyniki są dowodami."
  }
];
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const random=n=>crypto.randomBytes(n).toString('hex');
function start({dir=fs.mkdtempSync(path.join(os.tmpdir(),'pz-lab-')),port=0,host='127.0.0.1'}={}){
 fs.mkdirSync(dir,{recursive:true});
 const rooms=new Map();
 for(const f of fs.readdirSync(dir).filter(x=>/^[a-f0-9]{32}\.json$/.test(x))){try{const r=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));if(r.id+'.json'===f)rooms.set(r.id,r)}catch{}}
 function persist(r){const f=path.join(dir,r.id+'.json'),tmp=f+'.tmp';fs.writeFileSync(tmp,JSON.stringify(r),{mode:0o600});fs.renameSync(tmp,f)}
 function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(JSON.stringify(data))}
 function fail(status,code){const e=new Error(code);e.status=status;throw e}
 async function json(req){let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>32768)fail(413,'payload_too_large');chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{fail(400,'invalid_json')}}
 function auth(req,url){const room=url.searchParams.get('room')||'';const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(!/^[a-f0-9]{32}$/.test(room)||!/^[a-f0-9]{48}$/.test(token))fail(401,'unauthorized');const r=rooms.get(room);if(!r)fail(401,'unauthorized');const h=digest(token);const role=['A','B'].find(k=>r.tokens[k]===h);if(!role)fail(401,'unauthorized');return {r,role}}
 function view(r,role){return {room:r.id,mode:r.mode||'coop',schema:r.schema||1,role:r.mode==='solo'?'A':role,revision:r.rev,stage:r.stage,docs:DOCS.filter(d=>(r.mode==='solo'||d.role===role)&&d.stage<=r.stage),read:r.read,observations:r.observations,notes:r.notes,approvals:r.approvals,complete:r.complete}}
 function validateString(x,max=2000){return typeof x==='string'&&x.length<=max}
 function action(r,role,b){
  if(!b||!validateString(b.id,100)||!/^[a-zA-Z0-9_-]{8,100}$/.test(b.id))fail(400,'bad_event_id');
  const eventKey=role+':'+b.id,signature=digest(JSON.stringify(b));
  if(r.events[eventKey]){if(r.events[eventKey]!==signature)fail(409,'event_conflict');return view(r,role)}
  if(Object.keys(r.events).length>=2000)fail(429,'room_event_limit');
  if(b.type==='read'){
   const d=DOCS.find(x=>x.id===b.doc&&(r.mode==='solo'||x.role===role)&&x.stage<=r.stage);if(!d)fail(403,'not_available');
   if(!r.read[d.role].includes(d.id))r.read[d.role].push(d.id);
  }else if(b.type==='observe'){
   if((r.mode!=='solo'&&role!=='B')||b.doc!=='T-B1'||!r.read.B.includes('T-B1')||b.object!=='training-bag')fail(403,'not_available');
   if(!r.observations.includes('training-bag'))r.observations.push('training-bag');
  }else if(b.type==='note'){
   const noteRole=r.mode==='solo'?'A':role;if(!validateString(b.text)||!Number.isInteger(b.expected)||b.expected!==r.notes[noteRole].version)fail(409,'note_conflict');
   r.notes[noteRole]={text:b.text,version:b.expected+1};
  }else if(b.type==='gate'){
   if(!validateString(b.answer,40)||!Array.isArray(b.evidence)||b.evidence.length>8)fail(400,'invalid_answer');
   const correct=r.stage===0?{answer:'F-27',docs:['T-A1','T-B1'],observation:true}:r.stage===1?{answer:'C4',docs:['T-A2','T-B2']}:null;
   if(correct&&r.schema===2)correct.docs.push(...(r.stage===0?['T-A3','T-B3']:['T-A4','T-B4']));
   if(!correct||b.answer.trim().toUpperCase()!==correct.answer||!correct.docs.every(id=>b.evidence.includes(id)&&r.read[id.includes('-A')?'A':'B'].includes(id))||(correct.observation&&!r.observations.includes('training-bag')))fail(422,'insufficient_evidence');
   r.stage++;
  }else if(b.type==='approve'){
   if(r.stage!==2)fail(422,'incomplete_case');if(r.mode==='solo'){r.approvals.A=true;r.approvals.B=true}else r.approvals[role]=true;r.complete=r.approvals.A&&r.approvals.B;
  }else fail(400,'unknown_action');
  r.events[eventKey]=signature;r.rev++;persist(r);return view(r,role);
 }
 const server=http.createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost');
  const asset = url.pathname;
  if(req.method==='GET' && (asset==='/assets/office.js' || asset==='/assets/office.css')){
    res.writeHead(200,{'Content-Type':asset.endsWith('.js')?'text/javascript':'text/css'});
    res.end(fs.readFileSync(path.join(__dirname,'../frontend',asset)));
    return;
  }
  if(req.method==='GET' && (asset==='/assets/office.png' || asset==='/assets/monitor.png')){
    res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'});
    res.end(fs.readFileSync(path.join(__dirname,'../frontend',asset)));
    return;
  }
  if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(fs.readFileSync(path.join(__dirname,'../lab/index.html')));return}
  if(req.method==='POST'&&url.pathname==='/api/rooms'){
   if(rooms.size>=100)fail(429,'lab_room_limit');const request=await json(req);const mode=request.mode===undefined?'coop':request.mode;if(!['solo','coop'].includes(mode))fail(400,'invalid_mode');
   const id=random(16),a=random(24),b=random(24),r={id,mode,schema:2,tokens:{A:digest(a),B:digest(b)},rev:0,stage:0,read:{A:[],B:[]},observations:[],notes:{A:{text:'',version:0},B:{text:'',version:0}},approvals:{A:false,B:false},complete:false,events:{}};
   rooms.set(id,r);persist(r);send(res,201,mode==='solo'?{room:id,mode,token:a,seats:{A:a,B:b},role:'A'}:{room:id,mode,token:a,invite:b,role:'A'});return
  }
  if(url.pathname==='/api/session'&&req.method==='GET'){const {r,role}=auth(req,url);send(res,200,view(r,role));return}
  if(url.pathname==='/api/action'&&req.method==='POST'){const {r,role}=auth(req,url);const b=await json(req);send(res,200,action(r,role,b));return}
  send(res,404,{error:'not_found'});
 }catch(e){send(res,e.status||500,{error:e.status?e.message:'internal_error'})}});
 return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>resolve({server,dir,url:'http://'+host+':'+server.address().port,close:()=>new Promise((r,j)=>server.close(e=>e?j(e):r()))}))})
}
if(require.main===module)start({dir:process.env.PZ_DATA_DIR||path.join(process.cwd(),'.pz-lab-data'),port:Number(process.env.PORT||8787),host:process.env.PZ_HOST||'127.0.0.1'}).then(x=>console.log('Neutral local lab: '+x.url)).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={start};
