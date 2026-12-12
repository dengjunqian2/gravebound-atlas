// Gravebound Atlas — boot, router, run lifecycle, input.
// Owns the screen state machine (title -> select -> map -> battle/reward/
// shop/rest/event -> summary), node travel, reward/shop/event resolution,
// achievement checks, keyboard shortcuts, and the deterministic ?shot=
// states used for screenshots (real game state, rendered by the real UI).
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  var app = {
    screen: 'title', run: null, overlay: null,
    select: { charId: 'sera', seed: GA.rng.randomSeedCode(), depth: 0 },
    compendiumFilter: { ch: 'all', type: 'all', rarity: 'all' },
    pending: null, // {type:'picker', action, ...} etc.
    newAchievements: [],
  };

  function root() { return document.getElementById('app'); }

  function render() {
    var html = '';
    var run = app.run;
    switch (app.screen) {
      case 'title': html = GA.screens.titleHTML(GA.state.hasSavedRun()); break;
      case 'select': html = GA.screens.selectHTML(app.select); break;
      case 'map': html = GA.screens.mapHTML(run); break;
      case 'battle': html = GA.render.battleHTML(run, run.combat); break;
      case 'reward': html = GA.screens.rewardHTML(run, run.pendingReward); break;
      case 'relic-choice':
        html = GA.screens.relicChoiceHTML(run, app.pending.choices,
          app.pending.title); break;
      case 'shop': html = GA.screens.shopHTML(run, run.shopStock); break;
      case 'rest': html = GA.screens.restHTML(run); break;
      case 'event':
        html = GA.screens.eventHTML(run, run.eventState.event,
          run.eventState.outcome); break;
      case 'summary':
        html = GA.screens.summaryHTML(run, app.pending.victory,
          app.pending.score, app.newAchievements); break;
      case 'compendium':
        html = GA.screens.compendiumHTML(app.compendiumFilter); break;
      case 'achievements': html = GA.screens.achievementsHTML(); break;
      case 'stats': html = GA.screens.statsHTML(); break;
      case 'settings': html = GA.screens.settingsHTML(); break;
      case 'help': html = GA.screens.helpHTML(); break;
      default: html = GA.screens.titleHTML(false);
    }
    if (app.overlay) html += app.overlay;
    root().innerHTML = html;
    if (app.screen === 'battle' && run && run.combat) {
      GA.render.playFloaters(run.combat);
    }
  }

  function toast(text) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('show'); }, 10);
    setTimeout(function () { el.remove(); }, 3400);
  }

  function checkAchievement(id) {
    if (GA.state.unlockAchievement(id)) {
      var a = GA.achievements.filter(function (x) { return x.id === id; })[0];
      app.newAchievements.push(a);
      toast('★ Achievement: ' + a.name);
      GA.audio.sfx('relic');
    }
  }

  // ---- run lifecycle ---------------------------------------------------------
  function beginRun(charId, seed, depth) {
    app.run = GA.state.newRun(charId, GA.rng.normalizeSeedCode(seed), depth);
    app.newAchievements = [];
    app.screen = 'map';
    app.overlay = null;
    GA.audio.setAct(1);
    GA.audio.startMusic(1);
    GA.state.saveRun(app.run);
    render();
  }

  function finishRun(victory) {
    var run = app.run;
    var score = GA.state.scoreRun(run, victory);
    GA.state.recordHistory(run, victory, score.total);
    GA.state.clearSavedRun();
    if (victory) {
      checkAchievement('heartbreaker');
      checkAchievement('win-' + run.charId);
      if (run.depth >= 5) checkAchievement('depth-5');
      if (run.depth >= 10) checkAchievement('depth-10');
      if (Date.now() - run.startedAt < 25 * 60 * 1000) {
        checkAchievement('speedrun');
      }
      var curses = run.deck.filter(function (c) {
        return GA.cards.defOf(c).ch === 'curse';
      }).length;
      if (curses >= 3) checkAchievement('cursed');
      GA.audio.sfx('victory');
    } else {
      GA.audio.sfx('death');
    }
    if (run.relics.length >= 10) checkAchievement('relic-hoard');
    if (run.stats.cardsRemoved >= 5) checkAchievement('thin-deck');
    if (run.gold >= 500) checkAchievement('rich');
    var discovered = Object.keys(GA.state.meta.discovered).length;
    if (discovered >= 60) checkAchievement('collector');
    if (discovered >= 84) checkAchievement('full-atlas');
    app.pending = { victory: victory, score: score };
    app.screen = 'summary';
    app.overlay = null;
    render();
  }

  // ---- travel -------------------------------------------------------------------
  function travel(nodeId) {
    var run = app.run;
    var node = run.map.nodes[nodeId];
    if (!node) return;
    run.nodeId = nodeId;
    run.floor = node.floor;
    node.visited = true;
    run.visited.push(nodeId);
    run.stats.floors += 1;
    GA.audio.sfx('step');
    GA.audio.setAct(run.act);

    switch (node.type) {
      case 'battle': case 'elite': case 'boss':
        startBattle(node.type);
        break;
      case 'rest': app.screen = 'rest'; render(); break;
      case 'shop':
        run.shopStock = generateShop(run);
        app.screen = 'shop'; render();
        break;
      case 'treasure': {
        var relicId = GA.state.randomRelic(run,
          ['common', 'uncommon', 'rare']);
        if (relicId && GA.state.addRelic(run, relicId)) {
          toast('Treasure: ' + GA.relics.byId[relicId].name);
          GA.audio.sfx('relic');
        } else {
          GA.state.gainGold(run, 75);
          toast('Treasure: +75 Gold');
        }
        backToMap();
        break;
      }
      case 'event': {
        var pool = GA.events.all.filter(function (e) {
          return e.acts.indexOf(run.act) >= 0;
        });
        var event = run.streams.pick('events', pool);
        run.eventState = { event: event, outcome: null };
        run.stats.eventsSeen += 1;
        app.screen = 'event'; render();
        break;
      }
    }
    GA.state.saveRun(run);
  }

  function backToMap() {
    app.screen = 'map';
    app.overlay = null;
    if (app.run) GA.state.saveRun(app.run);
    render();
  }

  function startBattle(kind) {
    var run = app.run;
    var table = GA.enemies.encounters[run.act][kind];
    var group = run.streams.pick('enemies', table);
    run.combat = GA.combat.startCombat(run, group, kind);
    app.screen = 'battle';
    render();
  }

  function afterBattle() {
    var run = app.run;
    var combat = run.combat;
    if (!combat.victory) { finishRun(false); return; }
    checkAchievement('first-blood');
    if (combat.kind === 'elite') {
      run.stats.elites += 1;
      checkAchievement('elite-hunter');
    }
    if (combat.kind === 'boss') {
      run.stats.bosses += 1;
      if (run.act === 1) checkAchievement('act-one');
      if (run.act === 2) checkAchievement('act-two');
      if (combat.damageTakenThisCombat === 0) {
        checkAchievement('flawless-boss');
      }
    }
    if (run.hp === 1) checkAchievement('one-hp');
    if (combat.damageThisTurn >= 100 ||
        run.stats.maxDamageTurn >= 100) checkAchievement('big-turn');
    if (combat.emberDetonated >= 10) checkAchievement('ember-master');
    if (combat.flowTriggers >= 5) checkAchievement('flow-state');
    if (combat.thorn >= 15) checkAchievement('thorn-royal');

    var goldBase = combat.kind === 'boss' ? 90
      : combat.kind === 'elite' ? 45 : 18;
    var gold = goldBase + run.streams.int('rewards', 0, 14);
    if (GA.state.hasRelic(run, 'golden-ink')) gold = Math.round(gold * 1.25);
    GA.state.gainGold(run, gold);
    GA.audio.sfx('coin');
    if (GA.state.hasRelic(run, 'field-flask')) GA.state.heal(run, 4);

    var potion = null;
    var potionChance = GA.state.hasRelic(run, 'sailors-knot') ? 0.7 : 0.35;
    if (run.potions.length < 3 &&
        run.streams.chance('rewards', potionChance)) {
      potion = GA.state.randomPotion(run);
      GA.state.addPotion(run, potion);
    }

    var relic = null;
    if (combat.kind === 'elite' || combat.kind === 'boss') {
      relic = GA.state.randomRelic(run,
        combat.kind === 'boss' ? ['boss', 'rare'] : ['common', 'uncommon', 'rare']);
      if (relic) {
        GA.state.addRelic(run, relic);
        GA.audio.sfx('relic');
      }
    }

    var count = 3;
    if (GA.state.hasRelic(run, 'kings-margin')) count += 1;
    if (GA.state.hasRelic(run, 'heart-of-ink')) count -= 1;
    var forceRarity = combat.kind === 'boss' ? 'rare' : null;
    if (app.pending && app.pending.rareReward) forceRarity = 'rare';
    run.pendingReward = {
      title: combat.kind === 'boss' ? 'Boss Defeated!'
        : combat.kind === 'elite' ? 'Elite Defeated!' : 'Victory!',
      gold: gold, potion: potion, relic: relic,
      cards: GA.state.rollCardRewards(run, Math.max(1, count), forceRarity),
      skipGold: 12,
      afterBoss: combat.kind === 'boss',
    };
    app.pending = null;
    app.screen = 'reward';
    render();
  }

  function afterReward() {
    var run = app.run;
    var reward = run.pendingReward;
    run.pendingReward = null;
    if (reward && reward.afterBoss) {
      if (run.act >= 3) { finishRun(true); return; }
      // Boss relic choice, then the next act.
      var choices = [];
      var pool = GA.relics.all.filter(function (r) {
        return (r.tier === 'boss' || r.tier === 'rare') &&
          !GA.state.hasRelic(run, r.id);
      });
      while (choices.length < 3 && pool.length) {
        var pick = run.streams.pick('rewards', pool);
        choices.push(pick.id);
        pool = pool.filter(function (r) { return r.id !== pick.id; });
      }
      if (choices.length) {
        app.pending = { choices: choices, title: 'The Guardian’s Hoard',
          nextAct: true };
        app.screen = 'relic-choice';
        render();
        return;
      }
      nextAct();
      return;
    }
    backToMap();
  }

  function nextAct() {
    var run = app.run;
    run.act += 1;
    run.floor = 0;
    run.nodeId = null;
    run.visited = [];
    run.map = GA.map.generateMap(run.streams, run.act);
    var healAmt = GA.state.hasRelic(run, 'atlas-shard')
      ? run.maxHp : Math.floor(run.maxHp * 0.5);
    GA.state.heal(run, healAmt);
    GA.audio.setAct(run.act);
    toast(GA.enemies.acts[run.act - 1].name);
    backToMap();
  }

  // ---- shop ---------------------------------------------------------------------
  function generateShop(run) {
    var discount = GA.state.hasRelic(run, 'merchants-scale') ? 0.8 : 1;
    if (run.depth >= 6) discount *= 1.15;
    function price(base) { return Math.round(base * discount); }
    var cards = [];
    var rarities = ['common', 'common', 'uncommon', 'uncommon', 'rare'];
    rarities.forEach(function (rarity) {
      var pool = GA.cards.rewardPool(run.charId, rarity);
      var card = run.streams.pick('shop', pool);
      var base = rarity === 'rare' ? 150 : rarity === 'uncommon' ? 85 : 50;
      cards.push({ id: card.id, price: price(base +
        run.streams.int('shop', -8, 12)), sold: false });
    });
    // One colorless card on the shelf.
    var colorless = GA.cards.all.filter(function (c) { return c.ch === 'any'; });
    cards.push({ id: run.streams.pick('shop', colorless).id,
      price: price(95), sold: false });
    var relics = [];
    for (var i = 0; i < 2; i++) {
      var rid = GA.state.randomRelic(run, ['common', 'uncommon', 'rare']);
      if (rid && !relics.some(function (r) { return r.id === rid; })) {
        relics.push({ id: rid, price: price(140 +
          run.streams.int('shop', 0, 60)), sold: false });
      }
    }
    var potions = [];
    for (var j = 0; j < 3; j++) {
      potions.push({ id: GA.state.randomPotion(run),
        price: price(48), sold: false });
    }
    return { cards: cards, relics: relics, potions: potions };
  }

  // ---- events ----------------------------------------------------------------------
  function resolveEventChoice(index) {
    var run = app.run;
    var event = run.eventState.event;
    var choice = event.choices[index];
    var notes = [];
    var fightAfter = null;
    choice.fx.forEach(function (op) {
      switch (op[0]) {
        case 'nothing': notes.push('You walk on.'); break;
        case 'gold':
          if (op[1] < 0 && run.gold < -op[1]) {
            notes.push('You cannot afford it; the atlas takes what you have.');
            GA.state.gainGold(run, -run.gold);
          } else {
            GA.state.gainGold(run, op[1]);
            notes.push((op[1] > 0 ? '+' : '') + op[1] + ' Gold.');
          }
          break;
        case 'heal': notes.push('Healed ' + GA.state.heal(run, op[1]) + ' HP.'); break;
        case 'healPct':
          notes.push('Healed ' +
            GA.state.heal(run, Math.floor(run.maxHp * op[1] / 100)) + ' HP.');
          break;
        case 'healFull': run.hp = run.maxHp; notes.push('Healed to full.'); break;
        case 'hurt':
          run.hp = Math.max(1, run.hp - op[1]);
          notes.push('Lost ' + op[1] + ' HP.');
          break;
        case 'maxHp':
          run.maxHp = Math.max(20, run.maxHp + op[1]);
          if (op[1] > 0) run.hp += op[1];
          run.hp = Math.min(run.hp, run.maxHp);
          notes.push((op[1] > 0 ? '+' : '') + op[1] + ' Max HP.');
          break;
        case 'relic': {
          var rid = GA.state.randomRelic(run, ['common', 'uncommon', 'rare']);
          if (rid && GA.state.addRelic(run, rid)) {
            notes.push('Relic: ' + GA.relics.byId[rid].name + '.');
            GA.audio.sfx('relic');
          } else { GA.state.gainGold(run, 60); notes.push('+60 Gold.'); }
          break;
        }
        case 'potion': {
          var pid = GA.state.randomPotion(run);
          if (GA.state.addPotion(run, pid)) {
            notes.push('Potion: ' + GA.potions.byId[pid].name + '.');
          } else notes.push('Your potion belt is full.');
          break;
        }
        case 'curse':
          run.deck.push(GA.cards.instantiate(op[1]));
          notes.push('Curse added: ' + GA.cards.byId[op[1]].name + '.');
          break;
        case 'rareCard': case 'colorlessCard': {
          var pool = op[0] === 'rareCard'
            ? GA.cards.rewardPool(run.charId, 'rare')
            : GA.cards.all.filter(function (c) { return c.ch === 'any'; });
          var card = run.streams.pick('events', pool);
          run.deck.push(GA.cards.instantiate(card.id));
          GA.state.discoverCard(card.id);
          run.stats.cardsTaken += 1;
          notes.push('Card gained: ' + card.name + '.');
          break;
        }
        case 'upgradeRandom': {
          var ups = run.deck.filter(function (c) {
            return !c.up && GA.cards.defOf(c).up;
          });
          if (ups.length) {
            var u = run.streams.pick('events', ups);
            u.up = true;
            run.stats.cardsUpgraded += 1;
            notes.push('Upgraded ' + GA.cards.defOf(u).name + '.');
          } else notes.push('Nothing left to upgrade.');
          break;
        }
        case 'upgradeCard':
          app.pending = { type: 'event-upgrade' };
          app.overlay = GA.screens.deckPickerHTML(run,
            'Choose a card to upgrade', 'picker-upgrade', function (c) {
              return !c.up && !!GA.cards.defOf(c).up;
            });
          break;
        case 'removeCard':
          app.pending = { type: 'event-remove' };
          app.overlay = GA.screens.deckPickerHTML(run,
            'Choose a card to remove', 'picker-remove');
          break;
        case 'tradeCard':
          app.pending = { type: 'event-trade' };
          app.overlay = GA.screens.deckPickerHTML(run,
            'Trade away which card?', 'picker-remove');
          break;
        case 'duplicateCard': {
          var src = run.streams.pick('events', run.deck);
          run.deck.push(GA.cards.instantiate(src.id, src.up));
          notes.push('Duplicated ' + GA.cards.defOf(src).name + '.');
          break;
        }
        case 'fightElite': fightAfter = 'elite'; break;
        case 'fightEliteRare':
          fightAfter = 'elite';
          app.pending = { rareReward: true };
          break;
        case 'gambleShrine':
          if (run.gold < 50) {
            notes.push('The shrine ignores empty pockets.');
          } else {
            GA.state.gainGold(run, -50);
            if (run.streams.chance('events', 0.5)) {
              var grid = GA.state.randomRelic(run,
                ['common', 'uncommon', 'rare']);
              if (grid && GA.state.addRelic(run, grid)) {
                notes.push('The shrine gives: ' +
                  GA.relics.byId[grid].name + '!');
                GA.audio.sfx('relic');
              }
            } else {
              notes.push('The shrine takes. That was the deal.');
            }
          }
          break;
      }
    });
    if (fightAfter) {
      startBattle(fightAfter);
      return;
    }
    run.eventState.outcome = notes.join(' ') || 'It is done.';
    render();
  }

  // ---- battle input ------------------------------------------------------------------
  function clickHandCard(uid) {
    var run = app.run, combat = run.combat;
    var inst = combat.hand.filter(function (c) { return c.uid === uid; })[0];
    if (!inst) return;
    if (!GA.combat.canPlay(combat, inst)) { GA.audio.sfx('error'); return; }
    var alive = combat.enemies.filter(function (e) { return e.hp > 0; });
    if (GA.cards.needsTarget(inst) && alive.length > 1) {
      combat.selectedUid = combat.selectedUid === uid ? null : uid;
      GA.audio.sfx('click');
      render();
      return;
    }
    GA.combat.playCard(combat, inst, alive[0] || null);
    afterPlay();
  }

  function clickEnemy(enemyUid) {
    var run = app.run, combat = run.combat;
    if (combat.selectedUid === null) return;
    var inst = combat.hand.filter(function (c) {
      return c.uid === combat.selectedUid;
    })[0];
    var enemy = combat.enemies.filter(function (e) {
      return e.uid === enemyUid;
    })[0];
    if (!inst || !enemy || enemy.hp <= 0) return;
    GA.combat.playCard(combat, inst, enemy);
    afterPlay();
  }

  function afterPlay() {
    var combat = app.run.combat;
    render();
    if (combat.over) {
      setTimeout(afterBattle, 900);
    }
  }

  function endTurn() {
    var combat = app.run.combat;
    if (!combat || combat.over) return;
    GA.combat.endTurn(combat);
    render();
    if (combat.over) setTimeout(afterBattle, 900);
  }

  // ---- actions ---------------------------------------------------------------------------
  function handleAction(action, el) {
    var run = app.run;
    GA.audio.unlock();
    switch (action) {
      case 'new-run':
        app.screen = 'select';
        app.select.seed = GA.rng.randomSeedCode();
        render(); break;
      case 'daily':
        app.select.seed = GA.rng.dailySeedCode();
        app.screen = 'select'; render(); break;
      case 'continue': {
        var loaded = GA.state.loadRun();
        if (loaded) { app.run = loaded; app.screen = 'map'; render(); }
        break;
      }
      case 'title': app.screen = 'title'; app.overlay = null; render(); break;
      case 'pick-char': app.select.charId = el.dataset.char; render(); break;
      case 'random-seed':
        app.select.seed = GA.rng.randomSeedCode(); render(); break;
      case 'begin': {
        var seedInput = document.getElementById('seed-input');
        var depthSelect = document.getElementById('depth-select');
        beginRun(app.select.charId,
          seedInput ? seedInput.value : app.select.seed,
          depthSelect ? parseInt(depthSelect.value, 10) : 0);
        break;
      }
      case 'replay-seed':
        app.select.charId = el.dataset.char;
        app.select.seed = el.dataset.seed;
        app.screen = 'select'; render(); break;
      case 'travel': travel(el.dataset.node); break;
      case 'end-turn': endTurn(); break;
      case 'deck':
        if (run) { app.overlay = GA.screens.deckViewHTML(run); render(); }
        break;
      case 'map':
        if (run && app.screen !== 'battle') backToMap();
        else if (run) toast('Finish the battle first.');
        break;
      case 'pause':
        if (run) { app.overlay = GA.screens.pauseHTML(run); render(); }
        break;
      case 'close-overlay': app.overlay = null; render(); break;
      case 'glossary':
        app.overlay = GA.screens.glossaryHTML(); render(); break;
      case 'save-title':
        if (run) GA.state.saveRun(run);
        app.screen = 'title'; app.overlay = null; render(); break;
      case 'abandon':
        GA.state.clearSavedRun();
        app.run = null; app.screen = 'title'; app.overlay = null;
        render(); break;
      case 'take-card': {
        var id = el.dataset.card;
        run.deck.push(GA.cards.instantiate(id));
        run.stats.cardsTaken += 1;
        GA.state.discoverCard(id);
        GA.audio.sfx('play');
        afterReward();
        break;
      }
      case 'skip-card':
        GA.state.gainGold(run, run.pendingReward.skipGold);
        GA.audio.sfx('coin');
        afterReward();
        break;
      case 'take-relic': {
        GA.state.addRelic(run, el.dataset.relic);
        GA.audio.sfx('relic');
        var wasNextAct = app.pending && app.pending.nextAct;
        app.pending = null;
        if (wasNextAct) nextAct(); else backToMap();
        break;
      }
      case 'buy-card': case 'buy-relic': case 'buy-potion': {
        var kind = action.slice(4) + 's';
        var item = run.shopStock[kind][parseInt(el.dataset.i, 10)];
        if (!item || item.sold) break;
        if (run.gold < item.price) {
          toast('Not enough Gold.'); GA.audio.sfx('error'); break;
        }
        if (kind === 'potions' && run.potions.length >= 3) {
          toast('Potion belt is full.'); break;
        }
        GA.state.gainGold(run, -item.price);
        item.sold = true;
        if (kind === 'cards') {
          run.deck.push(GA.cards.instantiate(item.id));
          run.stats.cardsTaken += 1;
          GA.state.discoverCard(item.id);
        } else if (kind === 'relics') GA.state.addRelic(run, item.id);
        else GA.state.addPotion(run, item.id);
        GA.audio.sfx('coin');
        render();
        break;
      }
      case 'remove-service': {
        var cost = GA.state.hasRelic(run, 'paper-crane')
          ? Math.ceil(run.removalCost / 2) : run.removalCost;
        if (run.gold < cost) {
          toast('Not enough Gold.'); GA.audio.sfx('error'); break;
        }
        app.pending = { type: 'shop-remove', cost: cost };
        app.overlay = GA.screens.deckPickerHTML(run,
          'Remove a card (' + cost + ' Gold)', 'picker-remove');
        render();
        break;
      }
      case 'leave-shop': backToMap(); break;
      case 'rest-heal': {
        var amt = Math.floor(run.maxHp * (run.depth >= 4 ? 0.25 : 0.3));
        GA.state.heal(run, amt);
        GA.audio.sfx('heal');
        toast('Rested: +' + amt + ' HP');
        backToMap();
        break;
      }
      case 'rest-smith':
        app.pending = { type: 'rest-upgrade' };
        app.overlay = GA.screens.deckPickerHTML(run,
          'Choose a card to upgrade', 'picker-upgrade', function (c) {
            return !c.up && !!GA.cards.defOf(c).up;
          });
        render();
        break;
      case 'event-choice':
        resolveEventChoice(parseInt(el.dataset.i, 10));
        break;
      case 'event-done': backToMap(); break;
      case 'picker-remove': {
        var uid = parseInt(el.dataset.uid, 10);
        var idx = run.deck.findIndex(function (c) { return c.uid === uid; });
        if (idx >= 0) {
          var removed = run.deck.splice(idx, 1)[0];
          run.stats.cardsRemoved += 1;
          toast('Removed ' + GA.cards.defOf(removed).name);
        }
        var pending = app.pending;
        app.pending = null;
        app.overlay = null;
        if (pending && pending.type === 'shop-remove') {
          GA.state.gainGold(run, -pending.cost);
          run.removalCost += 25;
          GA.audio.sfx('coin');
          render();
        } else if (pending && pending.type === 'event-trade') {
          var pool = GA.cards.rewardPool(run.charId, 'uncommon')
            .concat(GA.cards.rewardPool(run.charId, 'common'));
          var gained = run.streams.pick('events', pool);
          run.deck.push(GA.cards.instantiate(gained.id));
          run.eventState.outcome = 'Traded for ' + gained.name + '.';
          render();
        } else if (pending && pending.type === 'event-remove') {
          run.eventState.outcome = 'The page dissolves. Your deck is ' +
            'lighter.';
          render();
        } else render();
        break;
      }
      case 'picker-upgrade': {
        var uuid = parseInt(el.dataset.uid, 10);
        var inst = run.deck.filter(function (c) {
          return c.uid === uuid;
        })[0];
        if (inst) {
          inst.up = true;
          run.stats.cardsUpgraded += 1;
          toast('Upgraded ' + GA.cards.defOf(inst).name + '+');
          GA.audio.sfx('relic');
        }
        var p2 = app.pending;
        app.pending = null;
        app.overlay = null;
        if (p2 && p2.type === 'rest-upgrade') backToMap();
        else if (p2 && p2.type === 'event-upgrade') {
          run.eventState.outcome = 'The page shines with new ink.';
          render();
        } else render();
        break;
      }
      case 'compendium': app.screen = 'compendium'; render(); break;
      case 'achievements': app.screen = 'achievements'; render(); break;
      case 'stats': app.screen = 'stats'; render(); break;
      case 'settings': app.screen = 'settings'; render(); break;
      case 'help': app.screen = 'help'; render(); break;
      case 'theme':
        GA.state.meta.settings.theme = el.dataset.theme;
        GA.state.saveMeta();
        applySettings();
        render();
        break;
    }
  }

  function applySettings() {
    var s = GA.state.meta.settings;
    document.documentElement.dataset.theme = s.theme;
    document.body.classList.toggle('big-text', !!s.bigText);
    document.body.classList.toggle('reduced-motion', !!s.reducedMotion);
    document.body.classList.toggle('no-shake', !s.shake);
    GA.audio.configure(s);
  }

  // ---- screenshot states ---------------------------------------------------------------------
  // Deterministic rich mid-run states for the four dossier screenshots.
  // Real run state through the real UI — never a mock.
  function setupShot(name) {
    if (name === 'select') {
      app.select = { charId: 'ilya', seed: 'TIDE-ATLAS-777', depth: 0 };
      app.screen = 'select';
      render();
      return;
    }
    if (name === 'battle') {
      var run = GA.state.newRun('ilya', 'TIDE-ATLAS-777', 0);
      run.act = 2; run.floor = 8; run.gold = 214;
      run.hp = 47; run.maxHp = 74;
      ['moonlit-abacus', 'brass-compass', 'tide-ledger', 'wax-seal',
        'golden-ink', 'ember-lantern', 'merchants-scale'].forEach(
        function (id) { if (!GA.state.hasRelic(run, id)) run.relics.push(id); });
      run.potions = ['p-energy', 'p-bomb', 'p-heal'];
      ['ilya-maelstrom', 'ilya-venom', 'ilya-abacus', 'any-master',
        'ilya-drown', 'ilya-still'].forEach(function (id) {
        run.deck.push(GA.cards.instantiate(id, id === 'ilya-maelstrom'));
      });
      app.run = run;
      run.combat = GA.combat.startCombat(run,
        ['leviathan-spawn', 'index-eel'], 'elite');
      var combat = run.combat;
      combat.turn = 4;
      combat.energy = 2;
      combat.player.block = 9;
      GA.combat.addStatus(combat, combat.player, 'dex', 1, true);
      combat.flow = 2;
      combat.hand = ['ilya-maelstrom', 'ilya-venom', 'ilya-study',
        'ilya-ripple', 'ilya-guard'].map(function (id, i) {
        return GA.cards.instantiate(id, i === 0);
      });
      combat.draw = run.deck.slice(0, 11).map(function (c) {
        return { uid: c.uid, id: c.id, up: c.up };
      });
      combat.discard = run.deck.slice(0, 6).map(function (c) {
        return { uid: c.uid + 5000, id: c.id, up: c.up };
      });
      combat.enemies[0].hp = 63;
      combat.enemies[0].intent = combat.enemies[0].def.moves.filter(
        function (m) { return m.id === 'thrash'; })[0];
      GA.combat.addStatus(combat, combat.enemies[0], 'venom', 4);
      combat.enemies[1].hp = 31;
      combat.enemies[1].intent = combat.enemies[1].def.moves.filter(
        function (m) { return m.id === 'coil'; })[0];
      GA.combat.addStatus(combat, combat.enemies[1], 'weak', 1);
      app.screen = 'battle';
      render();
      return;
    }
    if (name === 'map') {
      var mrun = GA.state.newRun('sera', 'ASH-TERRACE-421', 0);
      mrun.gold = 168; mrun.hp = 58; mrun.maxHp = 81;
      ['brass-compass', 'field-flask', 'torn-glove', 'ember-lantern']
        .forEach(function (id) { mrun.relics.push(id); });
      mrun.potions = ['p-block', 'p-str'];
      for (var i = 0; i < 7; i++) {
        mrun.deck.push(GA.cards.instantiate(
          ['sera-wall', 'sera-bash', 'sera-flurry', 'any-scout'][i % 4]));
      }
      // Walk a plausible route two-thirds up the act.
      var current = null;
      for (var step = 0; step < 9; step++) {
        var options = GA.map.reachable(mrun.map, current);
        if (!options.length) break;
        current = options[Math.floor(options.length / 2)];
        mrun.map.nodes[current].visited = true;
        mrun.visited.push(current);
      }
      mrun.nodeId = current;
      mrun.floor = mrun.map.nodes[current].floor;
      app.run = mrun;
      app.screen = 'map';
      render();
      return;
    }
    if (name === 'shop') {
      var srun = GA.state.newRun('voss', 'THORN-INDEX-909', 0);
      srun.act = 2; srun.floor = 7; srun.gold = 342;
      srun.hp = 52; srun.maxHp = 70;
      ['brass-compass', 'thorn-crown'].forEach(function (id) {
        srun.relics.push(id);
      });
      srun.potions = ['p-venom'];
      app.run = srun;
      srun.shopStock = generateShop(srun);
      app.screen = 'shop';
      render();
      return;
    }
    render();
  }

  // ---- boot -------------------------------------------------------------------------------------
  function boot() {
    applySettings();
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot) { setupShot(shot); }
    else render();

    document.addEventListener('click', function (ev) {
      var actionEl = ev.target.closest('[data-action]');
      if (actionEl && !actionEl.disabled) {
        handleAction(actionEl.dataset.action, actionEl);
        return;
      }
      var potionEl = ev.target.closest('[data-potion]');
      if (potionEl && app.screen === 'battle') {
        var combat = app.run.combat;
        var alive = combat.enemies.filter(function (e) { return e.hp > 0; });
        GA.combat.usePotion(combat, potionEl.dataset.potion, alive[0]);
        afterPlay();
        return;
      }
      var handEl = ev.target.closest('.hand-slot');
      if (handEl && app.screen === 'battle') {
        clickHandCard(parseInt(handEl.dataset.uid, 10));
        return;
      }
      var enemyEl = ev.target.closest('.enemy');
      if (enemyEl && app.screen === 'battle') {
        clickEnemy(parseInt(enemyEl.dataset.enemy, 10));
      }
    });

    document.addEventListener('change', function (ev) {
      var filter = ev.target.dataset && ev.target.dataset.filter;
      if (filter) {
        app.compendiumFilter[filter] = ev.target.value;
        render();
        return;
      }
      var setting = ev.target.dataset && ev.target.dataset.setting;
      if (setting) {
        var s = GA.state.meta.settings;
        if (ev.target.type === 'checkbox') s[setting] = ev.target.checked;
        else s[setting] = parseInt(ev.target.value, 10) / 100;
        GA.state.saveMeta();
        applySettings();
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (app.overlay) { app.overlay = null; render(); }
        else if (app.screen === 'battle' &&
            app.run.combat.selectedUid !== null) {
          app.run.combat.selectedUid = null; render();
        } else if (app.run && app.screen !== 'title') {
          app.overlay = GA.screens.pauseHTML(app.run); render();
        }
        return;
      }
      if (app.screen !== 'battle' || app.overlay) {
        if ((ev.key === 'm' || ev.key === 'M') && app.run &&
            app.screen === 'map') { /* already here */ }
        return;
      }
      var combat = app.run.combat;
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        endTurn();
      } else if (/^[1-9]$/.test(ev.key)) {
        var inst = combat.hand[parseInt(ev.key, 10) - 1];
        if (inst) clickHandCard(inst.uid);
      } else if (ev.key === 'd' || ev.key === 'D') {
        app.overlay = GA.screens.deckViewHTML(app.run); render();
      }
    });

    document.addEventListener('pointerdown', function () {
      GA.audio.unlock();
    }, { once: true });
  }

  GA.app = app;
  GA.main = { boot: boot, render: render, setupShot: setupShot,
    beginRun: beginRun, travel: travel, endTurn: endTurn,
    clickHandCard: clickHandCard, finishRun: finishRun };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else boot();
})();
