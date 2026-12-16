'use strict';
// Neutral technical exercise; not the main case. Local development only.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), os=require('node:os');
const {URL}=require('node:url');
const DOCS=[
{id:'T-A1',role:'A',stage:0,title:'Zlecenie transportu',body:'Plansza wystawowa M-08. Niebieski futerał. Etykieta przewozowa do weryfikacji na obrazie. Wpis z 15:10. Materiał fikcyjny.'},
{id:'T-B1',role:'B',stage:0,title:'Zapis kamery pracowni',body:'Kontrolowany zapis rekonstrukcyjny. Odtwórz i odszukaj niebieski futerał. Przyjrzyj się etykiecie.'},
{id:'T-A2',role:'A',stage:1,title:'Rejestr przyjęcia',body:'Etykieta F-27, obszar C. Numer półki w potwierdzeniu odbioru. Obszar D był wykorzystywany poprzedniego dnia.'},
{id:'T-B2',role:'B',stage:1,title:'Wpis i komentarze pracowni',body:'Archiwalny wpis pokazuje obszar D. Aktualny komentarz opiekuna: materiał F-27 przyjęty na półkę 4. Data komentarza odpowiada dzisiejszemu ćwiczeniu.'}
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
 function view(r,role){return {room:r.id,mode:r.mode||'coop',role,revision:r.rev,stage:r.stage,docs:DOCS.filter(d=>d.role===role&&d.stage<=r.stage),read:r.read,observations:r.observations,notes:r.notes,approvals:r.approvals,complete:r.complete}}
 function validateString(x,max=2000){return typeof x==='string'&&x.length<=max}
 function action(r,role,b){
  if(!b||!validateString(b.id,100)||!/^[a-zA-Z0-9_-]{8,100}$/.test(b.id))fail(400,'bad_event_id');
  const eventKey=role+':'+b.id,signature=digest(JSON.stringify(b));
  if(r.events[eventKey]){if(r.events[eventKey]!==signature)fail(409,'event_conflict');return view(r,role)}
  if(Object.keys(r.events).length>=2000)fail(429,'room_event_limit');
  if(b.type==='read'){
   const d=DOCS.find(x=>x.id===b.doc&&x.role===role&&x.stage<=r.stage);if(!d)fail(403,'not_available');
   if(!r.read[role].includes(d.id))r.read[role].push(d.id);
  }else if(b.type==='observe'){
   if(role!=='B'||b.doc!=='T-B1'||!r.read.B.includes('T-B1')||b.object!=='training-bag')fail(403,'not_available');
   if(!r.observations.includes('training-bag'))r.observations.push('training-bag');
  }else if(b.type==='note'){
   if(!validateString(b.text)||!Number.isInteger(b.expected)||b.expected!==r.notes[role].version)fail(409,'note_conflict');
   r.notes[role]={text:b.text,version:b.expected+1};
  }else if(b.type==='gate'){
   if(!validateString(b.answer,40)||!Array.isArray(b.evidence)||b.evidence.length>8)fail(400,'invalid_answer');
   const correct=r.stage===0?{answer:'F-27',docs:['T-A1','T-B1'],observation:true}:r.stage===1?{answer:'C4',docs:['T-A2','T-B2']}:null;
   if(!correct||b.answer.trim().toUpperCase()!==correct.answer||!correct.docs.every(id=>b.evidence.includes(id)&&r.read[id.includes('-A')?'A':'B'].includes(id))||(correct.observation&&!r.observations.includes('training-bag')))fail(422,'insufficient_evidence');
   r.stage++;
  }else if(b.type==='approve'){
   if(r.stage!==2)fail(422,'incomplete_case');if(r.mode==='solo'){r.approvals.A=true;r.approvals.B=true}else r.approvals[role]=true;r.complete=r.approvals.A&&r.approvals.B;
  }else fail(400,'unknown_action');
  r.events[eventKey]=signature;r.rev++;persist(r);return view(r,role);
 }
 const server=http.createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(fs.readFileSync(path.join(__dirname,'../lab/index.html')));return}
  if(req.method==='POST'&&url.pathname==='/api/rooms'){
   if(rooms.size>=100)fail(429,'lab_room_limit');const request=await json(req);const mode=request.mode===undefined?'coop':request.mode;if(!['solo','coop'].includes(mode))fail(400,'invalid_mode');
   const id=random(16),a=random(24),b=random(24),r={id,mode,tokens:{A:digest(a),B:digest(b)},rev:0,stage:0,read:{A:[],B:[]},observations:[],notes:{A:{text:'',version:0},B:{text:'',version:0}},approvals:{A:false,B:false},complete:false,events:{}};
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
