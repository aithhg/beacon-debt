// screens.js — everything that is not the flight itself: the cover,
// the route map with its codex tabs (lighthouses / storm fronts /
// refits / feats), the WHAT HAPPENED report page, pause and help.
// Each draw returns its clickable buttons for main.js to route.
(function (root) {
  'use strict';
  var R = root.BD.rng;
  var CODEX = root.BD.codex;
  var HUD = root.BD.hud;
  var W = 1280, H = 720;
  var GOLD = '#ffd166', GOLD_HOT = '#ffb703', PAPER = '#eaf2fb', DIM = '#8fb4d8';

  var MECHANISM = 'Every beacon you relight steals light from your own cockpit — fly darker to light the coast.';
  var SCALE = '36 SORTIES · 12 LIGHTHOUSES · 24 REFITS · 18 FEATS · 6 STORM FRONTS';

  function button(ctx, list, x, y, w, h, label, action, opts) {
    opts = opts || {};
    ctx.fillStyle = opts.hot ? 'rgba(255,183,3,0.92)' :
      opts.dim ? 'rgba(10,28,48,0.55)' : 'rgba(16,44,74,0.85)';
    ctx.strokeStyle = opts.hot ? '#ffe29a' : 'rgba(143,180,216,0.55)';
    ctx.lineWidth = opts.selected ? 3 : 1.2;
    if (opts.selected) ctx.strokeStyle = GOLD;
    HUD.roundRect(ctx, x, y, w, h, 9);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts.hot ? '#231600' : (opts.dim ? DIM : PAPER);
    ctx.font = (opts.bold ? '800 ' : '700 ') + (opts.font || 19) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (opts.font || 19) * 0.36);
    list.push({ x: x, y: y, w: w, h: h, action: action });
  }

  // ---- cover ---------------------------------------------------------------
  // Drawn over a live scenic flight (main.js stages it), so the cover
  // is the game: bright coast, dark cockpit, gold type.
  function drawTitle(ctx, state) {
    var buttons = [];
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(2,7,15,0.42)');
    grad.addColorStop(0.45, 'rgba(2,7,15,0.02)');
    grad.addColorStop(1, 'rgba(2,7,15,0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = GOLD;
    ctx.font = '900 118px "Segoe UI", Arial, sans-serif';
    ctx.fillText('BEACON DEBT', W / 2, 158);

    ctx.fillStyle = PAPER;
    ctx.font = '800 41px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Every beacon you relight steals light', W / 2, 226);
    ctx.fillText('from your own cockpit —', W / 2, 274);
    ctx.fillStyle = GOLD_HOT;
    ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
    ctx.fillText('fly darker to light the coast.', W / 2, 328);
    ctx.shadowBlur = 0;

    // The SCALE bar: two lines at 42px so the numbers survive a
    // 320px thumbnail (last round's hard lesson).
    var barW = 1020, barX = (W - barW) / 2, barY = 346;
    ctx.fillStyle = 'rgba(3,12,24,0.85)';
    ctx.strokeStyle = GOLD_HOT;
    ctx.lineWidth = 2.5;
    HUD.roundRect(ctx, barX, barY, barW, 116, 14);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
    ctx.fillText('36 SORTIES · 12 LIGHTHOUSES · 24 REFITS', W / 2, barY + 52);
    ctx.fillText('18 FEATS · 6 STORM FRONTS', W / 2, barY + 100);

    var pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
    ctx.globalAlpha = pulse;
    button(ctx, buttons, W / 2 - 210, 542, 420, 58, 'ENTER — CHOOSE YOUR SORTIE', 'toMap',
      { hot: true, bold: true, font: 24 });
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(234,242,251,0.92)';
    ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
    ctx.fillText('← → / A D roll · ↑ ↓ pitch · W / S throttle · SPACE light beacon · P pause · M mute · R restart', W / 2, 640);
    ctx.fillStyle = DIM;
    ctx.font = '600 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Skim the sea low to buy cockpit light back. Land on the gold-edged strip to settle the account.', W / 2, 668);
    if (state.save.credits > 0 || state.save.sortiesDone > 0) {
      ctx.fillStyle = GOLD;
      ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Ledger: ' + state.save.credits + ' light-credits · ' +
        state.save.sortiesDone + ' sorties settled', W / 2, 680);
    }
    return buttons;
  }

  // ---- route map + codex -----------------------------------------------------
  var TABS = ['SORTIE', 'LIGHTHOUSES', 'STORM FRONTS', 'REFITS', 'FEATS'];

  function drawMap(ctx, state) {
    var buttons = [];
    ctx.fillStyle = '#04101f';
    ctx.fillRect(0, 0, W, H);
    var grad = ctx.createRadialGradient(W * 0.3, 0, 60, W * 0.3, 0, 900);
    grad.addColorStop(0, 'rgba(23,58,92,0.55)');
    grad.addColorStop(1, 'rgba(4,16,31,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ROUTE MAP — THE NIGHT COAST', 36, 56);
    ctx.fillStyle = DIM;
    ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('12 coasts × 3 watches = 36 sorties · ' + state.save.credits +
      ' light-credits · arrows select · ENTER fly · Q/E codex tabs', 36, 86);

    // Sortie grid: 12 rows (coasts) x 3 watches.
    var gx = 36, gy = 108, cellW = 196, cellH = 42, gap = 7;
    CODEX.lighthouses.forEach(function (lh, c) {
      ctx.fillStyle = c === Math.floor(state.selected / 3) ? GOLD : DIM;
      ctx.font = '700 16.5px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lh.coast, gx, gy + c * (cellH + gap) + 27);
    });
    var gridX = gx + 178;
    CODEX.sorties.forEach(function (s, i) {
      var c = s.coast, w = s.watch;
      var x = gridX + w * (cellW + gap), y = gy + c * (cellH + gap);
      var done = state.save.completed[i];
      var locked = i > state.save.unlocked;
      var label = (done ? '✓ ' : locked ? '· ' : '') +
        ['I', 'II', 'III'][w] + '  ' + s.targets.length + ' beacons' +
        (s.storm >= 0 ? '  storm' : '');
      button(ctx, buttons, x, y, cellW, cellH, label, 'sortie:' + i, {
        selected: i === state.selected,
        dim: locked,
        font: 17.5
      });
    });

    // Right panel with codex tabs.
    var px = 846, pw = W - px - 30;
    TABS.forEach(function (tab, i) {
      button(ctx, buttons, px + i * (pw / 5), 108, pw / 5 - 5, 38,
        tab.replace('LIGHTHOUSES', 'LIGHTS').replace('STORM FRONTS', 'STORMS'),
        'tab:' + i, { hot: state.tab === i, font: 14.5, bold: state.tab === i });
    });
    HUD.panel(ctx, px, 156, pw, 470);
    if (state.tab === 0) drawSortieDetail(ctx, state, px, 156, pw);
    else if (state.tab === 1) drawLighthouseList(ctx, state, px, 156, pw);
    else if (state.tab === 2) drawStormList(ctx, state, px, 156, pw);
    else if (state.tab === 3) drawRefitList(ctx, state, px, 156, pw, buttons);
    else drawFeatList(ctx, state, px, 156, pw);

    button(ctx, buttons, px, 640, pw, 56, 'FLY THIS SORTIE  (ENTER)', 'fly',
      { hot: true, bold: true, font: 22 });
    button(ctx, buttons, 36, 640, 220, 56, '← COVER', 'toTitle', { font: 19 });
    ctx.fillStyle = DIM;
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Lighting a beacon steals cockpit light. Skim the sea to buy it back; land to settle.', 276, 674);
    return buttons;
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    var words = text.split(' '), line = '', yy = y;
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = word; yy += lineH;
      } else line = test;
    });
    if (line) ctx.fillText(line, x, yy);
    return yy + lineH;
  }

  function drawSortieDetail(ctx, state, x, y, w) {
    var s = CODEX.sorties[state.selected];
    var lh = CODEX.lighthouses[s.coast];
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = '900 25px "Segoe UI", Arial, sans-serif';
    var yy = wrapText(ctx, s.name, x + 20, y + 44, w - 40, 30);
    ctx.fillStyle = PAPER;
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    yy = wrapText(ctx, lh.note, x + 20, yy + 8, w - 40, 24);
    yy += 12;
    var rows = [
      ['Beacons to relight', s.targets.map(function (i) {
        return CODEX.lighthouses[i].name;
      }).join(', ')],
      ['Price per beacon', '−' + s.drainPerBeacon + '% cockpit light'],
      ['Storm front', s.storm >= 0 ? CODEX.stormFronts[s.storm].name : 'none — a polite night'],
      ['Crosswind', s.crosswind + ' m/s'],
      ['Reward', s.reward + ' light-credits + chain & darkness bonuses'],
      ['Best grade', state.save.bestGrade[state.selected] || '— not settled yet']
    ];
    rows.forEach(function (row) {
      ctx.fillStyle = DIM;
      ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
      ctx.fillText(row[0].toUpperCase(), x + 20, yy);
      yy += 24;
      ctx.fillStyle = PAPER;
      ctx.font = '600 18.5px "Segoe UI", Arial, sans-serif';
      yy = wrapText(ctx, row[1], x + 20, yy, w - 40, 23) + 8;
    });
  }

  function listRows(ctx, x, y, w, rows, rowH) {
    ctx.textAlign = 'left';
    rows.forEach(function (row, i) {
      var yy = y + 34 + i * rowH;
      if (yy > y + 452) return;
      ctx.fillStyle = row.color || PAPER;
      ctx.font = '700 17.5px "Segoe UI", Arial, sans-serif';
      ctx.fillText(row.title, x + 18, yy);
      if (row.right) {
        ctx.fillStyle = row.rightColor || GOLD;
        ctx.font = '800 16.5px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(row.right, x + w - 18, yy);
        ctx.textAlign = 'left';
      }
      if (row.sub) {
        ctx.fillStyle = DIM;
        ctx.font = '600 14.5px "Segoe UI", Arial, sans-serif';
        ctx.fillText(row.sub, x + 18, yy + 19);
      }
    });
  }

  function drawLighthouseList(ctx, state, x, y, w) {
    ctx.fillStyle = GOLD;
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('12 LIGHTHOUSES', x + 18, y + 32);
    listRows(ctx, x, y + 14, w, CODEX.lighthouses.map(function (lh) {
      return { title: lh.name, right: lh.lamp + ' m', sub: lh.coast + ' — ' + lh.note };
    }), 36.5);
  }

  function drawStormList(ctx, state, x, y, w) {
    ctx.fillStyle = GOLD;
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('6 STORM FRONTS', x + 18, y + 32);
    listRows(ctx, x, y + 14, w, CODEX.stormFronts.map(function (f) {
      return {
        title: f.name,
        right: 'wind ' + f.wind + ' m/s',
        sub: f.note + '  Gust ' + Math.round(f.gust * 100) + '%, rain ' + Math.round(f.rain * 100) + '%.'
      };
    }), 62);
  }

  function drawRefitList(ctx, state, x, y, w, buttons) {
    ctx.fillStyle = GOLD;
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    var owned = Object.keys(state.save.refits).length;
    ctx.fillText('24 REFITS — ' + owned + ' FITTED', x + 18, y + 32);
    ctx.fillStyle = DIM;
    ctx.font = '600 14.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Click a refit to buy it with light-credits. [ ] select, B buy.', x + 18, y + 54);
    // Two columns of twelve.
    CODEX.refits.forEach(function (r, i) {
      var col = i < 12 ? 0 : 1;
      var row = i % 12;
      var bx = x + 12 + col * ((w - 24) / 2);
      var by = y + 66 + row * 33;
      var bw = (w - 24) / 2 - 6;
      var has = !!state.save.refits[r.id];
      var afford = state.save.credits >= r.cost;
      ctx.fillStyle = has ? 'rgba(255,183,3,0.16)' : 'rgba(10,28,48,0.6)';
      ctx.strokeStyle = i === state.refitSel ? GOLD :
        has ? 'rgba(255,183,3,0.6)' : 'rgba(143,180,216,0.35)';
      ctx.lineWidth = i === state.refitSel ? 2.4 : 1;
      HUD.roundRect(ctx, bx, by, bw, 29, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = has ? GOLD : afford ? PAPER : DIM;
      ctx.font = '700 13.5px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(r.name, bx + 8, by + 19);
      ctx.textAlign = 'right';
      ctx.fillText(has ? 'FITTED' : r.cost + ' cr', bx + bw - 8, by + 19);
      buttons.push({ x: bx, y: by, w: bw, h: 29, action: 'refit:' + i });
    });
    var sel = CODEX.refits[state.refitSel];
    ctx.fillStyle = PAPER;
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(sel.name + ': ' + sel.note, x + 18, y + 66 + 12 * 33 + 8);
  }

  function drawFeatList(ctx, state, x, y, w) {
    ctx.fillStyle = GOLD;
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    var got = Object.keys(state.save.feats).length;
    ctx.fillText('18 FEATS — ' + got + ' EARNED', x + 18, y + 32);
    listRows(ctx, x, y + 14, w, CODEX.feats.map(function (f) {
      var has = !!state.save.feats[f.id];
      return {
        title: (has ? '★ ' : '☆ ') + f.name,
        color: has ? GOLD : DIM,
        sub: f.note
      };
    }), 24.5);
  }

  // ---- report page -----------------------------------------------------------
  function drawReport(ctx, state) {
    var buttons = [];
    ctx.fillStyle = '#04101f';
    ctx.fillRect(0, 0, W, H);
    var grad = ctx.createRadialGradient(W / 2, -80, 60, W / 2, -80, 820);
    grad.addColorStop(0, state.report.crash ? 'rgba(122,46,29,0.4)' : 'rgba(255,183,3,0.22)');
    grad.addColorStop(1, 'rgba(4,16,31,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    var rep = state.report.data;
    ctx.textAlign = 'center';
    ctx.fillStyle = state.report.crash ? '#ff9a7a' : GOLD;
    ctx.font = '900 72px "Segoe UI", Arial, sans-serif';
    ctx.fillText(rep.headline, W / 2, 96);
    ctx.fillStyle = DIM;
    ctx.font = '700 19px "Segoe UI", Arial, sans-serif';
    ctx.fillText(rep.subhead + '  ·  ' + state.report.sortieName, W / 2, 130);

    // Findings ledger, left.
    var lx = 90, lw = 560;
    HUD.panel(ctx, lx, 162, lw, 330);
    ctx.textAlign = 'left';
    rep.findings.forEach(function (f, i) {
      var yy = 204 + i * 36;
      ctx.fillStyle = DIM;
      ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
      ctx.fillText(f.label.toUpperCase(), lx + 26, yy);
      ctx.fillStyle = PAPER;
      ctx.font = '800 21px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(f.value, lx + lw - 26, yy);
      ctx.textAlign = 'left';
      if (i < rep.findings.length - 1) {
        ctx.strokeStyle = 'rgba(143,180,216,0.16)';
        ctx.beginPath();
        ctx.moveTo(lx + 26, yy + 13); ctx.lineTo(lx + lw - 26, yy + 13);
        ctx.stroke();
      }
    });

    // Grade stamp / verdict, right.
    var rx = 690, rw = 500;
    HUD.panel(ctx, rx, 162, rw, 330);
    if (state.report.grade) {
      var g = state.report.grade;
      ctx.textAlign = 'center';
      ctx.fillStyle = GOLD_HOT;
      ctx.font = '900 150px "Segoe UI", Arial, sans-serif';
      ctx.fillText(g.letter, rx + 118, 330);
      ctx.fillStyle = PAPER;
      ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
      ctx.fillText(g.title, rx + 118, 378);
      ctx.fillStyle = DIM;
      ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
      ctx.fillText(g.score + ' pts · dark bonus +' + g.darkBonus, rx + 118, 410);
      ctx.textAlign = 'left';
      g.lines.forEach(function (line, i) {
        var yy = 208 + i * 44;
        ctx.fillStyle = DIM;
        ctx.font = '700 13.5px "Segoe UI", Arial, sans-serif';
        ctx.fillText(line.label.toUpperCase(), rx + 232, yy);
        ctx.fillStyle = PAPER;
        ctx.font = '800 19px "Segoe UI", Arial, sans-serif';
        ctx.fillText(line.value, rx + 232, yy + 22);
        var valueW = ctx.measureText(line.value).width;
        ctx.fillStyle = GOLD;
        ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
        ctx.fillText(line.verdict, rx + 232 + valueW + 14, yy + 22);
      });
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9a7a';
      ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
      ctx.fillText('AIRCRAFT LOST', rx + rw / 2, 280);
      ctx.fillStyle = PAPER;
      ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText('The coast keeps the light you gave it.', rx + rw / 2, 330);
      ctx.fillStyle = DIM;
      ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Partial credit paid for every beacon relit.', rx + rw / 2, 366);
    }

    // Cause + recommendation.
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PROBABLE CAUSE', 90, 536);
    ctx.fillStyle = PAPER;
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    var yy2 = wrapText(ctx, rep.cause, 90, 566, 1100, 26);
    ctx.fillStyle = GOLD;
    ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
    wrapText(ctx, 'Recommendation: ' + rep.recommendation, 90, yy2 + 4, 1100, 25);

    if (state.report.creditsEarned != null) {
      ctx.fillStyle = GOLD;
      ctx.font = '800 21px "Segoe UI", Arial, sans-serif';
      ctx.fillText('+' + state.report.creditsEarned + ' light-credits' +
        (state.report.newFeats.length ?
          '   ·   FEAT EARNED: ' + state.report.newFeats.join(', ') : ''), 90, 656);
    }

    button(ctx, buttons, W - 560, 636, 250, 54, 'NEXT SORTIE →', 'next', { hot: true, bold: true, font: 20 });
    button(ctx, buttons, W - 296, 636, 206, 54, 'ROUTE MAP', 'toMap', { font: 20 });
    return buttons;
  }

  // ---- pause / help ------------------------------------------------------------
  function drawPause(ctx, state) {
    var buttons = [];
    ctx.fillStyle = 'rgba(2,7,15,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.font = '900 64px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PAUSED — THE DEBT WAITS', W / 2, 190);
    ctx.fillStyle = PAPER;
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    var lines = [
      '← → or A / D — roll        ↑ ↓ — pitch (up climbs)',
      'W / S or Shift / Ctrl — throttle        drag mouse — steer',
      'SPACE — light the beacon inside its gold ring',
      'Skim the sea at wave height to recharge cockpit light.',
      'Land on the gold-edged strip, heading north, to settle.',
      'P — resume        R — restart sortie        M — mute        ESC — route map'
    ];
    lines.forEach(function (line, i) { ctx.fillText(line, W / 2, 272 + i * 42); });
    button(ctx, buttons, W / 2 - 150, 556, 300, 58, 'RESUME  (P)', 'resume',
      { hot: true, bold: true, font: 21 });
    return buttons;
  }

  root.BD = root.BD || {};
  root.BD.screens = {
    drawTitle: drawTitle, drawMap: drawMap, drawReport: drawReport,
    drawPause: drawPause, MECHANISM: MECHANISM, SCALE: SCALE, TABS: TABS
  };
})(typeof window !== 'undefined' ? window : globalThis);
