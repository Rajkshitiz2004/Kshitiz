/**
 * The one timeline for the 3D journey. Positions are in "screen units": hundredths
 * of a viewport height scrolled since the journey began.
 */
export type Range = readonly [start: number, end: number];

export interface Timeline {
  total: number;
  opening: Range;
  tunnel: Range;
  reveal: Range;
  portal: Range;
  shrink: Range;
  mirror: Range;
  shift: Range;
  vortex: Range;
  blue: Range;
  display: Range;
  finale: Range;
  exit: Range;
}

/**
 * The two parts of the skills tunnel, in screen units: the grid lasts until every
 * skill has flown past, then the vortex plays on its own.
 */
function tunnelLengths(categories: number, items: number) {
  return { skills: Math.max(categories * 50, items * 9), vortex: 110 };
}

export function createTimeline(categories: number, items: number, compact: boolean): Timeline {
  let at = 0;
  const { skills, vortex } = tunnelLengths(categories, items);
  const take = (length: number): Range => [at, (at += Math.round(length * (compact ? 0.85 : 1)))];
  const timeline = {
    opening: take(160),
    tunnel: take(skills + vortex),
    reveal: take(80),
    portal: take(90),
    shrink: take(40),
    mirror: take(65),
    shift: take(85),
    vortex: take(85),
    blue: take(70),
    display: take(85),
    finale: take(100),
    exit: take(45),
  };
  return { ...timeline, total: at };
}

/**
 * How the skills are spread along the tunnel: they launch evenly, one every `step`
 * of its length, and `visible` of them are in flight at once. A category's share of
 * the tunnel follows from how many skills it has. The last one is gone by `end`.
 */
export interface TunnelLayout {
  step: number;
  visible: number;
  /** Tunnel progress where the skills end and the vortex begins. */
  end: number;
  /** Tunnel progress at which each category begins, plus `end`. */
  starts: number[];
}

export function tunnelLayout(counts: number[], compact: boolean): TunnelLayout {
  const visible = compact ? 6 : 9;
  const total = counts.reduce((sum, n) => sum + n, 0);
  const { skills, vortex } = tunnelLengths(counts.length, total);
  const end = skills / (skills + vortex);
  const step = end / (Math.max(total, 1) - 1 + visible);
  let before = 0;
  const starts = counts.map((n, i) => {
    // A category is current once its first skill is well on its way.
    const start = i ? (before + visible * 0.55) * step : 0;
    before += n;
    return start;
  });
  return { step, visible, end, starts: [...starts, end] };
}

/** Which category the tunnel is in at progress `u`, and how far through it. */
export function zoneAt({ starts }: TunnelLayout, u: number) {
  let index = 0;
  while (index < starts.length - 2 && u >= starts[index + 1]!) index++;
  return { index, q: (u - starts[index]!) / (starts[index + 1]! - starts[index]!) };
}

/** Progress through a range, clamped to 0..1. */
export const within = ([start, end]: Range, s: number) => Math.min(Math.max((s - start) / (end - start), 0), 1);

/** The point a fraction of the way through a range. */
export const mark = ([start, end]: Range, fraction: number) => start + (end - start) * fraction;

/** Mood of the scene at one moment; values are blended between keys. */
export interface Mood {
  at: number;
  background: string;
  key: string;
  rim: string;
  fog: [near: number, far: number];
  bloom: number;
}

export function moods(t: Timeline): Mood[] {
  const m = (at: number, background: string, key: string, rim: string, fog: [number, number], bloom: number): Mood => ({
    at, background, key, rim, fog, bloom,
  });
  return [
    m(0, '#000000', '#dbe7ff', '#38BDF8', [14, 46], 0.39),
    m(mark(t.tunnel, 0), '#02030a', '#dbe7ff', '#38BDF8', [14, 46], 0.47),
    m(mark(t.tunnel, 0.5), '#0a0420', '#e6dcff', '#8B5CF6', [14, 46], 0.52),
    m(mark(t.tunnel, 1), '#14031c', '#ffdcf6', '#FF4FD8', [14, 46], 0.5),
    m(mark(t.reveal, 0.25), '#000000', '#dbe7ff', '#3b6cff', [20, 80], 0.3),
    m(mark(t.portal, 0.5), '#000000', '#dbe7ff', '#38BDF8', [30, 110], 0.47),
    m(mark(t.shrink, 1), '#020204', '#dbe7ff', '#38BDF8', [45, 120], 0.44),
    m(mark(t.mirror, 0.6), '#020308', '#eaf2ff', '#00E5FF', [38, 100], 0.55),
    m(mark(t.shift, 0.2), '#140205', '#ffd9d9', '#FF1744', [38, 100], 0.61),
    m(mark(t.shift, 0.85), '#011008', '#dcffee', '#00FF9C', [38, 100], 0.63),
    m(mark(t.vortex, 0.2), '#12041f', '#ffd9fb', '#FF00E5', [20, 90], 0.61),
    m(mark(t.vortex, 0.95), '#2E1065', '#ffffff', '#FF4FD8', [20, 90], 0.94),
    m(mark(t.blue, 0.2), '#0716B8', '#ffffff', '#8fa4ff', [34, 90], 0.41),
    m(mark(t.display, 0.2), '#0716B8', '#ffffff', '#8fa4ff', [34, 90], 0.39),
    m(mark(t.display, 0.75), '#03040A', '#eaf0ff', '#2563FF', [30, 90], 0.33),
    m(mark(t.finale, 0.3), '#000000', '#ffffff', '#3b6cff', [30, 90], 0.3),
    m(mark(t.exit, 1), '#05060A', '#ffffff', '#38BDF8', [30, 90], 0.0),
  ];
}
