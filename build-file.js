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
    inventory_slots:list('inventory_slots').filter(g=>g&&g.inventory_id)
  };
}

const interval = entry => Array.isArray(entry.level_interval) ? entry.level_interval : [0,100];

// The ordered list of passive points, matched to tree nodes.
export function passiveRoute(build, tree) {
  const byId=new Map();
  for (const [key,node] of Object.entries(tree.nodes)) {
    if (node.asc && node.asc!==build.ascendancy) continue;
    byId.set(node.id,key);
    byId.set(key,key);
  }
  const stepOf = entry => Number(plain(entry.additional_text).match(/Allocation Step #(\d+)/)?.[1]) || null;
  const numbered=build.passives.every(stepOf);
  const seen=new Set(), missing=[];
  const route=build.passives
    .map((entry,index)=>({entry,index,step:stepOf(entry)}))
    .sort((a,b)=>numbered ? a.step-b.step : interval(a.entry)[0]-interval(b.entry)[0] || a.index-b.index)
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
