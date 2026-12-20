// chase-camera.js — a camera that follows without fighting the pilot.
// It trails behind and above the plane, lags in turns, banks at a
// fraction of the plane's roll, and owns the world->screen projection
// every renderer shares: scale = FOCAL / depth.
(function (root) {
  'use strict';
  var R = root.BD.rng;

  var W = 1280, H = 720, FOCAL = 640;

  function newCamera() {
    return { x: 0, y: -40, alt: 232, heading: 0, pitch: 0, roll: 0, shake: 0 };
  }

  function follow(cam, p, dt) {
    // Desired spot: 42 m behind, 11 m above, looking along the nose.
    var back = 42;
    var wantX = p.x - Math.sin(p.heading) * back;
    var wantY = p.y - Math.cos(p.heading) * back;
    var wantAlt = p.alt + 11;
    var k = Math.min(1, dt * 3.4);
    cam.x += (wantX - cam.x) * k;
    cam.y += (wantY - cam.y) * k;
    cam.alt += (wantAlt - cam.alt) * Math.min(1, dt * 2.6);
    // Heading follows with lag so turns sweep the coast across the frame.
    cam.heading += R.angleDelta(cam.heading, p.heading) * Math.min(1, dt * 2.9);
    cam.pitch += ((p.pitch * 0.55) - cam.pitch) * Math.min(1, dt * 3.0);
    // Bank at 55% of the plane's roll: the horizon tilts, the stomach doesn't.
    cam.roll += ((p.roll * 0.55) - cam.roll) * Math.min(1, dt * 3.6);
    return cam;
  }

  function snap(cam, p) {
    cam.x = p.x - Math.sin(p.heading) * 42;
    cam.y = p.y - Math.cos(p.heading) * 42;
    cam.alt = p.alt + 11;
    cam.heading = p.heading;
    cam.pitch = p.pitch * 0.55;
    cam.roll = p.roll * 0.55;
    return cam;
  }

  // Horizon row for the centre of the frame. Pitching up pushes the
  // horizon down; the ground renderer tilts it per column by roll.
  function horizonY(cam) {
    return H * 0.47 + Math.tan(cam.pitch) * FOCAL * 0.72;
  }

  // Project a world point. Returns null when behind the near plane.
  // out: {x, y, scale, depth} — scale is pixels per metre at that depth.
  function project(cam, wx, wy, walt) {
    var dx = wx - cam.x, dy = wy - cam.y;
    var fx = Math.sin(cam.heading), fy = Math.cos(cam.heading);
    var depth = dx * fx + dy * fy;          // forward distance
    if (depth < 6) return null;
    var right = dx * fy - dy * fx;          // starboard distance
    var scale = FOCAL / depth;
    var sx = W / 2 + right * scale;
    var sy = horizonY(cam) - (walt - cam.alt) * scale;
    // Roll the whole frame around its centre.
    var cx = W / 2, cy = H / 2;
    var ox = sx - cx, oy = sy - cy;
    var cos = Math.cos(-cam.roll), sin = Math.sin(-cam.roll);
    return {
      x: cx + ox * cos - oy * sin,
      y: cy + ox * sin + oy * cos,
      scale: scale,
      depth: depth
    };
  }

  root.BD = root.BD || {};
  root.BD.camera = {
    W: W, H: H, FOCAL: FOCAL,
    newCamera: newCamera, follow: follow, snap: snap,
    horizonY: horizonY, project: project
  };
})(typeof window !== 'undefined' ? window : globalThis);
