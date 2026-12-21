import {acts} from './campaign.js?v=19';
import {guideExtras} from './extras.js?v=19';
import {createTree} from './tree.js?v=19';
import {parseBuildFile,mergeBuildFiles,readZip,passiveRoute,treeForBuild,ascendancyName} from './build-file.js?v=19';
import {artRows,buildArt} from './build-art.js';
import {gearImages} from './gear-images.js';
import {judge,compareItems,parseItemText,itemsFromReading,photoPrompt,parseMods,fieldsFor,fieldLabel,isRange,slotKind,guideHit} from './item-check.js?v=19';

const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain = value => String(value||'').replace(/<[^>]*>/g,'').replace(/[{}]/g,'').replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key);
const tabs = ['Now','Tree','Gems','Gear','Campaign','Guide','Build'];
const view = $('#view');
const level = $('#level');
const activeBuildKey = 'active-build';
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
    act: Math.min(acts.length-1,Math.max(0,Number(prefs.act)||0))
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
function syncTree(snap=false, animate=true) {
  const next=sceneNext();
  const allNext=nextGlobal();
  const sceneSteps=sceneRoute();
  const count=sceneSteps.filter(complete).length;
  $('#tree-top').innerHTML=`<div class="heading"><div><p class="eyebrow">${asc?escape(ascName())+' Ascendancy':escape(build.className)+' passive tree'}</p><h2>${next?escape(allocationName(next)):'Route complete'}</h2></div><div class="controls">${next?'<button class="primary" data-action="mark-next">Mark allocated</button>':''}<button data-action="next-world">Next in build</button></div></div>
  <p class="muted">${next?`Step ${next.step} of ${route.length} · `:''}${count}/${sceneSteps.length} ${asc?'Ascendancy':'passive'} points allocated${allNext&&next!==allNext?` · Next unchecked entry is ${allNext.step}`:''}</p>`;
  for (const button of view.querySelectorAll('[data-scene]')) button.setAttribute('aria-pressed',String((button.dataset.scene==='asc')===asc));
  $('#sequence-list').innerHTML=sceneSteps.map(p=>`<div class="row"><div class="grow">${checkbox(markKey(p.step),p.step+'. '+allocationName(p))}</div><button data-node="${p.key}" aria-label="Show step ${p.step} on the tree">Show</button></div>`).join('');
  showDetails();
  treeView.update({scene:asc,allocated:new Set(route.filter(complete).map(p=>p.key)),next:next?.key,selected,animate},snap);
}
function showDetails() {
  const node=data.nodes[selected];
  const allocation=steps.get(selected);
  const panel=$('#tree-details');
  if (!node) {
    panel.innerHTML='<p class="muted">Tap a node or choose a step from the allocation list to read its bonuses.</p>';
    return;
  }
  const bonuses=node.stats.map(s=>`<li>${escape(plain(s))}</li>`).join('');
  const note=allocation ? plain(allocation.export.additional_text).replace(/^\s*Allocation Step #\d+\s*/,'').trim() : '';
  panel.innerHTML=`<div class="heading"><h3>${escape(node.name)}</h3>${allocation?`<small>Step ${allocation.step} · ${complete(allocation)?'Allocated':'Recommended'}</small>`:''}</div>
    ${bonuses?`<ul>${bonuses}</ul>`:'<p class="muted">No passive bonuses listed for this node.</p>'}
    ${node.variants?.length?`<details><summary>Game data variants</summary><ol>${node.variants.map(stats=>`<li>${stats.map(stat=>escape(plain(stat))).join('<br>')}</li>`).join('')}</ol></details>`:''}
    ${note?`<pre>${escape(note)}</pre>`:''}${allocation?checkbox(markKey(allocation.step),'Allocated in game'):''}`;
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
  view.innerHTML=`<div class="panel"><div id="tree-top"></div>
    <div class="row tree-actions"><div class="controls"><button data-scene="passive">Passive tree</button><button data-scene="asc">Ascendancy</button></div>
    <div class="controls"><button data-action="zoom-out" aria-label="Zoom out">−</button><button data-action="zoom-in" aria-label="Zoom in">+</button><button data-action="overview">Overview</button><button data-action="focus">Focus next</button></div></div>
    <div class="legend"><span class="gold">Recommended</span><span class="done">Allocated</span><span class="next-dot">Next point</span><small>Drag to pan · Pinch to zoom</small></div>
    <div class="viewport"><canvas id="tree" tabindex="0" aria-label="Passive skill tree. Pan with arrow keys and zoom with plus or minus. The allocation list provides keyboard access to recommended nodes."></canvas></div>
    <div id="tree-details" class="tree-details" aria-live="polite"></div>
    <details id="sequence" ${sequenceOpen?'open':''}><summary>Allocation steps</summary><div id="sequence-list"></div></details>
    <small>Game geometry, artwork and bonuses from GGG’s official tree export.</small></div>`;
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
  const [name,tasks]=acts[state.act];
  view.innerHTML=`<div class="panel"><div class="controls" aria-label="Select act">${acts.map(([,tasks],i)=>`<button data-act="${i}" aria-pressed="${state.act===i}">Act ${i+1} · ${actDone(i,tasks)}/${tasks.length}</button>`).join('')}</div></div>
    <div class="panel"><div class="heading"><h2>Act ${state.act+1} · ${name}</h2><span class="muted">${actDone(state.act,tasks)}/${tasks.length} complete</span></div>
    ${tasks.map(([task,location],i)=>checkbox(actKey(state.act,i),task,location)).join('')}
    <p><a href="https://waypost.gg/poe-2/campaign">Campaign reference</a> · <a href="https://www.poe2forge.com/guides/path-of-exile-2-permanent-bonuses/">Permanent rewards</a></p></div>`;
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
  const item=(cls,text,id,variant='support-art')=>`<li class="${cls}">${art(id,variant)}<span>${text}</span></li>`;
  const sup=k=>k.split('|');
  const family=k=>{const [g,id]=sup(k);return g+'|'+gemName(id).replace(/ [IVX]+$/,'');};
  const upgrades=diff.removedSupports.map(old=>[old,diff.addedSupports.find(k=>family(k)===family(old))]).filter(([,k])=>k);
  const paired=new Set(upgrades.flat());
  const rows=[
    ...upgrades.map(([old,k])=>{const [g,s]=sup(k);return item('gain',`<strong>Upgrade</strong> ${escape(gemName(sup(old)[1]))} → ${escape(gemName(s))} <small>on ${escape(gemName(g))}</small>`,s);}),
    ...diff.addedSkills.map(id=>item('gain','<strong>Add skill</strong> '+escape(gemName(id)),id,'')),
    ...diff.removedSkills.map(id=>item('loss','<strong>Drop skill</strong> '+escape(gemName(id)),id,'')),
    ...diff.addedSupports.filter(k=>!paired.has(k)).map(k=>{const [g,s]=sup(k);return item('gain',`<strong>Add support</strong> ${escape(gemName(s))} <small>on ${escape(gemName(g))}</small>`,s);}),
    ...diff.removedSupports.filter(k=>!paired.has(k)).map(k=>{const [g,s]=sup(k);return item('loss',`<strong>Remove</strong> ${escape(gemName(s))} <small>from ${escape(gemName(g))}</small>`,s);})
  ];
  return rows.length?`<ul class="gem-diff">${rows.join('')}</ul>`:'<p class="muted">No gem changes.</p>';
}
function gemChangesPanel(compact=false) {
  const pos=state.level, bracket=gemBracket(pos);
  const current=bracket.prev!==null?gemDiff(bracket.prev,pos):null;
  const upcoming=bracket.next!==null?gemDiff(pos,bracket.next):null;
  return `<section class="panel gem-changes"><p class="eyebrow">Gem changes</p>
    ${current?`<h3>Since level ${bracket.start}</h3>${gemDiffList(current)}`:`<h3>Starting setup</h3><p class="muted">Socket the skills ${compact?'on the Gems tab':'below'} as you find them.</p>`}
    ${upcoming?`<details ${bracket.next-pos<=3?'open':''}><summary>Next change at level ${bracket.next}</summary>${gemDiffList(upcoming)}</details>`:'<p class="muted">This is the final setup in the guide.</p>'}
    ${compact?'<button type="button" data-goto="Gems">Open full gem setup</button>':''}</section>`;
}
function renderGems() {
  const gems=[...new Map(build.skills.filter(atLevel).map(g=>[JSON.stringify(g),g])).values()];
  const bracket=gemBracket();
  const fresh=bracket.prev!==null?gemDiff(bracket.prev,state.level):null;
  const isNew=(skill,support)=>fresh&&(support?fresh.newSupportKeys.has(skill+'|'+support):fresh.addedSkills.includes(skill));
  const badge='<em class="new-badge">New</em>';
  view.innerHTML=`<div class="panel"><div class="heading"><h2>Gem setup</h2><span class="muted">Character level ${state.level}${bracket.start?` · Build bracket ${bracket.start}–${bracket.end}`:''}</span></div>
    ${gemChangesPanel()}
    <div class="grid">${gems.map(g=>`<article class="panel${isNew(g.id)?' is-new':''}"><div class="art-heading">${art(g.id)}<h3>${escape(gemName(g.id))}</h3>${isNew(g.id)?badge:''}</div>${checkbox('gem'+g.id,'Skill ready')}
    ${(g.support_skills||[]).filter(atLevel).map(s=>checkbox(g.id+s.id,gemName(s.id),isNew(g.id,s.id)&&!isNew(g.id)?'Support · new this bracket':'Support',art(s.id,'support-art'))).join('')}
    ${g.additional_text?`<pre>${escape(plain(g.additional_text))}</pre>`:''}</article>`).join('')||'<p>No gem setup in the export for this level.</p>'}</div></div>`;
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
let weaponSet=1, selectedGear='main', gearView='targets', gearStage='auto';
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
    if (!sample||!(await sample.limits()).images) return;
    reader=sample;
    if (state?.tab==='Gear'&&gearView==='owned'&&!document.activeElement?.matches('input,textarea,select')) renderGear();
  } catch {}
}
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
  if (!saved('main')) return {slot:'main',view:'owned',action:'Add my weapon',title:'Check your weapon',text:'Copy a few numbers from its tooltip and the app will tell you whether to keep it.'};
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
      <p><strong>${escape(candidate.item.title)}</strong></p>${photoRead(candidate.item)}
      <div class="controls"><button type="button" class="primary" data-action="wear-find">I’m wearing the new one</button><button type="button" data-action="cancel-find">Keep mine</button></div>`;
  }
  if (!item) return `<h3>Add your item</h3>${renderItemForm(slot,null,false)}`;
  const verdict=verdictFor(slot.id,weaponSet);
  const image=ownedArt(item);
  return `<div class="equipped-title">${image?`<img src="${image}" alt="">`:''}<h3>${escape(item.title)}</h3></div>${verdictPanel(verdict)}${photoRead(item)}
    <div class="controls"><button type="button" class="primary" data-action="new-find">Compare a new find</button></div>
    <details class="edit-item" ${verdict?.verdict==='unsure'&&!item.unique&&!item.stats||pasteNote||photo.single&&(photo.busy||photo.error)?'open':''}><summary>Edit this item</summary>${renderItemForm(slot,item,false)}</details>`;
}
function renderGearComparison({id,item,owned}) {
  const verdict=owned&&verdictFor(id,weaponSet);
  const priority=item?.notes.split(/\r?\n/).filter(line=>/^\s*\d+\.\s+/.test(line)).slice(0,3);
  const reason=compareReasons[item?.type];
  return `<div class="gear-comparison" aria-label="Gear comparison">
    <section><h3>Your item</h3>${owned?`<p><strong>${escape(owned.title)}</strong>${owned.base&&owned.base!==owned.title?`<br><small>${escape(owned.base)}</small>`:''}</p>${verdict?`<p class="verdict-line verdict-${verdict.verdict}"><strong>${verdict.title}</strong></p><p>${escape(verdict.reason)}</p>`:''}`:'<p class="muted">No item saved in this slot.</p>'}
      <button type="button" data-gear-view="owned">${owned?'Open my item':'Add my item'}</button></section>
    <section><h3>What to look for</h3><p><strong>${escape(item?.title||'No target for this slot')}</strong></p>
      ${priority?.length?`<ul>${priority.map(line=>`<li>${escape(line.replace(/^\s*\d+\.\s+/,''))}</li>`).join('')}</ul>`:''}</section>
    ${reason?`<div class="gear-why"><h3>Why it matters</h3><p>${reason}</p></div>`:''}
  </div>`;
}
function upgradePanel() {
  const pictures=reader?`<div class="photo-many">${photoButton('Add gear from photos',true)}<p class="muted">One item’s tooltip per photo. Pick several at once and each goes in its slot.</p></div>`:'';
  const message=photo.note&&!photo.single?`<p class="import-note ${photo.error?'error':''}" role="status">${escape(photo.note)}</p>`:'';
  const list=upgradeOrder(), count=Object.keys(state.ownedGear).length;
  if (!count) return `<section class="panel"><p>${reader?'Photograph your items, or pick a slot and type the numbers in. The app says whether each one is':'Pick a slot, copy the numbers from your item’s tooltip, and the app says whether it’s'} worth keeping at your level.</p>${pictures}${message}</section>`;
  return `<section class="panel upgrade-list"><p class="eyebrow">Upgrade first</p>${list.length?`<ol>${list.slice(0,5).map(({id,verdict})=>`<li><button type="button" data-compare-slot="${id}"><strong>${slotLabel(id)}</strong> <span>${verdict.title}</span></button></li>`).join('')}</ol>`:'<p>Nothing you’ve added needs replacing.</p>'}
    <p class="muted">Judged for level ${state.level}. Keep your level up to date at the top.</p>${pictures}${message}</section>`;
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
  const nextCheck=gearTip();
  const slotMarkup=({id,label,key,item:target,owned})=>{
    const verdict=showOwned&&owned&&verdictFor(id,weaponSet);
    const item=showOwned ? owned && {...owned,src:ownedArt(owned)||genericArt(owned.base||target?.base||'',key.replace(/\d.*$/,'')),generic:!ownedArt(owned)} : target;
    return `<button type="button" class="equipment-slot slot-${id}${item?'':' empty-slot'}${verdict?` has-verdict verdict-${verdict.verdict}`:''}"
    data-gear-slot="${id}" ${item?`data-gear-key="${escape(item.key)}"`:''} aria-pressed="${active.id===id}"
    aria-label="${escape(label+' · '+(item?.title||(showOwned?'Empty':'No recommendation'))+(verdict?' · '+verdict.title:''))}">
    ${item?.src?`<img src="${item.src}" alt="" draggable="false" class="${item.generic?'generic':''}">`:''}
    <span>${escape(item&&(!item.src||item.generic)?item.base||(showOwned?label:item.title):label)}</span><i class="gear-check" aria-hidden="true" ${!showOwned&&item&&state.done[item.key]?'':'hidden'}>✓</i></button>`;
  };
  view.innerHTML=`<div class="panel equipment-panel"><div class="heading">
    <div><h2>Equipment</h2><p class="muted">Character level ${state.level}${stage?` · Showing targets for ${preview?'levels ':'your level, bracket '}${stage.label}`:''}</p></div>
    <div class="controls" aria-label="Weapon set"><button data-weapon-set="1" aria-pressed="${weaponSet===1}">Set I</button><button data-weapon-set="2" aria-pressed="${weaponSet===2}">Set II</button></div></div>
    <div class="controls gear-modes" aria-label="Gear view"><button data-gear-view="targets" aria-pressed="${!showOwned}">Build targets</button><button data-gear-view="owned" aria-pressed="${showOwned}">My gear</button></div>
    ${showOwned?upgradePanel():`<section class="panel gear-next"><div><p class="eyebrow">What to check next</p><h3>${escape(nextCheck.title)}</h3><p class="muted">${escape(nextCheck.text)}</p></div><button type="button" data-compare-slot="${nextCheck.slot}">${nextCheck.action}</button></section>`}
    ${showOwned||stages.length<2&&!stage?.notes.length?'':`<section class="panel gear-plan" aria-label="Gear progression">
      <div class="controls" aria-label="Target stage"><button data-gear-stage="auto" aria-pressed="${gearStage==='auto'}">My level</button>${stages.map(entry=>`<button data-gear-stage="${entry.id}" aria-pressed="${gearStage===entry.id}">${entry.label}</button>`).join('')}</div>
      ${stage?.notes.length?`<dl>${stage.notes.map(([label,tip])=>`<div><dt>${escape(label)}</dt><dd>${escape(tip)}</dd></div>`).join('')}</dl>`:''}
    </section>`}
    <div class="equipment-layout"><div class="equipment-frame" role="group" aria-label="Equipment slots">
      <div class="equipment-body">${slots.slice(0,10).map(slotMarkup).join('')}</div>
      <div class="equipment-belt">${slots.slice(10).map(slotMarkup).join('')}</div>
    </div><div class="equipment-notes">
      <article class="panel equipped-detail" tabindex="-1" aria-live="polite" aria-label="Selected equipment">
        <p class="eyebrow">${escape(active.label)}</p>
        ${showOwned?'':renderGearComparison(active)}
        ${showOwned?`${renderOwned(active)}`:active.item?`<div class="equipped-title">${active.item.src?`<img src="${active.item.src}" alt="">`:''}<h3>${escape(active.item.title)}</h3></div>
          ${gearSource(active.item)}
          ${checkbox(active.item.key,'Gear checked')}
          ${active.item.notes?`<pre>${escape(active.item.notes)}</pre>`:''}`
          :'<h3>No recommendation</h3><p class="muted">The guide leaves this slot empty for this stage.</p>'}
      </article>
    </div></div></div>`;
}

/* ---------- Guide ---------- */
const guideLink = () => extras?.guide || build.link;
function renderGuide() {
  const description=plain(build.description).trim();
  const rotations=extras?.rotations;
  const suggested=extras?.rotationFor?.(state.level);
  view.innerHTML=`<section class="panel combat-guide">
    <h2>How to play the build</h2>
    ${extras?.intro?`<p>${extras.intro}</p>`:''}
    ${rotations?`<p class="muted">The suggested rotation opens for your level. Choose an earlier setup if you haven’t equipped the skills yet.</p>
    ${Object.entries(rotations).map(([key,rotation])=>`<details ${key===suggested?'open':''}><summary>${escape(rotation.title)}</summary>
      <div class="grid combat-steps">${[['Clearing packs',rotation.clear],['Bosses and tough rares',rotation.boss]].map(([title,steps])=>`
        <section><h3>${title}</h3><ol>${steps.map(([skill,when])=>`<li><strong>${escape(skill)}</strong><p>${escape(when)}</p></li>`).join('')}</ol></section>`).join('')}</div>
    </details>`).join('')}`:''}
    ${extras?.combatHelp?`<h3 class="combat-help-title">If the rotation breaks</h3>
    ${extras.combatHelp.map(([title,answer])=>`<details><summary>${escape(title)}</summary><p>${escape(answer)}</p></details>`).join('')}`:''}
    ${description?`<h3 class="combat-help-title">From the guide author</h3><pre>${escape(description)}</pre>`:''}
    ${!rotations&&!description?'<p class="muted">This build file has no play notes. Open the full guide for the rotation.</p>':''}
    <p>${guideLink()?`<a href="${escape(guideLink())}">Full guide</a>`:''}${(extras?.links||[]).map(([label,url])=>` · <a href="${url}">${escape(label)}</a>`).join('')}</p>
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
function renderNow() {
  const nextSteps=route.filter(p=>!complete(p)).slice(0,4);
  const tasks=upcomingTasks(3);
  const tip=gearTip();
  const doneCount=route.filter(complete).length;
  const refund=route.filter(p=>complete(p)&&p.until<state.level);
  view.innerHTML=`<div class="now-grid">
    <section class="panel now-passives"><div class="heading"><div><p class="eyebrow">Passive points · ${doneCount}/${route.length}</p>
      <h3>${nextSteps[0]?escape(allocationName(nextSteps[0])):'Tree complete'}</h3></div>
      ${nextSteps[0]?`<button class="primary" data-action="now-mark">Mark allocated</button>`:''}</div>
      ${nextSteps[0]?`<p class="muted">${isAsc(nextSteps[0].key)?'Ascendancy point':'Passive point'} · step ${nextSteps[0].step}</p>`:''}
      ${nextSteps.length>1?`<p class="small-label">Then</p><ol class="then-list" start="${nextSteps[1].step}">${nextSteps.slice(1).map(p=>`<li>${escape(allocationName(p))}${isAsc(p.key)?' <small>(Ascendancy)</small>':''}</li>`).join('')}</ol>`:''}
      ${refund.length?`<p class="refund"><strong>Refund:</strong> ${refund.map(p=>escape(allocationName(p))).join(', ')} <small>(the guide drops these by now)</small></p>`:''}
      <button type="button" data-goto="Tree">Show on tree</button></section>
    ${gemChangesPanel(true)}
    <section class="panel"><p class="eyebrow">Campaign</p>
      ${tasks.length?tasks.map(t=>checkbox(actKey(t.act,t.i),t.task,`Act ${t.act+1} · ${t.location}`)).join(''):'<p>Campaign checklist complete.</p>'}
      <button type="button" data-goto="Campaign">All acts</button></section>
    <section class="panel"><p class="eyebrow">Gear check</p><h3>${escape(tip.title)}</h3><p class="muted">${escape(tip.text)}</p>
      <button type="button" data-compare-slot="${tip.slot}">${tip.action}</button></section>
  </div>`;
}

/* ---------- Build ---------- */
function renderBuild() {
  const passive=route.filter(p=>!isAsc(p.key)), ascendancy=route.filter(p=>isAsc(p.key));
  const taskCount=acts.reduce((sum,[,tasks],i)=>sum+actDone(i,tasks),0);
  const taskTotal=acts.reduce((sum,[,tasks])=>sum+tasks.length,0);
  const metrics=[['Campaign',taskCount,taskTotal],['Passive tree',passive.filter(complete).length,passive.length],['Ascendancy',ascendancy.filter(complete).length,ascendancy.length]];
  const imported=build.link!==bundledLink;
  view.innerHTML=`<section class="panel build-current"><p class="eyebrow">Current build</p>
      <h2>${escape(extras?.title||build.name)}</h2>
      <p class="muted">${escape(ascName())} · ${escape(build.className)}${build.author?' · by '+escape(build.author):''}${imported?'':' · included with the app'}</p>
      <div class="controls">${guideLink()?`<a class="button-link" href="${escape(guideLink())}">Open the guide</a>`:''}${build.link&&build.link!==guideLink()?`<a class="button-link" href="${escape(build.link)}">Maxroll planner</a>`:''}</div>
      <div class="grid">${metrics.map(([title,count,total])=>`<div><h3>${title}</h3><p>${count}/${total}</p><progress aria-label="${title}" value="${count}" max="${total||1}"></progress></div>`).join('')}</div>
    </section>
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
      <p class="muted">Progress is stored in this browser. On iPhone and iPad, open the site in Safari and choose Share → Add to Home Screen.</p>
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
  for (const button of $('#nav').querySelectorAll('button')) {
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
      if (yes) {state.done={};state.act=0;state.ownedGear={};setLevel(1);render();}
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
view.addEventListener('submit',e=>{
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
  document.title=title+' · PoE II Companion';
  $('.masthead h1').textContent=title;
  $('.masthead .eyebrow').textContent='Path of Exile II'+((extras?.author||build.author)?` · ${extras?.author||build.author}’s build`:'');
  $('.masthead h1 + p').textContent=`${ascName()} levelling companion`;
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
  asc=false;selected=undefined;weaponSet=1;selectedGear='main';gearView='targets';candidate=null;pasteNote='';
  dressShell();
  migrateGear();
  setLevel(state.level);
  render();
  if (switching) window.scrollTo({top:0});
}
async function boot() {
  const stored=readStorage(activeBuildKey);
  const [file,treeFile,iconFileList,baseFile]=await Promise.allSettled([stored?Promise.resolve(stored):getJSON('./build.json'),getJSON('./assets/tree.json'),getJSON('./assets/icons.json'),getJSON('./assets/bases.json')]);
  if (file.status!=='fulfilled') throw file.reason;
  bases=baseFile.status==='fulfilled' ? baseFile.value : null;
  icons=iconFileList.status==='fulfilled' ? iconFileList.value : null;
  tree=treeFile.status==='fulfilled' ? treeFile.value : null;
  for (let i=1;i<=100;i++) level.add(new Option(i,i));
  $('#nav').innerHTML=tabs.map(tab=>`<button data-tab="${tab}">${tab}</button>`).join('');
  $('#nav').onclick=e=>{
    const tab=e.target.closest('button')?.dataset.tab;
    if (tab && tab!==state.tab) {state.tab=tab;importNote='';save();render();}
  };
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
