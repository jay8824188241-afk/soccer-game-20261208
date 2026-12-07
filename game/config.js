// Neon Harbor FC — shared configuration: pitch geometry, colours, formations.
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};

  var VIEW_W = 1280;
  var VIEW_H = 800;
  var HUD_H = 64;

  // Pitch rectangle on screen. Play uses pitch coordinates: x 0..PITCH_W
  // (left goal line to right goal line), y 0..PITCH_H (top to bottom).
  var PITCH_X = 96;
  var PITCH_Y = 118;
  var PITCH_W = 1088;
  var PITCH_H = 600;
  var GOAL_MOUTH = 156;   // height of each goal opening, centred vertically
  var GOAL_DEPTH = 30;    // how far the net box sticks out past the line
  var POST_R = 5;

  var MATCH_SECONDS = 120;      // real seconds for a full match
  var DISPLAY_MINUTES = 90;     // the match clock runs 0:00 -> 90:00
  var GOAL_PAUSE = 3.2;         // celebration seconds after a goal
  var KICKOFF_PAUSE = 1.1;      // brief freeze at each kickoff
  var RESTART_PAUSE = 0.9;      // throw-in / corner / goal-kick freeze

  var PLAYER_R = 13;
  var BALL_R = 8;
  var WALK_SPEED = 196;
  var SPRINT_SPEED = 292;
  var AI_SPEED = 188;
  var AI_SPRINT = 262;
  var GK_SPEED = 240;
  var BALL_FRICTION = 0.42;     // velocity retained per second (exp decay)
  var PASS_SPEED = 430;
  var THROUGH_SPEED = 470;
  var SHOT_MIN = 480;
  var SHOT_MAX = 780;
  var TACKLE_RANGE = 34;
  var TACKLE_COOLDOWN = 0.85;
  var STAMINA_MAX = 100;
  var STAMINA_DRAIN = 26;       // per second while sprinting
  var STAMINA_REGEN = 11;       // per second while not sprinting

  var COLORS = {
    pageBg: '#050b1d',
    pitchA: '#0a2e4a',
    pitchB: '#0d3860',
    pitchEdge: '#071f36',
    line: '#7df9ff',
    lineSoft: 'rgba(125,249,255,0.55)',
    homeKit: '#19c8e8',
    homeKitDark: '#0b7ea6',
    homeShorts: '#eafcff',
    awayKit: '#ff5d8f',
    awayKitDark: '#c22a5c',
    awayShorts: '#2b1030',
    gkHome: '#ffd94d',
    gkAway: '#9dff57',
    ball: '#ffffff',
    ballMark: '#16283f',
    hudBg: '#081226',
    hudText: '#eafcff',
    accent: '#7df9ff',
    accent2: '#ff5d8f',
    gold: '#ffd94d'
  };

  // 5v5 formations in pitch fractions (x from own goal, y across).
  // Home defends the left goal and attacks right; away mirrors.
  var FORMATION = [
    { role: 'GK', fx: 0.035, fy: 0.50, number: 1 },
    { role: 'DF', fx: 0.20, fy: 0.28, number: 4 },
    { role: 'DF', fx: 0.20, fy: 0.72, number: 5 },
    { role: 'MF', fx: 0.38, fy: 0.50, number: 8 },
    { role: 'FW', fx: 0.46, fy: 0.50, number: 9 }
  ];

  var SKIN_TONES = ['#f2c79b', '#d99e6a', '#a96b3f', '#7a4a2b', '#f7d7b5'];
  var HAIR_TONES = ['#1c1c22', '#3a2415', '#6b4423', '#101820', '#8a6a3b'];

  function pitchToScreen(px, py) {
    return { x: PITCH_X + px, y: PITCH_Y + py };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function dist(ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function angleTo(ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  }

  function formatClock(elapsedSeconds) {
    var total = Math.floor((elapsedSeconds / MATCH_SECONDS) * DISPLAY_MINUTES * 60);
    total = clamp(total, 0, DISPLAY_MINUTES * 60);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  NHFC.Config = {
    VIEW_W: VIEW_W, VIEW_H: VIEW_H, HUD_H: HUD_H,
    PITCH_X: PITCH_X, PITCH_Y: PITCH_Y, PITCH_W: PITCH_W, PITCH_H: PITCH_H,
    GOAL_MOUTH: GOAL_MOUTH, GOAL_DEPTH: GOAL_DEPTH, POST_R: POST_R,
    MATCH_SECONDS: MATCH_SECONDS, DISPLAY_MINUTES: DISPLAY_MINUTES,
    GOAL_PAUSE: GOAL_PAUSE, KICKOFF_PAUSE: KICKOFF_PAUSE, RESTART_PAUSE: RESTART_PAUSE,
    PLAYER_R: PLAYER_R, BALL_R: BALL_R,
    WALK_SPEED: WALK_SPEED, SPRINT_SPEED: SPRINT_SPEED,
    AI_SPEED: AI_SPEED, AI_SPRINT: AI_SPRINT, GK_SPEED: GK_SPEED,
    BALL_FRICTION: BALL_FRICTION, PASS_SPEED: PASS_SPEED, THROUGH_SPEED: THROUGH_SPEED,
    SHOT_MIN: SHOT_MIN, SHOT_MAX: SHOT_MAX,
    TACKLE_RANGE: TACKLE_RANGE, TACKLE_COOLDOWN: TACKLE_COOLDOWN,
    STAMINA_MAX: STAMINA_MAX, STAMINA_DRAIN: STAMINA_DRAIN, STAMINA_REGEN: STAMINA_REGEN,
    COLORS: COLORS, FORMATION: FORMATION,
    SKIN_TONES: SKIN_TONES, HAIR_TONES: HAIR_TONES,
    pitchToScreen: pitchToScreen, clamp: clamp, dist: dist,
    angleTo: angleTo, formatClock: formatClock
  };
})();
