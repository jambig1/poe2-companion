export const acts = [
  ['Ogham', [
    ['Beira of the Rotten Pack', 'Clearfell · Use the Head of the Winter Wolf for cold resistance.'],
    ['Finding the Forge', 'Ask Renly about the forge after healing the Hooded One. Retrieve the smithing tools in Ogham Village.'],
    ['The Crowbell', 'Hunting Grounds · Use the Book of Specialisation.'],
    ['The King in the Mists', 'Freythorn · Use the Gembloom Skull for Spirit.'],
    ['The Lost Lute', 'Ogham Farmlands · Find Una’s lute and bring it back to her.'],
    ['Candlemass, the Living Rite', 'Ogham Manor · Use Candlemass’ Essence for maximum Life.'],
    ['Count Geonor', 'Ogham Manor · Finish the act.']
  ]],
  ['Vastiri', [
    ['Kabala, Constrictor Queen', 'Keth · Use the Book of Specialisation.'],
    ['Ancient Vows', 'Take the Kabala Clan and Sun Clan relics to the altar in the Valley of the Titans.'],
    ['Tradition’s Toll', 'Recover the Final Letter in Deshar and take it to Shambrin.'],
    ['Trial of the Sekhemas', 'Follow Balbala’s quest to unlock Assassin and record your Ascendancy points.'],
    ['Jamanra', 'The Dreadnought · Finish the act.']
  ]],
  ['Utzaal', [
    ['Mighty Silverfist', 'Jungle Ruins · Use the Book of Specialisation.'],
    ['Blackjaw, the Remnant', 'Jiquani’s Machinarium · Claim the permanent fire resistance reward.'],
    ['Ignagduk, the Bog Witch', 'The Azak Bog · Use the Gemrot Skull for Spirit.'],
    ['Venom Draught', 'The Venom Crypts · Recover the Corpse-Snake Venom and choose a draught.'],
    ['Sacrificial Heart', 'Bring the Heart to the ritual site in Aggorat and use the Sacrificial Dagger.'],
    ['Doryani', 'The Black Chambers · Finish the act.']
  ]],
  ['Ngamakanui', [
    ['Dark Mists', 'Journey’s End · Defeat Omniphobia and use the Mist-shrouded Tome.'],
    ['Great White One', 'Find the encounter and claim its permanent reward.'],
    ['Trial of the Ancestors', 'Complete the trial and claim Hinekora’s reward.'],
    ['Ngakanu', 'Finish the act and review the transition to Eclipse if available.']
  ]],
  ['Oriath', [
    ['Dear Veronica', 'Grand Arena · Resolve the quest with Thrax and claim the Book of Specialisation.'],
    ['Pleasure and Pain', 'Resolve the encounter with Armando and claim the Book of Specialisation.'],
    ['Permanent rewards', 'Review the Act 5 entries on your in-game Passive Skill screen.'],
    ['Return to the story route', 'Finish the Oriath story and travel onward to Act 6.']
  ]],
  ['The Corrupted Expanse', [
    ['Asala’s Dream', 'Clear this dream in the Corrupted Expanse.'],
    ['Doryani’s Dream', 'Clear this dream in the Corrupted Expanse.'],
    ['Tavakai’s Dream', 'Clear this dream in the Corrupted Expanse.'],
    ['Oriana, the Fractured', 'Speak to the Hooded One to enter Oriana’s Dream. Defeat Oriana and use her Book of Specialisation.'],
    ['The Beast', 'Reach the Nexus of Nightmare and defeat the Beast.'],
    ['Report to Doryani', 'Return to the Ziggurat Refuge after defeating the Beast and claim Doryani’s book.']
  ]]
];

export const rotations = {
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

export const combatHelp = [
  ['Shroud is on cooldown','Finish a weak enemy to reset it if there is one nearby. Against a lone boss, dodge out and wait for your next opening.'],
  ['Shadow Extraction feels like it does nothing','Hit with Blade of Night first so the target has Engulfed in Darkness. Save Extraction for a survivor or a boss you can follow up on.'],
  ['Eclipse is empty','Keep using the Shroud rotation. Generate Darkness through your normal setup before committing to the next burst.'],
  ['Too many buttons','Start with Shroud and Blade of Night for clearing. For bosses, choose Ethereal Knives or Shrapnel Trap for Impales, then add the optional traps only if you want them.'],
  ['Mana keeps running out','Look for physical attack damage leeched as mana on a ring or gloves. Check your mana flask and avoid upgrading costly gems faster than you can sustain them.']
];
