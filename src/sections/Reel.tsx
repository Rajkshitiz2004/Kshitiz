import { useLayoutEffect, useRef } from 'react';
import { portfolio } from '../data/portfolio.config';
import { gsap, MOTION_OK } from '../lib/motion';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { Schematic } from '../components/ui/Schematic';

/**
 * Scroll story leading into the projects: a tilted card grows into a full-width
 * reel panel playing the loop directly inline.
 */
export function Reel() {
  const root = useRef<HTMLDivElement>(null);
  const animate = useMediaQuery(MOTION_OK);
  const reel = portfolio.reel;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top 70%', end: 'bottom bottom', scrub: 0.5 } })
        .fromTo(
          q('.reel-panel'),
          { scale: 0.34, xPercent: -28, yPercent: 8, rotationX: 24, rotationY: -18, rotationZ: -4, transformPerspective: 1200 },
          { scale: 1, xPercent: 0, yPercent: 0, rotationX: 0, rotationY: 0, rotationZ: 0, ease: 'power1.inOut', duration: 1 },
        )
        .to({}, { duration: 0.2 });
    });
    return () => mm.revert();
  }, []);

  if (!reel) return null;

  return (
    <div ref={root} className="reel relative z-10">
      <div className="reel-stage" data-pipeline-reel>
        <div className="reel-panel frame">
          {reel.video ? (
            <video
              src={reel.video}
              className="absolute inset-0 h-full w-full object-cover"
              autoPlay={animate}
              muted
              loop
              playsInline
              aria-label="Showreel video"
            />
          ) : (
            <div className="absolute inset-0">
              <Schematic seed={5} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
