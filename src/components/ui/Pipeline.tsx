import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { gsap, MOTION_OK } from '../../lib/motion';
import { hasWebGL } from '../../lib/ready';
import { measurePipeline, type PipelineGeometry } from '../../lib/pipelinePath';
import { GraphicsBoundary } from './GraphicsBoundary';

const PipelineScene = lazy(() => import('../three/PipelineScene'));

interface Props {
  containerRef: RefObject<HTMLDivElement | null>;
}

const EMPTY: PipelineGeometry = {
  width: 1,
  height: 1,
  path: '',
  points3d: [],
  nodes: [],
  endY: 1,
};

/**
 * Perlin Noise Flow Field from About me to the end of Selected projects:
 * a 3D curl-noise streamline & particle flow field in WebGL,
 * plus a clean SVG fallback when WebGL is unavailable.
 */
export function Pipeline({ containerRef }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [geometry, setGeometry] = useState<PipelineGeometry>(EMPTY);
  const [webglFailed, setWebglFailed] = useState(false);
  const uid = useId().replace(/:/g, '');
  const use3D = hasWebGL && !webglFailed;

  const ids = {
    blur: `pipeline-blur-${uid}`,
    glow: `pipeline-glow-${uid}`,
    glass: `pipeline-glass-${uid}`,
    rim: `pipeline-rim-${uid}`,
    core: `pipeline-core-${uid}`,
    pulse: `pipeline-pulse-${uid}`,
    maskGrad: `pipeline-mask-grad-${uid}`,
    mask: `pipeline-mask-${uid}`,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = measurePipeline(container);
        setGeometry((prev) =>
          prev.width === next.width &&
          prev.height === next.height &&
          prev.path === next.path &&
          prev.endY === next.endY
            ? prev
            : next,
        );
      });
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(container);
    window.addEventListener('resize', update, { passive: true });
    document.fonts?.ready.then(update).catch(() => {});

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [containerRef]);

  const endY = geometry.endY || geometry.height;

  useLayoutEffect(() => {
    if (use3D) return;
    const container = containerRef.current;
    const svg = svgRef.current;
    if (!container || !svg || !geometry.path) return;

    const q = gsap.utils.selector(svg);
    const mm = gsap.matchMedia();

    mm.add(MOTION_OK, () => {
      gsap.fromTo(
        q('[data-pipeline-draw]'),
        { strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: container,
            start: 'top 65%',
            end: `top+=${endY} 75%`,
            scrub: 0.6,
          },
        },
      );
    });

    return () => mm.revert();
  }, [containerRef, geometry.path, endY, use3D]);

  if (!geometry.path) return null;

  if (use3D && geometry.points3d.length >= 2) {
    return (
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <div className="flow-field-scrim" />
        <GraphicsBoundary onError={() => setWebglFailed(true)}>
          <Suspense fallback={null}>
            <PipelineScene
              containerRef={containerRef}
              points3d={geometry.points3d}
              width={geometry.width}
              endY={geometry.endY}
            />
          </Suspense>
        </GraphicsBoundary>
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible"
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      aria-hidden="true"
    >
      <defs>
        <filter id={ids.blur} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="16" />
        </filter>

        <linearGradient id={ids.glow} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#14400f" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#a3e635" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#14400f" stopOpacity="0.35" />
        </linearGradient>

        <linearGradient id={ids.glass} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#c8f53a" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#a3e635" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#2f7fb5" stopOpacity="0.24" />
        </linearGradient>

        <linearGradient id={ids.rim} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#f4ffd6" stopOpacity="0.35" />
          <stop offset="50%" stopColor="#a3e635" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#a3e635" stopOpacity="0.25" />
        </linearGradient>

        <linearGradient id={ids.core} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#c8f53a" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#f4ffd6" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#4fa8d8" stopOpacity="0.82" />
        </linearGradient>

        <linearGradient id={ids.pulse} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#a3e635" stopOpacity="0.92" />
        </linearGradient>

        <linearGradient id={ids.maskGrad} x1="0" y1="0" x2="0" y2={endY} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="6%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="93%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <mask id={ids.mask} maskUnits="userSpaceOnUse" x="0" y="0" width={geometry.width} height={geometry.height}>
          <rect x="0" y="0" width={geometry.width} height={geometry.height} fill={`url(#${ids.maskGrad})`} />
        </mask>

        <mask id={`${ids.mask}-drawn`} maskUnits="userSpaceOnUse" x="0" y="0" width={geometry.width} height={geometry.height}>
          <path
            data-pipeline-draw
            pathLength={1}
            d={geometry.path}
            fill="none"
            stroke="#ffffff"
            strokeWidth={32}
            strokeLinecap="round"
            strokeDasharray={1}
            strokeDashoffset={0}
          />
        </mask>
      </defs>

      <g mask={`url(#${ids.mask})`}>
        <path
          data-pipeline-draw
          pathLength={1}
          d={geometry.path}
          className="pipeline-layer pipeline-glow"
          stroke={`url(#${ids.glow})`}
          filter={`url(#${ids.blur})`}
        />
        <path
          data-pipeline-draw
          pathLength={1}
          d={geometry.path}
          className="pipeline-layer pipeline-rim"
          stroke={`url(#${ids.rim})`}
        />
        <path
          data-pipeline-draw
          pathLength={1}
          d={geometry.path}
          className="pipeline-layer pipeline-glass"
          stroke={`url(#${ids.glass})`}
        />
        <path
          data-pipeline-draw
          pathLength={1}
          d={geometry.path}
          className="pipeline-layer pipeline-core"
          stroke={`url(#${ids.core})`}
        />
        {[-12, -5, 5, 12].map((dx) => (
          <path
            key={dx}
            data-pipeline-draw
            pathLength={1}
            d={geometry.path}
            transform={`translate(${dx}, 0)`}
            className="pipeline-layer"
            stroke={`url(#${ids.core})`}
            strokeWidth={1.25}
            opacity={0.35}
          />
        ))}
        <g mask={`url(#${ids.mask}-drawn)`}>
          <path
            pathLength={1}
            d={geometry.path}
            className="pipeline-pulse"
            stroke={`url(#${ids.pulse})`}
          />
        </g>
        {geometry.nodes.map((node, i) => (
          <g key={i} transform={`translate(${node.x}, ${node.y})`}>
            <circle r="54" className="pipeline-node-halo" />
            <circle r="24" className="pipeline-node-ring" />
          </g>
        ))}
      </g>
    </svg>
  );
}
