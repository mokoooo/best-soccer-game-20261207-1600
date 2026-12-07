// main.js — Harbor Lights Soccer: the game loop and the match state machine.
// States: title → play → goal (celebration freeze) → play … → fulltime.
// The player drives one Harbor Lights outfielder (yellow ring); the rest of
// both teams are AI. A `?scene=` URL parameter stages a fixed moment for
// screenshots — kickoff, play, goal or fulltime — rendered by the same code
// that plays the game.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  MATCH_SECONDS, WINNING_GOALS, DRIBBLE_SPEED,
} from './config.js';
import { createInput, readMoveVector, isSprinting, passPressed, shootPressed, tacklePressed, switchPressed, startPressed, restartPressed, mutePressed, endFrameInput } from './input.js';
import { createSoundBank } from './audio.js';
import { createBall, resetBallToCenter, updateBall } from './ball.js';
import { createTeam, placeTeamForKickoff, allPlayers, currentSpeed, drainStamina, clampPlayerToPitch } from './teams.js';
import { updateOutfieldAI, updateGoalkeeperAI, updateCarrierAI, choosePassTarget } from './ai.js';
import { tryTrapBall, doPass, doShoot, tryTackle, separatePlayers, dribbleCarrier } from './physics.js';
import {
  createCrowd, drawCrowd, drawPitch, drawGoals, drawPlayers, drawBall,
  drawScoreboard, drawGoalBanner, drawTitleScreen, drawFullTimeScreen, drawControlsHint,
} from './render.js';

// A tiny seeded random source so the crowd and the staged screenshot scenes
// are the same every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const input = createInput(canvas);
const sound = createSoundBank();
const crowd = createCrowd(mulberry32(20261207));

const homeTeam = createTeam('home');
const awayTeam = createTeam('away');
const ball = createBall();

const match = {
  phase: 'title', // title | play | goal | fulltime
  homeScore: 0,
  awayScore: 0,
  secondsLeft: MATCH_SECONDS,
  goalTimer: 0,
  goalScorer: null, // 'home' | 'away'
  kickoffTeam: 'home',
  controlled: null, // the Harbor Lights player you drive
  time: 0,
  crowdExcitement: 0,
  passReceiver: null, // team-mate a pass is travelling to
  sceneFreeze: false, // staged screenshot scenes hold their moment still
};

function setControlled(player) {
  if (match.controlled) match.controlled.controlled = false;
  match.controlled = player;
  if (player) player.controlled = true;
}

function kickoff(teamKey) {
  placeTeamForKickoff(homeTeam, teamKey);
  placeTeamForKickoff(awayTeam, teamKey);
  resetBallToCenter(ball);
  match.kickoffTeam = teamKey;
  match.passReceiver = null;
  const kickoffSide = teamKey === 'home' ? homeTeam : awayTeam;
  const forward = kickoffSide.players.find((p) => p.role === 'forward');
  ball.owner = forward;
  if (teamKey === 'home') setControlled(forward);
  else setControlled(homeTeam.players.find((p) => p.role === 'midfielder'));
}

function startMatch() {
  match.homeScore = 0;
  match.awayScore = 0;
  match.secondsLeft = MATCH_SECONDS;
  match.goalScorer = null;
  kickoff('home');
  match.phase = 'play';
  sound.unlock();
  sound.whistle(1);
}

function endMatch() {
  match.phase = 'fulltime';
  sound.whistle(3);
}

// The nearest Harbor Lights outfielder to the ball becomes yours when the
// ball changes hands, so you are always shaping the play, never stranded.
function autoSwitchToBall() {
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'goalkeeper') {
    setControlled(ball.owner);
    return;
  }
  if (!ball.owner) {
    let best = null;
    let bestDist = Infinity;
    for (const player of homeTeam.players) {
      if (player.role === 'goalkeeper') continue;
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best && best !== match.controlled) setControlled(best);
  }
}

function handleGoal(event) {
  const scoringTeam = event === 'homeGoal' ? 'home' : 'away';
  if (scoringTeam === 'home') match.homeScore += 1;
  else match.awayScore += 1;
  match.goalScorer = scoringTeam;
  match.phase = 'goal';
  match.goalTimer = 2.6;
  match.crowdExcitement = 1;
  if (scoringTeam === 'home') sound.goalCheer();
  else sound.concededGroan();
  sound.whistle(1);
}

function updatePlay(dt) {
  match.secondsLeft -= dt;
  if (match.secondsLeft <= 0) {
    match.secondsLeft = 0;
    endMatch();
    return;
  }

  const controlled = match.controlled;

  // --- Your input drives the controlled player. ---
  if (controlled && controlled.team === 'home') {
    const move = readMoveVector(input);
    const sprinting = isSprinting(input) && (move.x !== 0 || move.y !== 0);
    drainStamina(controlled, sprinting, dt);
    const speed = ball.owner === controlled
      ? Math.min(currentSpeed(controlled, sprinting), DRIBBLE_SPEED + (sprinting ? 40 : 0))
      : currentSpeed(controlled, sprinting);
    controlled.sprinting = sprinting;

    if (ball.owner === controlled) {
      dribbleCarrier(controlled, move.x, move.y, speed, dt);
      if (passPressed(input)) {
        // Space passes to the best team-mate; a mouse click passes toward
        // the cursor, to the team-mate nearest that direction.
        let target = null;
        if (input.mouseDownEdge) {
          const dx = input.mouseX - controlled.x;
          const dy = input.mouseY - controlled.y;
          const len = Math.hypot(dx, dy) || 1;
          let bestScore = -Infinity;
          for (const mate of homeTeam.players) {
            if (mate === controlled) continue;
            const mx = mate.x - controlled.x;
            const my = mate.y - controlled.y;
            const md = Math.hypot(mx, my) || 1;
            const score = ((dx * mx + dy * my) / (len * md)) * 2 - md / 600;
            if (score > bestScore) {
              bestScore = score;
              target = mate;
            }
          }
        } else {
          target = choosePassTarget(controlled, homeTeam.players, awayTeam.players);
        }
        if (target) {
          match.passReceiver = target;
          doPass(controlled, target, ball, sound);
          setControlled(target);
        }
      } else if (shootPressed(input)) {
        doShoot(controlled, ball, sound);
      } else if (tacklePressed(input)) {
        tryTackle(controlled, ball, sound);
      }
    } else {
      // Off the ball: run to it, or tackle the carrier when close.
      if (move.x !== 0 || move.y !== 0) {
        controlled.x += move.x * speed * dt;
        controlled.y += move.y * speed * dt;
        controlled.vx = move.x * speed;
        controlled.vy = move.y * speed;
        const len = Math.hypot(move.x, move.y);
        controlled.faceX = move.x / len;
        controlled.faceY = move.y / len;
      } else {
        controlled.vx = 0;
        controlled.vy = 0;
      }
      if (tacklePressed(input)) tryTackle(controlled, ball, sound);
    }
    if (switchPressed(input)) autoSwitchToBall();
    clampPlayerToPitch(controlled);
  }

  // --- The AI drives everyone else. ---
  const context = { ball, homeTeam, awayTeam };
  for (const player of allPlayers(homeTeam, awayTeam)) {
    if (player === controlled) continue;
    if (ball.owner === player) {
      updateCarrierAI(player, context, dt,
        (carrier, target) => { match.passReceiver = target; doPass(carrier, target, ball, sound); },
        (carrier) => doShoot(carrier, ball, sound));
      continue;
    }
    if (player.role === 'goalkeeper') updateGoalkeeperAI(player, context, dt);
    else updateOutfieldAI(player, context, dt);
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
    if (player.kickFlash > 0) player.kickFlash -= dt;
  }

  // --- The ball. ---
  const event = updateBall(ball, dt, () => sound.bounce());
  if (event === 'homeGoal' || event === 'awayGoal') {
    handleGoal(event);
    if (match.homeScore >= WINNING_GOALS || match.awayScore >= WINNING_GOALS) {
      // The celebration still plays; full time follows from the goal phase.
      match.goalTimer = Math.max(match.goalTimer, 2.2);
    }
    return;
  }
  if (!ball.owner) {
    const trapper = tryTrapBall(ball, allPlayers(homeTeam, awayTeam));
    if (trapper) {
      if (trapper.team === 'home' && trapper.role !== 'goalkeeper') setControlled(trapper);
      match.passReceiver = null;
    }
  }

  separatePlayers(allPlayers(homeTeam, awayTeam));
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.35);
}

function update(dt) {
  // A staged screenshot scene holds its moment: no clock, no AI, no ball.
  if (match.sceneFreeze) return;
  match.time += dt;
  if (mutePressed(input)) {
    const muted = sound.toggleMute();
    document.getElementById('status').textContent = muted ? 'Sound muted' : 'Sound on';
  }

  if (match.phase === 'title') {
    sound.unlock();
    if (startPressed(input)) {
      sound.click();
      startMatch();
    }
    return;
  }
  if (match.phase === 'fulltime') {
    if (restartPressed(input)) {
      sound.click();
      startMatch();
    }
    return;
  }
  if (match.phase === 'goal') {
    match.goalTimer -= dt;
    match.crowdExcitement = Math.max(0.55, match.crowdExcitement - dt * 0.12);
    if (match.goalTimer <= 0) {
      if (match.homeScore >= WINNING_GOALS || match.awayScore >= WINNING_GOALS || match.secondsLeft <= 0) {
        endMatch();
      } else {
        kickoff(match.goalScorer === 'home' ? 'away' : 'home');
        match.phase = 'play';
      }
    }
    return;
  }
  updatePlay(dt);
}

function render() {
  drawPitch(ctx);
  drawGoals(ctx, match.time);
  drawCrowd(ctx, crowd, match.crowdExcitement, match.time);

  // A faint dotted line shows where a pass is travelling, so a pass reads.
  if (match.passReceiver && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,225,77,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - ball.z);
    ctx.lineTo(match.passReceiver.x, match.passReceiver.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawPlayers(ctx, allPlayers(homeTeam, awayTeam), match.time);
  drawBall(ctx, ball);

  const phase = match.phase === 'goal' ? 'goal' : match.phase === 'fulltime' ? 'fulltime' : match.phase === 'title' ? 'title' : 'play';
  drawScoreboard(ctx, match.homeScore, match.awayScore, match.secondsLeft, phase);

  if (match.phase === 'title') drawTitleScreen(ctx, match.time);
  if (match.phase === 'goal') {
    const scorerName = match.goalScorer === 'home' ? 'HARBOR LIGHTS' : 'EMBER FOXES';
    drawGoalBanner(ctx, scorerName, match.homeScore, match.awayScore, match.time);
  }
  if (match.phase === 'fulltime') drawFullTimeScreen(ctx, match.homeScore, match.awayScore, match.time);
  if (match.phase === 'play') drawControlsHint(ctx);
}

// --- Staged scenes for screenshots (?scene=kickoff|play|goal|fulltime) ---
// These use the same state machine and renderer as live play, with fixed
// positions, so a screenshot is a real render of the game's own code.
function stageScene(scene) {
  startMatch();
  if (scene === 'kickoff') {
    // Hold the pristine kickoff: 2:00 on the clock, ball at the centre spot.
    match.sceneFreeze = true;
    return;
  }
  if (scene === 'play') {
    match.secondsLeft = 72;
    match.homeScore = 1;
    match.awayScore = 0;
    // A pass frozen mid-flight across midfield: Harbor's midfielder to the
    // forward, with an Ember defender closing in.
    const passer = homeTeam.players.find((p) => p.role === 'midfielder');
    const forward = homeTeam.players.find((p) => p.role === 'forward');
    const defender = awayTeam.players.find((p) => p.role === 'defender');
    const presser = awayTeam.players.find((p) => p.role === 'midfielder');
    passer.x = 500;
    passer.y = 420;
    forward.x = 860;
    forward.y = 260;
    defender.x = 750;
    defender.y = 320;
    presser.x = 570;
    presser.y = 440;
    ball.owner = null;
    ball.x = 700;
    ball.y = 330;
    ball.z = 0;
    ball.vx = 640;
    ball.vy = -295;
    match.passReceiver = forward;
    setControlled(forward);
    match.phase = 'play';
    match.sceneFreeze = true;
    return;
  }
  if (scene === 'goal') {
    match.secondsLeft = 38;
    match.homeScore = 2;
    match.awayScore = 1;
    match.goalScorer = 'home';
    match.phase = 'goal';
    match.goalTimer = 30; // staged scenes hold the celebration for the camera
    match.crowdExcitement = 1;
    // Ball in the back of the net, scorer wheeling away.
    const scorer = homeTeam.players.find((p) => p.role === 'forward');
    scorer.x = 1060;
    scorer.y = 300;
    ball.owner = null;
    ball.x = PITCH.right + 12;
    ball.y = PITCH_CENTER_Y + 10;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  if (scene === 'fulltime') {
    match.secondsLeft = 0;
    match.homeScore = 3;
    match.awayScore = 2;
    match.phase = 'fulltime';
    return;
  }
}

function applySceneParam() {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene') || params.get('shot');
  const alias = { start: 'kickoff', play: 'play', goal: 'goal', end: 'fulltime' };
  const name = scene ? (alias[scene] || scene) : null;
  if (name && ['kickoff', 'play', 'goal', 'fulltime'].includes(name)) {
    stageScene(name);
  }
}

// The title screen shows the pitch behind it; set up a kickoff so it reads
// as a game even before the first whistle.
kickoff('home');
match.phase = 'title';
applySceneParam();

// Pause the clock while the tab is hidden, so a screenshot never catches
// a match that ran away on its own.
let lastTimestamp = performance.now();
let paused = false;
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  lastTimestamp = performance.now();
});

function frame(timestamp) {
  const dt = paused ? 0 : Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (dt > 0) update(dt);
  render();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
