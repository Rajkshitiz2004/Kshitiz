import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { portfolio } from '../data/portfolio.config';
import type { Section } from '../lib/sections';
import { SectionShell } from '../components/ui/SectionShell';
import { ExternalLink } from '../components/ui/ExternalLink';
import { Magnetic } from '../components/ui/Magnetic';
import { GraphicsBoundary } from '../components/ui/GraphicsBoundary';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { MOTION_OK } from '../lib/motion';
import { hasWebGL, settle, useLoading } from '../lib/ready';

const ContactBoy = lazy(() => import('../components/three/ContactBoy'));

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'message', label: 'Message', type: 'textarea', autoComplete: 'off' },
] as const;

type Field = (typeof FIELDS)[number]['name'];
type Values = Record<Field, string>;
const EMPTY: Values = { name: '', email: '', message: '' };

function validate(v: Values) {
  const errors: Partial<Values> = {};
  if (!v.name.trim()) errors.name = 'Enter your name.';
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) errors.email = 'Enter an email address like name@example.com.';
  if (v.message.trim().length < 10) errors.message = 'Write at least 10 characters.';
  return errors;
}

export function Contact({ section }: { section: Section }) {
  const { headline, intro, email, socials, photo, formEndpoint } = portfolio.contact;
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [toast, setToast] = useState('');
  const [sending, setSending] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const compact = useMediaQuery('(max-width: 1023px)');
  const animate = useMediaQuery(MOTION_OK);
  const failed = useLoading().contact === 'failed';
  const boy = hasWebGL && !!portfolio.dive && !failed;

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setToast('Email copied');
    } catch {
      setToast('Copying failed. Select the address and copy it manually.');
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    const first = FIELDS.find((f) => found[f.name]);
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first.name}"]`)?.focus();
      return;
    }
    if (!formEndpoint) {
      const body = `${values.message}\n\n${values.name}\n${values.email}`;
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Portfolio message from ${values.name}`)}&body=${encodeURIComponent(body)}`;
      setToast('Opening your mail app');
      return;
    }
    setSending(true);
    try {
      const res = await fetch(formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error(String(res.status));
      setValues(EMPTY);
      setToast('Message sent');
    } catch {
      setToast('Message not sent. Try again, or email me directly.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="converge">
      <SectionShell section={section}>
        <p data-reveal className="font-display text-[clamp(2.5rem,9vw,8.5rem)] leading-[1.02] font-extrabold">
          {headline}
        </p>
        {boy && (
          <div className="contact-boy" aria-hidden="true">
            <GraphicsBoundary onError={() => settle('contact', 'failed')}>
              <Suspense fallback={null}>
                <ContactBoy compact={compact} animate={animate} onReady={() => settle('contact')} />
              </Suspense>
            </GraphicsBoundary>
          </div>
        )}
        <div className="mt-6 grid gap-14 lg:grid-cols-12">
          <div data-reveal className="min-w-0 lg:col-span-5 lg:row-start-1">
            <p className="max-w-prose text-muted">{intro}</p>
            <p className="font-display mt-8 text-xl font-bold md:text-2xl">{email}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Magnetic>
                <button type="button" className="btn" onClick={copy}>
                  Copy email
                </button>
              </Magnetic>
              <ul className="flex flex-wrap items-center gap-3">
                {socials.map((s) => (
                  <li key={s.label}>
                    <Magnetic>
                      <ExternalLink className="btn btn-small" href={s.href} label={s.label} />
                    </Magnetic>
                  </li>
                ))}
              </ul>
            </div>
            {photo && (
              <figure data-parallax="28" className="frame mt-6 aspect-[3/4] w-full max-w-sm rounded-2xl md:ml-auto">
                <img src={photo.src} alt={photo.alt} loading="lazy" className="h-full w-full object-cover object-top" />
              </figure>
            )}
          </div>

          <form ref={form} data-reveal noValidate onSubmit={submit} className="lg:col-span-6 lg:col-start-7 lg:row-start-1">
            {FIELDS.map((f) => {
              const error = errors[f.name];
              const props = {
                id: `contact-${f.name}`,
                name: f.name,
                autoComplete: f.autoComplete,
                required: true,
                value: values[f.name],
                'aria-invalid': !!error,
                'aria-describedby': error ? `contact-${f.name}-error` : undefined,
                className: 'field',
                onChange: (e: { target: { value: string } }) => {
                  setValues((v) => ({ ...v, [f.name]: e.target.value }));
                  setErrors((v) => ({ ...v, [f.name]: undefined }));
                },
              };
              return (
                <div key={f.name} className="mb-6">
                  <label htmlFor={props.id} className="meta mb-2 block text-muted">
                    {f.label}
                  </label>
                  {f.type === 'textarea' ? <textarea rows={5} {...props} /> : <input type={f.type} {...props} />}
                  {error && (
                    <p id={`contact-${f.name}-error`} className="mt-2 text-sm text-danger">
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
            <button type="submit" className="btn btn-primary" disabled={sending}>
              {sending ? 'Sending message' : 'Send message'}
            </button>
          </form>
        </div>
      </SectionShell>
      <div role="status" className="fixed right-4 bottom-4 z-50">
        {toast && <p className="max-w-xs border border-cyan bg-surface px-5 py-3 text-sm">{toast}</p>}
      </div>
    </div>
  );
}
