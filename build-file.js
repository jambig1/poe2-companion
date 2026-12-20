// Reads the game's Build Planner file (.build), as Maxroll's
// "Export Build Planner (GGG)" button and poe.ninja produce it,
// and turns it into what the companion needs.

const plain = value => String(value||'').replace(/<[^>]*>/g,'').replace(/[{}]/g,'')
  .replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key);

// Mobalytics names charm slots Charm1 from 0; Maxroll uses Trinket1 from 2.
// A unique may come as its name alone. Drop slots that say nothing.
function normaliseGear(g) {
  const text=String(g.additional_text||'').trim();
  const unique=String(g.unique_name||'').trim();
  if (!text && !unique) return null;
  const entry={...g,additional_text:text||`${unique}\nUnique item`};
  if (/^Charm\d/.test(g.inventory_id)) Object.assign(entry,{inventory_id:'Trinket1',slot_x:(Number(g.slot_x)||0)+2});
  return entry;
}

export function parseBuildFile(text) {
  let raw;
  try { raw=JSON.parse(String(text).replace(/^\uFEFF/,'')); }
  catch { throw new Error('This isn’t a build file. Choose the .build file from Maxroll’s “Export Build Planner (GGG)” button.'); }
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) throw new Error('This file doesn’t contain a build.');
  const list = key => Array.isArray(raw[key]) ? raw[key] : [];
  if (!list('passives').length && !list('skills').length) throw new Error('This file has no passives or skills to follow.');
  const ascendancy=String(raw.ascendancy||'');
  const className=String(raw.class||ascendancy.replace(/\d+\w?$/,''));
  if (!className) throw new Error('The file doesn’t say which class or Ascendancy it’s for.');
  return {
    name:plain(raw.name).trim()||'Imported build',
    author:plain(raw.author).trim(),
    link:typeof raw.link==='string'&&/^https:\/\//.test(raw.link)?raw.link:'',
    description:String(raw.description||''),
    ascendancy, className,
    passives:list('passives').filter(p=>p&&p.id!==undefined),
    skills:list('skills').filter(s=>s&&s.id),
    inventory_slots:list('inventory_slots').filter(g=>g&&g.inventory_id).map(normaliseGear).filter(Boolean),
    ...(raw.ordered===true?{ordered:true}:{}),
    ...(Array.isArray(raw.stages)?{stages:raw.stages}:{})
  };
}

// What a stage file covers, read from its file name or build name:
// a level range ("Level 14-51", "Level 52+") or an act ("Act 3 - …").
function stageOf(...labels) {
  for (const label of labels) {
    const text=String(label||'');
    const span=text.match(/(?:level|lvl|lv)?\s*(\d{1,3})\s*[-–—]\s*(\d{1,3})/i);
    if (span && +span[1]<=+span[2] && +span[2]<=100 && !/act\s*\d+\s*[-–—]\s*\d/i.test(text)) return {range:[+span[1],+span[2]]};
    const open=text.match(/(\d{1,3})\s*\+/);
    if (open && +open[1]<=100) return {range:[+open[1],100]};
  }
  for (const label of labels) {
    const act=String(label||'').match(/\bact\s*(\d{1,2})\b/i);
    if (act) return {act:+act[1]};
  }
  return null;
}
const stageLabel = /^\s*(?:act\s*\d{1,2}|level\s*\d{1,3}\s*(?:[-–—]\s*\d{1,3}|\+)(?:\s*\([^)]*\))?)\s*[-–—:|·]\s*/i;
const commonName = names => {
  const words=names.map(n=>n.replace(stageLabel,'').split(/\s+/));
  const shared=[];
  for (let i=0;words.every(w=>w[i]!==undefined&&w[i]===words[0][i]);i++) shared.push(words[0][i]);
  return shared.join(' ').replace(/[\s\-–—:(|·]+$/,'');
};
const requirement = entry => interval(entry)[0];
const gearSlot = g => g.inventory_id+':'+(g.slot_x||0)+':'+(g.slot_y||0);
const gearText = g => String(g.additional_text||'').trim();

// Acts carry no levels, so estimate where each one ends from the highest
// level requirement among the gems and gear it introduces.
function actRanges(stages) {
  const seen=new Set();
  let end=0;
  stages.forEach((stage,i)=>{
    const fresh=[
      ...stage.build.skills.flatMap(s=>[s,...(s.support_skills||[])]).filter(e=>!seen.has(e.id)),
      ...stage.build.inventory_slots.filter(g=>!seen.has(gearSlot(g)+gearText(g)))
    ];
    stage.build.skills.forEach(s=>[s,...(s.support_skills||[])].forEach(e=>seen.add(e.id)));
    stage.build.inventory_slots.forEach(g=>seen.add(gearSlot(g)+gearText(g)));
    const highest=Math.max(0,...fresh.map(requirement).filter(n=>n<100));
    const start=end+1;
    end=i===stages.length-1 ? 100 : Math.max(highest,start);
    stage.range=[start,end];
  });
}

// Guides such as Mobalytics export one file per stage (Act 1, levels 14–51,
// 52+). Join them into one levelling route: each stage's gems apply to its
// own levels, gear stays until the next stage's item is wearable, and
// passives keep the order they first appear in.
export function mergeBuildFiles(files, label='') {
  const stages=files.map(({name,text})=>{
    const build=parseBuildFile(text);
    return {build,...stageOf(name,build.name)};
  });
  if (stages.length===1) return stages[0].build;
  const classes=new Set(stages.map(s=>s.build.className+'/'+s.build.ascendancy));
  if (classes.size>1) throw new Error('These files are for different classes or Ascendancies. Choose the stage files of one build.');
  let estimated=false;
  if (stages.every(s=>s.range)) {
    stages.sort((a,b)=>a.range[0]-b.range[0]);
    stages.forEach((stage,i)=>{ // stretch stages so they meet with no gap
      if (i===0) stage.range[0]=0;
      stage.range[1]=i===stages.length-1 ? 100 : stages[i+1].range[0]-1;
    });
  } else if (stages.every(s=>s.act)) {
    stages.sort((a,b)=>a.act-b.act);
    actRanges(stages);
    estimated=true;
  } else throw new Error('Couldn’t tell which stage each file is. Keep the names the guide gives the files, such as “Act 2” or “Level 14-51”, or import one file.');

  const passives=new Map();
  for (const {build,range} of stages) {
    for (const {entry} of passiveRoute({...build,ordered:false},{nodes:{}},true)) {
      const id=String(entry.id);
      if (!passives.has(id)) passives.set(id,{...entry,level_interval:[range[0],range[1]]});
      else passives.get(id).level_interval[1]=range[1];
    }
  }
  // A gem shows from its requirement within its stage; supports follow their skill.
  const within=(entry,[low,high])=>{
    const range=[Math.max(requirement(entry),low),Math.min(interval(entry)[1],high)];
    return range[0]<=range[1] ? {...entry,level_interval:range} : null;
  };
  const skills=stages.flatMap(({build,range})=>build.skills.map(skill=>within(skill,range)).filter(Boolean)
    .map(skill=>({...skill,support_skills:(skill.support_skills||[]).map(s=>within(s,skill.level_interval)).filter(Boolean)})));
  // Gear: each stage shows the items its file lists, from the stage's first level
  // until a later stage changes the slot. The level an item needs goes in its notes.
  const timeline=new Map();
  for (const {build,range} of stages) for (const g of build.inventory_slots) {
    const slot=gearSlot(g), list=timeline.get(slot)||[];
    if (list.at(-1)?.text===gearText(g)) continue;
    list.push({start:range[0],text:gearText(g),entry:g});
    timeline.set(slot,list);
  }
  const inventory=[...timeline.values()].flatMap(list=>list
    .sort((a,b)=>a.start-b.start)
    .map((item,i)=>({...item.entry,level_interval:[item.start,list[i+1]?list[i+1].start-1:100],
      additional_text:item.text+(requirement(item.entry)>1?`\nRequires level ${requirement(item.entry)}`:'')}))
    .filter(g=>g.level_interval[0]<=g.level_interval[1]));
  const first=stages[0].build;
  return {
    ...first,
    name:label||commonName(stages.map(s=>s.build.name))||first.name,
    description:first.description||(estimated?`Imported from ${stages.length} act files. Each act’s levels are estimated from the gear and gem requirements it introduces: ${stages.map(s=>`Act ${s.act} ${s.range[0]}–${s.range[1]===100?'+':s.range[1]}`).join(', ')}.`:''),
    passives:[...passives.values()],
    skills, inventory_slots:inventory,
    stages:stages.map(s=>({label:s.act?`Act ${s.act}`:`Levels ${s.range[0]}–${s.range[1]}`,range:s.range})),
    ordered:true
  };
}

// Reads a .zip of stage files, as Mobalytics downloads them, using the
// browser's built-in decompression. Returns [{name,text}] for .build files.
export async function readZip(buffer) {
  const bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let end=bytes.length-22;
  while (end>=0 && view.getUint32(end,true)!==0x06054b50) end--;
  if (end<0) throw new Error('This zip file couldn’t be read.');
  const count=view.getUint16(end+10,true);
  let at=view.getUint32(end+16,true);
  const files=[], decode=new TextDecoder();
  for (let i=0;i<count;i++) {
    if (view.getUint32(at,true)!==0x02014b50) throw new Error('This zip file couldn’t be read.');
    const method=view.getUint16(at+10,true), size=view.getUint32(at+20,true);
    const nameLength=view.getUint16(at+28,true), extra=view.getUint16(at+30,true), comment=view.getUint16(at+32,true);
    const local=view.getUint32(at+42,true);
    const name=decode.decode(bytes.subarray(at+46,at+46+nameLength));
    at+=46+nameLength+extra+comment;
    if (!/\.(build|json)$/i.test(name) || name.endsWith('/')) continue;
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    const data=bytes.subarray(start,start+size);
    let content;
    if (method===0) content=data;
    else if (method===8) content=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else throw new Error('This zip file uses a compression the app can’t open. Unzip it and choose the files inside.');
    files.push({name:name.split('/').at(-1),text:decode.decode(content)});
  }
  if (!files.length) throw new Error('There are no .build files in this zip.');
  return files;
}

const interval = entry => Array.isArray(entry.level_interval) ? entry.level_interval : [0,100];

// The ordered list of passive points, matched to tree nodes.
export function passiveRoute(build, tree, entriesOnly=false) {
  const byId=new Map();
  for (const [key,node] of Object.entries(tree.nodes)) {
    if (node.asc && node.asc!==build.ascendancy) continue;
    byId.set(node.id,key);
    byId.set(key,key);
  }
  const stepOf = entry => Number(plain(entry.additional_text).match(/Allocation Step #(\d+)/)?.[1]) || null;
  const numbered=!build.ordered && build.passives.every(stepOf);
  const seen=new Set(), missing=[];
  const ordered=build.passives
    .map((entry,index)=>({entry,index,step:stepOf(entry)}))
    .sort((a,b)=>build.ordered ? a.index-b.index : numbered ? a.step-b.step : interval(a.entry)[0]-interval(b.entry)[0] || a.index-b.index);
  if (entriesOnly) return ordered;
  const route=ordered
    .filter(({entry})=>{
      const key=byId.get(String(entry.id));
      if (!key) {missing.push(String(entry.id));return false;}
      if (seen.has(key)) return false;
      seen.add(key);return true;
    })
    .map(({entry,step},i)=>({step:numbered?step:i+1,key:byId.get(String(entry.id)),export:entry,until:interval(entry)[1]}));
  return {route,missing};
}

// The tree as this class sees it: its own Ascendancy, overrides and art.
export function treeForBuild(build, tree) {
  const classIndex=tree.classes.findIndex(c=>c.name===build.className);
  const overrides=tree.overrides[build.className]||{};
  const nodes={};
  let main, asc;
  for (const [key,node] of Object.entries(tree.nodes)) {
    if (node.asc && node.asc!==build.ascendancy) continue;
    const view={...node,...overrides[key],asc:Boolean(node.asc)};
    if (node.kind==='start') {
      if (node.classes?.includes(classIndex)) {main=key;view.name=build.className;}
      else view.name='';
    }
    if (node.kind==='ascStart' && node.asc===build.ascendancy) asc=key;
    nodes[key]=view;
  }
  const sheet='background-'+build.className.toLowerCase();
  const prefix='class'+build.className+':Class';
  const art=tree.atlases[sheet] ? {sheet,main:prefix+'0',asc:prefix+(parseInt(build.ascendancy.replace(/^\D+/,''))||1)} : null;
  return {
    nodes, art, start:{main,asc}, atlases:tree.atlases,
    edges:tree.edges.filter(([a,b])=>nodes[a]&&nodes[b])
  };
}

export function ascendancyName(build, tree) {
  return tree?.classes.find(c=>c.name===build.className)?.ascendancies[build.ascendancy] || build.className;
}
