import { useState, type PointerEvent } from 'react';
import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { SectionShell } from '../components/ui/SectionShell';
import { Dialog } from '../components/ui/Dialog';
import { Facts } from '../components/ui/Facts';
import { Magnetic } from '../components/ui/Magnetic';

export function Resume({ section }: { section: Section }) {
  const [preview, setPreview] = useState(false);
  const { summary, file, previewFile, facts } = portfolio.resume;
  const previewSrc = previewFile ?? file;

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`);
  };

  return (
    <SectionShell section={section} className="!pt-12 md:!pt-16">
      <div data-reveal>
        <div className="relative lg:mr-[14%]">
          <div className="resume-orb resume-orb-top" aria-hidden="true" />
          <div className="resume-orb resume-orb-bottom" aria-hidden="true" />
          <div className="dossier relative z-10 p-7 md:p-14" onPointerMove={track}>
          <p className="font-display text-[clamp(1.75rem,4vw,3.25rem)] leading-tight font-bold">{portfolio.identity.name}</p>
          <p className="meta mt-3 text-cyan">{portfolio.identity.role}</p>
          {summary.map((s) => (
            <p key={s} className="mt-6 max-w-prose text-muted">
              {s}
            </p>
          ))}
          <Facts items={facts} className="mt-10" />
          <div className="mt-10 flex flex-wrap gap-3 border-t border-line pt-8">
            <Magnetic>
              <a className="btn btn-primary" href={file} download>
                Download PDF
              </a>
            </Magnetic>
            <Magnetic>
              <button type="button" className="btn" onClick={() => setPreview(true)}>
                Preview resume
              </button>
            </Magnetic>
          </div>
        </div>
        </div>
      </div>
      <Dialog title="Resume preview" open={preview} onClose={() => setPreview(false)}>
        <iframe src={previewSrc} title="Resume preview" className="h-[74vh] w-full rounded-lg border border-line bg-[#090a0a]" />
        <p className="mt-4 text-sm text-muted">
          Preview not showing?{' '}
          <a className="text-cyan underline" href={previewSrc} target="_blank" rel="noreferrer">
            Open resume in a new tab
          </a>
          .
        </p>
      </Dialog>
    </SectionShell>
  );
}
