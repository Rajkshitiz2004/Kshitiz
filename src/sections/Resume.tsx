import { useState, type PointerEvent } from 'react';
import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { SectionShell } from '../components/ui/SectionShell';
import { Dialog } from '../components/ui/Dialog';
import { Facts } from '../components/ui/Facts';
import { Magnetic } from '../components/ui/Magnetic';

export function Resume({ section }: { section: Section }) {
  const [preview, setPreview] = useState(false);
  const { summary, file, facts } = portfolio.resume;

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`);
  };

  return (
    <SectionShell section={section}>
      <div data-reveal>
        <div className="dossier p-7 md:p-14 lg:mr-[14%]" onPointerMove={track}>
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
      <Dialog title="Resume preview" open={preview} onClose={() => setPreview(false)}>
        <iframe src={file} title="Resume PDF" className="h-[65vh] w-full border border-line bg-white" />
        <p className="mt-4 text-sm text-muted">
          Preview not showing?{' '}
          <a className="text-cyan underline" href={file} target="_blank" rel="noreferrer">
            Open the PDF in a new tab
          </a>
          .
        </p>
      </Dialog>
    </SectionShell>
  );
}
