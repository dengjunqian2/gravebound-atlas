// Gravebound Atlas — every screen that is not a battle.
// Title over the living atlas, character select, the branching room map,
// rewards, shop, rest, events, treasure, run summary, compendium,
// achievements, statistics, settings and how-to-play. Each screen is a
// pure HTML string; main.js owns navigation and event wiring.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});
  var esc = GA.art.esc;

  function characterById(id) {
    return GA.cards.characters.filter(function (c) { return c.id === id; })[0];
  }

  // ---- title -----------------------------------------------------------------
  function titleHTML(hasSave) {
    var heroes = GA.cards.characters.map(function (ch) {
      return '<div class="title-hero">' +
        GA.art.heroSVG(ch.id, ch.color, ch.color2) +
        '<span>' + ch.name + '</span></div>';
    }).join('');
    return '<section class="screen title-screen">' +
      '<div class="title-bg"></div><div class="contours"></div>' +
      '<div class="title-route"></div>' +
      '<div class="title-inner">' +
      '<div class="title-compass">' + GA.art.compassSVG(92) + '</div>' +
      '<h1 class="game-title">GRAVEBOUND<br>ATLAS</h1>' +
      '<p class="title-sub">A drowned empire, folded into a living atlas. ' +
      'Three exiled cartographers. Eighty-four pages to tear out and ' +
      'rebuild. One Heart that redraws whoever reaches it.</p>' +
      '<div class="title-heroes">' + heroes + '</div>' +
      '<nav class="title-menu">' +
      '<button class="menu-btn primary" data-action="new-run">New Run</button>' +
      (hasSave ? '<button class="menu-btn" data-action="continue">' +
        'Continue Run</button>' : '') +
      '<button class="menu-btn" data-action="daily">Daily Seed · ' +
      GA.rng.dailySeedCode() + '</button>' +
      '<button class="menu-btn" data-action="compendium">Compendium</button>' +
      '<button class="menu-btn" data-action="achievements">Achievements</button>' +
      '<button class="menu-btn" data-action="stats">Statistics</button>' +
      '<button class="menu-btn" data-action="help">How to Play</button>' +
      '<button class="menu-btn" data-action="settings">Settings</button>' +
      '</nav>' +
      '<p class="title-foot">3 cartographers · 84 cards · 27 margin-' +
      'creatures · 26 relics · 12 potions · 18 events · 3 acts · ' +
      'Depth 0–10 · seeded runs</p>' +
      '</div></section>';
  }

  // ---- character select ---------------------------------------------------------
  function selectHTML(sel) {
    var cards = GA.cards.characters.map(function (ch) {
      var relic = GA.relics.byId[ch.relic];
      var deckList = {};
      ch.deck.forEach(function (id) {
        deckList[id] = (deckList[id] || 0) + 1;
      });
      var deckText = Object.keys(deckList).map(function (id) {
        return deckList[id] + '× ' + GA.cards.byId[id].name;
      }).join(' · ');
      var best = GA.state.meta.bestDepth[ch.id];
      return '<button class="char-card' +
        (sel.charId === ch.id ? ' chosen' : '') +
        '" data-action="pick-char" data-char="' + ch.id +
        '" style="--char:' + ch.color + '">' +
        '<div class="char-art">' +
        GA.art.heroSVG(ch.id, ch.color, ch.color2) + '</div>' +
        '<h2>' + ch.name + '</h2><div class="char-title">' + ch.title +
        '</div>' +
        '<div class="char-hp">' + GA.art.iconSVG('hp') + ch.hp + ' HP' +
        (best !== undefined && best >= 0
          ? ' · best Depth ' + best : '') + '</div>' +
        '<p class="char-blurb">' + esc(ch.blurb) + '</p>' +
        '<p class="char-mechanic">' + esc(ch.mechanic) + '</p>' +
        '<div class="char-relic">' + GA.art.relicSVG(relic) +
        '<span><b>' + esc(relic.name) + '</b><small>' + esc(relic.text) +
        '</small></span></div>' +
        '<div class="char-deck">Starting deck: ' + esc(deckText) + '</div>' +
        '</button>';
    }).join('');
    var depthOptions = '';
    for (var d = 0; d <= 10; d++) {
      var locked = d > GA.state.meta.unlockedDepth;
      depthOptions += '<option value="' + d + '"' +
        (sel.depth === d ? ' selected' : '') + (locked ? ' disabled' : '') +
        '>' + GA.depths[d] + (locked ? ' (locked)' : '') + '</option>';
    }
    return '<section class="screen select-screen">' +
      '<div class="contours"></div>' +
      '<h1 class="screen-title">Choose Your Cartographer</h1>' +
      '<div class="char-row">' + cards + '</div>' +
      '<div class="select-controls">' +
      '<label class="seed-label">Seed code ' +
      '<input id="seed-input" value="' + esc(sel.seed) +
      '" maxlength="24" spellcheck="false"></label>' +
      '<button class="menu-btn small" data-action="random-seed">Random</button>' +
      '<label class="depth-label">Depth <select id="depth-select">' +
      depthOptions + '</select></label>' +
      '<button class="menu-btn primary big" data-action="begin">' +
      'Begin the Climb</button>' +
      '<button class="menu-btn small" data-action="title">Back</button>' +
      '</div></section>';
  }

  // ---- map ----------------------------------------------------------------------
  var NODE_META = {
    battle: ['battle', 'Battle'], elite: ['elite', 'Elite'],
    event: ['event', 'Event'], rest: ['rest', 'Rest Site'],
    shop: ['shop', 'Shop'], treasure: ['treasure', 'Treasure'],
    boss: ['boss', 'BOSS'],
  };
  function mapHTML(run) {
    var map = run.map;
    var act = GA.enemies.acts[run.act - 1];
    var reachable = GA.map.reachable(map, run.nodeId);
    function pos(node) {
      var x = 10 + node.col * 20;
      var y = 95.5 - (node.floor / GA.map.FLOORS) * 81;
      return { x: x, y: y };
    }
    var edges = '';
    Object.keys(map.nodes).forEach(function (id) {
      var node = map.nodes[id];
      var a = pos(node);
      node.next.forEach(function (nid) {
        var b = pos(map.nodes[nid]);
        var taken = node.visited && map.nodes[nid].visited;
        var open = reachable.indexOf(nid) >= 0 && run.nodeId === id;
        edges += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x +
          '" y2="' + b.y + '" class="map-edge' + (taken ? ' taken' : '') +
          (open ? ' open' : '') + '"/>';
      });
    });
    var nodes = Object.keys(map.nodes).map(function (id) {
      var node = map.nodes[id];
      var p = pos(node);
      var meta = NODE_META[node.type];
      var isCurrent = run.nodeId === id;
      var isReachable = reachable.indexOf(id) >= 0;
      return '<button class="map-node node-' + node.type +
        (node.visited ? ' visited' : '') +
        (isCurrent ? ' current' : '') +
        (isReachable ? ' reachable' : '') +
        '" style="left:' + p.x + '%;top:' + p.y + '%" ' +
        (isReachable ? 'data-action="travel" data-node="' + id + '"'
          : 'disabled') +
        ' title="' + meta[1] + ' — floor ' + (node.floor + 1) + '">' +
        GA.art.iconSVG(meta[0]) +
        (node.type === 'boss' ? '<span class="boss-label">BOSS</span>' : '') +
        '</button>';
    }).join('');
    var legend = Object.keys(NODE_META).map(function (k) {
      return '<span class="legend-item node-' + k + '">' +
        GA.art.iconSVG(NODE_META[k][0]) + NODE_META[k][1] + '</span>';
    }).join('');
    var ch = characterById(run.charId);
    return '<section class="screen map-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="map-layout">' +
      '<div class="map-board parchment">' +
      '<div class="map-header"><h2>' + esc(act.name) + '</h2>' +
      '<span>Act ' + run.act + ' of 3 · ' + esc(act.intro) + '</span></div>' +
      '<svg class="map-edges" viewBox="0 0 100 100" ' +
      'preserveAspectRatio="none">' + edges + '</svg>' + nodes +
      '<div class="map-compass">' + GA.art.compassSVG(64) + '</div>' +
      '</div>' +
      '<aside class="map-rail parchment">' +
      '<div class="rail-hero">' + GA.art.heroSVG(ch.id, ch.color, ch.color2) +
      '<div><b>' + ch.name + '</b><small>' + ch.title + '</small></div></div>' +
      '<div class="rail-stat">' + GA.art.iconSVG('hp') + ' Health <b>' +
      run.hp + '/' + run.maxHp + '</b></div>' +
      '<div class="rail-stat">' + GA.art.iconSVG('gold') + ' Gold <b>' +
      run.gold + '</b></div>' +
      '<div class="rail-stat">' + GA.art.iconSVG('deck') + ' Deck <b>' +
      run.deck.length + ' cards</b></div>' +
      '<div class="rail-stat">' + GA.art.iconSVG('special') + ' Relics <b>' +
      run.relics.length + '</b></div>' +
      '<div class="rail-stat seed-stat">Seed <b>' + esc(run.seed) +
      '</b> · Depth ' +
      run.depth + '</div>' +
      '<div class="rail-relics">' + GA.render.relicBarHTML(run) + '</div>' +
      '<h3>Legend</h3><div class="legend">' + legend + '</div>' +
      '<p class="rail-hint">Glowing seals are reachable. The crowned ' +
      'seal ends the act.</p>' +
      '<button class="menu-btn small" data-action="deck">View Deck</button>' +
      '<button class="menu-btn small" data-action="abandon">Abandon Run</button>' +
      '</aside></div></section>';
  }

  // ---- reward ---------------------------------------------------------------------
  function rewardHTML(run, reward) {
    var cards = reward.cards.map(function (id) {
      var inst = { uid: 'reward-' + id, id: id, up: false };
      return '<button class="reward-card" data-action="take-card" ' +
        'data-card="' + id + '">' + GA.render.cardHTML(inst) + '</button>';
    }).join('');
    var gains = [];
    if (reward.gold) gains.push('+' + reward.gold + ' Gold');
    if (reward.potion) {
      gains.push('Potion: ' + GA.potions.byId[reward.potion].name);
    }
    if (reward.relic) {
      gains.push('Relic: ' + GA.relics.byId[reward.relic].name);
    }
    return '<section class="screen reward-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="reward-inner parchment">' +
      '<h1 class="victory-banner">' + esc(reward.title || 'Victory!') +
      '</h1>' +
      '<div class="reward-gains">' + gains.map(function (g) {
        return '<span>' + esc(g) + '</span>';
      }).join('') + '</div>' +
      '<p class="reward-prompt">Tear one page into your deck ' +
      '(rare chance ' + run.rareChance + '%) — or skip for +' +
      reward.skipGold + ' Gold.</p>' +
      '<div class="reward-cards">' + cards + '</div>' +
      '<button class="menu-btn" data-action="skip-card">Skip (+' +
      reward.skipGold + ' Gold)</button>' +
      '<div class="reward-deck-note">Deck: ' + run.deck.length +
      ' cards</div></div></section>';
  }

  function relicChoiceHTML(run, choices, title) {
    var items = choices.map(function (id) {
      var r = GA.relics.byId[id];
      return '<button class="relic-choice" data-action="take-relic" ' +
        'data-relic="' + id + '">' + GA.art.relicSVG(r) +
        '<b>' + esc(r.name) + '</b><span>' + esc(r.text) + '</span>' +
        '<small>' + r.tier + ' relic</small></button>';
    }).join('');
    return '<section class="screen reward-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="reward-inner parchment">' +
      '<h1 class="victory-banner">' + esc(title) + '</h1>' +
      '<p class="reward-prompt">Choose a relic from the dead mapmaker.</p>' +
      '<div class="relic-choices">' + items + '</div>' +
      '</div></section>';
  }

  // ---- shop -------------------------------------------------------------------------
  function shopHTML(run, stock) {
    function priceTag(price) {
      var afford = run.gold >= price;
      return '<span class="price-tag' + (afford ? '' : ' cant') + '">' +
        GA.art.iconSVG('gold') + price + '</span>';
    }
    var cardRow = stock.cards.map(function (item, i) {
      if (item.sold) {
        return '<div class="shop-item sold">' +
          GA.render.cardHTML({ uid: 'shop' + i, id: item.id, up: false }) +
          '<span class="sold-stamp">SOLD</span></div>';
      }
      return '<button class="shop-item" data-action="buy-card" data-i="' + i +
        '">' + GA.render.cardHTML({ uid: 'shop' + i, id: item.id, up: false }) +
        priceTag(item.price) + '</button>';
    }).join('');
    var relicRow = stock.relics.map(function (item, i) {
      var r = GA.relics.byId[item.id];
      if (item.sold) {
        return '<div class="shop-relic sold">' + GA.art.relicSVG(r) +
          '<b>' + esc(r.name) + '</b><span class="sold-stamp">SOLD</span></div>';
      }
      return '<button class="shop-relic" data-action="buy-relic" data-i="' +
        i + '" title="' + esc(r.text) + '">' + GA.art.relicSVG(r) +
        '<b>' + esc(r.name) + '</b><small>' + esc(r.text) + '</small>' +
        priceTag(item.price) + '</button>';
    }).join('');
    var potionRow = stock.potions.map(function (item, i) {
      var p = GA.potions.byId[item.id];
      if (item.sold) {
        return '<div class="shop-relic sold">' + GA.art.potionSVG(p) +
          '<b>' + esc(p.name) + '</b><span class="sold-stamp">SOLD</span></div>';
      }
      return '<button class="shop-relic" data-action="buy-potion" data-i="' +
        i + '" title="' + esc(p.text) + '">' + GA.art.potionSVG(p) +
        '<b>' + esc(p.name) + '</b><small>' + esc(p.text) + '</small>' +
        priceTag(item.price) + '</button>';
    }).join('');
    var removal = GA.state.hasRelic(run, 'paper-crane')
      ? Math.ceil(run.removalCost / 2) : run.removalCost;
    return '<section class="screen shop-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="shop-inner parchment">' +
      '<h1 class="screen-title small">The Margin Market</h1>' +
      '<p class="shop-keeper">“Pages for pages, cartographer. ' +
      'You carry <b>' + run.gold + ' Gold</b>.”</p>' +
      '<h3>Cards</h3><div class="shop-cards">' + cardRow + '</div>' +
      '<div class="shop-shelves"><div><h3>Relics</h3>' +
      '<div class="shop-row">' + relicRow + '</div></div>' +
      '<div><h3>Potions</h3><div class="shop-row">' + potionRow +
      '</div></div></div>' +
      '<div class="shop-actions">' +
      '<button class="menu-btn" data-action="remove-service">' +
      'Card Removal Service ' + priceTag(removal) + '</button>' +
      '<button class="menu-btn primary" data-action="leave-shop">' +
      'Leave Shop</button></div>' +
      '</div></section>';
  }

  // ---- rest / event / treasure ---------------------------------------------------------
  function restHTML(run) {
    var healAmt = Math.floor(run.maxHp *
      (run.depth >= 4 ? 0.25 : 0.3));
    var canHeal = !GA.state.hasRelic(run, 'cracked-hourglass');
    return '<section class="screen rest-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="rest-inner parchment">' +
      '<div class="campfire">' + GA.art.iconSVG('rest', 'campfire-icon') +
      '</div>' +
      '<h1 class="screen-title small">A Rest Site in the Margins</h1>' +
      '<p>The atlas holds its breath here. Choose one.</p>' +
      '<div class="rest-choices">' +
      '<button class="rest-choice" data-action="rest-heal"' +
      (canHeal ? '' : ' disabled') + '><b>Rest</b><span>' +
      (canHeal ? 'Heal ' + healAmt + ' HP (30% of Max).'
        : 'The Cracked Hourglass forbids healing here.') +
      '</span></button>' +
      '<button class="rest-choice" data-action="rest-smith"><b>Smith</b>' +
      '<span>Upgrade one card in your deck.</span></button>' +
      '</div></div></section>';
  }

  function eventHTML(run, event, outcome) {
    var choices = event.choices.map(function (ch, i) {
      return '<button class="event-choice" data-action="event-choice" ' +
        'data-i="' + i + '"><b>' + esc(ch.label) + '</b>' +
        '<span>' + esc(ch.detail) + '</span></button>';
    }).join('');
    return '<section class="screen event-screen">' +
      GA.render.topBarHTML(run) +
      '<div class="event-inner parchment">' +
      '<div class="event-art">' + GA.art.compassSVG(110) + '</div>' +
      '<h1 class="screen-title small">' + esc(event.title) + '</h1>' +
      '<p class="event-text">' + esc(event.text) + '</p>' +
      (outcome
        ? '<p class="event-outcome">' + esc(outcome) + '</p>' +
          '<button class="menu-btn primary" data-action="event-done">' +
          'Continue</button>'
        : '<div class="event-choices">' + choices + '</div>') +
      '</div></section>';
  }

  // ---- deck picker / deck view ------------------------------------------------------------
  function deckPickerHTML(run, title, action, filterFn) {
    var cards = run.deck.filter(filterFn || function () { return true; })
      .map(function (inst) {
        return '<button class="picker-card" data-action="' + action +
          '" data-uid="' + inst.uid + '">' +
          GA.render.cardHTML(inst) + '</button>';
      }).join('');
    return '<div class="overlay"><div class="overlay-panel wide parchment">' +
      '<h2>' + esc(title) + '</h2>' +
      '<div class="picker-grid">' + cards + '</div>' +
      '<button class="menu-btn" data-action="close-overlay">Cancel</button>' +
      '</div></div>';
  }

  function deckViewHTML(run) {
    var sorted = run.deck.slice().sort(function (a, b) {
      var da = GA.cards.defOf(a), db = GA.cards.defOf(b);
      return da.type.localeCompare(db.type) || da.name.localeCompare(db.name);
    });
    var counts = { attack: 0, skill: 0, power: 0, curse: 0, status: 0 };
    run.deck.forEach(function (c) { counts[GA.cards.defOf(c).type]++; });
    return '<div class="overlay"><div class="overlay-panel wide parchment">' +
      '<h2>Your Deck — ' + run.deck.length + ' cards</h2>' +
      '<p class="deck-counts">' + counts.attack + ' attacks · ' +
      counts.skill + ' skills · ' + counts.power + ' powers · ' +
      (counts.curse + counts.status) + ' curses/status</p>' +
      '<div class="picker-grid static">' + sorted.map(function (inst) {
        return '<div class="picker-card">' + GA.render.cardHTML(inst) +
          '</div>';
      }).join('') + '</div>' +
      '<button class="menu-btn primary" data-action="close-overlay">' +
      'Close</button></div></div>';
  }

  // ---- summary --------------------------------------------------------------------------------
  function summaryHTML(run, victory, score, newAchievements) {
    var s = run.stats;
    var ch = characterById(run.charId);
    var rows = [
      ['Floors climbed', s.floors], ['Enemies slain', s.slain],
      ['Elites defeated', s.elites], ['Bosses defeated', s.bosses],
      ['Cards taken', s.cardsTaken], ['Cards removed', s.cardsRemoved],
      ['Cards upgraded', s.cardsUpgraded],
      ['Damage dealt', s.damageDealt], ['Damage taken', s.damageTaken],
      ['Turns taken', s.turns], ['Gold earned', s.goldEarned],
      ['Gold spent', s.goldSpent],
    ];
    return '<section class="screen summary-screen">' +
      '<div class="contours"></div>' +
      '<div class="summary-inner parchment">' +
      '<h1 class="' + (victory ? 'victory-banner' : 'defeat-banner') + '">' +
      (victory ? 'THE ATLAS IS REDRAWN' : 'THE ATLAS KEEPS YOU') + '</h1>' +
      '<p>' + ch.name + ', ' + ch.title + ' · Seed <b>' + esc(run.seed) +
      '</b> · Depth ' + run.depth + '</p>' +
      '<div class="summary-cols"><div><h3>Run Statistics</h3>' +
      '<table class="stat-table">' + rows.map(function (r) {
        return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>';
      }).join('') + '</table></div>' +
      '<div><h3>Score</h3><table class="stat-table">' +
      score.lines.map(function (l) {
        return '<tr><td>' + esc(l[0]) + '</td><td>' + l[1] + '</td></tr>';
      }).join('') +
      '<tr class="score-total"><td>Total</td><td>' + score.total +
      '</td></tr></table>' +
      (newAchievements.length
        ? '<h3>Achievements Unlocked</h3>' + newAchievements.map(
            function (a) {
              return '<div class="achievement-toast">★ ' + esc(a.name) +
                ' — ' + esc(a.text) + '</div>';
            }).join('')
        : '') +
      '<h3>Final Relics (' + run.relics.length + ')</h3>' +
      GA.render.relicBarHTML(run) +
      '</div></div>' +
      '<div class="summary-actions">' +
      '<button class="menu-btn primary" data-action="new-run">One More Run</button>' +
      '<button class="menu-btn" data-action="title">Title</button>' +
      '</div></div></section>';
  }

  // ---- compendium / achievements / stats / settings / help --------------------------------------
  function compendiumHTML(filter) {
    filter = filter || { ch: 'all', type: 'all', rarity: 'all' };
    var discovered = GA.state.meta.discovered;
    var pool = GA.cards.collectible;
    var found = pool.filter(function (c) { return discovered[c.id]; }).length;
    var cards = pool.filter(function (c) {
      return (filter.ch === 'all' || c.ch === filter.ch) &&
        (filter.type === 'all' || c.type === filter.type) &&
        (filter.rarity === 'all' || c.rarity === filter.rarity);
    }).map(function (c) {
      var known = discovered[c.id];
      var inst = { uid: 'comp-' + c.id, id: c.id, up: false };
      return '<div class="picker-card' + (known ? '' : ' undiscovered') +
        '">' + (known ? GA.render.cardHTML(inst)
          : '<div class="card rarity-' + c.rarity + ' mystery">' +
            '<div class="card-name">Undiscovered</div>' +
            '<div class="card-art">' + GA.art.cardArtSVG(c) + '</div>' +
            '<div class="card-text">Tear this page out of a guardian ' +
            'to learn it.</div></div>') + '</div>';
    }).join('');
    function sel(name, values) {
      return '<select data-filter="' + name + '">' + values.map(function (v) {
        return '<option value="' + v + '"' +
          (filter[name] === v ? ' selected' : '') + '>' + v + '</option>';
      }).join('') + '</select>';
    }
    return '<section class="screen compendium-screen">' +
      '<div class="parchment compendium-inner">' +
      '<h1 class="screen-title small">Card Compendium</h1>' +
      '<p>Discovered ' + found + ' / ' + pool.length + ' cards (' +
      Math.round(found / pool.length * 100) + '%) · ' +
      GA.relics.all.length + ' relics · ' + GA.potions.all.length +
      ' potions · ' + GA.enemies.all.length + ' margin-creatures</p>' +
      '<div class="filter-row">' +
      sel('ch', ['all', 'sera', 'ilya', 'voss', 'any']) +
      sel('type', ['all', 'attack', 'skill', 'power']) +
      sel('rarity', ['all', 'starter', 'common', 'uncommon', 'rare']) +
      '<button class="menu-btn small" data-action="glossary">Glossary</button>' +
      '<button class="menu-btn small" data-action="title">Back</button></div>' +
      '<div class="picker-grid compendium-grid">' + cards + '</div>' +
      '</div></section>';
  }

  function glossaryHTML() {
    return '<div class="overlay"><div class="overlay-panel parchment">' +
      '<h2>Glossary</h2><table class="stat-table">' +
      GA.glossary.map(function (g) {
        return '<tr><td><b>' + esc(g[0]) + '</b></td><td>' + esc(g[1]) +
          '</td></tr>';
      }).join('') + '</table>' +
      '<button class="menu-btn primary" data-action="close-overlay">' +
      'Close</button></div></div>';
  }

  function achievementsHTML() {
    var unlocked = GA.state.meta.achievements;
    var items = GA.achievements.map(function (a) {
      var got = !!unlocked[a.id];
      return '<div class="achievement' + (got ? ' got' : '') + '">' +
        '<span class="achievement-star">' + (got ? '★' : '☆') + '</span>' +
        '<div><b>' + esc(a.name) + '</b><small>' + esc(a.text) +
        '</small></div></div>';
    }).join('');
    var count = GA.achievements.filter(function (a) {
      return unlocked[a.id];
    }).length;
    return '<section class="screen list-screen"><div class="parchment ' +
      'list-inner"><h1 class="screen-title small">Achievements</h1>' +
      '<p>' + count + ' / ' + GA.achievements.length + ' unlocked</p>' +
      '<div class="achievement-grid">' + items + '</div>' +
      '<button class="menu-btn" data-action="title">Back</button>' +
      '</div></section>';
  }

  function statsHTML() {
    var m = GA.state.meta;
    var history = m.history.map(function (h) {
      return '<tr><td>' + esc(h.seed) + '</td><td>' + h.charId +
        '</td><td>' + h.depth + '</td><td>' +
        (h.victory ? 'Victory' : 'Floor ' + h.floor) + '</td><td>' +
        h.score + '</td><td><button class="menu-btn tiny" ' +
        'data-action="replay-seed" data-seed="' + esc(h.seed) +
        '" data-char="' + h.charId + '">Replay</button></td></tr>';
    }).join('');
    return '<section class="screen list-screen"><div class="parchment ' +
      'list-inner"><h1 class="screen-title small">Statistics</h1>' +
      '<table class="stat-table">' +
      '<tr><td>Runs</td><td>' + m.runs + '</td></tr>' +
      '<tr><td>Victories</td><td>' + m.totalWins + '</td></tr>' +
      '<tr><td>Cards discovered</td><td>' +
      Object.keys(m.discovered).length + ' / 84</td></tr>' +
      '<tr><td>Most damage in a turn</td><td>' + m.mostDamageTurn +
      '</td></tr>' +
      '<tr><td>Fastest victory</td><td>' +
      (m.fastestWinSec ? Math.floor(m.fastestWinSec / 60) + 'm ' +
        (m.fastestWinSec % 60) + 's' : '—') + '</td></tr>' +
      '<tr><td>Depth unlocked</td><td>' + m.unlockedDepth + '</td></tr>' +
      '</table>' +
      (history ? '<h3>Run History</h3><table class="stat-table">' +
        '<tr><th>Seed</th><th>Hero</th><th>Depth</th><th>Result</th>' +
        '<th>Score</th><th></th></tr>' + history + '</table>' : '') +
      '<button class="menu-btn" data-action="title">Back</button>' +
      '</div></section>';
  }

  function settingsHTML() {
    var s = GA.state.meta.settings;
    var themes = [['parchment', 'Parchment Atlas'],
      ['midnight', 'Midnight Ink'], ['ember', 'Ember Dusk'],
      ['verdigris', 'Verdigris']];
    return '<section class="screen list-screen"><div class="parchment ' +
      'list-inner narrow"><h1 class="screen-title small">Settings</h1>' +
      '<h3>Theme</h3><div class="theme-row">' + themes.map(function (t) {
        return '<button class="theme-swatch theme-' + t[0] +
          (s.theme === t[0] ? ' chosen' : '') + '" data-action="theme" ' +
          'data-theme="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>' +
      '<label class="setting-row">Music <input type="range" min="0" ' +
      'max="100" value="' + Math.round(s.music * 100) +
      '" data-setting="music"></label>' +
      '<label class="setting-row">Effects <input type="range" min="0" ' +
      'max="100" value="' + Math.round(s.sfx * 100) +
      '" data-setting="sfx"></label>' +
      '<label class="setting-row"><input type="checkbox" ' +
      'data-setting="muted"' + (s.muted ? ' checked' : '') +
      '> Mute all audio</label>' +
      '<label class="setting-row"><input type="checkbox" ' +
      'data-setting="shake"' + (s.shake ? ' checked' : '') +
      '> Screen shake</label>' +
      '<label class="setting-row"><input type="checkbox" ' +
      'data-setting="bigText"' + (s.bigText ? ' checked' : '') +
      '> Larger text (accessibility)</label>' +
      '<label class="setting-row"><input type="checkbox" ' +
      'data-setting="reducedMotion"' + (s.reducedMotion ? ' checked' : '') +
      '> Reduced motion</label>' +
      '<button class="menu-btn" data-action="title">Back</button>' +
      '</div></section>';
  }

  function helpHTML() {
    return '<section class="screen list-screen"><div class="parchment ' +
      'list-inner narrow"><h1 class="screen-title small">How to Play</h1>' +
      '<ol class="help-list">' +
      '<li><b>Choose a cartographer</b> and a seed. The seed rebuilds the ' +
      'exact same atlas every time.</li>' +
      '<li><b>Read the room map.</b> Pick a glowing seal each floor: ' +
      'battles, elites, events, rests, shops, treasure — and the crowned ' +
      'boss who ends the act.</li>' +
      '<li><b>Fight with cards.</b> You have 3 Energy and draw 5 cards ' +
      'each turn. Click a card, then a target. Number keys 1–9 select, ' +
      'Space ends the turn.</li>' +
      '<li><b>Read intents.</b> Every enemy shows exactly what it will do ' +
      'next — icon and numbers. Block the big hits, race the buffers.</li>' +
      '<li><b>Build your deck.</b> Take one of three cards after battle, ' +
      'buy and remove at shops, upgrade at rest sites, gamble at events.</li>' +
      '<li><b>Climb three acts</b> — Ashen Terraces, Flooded Index, ' +
      'Crownless Observatory — and redraw the Atlas Heart.</li></ol>' +
      '<h3>Keywords</h3><table class="stat-table">' +
      GA.glossary.slice(0, 10).map(function (g) {
        return '<tr><td><b>' + esc(g[0]) + '</b></td><td>' + esc(g[1]) +
          '</td></tr>';
      }).join('') + '</table>' +
      '<button class="menu-btn" data-action="title">Back</button>' +
      '</div></section>';
  }

  function pauseHTML(run) {
    return '<div class="overlay"><div class="overlay-panel parchment ' +
      'narrow"><h2>Paused</h2>' +
      '<p>Seed <b>' + esc(run.seed) + '</b> · Act ' + run.act +
      ' · Floor ' + (run.floor + 1) + '</p>' +
      '<div class="pause-menu">' +
      '<button class="menu-btn primary" data-action="close-overlay">' +
      'Resume</button>' +
      '<button class="menu-btn" data-action="deck">View Deck</button>' +
      '<button class="menu-btn" data-action="glossary">Glossary</button>' +
      '<button class="menu-btn" data-action="save-title">' +
      'Save &amp; Title</button>' +
      '<button class="menu-btn danger" data-action="abandon">' +
      'Abandon Run</button></div></div></div>';
  }

  GA.screens = {
    titleHTML: titleHTML, selectHTML: selectHTML, mapHTML: mapHTML,
    rewardHTML: rewardHTML, relicChoiceHTML: relicChoiceHTML,
    shopHTML: shopHTML, restHTML: restHTML, eventHTML: eventHTML,
    deckPickerHTML: deckPickerHTML, deckViewHTML: deckViewHTML,
    summaryHTML: summaryHTML, compendiumHTML: compendiumHTML,
    glossaryHTML: glossaryHTML, achievementsHTML: achievementsHTML,
    statsHTML: statsHTML, settingsHTML: settingsHTML, helpHTML: helpHTML,
    pauseHTML: pauseHTML, characterById: characterById,
  };
})();
