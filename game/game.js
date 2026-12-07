// Neon Harbor FC — match engine: state, physics, kicks, restarts, main loop.
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};
  var C = NHFC.Config;
  var Input = NHFC.Input;
  var AudioSys = NHFC.Audio;
  var AI = NHFC.AI;
  var Render = NHFC.Render;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  Input.attach(canvas);

  var state = {
    mode: 'menu',
    time: 0,
    elapsed: 0,
    score: { home: 0, away: 0 },
    players: [],
    activePlayer: null,
    ball: null,
    ballTrail: [],
    particles: [],
    stats: null,
    charge: 0,
    charging: false,
    passTarget: null,
    bannerText: '',
    bannerTimer: 0,
    modeTimer: 0,
    lastScorer: 'home',
    crowdExcitement: 0.15,
    switchCd: 0,
    crowdAudioCd: 0
  };

  function freshStats() {
    return {
      homeShots: 0, awayShots: 0,
      homeOnTarget: 0, awayOnTarget: 0,
      homePossession: 0, awayPossession: 0,
      homeTackles: 0, awayTackles: 0
    };
  }

  function makePlayer(team, slot, index) {
    var fx = team === 'home' ? slot.fx : 1 - slot.fx;
    var hx = fx * C.PITCH_W;
    var hy = slot.fy * C.PITCH_H;
    return {
      team: team, role: slot.role, number: slot.number,
      x: hx, y: hy, vx: 0, vy: 0, tx: hx, ty: hy,
      homeX: hx, homeY: hy,
      face: team === 'home' ? 0 : Math.PI,
      runPhase: Math.random() * Math.PI * 2,
      stamina: C.STAMINA_MAX,
      wantSprint: false,
      tackleCd: 0, stumble: 0, thinkCd: Math.random() * 0.4,
      gkHold: 0, lungeTimer: 0, lungeX: 0, lungeY: 0,
      skin: C.SKIN_TONES[index % C.SKIN_TONES.length],
      hair: C.HAIR_TONES[(index * 2 + 1) % C.HAIR_TONES.length]
    };
  }

  function buildTeams() {
    state.players = [];
    C.FORMATION.forEach(function (slot, i) { state.players.push(makePlayer('home', slot, i)); });
    C.FORMATION.forEach(function (slot, i) { state.players.push(makePlayer('away', slot, i + 2)); });
  }

  function freshBall() {
    return {
      x: C.PITCH_W / 2, y: C.PITCH_H / 2,
      vx: 0, vy: 0, z: 0, vz: 0, spin: 0,
      owner: null, receiver: null, lastTouch: 'home',
      gracePlayer: null, graceTimer: 0, isShot: false
    };
  }

  function teamPlayer(team, role, nth) {
    var list = state.players.filter(function (p) { return p.team === team && p.role === role; });
    return list[nth || 0] || list[0];
  }

  function resetToFormation() {
    state.players.forEach(function (p) {
      p.x = p.homeX; p.y = p.homeY;
      p.tx = p.homeX; p.ty = p.homeY;
      p.vx = 0; p.vy = 0; p.stumble = 0; p.tackleCd = 0;
      p.face = p.team === 'home' ? 0 : Math.PI;
    });
  }

  function showBanner(text, seconds) {
    state.bannerText = text;
    state.bannerTimer = seconds || 1.6;
  }

  function kickoff(kickingTeam) {
    resetToFormation();
    state.ball = freshBall();
    var kicker = teamPlayer(kickingTeam, 'FW', 0);
    kicker.x = C.PITCH_W / 2 + (kickingTeam === 'home' ? -16 : 16);
    kicker.y = C.PITCH_H / 2;
    kicker.tx = kicker.x; kicker.ty = kicker.y;
    state.ball.owner = kicker;
    state.ball.lastTouch = kickingTeam;
    state.activePlayer = kickingTeam === 'home' ? kicker : teamPlayer('home', 'MF', 0);
    state.mode = 'kickoff';
    state.modeTimer = C.KICKOFF_PAUSE;
    state.charge = 0; state.charging = false;
    showBanner(kickingTeam === 'home' ? 'KICK OFF — NEON HARBOR FC' : 'KICK OFF — CORAL CITY', 1.5);
  }

  function startMatch() {
    state.score = { home: 0, away: 0 };
    state.elapsed = 0;
    state.stats = freshStats();
    state.particles = [];
    buildTeams();
    kickoff('home');
    AudioSys.whistle(false);
  }

  function setupRestart(kind, team, bx, by) {
    state.ball.x = bx; state.ball.y = by;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
    state.ball.isShot = false; state.ball.receiver = null;
    var taker;
    if (kind === 'goalkick') {
      taker = teamPlayer(team, 'GK', 0);
      taker.x = bx; taker.y = by;
      taker.gkHold = 1.0;
    } else {
      taker = AI.nearestOfTeam(state, team, bx, by, true);
      taker.x = C.clamp(bx + (team === 'home' ? -18 : 18), 16, C.PITCH_W - 16);
      taker.y = C.clamp(by, 16, C.PITCH_H - 16);
    }
    taker.tx = taker.x; taker.ty = taker.y;
    taker.vx = 0; taker.vy = 0;
    state.ball.owner = taker;
    state.ball.lastTouch = team;
    if (team === 'home') state.activePlayer = taker;
    state.mode = 'kickoff';
    state.modeTimer = C.RESTART_PAUSE;
    var label = kind === 'throwin' ? 'THROW-IN' : kind === 'corner' ? 'CORNER KICK' : 'GOAL KICK';
    showBanner(label + (team === 'home' ? ' — NEON HARBOR FC' : ' — CORAL CITY'), 1.3);
    AudioSys.whistle(false);
  }

  // ---------- Kicks ----------

  function launchBall(player, angle, speed, vz, receiver, isShot) {
    var b = state.ball;
    b.owner = null;
    b.receiver = receiver || null;
    b.isShot = !!isShot;
    b.x = player.x + Math.cos(angle) * (C.PLAYER_R + C.BALL_R + 3);
    b.y = player.y + Math.sin(angle) * (C.PLAYER_R + C.BALL_R + 3);
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.z = 0;
    b.vz = vz || 0;
    b.lastTouch = player.team;
    b.gracePlayer = player;
    b.graceTimer = 0.22;
    player.face = angle;
  }

  function doPass(player, target, through) {
    var aimX, aimY;
    if (through) {
      var dir = player.team === 'home' ? 1 : -1;
      aimX = C.clamp(target.x + dir * 150, 30, C.PITCH_W - 30);
      aimY = C.clamp(target.y + (C.PITCH_H / 2 - target.y) * 0.25, 30, C.PITCH_H - 30);
    } else {
      var travel = C.dist(player.x, player.y, target.x, target.y) / C.PASS_SPEED;
      aimX = target.x + target.vx * travel * 0.85;
      aimY = target.y + target.vy * travel * 0.85;
    }
    var angle = C.angleTo(player.x, player.y, aimX, aimY);
    launchBall(player, angle, through ? C.THROUGH_SPEED : C.PASS_SPEED, through ? 70 : 0, target, false);
    AudioSys.kick(through ? 0.55 : 0.4);
  }

  function shotAimPoint(player) {
    if (player.team === 'home') return Input.aimPitch();
    var homeGk = teamPlayer('home', 'GK', 0);
    var cy = C.PITCH_H / 2;
    var cornerY = homeGk.y <= cy ? cy + C.GOAL_MOUTH / 2 - 16 : cy - C.GOAL_MOUTH / 2 + 16;
    return { x: -10, y: cornerY };
  }

  function doShoot(player, power) {
    var aim = shotAimPoint(player);
    var angle = C.angleTo(player.x, player.y, aim.x, aim.y);
    var speed = C.SHOT_MIN + (C.SHOT_MAX - C.SHOT_MIN) * power;
    var vz = 130 + power * 280;
    // On-target check: where the shot crosses the goal line.
    var goalX = player.team === 'home' ? C.PITCH_W : 0;
    var vx = Math.cos(angle) * speed;
    var onTarget = false;
    if ((player.team === 'home' && vx > 0) || (player.team === 'away' && vx < 0)) {
      var t = (goalX - player.x) / vx;
      var yAt = player.y + Math.sin(angle) * speed * t;
      onTarget = Math.abs(yAt - C.PITCH_H / 2) < C.GOAL_MOUTH / 2;
    }
    if (player.team === 'home') {
      state.stats.homeShots++;
      if (onTarget) state.stats.homeOnTarget++;
    } else {
      state.stats.awayShots++;
      if (onTarget) state.stats.awayOnTarget++;
    }
    launchBall(player, angle, speed, vz, null, true);
    AudioSys.kick(0.5 + power * 0.5);
    state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.35);
  }

  function doTackle(player) {
    var b = state.ball;
    player.tackleCd = C.TACKLE_COOLDOWN;
    if (!b.owner || b.owner.team === player.team) {
      // Lunge toward the ball even when out of range.
      var a = C.angleTo(player.x, player.y, b.x, b.y);
      player.lungeTimer = 0.22;
      player.lungeX = Math.cos(a); player.lungeY = Math.sin(a);
      return;
    }
    var carrier = b.owner;
    var d = C.dist(player.x, player.y, carrier.x, carrier.y);
    if (d > C.TACKLE_RANGE + 10) {
      var a2 = C.angleTo(player.x, player.y, carrier.x, carrier.y);
      player.lungeTimer = 0.22;
      player.lungeX = Math.cos(a2); player.lungeY = Math.sin(a2);
      return;
    }
    var toCarrier = C.angleTo(player.x, player.y, carrier.x, carrier.y);
    var facingDiff = Math.abs(Math.atan2(Math.sin(carrier.face - toCarrier), Math.cos(carrier.face - toCarrier)));
    var chance = facingDiff < 1.1 ? 0.72 : facingDiff < 2.2 ? 0.52 : 0.34;
    if (carrier.wantSprint) chance -= 0.12;
    if (Math.random() < chance) {
      b.owner = player;
      b.receiver = null;
      b.lastTouch = player.team;
      b.isShot = false;
      carrier.stumble = 0.55;
      if (player.team === 'home') {
        state.stats.homeTackles++;
        state.activePlayer = player;
      } else {
        state.stats.awayTackles++;
      }
      AudioSys.kick(0.3);
    } else {
      player.stumble = 0.45;
    }
  }

  function goalkeeperClear(gk) {
    var mate = AI.bestPassOption(state, gk) || teamPlayer(gk.team, 'MF', 0);
    var angle = C.angleTo(gk.x, gk.y, mate.x + (gk.team === 'home' ? 90 : -90), mate.y);
    launchBall(gk, angle, 520, 240, mate, false);
    AudioSys.kick(0.7);
  }

  // ---------- Player movement ----------

  function movePlayer(p, dt) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.stumble = Math.max(0, p.stumble - dt);
    p.lungeTimer = Math.max(0, p.lungeTimer - dt);

    var speedCap;
    var dx = p.tx - p.x, dy = p.ty - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);

    if (p === state.activePlayer && state.mode === 'play') {
      var mv = Input.moveVector();
      var sprint = Input.sprintHeld() && p.stamina > 1 && mv.active;
      speedCap = sprint ? C.SPRINT_SPEED : C.WALK_SPEED;
      if (state.ball.owner === p) speedCap *= 0.9;
      p.vx = mv.x * speedCap;
      p.vy = mv.y * speedCap;
      p.wantSprint = sprint;
      if (mv.active) {
        p.face = Math.atan2(mv.y, mv.x);
      } else if (state.ball.owner === p) {
        var aim = Input.aimPitch();
        p.face = C.angleTo(p.x, p.y, aim.x, aim.y);
      }
      if (p.lungeTimer > 0) {
        p.vx = p.lungeX * 340; p.vy = p.lungeY * 340;
      }
    } else {
      var isHome = p.team === 'home';
      var base = p.role === 'GK' ? C.GK_SPEED : C.AI_SPEED;
      var fast = p.role === 'GK' ? C.GK_SPEED + 30 : C.AI_SPRINT;
      if (isHome && p.role !== 'GK') { base *= 1.03; fast *= 1.03; }
      var sprinting = p.wantSprint && p.stamina > 1 && d > 30;
      speedCap = sprinting ? fast : base;
      if (state.ball.owner === p) speedCap *= 0.9;
      if (d > 4) {
        var arrive = Math.min(1, d / 46);
        p.vx = (dx / d) * speedCap * arrive;
        p.vy = (dy / d) * speedCap * arrive;
        p.face = Math.atan2(dy, dx);
      } else {
        p.vx = 0; p.vy = 0;
      }
      p.wantSprint = sprinting;
      if (p.lungeTimer > 0) {
        p.vx = p.lungeX * 330; p.vy = p.lungeY * 330;
      }
    }

    if (p.stumble > 0) { p.vx *= 0.25; p.vy *= 0.25; }

    if (p.wantSprint && (Math.abs(p.vx) > 4 || Math.abs(p.vy) > 4)) {
      p.stamina = Math.max(0, p.stamina - C.STAMINA_DRAIN * dt);
    } else {
      p.stamina = Math.min(C.STAMINA_MAX, p.stamina + C.STAMINA_REGEN * dt);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = C.clamp(p.x, 12, C.PITCH_W - 12);
    p.y = C.clamp(p.y, 12, C.PITCH_H - 12);
    var spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    p.runPhase += spd * dt * 0.085;
  }

  function separatePlayers() {
    for (var i = 0; i < state.players.length; i++) {
      for (var j = i + 1; j < state.players.length; j++) {
        var a = state.players[i], b = state.players[j];
        var d = C.dist(a.x, a.y, b.x, b.y);
        var min = C.PLAYER_R * 2 - 4;
        if (d > 0.01 && d < min) {
          var push = (min - d) / 2;
          var ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
        }
      }
    }
  }

  function updateActivePlayer(dt) {
    state.switchCd = Math.max(0, state.switchCd - dt);
    var b = state.ball;
    if (b.owner && b.owner.team === 'home') {
      state.activePlayer = b.owner;
      return;
    }
    if (Input.wasPressed('c') && state.switchCd <= 0) {
      var ranked = AI.rankedByDistance(state, 'home', b.x, b.y);
      var idx = ranked.indexOf(state.activePlayer);
      state.activePlayer = ranked[(idx + 1) % ranked.length];
      state.switchCd = 0.3;
      return;
    }
    if (state.switchCd > 0) return;
    var nearest = AI.nearestOfTeam(state, 'home', b.x, b.y, true);
    if (!state.activePlayer || state.activePlayer.team !== 'home') {
      state.activePlayer = nearest;
      return;
    }
    var curD = C.dist(state.activePlayer.x, state.activePlayer.y, b.x, b.y);
    var newD = C.dist(nearest.x, nearest.y, b.x, b.y);
    if (nearest !== state.activePlayer && newD < curD - 22) {
      state.activePlayer = nearest;
      state.switchCd = 0.35;
    }
  }

  function computePassTarget() {
    var b = state.ball;
    state.passTarget = null;
    if (!b.owner || b.owner.team !== 'home') return;
    var owner = b.owner;
    var aim = Input.aimPitch();
    var aimAngle = C.angleTo(owner.x, owner.y, aim.x, aim.y);
    var best = null, bestScore = -Infinity;
    state.players.forEach(function (mate) {
      if (mate.team !== 'home' || mate === owner || mate.role === 'GK') return;
      var a = C.angleTo(owner.x, owner.y, mate.x, mate.y);
      var diff = Math.abs(Math.atan2(Math.sin(a - aimAngle), Math.cos(a - aimAngle)));
      var score = Math.cos(diff) * 3 + (mate.x - owner.x) / C.PITCH_W - C.dist(owner.x, owner.y, mate.x, mate.y) / 1400;
      if (score > bestScore) { bestScore = score; best = mate; }
    });
    state.passTarget = best;
  }

  // ---------- Ball physics ----------

  function gainPossession(p) {
    var b = state.ball;
    b.owner = p;
    b.receiver = null;
    b.isShot = false;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.lastTouch = p.team;
    if (p.role === 'GK') p.gkHold = 0.9;
    if (p.team === 'home') state.activePlayer = p;
  }

  function deflectBall(p, power) {
    var b = state.ball;
    var a = C.angleTo(b.x, b.y, p.x, p.y) + Math.PI + (Math.random() - 0.5) * 1.1;
    var speed = Math.max(190, Math.sqrt(b.vx * b.vx + b.vy * b.vy) * power);
    b.vx = Math.cos(a) * speed;
    b.vy = Math.sin(a) * speed;
    b.vz = 90 + Math.random() * 90;
    b.lastTouch = p.team;
    b.isShot = false;
    b.receiver = null;
    b.gracePlayer = p;
    b.graceTimer = 0.18;
  }

  function checkGoalPosts() {
    var b = state.ball;
    var cy = C.PITCH_H / 2;
    var posts = [
      { x: 0, y: cy - C.GOAL_MOUTH / 2 }, { x: 0, y: cy + C.GOAL_MOUTH / 2 },
      { x: C.PITCH_W, y: cy - C.GOAL_MOUTH / 2 }, { x: C.PITCH_W, y: cy + C.GOAL_MOUTH / 2 }
    ];
    posts.forEach(function (post) {
      var d = C.dist(b.x, b.y, post.x, post.y);
      var min = C.POST_R + C.BALL_R;
      if (d > 0.01 && d < min) {
        var nx = (b.x - post.x) / d, ny = (b.y - post.y) / d;
        var dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.72;
        b.vy = (b.vy - 2 * dot * ny) * 0.72;
        b.x = post.x + nx * min;
        b.y = post.y + ny * min;
        b.lastTouch = b.vx > 0 ? 'away' : 'home';
        AudioSys.postClang();
        state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.3);
      }
    });
  }

  function onGoal(scoringTeam) {
    state.score[scoringTeam]++;
    state.lastScorer = scoringTeam;
    state.mode = 'goal';
    state.modeTimer = C.GOAL_PAUSE;
    state.crowdExcitement = 1;
    state.charge = 0; state.charging = false;
    spawnConfetti(scoringTeam === 'home' ? C.PITCH_W - 60 : 60, C.PITCH_H / 2, 130);
    spawnConfetti(C.PITCH_W / 2, C.PITCH_H / 2, 50);
    AudioSys.goalCheer();
    AudioSys.whistle(false);
  }

  function checkBoundaries() {
    var b = state.ball;
    var cy = C.PITCH_H / 2;
    var inMouth = Math.abs(b.y - cy) < C.GOAL_MOUTH / 2 - 2;

    if (b.x < -2 && inMouth && b.z <= 70) { onGoal('away'); return true; }
    if (b.x > C.PITCH_W + 2 && inMouth && b.z <= 70) { onGoal('home'); return true; }

    if (b.x < -6) {
      // Left goal line: home defends.
      if (b.lastTouch === 'home') setupRestart('corner', 'away', 14, b.y < cy ? 14 : C.PITCH_H - 14);
      else setupRestart('goalkick', 'home', 52, cy);
      return true;
    }
    if (b.x > C.PITCH_W + 6) {
      if (b.lastTouch === 'away') setupRestart('corner', 'home', C.PITCH_W - 14, b.y < cy ? 14 : C.PITCH_H - 14);
      else setupRestart('goalkick', 'away', C.PITCH_W - 52, cy);
      return true;
    }
    if (b.y < -6) {
      setupRestart('throwin', b.lastTouch === 'home' ? 'away' : 'home', C.clamp(b.x, 30, C.PITCH_W - 30), 16);
      return true;
    }
    if (b.y > C.PITCH_H + 6) {
      setupRestart('throwin', b.lastTouch === 'home' ? 'away' : 'home', C.clamp(b.x, 30, C.PITCH_W - 30), C.PITCH_H - 16);
      return true;
    }
    return false;
  }

  function updateBall(dt) {
    var b = state.ball;
    b.graceTimer = Math.max(0, b.graceTimer - dt);

    if (b.owner) {
      var o = b.owner;
      var holdDist = C.PLAYER_R + C.BALL_R + 2;
      b.x = o.x + Math.cos(o.face) * holdDist;
      b.y = o.y + Math.sin(o.face) * holdDist;
      b.z = 0; b.vz = 0;
      b.spin += Math.sqrt(o.vx * o.vx + o.vy * o.vy) * dt * 0.06;
      if (o.role === 'GK' && state.mode === 'play') {
        o.gkHold -= dt;
        if (o.gkHold <= 0) goalkeeperClear(o);
      }
      pushTrail();
      return;
    }

    var friction = Math.pow(C.BALL_FRICTION, dt);
    b.vx *= friction;
    b.vy *= friction;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 950 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = Math.abs(b.vz) > 90 ? -b.vz * 0.42 : 0;
      }
    }
    var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    b.spin += speed * dt * 0.045;
    pushTrail();

    if (state.mode === 'goal') {
      // Settle in the net.
      b.vx *= Math.pow(0.05, dt);
      b.vy *= Math.pow(0.05, dt);
      b.x = C.clamp(b.x, -C.GOAL_DEPTH + 8, C.PITCH_W + C.GOAL_DEPTH - 8);
      return;
    }
    if (state.mode !== 'play') return;

    checkGoalPosts();
    if (checkBoundaries()) return;

    // Player contact.
    if (b.z < 30) {
      var best = null, bestD = Infinity;
      state.players.forEach(function (p) {
        if (b.graceTimer > 0 && b.gracePlayer === p) return;
        var reach = C.PLAYER_R + C.BALL_R + (p.role === 'GK' ? 11 : 3);
        var d = C.dist(p.x, p.y, b.x, b.y);
        if (d < reach && d < bestD) { bestD = d; best = p; }
      });
      if (best) {
        if (best.role === 'GK' && b.isShot) {
          if (speed < 430) {
            gainPossession(best);
            showBanner('SAVED BY THE KEEPER!', 1.1);
          } else {
            deflectBall(best, 0.5);
            showBanner('PARRIED AWAY!', 1.1);
          }
          state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.25);
        } else if (speed > 560 && b.receiver !== best) {
          deflectBall(best, 0.45);
        } else {
          gainPossession(best);
        }
      }
    }
  }

  function pushTrail() {
    state.ballTrail.push({ x: state.ball.x, y: state.ball.y });
    if (state.ballTrail.length > 14) state.ballTrail.shift();
  }

  // ---------- Particles ----------

  function spawnConfetti(cx, cy, count) {
    var colors = ['#7df9ff', '#ff5d8f', '#ffd94d', '#9dff57', '#ffffff', '#8ab6ff'];
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 60 + Math.random() * 300;
      state.particles.push({
        x: cx, y: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 9,
        size: 5 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1.6 + Math.random() * 1.6,
        maxLife: 3.2
      });
    }
  }

  function updateParticles(dt) {
    state.particles = state.particles.filter(function (pt) {
      pt.life -= dt;
      pt.vy += 260 * dt;
      pt.vx *= Math.pow(0.4, dt);
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vr * dt;
      return pt.life > 0;
    });
  }

  // ---------- Input actions ----------

  function handlePlayInput(dt) {
    var b = state.ball;
    var homeCarrier = b.owner && b.owner.team === 'home' ? b.owner : null;

    if (Input.wasPressed(' ') || Input.wasPressed('z')) {
      if (homeCarrier && state.passTarget) doPass(homeCarrier, state.passTarget, false);
      else if (!homeCarrier && state.activePlayer) doTackle(state.activePlayer);
    }
    if (Input.wasPressed('q') && homeCarrier) {
      var fw = teamPlayer('home', 'FW', 0);
      var target = fw === homeCarrier ? state.passTarget : fw;
      if (target) doPass(homeCarrier, target, true);
    }
    if (Input.mouse.rightClicked && !homeCarrier && state.activePlayer) {
      doTackle(state.activePlayer);
    }

    var shootHeld = Input.mouse.down || !!Input.keys['x'];
    if (homeCarrier && shootHeld) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / 0.75);
    } else if (state.charging) {
      if (homeCarrier) doShoot(homeCarrier, Math.max(0.25, state.charge));
      state.charging = false;
      state.charge = 0;
    }
  }

  function executeAiAction(action) {
    if (!action || state.mode !== 'play') return;
    if (action.type === 'pass' && state.ball.owner === action.player) {
      doPass(action.player, action.target, false);
    } else if (action.type === 'shoot' && state.ball.owner === action.player) {
      doShoot(action.player, action.power);
    } else if (action.type === 'tackle') {
      doTackle(action.player);
    }
  }

  // ---------- Modes ----------

  function updatePlay(dt) {
    state.elapsed += dt;
    if (state.ball.owner) {
      if (state.ball.owner.team === 'home') state.stats.homePossession += dt;
      else state.stats.awayPossession += dt;
    }
    updateActivePlayer(dt);
    computePassTarget();
    handlePlayInput(dt);

    var awayAction = AI.awayThink(state, dt);
    var homeAction = AI.homeSupportThink(state);
    executeAiAction(awayAction);
    executeAiAction(homeAction);

    state.players.forEach(function (p) { movePlayer(p, dt); });
    separatePlayers();
    updateBall(dt);

    // Crowd follows the danger.
    var danger = 0.15;
    var bx = state.ball.x;
    if (bx < 220 || bx > C.PITCH_W - 220) danger = 0.55;
    if (state.ball.isShot) danger = 0.8;
    state.crowdExcitement += (danger - state.crowdExcitement) * Math.min(1, dt * 1.6);

    if (state.elapsed >= C.MATCH_SECONDS && state.mode === 'play') {
      state.elapsed = C.MATCH_SECONDS;
      state.mode = 'fulltime';
      state.crowdExcitement = 0.9;
      spawnConfetti(C.PITCH_W / 2, C.PITCH_H / 2, 90);
      AudioSys.whistle(true);
      AudioSys.goalCheer();
    }
  }

  function updateKickoff(dt) {
    state.players.forEach(function (p) {
      if (state.ball.owner !== p) {
        var spot = AI.formationSpot(p, state);
        // During a restart only the taker holds position; others drift home.
        if (state.modeTimer < C.KICKOFF_PAUSE - 0.05 || true) {
          p.tx = p.tx; // keep current target unless far from shape
        }
        void spot;
      }
      movePlayer(p, dt);
    });
    separatePlayers();
    updateBall(dt);
    state.modeTimer -= dt;
    if (state.modeTimer <= 0) {
      state.mode = 'play';
      showBanner('PLAY!', 0.7);
    }
  }

  function updateGoal(dt) {
    state.players.forEach(function (p) { movePlayer(p, dt); });
    updateBall(dt);
    state.modeTimer -= dt;
    state.crowdExcitement = Math.max(0.4, state.crowdExcitement - dt * 0.12);
    if (state.modeTimer <= 0) {
      if (state.elapsed >= C.MATCH_SECONDS) {
        state.mode = 'fulltime';
        AudioSys.whistle(true);
      } else {
        kickoff(state.lastScorer === 'home' ? 'away' : 'home');
      }
    }
  }

  function update(dt) {
    state.time += dt;
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    updateParticles(dt);

    state.crowdAudioCd -= dt;
    if (state.crowdAudioCd <= 0) {
      state.crowdAudioCd = 0.3;
      AudioSys.setCrowdExcitement(state.crowdExcitement);
    }

    if (Input.wasPressed('m')) AudioSys.toggleMute();

    if (state.mode === 'menu') {
      state.players.forEach(function (p) { movePlayer(p, dt); });
      if (Input.wasPressed('enter') || (Input.mouse.clicked && Input.mouseInRect(Render.BUTTONS.play.x, Render.BUTTONS.play.y, Render.BUTTONS.play.w, Render.BUTTONS.play.h))) {
        startMatch();
      }
      return;
    }
    if (state.mode === 'fulltime') {
      if (Input.wasPressed('enter') || (Input.mouse.clicked && Input.mouseInRect(Render.BUTTONS.again.x, Render.BUTTONS.again.y, Render.BUTTONS.again.w, Render.BUTTONS.again.h))) {
        startMatch();
      }
      return;
    }
    if (state.mode === 'paused') {
      if (Input.wasPressed('p') || Input.wasPressed('escape')) state.mode = state.pausedFrom || 'play';
      if (Input.wasPressed('r')) startMatch();
      return;
    }
    if (Input.wasPressed('p') || Input.wasPressed('escape')) {
      state.pausedFrom = state.mode;
      state.mode = 'paused';
      return;
    }

    if (state.mode === 'play') updatePlay(dt);
    else if (state.mode === 'kickoff') updateKickoff(dt);
    else if (state.mode === 'goal') updateGoal(dt);
  }

  // ---------- Screenshot staging (?shot=menu|play|goal|end) ----------

  function place(team, role, nth, x, y, face) {
    var p = teamPlayer(team, role, nth);
    p.x = x; p.y = y; p.tx = x; p.ty = y;
    p.face = face || 0;
    return p;
  }

  function stageShot(kind) {
    buildTeams();
    state.stats = freshStats();
    state.ball = freshBall();
    state.particles = [];

    if (kind === 'menu') {
      resetToFormation();
      state.ball.x = C.PITCH_W / 2; state.ball.y = C.PITCH_H / 2;
      state.mode = 'menu';
      state.activePlayer = teamPlayer('home', 'MF', 0);
      return;
    }

    if (kind === 'play') {
      state.score = { home: 2, away: 1 };
      state.elapsed = C.MATCH_SECONDS * (63 * 60 + 24) / (90 * 60);
      state.stats.homeShots = 7; state.stats.awayShots = 5;
      state.stats.homeOnTarget = 4; state.stats.awayOnTarget = 2;
      state.stats.homePossession = 46; state.stats.awayPossession = 38;
      state.stats.homeTackles = 6; state.stats.awayTackles = 5;
      place('home', 'GK', 0, 40, 300, 0);
      place('home', 'DF', 0, 240, 170, 0.3);
      place('home', 'DF', 1, 250, 430, -0.2);
      var mf = place('home', 'MF', 0, 640, 320, 0);
      var fw = place('home', 'FW', 0, 845, 235, 0.2);
      fw.stamina = 62;
      place('away', 'GK', 0, C.PITCH_W - 42, 285, Math.PI);
      place('away', 'DF', 0, 905, 190, Math.PI);
      place('away', 'DF', 1, 880, 415, Math.PI + 0.3);
      place('away', 'MF', 0, 700, 400, Math.PI - 0.4);
      place('away', 'FW', 0, 430, 300, Math.PI);
      state.ball.x = 715; state.ball.y = 285;
      state.ball.vx = 395; state.ball.vy = -70;
      state.ball.receiver = fw;
      state.ball.lastTouch = 'home';
      state.activePlayer = fw;
      state.mode = 'play';
      showBanner('NEON HARBOR FC ON THE BREAK!', 2.4);
      void mf;
      return;
    }

    if (kind === 'goal') {
      state.score = { home: 3, away: 1 };
      state.elapsed = C.MATCH_SECONDS * (78 * 60 + 10) / (90 * 60);
      state.stats.homeShots = 9; state.stats.awayShots = 6;
      state.stats.homeOnTarget = 6; state.stats.awayOnTarget = 3;
      state.stats.homePossession = 55; state.stats.awayPossession = 45;
      state.stats.homeTackles = 8; state.stats.awayTackles = 7;
      place('home', 'GK', 0, 40, 300, 0);
      place('home', 'DF', 0, 280, 180, 0.2);
      place('home', 'DF', 1, 300, 420, -0.2);
      place('home', 'MF', 0, 720, 350, 0);
      var scorer = place('home', 'FW', 0, 975, 265, 0);
      place('away', 'GK', 0, C.PITCH_W - 30, 335, Math.PI);
      place('away', 'DF', 0, 930, 200, Math.PI);
      place('away', 'DF', 1, 900, 430, Math.PI);
      place('away', 'MF', 0, 640, 300, Math.PI);
      place('away', 'FW', 0, 420, 320, Math.PI);
      state.ball.x = C.PITCH_W + 16; state.ball.y = C.PITCH_H / 2 - 24;
      state.ball.vx = 40; state.ball.vy = 6;
      state.ball.lastTouch = 'home';
      state.lastScorer = 'home';
      state.activePlayer = scorer;
      state.mode = 'goal';
      state.modeTimer = 2.8;
      state.crowdExcitement = 1;
      spawnConfetti(C.PITCH_W - 80, C.PITCH_H / 2, 120);
      spawnConfetti(C.PITCH_W / 2, C.PITCH_H / 2, 60);
      // Pre-age the confetti so the still frame shows it mid-air.
      state.particles.forEach(function (pt) {
        pt.x += pt.vx * 0.45;
        pt.y += pt.vy * 0.45 + 30;
      });
      return;
    }

    if (kind === 'end') {
      state.score = { home: 3, away: 1 };
      state.elapsed = C.MATCH_SECONDS;
      state.stats.homeShots = 11; state.stats.awayShots = 7;
      state.stats.homeOnTarget = 6; state.stats.awayOnTarget = 3;
      state.stats.homePossession = 58; state.stats.awayPossession = 42;
      state.stats.homeTackles = 9; state.stats.awayTackles = 8;
      resetToFormation();
      place('home', 'FW', 0, 700, 280, 0);
      place('home', 'MF', 0, 560, 340, 0);
      state.ball.x = 660; state.ball.y = 300;
      state.activePlayer = teamPlayer('home', 'MF', 0);
      state.mode = 'fulltime';
      state.crowdExcitement = 0.85;
      spawnConfetti(C.PITCH_W / 2, C.PITCH_H / 2, 70);
      state.particles.forEach(function (pt) {
        pt.x += pt.vx * 0.4;
        pt.y += pt.vy * 0.4 + 26;
      });
      return;
    }

    state.mode = 'menu';
    resetToFormation();
    state.activePlayer = teamPlayer('home', 'MF', 0);
  }

  // ---------- Boot and loop ----------

  buildTeams();
  state.stats = freshStats();
  state.ball = freshBall();
  resetToFormation();
  state.activePlayer = teamPlayer('home', 'MF', 0);
  state.mode = 'menu';

  var shotParam = null;
  try {
    shotParam = new URLSearchParams(window.location.search).get('shot');
  } catch (err) {
    shotParam = null;
  }
  if (shotParam) stageShot(shotParam);

  var lastTs = 0;
  function frame(ts) {
    var dt = lastTs ? Math.min(0.033, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    update(dt);
    Render.drawScene(ctx, state);
    Input.clearFrame();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  NHFC.Game = { state: state, startMatch: startMatch };
})();
