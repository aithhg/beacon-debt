// hud.js — instruments that stay readable even as the cockpit goes
// dark: ALT / SPD / HDG in big numerals, an attitude ball, a coast
// minimap, the cockpit-light ledger bar, and the full-screen banner
// type that announces every beacon you pay for.
(function (root) {
  'use strict';
  var R = root.BD.rng;
  var WORLD = root.BD.world;
  var W = 1280, H = 720;
  var GOLD = '#ffd166', GOLD_HOT = '#ffb703', PAPER = '#eaf2fb', DIM = '#8fb4d8';

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(3,12,24,0.62)';
    ctx.strokeStyle = 'rgba(143,180,216,0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill(); ctx.stroke();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bigReadout(ctx, x, y, label, value, unit, warn) {
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = warn ? '#ff7a5c' : PAPER;
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText(value, x, y + 42);
    var vw = ctx.measureText(value).width;
    ctx.fillStyle = DIM;
    ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText(unit, x + vw + 7, y + 42);
  }

  function drawAttitude(ctx, cx, cy, r, pitch, roll) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-roll);
    var horizonShift = R.clamp(pitch, -0.6, 0.6) * r * 1.5;
    ctx.fillStyle = '#17507f';
    ctx.fillRect(-r * 1.6, -r * 1.6 + horizonShift, r * 3.2, r * 1.6);
    ctx.fillStyle = '#4a3418';
    ctx.fillRect(-r * 1.6, horizonShift, r * 3.2, r * 1.6);
    ctx.fillStyle = GOLD;
    ctx.fillRect(-r * 1.6, horizonShift - 1.5, r * 3.2, 3);
    ctx.strokeStyle = 'rgba(234,242,251,0.75)';
    ctx.lineWidth = 2;
    [-0.45, -0.22, 0.22, 0.45].forEach(function (f) {
      var yy = horizonShift + f * r * 1.5;
      var half = Math.abs(f) < 0.3 ? r * 0.34 : r * 0.2;
      ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(half, yy); ctx.stroke();
    });
    ctx.restore();
    // Fixed aircraft symbol.
    ctx.strokeStyle = GOLD_HOT;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy);
    ctx.lineTo(cx - r * 0.2, cy + r * 0.16);
    ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy);
    ctx.lineTo(cx + r * 0.2, cy + r * 0.16);
    ctx.stroke();
    ctx.fillStyle = GOLD_HOT;
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(143,180,216,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }

  function drawMinimap(ctx, view, x, y, w, h) {
    panel(ctx, x, y, w, h);
    var yMin = -900, yMax = 23800;
    function mx(wx) { return x + w * 0.5 + wx * (w / 5200); }
    function my(wy) { return y + h - ((wy - yMin) / (yMax - yMin)) * h; }
    // Coastline.
    ctx.strokeStyle = 'rgba(159,216,232,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var wy = yMin; wy <= yMax; wy += 500) {
      var px = mx(WORLD.coastX(wy)), py = my(wy);
      if (wy === yMin) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // Sea tint west of the line.
    ctx.fillStyle = 'rgba(20,70,120,0.25)';
    ctx.fillRect(x + 3, y + 3, w * 0.42, h - 6);
    // Storm band.
    if (view.stormBand) {
      ctx.fillStyle = 'rgba(120,140,180,0.3)';
      var by0 = my(view.stormBand.y1), by1 = my(view.stormBand.y0);
      ctx.fillRect(x + 3, by0, w - 6, Math.max(4, by1 - by0));
    }
    // Runway.
    ctx.fillStyle = '#dfe9f2';
    ctx.fillRect(mx(WORLD.RUNWAY.x) - 2, my(WORLD.RUNWAY.y1), 4,
      Math.max(5, my(WORLD.RUNWAY.y0) - my(WORLD.RUNWAY.y1)));
    // Lighthouses: gold when lit, hollow when dark, ringed when targeted.
    WORLD.SITES.forEach(function (s, i) {
      var px = mx(s.x), py = my(s.y);
      var isTarget = view.targets.indexOf(i) >= 0;
      if (view.lit[i]) {
        ctx.fillStyle = GOLD_HOT;
        ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,183,3,0.3)';
        ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = isTarget ? GOLD : 'rgba(143,180,216,0.7)';
        ctx.lineWidth = isTarget ? 2.4 : 1.4;
        ctx.beginPath(); ctx.arc(px, py, isTarget ? 5.4 : 3.6, 0, Math.PI * 2); ctx.stroke();
      }
    });
    // Plane wedge.
    var p = view.plane;
    var px2 = mx(p.x), py2 = my(p.y);
    ctx.save();
    ctx.translate(px2, py2);
    ctx.rotate(p.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = DIM;
    ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('COAST', x + 9, y + 17);
    ctx.fillText('N', x + w - 18, y + 17);
  }

  function drawCockpitLedger(ctx, view, x, y, w) {
    var p = view.plane;
    panel(ctx, x, y, w, 86);
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('COCKPIT LIGHT — YOUR SIDE OF THE DEBT', x + 14, y + 22);
    var pct = Math.round(p.cockpit);
    ctx.fillStyle = pct < 20 ? '#ff7a5c' : GOLD;
    ctx.font = '800 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText(pct + '%', x + 14, y + 64);
    // Ledger bar: gold remaining, dark spent, tick every beacon's price.
    var bx = x + 118, bw = w - 134, by = y + 38, bh = 20;
    ctx.fillStyle = 'rgba(10,24,42,0.9)';
    ctx.fillRect(bx, by, bw, bh);
    var grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#ffb703');
    grad.addColorStop(1, '#ffe29a');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw * (p.cockpit / 100), bh);
    ctx.strokeStyle = 'rgba(234,242,251,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = DIM;
    ctx.font = '600 12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(view.skimming ? 'SEA-SKIM RECHARGE +' :
      'skim the sea low to buy light back', bx, by + bh + 16);
  }

  // Full-screen feedback type: BEACON LIT / COCKPIT −18% / CHAIN ×3.
  function drawBanner(ctx, banner, time) {
    if (!banner) return;
    var age = time - banner.born;
    if (age < 0 || age > banner.life) return;
    var inT = R.clamp(age / 0.16, 0, 1);
    var outT = R.clamp((banner.life - age) / 0.45, 0, 1);
    var alpha = Math.min(inT, outT);
    var scale = 0.82 + 0.18 * (1 - Math.pow(1 - inT, 3));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2, H * 0.3);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = banner.color || GOLD;
    ctx.font = '900 92px "Segoe UI", Arial, sans-serif';
    ctx.fillText(banner.title, 0, 0);
    if (banner.sub) {
      ctx.fillStyle = PAPER;
      ctx.font = '800 40px "Segoe UI", Arial, sans-serif';
      ctx.fillText(banner.sub, 0, 56);
    }
    ctx.restore();
  }

  function drawHud(ctx, view) {
    var p = view.plane;

    // Top-left instrument cluster.
    panel(ctx, 18, 16, 430, 104);
    bigReadout(ctx, 36, 44, 'ALT', String(Math.max(0, Math.round(p.alt * 3.281))), 'ft', p.alt < 60);
    bigReadout(ctx, 196, 44, 'SPD', String(Math.round(p.speed * 1.944)), 'kt', p.stalled);
    bigReadout(ctx, 338, 44, 'HDG', R.pad3(R.headingDeg(p.heading)), '°', false);

    // Vertical speed + throttle strip under the cluster.
    panel(ctx, 18, 130, 430, 52);
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('V/S', 36, 152);
    ctx.fillStyle = p.vspeed < -4 ? '#ff7a5c' : PAPER;
    ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
    var vs = Math.round(p.vspeed * 196.85);
    ctx.fillText((vs > 0 ? '+' : '') + vs, 76, 154);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ft/min', 150, 154);
    ctx.fillText('THROTTLE', 232, 152);
    ctx.fillStyle = 'rgba(10,24,42,0.9)';
    ctx.fillRect(232, 160, 196, 10);
    ctx.fillStyle = GOLD_HOT;
    ctx.fillRect(232, 160, 196 * p.throttle, 10);

    // Top-right: the ledger.
    drawCockpitLedger(ctx, view, W - 448, 16, 430);

    // Beacon progress + chain, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PAPER;
    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    var litTargets = view.targets.filter(function (i) { return view.lit[i]; }).length;
    ctx.fillText('BEACONS ' + litTargets + ' / ' + view.targets.length, W / 2, 46);
    if (view.chain > 1 && view.chainLeft > 0) {
      ctx.fillStyle = GOLD_HOT;
      ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
      ctx.fillText('CHAIN ×' + view.chain, W / 2, 88);
      ctx.fillStyle = 'rgba(255,183,3,0.85)';
      ctx.fillRect(W / 2 - 90, 98, 180 * R.clamp(view.chainLeft / view.chainWindow, 0, 1), 5);
    }

    // Bottom-left attitude ball, bottom-right minimap.
    drawAttitude(ctx, 104, H - 104, 78, p.pitch, p.roll);
    drawMinimap(ctx, view, W - 196, H - 296, 178, 278);

    // Objective line, bottom centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234,242,251,0.92)';
    ctx.font = '700 21px "Segoe UI", Arial, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 8;
    ctx.fillText(view.objective || '', W / 2, H - 26);
    ctx.shadowBlur = 0;

    // Context prompts and warnings.
    if (view.prompt) {
      var pulse = 0.75 + 0.25 * Math.sin(view.time * 6);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = GOLD;
      ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
      ctx.fillText(view.prompt, W / 2, H * 0.62);
      ctx.globalAlpha = 1;
    }
    var warnY = 150;
    if (p.stalled) {
      ctx.fillStyle = '#ff5d47';
      ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
      ctx.fillText('STALL — NOSE DOWN', W / 2, warnY);
      warnY += 48;
    }
    if (p.cockpit < 20) {
      ctx.fillStyle = '#ff7a5c';
      ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
      ctx.fillText('COCKPIT DARK — SKIM THE SEA OR LAND', W / 2, warnY);
    }
    if (view.storm > 0.25 && view.stormName) {
      ctx.fillStyle = 'rgba(190,215,245,0.95)';
      ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
      ctx.fillText(view.stormName.toUpperCase(), W / 2, 128);
    }

    drawBanner(ctx, view.banner, view.time);
  }

  root.BD = root.BD || {};
  root.BD.hud = { drawHud: drawHud, drawBanner: drawBanner, panel: panel, roundRect: roundRect };
})(typeof window !== 'undefined' ? window : globalThis);
