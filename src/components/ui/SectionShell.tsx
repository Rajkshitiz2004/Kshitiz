import { useRef, type ReactNode } from 'react';
import { useReveal } from '../../hooks/useReveal';
import type { Section } from '../../lib/sections';

/** Landmark, numbered heading and scroll reveals shared by sections 02 onwards. */
interface Props {
  section: Section;
  /** Letter-by-letter heading entrance. */
  split?: boolean;
  className?: string;
  children: ReactNode;
}

export function SectionShell({ section, split, className = '', children }: Props) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <section
      ref={ref}
      id={section.id}
      tabIndex={-1}
      aria-labelledby={`${section.id}-heading`}
      className={`relative z-10 mx-auto w-full max-w-[90rem] px-5 py-24 outline-none md:px-10 md:py-36 ${className}`}
    >
      <header data-reveal className="mb-14 flex items-baseline gap-5 border-t border-line pt-5">
        <span className="meta text-cyan" aria-hidden="true">
          {section.number}
        </span>
        <h2 id={`${section.id}-heading`} data-split={split || undefined} className={`font-display font-bold ${split ? 'text-[clamp(2rem,6vw,5rem)] leading-tight' : 'text-xl md:text-2xl'}`}>
          {section.heading}
        </h2>
      </header>
      {children}
    </section>
  );
}
