import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { within } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { noise, paintGlow, usePainted, type SceneProps } from './shared';

const COLOURS = ['#8B5CF6', '#FF00E5', '#00B7FF', '#FF4FD8', '#4F46E5'];

/** A polygon ring of struts, with diagonal braces to a second, inner polygon. */
export function cage(sides: number, radius: number) {
  const bars: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const point = (i: number, r: number, z: number) => {
    const a = (i / sides) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  };
  const bar = (a: THREE.Vector3, b: THREE.Vector3, thickness: number) => {
    const direction = b.clone().sub(a);
    const length = direction.length();
    const box = new THREE.BoxGeometry(thickness, length, thickness);
    box.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.divideScalar(length)));
    box.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    bars.push(box);
  };
  for (let i = 0; i < sides; i++) {
    bar(point(i, radius, 0), point(i + 1, radius, 0), 0.16);
    bar(point(i, radius * 0.78, -1.2), point(i + 1, radius * 0.78, -1.2), 0.07);
    bar(point(i, radius, 0), point(i + 0.5, radius * 0.78, -1.2), 0.05);
    bar(point(i + 1, radius, 0), point(i + 0.5, radius * 0.78, -1.2), 0.05);
    bar(point(i, radius, 0), point(i, radius * 1.35, 0.6), 0.04);
  }
  const merged = mergeGeometries(bars);
  bars.forEach((b) => b.dispose());
  return merged;
}

/** Counter-rotating cages around a pulsing core. */
export function Vortex({ at, timeline: t, origin, compact }: SceneProps) {
  const root = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const core = useRef<THREE.Group>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const rays = useRef<THREE.InstancedMesh>(null);
  const count = compact ? 10 : 18;
  const rayCount = compact ? 90 : 220;
  const glow = usePainted(512, 512, paintGlow);

  const cages = useMemo(
    () => Array.from({ length: count }, (_, i) => cage(i % 3 === 0 ? 8 : 6, 3.4 + noise(i) * 1.2 + (i % 4) * 1.5)),
    [count],
  );
  useEffect(() => () => cages.forEach((c) => c.dispose()), [cages]);

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const colour = new THREE.Color();
    const z = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < rayCount; i++) {
      const a = noise(i) * Math.PI * 2;
      const r = 2.5 + noise(i + 1) * 13;
      q.setFromAxisAngle(z, a - Math.PI / 2);
      matrix.compose(
        new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -24 + noise(i + 2) * 44),
        q,
        new THREE.Vector3(0.035, 0.6 + noise(i + 3) * 2.4, 0.035),
      );
      rays.current?.setMatrixAt(i, matrix);
      rays.current?.setColorAt(i, colour.set(COLOURS[i % COLOURS.length]!).multiplyScalar(2));
    }
    if (rays.current) rays.current.instanceMatrix.needsUpdate = true;
  }, [rayCount]);

  useFrame(({ clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    g.visible = s > t.vortex[0] - 6 && s < t.blue[0] + 6;
    lamp.current!.intensity = g.visible ? 60 : 0;
    if (!g.visible) return;

    const time = clock.elapsedTime;
    const p = within(t.vortex, s);
    const appear = ramp(s, t.vortex[0] - 6, t.vortex[0] + 16);
    g.scale.setScalar(1 + (1 - appear) * 3.5);
    const spin = time * 0.22 + p * p * 5;
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      ring.rotation.z = (i % 2 ? -1 : 1) * spin * (0.5 + noise(i + 7)) + i * 0.4;
      ring.rotation.x = Math.sin(time * 0.3 + i) * 0.08;
      ring.position.z = -22 + ((i * (40 / count) + p * p * 30 + time * 0.8) % 40);
    });
    rays.current!.rotation.z = -spin * 0.3;
    const beat = 1 + Math.sin(time * 4) * 0.08;
    core.current!.scale.setScalar((0.8 + ramp(p, 0.3, 1) * 2.4) * beat);
    core.current!.rotation.set(time * 0.7, time * 0.9, 0);
    halo.current!.opacity = 0.5 + p * 0.5;
  });

  return (
    <group position={[0, 0, origin]}>
      <group ref={root}>
        {cages.map((geometry, i) => (
          <mesh key={i} ref={(el) => void (rings.current[i] = el)} geometry={geometry} frustumCulled={false}>
            <meshStandardMaterial
              color="#2a1454"
              emissive={COLOURS[i % COLOURS.length]}
              emissiveIntensity={i % 3 === 0 ? 1.5 : 0.55}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        ))}
        <instancedMesh ref={rays} args={[undefined, undefined, rayCount]} frustumCulled={false}>
          <boxGeometry />
          <meshBasicMaterial />
        </instancedMesh>
        <group position={[0, 0, -7]}>
          <group ref={core}>
            <mesh>
              <icosahedronGeometry args={[0.7, 1]} />
              <meshBasicMaterial color={[3, 1.6, 3]} wireframe />
            </mesh>
            <mesh scale={0.6}>
              <icosahedronGeometry args={[0.7, 3]} />
              <meshBasicMaterial color={[3, 2.2, 3]} />
            </mesh>
          </group>
          <sprite scale={[11, 11, 1]}>
            <spriteMaterial ref={halo} map={glow} color="#FF4FD8" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </sprite>
        </group>
      </group>
      {/* Outside the hidden group: a changing light count would rebuild every material. */}
      <pointLight ref={lamp} position={[0, 0, -5]} color="#FF00E5" intensity={0} distance={30} />
    </group>
  );
}
