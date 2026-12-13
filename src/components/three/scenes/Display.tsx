import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mark, within } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { ROOM_FRONT, roomSize } from './BlueRoom';
import { noise, type SceneProps } from './shared';

const point = new THREE.Vector3();
const offset = new THREE.Vector3();
const turn = new THREE.Quaternion();

/** A screen around the blue room, with a pane of glass the boy smashes through. */
export function Display({ at, timeline: t, origin, compact }: SceneProps) {
  const root = useRef<THREE.Group>(null);
  const casing = useRef<THREE.Group>(null);
  const pane = useRef<THREE.Mesh>(null);
  const glass = useRef<THREE.MeshBasicMaterial>(null);
  const cracks = useRef<THREE.MeshBasicMaterial>(null);
  const tiles = useRef<THREE.Group>(null);
  const { halfW, halfH } = roomSize(compact);

  const shards = useMemo(() => {
    const cols = compact ? 5 : 11;
    const rows = 7;
    // A jittered lattice, split into triangles that tile the pane.
    const corner = (i: number, j: number) => {
      const inside = i > 0 && i < cols && j > 0 && j < rows;
      return new THREE.Vector3(
        -halfW + ((i + (inside ? noise(i * 31 + j) - 0.5 : 0) * 0.7) / cols) * halfW * 2,
        -halfH + ((j + (inside ? noise(i * 17 + j * 5) - 0.5 : 0) * 0.7) / rows) * halfH * 2,
        0,
      );
    };
    const list: { centre: THREE.Vector3; points: THREE.Vector3[]; axis: THREE.Vector3; seed: number }[] = [];
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)] as const;
        for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
          const seed = list.length;
          const centre = tri.reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(3);
          list.push({
            centre,
            points: tri.map((v) => v.clone().sub(centre)),
            axis: new THREE.Vector3(noise(seed) - 0.5, noise(seed + 1) - 0.5, noise(seed + 2) - 0.5).normalize(),
            seed,
          });
        }
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 9), 3));
    const colours = new Float32Array(list.length * 9);
    const tints = ['#38BDF8', '#2563FF', '#DDE3FF', '#8B5CF6'].map((c) => new THREE.Color(c));
    list.forEach((_, i) => {
      for (let k = 0; k < 3; k++) tints[i % 4]!.toArray(colours, i * 9 + k * 3);
    });
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return { list, geometry };
  }, [compact, halfW, halfH]);

  useEffect(() => () => shards.geometry.dispose(), [shards]);

  useFrame(({ clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    const from = t.blue[1] - 8;
    const to = mark(t.finale, 0.35);
    g.visible = s > from && s < to;
    if (!g.visible) return;

    const time = clock.elapsedTime;
    const p = within(t.display, s);
    const burst = ramp(s, mark(t.display, 0.55), mark(t.finale, 0.3));
    const gone = ramp(s, mark(t.display, 0.75), mark(t.finale, 0.3));
    // The screen drops away behind him once he is out.
    casing.current!.position.set(0, -gone * 10, -gone * 6);
    casing.current!.rotation.x = -gone * 0.7;

    glass.current!.opacity = (0.04 + ramp(burst, 0, 0.15) * 0.34) * (1 - ramp(burst, 0.6, 1));
    cracks.current!.opacity = ramp(p, 0.45, 0.55) * 0.8 * (1 - ramp(burst, 0.5, 0.9));

    tiles.current!.visible = gone < 0.9;
    tiles.current!.children.forEach((tile, i) => {
      tile.rotation.set(Math.sin(time * 0.5 + i) * 0.3, Math.sin(time * 0.4 + i * 2) * 0.6, Math.sin(time * 0.3 + i) * 0.15);
      tile.position.y = Math.sin(time * 0.7 + i * 1.9) * 0.5 + (i - 1.5) * 1.6;
      tile.scale.setScalar(ramp(p, 0.1, 0.45) * (1 - gone));
    });

    const position = pane.current!.geometry.attributes.position as THREE.BufferAttribute;
    shards.list.forEach((shard, i) => {
      // Pieces near the point of impact leave first and fastest.
      const near = 1 - Math.min(shard.centre.length() / 8, 1);
      const force = burst * (1.5 + near * 2.5 + noise(shard.seed + 4) * 1.5);
      turn.setFromAxisAngle(shard.axis, burst * (4 + noise(shard.seed + 6) * 6));
      offset.copy(shard.centre).multiplyScalar(1 + force * 0.5);
      offset.y -= burst * burst * 3;
      offset.z += force * 2.4;
      shard.points.forEach((corner, k) => {
        point.copy(corner).applyQuaternion(turn).add(offset);
        position.setXYZ(i * 3 + k, point.x, point.y, point.z);
      });
    });
    position.needsUpdate = true;
  });

  const parts = [
    [0, halfH + 0.2, halfW * 2 + 0.8, 0.4],
    [0, -halfH - 0.35, halfW * 2 + 0.8, 0.7],
    [-halfW - 0.2, 0, 0.4, halfH * 2],
    [halfW + 0.2, 0, 0.4, halfH * 2],
    [0, -halfH - 1.3, 1.6, 1.2],
    [0, -halfH - 2, 4, 0.25],
  ] as const;

  return (
    <group position={[0, 0, origin + ROOM_FRONT]}>
      <group ref={root}>
        <group ref={casing}>
          {parts.map(([x, y, w, h], i) => (
            <mesh key={i} position={[x, y, 0]} scale={[w, h, 0.4]}>
              <boxGeometry />
              <meshStandardMaterial color="#1D4ED8" roughness={0.2} metalness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, -halfH - 0.35, 0.24]} scale={[halfW * 0.6, 0.07, 0.02]}>
            <boxGeometry />
            <meshBasicMaterial color={[0.5, 1.8, 2.4]} />
          </mesh>
        </group>
        {/* Small floating screens beside the large one */}
        <group ref={tiles}>
          {[0, 1, 2, 3].map((i) => (
            <group key={i} position={[(i % 2 ? 1 : -1) * (halfW + (compact ? 0.2 : 2)), 0, 1.5 + (i % 3)]}>
              <mesh>
                <boxGeometry args={[1.5, 0.95, 0.06]} />
                <meshBasicMaterial color={i % 2 ? '#2563FF' : '#38BDF8'} />
              </mesh>
              <mesh position={[0, 0, 0.05]}>
                <planeGeometry args={[1.25, 0.72]} />
                <meshBasicMaterial color="#0716B8" />
              </mesh>
            </group>
          ))}
        </group>
        <mesh ref={pane} geometry={shards.geometry} frustumCulled={false}>
          <meshBasicMaterial ref={glass} vertexColors transparent side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh geometry={shards.geometry} frustumCulled={false}>
          <meshBasicMaterial ref={cracks} color="#cfe6ff" wireframe transparent depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
