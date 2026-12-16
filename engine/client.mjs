/* Browser adapter for the independent engine. No scenario data or answers. */
export class EngineClient {
  constructor({base='',fetcher=globalThis.fetch.bind(globalThis)}={}) {
    this.base=base.replace(/\/$/,'');this.fetcher=fetcher;this.session=null;
    this.state=null;this.queue=Promise.resolve();this.listeners=new Set();
  }
  async request(method,path,body,session=this.session) {
    const headers={Accept:'application/json'};
    if(body!==undefined)headers['Content-Type']='application/json';
    if(session?.token)headers.Authorization='Bearer '+session.token;
    const r=await this.fetcher(this.base+path,{method,headers,cache:'no-store',...(body===undefined?{}:{body:JSON.stringify(body)})});
    const result=await r.json();
    if(!r.ok)throw Object.assign(Error(result.error||'http_error'),{status:r.status,code:result.error});
    return result;
  }
  route(op){if(!this.session)throw Error('no_session');return '/api/v1/rooms/'+encodeURIComponent(this.session.roomId)+'/'+op;}
  async create(caseId) {const s=await this.request('POST','/api/v1/rooms',{caseId},null);await this.attach(s);return s;}
  async join(roomId,invite) {const s=await this.request('POST','/api/v1/rooms/'+encodeURIComponent(roomId)+'/join',{invite},null);await this.attach(s);return s;}
  async attach(s) {
    if(!s||!/^[a-f0-9]{64}$/.test(s.roomId)||!/^[a-f0-9]{64}$/.test(s.token))throw Error('invalid_session');
    this.session={...s};this.state=null;return this.refresh();
  }
  onChange(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
  accept(state,session) {
    if(this.session!==session)return state;
    if(!this.state||state.revision>=this.state.revision){
      this.state=state;
      for(const listener of this.listeners)listener(state);
    }
    return this.state;
  }
  async refresh(){const session=this.session;return this.accept(await this.request('GET',this.route('state'),undefined,session),session);}
  command(type,fields={},id=globalThis.crypto.randomUUID()){
    const session=this.session,path=this.route('commands');
    const payload={...structuredClone(fields),type,id};
    // Same command ID can be explicitly retried after a network error.
    const run=async()=>{if(this.session!==session)throw Error('session_changed');return this.accept(await this.request('POST',path,payload,session),session);};
    const next=this.queue.then(run,run);this.queue=next.catch(()=>{});return next;
  }
  async search(q,{kind='posts',offset=0,limit=30}={}){return this.request('GET',this.route('search')+'?'+new URLSearchParams({q,kind,offset,limit}));}
  clear(){this.session=null;this.state=null;this.listeners.clear();}
}
// Render a retained snapshot, not an OS screenshot. Source and version remain visible.
export async function capturePNG(capture,{name='Archiwum materiałów'}={}){
  if(!capture||typeof capture.text!=='string')throw Error('invalid_capture');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=1000;ctx.font='25px system-ui';
  const lines=[];
  const transcript=[capture.text,...(capture.comments||[]).map(c=>(c.name||c.author)+' · '+(c.date||c.at)+' — '+c.text)];
  for(const para of transcript.join('\n').split('\n')){
    let line='';
    for(const word of para.split(/\s+/)){
      if(ctx.measureText(line+' '+word).width>850&&line){lines.push(line);line='';}
      if(ctx.measureText(word).width>850){for(const char of word){if(ctx.measureText(line+char).width>850){lines.push(line);line='';}line+=char;}}
      else line+=(line?' ':'')+word;
    }
    lines.push(line);
  }
  canvas.height=Math.max(350,220+lines.length*40);
  ctx.fillStyle='#18201f';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#f0e8d7';ctx.font='bold 30px system-ui';ctx.fillText(name,55,60);
  ctx.font='20px system-ui';ctx.fillText('Źródło: '+capture.source+' • wersja '+capture.version,55,112);
  ctx.fillText('Utrwalono: minuta sesji '+capture.at+' • '+(capture.name||capture.author)+' • '+(capture.date||''),55,147,890);
  ctx.font='25px system-ui';lines.forEach((line,i)=>ctx.fillText(line,55,200+i*40));
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('png_failed')),'image/png'));
}
