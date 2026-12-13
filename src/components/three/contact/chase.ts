/**
 * The visitor kicks the ball: the boy drops what he is doing, chases it, dribbles it back and
 * returns to where he was. `applyChase` mixes this over the (paused) routine frame.
 */
import * as THREE from 'three';
import { restingBoy } from '../Boy';
import { BALL_RADIUS, STANDING, type Frame } from './routine';

const { lerp, clamp } = THREE.MathUtils;

/** He runs in front of the furniture, and the ball rolls just in front of him. */
const BOY_LANE = 0.85;
const BALL_LANE = 1.25;
/** How far ahead of him the ball sits at his feet. */
const REACH = 0.85;
const GRAVITY = 17;

type Phase = 'off' | 'chase' | 'trap' | 'dribble' | 'place' | 'return';

export interface Chase {
  phase: Phase;
  /** 0 the routine is in charge, 1 the chase is. */
  weight: number;
  ball: THREE.Vector3;
  velocity: THREE.Vector3;
  x: number;
  z: number;
  yaw: number;
  stride: number;
  run: number;
  kick: number;
  timer: number;
  /** Which way he pushes the ball home: 1 right, -1 left. */
  side: number;
  /** Still has to step out sideways from behind the desk. */
  leavingDesk: boolean;
  from: THREE.Vector3;
}

export interface Stage {
  minX: number;
  maxX: number;
  deskX: number;
}

export const createChase = (): Chase => ({
  phase: 'off',
  weight: 0,
  ball: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  x: 0,
  z: 0,
  yaw: 0,
  stride: 0,
  run: 0,
  kick: 0,
  timer: 0,
  side: 1,
  leavingDesk: false,
  from: new THREE.Vector3(),
});

export const chasing = (c: Chase) => c.phase !== 'off' || c.weight > 0;

/** @param direction -1 left, 1 right. A tap is a kick, a brush of the mouse a nudge. */
export function kickBall(c: Chase, direction: number, hard: boolean, f: Frame, stage: Stage) {
  if (!chasing(c)) {
    c.x = f.x;
    c.z = f.z;
    c.yaw = f.boy.yaw;
    c.leavingDesk = f.x > stage.deskX - 1;
  }
  const power = hard ? 8 + Math.random() * 3 : 4 + Math.random();
  c.velocity.set(direction * power, hard ? 4.5 + Math.random() * 2 : 1.8, 0);
  c.phase = 'chase';
}

/** Step towards a spot, facing the way he goes. Returns true once there. */
function moveTo(c: Chase, x: number, z: number, top: number, dt: number) {
  const dx = x - c.x;
  const dz = z - c.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.08) {
    c.run = 0;
    return true;
  }
  const step = Math.min(Math.min(top, distance * 4 + 1) * dt, distance);
  c.x += (dx / distance) * step;
  c.z += (dz / distance) * step;
  c.yaw = turn(c.yaw, Math.atan2(dx, dz), Math.min(dt * 12, 1));
  c.run = clamp(step / dt / 5, 0.35, 1);
  c.stride += (step / 2.2) * Math.PI * 2;
  return false;
}

/** Blend two angles the short way round. */
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

function roll(c: Chase, stage: Stage, dt: number) {
  const { ball, velocity } = c;
  velocity.y -= GRAVITY * dt;
  ball.x += velocity.x * dt;
  ball.y += velocity.y * dt;
  ball.z = lerp(ball.z, BALL_LANE, Math.min(dt * 4, 1));
  if (ball.y <= BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    velocity.y = velocity.y < -2 ? -velocity.y * 0.55 : 0;
    velocity.x *= Math.exp(-1.4 * dt);
  }
  if (ball.x < stage.minX || ball.x > stage.maxX) {
    ball.x = clamp(ball.x, stage.minX, stage.maxX);
    velocity.x *= -0.6;
  }
}

/**
 * Advances the chase and writes it over `f`, which must hold the paused routine frame.
 * The routine's ball position is where the ball belongs.
 */
export function applyChase(c: Chase, f: Frame, stage: Stage, dt: number) {
  if (!chasing(c)) {
    c.ball.copy(f.ball);
    return;
  }
  const home = f.ball;
  c.kick = 0;
  c.weight = clamp(c.weight + (c.phase === 'off' ? -dt / 0.5 : dt / 0.35), 0, 1);
  // He gets up before he sets off.
  const up = c.weight > 0.85;

  if (c.phase !== 'off' && c.phase !== 'place' && c.phase !== 'return') roll(c, stage, dt);

  if (c.phase === 'chase') {
    const short = home.x - c.ball.x;
    c.side = Math.abs(short) > 0.4 ? Math.sign(short) : c.x < c.ball.x ? 1 : -1;
    if (!up) c.run = 0;
    else if (c.leavingDesk) c.leavingDesk = !moveTo(c, stage.deskX - 1.9, c.z, 6, dt);
    else if (moveTo(c, c.ball.x - c.side * REACH, BOY_LANE, 6.5, dt)) {
      c.yaw = turn(c.yaw, (c.side * Math.PI) / 2, Math.min(dt * 12, 1));
      if (Math.abs(c.velocity.x) < 2 && c.ball.y < BALL_RADIUS + 0.2) {
        c.phase = 'trap';
        c.timer = 0;
      }
    }
  } else if (c.phase === 'trap') {
    c.timer += dt / 0.45;
    c.run = 0;
    c.velocity.set(0, 0, 0);
    c.yaw = turn(c.yaw, (c.side * Math.PI) / 2, Math.min(dt * 14, 1));
    c.kick = Math.sin(clamp(c.timer, 0, 1) * Math.PI) * 0.7;
    if (c.timer >= 1) c.phase = 'dribble';
  } else if (c.phase === 'dribble') {
    if (c.side * (home.x - c.ball.x) <= 0.05) {
      c.phase = 'place';
      c.timer = 0;
      c.from.copy(c.ball);
    } else {
      moveTo(c, c.x + c.side, BOY_LANE, 2.6, dt);
      // Little taps: the ball runs ahead and he catches it up.
      const tap = Math.abs(Math.sin(c.stride / 2));
      c.ball.set(c.x + c.side * (REACH + tap * 0.3), BALL_RADIUS + tap * 0.06, BALL_LANE);
      c.velocity.x = c.side * 2.6;
    }
  } else if (c.phase === 'place') {
    c.timer += dt / 0.5;
    c.run = 0;
    const k = clamp(c.timer, 0, 1);
    c.ball.lerpVectors(c.from, home, k);
    c.ball.y += Math.sin(k * Math.PI) * 0.35;
    c.kick = Math.sin(k * Math.PI) * 0.6;
    if (c.timer >= 1) {
      c.phase = 'return';
      // Behind the desk he has to come in from the side again.
      c.leavingDesk = f.x > stage.deskX - 1;
    }
  } else if (c.phase === 'return') {
    c.ball.copy(home);
    if (c.leavingDesk) c.leavingDesk = !moveTo(c, stage.deskX - 1.9, f.z, 3.5, dt);
    else if (moveTo(c, f.x, f.z, 3.5, dt)) {
      c.phase = 'off';
      c.leavingDesk = f.x > stage.deskX - 1;
    }
  } else {
    c.run = 0;
    c.ball.copy(home);
  }

  const w = c.weight * c.weight * (3 - 2 * c.weight);
  const target = restingBoy();
  target.stand = 1;
  target.run = c.run * 0.85;
  target.kickR = c.kick;
  const boy = f.boy;
  const yaw = turn(boy.yaw, c.phase === 'off' ? boy.yaw : c.yaw, w);
  for (const k of Object.keys(target) as (keyof typeof target)[]) boy[k] = lerp(boy[k], target[k], w);
  boy.yaw = c.phase === 'off' ? turn(c.yaw, yaw, 1 - w) : yaw;
  if (c.run > 0) boy.stride = c.stride;

  f.x = lerp(f.x, c.x, w);
  f.z = lerp(f.z, c.z, w);
  f.y = lerp(f.y, STANDING + Math.abs(Math.sin(c.stride)) * 0.14 * c.run, w);
  f.guitar *= 1 - w;
  f.glow *= 1 - w;
  f.stool *= 1 - w;
  f.ball.copy(c.ball);
}
