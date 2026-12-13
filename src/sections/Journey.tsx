import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { portfolio } from '../data/portfolio.config';
import { createTimeline, mark, tunnelLayout, within, zoneAt } from '../lib/journey';
import { gsap, ScrollTrigger, MOTION_OK } from '../lib/motion';
import { scrollToSection } from '../lib/scroll';
import type { Section } from '../lib/sections';
import { ramp } from '../lib/utils';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { Skills } from './Skills';
import { GraphicsBoundary } from '../components/ui/GraphicsBoundary';
import { hasWebGL, settle, useLoading } from '../lib/ready';

const DiveScene = lazy(() => import('../components/three/DiveScene'));

interface Props {
  /** The skills section. */
  section: Section;
  /** The section the boy lands in, when Education follows Skills. */
  next?: Section;
  children?: ReactNode;
}

/** Large text that shrinks so even its longest word fits the screen. */
function Words({ text, className }: { text: string; className: string }) {
  // Very long unbroken words, such as placeholders, may also wrap after underscores.
  const words = text.split(' ').flatMap((w) => (w.length > 14 ? w.split(/(?<=_)/) : [w]));
  const longest = Math.max(...words.map((w) => w.length));
  return (
    <p className={className} style={{ fontSize: `min(clamp(1.75rem, 8vw, 8rem), ${92 / (longest * 1.15)}vw, 11svh)` }}>
      {words.map((word, i) => (
        <span key={i} className="word-mask">
          <span data-word className="inline-block">
            {word}
          </span>
        </span>
      ))}
    </p>
  );
}

/**
 * One pinned 3D canvas behind the skills flight and the section after it: the boy
 * dives through a tunnel and a series of worlds, bursts out of a screen, and lands.
 * Without motion or WebGL it is a plain skills list followed by that section.
 */
export function Journey({ section, next, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const headline = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const landingSpot = useRef<HTMLDivElement>(null);
  const runway = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const runOff = useRef(false);
  const [active, setActive] = useState(false);
  const [zone, setZone] = useState(-1);
  const motion = useMediaQuery(MOTION_OK);
  const compact = useMediaQuery('(max-width: 767px)');
  const beside = useMediaQuery('(min-width: 1024px)');

  const { dive, skills } = portfolio;
  const loading = useLoading();
  const enabled = !!dive && skills.length > 0 && motion && hasWebGL && loading.journey !== 'failed';
  // Text inside the scene is painted once, so it waits for the fonts.
  const fontsSettled = loading.fonts !== 'pending';
  const counts = useMemo(() => skills.map((c) => c.items.length), [skills]);
  const layout = useMemo(() => tunnelLayout(counts, compact), [counts, compact]);
  const timeline = useMemo(
    () => createTimeline(skills.length, counts.reduce((sum, n) => sum + n, 0), compact),
    [skills.length, counts, compact],
  );

  useEffect(() => {
    const el = root.current;
    if (!enabled || !el) return;
    // The canvas exists from the start; it only animates while visible.
    const seen = new IntersectionObserver(([e]) => setActive(!!e?.isIntersecting));
    seen.observe(el);
    return () => seen.disconnect();
  }, [enabled]);

  useLayoutEffect(() => {
    const el = flight.current;
    if (!enabled || !el) return;
    const T = timeline;
    const update = (p: number) => {
      progress.current = p;
      const s = p * T.total;

      // Scene 2: words slide in from either side, then grow and part.
      const front = headline.current;
      if (front) {
        const enter = ramp(within(T.portal, s), 0.12, 0.55);
        const leave = within(T.shrink, s);
        front.style.opacity = String(ramp(within(T.portal, s), 0.1, 0.3) * (1 - ramp(leave, 0, 0.6)));
        front.style.transform = `scale(${1 + leave * 0.7})`;
        front.querySelectorAll<HTMLElement>('[data-word]').forEach((word, i) => {
          word.style.transform = `translateX(${(i % 2 ? 1 : -1) * ((1 - enter) * 60 + leave * 30)}%) translateY(${(1 - enter) * 100}%)`;
        });
      }
      // Scene 9: the closing line rises into place and holds.
      const end = closing.current;
      if (end) {
        const rise = within([mark(T.finale, 0.42), mark(T.finale, 0.66)], s);
        end.style.opacity = String(ramp(rise, 0, 0.2) * (1 - ramp(within(T.exit, s), 0, 0.45)));
        end.querySelectorAll<HTMLElement>('[data-word]').forEach((word, i) => {
          word.style.transform = `translateY(${(1 - ramp(rise, i * 0.08, 0.6 + i * 0.08)) * 110}%)`;
        });
      }

      if (skip.current) skip.current.style.visibility = p > 0.001 && s < T.exit[0] ? 'visible' : 'hidden';
      const u = within(T.tunnel, s);
      setZone(u > 0.01 && u < layout.end ? zoneAt(layout, u).index : -1);
    };
    const triggers = [
      ScrollTrigger.create({
        trigger: el,
        start: 'top 70%',
        end: 'bottom 40%',
        onUpdate: (self) => update(self.progress),
        onRefresh: (self) => update(self.progress),
      }),
      ScrollTrigger.create({
        trigger: runway.current,
        // Narrow screens wait until the gap under the section is well in view.
        start: beside ? 'top 68%' : 'top 55%',
        end: 'max',
        onToggle: (self) => (runOff.current = self.isActive),
        onRefresh: (self) => (runOff.current = self.isActive),
      }),
    ];
    // Sections below were measured before this one grew.
    const id = gsap.delayedCall(0.1, () => ScrollTrigger.refresh());
    return () => {
      id.kill();
      triggers.forEach((t) => t.kill());
    };
  }, [enabled, timeline, layout, beside]);

  if (!enabled) {
    return (
      <>
        <Skills section={section} />
        {children}
      </>
    );
  }
  const current = skills[zone];
  const words = dive.lines.join(' ');

  return (
    <div ref={root} className="relative">
      <div className="sticky top-0 -mb-[100svh] h-svh overflow-hidden">
        <div className="absolute inset-0" aria-hidden="true">
          {fontsSettled && (
            <GraphicsBoundary onError={() => settle('journey', 'failed')}>
              <Suspense fallback={null}>
                <DiveScene
                  active={active}
                  onReady={() => settle('journey')}
                  progress={progress}
                  timeline={timeline}
                  skills={skills}
                  layout={layout}
                  headline={words}
                  compact={compact}
                  runOff={runOff}
                  landingSpot={landingSpot}
                  runway={runway}
                />
              </Suspense>
            </GraphicsBoundary>
          )}
        </div>

        <div ref={headline} className="pointer-events-none absolute inset-x-0 bottom-[14svh] px-4" style={{ opacity: 0 }} aria-hidden="true">
          <Words text={words} className="journey-words" />
        </div>
        <div ref={closing} className="pointer-events-none absolute inset-x-0 bottom-[12svh] px-4" style={{ opacity: 0 }} aria-hidden="true">
          <Words text={dive.finalHeadline} className="journey-words" />
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 md:p-10">
          <div className="min-w-0" aria-hidden="true">
            {current && (
              <div key={current.name} className="dive-caption">
                <p className="meta text-cyan">
                  {zone + 1} of {skills.length}
                </p>
                <p className="font-display text-[clamp(1.25rem,3.4vw,2.75rem)] leading-tight font-bold">{current.name}</p>
              </div>
            )}
          </div>
          <button
            ref={skip}
            type="button"
            className="btn btn-small shrink-0 bg-obsidian/60"
            style={{ visibility: 'hidden' }}
            onClick={() => scrollToSection(next?.id ?? section.id)}
          >
            {next ? `Skip to ${next.navLabel.toLowerCase()}` : 'Back to start of skills'}
          </button>
        </div>
      </div>

      {/* Scroll length for the journey. Carries its content as text for screen readers. */}
      <div ref={flight} id={section.id} tabIndex={-1} className="outline-none" style={{ height: `${timeline.total - 30}svh` }}>
        <div className="sr-only">
          <h2>{section.heading}</h2>
          <p>{words}</p>
          <ul>
            {skills.map((c) => (
              <li key={c.name}>
                {c.name}: {c.items.join(', ')}
              </li>
            ))}
          </ul>
          <p>{dive.finalHeadline}</p>
        </div>
      </div>

      <div className="relative lg:[&_.timeline]:max-w-[58%]">
        {next && <div ref={landingSpot} className="pointer-events-none h-[52svh] lg:hidden" aria-hidden="true" />}
        {children}
      </div>
      <div
        ref={runway}
        data-nav={next?.id ?? section.id}
        className={`pointer-events-none ${next ? 'h-[42svh] lg:h-8' : 'h-[58svh] lg:h-[42svh]'}`}
        aria-hidden="true"
      >
        {!next && <div ref={landingSpot} className="h-[52svh]" />}
      </div>
    </div>
  );
}
