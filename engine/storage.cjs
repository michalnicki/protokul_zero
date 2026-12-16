'use strict';
// A single-process transactional store. Production deployment requires separate review.
const fs=require('node:fs'),path=require('node:path');
function openStore(dir,validate){
 const {DatabaseSync}=require('node:sqlite');
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const dbPath=path.join(dir,'engine.sqlite');
 const fd=fs.openSync(dbPath,'a',0o600);fs.closeSync(fd);
 const db=new DatabaseSync(dbPath);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, payload TEXT NOT NULL);');
 const upsert=db.prepare('INSERT INTO rooms(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload');
 const select=db.prepare('SELECT id,payload FROM rooms');
 const get=db.prepare('SELECT id FROM rooms WHERE id=?');
 // Import v1 JSON saves exactly once. Originals are preserved. Validate all before commit.
 const files=fs.readdirSync(dir).filter(x=>/^[a-f0-9]{64}\.json$/.test(x));
 db.exec('BEGIN IMMEDIATE');
 try{
  for(const name of files){
   const id=name.slice(0,-5);
   if(get.get(id))continue;
   const r=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));validate(r,id);
   upsert.run(id,JSON.stringify(r));
  }
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');db.close();throw e;}
 return {
  list(){return select.all().map(row=>{const r=JSON.parse(row.payload);validate(r,row.id);return r;});},
  save(r){validate(r,r.id);upsert.run(r.id,JSON.stringify(r));},
  close(){db.close();}
 };
}
module.exports={openStore};
