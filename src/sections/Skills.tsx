import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { SectionShell } from '../components/ui/SectionShell';
import { skillIcon } from '../lib/skillIcons';

function Logo({ name }: { name: string }) {
  const icon = skillIcon(name);
  if (!icon) return null;
  return (
    <svg viewBox="0 0 24 24" className="mr-2 inline-block h-[1.1em] w-[1.1em] align-[-0.2em]" fill={icon.colour} aria-hidden="true">
      <path d={icon.path} />
    </svg>
  );
}

/** Plain list shown instead of the 3D flight when motion or WebGL is unavailable. */
export function Skills({ section }: { section: Section }) {
  return (
    <SectionShell section={section}>
      {portfolio.skills.map((category) => (
        <div key={category.name} className="grid gap-3 border-b border-line py-6 md:grid-cols-[13rem_1fr]">
          <h3 className="font-display font-bold">{category.name}</h3>
          <ul className="meta flex flex-wrap gap-2">
            {category.items.map((skill) => (
              <li key={skill} className="tag">
                <Logo name={skill} />
                {skill}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </SectionShell>
  );
}
