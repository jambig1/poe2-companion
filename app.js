import {acts} from './campaign.js?v=21';
import {guideExtras} from './extras.js?v=21';
import {createTree} from './tree.js?v=21';
import {parseBuildFile,mergeBuildFiles,readZip,passiveRoute,treeForBuild,ascendancyName} from './build-file.js?v=21';
import {artRows,buildArt} from './build-art.js';
import {gearImages} from './gear-images.js';
import {judge,compareItems,parseItemText,itemsFromReading,photoPrompt,parseMods,fieldsFor,fieldLabel,isRange,slotKind,guideHit} from './item-check.js?v=21';
import {characterSheet,itemPrompt,findPrompt,playPrompt,chatMessages,answerHTML,safeSources,adviceError} from './advisor.js?v=21';

const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain = value => String(value||'').replace(/<[^>]*>/g,'').replace(/[{}]/g,'').replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key);
const tabs = ['Now','Tree','Gems','Gear','Campaign','Guide','Build'];
// Tab bar pictures, drawn on a 24px grid. Build is opened from the header.
const tabIcons = {
  Now:'<path d="M4 20 16.5 7.5M14 4l6-1-1 6-3.5 2.5-4-4zM4.5 14.5l5 5"/>',
  Tree:'<circle cx="12" cy="12" r="2.6"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18.500" cy="18.500" r="2"/><path d="m6.500 6.500 3.600 3.600M17.500 7.400l-3.600 2.900M7.300 17.500l2.900-3.600M17 17l-3.100-3.100"/>',
  Gems:'<path d="M7 4h10l4 6-9 11L3 10zM3 10h18M9 10l3 11 3-11-3-6z"/>',
  Gear:'<path d="M12 3 4.500 6v5.500c0 4.500 3 7.800 7.500 9.500 4.500-1.700 7.500-5 7.500-9.500V6zM12 3v18M4.500 11.500h15"/>',
  Campaign:'<path d="M6 21V4M6 4.500c4-2.500 7 2 12 0v9c-5 2-8-2.500-12 0"/>',
  Guide:'<path d="M4 5h16v11h-9l-4.500 4v-4H4zM8 9h8M8 12h5"/>'
};
const view = $('#view');
const level = $('#level');
const activeBuildKey = 'active-build';
const accents = {Violet:'#a695ff',Blue:'#6ab4ff',Pink:'#ff8cb8',Orange:'#ffa163',Silver:'#dedee6'};
const bundledLink = 'https://maxroll.gg/poe2/planner/5b9x6007';

let storageOK = true;
const readStorage = key => {
  try { return JSON.parse(localStorage.getItem(key)||'null'); }
  catch { storageOK=false; return null; }
};
const writeStorage = (key,value) => {
  try { value===null ? localStorage.removeItem(key) : localStorage.setItem(key,JSON.stringify(value)); return true; }
  catch { storageOK=false; return false; }
};
// In-page replacement for confirm(), which embedded and sandboxed viewers block.
function ask(message, ok='Continue') {
  const dialog=$('#ask');
  dialog.querySelector('p').textContent=message;
  dialog.querySelector('[value=ok]').textContent=ok;
  dialog.returnValue='';
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='ok'),{once:true}));
}
const accentName = () => {const saved=readStorage('accent');return Object.hasOwn(accents,saved)?saved:'Violet';};
function applyAccent(name=accentName()) {document.documentElement.style.setProperty('--accent',accents[name]);}
applyAccent();
let storageKey, state;
let build, extras, tree, data, route, steps, treeView, selected, asc = false, sequenceOpen = false, importNote = '';
function loadState() {
  // The bundled build keeps the key the companion has always used.
  storageKey = build.link===bundledLink ? 'dagger-v2' : 'progress:'+(build.link||build.name);
  const prefs=readStorage(storageKey)||{};
  const legacyTab={Combat:'Guide',Progress:'Build',Builds:'Build'}[prefs.tab];
  state = {
    level: Math.min(100,Math.max(1,Number(prefs.level)||1)),
    tab: tabs.includes(prefs.tab) ? prefs.tab : legacyTab || 'Now',
    ownedGear: prefs.ownedGear && typeof prefs.ownedGear==='object' && !Array.isArray(prefs.ownedGear) ? prefs.ownedGear : {},
    done: prefs.done && typeof prefs.done==='object' ? prefs.done : {},
    act: Math.min(acts.length-1,Math.max(0,Number(prefs.act)||0)),
    asks: Array.isArray(prefs.asks) ? prefs.asks.filter(entry=>entry?.q&&entry.a).slice(-8) : [],
    playGuide: prefs.playGuide?.text ? prefs.playGuide : null
  };
}
const save = () => {
  try { localStorage.setItem(storageKey,JSON.stringify(state)); storageOK = true; }
  catch {storageOK=false;}
  $('#status').textContent = storageOK ? '' : 'Browser storage is unavailable. Progress may be lost when you close this page.';
};
const getJSON = async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load '+url);
  return response.json();
};
const interval = entry => Array.isArray(entry.level_interval) ? entry.level_interval : [0,100];
const atLevel = entry => {
  const [first,last]=interval(entry);
  return first<=state.level && last>=state.level;
};
const markKey = step => 'p'+step;
const complete = ({step}) => Boolean(state.done[markKey(step)]);
const isAsc = key => Boolean(data?.nodes[key]?.asc);
const nextGlobal = () => route.find(p=>!complete(p));
const sceneRoute = () => route.filter(p=>isAsc(p.key)===asc);
const sceneNext = () => sceneRoute().find(p=>!complete(p));
const allocationName = p => data?.nodes[p.key]?.name || String(p.export.id);
const ascName = () => ascendancyName(build,tree);
const checkbox = (id,title,desc='',icon='') => `<label class="task ${state.done[id]?'done':''}"><input type="checkbox" data-key="${escape(id)}" ${state.done[id]?'checked':''}>${icon}<span>${escape(title)}${desc?`<small>${escape(desc)}</small>`:''}</span></label>`;
// Icons for any item or gem, from assets/icons.json (see tools/build-icons.py).
let icons=null;
const iconKey = name => String(name).toLowerCase().replace(/[^a-z0-9]/g,'');
const iconFile = (group,name) => icons?.[group]?.[iconKey(name)];
// Icons are bundled in packs (assets/icons/<n>.json) so only a few small files load.
// A pack loads the first time one of its icons is needed, then the view redraws.
const iconPacks=new Map();
let iconRedraw=0;
function iconSrc(file) {
  if (!file||!icons?.packs) return '';
  const pack=parseInt(file,36)%icons.packs;
  const loaded=iconPacks.get(pack);
  if (loaded && !(loaded instanceof Promise)) return loaded[file]||'';
  if (!loaded) iconPacks.set(pack,getJSON(`./assets/icons/${pack}.json?v=${icons.version}`).then(data=>{
    iconPacks.set(pack,data);
    clearTimeout(iconRedraw);
    iconRedraw=setTimeout(()=>{if (!document.activeElement?.matches('input:not([type=checkbox]),textarea,select')) render();},30);
  },()=>iconPacks.set(pack,{})));
  return '';
}
// Names and descriptions from the game files (see tools/build-gems.py).
let gemInfo=null;
const gemText = id => gemInfo?.[id.split('/').at(-1)]?.[1]||'';
// The first sentences only, for lists where the full text would crowd out the rest.
const gemBrief = id => {
  const [first='',...rest]=gemText(id).match(/[^.]+\.?/g)||[];
  return rest.reduce((text,next)=>text.length+next.length<=150?text+next:text+'\u0000',first).split('\u0000')[0];
};
function art(key, variant='') {
  const match=buildArt[key];
  if (!match) {
    const name=gemName(key), file=iconFile('gems',name)||iconFile('gems',name.replace(/ (I|II|III)$/,''))||iconFile('gems',name+' I');
    const src=iconSrc(file);
    if (src) return `<img class="build-art gem-icon ${variant}" src="${src}" alt="" aria-hidden="true">`;
    return `<span class="build-art gem-placeholder ${variant}" aria-hidden="true">${escape(name.charAt(0))}</span>`;
  }
  const [column,row]=match;
  return `<span class="build-art ${variant}" aria-hidden="true" style="--art-x:${column/7*100}%;--art-y:${row/(artRows-1)*100}%;--art-rows:${artRows*100}%"></span>`;
}
function gemName(id) {
  if (gemInfo?.[id.split('/').at(-1)]) return gemInfo[id.split('/').at(-1)][0];
  if (buildArt[id]) return buildArt[id][2];
  const player=id.match(/SkillGemPlayerDefault(\w+)$/);
  if (player) return `${player[1]} attack (default)`;
  return id.split('/').at(-1).replace(/^(SkillGem|SupportGem)(Ascendancy)?/,'')
    .replace(/([a-z])([A-Z])/g,'$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2')
    .replace(/Martial Tempo/g,'Rapid Attacks').replace(/Arcane Tempo/g,'Rapid Casting')
    .replace(/Concentrated Effect/g,'Concentrated Area').replace(/Magnified Effect/g,'Magnified Area')
    .replace(/Lightning Infusion/g,'Lightning Attunement').replace(/Primal Armament/g,'Elemental Armament')
    .replace(/Ingenuity/g,'Cooldown Recovery').replace(/ One$/,' I').replace(/ Two$/,' II').replace(/ Three$/,' III');
}

/* ---------- Tree ---------- */
const nodeStats = key => (data?.nodes[key]?.stats||[]).map(plain).join('. ');
const statLines = key => {const stats=data?.nodes[key]?.stats||[];return stats.length?`<ul class="stat-lines">${stats.map(line=>`<li>${escape(plain(line))}</li>`).join('')}</ul>`:'';};
function syncTree(snap=false, animate=true) {
  const next=sceneNext(), allNext=nextGlobal(), sceneSteps=sceneRoute();
  const count=sceneSteps.filter(complete).length;
  $('#tree-top').innerHTML=`<div class="heading"><div><h2>${next?escape(allocationName(next)):'Route complete'}</h2>
    <p class="muted">${next?`Step ${next.step} of ${route.length}. `:''}${count} of ${sceneSteps.length} ${asc?'Ascendancy':'passive'} points taken.</p></div>
    <div class="controls">${next?'<button class="primary" data-action="mark-next">Mark as taken</button>':''}${allNext&&next!==allNext?`<button data-action="next-world">Go to step ${allNext.step}</button>`:''}</div></div>${next?statLines(next.key):''}`;
  for (const button of view.querySelectorAll('[data-scene]')) button.setAttribute('aria-pressed',String((button.dataset.scene==='asc')===asc));
  $('#sequence-list').innerHTML=sceneSteps.map(p=>`<div class="row step-row">${checkbox(markKey(p.step),p.step+'. '+allocationName(p),nodeStats(p.key))}<button data-node="${p.key}" aria-label="Show step ${p.step} on the tree">Show</button></div>`).join('');
  showDetails();
  treeView.update({scene:asc,allocated:new Set(route.filter(complete).map(p=>p.key)),next:next?.key,selected,animate},snap);
}
function showDetails() {
  const node=data.nodes[selected];
  const allocation=steps.get(selected);
  const panel=$('#tree-details');
  if (!node) {
    panel.innerHTML='<p class="muted">Tap any point to read what it does.</p>';
    return;
  }
  const bonuses=node.stats.map(s=>`<li>${escape(plain(s))}</li>`).join('');
  const note=allocation ? plain(allocation.export.additional_text).replace(/^\s*Allocation Step #\d+\s*/,'').trim() : '';
  panel.innerHTML=`<div class="heading"><h3>${escape(node.name)}</h3>${allocation?`<small>Step ${allocation.step}, ${complete(allocation)?'taken':'in the guide'}</small>`:''}</div>
    ${bonuses?`<ul>${bonuses}</ul>`:'<p class="muted">No passive bonuses listed for this node.</p>'}
    ${node.variants?.length?`<details><summary>Game data variants</summary><ol>${node.variants.map(stats=>`<li>${stats.map(stat=>escape(plain(stat))).join('<br>')}</li>`).join('')}</ol></details>`:''}
    ${note?`<pre>${escape(note)}</pre>`:''}${allocation?checkbox(markKey(allocation.step),'I’ve taken this point'):''}`;
}
function renderTree() {
  if (!data) {
    view.innerHTML='<div class="panel"><h2>Allocation order</h2><p>The official tree data could not be loaded. Reload to retry the interactive map.</p></div>';
    return;
  }
  if (!route.length) {
    view.innerHTML='<div class="panel"><h2>No passive route</h2><p>This build file has no passive points that match the tree.</p></div>';
    return;
  }
  const next=nextGlobal();
  if (next) asc=isAsc(next.key);
  selected=sceneNext()?.key;
  view.innerHTML=`<section class="panel tree-panel"><div id="tree-top"></div>
    <div class="segment" aria-label="Tree"><button data-scene="passive">Passive tree</button><button data-scene="asc">${escape(ascName())}</button></div>
    <div class="viewport"><canvas id="tree" tabindex="0" aria-label="Passive skill tree. Pan with arrow keys and zoom with plus or minus. The step list below gives keyboard access to the guide’s points."></canvas>
      <div class="map-tools"><button data-action="zoom-in" aria-label="Zoom in">+</button><button data-action="zoom-out" aria-label="Zoom out">−</button><button data-action="overview">All</button><button data-action="focus">Next</button></div></div>
    <div class="legend"><span class="gold">In the guide</span><span class="done">Taken</span><span class="next-dot">Next</span></div>
    <div id="tree-details" class="tree-details" aria-live="polite"></div>
    <details id="sequence" ${sequenceOpen?'open':''}><summary>All steps in order</summary><div id="sequence-list"></div></details></section>`;
  $('#sequence').ontoggle=e=>{sequenceOpen=e.target.open;};
  treeView=createTree($('#tree'),data,key=>{
    selected=key;showDetails();
    treeView.update({scene:asc,allocated:new Set(route.filter(complete).map(p=>p.key)),next:sceneNext()?.key,selected});
  });
  syncTree(true,false);
}

/* ---------- Campaign ---------- */
const actKey = (act,i) => `campaign-${act+1}-${i+1}`;
const actDone = (act,tasks) => tasks.filter((_,i)=>state.done[actKey(act,i)]).length;
function renderCampaign() {
  const [name,tasks]=acts[state.act], count=actDone(state.act,tasks);
  view.innerHTML=`<div class="chips act-chips" aria-label="Select act">${acts.map(([,tasks],i)=>`<button data-act="${i}" aria-pressed="${state.act===i}">Act ${i+1}<small>${actDone(i,tasks)} of ${tasks.length}</small></button>`).join('')}</div>
    <section class="panel"><h2>${name}</h2><p class="muted">Permanent rewards and main steps in act ${state.act+1}. ${count===tasks.length?'All done.':`${tasks.length-count} left.`}</p>
    ${tasks.map(([task,location],i)=>checkbox(actKey(state.act,i),task,location)).join('')}
    <p class="links"><a href="https://waypost.gg/poe-2/campaign">Campaign walkthrough</a><a href="https://www.poe2forge.com/guides/path-of-exile-2-permanent-bonuses/">All permanent rewards</a></p></section>`;
}

/* ---------- Gems ---------- */
const gemMatch = pos => e => interval(e)[0]<=pos && interval(e)[1]>=pos;
function gemsAt(pos) {
  const match=gemMatch(pos);
  return build.skills.filter(match).map(g=>({id:g.id,supports:(g.support_skills||[]).filter(match).map(s=>s.id)}));
}
// Where the current bracket starts and where the next one begins.
function gemBracket(pos=state.level) {
  const inside=build.skills.filter(gemMatch(pos)).map(interval);
  if (!inside.length) return {prev:null,next:null};
  const start=Math.max(...inside.map(r=>r[0])), end=Math.min(...inside.map(r=>r[1]));
  const later=build.skills.flatMap(g=>[g,...(g.support_skills||[])]).map(interval).map(r=>r[0]).filter(s=>s>pos);
  const next=later.length?Math.min(...later):end<100?end+1:null;
  return {prev:start>1?start-1:null,next,start:Math.max(1,start),end:next?next-1:100};
}
function gemDiff(fromPos,toPos) {
  const before=gemsAt(fromPos), after=gemsAt(toPos);
  const skillSet=list=>new Set(list.map(g=>g.id));
  const supportSet=list=>new Set(list.flatMap(g=>g.supports.map(s=>g.id+'|'+s)));
  const [beforeSkills,afterSkills,beforeSupports,afterSupports]=[skillSet(before),skillSet(after),supportSet(before),supportSet(after)];
  return {
    addedSkills:[...afterSkills].filter(id=>!beforeSkills.has(id)),
    removedSkills:[...beforeSkills].filter(id=>!afterSkills.has(id)),
    addedSupports:[...afterSupports].filter(k=>!beforeSupports.has(k)&&beforeSkills.has(k.split('|')[0])),
    removedSupports:[...beforeSupports].filter(k=>!afterSupports.has(k)&&afterSkills.has(k.split('|')[0])),
    newSupportKeys:new Set([...afterSupports].filter(k=>!beforeSupports.has(k)))
  };
}
function gemDiffList(diff) {
  const item=(cls,text,id,variant='support-art')=>`<li class="${cls}">${art(id,variant)}<span>${text}${cls==='gain'&&gemText(id)?`<small class="what">${escape(gemBrief(id))}</small>`:''}</span></li>`;
  const sup=k=>k.split('|');
  const family=k=>{const [g,id]=sup(k);return g+'|'+gemName(id).replace(/ [IVX]+$/,'');};
  const upgrades=diff.removedSupports.map(old=>[old,diff.addedSupports.find(k=>family(k)===family(old))]).filter(([,k])=>k);
  const paired=new Set(upgrades.flat());
  const rows=[
    ...upgrades.map(([old,k])=>{const [g,s]=sup(k);return item('gain',`<strong>Upgrade</strong> ${escape(gemName(sup(old)[1]))} to ${escape(gemName(s))} <small>on ${escape(gemName(g))}</small>`,s);}),
    ...diff.addedSkills.map(id=>item('gain','<strong>Add</strong> '+escape(gemName(id)),id,'')),
    ...diff.removedSkills.map(id=>item('loss','<strong>Drop</strong> '+escape(gemName(id)),id,'')),
    ...diff.addedSupports.filter(k=>!paired.has(k)).map(k=>{const [g,s]=sup(k);return item('gain',`<strong>Add</strong> ${escape(gemName(s))} <small>on ${escape(gemName(g))}</small>`,s);}),
    ...diff.removedSupports.filter(k=>!paired.has(k)).map(k=>{const [g,s]=sup(k);return item('loss',`<strong>Remove</strong> ${escape(gemName(s))} <small>from ${escape(gemName(g))}</small>`,s);})
  ];
  return rows.length?`<ul class="gem-diff">${rows.join('')}</ul>`:'<p class="muted">No gem changes.</p>';
}
function gemChangesPanel(compact=false) {
  const pos=state.level, bracket=gemBracket(pos);
  const current=bracket.prev!==null?gemDiff(bracket.prev,pos):null;
  const upcoming=bracket.next!==null?gemDiff(pos,bracket.next):null;
  return `<section class="panel gem-changes"><div class="heading"><h2>${current?`Gem changes from level ${bracket.start}`:'Your first gems'}</h2>${compact?'<button type="button" class="quiet" data-goto="Gems">All gems</button>':''}</div>
    ${current?gemDiffList(current):`<p class="muted">Socket the skills ${compact?'on the Gems tab':'below'} as you find them.</p>`}
    ${upcoming?`<details ${bracket.next-pos<=3?'open':''}><summary>Coming at level ${bracket.next}</summary>${gemDiffList(upcoming)}</details>`:'<p class="muted">This is the guide’s final setup.</p>'}</section>`;
}
function renderGems() {
  const gems=[...new Map(build.skills.filter(atLevel).map(g=>[JSON.stringify(g),g])).values()];
  const bracket=gemBracket();
  const fresh=bracket.prev!==null?gemDiff(bracket.prev,state.level):null;
  const isNew=(skill,support)=>fresh&&(support?fresh.newSupportKeys.has(skill+'|'+support):fresh.addedSkills.includes(skill));
  const badge='<em class="new-badge">New</em>';
  view.innerHTML=`${gemChangesPanel()}
    <h2 class="section-title">Skills at level ${state.level}</h2><p class="muted">Tick each gem once it’s socketed.</p>
    <div class="gem-list">${gems.map(g=>`<article class="panel gem${isNew(g.id)?' is-new':''}"><div class="gem-head">${checkbox('gem'+g.id,gemName(g.id),'',art(g.id))}${isNew(g.id)?badge:''}</div>
    ${gemText(g.id)?`<p class="gem-text">${escape(gemText(g.id))}</p>`:''}
    ${(g.support_skills||[]).filter(atLevel).map(s=>checkbox(g.id+s.id,gemName(s.id)+(isNew(g.id,s.id)&&!isNew(g.id)?' (new)':''),gemText(s.id),art(s.id,'support-art'))).join('')}
    ${g.additional_text?`<pre>${escape(plain(g.additional_text))}</pre>`:''}</article>`).join('')||'<p>The build file has no gems for this level.</p>'}</div>`;
}

/* ---------- Gear ---------- */
const equipmentSlots = [
  ['main','Main hand','Weapon'],['helm','Helmet','Helm1'],['off','Off hand','Offhand'],
  ['left-ring','Ring 1','Ring1'],['chest','Body armour','BodyArmour1'],['amulet','Amulet','Amulet1'],
  ['gloves','Gloves','Gloves1'],['belt','Belt','Belt1'],['right-ring','Ring 2','Ring2'],['boots','Boots','Boots1'],
  ['life','Life flask','Flask1:0'],['charm1','Charm 1','Trinket1:2'],['charm2','Charm 2','Trinket1:3'],
  ['charm3','Charm 3','Trinket1:4'],['mana','Mana flask','Flask1:1']
];
// Gear stages come from the level brackets in the build file.
function gearStages() {
  if (build.stages?.length) return build.stages.map(({label,range},i)=>{
    const start=Math.max(1,range[0]);
    return {id:'s'+start,level:start,label:`${label} · ${start}${range[1]>=100?'+':'–'+range[1]}`,notes:extras?.gearNotes?.[start]||[]};
  });
  const starts=[...new Set(build.inventory_slots.map(g=>Math.max(1,interval(g)[0])))].sort((a,b)=>a-b);
  return starts.map((start,i)=>{
    const end=starts[i+1]?starts[i+1]-1:null;
    return {id:'s'+start,level:start,label:end?`${start}–${end}`:`${start}+`,notes:extras?.gearNotes?.[start]||[]};
  });
}
const automaticGearStage = stages => [...stages].reverse().find(stage=>stage.level<=state.level)||stages[0];
let weaponSet=1, selectedGear='main', gearView='owned', gearStage='auto';
const ownedSlot = id => ['main','off'].includes(id) ? id+'-'+weaponSet : id;
// Slot pictures when the exact item has no icon, so every slot shows something.
const slotIcons = {Helm:'helmet',BodyArmour:'body',Gloves:'gloves',Boots:'boots',Ring:'ring',Amulet:'amulet',Belt:'belt',Trinket:'charm'};
const weaponIcons = [[/knife|dagger|kris|dirk|stiletto|blade/i,'obsidian dagger'],[/wand/i,'wand'],[/staff/i,'staff'],[/focus/i,'focus'],[/shield|buckler|targe/i,'shield']];
const itemIcon = base => iconFile('uniques',base)||iconFile('items',base)||iconFile('items',base.replace(/^Runeforged /,''));
const ownedArt = item => itemArt(item.title)||itemArt(item.base);
const itemArt = base => Object.hasOwn(gearImages,base) ? gearImages[base] : iconSrc(itemIcon(base));
function genericArt(base, type) {
  if (type==='Flask') return iconSrc(icons?.fallbacks?.[/mana/i.test(base)?'mana flask':'life flask']);
  if (type==='Weapon'||type==='Offhand') {
    const hit=weaponIcons.find(([pattern])=>pattern.test(base));
    if (!hit) return '';
    return iconSrc(icons?.fallbacks?.[hit[1]]||iconFile('items',hit[1]));
  }
  return iconSrc(icons?.fallbacks?.[slotIcons[type]]);
}
const generalSources = {
  Weapon:'Look for this base in area loot or check town weapon vendors as you level. If you trade, search by base and the stats listed.',
  Offhand:'Look for this base in area loot or check town vendors as you level. If you trade, search by base and the stats listed.',
  Flask:'Check town flask stock and pick up higher-tier flasks as you progress. Replace yours when the new flask gives better recovery.',
  Trinket:'Look for this charm in campaign loot or trade for the base. Keep the charm that counters the ailment you are facing.',
  Ring:'Check jewellery drops, vendor stock or trade. Compare the listed stats and your resistances.',
  Amulet:'Check jewellery drops, vendor stock or trade. Compare attributes, life and resistances.'
};
function gearSource(item) {
  const advice=generalSources[item.type] || 'Check area loot and town vendors for a usable base, or search for the base on trade. Prioritise the listed stats when comparing alternatives.';
  return `<h4>Where to look</h4><p>${advice}</p>`;
}
const gearKey = g => 'gear'+g.inventory_id+interval(g)[0]+':'+g.slot_x+':'+g.slot_y;
function gearItem(g) {
  const [title,...notes]=plain(g.additional_text).split(/\r?\n/);
  const base=title.replace(/ \([^)]* Base\)$/,'').replace(/^Runeforged /,'');
  const type=g.inventory_id.replace(/\d+$/,''), known=Object.hasOwn(gearImages,base)||Boolean(itemIcon(base));
  return {title,base,notes:notes.join('\n').trim(),src:known?itemArt(base):genericArt(base,type),generic:!known,key:gearKey(g),type};
}
const compareReasons = {
  Weapon:'Compare damage per second first. At similar damage, weigh critical chance, attack or cast speed and useful skill levels.',
  Offhand:'Compare this item on its own. A stronger base with weak modifiers can still be a downgrade.',
  BodyArmour:'Compare life, resistances and defences. Check that you keep enough Spirit for the skills you use.',
  Helm:'Look for life and resistances you need, then compare your defences.',
  Gloves:'Compare the damage stats the guide lists first, then life and resistances.',
  Boots:'Check movement speed before swapping. Then compare life and resistances.',
  Belt:'Compare life, resistances and the charm or flask benefits you use.',
  Ring:'Compare the damage stats the guide lists, then resistances and attributes.',
  Amulet:'Check your attribute requirements before swapping, then weigh life, resistances and useful skill levels.',
  Flask:'Compare recovery and charge modifiers against your current flask.',
  Trinket:'Choose the protection you need for the area or boss you are fighting.'
};
function gearTargets(targetLevel) {
  const gear=build.inventory_slots.filter(g=>{const [first,last]=interval(g);return first<=targetLevel&&last>=targetLevel;});
  return new Map(gear.map(g=>[/^(Flask|Trinket)/.test(g.inventory_id)?g.inventory_id+':'+g.slot_x:g.inventory_id,gearItem(g)]));
}
// The guide's item for a slot that can be worn now. Early in an act the new
// target may still need a higher level, so the one before it is the fair test.
function wearableTarget(id, set=1) {
  const key=equipmentSlots.find(([slot])=>slot===id)[2];
  const wanted=key==='Weapon'||key==='Offhand'?key+set:key;
  const list=build.inventory_slots.filter(g=>(/^(Flask|Trinket)/.test(g.inventory_id)?g.inventory_id+':'+g.slot_x:g.inventory_id)===wanted&&interval(g)[0]<=state.level)
    .sort((a,b)=>interval(b)[0]-interval(a)[0]).map(gearItem);
  const needs=item=>Number(item.notes.match(/^Requires level (\d+)/m)?.[1])||bases?.weapons?.[item.base]?.[6]||0;
  return list.find(item=>needs(item)<=state.level)||list[0];
}
let bases=null, candidate=null, pasteNote='';
/* Photos: inside Claude the app can ask Claude to read an item from a picture. */
let reader=null, photo={busy:'',note:'',error:false};
async function connectReader() {
  try {
    const sample=await window.claude?.use?.('sample');
    if (!sample) return;
    const limits=await sample.limits();
    adviser=sample;canSearch=Boolean(limits.webSearch);
    if (limits.images) reader=sample;
    if (state&&['Now','Gear','Guide'].includes(state.tab)&&!document.activeElement?.matches('input,textarea,select')) render();
  } catch {}
}
/* Advice: Claude explains items, writes the play guide and answers questions. */
let adviser=null, canSearch=false, advice=null, askDraft='';
const resistNames=[['fire','Fire'],['cold','Cold'],['lightning','Lightning'],['chaos','Chaos']];
const wornItems = () => equipmentSlots.map(([id,label])=>({id,label,item:state.ownedGear[['main','off'].includes(id)?id+'-1':id]})).filter(({item})=>item);
const itemStats = item => item.stats||parseMods(item.notes)||{};
function gearResists() {
  const total={fire:0,cold:0,lightning:0,chaos:0};
  for (const {item} of wornItems()) {
    const stats=itemStats(item);
    for (const key of Object.keys(total)) total[key]+=(Number(stats[key])||0)+(key==='chaos'?0:Number(stats.allRes)||0);
  }
  return total;
}
const itemWords = item => [item.title,item.base&&item.base!==item.title?item.base:'',item.unique?'(unique)':'',item.notes||Object.entries(itemStats(item)).map(([key,value])=>`${fieldLabel(key)}: ${Array.isArray(value)?value.join('-'):value}`).join('\n')].filter(Boolean).join('\n');
const oneLine = text => String(text).split(/\n+/).map(line=>line.trim()).filter(Boolean).join('; ');
const htmlWords = html => {const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('.what').forEach(node=>node.remove());return [...doc.querySelectorAll('li')].map(li=>li.textContent.trim()).join('; ')||'none';};
function sheet() {
  const bracket=gemBracket(), resists=gearResists();
  const gems=[...new Map(build.skills.filter(atLevel).map(g=>[g.id,g])).values()];
  return characterSheet({
    level:state.level,className:build.className,ascendancy:ascName(),build:extras?.title||build.name,author:extras?.author||build.author,
    notes:plain(build.description).trim(),
    skills:gems.map(g=>({name:gemName(g.id),text:gemText(g.id),supports:(g.support_skills||[]).filter(atLevel).map(s=>gemName(s.id))})),
    nextGems:bracket.next?{level:bracket.next,text:htmlWords(gemDiffList(gemDiff(state.level,bracket.next)))}:null,
    points:`${route.filter(complete).length} of ${route.length}`,
    passives:route.filter(p=>!complete(p)).slice(0,5).map(p=>`${allocationName(p)}: ${nodeStats(p.key)}`),
    gear:wornItems().map(({id,label,item})=>{const verdict=verdictFor(id);return `${label}: ${oneLine(itemWords(item)).slice(0,500)}${verdict?` [app's score: ${verdict.title}]`:''}`;}),
    targets:equipmentSlots.map(([id,label])=>{const item=wearableTarget(id);return item?`${label}: ${item.title}. ${oneLine(item.notes).slice(0,260)}`:'';}),
    resists:resistNames.map(([key,label])=>`${label} ${resists[key]}%`).join(', ')
  });
}
// One question at a time. The answer streams into [data-answer], wherever the
// view currently shows it, and `keep` stores it once it is complete.
async function consult(id, input, keep, search=false) {
  if (!adviser||advice?.busy) return;
  const key=storageKey, controller=new AbortController(), run={id,busy:true,text:'',error:'',controller};
  advice=run;render();
  try {
    const result=await adviser(input,{signal:controller.signal,cache:false,...(search&&canSearch?{webSearch:true}:{}),
      onText:({text})=>{run.text=text;const box=view.querySelector(`[data-answer="${CSS.escape(id)}"]`);if (box) box.innerHTML=answerHTML(text);}});
    if (!result?.text?.trim()) throw new Error('empty');
    run.busy=false;advice=null;
    if (key===storageKey) {keep({text:result.text.slice(0,6000),level:state.level,sources:safeSources(result.sources)});save();}
  } catch (error) {
    run.busy=false;
    if (controller.signal.aborted) advice=null;
    else run.error=adviceError(error);
  }
  if (!document.activeElement?.matches('#view input:not([type=checkbox]),#view textarea')) render();
  else view.querySelector(`[data-advice="${CSS.escape(id)}"]`)?.replaceWith(document.createRange().createContextualFragment(adviceBox(id)));
}
const answerBlock = ({text,sources}) => `<div class="answer">${answerHTML(text)}${sources?.length?`<p class="sources">Sources: ${sources.map(s=>`<a href="${escape(s.url)}" target="_blank" rel="noopener">${escape(s.title)}</a>`).join(', ')}</p>`:''}</div>`;
// The answer area for one question: running, failed, finished or a button to ask.
function adviceBox(id, saved=null, action='', label='') {
  const mine=advice?.id===id?advice:null;
  if (mine?.busy) return `<div class="advice" data-advice="${id}"><p class="thinking" role="status">Claude is ${canSearch&&/^ask|^play/.test(id)?'looking this up':'thinking'}…</p><div class="answer" data-answer="${id}">${answerHTML(mine.text)}</div><button type="button" class="quiet" data-action="stop-advice">Stop</button></div>`;
  const error=mine?.error?`<p class="import-note error" role="status">${escape(mine.error)}</p>`:'';
  const button=(text,cls='')=>adviser&&action?`<button type="button" class="${cls}" data-action="${action}" ${advice?.busy?'disabled':''}>${text}</button>`:'';
  if (saved?.text) return `<div class="advice" data-advice="${id}">${answerBlock(saved)}${error}<div class="advice-foot"><small>Claude’s opinion at level ${saved.level}. It can be wrong.</small>${button('Ask again','quiet')}</div></div>`;
  return error||button('x')?`<div class="advice" data-advice="${id}">${error}${button(label,'wide')}</div>`:`<div data-advice="${id}"></div>`;
}
function askQuestion(question) {
  const text=question.trim().slice(0,600);
  if (!text||!adviser||advice?.busy) return;
  askDraft='';
  if (state.tab!=='Guide') {state.tab='Guide';window.scrollTo({top:0});}
  const history=state.asks;
  consult('ask',chatMessages(sheet(),history,text),answer=>{state.asks=[...history,{q:text,a:answer.text,level:answer.level,sources:answer.sources}].slice(-8);},true);
  if (advice) {advice.question=text;render();}
}
const askForm = placeholder => adviser?`<form id="ask-form" class="ask-form"><label class="visually-hidden" for="ask-input">Ask Claude about your character</label><textarea id="ask-input" name="q" rows="1" maxlength="600" placeholder="${escape(placeholder)}">${escape(askDraft)}</textarea><button type="submit" class="primary" ${advice?.busy?'disabled':''}>Ask</button></form>`:'';
async function shrinkPhoto(file) {
  const url=URL.createObjectURL(file);
  try {
    const image=await createImageBitmap(file).catch(()=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('open'));img.src=url;}));
    const scale=Math.min(1,1800/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('open')),'image/jpeg',.88));
  } finally {URL.revokeObjectURL(url);}
}
const photoError = error => error?.message==='open'?'That picture couldn’t be opened. Try a screenshot or a JPEG.'
  :({not_granted:'Claude needs your permission to read photos. Try again and allow it, or type the numbers in.',rate_limited:'You’ve hit your Claude usage limit for now. Try again later, or type the numbers in.'})[error?.code]||'The photo couldn’t be read. Check your connection and try again.';
const slotGroup = id => /ring/.test(id)?'ring':/^charm/.test(id)?'charm':id;
const fitsSlot = (slot, id) => slotGroup(slot)===slotGroup(id)||slot==='main'&&id==='off'&&slotKind('off',wearableTarget('off',weaponSet),bases)==='weapon';
// Where an item from a batch of photos goes: the slot already holding it, then an empty one.
function slotForItem(item, used) {
  const options=equipmentSlots.map(([id])=>id).filter(id=>fitsSlot(item.slot,id)&&!used.has(id)).sort((a,b)=>(b==='main')-(a==='main'));
  return options.find(id=>state.ownedGear[ownedSlot(id)]?.title===item.title)||options.find(id=>!state.ownedGear[ownedSlot(id)])||options[0];
}
function tidyItem({slot,equipped,...item}) {
  const known=[...Object.keys(gearImages),...Object.keys(bases?.weapons||{}),...Object.keys(bases?.flasks||{}),...build.inventory_slots.map(g=>gearItem(g).base)];
  return {...item,base:known.find(name=>name.toLowerCase()===item.base.toLowerCase())||item.base};
}
async function readPhotos(files, single) {
  if (!reader||photo.busy||!files.length) return;
  const chosen=selectedGear, set=weaponSet, finding=candidate, key=storageKey, used=new Set(), saved=[], problems=[];
  const show=()=>{if (key===storageKey&&state.tab==='Gear') renderGear();};
  for (const [i,file] of files.entries()) {
    photo={busy:files.length>1?`Reading photo ${i+1} of ${files.length}…`:'Reading your photo…',note:'',error:false,single};show();
    const name=files.length>1?`Photo ${i+1}: `:'';
    try {
      const reading=await reader.json(photoPrompt,{images:[await shrinkPhoto(file)],cache:false});
      if (key!==storageKey||weaponSet!==set) {photo={busy:'',note:'',error:false};show();return;}
      let items=itemsFromReading(reading,bases);
      if (!items.length) {problems.push(name+'no item details found. Get the whole tooltip in the picture, straight on and in focus.');continue;}
      if (finding) {
        if (candidate!==finding) break;
        // The game shows the worn item beside a new one, so take the new one.
        const item=items.filter(item=>fitsSlot(item.slot,chosen)).sort((a,b)=>(a.equipped===true)-(b.equipped===true))[0];
        if (!item) problems.push(`that’s for ${slotLabel(items[0].slot).toLowerCase()}, not ${slotLabel(chosen).toLowerCase()}.`);
        else candidate.item=tidyItem(item);
        break;
      }
      // Only save worn gear when a picture shows a worn item and a new one together.
      if (items.some(item=>item.equipped===true)) items=items.filter(item=>item.equipped!==false);
      for (const item of items) {
        const id=single&&fitsSlot(item.slot,chosen)&&!used.has(chosen)?chosen:slotForItem(item,used);
        if (!id) {problems.push(`${item.title}: no free slot for it.`);continue;}
        used.add(id);state.ownedGear[ownedSlot(id)]=tidyItem(item);saved.push(id);
      }
      save();
    } catch (error) {
      problems.push(name+photoError(error));
      if (['not_granted','rate_limited'].includes(error?.code)) break;
    }
  }
  const sentence=text=>text.charAt(0).toUpperCase()+text.slice(1);
  photo={busy:'',single,error:problems.length>0,note:[saved.length?`Added ${saved.map(id=>slotLabel(id).toLowerCase()).join(', ')}.`:'',...problems.map(sentence)].filter(Boolean).join(' ')};
  if (saved.length&&selectedGear===chosen) selectedGear=saved[0];
  show();
  if (key===storageKey&&state.tab==='Gear'&&(saved.length===1||finding?.item)) view.querySelector('.equipped-detail')?.scrollIntoView({block:'nearest'});
}
const photoButton = (label, many) => reader?`<label class="button-link primary file-pick photo-pick ${photo.busy?'is-busy':''}">${photo.busy||label}<input type="file" accept="image/*" data-photo="${many?'many':'one'}" class="visually-hidden" ${many?'multiple':''} ${photo.busy?'disabled':''}></label>`:'';
const photoRead = item => item?.photo?`<details class="photo-read" ${item.unclear?'open':''}><summary>What was read from the photo</summary>${item.unclear?`<p class="import-note error">${item.unclear===1?'One line was':item.unclear+' lines were'} too blurry to read. Retake the photo or add it below.</p>`:''}<pre>${escape([item.title,item.base!==item.title?item.base:'',item.notes].filter(Boolean).join('\n'))}</pre></details>`:'';
const poisonBuild = () => /poison/i.test(build.name)||build.skills.some(skill=>[skill,...(skill.support_skills||[])].some(gem=>/poison/i.test(gem.id)));
const checkContext = (id, set=1) => ({slot:id,target:wearableTarget(id,set),level:state.level,bases,poison:poisonBuild(),hit:guideHit(wearableTarget('main'),bases,state.level)});
const verdictFor = (id, set=1) => judge({...checkContext(id,set),item:state.ownedGear[['main','off'].includes(id)?id+'-'+set:id]});
const slotLabel = id => equipmentSlots.find(([slot])=>slot===id)[1];
// Weakest first. Weapons matter most, so a weak one goes ahead of equally weak armour.
const upgradeOrder = () => equipmentSlots.map(([id])=>({id,verdict:verdictFor(id)}))
  .filter(({verdict})=>verdict&&['soon','replace'].includes(verdict.verdict))
  .sort((a,b)=>a.verdict.ratio-(a.id==='main'?.25:0)-b.verdict.ratio+(b.id==='main'?.25:0));
function gearTip() {
  const saved=id=>state.ownedGear[['main','off'].includes(id)?id+'-1':id];
  if (!saved('main')) return {slot:'main',view:'owned',action:'Add my weapon',title:'Check your weapon',text:`${reader?'Take a photo of it':'Copy a few numbers from its tooltip'} and the app will tell you whether to keep it.`};
  const [worst]=upgradeOrder();
  if (worst) return {slot:worst.id,view:'owned',action:'See why',title:`Upgrade your ${slotLabel(worst.id).toLowerCase()} first`,text:worst.verdict.reason};
  const missing=equipmentSlots.find(([id])=>!saved(id)&&wearableTarget(id));
  if (missing) return {slot:missing[0],view:'owned',action:'Add this item',title:`Check your ${missing[1].toLowerCase()} next`,text:'Nothing you’ve added so far needs replacing.'};
  return {slot:'main',view:'owned',action:'See my gear',title:'Your gear is fine for now',text:'Check again after you level up or find something new.'};
}
const verdictPanel = verdict => verdict?`<div class="verdict verdict-${verdict.verdict}" role="status"><strong>${verdict.title}</strong><p>${escape(verdict.reason)}</p>
  ${verdict.verdict!=='keep'&&verdict.missing?.length?`<p class="small-label">The guide’s item has more of</p><ul>${verdict.missing.slice(0,5).map(line=>`<li>${escape(line)}</li>`).join('')}</ul>`:''}
  ${verdict.special?.length?`<p class="small-label">Not counted in the score</p><ul>${verdict.special.map(line=>`<li>${escape(line)}</li>`).join('')}</ul>`:''}</div>`:'';
function statInput(key, value, required='') {
  const pair=Array.isArray(value)?value:[], shown=number=>number?escape(number):'';
  const input=(name,number,label)=>`<input name="${name}" type="number" inputmode="decimal" step="any" min="0" value="${shown(number)}" ${label?`aria-label="${escape(label)}"`:''} ${required}>`;
  return isRange(key)?`<fieldset class="stat-range"><legend>${fieldLabel(key)}</legend>${input(key+':0',pair[0],fieldLabel(key)+' from')}<span>to</span>${input(key+':1',pair[1],fieldLabel(key)+' to')}</fieldset>`
    :`<label>${fieldLabel(key)}${input(key,value)}</label>`;
}
function renderItemForm(slot, item, finding) {
  const kind=slotKind(slot.id,wearableTarget(slot.id,weaponSet),bases), {main,more}=fieldsFor(slot.id,kind);
  const values=item?.stats||parseMods(item?.notes), has=key=>Array.isArray(values[key])?values[key].some(Boolean):values[key];
  const names=[...new Set([...Object.keys(gearImages),...Object.keys(bases?.weapons||{}),...Object.keys(bases?.flasks||{}),...build.inventory_slots.map(g=>gearItem(g).base)])]
    .filter(name=>slot.id==='life'?/Life Flask$/.test(name):slot.id==='mana'?/Mana Flask$/.test(name):true).sort();
  const baseField=kind==='flask'?`<label>Flask<select name="base"><option value="">Choose…</option>${names.filter(name=>bases?.flasks?.[name]).sort((a,b)=>bases.flasks[a]-bases.flasks[b]).map(name=>`<option ${item?.base===name?'selected':''}>${escape(name)}</option>`).join('')}</select></label>`
    :`<label>Item type <small>(optional)</small><input name="base" list="gear-bases" maxlength="100" autocomplete="off" placeholder="e.g. ${escape(slot.item?.base||'Iron Ring')}" value="${escape(item?.base||'')}"></label><datalist id="gear-bases">${names.map(name=>`<option value="${escape(name)}"></option>`).join('')}</datalist>`;
  return `${reader?`<div class="photo-one">${photoButton(item?'Retake with a photo':'Take a photo of it',false)}${photo.single&&photo.error?`<p class="import-note error" role="status">${escape(photo.note)}</p>`:''}<p class="muted">Or type it in:</p></div>`:''}<form id="owned-gear-form" class="gear-form" data-finding="${finding?'1':''}">
    ${main.length?`<p class="muted">Copy the numbers from the tooltip. Leave out anything the item doesn’t have.</p>`:''}
    <div class="stat-grid">${main.map(key=>statInput(key,values[key])).join('')}</div>
    ${more.length?`<details ${more.some(has)?'open':''}><summary>More stats</summary><div class="stat-grid">${more.map(key=>statInput(key,values[key])).join('')}</div></details>`:''}
    ${baseField}
    <label>Name <small>(optional)</small><input name="name" maxlength="100" autocomplete="off" value="${escape(item&&item.title!==slot.label?item.title:'')}"></label>
    ${kind==='flask'?'':`<label class="unique-check"><input type="checkbox" name="unique" ${item?.unique?'checked':''}> It’s a unique (orange name)</label>`}
    <div class="controls"><button type="submit" class="primary">${finding?'Compare':'Check this item'}</button>${finding?'<button type="button" data-action="cancel-find">Cancel</button>':item?'<button type="button" data-action="remove-gear">Remove item</button>':''}</div>
  </form>
  <details class="paste-item" ${pasteNote?'open':''}><summary>On PC? Paste the item instead</summary>
    <p class="muted">Hover over the item in game and press Ctrl+C, then paste it here.</p>
    <textarea id="item-paste" rows="4" class="paste" aria-label="Item text"></textarea>
    <button type="button" data-action="paste-item">Read item</button><p class="import-note error" role="status">${escape(pasteNote)}</p></details>`;
}
function renderOwned(slot) {
  const item=slot.owned;
  if (candidate&&candidate.slot===ownedSlot(slot.id)&&item) {
    if (!candidate.item) return `<h3>New find</h3><p class="muted">Compared with ${escape(item.title)}.</p>${renderItemForm(slot,null,true)}`;
    const {better,text,changes}=compareItems({...checkContext(slot.id,weaponSet),current:item,found:candidate.item});
    return `<h3>New find</h3><div class="verdict verdict-${better===true?'keep':better===false?'replace':'unsure'}" role="status"><strong>${text}</strong>
      ${(item.unique||candidate.item.unique)?'<p>Based on numbers only. A unique’s special effect isn’t counted.</p>':''}${changes.length?`<ul class="stat-changes">${changes.map(change=>`<li class="${change.up?'up':'down'}">${change.up?'+':'−'}${change.by} ${escape(change.label.replace(/^\+ /,'').toLowerCase())}</li>`).join('')}</ul>`:''}</div>
      <p><strong class="${candidate.item.unique?'unique-name':''}">${escape(candidate.item.title)}</strong></p>${adviceBox('find',candidate.advice,'explain-find','Ask Claude which to wear')}${photoRead(candidate.item)}
      <div class="controls"><button type="button" class="primary" data-action="wear-find">I’m wearing the new one</button><button type="button" data-action="cancel-find">Keep mine</button></div>`;
  }
  if (!item) return `<h3>Add your item</h3>${renderItemForm(slot,null,false)}`;
  const verdict=verdictFor(slot.id,weaponSet);
  const image=ownedArt(item);
  return `<div class="equipped-title">${image?`<img src="${image}" alt="">`:''}<div><h3 class="${item.unique?'unique-name':''}">${escape(item.title)}</h3>${item.base&&item.base!==item.title?`<small>${escape(item.base)}</small>`:''}</div></div>${verdictPanel(verdict)}${adviceBox('item-'+ownedSlot(slot.id),item.advice,'explain-item','Ask Claude about this item')}${photoRead(item)}
    <button type="button" class="primary wide" data-action="new-find">Compare a new find</button>
    <details class="edit-item" ${verdict?.verdict==='unsure'&&!item.unique&&!item.stats||pasteNote||photo.single&&(photo.busy||photo.error)?'open':''}><summary>Edit this item</summary>${renderItemForm(slot,item,false)}</details>`;
}
function renderTarget({id,item,owned}) {
  if (!item) return '<h3>Nothing here yet</h3><p class="muted">The guide leaves this slot empty at this stage.</p>';
  const verdict=owned&&verdictFor(id,weaponSet), reason=compareReasons[item.type];
  return `<div class="equipped-title">${item.src?`<img src="${item.src}" alt="">`:''}<div><h3>${escape(item.title)}</h3><small>What the guide wears</small></div></div>
    ${item.notes?`<pre class="tooltip">${escape(item.notes)}</pre>`:''}
    <div class="gear-comparison">${owned?`<p>You’re wearing <strong>${escape(owned.title)}</strong>.${verdict?` <strong class="tone verdict-${verdict.verdict}">${verdict.title}.</strong>`:''}</p>`:'<p class="muted">You haven’t added yours yet.</p>'}
      <button type="button" class="wide" data-gear-view="owned">${owned?'Open my item':'Add my item'}</button></div>
    ${reason?`<h4>How to choose</h4><p>${reason}</p>`:''}${gearSource(item)}
    ${checkbox(item.key,'I have something this good')}`;
}
function photoPanel() {
  const message=photo.note&&!photo.single?`<p class="import-note ${photo.error?'error':''}" role="status">${escape(photo.note)}</p>`:'';
  if (reader) return `<div class="photo-many">${photoButton('Add gear from photos',true)}<p class="muted">One item’s details per photo. Pick several at once.</p>${message}</div>`;
  return Object.keys(state.ownedGear).length?'':'<p class="muted">Tap a slot and copy in the numbers from your item to see if it’s worth keeping.</p>';
}
function upgradePanel() {
  if (!wornItems().length) return '';
  const list=upgradeOrder();
  return `<section class="panel upgrade-list"><h2>Upgrade first</h2>${list.length?`<ol>${list.slice(0,5).map(({id,verdict})=>`<li><button type="button" data-compare-slot="${id}"><strong>${slotLabel(id)}</strong> <span class="tone verdict-${verdict.verdict}">${verdict.title}</span></button></li>`).join('')}</ol>`:'<p>Nothing you’ve added needs replacing.</p>'}</section>
    <section class="panel">${resistPanel()}</section>`;
}
function resistPanel() {
  const total=gearResists(), low=[...resistNames].filter(([key])=>key!=='chaos').sort((a,b)=>total[a[0]]-total[b[0]])[0];
  return `<h2>Resistances from gear</h2><div class="resists">${resistNames.map(([key,label])=>`<div class="resist resist-${key}"><span>${label}</span><i><b style="width:${Math.max(0,Math.min(100,total[key]/75*100))}%"></b></i><strong>${total[key]}%</strong></div>`).join('')}</div>
    <p class="muted">${low[1]} is your weakest element. This counts only the items you’ve added (${wornItems().length} so far). The full bar is the usual 75% cap; your character sheet has the true total.</p>`;
}
function renderGear() {
  const showOwned=gearView==='owned';
  const stages=gearStages();
  const preview=!showOwned && gearStage!=='auto';
  const stage=(preview && stages.find(stage=>stage.id===gearStage)) || automaticGearStage(stages);
  const bySlot=gearTargets(preview?stage.level:state.level);
  const slots=equipmentSlots.map(([id,label,key])=>({
    id,label,key,owned:state.ownedGear[ownedSlot(id)],item:bySlot.get(key==='Weapon'||key==='Offhand'?key+weaponSet:key)
  }));
  const active=slots.find(slot=>slot.id===selectedGear)||slots[0];
  const slotMarkup=({id,label,key,item:target,owned})=>{
    const verdict=showOwned&&owned&&verdictFor(id,weaponSet);
    const item=showOwned ? owned && {...owned,src:ownedArt(owned)||genericArt(owned.base||target?.base||'',key.replace(/\d.*$/,'')),generic:!ownedArt(owned)} : target;
    return `<button type="button" class="equipment-slot slot-${id}${item?'':' empty-slot'}${verdict?` has-verdict verdict-${verdict.verdict}`:''}"
    data-gear-slot="${id}" ${item?`data-gear-key="${escape(item.key)}"`:''} aria-pressed="${active.id===id}"
    aria-label="${escape(label+' · '+(item?.title||(showOwned?'Empty':'No recommendation'))+(verdict?' · '+verdict.title:''))}">
    ${item?.src?`<img src="${item.src}" alt="" draggable="false" class="${item.generic?'generic':''}">`:''}
    <span>${escape(item&&(!item.src||item.generic)?item.base||(showOwned?label:item.title):label)}</span><i class="gear-check" aria-hidden="true" ${!showOwned&&item&&state.done[item.key]?'':'hidden'}>✓</i></button>`;
  };
  view.innerHTML=`<div class="segment gear-modes" aria-label="Gear view"><button data-gear-view="owned" aria-pressed="${showOwned}">My gear</button><button data-gear-view="targets" aria-pressed="${!showOwned}">Guide’s gear</button></div>
    ${showOwned?photoPanel():stages.length>1?`<div class="chips" aria-label="Target stage"><button data-gear-stage="auto" aria-pressed="${gearStage==='auto'}">My level</button>${stages.map(entry=>`<button data-gear-stage="${entry.id}" aria-pressed="${gearStage===entry.id}">${entry.label.replace(' · ',', ')}</button>`).join('')}</div>`:''}
    <div class="equipment-layout"><div class="equipment-frame" role="group" aria-label="Equipment slots">
      <div class="set-switch" aria-label="Weapon set"><button data-weapon-set="1" aria-pressed="${weaponSet===1}" aria-label="Weapon set 1">I</button><button data-weapon-set="2" aria-pressed="${weaponSet===2}" aria-label="Weapon set 2">II</button></div>
      <div class="equipment-body">${slots.slice(0,10).map(slotMarkup).join('')}</div>
      <div class="equipment-belt">${slots.slice(10).map(slotMarkup).join('')}</div>
    </div>
      <article class="panel equipped-detail" tabindex="-1" aria-live="polite" aria-label="Selected equipment">
        <p class="eyebrow">${escape(active.label)}</p>
        ${showOwned?renderOwned(active):renderTarget(active)}
      </article></div>
    ${showOwned?upgradePanel():stage?.notes.length?`<section class="panel gear-plan"><h2>Gear tips for this stage</h2><dl>${stage.notes.map(([label,tip])=>`<div><dt>${escape(label)}</dt><dd>${escape(tip)}</dd></div>`).join('')}</dl></section>`:''}`;
}

/* ---------- Guide ---------- */
const guideLink = () => extras?.guide || build.link;
function askSuggestions() {
  const [worst]=upgradeOrder(), task=upcomingTasks(1)[0], started=acts.some(([,tasks],i)=>actDone(i,tasks));
  return [worst?`How do I get a better ${{main:'main-hand weapon',off:'off-hand weapon'}[worst.id]||slotLabel(worst.id).toLowerCase()}?`:'What should I spend my currency on?','I keep dying. What should I change?',started&&task?`How do I handle ${task.task}?`:'What should I do next at my level?'];
}
function renderGuide() {
  const description=plain(build.description).trim(), rotations=extras?.rotations, suggested=extras?.rotationFor?.(state.level);
  const asking=advice?.id==='ask'?advice:null;
  view.innerHTML=`${adviser?`<section class="panel ask-panel"><h2>Ask about your character</h2>
    <p class="muted">Claude knows your level, build and the gear you’ve added. Each question uses some of your Claude allowance.</p>
    ${askForm('e.g. Is it worth crafting on my dagger?')}
    <div class="chips suggestions">${askSuggestions().map(text=>`<button type="button" data-ask="${escape(text)}" ${advice?.busy?'disabled':''}>${escape(text)}</button>`).join('')}</div>
    ${asking?`<article class="exchange"><h3>${escape(asking.question||'')}</h3>${adviceBox('ask')}</article>`:''}
    ${[...state.asks].reverse().map(entry=>`<article class="exchange"><h3>${escape(entry.q)}</h3>${answerBlock({text:entry.a,sources:entry.sources})}</article>`).join('')}
    ${state.asks.length?`<div class="advice-foot"><small>Claude’s answers can be wrong, most often about recent changes to the game.</small><button type="button" class="quiet" data-action="clear-asks">Clear questions</button></div>`:''}</section>`:''}
  <section class="panel combat-guide"><h2>How to play the build</h2>
    ${extras?.intro?`<p>${extras.intro}</p>`:''}
    ${rotations?Object.entries(rotations).map(([key,rotation])=>`<details ${key===suggested?'open':''}><summary>${escape(rotation.title.replace(' · ',': '))}</summary>
      <div class="combat-steps">${[['Clearing packs',rotation.clear],['Bosses and tough rares',rotation.boss]].map(([title,steps])=>`
        <section><h3>${title}</h3><ol>${steps.map(([skill,when])=>`<li><strong>${escape(skill)}</strong><p>${escape(when)}</p></li>`).join('')}</ol></section>`).join('')}</div>
    </details>`).join(''):''}
    ${extras?.combatHelp?`<h3>If the rotation breaks</h3>${extras.combatHelp.map(([title,answer])=>`<details><summary>${escape(title)}</summary><p>${escape(answer)}</p></details>`).join('')}`:''}
    ${rotations?'':`<p class="muted">The build file lists the skills but not how to use them.${adviser?' Claude can work out a play guide from your gems.':' Open the full guide for that.'}</p>${adviceBox('play',state.playGuide,'write-play','Write a play guide for level '+state.level)}`}
    ${description?`<details><summary>Notes from the build file</summary><pre>${escape(description)}</pre></details>`:''}
    <p class="links">${guideLink()?`<a href="${escape(guideLink())}">Read the full guide</a>`:''}${(extras?.links||[]).map(([label,url])=>`<a href="${url}">${escape(label)}</a>`).join('')}</p>
  </section>`;
}

/* ---------- Now ---------- */
function upcomingTasks(limit) {
  const list=[];
  for (let n=0;n<acts.length&&list.length<limit;n++) {
    const a=(state.act+n)%acts.length;
    acts[a][1].forEach(([task,location],i)=>{
      if (list.length<limit&&!state.done[actKey(a,i)]) list.push({act:a,i,task,location});
    });
  }
  return list;
}
// Points the guide would have by this level, when far fewer are ticked.
function catchUpSteps() {
  const main=route.filter(p=>!isAsc(p.key)&&p.until>=state.level).slice(0,state.level-1);
  const left=main.filter(p=>!complete(p));
  return left.length>=6?left:[];
}
function renderNow() {
  const nextSteps=route.filter(p=>!complete(p)).slice(0,4), [first,...then]=nextSteps;
  const tasks=upcomingTasks(3), tip=gearTip(), behind=catchUpSteps();
  const doneCount=route.filter(complete).length, refund=route.filter(p=>complete(p)&&p.until<state.level);
  const tipArt=state.ownedGear[tip.slot==='main'?'main-1':tip.slot==='off'?'off-1':tip.slot], tipTarget=wearableTarget(tip.slot);
  const tipSrc=tipArt?ownedArt(tipArt):tipTarget?.src;
  view.innerHTML=`${askForm('Ask about your build or gear')}<div class="now-grid">
    <section class="panel now-passives"><div class="heading"><h2>Next passive point</h2><button type="button" class="quiet" data-goto="Tree">Open tree</button></div>
      ${first?`<div class="next-point"><h3>${escape(allocationName(first))}${isAsc(first.key)?' <small>Ascendancy</small>':''}</h3>${statLines(first.key)}<button class="primary wide" data-action="now-mark">Mark as taken</button></div>`:'<p>You’ve taken every point in the guide.</p>'}
      ${then.length?`<ol class="then-list" start="${then[0].step}">${then.map(p=>`<li><strong>${escape(allocationName(p))}</strong>${isAsc(p.key)?' <small>Ascendancy</small>':''}<small class="what">${escape(nodeStats(p.key))}</small></li>`).join('')}</ol>`:''}
      ${refund.length?`<p class="refund"><strong>Refund</strong> ${refund.map(p=>escape(allocationName(p))).join(', ')}. The guide drops these by now.</p>`:''}
      ${behind.length?`<div class="catch-up"><p>Already level ${state.level}? Tick off the ${behind.length} points the guide takes before now.</p><button type="button" data-action="catch-up">Tick them off</button></div>`:''}
      <div class="point-bar"><progress aria-label="Points taken" value="${doneCount}" max="${route.length||1}"></progress><small>${doneCount} of ${route.length}</small></div></section>
    <section class="panel now-gear"><h2>Gear</h2><div class="equipped-title">${tipSrc?`<img src="${tipSrc}" alt="">`:''}<div><h3>${escape(tip.title)}</h3><p class="muted">${escape(tip.text)}</p></div></div>
      <button type="button" class="wide" data-compare-slot="${tip.slot}">${tip.action}</button>
      ${wornItems().length?resistPanel().replace('h2>','h3>').replace('/h2>','/h3>'):''}</section>
    ${gemChangesPanel(true)}
    <section class="panel"><div class="heading"><h2>Campaign</h2><button type="button" class="quiet" data-goto="Campaign">All acts</button></div>
      ${tasks.length?tasks.map(t=>checkbox(actKey(t.act,t.i),t.task,`Act ${t.act+1}. ${t.location}`)).join(''):'<p>Campaign checklist complete.</p>'}</section>
  </div>`;
}

/* ---------- Build ---------- */
function renderBuild() {
  const passive=route.filter(p=>!isAsc(p.key)), ascendancy=route.filter(p=>isAsc(p.key));
  const taskCount=acts.reduce((sum,[,tasks],i)=>sum+actDone(i,tasks),0);
  const taskTotal=acts.reduce((sum,[,tasks])=>sum+tasks.length,0);
  const metrics=[['Campaign',taskCount,taskTotal],['Passive tree',passive.filter(complete).length,passive.length],['Ascendancy',ascendancy.filter(complete).length,ascendancy.length]];
  const imported=build.link!==bundledLink;
  view.innerHTML=`<section class="panel build-current"><h2>${escape(extras?.title||build.name)}</h2>
      <p class="muted">${escape(build.className)}${ascName()!==build.className?`, ${escape(ascName())}`:''}${build.author?', by '+escape(build.author):''}${imported?'':', included with the app'}</p>
      <div class="controls">${guideLink()?`<a class="button-link" href="${escape(guideLink())}">Open the guide</a>`:''}${build.link&&build.link!==guideLink()?`<a class="button-link" href="${escape(build.link)}">Maxroll planner</a>`:''}</div>
      <div class="metrics">${metrics.map(([title,count,total])=>`<div><p><strong>${title}</strong> <span class="muted">${count} of ${total}</span></p><progress aria-label="${title}" value="${count}" max="${total||1}"></progress></div>`).join('')}</div>
    </section>
    <section class="panel"><h2>Colour</h2><div class="swatches">${Object.entries(accents).map(([name,colour])=>`<button type="button" data-accent="${name}" aria-pressed="${name===accentName()}"><i style="--swatch:${colour}"></i>${name}</button>`).join('')}</div></section>
    <section class="panel import-panel"><h2>Switch to a new build</h2>
      <ol class="import-steps">
        <li>Download the guide’s Build Planner file. On Maxroll, choose <strong>Export Build Planner (GGG)</strong>. Mobalytics gives a <code>.zip</code> with one file per act: choose the zip as it is. <small>poe.ninja character pages export the same file.</small></li>
        <li>Choose the file below. A zip or several stage files are joined into one levelling route.</li>
      </ol>
      <div class="controls"><label class="button-link primary file-pick">Choose build files<input type="file" id="build-file" multiple hidden></label></div>
      <details><summary>Or paste the file’s contents</summary>
        <textarea id="build-paste" rows="4" class="paste" placeholder='{"name": …, "passives": …}'></textarea>
        <button type="button" data-action="import-paste">Import pasted build</button></details>
      <p id="import-note" class="import-note" role="status">${importNote}</p>
      <p class="muted">Each build keeps its own progress on this device. Re-import a build later to pick up where you left off.</p>
      ${imported?'<button type="button" data-action="restore-bundled">Go back to ZiggyD’s Dagger Shadow</button>':''}
    </section>
    <section class="panel"><h2>On this device</h2>
      <p class="muted">Progress is stored in this browser. On iPhone and iPad, open the site in Safari, tap Share, then Add to Home Screen.</p>
      <button data-action="reset">Reset progress for this build</button></section>`;
}
async function importBuild(files, label='') {
  const note=view.querySelector('#import-note');
  let parsed;
  try { parsed=mergeBuildFiles(files,label); }
  catch (error) { note.textContent=error.message; note.classList.add('error'); return; }
  if (tree && !tree.classes.some(c=>c.name===parsed.className)) {
    note.textContent=`The tree data doesn’t include the ${parsed.className} class.`;note.classList.add('error');return;
  }
  const matched=tree ? passiveRoute(parsed,tree) : {route:parsed.passives,missing:[]};
  const summary=`${parsed.name}${parsed.author?' by '+parsed.author:''}: ${ascendancyName(parsed,tree)}, ${matched.route.length} passive points, ${parsed.skills.length} skills, ${parsed.inventory_slots.length} gear targets.`;
  if (!await ask(`Switch to ${summary} Your progress on the current build stays saved.`,'Switch build')) return;
  const stored=writeStorage(activeBuildKey,parsed);
  importNote=escape(`Imported ${summary}${matched.missing.length?` ${matched.missing.length} passive IDs didn’t match the tree and were skipped.`:''}${stored?'':' Browser storage is off, so this build lasts until you close the page.'}`);
  useBuild(parsed,true);
}

/* ---------- Shell ---------- */
function render() {
  treeView?.destroy();treeView=null;
  document.body.dataset.tab=state.tab;
  for (const button of document.querySelectorAll('[data-tab]:not(body)')) {
    if (button.dataset.tab===state.tab) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  ({Now:renderNow,Tree:renderTree,Gems:renderGems,Gear:renderGear,Campaign:renderCampaign,Guide:renderGuide,Build:renderBuild}[state.tab])();
}
function allocate(id,value) {
  if (value) state.done[id]=true;
  else delete state.done[id];
  save();
  if (!treeView) {
    if (['Campaign','Now'].includes(state.tab)) render();
    return;
  }
  const marked=sceneNext();
  const next=nextGlobal();
  if (next && value) asc=isAsc(next.key);
  selected=(asc===isAsc(next?.key)?next:marked)?.key || selected;
  syncTree(true);
}
function switchScene(value) {
  asc=value;selected=sceneNext()?.key;syncTree(true);
}
view.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if (!b) return;
  const {act,scene,node,action,gearSlot,weaponSet:targetSet,gearView:targetView}=b.dataset;
  if (b.dataset.goto) {state.tab=b.dataset.goto;save();render();window.scrollTo({top:0});return;}
  if (action==='now-mark') {
    const next=nextGlobal();
    if (next) allocate(markKey(next.step),true);
    return;
  }
  if (b.dataset.accent) {
    writeStorage('accent',b.dataset.accent);applyAccent(b.dataset.accent);
    for (const other of view.querySelectorAll('[data-accent]')) other.setAttribute('aria-pressed',String(other===b));
    return;
  }
  if (b.dataset.ask) {askQuestion(b.dataset.ask);return;}
  if (action==='stop-advice') {advice?.controller.abort();return;}
  if (action==='clear-asks') {state.asks=[];if (advice?.id==='ask'&&!advice.busy) advice=null;save();render();return;}
  if (action==='write-play') {consult('play',playPrompt(sheet()),answer=>{state.playGuide=answer;},true);return;}
  if (action==='explain-item') {
    const slot=ownedSlot(selectedGear), item=state.ownedGear[slot], verdict=verdictFor(selectedGear,weaponSet);
    if (item) consult('item-'+slot,itemPrompt(sheet(),slotLabel(selectedGear).toLowerCase(),itemWords(item),verdict?`${verdict.title}. ${verdict.reason}`:'none'),answer=>{item.advice=answer;});
    return;
  }
  if (action==='explain-find') {
    const find=candidate, current=state.ownedGear[ownedSlot(selectedGear)];
    if (!find?.item||!current) return;
    const {text,changes}=compareItems({...checkContext(selectedGear,weaponSet),current,found:find.item});
    consult('find',findPrompt(sheet(),slotLabel(selectedGear).toLowerCase(),itemWords(current),itemWords(find.item),`${text} ${changes.map(c=>`${c.up?'+':'-'}${c.by} ${c.label}`).join(', ')}`),answer=>{find.advice=answer;});
    return;
  }
  if (action==='catch-up') {
    const left=catchUpSteps();
    ask(`Tick off ${left.length} passive points, up to “${allocationName(left.at(-1))}”? Do this if you’ve been following the guide in order. You can untick any of them on the Tree tab.`,'Tick them off').then(yes=>{
      if (yes) {for (const p of left) state.done[markKey(p.step)]=true;save();render();}
    });
    return;
  }
  if (action==='import-paste') {importBuild([{name:'',text:view.querySelector('#build-paste').value}]);return;}
  if (action==='restore-bundled') {
    ask('Go back to ZiggyD’s Dagger Shadow? The imported build’s progress stays saved.','Go back').then(async yes=>{
      if (!yes) return;
      writeStorage(activeBuildKey,null);
      useBuild(parseBuildFile(JSON.stringify(await getJSON('./build.json'))),true);
    });
    return;
  }
  if (b.dataset.compareSlot) {
    if (state.tab!=='Gear') {state.tab='Gear';save();render();}
    gearView='owned';gearStage='auto';weaponSet=1;selectedGear=b.dataset.compareSlot;candidate=null;pasteNote='';
    renderGear();
    const detail=view.querySelector('.equipped-detail');
    detail.focus({preventScroll:true});
    detail.scrollIntoView({block:'nearest'});
    return;
  }
  if (b.dataset.gearStage) {
    gearStage=b.dataset.gearStage;
    if (weaponSet!==1) {weaponSet=1;selectedGear='main';}
    renderGear();
    view.querySelector(`[data-gear-stage="${gearStage}"]`)?.focus({preventScroll:true});
    return;
  }
  if (targetView) {
    gearView=targetView;candidate=null;pasteNote='';renderGear();
    if (b.closest('.gear-comparison')) {
      view.querySelector('.equipped-detail')?.focus();
    } else view.querySelector(`[data-gear-view="${targetView}"]`)?.focus({preventScroll:true});
    return;
  }
  if (action==='new-find') {candidate={slot:ownedSlot(selectedGear)};photo.note='';renderGear();view.querySelector('.equipped-detail').focus();return;}
  if (action==='cancel-find') {candidate=null;pasteNote='';renderGear();return;}
  if (action==='wear-find') {storeItem(candidate.item);return;}
  if (action==='paste-item') {
    const parsed=parseItemText(view.querySelector('#item-paste').value,bases);
    if (!parsed) {pasteNote='That doesn’t look like a copied item. It should start with “Item Class”.';renderGear();return;}
    pasteNote='';
    const finding=Boolean(candidate), {slot,...item}=parsed;
    // Rings, charms and hands have more than one slot: stay on the chosen one if it fits.
    const fits=!slot||fitsSlot(slot,selectedGear);
    if (finding&&!fits) {pasteNote=`That goes in ${slotLabel(slot).toLowerCase()}, not ${slotLabel(selectedGear).toLowerCase()}.`;renderGear();return;}
    if (!fits) selectedGear=slot;
    if (finding) {candidate.item=item;renderGear();} else storeItem(item);
    return;
  }
  if (action==='remove-gear') {
    ask('Remove the saved item from this slot?','Remove').then(yes=>{if (yes) {delete state.ownedGear[ownedSlot(selectedGear)];save();renderGear();}});
    return;
  }
  if (gearSlot || targetSet) {
    candidate=null;pasteNote='';photo.note='';
    if (gearSlot) selectedGear=gearSlot;
    else {weaponSet=Number(targetSet);selectedGear='main';}
    renderGear();
    view.querySelector(gearSlot?`[data-gear-slot="${gearSlot}"]`:`[data-weapon-set="${targetSet}"]`)?.focus({preventScroll:true});
    return;
  }
  if (act!==undefined) {state.act=Number(act);save();renderCampaign();return;}
  if (scene) {switchScene(scene==='asc');return;}
  if (node) {selected=node;syncTree();treeView.focus(node);$('#tree-details').scrollIntoView({block:'nearest'});return;}
  if (action==='reset') {
    ask('Reset every saved checkbox for this build and return to character level 1?','Reset').then(yes=>{
      if (yes) {state.done={};state.act=0;state.ownedGear={};state.asks=[];state.playGuide=null;setLevel(1);render();}
    });
    return;
  }
  if (!treeView) return;
  if (action==='mark-next' && sceneNext()) allocate(markKey(sceneNext().step),true);
  if (action==='next-world' && nextGlobal()) switchScene(isAsc(nextGlobal().key));
  if (action==='overview') treeView.overview();
  if (action==='focus' && sceneNext()) treeView.focus(sceneNext().key);
  if (action==='zoom-in') treeView.zoom(1.3);
  if (action==='zoom-out') treeView.zoom(1/1.3);
});
function storeItem(item) {
  state.ownedGear[ownedSlot(selectedGear)]=item;
  candidate=null;save();renderGear();
  const detail=view.querySelector('.equipped-detail');
  detail.focus({preventScroll:true});detail.scrollIntoView({block:'nearest'});
  if (storageOK) $('#status').textContent='Item saved on this device.';
}
view.addEventListener('input',e=>{if (e.target.id==='ask-input') askDraft=e.target.value;});
view.addEventListener('keydown',e=>{if (e.target.id==='ask-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing) {e.preventDefault();e.target.form.requestSubmit();}});
view.addEventListener('submit',e=>{
  if (e.target.id==='ask-form') {e.preventDefault();const text=e.target.q.value;document.activeElement?.blur();askQuestion(text);return;}
  if (e.target.id!=='owned-gear-form') return;
  e.preventDefault();
  const form=new FormData(e.target);
  const typed=String(form.get('base')||'').trim();
  const known=[...Object.keys(gearImages),...Object.keys(bases?.weapons||{}),...Object.keys(bases?.flasks||{}),...build.inventory_slots.map(g=>gearItem(g).base)];
  const base=known.find(name=>name.toLowerCase()===typed.toLowerCase())||typed;
  const values={};
  for (const [name,value] of form) {
    const [key,end]=name.split(':'), number=Number(value);
    if (['name','base','unique'].includes(key)||!(number>0)) continue;
    if (end===undefined) values[key]=number;
    else (values[key]??=[0,0])[end]=number;
  }
  // One number typed for a range means both ends.
  for (const value of Object.values(values)) if (Array.isArray(value)) {if (!value[0]) value[0]=value[1];if (!value[1]) value[1]=value[0];}
  const item={title:String(form.get('name')).trim()||base||slotLabel(selectedGear),base,unique:form.has('unique'),stats:values,notes:''};
  if (e.target.dataset.finding&&candidate) {candidate.item=item;renderGear();view.querySelector('.equipped-detail').focus();}
  else storeItem(item);
});
view.addEventListener('change',async e=>{
  if (e.target.dataset.photo) {const files=[...e.target.files];e.target.value='';readPhotos(files,e.target.dataset.photo==='one');return;}
  if (e.target.id==='build-file') {
    const picked=[...e.target.files];
    let files=[], label='';
    try {
      for (const file of picked) {
        if (/\.zip$/i.test(file.name)) {
          files.push(...await readZip(await file.arrayBuffer()));
          // The zip is named after the guide, e.g. "BOSS_MELTING_Shadow_League_Starter_1.0.zip".
          label=file.name.replace(/\.zip$/i,'').replace(/^[0-9a-f]{8}-/,'').replace(/_/g,' ').trim();
        } else files.push({name:file.name,text:await file.text()});
      }
    } catch (error) {
      const note=view.querySelector('#import-note');
      note.textContent=error.message;note.classList.add('error');e.target.value='';return;
    }
    if (files.length) await importBuild(files,files.length>1?label:'');
    e.target.value='';
    return;
  }
  if (!e.target.matches('[data-key]')) return;
  const {key}=e.target.dataset;
  if (/^p\d+$/.test(key)) {
    allocate(key,e.target.checked);return;
  }
  if (e.target.checked) state.done[key]=true;
  else delete state.done[key];
  save();
  if (['Campaign','Now'].includes(state.tab)) {
    render();
    view.querySelector(`[data-key="${key}"]`)?.focus({preventScroll:true});
  } else {
    e.target.closest('label').classList.toggle('done',e.target.checked);
    const badge=[...view.querySelectorAll('[data-gear-key]')].find(button=>button.dataset.gearKey===key)?.querySelector('.gear-check');
    if (badge) badge.hidden=!e.target.checked;
  }
});
function setLevel(value) {
  gearStage='auto';
  state.level=Math.max(1,Math.min(100,value));
  level.value=state.level;
  $('#level-down').disabled=state.level===1;
  $('#level-up').disabled=state.level===100;
  save();
  if (['Now','Gems','Gear','Guide','Build'].includes(state.tab)) render();
}
function migrateGear() {
  for (const g of build.inventory_slots) {
    const key='gear'+g.inventory_id+interval(g)[0];
    if (state.done[key]) state.done[key+':'+g.slot_x+':'+g.slot_y]=true;
  }
  for (const key of Object.keys(state.done)) if (key.startsWith('gear')&&!key.includes(':')) delete state.done[key];
}
function dressShell() {
  const title=extras?.title||build.name;
  document.title=title+' | PoE II Companion';
  $('.masthead h1').textContent=title;
  $('.masthead .who p').textContent=ascName()+((extras?.author||build.author)?`, ${extras?.author||build.author}’s build`:'');
  document.documentElement.style.setProperty('--class-art',`url(assets/class-${build.className.toLowerCase()}.webp)`);
  const source=$('#guide-link');
  source.hidden=!guideLink();
  if (guideLink()) source.href=guideLink();
}
// Set the app up for a build: on start, after an import, or going back.
function useBuild(next, switching=false) {
  build=next;
  extras=guideExtras[build.link]||null;
  loadState();
  if (switching) state.tab='Build';
  route=tree ? passiveRoute(build,tree).route : [];
  data=tree ? {...treeForBuild(build,tree),order:route.map(({step,key})=>({step,key}))} : null;
  steps=new Map(route.map(p=>[p.key,p]));
  asc=false;selected=undefined;weaponSet=1;selectedGear='main';gearView='owned';advice?.controller?.abort();candidate=null;pasteNote='';
  dressShell();
  migrateGear();
  setLevel(state.level);
  render();
  if (switching) window.scrollTo({top:0});
}
async function boot() {
  const stored=readStorage(activeBuildKey);
  const [file,treeFile,iconFileList,baseFile,gemFile]=await Promise.allSettled([stored?Promise.resolve(stored):getJSON('./build.json'),getJSON('./assets/tree.json'),getJSON('./assets/icons.json'),getJSON('./assets/bases.json'),getJSON('./assets/gems.json')]);
  if (file.status!=='fulfilled') throw file.reason;
  bases=baseFile.status==='fulfilled' ? baseFile.value : null;
  gemInfo=gemFile.status==='fulfilled' ? gemFile.value : null;
  icons=iconFileList.status==='fulfilled' ? iconFileList.value : null;
  tree=treeFile.status==='fulfilled' ? treeFile.value : null;
  for (let i=1;i<=100;i++) level.add(new Option(i,i));
  $('#nav').innerHTML=Object.entries(tabIcons).map(([tab,path])=>`<button data-tab="${tab}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>${tab}</button>`).join('');
  $('#nav').onclick=$('.masthead').onclick=e=>{
    const tab=e.target.closest('button')?.dataset.tab;
    if (tab && tab!==state.tab) {state.tab=tab;importNote='';save();render();window.scrollTo({top:0});}
  };
  $('.who').disabled=false;
  level.onchange=e=>setLevel(Number(e.target.value));
  $('#level-down').onclick=()=>setLevel(state.level-1);
  $('#level-up').onclick=()=>setLevel(state.level+1);
  useBuild(stored||parseBuildFile(JSON.stringify(file.value)));
  connectReader();
  // Offline install only on the standalone site; embedded viewers block service workers.
  if ('serviceWorker' in navigator && window.top===window) navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
boot().catch(error=>{
  writeStorage(activeBuildKey,null);
  view.innerHTML='<div class="panel"><h2>Companion unavailable</h2><p>Reload to retry. If you had imported a build, the app will start with the included build instead.</p></div>';
  console.error(error);
});
