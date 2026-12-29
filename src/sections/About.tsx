import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { SectionShell } from '../components/ui/SectionShell';
import { Facts } from '../components/ui/Facts';

export function About({ section }: { section: Section }) {
  const { statement, description, focusAreas, avatar, facts } = portfolio.about;
  return (
    <SectionShell section={section}>
      <p data-pipeline-origin data-reveal className="font-display relative z-10 max-w-5xl text-[clamp(1.75rem,4.6vw,4rem)] leading-[1.12] font-bold">
        {statement}
      </p>
      <div className="mt-16 grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {description.map((p) => (
            <p key={p} data-reveal className="mb-5 max-w-prose text-muted">
              {p}
            </p>
          ))}
          <div data-reveal>
            <Facts items={facts} className="mt-8" />
          </div>
          {avatar && (
            <figure data-parallax="30" className="frame mt-12 aspect-[4/5] max-w-64">
              {avatar.src ? (
                <img src={avatar.src} alt={avatar.alt} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <div className="meta grid h-full place-items-center p-4 text-center text-muted">{avatar.alt}</div>
              )}
            </figure>
          )}
        </div>
        <ul className="relative z-10 lg:col-span-6 lg:col-start-7">
          {focusAreas.map((area, i) => (
            <li key={area.title} data-reveal className={`project-glass mb-4 rounded-2xl p-6 md:p-8 ${i % 2 ? 'md:ml-16' : ''}`}>
              <h3 className="font-display text-xl font-bold">{area.title}</h3>
              <p className="mt-3 text-muted">{area.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </SectionShell>
  );
}
