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
 * Measures DOM anchors inside `container` and builds a continuous 3D spline:
 * About me origin -> Reel conical helix -> every Project preview -> graceful tail.
 */
export function measurePipeline(container: HTMLElement): PipelineGeometry {
  const cRect = container.getBoundingClientRect();
  const width = Math.max(1, Math.round(cRect.width));
  const height = Math.max(1, Math.round(cRect.height));

  const points3d: Point3D[] = [];
  const nodes: Point3D[] = [];

  // 1. About me section: emerges visibly inside About and weaves down past focus cards.
  const origin = container.querySelector<HTMLElement>('[data-pipeline-origin]');
  if (origin) {
    const oRect = origin.getBoundingClientRect();
    const oLeft = oRect.left - cRect.left;
    const oTop = oRect.top - cRect.top;
    const oBottom = oRect.bottom - cRect.top;
    points3d.push(
      { x: oLeft + oRect.width * 0.76, y: oTop + 24, z: 40 },
      { x: oLeft + oRect.width * 0.24, y: oTop + oRect.height * 0.52, z: -48 },
      { x: oLeft + oRect.width * 0.62, y: oBottom + 20, z: 52 },
    );
  }

  // 2. Reel section: tilted 3D conical helix coil.
  const reel = container.querySelector<HTMLElement>('[data-pipeline-reel]');
  if (reel) {
    const rRect = reel.getBoundingClientRect();
    const rTop = rRect.top - cRect.top;
    const rH = Math.max(320, rRect.height);
    const helixSpan = Math.min(rH * 0.62, 680);
    const yStart = rTop + Math.max(40, (rH - helixSpan) * 0.38);
    const yEnd = yStart + helixSpan;
    const rStart = Math.min(width * 0.23, 240);
    const rEnd = Math.min(width * 0.1, 105);
    const turns = 2.05;
    const steps = 22;

    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const angle = -Math.PI * 0.3 + t * Math.PI * 2 * turns;
      const radius = rStart + (rEnd - rStart) * t;
      points3d.push({
        x: width * 0.5 + Math.cos(angle) * radius,
        y: yStart + (yEnd - yStart) * t + Math.sin(angle) * radius * 0.34,
        z: Math.sin(angle) * radius * 0.95,
      });
    }
  }

  // 3. Projects section: connects smoothly through every project preview frame.
  const previewEls = container.querySelectorAll<HTMLElement>('[data-pipeline-node]');
  previewEls.forEach((el, index) => {
    const nRect = el.getBoundingClientRect();
    const p: Point3D = {
      x: nRect.left - cRect.left + nRect.width * 0.5,
      y: nRect.top - cRect.top + nRect.height * 0.5,
      z: index % 2 === 0 ? 58 : -58,
    };
    nodes.push(p);

    // On narrow viewports where previews stack full-width, add an organic arc in the gap.
    if (width < 768 && points3d.length > 0) {
      const prev = points3d[points3d.length - 1]!;
      const sway = index % 2 === 0 ? width * 0.2 : width * 0.8;
      points3d.push({
        x: sway,
        y: (prev.y + p.y) * 0.5,
        z: index % 2 === 0 ? -42 : 42,
      });
    }

    points3d.push(p);
  });

  // 4. Tail exit below the final project.
  const endEl = container.querySelector<HTMLElement>('[data-pipeline-end]');
  if (endEl) {
    const eRect = endEl.getBoundingClientRect();
    const tailY = Math.min(height - 28, eRect.bottom - cRect.top + 96);
    points3d.push({ x: width * 0.5, y: tailY, z: 24 });
  } else if (points3d.length > 0) {
    const last = points3d[points3d.length - 1]!;
    points3d.push({ x: width * 0.5, y: Math.min(height - 28, last.y + 140), z: 24 });
  }

  return {
    width,
    height,
    path: pointsToSmoothPath(points3d, 0.45),
    points3d,
    nodes,
  };
}
