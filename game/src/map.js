// Gravebound Atlas — act map generation.
// Each act is a branching DAG: 13 floors of wax-seal nodes in 5 columns,
// edges only forward, crowned by the act boss. Generation guarantees:
// every node has a forward path to the boss, no orphan nodes, at least
// two rest sites and one shop before the boss, elites never on floor 1,
// and a rest or shop on the floor before the boss (the last deep breath).
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  var FLOORS = 13;      // floors 0..12, boss sits above floor 12
  var COLS = 5;

  function nodeId(floor, col) { return 'f' + floor + 'c' + col; }

  function generateMap(streams, act) {
    var name = 'map-act' + act;
    var nodes = {};   // id -> {id, floor, col, type, next:[ids]}
    var floors = [];  // floor -> [ids]

    // Carve 6 wandering paths from floor 0 to the top; their union is the
    // map, which guarantees connectivity by construction.
    var paths = 8;
    for (var p = 0; p < paths; p++) {
      var col = streams.int(name, 0, COLS - 1);
      for (var f = 0; f < FLOORS; f++) {
        var id = nodeId(f, col);
        if (!nodes[id]) {
          nodes[id] = { id: id, floor: f, col: col, type: 'battle',
            next: [], visited: false };
          (floors[f] = floors[f] || []).push(id);
        }
        if (f < FLOORS - 1) {
          var step = streams.int(name, -1, 1);
          var ncol = Math.max(0, Math.min(COLS - 1, col + step));
          var nid = nodeId(f + 1, ncol);
          if (nodes[id].next.indexOf(nid) < 0) nodes[id].next.push(nid);
          col = ncol;
        }
      }
    }
    // Boss node above the final floor; every top node connects to it.
    var boss = { id: 'boss', floor: FLOORS, col: 2, type: 'boss',
      next: [], visited: false };
    nodes.boss = boss;
    floors[FLOORS] = ['boss'];
    (floors[FLOORS - 1] || []).forEach(function (id) {
      nodes[id].next.push('boss');
    });

    assignTypes(streams, name, nodes, floors, act);
    return { act: act, nodes: nodes, floors: floors, bossId: 'boss' };
  }

  function assignTypes(streams, name, nodes, floors, act) {
    var all = Object.keys(nodes).map(function (id) { return nodes[id]; })
      .filter(function (n) { return n.type !== 'boss'; });

    // Fixed beats: floor 0 is always a battle (learn the ropes), the floor
    // before the boss is rest/shop, mid-act floors host the treasure.
    all.forEach(function (n) {
      if (n.floor === 0) n.type = 'battle';
      else if (n.floor === FLOORS - 1) {
        n.type = streams.chance(name, 0.6) ? 'rest' : 'shop';
      } else if (n.floor === 6) n.type = 'treasure';
    });

    var free = all.filter(function (n) {
      return n.floor > 0 && n.floor < FLOORS - 1 && n.floor !== 6;
    });
    free.forEach(function (n) {
      var roll = streams.next(name);
      if (n.floor >= 3 && roll < 0.14) n.type = 'elite';
      else if (roll < 0.34) n.type = 'event';
      else if (roll < 0.46) n.type = 'rest';
      else if (roll < 0.56) n.type = 'shop';
      else n.type = 'battle';
    });

    // Distribution guarantees, repaired deterministically.
    function count(type) {
      return all.filter(function (n) { return n.type === type; }).length;
    }
    function convert(fromTypes, toType, minFloor) {
      var cands = free.filter(function (n) {
        return fromTypes.indexOf(n.type) >= 0 && n.floor >= (minFloor || 1);
      });
      if (!cands.length) return false;
      var pick = cands[Math.floor(streams.next(name) * cands.length)];
      pick.type = toType;
      return true;
    }
    while (count('rest') < 3) if (!convert(['battle', 'event'], 'rest')) break;
    while (count('shop') < 2) if (!convert(['battle', 'event'], 'shop')) break;
    while (count('elite') < 2) {
      if (!convert(['battle'], 'elite', 3)) break;
    }
    // No two elites / rests / shops in a row along any edge.
    all.forEach(function (n) {
      n.next.forEach(function (nid) {
        var m = nodes[nid];
        if (m && m.type === n.type &&
            ['elite', 'rest', 'shop'].indexOf(n.type) >= 0 &&
            m.floor < FLOORS - 1) {
          m.type = 'battle';
        }
      });
    });
  }

  // Reachable next nodes from a position (null = act start: floor 0).
  function reachable(map, currentId) {
    if (!currentId) return (map.floors[0] || []).slice();
    var node = map.nodes[currentId];
    return node ? node.next.slice() : [];
  }

  // Every node can reach the boss (checked by probes and after generation).
  function validateMap(map) {
    var ids = Object.keys(map.nodes);
    for (var i = 0; i < ids.length; i++) {
      var seen = {}, stack = [ids[i]], found = false;
      while (stack.length) {
        var cur = stack.pop();
        if (cur === map.bossId) { found = true; break; }
        if (seen[cur]) continue;
        seen[cur] = true;
        (map.nodes[cur].next || []).forEach(function (n) { stack.push(n); });
      }
      if (!found) return { ok: false, orphan: ids[i] };
    }
    return { ok: true, nodes: ids.length };
  }

  GA.map = {
    FLOORS: FLOORS, COLS: COLS,
    generateMap: generateMap, reachable: reachable,
    validateMap: validateMap,
  };
})();
