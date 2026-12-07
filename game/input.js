// Neon Harbor FC — keyboard and mouse input.
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};
  var C = NHFC.Config;

  var keys = {};
  var pressed = {};       // edge-triggered: true for one frame after keydown
  var mouse = { x: C.VIEW_W / 2, y: C.VIEW_H / 2, down: false, clicked: false, rightClicked: false };
  var canvasRef = null;

  function attach(canvas) {
    canvasRef = canvas;
    window.addEventListener('keydown', function (ev) {
      var k = ev.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) ev.preventDefault();
      if (!keys[k]) pressed[k] = true;
      keys[k] = true;
      NHFC.Audio.ensureContext();
    });
    window.addEventListener('keyup', function (ev) {
      keys[ev.key.toLowerCase()] = false;
    });
    window.addEventListener('blur', function () { keys = {}; mouse.down = false; });

    canvas.addEventListener('mousemove', function (ev) {
      var p = toCanvas(ev);
      mouse.x = p.x; mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', function (ev) {
      var p = toCanvas(ev);
      mouse.x = p.x; mouse.y = p.y;
      if (ev.button === 0) { mouse.down = true; mouse.clicked = true; }
      if (ev.button === 2) { mouse.rightClicked = true; }
      NHFC.Audio.ensureContext();
    });
    window.addEventListener('mouseup', function (ev) {
      if (ev.button === 0) mouse.down = false;
    });
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    canvas.addEventListener('touchstart', function (ev) {
      var t = ev.touches[0];
      var p = toCanvas(t);
      mouse.x = p.x; mouse.y = p.y;
      mouse.down = true; mouse.clicked = true;
      NHFC.Audio.ensureContext();
      ev.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', function (ev) {
      var t = ev.touches[0];
      var p = toCanvas(t);
      mouse.x = p.x; mouse.y = p.y;
      ev.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', function () { mouse.down = false; });
  }

  function toCanvas(ev) {
    var rect = canvasRef.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (C.VIEW_W / rect.width),
      y: (ev.clientY - rect.top) * (C.VIEW_H / rect.height)
    };
  }

  // Movement vector from WASD / arrow keys, normalised.
  function moveVector() {
    var x = 0, y = 0;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    var len = Math.sqrt(x * x + y * y);
    if (len > 0) { x /= len; y /= len; }
    return { x: x, y: y, active: len > 0 };
  }

  function sprintHeld() {
    return !!(keys['shift'] || keys['shiftleft'] || keys['shiftright']);
  }

  function wasPressed(k) { return !!pressed[k]; }

  function consumePressed(k) { pressed[k] = false; }

  function clearFrame() {
    pressed = {};
    mouse.clicked = false;
    mouse.rightClicked = false;
  }

  function mouseInRect(rx, ry, rw, rh) {
    return mouse.x >= rx && mouse.x <= rx + rw && mouse.y >= ry && mouse.y <= ry + rh;
  }

  // Aim point in pitch coordinates (mouse position mapped onto the pitch).
  function aimPitch() {
    return {
      x: C.clamp(mouse.x - C.PITCH_X, -40, C.PITCH_W + 40),
      y: C.clamp(mouse.y - C.PITCH_Y, -40, C.PITCH_H + 40)
    };
  }

  NHFC.Input = {
    attach: attach,
    moveVector: moveVector,
    sprintHeld: sprintHeld,
    wasPressed: wasPressed,
    consumePressed: consumePressed,
    clearFrame: clearFrame,
    mouseInRect: mouseInRect,
    aimPitch: aimPitch,
    mouse: mouse,
    keys: keys
  };
})();
