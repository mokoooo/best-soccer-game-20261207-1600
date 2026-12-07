// ball.js — the ball: position on the pitch, a height above the grass for shots
// and chips, velocity, spin for the visual roll, and the bounce off the boards.
// The pitch is walled like a small-sided arena except at the two goal mouths,
// so play never stops for a throw-in: the ball stays in and the game flows.

import {
  PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, BALL_RADIUS, BALL_ROLL_FRICTION,
  BALL_AIR_DRAG, BALL_GRAVITY, GOAL_MOUTH, GOAL_DEPTH, CROSSBAR_HEIGHT,
} from './config.js';

export function createBall() {
  return {
    x: PITCH_CENTER_X,
    y: PITCH_CENTER_Y,
    z: 0, // height above the grass, in pixels
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0, // rotation angle of the ball's pattern, for the rolling look
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null, // team key of the last player to touch it
    restTimer: 0, // seconds the ball has sat almost still (used by kickoff logic)
  };
}

export function resetBallToCenter(ball) {
  ball.x = PITCH_CENTER_X;
  ball.y = PITCH_CENTER_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.restTimer = 0;
}

// Strike the ball from its current spot. lift > 0 sends it rising off the grass.
export function strikeBall(ball, dirX, dirY, speed, lift) {
  const length = Math.hypot(dirX, dirY) || 1;
  ball.vx = (dirX / length) * speed;
  ball.vy = (dirY / length) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
}

// True when the ball is rolling along the boards inside a goal mouth opening.
function insideGoalMouth(y) {
  return Math.abs(y - PITCH_CENTER_Y) < GOAL_MOUTH / 2;
}

// Advance the ball one frame. Returns 'homeGoal' | 'awayGoal' | 'post' | null:
// a goal when the ball crosses a goal line inside the mouth and under the bar,
// a post when it clatters off the woodwork.
export function updateBall(ball, dt, onBounce) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's feet.
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * (owner.radius + BALL_RADIUS + 2);
    ball.y = owner.y + owner.faceY * (owner.radius + BALL_RADIUS + 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.06;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= BALL_GRAVITY * dt;
  if (ball.z <= 0) {
    if (ball.vz < -160 && onBounce) onBounce(); // a firm landing thuds
    ball.z = 0;
    ball.vz = 0;
  }

  const groundSpeed = Math.hypot(ball.vx, ball.vy);
  const drag = ball.z > 0 ? BALL_AIR_DRAG : BALL_ROLL_FRICTION;
  const slow = Math.max(0, 1 - drag * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  ball.spin += groundSpeed * dt * 0.09;

  if (groundSpeed < 12) ball.restTimer += dt;
  else ball.restTimer = 0;

  let event = null;

  // Goal mouths: the ball may cross the line only inside the opening.
  if (ball.x - BALL_RADIUS < PITCH.left) {
    if (insideGoalMouth(ball.y) && ball.z < CROSSBAR_HEIGHT) {
      if (ball.x < PITCH.left - GOAL_DEPTH) event = 'awayGoal';
    } else if (ball.x - BALL_RADIUS < PITCH.left) {
      // Off the post or the boards beside the goal.
      if (insideGoalMouth(ball.y) && ball.z >= CROSSBAR_HEIGHT) {
        // Over the bar: drop it back into play off the boards.
        ball.x = PITCH.left + BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * 0.5;
      } else {
        ball.x = PITCH.left + BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * 0.62;
        if (Math.abs(ball.y - PITCH_CENTER_Y) < GOAL_MOUTH / 2 + 12 && onBounce) event = 'post';
      }
    }
  }
  if (ball.x + BALL_RADIUS > PITCH.right) {
    if (insideGoalMouth(ball.y) && ball.z < CROSSBAR_HEIGHT) {
      if (ball.x > PITCH.right + GOAL_DEPTH) event = 'homeGoal';
    } else {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.62;
      if (Math.abs(ball.y - PITCH_CENTER_Y) < GOAL_MOUTH / 2 + 12 && onBounce) event = 'post';
    }
  }
  if (ball.y - BALL_RADIUS < PITCH.top) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_RADIUS > PITCH.bottom) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }

  return event;
}

// The ball's shadow shrinks and fades as the ball rises — the readable cue
// that a shot is in the air.
export function ballShadowScale(ball) {
  return Math.max(0.45, 1 - ball.z / 260);
}
