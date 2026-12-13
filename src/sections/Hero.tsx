import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import { portfolio } from '../data/portfolio.config';
import { hasSection, type Section } from '../lib/sections';
import { gsap, MOTION_OK, duration, stagger } from '../lib/motion';
import { scrollToSection } from '../lib/scroll';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { Facts } from '../components/ui/Facts';
import { Magnetic } from '../components/ui/Magnetic';
import { GraphicsBoundary } from '../components/ui/GraphicsBoundary';
import { settle, useLoading } from '../lib/ready';

const Cluster = lazy(() => import('../components/three/Cluster'));

export function Hero({ section, ready }: { section: Section; ready: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const compact = useMediaQuery('(max-width: 1023px)');
  const animate = useMediaQuery(MOTION_OK);
  const failed = useLoading().hero === 'failed';
  const { hero, identity } = portfolio;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const q = gsap.utils.selector(el);
    const mm = gsap.matchMedia();
    mm.add(MOTION_OK, () => {
      const tl = gsap
        .timeline({ paused: !ready })
        .from(q('[data-line]'), { yPercent: 110, duration: duration.slow, stagger: stagger * 1.5 })
        .from(q('[data-intro]'), { opacity: 0, y: 24, stagger }, '-=0.6');
      gsap.to(q('[data-copy]'), {
        yPercent: -18,
        opacity: 0.2,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      });
      return () => void tl.kill();
    });
    return () => mm.revert();
  }, [ready]);

  const cta = [hero.primaryCta, hero.secondaryCta].filter((c) => hasSection(c.target));

  return (
    <section ref={ref} id={section.id} tabIndex={-1} aria-labelledby="hero-heading" className="relative flex min-h-svh flex-col justify-end overflow-hidden outline-none">
      <div className="absolute inset-0 opacity-70 lg:opacity-100" aria-hidden="true">
        {!failed && (
          <GraphicsBoundary onError={() => settle('hero', 'failed')}>
            <Suspense fallback={null}>
              <Cluster compact={compact} animate={animate} onReady={() => settle('hero')} />
            </Suspense>
          </GraphicsBoundary>
        )}
      </div>
      {/* Keeps the headline and intro readable over the 3D pieces. */}
      <div className="hero-scrim pointer-events-none absolute inset-0" aria-hidden="true" />
      <span className="crosshair top-[18%] left-[8%]" aria-hidden="true" />
      <span className="crosshair top-[26%] right-[7%]" aria-hidden="true" />
      <span className="crosshair bottom-[30%] left-[52%] max-md:hidden" aria-hidden="true" />

      <div data-copy className="hero-copy pointer-events-none relative mx-auto w-full max-w-[90rem] px-5 pt-28 pb-8 md:px-10">
        <p data-intro className="meta mb-6 text-cyan">
          {identity.role}
        </p>
        <h1 id="hero-heading" className="font-display text-[clamp(1.6rem,6vw,6rem)] leading-[1.02] font-extrabold">
          <span className="sr-only">{identity.name}: </span>
          {hero.headline.map((line, i) => (
            <span key={line} className={`block overflow-hidden pb-1 ${i % 2 ? 'md:pl-[9vw]' : ''}`}>
              <span data-line className="block">
                {line}
              </span>
            </span>
          ))}
        </h1>
        <div className="mt-10 flex flex-col gap-10 border-t border-line pt-8 lg:flex-row lg:items-end lg:justify-between">
          <div data-intro className="max-w-md">
            <p className="text-muted">{hero.intro}</p>
            <div className="pointer-events-auto mt-6 flex flex-wrap gap-3">
              {cta.map((c, i) => (
                <Magnetic key={c.target}>
                  <a
                    className={`btn ${i === 0 ? 'btn-primary' : ''}`}
                    href={`#${c.target}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(c.target);
                    }}
                  >
                    {c.label}
                  </a>
                </Magnetic>
              ))}
            </div>
          </div>
          <div data-intro>
            <Facts items={identity.facts} />
          </div>
        </div>
        <p data-intro className="meta mt-8 flex items-center gap-3 text-muted">
          <span className="scroll-cue" aria-hidden="true" />
          Scroll to explore
        </p>
      </div>
    </section>
  );
}
