'use strict';
// ============================================================
//  KI STORM — martial artists, flying squads and giant energy beams.
//  A reskin of AETHERFALL (SKIN.base): every rule, number, id, type and
//  encounter script is AETHERFALL's; this file owns the names, the cast,
//  the technique names and the wording. Drawing lives in js/kiart.js and
//  js/kiworld.js. Every character, place and technique name is original.
// ============================================================
(() => {
  const AF = SKINS.aetherfall;
  const cap = s => s.toLowerCase().replace(/(^|[\s-])\w/g, m => m.toUpperCase());

  // ---------- THE 18 FIGHTERS: base → powered up → ultimate ----------
  // key: [name, technique, blurb, school, build, gi, trim, hair, hair colour, skin]
  const H = {
    fire:     ['KAIRO',   'PURE HEART', 'THE STRONGEST PUNCH ON EARTH · MORE DAMAGE', 'magic', 'mid', '#d2452a', '#ffe2b0', 'crest', '#2a1a22', '#ffd2a1'],
    ice:      ['YUKARI',  'FROZEN MOMENT', 'KOS FREEZE TIME ITSELF', 'magic', 'slim', '#6fd0f0', '#23407f', 'tail', '#dff4ff', '#ffe0c4'],
    grass:    ['HANABI',  'GREEN HARVEST', 'MORE DROPS · EASIER PICKUPS', 'magic', 'slim', '#f27aa8', '#fff0d0', 'bun', '#5b2a4a', '#ffd9c2'],
    ghost:    ['REIKA',   'AFTERIMAGE', 'CHANCE TO SLIP THROUGH DAMAGE', 'magic', 'slim', '#5c4a9c', '#c9b6ff', 'long', '#38284f', '#f4dfe2'],
    dark:     ['SHIGURE', 'KILLER INSTINCT', 'COMBOS AMPLIFY DAMAGE/SCORE', 'magic', 'mid', '#23283f', '#d8b04a', 'mane', '#1c1524', '#f0c090'],
    fairy:    ['MIDORO',  'REGENERATION', 'MORE HEALING · EASIER RECRUITS', 'magic', 'mid', '#8a3f2c', '#e0a83a', 'none', '#2a1a26', '#7cc96a'],
    steel:    ['TETSURO', 'IRON GUARD', 'START WITH A BARRIER RAISED', 'tech', 'brute', '#6d7b8f', '#d59a2e', 'short', '#2e2e38', '#e8b88c'],
    bug:      ['SEMIRO',  'SPLIT FORM', 'KOS LAUNCH EXTRA STRIKES', 'tech', 'slim', '#5f9a3a', '#22331c', 'mohawk', '#22331c', '#d9c48f'],
    poison:   ['DOKURA',  'PRESSURE POINT', 'REPEATED HITS MELT ARMOR', 'tech', 'mid', '#7d3f9a', '#9be04a', 'short', '#4a1f5c', '#cfa0dd'],
    flying:   ['SORATO',  'SKY DANCE', 'WIDER REACH · FASTER MOVEMENT', 'tech', 'slim', '#3a78d8', '#ffffff', 'tail', '#6a3b22', '#ffd2a1'],
    rock:     ['GANTO',   'STONE SKIN', 'EXTRA MAXIMUM HP', 'tech', 'brute', '#9a7444', '#3a2c22', 'none', '#2a1a26', '#d49a68'],
    fighting: ['BRAKKA',  'LAST STAND', 'MISSING HP BOOSTS DAMAGE', 'tech', 'brute', '#b62f2f', '#1c1c24', 'mohawk', '#d8452f', '#c98658'],
    electric: ['KUROGA',  'ROYAL PRIDE', 'OVERPOWERED DAMAGE · CHAIN LIGHTNING', 'magitech', 'mid', '#2b2f4e', '#b8323f', 'mane', '#2a1638', '#f0c090'],
    psychic:  ['MIRAIA',  'READ THE MOVE', 'GUARANTEED PRECISION CRITS', 'magitech', 'slim', '#cf4f9f', '#4ad8d0', 'long', '#7ad0e8', '#ffe0c4'],
    dragon:   ['RYUGEN',  'DRAGON HEART', 'START CHARGED · LONGER POWER-UP', 'magitech', 'mid', '#1f8a6a', '#ffcf5e', 'long', '#14312a', '#f0c090'],
    ground:   ['TAKERU',  'FUTURE BLADE', 'CUT THROUGH ARMOR · TRIGGER QUAKES', 'magitech', 'mid', '#7a2f3a', '#e8dcc0', 'short', '#8fa8c8', '#ffe0c4'],
    water:    ['HARU',    'HIDDEN POWER', 'COOLER HEAD · BARRIERS RETURN', 'magitech', 'small', '#1f86a8', '#f2ead8', 'short', '#241a2a', '#ffd9b8'],
    normal:   ['TOMARU',  'PURE HEART', 'MORE DAMAGE · MORE SCORE', 'magitech', 'mid', '#f2ead8', '#d8342a', 'crest', '#3a2a22', '#ffd2a1'],
  };
  // THE FIVE YOU CAN PLAY, one per element: [role, form names, body, what
  // forms II and III add]. Each hero's ELEMENT grows on them as they climb:
  // fire takes the hair, storms crown the brow, wood blooms, water fins, rock.
  const CAST = {
    fire: ['NOMAD', ['KAIRO', 'BLAZE KAIRO', 'PHOENIX KAIRO'],
      { skin: '#c98a5e', topC: '#2f2a3c', pantsC: '#3b3448', trim: '#ff8a2a', under: '#c98a5e', glove: '#3a2c34', boot: '#8a3a22', gauntlet: '#d8562a', scarf: '#e8432a', hair: 'crest', hairC: '#a83a1c', eye: '#d8781a', mark: 'flame', markC: '#ffb23a', ki: '#ff9a3a', aura: '#ff8a3a' },
      [{ hairC: '#ff7a1e', eye: '#ffb02a', topC: '#4a2230', scarf: '#ffb02a', aura: '#ff7a1e' },
       { hairC: '#ffc83a', eye: '#fff0a0', topC: '#7a1f2a', trim: '#ffe08a', scarf: '#ffd04a', gauntlet: '#ffb02a', cape: null, wings: '#ff6a2a', aura: '#ffb02a' }]],
    electric: ['HEIR', ['KUROGA', 'STORM KUROGA', 'TEMPEST KUROGA'],
      { skin: '#8a6a9a', top: 'armor', plate: '#3a3560', topC: '#231f42', pantsC: '#231f42', legs: null, coat: '#4a3a8a', trim: '#5ae0e8', gem: '#7af6ff', glove: '#2f2a58', boot: '#2f2a58', pads: '#6a5ac0', onePad: 1, hair: 'tail', hairC: '#cfd6f2', eye: '#5ae0e8', horns: 'bolt', hornC: '#5ae0e8', mark: 'bolt', ki: '#6af0ff', aura: '#8a7aff' },
      [{ onePad: 0, coat: '#5a3ac8', hornC: '#a8f8ff', aura: '#6af0ff' },
       { onePad: 0, hair: 'long', hairC: '#eafcff', plate: '#d8dcf8', coat: '#2f6ae0', cape: '#3a2a9a', pads: '#6af0ff', hornC: '#f0ffff', crownC: '#6af0ff', aura: '#a8f8ff' }]],
    fairy: ['ELDER', ['MIDORO', 'WILD MIDORO', 'SAGE MIDORO'],
      { head: 'elf', skin: '#a87a52', topC: '#5a4632', pantsC: '#4a3c2c', trim: '#c8a04a', under: '#a87a52', glove: '#6a5236', boot: '#4a3626', hair: 'braids', hairC: '#4f6a3a', beard: '#6a8a48', eye: '#5ac86a', cape: '#3f5a34', leaf: '#7ab84a', horns: 'antler', hornC: '#8a6a44', mark: 'leaf', markC: '#9be05a', ki: '#9bf07a', aura: '#8ae06a' },
      [{ build: 'brute', leaf: '#d8983a', cape: '#5a4a28', hornC: '#b08a50', aura: '#c8e05a' },
       { build: 'brute', leaf: '#ff9ac0', cape: '#6a3a58', hairC: '#e8f0d8', beard: '#e8f0d8', hornC: '#e8d8a8', wings: '#a8e07a', aura: '#ffc0d8' }]],
    water: ['SAILOR', ['HARU', 'TIDAL HARU', 'ABYSS HARU'],
      { skin: '#e8b898', topC: '#f2f6fa', pantsC: '#2a5a8a', trim: '#f0705a', under: '#2a6a9a', glove: '#f0705a', boot: '#e8dcc0', hair: 'wave', hairC: '#2f9ac0', eye: '#2a7ab8', pads: '#5ac8d8', onePad: 1, mark: 'wave', markC: '#2f9ac0', ki: '#6ae0ff', aura: '#5ad0f0', soft: true },
      [{ build: 'slim', hairC: '#5ae0e0', horns: 'fin', hornC: '#f08a7a', onePad: 0, aura: '#5af0e0' },
       { build: 'mid', skin: '#8ac8d8', topC: '#1a3a6a', hairC: '#e0fbff', horns: 'fin', hornC: '#5af0e0', cape: '#1f5a9a', onePad: 0, pads: '#f0c04a', tail: '#5ab8d0', aura: '#a8fff0' }]],
    ground: ['PILGRIM', ['TAKERU', 'DUNE TAKERU', 'TITAN TAKERU'],
      { skin: '#8a5a3c', topC: '#c8a06a', pantsC: '#6a4a34', trim: '#3a8a86', under: '#8a5a3c', glove: '#e0d0a8', boot: '#5a4030', hair: 'none', hairC: '#2a1f1a', eye: '#c8a02a', hat: '#d8b870', hammer: '#8a8a94', scarf: '#3a8a86', mark: 'rock', markC: '#3a8a86', ki: '#ffd166', aura: '#f0c878' },
      [{ build: 'brute', hammer: '#c8783a', scarf: '#d8702a', war: '#ffd166', aura: '#ffc04a' },
       { build: 'brute', hat: null, horns: 'rock', hornC: '#f0c04a', cape: null, topC: '#5a5a68', pads: '#8a8a98', hammer: '#4a4a5a', war: '#ffd166', scarf: '#ffb02a', aura: '#ffe08a' }]],
  };
  const SPEC = {}, NAMES = {}, classes = {}, starterMon = {};
  for (const [k, [n, ab, blurb, d, build, gi, trim, hair, hairC, skin]] of Object.entries(H)) {
    const base = AF.starterMon[k], star = CAST[k], names = star ? star[1] : [n, 'MIGHTY ' + n, n + ' ASCENDED'];
    classes[k] = { n: names, ab, blurb, d };
    const modeCopy = {};
    for (const [m, v] of Object.entries(base.modeCopy)) modeCopy[m] = { ability: ab, blurb, tiers: v.tiers };
    starterMon[k] = Object.assign({}, base, { names, ability: ab, blurb, modeCopy });
    const S = { back: true, kind: 'hero', build, skin, top: 'gi', topC: gi, trim, under: trim, glove: trim, boot: trim, hair, hairC, mark: trim, soft: build === 'slim', legs: 'baggy', ki: '#8fe4ff', head: k === 'ghost' || k === 'grass' ? 'elf' : 'human' };
    // a fighter's own colours burn brighter as they climb
    const forms = [S,
      Object.assign({}, S, { hair: hair === 'none' ? 'none' : 'mane', hairC: KiArt.shade(gi, 0.3), aura: trim }),
      Object.assign({}, S, { hair: hair === 'none' ? 'none' : 'long', hairC: KiArt.shade(gi, 0.65), cape: trim, aura: gi })];
    if (star) forms.forEach((F, f) => Object.assign(F, star[2], f ? star[3][f - 1] : null));
    base.ids.forEach((id, f) => { SPEC[id] = forms[f]; NAMES[id] = cap(names[f]); });
  }

  // ---------- THE NINE WORLDS' FIGHTERS ----------
  // Same slots and types as AETHERFALL's unit lines. Each line is one squad
  // design; its three forms are rookie → veteran → captain.
  const suit = (topC, trim, o) => Object.assign({ top: 'armor', topC, trim, glove: '#f4efe0', boot: '#f4efe0' }, o);
  const gi = (topC, trim, o) => Object.assign({ top: 'gi', topC, trim, legs: 'baggy', glove: trim, boot: trim }, o);
  const robe = (topC, trim, o) => Object.assign({ top: 'suit', topC, trim, legs: 'robe', boot: trim }, o);
  const bot = (topC, trim, o) => Object.assign({ top: 'robot', head: 'robot', skin: topC, topC, trim, glove: trim, boot: trim }, o);
  const LINES = [
    [ // 1 MESA FRONTIER
      [['SEEDLING', 'THORN SEEDLING', 'SEED BRUTE'], { head: 'seed', build: 'small', skin: '#74cc3f', top: 'bare', pantsC: '#5cae30', boot: '#74cc3f' }],
      [['DUST IMP', 'PRANK IMP', 'IMP CAPTAIN'], { head: 'horned', build: 'small', skin: '#ff9db5', ...gi('#6a3fa0', '#ffd166'), hair: 'none' }],
      [['SCOUT RAIDER', 'SKY RAIDER', 'RAIDER CAPTAIN'], { head: 'human', skin: '#f0c090', ...suit('#28407e', '#d59a2e'), hair: 'crest', hairC: '#2b1c38', scout: '#ff4d6a' }],
      [['ROAD BANDIT', 'DESERT BANDIT', 'BANDIT BOSS'], { head: 'human', skin: '#d49a68', top: 'vest', topC: '#8a4a2a', trim: '#e8d9a8', pantsC: '#4c4258', legs: 'baggy', hair: 'mohawk', hairC: '#d8452f', boot: '#3a2c22', beard: null }],
      [['SKITTER', 'RAZOR SKITTER', 'SKITTER KING'], { head: 'bug', skin: '#4f9a4a', top: 'shell', topC: '#5fae3f', trim: '#2c4a1c', wings: '#c8f0d0', boot: '#e2a03a' }],
      [['GILL SOLDIER', 'GILL RAIDER', 'GILL COMMANDER'], { head: 'lizard', skin: '#48a8c8', ...suit('#23407f', '#e8b04a'), gem: '#ff7a5a', scout: '#5affa0' }],
    ],
    [ // 2 EMERALD WORLD
      [['WIND SCOUT', 'GALE SCOUT', 'GALE CAPTAIN'], { head: 'imp', build: 'slim', skin: '#b795e8', ...suit('#4a2f78', '#59c2a8'), scout: '#4dff88', tail: '#b795e8' }],
      [['FIST TROOPER', 'IRON TROOPER', 'IRON CAPTAIN'], { head: 'horned', build: 'brute', skin: '#c84a3a', ...suit('#23283f', '#e8b04a'), hornC: '#efe3c4' }],
      [['MIND TROOPER', 'MIND ELITE', 'MIND CAPTAIN'], { head: 'bug', build: 'small', skin: '#58b06a', eye: '#d8203a', ...suit('#2c2c40', '#c8a03a') }],
      [['GHOST SCOUT', 'GHOST ELITE', 'GHOST CAPTAIN'], { head: 'mask', build: 'slim', skin: '#8f7fd0', ...robe('#3b2f6a', '#c79bff'), gem: '#8f5aff' }],
      [['VILLAGE GUARD', 'ELDER GUARD', 'MARSH CHAMPION'], { head: 'feeler', skin: '#5ec8b0', ...gi('#d8604a', '#f2ead8'), hair: 'none' }],
      [['HEAVY SOLDIER', 'HEAVY ENFORCER', 'HEAVY GENERAL'], { head: 'elf', build: 'brute', skin: '#d8a0e8', ...suit('#3a3f4d', '#d59a2e'), scout: '#4dff88', hair: 'none' }],
    ],
    [ // 3 TOURNAMENT ISLE
      [['SURF FIGHTER', 'WAVE FIGHTER', 'TIDE MASTER'], { head: 'human', skin: '#d49a68', top: 'bare', pantsC: '#1f78c8', trim: '#bff0ff', legs: 'baggy', hair: 'crest', hairC: '#23507f', band: '#f2ead8', boot: '#d49a68' }],
      [['FROST MONK', 'GLACIER MONK', 'AVALANCHE MASTER'], { head: 'human', skin: '#ffe0c4', ...gi('#bfe6f7', '#35589a'), hair: 'none', beard: null }],
      [['NIGHT NINJA', 'SHADOW NINJA', 'NINJA MASTER'], { head: 'mask', build: 'slim', skin: '#e0b890', ...gi('#262338', '#c8324a'), hair: 'tail', hairC: '#1c1524' }],
      [['OLD SPIRIT', 'TEMPLE SPIRIT', 'SPIRIT SENSEI'], { head: 'human', build: 'small', skin: '#cfe6d8', ...robe('#5a7f78', '#e8d9a8'), beard: '#f4f4f0', hair: 'none' }],
      [['DEMON SPAWN', 'WINGED DEMON', 'DEMON GENERAL'], { head: 'lizard', build: 'brute', skin: '#3fa07a', top: 'bare', pantsC: '#2a2f4a', trim: '#ffd166', wings: '#2f6a5a', tail: '#3fa07a', gem: '#ffb03a', boot: '#3fa07a' }],
      [['VINE DANCER', 'VINE FIGHTER', 'JUNGLE MASTER'], { head: 'elf', build: 'slim', skin: '#a8d67a', ...gi('#3a7f3f', '#ffe08a'), hair: 'long', hairC: '#1f5a34', soft: true }],
    ],
    [ // 4 IRON CITY
      [['PATROL BOT', 'RIOT BOT', 'SIEGE BOT'], bot('#9aa8b8', '#d8452f', { eye: '#ffd23f' })],
      [['RUBBLE BRUTE', 'CONCRETE BRUTE', 'BASALT BRUTE'], { head: 'ape', build: 'brute', skin: '#8a7f78', top: 'vest', topC: '#4a4048', trim: '#d59a2e', pantsC: '#3a3440', boot: '#2c2830' }],
      [['TORCH GUNNER', 'FLAME GUNNER', 'INFERNO GUNNER'], { head: 'mask', skin: '#e0b890', ...suit('#8a2f22', '#ff9a3a'), gem: '#ff7a1a', eye: '#ffb03a' }],
      [['DRILL BOT', 'BORE BOT', 'QUAKE BOT'], bot('#c98f3c', '#5a4632', { build: 'brute', eye: '#5affe0' })],
      [['VOLT ANDROID', 'DYNAMO ANDROID', 'OVERLOAD ANDROID'], { head: 'human', build: 'slim', skin: '#ffe0c4', top: 'suit', topC: '#2f3a5c', trim: '#ffd23f', hair: 'short', hairC: '#ffe27a', eye: '#3fd8ff', boot: '#ffd23f', glove: '#ffd23f' }],
      [['SMOG THUG', 'TOXIC THUG', 'GAS BARON'], { head: 'mask', build: 'brute', skin: '#b79ac8', top: 'vest', topC: '#5a3a6a', trim: '#9be04a', pantsC: '#38304a', boot: '#2c2436', gem: '#7ac82a' }],
    ],
    [ // 5 NEON CAPITAL
      [['SPARK RIDER', 'ARC RIDER', 'STORM RIDER'], { head: 'human', build: 'slim', skin: '#f0c090', top: 'suit', topC: '#2a2350', trim: '#ffe04a', hair: 'mohawk', hairC: '#3fe0ff', eye: '#3fd8ff', scout: '#3fe0ff', boot: '#ffe04a', glove: '#ffe04a' }],
      [['CHROME GUARD', 'CHROME ELITE', 'CHROME COMMANDER'], bot('#cfd8e6', '#3a6af0', { eye: '#ff3a8a' })],
      [['ALLEY BLADE', 'NEON BLADE', 'MIDNIGHT BLADE'], { head: 'human', skin: '#e0b890', top: 'vest', topC: '#1f1c30', trim: '#ff4fa8', pantsC: '#2a2640', hair: 'long', hairC: '#ff4fa8', legs: 'baggy', boot: '#ff4fa8', band: '#1f1c30' }],
      [['MIND IDOL', 'MIND SIREN', 'MIND DIVA'], { head: 'elf', build: 'slim', skin: '#ffe0e8', ...robe('#8a3fc8', '#5affe0'), hair: 'tail', hairC: '#5affe0', soft: true }],
      [['SLUDGE MUTANT', 'VENT MUTANT', 'TOXIC MUTANT'], { head: 'seed', build: 'brute', skin: '#9a5fc0', eye: '#c8ff3a', top: 'bare', pantsC: '#4a3a5a', boot: '#9a5fc0' }],
      [['STREET BRAWLER', 'CAGE BRAWLER', 'KINGPIN'], { head: 'human', build: 'brute', skin: '#c98658', top: 'vest', topC: '#d8d0c0', trim: '#c8324a', pantsC: '#2f3a5c', hair: 'mohawk', hairC: '#5affe0', legs: 'baggy', boot: '#3a2c22' }],
    ],
    [ // 6 THE GENE LAB
      [['GLASS CLONE', 'GHOST CLONE', 'PHANTOM CLONE'], { head: 'human', build: 'slim', skin: '#d8f4ff', top: 'suit', topC: '#7fb8d8', trim: '#ffffff', hair: 'crest', hairC: '#c8ecff', eye: '#3a7dff', boot: '#ffffff', glove: '#ffffff' }],
      [['DARK CLONE', 'DARK HUNTER', 'DARK DOUBLE'], { head: 'human', skin: '#9a8fb8', top: 'gi', topC: '#1f1c30', trim: '#8a2f5a', hair: 'crest', hairC: '#e8e0ff', eye: '#ff2a4a', legs: 'baggy', boot: '#8a2f5a', glove: '#8a2f5a' }],
      [['LAB OOZE', 'LAB HORROR', 'LAB ABOMINATION'], { head: 'majin', skin: '#8fd06a', top: 'bare', pantsC: '#4a5a3a', legs: 'baggy', boot: '#3a2f2a' }],
      [['PRISM CADET', 'PRISM GUARD', 'PRISM REGENT'], { head: 'elf', build: 'slim', skin: '#ffd9f0', ...suit('#c84f9a', '#ffe9a0', { plate: '#fff4fb' }), hair: 'bun', hairC: '#ff9ecb', soft: true }],
      [['BRAIN SCOUT', 'BRAIN ADEPT', 'BRAIN MASTER'], { head: 'imp', build: 'small', skin: '#a0b8e8', gem: '#ff6aa8', ...robe('#3a3f6a', '#ff9ecb') }],
      [['SHARD DRONE', 'SHARD GUARD', 'SHARD WARLORD'], { head: 'bug', skin: '#5a9ab0', top: 'shell', topC: '#7fc8d8', trim: '#2a4a5a', wings: '#d8f8ff', boot: '#e8b04a', eye: '#d8203a' }],
    ],
    [ // 7 THE OTHERWORLD
      [['HALO MONK', 'HALO SAGE', 'HALO MASTER'], { head: 'human', build: 'small', skin: '#a8c8f0', ...robe('#2f3f8a', '#ffe08a'), hair: 'none', beard: '#ffffff' }],
      [['CLOUD RUNNER', 'CLOUD FIGHTER', 'CLOUD CHAMPION'], { head: 'feeler', skin: '#6ac8d8', ...gi('#1f5a9a', '#ffffff'), hair: 'none' }],
      [['GREEN OGRE', 'CLUB OGRE', 'OGRE FOREMAN'], { head: 'horned', build: 'brute', skin: '#8fd07a', top: 'vest', topC: '#7a4a2a', trim: '#ffd166', pantsC: '#5a3a2a', hair: 'short', hairC: '#2f6a3a', boot: '#8fd07a' }],
      [['STORM IMP', 'THUNDER IMP', 'THUNDER ONI'], { head: 'horned', build: 'brute', skin: '#6a7ff0', top: 'bare', pantsC: '#e8b04a', trim: '#ffe04a', hair: 'short', hairC: '#ffe04a', boot: '#6a7ff0' }],
      [['CURSED SOUL', 'SPELL CASTER', 'DARK WIZARD'], { head: 'mask', build: 'slim', skin: '#d8d0ff', ...robe('#5a4a8a', '#5affc3'), gem: '#3ac89a', hair: 'long', hairC: '#eee8ff' }],
      [['STAIR GUARD', 'SERPENT GUARD', 'SERPENT KING'], { head: 'lizard', skin: '#c8b04a', ...gi('#8a2f4a', '#ffe9a0'), tail: '#c8b04a', gem: '#8a2f4a' }],
    ],
    [ // 8 THE GRAND ARENA
      [['CONTENDER', 'TITLE FIGHTER', 'WORLD CHAMPION'], { head: 'human', build: 'brute', skin: '#d49a68', top: 'bare', pantsC: '#c8322f', trim: '#ffd23f', legs: 'baggy', hair: 'mane', hairC: '#2a1a26', beard: '#2a1a26', boot: '#ffd23f' }],
      [['STONE WRESTLER', 'BOULDER WRESTLER', 'MOUNTAIN WRESTLER'], { head: 'ape', build: 'brute', skin: '#a8744a', top: 'bare', pantsC: '#3a6a3f', boot: '#3a2c22' }],
      [['FLAME KICKER', 'BLAZE KICKER', 'INFERNO KICKER'], { head: 'human', build: 'slim', skin: '#f0c090', ...gi('#e84f1d', '#2a1a26'), hair: 'tail', hairC: '#ff9a2a', soft: true, band: '#2a1a26' }],
      [['ARENA MACHINE', 'WAR MACHINE', 'WAR COLOSSUS'], bot('#7f8aa0', '#ff5e7e', { build: 'brute', eye: '#ff5e7e' })],
      [['JELLY IMP', 'JELLY TRICKSTER', 'JELLY TERROR'], { head: 'majin', skin: '#ffb45a', top: 'vest', topC: '#26203a', trim: '#5ad7ff', under: '#ffb45a', pantsC: '#4a3a8a', legs: 'baggy', boot: '#5ad7ff', glove: '#5ad7ff', hair: 'none' }],
      [['DRAGON CADET', 'DRAGON FIGHTER', 'DRAGON CHAMPION'], { head: 'lizard', build: 'brute', skin: '#d8503a', ...gi('#23283f', '#ffcf5e'), tail: '#d8503a', wings: '#8a2f2a', gem: '#ffcf5e' }],
    ],
    [ // 9 THE SHATTERED COSMOS
      [['COSMIC DRAKE', 'NOVA DRAKE', 'DRAKE GOD'], { head: 'lizard', build: 'brute', skin: '#6a4fd0', ...suit('#1f1a4a', '#ffcf5e', { plate: '#dcd4ff' }), tail: '#6a4fd0', wings: '#3a2f8a', gem: '#5affe0' }],
      [['DAWN ANGEL', 'LIGHT ANGEL', 'HIGH ANGEL'], { head: 'human', build: 'slim', skin: '#bfe0ff', ...robe('#f2ead8', '#5a8af0'), hair: 'long', hairC: '#ffffff', soft: true, wings: '#ffffff' }],
      [['ANCIENT AUTOMATON', 'VAULT AUTOMATON', 'EPOCH AUTOMATON'], bot('#c8a85a', '#4a3a8a', { eye: '#5affe0' })],
      [['STAR BRUTE', 'COMET BRUTE', 'PLANET CRUSHER'], { head: 'horned', build: 'brute', skin: '#c87a4a', top: 'bare', pantsC: '#3a2f5a', trim: '#ffcf5e', boot: '#ffcf5e', hair: 'mane', hairC: '#ffcf5e' }],
      [['ECHO FIGHTER', 'ECHO WARRIOR', 'ECHO LEGEND'], { head: 'human', skin: '#8a8fb0', ...gi('#4a4f70', '#c8d0ff'), hair: 'crest', hairC: '#c8d0ff', eye: '#ffffff', eyeW: '#5a5f80' }],
      [['PULSAR TWIN', 'QUASAR TWIN', 'GENESIS TWIN'], { head: 'imp', build: 'slim', skin: '#ffe9f4', ...suit('#8a2f7a', '#ffe04a'), gem: '#ff4fa8', tail: '#ffe9f4' }],
    ],
  ];

  // ---------- BOSSES (villain · hidden boss · elites), same slots ----------
  const BOSS = [
    { leg: ['VARGOS, THE RAIDER GENERAL', { head: 'human', skin: '#d49a68', ...suit('#5a1f30', '#e8b04a', { plate: '#4a4258' }), hair: 'braids', hairC: '#8a2430', beard: '#8a2430', horns: 'ram', hornC: '#d8c8a0', cape: '#2a1a3a', mark: 'star', aura: '#ff6a5a' }],
      myth: ['MOON BEAST', { head: 'wolf', build: 'brute', skin: '#6a7090', top: 'bare', pantsC: '#4a3048', trim: '#d8dcf0', legs: 'baggy', glove: '#565c7c', boot: '#565c7c', tail: '#6a7090', eye: '#ffd23f', brow: '#2a2c40', war: '#e8ecff', aura: '#cfe0ff' }],
      sents: [['THE FROST RAIDER', { head: 'imp', skin: '#8fd0f0', ...suit('#2a4a8a', '#cfe8ff') }], ['THE THUNDER RAIDER', { head: 'mask', build: 'slim', skin: '#e0b890', ...suit('#4a3a8a', '#ffe04a'), gem: '#ffb01a' }], ['THE BLAZE RAIDER', { head: 'horned', build: 'brute', skin: '#d8503a', ...suit('#3a2030', '#ff9a3a') }]],
      ab: 'VANISHING STEP', ch: 'PLANET CANNON', mab: 'FULL MOON ROAR', mch: 'BEAST RAMPAGE' },
    { leg: ['EMPEROR GELIDUS', { head: 'imp', build: 'slim', skin: '#c8ecff', gem: '#e0304f', ...suit('#23507f', '#e0304f', { plate: '#f2fbff' }), cape: '#1f4a8a', aura: '#a8ecff' }],
      myth: ['FINAL GELIDUS', { head: 'imp', build: 'brute', skin: '#5a8ad8', gem: '#e8fbff', ...suit('#1f3a7a', '#a8f0ff', { plate: '#c8f0ff', glove: '#a8f0ff', boot: '#a8f0ff' }), horns: 'rock', hornC: '#c8f4ff', cape: '#e8fbff', eye: '#ff5a7a', aura: '#c8f8ff' }],
      sents: [['COMMANDER VOLT', { head: 'horned', build: 'brute', skin: '#7a5ad0', ...suit('#23283f', '#ffe04a') }], ['COMMANDER BLAZE', { head: 'human', skin: '#ffb08a', ...suit('#23283f', '#ff6a3a'), hair: 'long', hairC: '#ffffff' }], ['COMMANDER SURF', { head: 'imp', build: 'brute', skin: '#4a8ad8', ...suit('#23283f', '#5ad7ff') }]],
      ab: 'STORM OF RUIN', ch: 'FINGER BEAM', mab: 'STOLEN LIFE', mch: 'PLANET KILLER' },
    { leg: ['OROCHIN, THE DEMON KING', { head: 'horned', skin: '#3f7f98', ...robe('#1c2a48', '#e8b04a'), beard: '#7ad8c8', horns: 'fin', hornC: '#e87a5a', cape: '#5a1f4a', eye: '#ffc02a', eyeW: '#fff0b8', hair: 'none', crownC: '#e8b04a', aura: '#5af0d8' }],
      myth: ['HOSHI, THE OLD MASTER', { head: 'human', build: 'small', skin: '#b8805a', ...gi('#6a3f8a', '#ffd166'), beard: '#ffffff', hair: 'none', hat: '#e8c878', scarf: '#ffd166', mark: 'wave', aura: '#ffe08a' }],
      sents: [['THE STONE SEAL', { head: 'ape', build: 'brute', skin: '#a89078', top: 'bare', pantsC: '#8a745c', boot: '#a89078' }], ['THE ICE SEAL', { head: 'mask', build: 'brute', skin: '#a8e0f8', top: 'bare', pantsC: '#78b8d8', trim: '#d8f4ff', boot: '#a8e0f8', gem: '#3a8ad8' }], ['THE IRON SEAL', bot('#8a98a8', '#5a6878', { build: 'brute' })]],
      ab: 'DEMON WAVE', ch: 'DROWNING FIST', mab: 'OLD MASTER WAVE', mch: 'THOUSAND FISTS' },
    { leg: ['ANDROID ZERO', { head: 'human', skin: '#ffe0c4', top: 'suit', topC: '#2a3f7a', trim: '#f2ead8', hair: 'short', hairC: '#3ad8c8', eye: '#3fd8ff', build: 'brute', boot: '#e8b04a', glove: '#e8b04a', gauntlet: '#c8d0dc', pads: '#c8d0dc', onePad: 1, war: '#3ad8c8', mark: 'bolt', aura: '#5af0e0' }],
      myth: ['DOCTOR HOLLOW', { head: 'human', build: 'slim', skin: '#d8c8d0', ...robe('#f0f0f4', '#2a2438'), hair: 'long', hairC: '#c8c8d8', beard: '#c8c8d8', scout: '#ff3a4a' }],
      sents: [['ANDROID ONE', { head: 'human', build: 'slim', skin: '#ffe0c4', top: 'suit', topC: '#3a5a9a', trim: '#f2ead8', hair: 'short', hairC: '#ffe27a', soft: true, eye: '#3f9aff' }], ['ANDROID TWO', { head: 'human', build: 'slim', skin: '#ffe0c4', top: 'suit', topC: '#2a2438', trim: '#e8641d', hair: 'long', hairC: '#1c1524', band: '#e8641d', eye: '#3f9aff' }], ['ANDROID THREE', { head: 'robot', build: 'brute', skin: '#d8d0c0', top: 'robot', topC: '#8a3a3a', trim: '#e8b04a' }]],
      ab: 'POWER DRAIN', ch: 'ENDLESS ENERGY', mab: 'NIGHT SHIFT', mch: 'BLACKOUT' },
    { leg: ['RAIGON, THE BERSERKER', { head: 'human', build: 'brute', skin: '#e0a878', top: 'bare', pantsC: '#e8e0f0', trim: '#7a3ad0', legs: 'baggy', glove: '#5a3ab0', boot: '#5a3ab0', hair: 'mane', hairC: '#3a4ae0', beard: '#3a4ae0', eye: '#ffe04a', horns: 'bolt', hornC: '#ffe04a', war: '#ffe04a', gauntlet: '#ffd23f', aura: '#ffe04a' }],
      myth: ['WARLORD VARGOS', { head: 'human', build: 'brute', skin: '#d49a68', ...suit('#7a1f2a', '#ffb02a', { plate: '#2f2a3c' }), hair: 'mane', hairC: '#ff5a2a', beard: '#ff5a2a', horns: 'ram', hornC: '#ffd98a', eye: '#ffb02a', war: '#ffd98a', cape: '#a8202a', aura: '#ff8a3a' }],
      sents: [['THE STEEL RIVAL', bot('#cfd8e6', '#3a6af0', { build: 'brute' })], ['THE STONE RIVAL', { head: 'ape', build: 'brute', skin: '#9a8068', top: 'vest', topC: '#4a4048', trim: '#d59a2e', pantsC: '#3a3440' }], ['THE JADE RIVAL', { head: 'lizard', skin: '#5fb09a', ...gi('#23513a', '#ffd166'), hair: 'none', gem: '#ffd166', tail: '#5fb09a' }]],
      ab: 'LIGHTNING FIST', ch: 'THUNDER RAIN', mab: 'GOLDEN RAGE', mch: 'FINAL PRIDE' },
    { leg: ['PARAGONN, THE PERFECT CLONE', { head: 'mask', skin: '#d8dcf0', ...suit('#4a3a8a', '#e8c0ff', { plate: '#f0f0ff' }), gem: '#ff5ab0', eye: '#ff5ab0', horns: 'fin', hornC: '#c8a0ff', wings: '#b8a0ff', cape: '#3a2060', crownC: '#e8c0ff', aura: '#e0b0ff' }],
      myth: ['CRYSTA, THE STOLEN ANDROID', { head: 'human', build: 'slim', skin: '#ffe6dc', top: 'suit', topC: '#c84f8a', trim: '#ffffff', hair: 'short', hairC: '#ff9ecb', eye: '#3f9aff', glove: '#ffffff', boot: '#ffffff', soft: true }],
      sents: [['THE FIRST CLONE FORM', { head: 'majin', build: 'brute', skin: '#a8a0e8', ...suit('#3a2f6a', '#ff8ac8', { plate: '#d8d0ff' }), eye: '#ff5ab0' }]],
      ab: 'LIFE DRAIN', ch: 'PERFECT PINCER', mab: 'ANDROID BARRAGE', mch: 'ENERGY RAIN' },
    { leg: ['DARBAZ, LORD OF DEMONS', { head: 'horned', skin: '#c8504a', ...suit('#23305a', '#ffe08a', { plate: '#2f3f7a' }), cape: '#e8ecff', hair: 'long', hairC: '#1c1524', beard: '#1c1524', eye: '#ffe04a', hornC: '#f2ead8' }],
      myth: ['UMBRO, YOUR SHADOW', { head: 'human', skin: '#4a4068', ...gi('#1c1828', '#7a3ad0'), hair: 'crest', hairC: '#1c1524', eye: '#ff3a5e', eyeW: '#ffb0c0' }],
      sents: [['THE THUNDER GATEKEEPER', { head: 'horned', build: 'brute', skin: '#5a6ff0', top: 'bare', pantsC: '#e8b04a', hair: 'short', hairC: '#ffe04a', boot: '#5a6ff0' }], ['THE DREAM GATEKEEPER', { head: 'mask', build: 'brute', skin: '#c88af0', ...robe('#6a2f8a', '#ffd166'), gem: '#ff5ab0' }], ['THE GROVE GATEKEEPER', { head: 'seed', build: 'brute', skin: '#5ab04a', top: 'vest', topC: '#7a4a2a', trim: '#ffd166', pantsC: '#4a3a2a' }]],
      ab: 'VEIL OF THE DEAD', ch: 'HELLFALL', mab: 'SHADOW COMBO', mch: 'POWER THEFT' },
    { leg: ['GUMMO, THE SLIME KING', { head: 'majin', build: 'brute', skin: '#4ac8a8', ...robe('#7a2a4a', '#ffd166'), sleeve: '#4ac8a8', glove: '#4ac8a8', crownC: '#ffd166', gem: '#ff5a6e', cape: '#a83a5a', pads: '#f2ead8', eye: '#ffd23f', hair: 'none', aura: '#7af0c8' }],
      myth: ['PURE CHAOS', { head: 'majin', skin: '#2a4a5a', top: 'bare', pantsC: '#152a38', trim: '#7af0c8', glove: '#1f3a48', boot: '#1f3a48', horns: 'antler', hornC: '#7af0c8', eye: '#ff5a6e', eyeW: '#ffd8a0', hair: 'none', tail: '#2a4a5a', wings: '#1f5a5a', aura: '#7af0c8' }],
      sents: [['CAPTAIN AMP', { head: 'robot', build: 'brute', skin: '#e8c84a', top: 'robot', topC: '#3a3f5a', trim: '#e8c84a' }], ['CAPTAIN DRAKE', { head: 'lizard', build: 'brute', skin: '#3f8a5a', ...suit('#1f3a2a', '#ffcf5e'), tail: '#3f8a5a' }], ['CAPTAIN FROST', { head: 'mask', build: 'brute', skin: '#a8d8f0', ...suit('#23407f', '#d8f4ff'), gem: '#3a8ad8' }]],
      ab: 'ACID SPRAY', ch: 'WORLDBREAKER', mab: 'GRASPING TIDE', mch: 'PLANET BURST' },
    { leg: ['ZENTHAR, THE FUSED GOD', { head: 'human', skin: '#d8c8ff', ...suit('#2a1f5a', '#ffcf5e', { plate: '#fff4d8' }), hair: 'long', hairC: '#ffffff', cape: '#7a2fd0', eye: '#ff4fa8', gem: '#ff4fa8', wings: '#ffe9a0', crownC: '#ffcf5e', pads: '#ffcf5e', war: '#ff4fa8', aura: '#ffe08a' }],
      myth: ['MARIONNE, THE PUPPETEER', { head: 'mask', build: 'slim', skin: '#e8d0e8', ...robe('#4a1f5a', '#9be04a'), gem: '#9be04a', hair: 'bun', hairC: '#9be04a' }],
      sents: [['THE FALLEN GUARDIAN', { head: 'mask', build: 'brute', skin: '#6fa9c2', ...suit('#3a4a6a', '#ffd98a'), cape: '#2a3048', gem: '#ffb02a' }], ['THE FALLEN EMPRESS', { head: 'imp', build: 'slim', skin: '#d8ecff', gem: '#5ab8f0', ...suit('#3a5a9a', '#d8f4ff'), cape: '#a8d8f8' }], ['THE FALLEN TITAN', { head: 'ape', build: 'brute', skin: '#b5763a', top: 'bare', pantsC: '#4a3a2a', boot: '#b5763a' }]],
      ab: 'DIVINE RUSH', ch: 'END OF ALL THINGS', mab: 'CURSED STRINGS', mch: 'PUPPET CHAINS' },
  ];

  const WORLDS = [
    { name: 'MESA FRONTIER', sky: ['#1d5fa8', '#5fb0e8', '#ffe0a8'], land: ['#c8743a', '#9a4f28', '#5a2c1c'], accent: '#ffb35c' },
    { name: 'LANTERN MARSH', sky: ['#141a3a', '#2f4a7a', '#e8a88a'], land: ['#2a4a48', '#1f3a3c', '#12242a'], accent: '#ffc07a' },
    { name: 'TOURNAMENT ISLE', sky: ['#28306f', '#e8705a', '#ffd08a'], land: ['#1f6a8a', '#174a6a', '#0f2f4a'], accent: '#5ad7ff' },
    { name: 'IRON CITY', sky: ['#2a2434', '#7a4a4a', '#e8a06a'], land: ['#4a3f4a', '#332b38', '#1f1a26'], accent: '#ffab6b' },
    { name: 'NEON CAPITAL', sky: ['#0f0c2a', '#3a1f6a', '#c8388a'], land: ['#1f1a40', '#15122c', '#0c0a1c'], accent: '#ffe04a' },
    { name: 'THE GENE LAB', sky: ['#0c2430', '#1f5a5a', '#7ad89a'], land: ['#1f4048', '#153038', '#0c1f26'], accent: '#ff9ecb' },
    { name: 'THE OTHERWORLD', sky: ['#2f2a6a', '#8a5ab0', '#ffd0d8'], land: ['#a870b0', '#6a4684', '#3a2654'], accent: '#5affc3' },
    { name: 'THE GRAND ARENA', sky: ['#0f1a4a', '#2f4fa8', '#8ab8f0'], land: ['#c8b89a', '#9a8468', '#5a4a40'], accent: '#ff7a8e' },
    { name: 'SHATTERED COSMOS', sky: ['#0a0618', '#2f1050', '#8a2f7a'], land: ['#4a2f5a', '#2f1f40', '#1a1028'], accent: '#ffcf5e' },
  ];

  const names = NAMES;
  const gens = AF.gens.map((g, r) => {
    const base = (r + 1) * 100, B = BOSS[r];
    LINES[r].forEach(([nm3, spec], li) => nm3.forEach((n, f) => {
      const id = base + 1 + li * 3 + f, s = Object.assign({ ki: '#ff9ad8' }, spec);
      if (f >= 1 && s.top !== 'armor' && !s.wings) s.pads2 = f === 2;
      if (f === 2) { s.cape = s.cape || (s.wings ? null : KiArt.shade(s.trim || '#8a2f3a', -0.25)); if (s.hair === 'crest') s.hair = 'flame'; }
      s.zoom = [0.92, 0.96, 1][f];
      SPEC[id] = s; names[id] = cap(n);
    }));
    // the ki in a fighter's hands is the element it will hit you with
    for (const [id, t] of Object.values(g.tiers).flat()) if (SPEC[id]) SPEC[id].ki = AF.elementFamilies.fams[AF.elementFamilies.of[t]].color;
    const put = (id, [n, spec]) => { SPEC[id] = Object.assign({ big: true, ki: '#ffd0f4' }, spec); names[id] = cap(n); };
    put(base + 80, B.leg); put(base + 81, B.myth); B.sents.forEach((x, i) => put(base + 90 + i, x));
    return Object.assign({}, g, WORLDS[r], { boss: Object.assign({}, g.boss, { n: cap(B.leg[0].split(',')[0]) }) });
  });
  SPEC[182] = { kind: 'dragon', big: true, skin: '#4a4ab8', topC: '#ff9ad0', gem: '#ffe04a', ki: '#a8f0ff', aura: '#a8f0ff' };
  // NO PARTNER flies as the trainee; it also covers any id without a design
  const TRAINEE = { back: true, build: 'mid', skin: '#ffd2a1', top: 'gi', topC: '#f2ead8', trim: '#3a3f5a', under: '#3a3f5a', glove: '#3a3f5a', boot: '#3a3f5a', legs: 'baggy', hair: 'short', hairC: '#1c1524', head: 'human' };
  KiArt.setSpecs(id => SPEC[id] || TRAINEE);

  const renamed = (table, pick) => {
    const o = Object.assign({}, table);
    gens.forEach((g, r) => { for (const [id, n] of pick(BOSS[r], (r + 1) * 100)) if (o[id]) o[id] = Object.assign({}, o[id], { name: n }); });
    return o;
  };

  // ---------- STORY COPY ----------
  const FT = ['THE RAIDER GENERAL', 'THE ICE TYRANT', 'THE SEALED DEMON KING', 'THE ANDROIDS WAKE', 'THE BERSERKER', 'THE PERFECT CLONE', 'THE DEMON GATE', 'THE SLIME KING', 'THE FUSED GOD'];
  const OP = ['THE RAIDER ELITES', 'THE THREE COMMANDERS', 'THE THREE SEALS', 'THE ANDROIDS', 'THE THREE RIVALS', 'THE FIRST CLONE FORM', 'THE GATEKEEPERS', 'THE CAPTAINS', 'THE FALLEN HEROES'];
  // AETHERFALL's finale scripts carry their words inside; swap the proper
  // nouns and keep every key, number and format exactly as it is.
  const NOUNS = [
    [/ZEPHYRION|THE WARDEN\b/g, 'GELIDUS'], [/VERDANDI/g, 'GELIDUS'], [/THALASSAR/g, 'OROCHIN'], [/MIRAJIN/g, 'HOSHI'],
    [/NOCTHERN/g, 'DOCTOR HOLLOW'], [/VOLTREX/g, 'RAIGON'], [/IGNIVAR/g, 'WARLORD VARGOS'], [/NYXHARROW/g, 'PARAGONN'], [/LUCERNA/g, 'CRYSTA'],
    [/UMBRIX/g, 'YOUR SHADOW'], [/VYRAKKA/g, 'PURE CHAOS'], [/MARIONNE/g, 'MARIONNE'], [/AURELION/g, 'ZENTHAR'], [/THE SERAPH/g, 'THE SLIME KING'],
    [/THE THREE VOWS/g, 'THE THREE COMMANDERS'], [/STORM CORE/g, 'POWER CORE'], [/THE CORE\b/g, 'THE CORE'], [/HOURSEED BLOOM/g, 'STOLEN LIFE'], [/THE HOURSEED REWIND/g, 'HE STEALS LIFE ENERGY'],
    [/BLOOMS/g, 'LIFE ORBS'], [/THE GALE IS HIS NOW/g, 'HIS THREAT RATING SOARS'], [/COLOSSUS/g, 'SEAL'], [/THE PRESSURE SEAL/g, 'THE THREE SEALS'], [/THE HULL ARMS THE DEEP/g, 'IRON ARMS THE DEMON KING'], [/THREE WISHES/g, "THE MASTER'S GIFTS"],
    [/WAKE THE SIBYLS/g, 'FREE THE ANDROIDS'], [/A SIBYL WAKES/g, 'AN ANDROID JOINS YOU'], [/A SIBYL/g, 'AN ANDROID'], [/SIBYL/g, 'ANDROID'], [/A WOKEN CLOCK RINGS/g, 'A FREED ANDROID GLOWS'], [/FORGE HOUR/g, 'ATTACK HOUR'], [/THE STILL HOUR/g, 'THE STOLEN HOUR'],
    [/THE PALADIN GATE/g, 'PICK YOUR RIVAL'], [/PALADIN/g, 'RIVAL'], [/THE GLASS SHEDDING/g, 'THE EMPTY SHELLS'], [/THE THREE TOTEMS/g, 'THE THREE GATEKEEPERS'], [/TOTEM/g, 'GATEKEEPER'], [/RITE/g, 'TRIAL'], [/THE STOLEN SHADOW/g, 'YOUR OWN SHADOW'],
    [/THE VICTORY FLAME/g, 'THE WARLORD'], [/THE SERPENT FLEES/g, 'THE CLONE FLEES'], [/THE STORM REWINDS INTO/g, 'HIS STORM BREAKS INTO'], [/FALLING WISH\b/g, 'FALLING GIFT'], [/SHE TEARS/g, 'HE TEARS'], [/EVERY VINE/g, 'EVERY CHAIN'],
    [/THE CROWN ASSEMBLES/g, 'THE SLIME KING CHARGES'], [/BREAK THE CROWN/g, 'BREAK HIS GUARD'], [/THE CROWN\b/g, 'HIS GUARD'], [/CROWN SEGMENT/g, 'POWER SEAL'], [/A CRADLE LOCK/g, 'A COSMIC SEAL'], [/THE CHAINED CROWN/g, 'THE CHAINED PAIR'], [/VESSEL/g, 'FALLEN HERO'], [/ROADS/g, 'PATHS'], [/SURGE/g, 'POWER'],
  ];
  const say = s => { for (const [a, b] of NOUNS) s = s.replace(a, b); return s; };
  const deep = v => typeof v === 'string' ? (/[a-z]/.test(v) ? v : say(v)) : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'key' || k === 'format' || typeof x === 'function' ? x : deep(x)])) : v;
  const finaleProfiles = AF.finaleProfiles.map((P, r) => {
    const N = deep(P), old = AF.gens[r].boss.id;
    N.title = FT[r];
    N.beats.forEach((b, i) => {
      const was = P.beats[i].label;
      if (was === AF.names[old].toUpperCase()) b.label = BOSS[r].leg[0];
      else if (was === AF.names[old + 1].toUpperCase()) b.label = BOSS[r].myth[0];
      else if (i === 0 && P.format === 'ladder') b.label = OP[r];
    });
    return N;
  });
  const stageTitles = [
    ['RAIDERS OVER THE MESA', 'BREAK THE BARRIER', FT[0]], ['THE TEMPLE BELLS', 'AMBUSH AT THE VILLAGE', FT[1]],
    ['THE PRELIMINARIES', 'OUTLAST THE HORDE', FT[2]], ['CITY UNDER SIEGE', 'PROTECT THE COURIER', FT[3]],
    ['NEON SHOWDOWN', 'FIGHT IN THE SPOTLIGHT', FT[4]], ['THE CLONE TANKS', 'DEFEND THE GENERATOR', FT[5]],
    ['THE LANTERN STAIR', 'NO REST FOR SOULS', FT[6]], ['THE OPENING MATCHES', "THE CHALLENGER'S GAUNTLET", FT[7]],
    ['WHERE WORLDS END', 'ECHOES OF EVERY RIVAL', FT[8]],
  ];
  const intro = (r, tag, sub) => ({ title: WORLDS[r].name, tag, sub });
  const regionIntros = [
    intro(0, 'THE RAIDERS HAVE LANDED', 'RED CLIFFS · CACTUS SOLDIERS · A FULL MOON'),
    intro(1, 'WINTER COMES TO THE MARSH', 'GLOWING MUSHROOMS · THREE COMMANDERS · THE ICE TYRANT'),
    intro(2, 'THE STRONGEST UNDER THE SUN', 'SEASIDE RING · OLD MASTERS · A SEALED DEMON KING'),
    intro(3, 'THE MACHINES NEVER TIRE', 'BROKEN TOWERS · RIOT BOTS · ANDROID ZERO WAKES'),
    intro(4, 'EVERY RIVAL IN ONE CITY', 'NEON STREETS · THREE RIVALS · THE BERSERKER'),
    intro(5, 'SOMETHING IS LEARNING TO FIGHT', 'CLONE TANKS · EMPTY SHELLS · THE PERFECT CLONE'),
    intro(6, 'TRAINING BEYOND THIS LIFE', 'TEN THOUSAND STEPS · GATEKEEPERS · THE LORD OF DEMONS'),
    intro(7, 'ONE RING. NO MERCY.', 'ROARING CROWDS · THREE CAPTAINS · THE SLIME KING HATCHES'),
    intro(8, 'THE FINAL BATTLE', 'BROKEN PLANETS · FALLEN HEROES · THE FUSED GOD'),
  ];
  const LOG = [
    ['A SHIP CAME DOWN BEHIND THE RED CLIFFS. THEY ARE NOT HERE TO TALK.', 'THEY RAISED A BARRIER. GOOD. SOMETHING TO PUNCH.', 'HE LOOKED AT THE FULL MOON AND LAUGHED. THEN HE GREW.'],
    ['THE MARSH FOLK LIGHT A LANTERN FOR EVERY FIGHTER WHO STAYS.', 'THREE COMMANDERS, ONE PLAN. I BROKE THE PLAN FIRST.', 'HE FROZE THE WHOLE LAKE. I MADE IT BOIL.'],
    ['SALT AIR, A STONE RING AND A HUNDRED MASTERS.', 'THEY KEPT COMING. I KEPT STANDING.', 'THE DEMON KING IS SEALED AGAIN. THE OLD MASTER WANTS A REMATCH.'],
    ['NO KI AT ALL. I CANNOT SENSE THEM COMING.', 'ONE SMALL COURIER, A WHOLE CITY COUNTING ON IT.', 'ZERO ASKED ME WHAT I FIGHT FOR. I SAID: BREAKFAST.'],
    ['EVERY SCREEN IN THE CAPITAL IS SHOWING MY FACE.', 'THE CROWD PICKS THE LIGHTS. I PICK THE FIGHT.', 'HIS POWER ONLY CLIMBS. SO THE OLD GENERAL STOOD BESIDE ME.'],
    ['IT IS MADE FROM ALL OF US. IT KNOWS OUR BEST MOVES.', 'HOLD THE GENERATOR. DO NOT LET IT FEED.', 'PERFECT IS JUST A WORD FOR DONE GROWING. I AM NOT DONE.'],
    ['TEN THOUSAND STEPS, A LANTERN ON EACH. I CLIMBED ALL OF THEM.', 'EVEN THE GHOSTS TRAIN HERE.', 'I FOUGHT MY OWN SHADOW. IT KNEW ALL MY BAD HABITS.'],
    ['THEY ARE CHANTING. I THINK IT IS MY NAME.', 'HE BOUNCES BACK FROM EVERYTHING. SO DO I.', 'THE CROWD WENT QUIET, THEN EVERY LANTERN IN THE HOUSE WAS LIT.'],
    ['THERE IS NO GROUND LEFT TO STAND ON. SO WE FLY.', 'EVERY RIVAL I EVER MET IS LENDING ME THEIR STRENGTH.', 'IT IS QUIET. THE STARS ARE COMING BACK.'],
  ];
  const stageFlavor = {};
  LOG.forEach((L, r) => L.forEach((t, i) => { stageFlavor[r + ':' + i] = '"' + t + '"  — FIGHT JOURNAL, DAY ' + (r * 3 + i + 1); }));
  const PACK = [
    ['FIRST LANDING PARTY', 'OLD ROAD BANDITS', 'THE LOOTING CREW', "THE CAPTAINS' TABLE"], ['FRESH RECRUITS', 'NIGHT PATROL', 'THE VILLAGE GUARD', 'THE ELITE SQUAD'],
    ['BEACH BRACKET', 'THE OLD DOJO', 'NIGHT BRACKET', 'THE SEMIFINALISTS'], ['STREET PATROL', 'THE FURNACE CREW', 'THE DIG TEAM', 'THE ASSAULT UNIT'],
    ['RUSH HOUR RUMBLE', 'THE NEON MILE', 'SEWER CREW', 'THE HIGH ROLLERS'], ['TANK ROW ONE', 'THE GLASS GARDEN', 'CONTAINMENT BREACH', 'THE FINAL BATCH'],
    ['CLOUD CLASS', 'THE LANTERN STAIR', 'THE OGRE CREW', 'THE SERPENT COURT'], ['THE UNDERCARD', 'HEAVYWEIGHTS', 'THE KICKING LINE', 'CHAMPIONS ROW'],
    ['THE LIGHT CHOIR', 'THE OLD MACHINES', 'ECHOES', 'THE LAST WALL'],
  ];
  const habitatPacks = AF.habitatPacks.map((row, r) => row.map((p, i) => Object.assign({}, p, { n: PACK[r][i] })));
  const objective = {
    '0:1': ['BREAK THE BARRIER', 'SMASH THE THREE BARRIER POSTS — THE SQUAD SCATTERS'], '1:0': ['RING THE TEMPLE BELLS', 'CROSS THE THREE BELL ZONES IN ORDER — HOLD EACH UNTIL IT RINGS'],
    '4:1': ['FIGHT IN THE SPOTLIGHT', 'THE MARKED FIGHTER ONLY FALLS FROM INSIDE THE LIT LANE'], '7:1': ['WIN THE CROWD', 'FILL THE CROWD METER — KOS AND COMBOS ARE THE SHOW'],
    '2:1': ['OUTLAST THE HORDE', "KEEP STANDING — YOU DON'T HAVE TO BEAT THEM ALL"], '3:0': ['PROTECT THE COURIER', 'GET THE COURIER ACROSS — SHOOT DOWN THE BLASTS AIMED AT IT'],
    '5:1': ['DEFEND THE GENERATOR', 'KEEP IT RUNNING — SHOOT DOWN THE BLASTS AIMED AT IT'],
  };
  const encounterObjectives = Object.fromEntries(Object.entries(AF.encounterObjectives).map(([k, o]) => [k, objective[k] ? Object.assign({}, o, { name: objective[k][0], tip: objective[k][1] }) : o]));
  const SO = AF.stageObjectiveSets, re = (o, name, desc) => Object.assign({}, o, { name, desc });
  const stageObjectiveSets = { '0:1': SO['0:1'],
    '0:0': [re(SO['0:0'][0], 'UNTOUCHABLE', 'CLEAR WITHOUT TAKING A HIT'), re(SO['0:0'][1], 'WARM-UP', 'KNOCK OUT 12 FIGHTERS'), re(SO['0:0'][2], 'LIGHTNING FAST', 'CLEAR IN UNDER 75 SECONDS')],
    '0:2': [re(SO['0:2'][0], 'NEVER DOWN', 'WIN THE BOSS FIGHT WITHOUT A KNOCKOUT'), re(SO['0:2'][1], 'PERFECT DODGE', 'TAKE NO HITS IN THE BOSS FIGHT')] };
  const CN = { 0: ['DUST DEVILS', 'HOT WINDS BEND EVERY FLIGHT PATH'], 1: ['AMBUSH', 'THEY FIRE EARLY AND OFTEN'], 2: ['HIGH TIDE', 'THE PACE RISES — EVERYTHING MOVES FASTER'], 3: ['RED ALERT', 'MACHINES AT FULL SPEED — EVERYTHING MOVES FASTER'], 4: ['PRIZE FIGHT', 'DOUBLE POINTS — AND DOUBLE THE HEAT'], 5: ['LEAKING GAS', 'STRANGE AIR BENDS EVERY FLIGHT PATH'], 6: ['SPIRIT WINDS', 'THE CLOUDS BEND EVERY FLIGHT PATH'], 7: ['CROWD FAVORITE', 'DOUBLE POINTS — AND THEY WANT A SHOW'], 8: ['COLLAPSING SPACE', 'BROKEN SKIES SPIT FIRE EARLY AND OFTEN'] };
  const conditionNames = Object.fromEntries(Object.entries(AF.conditionNames).map(([r, o]) => [r, Object.fromEntries(Object.keys(o).map(k => [k, { name: CN[r][0], desc: CN[r][1] }]))]));
  const reName = (rows, list) => rows.map((x, i) => Object.assign({}, x, list[i]));

  // ---------- THE VOICE ----------
  // LEXICON: copy tables, once at boot. SCREEN: literals at their draw site.
  const COMMON = [
    [/\bBESTIARY CHORUS\b/g, 'WORLD CHORUS'],
    [/\bRITE\b/g, 'TRIAL'], [/\bBREAK THE VINES\b/g, 'BREAK THE CHAINS'], [/\bCHOOSE A RELIC\b/g, 'CHOOSE A TECHNIQUE'], [/\bEXTRA HULL\b/g, 'EXTRA HP'], [/\b(AETHERFALL|KI STORM) CONSTELLATION\b/g, 'TECHNIQUE MAP'], [/\bCONSTELLATION\b/g, 'TECHNIQUE MAP'], [/\bATTUNEMENT\b/g, 'TRAINING'], [/\bRUSH ARMORY\b/g, 'RUSH DOJO'], [/\bARMORY\b/g, 'DOJO'],
    [/\bINSTALLED\b/g, 'LEARNED'], [/\bINSTALLS\b/g, 'TEACH'], [/\bINSTALL\b/g, 'LEARN'], [/\bVISIBLE ON (FIGHTER|VESSEL|PILOT)\b/g, 'WHAT YOU SEE'], [/\bYOUR (FIGHTER|VESSEL) IS THE SHIP\b/g, 'YOUR FISTS ARE THE WEAPON'], [/\bSUB-LEGENDARIES\b/g, 'ELITE GUARD'],
    [/\bAETHER SURGE\b/g, 'TRUE FORM'], [/\bSURGE(S?)\b/g, 'POWER-UP$1'], [/\bTHE AETHER FORGE\b/g, 'THE DOJO'], [/\bAETHER FORGE\b/g, 'DOJO'],
    [/\bREFORGE\b/g, 'RETRAIN'], [/\bREALM FORGE\b/g, 'DOJO VISIT'], [/\bFORGE MENU\b/g, 'DOJO MENU'], [/\bFORGE A FUSION\b/g, 'MASTER A FUSION'], [/\bFORGE\b/g, 'DOJO'],
    [/\bAETHERFALL\b/g, 'KI STORM'], [/\bAETHERKIN\b/g, 'FIGHTERS'], [/\bVESSELS\b/g, 'FIGHTERS'], [/\bVESSEL\b/g, 'FIGHTER'], [/\bPARTNER\b/g, 'FIGHTER'], [/\bPILOT\b/g, 'FIGHTER'], [/\bHULL\b/g, 'BODY'],
    [/\bREALMS\b/g, 'WORLDS'], [/\bREALM\b/g, 'WORLD'], [/\bREGION\b/g, 'WORLD'], [/\bSOVEREIGNS\b/g, 'VILLAINS'], [/\bSOVEREIGN\b/g, 'VILLAIN'], [/\bMYTHIC\b/g, 'HIDDEN BOSS'],
    [/\bRELIC GLAIVE\b/g, 'RAZOR DISC'], [/\bRELICS\b/g, 'TECHNIQUES'], [/\bA RELIC ARC\b/g, 'A RAZOR DISC'], [/\bRELIC\b/g, 'DISC'], [/\bGLAIVES\b/g, 'DISCS'], [/\bGLAIVE\b/g, 'DISC'],
    [/\bDRONES\b/g, 'CLONES'], [/\bWINGMATES\b/g, 'SHADOWS'], [/\bKILLS\b/g, 'KOS'], [/\bKILL\b/g, 'KO'], [/\b(MAX )?POTIONS\b/g, 'HEALING PEACHES'], [/\bMAX POTION\b/g, 'HEALING PEACH'], [/\bA ELEMENTAL\b/g, 'AN ELEMENTAL'],
    [/\bCATCH NOT REGISTERED\b/g, "NOT ADDED TO YOUR FIGHT LOG"], [/\bCAUGHT!/g, "JOINS YOU!"],
    [/\bMATRIX\b/g, 'RUSH'], [/\bRESONANCE\b/g, 'TRAINING'], [/\bBLASTER HEAT\b/g, 'STRAIN'], [/\bOVERHEATING\b/g, 'WEARING OUT'], [/\bOVERHEAT(ED|S)?\b/g, 'WORN OUT'], [/\bHEAT HIGH\b/g, 'TIRED'], [/\bHEAT\b/g, 'STRAIN'], [/\bVENTING\b/g, 'BREATHING'], [/\bCOOLING\b/g, 'RESTING'],
    [/\bBOLTS\b/g, 'BLASTS'], [/\bBOLT\b/g, 'BLAST'], [/\bVOLLEYS\b/g, 'VOLLEYS'], [/\bEXPEDITIONS\b/g, 'JOURNEYS'], [/\bEXPEDITION\b/g, 'JOURNEY'], [/\bLAUNCH\b/g, 'FIGHT'],
    [/\bWARD(S?)\b/g, 'BARRIER$1'], [/\bLEGENDARY\b/g, 'VILLAIN'], [/\bMYTHICAL\b/g, 'HIDDEN BOSS'], [/\bSENTINEL(S?)\b/g, 'ELITE$1'], [/\bHERALD(S?)\b/g, 'ELITE$1'],
    [/\bEVOLUTION\b/g, 'TRANSFORMATION'], [/\bSUPER[- ]EFFECTIVE\b/g, 'CRITICAL MATCHUP'], [/\bARSENAL\b/g, 'TECHNIQUES'], [/\bPICKUPS\b/g, 'PICKUPS'], [/\bCODEX\b/g, 'FIGHT LOG'], [/\bVOYAGE\b/g, 'JOURNEY'], [/\bRIFT\b/g, 'WISH STONE'],
    [/\bEMBER\b/g, 'BLAZE'], [/\bGROVE\b/g, 'LIFE'], [/\bSTONE\b/g, 'EARTH'], [/\bTIDE\b/g, 'WAVE'],
  ];
  // table copy is AETHERFALL's lexicon first, then ours
  const lexicon = AF.lexicon.filter(([re]) => !/STARFIGHTER/.test(re.source)).concat([[/\bSTARFIGHTER\b/g, 'KI STORM']], COMMON);

  const strings = Object.assign({}, AF.strings, {
    creature: 'FIGHTER', creatures: 'FIGHTERS', dexName: 'FIGHT LOG', dexGlyph: 'target', dexChar: '★',
    catchItem: 'WISH STONE', researched: ' FIGHTERS SCANNED', newEntry: 'NEW! ADDED TO YOUR FIGHT LOG · +100 PTS', dupEntry: 'ALREADY SCANNED · +250 PTS',
    shinyBang: 'GOLDEN FIGHTER!', shinyTag: 'GOLDEN', caughtWord: 'SCANNED', shinyDrop: '+500 · GUARANTEED WISH STONE',
    follows: 'YOUR FIGHTER FOLLOWS', evolvesIn: 'TRANSFORMS IN WORLDS 4 AND 7', evolvingLine: from => from + ' IS PUSHING PAST THE LIMIT!',
    endingTitle: 'THE WORLDS ARE SAFE', quickHint: 'FLYING MARTIAL ARTS SHOOTER · 27-STAGE JOURNEY', healName: 'HEALING PEACH', megaBang: 'TRUE FORM!',
    typeWord: 'KI', orbWord: 'KI ORB', riftDesc: 'ONE OF THREE WISH STONES — GATHER ALL THREE TO CALL THE SERPENT', partnerWord: 'FIGHTER', regionWord: 'WORLD',
    rushName: 'VILLAIN RUSH', rushFoes: 'VILLAINS', dossierName: 'VILLAINS',
  });
  const fam = AF.elementFamilies, F2 = { ember: ['BLAZE', 'BURNS'], grove: ['LIFE', 'SPLITS'], stone: ['EARTH', 'GROUNDS'], storm: ['STORM', 'STRIKES'], tide: ['WAVE', 'QUENCHES'] };
  const elementFamilies = Object.assign({}, fam, { fams: Object.fromEntries(Object.entries(fam.fams).map(([k, f]) => [k, Object.assign({}, f, { name: F2[k][0], verb: F2[k][1] })])) });
  const disciplines = {
    magic: { name: 'SPIRIT', tag: 'FEEL THE KI', verb: 'TRANSFORMS INTO', color: '#ff9a4a' },
    tech: { name: 'BODY', tag: 'TRAIN HARDER', verb: 'TRANSFORMS INTO', color: '#5ad7ff' },
    magitech: { name: 'LEGEND', tag: 'BORN TO FIGHT', verb: 'TRANSFORMS INTO', color: '#ffd93a' },
  };
  const PATHN = { arsenal: 'KI BARRAGE', impact: 'WAVE CANNON', prism: 'BATTLE SENSE', aegis: 'IRON BODY', surge: 'TRUE FORM', bond: 'RAZOR DISC' };
  const treeLexicon = Object.fromEntries(Object.entries(PATHN).map(([k, n]) => [k, { magic: n, tech: n, magitech: n }]));
  const junkieItems = {
    arsenal: ['KI CONTROL', 'DEFLECT BLAST', 'TWIN BLAST', 'BLAST BARRAGE'], impact: ['TWO-HAND WAVE', 'BURST WAVE', 'DRILL BEAM', 'FINISHING WAVE'],
    prism: ['KI SENSE', 'WEAK POINT', 'MIND TRAINING', 'STILL MIND'], aegis: ['KI BARRIER', 'GREAT BARRIER', 'GRAVITY TRAINING', 'REGENERATION'],
    surge: ['RISING POWER', 'FIGHTING RAGE', 'RISING FLAME', 'WHITE FLAME'], bond: ['RAZOR DISC', 'RETURN SLASH', 'TWIN DISCS', 'DISC STORM'],
  };

  // the reading on every boss entrance: it only ever climbs
  const POWER = [18e3, 53e4, 12e5, 44e5, 9e6, 28e6, 75e6, 4e8, 9e9];
  const revealTag = (lvl, kind) => 'THREAT RATING ' + Math.round(POWER[Math.min(8, Math.floor((lvl - 1) / 3))] * ({ sentinels: 0.4, legendary: 1, mythic: 1.6 }[kind] || 2.5)).toLocaleString('en-US');

  const KS = adoptAetherfall('kistorm', {
    revealTag, quickPicks: true, heroPicks: Object.keys(CAST).map((key, i) => ({ key, tag: CAST[key][0], recommended: !i })),
    affinities: false, actorScale: 1.18, relicDrops: true, art: KiArt.hooks, cover: KiArt.cover, spriteMaker: KiArt.spriteMaker, spriteClassify: null, retainSpriteIds: null, spriteCacheStats: KiArt.stats,
    classes, disciplines, starterMon, names, gens, habitatPacks, finaleProfiles, stageTitles, regionIntros, stageFlavor, encounterObjectives, stageObjectiveSets, conditionNames,
    typeNames: Object.fromEntries(Object.entries(AF.typeNames).map(([k, n]) => [k, k === 'flying' ? 'WIND' : k === 'steel' ? 'IRON' : n])),
    strings, lexicon, elementFamilies, treeLexicon, junkieItems,
    rosterGroups: [{ n: 'SPIRIT · FEEL THE KI', color: '#ff9a4a' }, { n: 'BODY · TRAIN HARDER', color: '#5ad7ff' }, { n: 'LEGEND · BORN TO FIGHT', color: '#ffd93a' }],
    acts: reName(AF.acts, [{ name: 'THE INVASION', color: '#ff9a4a', gens: 'WORLDS 1–3', verb: 'THE RAIDERS STRIKE FIRST' }, { name: 'THE MACHINES', color: '#5ad7ff', gens: 'WORLDS 4–6', verb: 'SOMETHING STUDIES HOW YOU FIGHT' }, { name: 'BEYOND THE LIMIT', color: '#ffd93a', gens: 'WORLDS 7–9', verb: 'ONLY LEGENDS ARE LEFT STANDING' }]),
    dexRewards: reName(AF.dexRewards, [{ name: 'BARRIER BAND', desc: 'NEW JOURNEYS START WITH 1 SHIELD' }, { name: 'STONE RADAR', icon: 'target', desc: '+25% CHANCE TO FIND NEW FIGHTERS' }, { name: 'WARM-UP WEIGHTS', desc: 'NEW JOURNEYS START 25% POWERED UP' }, { name: 'VETERAN BELT', desc: 'NEW JOURNEYS START WITH +1 LIFE' }, { name: 'GOLDEN CHARM', desc: 'GOLDEN FIGHTERS APPEAR TWICE AS OFTEN' }]),
    cheatItems: AF.cheatItems.map(c => Object.assign({}, c, { label: ({ fire: 'FIRE FIST', laser: 'EYE BEAM', wide: 'WIDE STANCE', slow: 'SLOW TIME', multi: 'SPLIT FORM', star: 'LUCKY STAR', draco: 'DRAGON FIST', magnet: 'KI PULL', _mega: 'FULL POWER', _element: 'KI ORB' })[c.k] || c.label })),
    gauntletEntranceNames: Object.fromEntries(Object.keys(AF.gauntletEntranceNames).map((k, i) => [k, ['THREAT RATINGS RISING', 'THE SKY SPLITS', 'THE GROUND SHAKES', 'NO MORE GAMES', 'THE AIR GOES STILL', 'KI LIKE A STORM', 'THE REAL FIGHT BEGINS'][i % 7]])),
    bossAbilities: renamed(AF.bossAbilities, (B, b) => [[b + 80, B.ab]]), mythicAbilities: renamed(AF.mythicAbilities, (B, b) => [[b + 81, B.mab]]),
    bossChannels: renamed(AF.bossChannels, (B, b) => [[b + 80, B.ch], [b + 81, B.mch]]),
    motionById: Object.fromEntries(Object.keys(SPEC).map(id => [id, 'hover'])),
    bonusFlock: Object.assign({}, AF.bonusFlock, { name: 'WIND SPRITES!', sub: 'FAST AND HARMLESS — CHAIN THEM FOR REWARDS' }),
    secret: Object.assign({}, AF.secret, { artId: 182, name: 'TENRYO THE STAR SERPENT', breaking: 'SECRET ROUND · THE STAR SERPENT HAS BEEN CALLED', announce: 'THE SKY GOES DARK · TENRYO!', riftName: 'SERPENT CALL', homeRegion: 'MESA',
      missWarn: 'MISS ANY STONE AND THE SERPENT WILL NOT COME', announceSub: 'SECRET ROUND · 3 PHASES — WIN AND MAKE A WISH', replaced: 'THE MOON BEAST ROUND HAS BEEN REPLACED', hint1: "A SECOND WISH STONE IS HIDDEN IN THE MESA'S CHALLENGE", hint2: 'THE LAST WISH STONE LIES BEYOND VARGOS', conquered: 'STAR SERPENT · DEFEATED', courier: { id: 107, t: 'psychic', name: 'ORB THIEF' } }),
    stageNames: ['ARRIVAL', 'CHALLENGE', 'VILLAIN'],
  });

  if (SKIN !== KS) return;
  if (!CAST[SETTINGS.starter]) SETTINGS.starter = 'fire'; // a hero from another edition
  // ---------- active edition: shared copy, once ----------
  const MODE_COPY = {
    junkie: { name: 'KI STORM', desc: 'FLYING MARTIAL ARTS SHOOTER', summary: ['Take to the sky, blast enemy squads and', 'break your limits across nine worlds.'], lines: ['FLY · DODGE THEIR BLASTS', 'TAP FOR KI BLASTS · HOLD FOR A GIANT BEAM'] },
    classic: { desc: 'BRICK BREAKER TRAINING', summary: ['Keep the rally alive, smash the wall,', 'and take on giant villains.'], lines: ['BOUNCE THE BALL · BREAK EVERY BLOCK', 'MOVE THE PADDLE · BUILD RALLIES'] },
    blaster: { desc: 'WALL-BLASTING TRAINING', summary: ['Skip the ball and blast the wall directly', 'with quick ki and piercing beams.'], lines: ['BLAST THE WALL DIRECTLY', 'TAP TO FIRE · HOLD FOR A PIERCING BEAM'] },
  };
  for (const m of MODES) Object.assign(m, MODE_COPY[m.key]);
  const path = (k, name, role, summary, tell, tiers) => { Object.assign(PATHS[k], { name, role, summary, tell }); tiers.forEach((t, i) => Object.assign(PATHS[k].tiers[i], { name: junkieItems[k][i], visual: t[0] }, t[1] || {})); };
  path('arsenal', 'KI BARRAGE', 'RAPID BLASTS', 'MORE BLASTS · COVER MORE LANES', 'BLUE KI RUNS DOWN BOTH ARMS', [
    ['A CALM BLUE GLOW SETTLES AROUND YOUR HANDS', { sdesc: 'STRAIN PER BLAST −25%', see: 'YOUR BLASTS TRAIL COOL BLUE · THE STRAIN RING GAINS A TEAL RESERVE' }], ['SPARKS SNAP AROUND YOUR FISTS', { sdesc: 'BLASTS DESTROY +1 ENEMY SHOT BEFORE FADING' }],
    ['BOTH HANDS FIRE AT ONCE', { sdesc: 'FIRE TWO BLASTS · EACH DEALS 60% DAMAGE' }], ['YOUR ARMS BLUR WITH SPEED', { sdesc: 'FIRE 20% FASTER · STRAIN PER BLAST −15%' }]]);
  path('impact', 'WAVE CANNON', 'BIG BEAMS', 'FEWER, HEAVIER BLASTS · YOUR BEAM EXPLODES', 'AMBER KI BURNS IN YOUR PALMS', [
    ['YOUR PALMS BURN AMBER', { sdesc: 'BLASTS 30% WIDER · DAMAGE +15% · BEAM CHARGES 35% FASTER' }], ['THE BEAM ENDS IN AN EXPLOSION', { sdesc: 'YOUR BEAM EXPLODES — SPLASH DAMAGE AROUND THE HIT' }],
    ['EVERY FIFTH BLAST FLASHES WHITE', { sdesc: 'EVERY 5TH VOLLEY PIERCES 2 TARGETS' }], ['THE BEAM FILLS THE SKY', { sdesc: 'PIERCE EVERY 4TH VOLLEY · 2× DMG · BIGGER BEAM BLAST' }]]);
  path('prism', 'BATTLE SENSE', 'KI MASTERY', 'READ YOUR RIVAL · HIT THE WEAK POINT', 'TEAL SPARKS CIRCLE YOUR HEAD', [
    ['ONE TEAL SPARK HOLDS YOUR KI', { desc: 'KI ORBS LAST 50% LONGER', see: 'A BAND RINGS YOU AND DRAINS WHILE A KI ORB LASTS' }], ['A SECOND SPARK FINDS THE WEAK POINT', { desc: 'HITS ON A KI YOU BEAT DEAL +30% DAMAGE' }],
    ['THREE SPARKS TURN AS YOUR KI SHIFTS', { desc: 'KI ORBS ARRIVE 40% SOONER · A BAD MATCHUP NEVER BURNS YOUR KI OFF' }], ['YOUR EYES GLOW · YOU SEE EVERYTHING', { desc: 'NO KI RESISTS YOU — EVERY HIT LANDS IN FULL' }]]);
  path('aegis', 'IRON BODY', 'STAY STANDING', 'BARRIERS BLOCK HITS · THEY GROW BACK', 'A GREEN KI SHELL', [
    ['A GREEN SHELL FLICKERS AROUND YOU', { sdesc: 'START EVERY WAVE WITH A BARRIER · IT BLOCKS ONE HIT' }], ['THE SHELL THICKENS', { desc: 'HOLD UP TO 5 BARRIERS (WAS 3)' }],
    ['YOUR STANCE OPENS WIDE', { sdesc: 'CATCH REACH +18% · YOUR HURTBOX STAYS SMALL' }], ['THE SHELL REBUILDS ITSELF', { desc: 'A BARRIER REGROWS EVERY 10 SECONDS · +1 MAX LIFE NOW · HEAL A LITTLE EACH WORLD' }]]);
  path('surge', 'TRUE FORM', 'TRANSFORM MORE', 'POWER UP MORE OFTEN · EVERY RANK: POWER-UP DAMAGE +10%', 'A GOLD AURA AT YOUR FEET', [
    ['A GOLD GLOW GATHERS AT YOUR FEET', { sdesc: 'EVERY HIT BUILDS +0.4% POWER-UP', see: 'EVERY HIT SENDS A GOLD SPARK TO THE POWER-UP METER' }], ['KO SPARKS FEED YOUR AURA', { sdesc: 'KOS BUILD POWER-UP ×2.5 · COMBO SCORE +50%' }],
    ['THE AURA CLIMBS TO YOUR SHOULDERS'], ['WHITE LIGHTNING RUNS THROUGH YOUR AURA']]);
  path('bond', 'RAZOR DISC', 'RETURNING DISC', 'A KI DISC THAT SLICES OUT AND BACK · COVERS NEW LANES', 'A SPINNING KI DISC', [
    ['A SPINNING DISC HOVERS OVER YOUR PALM', { sdesc: 'EVERY 4TH BLAST ALSO THROWS A RAZOR DISC THAT COMES BACK' }], ['THE DISC COMES BACK FASTER AND SHARPER', { sdesc: 'THE WAY BACK DEALS DOUBLE DAMAGE AND CUTS ONE ENEMY SHOT' }],
    ['A SECOND DISC SPINS UP', { desc: 'TWO DISCS FLY AT ONCE ON DIFFERENT CURVES' }], ['A CROWN OF DISCS CIRCLES YOU', { sdesc: 'A FULL BEAM ALSO THROWS EVERY DISC YOU HAVE STORED' }]]);
  const WEB = {
    scatter: ['SCATTERSHOT WAVE', 'EVERY BLAST IS A WIDE BURST · HITS HARDEST UP CLOSE', 'BOTH PALMS FLARE OPEN'], chainbolt: ['CHAIN SPARK', 'HITS JUMP TO 2 NEARBY ENEMIES · A LONE RIVAL TAKES THE SPARK TWICE', 'LIGHTNING CRAWLS OVER YOUR SHOULDERS'], bladering: ['DISC GUARD', '3 DISCS CIRCLE YOU AND CUT DOWN SHOTS · EVERY 8 CUTS THEY STRIKE', 'THREE RAZOR DISCS ORBIT YOU'],
    // [name, effect (null = the shared line, reworded), on your body, when it acts, when it is ready]
    calibrated: ['PRIMED STRIKE', null, 'YOUR FISTS SMOKE AFTER EVERY BEAM', 'PRIMED BLASTS BURN WHITE-HOT'],
    singularity: ['VACUUM WAVE', null, 'A DARK ORB TURNS BETWEEN YOUR PALMS', 'THE BLAST CAVES IN AND DRAGS THEM TOGETHER'],
    aurora: ['SPIRIT DRIVE', null, 'A RIBBON OF LIGHT FEEDS YOUR AURA', 'GOLD SPARKS FLY HOME ON EVERY WEAK-POINT HIT'],
    reactive: ['FURY COUNTER', null, 'GREEN AND GOLD KI WIND AROUND YOUR ARMS', 'A BLOCKED HIT MAKES YOUR AURA ROAR'],
    rescue: ['HEALING ORBIT', 'HEALING PEACHES ALSO RAISE +1 BARRIER · EVERY 6 DISC CATCHES RAISE +1 BARRIER', 'A PINK-GREEN GLOW CIRCLES WITH YOUR DISC', 'A HEARTBEAT RING MARKS EACH NEW BARRIER'],
    salvage: ['GHOST CLONES', null, 'TWO SMALL SPIRIT COPIES HOVER BESIDE YOU', 'THE CLONES DIVE AT INCOMING FIRE'],
    meteor: ['METEOR RUSH', 'BASIC HITS FILL THE RUSH · A FULL BEAM BRINGS DOWN SIX METEORS', 'EMBERS CIRCLE YOUR SHOULDERS', 'METEORS STREAK DOWN ONTO THEIR HEADS', 'THE EMBERS BRIGHTEN AS THE RUSH FILLS'],
    horizon: ['BLACK HOLE WAVE', 'YOUR VACUUM WAVES BECOME BLACK HOLES · THEY SWALLOW ENEMY FIRE · EACH TARGET BURNS ONCE', 'A BLACK SPHERE WITH A BRIGHT RIM SPINS IN YOUR HANDS', 'A BLACK HOLE HANGS WHERE THE BEAM LANDED', 'THE RIM STAYS LIT WHILE A BLACK HOLE CAN FORM'],
    ascension: ['ASCENDED FORM', 'POWERED UP, YOUR KI SHIFTS EVERY 1.5s TO BEAT WHOEVER YOU FACE', 'YOUR AURA SHIFTS THROUGH FIVE COLORS', 'A FLASH OF COLOR MARKS EACH SHIFT', 'THE FIVE COLORS TURN WHILE A POWER-UP IS BANKED'],
    immortal: ['UNDYING WILL', 'ONCE PER WAVE: A FINISHING BLOW DRAINS YOUR POWER-UP METER INSTEAD OF A LIFE · NEEDS 25%', 'A GOLD-GREEN SHELL BURNS AROUND YOUR HEART', 'YOU REFUSE TO FALL · A SHOCKWAVE CLEARS THEIR FIRE', 'THE SHELL BURNS SOLID WHILE YOUR WILL HOLDS'],
    guardian: ['GUARDIAN SPIRIT', 'HEALING, BLOCKS AND DISC CUTS CALL THE GUARDIAN (8) · IT CLEARS ENEMY FIRE AND HEALS +1 HP', 'A WINGED SPIRIT STANDS BEHIND YOU', 'GREAT WINGS SWEEP THE SKY CLEAN', 'EIGHT LIGHTS FILL BEHIND YOU'],
    acewing: ['TWIN SHADOWS', 'TWO SHADOW FIGHTERS STAY AT YOUR SIDE · THEY FIRE SEEKING BLASTS · THEY BLOCK ENEMY FIRE', 'TWO SHADOWS FLY AT YOUR SIDE', 'THEIR BLASTS TRAIL YOUR COLOR, A SHADE DARKER', 'THE SHADOWS HOLD THEIR STANCE'],
    prismstorm: ['FIVE-COLOR BEAM', 'EVERY 12TH HIT PRIMES FIVE BEAMS AT ONCE · EACH IN THE COLOR THAT HURTS MOST', 'FIVE SPARKS FAN OUT OVER YOUR HANDS', 'FIVE COLORED BEAMS FAN ACROSS THE SKY', 'THE SPARKS LIGHT UP AS YOUR HITS ADD UP (0-12)'],
    hypernova: ['ENDLESS RUSH', 'POWERED UP, YOUR BARRAGE NEVER STOPS AND KEEPS SPEEDING UP · BLOCKED SHOTS FIRE BACK', 'YOUR FISTS BLUR INSIDE A GOLD AURA', 'EVERY BLOCKED SHOT SNAPS A BLAST BACK', 'RINGS ROUND YOUR FISTS SHOW THE SPEED'],
    battery: ['BARRIER CANNON', 'BLOCKED SHOTS BUILD A WALL OF KI (3) · A FULL WALL TURNS YOUR NEXT BEAM INTO A COUNTERBEAM', 'A CLEAR KI WALL HOVERS IN FRONT OF YOU', 'THE WALL FOLDS AND FIRES', 'THE WALL GROWS PANE BY PANE (0-3)'],
    cataclysm: ['SPIRIT SUN', 'A FULL BEAM MAY SPEND HALF YOUR POWER-UP METER · THE BLAST COVERS THE WHOLE SKY', 'A SMALL SUN SPINS OVER YOUR PALMS', 'THE SKY DIMS, THEN A RING OF GOLD SWEEPS IT', 'THE SMALL SUN GLOWS WHEN YOU CAN PAY FOR IT'],
    lance: ['SPEAR OF LIGHT', 'BEHIND A BARRIER, A FULL BEAM SPENDS IT · IT BECOMES A SPEAR THAT PIERCES EVERYTHING', 'YOUR BARRIER NARROWS TO A POINT', 'THE SPEAR RUNS THROUGH EVERYTHING ON ITS LINE', 'THE BARRIER TURNS FORWARD WHILE YOU CHARGE'],
    shepherd: ['COMET THROW', 'EVERY DISC YOU CATCH BANKS A COMET (MAX 3) · YOUR NEXT BEAM HURLS THEM ALL', 'SMALL COMETS CIRCLE BEHIND YOU', 'COMETS CURVE AWAY TOWARD THEIR TARGETS', 'COMETS CIRCLE YOU (0-3)'],
    mirror: ['MIRROR COUNTER', 'DEFLECTED SHOTS AND BLOCKS ARE REMEMBERED (MAX 3) · YOUR NEXT BEAM THROWS THEM BACK', 'YOUR BARRIER SPLITS INTO COLORED PANES', 'THEIR OWN KI FLIES BACK AT THEM', 'COLORED PANES RING YOU (0-3)'],
    chorus: ['WORLD CHORUS', 'YOUR DISC GATHERS 3 DIFFERENT KINDS OF KI · THE WHOLE WORLD STRIKES BACK WITH YOU', 'FAINT SPIRITS CIRCLE YOUR DISC', 'THE SPIRITS JOIN INTO ONE GREAT ATTACK', 'THREE SPIRITS FILL IN BEHIND YOU'],
    formation: ['TEAM-UP ATTACK', 'DISC THROWS CALL YOUR FRIENDS (8) · POWER UP WITH A FULL CALL AND THEY FIGHT BESIDE YOU FOR 8s', 'TWO FRIENDS WAIT AT YOUR SIDE', 'YOUR FRIENDS DIVE IN TOGETHER', 'THE CALL FILLS AROUND YOUR AURA'],
    warmachine: ['LIVING WEAPON', 'BLASTS BUILD PRESSURE · A BEAM SPENDS IT ALL FOR HUGE DAMAGE · YOUR BLASTS NEVER SLOW DOWN', 'YOUR WHOLE BODY BURNS LIKE A BLADE', 'A DEEP BOOM WHEN THE PRESSURE GOES', 'THE PRESSURE CLIMBS YOUR ARMS'],
    celestial: ['DIVINE FORM', 'KI, BARRIERS AND DISCS FILL THREE HALOS · A DIVINE WAVE CLEARS FIRE, CRACKS ARMOR AND RESTORES YOU', 'A SIX-POINTED HALO BURNS BEHIND YOU', 'THE HALO OPENS INTO WINGS OF LIGHT', 'THREE HALOS FILL BEHIND YOU'],
  };
  for (const n of [...WEB_MERGES, ...WEB_BRIDGES, ...WEB_FUSIONS, ...WEB_APEXES]) { const w = WEB[n.key]; if (!w) continue; n.name = w[0]; if (w[1]) { if (n.sdesc) n.sdesc = w[1]; else n.desc = w[1]; } if (w[2]) n.visual = w[2]; if (w[3]) n.proc = w[3]; if (w[4]) n.ready = w[4]; }
  WEB_MERGES[2].proc = 'YOUR DISCS SNAP AT INCOMING SHOTS, THEN FLY AT THE ENEMY';
  const ST = { orb: ['IRON SANDALS', 'ALL DAMAGE +6% — STACKS FOREVER'], ice: ['COOL HEAD', 'STRAIN −6% PER BLAST — STACKS FOREVER'], bell: ["CHAMPION'S BELT", 'ALL SCORE +6% — STACKS FOREVER'],
    dawn: ['MOUNTAIN TRAINING'], halo: ['CALM MIND'], grace: ['KIND HEART'], fang: ['RIVALRY'], tithe: ['BATTLE HUNGER'], hex: ['DARK FOCUS'] };
  for (const s of [...STACK_ITEMS, ...WEB_SATELLITES]) if (ST[s.key]) { s.name = ST[s.key][0]; if (ST[s.key][1]) s.desc = ST[s.key][1]; }
  Object.values(PATHS).forEach(p => p.tiers.forEach(t => { t.cname = ({ 'CONTROL CORE': 'STEADY KI', 'HEAVY CORE': 'HEAVY KI', 'POWER CORE': 'BURNING KI', 'SHATTER CORE': 'SHATTERING KI' })[t.cname] || t.cname; if (!t.cname) delete t.cname; }));
  POWERS.laser.sname = "EYE BEAM"; POWERS.laser.sdesc = 'YOUR EYES FIRE BEAMS ON THEIR OWN';
  const SU = { heart: 'WISH FOR LIFE', lens: 'WISH FOR STRENGTH', echo: 'WISH FOR ALLIES' };
  for (const s of SECRET_UPGRADES) s.name = SU[s.key] || s.name;
  for (const t of Object.keys(elementFamilies.of)) TYPE_COLORS[t] = elementFamilies.fams[elementFamilies.of[t]].color;
  applyLexicon([PATHS, STARTER_KIT, STACK_ITEMS, SECRET_UPGRADES, WEB_MERGES, WEB_BRIDGES, WEB_FUSIONS, WEB_APEXES, WEB_SATELLITES, CHEAT_ITEMS, MODES]);
  installScreenVoice(COMMON);
  document.title = 'KI STORM';
})();
