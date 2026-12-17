'use strict';
// Run locally only. Writes a spoiler-containing report OUTSIDE the repo; stdout contains counts only.
const fs=require('node:fs'),path=require('node:path');
const core=require('../engine/core.cjs');
const root=fs.realpathSync(path.join(__dirname,'..'));
const source=process.env.PZ_CASE_PATH;
if(!source)throw Error('Set PZ_CASE_PATH to the private case file');
const file=fs.realpathSync(source);
const outside=x=>x!==root&&!x.startsWith(root+path.sep);
if(!outside(file))throw Error('Private case must remain outside the repository');
const raw=JSON.parse(fs.readFileSync(file,'utf8'));core.validatePackage(raw);
const facts=Object.fromEntries(raw.facts.map(f=>[f.id,f.text]));
const rows=raw.npcs.map(n=>({name:n.name,role:n.role,location:raw.world?.city?.people?.[n.id],opening:['intro','context','observe'].map(entry=>({entry,assigned:n.replies.find(r=>r.entry===entry)?.topic||null})),paths:n.replies.map(r=>({question:r.topic||r.match,match:r.match,answer:facts[r.fact],requires:r.requires||null,after:r.after||[],aliases:r.aliases||[],entry:r.entry||null,unlocks:r.unlock||null,review:!r.entry&&!r.requires&&!r.after?.length?'Check whether the question assumes knowledge not yet acquired':null})),confrontations:(n.confrontations||[]).map(r=>({evidence:r.evidence,answer:facts[r.fact],unlock:r.unlock||null}))}));
const output=path.join(path.dirname(file),'DIALOGUE_REVIEW_PRIVATE.json');
if(!outside(output)||fs.existsSync(output)&&!outside(fs.realpathSync(output)))throw Error('Report must remain private');
fs.writeFileSync(output,JSON.stringify({warning:'SPOILERS — do not open as player',npcs:rows},null,2),{flag:'w',mode:0o600});
console.log('Private dialogue inventory created. Characters:',rows.length,'authored paths:',rows.reduce((n,r)=>n+r.paths.length,0),'confrontations:',rows.reduce((n,r)=>n+r.confrontations.length,0));
