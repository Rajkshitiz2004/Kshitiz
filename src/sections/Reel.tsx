import { useLayoutEffect, useRef, useState } from 'react';
import { portfolio } from '../data/portfolio.config';
import { gsap, SplitText, MOTION_OK } from '../lib/motion';
import { Dialog } from '../components/ui/Dialog';
import { Schematic } from '../components/ui/Schematic';

/**
 * Scroll story leading into the projects: a line draws itself while a small tilted
 * card grows into a full-width reel panel and its words rise in.
 */
export function Reel() {
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const reel = portfolio.reel;

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const words = SplitText.create(q('[data-word]'), { type: 'chars', mask: 'chars' });
      gsap
        .timeline({ scrollTrigger: { trigger: el, start: 'top 70%', end: 'bottom bottom', scrub: 0.5 } })
        .fromTo(
          q('.reel-panel'),
          { scale: 0.34, xPercent: -28, yPercent: 8, rotationX: 24, rotationY: -18, rotationZ: -4, transformPerspective: 1200 },
          { scale: 1, xPercent: 0, yPercent: 0, rotationX: 0, rotationY: 0, rotationZ: 0, ease: 'power1.inOut', duration: 1 },
        )
        .from(words.chars, { yPercent: 110, stagger: 0.02, duration: 0.25 }, 0.7)
        .to({}, { duration: 0.2 });
      return () => words.revert();
    });
    return () => mm.revert();
  }, []);

  if (!reel) return null;
  const [first, second] = reel.words;

  return (
    <div ref={root} className="reel relative z-10">
      <div className="reel-stage" data-pipeline-reel>
        <div className="reel-panel frame">
          {reel.video ? (
            <video src={reel.video} className="absolute inset-0 h-full w-full object-cover" autoPlay muted loop playsInline aria-hidden="true" />
          ) : (
            <div className="absolute inset-0">
              <Schematic seed={5} />
            </div>
          )}
          <div className="reel-title">
            <span data-word>{first}</span>
            <button type="button" className="reel-play" aria-label={`${first} ${second}`} disabled={!reel.video} onClick={() => setPlaying(true)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
              </svg>
            </button>
            <span data-word>{second}</span>
          </div>
        </div>
      </div>
      <Dialog title={`${first} ${second}`} open={playing} onClose={() => setPlaying(false)}>
        <video src={reel.video} className="w-full" controls autoPlay playsInline />
      </Dialog>
    </div>
  );
}
