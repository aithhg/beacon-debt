// flight-model.js — the airplane. Fixed-step arcade flight physics:
// throttle-driven speed, roll turns, pitch climbs, stall bites, storm
// turbulence shoves. No rendering, no input reading: main.js feeds it
// control axes and reads back state.
(function (root) {
  'use strict';
  var R = root.BD.rng;

  function newPlane() {
    return {
      x: 0, y: 0, alt: 220,          // metres; y is north, alt above sea
      heading: 0,                     // radians, 0 = north, clockwise
      speed: 62,                      // m/s
      throttle: 0.62,
      pitch: 0,                       // radians, + nose up
      roll: 0,                        // radians, + right wing down
      vspeed: 0,                      // m/s climb
      cockpit: 100,                   // % of cockpit light remaining
      airborne: true,
      stalled: false,
      groundRoll: 0
    };
  }

  // mods: aggregated refit modifiers from main.js.
  // env: { windX, windY, gust, overSea } sampled by main.js each step.
  // ctl: { pitchAxis, rollAxis, throttleAxis } each -1..1.
  function step(p, ctl, env, mods, dt) {
    // --- throttle & speed -------------------------------------------------
    p.throttle = R.clamp(p.throttle + ctl.throttleAxis * dt * 0.55, 0, 1);
    var topSpeed = 96 + (mods.engine || 0);
    var targetSpeed = 26 + p.throttle * (topSpeed - 26);
    // Climbing bleeds speed, diving buys it back.
    targetSpeed -= Math.sin(p.pitch) * 34;
    p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.55);
    p.speed = R.clamp(p.speed, 8, topSpeed + 42);

    // --- attitude ---------------------------------------------------------
    var authority = R.clamp(p.speed / 55, 0.35, 1.15);
    var targetRoll = ctl.rollAxis * 0.95;
    var targetPitch = ctl.pitchAxis * 0.42;
    // Storm turbulence: layered sines feel like gusts, not white noise.
    var t = env.time || 0;
    var shake = (env.gust || 0) * (1 - (mods.gyro || 0));
    if (shake > 0) {
      targetRoll += shake * 0.34 * Math.sin(t * 2.7 + Math.sin(t * 1.3) * 2.1);
      targetPitch += shake * 0.16 * Math.sin(t * 3.9 + 1.7);
    }
    p.roll += (targetRoll - p.roll) * Math.min(1, dt * 4.2 * authority);
    p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.1 * authority);

    // --- stall ------------------------------------------------------------
    p.stalled = p.speed < 31 && p.airborne;
    if (p.stalled) {
      p.pitch -= dt * 0.55;                       // nose drops on its own
      p.roll += Math.sin(t * 5.1) * dt * 0.7;     // wing rock
    }
    p.pitch = R.clamp(p.pitch, -0.62, 0.55);
    p.roll = R.clamp(p.roll, -1.25, 1.25);

    // --- turn & climb -----------------------------------------------------
    if (p.airborne) {
      var turnRate = Math.tan(p.roll) * 9.81 / Math.max(24, p.speed);
      p.heading += turnRate * dt;
      var climb = Math.sin(p.pitch) * p.speed * 0.82;
      if (p.stalled) climb -= (31 - p.speed) * 0.55;
      // A dark cockpit is heavier: below 20% light the plane sinks a
      // little on its own, so the debt is felt in the hands too.
      if (p.cockpit < 20) climb -= (20 - p.cockpit) * 0.045;
      p.vspeed += (climb - p.vspeed) * Math.min(1, dt * 2.6);
    } else {
      p.vspeed = 0;
      p.pitch += (0 - p.pitch) * Math.min(1, dt * 5);
      p.roll += (0 - p.roll) * Math.min(1, dt * 5);
    }

    // --- integrate position ----------------------------------------------
    var fx = Math.sin(p.heading), fy = Math.cos(p.heading);
    var groundSpeed = p.airborne ? p.speed : p.groundRoll;
    p.x += (fx * groundSpeed + (env.windX || 0)) * dt;
    p.y += (fy * groundSpeed + (env.windY || 0)) * dt;
    if (p.airborne) p.alt += p.vspeed * dt;
    if (!p.airborne) {
      p.groundRoll = Math.max(0, p.groundRoll - dt * 9);
      p.alt = Math.max(0, p.alt);
    }
    return p;
  }

  // The debt itself: lighting a beacon steals cockpit light.
  function stealLight(p, amount, mods) {
    var taken = amount * (mods.drain == null ? 1 : mods.drain);
    var floor = mods.floor || 0;
    var before = p.cockpit;
    p.cockpit = Math.max(floor, p.cockpit - taken);
    return before - p.cockpit; // actual % taken, for the banner
  }

  // Sea-skimming pays the debt back, slowly, at wave height.
  function skimRecharge(p, env, mods, dt) {
    if (!p.airborne || !env.overSea) return 0;
    if (p.alt < 14 || p.alt > 78) return 0;
    var rate = 3.4 * (mods.recharge || 1);
    var before = p.cockpit;
    p.cockpit = Math.min(100, p.cockpit + rate * dt);
    return p.cockpit - before;
  }

  root.BD = root.BD || {};
  root.BD.flight = { newPlane: newPlane, step: step, stealLight: stealLight, skimRecharge: skimRecharge };
})(typeof window !== 'undefined' ? window : globalThis);
