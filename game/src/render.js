// render.js — everything the eye sees, drawn on one canvas: the striped
// pitch with its marked areas, the two goals and their nets, the crowd in
// the stands, the players in readable kits with numbers, the ball with its
// shadow, and the scoreboard, clock and banners. All art is drawn in code;
// there are no image files.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  GOAL_MOUTH, GOAL_DEPTH, BALL_RADIUS, TEAMS, STANDS, CROWD_COUNT,
} from './config.js';
import { ballShadowScale } from './ball.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A crowd member: seat, shirt colour, and a jump phase for celebrations.
export function createCrowd(seedRandom) {
  const crowd = [];
  const palette = ['#e8e4d8', '#d85a4a', '#4a90d8', '#e8c84a', '#7ec850', '#c84ad8', '#e8e4d8', '#f0f0f0'];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const top = seedRandom() < 0.5;
    crowd.push({
      x: 8 + seedRandom() * (CANVAS_WIDTH - 16),
      y: top
        ? STANDS.top.y0 + 8 + seedRandom() * (STANDS.top.y1 - STANDS.top.y0 - 16)
        : STANDS.bottom.y0 + 8 + seedRandom() * (STANDS.bottom.y1 - STANDS.bottom.y0 - 16),
      color: palette[Math.floor(seedRandom() * palette.length)],
      phase: seedRandom() * Math.PI * 2,
      size: 5 + seedRandom() * 3,
    });
  }
  return crowd;
}

export function drawCrowd(ctx, crowd, excitement, time) {
  for (const fan of crowd) {
    const jump = excitement > 0.05
      ? Math.abs(Math.sin(time * 9 + fan.phase)) * 14 * excitement
      : Math.sin(time * 1.4 + fan.phase) * 0.8;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size / 2, 0, Math.PI * 2);
    ctx.fill();
    // A tiny head above the body dot.
    ctx.fillStyle = '#d9a066';
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump - fan.size * 0.75, fan.size / 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPitch(ctx) {
  // Apron around the pitch.
  ctx.fillStyle = '#1e6b34';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Mowing stripes.
  const stripes = 10;
  const stripeWidth = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }

  // Touchlines and halfway line.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.top);
  ctx.lineTo(PITCH_CENTER_X, PITCH.bottom);
  ctx.stroke();

  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, six-yard boxes and penalty spots, both ends.
  for (const side of [1, -1]) {
    const boxX = side === 1 ? PITCH.left : PITCH.right - 150;
    const sixX = side === 1 ? PITCH.left : PITCH.right - 62;
    ctx.strokeRect(boxX, PITCH_CENTER_Y - 130, 150, 260);
    ctx.strokeRect(sixX, PITCH_CENTER_Y - 78, 62, 156);
    const spotX = side === 1 ? PITCH.left + 104 : PITCH.right - 104;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 62, side === 1 ? -0.9 : Math.PI - 0.9, side === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      const cx = side === 1 ? PITCH.left : PITCH.right;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, side === 1 ? 0 : Math.PI / 2, side === 1 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx, time) {
  for (const side of [1, -1]) {
    const gx = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? -1 : 1; // net pocket sticks out past the line
    const topY = PITCH_CENTER_Y - GOAL_MOUTH / 2;
    // Net: faint crosshatch in the pocket.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL_DEPTH), topY, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const ny = topY + (GOAL_MOUTH / 5) * i;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + dir * GOAL_DEPTH, ny);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, topY);
    ctx.lineTo(gx + dir * GOAL_DEPTH, topY);
    ctx.lineTo(gx + dir * GOAL_DEPTH, topY + GOAL_MOUTH);
    ctx.lineTo(gx, topY + GOAL_MOUTH);
    ctx.stroke();
    // Post caps flash faintly, so the woodwork reads at a glance.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(gx, topY, 5, 0, Math.PI * 2);
    ctx.arc(gx, topY + GOAL_MOUTH, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, time) {
  const bob = Math.hypot(player.vx, player.vy) > 20
    ? Math.sin(time * 14 + player.index * 2) * 1.5
    : 0;
  const x = player.x;
  const y = player.y + bob * 0.3;

  // Drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + player.radius * 0.85, player.radius * 0.95, player.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring and arrow.
  if (player.controlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, player.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(x, y - player.radius - 20);
    ctx.lineTo(x - 7, y - player.radius - 10);
    ctx.lineTo(x + 7, y - player.radius - 10);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle with a darker band, shorts below, head on top.
  ctx.fillStyle = player.shirt;
  ctx.beginPath();
  ctx.arc(x, y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.shirtDark;
  ctx.fillRect(x - player.radius, y - 2, player.radius * 2, 5);
  ctx.fillStyle = player.shorts;
  ctx.beginPath();
  ctx.arc(x, y + player.radius * 0.55, player.radius * 0.55, 0, Math.PI);
  ctx.fill();
  // Head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x + player.faceX * 3, y - player.radius * 0.55 + player.faceY * 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number, big enough to read at a glance.
  ctx.fillStyle = player.numberColor;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y + 1);

  // Stamina bar under the controlled player, and a tired player's warning.
  if (player.controlled) {
    const barW = 44;
    const frac = player.stamina / 100;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - barW / 2, y + player.radius + 8, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = frac < 0.25 ? '#ff5a3c' : '#7ee787';
    roundRect(ctx, x - barW / 2 + 1, y + player.radius + 9, (barW - 2) * frac, 4, 2);
    ctx.fill();
  }

  // Kick flash: a little boot-swing arc right after a kick.
  if (player.kickFlash > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, player.radius + 12, -0.6, 0.9);
    ctx.stroke();
  }
}

export function drawPlayers(ctx, players, time) {
  // Draw in y order so lower players overlap upper ones.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, time);
}

export function drawBall(ctx, ball) {
  const shadowScale = ballShadowScale(ball);
  // Shadow stays on the grass even when the ball is in the air.
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * shadowScale + 4, (BALL_RADIUS * shadowScale + 4) * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawY = ball.y - ball.z;
  // White ball with black patches that spin, so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1c1c22';
  const a = ball.spin;
  for (let i = 0; i < 3; i++) {
    const ang = a + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(ang) * 5, drawY + Math.sin(ang) * 5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

export function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, homeScore, awayScore, secondsLeft, phase) {
  const cx = CANVAS_WIDTH / 2;
  const w = 460;
  const h = 52;
  const x = cx - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8, 18, 28, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('HARBOR LIGHTS', cx - 78, y + 18);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('EMBER FOXES', cx + 78, y + 18);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${homeScore}  –  ${awayScore}`, cx, y + 18);

  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  const phaseText = phase === 'play' ? `${formatClock(secondsLeft)}  •  FIRST TO 3  •  2:00 MATCH`
    : phase === 'goal' ? 'GOAL!' : phase === 'fulltime' ? 'FULL TIME' : 'KICK OFF';
  ctx.fillText(phaseText, cx, y + 40);
}

export function drawGoalBanner(ctx, scoringTeamName, homeScore, awayScore, time) {
  const pulse = 1 + Math.sin(time * 6) * 0.04;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 26px sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(`${scoringTeamName}  ${homeScore} – ${awayScore}`, 0, 66);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${scoringTeamName}  ${homeScore} – ${awayScore}`, 0, 66);
  ctx.restore();
}

export function drawTitleScreen(ctx, time) {
  ctx.fillStyle = 'rgba(6, 16, 24, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('THE HARBOR LIGHTS CUP', CANVAS_WIDTH / 2, 150);

  ctx.font = 'bold 78px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('HARBOR LIGHTS', CANVAS_WIDTH / 2, 235);
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('HARBOR LIGHTS', CANVAS_WIDTH / 2, 235);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—  vs  —', CANVAS_WIDTH / 2, 292);
  ctx.font = 'bold 78px sans-serif';
  ctx.strokeText('EMBER FOXES', CANVAS_WIDTH / 2, 360);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('EMBER FOXES', CANVAS_WIDTH / 2, 360);

  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('Five-a-side under the lights  •  2:00 match  •  first to 3 wins', CANVAS_WIDTH / 2, 440);
  ctx.fillText('Move: WASD / arrows    Pass: Space or click    Shoot: X or right-click', CANVAS_WIDTH / 2, 478);
  ctx.fillText('Sprint: Shift (drains stamina)    Tackle: C    Switch player: Q    Mute: M', CANVAS_WIDTH / 2, 510);

  const blink = 0.55 + Math.sin(time * 3.2) * 0.45;
  ctx.fillStyle = `rgba(255,225,77,${blink})`;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 585);
}

export function drawFullTimeScreen(ctx, homeScore, awayScore, time) {
  ctx.fillStyle = 'rgba(6, 16, 24, 0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const winner = homeScore > awayScore ? 'HARBOR LIGHTS WIN!'
    : awayScore > homeScore ? 'EMBER FOXES WIN!' : 'IT ENDS ALL SQUARE';
  ctx.font = 'bold 64px sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('FULL TIME', CANVAS_WIDTH / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 210);

  ctx.font = 'bold 96px sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText(`${homeScore}  –  ${awayScore}`, CANVAS_WIDTH / 2, 320);

  ctx.font = 'bold 36px sans-serif';
  ctx.fillStyle = homeScore > awayScore ? TEAMS.home.shirt : awayScore > homeScore ? TEAMS.away.shirt : '#ffffff';
  ctx.fillText(winner, CANVAS_WIDTH / 2, 410);

  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('Harbor Lights vs Ember Foxes  •  2:00 match  •  first to 3', CANVAS_WIDTH / 2, 470);

  const blink = 0.55 + Math.sin(time * 3.2) * 0.45;
  ctx.fillStyle = `rgba(255,225,77,${blink})`;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press R or click to play again', CANVAS_WIDTH / 2, 545);
}

export function drawControlsHint(ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD / arrows move  •  Space / click pass  •  X / right-click shoot  •  Shift sprint  •  C tackle  •  Q switch', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 8);
}
