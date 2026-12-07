// Neon Harbor FC — synthesised sound effects with WebAudio (no audio files).
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};

  var ctx = null;
  var master = null;
  var muted = false;
  var crowdGain = null;
  var crowdLevel = 0.12;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    startCrowdBed();
    return true;
  }

  function noiseBuffer(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startCrowdBed() {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2.5);
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = crowdLevel;
    src.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(master);
    src.start();
  }

  function setCrowdExcitement(level) {
    crowdLevel = 0.1 + level * 0.5;
    if (crowdGain && ctx) {
      crowdGain.gain.setTargetAtTime(crowdLevel, ctx.currentTime, 0.25);
    }
  }

  function kick(power) {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + power * 60, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.5 + power * 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  function whistle(longBlast) {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    var dur = longBlast ? 0.7 : 0.22;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    lfo.frequency.value = 38;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
    gain.gain.setValueAtTime(0.16, t + dur - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  function goalCheer() {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2.2);
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.linearRampToValueAtTime(1500, t + 0.3);
    filter.Q.value = 0.5;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.85, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.02, t + 2.1);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    // Harbour fog-horn: two low saws a fifth apart.
    [98, 147].forEach(function (freq) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.1);
      g.gain.setValueAtTime(0.14, t + 0.9);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 1.5);
    });
    setCrowdExcitement(1);
  }

  function postClang() {
    if (!ensureContext()) return;
    var t = ctx.currentTime;
    [1180, 1760].forEach(function (freq, i) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.2 - i * 0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.55;
    return muted;
  }

  function isMuted() { return muted; }

  NHFC.Audio = {
    ensureContext: ensureContext,
    kick: kick,
    whistle: whistle,
    goalCheer: goalCheer,
    postClang: postClang,
    setCrowdExcitement: setCrowdExcitement,
    toggleMute: toggleMute,
    isMuted: isMuted
  };
})();
