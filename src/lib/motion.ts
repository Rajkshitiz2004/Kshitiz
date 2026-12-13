import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

/** The one motion language for the site. */
export const duration = { fast: 0.25, base: 0.6, slow: 1.1 } as const;
export const ease = { out: 'power3.out', inOut: 'power3.inOut' } as const;
export const stagger = 0.08;

gsap.defaults({ duration: duration.base, ease: ease.out });

export const MOTION_OK = '(prefers-reduced-motion: no-preference)';
export const prefersReducedMotion = () => !window.matchMedia(MOTION_OK).matches;

export { gsap, ScrollTrigger, SplitText };
