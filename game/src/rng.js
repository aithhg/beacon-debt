// rng.js — seeded randomness and small math helpers shared by every module.
// Deterministic seeds make the ?shot= scenes reproducible frame for frame.
(function (root) {
  'use strict';

  // mulberry32: tiny, fast, good enough for star fields and coast shapes.
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Hash a pair of integers to a stable 0..1 value (town lights, wave sparkle).
  function hash2(x, y) {
    var h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, v) {
    var t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  // Shortest signed angle from a to b, in radians.
  function angleDelta(a, b) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function deg(rad) { return rad * 180 / Math.PI; }
  function rad(degv) { return degv * Math.PI / 180; }
  // Heading in degrees 0..359, aviation style (000 = north).
  function headingDeg(h) {
    var d = Math.round(deg(h)) % 360;
    return d < 0 ? d + 360 : d;
  }
  function pad3(n) { return ('00' + n).slice(-3); }

  var api = {
    makeRng: makeRng, hash2: hash2, clamp: clamp, lerp: lerp,
    smoothstep: smoothstep, angleDelta: angleDelta, deg: deg, rad: rad,
    headingDeg: headingDeg, pad3: pad3
  };

  root.BD = root.BD || {};
  root.BD.rng = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
