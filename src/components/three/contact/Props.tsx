/** Furniture and toys for the contact boy. All procedural and built at mount. */
import { useEffect, useLayoutEffect, useMemo, useRef, type Ref } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BALL_RADIUS, DESK_YAW } from './routine';

const WOOD = '#8a5a3b';
const METAL = '#2b2f3f';
const BARK = '#4a2f28';
const PINKS = ['#fbcfe8', '#f9a8d4', '#f472b6'];

/** Repeatable pseudo-random numbers, so the tree looks the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function Shadow({ size, position, ref }: { size: [number, number]; position?: [number, number, number]; ref?: Ref<THREE.Mesh> }) {
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={position ?? [0, 0.01, 0]} scale={[size[0], size[1], 1]}>
      <circleGeometry args={[1, 40]} />
      <meshBasicMaterial color="#000000" transparent opacity={0.32} depthWrite={false} />
    </mesh>
  );
}

function Box({ size, position, color, rotation }: { size: [number, number, number]; position: [number, number, number]; color: string; rotation?: [number, number, number] }) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.75} />
    </mesh>
  );
}

export function Bench() {
  return (
    <group>
      {[-0.22, 0.02, 0.26].map((z) => (
        <Box key={z} size={[2.5, 0.09, 0.22]} position={[0, 0.5, z - 0.02]} color={WOOD} />
      ))}
      {[0.95, 1.25].map((y) => (
        <Box key={y} size={[2.5, 0.2, 0.07]} position={[0, y, -0.42]} color={WOOD} />
      ))}
      {[-1.1, 1.1].map((x) => (
        <group key={x}>
          <Box size={[0.09, 0.46, 0.09]} position={[x, 0.23, 0.26]} color={METAL} />
          <Box size={[0.09, 1.42, 0.09]} position={[x, 0.71, -0.42]} color={METAL} />
          <Box size={[0.09, 0.08, 0.7]} position={[x, 0.43, -0.06]} color={METAL} />
        </group>
      ))}
      <Shadow size={[1.5, 0.6]} />
    </group>
  );
}

/** Trunk and branches as [points, thickness]. */
const LIMBS: [[number, number, number][], number][] = [
  [[[0, 0, 0], [-0.25, 1.1, 0.05], [0.15, 2.2, 0], [0, 3.3, 0]], 0.34],
  [[[0, 2.6, 0], [0.9, 3.7, 0.15], [1.7, 4.3, 0.3], [2.6, 4.55, 0.35]], 0.17],
  [[[0, 3.1, 0], [-0.7, 4, -0.1], [-1.5, 4.5, 0]], 0.15],
  [[[0, 3.2, 0], [0.25, 4.3, -0.15], [0.6, 5.1, -0.1]], 0.16],
];

/** Blossom clusters as [x, y, z, radius]. */
const CROWN: [number, number, number, number][] = [
  [2.6, 4.7, 0.3, 0.75],
  [1.6, 4.8, 0.2, 0.85],
  [0.6, 5.4, -0.1, 1],
  [-0.6, 4.9, 0, 0.95],
  [-1.6, 4.55, 0, 0.75],
  [0.5, 4.5, 0.3, 0.7],
];

function tapered(points: [number, number, number][], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(curve, 24, radius, 8);
  const position = geometry.attributes.position!;
  const at = new THREE.Vector3();
  const centre = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const k = Math.floor(i / 9) / 24;
    curve.getPointAt(k, centre);
    at.fromBufferAttribute(position, i).sub(centre).multiplyScalar(1 - 0.65 * k).add(centre);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  return geometry;
}

const BLOSSOMS = 260;
const PETALS = 28;

export function CherryTree({ falling }: { falling: boolean }) {
  const blossoms = useRef<THREE.InstancedMesh>(null);
  const petals = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  const limbs = useMemo(() => LIMBS.map(([points, radius]) => tapered(points, radius)), []);
  useEffect(() => () => limbs.forEach((g) => g.dispose()), [limbs]);
  const drift = useMemo(() => {
    const random = seeded(91);
    return Array.from({ length: PETALS }, () => ({ x: random() * 5 - 1.8, z: random() * 1.6 - 0.4, offset: random(), pace: 0.07 + random() * 0.06 }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useLayoutEffect(() => {
    const random = seeded(7);
    const colour = new THREE.Color();
    for (let i = 0; i < BLOSSOMS; i++) {
      const [x, y, z, r] = CROWN[i % CROWN.length]!;
      const angle = random() * Math.PI * 2;
      const lift = random() * 2 - 1;
      const reach = r * (0.55 + random() * 0.45);
      const flat = Math.sqrt(1 - lift * lift);
      dummy.position.set(x + Math.cos(angle) * flat * reach, y + lift * reach * 0.65, z + Math.sin(angle) * flat * reach * 0.7);
      dummy.rotation.set(random() * 3, random() * 3, 0);
      dummy.scale.setScalar(0.17 + random() * 0.14);
      dummy.updateMatrix();
      blossoms.current!.setMatrixAt(i, dummy.matrix);
      blossoms.current!.setColorAt(i, colour.set(PINKS[Math.floor(random() * PINKS.length)]!));
    }
    for (let i = 0; i < PETALS; i++) petals.current!.setColorAt(i, colour.set(PINKS[i % PINKS.length]!));
    blossoms.current!.instanceMatrix.needsUpdate = true;
  }, [dummy]);

  useFrame((_, delta) => {
    if (falling) time.current += Math.min(delta, 1 / 30);
    drift.forEach((p, i) => {
      const k = (p.offset + time.current * p.pace) % 1;
      const spin = time.current * 2 + i;
      dummy.position.set(p.x + Math.sin(spin * 0.6) * 0.3, 4.4 * (1 - k) + 0.04, p.z);
      dummy.rotation.set(spin, spin * 0.7, i);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      petals.current!.setMatrixAt(i, dummy.matrix);
    });
    petals.current!.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {limbs.map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <meshStandardMaterial color={BARK} roughness={0.95} />
        </mesh>
      ))}
      <instancedMesh ref={blossoms} args={[undefined, undefined, BLOSSOMS]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.8} emissive="#f472b6" emissiveIntensity={0.16} flatShading />
      </instancedMesh>
      <instancedMesh ref={petals} args={[undefined, undefined, PETALS]} frustumCulled={false}>
        <circleGeometry args={[0.075, 6]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
      <Shadow size={[1.3, 0.6]} />
    </group>
  );
}

/** Built upright, neck up, origin in the middle of the body. */
export function Guitar({ ref }: { ref: Ref<THREE.Group> }) {
  return (
    <group ref={ref}>
      {(
        [
          [-0.14, 0.36],
          [0.27, 0.26],
        ] as const
      ).map(([y, r]) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r, r, 0.19, 36]} />
          <meshStandardMaterial color="#d9822b" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, 0.1]}>
        <circleGeometry args={[0.11, 28]} />
        <meshStandardMaterial color="#1c120c" />
      </mesh>
      <Box size={[0.24, 0.06, 0.04]} position={[0, -0.27, 0.11]} color="#1c120c" />
      <Box size={[0.11, 0.9, 0.07]} position={[0, 0.9, 0.04]} color="#4a2f1f" />
      <Box size={[0.19, 0.24, 0.07]} position={[0, 1.44, 0.04]} color="#d9822b" />
      {[-0.035, 0, 0.035].map((x) => (
        <Box key={x} size={[0.007, 1.58, 0.007]} position={[x, 0.52, 0.12]} color="#e8ecf5" />
      ))}
    </group>
  );
}

export function Football({ ref }: { ref: Ref<THREE.Mesh> }) {
  const geometry = useMemo(() => {
    const ball = new THREE.IcosahedronGeometry(BALL_RADIUS, 5);
    // Dark patches centred on the corners of an icosahedron, as on a real ball.
    const corners = new THREE.IcosahedronGeometry(1, 0).attributes.position!;
    const spots = Array.from({ length: corners.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(corners, i).normalize());
    const position = ball.attributes.position!;
    const colours = new Float32Array(position.count * 3);
    const at = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).normalize();
      const dark = spots.some((s) => at.dot(s) > 0.93);
      colours.set(dark ? [0.02, 0.02, 0.04] : [0.85, 0.87, 0.92], i * 3);
    }
    ball.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return ball;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh ref={ref} geometry={geometry}>
      <meshStandardMaterial vertexColors roughness={0.45} />
    </mesh>
  );
}

/** Lines of made-up code, drawn as coloured strokes of text. */
function codeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = 'rgba(4, 12, 16, 0.82)';
  c.fillRect(0, 0, 256, 512);
  c.font = 'bold 15px monospace';
  const words = ['const', 'root@sys:~$', 'ssh', '0xFF3A', 'await', 'decrypt()', '{', '}', '=>', 'if', 'node', '1011', 'push', 'grep', 'OK', 'return'];
  const colours = ['#4ade80', '#4ade80', '#38bdf8', '#a7f3d0'];
  const random = seeded(23);
  for (let y = 16; y < 512; y += 19) {
    let x = 10 + Math.floor(random() * 3) * 16;
    while (x < 170 + random() * 70) {
      const word = words[Math.floor(random() * words.length)]!;
      c.fillStyle = colours[Math.floor(random() * colours.length)]!;
      c.fillText(word, x, y);
      x += c.measureText(word).width + 9;
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 0.5);
  return texture;
}

/** Where the floating screens hang, as [x, z] beside and behind him. */
const SCREENS: [number, number][] = [
  [1.7, -0.1],
  [-0.95, -1.35],
];

export interface DeskParts {
  stool: THREE.Group | null;
  screens: THREE.Group | null;
  light: THREE.PointLight | null;
}

/** Facing +z from the chair: desk, laptop, and two floating screens that open while he types. */
export function Desk({ parts, glow }: { parts: DeskParts; glow: { current: number } }) {
  const code = useMemo(() => codeTexture(), []);
  useEffect(() => () => code.dispose(), [code]);
  const texture = useRef<THREE.Texture>(code);

  useFrame((_, delta) => {
    texture.current.offset.y = (texture.current.offset.y - Math.min(delta, 1 / 30) * 0.22 * glow.current) % 1;
  });

  return (
    <group>
      <group ref={(g) => void (parts.stool = g)}>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.12, 32]} />
          <meshStandardMaterial color="#4347bd" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.46, 12]} />
          <meshStandardMaterial color={METAL} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.3, 0.34, 0.07, 28]} />
          <meshStandardMaterial color={METAL} />
        </mesh>
      </group>

      <group position={[0, 0, 1.15]}>
        <Box size={[1.9, 0.09, 0.8]} position={[0, 1.08, 0]} color={WOOD} />
        {[-0.85, 0.85].flatMap((x) => [-0.3, 0.3].map((z) => <Box key={`${x}${z}`} size={[0.08, 1.04, 0.08]} position={[x, 0.52, z]} color={METAL} />))}
        {/* Laptop: keyboard towards him, lid at the far edge */}
        <Box size={[0.8, 0.045, 0.52]} position={[0, 1.15, -0.08]} color="#9aa3bb" />
        <group position={[0, 1.17, 0.18]} rotation={[0.28, 0, 0]}>
          <Box size={[0.8, 0.52, 0.035]} position={[0, 0.26, 0]} color="#9aa3bb" />
          <mesh position={[0, 0.26, -0.02]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.72, 0.45]} />
            <meshBasicMaterial map={code} />
          </mesh>
          <mesh position={[0, 0.26, 0.02]}>
            <circleGeometry args={[0.06, 24]} />
            <meshBasicMaterial color="#4ade80" />
          </mesh>
        </group>
        <mesh position={[-0.68, 1.23, 0]}>
          <cylinderGeometry args={[0.09, 0.08, 0.22, 20]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.4} />
        </mesh>
        <Shadow size={[1.15, 0.6]} />
      </group>

      <pointLight ref={(l) => void (parts.light = l)} position={[0, 1.9, 0.9]} color="#4ade80" intensity={0} distance={5} />

      <group ref={(g) => void (parts.screens = g)}>
        {SCREENS.map(([x, z]) => (
          <mesh key={x} position={[x, 2.9, z]} rotation={[0, -DESK_YAW, 0]}>
            <planeGeometry args={[1.15, 1.45]} />
            <meshBasicMaterial map={code} transparent depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
