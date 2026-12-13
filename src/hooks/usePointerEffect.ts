import { useEffect, type RefObject } from 'react';
import { gsap, MOTION_OK, duration } from '../lib/motion';

const FINE = `${MOTION_OK} and (hover: hover) and (pointer: fine)`;

/** Runs a pointer effect only for mouse users who allow motion. */
function usePointer<T extends HTMLElement>(
  ref: RefObject<T | null>,
  setup: (el: T) => { move: (x: number, y: number, r: DOMRect) => void; leave: () => void },
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(FINE, () => {
      const { move, leave } = setup(el);
      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        move(e.clientX - r.left, e.clientY - r.top, r);
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', leave);
      return () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', leave);
        gsap.set(el, { clearProps: 'transform' });
      };
    });
    return () => mm.revert();
  }, [ref, setup]);
}

const magnetic = (el: HTMLElement) => {
  const to = (x: number, y: number) => gsap.to(el, { x, y, duration: duration.fast, overwrite: 'auto' });
  return {
    move: (x: number, y: number, r: DOMRect) => to((x - r.width / 2) * 0.25, (y - r.height / 2) * 0.35),
    leave: () => to(0, 0),
  };
};

const tilt = (el: HTMLElement) => {
  const to = (rotationX: number, rotationY: number) =>
    gsap.to(el, { rotationX, rotationY, transformPerspective: 900, overwrite: 'auto' });
  return {
    move: (x: number, y: number, r: DOMRect) => to((0.5 - y / r.height) * 8, (x / r.width - 0.5) * 8),
    leave: () => to(0, 0),
  };
};

export const useMagnetic = <T extends HTMLElement>(ref: RefObject<T | null>) => usePointer(ref, magnetic);
export const useTilt = <T extends HTMLElement>(ref: RefObject<T | null>) => usePointer(ref, tilt);
