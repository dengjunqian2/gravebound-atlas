// Gravebound Atlas — seeded randomness.
// Every random decision in a run flows from named sub-streams derived from
// one seed code, so a seed always reproduces the same atlas: the same maps,
// the same encounters, the same reward offers, the same shop stock.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  // FNV-1a string hash -> uint32. Stable across browsers and reloads.
  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // mulberry32: small, fast, good-enough PRNG for game shuffling.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A named stream: rng('map-act1') is independent of rng('rewards') even
  // though both descend from the run seed, so adding a reward roll can never
  // reshuffle the map a player already planned around.
  function makeStreams(seedCode) {
    var base = hashString(String(seedCode));
    var cache = {};
    function stream(name) {
      if (!cache[name]) cache[name] = mulberry32(hashString(name + ':' + base));
      return cache[name];
    }
    return {
      seed: seedCode,
      stream: stream,
      next: function (name) { return stream(name)(); },
      int: function (name, lo, hi) { // inclusive both ends
        return lo + Math.floor(stream(name)() * (hi - lo + 1));
      },
      chance: function (name, p) { return stream(name)() < p; },
      pick: function (name, arr) {
        return arr[Math.floor(stream(name)() * arr.length)];
      },
      shuffle: function (name, arr) {
        var r = stream(name);
        var out = arr.slice();
        for (var i = out.length - 1; i > 0; i--) {
          var j = Math.floor(r() * (i + 1));
          var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
        }
        return out;
      },
      // Weighted choice over [{w: number, ...}] entries.
      weighted: function (name, entries) {
        var total = 0;
        for (var i = 0; i < entries.length; i++) total += entries[i].w;
        var roll = stream(name)() * total;
        for (var j = 0; j < entries.length; j++) {
          roll -= entries[j].w;
          if (roll <= 0) return entries[j];
        }
        return entries[entries.length - 1];
      },
    };
  }

  var SEED_WORDS_A = ['ASH', 'TIDE', 'THORN', 'GILT', 'DROWNED', 'HOLLOW',
    'VELVET', 'IRON', 'PALE', 'EMBER', 'SALT', 'WIDOW', 'CINDER', 'MOON'];
  var SEED_WORDS_B = ['ATLAS', 'INDEX', 'MARGIN', 'COMPASS', 'LANTERN',
    'TERRACE', 'OBSERVATORY', 'LEDGER', 'CARTOGRAPH', 'MERIDIAN', 'FOLIO'];

  function randomSeedCode(rand) {
    var r = rand || Math.random;
    var a = SEED_WORDS_A[Math.floor(r() * SEED_WORDS_A.length)];
    var b = SEED_WORDS_B[Math.floor(r() * SEED_WORDS_B.length)];
    var n = 100 + Math.floor(r() * 900);
    return a + '-' + b + '-' + n;
  }

  function dailySeedCode(date) {
    var d = date || new Date();
    var key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    var h = hashString('daily:' + key);
    return SEED_WORDS_A[h % SEED_WORDS_A.length] + '-' +
      SEED_WORDS_B[(h >> 5) % SEED_WORDS_B.length] + '-' + (100 + (h % 900));
  }

  function normalizeSeedCode(text) {
    var clean = String(text || '').toUpperCase().replace(/[^A-Z0-9-]/g, '')
      .replace(/-+/g, '-').replace(/^-|-$/g, '');
    return clean || randomSeedCode();
  }

  GA.rng = {
    hashString: hashString,
    mulberry32: mulberry32,
    makeStreams: makeStreams,
    randomSeedCode: randomSeedCode,
    dailySeedCode: dailySeedCode,
    normalizeSeedCode: normalizeSeedCode,
  };
})();
