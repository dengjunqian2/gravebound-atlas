// Gravebound Atlas — the margin-creatures.
// 27 enemy types: per act, six regulars, two elites, one boss. Each has a
// move set the intent system chooses from with weights and anti-repeat
// rules; bosses follow scripted openers and phase changes. Every move
// declares its intent up front — icon plus exact numbers — and execution
// resolves the same numbers the badge promised.
// Enemy effect ops: dmg n [hits] · block n · str n · thorns n · regen n
// weak/frail/venom/bleed n (applied to the player) · status cardId n (into
// the player's discard) · heal n · summon enemyId · artifact n
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  function M(id, name, intent, fx, w, extra) {
    var m = { id: id, name: name, intent: intent, fx: fx, w: w || 10 };
    if (extra) for (var k in extra) m[k] = extra[k];
    return m;
  }
  function E(id, name, act, kind, hp, art, palette, moves, extra) {
    var e = {
      id: id, name: name, act: act, kind: kind, hp: hp, art: art,
      palette: palette, moves: moves,
    };
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }

  var ENEMIES = [
    // ================= ACT 1 — THE ASHEN TERRACES =========================
    E('ash-hound', 'Ash Hound', 1, 'normal', [28, 34], 'hound',
      ['#c96f3b', '#5e2c14'], [
        M('bite', 'Bite', 'attack', [['dmg', 7]], 12),
        M('worry', 'Worry', 'attack', [['dmg', 3, 2]], 8),
        M('growl', 'Growl', 'buff', [['str', 2]], 5),
      ]),
    E('terrace-shieldbearer', 'Terrace Shieldbearer', 1, 'normal', [40, 46],
      'shield', ['#a8895a', '#4a3820'], [
        M('bash', 'Shield Bash', 'attack', [['dmg', 8]], 10),
        M('raise', 'Raise Terrace', 'defend', [['block', 12]], 9),
        M('advance', 'Advance', 'attack', [['dmg', 6], ['block', 6]], 7),
      ]),
    E('margin-biter', 'Margin Biter', 1, 'normal', [16, 20], 'biter',
      ['#7fae5a', '#2e4a1e'], [
        M('nip', 'Nip', 'attack', [['dmg', 4]], 12),
        M('chitter', 'Chitter', 'buff', [['str', 1]], 7),
      ]),
    E('coal-chanter', 'Coal Chanter', 1, 'normal', [32, 38], 'chanter',
      ['#d98a4a', '#6b3410'], [
        M('chant', 'Chant of Coals', 'buff', [['str', 3]], 10, { opener: true }),
        M('cinder', 'Cinder Bolt', 'attack', [['dmg', 6]], 12),
        M('hex', 'Ash Hex', 'debuff', [['weak', 2]], 6),
      ]),
    E('slag-spitter', 'Slag Spitter', 1, 'normal', [30, 36], 'spitter',
      ['#9db85c', '#43511f'], [
        M('spit', 'Venom Spit', 'debuff', [['venom', 3], ['dmg', 3]], 10),
        M('glob', 'Slag Glob', 'attack', [['dmg', 9]], 10),
        M('frail', 'Brittle Fumes', 'debuff', [['frail', 2]], 6),
      ]),
    E('kiln-golem', 'Kiln Golem', 1, 'normal', [52, 60], 'golem',
      ['#b0724a', '#54301a'], [
        M('slam', 'Kiln Slam', 'attack', [['dmg', 12]], 10),
        M('harden', 'Harden', 'defend', [['block', 10], ['thorns', 2]], 7),
        M('vent', 'Vent Steam', 'attack', [['dmg', 5, 2]], 7),
      ]),
    E('split-warden', 'The Split Warden', 1, 'elite', [68, 76], 'split',
      ['#c2a15c', '#5c4416'], [
        M('cleave', 'Cleave', 'attack', [['dmg', 14]], 10),
        M('guard', 'Twin Guard', 'defend', [['block', 14]], 7),
        M('fracture', 'Fracture', 'special', [['summon', 'margin-biter'],
          ['dmg', 6]], 6, { once: true }),
      ], { trait: 'Splits the difference: summons help at half health.' }),
    E('ember-mimic', 'Ember Mimic', 1, 'elite', [58, 66], 'mimic',
      ['#d4a03c', '#6e4a0e'], [
        M('snap', 'Snap Shut', 'attack', [['dmg', 11]], 11),
        M('gleam', 'Gleam', 'debuff', [['frail', 2], ['weak', 1]], 7),
        M('devour', 'Devour', 'attack', [['dmg', 7, 2]], 8),
      ], { trait: 'It was never a treasure chest.' }),
    E('terrace-warden', 'The Terrace Warden', 1, 'boss', [118, 128],
      'warden', ['#e0a458', '#6e3c12'], [
        M('bulwark', 'Raise the Terraces', 'defend',
          [['block', 20], ['artifact', 1]], 8, { opener: true }),
        M('judge', 'Judgment of Ash', 'attack', [['dmg', 16]], 11),
        M('quake', 'Terrace Quake', 'attack', [['dmg', 6, 3]], 8),
        M('brand', 'Brand the Trespasser', 'debuff',
          [['weak', 2], ['frail', 2]], 6),
      ], { trait: 'Armor puzzle: it armors first, then judges.' }),

    // ================= ACT 2 — THE FLOODED INDEX ==========================
    E('index-eel', 'Index Eel', 2, 'normal', [42, 50], 'eel',
      ['#4a9db8', '#1c4258'], [
        M('shock', 'Static Bite', 'attack', [['dmg', 9]], 11),
        M('coil', 'Coil', 'defend', [['block', 9], ['str', 1]], 7),
        M('lunge', 'Lunge', 'attack', [['dmg', 5, 2]], 8),
      ]),
    E('silt-wraith', 'Silt Wraith', 2, 'normal', [38, 44], 'wraith',
      ['#7a8fc2', '#2c3560'], [
        M('drown', 'Drowning Touch', 'debuff',
          [['status', 'status-silt', 1], ['dmg', 5]], 9),
        M('wail', 'Wail', 'debuff', [['weak', 2]], 7),
        M('claw', 'Silt Claws', 'attack', [['dmg', 10]], 10),
      ]),
    E('folio-crab', 'Folio Crab', 2, 'normal', [55, 63], 'crab',
      ['#5cb8a0', '#1e5040'], [
        M('snap', 'Page Snap', 'attack', [['dmg', 11]], 10),
        M('shell', 'Close the Folio', 'defend', [['block', 16]], 8),
        M('pinch', 'Pinch', 'attack', [['dmg', 4, 3]], 8),
      ]),
    E('drowned-librarian', 'Drowned Librarian', 2, 'normal', [44, 50],
      'librarian', ['#6a7fc9', '#2a3060'], [
        M('shush', 'Silence', 'debuff', [['frail', 2], ['weak', 1]], 8),
        M('tome', 'Hurl Tome', 'attack', [['dmg', 12]], 10),
        M('shelve', 'Reshelve', 'buff', [['str', 2], ['block', 8]], 6),
      ]),
    E('mirror-knight', 'Mirror Knight', 2, 'normal', [58, 66], 'knight',
      ['#b8c4d9', '#46536e'], [
        M('reflect', 'Reflect', 'defend', [['block', 12], ['thorns', 3]], 8),
        M('duel', 'Mirror Duel', 'attack', [['dmg', 13]], 11),
        M('shatter', 'Shatter', 'attack', [['dmg', 6, 2]], 8),
      ], { trait: 'Copies your last card type: attacks sharpen it.' }),
    E('tide-herald', 'Tide Herald', 2, 'normal', [48, 56], 'herald',
      ['#4ac2b8', '#17504a'], [
        M('charge', 'Gather the Wave', 'special', [['str', 2]], 6,
          { charge: 1 }),
        M('wave', 'Ninth Wave', 'attack', [['dmg', 22]], 4, { charged: true }),
        M('spray', 'Spray', 'attack', [['dmg', 8]], 11),
      ], { trait: 'Telegraphs a wave two turns ahead.' }),
    E('leviathan-spawn', 'Leviathan Spawn', 2, 'elite', [88, 98], 'spawn',
      ['#3a7fc2', '#14365e'], [
        M('crush', 'Crush', 'attack', [['dmg', 17]], 10),
        M('flood', 'Flood the Margins', 'debuff',
          [['status', 'status-silt', 2]], 7),
        M('thrash', 'Thrash', 'attack', [['dmg', 7, 3]], 8),
      ]),
    E('pale-cartographer', 'The Pale Cartographer', 2, 'elite', [80, 88],
      'pale', ['#d9d2c2', '#6e6450'], [
        M('redraw', 'Redraw You', 'debuff',
          [['weak', 2], ['status', 'curse-doubt', 1]], 8),
        M('compass', 'Compass Strike', 'attack', [['dmg', 15]], 11),
        M('erase', 'Erase', 'special', [['dmg', 10], ['heal', 12]], 6),
      ], { trait: 'Heals by erasing your progress.' }),
    E('index-leviathan', 'The Index Leviathan', 2, 'boss', [150, 162],
      'leviathan', ['#3a8fd9', '#123a63'], [
        M('flood', 'Flood the Index', 'debuff',
          [['status', 'status-silt', 2], ['dmg', 8]], 9, { opener: true }),
        M('devour', 'Devour the Chapter', 'attack', [['dmg', 20]], 11),
        M('undertow', 'Undertow', 'attack', [['dmg', 8, 3]], 8),
        M('surface', 'Surface', 'defend', [['block', 24], ['str', 2]], 6),
      ], { trait: 'Floods your hand with Silt.' }),

    // ================= ACT 3 — THE CROWNLESS OBSERVATORY ==================
    E('star-moth', 'Star Moth', 3, 'normal', [52, 60], 'moth',
      ['#c9a8e0', '#4a2c66'], [
        M('dust', 'Void Dust', 'debuff', [['frail', 2], ['venom', 3]], 9),
        M('flutter', 'Flutter Cut', 'attack', [['dmg', 6, 2]], 11),
        M('glow', 'Glow', 'buff', [['str', 2]], 6),
      ]),
    E('orrery-golem', 'Orrery Golem', 3, 'normal', [78, 88], 'orrery',
      ['#c9b458', '#5e4c16'], [
        M('orbit', 'Orbital Slam', 'attack', [['dmg', 16]], 10),
        M('align', 'Align', 'defend', [['block', 18], ['artifact', 1]], 7),
        M('eclipse', 'Eclipse', 'attack', [['dmg', 9, 2]], 8),
      ]),
    E('void-scribe', 'Void Scribe', 3, 'normal', [56, 64], 'scribe',
      ['#8a6ad9', '#33205e'], [
        M('write', 'Write Your Ending', 'debuff',
          [['status', 'curse-regret', 1]], 7),
        M('ink', 'Ink Lance', 'attack', [['dmg', 14]], 11),
        M('annotate', 'Annotate', 'buff', [['str', 3]], 6),
      ]),
    E('crownless-knight', 'Crownless Knight', 3, 'normal', [72, 82],
      'crownless', ['#a8b8d9', '#36445e'], [
        M('oath', 'Broken Oath', 'attack', [['dmg', 15]], 11),
        M('vigil', 'Vigil', 'defend', [['block', 14], ['regen', 4]], 7),
        M('behead', 'Behead the Map', 'attack', [['dmg', 8, 3]], 7),
      ]),
    E('lens-witch', 'Lens Witch', 3, 'normal', [60, 68], 'witch',
      ['#d96ab8', '#5e2050'], [
        M('focus', 'Focus the Lens', 'buff', [['str', 3]], 7),
        M('burn', 'Focused Burn', 'attack', [['dmg', 17]], 10),
        M('distort', 'Distort', 'debuff', [['weak', 3]], 7),
      ]),
    E('comet-serpent', 'Comet Serpent', 3, 'normal', [66, 74], 'serpent',
      ['#6ad9c9', '#205e54'], [
        M('streak', 'Streak', 'attack', [['dmg', 7, 3]], 10),
        M('tail', 'Comet Tail', 'debuff', [['venom', 5]], 8),
        M('coil', 'Coil Among Stars', 'defend', [['block', 15]], 7),
      ]),
    E('astronomer', 'The Last Astronomer', 3, 'elite', [104, 114],
      'astronomer', ['#b8a8e0', '#453366'], [
        M('predict', 'Predict', 'buff', [['str', 3], ['artifact', 1]], 7),
        M('meteor', 'Call Meteor', 'attack', [['dmg', 21]], 10),
        M('chart', 'Chart Your Death', 'debuff',
          [['weak', 2], ['frail', 2]], 7),
      ]),
    E('heart-guard', 'Heartguard Golem', 3, 'elite', [116, 128], 'heartguard',
      ['#d95a6a', '#5e1620'], [
        M('pulse', 'Pulse Slam', 'attack', [['dmg', 18]], 11),
        M('shield', 'Heart Shield', 'defend', [['block', 22]], 8),
        M('rage', 'Enrage', 'buff', [['str', 4]], 5, { belowHalf: true }),
      ], { trait: 'Enrages below half health.' }),
    E('atlas-heart', 'THE ATLAS HEART', 3, 'boss', [190, 205], 'heart',
      ['#e04a5e', '#5e0e1c'], [
        M('beat', 'Heartbeat', 'attack', [['dmg', 14, 2]], 10,
          { opener: true }),
        M('redraw', 'Redraw the World', 'debuff',
          [['status', 'status-silt', 1], ['weak', 2], ['frail', 2]], 8),
        M('summon', 'Margin Creatures', 'summon',
          [['summon', 'star-moth']], 6),
        M('crush', 'Cartographer’s End', 'attack', [['dmg', 26]], 9),
        M('mend', 'Mend the Atlas', 'heal', [['heal', 20], ['block', 16]], 5),
      ], { trait: 'Two phases. At half health it redraws its pattern.',
        phase2: true }),
  ];

  var BY_ID = {};
  ENEMIES.forEach(function (e) { BY_ID[e.id] = e; });

  // Encounter tables: groups of enemy ids per act and node kind. Group size
  // grows with floor so early fights teach and late fights test.
  var ENCOUNTERS = {
    1: {
      normal: [['ash-hound'], ['margin-biter', 'margin-biter'],
        ['terrace-shieldbearer'], ['coal-chanter', 'margin-biter'],
        ['slag-spitter', 'ash-hound'], ['kiln-golem'],
        ['terrace-shieldbearer', 'coal-chanter'],
        ['ash-hound', 'ash-hound'], ['slag-spitter', 'margin-biter',
          'margin-biter']],
      elite: [['split-warden'], ['ember-mimic']],
      boss: [['terrace-warden']],
    },
    2: {
      normal: [['index-eel'], ['silt-wraith', 'index-eel'],
        ['folio-crab'], ['drowned-librarian', 'silt-wraith'],
        ['mirror-knight'], ['tide-herald', 'index-eel'],
        ['folio-crab', 'drowned-librarian'], ['mirror-knight', 'silt-wraith']],
      elite: [['leviathan-spawn'], ['pale-cartographer']],
      boss: [['index-leviathan']],
    },
    3: {
      normal: [['star-moth', 'star-moth'], ['orrery-golem'],
        ['void-scribe', 'star-moth'], ['crownless-knight'],
        ['lens-witch', 'comet-serpent'], ['comet-serpent', 'void-scribe'],
        ['orrery-golem', 'lens-witch']],
      elite: [['astronomer'], ['heart-guard']],
      boss: [['atlas-heart']],
    },
  };

  var ACTS = [
    { n: 1, name: 'The Ashen Terraces', hue: '#e2703a',
      sky: ['#2a1408', '#57260f', '#8a451c'],
      intro: 'Terraced kilns climb a drowned empire’s first page.' },
    { n: 2, name: 'The Flooded Index', hue: '#3a9bc2',
      sky: ['#06121f', '#0e2c44', '#17506e'],
      intro: 'Every entry in the index is underwater. So are you.' },
    { n: 3, name: 'The Crownless Observatory', hue: '#b83a8e',
      sky: ['#14061f', '#2c0e44', '#4a175e'],
      intro: 'The atlas watches back from here.' },
  ];

  GA.enemies = {
    all: ENEMIES, byId: BY_ID, encounters: ENCOUNTERS, acts: ACTS,
    ofAct: function (act, kind) {
      return ENEMIES.filter(function (e) {
        return e.act === act && e.kind === kind;
      });
    },
  };
})();
