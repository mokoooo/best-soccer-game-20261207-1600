[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mokoooo/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mokoooo/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Harbor Lights Soccer

A complete, original five-a-side soccer game that runs offline in a desktop
browser from static files — no build step, no network request, no library.
Harbor Lights (cyan, you) take on the Ember Foxes (orange) under the lights:
a 2:00 match, first to 3 goals wins.

## Play

Serve `game/` and open it, for example:

```sh
node serve.ts
# open http://localhost:8080
```

- **Move:** WASD or arrow keys
- **Pass:** Space, or click toward a team-mate
- **Shoot:** X, or right-click (shots rise off the grass)
- **Sprint:** Shift — drains stamina; a tired player runs slower, passes
  softer and shoots weaker
- **Tackle:** C — a short lunge that can knock the ball loose
- **Switch player:** Q — control jumps to the Harbor player nearest the ball
- **Mute:** M — **Restart after full time:** R or click

## What is in the game

- A full match that can end: a 2:00 clock, first to 3, kickoffs after every
  goal, and a full-time screen with the result and a restart.
- Passing that travels (with a lead so the receiver runs onto it), pressing
  opponents, a goalkeeper who holds the line and dives at shots, and stamina
  that rewards shaping a move instead of chasing the ball.
- Feel: shots lift off the grass with a shrinking shadow, the crowd jumps and
  roars on a goal, and a GOAL! banner flashes the score.
- A marked pitch — touchlines, centre circle, penalty areas, six-yard boxes,
  penalty spots and arcs, corner arcs — two goals with nets, readable kits
  with shirt numbers, and a scoreboard with the clock.
- All art is drawn in code and all sounds are synthesized with WebAudio;
  there are no image or audio files.

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — every tunable number: pitch, teams, stamina, ball
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — procedural WebAudio sounds (kick, whistle, crowd)
- `game/src/ball.js` — ball physics: roll, bounce, height, goals, posts
- `game/src/teams.js` — the two clubs, formations, stamina, movement
- `game/src/ai.js` — team-mate support, opponent pressing, keeper, carrier
- `game/src/physics.js` — trapping, passing, shooting, tackling
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, screens
- `game/src/main.js` — game loop and match state machine
- `main.ts` — the make.fun hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

The four images in `screenshots/` are real renders of this game's own code
in a browser, staged with `?scene=kickoff|play|goal|fulltime`.

## License

MIT — see `LICENSE`.
