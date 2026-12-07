// teams.js — the two clubs and their players: creation from the formation,
// kickoff positions, stamina, and the small helpers the AI and the physics
// share. Harbor Lights (cyan, you) attack right; Ember Foxes (orange) attack
// left. Five a side: keeper, two defenders, a midfielder, a forward.

import {
  PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, TEAMS, FORMATION,
  PLAYER_RADIUS, PLAYER_SPEED, PLAYER_SPRINT_SPEED, STAMINA_MAX,
  STAMINA_SPRINT_DRAIN, STAMINA_REGEN, STAMINA_TIRED_BELOW,
} from './config.js';

export function createPlayer(team, slot, index) {
  return {
    team: team.key,
    role: slot.role,
    number: slot.number,
    index,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team.attackDirection, // facing up the pitch toward the goal they attack
    faceY: 0,
    radius: PLAYER_RADIUS,
    homeX: 0, // formation anchor, used by the AI when the ball is far away
    homeY: 0,
    stamina: STAMINA_MAX,
    sprinting: false,
    tackleCooldown: 0,
    controlled: false, // true for the one player you are driving
    kickFlash: 0, // frames of the little boot-swing animation after a kick
    shirt: team.shirt,
    shirtDark: team.shirtDark,
    shorts: team.shorts,
    socks: team.socks,
    numberColor: team.numberColor,
  };
}

export function createTeam(teamKey) {
  const team = TEAMS[teamKey];
  const players = FORMATION.map((slot, i) => createPlayer(team, slot, i));
  return { key: teamKey, ...team, players };
}

// Place a team in its formation. kickoffTeam starts with the ball at the
// centre spot; the other team waits in its own half.
export function placeTeamForKickoff(team, kickoffTeam) {
  const attack = team.attackDirection;
  team.players.forEach((player, i) => {
    const slot = FORMATION[i];
    // Mirror the formation for the side attacking left.
    const fx = attack === 1 ? slot.x : 1 - slot.x;
    player.x = PITCH.left + fx * (PITCH.right - PITCH.left);
    player.y = PITCH.top + slot.y * (PITCH.bottom - PITCH.top);
    player.homeX = player.x;
    player.homeY = player.y;
    player.vx = 0;
    player.vy = 0;
    player.faceX = attack;
    player.faceY = 0;
    player.tackleCooldown = 0;
    player.kickFlash = 0;
    if (team.key === kickoffTeam && player.role === 'forward') {
      player.x = PITCH_CENTER_X - attack * 26;
      player.y = PITCH_CENTER_Y;
    }
  });
}

// How fast this player can run right now: sprinting costs stamina, and a
// tired player is slower until they catch their breath.
export function currentSpeed(player, sprinting) {
  const tired = player.stamina < STAMINA_TIRED_BELOW;
  const base = sprinting && !tired ? PLAYER_SPRINT_SPEED : PLAYER_SPEED;
  const staminaFactor = 0.72 + (0.28 * player.stamina) / STAMINA_MAX;
  return base * staminaFactor;
}

export function drainStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  }
}

// Steer a player toward a point at up to `speed`, with a soft arrival.
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(speed, dist / Math.max(dt, 0.001));
  player.vx = (dx / dist) * step;
  player.vy = (dy / dist) * step;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (dist > 12) {
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  }
}

// Keep a player inside the pitch (keepers may step a little behind the line
// into their own goal mouth, everyone else stays on the grass).
export function clampPlayerToPitch(player) {
  const margin = player.role === 'goalkeeper' ? 14 : 0;
  player.x = Math.max(PITCH.left - margin, Math.min(PITCH.right + margin, player.x));
  player.y = Math.max(PITCH.top, Math.min(PITCH.bottom, player.y));
}

export function allPlayers(homeTeam, awayTeam) {
  return [...homeTeam.players, ...awayTeam.players];
}

export function teamOf(player, homeTeam, awayTeam) {
  return player.team === 'home' ? homeTeam : awayTeam;
}

export function opposingTeam(team, homeTeam, awayTeam) {
  return team.key === 'home' ? awayTeam : homeTeam;
}
