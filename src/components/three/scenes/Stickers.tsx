import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mark, within } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { noise, type SceneProps } from './shared';

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** Fills and outlines the current path with a thick white sticker edge. */
function stick(ctx: CanvasRenderingContext2D, colour: string) {
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = '#0b0e17';
  ctx.lineWidth = 6;
  ctx.stroke();
}

function polygon(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Original stickers, drawn on a 256px square. */
const STICKERS: Draw[] = [
  // Star
  (ctx) => {
    polygon(ctx, Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? 46 : 100;
      return [128 + Math.cos(a) * r, 132 + Math.sin(a) * r];
    }));
    stick(ctx, '#FFE600');
  },
  // Bolt
  (ctx) => {
    polygon(ctx, [[150, 28], [62, 142], [118, 142], [96, 228], [194, 108], [136, 108]]);
    stick(ctx, '#FF8A00');
  },
  // Code badge
  (ctx) => {
    ctx.beginPath();
    ctx.roundRect(34, 58, 188, 140, 36);
    stick(ctx, '#00E5FF');
    ctx.fillStyle = '#0b0e17';
    ctx.font = '800 72px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('</>', 128, 132);
  },
  // Heart
  (ctx) => {
    ctx.beginPath();
    ctx.moveTo(128, 214);
    ctx.bezierCurveTo(10, 130, 40, 40, 128, 88);
    ctx.bezierCurveTo(216, 40, 246, 130, 128, 214);
    stick(ctx, '#FF2D92');
  },
  // Ringed planet
  (ctx) => {
    ctx.beginPath();
    ctx.arc(128, 128, 68, 0, Math.PI * 2);
    stick(ctx, '#9B5CFF');
    ctx.strokeStyle = '#D9FF00';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.ellipse(128, 132, 112, 34, -0.35, 0.05, Math.PI - 0.05);
    ctx.stroke();
  },
  // Smiley
  (ctx) => {
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    stick(ctx, '#39FF14');
    ctx.fillStyle = ctx.strokeStyle = '#0b0e17';
    for (const x of [96, 160]) {
      ctx.beginPath();
      ctx.ellipse(x, 104, 12, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 136, 48, 0.25, Math.PI - 0.25);
    ctx.stroke();
  },
  // Cursor arrow
  (ctx) => {
    polygon(ctx, [[70, 34], [200, 140], [138, 148], [172, 212], [136, 230], [102, 166], [62, 204]]);
    stick(ctx, '#2563FF');
  },
  // Gem
  (ctx) => {
    polygon(ctx, [[76, 60], [180, 60], [222, 112], [128, 220], [34, 112]]);
    stick(ctx, '#00FFC6');
  },
];

/** Colourful stickers and specks floating around the boy for the finale. */
export function Stickers({ at, timeline: t, origin, compact }: SceneProps) {
  const root = useRef<THREE.Group>(null);
  const items = useRef<THREE.Group>(null);
  const textures = useMemo(
    () =>
      STICKERS.map((draw) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        draw(canvas.getContext('2d')!);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        return texture;
      }),
    [],
  );
  useEffect(() => () => textures.forEach((x) => x.dispose()), [textures]);

  // Spread around the edges so the boy and the headline stay clear.
  const spots = useMemo(() => {
    const count = compact ? 12 : 24;
    return Array.from({ length: count }, (_, i) => {
      const angle = ((i + noise(i) * 0.6) / count) * Math.PI * 2;
      const depth = -5 + noise(i + 1) * 6;
      const reach = 0.72 + noise(i + 2) * 0.45;
      return {
        x: Math.cos(angle) * (compact ? 2.4 : 6.6) * reach,
        y: Math.sin(angle) * (compact ? 4.4 : 3.9) * reach,
        z: depth,
        size: (compact ? 0.55 : 0.75) + noise(i + 3) * 0.6,
      };
    });
  }, [compact]);

  const specks = useMemo(() => {
    const total = compact ? 120 : 320;
    const position = new Float32Array(total * 3);
    const colour = new Float32Array(total * 3);
    const hues = ['#38BDF8', '#8B5CF6', '#ffffff', '#FF4FD8'].map((c) => new THREE.Color(c));
    for (let i = 0; i < total; i++) {
      position.set([(noise(i) - 0.5) * 34, (noise(i + 500) - 0.5) * 20, -18 + noise(i + 900) * 20], i * 3);
      hues[i % 4]!.toArray(colour, i * 3);
    }
    return { position, colour };
  }, [compact]);
  const dust = useRef<THREE.PointsMaterial>(null);

  useFrame(({ clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    g.visible = s > mark(t.display, 0.7);
    if (!g.visible) return;

    const time = clock.elapsedTime;
    const arrive = within([mark(t.finale, 0.05), mark(t.finale, 0.55)], s);
    const leave = ramp(within(t.exit, s), 0, 0.9);
    dust.current!.opacity = ramp(s, mark(t.display, 0.75), t.finale[0]) * (1 - leave);
    items.current!.children.forEach((sprite, i) => {
      const spot = spots[i]!;
      const pop = ramp(arrive, noise(i + 4) * 0.5, noise(i + 4) * 0.5 + 0.5);
      const fly = 1 + leave * 1.8;
      sprite.position.set(
        spot.x * fly + Math.sin(time * 0.5 + i) * 0.2,
        spot.y * fly + Math.cos(time * 0.4 + i * 2) * 0.25,
        spot.z,
      );
      sprite.scale.setScalar(spot.size * pop * (1 - leave * 0.6));
      const material = (sprite as THREE.Sprite).material;
      material.rotation = Math.sin(time * 0.6 + i) * 0.35 + (i % 3 === 0 ? time * 0.3 : 0);
      material.opacity = pop * (1 - leave);
    });
  });

  return (
    <group position={[0, 0, origin + 7]}>
      <group ref={root}>
        <group ref={items}>
          {spots.map((_, i) => (
            <sprite key={i}>
              <spriteMaterial map={textures[i % textures.length]} transparent depthWrite={false} toneMapped={false} color="#d8d8d8" />
            </sprite>
          ))}
        </group>
        <points>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[specks.position, 3]} />
            <bufferAttribute attach="attributes-color" args={[specks.colour, 3]} />
          </bufferGeometry>
          <pointsMaterial ref={dust} size={0.09} vertexColors transparent fog={false} />
        </points>
      </group>
    </group>
  );
}
