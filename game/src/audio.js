// audio.js — every sound is synthesized with Web Audio: a puttering
// engine, wind over the wings, the chapel bell when a beacon lights,
// thunder inside storm fronts, and a low-light warning tick. No files,
// no network. Starts on the first user gesture, M mutes.
(function (root) {
  'use strict';

  var ctx = null, master = null, muted = false;
  var engineOsc = null, engineGain = null, engineFilter = null;
  var windGain = null, windFilter = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);

    // Engine: sawtooth through a lowpass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 58;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    // Wind: looped noise through a bandpass, gain follows airspeed.
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(master);
    src.start();
    return true;
  }

  // Called every frame while flying; cheap parameter ramps only.
  function flight(throttle, speed, storm) {
    if (!ctx) return;
    var t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(46 + throttle * 74, t, 0.08);
    engineFilter.frequency.setTargetAtTime(320 + throttle * 720, t, 0.1);
    engineGain.gain.setTargetAtTime(0.05 + throttle * 0.075, t, 0.12);
    windGain.gain.setTargetAtTime(Math.min(0.16, speed * 0.0011) + storm * 0.09, t, 0.15);
    windFilter.frequency.setTargetAtTime(520 + speed * 6 + storm * 380, t, 0.2);
  }

  function hush() {
    if (!ctx) return;
    var t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(0, t, 0.2);
    windGain.gain.setTargetAtTime(0, t, 0.2);
  }

  // The beacon bell: two inharmonic partials, long decay. Chain links
  // ring a step higher each time.
  function bell(chain) {
    if (!ensure()) return;
    var base = 392 * Math.pow(1.0595, Math.min(chain || 0, 8));
    [1, 2.76, 5.4].forEach(function (mult, i) {
      var o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * mult;
      var g = ctx.createGain();
      var t = ctx.currentTime;
      g.gain.setValueAtTime(0.22 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 - i * 0.5);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 2.6);
    });
  }

  function thunder() {
    if (!ensure()) return;
    var len = ctx.sampleRate * 1.6;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish rumble
      data[i] = last * 3.2 * (1 - i / len);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 220;
    var g = ctx.createGain(); g.gain.value = 0.5;
    src.connect(f).connect(g).connect(master);
    src.start();
  }

  function tick() { // low cockpit light warning
    if (!ensure()) return;
    var o = ctx.createOscillator();
    o.type = 'square'; o.frequency.value = 1180;
    var g = ctx.createGain();
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.1);
  }

  function click() {
    if (!ensure()) return;
    var o = ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = 660;
    var g = ctx.createGain();
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.08);
  }

  function thud(hard) {
    if (!ensure()) return;
    var o = ctx.createOscillator();
    o.type = 'sine';
    var t = ctx.currentTime;
    o.frequency.setValueAtTime(hard ? 90 : 120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    var g = ctx.createGain();
    g.gain.setValueAtTime(hard ? 0.5 : 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.45);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.85;
    return muted;
  }

  root.BD = root.BD || {};
  root.BD.audio = {
    ensure: ensure, flight: flight, hush: hush, bell: bell,
    thunder: thunder, tick: tick, click: click, thud: thud,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
