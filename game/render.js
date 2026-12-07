// Neon Harbor FC — all canvas drawing: pitch, crowd, players, HUD, overlays.
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};
  var C = NHFC.Config;
  var COL = C.COLORS;

  var BUTTONS = {
    play: { x: C.VIEW_W / 2 - 150, y: 470, w: 300, h: 64, label: 'KICK OFF' },
    again: { x: C.VIEW_W / 2 - 150, y: 560, w: 300, h: 60, label: 'PLAY AGAIN' }
  };

  // Deterministic crowd: fixed seats so the stands do not shimmer.
  var crowd = [];
  (function buildCrowd() {
    var seed = 1234567;
    function rnd() {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    }
    var palette = ['#7df9ff', '#ff5d8f', '#ffd94d', '#9dff57', '#eafcff', '#8ab6ff', '#ffb36b'];
    var i, row, col;
    for (row = 0; row < 3; row++) {
      for (col = 0; col < 110; col++) {
        crowd.push({
          x: 30 + col * 11.2 + rnd() * 4, y: 76 + row * 13,
          c: palette[Math.floor(rnd() * palette.length)],
          phase: rnd() * Math.PI * 2, r: 2.6 + rnd() * 1.4
        });
      }
    }
    for (row = 0; row < 4; row++) {
      for (col = 0; col < 110; col++) {
        crowd.push({
          x: 30 + col * 11.2 + rnd() * 4, y: 736 + row * 14,
          c: palette[Math.floor(rnd() * palette.length)],
          phase: rnd() * Math.PI * 2, r: 2.6 + rnd() * 1.4
        });
      }
    }
    void i;
  })();

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCrowd(ctx, state) {
    ctx.fillStyle = '#0a1830';
    ctx.fillRect(0, C.HUD_H, C.VIEW_W, 52);
    ctx.fillRect(0, C.PITCH_Y + C.PITCH_H + 4, C.VIEW_W, C.VIEW_H - C.PITCH_Y - C.PITCH_H);
    var amp = 1 + state.crowdExcitement * 5;
    var t = state.time;
    crowd.forEach(function (fan) {
      var bounce = Math.abs(Math.sin(t * (2.2 + state.crowdExcitement * 3) + fan.phase)) * amp;
      ctx.fillStyle = fan.c;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - bounce, fan.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = 'rgba(5,11,29,0.72)';
    roundRect(ctx, C.VIEW_W / 2 - 170, C.HUD_H + 3, 340, 24, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(125,249,255,0.95)';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N E O N   H A R B O R', C.VIEW_W / 2, C.HUD_H + 20);
    ctx.fillStyle = 'rgba(5,11,29,0.72)';
    roundRect(ctx, C.VIEW_W / 2 - 150, C.VIEW_H - 28, 300, 24, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,93,143,0.95)';
    ctx.fillText('H A R B O R   E N D', C.VIEW_W / 2, C.VIEW_H - 11);
  }

  function drawPitch(ctx, state) {
    var x = C.PITCH_X, y = C.PITCH_Y, w = C.PITCH_W, h = C.PITCH_H;
    // Surround apron and glow.
    ctx.fillStyle = COL.pitchEdge;
    ctx.fillRect(x - 46, y - 6, w + 92, h + 12);
    ctx.save();
    ctx.shadowColor = 'rgba(125,249,255,0.35)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = COL.pitchA;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    // Mowing stripes.
    var stripes = 12;
    for (var i = 0; i < stripes; i++) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = COL.pitchB;
      ctx.fillRect(x + (w / stripes) * i, y, w / stripes, h);
    }
    // Subtle harbour reflections: diagonal sheen bands.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#bffbff';
    for (var s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.moveTo(x + s * 260 - 80, y + h);
      ctx.lineTo(x + s * 260 + 90, y);
      ctx.lineTo(x + s * 260 + 150, y);
      ctx.lineTo(x + s * 260 - 20, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = COL.line;
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(125,249,255,0.8)';
    ctx.shadowBlur = 6;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COL.line;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    drawBox(ctx, x, y, 1);
    drawBox(ctx, x + w, y, -1);
    // Corner arcs.
    [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]].forEach(function (cn) {
      ctx.beginPath();
      ctx.arc(cn[0], cn[1], 16, cn[2], cn[2] + Math.PI / 2);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
    void state;
  }

  function drawBox(ctx, lineX, topY, dir) {
    var h = C.PITCH_H;
    var boxW = 150, boxH = 330;
    var sixW = 58, sixH = 190;
    ctx.strokeRect(dir > 0 ? lineX : lineX - boxW, topY + (h - boxH) / 2, boxW, boxH);
    ctx.strokeRect(dir > 0 ? lineX : lineX - sixW, topY + (h - sixH) / 2, sixW, sixH);
    // Penalty spot and arc.
    var spotX = lineX + dir * 104;
    ctx.fillStyle = COL.line;
    ctx.beginPath();
    ctx.arc(spotX, topY + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, topY + h / 2, 72, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }

  function drawGoals(ctx) {
    drawGoal(ctx, C.PITCH_X, -1);
    drawGoal(ctx, C.PITCH_X + C.PITCH_W, 1);
  }

  function drawGoal(ctx, lineX, dir) {
    var cy = C.PITCH_Y + C.PITCH_H / 2;
    var half = C.GOAL_MOUTH / 2;
    var backX = lineX + dir * C.GOAL_DEPTH;
    // Net box.
    ctx.fillStyle = 'rgba(234,252,255,0.10)';
    ctx.fillRect(Math.min(lineX, backX), cy - half, C.GOAL_DEPTH, C.GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(234,252,255,0.4)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) {
      var nx = lineX + dir * (C.GOAL_DEPTH / 5) * i;
      ctx.beginPath(); ctx.moveTo(nx, cy - half); ctx.lineTo(nx, cy + half); ctx.stroke();
    }
    for (var j = 1; j < 9; j++) {
      var ny = cy - half + (C.GOAL_MOUTH / 9) * j;
      ctx.beginPath(); ctx.moveTo(Math.min(lineX, backX), ny); ctx.lineTo(Math.max(lineX, backX), ny); ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(255,255,255,0.7)';
    ctx.shadowBlur = 6;
    ctx.strokeRect(Math.min(lineX, backX), cy - half, C.GOAL_DEPTH, C.GOAL_MOUTH);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    [cy - half, cy + half].forEach(function (py) {
      ctx.beginPath();
      ctx.arc(lineX, py, C.POST_R, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawBallTrail(ctx, state) {
    var trail = state.ballTrail;
    for (var i = 0; i < trail.length; i++) {
      var p = trail[i];
      var a = (i + 1) / trail.length;
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.16).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(C.PITCH_X + p.x, C.PITCH_Y + p.y, C.BALL_R * (0.4 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(ctx, state) {
    var b = state.ball;
    var sx = C.PITCH_X + b.x;
    var sy = C.PITCH_Y + b.y;
    var lift = Math.min(46, b.z * 0.55);
    // Ground shadow shrinks and fades as the ball rises.
    ctx.fillStyle = 'rgba(0,0,0,' + Math.max(0.12, 0.4 - b.z * 0.003).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(sx + lift * 0.35, sy + 6, C.BALL_R * (1 - Math.min(0.4, b.z * 0.004)), C.BALL_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    var r = C.BALL_R * (1 + Math.min(0.65, b.z * 0.008));
    var by = sy - lift;
    ctx.fillStyle = COL.ball;
    ctx.strokeStyle = COL.ballMark;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Rotating pentagon marks so the ball reads at speed.
    ctx.fillStyle = COL.ballMark;
    for (var i = 0; i < 5; i++) {
      var a = b.spin + (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(sx, by, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function kitColors(p) {
    if (p.role === 'GK') {
      return p.team === 'home'
        ? { kit: COL.gkHome, dark: '#c9a227', shorts: '#243044' }
        : { kit: COL.gkAway, dark: '#5da32e', shorts: '#243044' };
    }
    return p.team === 'home'
      ? { kit: COL.homeKit, dark: COL.homeKitDark, shorts: COL.homeShorts }
      : { kit: COL.awayKit, dark: COL.awayKitDark, shorts: COL.awayShorts };
  }

  function drawPlayer(ctx, state, p) {
    var sx = C.PITCH_X + p.x;
    var sy = C.PITCH_Y + p.y;
    var speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    var bob = speed > 12 ? Math.sin(p.runPhase) * 2.2 : 0;
    var kit = kitColors(p);

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + C.PLAYER_R + 3, C.PLAYER_R * 0.95, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs swing while running.
    var swing = speed > 12 ? Math.sin(p.runPhase) * 7 : 0;
    ctx.strokeStyle = kit.shorts;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy + 7 + bob * 0.3);
    ctx.lineTo(sx - 4 + swing, sy + 15);
    ctx.moveTo(sx + 4, sy + 7 + bob * 0.3);
    ctx.lineTo(sx + 4 - swing, sy + 15);
    ctx.stroke();

    // Body: kit disc with a darker sash, shorts band, head and number.
    ctx.fillStyle = kit.kit;
    ctx.strokeStyle = kit.dark;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx, sy + bob * 0.4, C.PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy + bob * 0.4, C.PLAYER_R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = kit.dark;
    ctx.fillRect(sx - C.PLAYER_R, sy + 3 + bob * 0.4, C.PLAYER_R * 2, 5);
    ctx.fillStyle = kit.shorts;
    ctx.fillRect(sx - C.PLAYER_R, sy + 8 + bob * 0.4, C.PLAYER_R * 2, 4);
    ctx.restore();
    // Head.
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(sx, sy - 4 + bob * 0.4, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(sx, sy - 6 + bob * 0.4, 6.2, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.number), sx, sy + 3 + bob * 0.4);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(p.face) * (C.PLAYER_R - 3), sy + bob * 0.4 + Math.sin(p.face) * (C.PLAYER_R - 3));
    ctx.lineTo(sx + Math.cos(p.face) * (C.PLAYER_R + 3), sy + bob * 0.4 + Math.sin(p.face) * (C.PLAYER_R + 3));
    ctx.stroke();

    if (p === state.activePlayer && state.mode === 'play') {
      var pulse = 3 + Math.sin(state.time * 6) * 1.6;
      ctx.strokeStyle = COL.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sx, sy + bob * 0.4, C.PLAYER_R + pulse + 3, 0, Math.PI * 2);
      ctx.stroke();
      // Stamina bar above the controlled player.
      var bw = 40;
      ctx.fillStyle = 'rgba(5,11,29,0.75)';
      ctx.fillRect(sx - bw / 2, sy - C.PLAYER_R - 16, bw, 6);
      ctx.fillStyle = p.stamina > 30 ? '#9dff57' : '#ff5d5d';
      ctx.fillRect(sx - bw / 2 + 1, sy - C.PLAYER_R - 15, (bw - 2) * (p.stamina / C.STAMINA_MAX), 4);
    }
    if (state.ball.owner === p) {
      ctx.fillStyle = 'rgba(255,217,77,0.9)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - C.PLAYER_R - 26);
      ctx.lineTo(sx - 6, sy - C.PLAYER_R - 34);
      ctx.lineTo(sx + 6, sy - C.PLAYER_R - 34);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawAimAndCharge(ctx, state) {
    if (state.mode !== 'play' || !state.ball.owner || state.ball.owner.team !== 'home') return;
    var owner = state.ball.owner;
    var aim = NHFC.Input.aimPitch();
    var sx = C.PITCH_X + owner.x, sy = C.PITCH_Y + owner.y;
    var ax = C.PITCH_X + aim.x, ay = C.PITCH_Y + aim.y;
    ctx.strokeStyle = 'rgba(255,217,77,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = COL.gold;
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, Math.PI * 2);
    ctx.stroke();
    if (state.charge > 0) {
      var bw = 90;
      ctx.fillStyle = 'rgba(5,11,29,0.8)';
      ctx.fillRect(sx - bw / 2, sy + C.PLAYER_R + 12, bw, 9);
      ctx.fillStyle = state.charge > 0.8 ? '#ff5d5d' : COL.gold;
      ctx.fillRect(sx - bw / 2 + 1, sy + C.PLAYER_R + 13, (bw - 2) * state.charge, 7);
    }
    if (state.passTarget) {
      var t = state.passTarget;
      ctx.strokeStyle = 'rgba(125,249,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(C.PITCH_X + t.x, C.PITCH_Y + t.y, C.PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles(ctx, state) {
    state.particles.forEach(function (pt) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.translate(C.PITCH_X + pt.x, C.PITCH_Y + pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.62);
      ctx.restore();
    });
  }

  function drawHUD(ctx, state) {
    ctx.fillStyle = COL.hudBg;
    ctx.fillRect(0, 0, C.VIEW_W, C.HUD_H);
    ctx.fillStyle = 'rgba(125,249,255,0.25)';
    ctx.fillRect(0, C.HUD_H - 2, C.VIEW_W, 2);

    ctx.textAlign = 'center';
    // Home chip + score.
    ctx.fillStyle = COL.homeKitDark;
    roundRect(ctx, 28, 14, 92, 36, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText('NHFC', 74, 39);
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillStyle = COL.hudText;
    ctx.fillText(state.score.home + ' — ' + state.score.away, 196, 43);
    ctx.fillStyle = COL.awayKitDark;
    roundRect(ctx, 262, 14, 104, 36, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Arial, sans-serif';
    ctx.fillText('CORAL', 314, 39);

    // Clock.
    ctx.fillStyle = COL.gold;
    ctx.font = 'bold 32px "Courier New", monospace';
    ctx.fillText(C.formatClock(state.elapsed), C.VIEW_W / 2, 40);
    ctx.fillStyle = 'rgba(234,252,255,0.65)';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText(state.mode === 'fulltime' ? 'FULL TIME' : 'MATCH CLOCK', C.VIEW_W / 2, 57);

    // Right side: stamina of the controlled player and mini stats.
    var active = state.activePlayer;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(234,252,255,0.75)';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillText('STAMINA', 940, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(940, 30, 150, 10);
    if (active) {
      ctx.fillStyle = active.stamina > 30 ? '#9dff57' : '#ff5d5d';
      ctx.fillRect(941, 31, 148 * (active.stamina / C.STAMINA_MAX), 8);
    }
    ctx.fillStyle = 'rgba(234,252,255,0.75)';
    ctx.font = 'bold 12px Arial, sans-serif';
    var poss = possessionPct(state);
    ctx.fillText('SHOTS ' + state.stats.homeShots + '-' + state.stats.awayShots + '   POSSESSION ' + poss + '%', 940, 57);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(234,252,255,0.55)';
    ctx.font = '12px Arial, sans-serif';
    ctx.fillText(NHFC.Audio.isMuted() ? 'SOUND OFF (M)' : 'SOUND ON (M)', C.VIEW_W - 20, 24);

    // Bottom control hints on a banner strip across the stand.
    ctx.fillStyle = 'rgba(5,11,29,0.82)';
    roundRect(ctx, C.VIEW_W / 2 - 500, C.VIEW_H - 62, 1000, 26, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234,252,255,0.92)';
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText('WASD move · SHIFT sprint · SPACE pass / tackle · Q through ball · hold mouse or X to shoot · C switch · P pause', C.VIEW_W / 2, C.VIEW_H - 44);
  }

  function possessionPct(state) {
    var total = state.stats.homePossession + state.stats.awayPossession;
    if (total <= 0) return 50;
    return Math.round((state.stats.homePossession / total) * 100);
  }

  function drawButton(ctx, btn, hover) {
    ctx.fillStyle = hover ? '#ffb84d' : COL.gold;
    ctx.shadowColor = 'rgba(255,217,77,0.55)';
    ctx.shadowBlur = hover ? 16 : 8;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#241a04';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 9);
  }

  function drawMenu(ctx, state) {
    ctx.fillStyle = 'rgba(4,10,24,0.62)';
    ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.VIEW_H - C.HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.accent;
    ctx.shadowColor = 'rgba(125,249,255,0.85)';
    ctx.shadowBlur = 22;
    ctx.font = 'bold 74px Arial, sans-serif';
    ctx.fillText('NEON HARBOR FC', C.VIEW_W / 2, 216);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafcff';
    ctx.font = '20px Arial, sans-serif';
    ctx.fillText('5v5 harbour football under the floodlights — beat Coral City before the clock runs out', C.VIEW_W / 2, 254);

    ctx.fillStyle = 'rgba(8,18,38,0.88)';
    roundRect(ctx, C.VIEW_W / 2 - 360, 286, 720, 158, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COL.hudText;
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillText('HOW TO PLAY', C.VIEW_W / 2, 316);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(234,252,255,0.88)';
    var lines = [
      'Move with WASD or arrow keys — the gold ring is your player, control switches to the ball',
      'SPACE passes to the teammate your mouse aims at · Q slips a through ball into space',
      'Hold the mouse button (or X) to charge a shot, release to strike — aim for the corners',
      'Without the ball, SPACE presses and tackles · SHIFT sprints but drains stamina',
      'Two-minute match: score more than Coral City. P pauses, M mutes, C switches player'
    ];
    lines.forEach(function (line, i) {
      ctx.fillText(line, C.VIEW_W / 2, 344 + i * 21);
    });

    drawButton(ctx, BUTTONS.play, NHFC.Input.mouseInRect(BUTTONS.play.x, BUTTONS.play.y, BUTTONS.play.w, BUTTONS.play.h));
    ctx.fillStyle = 'rgba(234,252,255,0.7)';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('or press ENTER', C.VIEW_W / 2, BUTTONS.play.y + BUTTONS.play.h + 26);
    void state;
  }

  function drawGoalBanner(ctx, state) {
    var scorerIsHome = state.lastScorer === 'home';
    ctx.fillStyle = 'rgba(4,10,24,0.35)';
    ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.VIEW_H - C.HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = scorerIsHome ? COL.accent : COL.accent2;
    ctx.shadowColor = scorerIsHome ? 'rgba(125,249,255,0.9)' : 'rgba(255,93,143,0.9)';
    ctx.shadowBlur = 26;
    ctx.font = 'bold 96px Arial, sans-serif';
    ctx.fillText('GOAL!', C.VIEW_W / 2, 330);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(scorerIsHome ? 'Neon Harbor FC score!' : 'Coral City score', C.VIEW_W / 2, 378);
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('NHFC ' + state.score.home + ' — ' + state.score.away + ' CORAL', C.VIEW_W / 2, 428);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = 'rgba(234,252,255,0.85)';
    ctx.fillText(C.formatClock(state.elapsed) + ' · the harbour crowd is on its feet', C.VIEW_W / 2, 460);
  }

  function drawFullTime(ctx, state) {
    ctx.fillStyle = 'rgba(4,10,24,0.66)';
    ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.VIEW_H - C.HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.gold;
    ctx.shadowColor = 'rgba(255,217,77,0.8)';
    ctx.shadowBlur = 18;
    ctx.font = 'bold 62px Arial, sans-serif';
    ctx.fillText('FULL TIME', C.VIEW_W / 2, 208);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.fillText('NHFC ' + state.score.home + ' — ' + state.score.away + ' CORAL', C.VIEW_W / 2, 268);
    var result = state.score.home > state.score.away ? 'Neon Harbor FC win the harbour derby!'
      : state.score.home < state.score.away ? 'Coral City take the points this time'
      : 'Honours even at the harbour';
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = COL.accent;
    ctx.fillText(result, C.VIEW_W / 2, 306);

    ctx.fillStyle = 'rgba(8,18,38,0.9)';
    roundRect(ctx, C.VIEW_W / 2 - 280, 336, 560, 196, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125,249,255,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    var poss = possessionPct(state);
    var rows = [
      ['Shots', state.stats.homeShots, state.stats.awayShots],
      ['On target', state.stats.homeOnTarget, state.stats.awayOnTarget],
      ['Possession', poss + '%', (100 - poss) + '%'],
      ['Tackles won', state.stats.homeTackles, state.stats.awayTackles]
    ];
    ctx.font = 'bold 16px Arial, sans-serif';
    rows.forEach(function (row, i) {
      var ry = 378 + i * 38;
      ctx.fillStyle = COL.homeKit;
      ctx.textAlign = 'right';
      ctx.fillText(String(row[1]), C.VIEW_W / 2 - 90, ry);
      ctx.fillStyle = 'rgba(234,252,255,0.85)';
      ctx.textAlign = 'center';
      ctx.fillText(row[0], C.VIEW_W / 2, ry);
      ctx.fillStyle = COL.awayKit;
      ctx.textAlign = 'left';
      ctx.fillText(String(row[2]), C.VIEW_W / 2 + 90, ry);
    });
    drawButton(ctx, BUTTONS.again, NHFC.Input.mouseInRect(BUTTONS.again.x, BUTTONS.again.y, BUTTONS.again.w, BUTTONS.again.h));
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234,252,255,0.7)';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('or press ENTER for a rematch', C.VIEW_W / 2, BUTTONS.again.y + BUTTONS.again.h + 26);
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(4,10,24,0.55)';
    ctx.fillRect(0, C.HUD_H, C.VIEW_W, C.VIEW_H - C.HUD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.fillText('PAUSED', C.VIEW_W / 2, 380);
    ctx.font = '17px Arial, sans-serif';
    ctx.fillStyle = 'rgba(234,252,255,0.85)';
    ctx.fillText('Press P or ESC to resume · R restarts the match', C.VIEW_W / 2, 420);
  }

  function drawBanner(ctx, state) {
    if (!state.bannerText || state.bannerTimer <= 0) return;
    var alpha = Math.min(1, state.bannerTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,18,38,0.85)';
    var w = 420;
    roundRect(ctx, C.VIEW_W / 2 - w / 2, 150, w, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(state.bannerText, C.VIEW_W / 2, 179);
    ctx.restore();
  }

  function drawScene(ctx, state) {
    ctx.fillStyle = COL.pageBg;
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    drawCrowd(ctx, state);
    drawPitch(ctx, state);
    drawGoals(ctx);
    drawBallTrail(ctx, state);
    var sorted = state.players.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (p) { drawPlayer(ctx, state, p); });
    drawBall(ctx, state);
    drawParticles(ctx, state);
    drawAimAndCharge(ctx, state);
    drawHUD(ctx, state);
    drawBanner(ctx, state);
    if (state.mode === 'menu') drawMenu(ctx, state);
    if (state.mode === 'goal') drawGoalBanner(ctx, state);
    if (state.mode === 'fulltime') drawFullTime(ctx, state);
    if (state.mode === 'paused') drawPause(ctx);
  }

  NHFC.Render = {
    drawScene: drawScene,
    BUTTONS: BUTTONS,
    possessionPct: possessionPct
  };
})();
