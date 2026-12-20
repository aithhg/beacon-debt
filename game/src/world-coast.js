// world-coast.js — the night coast itself. One analytic coastline
// (sea west, land east), 12 lighthouse sites from the codex, a home
// runway, and the storm-front band a sortie flies through. Pure
// functions of position: no state, so rendering and physics agree.
(function (root) {
  'use strict';
  var R = root.BD.rng;
  var CODEX = root.BD.codex;

  // Coastline x at northing y: layered sines make bays and headlands
  // that repeat identically every run (and in every screenshot).
  function coastX(y) {
    return 260 * Math.sin(y * 0.00042)
         + 150 * Math.sin(y * 0.00113 + 1.9)
         + 60 * Math.sin(y * 0.0031 + 0.6);
  }

  // Terrain height on land: rises inland, cliff at the waterline.
  function landHeight(x, y) {
    var inland = x - coastX(y);
    if (inland <= 0) return 0;
    var hills = 26 * Math.sin(y * 0.0016 + x * 0.0009)
              + 14 * Math.sin(y * 0.0042 - x * 0.0017);
    return Math.min(120, inland * 0.16) + Math.max(0, hills) * R.smoothstep(0, 500, inland);
  }

  function isSea(x, y) { return x < coastX(y) - 6; }
  function isFoam(x, y) { return Math.abs(x - coastX(y)) <= 26; }

  // Home strip: flat ground carved into the land near Vesper Reach.
  var RUNWAY = { x: 0, y0: 0, y1: 460, halfWidth: 19, heading: 0 };
  RUNWAY.x = coastX(230) + 330; // safely inland of the surf

  function onRunway(x, y) {
    return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth &&
           y >= RUNWAY.y0 - 30 && y <= RUNWAY.y1 + 30;
  }
  function runwayCenterline(x) { return Math.abs(x - RUNWAY.x); }

  // Lighthouse world positions, derived once from the codex table.
  var SITES = CODEX.lighthouses.map(function (lh, i) {
    return {
      index: i,
      data: lh,
      x: coastX(lh.y) + 55,
      y: lh.y,
      baseAlt: landHeight(coastX(lh.y) + 55, lh.y),
      lampAlt: 0 // filled below
    };
  });
  SITES.forEach(function (s) { s.lampAlt = s.baseAlt + s.data.lamp; });

  // A storm front is a band across the coast centred on the sortie's
  // furthest target: you fly into it, work in it, and fly home out of it.
  function stormBand(sortie) {
    if (!sortie || sortie.storm < 0) return null;
    var furthest = Math.max.apply(null, sortie.targets);
    var centreY = SITES[furthest].y - 500;
    return { y0: centreY - 1500, y1: centreY + 1900, front: CODEX.stormFronts[sortie.storm] };
  }
  function stormStrength(band, y) {
    if (!band) return 0;
    var fade = 700;
    return R.smoothstep(band.y0 - fade, band.y0 + fade, y) *
           (1 - R.smoothstep(band.y1 - fade, band.y1 + fade, y));
  }

  // Buoys: a dotted line of channel markers off the coast, cheap depth cues.
  function buoyAt(i) {
    var y = i * 620 + 300;
    return { x: coastX(y) - 240 - (i % 3) * 90, y: y };
  }

  root.BD = root.BD || {};
  root.BD.world = {
    coastX: coastX, landHeight: landHeight, isSea: isSea, isFoam: isFoam,
    RUNWAY: RUNWAY, onRunway: onRunway, runwayCenterline: runwayCenterline,
    SITES: SITES, stormBand: stormBand, stormStrength: stormStrength,
    buoyAt: buoyAt
  };
})(typeof window !== 'undefined' ? window : globalThis);
