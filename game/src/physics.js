// physics.js — the contact between boots and ball: trapping a loose ball,
// passing to a team-mate, shooting at goal, and tackling. A pass is aimed
// with a lead so the receiver runs onto it; a shot rises off the grass and
// is weaker when the shooter is exhausted, so shaping the move matters more
// than chasing the ball and blasting it.

import {
  PITCH, PITCH_CENTER_Y, TRAP_RADIUS, TRAP_BALL_MAX_SPEED, TACKLE_RANGE,
  TACKLE_COOLDOWN, PASS_SPEED, SHOT_SPEED, SHOT_LIFT, STAMINA_MAX,
  BALL_RADIUS, DRIBBLE_SPEED,
} from './config.js';
import { strikeBall } from './ball.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Let players trap a loose ball that rolls slowly past them. The closest
// eligible player on either side wins it; a fast ball can only be blocked,
// not trapped, so a hard shot stays dangerous.
export function tryTrapBall(ball, players) {
  if (ball.owner || ball.z > 30) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > TRAP_BALL_MAX_SPEED) return null;
  let best = null;
  let bestDist = TRAP_RADIUS;
  for (const player of players) {
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team;
    best.faceX = ball.vx !== 0 || ball.vy !== 0
      ? ball.vx / (Math.hypot(ball.vx, ball.vy) || 1) : best.faceX;
    best.faceY = ball.vy !== 0
      ? ball.vy / (Math.hypot(ball.vx, ball.vy) || 1) : best.faceY;
  }
  return best;
}

// Pass to a team-mate, leading them so the ball arrives where they will be.
// Returns the target, or null when there is nobody sensible to pass to.
export function doPass(carrier, target, ball, sound) {
  if (!target) return null;
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const tired = carrier.stamina < 30;
  const speed = PASS_SPEED * (tired ? 0.85 : 1);
  strikeBall(ball, dx, dy, speed, 0);
  ball.lastTouch = carrier.team;
  carrier.kickFlash = 0.18;
  carrier.faceX = dx / (Math.hypot(dx, dy) || 1);
  carrier.faceY = dy / (Math.hypot(dx, dy) || 1);
  if (sound) sound.pass();
  return target;
}

// Shoot at the goal the carrier's team attacks. Aim is the goal centre
// nudged by the shooter's movement direction, so a run across the goal
// bends the shot toward the far post; lift sends the ball rising.
export function doShoot(carrier, ball, sound) {
  const goalX = carrier.team === 'home' ? PITCH.right : PITCH.left;
  const aimY = PITCH_CENTER_Y + carrier.faceY * 46 - carrier.faceX * 0;
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  const tired = carrier.stamina < 30;
  const power = (carrier.stamina / STAMINA_MAX) * 0.35 + 0.65;
  const speed = SHOT_SPEED * power * (tired ? 0.9 : 1);
  strikeBall(ball, dx, dy, speed, SHOT_LIFT * power);
  ball.lastTouch = carrier.team;
  carrier.kickFlash = 0.22;
  carrier.faceX = dx / (Math.hypot(dx, dy) || 1);
  carrier.faceY = dy / (Math.hypot(dx, dy) || 1);
  if (sound) sound.kick(true);
  return true;
}

// A tackle lunge: if you are close to the carrier and your cooldown is clear,
// knock the ball loose in front of them. It costs a little stamina and a
// short recovery, so spamming it leaves you behind the play.
export function tryTackle(tackler, ball, sound) {
  if (tackler.tackleCooldown > 0) return false;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team) return false;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > TACKLE_RANGE) return false;
  tackler.tackleCooldown = TACKLE_COOLDOWN;
  tackler.stamina = Math.max(0, tackler.stamina - 8);
  tackler.kickFlash = 0.15;
  const dx = carrier.x - tackler.x;
  const dy = carrier.y - tackler.y;
  const len = Math.hypot(dx, dy) || 1;
  // The ball pops loose ahead of the carrier, slightly toward the tackler.
  ball.owner = null;
  ball.x = carrier.x + (dx / len) * 24;
  ball.y = carrier.y + (dy / len) * 24;
  ball.vx = (dx / len) * 260 + carrier.vx * 0.4;
  ball.vy = (dy / len) * 260 + carrier.vy * 0.4;
  ball.vz = 0;
  if (sound) sound.kick(false);
  return true;
}

// A soft push so players never stand inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Move the dribble carrier with their input/AI velocity, keeping the ball
// glued to their feet. Returns nothing; the ball follows in updateBall.
export function dribbleCarrier(carrier, moveX, moveY, speed, dt) {
  carrier.vx = moveX * speed;
  carrier.vy = moveY * speed;
  carrier.x += carrier.vx * dt;
  carrier.y += carrier.vy * dt;
  if (moveX !== 0 || moveY !== 0) {
    const len = Math.hypot(moveX, moveY);
    carrier.faceX = moveX / len;
    carrier.faceY = moveY / len;
  }
}

export { DRIBBLE_SPEED };
