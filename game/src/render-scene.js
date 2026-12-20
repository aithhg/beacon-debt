// render-scene.js — draws the night. Deep-sea blue and lighthouse gold,
// nothing else. Sky with seeded stars, a scanline ground plane that
// knows sea from land from runway, striped towers with rotating beams,
// gold target rings over dark lamps, and your own plane from behind —
// its canopy glow is the cockpit light you are spending.
(function (root) {
  'use strict';
  var R = root.BD.rng;
  var CAM = root.BD.camera;
  var WORLD = root.BD.world;
  var W = CAM.W, H = CAM.H, FOCAL = CAM.FOCAL;

  var PAL = {
    skyTop: '#030b18', skyMid: '#0a2242', horizon: '#1a4470',
    sea: '#12416e', seaDeep: '#0d3460', foam: '#8fc6d8',
    land: '#173c5a', landHigh: '#23567c', town: '#e8b96a',
    gold: '#ffd166', goldHot: '#ffb703', bone: '#e8e4d8',
    ink: '#04101f', asphalt: '#1a2733'
  };

  function mix(c1, c2, t) {
    var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
    var r = Math.round(R.lerp(a >> 16, b >> 16, t));
    var g = Math.round(R.lerp((a >> 8) & 255, (b >> 8) & 255, t));
    var bl = Math.round(R.lerp(a & 255, b & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  // ---- sky ---------------------------------------------------------------
  var starField = null;
  function stars(seed) {
    if (starField && starField.seed === seed) return starField.list;
    var rng = R.makeRng(seed * 7919 + 13);
    var list = [];
    for (var i = 0; i < 340; i++) {
      list.push({ az: rng() * Math.PI * 2, el: Math.pow(rng(), 1.6) * 0.9 + 0.03, s: rng() });
    }
    starField = { seed: seed, list: list };
    return list;
  }

  function drawSky(ctx, view) {
    var cam = view.cam;
    var hy = CAM.horizonY(cam);
    var g = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
    g.addColorStop(0, PAL.skyTop);
    g.addColorStop(0.62, PAL.skyMid);
    g.addColorStop(1, view.storm > 0.4 ? '#1a2c40' : PAL.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Stars fade as the storm closes in.
    var starAlpha = 1 - view.storm * 0.92;
    if (starAlpha > 0.03) {
      var list = stars(view.seed);
      for (var i = 0; i < list.length; i++) {
        var st = list[i];
        var rel = R.angleDelta(cam.heading, st.az);
        if (Math.abs(rel) > 1.15) continue;
        var sx = W / 2 + Math.tan(rel) * FOCAL;
        var sy = hy - Math.tan(st.el) * FOCAL * 0.8;
        if (sy < -4 || sy > hy) continue;
        ctx.globalAlpha = starAlpha * (0.35 + st.s * 0.65);
        ctx.fillStyle = st.s > 0.85 ? '#ffe9b0' : '#cfe6ff';
        var sz = st.s > 0.92 ? 2.4 : 1.4;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    // The moon keeps a fixed bearing north-west: a free compass.
    var moonRel = R.angleDelta(cam.heading, -0.7);
    if (Math.abs(moonRel) < 1.1 && view.storm < 0.85) {
      var mx = W / 2 + Math.tan(moonRel) * FOCAL;
      var my = hy - 300;
      var mg = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
      mg.addColorStop(0, 'rgba(255,243,196,0.5)');
      mg.addColorStop(1, 'rgba(255,243,196,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - 90, my - 90, 180, 180);
      ctx.fillStyle = '#fdf6d8';
      ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(180,190,205,0.55)';
      ctx.beginPath(); ctx.arc(mx - 7, my - 4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 6, my + 8, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Gold spill on the horizon: the brighter the coast, the warmer it is.
    if (view.litCount > 0) {
      var hg = ctx.createRadialGradient(W / 2, hy, 40, W / 2, hy, 720);
      hg.addColorStop(0, 'rgba(255,183,3,' + Math.min(0.34, 0.07 * view.litCount) + ')');
      hg.addColorStop(1, 'rgba(255,183,3,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, Math.max(0, hy - 320), W, 340);
    }
  }

  // ---- ground: scanline sea / land / runway ------------------------------
  function drawGround(ctx, view) {
    var cam = view.cam;
    var hy0 = CAM.horizonY(cam);
    var fx = Math.sin(cam.heading), fy = Math.cos(cam.heading);
    var tanRoll = Math.tan(cam.roll);
    var rowH = 4, colStep = 10;
    var yStart = Math.max(0, Math.floor(hy0 - Math.abs(tanRoll) * W / 2) - 6);

    for (var sy = yStart; sy < H; sy += rowH) {
      var runColor = null, runStart = 0;
      for (var sx = 0; sx <= W; sx += colStep) {
        var hy = hy0 - (sx - W / 2) * tanRoll;
        var dyPix = sy + rowH - hy;
        var color = null;
        if (dyPix >= 3) {
          var d = cam.alt * FOCAL / dyPix;
          if (d < 11000) {
            var rightDist = (sx - W / 2) * d / FOCAL;
            var wx = cam.x + fx * d + fy * rightDist;
            var wy = cam.y + fy * d - fx * rightDist;
            color = groundColor(view, wx, wy, d);
          }
        }
        if (color !== runColor) {
          if (runColor) {
            ctx.fillStyle = runColor;
            ctx.fillRect(runStart, sy, sx - runStart, rowH + 1);
          }
          runColor = color; runStart = sx;
        }
      }
      if (runColor) {
        ctx.fillStyle = runColor;
        ctx.fillRect(runStart, sy, W - runStart, rowH + 1);
      }
    }
  }

  function groundColor(view, wx, wy, d) {
    var haze = R.smoothstep(900, 9000, d);
    var c;
    if (WORLD.onRunway(wx, wy)) {
      var centre = Math.abs(wx - WORLD.RUNWAY.x) < 2.4 && (wy % 64) < 34;
      var edge = Math.abs(Math.abs(wx - WORLD.RUNWAY.x) - WORLD.RUNWAY.halfWidth) < 1.6;
      c = centre ? '#dfe9f2' : edge ? '#ffd166' : PAL.asphalt;
      return mix(c, PAL.horizon, haze * 0.7);
    }
    if (WORLD.isSea(wx, wy)) {
      // Wave sparkle cells; brighter near lit beacons (light on water).
      var sparkle = R.hash2(Math.floor(wx / 85), Math.floor(wy / 85));
      c = sparkle > 0.93 && d < 4200 ? '#1d4e79' : (sparkle < 0.3 ? PAL.seaDeep : PAL.sea);
      var glow = litGlow(view, wx, wy);
      if (glow > 0) c = mix(c, '#8a6420', glow * 0.55);
      return mix(c, PAL.horizon, haze);
    }
    if (WORLD.isFoam(wx, wy)) {
      var foamPulse = 0.5 + 0.5 * Math.sin(view.time * 1.4 + wy * 0.02);
      return mix(PAL.foam, PAL.horizon, 0.35 + haze * 0.6 - foamPulse * 0.12);
    }
    // Land: height shading, town lights, warm pools under lit towers.
    var h = WORLD.landHeight(wx, wy);
    c = mix(PAL.land, PAL.landHigh, R.clamp(h / 90, 0, 1));
    var townCell = R.hash2(Math.floor(wx / 80), Math.floor(wy / 80));
    if (townCell > 0.945 && d < 3000) c = mix(PAL.town, c, 0.45);
    var g2 = litGlow(view, wx, wy);
    if (g2 > 0) c = mix(c, '#7a5a1e', g2 * 0.6);
    return mix(c, PAL.horizon, haze);
  }

  // How much relit-beacon light falls on this patch of coast, 0..1.
  function litGlow(view, wx, wy) {
    var best = 0;
    for (var i = 0; i < WORLD.SITES.length; i++) {
      if (!view.lit[i]) continue;
      var s = WORLD.SITES[i];
      var dy = wy - s.y;
      if (dy > 1100 || dy < -1100) continue;
      var dx = wx - s.x;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var g = R.clamp(1 - dist / 1100, 0, 1);
      if (g > best) best = g;
    }
    return best * best;
  }

  // ---- objects: buoys, runway lights, lighthouses ------------------------
  function drawObjects(ctx, view) {
    var cam = view.cam;
    var drawList = [];

    // Channel buoys blinking off the coast.
    var baseBuoy = Math.max(0, Math.floor((cam.y - 800) / 620));
    for (var b = baseBuoy; b < baseBuoy + 16; b++) {
      var buoy = WORLD.buoyAt(b);
      drawList.push({ kind: 'buoy', x: buoy.x, y: buoy.y, alt: 3, idx: b });
    }
    // Runway edge lights: two dotted gold lines you can land by.
    for (var ry = WORLD.RUNWAY.y0; ry <= WORLD.RUNWAY.y1; ry += 46) {
      drawList.push({ kind: 'edge', x: WORLD.RUNWAY.x - WORLD.RUNWAY.halfWidth - 3, y: ry, alt: 2 });
      drawList.push({ kind: 'edge', x: WORLD.RUNWAY.x + WORLD.RUNWAY.halfWidth + 3, y: ry, alt: 2 });
    }
    WORLD.SITES.forEach(function (s, i) {
      drawList.push({ kind: 'tower', x: s.x, y: s.y, alt: s.lampAlt, idx: i });
    });

    drawList.forEach(function (o) { o.proj = CAM.project(cam, o.x, o.y, o.alt); });
    drawList = drawList.filter(function (o) { return o.proj && o.proj.depth < 9500; });
    drawList.sort(function (a, b2) { return b2.proj.depth - a.proj.depth; });

    drawList.forEach(function (o) {
      if (o.kind === 'buoy') drawBuoy(ctx, view, o);
      else if (o.kind === 'edge') drawEdgeLight(ctx, o);
      else drawTower(ctx, view, o);
    });
  }

  function drawBuoy(ctx, view, o) {
    var p = o.proj;
    var blink = (view.time * 0.7 + o.idx * 0.37) % 1 < 0.16;
    var s = Math.max(1.6, 5 * p.scale);
    ctx.fillStyle = '#7a2e1d';
    ctx.fillRect(p.x - s / 2, p.y - s, s, s);
    if (blink) {
      ctx.fillStyle = '#ff5d47';
      ctx.beginPath(); ctx.arc(p.x, p.y - s - 2, Math.max(1.8, 3.4 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawEdgeLight(ctx, o) {
    var p = o.proj;
    var r = Math.max(1.4, 3.2 * p.scale);
    ctx.fillStyle = 'rgba(255,209,102,0.28)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }

  function drawTower(ctx, view, o) {
    var site = WORLD.SITES[o.idx];
    var cam = view.cam;
    var base = CAM.project(cam, site.x, site.y, site.baseAlt);
    var lamp = o.proj;
    if (!base) return;
    var isLit = !!view.lit[o.idx];
    var isTarget = view.targets.indexOf(o.idx) >= 0 && !isLit;
    var isNext = view.nextTarget === o.idx;

    // Rotating beams first, behind the tower silhouette.
    if (isLit) {
      var beamLen = Math.min(520, 900 * lamp.scale + 120);
      var ang = view.time * 0.55 + o.idx * 1.7;
      for (var k = 0; k < 2; k++) {
        var a = ang + k * Math.PI;
        var ex = lamp.x + Math.cos(a) * beamLen;
        var ey = lamp.y + Math.sin(a) * beamLen * 0.16;
        var grad = ctx.createLinearGradient(lamp.x, lamp.y, ex, ey);
        grad.addColorStop(0, 'rgba(255,214,110,0.42)');
        grad.addColorStop(1, 'rgba(255,214,110,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(lamp.x, lamp.y);
        ctx.lineTo(ex, ey - beamLen * 0.055);
        ctx.lineTo(ex, ey + beamLen * 0.055);
        ctx.closePath(); ctx.fill();
      }
    }

    // Tower: tapered, bone and deep-blue stripes, gallery, lamp room.
    var hPx = Math.max(6, base.y - lamp.y);
    var wBase = Math.max(3, 15 * lamp.scale + hPx * 0.09);
    var wTop = wBase * 0.55;
    var stripes = 5;
    for (var sIdx = 0; sIdx < stripes; sIdx++) {
      var t0 = sIdx / stripes, t1 = (sIdx + 1) / stripes;
      var y0 = base.y - hPx * t0, y1 = base.y - hPx * t1;
      var wa = R.lerp(wBase, wTop, t0) / 2, wb = R.lerp(wBase, wTop, t1) / 2;
      ctx.fillStyle = sIdx % 2 === 0 ? PAL.bone : '#173a5c';
      if (!isLit) ctx.fillStyle = mix(ctx.fillStyle === PAL.bone ? '#8d929c' : '#122a44', PAL.horizon, 0.25);
      ctx.beginPath();
      ctx.moveTo(base.x - wa, y0); ctx.lineTo(base.x + wa, y0);
      ctx.lineTo(base.x + wb, y1); ctx.lineTo(base.x - wb, y1);
      ctx.closePath(); ctx.fill();
    }
    // Lamp room.
    var lampR = Math.max(2.4, wTop * 0.62);
    if (isLit) {
      var glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, lampR * 7);
      glow.addColorStop(0, 'rgba(255,230,160,0.95)');
      glow.addColorStop(0.25, 'rgba(255,183,3,0.45)');
      glow.addColorStop(1, 'rgba(255,183,3,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lamp.x - lampR * 7, lamp.y - lampR * 7, lampR * 14, lampR * 14);
      ctx.fillStyle = '#fff3c4';
    } else {
      ctx.fillStyle = '#0a1626';
    }
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, lampR, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(232,228,216,0.8)';
    ctx.lineWidth = Math.max(1, lampR * 0.22);
    ctx.stroke();
    // Roof cap.
    ctx.fillStyle = '#0d2436';
    ctx.beginPath();
    ctx.moveTo(lamp.x - lampR * 1.25, lamp.y - lampR * 0.7);
    ctx.lineTo(lamp.x + lampR * 1.25, lamp.y - lampR * 0.7);
    ctx.lineTo(lamp.x, lamp.y - lampR * 1.9);
    ctx.closePath(); ctx.fill();

    // Target ring: fly through it and press SPACE to pay the debt.
    if (isTarget) {
      var ring = CAM.project(cam, site.x, site.y, site.lampAlt + 34);
      if (ring) {
        var pulse = 1 + 0.1 * Math.sin(view.time * 3.2);
        var rr = Math.max(9, 34 * ring.scale) * pulse;
        ctx.strokeStyle = isNext ? PAL.goldHot : 'rgba(255,209,102,0.55)';
        ctx.lineWidth = isNext ? 4 : 2.5;
        ctx.beginPath(); ctx.arc(ring.x, ring.y, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,209,102,0.3)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ring.x, ring.y, rr * 1.35, 0, Math.PI * 2); ctx.stroke();
        // Light pillar so the target reads from kilometres away.
        var pillar = ctx.createLinearGradient(0, ring.y - 190, 0, ring.y);
        pillar.addColorStop(0, 'rgba(255,209,102,0)');
        pillar.addColorStop(1, 'rgba(255,209,102,' + (isNext ? 0.4 : 0.2) + ')');
        ctx.fillStyle = pillar;
        ctx.fillRect(ring.x - 3, ring.y - 190, 6, 190);
        if (isNext && ring.depth < 5200) {
          ctx.fillStyle = PAL.gold;
          ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(site.data.name.toUpperCase() + '  ' +
            (ring.depth / 1000).toFixed(1) + ' km', ring.x, ring.y - rr - 14);
        }
      }
    }
  }

  // ---- the plane, from behind ---------------------------------------------
  function drawPlane(ctx, view) {
    var p = view.plane;
    var cam = view.cam;
    var cx = W / 2 + R.clamp(R.angleDelta(cam.heading, p.heading), -0.4, 0.4) * 260;
    var cy = H * 0.655 + (p.pitch - cam.pitch) * 130;
    var bank = R.clamp(p.roll - cam.roll, -0.9, 0.9);
    var span = 356;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bank);

    // Wings with slight dihedral, gold tips catching beacon light.
    var wingGrad = ctx.createLinearGradient(-span / 2, 0, span / 2, 0);
    wingGrad.addColorStop(0, '#0a1c30');
    wingGrad.addColorStop(0.5, '#1b3c5e');
    wingGrad.addColorStop(1, '#0a1c30');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-span / 2, 6);
    ctx.lineTo(-span / 2 + 26, -12);
    ctx.lineTo(-34, -20);
    ctx.lineTo(34, -20);
    ctx.lineTo(span / 2 - 26, -12);
    ctx.lineTo(span / 2, 6);
    ctx.lineTo(span / 2 - 40, 14);
    ctx.lineTo(30, 8);
    ctx.lineTo(-30, 8);
    ctx.lineTo(-span / 2 + 40, 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.goldHot;
    ctx.fillRect(-span / 2, 2, 22, 5);
    ctx.fillRect(span / 2 - 22, 2, 22, 5);

    // Fuselage.
    var fus = ctx.createLinearGradient(0, -64, 0, 34);
    fus.addColorStop(0, '#26507c');
    fus.addColorStop(1, '#0a1c30');
    ctx.fillStyle = fus;
    ctx.beginPath();
    ctx.ellipse(0, -12, 27, 52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tailplane and fin.
    ctx.fillStyle = '#14334f';
    ctx.beginPath();
    ctx.moveTo(-86, 30); ctx.lineTo(-70, 20); ctx.lineTo(70, 20); ctx.lineTo(86, 30);
    ctx.lineTo(64, 38); ctx.lineTo(-64, 38);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b3c5e';
    ctx.beginPath();
    ctx.moveTo(-5, 34); ctx.lineTo(0, -2); ctx.lineTo(9, 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.goldHot;
    ctx.fillRect(-2.5, 2, 5, 30);

    // Canopy: its glow IS the cockpit light balance.
    var glowA = 0.08 + 0.92 * (p.cockpit / 100);
    var canopy = ctx.createRadialGradient(0, -34, 2, 0, -34, 30);
    canopy.addColorStop(0, 'rgba(255,236,180,' + (0.95 * glowA) + ')');
    canopy.addColorStop(0.55, 'rgba(255,183,3,' + (0.5 * glowA) + ')');
    canopy.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = canopy;
    ctx.beginPath(); ctx.ellipse(0, -34, 30, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mix('#0a1626', '#ffe9b0', glowA * 0.85);
    ctx.beginPath(); ctx.ellipse(0, -36, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
    // Instrument shimmer inside the canopy when light remains.
    if (p.cockpit > 4) {
      ctx.fillStyle = 'rgba(140,255,190,' + (0.75 * glowA) + ')';
      ctx.fillRect(-9, -30, 5, 3.4);
      ctx.fillRect(3, -30, 5, 3.4);
      ctx.fillStyle = 'rgba(255,209,102,' + (0.8 * glowA) + ')';
      ctx.fillRect(-3, -24, 6, 3);
    }

    // Nav lights: port red, starboard green, tail strobe.
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(-span / 2 + 4, 4, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3dff8e';
    ctx.beginPath(); ctx.arc(span / 2 - 4, 4, 4.2, 0, Math.PI * 2); ctx.fill();
    if ((view.time * 1.1) % 1 < 0.07) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(0, 36, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- weather & darkness --------------------------------------------------
  function drawRain(ctx, view) {
    if (view.storm <= 0.02) return;
    var rng = R.makeRng(view.seed * 31 + Math.floor(view.time * 24));
    ctx.strokeStyle = 'rgba(180,215,245,' + (0.16 + view.storm * 0.3) + ')';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    var drops = Math.floor(90 * view.storm) + 20;
    var slant = 14 + view.storm * 26;
    for (var i = 0; i < drops; i++) {
      var x = rng() * (W + 120) - 60;
      var y = rng() * H;
      var len = 16 + rng() * 26;
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant * (len / 30), y + len);
    }
    ctx.stroke();
    // Cloud deck pressing down.
    var cg = ctx.createLinearGradient(0, 0, 0, 240);
    cg.addColorStop(0, 'rgba(6,14,24,' + (0.75 * view.storm) + ')');
    cg.addColorStop(1, 'rgba(6,14,24,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, 240);
  }

  // The debt made visible: the darker the cockpit, the narrower the world.
  function drawDarkness(ctx, view) {
    var dark = 1 - view.plane.cockpit / 100;
    if (dark <= 0.01) return;
    ctx.fillStyle = 'rgba(1,4,10,' + (dark * 0.14) + ')';
    ctx.fillRect(0, 0, W, H);
    var inner = R.lerp(860, 380, dark);
    var vg = ctx.createRadialGradient(W / 2, H * 0.52, inner * 0.42, W / 2, H * 0.52, inner);
    vg.addColorStop(0, 'rgba(0,2,6,0)');
    vg.addColorStop(1, 'rgba(0,2,6,' + (0.12 + dark * 0.48) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawScene(ctx, view) {
    drawSky(ctx, view);
    drawGround(ctx, view);
    drawObjects(ctx, view);
    if (view.flash > 0) {
      ctx.fillStyle = 'rgba(210,228,255,' + (view.flash * 0.4) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    drawRain(ctx, view);
    drawPlane(ctx, view);
    drawDarkness(ctx, view);
  }

  root.BD = root.BD || {};
  root.BD.render = { drawScene: drawScene, PAL: PAL, mix: mix };
})(typeof window !== 'undefined' ? window : globalThis);
