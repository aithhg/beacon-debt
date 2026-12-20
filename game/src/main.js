// main.js — the conductor. Owns the screen state machine (cover ->
// route map -> flight -> report), the sortie ledger (credits, refits,
// feats, unlocks in localStorage), beacon/chain/debt bookkeeping,
// touchdown detection, and the deterministic ?shot= screenshot scenes.
(function (root) {
  'use strict';
  var R = root.BD.rng;
  var CODEX = root.BD.codex;
  var FLIGHT = root.BD.flight;
  var CAM = root.BD.camera;
  var WORLD = root.BD.world;
  var AUDIO = root.BD.audio;
  var INPUT = root.BD.input;
  var GRADER = root.BD.grader;
  var REPORT = root.BD.report;
  var RENDER = root.BD.render;
  var HUD = root.BD.hud;
  var SCREENS = root.BD.screens;

  var canvas = document.getElementById('cv');
  var ctx = canvas.getContext('2d');
  INPUT.attach(canvas);

  var params = new URLSearchParams(root.location.search);
  var SHOT = params.get('shot');
  var SEED = parseInt(params.get('seed') || '1', 10) || 1;

  // ---- save ---------------------------------------------------------------
  var SAVE_KEY = 'beacon-debt-save-v1';
  function freshSave() {
    return {
      credits: 0, unlocked: 2, completed: {}, bestGrade: {},
      refits: {}, feats: {}, sortiesDone: 0,
      counters: {
        beacons: 0, maxChain: 0, darkLanding: 999, stormLandings: 0,
        auditLandings: 0, skimSeconds: 0, sGrades: 0, sortiesDone: 0,
        cleanStreak: 0, reportsRead: 0, refitsOwned: 0, northLit: 0
      }
    };
  }
  var save = freshSave();
  try {
    var raw = root.localStorage.getItem(SAVE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      Object.keys(save).forEach(function (k) {
        if (parsed[k] != null) save[k] = parsed[k];
      });
      save.counters = Object.assign(freshSave().counters, parsed.counters || {});
    }
  } catch (e) { /* private mode: fly without a ledger */ }
  function persist() {
    try { root.localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  // ---- refit modifiers ------------------------------------------------------
  function aggregateMods() {
    var mods = { drain: 1, recharge: 1, floor: 0, engine: 0, gyro: 0, hull: 0, chain: 0 };
    CODEX.refits.forEach(function (r) {
      if (!save.refits[r.id]) return;
      Object.keys(r.mods).forEach(function (k) {
        if (k === 'drain' || k === 'recharge') mods[k] *= r.mods[k];
        else if (k === 'floor') mods[k] = Math.max(mods[k], r.mods[k]);
        else mods[k] += r.mods[k];
      });
    });
    mods.gyro = Math.min(0.85, mods.gyro);
    return mods;
  }

  // ---- feats ------------------------------------------------------------------
  function checkFeats() {
    save.counters.refitsOwned = Object.keys(save.refits).length;
    var newly = [];
    CODEX.feats.forEach(function (f) {
      if (save.feats[f.id]) return;
      var v = save.counters[f.check];
      var earned = f.check === 'darkLanding' ? (v <= f.goal) : (v >= f.goal);
      if (earned) {
        save.feats[f.id] = true;
        newly.push(f.name);
      }
    });
    if (newly.length) persist();
    return newly;
  }

  // ---- global state -------------------------------------------------------------
  var state = {
    screen: 'title',
    time: 0,
    selected: 0,
    tab: 0,
    refitSel: 0,
    save: save,
    buttons: [],
    report: null,
    paused: false
  };
  var session = null; // active flight

  function banner(title, sub, color, life) {
    if (!session) return;
    session.banner = {
      title: title, sub: sub || '', color: color || '#ffd166',
      born: state.time, life: life || 2.6
    };
  }

  // ---- sortie setup ---------------------------------------------------------------
  function startSortie(index) {
    var sortie = CODEX.sorties[index];
    var first = WORLD.SITES[sortie.targets[0]];
    var plane = FLIGHT.newPlane();
    plane.x = WORLD.coastX(first.y - 2700) - 620;
    plane.y = first.y - 2700;
    plane.alt = first.lampAlt + 150;
    plane.heading = Math.atan2(first.x - plane.x, first.y - plane.y);
    plane.speed = 64;
    plane.throttle = 0.66;
    plane.cockpit = 100;

    var lit = {};
    WORLD.SITES.forEach(function (s, i) {
      if (i < sortie.targets[0]) lit[i] = true; // the settled south
    });

    session = {
      index: index,
      sortie: sortie,
      plane: plane,
      cam: CAM.snap(CAM.newCamera(), plane),
      lit: lit,
      targets: sortie.targets.slice(),
      chain: 0,
      chainLeft: 0,
      chainWindow: 26,
      banner: null,
      paused: false,
      stormBand: WORLD.stormBand(sortie),
      storm: 0,
      flash: 0,
      nextFlash: 4,
      tickTimer: 0,
      skimming: false,
      prompt: '',
      objective: '',
      log: {
        beaconsLit: 0, beaconsTotal: sortie.targets.length, maxChain: 0,
        minCockpit: 100, maxAlt: plane.alt, skimSeconds: 0,
        stormName: sortie.storm >= 0 ? CODEX.stormFronts[sortie.storm].name : null,
        flightSeconds: 0, crashKind: null, grade: null
      }
    };
    state.screen = 'flight';
    state.paused = false;
    AUDIO.ensure();
    banner('SORTIE ' + sortie.id, sortie.targets.length + ' beacons dark · −' +
      sortie.drainPerBeacon + '% cockpit each', '#ffd166', 3.0);
  }

  function nextTarget() {
    if (!session) return -1;
    var p = session.plane, best = -1, bestD = 1e12;
    session.targets.forEach(function (i) {
      if (session.lit[i]) return;
      var s = WORLD.SITES[i];
      var d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function ringCentre(i) {
    var s = WORLD.SITES[i];
    return { x: s.x, y: s.y, alt: s.lampAlt + 34 };
  }

  // ---- flight update ----------------------------------------------------------------
  function updateFlight(dt) {
    var s = session, p = s.plane, sortie = s.sortie;
    var mods = aggregateMods();
    var ctl = INPUT.controls();

    s.storm = WORLD.stormStrength(s.stormBand, p.y);
    var front = s.stormBand ? s.stormBand.front : null;
    var windX = sortie.crosswind + (front ? front.wind * s.storm : 0);
    var env = {
      time: state.time,
      windX: windX * 0.55,
      windY: front ? -front.wind * 0.22 * s.storm : 0,
      gust: front ? front.gust * s.storm : 0,
      overSea: WORLD.isSea(p.x, p.y)
    };

    FLIGHT.step(p, ctl, env, mods, dt);
    CAM.follow(s.cam, p, dt);
    s.log.flightSeconds += dt;
    s.log.maxAlt = Math.max(s.log.maxAlt, p.alt);
    s.log.minCockpit = Math.min(s.log.minCockpit, p.cockpit);

    // Sea-skim recharge.
    var gained = FLIGHT.skimRecharge(p, env, mods, dt);
    s.skimming = gained > 0;
    if (s.skimming) {
      s.log.skimSeconds += dt;
      save.counters.skimSeconds += dt;
    }

    // Chain timer.
    if (s.chainLeft > 0) {
      s.chainLeft -= dt;
      if (s.chainLeft <= 0) s.chain = 0;
    }

    // Beacon proximity + prompt.
    var nt = nextTarget();
    s.prompt = '';
    if (nt >= 0) {
      var c = ringCentre(nt);
      var dist3 = Math.hypot(c.x - p.x, c.y - p.y, c.alt - p.alt);
      if (dist3 < 150) s.prompt = 'SPACE — LIGHT ' + CODEX.lighthouses[nt].name.toUpperCase();
      var distKm = Math.hypot(c.x - p.x, c.y - p.y) / 1000;
      s.objective = 'LIGHT ' + CODEX.lighthouses[nt].name.toUpperCase() +
        ' · ' + distKm.toFixed(1) + ' km · through the gold ring, press SPACE';
    } else {
      var rd = Math.hypot(WORLD.RUNWAY.x - p.x, (WORLD.RUNWAY.y0 + 230) - p.y) / 1000;
      s.objective = 'ALL BEACONS LIT — LAND NORTH ON THE GOLD-EDGED STRIP · ' +
        rd.toFixed(1) + ' km';
    }
    if (p.cockpit < 26 && nt >= 0 && !s.skimming) {
      s.objective += '   ·   or skim the sea to buy light back';
    }

    // Lightning inside the front.
    s.flash = Math.max(0, s.flash - dt * 3.2);
    if (s.storm > 0.45) {
      s.nextFlash -= dt;
      if (s.nextFlash <= 0) {
        s.flash = 1;
        s.nextFlash = 3 + Math.random() * 7;
        AUDIO.thunder();
      }
    }
    // Low-light warning tick.
    if (p.cockpit < 20) {
      s.tickTimer -= dt;
      if (s.tickTimer <= 0) { AUDIO.tick(); s.tickTimer = 2.4; }
    }

    AUDIO.flight(p.throttle, p.speed, s.storm);
    checkGround(mods);
  }

  function tryLightBeacon() {
    var s = session, p = s.plane;
    var nt = nextTarget();
    if (nt < 0) return;
    var c = ringCentre(nt);
    var dist3 = Math.hypot(c.x - p.x, c.y - p.y, c.alt - p.alt);
    if (dist3 > 110) {
      banner('TOO FAR', 'fly through the gold ring first', '#8fb4d8', 1.4);
      return;
    }
    var mods = aggregateMods();
    s.lit[nt] = true;
    s.log.beaconsLit++;
    save.counters.beacons++;
    if (nt === CODEX.lighthouses.length - 1) save.counters.northLit = 1;
    s.chain = s.chainLeft > 0 ? s.chain + 1 : 1;
    s.chainWindow = 26 + (mods.chain || 0);
    s.chainLeft = s.chainWindow;
    s.log.maxChain = Math.max(s.log.maxChain, s.chain);
    save.counters.maxChain = Math.max(save.counters.maxChain, s.chain);
    var taken = FLIGHT.stealLight(p, s.sortie.drainPerBeacon, mods);
    AUDIO.bell(s.chain - 1);
    var allLit = nextTarget() < 0;
    if (allLit) {
      banner('COAST LIT', 'COCKPIT −' + Math.round(taken) + '% · now land her home', '#ffb703', 3.4);
    } else {
      banner('BEACON LIT', 'COCKPIT −' + Math.round(taken) + '%' +
        (s.chain > 1 ? ' · CHAIN ×' + s.chain : ' · the coast brightens, you darken'),
        '#ffd166', 2.6);
    }
    checkFeats();
    persist();
  }

  // ---- touchdown / crash --------------------------------------------------------------
  function checkGround(mods) {
    var s = session, p = s.plane;
    if (!p.airborne) return;
    var groundAlt = WORLD.onRunway(p.x, p.y) ? 0 :
      WORLD.isSea(p.x, p.y) ? 0 : WORLD.landHeight(p.x, p.y);
    if (p.alt > groundAlt + 1.2) return;

    var sink = Math.max(0, -p.vspeed);
    var headingErr = R.angleDelta(0, p.heading); // strip runs north
    var onStrip = WORLD.onRunway(p.x, p.y) &&
      Math.abs(p.x - WORLD.RUNWAY.x) <= WORLD.RUNWAY.halfWidth + 6;
    var forgiving = 5.6 + (mods.hull || 0);

    if (onStrip && sink <= forgiving && p.speed <= 84 &&
        Math.abs(headingErr) < 0.55) {
      var td = {
        sinkRate: sink,
        centreline: WORLD.runwayCenterline(p.x),
        headingErr: headingErr,
        speed: p.speed,
        cockpit: p.cockpit,
        crosswind: s.sortie.crosswind + (s.stormBand ? s.stormBand.front.wind * s.storm : 0)
      };
      s.log.grade = GRADER.grade(td);
      AUDIO.thud(sink > 3);
      finishSortie(false);
      return;
    }
    // It was not a landing. It was an arrival of another kind.
    if (p.stalled && p.alt < 90) s.log.crashKind = 'stall';
    else if (onStrip || WORLD.onRunway(p.x, p.y)) s.log.crashKind = 'runway';
    else if (WORLD.isSea(p.x, p.y)) s.log.crashKind = 'sea';
    else s.log.crashKind = 'terrain';
    AUDIO.thud(true);
    finishSortie(true);
  }

  function finishSortie(crashed) {
    var s = session;
    var allLit = s.log.beaconsLit >= s.log.beaconsTotal;
    var base = s.sortie.reward * (s.log.beaconsLit / s.log.beaconsTotal);
    var chainBonus = Math.max(0, s.log.maxChain - 1) * 14;
    var gradeBonus = s.log.grade ? Math.round(s.log.grade.score * 0.35) : 0;
    var earned = Math.round(base + chainBonus + gradeBonus);
    if (crashed) earned = Math.round(earned * 0.45);
    save.credits += earned;

    if (!crashed) {
      save.counters.cleanStreak++;
      save.counters.darkLanding = Math.min(save.counters.darkLanding, s.plane.cockpit);
      if (s.storm > 0.25) save.counters.stormLandings++;
      if (s.sortie.storm === CODEX.stormFronts.length - 1 && s.storm > 0.25) {
        save.counters.auditLandings++;
      }
      if (s.log.grade && s.log.grade.letter === 'S') save.counters.sGrades++;
      if (allLit) {
        if (!save.completed[s.index]) save.sortiesDone++;
        save.completed[s.index] = true;
        save.counters.sortiesDone = save.sortiesDone;
        save.unlocked = Math.max(save.unlocked, Math.min(CODEX.sorties.length - 1, s.index + 1));
      }
      if (s.log.grade) {
        var order = 'EDCBAS';
        var prev = save.bestGrade[s.index];
        if (!prev || order.indexOf(s.log.grade.letter) > order.indexOf(prev)) {
          save.bestGrade[s.index] = s.log.grade.letter;
        }
      }
    } else {
      save.counters.cleanStreak = 0;
    }
    save.counters.reportsRead++;
    var newFeats = checkFeats();
    persist();
    AUDIO.hush();

    state.report = {
      crash: crashed,
      data: REPORT.investigate(s.log),
      grade: s.log.grade,
      sortieName: s.sortie.name,
      creditsEarned: earned,
      newFeats: newFeats
    };
    state.screen = 'report';
  }

  // ---- scenic backdrop for the cover -----------------------------------------------------
  var backdrop = null;
  function stageBackdrop() {
    var plane = FLIGHT.newPlane();
    var site = WORLD.SITES[3];
    plane.x = WORLD.coastX(site.y - 1700) - 520;
    plane.y = site.y - 1700;
    plane.alt = site.lampAlt + 70;
    plane.heading = 0.26;
    plane.speed = 58;
    plane.cockpit = 66; // mid-debt: bright coast, dimming cockpit
    backdrop = {
      plane: plane,
      cam: CAM.snap(CAM.newCamera(), plane),
      lit: { 0: true, 1: true, 2: true, 3: true },
      targets: [4, 5],
      nextTarget: -1, // rings only; no label fighting the cover type
      storm: 0, flash: 0, seed: SEED
    };
  }

  function viewFromSession() {
    var s = session;
    var litCount = Object.keys(s.lit).length;
    return {
      plane: s.plane, cam: s.cam, lit: s.lit, litCount: litCount,
      targets: s.targets, nextTarget: nextTarget(),
      storm: s.storm, flash: s.flash, seed: SEED, time: state.time,
      banner: s.banner, chain: s.chain, chainLeft: s.chainLeft,
      chainWindow: s.chainWindow, objective: s.objective, prompt: s.prompt,
      skimming: s.skimming, stormBand: s.stormBand,
      stormName: s.storm > 0.05 && s.stormBand ? s.stormBand.front.name : null
    };
  }

  // ---- input routing ----------------------------------------------------------------------
  function handleAction(action) {
    AUDIO.ensure();
    if (action === 'toMap') { state.screen = 'map'; AUDIO.click(); }
    else if (action === 'toTitle') { state.screen = 'title'; stageBackdrop(); AUDIO.click(); }
    else if (action === 'fly') { startSortie(state.selected); }
    else if (action === 'next') {
      state.selected = Math.min(CODEX.sorties.length - 1, session.index + 1);
      state.screen = 'map'; state.tab = 0; AUDIO.click();
    } else if (action === 'resume') { state.paused = false; AUDIO.click(); }
    else if (action.indexOf('sortie:') === 0) {
      state.selected = parseInt(action.slice(7), 10);
      state.tab = 0; AUDIO.click();
    } else if (action.indexOf('tab:') === 0) {
      state.tab = parseInt(action.slice(4), 10); AUDIO.click();
    } else if (action.indexOf('refit:') === 0) {
      state.refitSel = parseInt(action.slice(6), 10);
      buyRefit(state.refitSel);
    }
  }

  function buyRefit(i) {
    var r = CODEX.refits[i];
    if (save.refits[r.id]) return;
    if (save.credits < r.cost) { AUDIO.tick(); return; }
    save.credits -= r.cost;
    save.refits[r.id] = true;
    checkFeats();
    persist();
    AUDIO.bell(2);
  }

  function handleKeys() {
    var pressed = INPUT.takePressed();
    var click = INPUT.takeClick();
    if (click && state.screen !== 'flight') {
      for (var i = 0; i < state.buttons.length; i++) {
        var b = state.buttons[i];
        if (click.x >= b.x && click.x <= b.x + b.w &&
            click.y >= b.y && click.y <= b.y + b.h) {
          handleAction(b.action);
          break;
        }
      }
    }
    pressed.forEach(function (k) {
      if (k === 'm') { AUDIO.toggleMute(); return; }
      if (state.screen === 'title') {
        if (k === 'enter' || k === ' ') handleAction('toMap');
      } else if (state.screen === 'map') {
        if (k === 'enter') startSortie(state.selected);
        else if (k === 'escape') handleAction('toTitle');
        else if (k === 'q') state.tab = (state.tab + SCREENS.TABS.length - 1) % SCREENS.TABS.length;
        else if (k === 'e') state.tab = (state.tab + 1) % SCREENS.TABS.length;
        else if (k === 'arrowup') state.selected = Math.max(0, state.selected - 3);
        else if (k === 'arrowdown') state.selected = Math.min(CODEX.sorties.length - 1, state.selected + 3);
        else if (k === 'arrowleft') state.selected = Math.max(0, state.selected - 1);
        else if (k === 'arrowright') state.selected = Math.min(CODEX.sorties.length - 1, state.selected + 1);
        else if (k === '[') state.refitSel = (state.refitSel + CODEX.refits.length - 1) % CODEX.refits.length;
        else if (k === ']') state.refitSel = (state.refitSel + 1) % CODEX.refits.length;
        else if (k === 'b') buyRefit(state.refitSel);
      } else if (state.screen === 'flight') {
        if (k === 'p') { state.paused = !state.paused; if (state.paused) AUDIO.hush(); }
        else if (k === 'r') startSortie(session.index);
        else if (k === 'escape') { state.screen = 'map'; AUDIO.hush(); }
        else if (k === ' ' && !state.paused) tryLightBeacon();
      } else if (state.screen === 'report') {
        if (k === 'enter') handleAction('next');
        else if (k === 'escape') handleAction('toMap');
      }
    });
  }

  // ---- deterministic screenshot scenes ------------------------------------------------------
  function stageShot() {
    state.time = 14.2;
    if (SHOT === 'cover') {
      stageBackdrop();
      backdrop.plane.cockpit = 62;
      state.screen = 'title';
    } else if (SHOT === 'beacon' || SHOT === 'storm') {
      var sortieIdx = SHOT === 'beacon' ? 8 : 29; // Widow III / Moth III
      startSortie(sortieIdx);
      var s = session, p = s.plane;
      var site = WORLD.SITES[s.targets[0]];
      // Just paid for this one: beside the tower, beam sweeping, chain hot.
      s.lit[site.index] = true;
      s.log.beaconsLit = 1;
      p.x = site.x - 430;
      p.y = site.y - 520;
      p.alt = site.lampAlt + 66;
      p.heading = 0.5;
      p.pitch = 0.03;
      p.roll = 0.22;
      p.speed = 68;
      p.throttle = 0.72;
      p.cockpit = SHOT === 'beacon' ? 46 : 38;
      CAM.snap(s.cam, p);
      s.chain = 3;
      s.chainLeft = 19;
      s.chainWindow = 26;
      var ntSite = WORLD.SITES[nextTarget()];
      var ntKm = (Math.hypot(ntSite.x - p.x, ntSite.y - p.y) / 1000).toFixed(1);
      if (SHOT === 'beacon') {
        s.banner = { title: 'BEACON LIT', sub: 'COCKPIT −18% · CHAIN ×3', color: '#ffd166', born: state.time - 0.35, life: 3 };
        s.objective = 'LIGHT ' + CODEX.lighthouses[nextTarget()].name.toUpperCase() +
          ' · ' + ntKm + ' km · through the gold ring, press SPACE';
      } else {
        s.storm = 0.96;
        s.flash = 0.55;
        var front = CODEX.stormFronts[s.sortie.storm];
        s.banner = { title: 'STORM FRONT', sub: front.name.toUpperCase() +
          ' · CROSSWIND ' + front.wind + ' M/S', color: '#cfe6ff', born: state.time - 0.35, life: 3 };
        s.objective = 'HOLD HER STEADY — LIGHT ' +
          CODEX.lighthouses[nextTarget()].name.toUpperCase() + ' · ' + ntKm + ' km';
      }
      state.screen = 'flight';
    } else if (SHOT === 'report') {
      var log = {
        beaconsLit: 4, beaconsTotal: 4, maxChain: 3, minCockpit: 24,
        maxAlt: 412, skimSeconds: 18, stormName: 'Ledger Gale',
        flightSeconds: 386, crashKind: null,
        grade: GRADER.grade({
          sinkRate: 1.1, centreline: 3, headingErr: 0.05,
          speed: 41, cockpit: 28, crosswind: 8
        })
      };
      state.report = {
        crash: false,
        data: REPORT.investigate(log),
        grade: log.grade,
        sortieName: CODEX.sorties[16].name,
        creditsEarned: 214,
        newFeats: ['Fly Darker']
      };
      session = { index: 16 };
      state.screen = 'report';
    }
  }

  // ---- main loop ------------------------------------------------------------------------------
  var lastTs = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;

    if (SHOT) {
      draw(); // frozen, deterministic scene
      root.__shotReady = true;
      return;
    }

    state.time += dt;
    handleKeys();

    if (state.screen === 'title' && backdrop) {
      var bp = backdrop.plane;
      bp.x += Math.sin(bp.heading) * bp.speed * dt;
      bp.y += Math.cos(bp.heading) * bp.speed * dt;
      bp.roll = Math.sin(state.time * 0.4) * 0.08;
      if (bp.y > WORLD.SITES[5].y) stageBackdrop();
      CAM.follow(backdrop.cam, bp, dt);
    } else if (state.screen === 'flight' && session && !state.paused) {
      updateFlight(dt);
    }
    draw();
  }

  function draw() {
    if (state.screen === 'title') {
      var view = {
        plane: backdrop.plane, cam: backdrop.cam, lit: backdrop.lit,
        litCount: Object.keys(backdrop.lit).length,
        targets: backdrop.targets, nextTarget: backdrop.nextTarget,
        storm: 0, flash: 0, seed: SEED, time: state.time
      };
      RENDER.drawScene(ctx, view);
      state.buttons = SCREENS.drawTitle(ctx, state);
    } else if (state.screen === 'map') {
      state.buttons = SCREENS.drawMap(ctx, state);
    } else if (state.screen === 'flight') {
      var v = viewFromSession();
      RENDER.drawScene(ctx, v);
      HUD.drawHud(ctx, v);
      state.buttons = [];
      if (state.paused) state.buttons = SCREENS.drawPause(ctx, state);
    } else if (state.screen === 'report') {
      state.buttons = SCREENS.drawReport(ctx, state);
    }
  }

  stageBackdrop();
  if (SHOT) stageShot();
  requestAnimationFrame(frame);

  root.BD.main = { state: state };
})(typeof window !== 'undefined' ? window : globalThis);
