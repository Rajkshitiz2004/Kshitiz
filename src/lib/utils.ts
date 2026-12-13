export const isPlaceholder = (value: string) => value.startsWith('[');
export const pad = (n: number) => String(n).padStart(2, '0');

/** 0 before `from`, 1 after `to`, eased in between. */
export function ramp(value: number, from: number, to: number) {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}
