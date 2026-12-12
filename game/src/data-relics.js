// Gravebound Atlas — relics, potions, events, achievements, depth levels.
// Relics are rules, not stats: each hooks a named moment (combat start,
// turn start, kill, shop, reward...) that state/combat check by id.
// Events state their mechanical consequence before you choose — no hidden
// gotchas except the one clearly-labeled gamble shrine.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  function R(id, name, tier, icon, text) {
    return { id: id, name: name, tier: tier, icon: icon, text: text };
  }

  var RELICS = [
    // Starting relics (one per cartographer)
    R('cinder-aegis', 'Cinder Aegis', 'starter', 'shield',
      'Sera: start each combat with 6 Block.'),
    R('moonlit-abacus', 'Moonlit Abacus', 'starter', 'abacus',
      'Ilya: draw 2 extra cards on turn 1.'),
    R('duelist-rosary', 'Duelist’s Rosary', 'starter', 'rosary',
      'Voss: your first attack each combat strikes twice for half.'),
    // Common
    R('brass-compass', 'Brass Compass', 'common', 'compass',
      'Start each combat with 1 extra Energy on turn 1.'),
    R('wax-seal', 'Wax Seal', 'common', 'seal',
      'Start each combat with 1 Artifact.'),
    R('field-flask', 'Field Flask', 'common', 'flask',
      'Heal 4 HP after each battle.'),
    R('golden-ink', 'Golden Inkwell', 'common', 'ink',
      'Gain 25% more Gold from battles.'),
    R('torn-glove', 'Torn Glove', 'common', 'glove',
      'Start each combat with 2 Strength.'),
    R('lead-boots', 'Lead Boots', 'common', 'boot',
      'Start each combat with 2 Dexterity.'),
    R('paper-crane', 'Paper Crane', 'common', 'crane',
      'Card removal at shops costs half.'),
    R('sailors-knot', 'Sailor’s Knot', 'common', 'knot',
      'Potions drop twice as often after battles.'),
    // Uncommon
    R('ember-lantern', 'Ember Lantern', 'uncommon', 'lantern',
      'At the start of your turn, gain 3 Block.'),
    R('tide-ledger', 'Tide Ledger', 'uncommon', 'ledger',
      'Draw 1 extra card on turn 1 of each combat.'),
    R('thorn-crown', 'Thorn Crown', 'uncommon', 'crown',
      'Start each combat with 4 Thorns.'),
    R('merchants-scale', 'Merchant’s Scale', 'uncommon', 'scale',
      'Shop prices are 20% lower.'),
    R('glass-heart', 'Glass Heart', 'uncommon', 'heart',
      'Gain 12 Max HP. Heal 12 HP.'),
    R('venom-vial', 'Venom Vial', 'uncommon', 'vial',
      'Start each combat: apply 4 Venom to ALL enemies.'),
    R('iron-bookmark', 'Iron Bookmark', 'uncommon', 'bookmark',
      'Your Block is not removed at the start of your second turn.'),
    // Rare
    R('phoenix-quill', 'Phoenix Quill', 'rare', 'quill',
      'The first time you would die each run, survive at 10 HP.'),
    R('atlas-shard', 'Atlas Shard', 'rare', 'shard',
      'Elites grant an extra relic choice. Bosses heal you fully.'),
    R('drowned-bell', 'Drowned Bell', 'rare', 'bell',
      'At the start of your turn, deal 4 damage to ALL enemies.'),
    R('widows-veil', 'Widow’s Veil', 'rare', 'veil',
      'Start each combat with 1 Intangible.'),
    R('kings-margin', 'The King’s Margin', 'rare', 'margin',
      'Card rewards offer 4 choices instead of 3.'),
    // Boss relics: a fourth energy, at a price
    R('cracked-hourglass', 'Cracked Hourglass', 'boss', 'hourglass',
      'Gain 1 Energy each turn. You can no longer rest to heal.'),
    R('heart-of-ink', 'Heart of Ink', 'boss', 'inkheart',
      'Gain 1 Energy each turn. Card rewards offer 1 fewer choice.'),
    R('crown-of-pages', 'Crown of Pages', 'boss', 'pagecrown',
      'Gain 1 Energy each turn. Gain a Curse: Torn Page.'),
  ];

  function P(id, name, icon, text, fx) {
    return { id: id, name: name, icon: icon, text: text, fx: fx };
  }
  var POTIONS = [
    P('p-heal', 'Restoration Draught', 'flask-red', 'Heal 20 HP.',
      [['heal', 20]]),
    P('p-block', 'Stonewall Phial', 'flask-blue', 'Gain 14 Block.',
      [['block', 14]]),
    P('p-str', 'Ember Tonic', 'flask-orange', 'Gain 2 Strength.',
      [['str', 2]]),
    P('p-dex', 'Quicksilver', 'flask-teal', 'Gain 2 Dexterity.',
      [['dex', 2]]),
    P('p-energy', 'Liquid Lightning', 'flask-yellow', 'Gain 2 Energy.',
      [['energy', 2]]),
    P('p-draw', 'Oracle’s Sip', 'flask-violet', 'Draw 3 cards.',
      [['draw', 3]]),
    P('p-bomb', 'Margin Bomb Phial', 'flask-black',
      'Deal 14 damage to ALL enemies.', [['all', 14]]),
    P('p-venom', 'Silt Venom Phial', 'flask-green',
      'Apply 8 Venom to an enemy.', [['venom', 8]]),
    P('p-intangible', 'Ghost Ink', 'flask-pale', 'Gain 1 Intangible.',
      [['intangible', 1]]),
    P('p-artifact', 'Sealing Wax', 'flask-gold', 'Gain 2 Artifact.',
      [['artifact', 2]]),
    P('p-copy', 'Echo Draught', 'flask-pink',
      'Copy a random card in your hand.', [['copy']]),
    P('p-gamble', 'The Gambler’s Phial', 'flask-rainbow',
      'A random strong effect. Fortune favors the thirsty.',
      [['gamble']]),
  ];

  // Event choices carry an outcome descriptor the screens resolve:
  // {label, detail, fx: [[op, n]...]} with ops gold/heal/hurt/maxHp/relic/
  // potion/curse/card/remove/upgrade/fightElite/nothing/gamble.
  function EV(id, title, acts, art, text, choices) {
    return { id: id, title: title, acts: acts, art: art, text: text,
      choices: choices };
  }
  function CH(label, detail, fx) {
    return { label: label, detail: detail, fx: fx };
  }
  var EVENTS = [
    EV('ev-shrine', 'The Gamble Shrine', [1, 2, 3], 'shrine',
      'A shrine of folded coins. The inscription is honest, at least: ' +
      '“We take. We sometimes give.” This is the one gamble in the atlas.',
      [CH('Offer 50 Gold', '50% relic, 50% nothing. Clearly a gamble.',
          [['gambleShrine']]),
       CH('Walk away', 'Nothing happens.', [['nothing']])]),
    EV('ev-cartographer', 'A Dead Cartographer', [1, 2], 'corpse',
      'His atlas is open to a page that has not happened yet. His pack ' +
      'still holds supplies — and his last, careful notes.',
      [CH('Take his supplies', 'Gain a random relic. Gain a Curse: Regret.',
          [['relic'], ['curse', 'curse-regret']]),
       CH('Study his notes', 'Upgrade a random card. Heal 6 HP.',
          [['upgradeRandom'], ['heal', 6]]),
       CH('Bury him', 'Lose 30 Gold. Gain 8 Max HP.',
          [['gold', -30], ['maxHp', 8]])]),
    EV('ev-fountain', 'The Ink Fountain', [1, 2, 3], 'fountain',
      'Black water, perfectly still, reflecting a sky that is not above ' +
      'you. Drinking from it redraws something.',
      [CH('Drink deep', 'Remove a card from your deck.',
          [['removeCard']]),
       CH('Wash your wounds', 'Heal 25% of Max HP.', [['healPct', 25]]),
       CH('Bottle it', 'Gain a random potion.', [['potion']])]),
    EV('ev-duel', 'A Duel of Margins', [1, 2], 'duel',
      'A margin-creature bows with a duelist’s courtesy. It wants a fair ' +
      'fight, and it is carrying a page you want.',
      [CH('Accept the duel', 'Fight an elite. Victory grants a rare card.',
          [['fightEliteRare']]),
       CH('Decline politely', 'Gain 40 Gold for your courtesy.',
          [['gold', 40]])]),
    EV('ev-altar', 'Altar of the Terrace', [1], 'altar',
      'Coals that never cooled. The altar trades in the oldest currency.',
      [CH('Offer blood', 'Lose 8 HP. Gain a random relic.',
          [['hurt', 8], ['relic']]),
       CH('Offer gold', 'Lose 75 Gold. Upgrade a card.',
          [['gold', -75], ['upgradeCard']]),
       CH('Leave', 'Nothing happens.', [['nothing']])]),
    EV('ev-library', 'The Drowned Library', [2], 'library',
      'Shelves below black water. The books whisper their first lines ' +
      'through the surface.',
      [CH('Dive for a rare page', 'Lose 6 HP. Gain a rare card.',
          [['hurt', 6], ['rareCard']]),
       CH('Read the dry shelf', 'Gain a colorless card.', [['colorlessCard']]),
       CH('Take the librarian’s key', 'Gain 60 Gold. Gain a Curse: Doubt.',
          [['gold', 60], ['curse', 'curse-doubt']])]),
    EV('ev-observatory', 'The Broken Orrery', [3], 'orrery',
      'Planets hang where they fell. One brass arm still turns, patient ' +
      'as a heartbeat.',
      [CH('Restart the orrery', 'Gain a random relic. Lose 5 Max HP.',
          [['relic'], ['maxHp', -5]]),
       CH('Take a planet', 'Gain 90 Gold.', [['gold', 90]]),
       CH('Watch it turn', 'Heal 12 HP. Upgrade a random card.',
          [['heal', 12], ['upgradeRandom']])]),
    EV('ev-merchant', 'The Margin Merchant', [1, 2, 3], 'merchant',
      '“Pages for pages,” she says, from a stall that was not there a ' +
      'moment ago. “Fair is fair.”',
      [CH('Trade a card', 'Remove a card, gain a random card of your class.',
          [['tradeCard']]),
       CH('Buy her secret', 'Lose 60 Gold. Gain a random potion and 8 Max HP.',
          [['gold', -60], ['potion'], ['maxHp', 8]]),
       CH('Leave', 'Nothing happens.', [['nothing']])]),
    EV('ev-well', 'The Wishing Well', [1, 2], 'well',
      'Coins from a drowned empire glitter below. The well is deep, and ' +
      'something down there is counting.',
      [CH('Throw 30 Gold', 'Gain a random relic.',
          [['gold', -30], ['relic']]),
       CH('Climb down', 'Lose 7 HP. Gain 110 Gold.',
          [['hurt', 7], ['gold', 110]]),
       CH('Leave', 'Nothing happens.', [['nothing']])]),
    EV('ev-garden', 'Garden of Thorns', [2, 3], 'garden',
      'Roses the color of old ink. Their thorns remember every hand.',
      [CH('Pick a black rose', 'Lose 5 HP. Gain a random relic.',
          [['hurt', 5], ['relic']]),
       CH('Rest among them', 'Heal 18 HP. Gain a Curse: Torn Page.',
          [['heal', 18], ['curse', 'curse-injury']]),
       CH('Burn a path', 'Upgrade a random card.', [['upgradeRandom']])]),
    EV('ev-mirror', 'The Mirror Pool', [2, 3], 'mirror',
      'Your reflection is a half-second slow, and smiling differently.',
      [CH('Step through', 'Duplicate a random card in your deck.',
          [['duplicateCard']]),
       CH('Shatter it', 'Gain 70 Gold. Lose 4 HP.',
          [['gold', 70], ['hurt', 4]]),
       CH('Look away', 'Nothing happens.', [['nothing']])]),
    EV('ev-choir', 'Choir of the Flooded Index', [2], 'choir',
      'Voices from under the water, harmonizing on your name.',
      [CH('Sing along', 'Gain 10 Max HP. Gain a Curse: Draining Hex.',
          [['maxHp', 10], ['curse', 'curse-hex']]),
       CH('Cover your ears', 'Heal 10 HP.', [['heal', 10]])]),
    EV('ev-forge', 'The Abandoned Forge', [1, 3], 'forge',
      'The anvil is warm. Tools laid out as if the smith stepped away ' +
      'for one minute, a century ago.',
      [CH('Smith your deck', 'Upgrade a card.', [['upgradeCard']]),
       CH('Melt a page down', 'Remove a card. Gain 45 Gold.',
          [['removeCard'], ['gold', 45]])]),
    EV('ev-stars', 'Falling Star', [3], 'star',
      'It fell without burning, and it is still warm, and it hums a ' +
      'note your teeth can hear.',
      [CH('Carry it', 'Gain a rare card. Lose 6 HP.',
          [['rareCard'], ['hurt', 6]]),
       CH('Sell the story', 'Gain 85 Gold.', [['gold', 85]])]),
    EV('ev-toll', 'The Toll Bridge', [1, 2, 3], 'bridge',
      'A bridge of bound pages. The toll-keeper has no face, only a ' +
      'hand, held out.',
      [CH('Pay 40 Gold', 'Cross safely. Heal 8 HP.',
          [['gold', -40], ['heal', 8]]),
       CH('Pay in pages', 'Remove a card from your deck.',
          [['removeCard']]),
       CH('Force the crossing', 'Fight an elite.', [['fightElite']])]),
    EV('ev-nursery', 'Margin Nursery', [1, 2], 'nursery',
      'Small creatures sleep in the margins, dreaming in footnotes. ' +
      'One has imprinted on your shadow.',
      [CH('Adopt the shadow', 'Gain a random relic. Lose 5 Max HP.',
          [['relic'], ['maxHp', -5]]),
       CH('Tiptoe past', 'Gain 35 Gold.', [['gold', 35]])]),
    EV('ev-clock', 'The Drowned Clock', [2, 3], 'clock',
      'It ticks underwater, once per year, and the year is almost up.',
      [CH('Wind it', 'Upgrade two random cards. Gain a Curse: Regret.',
          [['upgradeRandom'], ['upgradeRandom'], ['curse', 'curse-regret']]),
       CH('Stop it', 'Gain 12 Max HP.', [['maxHp', 12]])]),
    EV('ev-heart-door', 'A Door Shaped Like a Heart', [3], 'heartdoor',
      'It beats. Behind it, something is being redrawn. You are not ' +
      'ready, and it knows, and it is patient.',
      [CH('Knock', 'Heal to full. Gain a Curse: Draining Hex.',
          [['healFull'], ['curse', 'curse-hex']]),
       CH('Listen', 'Gain a rare card.', [['rareCard']]),
       CH('Walk on', 'Nothing happens.', [['nothing']])]),
  ];

  var ACHIEVEMENTS = [
    ['first-blood', 'First Blood', 'Win your first battle.'],
    ['elite-hunter', 'Elite Hunter', 'Defeat an elite.'],
    ['act-one', 'Terrace Climber', 'Defeat the Terrace Warden.'],
    ['act-two', 'Index Diver', 'Defeat the Index Leviathan.'],
    ['heartbreaker', 'Heartbreaker', 'Defeat the Atlas Heart.'],
    ['win-sera', 'Warden’s Victory', 'Win a run as Sera.'],
    ['win-ilya', 'Oracle’s Victory', 'Win a run as Ilya.'],
    ['win-voss', 'Duelist’s Victory', 'Win a run as Voss.'],
    ['depth-5', 'Into the Deep', 'Win at Depth 5 or higher.'],
    ['depth-10', 'The Bottom Margin', 'Win at Depth 10.'],
    ['big-turn', 'A Hundred Ink', 'Deal 100 damage in one turn.'],
    ['one-hp', 'By a Thread', 'Win a battle at 1 HP.'],
    ['relic-hoard', 'Dead Mapmakers’ Heir', 'Hold 10 relics at once.'],
    ['thin-deck', 'Editor', 'Remove 5 cards in one run.'],
    ['flawless-boss', 'Untouched', 'Defeat a boss taking no damage.'],
    ['rich', 'Golden Index', 'Hold 500 Gold at once.'],
    ['collector', 'Compendium Keeper', 'Discover 60 cards.'],
    ['full-atlas', 'The Full Atlas', 'Discover every card.'],
    ['ember-master', 'Ember Master', 'Detonate 10 Ember in one turn.'],
    ['flow-state', 'Flow State', 'Trigger Flow 5 times in one combat.'],
    ['thorn-royal', 'Thorn Royalty', 'Hold 15 Thorn at once.'],
    ['speedrun', 'Swift Cartographer', 'Win a run in under 25 minutes.'],
    ['cursed', 'Curse Bearer', 'Win a run carrying 3 curses.'],
    ['daily', 'Daily Cartographer', 'Finish a daily-seed run.'],
  ].map(function (a) { return { id: a[0], name: a[1], text: a[2] }; });

  // Depth (ascension) 0-10: cumulative modifiers.
  var DEPTHS = [
    'Depth 0 — The atlas as written.',
    'Depth 1 — Elites have +10% HP.',
    'Depth 2 — Start with 25 less Gold.',
    'Depth 3 — Enemies deal +1 damage.',
    'Depth 4 — Rest sites heal 25% instead of 30%.',
    'Depth 5 — Bosses have +12% HP.',
    'Depth 6 — Shops charge 15% more.',
    'Depth 7 — Start with a Curse: Torn Page.',
    'Depth 8 — Elites deal +2 damage.',
    'Depth 9 — Card rewards offer one fewer rare chance.',
    'Depth 10 — The Atlas Heart redraws twice.',
  ];

  var GLOSSARY = [
    ['Energy', 'Spent to play cards. Refills each turn; unspent Energy is lost.'],
    ['Block', 'Absorbs damage before HP. Removed at the start of your turn.'],
    ['Strength', 'Attacks deal that much more damage, per hit.'],
    ['Dexterity', 'Skills grant that much more Block.'],
    ['Weak', 'Attacks deal 25% less damage. Decreases each turn.'],
    ['Frail', 'Block gained is reduced by 25%. Decreases each turn.'],
    ['Exposed', 'Takes 50% more attack damage. Decreases each turn.'],
    ['Venom', 'Loses that much HP at turn start, then decreases by 1.'],
    ['Bleed', 'Loses HP when it attacks, then decreases.'],
    ['Thorns', 'Attackers take that much damage per hit.'],
    ['Regen', 'Heals at turn end, then decreases.'],
    ['Intangible', 'All damage taken is reduced to 1.'],
    ['Artifact', 'Negates the next debuff applied.'],
    ['Ember', 'Sera’s mark. Block skills detonate it for damage + Block.'],
    ['Flow', 'Ilya’s rhythm. Discarding builds it; at 3, draw + Energy.'],
    ['Thorn', 'Voss’s counters. Finishers spend them for power.'],
    ['Retain', 'Stays in hand at end of turn instead of discarding.'],
    ['Exhaust', 'Removed from combat after being played.'],
    ['Ethereal', 'Exhausts if still in hand at end of turn.'],
    ['Innate', 'Always in your opening hand.'],
    ['Intent', 'What an enemy will do next turn — icon and exact numbers.'],
  ];

  var RELIC_BY_ID = {}, POTION_BY_ID = {}, EVENT_BY_ID = {};
  RELICS.forEach(function (r) { RELIC_BY_ID[r.id] = r; });
  POTIONS.forEach(function (p) { POTION_BY_ID[p.id] = p; });
  EVENTS.forEach(function (e) { EVENT_BY_ID[e.id] = e; });

  GA.relics = { all: RELICS, byId: RELIC_BY_ID };
  GA.potions = { all: POTIONS, byId: POTION_BY_ID };
  GA.events = { all: EVENTS, byId: EVENT_BY_ID };
  GA.achievements = ACHIEVEMENTS;
  GA.depths = DEPTHS;
  GA.glossary = GLOSSARY;
})();
