// Gravebound Atlas — run state and meta-progression.
// A run is one cartographer's climb: character, health, gold, deck,
// relics, potions, act map position, depth, seed, and statistics.
// Meta state (achievements, discoveries, history, settings) persists in
// localStorage with a safe in-memory fallback for file:// or private mode.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  var storage = (function () {
    try {
      var k = '__ga_probe__';
      window.localStorage.setItem(k, '1');
      window.localStorage.removeItem(k);
      return window.localStorage;
    } catch (e) {
      var mem = {};
      return {
        getItem: function (k) { return mem[k] || null; },
        setItem: function (k, v) { mem[k] = String(v); },
        removeItem: function (k) { delete mem[k]; },
      };
    }
  })();

  function loadJSON(key, fallback) {
    try {
      var raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function saveJSON(key, value) {
    try { storage.setItem(key, JSON.stringify(value)); } catch (e) { /* full */ }
  }

  var META_KEY = 'gravebound-atlas-meta-v1';
  var RUN_KEY = 'gravebound-atlas-run-v1';

  function defaultMeta() {
    return {
      achievements: {}, discovered: {}, history: [],
      bestDepth: {}, wins: {}, runs: 0, totalWins: 0,
      fastestWinSec: null, mostDamageTurn: 0,
      settings: { theme: 'parchment', muted: false, music: 0.5, sfx: 0.8,
        shake: true, speed: 1, bigText: false, reducedMotion: false },
      unlockedDepth: 0,
    };
  }
  var meta = Object.assign(defaultMeta(), loadJSON(META_KEY, {}));
  meta.settings = Object.assign(defaultMeta().settings, meta.settings || {});

  function saveMeta() { saveJSON(META_KEY, meta); }

  function unlockAchievement(id) {
    if (meta.achievements[id]) return false;
    meta.achievements[id] = Date.now();
    saveMeta();
    return true;
  }
  function discoverCard(id) {
    if (!meta.discovered[id]) { meta.discovered[id] = true; saveMeta(); }
  }

  // ---- run creation ---------------------------------------------------------
  function newRun(charId, seedCode, depth) {
    var ch = GA.cards.characters.filter(function (c) {
      return c.id === charId;
    })[0];
    var streams = GA.rng.makeStreams(seedCode);
    var deck = ch.deck.map(function (id) {
      return GA.cards.instantiate(id, false);
    });
    var run = {
      charId: charId, seed: seedCode, depth: depth || 0,
      hp: ch.hp, maxHp: ch.hp,
      gold: depth >= 2 ? 75 : 100,
      deck: deck, relics: [ch.relic], potions: [],
      act: 1, floor: 0, nodeId: null, visited: [],
      map: null, rareChance: 3, removalCost: 75,
      startedAt: Date.now(), phoenixUsed: false,
      stats: {
        floors: 0, slain: 0, elites: 0, cardsTaken: 0, cardsRemoved: 0,
        cardsUpgraded: 0, goldEarned: 0, goldSpent: 0, damageDealt: 0,
        damageTaken: 0, turns: 0, potionsUsed: 0, eventsSeen: 0,
        maxDamageTurn: 0, bosses: 0,
      },
      streams: streams,
      screen: 'map', combat: null, pendingReward: null,
      shopStock: null, eventState: null,
    };
    if (depth >= 7) run.deck.push(GA.cards.instantiate('curse-injury'));
    run.map = GA.map.generateMap(streams, 1);
    ch.deck.forEach(discoverCard);
    return run;
  }

  function hasRelic(run, id) { return run.relics.indexOf(id) >= 0; }

  function gainGold(run, n) {
    run.gold = Math.max(0, run.gold + n);
    if (n > 0) run.stats.goldEarned += n;
    else run.stats.goldSpent += -n;
  }
  function heal(run, n) {
    var before = run.hp;
    run.hp = Math.min(run.maxHp, run.hp + n);
    return run.hp - before;
  }
  function addRelic(run, id) {
    if (hasRelic(run, id)) return false;
    run.relics.push(id);
    if (id === 'glass-heart') { run.maxHp += 12; run.hp += 12; }
    if (id === 'crown-of-pages') {
      run.deck.push(GA.cards.instantiate('curse-injury'));
    }
    return true;
  }
  function addPotion(run, id) {
    if (run.potions.length >= 3) return false;
    run.potions.push(id);
    return true;
  }
  function randomRelic(run, tiers) {
    var pool = GA.relics.all.filter(function (r) {
      return tiers.indexOf(r.tier) >= 0 && !hasRelic(run, r.id);
    });
    if (!pool.length) return null;
    return run.streams.pick('rewards', pool).id;
  }
  function randomPotion(run) {
    return run.streams.pick('rewards', GA.potions.all).id;
  }

  // Card reward offers with a visible rare-chance pity counter: the chance
  // rises on common rewards and resets when a rare appears.
  function rollCardRewards(run, count, forceRarity) {
    var offers = [];
    var seen = {};
    var guard = 0;
    while (offers.length < count && guard++ < 200) {
      var rarity = forceRarity;
      if (!rarity) {
        var roll = run.streams.int('rewards', 1, 100);
        var rareAt = run.depth >= 9 ? Math.max(1, run.rareChance - 2)
          : run.rareChance;
        if (roll <= rareAt) rarity = 'rare';
        else if (roll <= rareAt + 37) rarity = 'uncommon';
        else rarity = 'common';
      }
      var pool = GA.cards.rewardPool(run.charId, rarity);
      if (!pool.length) pool = GA.cards.rewardPool(run.charId, 'common');
      var card = run.streams.pick('rewards', pool);
      if (seen[card.id]) continue;
      seen[card.id] = true;
      offers.push(card.id);
      discoverCard(card.id);
      if (rarity === 'rare') run.rareChance = 3;
      else if (rarity === 'common') {
        run.rareChance = Math.min(40, run.rareChance + 1);
      }
    }
    return offers;
  }

  // ---- save / continue --------------------------------------------------------
  // Streams and combat are not serializable; a saved run resumes at the map
  // with streams rebuilt from the seed (deterministic from that point in
  // spirit — map position, deck, relics and stats are exact).
  function saveRun(run) {
    if (!run) { storage.removeItem(RUN_KEY); return; }
    var data = {
      charId: run.charId, seed: run.seed, depth: run.depth,
      hp: run.hp, maxHp: run.maxHp, gold: run.gold,
      deck: run.deck.map(function (c) { return { id: c.id, up: c.up }; }),
      relics: run.relics, potions: run.potions,
      act: run.act, floor: run.floor, nodeId: run.nodeId,
      visited: run.visited, rareChance: run.rareChance,
      removalCost: run.removalCost, stats: run.stats,
      phoenixUsed: run.phoenixUsed, startedAt: run.startedAt,
      map: serializeMap(run.map),
    };
    saveJSON(RUN_KEY, data);
  }
  function serializeMap(map) {
    if (!map) return null;
    var nodes = {};
    Object.keys(map.nodes).forEach(function (id) {
      var n = map.nodes[id];
      nodes[id] = { id: n.id, floor: n.floor, col: n.col, type: n.type,
        next: n.next, visited: n.visited };
    });
    return { act: map.act, nodes: nodes, floors: map.floors,
      bossId: map.bossId };
  }
  function loadRun() {
    var data = loadJSON(RUN_KEY, null);
    if (!data) return null;
    var run = newRun(data.charId, data.seed, data.depth);
    run.hp = data.hp; run.maxHp = data.maxHp; run.gold = data.gold;
    run.deck = data.deck.map(function (c) {
      return GA.cards.instantiate(c.id, c.up);
    });
    run.relics = data.relics; run.potions = data.potions;
    run.act = data.act; run.floor = data.floor; run.nodeId = data.nodeId;
    run.visited = data.visited || [];
    run.rareChance = data.rareChance; run.removalCost = data.removalCost;
    run.stats = data.stats; run.phoenixUsed = data.phoenixUsed;
    run.startedAt = data.startedAt;
    if (data.map) run.map = data.map;
    run.screen = 'map';
    return run;
  }
  function hasSavedRun() { return !!loadJSON(RUN_KEY, null); }
  function clearSavedRun() { storage.removeItem(RUN_KEY); }

  function recordHistory(run, victory, score) {
    meta.runs += 1;
    if (victory) {
      meta.totalWins += 1;
      meta.wins[run.charId] = (meta.wins[run.charId] || 0) + 1;
      var sec = Math.round((Date.now() - run.startedAt) / 1000);
      if (!meta.fastestWinSec || sec < meta.fastestWinSec) {
        meta.fastestWinSec = sec;
      }
      if (run.depth >= meta.unlockedDepth && meta.unlockedDepth < 10) {
        meta.unlockedDepth = run.depth + 1;
      }
    }
    meta.bestDepth[run.charId] = Math.max(
      meta.bestDepth[run.charId] || 0, victory ? run.depth : -1);
    meta.mostDamageTurn = Math.max(meta.mostDamageTurn,
      run.stats.maxDamageTurn || 0);
    meta.history.unshift({
      seed: run.seed, charId: run.charId, depth: run.depth,
      victory: victory, floor: run.stats.floors, score: score,
      at: Date.now(),
    });
    meta.history = meta.history.slice(0, 30);
    saveMeta();
  }

  function scoreRun(run, victory) {
    var s = run.stats;
    var lines = [
      ['Floors climbed', s.floors * 10],
      ['Enemies slain', s.slain * 15],
      ['Elites defeated', s.elites * 50],
      ['Bosses defeated', s.bosses * 150],
      ['Relics held', run.relics.length * 25],
      ['Gold held', Math.floor(run.gold / 5)],
      ['Depth bonus', run.depth * 40],
      [victory ? 'The Atlas Heart, redrawn' : 'The atlas keeps you',
        victory ? 500 : 0],
    ];
    var total = lines.reduce(function (a, l) { return a + l[1]; }, 0);
    return { lines: lines, total: total };
  }

  GA.state = {
    meta: meta, saveMeta: saveMeta,
    unlockAchievement: unlockAchievement, discoverCard: discoverCard,
    newRun: newRun, hasRelic: hasRelic, gainGold: gainGold, heal: heal,
    addRelic: addRelic, addPotion: addPotion,
    randomRelic: randomRelic, randomPotion: randomPotion,
    rollCardRewards: rollCardRewards,
    saveRun: saveRun, loadRun: loadRun, hasSavedRun: hasSavedRun,
    clearSavedRun: clearSavedRun, recordHistory: recordHistory,
    scoreRun: scoreRun,
  };
})();
