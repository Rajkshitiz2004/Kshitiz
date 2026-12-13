/**
 * What has to finish before the site opens. Each task ends as done or failed;
 * a failed graphics task leaves that 3D scene out so the site can still open.
 */
import { useSyncExternalStore } from 'react';
import { portfolio } from '../data/portfolio.config';
import { prefersReducedMotion } from './motion';

export type Task = 'fonts' | 'images' | 'hero' | 'journey' | 'contact';
export type Status = Partial<Record<Task, 'pending' | 'done' | 'failed'>>;

/** Give up on anything still pending after this long with the tab visible. */
const TIMEOUT_MS = 15000;

export const hasWebGL = !!document.createElement('canvas').getContext('webgl2');

const enabled = (id: string) => portfolio.sections.some((s) => s.id === id && s.enabled !== false);
const images = [portfolio.background, ...portfolio.projects.map((p) => p.preview), portfolio.about.avatar?.src].filter(
  (src): src is string => !!src,
);

let status: Status = { fonts: 'pending' };
if (images.length) status.images = 'pending';
if (hasWebGL && enabled('hero')) status.hero = 'pending';
if (hasWebGL && enabled('skills') && portfolio.dive && portfolio.skills.length && !prefersReducedMotion()) {
  status.journey = 'pending';
}
// The boy from the journey comes back here.
if (hasWebGL && enabled('contact') && portfolio.dive) status.contact = 'pending';

const listeners = new Set<() => void>();

export function settle(task: Task, result: 'done' | 'failed' = 'done') {
  // Failure can arrive late, for example a scene crashing after it loaded.
  if (!status[task] || status[task] === result || (result === 'done' && status[task] !== 'pending')) return;
  status = { ...status, [task]: result };
  listeners.forEach((notify) => notify());
}

export const useLoading = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => status,
  );

void Promise.all(
  ['800 1em "Syne Variable"', '400 1em "Inter Variable"', '600 1em "JetBrains Mono Variable"'].map((f) =>
    document.fonts.load(f),
  ),
).then(
  () => settle('fonts'),
  () => settle('fonts', 'failed'),
);

if (images.length) {
  void Promise.all(
    images.map((src) => {
      const image = new Image();
      image.src = src;
      return image.decode();
    }),
  ).then(
    () => settle('images'),
    () => settle('images', 'failed'),
  );
}

let waited = 0;
const watchdog = window.setInterval(() => {
  // A background tab draws no frames, so that time doesn't count.
  if (!document.hidden) waited += 250;
  const pending = (Object.keys(status) as Task[]).filter((task) => status[task] === 'pending');
  if (pending.length && waited < TIMEOUT_MS) return;
  window.clearInterval(watchdog);
  pending.forEach((task) => settle(task, 'failed'));
}, 250);
