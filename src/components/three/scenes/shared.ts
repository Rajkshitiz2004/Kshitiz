import { useEffect, useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import type { Timeline } from '../../../lib/journey';

export interface SceneProps {
  /** Smoothed timeline position, in screen units. */
  at: RefObject<number>;
  timeline: Timeline;
  /** World z of the boy once the skills tunnel ends; later scenes are built around it. */
  origin: number;
  compact: boolean;
}

/** Deterministic pseudo-random value in 0..1. */
export const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A texture painted on a canvas, disposed with its owner. */
export function usePainted(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void, key = '') {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d')!);
    const made = new THREE.CanvasTexture(canvas);
    made.colorSpace = THREE.SRGBColorSpace;
    return made;
    // `paint` is recreated every render; `key` says when the picture changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, key]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export function paintGlow(ctx: CanvasRenderingContext2D) {
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
}
