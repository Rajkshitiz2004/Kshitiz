import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkillCategory } from '../../../types/portfolio';
import { within, type TunnelLayout } from '../../../lib/journey';
import { monogram, skillIcon } from '../../../lib/skillIcons';
import { ramp } from '../../../lib/utils';
import { usePainted, type SceneProps } from './shared';

const TAN = Math.tan((45 / 2) * (Math.PI / 180));
const DEG = Math.PI / 180;

/**
 * Chips ride the four diagonals, among the lattice's fragments, taking turns between
 * them. Small offsets in angle keep consecutive laps from tracing the same line.
 */
const DIAGONAL = { wide: 27, narrow: 50 };
const JITTER = [0, -9, 8];

/** A logo (or initials) and a name on a glass pill. */
function chipTexture(name: string, accent: string) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 52px "JetBrains Mono Variable", monospace';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(name).width) + 176;
  canvas.height = 128;

  ctx.fillStyle = 'rgba(8,10,22,0.88)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, 120, 34);
  ctx.fill();
  ctx.stroke();

  const icon = skillIcon(name);
  ctx.textBaseline = 'middle';
  if (icon) {
    ctx.save();
    ctx.translate(30, 28);
    ctx.scale(3, 3);
    ctx.fillStyle = icon.colour;
    ctx.fill(new Path2D(icon.path));
    ctx.restore();
  } else {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(30, 28, 72, 72, 18);
    ctx.fill();
    ctx.fillStyle = '#05060A';
    ctx.font = '700 36px "JetBrains Mono Variable", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(monogram(name), 66, 66);
  }

  ctx.font = font;
  ctx.fillStyle = '#F4F6FB';
  ctx.textAlign = 'left';
  ctx.fillText(name, 130, 68);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A shooting-star tail, bright at its right-hand end. */
function paintTail(ctx: CanvasRenderingContext2D) {
  const along = ctx.createLinearGradient(0, 0, 256, 0);
  along.addColorStop(0, 'rgba(255,255,255,0)');
  along.addColorStop(1, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = along;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(256, 6);
  ctx.lineTo(256, 26);
  ctx.fill();
}

interface Props extends SceneProps {
  skills: SkillCategory[];
  layout: TunnelLayout;
  hues: readonly (readonly [string, string])[];
  boy: RefObject<THREE.Group | null>;
}

/**
 * Every skill as a chip that leaves the centre of the screen, grows as it nears the
 * viewer and flies off the side. Where a chip is depends only on the scroll position.
 * Positions are set on screen, then placed at a depth: behind the boy while the chip
 * is near the middle, so it can never cover him, and in front once it is clear.
 */
export function SkillStream({ at, timeline: t, compact, skills, layout, hues, boy }: Props) {
  const root = useRef<THREE.Group>(null);
  const chips = useRef<(THREE.Sprite | null)[]>([]);
  const tails = useRef<(THREE.Sprite | null)[]>([]);
  const last = useRef(0);
  const speed = useRef(0);
  const tail = usePainted(256, 32, paintTail);

  const items = useMemo(
    () => skills.flatMap((category, c) => category.items.map((name) => ({ name, colour: hues[c % hues.length]![0] }))),
    [skills, hues],
  );
  // Painted straight away: the scene is only mounted once fonts have loaded.
  const textures = useMemo(() => items.map((item) => chipTexture(item.name, item.colour)), [items]);
  useEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures]);

  useFrame(({ camera, size, clock }, delta) => {
    const g = root.current;
    const body = boy.current;
    if (!g || !body) return;
    const s = at.current;
    const u = within(t.tunnel, s);
    g.visible = within(t.opening, s) > 0.9 && s < t.reveal[0];
    const moved = Math.abs(u - last.current) / Math.max(delta, 0.001);
    last.current = u;
    speed.current = THREE.MathUtils.damp(speed.current, moved, 6, Math.min(delta, 0.05));
    if (!g.visible) return;
    g.position.copy(camera.position);
    g.quaternion.copy(camera.quaternion);

    const diagonal = compact ? DIAGONAL.narrow : DIAGONAL.wide;
    const aspect = size.width / size.height;
    const base = compact ? 34 : THREE.MathUtils.clamp(size.height * 0.066, 40, 66);
    const behind = camera.position.z - body.position.z + 3;
    const streak = Math.min(speed.current * 5, 1);

    for (let i = 0; i < items.length; i++) {
      const chip = chips.current[i];
      const trail = tails.current[i];
      if (!chip || !trail) continue;
      const p = u / layout.step / layout.visible - i / layout.visible;
      chip.visible = trail.visible = p > 0 && p < 1;
      if (!chip.visible) continue;

      const side = i % 2 ? -1 : 1;
      const up = Math.floor(i / 2) % 2 ? -1 : 1;
      const lift = (up * diagonal + JITTER[i % JITTER.length]! + Math.sin(clock.elapsedTime * 0.7 + i) * 1.2) * DEG;
      const angle = side > 0 ? lift : Math.PI - lift;
      // Perspective: slow and small far away, quick and large close up.
      const reach = 0.07 + 1.28 * p ** 1.5;
      const x = Math.cos(angle) * reach * (compact ? 1.15 : 1.12);
      const y = Math.sin(angle) * reach * (compact ? 0.95 : 1.05);
      const depth = THREE.MathUtils.lerp(behind, 3, ramp(p, 0.45, 0.8));
      const halfH = depth * TAN;
      const halfW = halfH * aspect;
      const pixel = (2 * halfH) / size.height;
      const height = base * (0.22 + 1.15 * p ** 1.4) * pixel;
      const picture = textures[i]!.image as HTMLCanvasElement;
      chip.position.set(x * halfW, y * halfH, -depth);
      chip.scale.set((height * picture.width) / picture.height, height, 1);
      // The bottom strip belongs to the category caption and the skip button.
      const opacity = ramp(p, 0, 0.16) * (1 - ramp(p, 0.86, 1)) * ramp(y, -0.74, -0.56);
      chip.material.opacity = opacity;

      // The tail points back at the centre and only shows while the page is moving.
      const heading = Math.atan2(y * halfH, x * halfW);
      trail.position.copy(chip.position);
      trail.material.rotation = heading;
      trail.material.opacity = opacity * streak * 0.55;
      trail.scale.set(height * (1 + streak * 4) * (0.4 + p), height * 0.5, 1);
    }
  });

  return (
    <group ref={root}>
      {items.map((item, i) => (
        <group key={`${item.name}-${i}`}>
          <sprite ref={(el) => void (tails.current[i] = el)} center={[1, 0.5]} renderOrder={2}>
            <spriteMaterial map={tail} color={item.colour} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </sprite>
          <sprite ref={(el) => void (chips.current[i] = el)} renderOrder={3}>
            <spriteMaterial map={textures[i]} transparent depthWrite={false} fog={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}
