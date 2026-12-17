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
    title:'Acts 1–2',
    clear:['Enter Stealth with Shroud.', 'Ambush the pack with Blade of Night for area damage, or Viper Strike before Blade of Night is available.', 'Use the Ambush kill to reset Shroud and move into the next pack.'],
    boss:['Use Shroud, then set Shrapnel Trap while stealthed. Ethereal Knives are the dagger-only Impale option.', 'Ambush with Viper Strike and weave in more strikes while Shroud recovers.', 'Once Shadow Extraction is available, apply Engulfed in Darkness with Blade of Night and follow with Shadow Extraction.']
  },
  middle: {
    title:'Acts 3–4',
    clear:['Shroud into a pack and Ambush with Blade of Night.', 'Use Shadow Extraction if marked enemies survive, then move on when Shroud resets.'],
    boss:['Open with Blade of Night to apply Engulfed in Darkness. Use Shadow Extraction to create Shades.', 'Use Shroud and prepare Impales with Shrapnel Trap or Ethereal Knives. Add Electrocution Trap if you have it equipped.', 'Ambush with Shadow Assault. Repeat once Shroud is available.']
  },
  late: {
    title:'After unlocking Eclipse',
    clear:['Keep the Shroud and Blade of Night loop for ordinary packs.', 'Use Eclipse when charged to chain Ambush attacks on tougher groups.'],
    boss:['Apply Engulfed in Darkness with Blade of Night, then use Shadow Extraction to build Shades.', 'Build Impales with Ethereal Knives or the Shrapnel Trap granted by Snare Trap.', 'Activate Eclipse when charged and use your dagger attacks for the Ambush window. Return to Shroud between windows.']
  }
};
