import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReducedMotion } from './motion';

let lenis: Lenis | null = null;
let locks = 0;

/** Starts smooth scrolling. Returns a cleanup function. No-op with reduced motion. */
export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {};
  const instance = new Lenis();
  lenis = instance;
  if (locks > 0) instance.stop();
  instance.on('scroll', ScrollTrigger.update);
  const tick = (time: number) => instance.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => {
    gsap.ticker.remove(tick);
    instance.destroy();
    lenis = null;
  };
}

/** Freezes page scroll while an overlay is open. Returns the unlock function. */
export function lockScroll() {
  locks += 1;
  lenis?.stop();
  document.documentElement.style.overflow = 'hidden';
  return () => {
    locks -= 1;
    if (locks > 0) return;
    document.documentElement.style.overflow = '';
    lenis?.start();
  };
}

export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { force: true });
  else el.scrollIntoView();
  history.replaceState(null, '', `#${id}`);
  el.focus({ preventScroll: true });
}
