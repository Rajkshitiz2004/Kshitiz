import { useEffect, useRef, useState } from 'react';
import { Schematic } from './Schematic';

const DESKTOP_WIDTH = 1280;
const DESKTOP_HEIGHT = 800;

interface Props {
  url: string;
  title: string;
  seed: number;
  /** Enables pointer & keyboard interaction (used inside the case-study drawer). */
  interactive?: boolean;
}

/**
 * Renders a desktop-proportioned (1280x800, 16:10) live website iframe scaled
 * to fit the preview container, with the Schematic SVG layered behind until loaded.
 */
export function WebsitePreview({ url, title, seed, interactive = false }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / DESKTOP_WIDTH);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className={`relative h-full w-full overflow-hidden bg-surface ${interactive ? '' : 'pointer-events-none'}`}
      aria-hidden={interactive ? undefined : true}
    >
      <div className={`absolute inset-0 transition-opacity duration-500 ${loaded ? 'opacity-0' : 'opacity-100'}`}>
        <Schematic seed={seed} />
      </div>

      <iframe
        src={url}
        title={`${title} live website preview`}
        loading="lazy"
        tabIndex={interactive ? 0 : -1}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoaded(true)}
        className={`absolute top-0 left-0 border-0 bg-white transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'} ${interactive ? 'pointer-events-auto' : 'pointer-events-none'}`}
        style={{
          width: `${DESKTOP_WIDTH}px`,
          height: `${DESKTOP_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      />
    </div>
  );
}
