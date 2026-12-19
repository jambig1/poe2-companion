import {guideCatalogue} from './catalogue.js?v=10';
import {acts,rotations,combatHelp} from './campaign.js?v=8';
import {createTree} from './tree.js?v=10';
import {artRows,buildArt} from './build-art.js';
import {gearImages} from './gear-images.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain = value => String(value||'').replace(/<[^>]*>/g,'').replace(/[{}]/g,'').replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,key,label)=>label||key);
const isDeadeye = new URLSearchParams(location.search).get('build')==='deadeye';
const storageKey = isDeadeye?'deadeye-v1':'dagger-v2';
const tabs = ['Now','Tree','Gems','Gear','Campaign','Combat','Progress','Builds'];
const view = $('#view');
const level = $('#level');

let prefs = {};
let storageOK = true;
try { prefs = JSON.parse(localStorage.getItem(storageKey)||'{}') || {}; }
catch {storageOK = false;}
const migratedTabs = ['Tree','Gems','Gear','Combat'];
const state = {
  level: Math.min(100,Math.max(1,Number(prefs.level)||1)),
  tab: tabs.includes(prefs.tab) ? prefs.tab : migratedTabs[prefs.tab] || 'Now',
  ownedGear: prefs.ownedGear && typeof prefs.ownedGear==='object' && !Array.isArray(prefs.ownedGear) ? prefs.ownedGear : {},
  done: prefs.done && typeof prefs.done==='object' ? prefs.done : {},
  act: Math.min(5,Math.max(0,Number(prefs.act)||0))
};
let build, data, route, steps, tree, selected, asc = false, sequenceOpen = false;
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
const atLevel = entry => {
  if (isDeadeye) return entry.act===Math.min(state.act,4);
  const [first,last]=entry.level_interval;
  return first<=state.level && last>=state.level;
};
const markKey = step => 'p'+step;
const complete = ({step}) => Boolean(state.done[markKey(step)]);
const isAsc = key => Boolean(data?.nodes[key]?.asc || (!data && key?.startsWith('Ascendancy')));
const nextGlobal = () => route.find(p=>!complete(p));
const sceneRoute = () => route.filter(p=>isAsc(p.key)===asc);
const sceneNext = () => sceneRoute().find(p=>!complete(p));
const allocationName = p => data?.nodes[p.key].name || p.export.id;
const checkbox = (id,title,desc='',icon='') => `<label class="task ${state.done[id]?'done':''}"><input type="checkbox" data-key="${escape(id)}" ${state.done[id]?'checked':''}>${icon}<span>${escape(title)}${desc?`<small>${escape(desc)}</small>`:''}</span></label>`;
function art(key, variant='') {
  const match=buildArt[key];
  if (!match) return '';
  const [column,row]=match;
  return `<span class="build-art ${variant}" aria-hidden="true" style="--art-x:${column/7*100}%;--art-y:${row/(artRows-1)*100}%;--art-rows:${artRows*100}%"></span>`;
}
function gemName(id) {
  if (buildArt[id]) return buildArt[id][2];
  return id.split('/').at(-1).replace(/^(SkillGem|SupportGem)(Ascendancy)?/,'')
    .replace(/([a-z])([A-Z])/g,'$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2')
    .replace(/Martial Tempo/g,'Rapid Attacks').replace(/Arcane Tempo/g,'Rapid Casting')
    .replace(/Concentrated Effect/g,'Concentrated Area').replace(/Magnified Effect/g,'Magnified Area')
    .replace(/Lightning Infusion/g,'Lightning Attunement').replace(/Primal Armament/g,'Elemental Armament')
    .replace(/Ingenuity/g,'Cooldown Recovery').replace(/ One$/,' I').replace(/ Two$/,' II').replace(/ Three$/,' III');
}
const gearSlots = {Weapon:'Main hand',Offhand:'Off hand',BodyArmour:'Body armour',Helm:'Helmet',Gloves:'Gloves',Belt:'Belt',Boots:'Boots',Amulet:'Amulet',Ring:'Ring',Flask:'Flask',Trinket:'Charm'};
const gearName = id => {
  const name=id.replace(/\d+$/,'');
  const number=id.match(/\d+$/)?.[0];
  return ['Ring','Weapon','Offhand'].includes(name) && number ? (gearSlots[name]||name)+' '+number : gearSlots[name]||name;
};

function syncTree(snap=false, animate=true) {
  const next=sceneNext();
  const allNext=nextGlobal();
  const sceneSteps=sceneRoute();
  const count=sceneSteps.filter(complete).length;
  $('#tree-top').innerHTML=`<div class="heading"><div><p class="eyebrow">${asc?(isDeadeye?'Deadeye Ascendancy':'Assassin Ascendancy'):(isDeadeye?'Ranger passive tree':'Shadow passive tree')}</p><h2>${next?escape(allocationName(next)):'Route complete'}</h2></div><div class="controls">${next?'<button class="primary" data-action="mark-next">Mark allocated</button>':''}<button data-action="next-world">Next in build</button></div></div>
  <p class="muted">${next?(isDeadeye?`Planner milestone ${next.export.group} · `:`Step ${next.step} of ${route.length} · `):''}${count}/${sceneSteps.length} ${asc?'Ascendancy':'passive'} points allocated${allNext&&next!==allNext?` · Next unchecked entry is ${allNext.step}`:''}</p>`;
  for (const button of view.querySelectorAll('[data-scene]')) button.setAttribute('aria-pressed',String((button.dataset.scene==='asc')===asc));
  $('#sequence-list').innerHTML=sceneSteps.map(p=>`<div class="row"><div class="grow">${checkbox(markKey(p.step),p.step+'. '+allocationName(p))}</div><button data-node="${p.key}" aria-label="Show step ${p.step} on the tree">Show</button></div>`).join('');
  showDetails();
  tree.update({scene:asc,allocated:new Set(route.filter(complete).map(p=>p.key)),next:next?.key,selected,animate},snap);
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
  const note=allocation ? plain(allocation.export.additional_text).split(/\n\s*\n/).slice(1).join('\n').trim() : '';
  panel.innerHTML=`<div class="heading"><h3>${escape(node.name)}</h3>${allocation?`<small>Step ${allocation.step} · ${complete(allocation)?'Allocated':'Recommended'}</small>`:''}</div>
    ${bonuses?`<ul>${bonuses}</ul>`:'<p class="muted">No passive bonuses listed for this node.</p>'}
    ${node.variants?.length?`<details><summary>Game data variants</summary><ol>${node.variants.map(stats=>`<li>${stats.map(stat=>escape(plain(stat))).join('<br>')}</li>`).join('')}</ol></details>`:''}
    ${note?`<pre>${escape(note)}</pre>`:''}${allocation?checkbox(markKey(allocation.step),'Allocated in game'):''}`;
}
function renderTree() {
  if (!data) {
    view.innerHTML='<div class="panel"><h2>Allocation order</h2><p>The official tree data could not be loaded. Reload to retry the interactive map.</p>'+route.map(p=>checkbox(markKey(p.step),p.step+'. '+allocationName(p))).join('')+'</div>';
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
    <details id="sequence" ${sequenceOpen?'open':''}><summary>${isDeadeye?'Planner milestones':'Allocation steps'}</summary><div id="sequence-list"></div></details>
    ${isDeadeye?'<p class="muted">Havoc’s Damage First variant groups points into milestones. The highlighted node is the next unchecked entry in that group.</p>':''}
    <small>Game geometry, artwork and bonuses from GGG’s 1.0.0 preview export.</small></div>`;
  $('#sequence').ontoggle=e=>{sequenceOpen=e.target.open;};
  tree=createTree($('#tree'),data,key=>{
    selected=key;showDetails();
    tree.update({scene:asc,allocated:new Set(route.filter(complete).map(p=>p.key)),next:sceneNext()?.key,selected});
  });
  syncTree(true,false);
}
const actKey = (act,i) => `campaign-${act+1}-${i+1}`;
const actDone = (act,tasks) => tasks.filter((_,i)=>state.done[actKey(act,i)]).length;
function renderCampaign() {
  const [name,tasks]=acts[state.act];
  view.innerHTML=`<div class="panel"><div class="controls" aria-label="Select act">${acts.map(([,tasks],i)=>`<button data-act="${i}" aria-pressed="${state.act===i}">Act ${i+1} · ${actDone(i,tasks)}/${tasks.length}</button>`).join('')}</div></div>
    <div class="panel"><div class="heading"><h2>Act ${state.act+1} · ${name}</h2><span class="muted">${actDone(state.act,tasks)}/${tasks.length} complete</span></div>
    ${tasks.map(([task,location],i)=>checkbox(actKey(state.act,i),task,location)).join('')}
    <p><a href="https://waypost.gg/poe-2/campaign">Campaign reference</a> · <a href="https://www.poe2forge.com/guides/path-of-exile-2-permanent-bonuses/">Permanent rewards</a></p></div>`;
}
const rangerAct = () => `<label>Campaign act <select data-ranger-act>${acts.map((_,i)=>`<option value="${i}" ${i===state.act?'selected':''}>Act ${i+1}</option>`).join('')}</select></label>`;
const gemPos = () => isDeadeye ? Math.min(state.act,4) : state.level;
const gemMatch = pos => e => isDeadeye ? e.act===pos : e.level_interval[0]<=pos && e.level_interval[1]>=pos;
function gemsAt(pos) {
  const match=gemMatch(pos);
  return build.skills.filter(match).map(g=>({id:g.id,supports:(g.support_skills||[]).filter(match).map(s=>s.id)}));
}
// Where the current bracket starts and where the next one begins.
function gemBracket(pos=gemPos()) {
  if (isDeadeye) return {prev:pos>0?pos-1:null,next:pos<4?pos+1:null,label:p=>'Act '+(p+1)};
  const range=build.skills.find(gemMatch(pos))?.level_interval;
  if (!range) return {prev:null,next:null,label:p=>'level '+p};
  return {prev:range[0]>1?range[0]-1:null,next:range[1]<100?range[1]+1:null,start:Math.max(1,range[0]),end:range[1],label:p=>'level '+p};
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
  const pos=gemPos(), bracket=gemBracket(pos);
  const current=bracket.prev!==null?gemDiff(bracket.prev,pos):null;
  const upcoming=bracket.next!==null?gemDiff(pos,bracket.next):null;
  return `<section class="panel gem-changes"><p class="eyebrow">Gem changes</p>
    ${current?`<h3>${isDeadeye?'Entering '+bracket.label(pos):'Since level '+bracket.start}</h3>${gemDiffList(current)}`:`<h3>Starting setup</h3><p class="muted">Socket the skills ${compact?'on the Gems tab':'below'} as you find them.</p>`}
    ${upcoming?`<details ${!isDeadeye&&bracket.next-pos<=3?'open':''}><summary>Next change at ${bracket.label(bracket.next)}</summary>${gemDiffList(upcoming)}</details>`:'<p class="muted">This is the final setup in the guide.</p>'}
    ${compact?'<button type="button" data-goto="Gems">Open full gem setup</button>':''}</section>`;
}
function gearTip() {
  return isDeadeye?{slot:'main',title:'Compare your bow first',text:'Check the damage and attack speed before swapping. Havoc recommends crafting a Dualstring Bow around level 28.'}:nextGearCheck(state.level);
}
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
  view.innerHTML=`<div class="now-grid">
    <section class="panel now-passives"><div class="heading"><div><p class="eyebrow">Passive points · ${doneCount}/${route.length}</p>
      <h3>${nextSteps[0]?escape(allocationName(nextSteps[0])):'Tree complete'}</h3></div>
      ${nextSteps[0]?`<button class="primary" data-action="now-mark">Mark allocated</button>`:''}</div>
      ${nextSteps[0]?`<p class="muted">${isAsc(nextSteps[0].key)?'Ascendancy point':'Passive point'} · step ${nextSteps[0].step}</p>`:''}
      ${nextSteps.length>1?`<p class="small-label">Then</p><ol class="then-list" start="${nextSteps[1].step}">${nextSteps.slice(1).map(p=>`<li>${escape(allocationName(p))}${isAsc(p.key)?' <small>(Ascendancy)</small>':''}</li>`).join('')}</ol>`:''}
      <button type="button" data-goto="Tree">Show on tree</button></section>
    ${gemChangesPanel(true)}
    <section class="panel"><div class="heading"><p class="eyebrow">Campaign</p>${isDeadeye?rangerAct():''}</div>
      ${tasks.length?tasks.map(t=>checkbox(actKey(t.act,t.i),t.task,`Act ${t.act+1} · ${t.location}`)).join(''):'<p>Campaign checklist complete.</p>'}
      <button type="button" data-goto="Campaign">All acts</button></section>
    <section class="panel"><p class="eyebrow">Gear check</p><h3>${tip.title}</h3><p class="muted">${tip.text}</p>
      <button type="button" data-compare-slot="${tip.slot}">Compare this slot</button></section>
  </div>`;
}
function renderGems() {
  const gems=[...new Map(build.skills.filter(atLevel).map(g=>[JSON.stringify(g),g])).values()];
  const range=gems[0]?.level_interval;
  const bracket=gemBracket();
  const fresh=bracket.prev!==null?gemDiff(bracket.prev,gemPos()):null;
  const isNew=(skill,support)=>fresh&&(support?fresh.newSupportKeys.has(skill+'|'+support):fresh.addedSkills.includes(skill));
  const badge='<em class="new-badge">New</em>';
  view.innerHTML=`<div class="panel"><div class="heading"><h2>Gem setup</h2>${isDeadeye?rangerAct():''}<span class="muted">Character level ${state.level}${range?` · Build bracket ${Math.max(1,range[0])}–${range[1]}`:''}</span></div>
    ${gemChangesPanel()}
    <div class="grid">${gems.map(g=>`<article class="panel${isNew(g.id)?' is-new':''}"><div class="art-heading">${art(g.id)}<h3>${escape(gemName(g.id))}</h3>${isNew(g.id)?badge:''}</div>${checkbox('gem'+g.id,'Skill ready')}
    ${(g.support_skills||[]).filter(atLevel).map(s=>checkbox(g.id+s.id,gemName(s.id),isNew(g.id,s.id)&&!isNew(g.id)?'Support · new this bracket':'Support',art(s.id,'support-art'))).join('')}
    ${g.additional_text?`<pre>${escape(plain(g.additional_text))}</pre>`:''}</article>`).join('')||'<p>No gem setup in the export for this level.</p>'}</div></div>`;
}
const equipmentSlots = [
  ['main','Main hand','Weapon'],['helm','Helmet','Helm1'],['off','Off hand','Offhand'],
  ['left-ring','Ring 1','Ring1'],['chest','Body armour','BodyArmour1'],['amulet','Amulet','Amulet1'],
  ['gloves','Gloves','Gloves1'],['belt','Belt','Belt1'],['right-ring','Ring 2','Ring2'],['boots','Boots','Boots1'],
  ['life','Life flask','Flask1:0'],['charm1','Charm 1','Trinket1:2'],['charm2','Charm 2','Trinket1:3'],
  ['charm3','Charm 3','Trinket1:4'],['mana','Mana flask','Flask1:1']
];
const gearStages = [
  {id:'start',label:'1–9',level:1,title:'Act 1 starter gear',priorities:[
    ['Daggers','Look for Crone Knives. Check the Red Vale weapon piles, then the Clearfell vendor for a second knife.'],
    ['First upgrades','Spend early currency on a dagger with added or increased physical damage. Look for attack damage on rings and gloves as they become available.']
  ]},
  {id:'campaign',label:'10–49',level:10,title:'Campaign upgrades',priorities:[
    ['Daggers','Move to dual Simple Daggers when you can equip them. Look for added physical damage and increased physical damage on the same weapon. Check town vendors and area drops for bases.'],
    ['Mana sustain','From Act 2, look for physical attack damage leeched as mana on a ring or gloves. Added physical damage to attacks is also valuable.'],
    ['Second set','Look for a Clamping Trap with physical damage in ordinary loot or trade. Keep upgrading life and resistances on armour as you progress.']
  ]},
  {id:'late',label:'50–64',level:50,title:'Late campaign · includes level 55',priorities:[
    ['Daggers','Look for a Phantom Kris and Mail Breaker as shown in the export. Compare physical damage per second against your current daggers before replacing them.'],
    ['Boss set','Look for a Snare Trap for Set II. Its granted Shrapnel Trap can apply Snared and help your melee damage on bosses. Check loot or search trade by base.'],
    ['Before maps','Get mana leech on a ring or gloves, improve life and resists, and upgrade your flasks. Keep movement speed on boots when replacing them.']
  ]},
  {id:'maps',label:'65+ Early maps',level:65,title:'First maps',priorities:[
    ['Daggers','Use the two Honed Dagger examples as targets. Prioritise physical DPS, then useful melee levels or critical chance. A strong rare base with room for an upgrade can be a good trade purchase.'],
    ['Jewellery and armour','Look for mana leech on a ring or gloves, then life, resists and useful attributes. The Sleek Jacket and Brigand Mask are example bases.'],
    ['Flasks','Upgrade to Ultimate Life and Mana Flasks as you find them. Look for useful recovery and charge modifiers.']
  ]},
  {id:'endgame',label:'Endgame',level:65,title:'Endgame upgrades',priorities:[
    ['Main set · Shadow Assault','Keep upgrading physical DPS on both daggers. Look for critical chance and useful melee levels, and add Shade limit or Darkness where the gear supports your setup.'],
    ['Optional Set II · Sandblast','ZiggyD uses utility swords to extract Impales. Look for Elysium on trade, or use a rare Gothic or Vampiric Sword with leech or life gained on hit. Keep an eye on Strength requirements.'],
    ['Prospero’s Coins','Allocate Prospero’s Blade to unlock coins from slain unique bosses. Look for Shademaster for Shade limit or Weapon Mastery: Ruin for better map clear. You can also search for those mods on trade.'],
    ['Mana and defences','ZiggyD aims for over 10% mana leech from gear. Start with rings or gloves and upgrade the Ultimate Mana Flask before stacking more melee gem levels. Keep life and resistances strong for maps.']
  ]}
];
function automaticGearStage(level) {
  return [...gearStages].slice(0,-1).reverse().find(stage=>stage.level<=level);
}
let weaponSet=1, selectedGear='main', gearView='targets', gearStage='auto';
const ownedSlot = id => ['main','off'].includes(id) ? id+'-'+weaponSet : id;
const itemArt = base => Object.hasOwn(gearImages,base) ? gearImages[base] : '';
const generalSources = {
  Weapon:'Look for this base in area loot or check town weapon vendors as you level. If you trade, search by base and physical damage.',
  Offhand:'Look for this base in area loot or check town weapon vendors as you level. If you trade, search by base and physical damage.',
  Flask:'Check town flask stock and pick up higher-tier flasks as you progress. Replace yours when the new flask gives better recovery.',
  Trinket:'Look for this charm in campaign loot or trade for the base. Keep the charm that counters the ailment you are facing.',
  Ring:'Check jewellery drops, vendor stock or trade. Compare added attack damage and resistances.',
  Amulet:'Check jewellery drops, vendor stock or trade. Compare attributes, life and resistances.'
};
function gearSource(item) {
  if (item.base==='Crone Knife') return `<h4>Where to get it</h4><p><strong>Act 1 · The Red Vale.</strong> Check the weapon piles for your first Crone Knife. For a second, check the vendor in Clearfell Encampment.</p><p><a href="https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide">ZiggyD’s levelling guide</a></p>`;
  const advice=generalSources[item.type] || 'Check area loot and town vendors for a usable base, or search for the base on trade. Prioritise the listed stats when comparing alternatives.';
  return `<h4>Where to look</h4><p>${advice}</p><small>General sourcing · No specific boss or location confirmed for this target.</small>`;
}
const gearKey = g => 'gear'+g.inventory_id+g.level_interval[0]+':'+g.slot_x+':'+g.slot_y;
function gearItem(g) {
  const [title,...notes]=plain(g.additional_text).split(/\r?\n/);
  const base=title.replace(/ \([^)]* Base\)$/,'').replace(/^Runeforged /,'');
  return {title,base,notes:notes.join('\n').trim(),src:itemArt(base),key:gearKey(g),type:g.inventory_id.replace(/\d+$/,'')};
}
const compareReasons = {
  Weapon:'Compare physical damage per second first. At similar damage, weigh critical chance, attack speed and useful melee levels.',
  Offhand:'Compare this weapon on its own. A stronger base with weak modifiers can still be a downgrade.',
  BodyArmour:'Compare life, resistances and defences. Check that you keep enough Spirit for the skills you use.',
  Helm:'Look for life and resistances you need, then compare evasion and energy shield.',
  Gloves:'Compare added attack damage first. Mana leech can solve sustain if your rings do not cover it.',
  Boots:'Check movement speed before swapping. Then compare life and resistances.',
  Belt:'Compare life, resistances and the charm or flask benefits you use.',
  Ring:'Added attack damage helps clearing. Mana leech is especially useful if you run out of mana while attacking.',
  Amulet:'Check your attribute requirements before swapping, then weigh life, resistances and useful skill levels.',
  Flask:'Compare recovery and charge modifiers against your current flask.',
  Trinket:'Choose the protection you need for the area or boss you are fighting.'
};
function nextGearCheck(level) {
  const gear=state.ownedGear;
  if (!gear['main-1']) return {slot:'main',title:'Start with your main-hand dagger',text:'Add your current dagger to My gear or open its target to see which physical damage stats matter.'};
  const sustainSlots=['left-ring','right-ring','gloves'];
  const hasRecordedLeech=[...sustainSlots,'main-1','off-1'].some(slot=>
    /^\s*(?:leech\s+\d+(?:\.\d+)?%[^\r\n]*\bas mana\b|\d+(?:\.\d+)?%[^\r\n]*\bleeched as mana\b)/im.test(gear[slot]?.notes||'')
  );
  if (level>=10&&!hasRecordedLeech) {
    const slot=sustainSlots.find(id=>gear[id])||sustainSlots[0];
    return {slot,title:'Check mana leech on a ring or gloves',text:'If mana is running out during fights, check for physical attack damage leeched as mana before spending on a weapon. Your saved modifiers don’t currently show a leech roll.'};
  }
  if (!gear['off-1']) return {slot:'off',title:'Check your second dagger',text:'Save your off-hand to compare it with the build target. Compare its physical damage and attack speed before buying a replacement.'};
  return {slot:'main',title:'Compare your daggers first',text:'Look for a meaningful physical damage per second gain. Keep any useful modifiers you rely on when weighing the upgrade.'};
}
function renderGearComparison({label,item,owned},stage,weaponSet) {
  const utility=!item&&stage.id==='endgame'&&label==='Main hand'&&weaponSet===2;
  const priority=item?.notes.split(/\r?\n/).filter(line=>/^\s*\d+\.\s+/.test(line)).slice(0,3);
  const reason=utility ? 'Sandblast extracts Impales. Choose the sword for utility and sustain.' : isDeadeye&&['Weapon','Offhand'].includes(item?.type)?'Compare damage and useful bow modifiers. Check attack speed when upgrading your bow.':compareReasons[item?.type];
  return `<div class="gear-comparison" aria-label="Gear comparison">
    <section><h3>Your item</h3>${owned?`<p><strong>${escape(owned.title)}</strong>${owned.base&&owned.base!==owned.title?`<br><small>${escape(owned.base)}</small>`:''}</p>${owned.notes?`<pre>${escape(owned.notes)}</pre>`:'<p class="muted">Add modifiers to make the comparison easier.</p>'}`:'<p class="muted">No item saved in this slot.</p>'}
      <button type="button" data-gear-view="owned">${owned?'Edit my item':'Add my item'}</button></section>
    <section><h3>What to look for</h3><p><strong>${escape(item?.title||(utility?'Optional Sandblast sword':'No target for this slot'))}</strong></p>
      ${priority?.length?`<ul>${priority.map(line=>`<li>${escape(line.replace(/^\s*\d+\.\s+/,''))}</li>`).join('')}</ul>`:''}</section>
    ${reason?`<div class="gear-why"><h3>Why it matters</h3><p>${reason}</p></div>`:''}
  </div>`;
}
function renderGear() {
  const showOwned=gearView==='owned';
  const currentStage=automaticGearStage(state.level);
  const preview=!showOwned && gearStage!=='auto';
  const stage=preview ? gearStages.find(stage=>stage.id===gearStage) : currentStage;
  const targetLevel=isDeadeye?Number(state.act>=2):preview?stage.level:state.level;
  const gear=build.inventory_slots.filter(({level_interval:[first,last]})=>first<=targetLevel&&last>=targetLevel);
  const bySlot=new Map(gear.map(g=>[
    /^(Flask|Trinket)/.test(g.inventory_id)?g.inventory_id+':'+g.slot_x:g.inventory_id,gearItem(g)
  ]));
  const slots=equipmentSlots.map(([id,label,key])=>({
    id,label,owned:state.ownedGear[ownedSlot(id)],item:bySlot.get(key==='Weapon'||key==='Offhand'?key+weaponSet:key)
  }));
  const active=slots.find(slot=>slot.id===selectedGear)||slots[0];
  const range=gear[0]?.level_interval;
  const nextCheck=gearTip();
  const gearForm=`<form id="owned-gear-form" class="gear-form">
    <label>Item name<input name="name" maxlength="100" required placeholder="e.g. Gloom Fang" value="${escape(active.owned?.title||'')}"></label>
    <label>Item base <small>(optional)</small><input name="base" list="gear-bases" maxlength="100" placeholder="e.g. ${escape(active.item?.base||'Iron Ring')}" value="${escape(active.owned?.base||'')}"></label>
    <datalist id="gear-bases">${Object.keys(gearImages).sort().map(base=>`<option value="${escape(base)}"></option>`).join('')}</datalist>
    <label>Modifiers or notes <small>(optional)</small><textarea name="notes" rows="3" maxlength="1600" placeholder="e.g. Adds 8–14 Physical Damage">${escape(active.owned?.notes||'')}</textarea></label>
    <div class="controls"><button type="submit" class="primary">Save item</button>${active.owned?'<button type="button" data-action="remove-gear">Remove item</button>':''}</div>
  </form>`;
  const slotMarkup=({id,label,item:target,owned})=>{
    const item=showOwned ? owned && {...owned,src:itemArt(owned.base)} : target;
    return `<button type="button" class="equipment-slot slot-${id}${item?'':' empty-slot'}"
    data-gear-slot="${id}" ${item?`data-gear-key="${escape(item.key)}"`:''} aria-pressed="${active.id===id}"
    aria-label="${escape(label+' · '+(item?.title||(showOwned?'Empty':'No recommendation')))}">
    ${item?.src?`<img src="${item.src}" alt="" draggable="false">`:''}
    <span>${escape(showOwned&&item&&!item.src?item.title:label)}</span><i class="gear-check" aria-hidden="true" ${!showOwned&&item&&state.done[item.key]?'':'hidden'}>✓</i></button>`;
  };
  view.innerHTML=`<div class="panel equipment-panel"><div class="heading">
    <div><h2>Equipment</h2>${isDeadeye?rangerAct():''}<p class="muted">Character level ${state.level}${!isDeadeye&&!preview&&range?` · Build bracket ${Math.max(1,range[0])}–${range[1]}`:''}</p></div>
    <div class="controls" aria-label="Weapon set"><button data-weapon-set="1" aria-pressed="${weaponSet===1}">Set I</button><button data-weapon-set="2" aria-pressed="${weaponSet===2}">Set II</button></div></div>
    <div class="controls gear-modes" aria-label="Gear view"><button data-gear-view="targets" aria-pressed="${!showOwned}">Build targets</button><button data-gear-view="owned" aria-pressed="${showOwned}">My gear</button></div>
    ${showOwned?'':`<section class="panel gear-next"><div><p class="eyebrow">What to check next</p><h3>${nextCheck.title}</h3><p class="muted">${nextCheck.text}</p></div><button type="button" data-compare-slot="${nextCheck.slot}">Compare this slot</button></section>`}
    ${isDeadeye||showOwned?'':`<section class="panel gear-plan" aria-label="Gear progression">
      <div class="controls" aria-label="Target stage"><button data-gear-stage="auto" aria-pressed="${gearStage==='auto'}">My level</button>${gearStages.map(entry=>`<button data-gear-stage="${entry.id}" aria-pressed="${gearStage===entry.id}">${entry.label}</button>`).join('')}</div>
      <h3>${stage.title}</h3>${stage.id==='endgame'?'<p class="muted">The slots below show the early-map bases from ZiggyD’s export. Use the upgrades here to take them further.</p>':''}
      <dl>${stage.priorities.map(([label,tip])=>`<div><dt>${label}</dt><dd>${tip}</dd></div>`).join('')}</dl>
      ${stage.id==='endgame'?'<p><a href="https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide">ZiggyD’s endgame gear notes</a> · <a href="https://www.youtube.com/watch?v=hwgFRur4V4Q">Sandblast weapon-swap guide</a></p>':''}
    </section>`}
    <div class="equipment-layout"><div class="equipment-frame" role="group" aria-label="Equipment slots">
      <div class="equipment-body">${slots.slice(0,10).map(slotMarkup).join('')}</div>
      <div class="equipment-belt">${slots.slice(10).map(slotMarkup).join('')}</div>
    </div><div class="equipment-notes">
      <article class="panel equipped-detail" tabindex="-1" aria-live="polite" aria-label="Selected equipment">
        <p class="eyebrow">${escape(active.label)}</p>
        ${showOwned?'':renderGearComparison(active,stage,weaponSet)}
        ${showOwned?`${active.owned?`<div class="equipped-title">${itemArt(active.owned.base)?`<img src="${itemArt(active.owned.base)}" alt="">`:''}<h3>${escape(active.owned.title)}</h3></div>`:'<h3>Add your item</h3>'}
          ${gearForm}${active.item?`<p class="muted">Build target · ${escape(active.item.title)}</p>`:''}`:active.item?`<div class="equipped-title">${active.item.src?`<img src="${active.item.src}" alt="">`:''}<h3>${escape(active.item.title)}</h3></div>
          ${gearSource(active.item)}
          ${checkbox(active.item.key,'Gear checked')}
          ${active.item.notes?`<pre>${escape(active.item.notes)}</pre>`:''}`
          :stage.id==='endgame'&&active.id==='main'&&weaponSet===2
            ?'<h3>Optional Sandblast sword</h3><p>Check trade for Elysium, or look for a rare Gothic or Vampiric Sword with sustain mods. The levelling export leaves this slot empty.</p>'
            :'<h3>No recommendation</h3><p class="muted">The source leaves this slot empty for this stage.</p>'}
      </article>
    </div></div></div>`;
}
function renderCombat() {
  if (isDeadeye) {
    view.innerHTML=`<section class="panel combat-guide"><h2>How to play Lightning Arrow</h2>
      <p>Use Lightning Arrow for packs. Against a boss, place Lightning Rods close to the target before firing Lightning Arrow into them.</p>
      ${build.rotations.map((r,i)=>`<details ${i<2?'open':''}><summary>${escape(r.title)}</summary><ol>${r.steps.map(step=>`<li><strong>${step.skills.map(id=>escape(gemName(id))).join(' → ')}</strong>${step.cue?`<p>${escape(step.cue==='Spam LA into LR/TS'?'Fire Lightning Arrow repeatedly into Lightning Rod and Tornado Shot.':step.cue==='Fire LA into Rods'?'Fire Lightning Arrow into the rods.':step.cue)}</p>`:''}</li>`).join('')}</ol></details>`).join('')}
      <p class="muted">Use the basic boss setup until you have the gems used by the advanced rotations.</p><p><a href="${build.source.url}">Havoc’s full guide</a></p></section>`;
    return;
  }
  const suggested=state.level>=52?'late':state.level>=23?'middle':'early';
  view.innerHTML=`<section class="panel combat-guide">
    <h2>How to play the build</h2>
    <p>Start with <strong>Shroud → Blade of Night</strong> for packs, or use Viper Strike until Blade of Night is available. For a boss, set up your damage first and attack during a safe opening.</p>
    <p class="muted">The suggested rotation opens for your level. Choose an earlier setup if you haven’t equipped the skills yet.</p>
    ${Object.entries(rotations).map(([key,rotation])=>`<details ${key===suggested?'open':''}><summary>${escape(rotation.title)}</summary>
      <div class="grid combat-steps">${[['Clearing packs',rotation.clear],['Bosses and tough rares',rotation.boss]].map(([title,steps])=>`
        <section><h3>${title}</h3><ol>${steps.map(([skill,when])=>`<li><strong>${escape(skill)}</strong><p>${escape(when)}</p></li>`).join('')}</ol></section>`).join('')}</div>
    </details>`).join('')}
    <h3 class="combat-help-title">If the rotation breaks</h3>
    ${combatHelp.map(([title,answer])=>`<details><summary>${escape(title)}</summary><p>${escape(answer)}</p></details>`).join('')}
    <p><a href="https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide">ZiggyD’s full build guide</a> · <a href="https://www.youtube.com/watch?v=hwgFRur4V4Q">Sandblast weapon-swap video</a></p>
  </section>`;
}
function renderProgress() {
  const passive=route.filter(p=>!isAsc(p.key)), ascendancy=route.filter(p=>isAsc(p.key));
  const taskCount=acts.reduce((sum,[,tasks],i)=>sum+actDone(i,tasks),0);
  const taskTotal=acts.reduce((sum,[,tasks])=>sum+tasks.length,0);
  const metrics=[['Campaign',taskCount,taskTotal],['Passive tree',passive.filter(complete).length,passive.length],['Ascendancy',ascendancy.filter(complete).length,ascendancy.length]];
  view.innerHTML=`<div class="panel"><h2>Character progress</h2><div class="grid">${metrics.map(([title,count,total])=>`<div><h3>${title}</h3><p>${count}/${total}</p><progress aria-label="${title}" value="${count}" max="${total||1}"></progress></div>`).join('')}</div>
    <p class="muted">Progress is stored on this device. On iPhone and iPad, open the site in Safari and choose Share → Add to Home Screen.</p>
    <button data-action="reset">Reset saved progress</button></div>`;
}
let buildClass='';
function renderBuilds() {
  const classes=Object.keys(guideCatalogue);
  const visible=buildClass ? [buildClass] : classes;
  view.innerHTML=`<section class="panel build-library">
    <h2>Build library</h2>
    <label>Class <select id="build-class"><option value="">All classes</option>${classes.map(name=>`<option ${name===buildClass?'selected':''}>${name}</option>`).join('')}</select></label>
    ${visible.map(name=>`<section class="build-class"><h3>${name}</h3><div class="grid">${guideCatalogue[name].map(([title,coverage,url,author,tracked,endgame])=>`
      <article class="panel"><h4>${escape(title)}</h4><p class="muted">${coverage} · ${escape(author)}</p>
        <div class="controls">${tracked?'<button type="button" class="primary" data-open-character="'+(tracked===true?'shadow':tracked)+'">Open my tracker</button>':''}<a href="${url}">${tracked?'Original guide':'External guide'}</a>${endgame?`<a href="${endgame}">Endgame guide</a>`:''}</div>
      </article>`).join('')}</div></section>`).join('')}
  </section>`;
}
function render() {
  tree?.destroy();tree=null;
  for (const button of $('#nav').querySelectorAll('button')) {
    if (button.dataset.tab===state.tab) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  ({Now:renderNow,Builds:renderBuilds,Tree:renderTree,Campaign:renderCampaign,Gems:renderGems,Gear:renderGear,Combat:renderCombat,Progress:renderProgress}[state.tab])();
}
function allocate(id,value) {
  if (value) state.done[id]=true;
  else delete state.done[id];
  save();
  if (!tree) {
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
  if (b.hasAttribute('data-open-character')) {
    const target=b.dataset.openCharacter==='deadeye';
    if (target!==isDeadeye) {
      location.href=target?'./?build=deadeye#tree':'./#tree';
      return;
    }
    state.tab='Tree';save();render();
    return;
  }
  const {act,scene,node,action,gearSlot,weaponSet:targetSet,gearView:targetView}=b.dataset;
  if (b.dataset.goto) {state.tab=b.dataset.goto;save();render();window.scrollTo({top:0});return;}
  if (action==='now-mark') {
    const next=nextGlobal();
    if (next) allocate(markKey(next.step),true);
    return;
  }
  if (b.dataset.compareSlot) {
    if (state.tab!=='Gear') {state.tab='Gear';save();render();}
    gearView='targets';gearStage='auto';weaponSet=1;selectedGear=b.dataset.compareSlot;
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
    gearView=targetView;renderGear();
    if (b.closest('.gear-comparison')) {
      view.querySelector('#owned-gear-form input[name="name"]')?.focus();
    } else view.querySelector(`[data-gear-view="${targetView}"]`)?.focus({preventScroll:true});
    return;
  }
  if (action==='remove-gear' && confirm('Remove the saved item from this slot?')) {
    delete state.ownedGear[ownedSlot(selectedGear)];save();renderGear();return;
  }
  if (gearSlot || targetSet) {
    if (gearSlot) selectedGear=gearSlot;
    else {weaponSet=Number(targetSet);selectedGear='main';}
    renderGear();
    view.querySelector(gearSlot?`[data-gear-slot="${gearSlot}"]`:`[data-weapon-set="${targetSet}"]`)?.focus({preventScroll:true});
    return;
  }
  if (act!==undefined) {state.act=Number(act);save();renderCampaign();return;}
  if (scene) {switchScene(scene==='asc');return;}
  if (node) {selected=node;syncTree();tree.focus(node);$('#tree-details').scrollIntoView({block:'nearest'});return;}
  if (action==='reset' && confirm('Reset every saved checkbox and return to character level 1?')) {
    state.done={};state.act=0;setLevel(1);return;
  }
  if (!tree) return;
  if (action==='mark-next' && sceneNext()) allocate(markKey(sceneNext().step),true);
  if (action==='next-world' && nextGlobal()) switchScene(isAsc(nextGlobal().key));
  if (action==='overview') tree.overview();
  if (action==='focus' && sceneNext()) tree.focus(sceneNext().key);
  if (action==='zoom-in') tree.zoom(1.3);
  if (action==='zoom-out') tree.zoom(1/1.3);
});
view.addEventListener('submit',e=>{
  if (e.target.id!=='owned-gear-form') return;
  e.preventDefault();
  const form=new FormData(e.target);
  const title=String(form.get('name')).trim();
  if (!title) {e.target.elements.name.focus();return;}
  const base=String(form.get('base')).trim();
  const canonicalBase=Object.keys(gearImages).find(name=>name.toLowerCase()===base.toLowerCase());
  state.ownedGear[ownedSlot(selectedGear)]={title,base:canonicalBase||base,notes:String(form.get('notes')).trim()};
  save();renderGear();
  if (storageOK) $('#status').textContent='Item saved on this device.';
});
view.addEventListener('change',e=>{
  if (e.target.hasAttribute('data-ranger-act')) {
    state.act=Number(e.target.value);save();render();
    view.querySelector('[data-ranger-act]').focus();
    return;
  }
  if (e.target.id==='build-class') {
    buildClass=e.target.value;renderBuilds();
    view.querySelector('#build-class').focus();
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
  if (['Now','Gems','Gear','Combat','Progress'].includes(state.tab)) render();
}
function migrateGear() {
  for (const g of build.inventory_slots) {
    const key='gear'+g.inventory_id+g.level_interval[0];
    if (state.done[key]) state.done[key+':'+g.slot_x+':'+g.slot_y]=true;
  }
  for (const key of Object.keys(state.done)) if (key.startsWith('gear')&&!key.includes(':')) delete state.done[key];
}
async function boot() {
  const files=await Promise.allSettled([getJSON(isDeadeye?'./deadeye.json':'./build.json'),getJSON('./assets/tree.json')]);
  if (files[0].status!=='fulfilled') throw files[0].reason;
  build=files[0].value;
  data=files[1].status==='fulfilled' ? files[1].value : null;
  if (isDeadeye) {
    document.title='Lightning Arrow Deadeye · PoE II Companion';
    $('.masthead h1').textContent=build.name;
    $('.masthead .eyebrow').textContent='Path of Exile II · Havoc’s build';
    $('.masthead h1 + p').textContent='Ranger levelling companion';
    const source=$('footer a');
    source.href=build.source.url;source.textContent='Havoc on Maxroll';
    if (data) {
      const nodes=Object.fromEntries(Object.entries(data.nodes).filter(([,node])=>!node.asc));
      const edges=data.edges.filter(([from,to])=>nodes[from]&&nodes[to]);
      data={...data,nodes:{...nodes,...build.tree.nodes},edges:[...edges,...build.tree.edges],order:build.tree.order,showShadowArt:false};
    }
  }
  if (location.hash==='#tree') {
    state.tab='Tree';
    history.replaceState(null,'',location.pathname+location.search);
  }
  const lookup=new Map(data?.order.map(p=>[p.step,p.key]));
  route=build.passives.map(entry=>{
    const step=Number(entry.additional_text.match(/Allocation Step #(\d+)/)?.[1]);
    return {step,key:lookup.get(step)||entry.id,export:entry};
  }).sort((a,b)=>a.step-b.step);
  steps=new Map(route.map(p=>[p.key,p]));
  migrateGear();
  for (let i=1;i<=100;i++) level.add(new Option(i,i));
  $('#nav').innerHTML=tabs.map(tab=>`<button data-tab="${tab}">${tab}</button>`).join('');
  $('#nav').onclick=e=>{
    const tab=e.target.closest('button')?.dataset.tab;
    if (tab && tab!==state.tab) {state.tab=tab;save();render();}
  };
  level.onchange=e=>setLevel(Number(e.target.value));
  $('#level-down').onclick=()=>setLevel(state.level-1);
  $('#level-up').onclick=()=>setLevel(state.level+1);
  setLevel(state.level);
  if (!['Now','Gems','Gear','Combat','Progress'].includes(state.tab)) render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline install unavailable',error));
}
boot().catch(error=>{
  view.innerHTML='<div class="panel"><h2>Companion unavailable</h2><p>Reload to retry loading the build export.</p></div>';
  console.error(error);
});
