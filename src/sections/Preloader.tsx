import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { portfolio } from '../data/portfolio.config';
import { gsap, ease, prefersReducedMotion } from '../lib/motion';
import { lockScroll } from '../lib/scroll';
import { useLoading, type Task } from '../lib/ready';

const NAMES: Record<Task, string> = { fonts: 'fonts', images: 'images', hero: 'hero-scene', journey: 'skills-scene', contact: 'contact-scene' };
const COMMAND = portfolio.loader?.command ?? 'npm install portfolio';
const START = 'npm start';
const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const BAR = 20;
/** Shortest time the terminal stays up, so it can be read. */
const MIN_MS = 2500;
const KEY_MS = 28;

interface Clock {
  /** Time since the terminal appeared. */
  now: number;
  /** When the last package was ticked off, on the same clock. */
  finishedAt: number | null;
  /** Seconds from opening the page to everything being loaded. */
  seconds: string;
  percent: number;
}

/**
 * Boot screen styled as a package install. Every package is something the site is
 * really loading; it opens only when all of them are done or have been skipped.
 * Its styles live in index.html so the first frame shows before any code arrives.
 */
export function Preloader({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [still] = useState(prefersReducedMotion);
  const [opened] = useState(() => performance.now());
  const [clock, setClock] = useState<Clock>({ now: 0, finishedAt: null, seconds: '', percent: 0 });
  const [gone, setGone] = useState(false);
  const tasks = Object.entries(useLoading()) as [Task, 'pending' | 'done' | 'failed'][];

  const listAt = still ? 0 : COMMAND.length * KEY_MS + 150;
  const lineAt = (i: number) => listAt + (still ? 0 : 200 + i * 180);
  /** A package is ticked once it has loaded and its line has been on screen briefly. */
  const ticked = (i: number) => tasks[i]![1] !== 'pending' && clock.now >= lineAt(i) + (still ? 0 : 200);
  const count = tasks.filter((_, i) => ticked(i)).length;
  const failed = tasks.filter(([, status]) => status === 'failed').length;
  const loaded = tasks.every(([, status]) => status !== 'pending');

  const finished = clock.finishedAt !== null;
  const leaving = finished && clock.now >= Math.max(clock.finishedAt! + 900, MIN_MS);

  // Take over from the static first frame in index.html.
  useLayoutEffect(() => void document.getElementById('boot')?.remove(), []);

  useEffect(() => {
    if (gone) return;
    return lockScroll();
  }, [gone]);

  // Drives the typing, spinner and bar until the terminal starts to leave.
  const target = count / tasks.length;
  useEffect(() => {
    if (leaving) return;
    const id = window.setInterval(() => {
      const now = performance.now() - opened;
      setClock((previous) => {
        const goal = target * 100;
        const complete = target === 1;
        return {
          now,
          finishedAt: previous.finishedAt ?? (complete ? now : null),
          seconds: previous.seconds || (loaded ? (performance.now() / 1000).toFixed(1) : ''),
          percent: complete ? 100 : previous.percent + (goal - previous.percent) * (still ? 1 : 0.3),
        };
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [leaving, target, loaded, opened, still]);

  useEffect(() => {
    if (!leaving) return;
    onDone();
    if (still) {
      const id = window.setTimeout(() => setGone(true));
      return () => window.clearTimeout(id);
    }
    const tween = gsap.to(root.current, { opacity: 0, scale: 1.06, duration: 0.55, ease: ease.inOut, onComplete: () => setGone(true) });
    return () => {
      tween.kill();
    };
  }, [leaving, still, onDone]);

  if (gone) return null;

  const typed = still ? COMMAND : COMMAND.slice(0, Math.floor(clock.now / KEY_MS));
  const percent = Math.round(clock.percent);
  const filled = Math.round((clock.percent / 100) * BAR);
  const spinner = still ? '·' : SPINNER[Math.floor(clock.now / 80) % SPINNER.length];
  const starting = finished && !still ? START.slice(0, Math.floor((clock.now - clock.finishedAt! - 200) / 45) + 1) : START;

  return (
    <div ref={root} className="boot" role="status" aria-label="Loading">
      <div className="term" aria-hidden="true">
        <div className="term-bar">
          <i />
          <i />
          <i />
          <span>~/portfolio</span>
        </div>
        <div className="term-body">
          <p>
            <b>~ $</b> {typed}
            {clock.now < listAt && <span className="term-cursor" />}
          </p>
          {clock.now >= listAt && <p className="term-dim">resolving packages...</p>}
          {tasks.map(([task, status], i) =>
            clock.now < lineAt(i) ? null : (
              <p key={task}>
                {!ticked(i) ? <span className="term-wait">{spinner}</span> : status === 'failed' ? <span className="term-warn">⚠</span> : <span className="term-ok">✔</span>}{' '}
                {NAMES[task]}
                {ticked(i) && status === 'failed' && <span className="term-warn"> skipped</span>}
              </p>
            ),
          )}
          <p className="term-progress">
            <span className="term-bar-fill">[{'█'.repeat(filled)}</span>
            <span className="term-dim">{'░'.repeat(BAR - filled)}]</span> {String(percent).padStart(3, ' ')}% {count}/{tasks.length} packages
          </p>
          {finished && (
            <>
              <p className="term-ok">
                added {tasks.length - failed} packages{failed > 0 && `, ${failed} skipped,`} in {clock.seconds}s
              </p>
              <p>
                <b>~ $</b> {starting}
                <span className="term-cursor" />
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
