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
  endY: number;
}

/**
 * Converts an ordered list of points into a smooth C1-continuous
 * Catmull-Rom cubic Bezier SVG path string (2D fallback).
 */
export function pointsToSmoothPath(points: Point3D[], tension = 0.48): string {
  if (points.length < 2) return '';
  const segments: string[] = [`M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`];

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = Math.min(points.length - 1, i + 2);
    const p3Pt = points[p3]!;

    const factor = tension / 3;
    const cp1x = p1.x + (p2.x - p0.x) * factor;
    const cp1y = p1.y + (p2.y - p0.y) * factor;
    const cp2x = p2.x - (p3Pt.x - p1.x) * factor;
    const cp2y = p2.y - (p3Pt.y - p1.y) * factor;

    segments.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    );
  }

  return segments.join(' ');
}

/**
 * Measures DOM anchors inside `container` and builds a broad, sweeping 3D trajectory
 * from the start of About me through Education, the Reel and every project preview,
 * ending cleanly at the bottom of Selected projects — along with dynamic focus-rack zones.
 */
export function measurePipeline(container: HTMLElement): PipelineGeometry {
  const cRect = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(cRect.width));
  const height = Math.max(1, Math.round(cRect.height));

  const points3d: Point3D[] = [];
  const nodes: Point3D[] = [];

  // 1. Beginning — About Me: enters wide from beyond the right edge and glides smoothly left.
  const aboutEl = container.querySelector<HTMLElement>('#about');
  const origin = container.querySelector<HTMLElement>('[data-pipeline-origin]') ?? aboutEl;
  if (origin) {
    const oRect = origin.getBoundingClientRect();
    const aRect = aboutEl ? aboutEl.getBoundingClientRect() : oRect;
    const aTop = Math.max(0, aRect.top - cRect.top);
    const aBottom = aRect.bottom - cRect.top;
    points3d.push(
      { x: width * 1.15, y: aTop + 20, z: 32 },
      { x: width * 0.28, y: aBottom + 40, z: -38 },
    );
  }

  // 2. Education + Reel: one long, lazy sweeping arc from left to right (no tight bend between sections).
  const reel = container.querySelector<HTMLElement>('[data-pipeline-reel]');
  if (reel) {
    const rRect = reel.getBoundingClientRect();
    const rTop = rRect.top - cRect.top;
    const rH = Math.max(320, rRect.height);
    points3d.push({ x: width * 0.74, y: rTop + rH * 0.45, z: 42 });
  } else {
    const education = container.querySelector<HTMLElement>('#education');
    if (education) {
      const eRect = education.getBoundingClientRect();
      const eTop = eRect.top - cRect.top;
      const eH = eRect.height;
      points3d.push({ x: width * 0.74, y: eTop + eH * 0.65, z: 40 });
    }
  }

  // 3. Projects: ultra-smooth, long-wavelength S-curves (anchoring every 2nd project so each turn has huge vertical runway).
  const previewEls = container.querySelectorAll<HTMLElement>('[data-pipeline-node]');
  let waveIndex = 0;
  previewEls.forEach((el, index) => {
    if (index % 2 !== 0 && index !== previewEls.length - 1) return;
    const nRect = el.getBoundingClientRect();
    const isLeft = waveIndex % 2 === 0;
    waveIndex++;
    points3d.push({
      x: width * (isLeft ? 0.26 : 0.74),
      y: nRect.top - cRect.top + nRect.height * 0.5,
      z: isLeft ? -44 : 44,
    });
  });

  // 4. Ending, at the bottom of Selected Projects: glides gently off the side of the screen and dissolves cleanly.
  const endEl = container.querySelector<HTMLElement>('[data-pipeline-end]');
  const endBottom = endEl ? endEl.getBoundingClientRect().bottom - cRect.top : height - 40;
  const endY = Math.min(height, endBottom + 120);
  const lastX = points3d.length > 0 ? points3d[points3d.length - 1]!.x : width * 0.5;
  const exitX = lastX < width * 0.5 ? width * 1.16 : -width * 0.16;

  if (endEl) {
    points3d.push({ x: exitX, y: Math.min(height - 12, endY), z: 0 });
  } else if (points3d.length > 0) {
    const last = points3d[points3d.length - 1]!;
    points3d.push({ x: exitX, y: Math.min(height - 12, last.y + 180), z: 0 });
  }

  const safeEndY = Math.max(1, endY);

  return {
    width,
    height,
    path: pointsToSmoothPath(points3d, 0.48),
    points3d,
    nodes,
    endY: safeEndY,
  };
}
