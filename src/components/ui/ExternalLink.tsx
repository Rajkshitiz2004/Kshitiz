import { isPlaceholder } from '../../lib/utils';

/** Placeholder hrefs render as inactive links so nothing points nowhere. */
export function ExternalLink({ href, label, className }: { href: string; label: string; className?: string }) {
  if (isPlaceholder(href)) {
    return (
      <a className={className} aria-disabled="true" title={`Add this link in the config: ${href}`}>
        {label}
      </a>
    );
  }
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
