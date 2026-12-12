// Gravebound Atlas — the effect interpreter.
// Cards, potions and relic triggers are data; this file turns their effect
// descriptors into state changes, in order, with targeting, X-costs,
// copying/searching, and the three signature mechanics (Ember detonation,
// Flow discards, Thorn spending) resolved in one place.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  function aliveEnemies(combat) {
    return combat.enemies.filter(function (e) { return e.hp > 0; });
  }
  function firstAlive(combat) { return aliveEnemies(combat)[0] || null; }

  // Sera's Ember: each mark detonates for damage and grants Block.
  function detonateEmber(combat, times) {
    var bonus = combat.powers.emberHeart || 0;
    for (var t = 0; t < (times || 1); t++) {
      aliveEnemies(combat).forEach(function (enemy) {
        var ember = GA.combat.getStatus(enemy, 'ember');
        if (ember > 0) {
          enemy.status.ember = 0;
          delete enemy.status.ember;
          combat.emberDetonated += ember;
          GA.combat.damageEnemy(combat, enemy, ember * 2 + bonus,
            { cls: 'ember' });
          combat.player.block += ember + bonus;
          GA.combat.floatText(combat, enemy.uid, 'Ember!', 'ember');
          GA.combat.log(combat, 'Ember detonates on ' + enemy.name +
            ' for ' + (ember * 2 + bonus) + '.');
          GA.audio.sfx('heavy');
        }
      });
    }
  }

  function hitTarget(combat, target, base, hits) {
    if (!target || target.hp <= 0) target = firstAlive(combat);
    if (!target) return 0;
    var total = 0;
    for (var i = 0; i < (hits || 1); i++) {
      if (target.hp <= 0) break;
      var per = GA.combat.attackDamage(base, combat.player, target);
      total += GA.combat.damageEnemy(combat, target, per);
      // Enemy thorns answer player attacks.
      var thorns = GA.combat.getStatus(target, 'thorns');
      if (thorns > 0 && target.hp > 0) {
        GA.combat.damagePlayer(combat, thorns, null);
      }
    }
    return total;
  }

  function applyToTarget(combat, target, key, n) {
    if (!target || target.hp <= 0) target = firstAlive(combat);
    if (!target) return;
    GA.combat.addStatus(combat, target, key, n);
    GA.combat.floatText(combat, target.uid,
      n + ' ' + key[0].toUpperCase() + key.slice(1), 'debuff');
  }
  function applyToAll(combat, key, n) {
    aliveEnemies(combat).forEach(function (e) {
      GA.combat.addStatus(combat, e, key, n);
      GA.combat.floatText(combat, e.uid,
        n + ' ' + key[0].toUpperCase() + key.slice(1), 'debuff');
    });
  }

  var GAMBLE_FX = [
    [['all', 20]], [['str', 3], ['dex', 3]], [['energy', 3], ['draw', 3]],
    [['block', 25]], [['heal', 25]], [['venom', 12]],
  ];

  function resolve(combat, fx, target, context) {
    context = context || {};
    var run = combat.run;
    var lastKillCheck = target && target.hp > 0;
    fx.forEach(function (op) {
      if (combat.over && op[0] !== 'killBonus') return;
      var name = op[0], n = op[1];
      switch (name) {
        case 'dmg': hitTarget(combat, target, n, op[2] || 1); break;
        case 'all':
          aliveEnemies(combat).slice().forEach(function (e) {
            hitTarget(combat, e, n, 1);
          });
          GA.audio.sfx('heavy');
          break;
        case 'block': GA.combat.gainBlock(combat, n, true); break;
        case 'draw': GA.combat.drawCards(combat, n); break;
        case 'energy':
          combat.energy += n;
          GA.combat.floatText(combat, 'player', '+' + n + ' Energy', 'buff');
          break;
        case 'str': case 'dex': case 'thorns': case 'regen':
        case 'artifact': case 'intangible':
          GA.combat.addStatus(combat, combat.player, name, n, true);
          GA.combat.floatText(combat, 'player',
            '+' + n + ' ' + name, 'buff');
          break;
        case 'weak': case 'frail': case 'exposed': case 'venom':
        case 'bleed': case 'ember':
          applyToTarget(combat, target, name, n);
          if (name === 'venom') GA.audio.sfx('venom');
          break;
        case 'weakAll': applyToAll(combat, 'weak', n); break;
        case 'bleedAll': applyToAll(combat, 'bleed', n); break;
        case 'emberAll': applyToAll(combat, 'ember', n); break;
        case 'detonateAll': detonateEmber(combat, n); break;
        case 'heal': {
          var healed = GA.state.heal(run, n);
          GA.combat.floatText(combat, 'player', '+' + healed + ' HP', 'heal');
          GA.audio.sfx('heal');
          break;
        }
        case 'loseHp':
          run.hp -= n;
          run.stats.damageTaken += n;
          GA.combat.floatText(combat, 'player', '-' + n + ' HP', 'hurt');
          if (run.hp <= 0) {
            run.hp = 0; combat.over = true; combat.victory = false;
          }
          break;
        case 'gold':
          GA.state.gainGold(run, n);
          GA.combat.floatText(combat, 'player', '+' + n + ' Gold', 'gold');
          GA.audio.sfx('coin');
          break;
        case 'thorn':
          combat.thorn += n;
          GA.combat.floatText(combat, 'player', '+' + n + ' Thorn', 'thorn');
          break;
        case 'spendThorn': {
          var spentThorn = combat.thorn;
          combat.thorn = 0;
          GA.combat.log(combat, 'You spend ' + spentThorn + ' Thorn.');
          hitTarget(combat, target, spentThorn * n, 1);
          break;
        }
        case 'spendThornBlock': {
          var st = combat.thorn;
          combat.thorn = 0;
          GA.combat.gainBlock(combat, st * n, true);
          GA.combat.drawCards(combat, Math.floor(st / 2));
          break;
        }
        case 'discard': {
          // Discard the lowest-cost cards first (a readable default; the
          // player keeps their expensive plans).
          for (var d = 0; d < n && combat.hand.length; d++) {
            var sorted = combat.hand.slice().sort(function (a, b) {
              return GA.cards.costOf(a) - GA.cards.costOf(b);
            });
            GA.combat.discardCard(combat, sorted[0], true);
          }
          break;
        }
        case 'discardDmg': {
          var count = combat.hand.length;
          combat.hand.slice().forEach(function (inst) {
            GA.combat.discardCard(combat, inst, true);
          });
          hitTarget(combat, target, count * n, 1);
          break;
        }
        case 'discardBonusDmg':
          if (combat.discardedThisTurn > 0) hitTarget(combat, target, n, 1);
          break;
        case 'intentBonusDmg':
          if (target && target.intent &&
              target.intent.intent === 'attack') {
            hitTarget(combat, target, n, 1);
          }
          break;
        case 'blockDmg':
          hitTarget(combat, target, combat.player.block + (n || 0), 1);
          break;
        case 'xDmgTwice': {
          var x = context.spent || 0;
          hitTarget(combat, target, x * n, 2);
          break;
        }
        case 'killBonus':
          if (lastKillCheck && target && target.hp <= 0) {
            combat.energy += n;
            GA.combat.drawCards(combat, 2);
            GA.combat.floatText(combat, 'player', 'Execution!', 'buff');
          }
          break;
        case 'bleedDouble': case 'bleedTriple': {
          if (target && target.hp > 0) {
            var bleed = GA.combat.getStatus(target, 'bleed');
            var mult = name === 'bleedDouble' ? 2 : 3;
            target.status.bleed = bleed * mult;
            GA.combat.floatText(combat, target.uid,
              bleed * mult + ' Bleed', 'debuff');
          }
          break;
        }
        case 'healBleed': {
          var b = target ? GA.combat.getStatus(target, 'bleed') : 0;
          if (b > 0) {
            GA.state.heal(run, b);
            GA.combat.floatText(combat, 'player', '+' + b + ' HP', 'heal');
          }
          break;
        }
        case 'copy': {
          if (combat.hand.length) {
            var src = run.streams.pick('combat', combat.hand);
            combat.hand.push({ uid: src.uid + 100000 +
              Math.floor(run.streams.next('combat') * 100000),
              id: src.id, up: src.up });
            GA.combat.log(combat, 'Echo: copied ' +
              GA.cards.defOf(src).name + '.');
          }
          break;
        }
        case 'search': {
          // Draw the highest-cost card from the draw pile (the plan card).
          if (combat.draw.length) {
            var best = combat.draw.slice().sort(function (a, b2) {
              return GA.cards.costOf(b2) - GA.cards.costOf(a);
            })[0];
            combat.draw.splice(combat.draw.indexOf(best), 1);
            if (combat.hand.length < 10) combat.hand.push(best);
            GA.combat.log(combat, 'You find ' +
              GA.cards.defOf(best).name + ' in the index.');
          }
          break;
        }
        case 'upgradeHand':
          combat.hand.forEach(function (inst) { inst.up = true; });
          GA.combat.floatText(combat, 'player', 'Upgraded!', 'buff');
          break;
        case 'freeRandom':
          if (combat.hand.length) {
            run.streams.pick('combat', combat.hand).free = true;
          }
          break;
        case 'power':
          combat.powers[n] = (combat.powers[n] || 0) + (op[2] || 1);
          GA.combat.floatText(combat, 'player', 'Power!', 'buff');
          GA.audio.sfx('relic');
          break;
        case 'gamble': {
          var roll = run.streams.pick('combat', GAMBLE_FX);
          GA.combat.log(combat, 'The Gambler’s Phial decides…');
          resolve(combat, roll, target, context);
          break;
        }
        default:
          GA.combat.log(combat, 'Unknown effect: ' + name);
      }
    });
    return true;
  }

  GA.effects = { resolve: resolve, detonateEmber: detonateEmber,
    aliveEnemies: aliveEnemies };
})();
