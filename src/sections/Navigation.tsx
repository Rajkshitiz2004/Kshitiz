import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { portfolio } from '../data/portfolio.config';
import { sections, hasSection } from '../lib/sections';
import { gsap, ScrollTrigger } from '../lib/motion';
import { scrollToSection } from '../lib/scroll';
import { Dialog } from '../components/ui/Dialog';
import { Magnetic } from '../components/ui/Magnetic';
import { useLoading } from '../lib/ready';

export function Navigation() {
  const [active, setActive] = useState<string>(sections[0]?.id ?? '');
  const [menu, setMenu] = useState(false);
  const progress = useRef<HTMLDivElement>(null);
  // The skills section is rebuilt if its 3D scene fails.
  const journey = useLoading().journey === 'failed';

  useEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          if (progress.current) progress.current.style.transform = `scaleX(${self.progress})`;
        },
      });
    });
    // Active section: whichever crosses the middle of the viewport.
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => e.isIntersecting && setActive((e.target as HTMLElement).dataset.nav ?? e.target.id)),
      { rootMargin: '-50% 0px -50% 0px' },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    // Lead-in scenes count as part of the section they introduce.
    document.querySelectorAll('[data-nav]').forEach((el) => observer.observe(el));
    return () => {
      ctx.revert();
      observer.disconnect();
    };
  }, [journey]);

  const go = (id: string) => (e: MouseEvent) => {
    e.preventDefault();
    setMenu(false);
    // Wait for the menu to close and release the scroll lock.
    requestAnimationFrame(() => scrollToSection(id));
  };

  const links = (mobile: boolean) =>
    sections.map((s) => {
      const current = active === s.id;
      return (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            onClick={go(s.id)}
            aria-current={current ? 'location' : undefined}
            className={`meta flex items-baseline gap-2 rounded-full transition-colors hover:text-ink ${current ? 'glass-pill text-ink' : 'text-ink/75'} ${mobile ? 'px-4 py-3 text-base' : 'px-3 py-2'}`}
          >
            <span className={current ? 'text-cyan' : ''}>{s.number}</span>
            <span className={mobile || current ? '' : 'sr-only'}>{s.navLabel}</span>
          </a>
        </li>
      );
    });

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 md:px-5">
      <nav aria-label="Main" className={`glass-nav pointer-events-auto relative mx-auto flex h-14 max-w-[90rem] items-center justify-between gap-4 overflow-hidden rounded-full pr-2 ${portfolio.identity.avatar ? 'pl-2.5' : 'pl-6'}`}>
        <a href={`#${sections[0]?.id}`} onClick={go(sections[0]?.id ?? '')} className="font-display flex min-w-0 items-center gap-3 font-bold">
          {portfolio.identity.avatar && (
            <img
              src={portfolio.identity.avatar}
              alt=""
              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/25"
            />
          )}
          <span className="truncate">{portfolio.identity.name}</span>
        </a>
        <ul className="hidden items-center gap-1 lg:flex">{links(false)}</ul>
        <div className="flex shrink-0 gap-2">
          {hasSection('contact') && (
            <span className="max-sm:hidden">
              <Magnetic>
                <a className="btn btn-small" href="#contact" onClick={go('contact')}>
                  Contact
                </a>
              </Magnetic>
            </span>
          )}
          <button type="button" className="btn btn-small lg:hidden" aria-haspopup="dialog" onClick={() => setMenu(true)}>
            Menu
          </button>
        </div>
        <div ref={progress} className="absolute inset-x-6 bottom-0 h-px origin-left bg-cyan" style={{ transform: 'scaleX(0)' }} aria-hidden="true" />
      </nav>
      <Dialog title="Sections" open={menu} onClose={() => setMenu(false)} variant="drawer">
        <ul>{links(true)}</ul>
      </Dialog>
    </header>
  );
}
