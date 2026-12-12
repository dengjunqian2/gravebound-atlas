// Gravebound Atlas — synthesized audio.
// WebAudio only: card whooshes, sword hits, block clangs, venom sizzles,
// coin chimes, relic fanfares, and a sparse generative plucked-string pad
// per act. Nothing loads; audio starts after the first user gesture.
(function () {
  'use strict';
  var GA = (window.GA = window.GA || {});

  var ctx = null, master = null, musicGain = null, sfxGain = null;
  var settings = { muted: false, music: 0.5, sfx: 0.8 };
  var musicTimer = null, currentAct = 1;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = settings.muted ? 0 : 1;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = settings.music * 0.16;
      musicGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = settings.sfx;
      sfxGain.connect(master);
    } catch (e) { return false; }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, dest) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest || sfxGain);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(sfxGain);
    src.start(t);
  }

  var SFX = {
    draw: function () { noise(0.12, 0.06, 2400); },
    play: function () { noise(0.16, 0.1, 1600); tone(520, 0.1, 'triangle', 0.05, 760); },
    attack: function () { noise(0.14, 0.16, 900); tone(190, 0.16, 'sawtooth', 0.1, 70); },
    heavy: function () { noise(0.3, 0.24, 500); tone(120, 0.34, 'sawtooth', 0.16, 45); },
    block: function () { tone(880, 0.18, 'square', 0.05); tone(1320, 0.22, 'sine', 0.07); },
    hurt: function () { tone(220, 0.2, 'sawtooth', 0.12, 110); },
    venom: function () { noise(0.35, 0.08, 3400, 'highpass'); },
    heal: function () { tone(523, 0.3, 'sine', 0.1); setTimeout(function () { tone(784, 0.36, 'sine', 0.1); }, 90); },
    coin: function () { tone(1568, 0.12, 'square', 0.05); setTimeout(function () { tone(2093, 0.2, 'square', 0.05); }, 70); },
    relic: function () {
      [523, 659, 784, 1047].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.4, 'triangle', 0.12); }, i * 110);
      });
    },
    potion: function () { tone(392, 0.16, 'sine', 0.1, 587); },
    death: function () { tone(320, 0.7, 'sawtooth', 0.12, 55); noise(0.5, 0.1, 400); },
    victory: function () {
      [392, 523, 659, 784, 1047].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.55, 'triangle', 0.13); }, i * 140);
      });
    },
    step: function () { noise(0.07, 0.05, 700); },
    boss: function () { tone(98, 1.1, 'sawtooth', 0.18, 92); tone(147, 1.1, 'sawtooth', 0.1, 139); },
    click: function () { tone(740, 0.05, 'triangle', 0.05); },
    error: function () { tone(160, 0.16, 'square', 0.07, 120); },
    shuffle: function () { noise(0.22, 0.07, 2000); },
  };

  // Generative pad: slow plucked notes from an act scale over a root drone.
  var SCALES = {
    1: [196, 233.1, 261.6, 311.1, 392, 466.2],       // ash: G minor-ish
    2: [174.6, 220, 261.6, 329.6, 392, 523.3],       // flood: F major-ish
    3: [164.8, 196, 246.9, 293.7, 370, 493.9],       // observatory: E minor
  };
  function pluck(freq) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    var filter = ctx.createBiquadFilter();
    osc.type = 'triangle'; osc.frequency.value = freq;
    filter.type = 'lowpass'; filter.frequency.value = 1400;
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    osc.connect(filter); filter.connect(g); g.connect(musicGain);
    osc.start(t); osc.stop(t + 2.7);
  }
  function startMusic(act) {
    currentAct = act || currentAct;
    if (!ensure() || musicTimer) return;
    var step = 0;
    musicTimer = setInterval(function () {
      if (settings.muted || !ctx) return;
      var scale = SCALES[currentAct] || SCALES[1];
      if (step % 8 === 0) pluck(scale[0] / 2);
      if (Math.random() < 0.72) {
        pluck(scale[Math.floor(Math.random() * scale.length)] *
          (Math.random() < 0.25 ? 2 : 1));
      }
      step++;
    }, 1450);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  GA.audio = {
    sfx: function (name) { if (SFX[name]) SFX[name](); },
    startMusic: startMusic,
    stopMusic: stopMusic,
    setAct: function (act) { currentAct = act; },
    configure: function (next) {
      settings = Object.assign({}, settings, next || {});
      if (master) master.gain.value = settings.muted ? 0 : 1;
      if (musicGain) musicGain.gain.value = settings.music * 0.16;
      if (sfxGain) sfxGain.gain.value = settings.sfx;
    },
    settings: function () { return settings; },
    unlock: ensure,
  };
})();
