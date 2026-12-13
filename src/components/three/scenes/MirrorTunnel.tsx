import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { within } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { noise, type SceneProps } from './shared';

/** The pattern repeats every PERIOD units, so the corridor can scroll forever. */
export const PERIOD = 16;
const SLICE = 4;

/** Four colour sets: cool steel, red and cyan, emerald, and teal with yellow-green. */
export const PALETTES = [
  ['#334155', '#164E63', '#94A3B8', '#ffffff', '#00E5FF', '#2563FF'],
  ['#3b0d14', '#164E63', '#EF4444', '#FF1744', '#00E5FF', '#ff8a3d'],
  ['#0b3b2a', '#065f46', '#00FF9C', '#39FF14', '#00FFC6', '#00E5FF'],
  ['#14532d', '#0f766e', '#00FFC6', '#D9FF00', '#00FF9C', '#39FF14'],
].map((set) => set.map((c) => new THREE.Color(c)));

interface Part {
  position: THREE.Vector3;
  scale: THREE.Vector3;
  /** Index into the palette. */
  tone: number;
  /** Brightness multiplier; above 1 blooms. */
  power: number;
}

/** Bars, lights and glass for `periods` repeats of the pattern. */
export function build(periods: number, lightsPerSlice: number) {
  const bars: Part[] = [];
  const lights: Part[] = [];
  const panes: Part[] = [];
  const part = (list: Part[], x: number, y: number, z: number, sx: number, sy: number, sz: number, tone: number, power: number) =>
    list.push({ position: new THREE.Vector3(x, y, z), scale: new THREE.Vector3(sx, sy, sz), tone, power });
  const slices = PERIOD / SLICE;

  for (let p = 0; p < periods; p++) {
    for (let k = 0; k < slices; k++) {
      const z = -(p * PERIOD + k * SLICE);
      // Two nested rectangular frames.
      for (const [w, h, tone] of [[13, 8.5, 0], [8, 5.2, 1]] as const) {
        part(bars, 0, h, z, w * 2, 0.09, 0.09, tone, 1);
        part(bars, 0, -h, z, w * 2, 0.09, 0.09, tone, 1);
        part(bars, -w, 0, z, 0.09, h * 2, 0.09, tone, 1);
        part(bars, w, 0, z, 0.09, h * 2, 0.09, tone, 1);
        // Beams running away into depth.
        for (const x of [-w, -w / 3, w / 3, w]) {
          part(bars, x, h, z - SLICE / 2, 0.06, 0.06, SLICE, tone, 1);
          part(bars, x, -h, z - SLICE / 2, 0.06, 0.06, SLICE, tone, 1);
        }
        for (const y of [-h / 3, h / 3]) {
          part(bars, -w, y, z - SLICE / 2, 0.06, 0.06, SLICE, tone, 1);
          part(bars, w, y, z - SLICE / 2, 0.06, 0.06, SLICE, tone, 1);
        }
      }
      // Lights gather near the four diagonals, like reflections in mirrors.
      for (let i = 0; i < lightsPerSlice; i++) {
        const n = k * 101 + i * 7;
        const sx = i % 2 ? 1 : -1;
        const sy = i % 4 < 2 ? 1 : -1;
        const spread = noise(n) ** 2;
        const along = noise(n + 1) < 0.5;
        part(
          lights,
          sx * (8 + (along ? -spread * 6 : spread * 4.5)),
          sy * (5.2 + (along ? spread * 3 : -spread * 4)),
          z - noise(n + 2) * SLICE,
          0.08 + noise(n + 3) * 0.34,
          0.05 + noise(n + 4) * 0.12,
          0.1 + noise(n + 5) * 0.9,
          2 + Math.floor(noise(n + 6) * 4),
          0.9 + noise(n + 7) * 0.9,
        );
      }
      // Glass panels standing in the walls.
      for (let i = 0; i < 6; i++) {
        const n = k * 53 + i * 13;
        const side = i % 2 ? 1 : -1;
        part(panes, side * (8 + noise(n) * 5), (noise(n + 1) - 0.5) * 14, z - noise(n + 2) * SLICE, 0.04, 0.8 + noise(n + 3) * 3, 0.6 + noise(n + 4) * 2, 1 + (i % 2), 1);
      }
    }
  }
  return { bars, lights, panes };
}

/**
 * A mirrored digital corridor that rotates and changes colour as the boy crosses it.
 * `boy` is cloned a few times into faint reflections.
 */
export function MirrorTunnel({ at, timeline: t, origin, compact, boy }: SceneProps & { boy: RefObject<THREE.Group | null> }) {
  const root = useRef<THREE.Group>(null);
  const scroll = useRef<THREE.Group>(null);
  const bars = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const panes = useRef<THREE.InstancedMesh>(null);
  const echoes = useRef<THREE.Group>(null);
  const painted = useRef(-1);
  const periods = compact ? 6 : 9;
  const parts = useMemo(() => build(periods, compact ? 18 : 40), [periods, compact]);
  const ghost = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#7fe7ff', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  useEffect(() => () => ghost.dispose(), [ghost]);

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    const still = new THREE.Quaternion();
    for (const [mesh, list] of [[bars.current, parts.bars], [lights.current, parts.lights], [panes.current, parts.panes]] as const) {
      list.forEach((p, i) => {
        mesh?.setMatrixAt(i, matrix.compose(p.position, still, p.scale));
        mesh?.setColorAt(i, PALETTES[0]![p.tone]!);
      });
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    painted.current = -1;
  }, [parts]);

  useFrame(({ clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    // Reflections are copies of the boy, made as soon as he is mounted.
    const copies = echoes.current;
    if (copies && !compact && !copies.children.length && boy.current) {
      for (let i = 0; i < 4; i++) {
        const copy = boy.current.clone(true);
        copy.traverse((o) => {
          if (o instanceof THREE.Mesh) o.material = ghost;
        });
        copies.add(copy);
      }
    }
    g.visible = s > t.shrink[0] && s < t.vortex[0] + 18;
    if (!g.visible) return;

    const time = clock.elapsedTime;
    const across = within([t.shrink[0], t.vortex[0]], s);
    // Moves with scroll and keeps drifting when the visitor pauses.
    scroll.current!.position.z = (((across * 130 + time * 2.4) % PERIOD) + PERIOD) % PERIOD;
    g.rotation.z = Math.sin(time * 0.12) * 0.05 + ramp(within(t.shift, s), 0, 1) * 0.55;
    const appear = ramp(within(t.shrink, s), 0.25, 1);
    const grow = 1 + (1 - appear) * 0.6 + ramp(s, t.vortex[0] - 4, t.vortex[0] + 18) * 2.5;
    // Narrow screens pull the walls in so their lights stay in view.
    g.scale.set(grow * (compact ? 0.5 : 1), grow, grow);

    // Cool, then red, then emerald, then teal.
    const blend =
      ramp(within(t.mirror, s), 0.4, 0.9) + ramp(within(t.shift, s), 0.42, 0.68) + ramp(within(t.shift, s), 0.72, 0.98);
    const pulse = 1 + Math.sin(time * 2.2) * 0.12;
    const step = Math.round(blend * 60) + Math.round(pulse * 40) * 1000 + Math.round(appear * 30) * 1000000;
    if (step !== painted.current) {
      painted.current = step;
      const from = Math.min(Math.floor(blend), PALETTES.length - 2);
      const colour = new THREE.Color();
      for (const [mesh, list, gain] of [
        [bars.current, parts.bars, 1],
        [lights.current, parts.lights, pulse],
        [panes.current, parts.panes, 1],
      ] as const) {
        list.forEach((p, i) => {
          colour.copy(PALETTES[from]![p.tone]!).lerp(PALETTES[from + 1]![p.tone]!, blend - from);
          mesh?.setColorAt(i, colour.multiplyScalar(p.power * gain * appear));
        });
        if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }

    const holder = echoes.current;
    if (holder && !compact) {
      holder.visible = s > t.mirror[0];
      holder.children.forEach((copy, i) => {
        copy.position.set((i % 2 ? 1 : -1) * (5 + i * 0.8), (i < 2 ? 1 : -1) * 2.6 + Math.sin(time * 0.7 + i) * 0.4, -6 - i * 3);
        copy.rotation.set(time * 0.15 + i, i * 1.7, time * 0.2 + i * 2);
        copy.scale.setScalar(1);
        copy.visible = true;
      });
    }
  });

  return (
    <group position={[0, 0, origin]}>
      <group ref={root}>
        <group position={[0, 0, 40]}>
          <group ref={scroll}>
            <instancedMesh ref={bars} args={[undefined, undefined, parts.bars.length]} frustumCulled={false}>
              <boxGeometry />
              <meshBasicMaterial />
            </instancedMesh>
            <instancedMesh ref={lights} args={[undefined, undefined, parts.lights.length]} frustumCulled={false}>
              <boxGeometry />
              <meshBasicMaterial />
            </instancedMesh>
            <instancedMesh ref={panes} args={[undefined, undefined, parts.panes.length]} frustumCulled={false}>
              <boxGeometry />
              <meshBasicMaterial transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
            </instancedMesh>
          </group>
        </group>
        <group ref={echoes} />
      </group>
    </group>
  );
}
