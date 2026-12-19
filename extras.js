// Hand-written notes for specific guides. They are shown only when the
// active build's planner link matches, on top of the generic layout.
const rotations = {
  early: {
    title:'Early campaign · Viper Strike',
    clear:[
      ['Shroud','Dash to the edge of the pack and enter Stealth. Stay far enough out to avoid being spotted before you attack.'],
      ['Blade of Night or Viper Strike','Ambush an easy target. Use Blade of Night for groups once you have it, or Viper Strike while levelling toward it.'],
      ['Shroud again','A kill resets Shroud. Use the reset to move to the next pack or reposition.']
    ],
    boss:[
      ['Shroud → Shrapnel Trap','Enter Stealth and lay one to three traps to prepare Impales. For a dagger-only setup, throw Ethereal Knives from Stealth instead.'],
      ['Viper Strike','Ambush during a safe opening to trigger Virulent Burst. Follow with a couple of strikes if you can stay in melee.'],
      ['Blade of Night → Shadow Extraction','Once both skills are available, apply Engulfed in Darkness with Blade of Night and use Extraction to create Shades. Repeat when Shroud is ready.']
    ]
  },
  middle: {
    title:'Mid campaign · Shadow Assault',
    clear:[
      ['Shroud → Blade of Night','Enter Stealth from the edge and Ambush a weaker enemy in the group.'],
      ['Shadow Extraction','Use it if a marked enemy survives. The setup can create Shades for the next fight. Skip it when Blade of Night clears the pack.'],
      ['Shroud','Use the kill reset to move straight into the next pack.']
    ],
    boss:[
      ['Blade of Night → Shadow Extraction','Apply Engulfed in Darkness, then consume it to create Shades before your damage window.'],
      ['Shroud → Impale setup','Enter Stealth. Lay Shrapnel Traps or throw Ethereal Knives. Electrocution Trap is optional if equipped.'],
      ['Shadow Assault','Press it from Stealth to go straight to its final strike. Existing Shades can join in with Backstabs. Reposition and repeat during the next safe opening.']
    ]
  },
  late: {
    title:'Eclipse · From level 52 once equipped',
    clear:[
      ['Shroud → Blade of Night','Use your usual Stealth opener for ordinary packs.'],
      ['Eclipse → Blade of Night','Spend charged Eclipse on a dense or tough group to chain Ambushes. Use Shadow Extraction on marked enemies that survive.']
    ],
    boss:[
      ['Blade of Night → Shadow Extraction','Mark the boss and create Shades before committing to your burst.'],
      ['Set up Impales','Use Ethereal Knives or the Shrapnel Trap granted by your Snare Trap. If Eclipse is still charging, fight in short Shroud windows.'],
      ['Eclipse → Shadow Assault','Activate Eclipse during a safe opening and repeat Shadow Assault while the window lasts. Return to Shroud between windows.']
    ]
  },
  endgame: {
    title:'Endgame · Optional Sandblast sword swap',
    clear:[
      ['Shroud → Blade of Night','Keep the dagger loop for regular packs. Use Shadow Extraction only when marked enemies survive.'],
      ['Eclipse → Blade of Night','Use a charged Eclipse for extended clearing. Save Sandblast for when you want its utility, since it can break Stealth.']
    ],
    boss:[
      ['Sandblast → Eclipse','Charge both before the fight if possible. Activate Sandblast from your sword set so its hits can extract Impales, then start Eclipse.'],
      ['Blade of Night','Mark the boss once with Engulfed in Darkness. Generating Darkness from the Impale setup helps sustain the Eclipse window.'],
      ['Shadow Assault','Repeat it during Eclipse. This variant needs Impale on Shadow Assault so Sandblast has stacks to extract.'],
      ['Shadow Extraction → Blade of Night','If Impale stacks cap and Sandblast falls behind, weave these in that order, then return to Shadow Assault.']
    ]
  }
};

const combatHelp = [
  ['Shroud is on cooldown','Finish a weak enemy to reset it if there is one nearby. Against a lone boss, dodge out and wait for your next opening.'],
  ['Shadow Extraction feels like it does nothing','Hit with Blade of Night first so the target has Engulfed in Darkness. Save Extraction for a survivor or a boss you can follow up on.'],
  ['Eclipse is empty','Keep using the Shroud rotation. Generate Darkness through your normal setup before committing to the next burst.'],
  ['Too many buttons','Start with Shroud and Blade of Night for clearing. For bosses, choose Ethereal Knives or Shrapnel Trap for Impales, then add the optional traps only if you want them.'],
  ['Mana keeps running out','Look for physical attack damage leeched as mana on a ring or gloves. Check your mana flask and avoid upgrading costly gems faster than you can sustain them.']
];

const gearNotes = {
  1:[['Daggers','Look for Crone Knives. Check the Red Vale weapon piles, then the Clearfell vendor for a second knife.'],
    ['First upgrades','Spend early currency on a dagger with added or increased physical damage. Look for attack damage on rings and gloves as they become available.']],
  10:[['Daggers','Move to dual Simple Daggers when you can equip them. Look for added physical damage and increased physical damage on the same weapon. Check town vendors and area drops for bases.'],
    ['Mana sustain','From Act 2, look for physical attack damage leeched as mana on a ring or gloves. Added physical damage to attacks is also valuable.'],
    ['Second set','Look for a Clamping Trap with physical damage in ordinary loot or trade. Keep upgrading life and resistances on armour as you progress.']],
  50:[['Daggers','Look for a Phantom Kris and Mail Breaker as shown in the export. Compare physical damage per second against your current daggers before replacing them.'],
    ['Boss set','Look for a Snare Trap for Set II. Its granted Shrapnel Trap can apply Snared and help your melee damage on bosses. Check loot or search trade by base.'],
    ['Before maps','Get mana leech on a ring or gloves, improve life and resists, and upgrade your flasks. Keep movement speed on boots when replacing them.']],
  65:[['Daggers','Use the two Honed Dagger examples as targets. Prioritise physical DPS, then useful melee levels or critical chance. A strong rare base with room for an upgrade can be a good trade purchase.'],
    ['Jewellery and armour','Look for mana leech on a ring or gloves, then life, resists and useful attributes. The Sleek Jacket and Brigand Mask are example bases.'],
    ['Flasks','Upgrade to Ultimate Life and Mana Flasks as you find them. Look for useful recovery and charge modifiers.'],
    ['Endgame · Main set','Keep upgrading physical DPS on both daggers. Look for critical chance and useful melee levels, and add Shade limit or Darkness where the gear supports your setup.'],
    ['Endgame · Optional Sandblast sword','ZiggyD uses utility swords in Set II to extract Impales. Look for Elysium on trade, or use a rare Gothic or Vampiric Sword with leech or life gained on hit. Keep an eye on Strength requirements.'],
    ['Endgame · Prospero’s Coins','Allocate Prospero’s Blade to unlock coins from slain unique bosses. Look for Shademaster for Shade limit or Weapon Mastery: Ruin for better map clear.'],
    ['Endgame · Mana and defences','ZiggyD aims for over 10% mana leech from gear. Start with rings or gloves and upgrade the Ultimate Mana Flask before stacking more melee gem levels.']]
};

export const guideExtras = {
  'https://maxroll.gg/poe2/planner/5b9x6007': {
    title:'The Dagger Shadow',
    author:'ZiggyD',
    guide:'https://maxroll.gg/poe2/build-guides/the-dagger-shadow-leveling-guide',
    intro:'Start with <strong>Shroud → Blade of Night</strong> for packs, or use Viper Strike until Blade of Night is available. For a boss, set up your damage first and attack during a safe opening.',
    rotations, combatHelp, gearNotes,
    rotationFor:level=>level>=65?'endgame':level>=52?'late':level>=23?'middle':'early',
    links:[['Sandblast weapon-swap video','https://www.youtube.com/watch?v=hwgFRur4V4Q']]
  }
};
