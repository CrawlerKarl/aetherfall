'use strict';
// Every number and every line of the climb lives here.
(() => {
// attacks: tell = seconds of warning before the first blow; gaps = seconds between blows; red = cannot be met with a punch
const M = (n, tell, blows, dmg, o = {}) => ({ n, tell, blows, dmg, w: 1, ph: 0, kind: 'melee', ...o });
MR.FOES = {
  wren1: { who: 'wren', hp: 250, pips: 2, think: 1.5, pref: 3.6, idle: 'idleW', guard: 'palm', beam: 1, title: 'Champion of the pass', el: 'wind', atk: [M('jab', .72, [0], 8), M('kicks', .78, [0, .42], 7), M('gust', .8, [0], 7, { kind: 'shot', far: 1 }), M('gusts', .8, [0, .36, .36], 6, { kind: 'shot', far: 1, ph: 1 }), M('sweep', .85, [0], 13, { red: 1, ph: 1 })] },
  tallow: { who: 'tallow', hp: 340, pips: 3, think: 1.7, pref: 2.8, idle: 'idleM', guard: 'guard', eat: 1, title: 'He eats the light', el: 'fire', atk: [M('palm', .8, [0], 12), M('belly', .95, [0], 16, { red: 1 }), M('lanterns', .8, [0, .5, .5], 8, { kind: 'shot', far: 1, slow: 1 }), M('palms', .75, [0, .5, .5], 9, { ph: 1 }), M('drink', .95, [0], 12, { red: 1, ph: 1, drain: 1 })] },
  corin: { who: 'corin', hp: 360, pips: 2, think: 1.25, pref: 4.6, idle: 'idle', guard: 'guard', beam: 1, title: 'Nobody gets past the noise', el: 'sound', atk: [M('ring', .7, [0, .3], 7, { kind: 'shot', far: 1 }), M('jab', .6, [0, .36], 8), M('bell', .6, [], 0, { kind: 'barrier', w: .8, ph: 0 }), M('peal', .85, [0, .28, .28, .28], 6, { kind: 'shot', far: 1, ph: 1 }), M('toll', 1, [0], 15, { kind: 'quake', red: 1, ph: 1 })] },
  mags: { who: 'mags', hp: 480, pips: 4, think: 1.8, pref: 3, idle: 'idleM', guard: 'guard', title: 'She built this road', el: 'stone', heavy: 1, atk: [M('hammer', .95, [0], 18), M('boulder', .95, [0], 16, { kind: 'shot', far: 1, slow: 1, big: 1 }), M('stomp', 1, [0], 16, { kind: 'quake', red: 1 }), M('hammers', .85, [0, .62], 15, { ph: 1 }), M('boulders', .9, [0, .6, .6], 12, { kind: 'shot', far: 1, slow: 1, big: 1, ph: 2 })] },
  asher: { who: 'asher', hp: 480, pips: 2, think: 1.1, pref: 3.4, idle: 'idleS', guard: 'guard', title: 'Four cuts. Always four.', el: 'steel', atk: [M('cuts', .66, [0, .4, .4, .4], 7), M('lunge', .58, [0], 13, { red: 1 }), M('cross', .62, [0, .3], 10, { ph: 1 }), M('crescents', .7, [0, .34, .34], 8, { kind: 'shot', far: 1, ph: 1 }), M('waltz', .6, [0, .34, .34, .34, .34, .5], 7, { ph: 2 })] },
  wren2: { who: 'wren', hp: 700, pips: 3, think: 1.05, pref: 3.8, idle: 'idleW', guard: 'palm', beam: 1, title: 'She has been practising', el: 'wind', atk: [M('kicks', .62, [0, .34, .34], 9), M('sweep', .7, [0], 16, { red: 1 }), M('gusts', .65, [0, .28, .28, .28], 7, { kind: 'shot', far: 1 }), M('gale', 1.05, [0], 24, { kind: 'beam', red: 1, far: 1, ph: 1 }), M('mix', .62, [0, .36, .52], 10, { ph: 1 })] },
  hollow: { who: 'hollow', hp: 700, pips: 3, think: 1.05, pref: 4, idle: 'idleM', guard: 'guard', beam: 1, heal: 1, title: 'It learned that from you', el: 'dark', atk: [M('claws', .62, [0, .32, .32], 10), M('embers', .7, [0, .25, .25, .25, .25], 7, { kind: 'shot', far: 1 }), M('gore', .72, [0], 19, { red: 1 }), M('echo', 1, [0], 26, { kind: 'beam', red: 1, far: 1 }), M('roots', .95, [0], 18, { kind: 'quake', red: 1, ph: 1 })] },
  wren3: { who: 'wren', hp: 960, pips: 3, think: .92, pref: 3.6, idle: 'idleW', guard: 'palm', beam: 1, last: 1, title: 'Undefeated, nine climbs running', el: 'wind', atk: [M('kicks', .56, [0, .3, .3, .46], 10), M('sweep', .62, [0], 18, { red: 1 }), M('gusts', .6, [0, .24, .24, .24, .24], 8, { kind: 'shot', far: 1 }), M('gale', .95, [0], 28, { kind: 'beam', red: 1, far: 1 }), M('mix', .56, [0, .3, .46, .3], 11, { ph: 1 }), M('drop', .8, [0], 20, { kind: 'quake', red: 1, ph: 1 }), M('bellwind', .6, [], 0, { kind: 'barrier', w: .5, ph: 2 })] },
};
MR.CHAPTERS = [
  { id: 'low', name: 'The Low Road', world: 0, foe: 'wren1', say: [['wren', 'Two punches. I will catch both of them.'], ['runa', 'Good thing I brought a third.']], mid: ['wren', 'Hm. You are not here to climb.'], end: [['wren', 'I am going up. Try to follow.']], tip: 'She blocks two. The third lands.' },
  { id: 'pines', name: 'Lantern Pines', world: 1, foe: 'tallow', say: [['tallow', 'Throw your lightning, girl. I skipped breakfast.'], ['runa', 'Then I will have to use my hands.']], mid: ['runa', 'My gauntlets. Something is waking up in there.'], end: [['tallow', 'Full at last. Go on up.']], tip: 'He swallows blasts. Break his guard first, then fire.', wake: 1 },
  { id: 'gorge', name: 'Bellwind Gorge', world: 2, foe: 'corin', say: [['corin', 'You hear that? That is a closed door.'], ['runa', 'I deliver to closed doors all day.']], mid: ['corin', 'Louder, then!'], end: [['corin', 'My ears are ringing. That is new.']], tip: 'When he rings the bell, rush in and punch to crack it.' },
  { id: 'quarry', name: 'The Red Quarry', world: 3, foe: 'mags', say: [['mags', 'I laid every stone you ran in on.'], ['runa', 'It is a lovely road. Sorry about this.']], mid: ['mags', 'Now I am paying attention.'], end: [['mags', 'Ha! Mind the steps. They are loose further up.']], tip: 'Slow and huge. Meet the hammer with a punch at the last moment.' },
  { id: 'flats', name: 'Mirror Flats', world: 4, foe: 'asher', say: [['asher', 'Count with me. It ends on four.'], ['runa', 'I was never good at stopping.']], mid: ['asher', 'Five, then. For you, five.'], end: [['asher', 'Nobody has ever made me lose count.']], tip: 'Punch in time with each cut. Meet all four and he is wide open.' },
  { id: 'shelf', name: 'Storm Shelf', world: 5, foe: 'wren2', say: [['wren', 'You are still carrying that bag.'], ['runa', 'It is not my bag. It is your letter.']], mid: ['wren', 'Nobody writes to me.'], end: [['wren', 'Bring it to the top. If you can.']], tip: 'Her gale can be met. Charge, then fire into it.' },
  { id: 'antler', name: 'Antler Wood', world: 6, foe: 'hollow', say: [['hollow', 'I wore the last climber. You would fit.'], ['runa', 'Try it.']], mid: ['hollow', 'I know this lightning. It is mine now.'], end: [['runa', 'Stay down. Please stay down.']], tip: 'It heals when you leave it alone. Stay on it.' },
  { id: 'summit', name: 'The Sky Bell', world: 7, foe: 'wren3', say: [['wren', 'Nine climbs. No one has rung it but me.'], ['runa', 'Then you have been up here long enough.']], mid: ['wren', 'Do not hold back. Not now.'], end: [['wren', 'All right. Read it to me.']], tip: 'Everything you have learned. All of it.' },
];
MR.ENDING = ['The letter was four words long.', '“Supper is on. Come home.”', 'They rang the bell together, and walked down slowly.'];

// techniques: three ranks each; two at rank 2 fuse
const K = (id, name, fam, txt, ic) => ({ id, name, fam, txt, ic });
MR.TECH = [
  K('knuckle', 'Iron Knuckles', 'fist', ['Punches hit 25% harder', 'Punches hit 50% harder', 'Punches hit 80% harder'], 'fist'),
  K('quick', 'Quick Hands', 'fist', ['One more punch in every opening', 'Two more punches in every opening', 'Three more, and faster'], 'multi'),
  K('hail', 'Hailstones', 'fist', ['Every opening throws 3 sparks', 'Every opening throws 5 sparks', 'Every opening throws 8 sparks'], 'hail'),
  K('front', 'Shockfront', 'fist', ['Meeting a blow hurts them', 'Hurts more, and shatters guard', 'A wall of thunder'], 'ring'),
  K('ram', 'Battering Ram', 'rush', ['Rushing punches break 1 more guard', 'They break 2 more', 'Straight through any guard'], 'ram'),
  K('glow', 'Afterglow', 'rush', ['A decoy takes 1 hit every 14s', 'The decoy comes back every 10s', 'Every 6s, and it explodes'], 'ghost'),
  K('chase', 'Long Chase', 'rush', ['One more hit in every chase', 'Two more hits in every chase', 'Three more hits in every chase'], 'chase'),
  K('heel', 'Meteor Heel', 'rush', ['Chases end in a crater', 'Chases end in a bigger crater', 'It splits the road'], 'heel'),
  K('bore', 'Wide Bore', 'blast', ['Blasts hit 25% harder', 'Blasts hit 50% harder', 'Blasts hit 80% harder'], 'beam'),
  K('burst', 'Cloudburst', 'blast', ['Blasts explode and strip guard', 'Bigger explosions', 'Bigger still, and it leaves them dazed'], 'burst'),
  K('coil', 'Quick Coil', 'blast', ['Charge 30% faster', 'Charge 60% faster', 'Charge almost at once'], 'coil'),
  K('sky', 'Skybreaker', 'blast', ['Full charge hits 40% harder', 'Full charge hits 80% harder', 'Full charge hits twice as hard'], 'sky'),
  K('lungs', 'Mountain Lungs', 'body', ['Stamina returns 35% faster', 'Stamina returns 70% faster', 'Stamina returns twice as fast'], 'lungs'),
  K('coat', 'Thick Coat', 'body', ['20% more health', '40% more health', '65% more health'], 'coat'),
  K('last', 'Last Light', 'body', ['Up to 40% more damage when hurt', 'Up to 70% more damage when hurt', 'Up to 110% more damage when hurt'], 'last'),
  K('flask', 'Honey Flask', 'body', ['Heal 30% once, when nearly down', 'Heal 45% once, when nearly down', 'Heal 45%, twice'], 'flask'),
  K('long', 'Long Storm', 'heart', ['Stormheart lasts 4s longer', 'Stormheart lasts 8s longer', 'Stormheart lasts 12s longer'], 'heart'),
  K('temper', 'Temper', 'heart', ['Stormheart fills 35% faster', 'Stormheart fills 70% faster', 'Stormheart fills twice as fast'], 'temper'),
];
MR.FUSE = [
  { id: 'monsoon', name: 'Monsoon', of: ['hail', 'bore'], txt: 'Every opening pours a storm of small beams', ic: 'monsoon' },
  { id: 'every', name: 'Everywhere at Once', of: ['chase', 'glow'], txt: 'Three of you join every chase, and a late punch still lands', ic: 'every' },
  { id: 'aval', name: 'Avalanche', of: ['front', 'burst'], txt: 'Meeting a blow brings the mountain down on them', ic: 'aval' },
  { id: 'storm', name: 'Heart of the Storm', of: ['last', 'temper'], txt: 'Fall once, and rise in Stormheart', ic: 'storm' },
  { id: 'comet', name: 'Comet Road', of: ['ram', 'heel'], txt: 'Rushing punches launch them straight into a chase', ic: 'comet' },
  { id: 'nine', name: 'Nine Thunders', of: ['quick', 'knuckle'], txt: 'The last punch of an opening strikes nine times', ic: 'nine' },
];
// the forge at camp: permanent, bought with the light gathered on the road
MR.FORGE = [
  { id: 'pow', name: 'Gauntlets', txt: '+8% damage', max: 10 }, { id: 'vit', name: 'Heart', txt: '+8% health', max: 10 },
  { id: 'sta', name: 'Boots', txt: '+8% stamina', max: 10 }, { id: 'vol', name: 'Coils', txt: '+10% blast damage', max: 10 },
];
MR.forgeCost = l => Math.round(60 + l * 45 + l * l * 6);
})();
