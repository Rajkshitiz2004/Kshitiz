import { useRef, useState, type PointerEvent } from 'react';
import { portfolio } from '../data/portfolio.config';
import type { Project } from '../types/portfolio';
import type { Section } from '../lib/sections';
import { scrollToSection } from '../lib/scroll';
import { pad, isPlaceholder } from '../lib/utils';
import { useTilt } from '../hooks/usePointerEffect';
import { SectionShell } from '../components/ui/SectionShell';
import { Dialog } from '../components/ui/Dialog';
import { ExternalLink } from '../components/ui/ExternalLink';
import { Schematic } from '../components/ui/Schematic';
import { WebsitePreview } from '../components/ui/WebsitePreview';

const anchor = (p: Project) => `case-${p.id}`;

function ProjectLinks({ project }: { project: Project }) {
  return (
    <>
      {project.repoUrl && <ExternalLink className="btn btn-small" href={project.repoUrl} label="GitHub" />}
      {project.liveUrl && <ExternalLink className="btn btn-small" href={project.liveUrl} label="Live demo" />}
    </>
  );
}

function Preview({ project, index, onOpen }: { project: Project; index: number; onOpen: () => void }) {
  const tilt = useRef<HTMLButtonElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  useTilt(tilt);

  const follow = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (pill.current) pill.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
  };

  const hasLiveUrl = !!project.liveUrl && !isPlaceholder(project.liveUrl);

  return (
    <button ref={tilt} type="button" onClick={onOpen} onPointerMove={follow} className="preview frame aspect-[16/10] w-full" aria-label={`View case: ${project.title}`}>
      {project.preview ? (
        <img src={project.preview} alt={project.previewAlt ?? ''} loading="lazy" className="h-full w-full object-cover" />
      ) : hasLiveUrl ? (
        <WebsitePreview url={project.liveUrl!} title={project.title} seed={index + 1} />
      ) : (
        <Schematic seed={index + 1} />
      )}
      <span ref={pill} className="cursor-pill" aria-hidden="true">
        <span>View case</span>
      </span>
    </button>
  );
}

export function Projects({ section }: { section: Section }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const projects = portfolio.projects;
  const open = projects.find((p) => p.id === openId);

  return (
    <SectionShell section={section} split>
      {!projects.length && <p className="text-muted">Projects will appear here once added.</p>}

      {projects.length > 1 && (
        <nav aria-label="Projects" className="meta mb-16 flex flex-wrap gap-x-8 gap-y-2">
          {projects.map((p, i) => (
            <a
              key={p.id}
              href={`#${anchor(p)}`}
              className="py-1 text-muted transition-colors hover:text-cyan"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(anchor(p));
              }}
            >
              {pad(i + 1)} {p.title}
            </a>
          ))}
        </nav>
      )}

      <ol data-pipeline-end className="relative z-10 space-y-28 md:space-y-44">
        {projects.map((p, i) => {
          const flipped = i % 2 === 1;
          return (
            <li key={p.id} id={anchor(p)} tabIndex={-1} className="scroll-mt-24 outline-none">
              <article className="grid items-end gap-8 lg:grid-cols-12">
                <div className={`lg:row-start-1 ${flipped ? 'lg:col-span-7 lg:col-start-6' : i % 3 === 2 ? 'lg:col-span-9' : 'lg:col-span-8'}`}>
                  <div data-bend data-pipeline-node>
                    <Preview project={p} index={i} onOpen={() => setOpenId(p.id)} />
                  </div>
                </div>
                <div className={`min-w-0 lg:row-start-1 ${flipped ? 'lg:col-span-5 lg:col-start-1' : i % 3 === 2 ? 'lg:col-span-3 lg:col-start-10' : 'lg:col-span-4 lg:col-start-9'}`}>
                  <span data-parallax="24" className="index-numeral" aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <div data-reveal className="project-glass rounded-2xl p-6 md:p-7">
                    <h3 data-split className="font-display text-[clamp(1.35rem,2vw,2rem)] leading-tight font-bold">{p.title}</h3>
                    <p className="mt-4 text-muted">{p.summary}</p>
                    <ul className="meta mt-5 flex flex-wrap gap-2" aria-label="Technology stack">
                      {p.stack.map((t) => (
                        <li key={t} className="tag">
                          {t}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-7 flex flex-wrap gap-3">
                      <button type="button" className="btn btn-small btn-primary" onClick={() => setOpenId(p.id)}>
                        View case
                      </button>
                      <ProjectLinks project={p} />
                    </div>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      <Dialog title={open?.title ?? ''} open={!!open} onClose={() => setOpenId(null)} variant="drawer">
        {open && (
          <>
            {open.liveUrl && !isPlaceholder(open.liveUrl) && (
              <div className="frame mb-6 aspect-[16/10] w-full">
                <WebsitePreview
                  url={open.liveUrl}
                  title={open.title}
                  seed={projects.findIndex((p) => p.id === open.id) + 1}
                  interactive
                />
              </div>
            )}
            <p className="text-lg">{open.summary}</p>
            {open.details?.map((d) => (
              <p key={d} className="mt-4 text-muted">
                {d}
              </p>
            ))}
            {!!open.architecture?.length && (
              <>
                <h4 className="font-display mt-10 mb-4 text-lg font-bold">System architecture</h4>
                <ol className="flow">
                  {open.architecture.map((layer) => (
                    <li key={layer} className="glass meta p-4">
                      {layer}
                    </li>
                  ))}
                </ol>
              </>
            )}
            <h4 className="font-display mt-10 mb-4 text-lg font-bold">Stack</h4>
            <ul className="meta flex flex-wrap gap-2">
              {open.stack.map((t) => (
                <li key={t} className="tag">
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3">
              <ProjectLinks project={open} />
            </div>
          </>
        )}
      </Dialog>
    </SectionShell>
  );
}
