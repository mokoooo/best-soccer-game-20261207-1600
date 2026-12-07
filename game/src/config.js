// config.js — every tunable number for Harbor Lights Soccer in one place.
// Canvas is a fixed 1280x720 stage; the pitch sits inside it with crowd stands
// around the top and bottom edges.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The playing field, in canvas pixels.
export const PITCH = {
  left: 150,
  top: 96,
  right: 1130,
  bottom: 624,
};
export const PITCH_WIDTH = PITCH.right - PITCH.left;
export const PITCH_HEIGHT = PITCH.bottom - PITCH.top;
export const PITCH_CENTER_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTER_Y = (PITCH.top + PITCH.bottom) / 2;

// Goals sit on the left and right touchlines.
export const GOAL_MOUTH = 150; // height of the opening, in pixels
export const GOAL_DEPTH = 26; // how far the net pocket sticks out
export const CROSSBAR_HEIGHT = 46; // ball z above this sails over the bar

// A match lasts two minutes of playing time, or ends early at three goals.
export const MATCH_SECONDS = 120;
export const WINNING_GOALS = 3;

// Movement, in pixels per second.
export const PLAYER_SPEED = 215;
export const PLAYER_SPRINT_SPEED = 305;
export const PLAYER_RADIUS = 15;
export const DRIBBLE_SPEED = 185;
export const BALL_RADIUS = 9;

// Stamina: sprinting drains it, standing still or jogging refills it.
// A tired player runs slower, passes softer and shoots weaker.
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 34; // per second
export const STAMINA_REGEN = 16; // per second while not sprinting
export const STAMINA_TIRED_BELOW = 25; // below this the player is exhausted

// Ball feel.
export const BALL_ROLL_FRICTION = 1.55; // per second, ground roll
export const BALL_AIR_DRAG = 0.35; // per second, while airborne
export const BALL_GRAVITY = 980; // pulls the ball's height back to the grass
export const PASS_SPEED = 560;
export const SHOT_SPEED = 820;
export const SHOT_LIFT = 190; // upward speed of a shot: the ball rises visibly
// off the grass but stays under the crossbar, so a well-aimed shot scores

// How close a player must be to trap a loose ball.
export const TRAP_RADIUS = 30;
export const TRAP_BALL_MAX_SPEED = 260;
// Tackle: a short lunge that can knock a loose ball free.
export const TACKLE_RANGE = 42;
export const TACKLE_COOLDOWN = 0.9; // seconds

// The two clubs. Harbor Lights (you) attack to the right; Ember Foxes to the left.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Lights',
    short: 'HARBOR',
    shirt: '#19b8d8',
    shirtDark: '#0d7d99',
    shorts: '#f4f1e6',
    socks: '#19b8d8',
    attackDirection: 1, // +x: attacks the right-hand goal
    numberColor: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'Ember Foxes',
    short: 'EMBER',
    shirt: '#f0562e',
    shirtDark: '#a83216',
    shorts: '#2b2b33',
    socks: '#f0562e',
    attackDirection: -1, // -x: attacks the left-hand goal
    numberColor: '#ffe9c9',
  },
};

// Formation slots as fractions of the pitch (0..1 across, 0..1 down),
// written from the home side's point of view; the away side mirrors them.
export const FORMATION = [
  { role: 'goalkeeper', x: 0.045, y: 0.5, number: 1 },
  { role: 'defender', x: 0.24, y: 0.26, number: 2 },
  { role: 'defender', x: 0.24, y: 0.74, number: 3 },
  { role: 'midfielder', x: 0.46, y: 0.5, number: 8 },
  { role: 'forward', x: 0.68, y: 0.5, number: 9 },
];

export const PLAYER_COUNT = FORMATION.length;

// Crowd stands: two bands of spectators above and below the pitch.
export const STANDS = {
  top: { y0: 6, y1: 84 },
  bottom: { y0: 636, y1: 714 },
};
export const CROWD_COUNT = 420;
