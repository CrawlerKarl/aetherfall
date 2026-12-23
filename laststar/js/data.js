'use strict';
// ---------------------------------------------------------------- powers
// el: colour family. ship: needs drawing on the ship, star: changes the star.
LS.EL = {
  ember: [1.0, 0.42, 0.12], void: [0.62, 0.34, 1.0], sky: [1.0, 0.74, 0.3], storm: [0.55, 0.62, 1.0],
  frost: [0.42, 0.86, 1.0], grove: [0.5, 1.0, 0.36], steel: [1.0, 0.9, 0.72], ward: [0.3, 0.95, 0.85],
};
LS.POWERS = {
  ember:   { name: 'Ember Tail',   el: 'ember', say: ['The star leaves a burning trail', 'Wider, hotter fire', 'Fire lasts twice as long'] },
  gravity: { name: 'Gravity Core', el: 'void',  say: ['The star drags creatures in', 'Stronger pull', 'Pulls from half the sky'] },
  meteor:  { name: 'Meteor Call',  el: 'sky',   say: ['Every third strike calls a meteor', 'Two meteors', 'Three meteors, every second strike'] },
  twin:    { name: 'Twin Star',    el: 'sky',   say: ['A small second star', 'Two small stars', 'Three small stars'] },
  blades:  { name: 'Orbit Blades', el: 'steel', say: ['Two blades circle you and fly up on each strike', 'Three blades', 'Four long blades'] },
  split:   { name: 'Split Cannon', el: 'steel', say: ['Four bolts in a fan', 'Six bolts', 'Eight bolts'] },
  chain:   { name: 'Chain Spark',  el: 'storm', say: ['Star hits jump to two more', 'Jumps to three', 'Jumps to five'] },
  lance:   { name: 'Lance',        el: 'storm', say: ['A piercing beam every few seconds', 'Faster and wider', 'Twin beams'] },
  frost:   { name: 'Frost Corona', el: 'frost', say: ['Star hits freeze, frozen foes shatter', 'Longer freeze, more shards', 'Freezes everything near it'] },
  aegis:   { name: 'Aegis',        el: 'ward',  say: ['A shield that grows back', 'Grows back faster', 'Holds two hits'] },
  seeds:   { name: 'Seedburst',    el: 'grove', say: ['Star hits throw homing thorns', 'More thorns', 'Thorns pierce'] },
  wisps:   { name: 'Wisps',        el: 'grove', say: ['Two spirits fight beside you', 'Three spirits', 'Four spirits, faster'] },
};
LS.FUSIONS = {
  blacksun:  { name: 'Black Sun',     el: 'void',  of: ['ember', 'gravity'],  say: ['Your star becomes a black hole in a ring of fire', 'It swallows more', 'It swallows bosses’ shots whole'] },
  cataclysm: { name: 'Cataclysm',     el: 'ember', of: ['gravity', 'meteor'], say: ['Every strike brings meteors, every fourth a giant', 'More meteors', 'Every third a giant'] },
  starfall:  { name: 'Starfall',      el: 'sky',   of: ['meteor', 'twin'],    say: ['Every strike rains bouncing stars', 'A heavier rain', 'A storm of stars'] },
  orrery:    { name: 'Orrery',        el: 'sky',   of: ['twin', 'blades'],    say: ['Planets ring you and sweep the sky on each strike', 'More planets', 'A third ring'] },
  sawstorm:  { name: 'Saw Storm',     el: 'steel', of: ['blades', 'split'],   say: ['You throw blades that ricochet', 'Faster blades', 'Twin blades'] },
  dragon:    { name: 'Dragon Breath', el: 'ember', of: ['split', 'ember'],    say: ['You breathe fire. Strikes throw it', 'Longer, hotter', 'White fire'] },
  judgement: { name: 'Judgement',     el: 'storm', of: ['chain', 'lance'],    say: ['Lightning columns fall on every strike', 'More columns', 'It never stops'] },
  glacier:   { name: 'Glacier Ray',   el: 'frost', of: ['lance', 'frost'],    say: ['A sweeping beam of ice', 'It sweeps longer', 'Two beams'] },
  mirror:    { name: 'Mirror Ward',   el: 'ward',  of: ['frost', 'aegis'],    say: ['Shots near you fly back as ice', 'Turns back more', 'Turns back everything'] },
  worldtree: { name: 'World Tree',    el: 'grove', of: ['aegis', 'seeds'],    say: ['A thorn halo that shields and heals', 'More thorns, faster healing', 'Blooms twice as often'] },
  swarm:     { name: 'Swarm',         el: 'grove', of: ['seeds', 'wisps'],    say: ['A cloud of fireflies hunts for you', 'A bigger cloud', 'A plague'] },
  choir:     { name: 'Storm Choir',   el: 'storm', of: ['wisps', 'chain'],    say: ['Spirits joined by live lightning', 'A fifth spirit', 'The lightning joins your star'] },
};
LS.WONDERS = {
  tramp:   { name: 'Safety Net',    say: 'The floor bounces your star back once per rally' },
  echo:    { name: 'Echo Ship',     say: 'A mirror ship flies opposite you and strikes too' },
  phoenix: { name: 'Phoenix Heart', say: 'Fall once and rise again in flames' },
  eater:   { name: 'Light Eater',   say: 'Shots your star swallows become darts' },
  giant:   { name: 'Giant Star',    say: 'Your star is half again as big' },
  quake:   { name: 'Heavy Hands',   say: 'Every strike sends a shockwave up the sky' },
  glass:   { name: 'Glass Star',    say: 'Double star damage, but a drop loses the whole rally' },
  overheat:{ name: 'Overheat',      say: 'A sixth heat, hotter than violet' },
  novaheart:{ name: 'Nova Heart',   say: 'Nova fills twice as fast' },
  lodestone:{ name: 'Lodestone',    say: 'Every mote flies to you, worth more' },
  comet:   { name: 'Comet',         say: 'Hold still under the star and your strike is a smash' },
  kindled: { name: 'Kindled',       say: 'Your rally never falls below ten' },
};
LS.VESSELS = [
  { name: 'Pyromancer',   power: 'ember',   el: 'ember', col: 0, need: 0 },
  { name: 'Stormbinder',  power: 'chain',   el: 'storm', col: 1, need: 0 },
  { name: 'Frostweaver',  power: 'frost',   el: 'frost', col: 2, need: 0 },
  { name: 'Druid',        power: 'seeds',   el: 'grove', col: 3, need: 2 },
  { name: 'Aeronaut',     power: 'split',   el: 'steel', col: 4, need: 4 },
  { name: 'Shadowmancer', power: 'gravity', el: 'void',  col: 5, need: 7 },
];
// ---------------------------------------------------------------- realms
// waves: "formation:count:cell:ai@delay[/x,y]" separated by spaces. cells 1-8 creatures
// (odd small, even grown), 9-11 heralds. toys: what stands in the star's path.
LS.REALMS = [
  { name: 'Greenspell Wilds', boss: 'Velmora', title: 'the First Oracle', accent: [0.45, 1.0, 0.55], deep: [0.02, 0.10, 0.09], glow: [1.0, 0.85, 0.45],
    toy: 'pod', fire: 1.5, cap: 6, music: 0, waves: [
      'arc:6:1:drift@0', 'vee:5:3:diver@0 arc:6:1:drift@2.2', 'ring:8:1:drift@0 pincer:6:3:diver@3',
      'snake:9:3:drift@0 arc:5:5:drift@2.5', 'herald:1:9:elite@0 ring:6:7:drift@1', 'wall:14:1:drift@0 vee:5:4:diver@3'] },
  { name: 'Belltower Heights', boss: 'Zephyrion', title: 'Warden of Gales', accent: [0.8, 0.55, 1.0], deep: [0.07, 0.03, 0.13], glow: [1.0, 0.6, 0.75],
    toy: 'bell', fire: 1.15, cap: 9, music: 1, waves: [
      'arc:8:1:drift@0 vee:5:3:diver@2.4', 'march:12:5:drift@0', 'snake:10:3:drift@0 arc:4:6:shield@2',
      'ring:10:7:drift@0 herald:1:9:elite@2', 'pincer:8:3:diver@0 arc:5:2:shield@1.5', 'wall:16:1:drift@0 vee:5:4:diver@3'] },
  { name: 'The Drowned Reach', boss: 'Thalassar', title: 'the Deep Current', accent: [0.25, 0.9, 0.95], deep: [0.0, 0.06, 0.13], glow: [0.4, 1.0, 0.9],
    toy: 'bubble', fire: 1.0, cap: 12, music: 2, waves: [
      'snake:10:5:drift@0', 'arc:6:3:split@0 pincer:6:1:diver@2.5', 'ring:9:7:drift@0 ring:5:4:split@2/0,-10',
      'herald:1:10:elite@0 vee:7:5:diver@2', 'eight:12:1:drift@0 arc:4:4:split@3', 'wall:14:3:drift@0 snake:8:6:diver@2.5'] },
  { name: 'The Foundry', boss: 'Clockwork Regent', title: 'who never stops', accent: [1.0, 0.5, 0.18], deep: [0.13, 0.03, 0.02], glow: [1.0, 0.6, 0.2],
    toy: 'brick', fire: 1.0, cap: 13, music: 3, waves: [
      'arc:5:1:drift@1.5', 'vee:5:5:diver@0 arc:4:3:bomber@2.5', 'pincer:8:7:diver@1',
      'herald:1:9:elite@0 arc:4:4:bomber@2', 'march:12:1:drift@0 vee:5:6:diver@4', 'ring:8:5:drift@0 arc:5:8:bomber@3'] },
  { name: 'Chrome City', boss: 'Voltrex', title: 'the Grid Tyrant', accent: [1.0, 0.35, 0.8], deep: [0.03, 0.04, 0.13], glow: [1.0, 0.75, 0.35],
    toy: 'portal', fire: 0.85, cap: 16, music: 4, waves: [
      'march:14:1:drift@0 thief:2:5:thief@2', 'snake:12:3:drift@0 arc:4:2:gunner@2', 'eight:12:7:drift@0 thief:3:5:thief@1.5',
      'herald:2:9:elite@0 vee:7:3:diver@3', 'ring:10:1:drift@0 ring:6:6:gunner@2/0,-10 thief:2:5:thief@4', 'wall:18:7:drift@0 pincer:8:4:diver@3'] },
  { name: 'The Glass Spires', boss: 'Nyxharrow', title: 'the Carrion Angel', accent: [0.62, 0.7, 1.0], deep: [0.04, 0.04, 0.15], glow: [0.9, 0.85, 1.0],
    toy: 'prism', fire: 0.8, cap: 18, music: 5, waves: [
      'ring:9:1:drift@0 arc:2:6:linker@1.2', 'vee:7:3:diver@0 snake:10:7:drift@2', 'march:12:1:drift@0 arc:3:6:linker@1 arc:3:4:gunner@3',
      'herald:1:9:elite@0 arc:2:6:linker@1 pincer:6:3:diver@3', 'eight:14:3:drift@0 arc:4:8:shield@2.5', 'wall:16:7:drift@0 arc:3:6:linker@1 vee:7:4:diver@4'] },
  { name: 'The Rift Atolls', boss: 'Pale Eclipse', title: 'who drinks the light', accent: [0.3, 1.0, 0.8], deep: [0.0, 0.08, 0.11], glow: [0.75, 0.5, 1.0],
    toy: 'ring', fire: 0.75, cap: 20, music: 6, waves: [
      'eight:14:3:drift@0', 'snake:12:7:diver@0 arc:4:2:gunner@2', 'ring:10:5:drift@0 ring:6:8:split@1.5/0,-10',
      'herald:2:10:elite@0 pincer:8:3:diver@3', 'wall:16:1:drift@0 arc:4:4:gunner@2 thief:2:5:thief@4', 'vee:9:3:diver@0 march:14:7:drift@2.5'] },
  { name: 'The Crucible', boss: 'Omega Seraph', title: 'the Last Verdict', accent: [1.0, 0.3, 0.25], deep: [0.14, 0.02, 0.03], glow: [1.0, 0.6, 0.3],
    toy: 'brazier', fire: 0.7, cap: 22, music: 7, waves: [
      'herald:1:9:elite@0 arc:6:1:drift@1', 'pincer:10:3:diver@0 arc:4:6:shield@2', 'herald:1:10:elite@0 ring:8:7:drift@1.5 arc:3:2:bomber@4',
      'march:14:5:drift@0 vee:7:8:diver@3', 'herald:2:11:elite@0 arc:2:6:linker@1', 'wall:18:1:drift@0 arc:5:4:gunner@2 vee:7:3:diver@5'] },
  { name: 'The Cradle', boss: 'Aurelion Prime', title: 'the First Fusion', accent: [1.0, 0.78, 0.4], deep: [0.06, 0.03, 0.15], glow: [1.0, 0.8, 0.45],
    toy: 'all', fire: 0.62, cap: 25, music: 8, waves: [
      'eight:14:5:drift@0 arc:4:2:gunner@2', 'herald:1:9:elite@0 ring:10:3:drift@1 arc:2:8:linker@2', 'wall:18:7:drift@0 vee:7:5:diver@2.5',
      'snake:14:3:drift@0 arc:5:6:bomber@2 thief:3:5:thief@3', 'herald:3:9:elite@0 pincer:8:7:diver@4', 'march:16:5:drift@0 ring:8:4:split@2 vee:7:8:diver@5'] },
];
LS.HEAT = [ // star colour by heat
  [1.0, 0.36, 0.10], [1.0, 0.68, 0.18], [1.0, 0.86, 0.62], [0.36, 0.72, 1.0], [0.74, 0.36, 1.0], [0.45, 1.0, 0.78]];
LS.HEATAT = [0, 5, 12, 22, 35, 55];
