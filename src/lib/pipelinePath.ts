export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface PipelineGeometry {
  width: number;
  height: number;
  path: string;
  points3d: Point3D[];
  nodes: Point3D[];
}

/**
 * Converts an ordered list of points into a smooth C1-continuous
 * Catmull-Rom cubic Bezier SVG path string (2D fallback).
 */
export function pointsToSmoothPath(points: Point3D[], tension = 0.45): string {
  if (points.length < 2) return '';
  const segments: string[] = [`M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`];

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;

    const factor = tension / 3;
    const cp1x = p1.x + (p2.x - p0.x) * factor;
    const cp1y = p1.y + (p2.y - p0.y) * factor;
    const cp2x = p2.x - (p3.x - p1.x) * factor;
    const cp2y = p2.y - (p3.y - p1.y) * factor;

    segments.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    );
  }

  return segments.join(' ');
}

/**
 * Measures DOM anchors inside `container` and builds a continuous 3D light-stream spline:
 * About Me origin -> Reel sweeping spiral/wave -> Projects preview weave -> post-Projects tail.
 */
export function measurePipeline(container: HTMLElement): PipelineGeometry {
  const cRect = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(cRect.width));
  const height = Math.max(1, Math.round(cRect.height));

  const points3d: Point3D[] = [];
  const nodes: Point3D[] = [];

  // 1. Beginning — About Me section: awakens inside About and weaves gently past focus cards.
  const origin = container.querySelector<HTMLElement>('[data-pipeline-origin]');
  if (origin) {
    const oRect = origin.getBoundingClientRect();
    const oLeft = oRect.left - cRect.left;
    const oTop = oRect.top - cRect.top;
    const oBottom = oRect.bottom - cRect.top;
    points3d.push(
      { x: oLeft + oRect.width * 0.72, y: oTop + 18, z: 24 },
      { x: oLeft + oRect.width * 0.34, y: oTop + oRect.height * 0.48, z: -44 },
      { x: oLeft + oRect.width * 0.68, y: oBottom + 28, z: 42 },
    );
  }

  // 2. Reel transition: fluid wave & graceful 3D spiral sweeping across open space.
  const reel = container.querySelector<HTMLElement>('[data-pipeline-reel]');
  if (reel) {
    const rRect = reel.getBoundingClientRect();
    const rTop = rRect.top - cRect.top;
    const rH = Math.max(320, rRect.height);
    const spiralSpan = Math.min(rH * 0.68, 760);
    const yStart = rTop + Math.max(48, (rH - spiralSpan) * 0.35);
    const yEnd = yStart + spiralSpan;
    const rOuter = Math.min(width * 0.28, 300);
    const rInner = Math.min(width * 0.14, 150);
    const turns = 1.65;
    const steps = 20;

    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const angle = -Math.PI * 0.25 + t * Math.PI * 2 * turns;
      const radius = rOuter + (rInner - rOuter) * t;
      points3d.push({
        x: width * 0.5 + Math.cos(angle) * radius,
        y: yStart + (yEnd - yStart) * t + Math.sin(angle) * radius * 0.28,
        z: Math.sin(angle) * 95,
      });
    }
  }

  // 3. Projects journey: sweeps behind/around cards & project previews with organic 3D bends.
  const previewEls = container.querySelectorAll<HTMLElement>('[data-pipeline-node]');
  previewEls.forEach((el, index) => {
    const nRect = el.getBoundingClientRect();
    const p: Point3D = {
      x: nRect.left - cRect.left + nRect.width * (index % 2 === 0 ? 0.56 : 0.44),
      y: nRect.top - cRect.top + nRect.height * 0.5,
      z: index % 2 === 0 ? 64 : -64,
    };
    nodes.push(p);

    // Add a fluid S-curve bend in the open space between projects across all screen sizes.
    if (points3d.length > 0) {
      const prev = points3d[points3d.length - 1]!;
      const midY = (prev.y + p.y) * 0.5;
      const swing = width < 768 ? (index % 2 === 0 ? 0.18 : 0.82) : index % 2 === 0 ? 0.22 : 0.78;
      points3d.push({
        x: width * swing,
        y: midY,
        z: index % 2 === 0 ? -54 : 54,
      });
    }

    points3d.push(p);
  });

  // 4. Ending — immediately after Projects: converges gently before dissolving.
  const endEl = container.querySelector<HTMLElement>('[data-pipeline-end]');
  if (endEl) {
    const eRect = endEl.getBoundingClientRect();
    const tailStart = eRect.bottom - cRect.top + 36;
    const tailEnd = Math.min(height - 20, eRect.bottom - cRect.top + 115);
    points3d.push(
      { x: width * 0.56, y: Math.min(height - 45, tailStart), z: 32 },
      { x: width * 0.5, y: tailEnd, z: 0 },
    );
  } else if (points3d.length > 0) {
    const last = points3d[points3d.length - 1]!;
    points3d.push({ x: width * 0.5, y: Math.min(height - 20, last.y + 130), z: 0 });
  }

  return {
    width,
    height,
    path: pointsToSmoothPath(points3d, 0.48),
    points3d,
    nodes,
  };
}
