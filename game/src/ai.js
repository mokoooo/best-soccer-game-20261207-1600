// ai.js — the brains for everyone you are not driving: teammates who spread
// out, offer for a pass and track back; opponents who press the carrier,
// mark your runners and shoot when they smell a chance; and keepers who
// hold their line and dive at shots. The AI never reads the player's input,
// only the ball and the positions on the pitch.

import {
  PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, GOAL_MOUTH,
  PLAYER_SPEED, PLAYER_SPRINT_SPEED,
} from './config.js';
import { currentSpeed, movePlayerToward, clampPlayerToPitch } from './teams.js';

function distanceTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The goal a team attacks: its centre spot on the far touchline.
export function attackGoalCenter(team) {
  const x = team.attackDirection === 1 ? PITCH.right : PITCH.left;
  return { x, y: PITCH_CENTER_Y };
}

export function ownGoalCenter(team) {
  const x = team.attackDirection === 1 ? PITCH.left : PITCH.right;
  return { x, y: PITCH_CENTER_Y };
}

// Pick the best team-mate to pass to from `fromPlayer`: prefer a team-mate
// upfield in the direction the passer is facing, penalise crowded lanes.
export function choosePassTarget(fromPlayer, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === fromPlayer) continue;
    const dx = mate.x - fromPlayer.x;
    const dy = mate.y - fromPlayer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    // Upfield progress in the direction we attack is worth a lot.
    const attack = fromPlayer.team === 'home' ? 1 : -1;
    const progress = (dx * attack) / dist;
    // Openness: how far is the nearest opponent from the receiver?
    let nearestOpponent = Infinity;
    for (const opp of opponents) {
      nearestOpponent = Math.min(nearestOpponent, distanceTo(mate.x, mate.y, opp.x, opp.y));
    }
    const openness = Math.min(1, nearestOpponent / 140);
    const score = progress * 1.6 + openness * 1.2 - dist / 620;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Should the carrier shoot? Close in, roughly in front of the goal, and
// with a lane that is not fully blocked.
export function shouldShoot(carrier, team, opponents) {
  const goal = attackGoalCenter(team);
  const dist = distanceTo(carrier.x, carrier.y, goal.x, goal.y);
  if (dist > 300) return false;
  const angle = Math.abs(Math.atan2(carrier.y - goal.y, carrier.x - goal.x) -
    Math.atan2(carrier.y - PITCH_CENTER_Y, carrier.x - goal.x));
  if (angle > 0.85) return false;
  // Count opponents standing between carrier and goal.
  let blockers = 0;
  for (const opp of opponents) {
    const between = (opp.x - carrier.x) * (goal.x - carrier.x) + (opp.y - carrier.y) * (goal.y - carrier.y);
    if (between > 0 && distanceTo(opp.x, opp.y, carrier.x, carrier.y) < dist) blockers++;
  }
  return blockers <= 1 || dist < 150;
}

// A support spot for a team-mate when their side has the ball: push upfield
// into the space beside the carrier, never crowding them.
export function supportPosition(player, carrier, team) {
  const attack = team.attackDirection;
  const laneOffset = (player.index % 2 === 0 ? -1 : 1) * 130;
  const ahead = carrier.x + attack * 150;
  const x = Math.max(PITCH.left + 40, Math.min(PITCH.right - 40, ahead + (player.index - 2) * 55));
  const y = Math.max(PITCH.top + 30, Math.min(PITCH.bottom - 30, carrier.y + laneOffset));
  return { x, y };
}

// One AI-controlled outfield player for one frame.
export function updateOutfieldAI(player, context, dt) {
  const { ball, homeTeam, awayTeam } = context;
  const myTeam = player.team === 'home' ? homeTeam : awayTeam;
  const otherTeam = player.team === 'home' ? awayTeam : homeTeam;
  const carrier = ball.owner;
  const weHaveBall = carrier && carrier.team === player.team;

  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.kickFlash > 0) player.kickFlash -= dt;

  // The carrier is driven elsewhere (by you, or by the carrier AI below).
  if (carrier === player) return;

  const speed = currentSpeed(player, false);

  if (weHaveBall) {
    // Offer for a pass: drift into space upfield of the carrier.
    const spot = supportPosition(player, carrier, myTeam);
    movePlayerToward(player, spot.x, spot.y, speed * 0.85, dt);
  } else if (carrier) {
    // They have it: the nearest two press, the rest drop goalside.
    const myDist = distanceTo(player.x, player.y, carrier.x, carrier.y);
    const pressers = otherTeam.players
      .filter((p) => p !== carrier && p.role !== 'goalkeeper')
      .sort((a, b) => distanceTo(a.x, a.y, carrier.x, carrier.y) - distanceTo(b.x, b.y, carrier.x, carrier.y));
    const iPress = pressers.indexOf(player);
    if (iPress === 0 || iPress === 1) {
      // Press the carrier, aiming a step ahead of them to cut the dribble.
      const lead = 0.25;
      movePlayerToward(player, carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead,
        PLAYER_SPRINT_SPEED * 0.94, dt);
      player.sprinting = true;
    } else {
      // Drop goalside between the ball and our own goal.
      const goal = ownGoalCenter(myTeam);
      const gx = goal.x + (carrier.x - goal.x) * 0.28;
      const gy = goal.y + (carrier.y - goal.y) * 0.28 + (player.index - 2) * 60;
      movePlayerToward(player, gx, gy, speed * 0.9, dt);
      player.sprinting = false;
    }
  } else {
    // Loose ball: the nearest outfield player on each side chases it,
    // everyone else returns to their formation anchor.
    const chasers = myTeam.players
      .filter((p) => p.role !== 'goalkeeper')
      .sort((a, b) => distanceTo(a.x, a.y, ball.x, ball.y) - distanceTo(b.x, b.y, ball.x, ball.y));
    if (chasers[0] === player) {
      movePlayerToward(player, ball.x, ball.y, PLAYER_SPRINT_SPEED * 0.92, dt);
      player.sprinting = true;
    } else {
      movePlayerToward(player, player.homeX, player.homeY, speed * 0.8, dt);
      player.sprinting = false;
    }
  }
  clampPlayerToPitch(player);
}

// The keeper: hold the line between the posts, shuffle with the ball, and
// charge out at a shot or a loose ball rolling into the box.
export function updateGoalkeeperAI(keeper, context, dt) {
  const { ball, homeTeam, awayTeam } = context;
  const myTeam = keeper.team === 'home' ? homeTeam : awayTeam;
  const goal = ownGoalCenter(myTeam);
  const ballDistToGoal = distanceTo(ball.x, ball.y, goal.x, goal.y);
  const speed = PLAYER_SPEED * 1.05;

  if (keeper.kickFlash > 0) keeper.kickFlash -= dt;
  if (keeper.tackleCooldown > 0) keeper.tackleCooldown -= dt;

  // A loose ball in the box, or a shot flying at us: come and claim it.
  const ballComingAtGoal = ball.owner === null && ball.vx * myTeam.attackDirection < -240 &&
    ballDistToGoal < 320;
  if ((ball.owner === null && ballDistToGoal < 170) || ballComingAtGoal) {
    movePlayerToward(keeper, ball.x, ball.y, PLAYER_SPRINT_SPEED, dt);
    keeper.sprinting = true;
  } else {
    // Shuffle along the line, tracking the ball's height on the pitch.
    const lineX = goal.x + myTeam.attackDirection * 26;
    const trackY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.32;
    const clampedY = Math.max(
      PITCH_CENTER_Y - GOAL_MOUTH / 2 + 10,
      Math.min(PITCH_CENTER_Y + GOAL_MOUTH / 2 - 10, trackY),
    );
    movePlayerToward(keeper, lineX, clampedY, speed, dt);
    keeper.sprinting = false;
  }
  clampPlayerToPitch(keeper);
}

// The AI carrier: dribble at the goal, pass when pressed, shoot in range.
export function updateCarrierAI(carrier, context, dt, doPass, doShoot) {
  const { homeTeam, awayTeam } = context;
  const myTeam = carrier.team === 'home' ? homeTeam : awayTeam;
  const otherTeam = carrier.team === 'home' ? awayTeam : homeTeam;
  const goal = attackGoalCenter(myTeam);

  // Pressure: the nearest opponent closing in.
  let nearestOpponentDist = Infinity;
  for (const opp of otherTeam.players) {
    nearestOpponentDist = Math.min(nearestOpponentDist,
      distanceTo(carrier.x, carrier.y, opp.x, opp.y));
  }

  if (shouldShoot(carrier, myTeam, otherTeam.players)) {
    doShoot(carrier);
    return;
  }
  if (nearestOpponentDist < 70) {
    const target = choosePassTarget(carrier, myTeam.players, otherTeam.players);
    if (target) {
      doPass(carrier, target);
      return;
    }
  }
  // Dribble: veer toward the goal but swing wide around the nearest defender.
  let dirX = goal.x - carrier.x;
  let dirY = goal.y - carrier.y;
  const dist = Math.hypot(dirX, dirY) || 1;
  dirX /= dist;
  dirY /= dist;
  for (const opp of otherTeam.players) {
    const d = distanceTo(carrier.x, carrier.y, opp.x, opp.y);
    if (d < 110) {
      const awayX = carrier.x - opp.x;
      const awayY = carrier.y - opp.y;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      dirX += (awayX / awayLen) * 0.7;
      dirY += (awayY / awayLen) * 0.7;
    }
  }
  const len = Math.hypot(dirX, dirY) || 1;
  carrier.faceX = dirX / len;
  carrier.faceY = dirY / len;
  carrier.x += carrier.faceX * PLAYER_SPEED * 0.82 * dt;
  carrier.y += carrier.faceY * PLAYER_SPEED * 0.82 * dt;
  carrier.vx = carrier.faceX * PLAYER_SPEED * 0.82;
  carrier.vy = carrier.faceY * PLAYER_SPEED * 0.82;
  clampPlayerToPitch(carrier);
}
