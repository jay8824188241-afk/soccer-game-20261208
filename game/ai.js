// Neon Harbor FC — team AI: pressing, support runs, goalkeeping, decisions.
// The AI only sets movement targets and returns kick decisions; game.js
// executes movement, kicks and collisions.
(function () {
  'use strict';
  var NHFC = window.NHFC = window.NHFC || {};
  var C = NHFC.Config;

  function goalCentreX(team) {
    // Home attacks the right goal; away attacks the left goal.
    return team === 'home' ? C.PITCH_W : 0;
  }

  function ownGoalX(team) {
    return team === 'home' ? 0 : C.PITCH_W;
  }

  // Formation spot shifted with the ball so the team moves as a block.
  function formationSpot(p, state) {
    var ballPull = (state.ball.x / C.PITCH_W - 0.5) * 190;
    var dir = p.team === 'home' ? 1 : -1;
    var attacking = state.ball.owner && state.ball.owner.team === p.team;
    var push = attacking ? 46 * dir : 0;
    var sx = p.homeX + ballPull * 0.55 + push;
    var sy = p.homeY + (state.ball.y - C.PITCH_H / 2) * 0.18;
    return {
      x: C.clamp(sx, 24, C.PITCH_W - 24),
      y: C.clamp(sy, 26, C.PITCH_H - 26)
    };
  }

  function nearestOfTeam(state, team, x, y, excludeGk) {
    var best = null, bestD = Infinity;
    state.players.forEach(function (p) {
      if (p.team !== team) return;
      if (excludeGk && p.role === 'GK') return;
      var d = C.dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function rankedByDistance(state, team, x, y) {
    return state.players
      .filter(function (p) { return p.team === team && p.role !== 'GK'; })
      .sort(function (a, b) {
        return C.dist(a.x, a.y, x, y) - C.dist(b.x, b.y, x, y);
      });
  }

  function predictedBall(state, seconds) {
    return {
      x: state.ball.x + state.ball.vx * seconds,
      y: state.ball.y + state.ball.vy * seconds
    };
  }

  function setTarget(p, x, y, sprint) {
    p.tx = C.clamp(x, 10, C.PITCH_W - 10);
    p.ty = C.clamp(y, 10, C.PITCH_H - 10);
    p.wantSprint = !!sprint;
  }

  // Goalkeepers: track the ball along the goal mouth, step out when the
  // ball is close and loose, and clear long when they collect it.
  function goalkeeperThink(gk, state) {
    var ball = state.ball;
    var lineX = gk.team === 'home' ? 26 : C.PITCH_W - 26;
    var mouthY = C.PITCH_H / 2;
    var trackY = mouthY + (ball.y - mouthY) * 0.62;
    var distToBall = C.dist(gk.x, gk.y, ball.x, ball.y);
    var ballNearGoal = gk.team === 'home' ? ball.x < 210 : ball.x > C.PITCH_W - 210;

    if (ball.owner === gk) {
      setTarget(gk, lineX, mouthY, false);
      return { type: 'gkClear', player: gk };
    }
    if (!ball.owner && ballNearGoal && distToBall < 150) {
      var pred = predictedBall(state, 0.25);
      setTarget(gk, pred.x, pred.y, true);
      return null;
    }
    var stepOut = ballNearGoal ? (gk.team === 'home' ? 16 : -16) : 0;
    setTarget(gk, lineX + stepOut, C.clamp(trackY, mouthY - C.GOAL_MOUTH / 2 + 12, mouthY + C.GOAL_MOUTH / 2 - 12), distToBall < 260);
    return null;
  }

  // Is a passing lane to `mate` reasonably open?
  function laneOpen(state, from, mate) {
    var blocked = false;
    state.players.forEach(function (p) {
      if (p.team === from.team || p.role === 'GK') return;
      var d = pointSegmentDistance(p.x, p.y, from.x, from.y, mate.x, mate.y);
      if (d < 26) blocked = true;
    });
    return !blocked;
  }

  function pointSegmentDistance(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy || 1;
    var t = C.clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
    return C.dist(px, py, ax + dx * t, ay + dy * t);
  }

  function bestPassOption(state, carrier) {
    var goalX = goalCentreX(carrier.team);
    var best = null, bestScore = -Infinity;
    state.players.forEach(function (mate) {
      if (mate.team !== carrier.team || mate === carrier || mate.role === 'GK') return;
      var forwardGain = carrier.team === 'home' ? mate.x - carrier.x : carrier.x - mate.x;
      var openness = 0;
      var nearestOpp = nearestOfTeam(state, carrier.team === 'home' ? 'away' : 'home', mate.x, mate.y, true);
      if (nearestOpp) openness = C.clamp(C.dist(mate.x, mate.y, nearestOpp.x, nearestOpp.y), 0, 160);
      var score = forwardGain * 0.9 + openness * 0.7 - C.dist(carrier.x, carrier.y, mate.x, mate.y) * 0.22;
      if (!laneOpen(state, carrier, mate)) score -= 90;
      if (score > bestScore) { bestScore = score; best = mate; }
    });
    void goalX;
    return best;
  }

  // Away (computer) team brain. Returns a kick action for game.js to run.
  function awayThink(state, dt) {
    var ball = state.ball;
    var action = null;
    var away = state.players.filter(function (p) { return p.team === 'away'; });
    var gk = away.filter(function (p) { return p.role === 'GK'; })[0];
    var gkAction = goalkeeperThink(gk, state);
    if (gkAction) action = gkAction;

    var ranked = rankedByDistance(state, 'away', ball.x, ball.y);
    var carrier = ball.owner && ball.owner.team === 'away' ? ball.owner : null;

    away.forEach(function (p) {
      if (p.role === 'GK') return;
      p.thinkCd -= dt;

      if (carrier === p) {
        // Dribble toward the home goal, veering away from the nearest presser.
        var goalY = C.PITCH_H / 2 + (p.y < C.PITCH_H / 2 ? 26 : -26);
        var tx = 30, ty = goalY;
        var presser = nearestOfTeam(state, 'home', p.x, p.y, true);
        if (presser && C.dist(p.x, p.y, presser.x, presser.y) < 120) {
          ty += (p.y < presser.y ? -70 : 70);
        }
        setTarget(p, tx, C.clamp(ty, 40, C.PITCH_H - 40), true);

        if (p.thinkCd <= 0) {
          p.thinkCd = 0.35 + Math.random() * 0.3;
          var distGoal = C.dist(p.x, p.y, 0, C.PITCH_H / 2);
          var pressed = presser && C.dist(p.x, p.y, presser.x, presser.y) < 74;
          if (distGoal < 340 && Math.abs(p.y - C.PITCH_H / 2) < 230) {
            action = { type: 'shoot', player: p, power: 0.55 + Math.random() * 0.4 };
          } else if (pressed || (distGoal > 420 && Math.random() < 0.4)) {
            var mate = bestPassOption(state, p);
            if (mate) action = { type: 'pass', player: p, target: mate };
          }
        }
        return;
      }

      if (carrier) {
        // Support: forwards run beyond the ball, midfielders offer angles.
        if (p.role === 'FW') {
          setTarget(p, Math.max(60, ball.x - 210), C.PITCH_H / 2 + (p.homeY < C.PITCH_H / 2 ? -80 : 80), true);
        } else if (p.role === 'MF') {
          setTarget(p, ball.x - 60, ball.y + (p.y < ball.y ? -110 : 110), false);
        } else {
          var spotA = formationSpot(p, state);
          setTarget(p, spotA.x - 40, spotA.y, false);
        }
        return;
      }

      if (ball.owner && ball.owner.team === 'home') {
        // Pressing: closest chases the carrier, second contains goal-side,
        // the rest drop into a compact block.
        if (ranked[0] === p) {
          var pred = predictedBall(state, 0.18);
          setTarget(p, pred.x, pred.y, true);
          if (C.dist(p.x, p.y, ball.x, ball.y) < C.TACKLE_RANGE + 6 && p.tackleCd <= 0) {
            action = { type: 'tackle', player: p };
          }
        } else if (ranked[1] === p) {
          setTarget(p, (ball.x + C.PITCH_W) / 2 + 60, (ball.y + C.PITCH_H / 2) / 2, true);
        } else {
          var spotD = formationSpot(p, state);
          setTarget(p, spotD.x + 70, spotD.y, false);
        }
        return;
      }

      // Loose ball: nearest chases, everyone else reshapes.
      if (ranked[0] === p) {
        var predB = predictedBall(state, 0.3);
        setTarget(p, predB.x, predB.y, true);
      } else {
        var spotL = formationSpot(p, state);
        setTarget(p, spotL.x, spotL.y, false);
      }
    });

    return action;
  }

  // Home teammates (everyone except the player-controlled athlete) make
  // support runs, offer passing lanes and press in a light block.
  function homeSupportThink(state) {
    var ball = state.ball;
    var gk = state.players.filter(function (p) { return p.team === 'home' && p.role === 'GK'; })[0];
    var action = goalkeeperThink(gk, state);
    var ranked = rankedByDistance(state, 'home', ball.x, ball.y);

    state.players.forEach(function (p) {
      if (p.team !== 'home' || p.role === 'GK' || p === state.activePlayer) return;
      if (ball.owner === p) return; // game.js hands control to the carrier

      if (ball.receiver === p) {
        var pred = predictedBall(state, 0.3);
        setTarget(p, pred.x, pred.y, true);
        return;
      }

      if (ball.owner && ball.owner.team === 'home') {
        if (p.role === 'FW') {
          // Run in behind: stay on the shoulder, level with the ball.
          setTarget(p, Math.min(C.PITCH_W - 70, ball.x + 190), C.PITCH_H / 2 + (p.y < C.PITCH_H / 2 ? -64 : 64), true);
        } else if (p.role === 'MF') {
          setTarget(p, ball.x + 40, ball.y + (p.y < ball.y ? -120 : 120), false);
        } else {
          var spotH = formationSpot(p, state);
          setTarget(p, spotH.x, spotH.y, false);
        }
        return;
      }

      if (ball.owner && ball.owner.team === 'away') {
        if (ranked[0] === p || ranked[1] === p) {
          // Second presser only; the controlled player leads the press.
          setTarget(p, (ball.x + 0) / 2 + 40, (ball.y + C.PITCH_H / 2) / 2, true);
        } else {
          var spotM = formationSpot(p, state);
          setTarget(p, spotM.x - 30, spotM.y, false);
        }
        return;
      }

      if (ranked[0] === p && p !== state.activePlayer) {
        var predC = predictedBall(state, 0.3);
        setTarget(p, predC.x, predC.y, true);
      } else {
        var spotR = formationSpot(p, state);
        setTarget(p, spotR.x, spotR.y, false);
      }
    });

    return action;
  }

  NHFC.AI = {
    goalCentreX: goalCentreX,
    ownGoalX: ownGoalX,
    formationSpot: formationSpot,
    nearestOfTeam: nearestOfTeam,
    rankedByDistance: rankedByDistance,
    predictedBall: predictedBall,
    bestPassOption: bestPassOption,
    laneOpen: laneOpen,
    goalkeeperThink: goalkeeperThink,
    awayThink: awayThink,
    homeSupportThink: homeSupportThink
  };
})();
