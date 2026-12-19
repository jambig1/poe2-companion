// Reads the game's Build Planner file (.build), as Maxroll's
// "Export Build Planner (GGG)" button and poe.ninja produce it,
// and turns it into what the companion needs.

const plain = value => String(value||'').replace(/<[^>]*>/g,'').replace(/[{}]/g,'')
  .replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key);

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
    inventory_slots:list('inventory_slots').filter(g=>g&&g.inventory_id),
    ...(raw.ordered===true?{ordered:true}:{})
  };
}

// Level range a stage file covers, read from its file name or build name,
// e.g. "Level 14-51" or "Level 52+". Files without one cover every level.
function stageRange(...labels) {
  for (const label of labels) {
    const text=String(label||'');
    const span=text.match(/(\d{1,3})\s*[-–—]\s*(\d{1,3})/);
    if (span && +span[1]<=+span[2] && +span[2]<=100) return [+span[1],+span[2]];
    const open=text.match(/(\d{1,3})\s*\+/);
    if (open && +open[1]<=100) return [+open[1],100];
  }
  return null;
}
const clamp = (entry,[low,high]) => {
  const [first,last]=interval(entry);
  const range=[Math.max(first,low),Math.min(last,high)];
  return range[0]<=range[1] ? {...entry,level_interval:range} : null;
};
const commonName = names => {
  const words=names.map(n=>n.split(/\s+/));
  const shared=[];
  for (let i=0;words.every(w=>w[i]!==undefined&&w[i]===words[0][i]);i++) shared.push(words[0][i]);
  return shared.join(' ').replace(/[\s\-–—:(|·]+$/,'');
};

// Guides such as Mobalytics export one file per stage (Act 1, levels 14–51,
// 52+). Join them into one levelling route: each stage's gems and gear apply
// to its own levels, and passives keep the order they first appear in.
export function mergeBuildFiles(files) {
  const stages=files.map(({name,text})=>{
    const build=parseBuildFile(text);
    return {build,file:name,range:stageRange(name,build.name)};
  });
  if (stages.length===1) return stages[0].build;
  const classes=new Set(stages.map(s=>s.build.className+'/'+s.build.ascendancy));
  if (classes.size>1) throw new Error('These files are for different classes or Ascendancies. Choose the stage files of one build.');
  if (stages.some(s=>!s.range)) throw new Error('Couldn’t tell which levels each file covers. Keep the stage names Mobalytics gives the files, such as “Level 14-51”, or import one file.');
  stages.sort((a,b)=>a.range[0]-b.range[0]);
  stages.forEach((stage,i)=>{ // stretch stages so they meet with no gap
    if (i===0) stage.range[0]=0;
    if (i===stages.length-1) stage.range[1]=100;
    else stage.range[1]=stages[i+1].range[0]-1;
  });
  const passives=new Map();
  for (const {build,range} of stages) {
    for (const {entry} of passiveRoute({...build,ordered:false},{nodes:{}},true)) {
      const id=String(entry.id);
      if (!passives.has(id)) passives.set(id,{...entry,level_interval:[range[0],range[1]]});
      else passives.get(id).level_interval[1]=range[1];
    }
  }
  const within=(list,range)=>list.map(e=>clamp(e,range)).filter(Boolean);
  const first=stages[0].build;
  return {
    ...first,
    name:commonName(stages.map(s=>s.build.name))||first.name,
    passives:[...passives.values()],
    skills:stages.flatMap(({build,range})=>within(build.skills,range)
      .map(skill=>({...skill,support_skills:within(skill.support_skills||[],skill.level_interval)}))),
    inventory_slots:stages.flatMap(({build,range})=>within(build.inventory_slots,range)),
    ordered:true
  };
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
