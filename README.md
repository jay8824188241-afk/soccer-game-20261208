# Neon Harbor FC

A 5v5 arcade soccer game played under harbour floodlights. You control
Neon Harbor FC (cyan) against Coral City (pink) in a two-minute match
(the clock runs 0:00 to 90:00). Shape moves with passes and through
balls, press and tackle without the ball, manage stamina, and beat the
keeper before full time.

## Play

Serve the `game/` folder with any static file server and open
`index.html` in a desktop browser. The game runs fully offline: every
script and style it loads is a file under `game/`, and all sound is
synthesised with WebAudio (no audio files).

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player (gold ring) |
| Mouse | Aim passes and shots |
| SPACE / Z | Pass to the teammate your mouse aims at; tackle/press without the ball |
| Q | Through ball into space ahead of the forward |
| Hold mouse button or X, release | Charge and strike a shot (aim for the corners) |
| SHIFT | Sprint (drains stamina; the bar above your player and in the HUD) |
| C | Switch controlled player |
| P / ESC | Pause |
| M | Mute |
| ENTER | Kick off / rematch |

Control switches automatically to the teammate nearest the ball, and
the ball carrier is always under your control. Teammates make support
runs and offer passing lanes; Coral City press in pairs, track back
into a compact block, and their goalkeeper steps out, catches, parries
and clears. Throw-ins, corners and goal kicks restart play after the
ball leaves the pitch; shots can rise over defenders, hit the post,
or be saved. The scoreboard tracks the score, match clock, stamina,
shots and possession, and the full-time screen shows shots, shots on
target, possession and tackles won.

## Layout

- `game/index.html` — page shell; loads the scripts below in order
- `game/config.js` — pitch geometry, colours, formations, tuning
- `game/audio.js` — WebAudio crowd bed, kicks, whistles, goal horn
- `game/input.js` — keyboard and mouse state, aim mapping
- `game/ai.js` — pressing, support runs, goalkeeping, pass choices
- `game/render.js` — pitch, crowd, players, ball, HUD and overlays
- `game/game.js` — match state machine, physics, kicks, restarts
- `game/style.css` — page layout around the canvas
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`
- `screenshots/` — renders of the game (match play, menu, a goal,
  full time)

Screenshot staging: `index.html?shot=play`, `?shot=menu`, `?shot=goal`
and `?shot=end` set the opening state the screenshots were taken from;
the game then plays normally from there.

## License

MIT — see `LICENSE`.
