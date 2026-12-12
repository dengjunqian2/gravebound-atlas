// Gravebound Atlas — the turn engine.
// Pure-ish logic, separable from rendering so it can be probed headlessly:
// piles, energy, statuses, enemy intent selection and execution, block
// expiry, venom/bleed tick order, win/lose detection, and the combat log.
// Intent badges promise exact numbers; execution resolves those numbers.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  var enemyUid = 1;

  function makeEnemy(run, defId, kind) {
    var def = GA.enemies.byId[defId];
    var hp = run.streams.int('enemies', def.hp[0], def.hp[1]);
    if (kind === 'elite' && run.depth >= 1) hp = Math.round(hp * 1.1);
    if (kind === 'boss' && run.depth >= 5) hp = Math.round(hp * 1.12);
    // Later floors hit a little harder; act scaling keeps pressure honest.
    var scale = 1 + (run.act - 1) * 0.08 + Math.max(0, run.floor - 6) * 0.012;
    hp = Math.round(hp * scale);
    return {
      uid: enemyUid++, defId: defId, def: def, name: def.name,
      hp: hp, maxHp: hp, block: 0, status: {}, intent: null,
      lastMoves: [], charged: false, phase: 1, turnsAlive: 0,
      dmgBonus: (run.depth >= 3 ? 1 : 0) +
        (kind === 'elite' && run.depth >= 8 ? 2 : 0),
    };
  }

  function statusOf(unit) { return unit.status; }
  function getStatus(unit, key) { return unit.status[key] || 0; }
  function addStatus(combat, unit, key, n, isPlayer) {
    if (n > 0 && isDebuff(key) && getStatus(unit, 'artifact') > 0) {
      unit.status.artifact -= 1;
      log(combat, (isPlayer ? 'You' : unit.name) +
        ' negates ' + key + ' with Artifact.');
      floatText(combat, isPlayer ? 'player' : unit.uid, 'Artifact!', 'buff');
      return false;
    }
    unit.status[key] = Math.max(0, getStatus(unit, key) + n);
    if (unit.status[key] === 0) delete unit.status[key];
    return true;
  }
  function isDebuff(key) {
    return ['weak', 'frail', 'exposed', 'venom', 'bleed'].indexOf(key) >= 0;
  }

  function log(combat, text) {
    combat.log.push(text);
    if (combat.log.length > 80) combat.log.shift();
  }
  function floatText(combat, target, text, cls) {
    combat.floaters.push({ target: target, text: text, cls: cls || '' });
  }

  // ---- damage primitives -----------------------------------------------------
  // Attack damage after Strength / Weak / Exposed, before Block.
  function attackDamage(base, attackerStatus, defenderStatus) {
    var dmg = base + getStatus(attackerStatus, 'str');
    if (getStatus(attackerStatus, 'weak') > 0) dmg = Math.floor(dmg * 0.75);
    if (getStatus(defenderStatus, 'exposed') > 0) {
      dmg = Math.floor(dmg * 1.5);
    }
    return Math.max(0, dmg);
  }

  function damageEnemy(combat, enemy, amount, opts) {
    opts = opts || {};
    if (!enemy || enemy.hp <= 0) return 0;
    var dmg = amount;
    if (getStatus(enemy, 'intangible') > 0 && dmg > 0) dmg = 1;
    var blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    var hpLoss = dmg - blocked;
    enemy.hp -= hpLoss;
    combat.run.stats.damageDealt += hpLoss;
    combat.damageThisTurn += hpLoss;
    if (hpLoss > 0) {
      floatText(combat, enemy.uid, '-' + hpLoss, opts.cls || 'dmg');
    } else if (blocked > 0) {
      floatText(combat, enemy.uid, 'Blocked', 'block');
    }
    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      combat.run.stats.slain += 1;
      log(combat, enemy.name + ' is torn from the atlas.');
      floatText(combat, enemy.uid, 'Slain!', 'kill');
      if (combat.powers.killHeal) {
        GA.state.heal(combat.run, combat.powers.killHeal);
      }
      checkVictory(combat);
    }
    return hpLoss;
  }

  function damagePlayer(combat, amount, sourceEnemy) {
    var run = combat.run;
    var dmg = amount;
    if (getStatus(combat.player, 'intangible') > 0 && dmg > 0) dmg = 1;
    var blocked = Math.min(combat.player.block, dmg);
    combat.player.block -= blocked;
    var hpLoss = dmg - blocked;
    if (hpLoss > 0) {
      run.hp -= hpLoss;
      run.stats.damageTaken += hpLoss;
      combat.damageTakenThisCombat += hpLoss;
      floatText(combat, 'player', '-' + hpLoss, 'hurt');
      if (run.hp <= 0) {
        if (GA.state.hasRelic(run, 'phoenix-quill') && !run.phoenixUsed) {
          run.phoenixUsed = true;
          run.hp = 10;
          log(combat, 'The Phoenix Quill rewrites your ending: 10 HP.');
          floatText(combat, 'player', 'Reborn!', 'buff');
        } else {
          run.hp = 0;
          combat.over = true;
          combat.victory = false;
          log(combat, 'The atlas redraws you. Run over.');
        }
      }
    } else if (blocked > 0) {
      floatText(combat, 'player', 'Blocked', 'block');
    }
    // Thorns answer every hit, per hit.
    if (sourceEnemy && sourceEnemy.hp > 0) {
      var thorns = getStatus(combat.player, 'thorns');
      if (thorns > 0) {
        var reflected = combat.powers.thornsDouble ? thorns * 2 : thorns;
        damageEnemy(combat, sourceEnemy, reflected, { cls: 'thorn' });
      }
    }
    return hpLoss;
  }

  function gainBlock(combat, n, isPlayer, enemy) {
    if (isPlayer) {
      var amount = n + getStatus(combat.player, 'dex');
      if (getStatus(combat.player, 'frail') > 0) {
        amount = Math.floor(amount * 0.75);
      }
      amount = Math.max(0, amount);
      combat.player.block += amount;
      floatText(combat, 'player', '+' + amount + ' Block', 'block');
      if (combat.powers.blockPing && amount > 0) {
        var alive = combat.enemies.filter(function (e) { return e.hp > 0; });
        if (alive.length) {
          var target = combat.run.streams.pick('combat', alive);
          damageEnemy(combat, target, combat.powers.blockPing);
        }
      }
      return amount;
    }
    enemy.block += n;
    floatText(combat, enemy.uid, '+' + n + ' Block', 'block');
    return n;
  }

  // ---- piles -------------------------------------------------------------------
  function drawCards(combat, n) {
    var drawn = 0;
    for (var i = 0; i < n; i++) {
      if (combat.hand.length >= 10) break;
      if (!combat.draw.length) {
        if (!combat.discard.length) break;
        combat.draw = combat.run.streams.shuffle('combat', combat.discard);
        combat.discard = [];
        log(combat, 'Discard pile reshuffled into the draw pile.');
        GA.audio.sfx('shuffle');
      }
      combat.hand.push(combat.draw.pop());
      drawn++;
    }
    if (drawn) GA.audio.sfx('draw');
    return drawn;
  }

  function discardCard(combat, inst, voluntary) {
    var idx = combat.hand.indexOf(inst);
    if (idx >= 0) combat.hand.splice(idx, 1);
    combat.discard.push(inst);
    if (voluntary) {
      combat.discardedThisTurn += 1;
      // Ilya's Flow: discarding on her own turn builds rhythm.
      if (combat.run.charId === 'ilya') {
        combat.flow += 1;
        var need = combat.powers.flowPlus ? 2 : 3;
        if (combat.flow >= need) {
          combat.flow = 0;
          combat.flowTriggers += 1;
          combat.energy += combat.powers.flowPlus ? 2 : 1;
          drawCards(combat, 1);
          floatText(combat, 'player', 'Flow!', 'buff');
          log(combat, 'Flow: draw 1, gain Energy.');
        }
      }
      if (combat.powers.discardPing) {
        var alive = combat.enemies.filter(function (e) { return e.hp > 0; });
        if (alive.length) {
          damageEnemy(combat,
            combat.run.streams.pick('combat', alive),
            combat.powers.discardPing);
        }
      }
    }
  }

  // ---- enemy intents -------------------------------------------------------------
  function chooseIntent(combat, enemy) {
    var moves = enemy.def.moves.slice();
    // Scripted opener.
    if (enemy.turnsAlive === 0) {
      var opener = moves.filter(function (m) { return m.opener; })[0];
      if (opener) return opener;
    }
    // Charged mega-move fires next.
    if (enemy.charged) {
      var charged = moves.filter(function (m) { return m.charged; })[0];
      if (charged) { enemy.charged = false; return charged; }
    }
    var pool = moves.filter(function (m) {
      if (m.opener && enemy.turnsAlive > 0) return false;
      if (m.charged) return false;
      if (m.once && enemy.lastMoves.indexOf(m.id) >= 0) return false;
      if (m.belowHalf && enemy.hp > enemy.maxHp / 2) return false;
      // Anti-repeat: never the same move three times running.
      var last = enemy.lastMoves;
      if (last.length >= 2 && last[last.length - 1] === m.id &&
          last[last.length - 2] === m.id) return false;
      return true;
    });
    if (!pool.length) pool = moves;
    // Boss phase 2: the Atlas Heart redraws its pattern at half health.
    if (enemy.def.phase2 && enemy.phase === 1 &&
        enemy.hp <= enemy.maxHp / 2) {
      enemy.phase = 2;
      addStatus(combat, enemy, 'str', 3);
      log(combat, 'THE ATLAS HEART redraws its pattern! +3 Strength.');
      floatText(combat, enemy.uid, 'Phase 2!', 'kill');
      GA.audio.sfx('boss');
    }
    var move = combat.run.streams.weighted('enemies', pool);
    if (move.charge) enemy.charged = true;
    return move;
  }

  // The exact numbers an intent badge must show.
  function intentSummary(combat, enemy) {
    var move = enemy.intent;
    if (!move) return { icon: 'special', label: '?' };
    var parts = [];
    move.fx.forEach(function (op) {
      if (op[0] === 'dmg') {
        var per = attackDamage(op[1] + enemy.dmgBonus, enemy,
          combat.player);
        parts.push(op[2] && op[2] > 1 ? per + '×' + op[2] : '' + per);
      } else if (op[0] === 'block') parts.push('+' + op[1] + ' Block');
      else if (op[0] === 'str') parts.push('+' + op[1] + ' Str');
      else if (op[0] === 'weak') parts.push(op[1] + ' Weak');
      else if (op[0] === 'frail') parts.push(op[1] + ' Frail');
      else if (op[0] === 'venom') parts.push(op[1] + ' Venom');
      else if (op[0] === 'bleed') parts.push(op[1] + ' Bleed');
      else if (op[0] === 'status') parts.push('+' + op[2] + ' ' +
        GA.cards.byId[op[1]].name);
      else if (op[0] === 'heal') parts.push('Heal ' + op[1]);
      else if (op[0] === 'summon') parts.push('Summon');
      else if (op[0] === 'thorns') parts.push(op[1] + ' Thorns');
      else if (op[0] === 'regen') parts.push(op[1] + ' Regen');
      else if (op[0] === 'artifact') parts.push(op[1] + ' Artifact');
    });
    return { icon: move.intent, label: parts.join(' · '), name: move.name };
  }

  function executeEnemyMove(combat, enemy) {
    var move = enemy.intent;
    if (!move || enemy.hp <= 0) return;
    log(combat, enemy.name + ' uses ' + move.name + '.');
    // Bleed bites when it attacks.
    var isAttack = move.fx.some(function (op) { return op[0] === 'dmg'; });
    move.fx.forEach(function (op) {
      if (combat.over) return;
      switch (op[0]) {
        case 'dmg': {
          var hits = op[2] || 1;
          for (var i = 0; i < hits; i++) {
            var per = attackDamage(op[1] + enemy.dmgBonus, enemy,
              combat.player);
            damagePlayer(combat, per, enemy);
            if (combat.over) break;
          }
          GA.audio.sfx('attack');
          break;
        }
        case 'block': gainBlock(combat, op[1], false, enemy); break;
        case 'str': addStatus(combat, enemy, 'str', op[1]);
          floatText(combat, enemy.uid, '+' + op[1] + ' Str', 'buff'); break;
        case 'thorns': addStatus(combat, enemy, 'thorns', op[1]); break;
        case 'regen': addStatus(combat, enemy, 'regen', op[1]); break;
        case 'artifact': addStatus(combat, enemy, 'artifact', op[1]); break;
        case 'weak': addStatus(combat, combat.player, 'weak', op[1], true);
          floatText(combat, 'player', op[1] + ' Weak', 'debuff'); break;
        case 'frail': addStatus(combat, combat.player, 'frail', op[1], true);
          floatText(combat, 'player', op[1] + ' Frail', 'debuff'); break;
        case 'venom': addStatus(combat, combat.player, 'venom', op[1], true);
          floatText(combat, 'player', op[1] + ' Venom', 'debuff');
          GA.audio.sfx('venom'); break;
        case 'bleed': addStatus(combat, combat.player, 'bleed', op[1], true);
          break;
        case 'status':
          for (var s = 0; s < op[2]; s++) {
            combat.discard.push(GA.cards.instantiate(op[1]));
          }
          floatText(combat, 'player', '+' + op[2] + ' ' +
            GA.cards.byId[op[1]].name, 'debuff');
          break;
        case 'heal':
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + op[1]);
          floatText(combat, enemy.uid, '+' + op[1] + ' HP', 'heal');
          break;
        case 'summon': {
          var alive = combat.enemies.filter(function (e) {
            return e.hp > 0;
          }).length;
          if (alive < 3) {
            var summoned = makeEnemy(combat.run, op[1], 'normal');
            summoned.intent = chooseIntent(combat, summoned);
            combat.enemies.push(summoned);
            log(combat, enemy.name + ' summons ' + summoned.name + '!');
          }
          break;
        }
      }
    });
    if (isAttack && getStatus(enemy, 'bleed') > 0 && enemy.hp > 0) {
      var bleed = getStatus(enemy, 'bleed');
      damageEnemy(combat, enemy, bleed, { cls: 'bleed' });
      addStatus(combat, enemy, 'bleed', -1);
      log(combat, enemy.name + ' bleeds for ' + bleed + '.');
    }
    enemy.lastMoves.push(move.id);
    enemy.turnsAlive += 1;
  }

  // ---- combat lifecycle ------------------------------------------------------------
  function startCombat(run, enemyIds, kind) {
    var combat = {
      run: run, kind: kind || 'normal',
      enemies: enemyIds.map(function (id) { return makeEnemy(run, id, kind); }),
      hand: [], draw: [], discard: [], exhaust: [],
      energy: 0, maxEnergy: 3, turn: 0,
      player: { block: 0, status: {} },
      powers: {}, log: [], floaters: [],
      flow: 0, flowTriggers: 0, thorn: 0, emberDetonated: 0,
      discardedThisTurn: 0, damageThisTurn: 0, damageTakenThisCombat: 0,
      firstAttackUsed: false, over: false, victory: false,
      hexDrainNext: 0, selectedUid: null,
    };
    // Energy relics: a fourth energy, at a price.
    ['cracked-hourglass', 'heart-of-ink', 'crown-of-pages'].forEach(
      function (id) {
        if (GA.state.hasRelic(run, id)) combat.maxEnergy += 1;
      });
    combat.draw = run.streams.shuffle('combat',
      run.deck.map(function (c) {
        return { uid: c.uid, id: c.id, up: c.up };
      }));
    // Innate cards open the hand.
    var innate = combat.draw.filter(function (c) {
      return GA.cards.hasKw(c, 'innate');
    });
    innate.forEach(function (c) {
      combat.draw.splice(combat.draw.indexOf(c), 1);
      combat.hand.push(c);
    });

    // Starting relics and combat-start relics.
    if (GA.state.hasRelic(run, 'cinder-aegis')) combat.player.block += 6;
    if (GA.state.hasRelic(run, 'wax-seal')) {
      addStatus(combat, combat.player, 'artifact', 1, true);
    }
    if (GA.state.hasRelic(run, 'torn-glove')) {
      addStatus(combat, combat.player, 'str', 2, true);
    }
    if (GA.state.hasRelic(run, 'lead-boots')) {
      addStatus(combat, combat.player, 'dex', 2, true);
    }
    if (GA.state.hasRelic(run, 'thorn-crown')) {
      addStatus(combat, combat.player, 'thorns', 4, true);
    }
    if (GA.state.hasRelic(run, 'widows-veil')) {
      addStatus(combat, combat.player, 'intangible', 1, true);
    }
    if (GA.state.hasRelic(run, 'venom-vial')) {
      combat.enemies.forEach(function (e) {
        addStatus(combat, e, 'venom', 4);
      });
    }
    combat.enemies.forEach(function (e) {
      e.intent = chooseIntent(combat, e);
    });
    log(combat, combat.enemies.map(function (e) { return e.name; })
      .join(' and ') + ' block the page.');
    if (kind === 'boss' || kind === 'elite') GA.audio.sfx('boss');
    startPlayerTurn(combat, true);
    return combat;
  }

  function tickDownStatuses(unit) {
    ['weak', 'frail', 'exposed', 'intangible'].forEach(function (key) {
      if (getStatus(unit, key) > 0) {
        unit.status[key] -= 1;
        if (unit.status[key] <= 0) delete unit.status[key];
      }
    });
  }

  function startPlayerTurn(combat, first) {
    var run = combat.run;
    combat.turn += 1;
    run.stats.turns += 1;
    combat.discardedThisTurn = 0;
    combat.damageThisTurn = 0;
    combat.emberDetonated = 0;

    // Venom ticks at turn start, then decreases.
    var venom = getStatus(combat.player, 'venom');
    if (venom > 0) {
      run.hp -= venom;
      run.stats.damageTaken += venom;
      floatText(combat, 'player', '-' + venom + ' Venom', 'debuff');
      addStatus(combat, combat.player, 'venom', -1, true);
      if (run.hp <= 0) { run.hp = 0; combat.over = true; return; }
    }
    // Block expires, unless a power/relic says otherwise.
    var keepBlock = combat.powers.keepBlockOnce ||
      (combat.turn === 2 && GA.state.hasRelic(run, 'iron-bookmark'));
    if (!first && !keepBlock) combat.player.block = 0;
    if (combat.powers.keepBlockOnce) delete combat.powers.keepBlockOnce;

    combat.energy = combat.maxEnergy - combat.hexDrainNext;
    combat.hexDrainNext = 0;
    if (first && GA.state.hasRelic(run, 'brass-compass')) {
      combat.energy += 1;
    }
    if (combat.powers.turnEnergy) combat.energy += combat.powers.turnEnergy;
    if (combat.powers.turnBlock) gainBlock(combat, combat.powers.turnBlock, true);
    if (GA.state.hasRelic(run, 'ember-lantern')) gainBlock(combat, 3, true);
    if (combat.powers.turnStr) {
      addStatus(combat, combat.player, 'str', combat.powers.turnStr, true);
    }
    if (combat.powers.turnThorn) combat.thorn += combat.powers.turnThorn;
    if (combat.powers.turnRegen) {
      addStatus(combat, combat.player, 'regen', combat.powers.turnRegen, true);
    }
    if (GA.state.hasRelic(run, 'drowned-bell')) {
      combat.enemies.forEach(function (e) {
        if (e.hp > 0) damageEnemy(combat, e, 4);
      });
    }

    var drawN = 5 + (combat.powers.turnDraw || 0);
    if (first && GA.state.hasRelic(run, 'moonlit-abacus')) drawN += 2;
    if (first && GA.state.hasRelic(run, 'tide-ledger')) drawN += 1;
    drawCards(combat, drawN);
    if (combat.powers.turnCycle) {
      drawCards(combat, 1);
      if (combat.hand.length) {
        discardCard(combat, combat.hand[combat.hand.length - 1], true);
      }
    }
    log(combat, '— Turn ' + combat.turn + ' —');
  }

  function endTurn(combat) {
    if (combat.over) return;
    var run = combat.run;
    run.stats.maxDamageTurn = Math.max(run.stats.maxDamageTurn,
      combat.damageThisTurn);

    // Curses in hand bite at end of turn.
    combat.hand.slice().forEach(function (inst) {
      if (inst.id === 'curse-hex') combat.hexDrainNext += 1;
      if (inst.id === 'curse-regret') {
        var n = combat.hand.length;
        run.hp -= n;
        floatText(combat, 'player', '-' + n + ' Regret', 'debuff');
      }
      if (inst.id === 'curse-doubt') {
        addStatus(combat, combat.player, 'weak', 1, true);
      }
    });
    if (run.hp <= 0) {
      run.hp = 0; combat.over = true; combat.victory = false; return;
    }

    // Discard the hand, except Retain; Ethereal exhausts.
    combat.hand.slice().forEach(function (inst) {
      if (GA.cards.hasKw(inst, 'retain')) return;
      var idx = combat.hand.indexOf(inst);
      combat.hand.splice(idx, 1);
      if (GA.cards.hasKw(inst, 'ethereal')) combat.exhaust.push(inst);
      else combat.discard.push(inst);
    });

    // Regen heals at turn end.
    var regen = getStatus(combat.player, 'regen');
    if (regen > 0) {
      GA.state.heal(run, regen);
      floatText(combat, 'player', '+' + regen + ' HP', 'heal');
      addStatus(combat, combat.player, 'regen', -1, true);
    }
    tickDownStatuses(combat.player);

    // Enemies act in order; their block expires as they begin.
    combat.enemies.forEach(function (enemy) {
      if (combat.over || enemy.hp <= 0) return;
      var eVenom = getStatus(enemy, 'venom');
      if (eVenom > 0) {
        damageEnemy(combat, enemy, eVenom, { cls: 'venom' });
        addStatus(combat, enemy, 'venom', -1);
        if (enemy.hp <= 0) return;
      }
      enemy.block = 0;
      executeEnemyMove(combat, enemy);
      var eRegen = getStatus(enemy, 'regen');
      if (eRegen > 0 && enemy.hp > 0) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + eRegen);
        addStatus(combat, enemy, 'regen', -1);
      }
      tickDownStatuses(enemy);
    });
    if (combat.over) return;
    checkVictory(combat);
    if (combat.over) return;

    combat.enemies.forEach(function (enemy) {
      if (enemy.hp > 0) enemy.intent = chooseIntent(combat, enemy);
    });
    startPlayerTurn(combat, false);
  }

  function checkVictory(combat) {
    if (combat.over) return;
    var alive = combat.enemies.some(function (e) { return e.hp > 0; });
    if (!alive) {
      combat.over = true;
      combat.victory = true;
      log(combat, 'Victory. The page is yours.');
    }
  }

  function canPlay(combat, inst) {
    if (combat.over) return false;
    if (GA.cards.hasKw(inst, 'unplayable')) return false;
    var cost = GA.cards.costOf(inst);
    return cost <= combat.energy;
  }

  function playCard(combat, inst, target) {
    if (!canPlay(combat, inst)) { GA.audio.sfx('error'); return false; }
    var def = GA.cards.defOf(inst);
    var cost = GA.cards.costOf(inst);
    var isX = def.id === 'voss-x';
    var spent = isX ? combat.energy : cost;
    combat.energy -= spent;
    var idx = combat.hand.indexOf(inst);
    if (idx >= 0) combat.hand.splice(idx, 1);
    combat.selectedUid = null;
    log(combat, 'You play ' + def.name + (inst.up ? '+' : '') + '.');
    GA.audio.sfx(def.type === 'attack' ? 'attack' : 'play');

    var hpBefore = target ? target.hp : 0;
    var result = GA.effects.resolve(combat, GA.cards.fxOf(inst), target,
      { card: inst, spent: spent });

    // Voss's rosary: first attack strikes twice for half.
    if (def.type === 'attack' && !combat.firstAttackUsed) {
      combat.firstAttackUsed = true;
      if (GA.state.hasRelic(combat.run, 'duelist-rosary') && target &&
          target.hp > 0) {
        var dealt = Math.max(0, hpBefore - target.hp);
        if (dealt > 0) {
          damageEnemy(combat, target, Math.floor(dealt / 2));
          log(combat, 'The Rosary echoes the strike.');
        }
      }
    }
    // Blade Dance: attacks apply Bleed.
    if (def.type === 'attack' && combat.powers.attackBleed && target &&
        target.hp > 0) {
      addStatus(combat, target, 'bleed', combat.powers.attackBleed);
    }
    // Mirror Knight learns from your attacks.
    if (def.type === 'attack') {
      combat.enemies.forEach(function (e) {
        if (e.defId === 'mirror-knight' && e.hp > 0) {
          addStatus(combat, e, 'str', 1);
        }
      });
    }
    // Sera: Block skills detonate Ember.
    if (combat.run.charId === 'sera' && def.type === 'skill' &&
        GA.cards.fxOf(inst).some(function (op) { return op[0] === 'block'; })) {
      GA.effects.detonateEmber(combat, 1);
    }

    if (def.type === 'power') {
      // Powers stay in play; they leave the piles for this combat.
      combat.exhaust.push(inst);
    } else if (GA.cards.hasKw(inst, 'exhaust')) {
      combat.exhaust.push(inst);
      if (combat.powers.exhaustDraw) drawCards(combat, 1);
    } else {
      combat.discard.push(inst);
    }
    checkVictory(combat);
    return result;
  }

  function usePotion(combat, potionId, target) {
    var idx = combat.run.potions.indexOf(potionId);
    if (idx < 0 || combat.over) return false;
    var potion = GA.potions.byId[potionId];
    combat.run.potions.splice(idx, 1);
    combat.run.stats.potionsUsed += 1;
    log(combat, 'You drink ' + potion.name + '.');
    GA.audio.sfx('potion');
    GA.effects.resolve(combat, potion.fx, target, { potion: potion });
    checkVictory(combat);
    return true;
  }

  GA.combat = {
    makeEnemy: makeEnemy, startCombat: startCombat, endTurn: endTurn,
    playCard: playCard, canPlay: canPlay, usePotion: usePotion,
    drawCards: drawCards, discardCard: discardCard,
    damageEnemy: damageEnemy, damagePlayer: damagePlayer,
    gainBlock: gainBlock, addStatus: addStatus, getStatus: getStatus,
    attackDamage: attackDamage, intentSummary: intentSummary,
    chooseIntent: chooseIntent, checkVictory: checkVictory,
    log: log, floatText: floatText,
  };
})();
