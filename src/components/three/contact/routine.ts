/**
 * What the contact boy is doing at a given moment: a one-off run-in and high five, then a loop of
 * guitar on the bench, football, and coding at the desk. Pure functions of time.
 */
import * as THREE from 'three';
import { ramp } from '../../../lib/utils';
import { restingBoy, type BoyState } from '../Boy';

const { lerp, clamp } = THREE.MathUtils;

/** Height of his hips above the floor. */
export const STANDING = 1.38;
const SEATED = 0.76;

export const INTRO = 5.8;
export const LOOP = 41.2;
/** A moment in the loop that makes a good still picture: playing on the bench. */
export const STILL = INTRO + 4;
/** Seconds into the intro when the hands meet. */
const SLAP = 2.78;

/** He walks in a slightly different lane at each station, to pass the furniture. */
const LANE = { bench: 0.8, ball: -0.45, desk: 0.1 };
export const DESK_YAW = 0.45;
const YAW = { bench: 0.2, ball: 0.6, desk: DESK_YAW, right: Math.PI / 2, left: -Math.PI / 2 };

export const BALL_RADIUS = 0.3;

export interface Frame {
  boy: BoyState;
  x: number;
  y: number;
  z: number;
  /** 0 guitar leaning on the bench, 1 in his lap. */
  guitar: number;
  /** 0 to 1: the screens and their glow. */
  glow: number;
  /** 0 stool pushed back, 1 pulled in under him. */
  stool: number;
  ball: THREE.Vector3;
  /** 0 to 1 over the clap flash, otherwise outside that range. */
  hit: number;
}

export const createFrame = (): Frame => ({
  boy: restingBoy(),
  x: 0,
  y: STANDING,
  z: 0,
  guitar: 0,
  glow: 0,
  stool: 0,
  ball: new THREE.Vector3(),
  hit: -1,
});

/** 0 → 1 → 0, holding at 1 between `on` and `off`. */
const hold = (t: number, on: number, off: number, fade = 0.6) => ramp(t, on, on + fade) * (1 - ramp(t, off, off + fade));

type Limb = 'kickR' | 'kickL' | 'kneeUp' | 'header' | null;

/** Where the ball touches him, in his own space (hips height already included). */
const SPOTS = {
  floor: [0.22, BALL_RADIUS, 0.85],
  low: [0.22, 0.48, 0.85],
  footR: [0.24, 0.86, 0.82],
  footL: [-0.24, 0.86, 0.82],
  knee: [0.22, 1.83, 0.6],
  head: [0, 4.2, 0.12],
} as const;

/** Keepy-uppies: [seconds, where the ball is, what moves to meet it]. */
const TRICKS: [number, keyof typeof SPOTS, Limb][] = [
  [0, 'floor', null],
  [0.55, 'low', 'kickR'],
  [1.3, 'footR', 'kickR'],
  [2.05, 'footL', 'kickL'],
  [2.8, 'footR', 'kickR'],
  [3.55, 'knee', 'kneeUp'],
  [4.45, 'head', 'header'],
  [5.15, 'head', 'header'],
  [6.05, 'knee', 'kneeUp'],
  [6.7, 'footL', 'kickL'],
  [7.35, 'footR', 'kickR'],
  [7.8, 'floor', null],
];
export const TRICKS_AT = 14.3;
/** How long the tricks last. */
export const TRICKS_FOR = 7.8;

/** Ball position in the world, given where his football station is. */
function placeBall(out: THREE.Vector3, stationX: number, x: number, y: number, z: number) {
  const c = Math.cos(YAW.ball);
  const s = Math.sin(YAW.ball);
  return out.set(stationX + x * c + z * s, y, LANE.ball - x * s + z * c);
}

function football(f: Frame, u: number, stationX: number) {
  const t = u - TRICKS_AT;
  let x: number = SPOTS.floor[0];
  let y: number = SPOTS.floor[1];
  let z: number = SPOTS.floor[2];
  for (let i = 0; i < TRICKS.length - 1; i++) {
    const [from, a] = TRICKS[i]!;
    const [to, b] = TRICKS[i + 1]!;
    if (t < from || t >= to) continue;
    const k = (t - from) / (to - from);
    const [ax, ay, az] = SPOTS[a];
    const [bx, by, bz] = SPOTS[b];
    x = lerp(ax, bx, k);
    z = lerp(az, bz, k);
    y = lerp(ay, by, k) + 2 * (to - from) ** 2 * 4 * k * (1 - k);
  }
  for (const [at, , limb] of TRICKS) {
    if (!limb) continue;
    const near = 1 - clamp(Math.abs(t - at) / 0.32, 0, 1);
    f.boy[limb] = Math.max(f.boy[limb], near * near * (3 - 2 * near));
  }
  f.boy.balance = hold(t, 0.1, 7.2, 0.5) * 0.8;
  placeBall(f.ball, stationX, x, y, z);
}

/** Walk from `a` to `b` between two times, facing the way he goes. */
function walk(f: Frame, u: number, from: number, to: number, a: number, b: number, laneA: number, laneB: number) {
  if (u < from || u > to) return;
  const k = (u - from) / (to - from);
  const eased = k * k * (3 - 2 * k);
  const distance = Math.abs(b - a);
  f.x = lerp(a, b, eased);
  f.z = lerp(laneA, laneB, eased);
  f.boy.run = 0.5 * clamp(Math.min(k, 1 - k) * 8, 0, 1);
  f.boy.stride = ((eased * distance) / 1.9) * Math.PI * 2;
}

/** Turn steps, as [start time, facing]. */
const TURNS: [number, number][] = [
  [0, YAW.bench],
  [10.9, YAW.right],
  [13.7, YAW.ball],
  [22.1, YAW.right],
  [24.8, YAW.desk],
  [35.2, YAW.left],
  [40.5, YAW.bench],
];

/**
 * @param t seconds since the sequence began
 * @param gap distance between stations
 * @param startX where he runs in from
 * @param centre x of the football station
 */
export function routine(f: Frame, t: number, gap: number, startX: number, centre: number) {
  const bench = centre - gap;
  const desk = centre + gap;
  const boy = Object.assign(f.boy, restingBoy());
  boy.stand = 1;
  f.guitar = 0;
  f.glow = 0;
  f.stool = 0;
  f.hit = -1;
  placeBall(f.ball, centre, ...SPOTS.floor);

  if (t < INTRO) {
    const meet = centre - gap * 0.45;
    const distance = meet - startX;
    // Quick off the mark, then easing down to a stop.
    const k = clamp(t / 1.8, 0, 1);
    f.x = startX + distance * (1 - (1 - k) ** 2);
    f.z = LANE.bench;
    boy.run = k < 1 ? Math.min((2 * distance * (1 - k)) / 1.8 / 3, 1) : 0;
    boy.stride = ((f.x - startX) / 2.4) * Math.PI * 2;
    boy.yaw = (Math.PI / 2) * (1 - ramp(t, 1.6, 2.25));
    boy.highFive = ramp(t, 2.15, 2.6) * (1 - ramp(t, 3.15, 3.55));
    boy.slap = ramp(t, 2.6, SLAP) * (1 - ramp(t, SLAP + 0.08, 3.15));
    if (t > 3.6) boy.yaw = lerp(lerp(0, YAW.left, ramp(t, 3.6, 4.1)), YAW.bench, ramp(t, 5.3, INTRO));
    walk(f, t, 4, 5.4, meet, bench, LANE.bench, LANE.bench);
    if (t > 5.4) f.x = bench;
    f.hit = (t - SLAP) / 0.55;
    f.y = STANDING + Math.abs(Math.sin(boy.stride)) * 0.16 * boy.run;
    return;
  }

  const u = (t - INTRO) % LOOP;

  let yaw = TURNS[0]![1];
  for (const [at, facing] of TURNS) yaw = lerp(yaw, facing, ramp(u, at, at + 0.6));
  boy.yaw = yaw;

  // Where he stands when he isn't walking.
  if (u < 11.2) [f.x, f.z] = [bench, LANE.bench];
  else if (u < 22.2) [f.x, f.z] = [centre, LANE.ball];
  else if (u < 35.6) [f.x, f.z] = [desk, LANE.desk];
  else [f.x, f.z] = [bench, LANE.bench];

  // Bench: sit, take the guitar, play, put it back.
  const onBench = hold(u, 0, 9, 0.8);
  f.guitar = hold(u, 0.7, 8.3, 0.8);
  boy.guitar = f.guitar;
  boy.strum = hold(u, 1.5, 7.9, 0.4);
  if (u < 11.2) f.z = lerp(LANE.bench, 0.05, onBench);
  // A wave to the visitor before moving on.
  boy.wave = hold(u, 9.8, 10.5, 0.35);

  walk(f, u, 11.2, 13.9, bench, centre, LANE.bench, LANE.ball);

  football(f, u, centre);

  walk(f, u, 22.4, 25, centre, desk, LANE.ball, LANE.desk);

  // Desk: sit, hammer the keys, stretch back, stand.
  const onStool = hold(u, 25.3, 34.2, 0.8);
  if (u >= 25) f.stool = onStool;
  boy.type = hold(u, 26.1, 33.2, 0.5);
  f.glow = hold(u, 25.9, 33.6, 0.5);
  const stretch = hold(u, 33.6, 34, 0.3);
  boy.burst = 0;
  boy.balance = Math.max(boy.balance, stretch);
  if (u > 25 && u < 35.6) boy.headYaw = -stretch * 0.5;

  walk(f, u, 35.8, 40.5, desk, bench, LANE.desk, LANE.bench);

  boy.seat = Math.max(onBench, onStool);
  boy.crouch = Math.sin(boy.seat * Math.PI) * 0.5;
  f.y = lerp(STANDING, SEATED, boy.seat) - boy.crouch * 0.2 + Math.abs(Math.sin(boy.stride)) * 0.1 * boy.run;
  // Dip into a header, then spring up.
  f.y -= boy.header * 0.08;
  if (u > 9.6 && u < 11) boy.headYaw = -0.25 * hold(u, 9.6, 10.6, 0.3);
}
