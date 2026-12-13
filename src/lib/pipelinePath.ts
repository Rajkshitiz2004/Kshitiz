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
 * across About Me -> Education -> Reel -> every Project preview -> post-Projects tail.
 */
export function measurePipeline(container: HTMLElement): PipelineGeometry {
  const cRect = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(cRect.width));
  const height = Math.max(1, Math.round(cRect.height));

  const points3d: Point3D[] = [];
  const nodes: Point3D[] = [];

  // 1. Beginning — About Me: awakens as a concentrated pinpoint and sweeps diagonally left.
  const origin = container.querySelector<HTMLElement>('[data-pipeline-origin]');
  if (origin) {
    const oRect = origin.getBoundingClientRect();
    const oTop = oRect.top - cRect.top;
    const oBottom = oRect.bottom - cRect.top;
    points3d.push(
      { x: width * 0.82, y: oTop + 16, z: 24 },
      { x: width * 0.36, y: oTop + oRect.height * 0.56, z: -48 },
      { x: width * 0.74, y: oBottom + 36, z: 42 },
    );
  }

  // 2. Education (when positioned between About and Projects): broad graceful arc across open space.
  const education = container.querySelector<HTMLElement>('#education');
  if (education) {
    const eRect = education.getBoundingClientRect();
    const eTop = eRect.top - cRect.top;
    const eH = eRect.height;
    points3d.push(
      { x: width * 0.78, y: eTop + eH * 0.34, z: 54 },
      { x: width * 0.24, y: eTop + eH * 0.82, z: -46 },
    );
  }

  // 3. Reel transition: broad sweeping diagonal curtain arc matching the reference video.
  const reel = container.querySelector<HTMLElement>('[data-pipeline-reel]');
  if (reel) {
    const rRect = reel.getBoundingClientRect();
    const rTop = rRect.top - cRect.top;
    const rH = Math.max(320, rRect.height);
    points3d.push(
      { x: width * 0.84, y: rTop + rH * 0.22, z: 85 },
      { x: width * 0.2, y: rTop + rH * 0.54, z: -75 },
      { x: width * 0.78, y: rTop + rH * 0.86, z: 65 },
    );
  }

  // 4. Projects journey: wide diagonal S-curves sweeping around and behind project previews.
  const previewEls = container.querySelectorAll<HTMLElement>('[data-pipeline-node]');
  previewEls.forEach((el, index) => {
    const nRect = el.getBoundingClientRect();
    const p: Point3D = {
      x: nRect.left - cRect.left + nRect.width * (index % 2 === 0 ? 0.54 : 0.46),
      y: nRect.top - cRect.top + nRect.height * 0.5,
      z: index % 2 === 0 ? 70 : -70,
    };
    nodes.push(p);

    if (points3d.length > 0) {
      const prev = points3d[points3d.length - 1]!;
      const midY = (prev.y + p.y) * 0.5;
      const swing = index % 2 === 0 ? 0.16 : 0.84;
      points3d.push({
        x: width * swing,
        y: midY,
        z: index % 2 === 0 ? -58 : 58,
      });
    }

    points3d.push(p);
  });

  // 5. Ending — immediately after Projects: converges cleanly into a dissolving point.
  const endEl = container.querySelector<HTMLElement>('[data-pipeline-end]');
  if (endEl) {
    const eRect = endEl.getBoundingClientRect();
    const tailStart = eRect.bottom - cRect.top + 32;
    const tailEnd = Math.min(height - 20, eRect.bottom - cRect.top + 118);
    points3d.push(
      { x: width * 0.62, y: Math.min(height - 44, tailStart), z: 24 },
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
