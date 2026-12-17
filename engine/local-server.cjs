'use strict';
// Local development adapter. Production deployment is explicitly out of scope.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const core=require('./core.cjs'),city=require('./city.cjs'),{createRouter}=require('./routing.cjs');
const token=()=>crypto.randomBytes(32).toString('hex');
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const err=(code)=>{throw Object.assign(new Error(code),{code});};
function start({dir,packageData,mediaDir,host='127.0.0.1',port=0,autoClock=true,minuteMs=60000,leaseMs=30000,storage='json',roadRouting=process.env.PZ_ROAD_ROUTING!=='0',routeFetcher}){
  if(!dir||!packageData||!['127.0.0.1','::1'].includes(host))throw Error('Local development only');
  if(!Number.isSafeInteger(minuteMs)||minuteMs<100||!Number.isSafeInteger(leaseMs)||leaseMs<100)throw Error('Invalid clock settings');
  let catalog;try{catalog=require('./public-pois.json');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
  if(packageData?.world?.city&&packageData.briefing)packageData=require('./ambient.cjs').expand(packageData,catalog||{rows:[]});
  if(mediaDir&&packageData?.world?.city){packageData=structuredClone(packageData);for(const place of packageData.world.city.places){if(/^[a-z0-9_-]{1,60}$/i.test(place.id))place.photoReady=['inside','outside'].every(v=>fs.existsSync(path.join(mediaDir,'locations',place.id+'-'+v+'.jpg')));}}
  const pkg=core.validatePackage(packageData), rooms=new Map(), presence=new Map(),router=createRouter({enabled:roadRouting,fetcher:routeFetcher});
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  function validateSave(r,id){
    if(!r||r.id!==id||!/^[a-f0-9]{64}$/.test(id)||r.state?.caseId!==pkg.id||r.state.caseVersion!==pkg.version||r.state.schemaVersion!==1)throw Error('Incompatible save; explicit migration required');
  }
  if(!['json','sqlite'].includes(storage))throw Error('Unknown storage adapter');
  const store=storage==='sqlite'?require('./storage.cjs').openStore(dir,validateSave):null;
  function persist(r){
    if(store){store.save(r);rooms.set(r.id,r);return;}
    const target=path.join(dir,r.id+'.json'),tmp=target+'.'+token()+'.tmp';
    const fd=fs.openSync(tmp,'wx',0o600);
    try{fs.writeFileSync(fd,JSON.stringify(r));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    fs.renameSync(tmp,target);rooms.set(r.id,r);
  }
  const saved=store?store.list():fs.readdirSync(dir).filter(x=>/^[a-f0-9]{64}\.json$/.test(x)).map(name=>{const r=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));validateSave(r,name.slice(0,-5));return r;});
  for(const r of saved){
    if(!r.state.paused)persist({...r,state:core.systemPause(r.state)});else rooms.set(r.id,r);
  }
  function authenticate(req,r){
    const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'');if(!m)err('forbidden');
    const actor=r.credentials[hash(m[1])];if(!actor||!Object.hasOwn(r.state.players,actor)||r.state.players[actor].removed)err('forbidden');
    return actor;
  }
  function touch(r,actor){let p=presence.get(r.id);if(!p){p=new Map();presence.set(r.id,p);}p.set(actor,Date.now());}
  function advance(id,minutes){
    const r=rooms.get(id);if(!r)err('not_found');
    const state=core.tick(r.state,pkg,minutes);
    if(state!==r.state)persist({...r,state});
  }
  function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
  async function body(req){
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))err('invalid_input');
    let bytes=0, chunks=[];
    for await(const c of req){bytes+=c.length;if(bytes>65536)err('too_large');chunks.push(c);}
    try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{err('invalid_input');}
  }
  const server=http.createServer(async(req,res)=>{
    try{
      const u=new URL(req.url,'http://localhost'), method=req.method;
      if(method==='GET'&&['/vendor/leaflet.js','/vendor/leaflet.css'].includes(u.pathname)){
        const file=u.pathname.endsWith('.js')?'leaflet.js':'leaflet.css';
        const bytes=fs.readFileSync(require.resolve('leaflet/dist/'+file));res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':'text/css','X-Content-Type-Options':'nosniff','Cache-Control':'public,max-age=86400'});return res.end(bytes);
      }
      if(method==='GET'&&u.pathname.startsWith('/assets/')&&require('../backend/office-assets.cjs')(u.pathname,res))return;
      if(method==='GET'&&['/','/city-ui.mjs','/city.css','/integration.css','/integration.mjs','/map-ui.mjs','/map.css','/districts.json'].includes(u.pathname)){
        const files={'/city-ui.mjs':['city-ui.mjs','text/javascript'],'/city.css':['city.css','text/css'],'/':['index.html','text/html'],'/integration.css':['integration.css','text/css'],'/integration.mjs':['integration.mjs','text/javascript'],'/map-ui.mjs':['map-ui.mjs','text/javascript'],'/map.css':['map.css','text/css'],'/districts.json':['districts.json','application/json']};
        const [file,type]=files[u.pathname];res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});return res.end(fs.readFileSync(path.join(__dirname,file)));
      }
      if(method==='GET'&&u.pathname==='/api/v1/case')return send(res,200,{id:pkg.id,title:pkg.title,version:pkg.version});
      if(u.pathname==='/engine-client.mjs'&&method==='GET'){
        res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(__dirname,'client.mjs')));
      }
      if(u.pathname==='/health'&&method==='GET')return send(res,200,{status:'ok',apiVersion:1});
      if(u.pathname==='/api/v1/rooms'&&method==='POST'){
        const b=await body(req);if(!b||b.caseId!==pkg.id)err('not_found');
        const id=token(),actor='p_'+token().slice(0,20),secret=token(),invite=token();
        const r={id,inviteHash:hash(invite),credentials:{[hash(secret)]:actor},state:core.createState(pkg,actor)};
        persist(r);touch(r,actor);return send(res,201,{roomId:id,playerId:actor,token:secret,invite});
      }
      const cityAsset=/^\/api\/v1\/rooms\/([a-f0-9]{64})\/city\/(place-photo|route|address|cameras|image|rooms|baltic|interiors|life|faces|yards|frames)$/.exec(u.pathname);
      if(method==='GET'&&cityAsset){
        const r=rooms.get(cityAsset[1]),op=cityAsset[2];
        if(!r?.state.city)err('not_found');
        const actor=authenticate(req,r);touch(r,actor);
        if(op==='place-photo'){
          const place=pkg.world.city.places.find(a=>a.id===u.searchParams.get('place'));
          const view=u.searchParams.get('view');
          if(!mediaDir||!place||!city.known(r.state,place)||!['inside','outside'].includes(view)||view==='inside'&&city.current(r.state,pkg,actor).id!==place.id)err('not_found');
          const file=path.join(mediaDir,'locations',place.id+'-'+view+'.jpg');if(!fs.existsSync(file))err('not_found');
          res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
        }
        if(op==='route'){
          const from=city.current(r.state,pkg,actor),dest=pkg.world.city.places.find(a=>a.id===u.searchParams.get('place'));
          if(!dest||!city.known(r.state,dest))err('not_found');
          const road=await router.quote(from,dest);
          const fresh=rooms.get(r.id);
          if(city.current(fresh.state,pkg,actor).id!==from.id)err('version_conflict');
          return send(res,200,{...city.travel(from,dest,fresh.state,pkg,road),from:from.id,place:dest.id,geometry:road?.geometry||null,seconds:road?.seconds||null});
        }
        if(['address','cameras','image'].includes(op)){
          try{return send(res,200,await require('./public-city.cjs').load(op,u));}
          catch{return send(res,503,{error:'offline'});}
        }
        if(!mediaDir)err('not_found');
        if(op==='frames'){
          const loc=r.state.city.at[actor]||pkg.world.city.base;
          if(!r.state.city.frames.length&&!pkg.world.city.places.some(x=>x.id===loc&&x.space==='monitor'))err('not_found');
        }
        const file=path.join(mediaDir,op+'.png');if(!fs.existsSync(file))err('not_found');
        res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
        const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());return stream.pipe(res);
      }
      const asset=/^\/api\/v1\/rooms\/([a-f0-9]{64})\/evidence\/([a-zA-Z0-9_-]{1,64})\/attachment$/.exec(u.pathname);
      if(method==='GET'&&asset){
        const r=rooms.get(asset[1]);if(!r)err('not_found');const actor=authenticate(req,r);touch(r,actor);
        const e=pkg.evidence[asset[2]];
        if(!r.state.revealed.includes(asset[2])||!e?.attachment)err('not_found');
        const bytes=Buffer.from(e.attachment,'base64');
        res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(bytes);
      }
      const m=/^\/api\/v1\/rooms\/([a-f0-9]{64})\/(join|state|commands|search)$/.exec(u.pathname);
      if(!m)err('not_found');
      const roomId=m[1],op=m[2];
      if(op==='join'&&method==='POST'){
        const b=await body(req),r=rooms.get(roomId);if(!r)err('not_found');
        if(!b||typeof b.invite!=='string'||hash(b.invite)!==r.inviteHash)err('forbidden');
        const actor='p_'+token().slice(0,20),secret=token();
        const state=core.addPlayer(r.state,r.state.hostId,actor);
        const next={...r,state,credentials:{...r.credentials,[hash(secret)]:actor}};
        persist(next);touch(next,actor);return send(res,201,{roomId,playerId:actor,token:secret});
      }
      if(op==='state'&&method==='GET'){
        const r=rooms.get(roomId);if(!r)err('not_found');
        const actor=authenticate(req,r);touch(r,actor);return send(res,200,core.project(r.state,pkg,actor));
      }
      if(op==='search'&&method==='GET'){
        const r=rooms.get(roomId);if(!r)err('not_found');const actor=authenticate(req,r);touch(r,actor);
        const q=u.searchParams.get('q')||'',offset=Number(u.searchParams.get('offset')||0),limit=Number(u.searchParams.get('limit')||30);
        if(q.length>200||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)err('invalid_input');
        const projection=core.project(r.state,pkg,actor),norm=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
        const words=norm(q).trim().split(/\s+/).filter(Boolean),kind=u.searchParams.get('kind')||'posts';
        if(!['posts','evidence'].includes(kind))err('invalid_input');
        const profiles=new Map([...(projection.world?.profiles||[]),...projection.npcs].map(x=>[x.id,x.name]));
        const found=projection[kind].filter(x=>words.every(w=>norm([x.id,x.title,x.text,x.author,profiles.get(x.author),
          ...(x.comments||[]).flatMap(c=>[c.text,profiles.get(c.author)])].filter(Boolean).join(' ')).includes(w)));
        return send(res,200,{revision:projection.revision,total:found.length,offset,items:found.slice(offset,offset+limit)});
      }
      if(op==='commands'&&method==='POST'){
        const b=await body(req),r=rooms.get(roomId);if(!r)err('not_found');
        const actor=authenticate(req,r);touch(r,actor);
        let command=b;
        if(b?.type==='city.travel'&&r.state.city){
          if(Object.hasOwn(b,'road'))err('invalid_command');
          const old=r.state.processed.find(x=>x.actor===actor&&x.id===b.id);
          if(old){const prior=JSON.parse(old.payload);if(prior.type==='city.travel'&&prior.place===b.place&&prior.road)command={...b,road:prior.road};}
          else{
            const from=city.current(r.state,pkg,actor),dest=pkg.world.city.places.find(a=>a.id===b.place);
            const road=dest&&city.known(r.state,dest)&&router.get(from,dest);
            if(road)command={...b,road:{meters:road.meters,seconds:road.seconds}};
          }
        }
        const state=core.command(r.state,pkg,actor,command);
        if(state!==r.state)persist({...r,state});
        return send(res,200,core.project(state,pkg,actor));
      }
      err('not_found');
    }catch(e){
      const statuses={forbidden:403,not_found:404,room_full:409,version_conflict:409,measure_conflict:409,restricted:403,review_pending:409,idempotency_conflict:409,duplicate_id:409,case_closed:409,too_large:413,not_authorized:403,unavailable:409,invalid_reference:400,map_limit:409,invalid_input:400,invalid_command:400,unknown_command:400,invalid_evidence:400,invalid_report:400,invalid_player:400};
      const status=statuses[e.code]||500;
      if(!res.headersSent)send(res,status,{error:status===500?'internal_error':e.code});
    }
  });
  // Clock is server-controlled; restart pauses. No catch-up from wall clock.
  // Active clients poll state, and a lease expiration pauses advancement.
  let timer;
  if(autoClock)timer=setInterval(()=>{
    for(const r of rooms.values()){
      if(r.state.paused||r.state.finished)continue;
      try{
        const p=presence.get(r.id),active=p&&[...p.entries()].some(([actor,t])=>!r.state.players[actor]?.removed&&Date.now()-t<leaseMs);
        if(active)advance(r.id,1);
        else persist({...r,state:core.systemPause(r.state)});
      }catch(e){console.error('Engine clock storage failure');}
    }
  },minuteMs);
  server.on('close',()=>{clearInterval(timer);store?.close();});
  server.listen(port,host);
  return {server,advance};
}
module.exports={start};
if(require.main===module){
  const dir=process.env.PZ_ENGINE_DIR;
  if(!dir)throw Error('Set PZ_ENGINE_DIR to a private local data directory');
  const external=process.env.PZ_CASE_PATH;
  let packageData=require('./neutral-case-v2.cjs');
  if(external){const target=fs.realpathSync(external),root=fs.realpathSync(path.join(__dirname,'..'));if(target===root||target.startsWith(root+path.sep))throw Error('Private case must remain outside the repository');packageData=JSON.parse(fs.readFileSync(target,'utf8'));}
  const {server}=start({dir,packageData,mediaDir:external?path.join(path.dirname(external),'media'):undefined,port:8788,storage:process.env.PZ_STORAGE||'sqlite'});
  server.on('listening',()=>console.log('Neutral engine API: http://127.0.0.1:8788'));
}
