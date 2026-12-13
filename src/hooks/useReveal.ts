import { useLayoutEffect, type RefObject } from 'react';
import { gsap, ScrollTrigger, SplitText, MOTION_OK, duration, stagger } from '../lib/motion';

/**
 * Scroll reveals inside `root`:
 *   data-reveal        fades and rises
 *   data-reveal="scale" scales in (previews)
 *   data-parallax="40" drifts by that many pixels while its section passes
 *   data-split         letters rise one by one
 *   data-bend          swings up into place, then leans with scroll speed
 */
export function useReveal(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      el.querySelectorAll<HTMLElement>('[data-reveal]').forEach((node, i) => {
        const scale = node.dataset.reveal === 'scale';
        gsap.from(node, {
          opacity: 0,
          y: scale ? 0 : 36,
          scale: scale ? 0.92 : 1,
          duration: duration.slow,
          delay: (i % 3) * stagger,
          scrollTrigger: { trigger: node, start: 'top 88%', once: true },
        });
      });
    });
    mm.add(MOTION_OK, () => {
      const splits = [...el.querySelectorAll<HTMLElement>('[data-split]')].map((node) => {
        const split = SplitText.create(node, { type: 'words,chars', mask: 'chars' });
        gsap.from(split.chars, {
          yPercent: 110,
          stagger: 0.02,
          scrollTrigger: { trigger: node, start: 'top 90%', once: true },
        });
        return split;
      });

      const bent = [...el.querySelectorAll<HTMLElement>('[data-bend]')];
      bent.forEach((node) => {
        gsap.fromTo(
          node,
          { y: 90, rotationX: 38, scale: 0.86, transformPerspective: 1100, transformOrigin: '50% 100%' },
          { y: 0, rotationX: 0, scale: 1, ease: 'power1.out', scrollTrigger: { trigger: node.parentElement, start: 'top bottom', end: 'top 45%', scrub: 0.4 } },
        );
      });
      if (bent.length) {
        const lean = bent.map((node) => gsap.quickTo(node, 'skewY', { duration: 0.5, ease: 'power3' }));
        const settle = gsap.delayedCall(0.12, () => lean.forEach((to) => to(0))).pause();
        const clamp = gsap.utils.clamp(-5, 5);
        ScrollTrigger.create({
          trigger: el,
          onUpdate: (self) => {
            const amount = clamp(self.getVelocity() / -450);
            lean.forEach((to) => to(amount));
            settle.restart(true);
          },
        });
      }
      return () => splits.forEach((s) => s.revert());
    });
    mm.add(`${MOTION_OK} and (min-width: 768px)`, () => {
      el.querySelectorAll<HTMLElement>('[data-parallax]').forEach((node) => {
        const distance = Number(node.dataset.parallax);
        gsap.fromTo(
          node,
          { y: distance },
          { y: -distance, ease: 'none', scrollTrigger: { trigger: el, scrub: true } },
        );
      });
    });
    return () => mm.revert();
  }, [root]);
}
