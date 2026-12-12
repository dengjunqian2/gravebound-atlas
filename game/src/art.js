// Gravebound Atlas — procedural art.
// Every creature, cartographer, card header, relic and potion is drawn as
// layered inline SVG from shape families (horns, wings, shells, masks,
// many eyes) in each family's palette. No image files, no fonts, no emoji:
// the whole atlas is ink, parchment and stained glass drawn in code.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  }

  // Deterministic mini-random from a string, for stable procedural detail.
  function seedRand(str) {
    var h = GA.rng.hashString(str);
    return GA.rng.mulberry32(h);
  }

  // ---- creature silhouettes ------------------------------------------------
  // Each family: a body path on a 200x200 stage plus signature features.
  // Eyes glow; a gold rim-light arc gives the stained-glass edge.
  var FAMILIES = {
    hound: { body: 'M40,150 Q30,100 70,84 L86,58 L98,80 Q140,70 158,96 ' +
      'L176,88 L168,116 Q176,150 150,158 L132,158 L128,132 L84,134 ' +
      'L78,158 L56,158 Z', eyes: [[150, 100]], horns: 0, tail: 1 },
    shield: { body: 'M100,26 L152,44 L152,116 Q152,160 100,178 ' +
      'Q48,160 48,116 L48,44 Z', eyes: [[84, 84], [116, 84]], crest: 1 },
    biter: { body: 'M100,52 Q152,52 158,108 Q160,156 100,160 ' +
      'Q40,156 42,108 Q48,52 100,52 Z', eyes: [[76, 92], [124, 92]],
      teeth: 1 },
    chanter: { body: 'M100,30 Q138,30 140,84 L152,168 L48,168 L60,84 ' +
      'Q62,30 100,30 Z', eyes: [[84, 72], [116, 72]], hood: 1, staff: 1 },
    spitter: { body: 'M56,168 Q40,96 84,66 Q100,34 132,48 Q168,64 156,112 ' +
      'Q168,150 140,168 Z', eyes: [[104, 74], [130, 80]], sac: 1 },
    golem: { body: 'M58,52 L142,52 L158,96 L146,168 L112,168 L106,128 ' +
      'L94,128 L88,168 L54,168 L42,96 Z', eyes: [[82, 82], [118, 82]],
      cracks: 1 },
    split: { body: 'M100,24 L146,52 L138,168 L106,168 L100,96 L94,168 ' +
      'L62,168 L54,52 Z', eyes: [[78, 76], [122, 76]], crack: 1 },
    mimic: { body: 'M42,84 L158,84 L158,168 L42,168 Z', eyes: [[74, 116],
      [126, 116]], teeth: 1, lid: 1 },
    warden: { body: 'M100,18 L160,44 L154,128 Q150,168 100,184 ' +
      'Q50,168 46,128 L40,44 Z', eyes: [[80, 80], [120, 80]],
      horns: 2, crest: 1 },
    eel: { body: 'M30,150 Q70,70 118,86 Q160,60 172,96 Q150,110 128,102 ' +
      'Q96,140 58,162 Z', eyes: [[152, 88]], fins: 1 },
    wraith: { body: 'M100,26 Q146,26 148,92 L160,172 L128,150 L106,174 ' +
      'L86,148 L62,172 L54,92 Q56,26 100,26 Z', eyes: [[82, 78], [118, 78]],
      hood: 1 },
    crab: { body: 'M100,66 Q160,66 164,116 Q164,156 100,158 ' +
      'Q36,156 36,116 Q40,66 100,66 Z', eyes: [[80, 60], [120, 60]],
      claws: 1 },
    librarian: { body: 'M100,30 Q136,30 138,80 L148,168 L52,168 L62,80 ' +
      'Q64,30 100,30 Z', eyes: [[85, 70], [115, 70]], book: 1, hood: 1 },
    knight: { body: 'M100,24 L140,40 L146,110 L128,168 L72,168 L54,110 ' +
      'L60,40 Z', eyes: [[100, 76]], plume: 1, sword: 1 },
    herald: { body: 'M100,34 Q140,40 142,96 Q170,120 156,168 L44,168 ' +
      'Q30,120 58,96 Q60,40 100,34 Z', eyes: [[84, 80], [116, 80]],
      wave: 1 },
    spawn: { body: 'M36,140 Q44,66 108,52 Q168,44 172,104 Q174,152 128,164 ' +
      'L60,164 Q34,160 36,140 Z', eyes: [[128, 92], [152, 100]],
      teeth: 1, fins: 1 },
    pale: { body: 'M100,26 Q134,26 136,78 L144,168 L56,168 L64,78 ' +
      'Q66,26 100,26 Z', eyes: [[85, 68], [115, 68]], mask: 1, staff: 1 },
    leviathan: { body: 'M18,138 Q40,52 116,40 Q182,36 186,102 ' +
      'Q188,156 130,168 L52,168 Q16,164 18,138 Z',
      eyes: [[140, 88], [164, 98]], teeth: 1, fins: 1, horns: 2 },
    moth: { body: 'M100,70 Q150,30 178,58 Q170,116 118,124 L112,168 ' +
      'L88,168 L82,124 Q30,116 22,58 Q50,30 100,70 Z',
      eyes: [[88, 96], [112, 96]], wings: 1, antennae: 1 },
    orrery: { body: 'M100,56 Q152,56 152,112 Q152,164 100,166 ' +
      'Q48,164 48,112 Q48,56 100,56 Z', eyes: [[100, 108]], rings: 1 },
    scribe: { body: 'M100,28 Q138,28 140,84 L150,168 L50,168 L60,84 ' +
      'Q62,28 100,28 Z', eyes: [[84, 72], [116, 72]], hood: 1, quill: 1 },
    crownless: { body: 'M100,30 L138,46 L144,112 L126,168 L74,168 ' +
      'L56,112 L62,46 Z', eyes: [[84, 82], [116, 82]], sword: 1 },
    witch: { body: 'M100,20 L146,66 L128,66 L140,168 L60,168 L72,66 ' +
      'L54,66 Z', eyes: [[85, 92], [115, 92]], hat: 1 },
    serpent: { body: 'M34,162 Q60,84 116,92 Q160,74 172,104 Q146,124 118,116 ' +
      'Q84,150 52,168 Z', eyes: [[152, 98]], fins: 1, tongue: 1 },
    astronomer: { body: 'M100,28 Q138,28 140,82 L150,168 L50,168 L60,82 ' +
      'Q62,28 100,28 Z', eyes: [[84, 70], [116, 70]], hood: 1, rings: 1 },
    heartguard: { body: 'M56,48 L144,48 L160,100 L144,168 L110,168 ' +
      'L104,126 L96,126 L90,168 L56,168 L40,100 Z',
      eyes: [[82, 80], [118, 80]], heart: 1 },
    heart: { body: 'M100,176 Q30,116 34,66 Q38,28 76,30 Q96,32 100,52 ' +
      'Q104,32 124,30 Q162,28 166,66 Q170,116 100,176 Z',
      eyes: [[76, 84], [124, 84]], veins: 1, horns: 2 },
  };

  function creatureSVG(artKey, palette, name) {
    var f = FAMILIES[artKey] || FAMILIES.biter;
    var c1 = palette[0], c2 = palette[1];
    var r = seedRand(artKey + name);
    var gid = 'g' + GA.rng.hashString(artKey + name).toString(36);
    var s = '<svg viewBox="0 0 200 200" class="creature-svg" ' +
      'role="img" aria-label="' + esc(name) + '">';
    s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" ' +
      'y2="1"><stop offset="0" stop-color="' + c1 + '"/>' +
      '<stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>';
    // halo of contour rings behind the silhouette
    s += '<g fill="none" stroke="' + c1 + '" opacity="0.35">';
    for (var i = 0; i < 3; i++) {
      s += '<circle cx="100" cy="104" r="' + (62 + i * 16) +
        '" stroke-width="1.4" stroke-dasharray="' +
        (4 + Math.floor(r() * 6)) + ' 7"/>';
    }
    s += '</g>';
    if (f.wings) {
      s += '<path d="M92,84 Q30,20 14,66 Q44,120 88,118 Z" fill="' + c2 +
        '" opacity="0.75"/><path d="M108,84 Q170,20 186,66 Q156,120 ' +
        '112,118 Z" fill="' + c2 + '" opacity="0.75"/>';
    }
    if (f.horns) {
      s += '<path d="M62,52 Q38,18 22,22 Q44,44 52,66 Z" fill="#e8dcc0"/>' +
        '<path d="M138,52 Q162,18 178,22 Q156,44 148,66 Z" fill="#e8dcc0"/>';
    }
    if (f.antennae) {
      s += '<path d="M92,66 Q76,34 58,28" stroke="' + c1 +
        '" stroke-width="3" fill="none"/><path d="M108,66 Q124,34 142,28" ' +
        'stroke="' + c1 + '" stroke-width="3" fill="none"/>' +
        '<circle cx="58" cy="28" r="5" fill="#f4d98a"/>' +
        '<circle cx="142" cy="28" r="5" fill="#f4d98a"/>';
    }
    if (f.tail) {
      s += '<path d="M46,140 Q14,132 12,104 Q34,112 48,124 Z" fill="' +
        c2 + '"/>';
    }
    if (f.claws) {
      s += '<circle cx="26" cy="96" r="22" fill="url(#' + gid + ')"/>' +
        '<circle cx="174" cy="96" r="22" fill="url(#' + gid + ')"/>' +
        '<path d="M10,84 L42,96 L10,108 Z" fill="#0e0a14"/>' +
        '<path d="M190,84 L158,96 L190,108 Z" fill="#0e0a14"/>';
    }
    if (f.fins) {
      s += '<path d="M70,86 Q52,48 78,40 Q88,68 84,92 Z" fill="' + c1 +
        '" opacity="0.8"/><path d="M118,80 Q116,44 140,40 Q140,70 130,88 ' +
        'Z" fill="' + c1 + '" opacity="0.65"/>';
    }
    s += '<path d="' + f.body + '" fill="url(#' + gid + ')" ' +
      'stroke="#0c0812" stroke-width="3" stroke-linejoin="round"/>';
    // stained-glass facet lines
    s += '<g stroke="#0c0812" stroke-width="1.6" opacity="0.45" fill="none">';
    for (var j = 0; j < 4; j++) {
      var x = 56 + r() * 88, y = 60 + r() * 90;
      s += '<path d="M' + x.toFixed(0) + ',' + y.toFixed(0) + ' L' +
        (x + 22 - r() * 44).toFixed(0) + ',' + (y + 30).toFixed(0) + '"/>';
    }
    s += '</g>';
    if (f.crest) {
      s += '<path d="M100,18 L112,52 L88,52 Z" fill="#f4d98a"/>';
    }
    if (f.plume) {
      s += '<path d="M100,26 Q138,6 158,26 Q124,34 104,48 Z" fill="#b83a5e"/>';
    }
    if (f.hat) {
      s += '<path d="M100,6 L140,70 L60,70 Z" fill="' + c2 +
        '" stroke="#0c0812" stroke-width="3"/>';
    }
    if (f.hood) {
      s += '<path d="M64,88 Q64,34 100,32 Q136,34 136,88 Q118,62 100,62 ' +
        'Q82,62 64,88 Z" fill="#0e0a14" opacity="0.55"/>';
    }
    if (f.mask) {
      s += '<ellipse cx="100" cy="72" rx="30" ry="36" fill="#efe6d0" ' +
        'stroke="#0c0812" stroke-width="3"/>';
    }
    if (f.lid) {
      s += '<path d="M42,84 Q100,44 158,84 L158,96 Q100,62 42,96 Z" ' +
        'fill="' + c2 + '" stroke="#0c0812" stroke-width="3"/>' +
        '<rect x="90" y="96" width="20" height="26" rx="4" fill="#f4d98a"/>';
    }
    if (f.teeth) {
      s += '<g fill="#f2ead2">';
      for (var t = 0; t < 6; t++) {
        var tx = 62 + t * 13;
        s += '<path d="M' + tx + ',128 L' + (tx + 6) + ',146 L' +
          (tx + 12) + ',128 Z"/>';
      }
      s += '</g>';
    }
    if (f.cracks || f.crack) {
      s += '<path d="M100,40 L92,84 L110,112 L96,160" stroke="#f4a44a" ' +
        'stroke-width="3" fill="none" opacity="0.9"/>';
    }
    if (f.sac) {
      s += '<circle cx="88" cy="118" r="20" fill="#cfe08a" opacity="0.85"/>';
    }
    if (f.book) {
      s += '<path d="M66,128 L100,118 L134,128 L134,158 L100,148 L66,158 ' +
        'Z" fill="#efe6d0" stroke="#0c0812" stroke-width="2.5"/>';
    }
    if (f.staff) {
      s += '<path d="M158,44 L150,172" stroke="#8a6a3c" stroke-width="6"/>' +
        '<circle cx="159" cy="38" r="11" fill="#f4d98a"/>';
    }
    if (f.sword) {
      s += '<path d="M160,58 L168,140" stroke="#d9dee8" stroke-width="7"/>' +
        '<path d="M146,132 L178,138" stroke="#f4d98a" stroke-width="6"/>';
    }
    if (f.quill) {
      s += '<path d="M150,120 Q178,84 186,52 Q156,66 142,104 Z" ' +
        'fill="#efe6d0"/>';
    }
    if (f.wave) {
      s += '<path d="M28,168 Q58,146 88,168 Q118,190 148,168 Q168,154 ' +
        '184,166 L184,182 L28,182 Z" fill="' + c1 + '" opacity="0.8"/>';
    }
    if (f.rings) {
      s += '<g fill="none" stroke="#f4d98a" stroke-width="2.5">' +
        '<ellipse cx="100" cy="108" rx="82" ry="26" ' +
        'transform="rotate(-18 100 108)"/>' +
        '<ellipse cx="100" cy="108" rx="82" ry="26" ' +
        'transform="rotate(22 100 108)"/></g>' +
        '<circle cx="172" cy="76" r="7" fill="#f4d98a"/>' +
        '<circle cx="30" cy="140" r="5" fill="#b8c4d9"/>';
    }
    if (f.heart) {
      s += '<path d="M100,138 Q74,116 78,98 Q82,84 96,88 Q100,90 100,96 ' +
        'Q100,90 104,88 Q118,84 122,98 Q126,116 100,138 Z" fill="#e04a5e"/>';
    }
    if (f.veins) {
      s += '<g stroke="#7c1226" stroke-width="3" fill="none" opacity="0.8">' +
        '<path d="M100,60 Q84,96 92,140"/><path d="M64,72 Q86,92 84,124"/>' +
        '<path d="M136,72 Q114,92 116,124"/></g>';
    }
    if (f.tongue) {
      s += '<path d="M168,112 L192,120 L182,126 L194,132" stroke="#e04a7a" ' +
        'stroke-width="3" fill="none"/>';
    }
    // glowing eyes last, always readable
    f.eyes.forEach(function (e) {
      s += '<circle cx="' + e[0] + '" cy="' + e[1] + '" r="7.5" ' +
        'fill="#ffe9a8"/><circle cx="' + e[0] + '" cy="' + e[1] +
        '" r="3.2" fill="#1a0e04"/>';
    });
    s += '</svg>';
    return s;
  }

  // ---- cartographer portraits ----------------------------------------------
  function heroSVG(charId, color, color2) {
    var gid = 'h' + charId;
    var s = '<svg viewBox="0 0 200 200" class="creature-svg hero-svg">';
    s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" ' +
      'y2="1"><stop offset="0" stop-color="' + color + '"/>' +
      '<stop offset="1" stop-color="' + color2 + '"/></linearGradient></defs>';
    s += '<circle cx="100" cy="102" r="80" fill="none" stroke="' + color +
      '" stroke-width="1.6" stroke-dasharray="5 8" opacity="0.5"/>';
    if (charId === 'sera') {
      s += '<path d="M58,168 L66,84 Q70,44 100,42 Q130,44 134,84 ' +
        'L142,168 Z" fill="url(#' + gid + ')" stroke="#0c0812" ' +
        'stroke-width="3"/>' +
        '<path d="M44,84 L84,70 L84,140 Q84,164 64,176 Q44,164 44,140 Z" ' +
        'fill="#8a2f1b" stroke="#f4a44a" stroke-width="3"/>' +
        '<circle cx="64" cy="116" r="13" fill="#f4d98a"/>' +
        '<path d="M100,16 Q118,40 106,58 Q92,40 100,16 Z" fill="#f4a44a"/>' +
        '<path d="M138,80 L168,44" stroke="#d9dee8" stroke-width="7"/>';
    } else if (charId === 'ilya') {
      s += '<path d="M62,168 L70,88 Q74,46 100,44 Q126,46 130,88 ' +
        'L138,168 Z" fill="url(#' + gid + ')" stroke="#0c0812" ' +
        'stroke-width="3"/>' +
        '<path d="M52,150 Q78,128 104,150 Q130,172 156,148 L156,168 ' +
        'L52,168 Z" fill="#3a9bc2" opacity="0.85"/>' +
        '<circle cx="100" cy="30" r="14" fill="#efe6d0"/>' +
        '<circle cx="106" cy="26" r="12" fill="#141021"/>' +
        '<path d="M140,92 L166,64" stroke="#8a6a3c" stroke-width="6"/>' +
        '<circle cx="169" cy="58" r="9" fill="#7ad9f4"/>';
    } else {
      s += '<path d="M64,168 L72,86 Q76,46 100,44 Q124,46 128,86 ' +
        'L136,168 Z" fill="url(#' + gid + ')" stroke="#0c0812" ' +
        'stroke-width="3"/>' +
        '<path d="M70,60 Q100,38 130,60 L124,78 Q100,62 76,78 Z" ' +
        'fill="#2c0e1e"/>' +
        '<path d="M134,96 L174,60" stroke="#d9dee8" stroke-width="6"/>' +
        '<path d="M60,120 Q44,104 40,84" stroke="#7fae5a" stroke-width="5" ' +
        'fill="none"/><circle cx="40" cy="80" r="8" fill="#b83a5e"/>' +
        '<path d="M52,140 Q38,128 36,110" stroke="#7fae5a" stroke-width="4" ' +
        'fill="none"/>';
    }
    // face shadow + eyes
    s += '<ellipse cx="100" cy="74" rx="24" ry="28" fill="#141021" ' +
      'opacity="0.82"/>' +
      '<circle cx="90" cy="72" r="4" fill="#ffe9a8"/>' +
      '<circle cx="110" cy="72" r="4" fill="#ffe9a8"/>';
    s += '</svg>';
    return s;
  }

  // ---- card header scenes ----------------------------------------------------
  // A small procedural landscape per card: ridge lines, a sun/moon, and a
  // motif glyph for the card type, tinted by character and rarity.
  function cardArtSVG(card) {
    var tint = { sera: ['#e2703a', '#57260f'], ilya: ['#3a9bc2', '#0e2c44'],
      voss: ['#b83a5e', '#33101f'], any: ['#c9a44a', '#4a3812'],
      curse: ['#7a4a9e', '#241233'] }[card.ch] || ['#c9a44a', '#4a3812'];
    var r = seedRand(card.id);
    var gid = 'c' + GA.rng.hashString(card.id).toString(36);
    var s = '<svg viewBox="0 0 200 92" class="card-art-svg" ' +
      'preserveAspectRatio="xMidYMid slice">';
    s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" ' +
      'y2="1"><stop offset="0" stop-color="' + tint[1] + '"/>' +
      '<stop offset="1" stop-color="' + tint[0] + '"/></linearGradient></defs>';
    s += '<rect width="200" height="92" fill="url(#' + gid + ')"/>';
    var sunX = 34 + r() * 132, sunY = 18 + r() * 22;
    s += '<circle cx="' + sunX.toFixed(0) + '" cy="' + sunY.toFixed(0) +
      '" r="13" fill="#f4d98a" opacity="0.95"/>' +
      '<circle cx="' + sunX.toFixed(0) + '" cy="' + sunY.toFixed(0) +
      '" r="20" fill="none" stroke="#f4d98a" stroke-width="1.4" ' +
      'stroke-dasharray="3 5" opacity="0.7"/>';
    for (var layer = 0; layer < 3; layer++) {
      var base = 44 + layer * 16;
      var pts = '0,' + (base + r() * 10).toFixed(0);
      for (var x = 25; x <= 200; x += 25) {
        pts += ' ' + x + ',' + (base - r() * 22).toFixed(0);
      }
      pts += ' 200,92 0,92';
      s += '<polygon points="' + pts + '" fill="#0c0812" opacity="' +
        (0.32 + layer * 0.24).toFixed(2) + '"/>';
    }
    // contour rings, the atlas signature
    s += '<g fill="none" stroke="#efe6d0" stroke-width="1" opacity="0.4">';
    for (var i = 0; i < 3; i++) {
      s += '<circle cx="' + (160 - i * 4) + '" cy="70" r="' +
        (10 + i * 9) + '" stroke-dasharray="4 4"/>';
    }
    s += '</g>';
    // type motif
    if (card.type === 'attack') {
      s += '<path d="M96,66 L128,26 L134,32 L104,70 Z" fill="#efe6d0"/>' +
        '<path d="M88,58 L104,74" stroke="#f4d98a" stroke-width="5"/>';
    } else if (card.type === 'power') {
      s += '<path d="M100,18 L108,44 L134,44 L113,59 L121,84 L100,68 ' +
        'L79,84 L87,59 L66,44 L92,44 Z" fill="#f4d98a"/>';
    } else if (card.type === 'curse' || card.type === 'status') {
      s += '<path d="M100,20 Q126,44 100,78 Q74,44 100,20 Z" fill="#0c0812" ' +
        'opacity="0.8"/><circle cx="100" cy="48" r="7" fill="#c99ae0"/>';
    } else {
      s += '<path d="M100,16 L130,28 L130,56 Q130,76 100,86 ' +
        'Q70,76 70,56 L70,28 Z" fill="#efe6d0" opacity="0.92"/>' +
        '<path d="M100,26 L120,34 L120,54 Q120,68 100,76 Q80,68 80,54 ' +
        'L80,34 Z" fill="' + tint[0] + '"/>';
    }
    s += '</svg>';
    return s;
  }

  // ---- small icons (intent, status, relic, potion, map nodes) -------------
  var ICONS = {
    attack: '<path d="M14,4 L26,4 L20,14 L28,14 L12,30 L16,18 L8,18 Z"/>',
    defend: '<path d="M16,3 L27,7 L27,16 Q27,25 16,29 Q5,25 5,16 L5,7 Z"/>',
    buff: '<path d="M16,3 L26,16 L19,16 L19,29 L13,29 L13,16 L6,16 Z"/>',
    debuff: '<path d="M16,29 L6,16 L13,16 L13,3 L19,3 L19,16 L26,16 Z"/>',
    summon: '<circle cx="11" cy="12" r="6"/><circle cx="22" cy="12" r="6"/>' +
      '<path d="M3,29 Q11,18 19,29 Z M14,29 Q22,18 30,29 Z"/>',
    heal: '<path d="M13,4 L19,4 L19,13 L28,13 L28,19 L19,19 L19,28 ' +
      'L13,28 L13,19 L4,19 L4,13 L13,13 Z"/>',
    special: '<path d="M16,2 L20,12 L30,12 L22,19 L25,30 L16,23 L7,30 ' +
      'L10,19 L2,12 L12,12 Z"/>',
    str: '<path d="M8,28 L8,14 Q8,6 14,6 L14,10 L20,10 Q26,10 25,17 ' +
      'L24,28 Z"/>',
    dex: '<path d="M16,2 Q26,12 26,20 Q26,29 16,29 Q6,29 6,20 Q6,12 16,2 Z"/>',
    weak: '<path d="M6,6 L26,26 M26,6 L6,26" stroke-width="5" ' +
      'stroke="currentColor" fill="none"/>',
    frail: '<path d="M16,3 L22,14 L14,18 L20,29" stroke-width="4" ' +
      'stroke="currentColor" fill="none"/>',
    exposed: '<circle cx="16" cy="16" r="11" fill="none" ' +
      'stroke="currentColor" stroke-width="4"/><circle cx="16" cy="16" r="4"/>',
    venom: '<path d="M16,3 Q27,15 27,21 Q27,29 16,29 Q5,29 5,21 ' +
      'Q5,15 16,3 Z"/>',
    bleed: '<path d="M16,2 Q25,14 25,20 Q25,28 16,28 Q7,28 7,20 ' +
      'Q7,14 16,2 Z"/>',
    thorns: '<path d="M16,2 L20,14 L30,8 L22,18 L30,24 L18,22 L16,30 ' +
      'L13,21 L3,25 L10,17 L2,9 L12,14 Z"/>',
    regen: '<path d="M16,28 Q4,18 6,9 Q8,3 14,5 Q16,6 16,9 Q16,6 18,5 ' +
      'Q24,3 26,9 Q28,18 16,28 Z"/>',
    intangible: '<circle cx="16" cy="13" r="9" opacity="0.75"/>' +
      '<path d="M7,29 Q16,20 25,29 Z" opacity="0.5"/>',
    artifact: '<path d="M16,2 L27,10 L22,28 L10,28 L5,10 Z"/>',
    ember: '<path d="M16,2 Q24,12 22,20 Q20,29 13,28 Q5,26 7,16 ' +
      'Q8,10 12,6 Q12,12 15,13 Q14,7 16,2 Z"/>',
    flow: '<path d="M3,12 Q10,5 16,12 Q22,19 29,12 L29,18 Q22,25 16,18 ' +
      'Q10,11 3,18 Z M3,22 Q10,15 16,22 Q22,29 29,22 L29,27 Q22,32 16,27 ' +
      'Q10,22 3,27 Z"/>',
    thorn: '<path d="M16,30 Q14,16 22,4 Q24,16 18,24 L26,18 Q24,28 16,30 Z"/>',
    gold: '<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="7" ' +
      'fill="none" stroke="#0c0812" stroke-width="2.5"/>',
    hp: '<path d="M16,28 Q4,18 6,9 Q8,3 14,5 Q16,6 16,9 Q16,6 18,5 ' +
      'Q24,3 26,9 Q28,18 16,28 Z"/>',
    energy: '<path d="M18,2 L6,18 L14,18 L12,30 L26,13 L17,13 Z"/>',
    deck: '<rect x="7" y="4" width="17" height="24" rx="3"/>' +
      '<rect x="4" y="7" width="17" height="24" rx="3" opacity="0.55"/>',
    map: '<path d="M4,7 L12,4 L20,7 L28,4 L28,25 L20,28 L12,25 L4,28 Z"/>',
    shop: '<path d="M6,12 L8,4 L24,4 L26,12 Q22,16 16,13 Q10,16 6,12 Z' +
      'M8,16 L24,16 L23,28 L9,28 Z"/>',
    rest: '<path d="M16,3 Q23,11 21,18 Q19,25 12,24 Q5,22 7,14 Q8,9 11,6 ' +
      'Q11,11 14,12 Q13,7 16,3 Z M5,28 L27,28 L24,31 L8,31 Z"/>',
    event: '<path d="M11,11 Q11,4 17,4 Q24,4 24,10 Q24,15 18,17 L18,21 ' +
      'L13,21 L13,16 Q13,12 17,11 Q20,10 19,8 Q18,7 16,8 Q14,9 14,11 Z' +
      'M13,25 L18,25 L18,30 L13,30 Z"/>',
    treasure: '<rect x="4" y="13" width="24" height="15" rx="2"/>' +
      '<path d="M4,13 Q16,3 28,13 Z"/><rect x="13" y="15" width="6" ' +
      'height="8" fill="#0c0812"/>',
    elite: '<path d="M8,26 L8,14 Q8,5 16,5 Q24,5 24,14 L24,26 L19,26 ' +
      'L19,21 L13,21 L13,26 Z"/><circle cx="12" cy="14" r="2.6" ' +
      'fill="#0c0812"/><circle cx="20" cy="14" r="2.6" fill="#0c0812"/>' +
      '<path d="M8,10 Q2,4 2,2 Q8,4 10,8 Z M24,10 Q30,4 30,2 Q24,4 22,8 Z"/>',
    boss: '<path d="M4,24 L6,9 L13,16 L16,6 L19,16 L26,9 L28,24 Z' +
      'M5,27 L27,27 L27,30 L5,30 Z"/>',
    battle: '<path d="M7,4 L13,4 L13,18 L19,18 L19,22 L13,22 L13,28 ' +
      'L7,28 Z" transform="rotate(24 16 16)"/>' +
      '<path d="M19,4 L25,4 L25,28 L19,28 L19,22 L13,22 L13,18 L19,18 Z" ' +
      'transform="rotate(-24 16 16)"/>',
  };
  function iconSVG(name, cls) {
    var body = ICONS[name] || ICONS.special;
    return '<svg viewBox="0 0 32 32" class="icon ' + (cls || '') +
      '" aria-hidden="true"><g fill="currentColor">' + body + '</g></svg>';
  }

  // Relic / potion medallions: a wax-seal disc with a glyph.
  var RELIC_GLYPH = {
    shield: 'defend', abacus: 'special', rosary: 'thorn', compass: 'map',
    seal: 'artifact', flask: 'heal', ink: 'venom', glove: 'str',
    boot: 'dex', crane: 'flow', knot: 'energy', lantern: 'ember',
    ledger: 'deck', crown: 'boss', scale: 'gold', heart: 'hp',
    vial: 'venom', bookmark: 'defend', quill: 'ember', shard: 'special',
    bell: 'buff', veil: 'intangible', margin: 'deck', hourglass: 'energy',
    inkheart: 'hp', pagecrown: 'boss',
  };
  function relicSVG(relic) {
    var glyph = RELIC_GLYPH[relic.icon] || 'special';
    var tierColor = { starter: '#c9a44a', common: '#b8a888',
      uncommon: '#5cc2b8', rare: '#f4d98a', boss: '#e04a5e' }[relic.tier];
    return '<svg viewBox="0 0 48 48" class="relic-svg">' +
      '<circle cx="24" cy="24" r="21" fill="#1c1428" stroke="' + tierColor +
      '" stroke-width="2.5"/><circle cx="24" cy="24" r="16.5" fill="none" ' +
      'stroke="' + tierColor + '" stroke-width="1" stroke-dasharray="3 4" ' +
      'opacity="0.7"/><g transform="translate(10,10) scale(0.875)" ' +
      'fill="' + tierColor + '">' + (ICONS[glyph] || ICONS.special) +
      '</g></svg>';
  }
  function potionSVG(potion) {
    var colors = { 'flask-red': '#e04a5e', 'flask-blue': '#3a9bc2',
      'flask-orange': '#e2703a', 'flask-teal': '#3ac2a8',
      'flask-yellow': '#f4d94a', 'flask-violet': '#9a6ae0',
      'flask-black': '#4a4258', 'flask-green': '#6ac23a',
      'flask-pale': '#d9e2ee', 'flask-gold': '#f4b84a',
      'flask-pink': '#e06ab8', 'flask-rainbow': '#b83a8e' };
    var c = colors[potion.icon] || '#3a9bc2';
    return '<svg viewBox="0 0 48 48" class="potion-svg">' +
      '<rect x="20" y="4" width="8" height="7" rx="2" fill="#8a6a3c"/>' +
      '<path d="M20,11 L28,11 L34,26 Q38,40 24,42 Q10,40 14,26 Z" ' +
      'fill="#1c2a3a" stroke="#b8c4d9" stroke-width="2"/>' +
      '<path d="M16,28 Q24,23 32,28 Q35,38 24,39 Q13,38 16,28 Z" fill="' +
      c + '"/><circle cx="21" cy="33" r="2.4" fill="#ffffff" opacity="0.7"/>' +
      '<circle cx="27" cy="30" r="1.6" fill="#ffffff" opacity="0.6"/></svg>';
  }

  // Compass rose for title / map decoration.
  function compassSVG(size) {
    var s = '<svg viewBox="0 0 100 100" class="compass-svg" width="' + size +
      '" height="' + size + '">';
    for (var i = 0; i < 8; i++) {
      var long = i % 2 === 0;
      s += '<path d="M50,50 L' + (long ? '50,4' : '50,16') + ' L56,50 Z" ' +
        'fill="' + (i % 2 ? '#8a7a52' : '#f4d98a') + '" transform="rotate(' +
        (i * 45) + ' 50 50)"/>';
    }
    s += '<circle cx="50" cy="50" r="9" fill="#1c1428" stroke="#f4d98a" ' +
      'stroke-width="2"/><circle cx="50" cy="50" r="3.5" fill="#f4d98a"/></svg>';
    return s;
  }

  GA.art = {
    creatureSVG: creatureSVG, heroSVG: heroSVG, cardArtSVG: cardArtSVG,
    iconSVG: iconSVG, relicSVG: relicSVG, potionSVG: potionSVG,
    compassSVG: compassSVG, esc: esc,
  };
})();
