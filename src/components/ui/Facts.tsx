import type { Fact } from '../../types/portfolio';

export function Facts({ items, className = '' }: { items: Fact[]; className?: string }) {
  if (!items.length) return null;
  return (
    <dl className={`meta flex flex-wrap gap-x-10 gap-y-4 ${className}`}>
      {items.map((f) => (
        <div key={f.label} className="min-w-0 border-l border-line pl-3">
          <dt className="text-muted">{f.label}</dt>
          <dd className="mt-1">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
