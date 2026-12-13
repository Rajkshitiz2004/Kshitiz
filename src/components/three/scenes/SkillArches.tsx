import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkillCategory } from '../../../types/portfolio';
import { within, zoneAt, type TunnelLayout } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { SkillObject } from '../SkillObjects';
import { SkillStream } from './SkillStream';
import { SkillTunnel } from './SkillTunnel';
import { paintGlow, usePainted, type SceneProps } from './shared';

/** Tunnel length given to each skill category. */
export const ZONE = 16;
/** Where the tunnel starts, along -z. */
export const MOUTH = -7;
/** Two colours per zone, cycling. */
const HUES = [
  ['#00E5FF', '#2563FF'],
  ['#38BDF8', '#8B5CF6'],
  ['#4F46E5', '#00FFC6'],
  ['#8B5CF6', '#FF00E5'],
  ['#FF4FD8', '#00B7FF'],
  ['#00FF9C', '#00E5FF'],
  ['#FF1744', '#FF4FD8'],
] as const;

/**
 * How far ahead of the boy a zone's content sits, given how far through that zone
 * he is (0 to 1). It stays in view for its whole zone, then sweeps past.
 */
function ahead(q: number) {
  if (q < 0) return 11 - q * ZONE;
  if (q > 1) return 3.5 - (q - 1) * 40;
  return 11 - q * 7.5;
}

/** The entry ring and the skills tunnel: one zone per category. */
export function SkillArches(
  props: SceneProps & { skills: SkillCategory[]; layout: TunnelLayout; boy: RefObject<THREE.Group | null> },
) {
  const { at, timeline: t, compact, skills, layout } = props;
  const root = useRef<THREE.Group>(null);
  const corridor = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Sprite>(null);
  const zones = useRef<(THREE.Group | null)[]>([]);
  const length = skills.length * ZONE;
  const glow = usePainted(512, 512, paintGlow);

  useFrame(() => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    g.visible = s < t.reveal[0] + 30;
    if (!g.visible) return;

    const open = within(t.opening, s);
    const u = within(t.tunnel, s);
    const leave = ramp(s, t.reveal[0], t.reveal[0] + 30);
    ring.current!.material.opacity = ramp(open, 0.1, 0.5) * (1 - ramp(u, 0, 0.06)) * 0.7;
    ring.current!.scale.setScalar(6 + ramp(open, 0.2, 1) * 9);
    corridor.current!.visible = open > 0.25;
    // The category objects close in from beyond the edges, and fly apart as the next scene takes over.
    const apart = 1 + (1 - ramp(open, 0.25, 0.7)) * 4 + leave * 2.5;
    corridor.current!.scale.set(apart, apart, 1);

    const boyZ = -6 * ramp(open, 0.55, 1) - u * (length + 9);
    zones.current.forEach((zone, i) => {
      if (!zone) return;
      const current = zoneAt(layout, u);
      const q = current.q + current.index - i;
      // Narrow screens have no room for content sweeping past, so it leaves sooner.
      zone.visible = open > 0.9 && leave === 0 && q > -0.12 && q < (compact ? 1.02 : 1.08);
      zone.position.z = boyZ - ahead(q);
    });
  });

  return (
    <group ref={root}>
      <sprite ref={ring} position={[0, 0.3, MOUTH + 0.5]}>
        <spriteMaterial map={glow} color="#2563EB" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
      <SkillTunnel {...props} />
      <SkillStream {...props} hues={HUES} />
      <group ref={corridor}>
        {skills.map((category, i) => (
          <group key={category.name} ref={(el) => void (zones.current[i] = el)}>
            <group position={compact ? [0, 3.55, -1] : [(i % 2 ? -1 : 1) * 3.9, 2.1, 0]} scale={0.85}>
              <SkillObject visual={category.visual} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}
