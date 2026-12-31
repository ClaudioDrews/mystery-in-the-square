/* Cross-language regression and localization coverage. */
const assert = require('node:assert/strict');
const {execFile} = require('node:child_process');
const fs = require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const pt=read('locales/pt-BR.json'), en=read('locales/en.json');
assert.deepEqual(Object.keys(pt.messages).sort(),Object.keys(en.messages).sort());
assert.deepEqual(Object.keys(pt.rules).sort(),Object.keys(en.rules).sort());
assert.deepEqual(Object.keys(pt.lead_lu),Object.keys(en.lead_lu));
for(const lang of [pt,en]) for(const [key,text] of Object.entries(lang.lead_lu)){
 assert.ok(Object.hasOwn(lang.messages,key),key);
 assert.deepEqual((text.match(/\{\w+\}/g)||[]).sort(),(lang.messages[key].match(/\{\w+\}/g)||[]).sort(),key);
}
// The tales: the same texts and as many lines in both languages, with the same places to fill in.
assert.deepEqual(Object.keys(pt.tale).sort(),Object.keys(en.tale).sort());
for(const [key,text] of Object.entries(pt.tale)){
 const other=en.tale[key],marks=t=>(String(t).match(/\{\w+\}/g)||[]).sort();
 assert.equal(Array.isArray(text),Array.isArray(other),key);
 assert.equal([].concat(text).length,[].concat(other).length,key);
 assert.deepEqual(marks(text),marks(other),key);
}
// The cases: the same shape in both languages, and the same name for the victim.
const shape=v=>v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='victim'?x:shape(x)])):typeof v;
assert.deepEqual(shape(pt.cases),shape(en.cases));assert.deepEqual(shape(pt.interviews),shape(en.interviews));
// The interrogation voice packs: same shape, lengths and placeholders in both languages.
assert.deepEqual(shape(pt.interrogation),shape(en.interrogation));
{
 const allowed={self:['place','when'],saw:['who','place','when'],gap:['from','to'],deny:['place','when']};
 for(const who of Object.keys(pt.interrogation)) for(const field of Object.keys(pt.interrogation[who])){
  const a=pt.interrogation[who][field], b=en.interrogation[who][field];
  assert.ok(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.length>0, who+'.'+field);
  for(let i=0;i<a.length;i++){
   const marks=t=>[...new Set(t.match(/\{\w+\}/g)||[])].sort();
   assert.deepEqual(marks(a[i]),marks(b[i]),who+'.'+field+'['+i+']');
   assert.deepEqual(marks(a[i]),(allowed[field]||[]).map(k=>'{'+k+'}').sort(),who+'.'+field+'['+i+'] marks');
  }
 }
}
// Every case has one motive per secret in both languages.
for(const id of Object.keys(pt.cases)){
 const m=pt.cases[id].motives, n=en.cases[id].motives;
 assert.ok(Array.isArray(m)&&Array.isArray(n)&&m.length===5&&n.length===5,id+' motives');
 for(const t of [...m,...n]) assert.ok(t.length>10&&!/[{}]/.test(t)&&!/[.]$/.test(t),id+' motive');
}
assert.deepEqual(shape(pt.period),shape(en.period));assert.deepEqual(shape(pt.strange),shape(en.strange));assert.deepEqual(shape(pt.campaign),shape(en.campaign));assert.deepEqual(Object.entries(pt.simoes.cases).map(([k,c])=>[k,c.passage]),Object.entries(en.simoes.cases).map(([k,c])=>[k,c.passage]));assert.deepEqual(Object.keys(pt.simoes.passages),Object.keys(en.simoes.passages));
// The old man on the bench: as many lines in both languages, short enough for his balloon, and never a name.
assert.deepEqual(shape(pt.bench),shape(en.bench));
for(const lang of [pt,en]) for(const [id,stages] of Object.entries(lang.bench)) for(const [stage,lines] of Object.entries(stages)){
 assert.ok(lines.length>1&&new Set(lines).size===lines.length,id+'.'+stage);
 for(const line of lines) assert.ok(line.length<120&&!/[{}]|\b(Niri|Lu|Cláudio|Bento|Tere[sz]a|Antônio|Orlanda|Milton|Emi|Rosa)\b/.test(line),id+'.'+stage+': '+line);
}
// The campaigns: the same places to fill in, text by text.
(function same(a,b,at){if(typeof a==='string'){const marks=t=>[...new Set(t.match(/\{\w+\}/g)||[])].sort();assert.deepEqual(marks(a),marks(b),at);assert.equal(!a,!b,at);}else for(const k in a){assert.equal([].concat(a[k]).length,[].concat(b[k]).length,at+k);same(a[k],b[k],at+k+'.');}})(pt.campaign,en.campaign,'');
for(const lang of [pt,en]) for(const rule of Object.values(lang.rules))new RegExp(rule.source,rule.flags);
// Small talk: the same subjects, with as many lines, in both languages; everybody has all the subjects.
assert.deepEqual(Object.keys(pt.talk).sort(),Object.keys(en.talk).sort());
for(const [key,lines] of Object.entries(pt.talk)){
 assert.equal(lines.length,en.talk[key].length,key);
 for(const lang of [pt,en]){assert.equal(new Set(lang.talk[key]).size,lines.length,key);for(const line of lang.talk[key])assert.ok(line.length>5&&line.length<260&&!/\{(?!victim\})/.test(line),key);}
}
for(const who of ['bento','fiscal','tereza','guri','leitor','lu','me'])for(const topic of Object.keys(pt.rules).filter(k=>k.startsWith('game.topic_')).map(k=>k.slice(11)).concat('unknown','wait'))
 assert.ok(pt.talk[`${who}.${topic}`],who+'.'+topic);
// The credits: every heading and note has its text, and what a licence asks for is there.
const credits=require('../src/credits.js');
for(const s of credits)for(const key of [s.key,s.note,...s.names.map(n=>Array.isArray(n)?n[1]:null)].filter(Boolean))assert.ok(en.messages['credits.'+key]&&pt.messages['credits.'+key],key);
for(const who of ['Pablo H Capovilla','Douglas','Eugenio Hansen','Scheridon','Godot'])assert.ok(JSON.stringify(credits).includes(who),who);
for(const f of ['engine','game','ai','prompts','ui']){
 const code=fs.readFileSync(path.join(root,'src',f+'.js'),'utf8');
 for(const [,key] of code.matchAll(/\bL\(["']([^"']+)["']\)/g))assert.ok(Object.hasOwn(en.messages,key),key);
 for(const [,key] of code.matchAll(/\bR\(["']([^"']+)["']\)/g))assert.ok(Object.hasOwn(en.rules,key),key);
}
// Each file stands on its own, so they run side by side; what they say comes out in this order.
// No more at once than the machine has cores for. The long files play one story each (ONLY).
const waiting=[];let room=Math.max(2,require('node:os').availableParallelism()-2);
const next=()=>{while(room&&waiting.length){room--;waiting.shift()();}};
const start=(file,lang,only,lead)=>new Promise((done,fail)=>{waiting.push(()=>execFile(process.execPath,[path.join(__dirname,file+'.test.js')],{env:{...process.env,...(lang&&{GAME_LANGUAGE:lang}),...(only&&{ONLY:only}),...(lead&&{LEAD:lead})},encoding:'utf8',maxBuffer:20*1024*1024},(error,out,err)=>{room++;next();error?fail(error):done({out,err});}));next();});
const Stories=require('../src/stories.js'),byStory={period:Object.keys(Stories.PERIOD),strange:Object.keys(require('../src/strange.js').NIGHTS).filter(id=>id!=='sonho'),campaigns:Object.keys(require('../src/campaigns.js').CASES).filter(id=>id!=='namorados')};
(async()=>{
const both=['pt-BR','en'];
const [a,b,...others]=await Promise.all([...both.map(lang=>start('engine',lang).then(({out,err})=>{process.stderr.write(err);return JSON.parse(out);})),
 ...['ai','godot-square','sound','music'].map(file=>start(file)),...['period','strange','campaigns'].flatMap(file=>byStory[file].flatMap(id=>both.map(lang=>start(file,lang,id)))),...['dream','valentine'].flatMap(file=>both.map(lang=>start(file,lang,'','lu'))),...['dream','valentine','cases','clear','stakeout','stories','investigation','visitors','things','stroll','goal','life'].flatMap(file=>both.map(lang=>start(file,lang)))]);
for(const {out,err} of others){process.stderr.write(err);process.stdout.write(out);}
assert.deepEqual(a,b);
const {createHash}=require('node:crypto');
const check=(snapshots,file,label)=>{
 const baseline=read(file);
 assert.equal(snapshots.length,baseline.fixtures.length);
 snapshots.forEach(({mode,...snapshot},i)=>{
  const f=baseline.fixtures[i];
  assert.equal(mode,f.mode==='avancado'?'advanced':f.mode);
  assert.equal(createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),f.sha256,`${label} regression: ${f.mode} seed ${f.seed}`);
 });
};
// --write-v15 re-records the historical rules after a change to the map they run on (the grid
// was rebuilt from the pixel-art square on 2026-12-13); the rules themselves stay those of v15.
if(process.argv.includes('--write-v15')){
 const old=read('tests/v15-baseline.json');
 const fixtures=a.v15.map(({mode,...snapshot},i)=>({mode:old.fixtures[i].mode,seed:snapshot.seed,sha256:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')}));
 fs.writeFileSync(path.join(root,'tests/v15-baseline.json'),JSON.stringify({sourceSha256:old.sourceSha256,note:'SHA-256 of JSON snapshots of the original v15 rules and verified route, on the square plan rebuilt from the pixel-art square (2026-12-13); no narrative text included.',fixtures},null,2)+'\n');
}
if(process.argv.includes('--write-current')){
 const fixtures=a.current.map(({mode,...snapshot})=>({mode,seed:snapshot.seed,sha256:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')}));
 fs.writeFileSync(path.join(root,'tests/current-baseline.json'),JSON.stringify({note:'SHA-256 of JSON snapshots of the current engine and verified route (v15 worlds; the route proof now includes HP drain from rain and darkness); no narrative text included.',fixtures},null,2)+'\n');
}
check(a.v15,'tests/v15-baseline.json','v15');
check(a.current,'tests/current-baseline.json','current');
console.log(`PASS: ${a.v15.length} original v15 baseline snapshots and verified routes (historical rules).`);
console.log(`PASS: ${a.current.length} current-rules baseline snapshots and verified routes.`);
console.log(`PASS: ${a.current.length} seed/mode pairs identical in both languages (${a.current.length*2} games per rule set).`);
console.log('PASS: all built-in crimes in both modes and languages, local conversation and model response validators.');
console.log('PASS: OpenRouter failures, retries and request limit (fake network).');
console.log(`PASS: ${Object.keys(en.messages).length} message keys and ${Object.keys(en.rules).length} language rules in each locale.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
