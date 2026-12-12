// Gravebound Atlas — battle rendering.
// The money shot: player on a stone plinth at left, intent-bearing enemies
// at right, a fanned hand along the bottom, a huge energy orb, draw and
// discard piles with counts, relic bar and potion belt up top. Nothing
// important hides behind hover; hover only adds previews and tooltips.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});
  var esc = GA.art.esc;

  var STATUS_META = {
    str: ['str', 'Strength'], dex: ['dex', 'Dexterity'],
    weak: ['weak', 'Weak'], frail: ['frail', 'Frail'],
    exposed: ['exposed', 'Exposed'], venom: ['venom', 'Venom'],
    bleed: ['bleed', 'Bleed'], thorns: ['thorns', 'Thorns'],
    regen: ['regen', 'Regen'], intangible: ['intangible', 'Intangible'],
    artifact: ['artifact', 'Artifact'], ember: ['ember', 'Ember'],
  };

  function statusChips(status) {
    var keys = Object.keys(status).filter(function (k) {
      return status[k] > 0 && STATUS_META[k];
    });
    if (!keys.length) return '';
    return '<div class="status-row">' + keys.map(function (k) {
      var meta = STATUS_META[k];
      return '<span class="status-chip st-' + k + '" title="' + meta[1] +
        ': ' + status[k] + '">' + GA.art.iconSVG(meta[0]) +
        '<b>' + status[k] + '</b></span>';
    }).join('') + '</div>';
  }

  function hpBar(hp, maxHp, block) {
    var pct = Math.max(0, Math.min(100, hp / maxHp * 100));
    return '<div class="hp-bar"><div class="hp-fill" style="width:' + pct +
      '%"></div><span class="hp-text">' + Math.max(0, hp) + ' / ' + maxHp +
      '</span>' + (block > 0
        ? '<span class="block-badge" title="Block">' +
          GA.art.iconSVG('defend') + block + '</span>' : '') + '</div>';
  }

  // One card, anywhere: hand, reward, shop, compendium, deck view.
  function cardHTML(inst, opts) {
    opts = opts || {};
    var def = GA.cards.defOf(inst);
    var cost = GA.cards.costOf(inst);
    var kw = GA.cards.kwOf(inst);
    var rarityLabel = { starter: 'Starter', common: 'Common',
      uncommon: 'Uncommon', rare: 'Rare', curse: 'Curse' }[def.rarity];
    var typeLabel = def.type[0].toUpperCase() + def.type.slice(1);
    var text = esc(GA.cards.textOf(inst))
      .replace(/\b(Retain|Exhaust|Ethereal|Innate|Unplayable|Ember|Flow|Thorn|Block|Venom|Bleed|Weak|Frail|Exposed|Artifact|Intangible|Strength|Dexterity|Energy)\b/g,
        '<b class="kw">$1</b>');
    var costHTML = cost < 0
      ? '<div class="card-cost curse-cost">—</div>'
      : '<div class="card-cost' + (inst.free ? ' free' : '') + '">' +
        (def.id === 'voss-x' ? 'X' : cost) + '</div>';
    return '<div class="card rarity-' + def.rarity + ' char-' + def.ch +
      (opts.cls ? ' ' + opts.cls : '') + '" data-uid="' + inst.uid +
      '" data-card-id="' + def.id + '">' +
      costHTML +
      (inst.up ? '<div class="card-star" title="Upgraded">★</div>' : '') +
      '<div class="card-name">' + esc(def.name) + (inst.up ? '+' : '') +
      '</div>' +
      '<div class="card-art">' + GA.art.cardArtSVG(def) + '</div>' +
      '<div class="card-type">' + typeLabel + ' · ' + rarityLabel + '</div>' +
      '<div class="card-text">' + text + '</div>' +
      (kw.length ? '<div class="card-kw">' + kw.join(' · ') + '</div>' : '') +
      '</div>';
  }

  function relicBarHTML(run) {
    return '<div class="relic-bar">' + run.relics.map(function (id) {
      var r = GA.relics.byId[id];
      return '<span class="relic-slot" title="' + esc(r.name) + ' — ' +
        esc(r.text) + '">' + GA.art.relicSVG(r) + '</span>';
    }).join('') + '</div>';
  }

  function potionBeltHTML(run, inCombat) {
    var slots = '';
    for (var i = 0; i < 3; i++) {
      var id = run.potions[i];
      if (id) {
        var p = GA.potions.byId[id];
        slots += '<button class="potion-slot filled" data-potion="' + id +
          '" title="' + esc(p.name) + ' — ' + esc(p.text) +
          (inCombat ? ' (click to drink)' : '') + '">' +
          GA.art.potionSVG(p) + '</button>';
      } else {
        slots += '<span class="potion-slot empty" title="Empty potion slot">' +
          '</span>';
      }
    }
    return '<div class="potion-belt">' + slots + '</div>';
  }

  function topBarHTML(run, extra) {
    var act = GA.enemies.acts[run.act - 1];
    return '<header class="topbar">' +
      '<div class="top-left">' +
      '<span class="top-stat gold-stat">' + GA.art.iconSVG('gold') +
      '<b>' + run.gold + '</b></span>' +
      '<span class="top-stat hp-stat">' + GA.art.iconSVG('hp') +
      '<b>' + run.hp + '/' + run.maxHp + '</b></span>' +
      '<span class="top-act">' + esc(act.name) + ' · Floor ' +
      (run.floor + 1) + '</span></div>' +
      relicBarHTML(run) +
      '<div class="top-right">' + potionBeltHTML(run, !!extra) +
      '<button class="top-btn" data-action="deck" title="View deck (D)">' +
      GA.art.iconSVG('deck') + '<span>' + run.deck.length + '</span></button>' +
      '<button class="top-btn" data-action="map" title="View map (M)">' +
      GA.art.iconSVG('map') + '</button>' +
      '<button class="top-btn" data-action="pause" title="Menu (Esc)">☰</button>' +
      '</div></header>';
  }

  function enemyHTML(combat, enemy, index) {
    var summary = GA.combat.intentSummary(combat, enemy);
    var dead = enemy.hp <= 0;
    return '<div class="enemy' + (dead ? ' dead' : '') +
      (combat.selectedUid !== null ? ' targetable' : '') +
      '" data-enemy="' + enemy.uid + '" style="--bob-delay:' +
      (index * 0.7) + 's">' +
      '<div class="intent-badge intent-' + summary.icon + '" title="' +
      esc(enemy.name) + ' intends: ' + esc(summary.name) + ' — ' +
      esc(summary.label) + '">' + GA.art.iconSVG(summary.icon) +
      '<span class="intent-label">' + esc(summary.label) + '</span></div>' +
      '<div class="enemy-art">' +
      GA.art.creatureSVG(enemy.def.art, enemy.def.palette, enemy.name) +
      '</div>' +
      '<div class="plinth"></div>' +
      '<div class="enemy-name">' + esc(enemy.name) + '</div>' +
      hpBar(enemy.hp, enemy.maxHp, enemy.block) +
      statusChips(enemy.status) +
      '<div class="floaters" data-floaters="' + enemy.uid + '"></div>' +
      '</div>';
  }

  function handHTML(combat) {
    var n = combat.hand.length;
    return '<div class="hand">' + combat.hand.map(function (inst, i) {
      var mid = (n - 1) / 2;
      var rot = (i - mid) * 4.5;
      var lift = Math.abs(i - mid) * 7;
      var playable = GA.combat.canPlay(combat, inst);
      var selected = combat.selectedUid === inst.uid;
      return '<div class="hand-slot' + (playable ? ' playable' : ' dim') +
        (selected ? ' selected' : '') + '" data-uid="' + inst.uid +
        '" style="--rot:' + rot + 'deg;--lift:' + lift + 'px;z-index:' +
        (10 + i) + '">' + cardHTML(inst) +
        '<span class="hand-key">' + (i + 1) + '</span></div>';
    }).join('') + '</div>';
  }

  function pileHTML(kind, count, label) {
    return '<div class="pile pile-' + kind + '" title="' + label + ': ' +
      count + ' cards"><div class="pile-stack">' +
      '<div class="pile-card pc1"></div><div class="pile-card pc2"></div>' +
      '<div class="pile-card pc3">' + GA.art.compassSVG(34) + '</div></div>' +
      '<div class="pile-count">' + count + '</div>' +
      '<div class="pile-label">' + label + '</div></div>';
  }

  function battleHTML(run, combat) {
    var ch = GA.cards.characters.filter(function (c) {
      return c.id === run.charId;
    })[0];
    var act = GA.enemies.acts[run.act - 1];
    var signature = '';
    if (run.charId === 'ilya') {
      signature = '<div class="signature" title="Flow: discard to build; ' +
        'at 3, draw and gain Energy">' + GA.art.iconSVG('flow') +
        ' Flow <b>' + combat.flow + '/' +
        (combat.powers.flowPlus ? 2 : 3) + '</b></div>';
    } else if (run.charId === 'voss') {
      signature = '<div class="signature" title="Thorn counters">' +
        GA.art.iconSVG('thorn') + ' Thorn <b>' + combat.thorn + '</b></div>';
    } else {
      var emberTotal = combat.enemies.reduce(function (a, e) {
        return a + GA.combat.getStatus(e, 'ember');
      }, 0);
      signature = '<div class="signature" title="Ember on enemies; Block ' +
        'skills detonate it">' + GA.art.iconSVG('ember') + ' Ember <b>' +
        emberTotal + '</b></div>';
    }
    var powerList = Object.keys(combat.powers).filter(function (k) {
      return combat.powers[k] > 0;
    });
    return '<section class="screen battle-screen act-' + run.act + '">' +
      '<div class="battle-bg" style="background:linear-gradient(180deg,' +
      act.sky[0] + ',' + act.sky[1] + ' 55%,' + act.sky[2] + ')"></div>' +
      '<div class="contours"></div>' +
      topBarHTML(run, true) +
      '<div class="battle-main">' +
      '<div class="player-zone">' +
      '<div class="player-art">' +
      GA.art.heroSVG(ch.id, ch.color, ch.color2) + '</div>' +
      '<div class="plinth"></div>' +
      '<div class="enemy-name">' + esc(ch.name) + ', ' + esc(ch.title) +
      '</div>' + hpBar(run.hp, run.maxHp, combat.player.block) +
      statusChips(combat.player.status) + signature +
      (powerList.length ? '<div class="powers-row">' + powerList.map(
        function (k) {
          return '<span class="power-chip" title="Active power">' +
            GA.art.iconSVG('special') + k + ' ' + combat.powers[k] +
            '</span>';
        }).join('') + '</div>' : '') +
      '<div class="floaters" data-floaters="player"></div>' +
      '</div>' +
      '<div class="enemies-zone enemies-' +
      combat.enemies.filter(function (e) { return e.hp > 0; }).length + '">' +
      combat.enemies.map(function (e, i) {
        return enemyHTML(combat, e, i);
      }).join('') + '</div>' +
      '</div>' +
      '<div class="combat-log" id="combat-log">' +
      combat.log.slice(-6).map(function (l) {
        return '<div>' + esc(l) + '</div>';
      }).join('') + '</div>' +
      '<div class="turn-banner">Turn ' + combat.turn + ' · ' +
      (combat.kind === 'boss' ? 'BOSS' : combat.kind === 'elite' ? 'ELITE'
        : 'Battle') + '</div>' +
      '<div class="battle-bottom">' +
      '<div class="bottom-left">' +
      pileHTML('draw', combat.draw.length, 'Draw pile') +
      '<div class="energy-orb" title="Energy">' +
      '<span class="energy-num">' + combat.energy + '<small>/' +
      combat.maxEnergy + '</small></span>' +
      '<span class="energy-label">ENERGY</span></div></div>' +
      handHTML(combat) +
      '<div class="bottom-right">' +
      '<button class="end-turn" data-action="end-turn">End Turn' +
      '<small>Space</small></button>' +
      pileHTML('discard', combat.discard.length, 'Discard') +
      '<div class="exhaust-note" title="Exhausted this combat">Exhaust ' +
      combat.exhaust.length + '</div>' +
      '</div></div>' +
      (combat.selectedUid !== null
        ? '<div class="target-hint">Choose a target — or press Esc</div>'
        : '') +
      '</section>';
  }

  // Floating combat text, drained after each render.
  function playFloaters(combat) {
    if (!combat.floaters.length) return;
    var items = combat.floaters.splice(0, combat.floaters.length);
    items.forEach(function (f, i) {
      var host = document.querySelector(
        '[data-floaters="' + f.target + '"]');
      if (!host) return;
      var el = document.createElement('div');
      el.className = 'floater ' + f.cls;
      el.textContent = f.text;
      el.style.left = (30 + (i % 3) * 22) + '%';
      el.style.animationDelay = (i * 0.09) + 's';
      host.appendChild(el);
      setTimeout(function () { el.remove(); }, 1600 + i * 90);
    });
  }

  GA.render = {
    cardHTML: cardHTML, battleHTML: battleHTML, topBarHTML: topBarHTML,
    relicBarHTML: relicBarHTML, potionBeltHTML: potionBeltHTML,
    statusChips: statusChips, hpBar: hpBar, playFloaters: playFloaters,
    pileHTML: pileHTML,
  };
})();
