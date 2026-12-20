// input.js — keyboard and mouse, normalized to control axes and
// one-shot action events. Flight keys: arrows / A,D roll and pitch,
// W/S (or Shift/Ctrl) throttle, Space lights a beacon, P pause,
// M mute, R restart, Esc back. Holding the mouse and dragging steers.
(function (root) {
  'use strict';

  var keys = {};
  var pressedQueue = [];
  var mouse = { x: 640, y: 360, down: false, dragX: 0, dragY: 0, clicked: false };

  function onKeyDown(e) {
    var k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) {
      e.preventDefault();
    }
    if (!keys[k]) pressedQueue.push(k);
    keys[k] = true;
  }
  function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }

  function attach(canvas) {
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('keyup', onKeyUp);
    function toCanvas(e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    }
    canvas.addEventListener('mousemove', function (e) {
      var px = mouse.x, py = mouse.y;
      toCanvas(e);
      if (mouse.down) {
        mouse.dragX += mouse.x - px;
        mouse.dragY += mouse.y - py;
      }
    });
    canvas.addEventListener('mousedown', function (e) {
      toCanvas(e);
      mouse.down = true;
      mouse.dragX = 0; mouse.dragY = 0;
      mouse.clicked = true;
      if (root.BD.audio) root.BD.audio.ensure();
    });
    root.addEventListener('mouseup', function () { mouse.down = false; });
  }

  function axis(neg, pos) {
    var v = 0;
    if (keys[neg]) v -= 1;
    if (keys[pos]) v += 1;
    return v;
  }

  // Continuous flight controls for this frame. Mouse drag adds a
  // decaying steer offset on top of the keys.
  function controls() {
    var roll = axis('arrowleft', 'arrowright') + axis('a', 'd');
    var pitch = axis('arrowdown', 'arrowup');
    var throttle = axis('s', 'w') + axis('control', 'shift');
    if (mouse.down) {
      roll += Math.max(-1, Math.min(1, mouse.dragX / 130));
      pitch += Math.max(-1, Math.min(1, -mouse.dragY / 130));
    }
    mouse.dragX *= 0.86;
    mouse.dragY *= 0.86;
    return {
      rollAxis: Math.max(-1, Math.min(1, roll)),
      pitchAxis: Math.max(-1, Math.min(1, pitch)),
      throttleAxis: Math.max(-1, Math.min(1, throttle))
    };
  }

  // One-shot key presses since last call ('enter', ' ', 'p', ...).
  function takePressed() {
    var out = pressedQueue;
    pressedQueue = [];
    return out;
  }
  function takeClick() {
    var c = mouse.clicked;
    mouse.clicked = false;
    return c ? { x: mouse.x, y: mouse.y } : null;
  }

  root.BD = root.BD || {};
  root.BD.input = {
    attach: attach, controls: controls,
    takePressed: takePressed, takeClick: takeClick,
    mouse: mouse,
    isDown: function (k) { return !!keys[k]; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
