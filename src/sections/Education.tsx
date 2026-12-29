import { useLayoutEffect, useRef } from 'react';
import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { gsap, ScrollTrigger, MOTION_OK } from '../lib/motion';
import { SectionShell } from '../components/ui/SectionShell';

export function Education({ section }: { section: Section }) {
  const timeline = useRef<HTMLDivElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const entries = portfolio.education;

  useLayoutEffect(() => {
    const el = timeline.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      gsap.fromTo(beam.current, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 60%', end: 'bottom 60%', scrub: true } });
      el.querySelectorAll('li.milestone').forEach((item) => {
        ScrollTrigger.create({ trigger: item, start: 'top 60%', toggleClass: 'is-lit', end: 'max' });
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <SectionShell section={section}>
      {!entries.length && <p className="text-muted">Education details will appear here once added.</p>}
      <div ref={timeline} className="timeline relative lg:ml-[4%]">
        <div className="absolute top-0 bottom-0 left-3 w-px bg-line" aria-hidden="true">
          <div ref={beam} className="beam h-full w-full origin-top" />
        </div>
        <ol className="space-y-20">
          {entries.map((e) => (
            <li key={`${e.degree}-${e.institution}`} className="milestone relative pl-14">
              <span className="orbit-node" aria-hidden="true" />
              <div data-reveal className="project-glass max-w-3xl rounded-2xl p-6 md:p-8">
                <p className="meta text-cyan">{e.duration}</p>
                <h3 className="font-display mt-3 text-[clamp(1.4rem,3vw,2.5rem)] leading-tight font-bold">{e.degree}</h3>
                <p className="mt-2 text-lg">{e.institution}</p>
                {e.details && <p className="mt-4 max-w-prose text-muted">{e.details}</p>}
                {!!e.coursework?.length && (
                  <ul className="meta mt-5 flex flex-wrap gap-2" aria-label="Coursework and highlights">
                    {e.coursework.map((c) => (
                      <li key={c} className="tag">
                        {c}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </SectionShell>
  );
}
