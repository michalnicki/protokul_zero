'use strict';
const own=(o,k)=>Object.hasOwn(o,k);
const fail=code=>{throw Object.assign(Error(code),{code});};
const check=(v,code='invalid_input')=>{if(!v)fail(code);};
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(x)&&!['constructor','prototype'].includes(x);
const categories=['event','witness','suspect','camera','evidence','vehicle','observation','other'];
const statuses=['unverified','verified','excluded'];
function visible(s,actor,k){return typeof k==='string'&&own(s.notes,k)&&(s.notes[k].visibility==='team'||s.notes[k].owner===actor);}
function validate(s,p,actor,c){
 check(typeof c.title==='string'&&c.title.trim().length>0&&c.title.length<=120&&typeof c.description==='string'&&c.description.length<=3000);
 check(Number.isFinite(c.lat)&&Number.isFinite(c.lng)&&c.lat>=54.1&&c.lat<=54.8&&c.lng>=18.0&&c.lng<=19.2);
 check(categories.includes(c.category)&&statuses.includes(c.status)&&['team','private'].includes(c.visibility));
 for(const [key,allowed] of [['evidence',k=>s.revealed.includes(k)],['npcs',k=>own(p.npcs,k)],['notes',k=>visible(s,actor,k)&&(c.visibility==='private'||s.notes[k].visibility==='team')],['captures',k=>own(s.captures,k)&&(s.captures[k].visibility==='team'||c.visibility==='private'&&s.captures[k].owner===actor)]]){
  check(Array.isArray(c[key])&&c[key].length<=12&&c[key].every(k=>id(k)&&allowed(k)),'invalid_reference');
 }
 check(typeof c.photo==='string'&&c.photo.length<=44000);
 if(c.photo){
  check(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(c.photo));
  const b=Buffer.from(c.photo.slice(23),'base64');check(b.length<=33000&&b.length>=4&&b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217);
 }
 return {title:c.title.trim(),description:c.description,lat:c.lat,lng:c.lng,category:c.category,status:c.status,visibility:c.visibility,evidence:[...new Set(c.evidence)],npcs:[...new Set(c.npcs)],notes:[...new Set(c.notes)],captures:[...new Set(c.captures)],photo:c.photo};
}
function apply(s,p,actor,c){
 if(!c.type.startsWith('map.'))return false;
 s.mapPins??={};const pins=s.mapPins;check(id(c.key));
 if(c.type==='map.create'){
  check(!own(pins,c.key),'duplicate_id');check(Object.keys(pins).length<120,'map_limit');
  pins[c.key]={id:c.key,owner:actor,version:1,created:s.minute,updated:s.minute,...validate(s,p,actor,c)};
 }else{
  check(own(pins,c.key),'not_found');const x=pins[c.key];
  check(x.visibility==='team'||x.owner===actor,'not_found');check(x.version===c.version,'version_conflict');
  if(c.type==='map.delete'){delete pins[c.key];}
  else if(c.type==='map.update'){
   const fields=validate(s,p,actor,c);
   check(x.owner===actor||fields.visibility===x.visibility,'forbidden');
   pins[c.key]={...x,...fields,version:x.version+1,updated:s.minute};
  }else fail('unknown_command');
 }
 return true;
}
function project(s,actor){return Object.values(s.mapPins||{}).filter(x=>x.visibility==='team'||x.owner===actor).map(x=>structuredClone(x));}
module.exports={apply,project};
