import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Studio } from './Studio';
import { Ready } from './Ready';
import { LOOKS, RING_INNER, RING_OUTER, planetMaterial, ringMaterial } from './planets';

/** Collision radius of one piece, in world units. */
const RADIUS = 0.92;

/** Every planet is this size. */
const PLANET_RADIUS = 0.8;

interface Body {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  /** Lean of the planet's own axis. */
  tilt: THREE.Euler;
  /** Turn about that axis, and how fast it turns. */
  angle: number;
  speed: number;
}

/** Small seeded generator so the cluster starts the same way every load. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const push = new THREE.Vector3();

/** One physics step: drift to the centre, push apart on contact, dodge the cursor. */
function step(bodies: Body[], dt: number, cursor: THREE.Vector3 | null) {
  for (const b of bodies) {
    // Flatter pull on x gives a wide cluster.
    b.velocity.x -= b.position.x * 1.1 * dt;
    b.velocity.y -= b.position.y * 1.8 * dt;
    b.velocity.z -= b.position.z * 2.2 * dt;
    if (cursor) {
      push.copy(b.position).sub(cursor);
      push.z *= 0.25;
      const distance = push.length();
      if (distance < 2.4) b.velocity.addScaledVector(push.normalize(), (2.4 - distance) * 22 * dt);
    }
  }
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i]!;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j]!;
      push.copy(a.position).sub(b.position);
      const distance = push.length();
      const overlap = RADIUS * 2 - distance;
      if (overlap <= 0 || distance === 0) continue;
      push.multiplyScalar((overlap * 14 * dt) / distance);
      a.velocity.add(push);
      b.velocity.sub(push);
    }
  }
  const drag = Math.exp(-1.6 * dt);
  for (const b of bodies) {
    b.velocity.multiplyScalar(drag);
    b.position.addScaledVector(b.velocity, dt);
    b.angle += b.speed * (1 + b.velocity.length() * 0.6) * dt;
  }
}

function createBodies(count: number): Body[] {
  const next = random(7);
  const range = (size: number) => (next() - 0.5) * size;
  const bodies = Array.from({ length: count }, () => ({
    position: new THREE.Vector3(range(9), range(6), range(4)),
    velocity: new THREE.Vector3(),
    tilt: new THREE.Euler(range(1), 0, range(1.2)),
    angle: range(6),
    speed: 0.2 + next() * 0.35,
  }));
  // Settle first, so the first frame is already a loose, separated cluster.
  for (let i = 0; i < 90; i++) step(bodies, 1 / 60, null);
  return bodies;
}

function Pieces({ count, animate, offset }: { count: number; animate: boolean; offset: number }) {
  const group = useRef<THREE.Group>(null);
  const planets = useRef<(THREE.Group | null)[]>([]);
  const bodies = useRef<Body[]>([]);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const cursor = useRef(new THREE.Vector3());
  const looks = useMemo(() => LOOKS.slice(0, count), [count]);
  const sphere = useMemo(() => new THREE.SphereGeometry(PLANET_RADIUS, 64, 48), []);
  const disc = useMemo(() => new THREE.RingGeometry(RING_INNER, RING_OUTER, 96), []);
  const materials = useMemo(() => looks.map(planetMaterial), [looks]);
  const rings = useMemo(() => looks.map((l) => (l.ring ? ringMaterial(l.ring) : null)), [looks]);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => () => {
    sphere.dispose();
    disc.dispose();
  }, [sphere, disc]);

  useEffect(() => () => {
    materials.forEach((m) => m.dispose());
    rings.forEach((m) => m?.dispose());
  }, [materials, rings]);

  useEffect(() => {
    bodies.current = createBodies(count);
    invalidate();
  }, [count, invalidate]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      pointer.current = {
        x: ((e.clientX - r.left) / r.width) * 2 - 1,
        y: 1 - ((e.clientY - r.top) / r.height) * 2,
      };
    };
    const onLeave = () => (pointer.current = null);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onLeave);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onLeave);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [gl]);

  useFrame(({ viewport }, delta) => {
    const g = group.current;
    if (!g) return;
    const shift = offset * viewport.width;
    g.position.x = shift;
    if (animate) {
      const p = pointer.current;
      if (p) cursor.current.set((p.x * viewport.width) / 2 - shift, (p.y * viewport.height) / 2, 0.5);
      // Clamp so a background tab doesn't explode the cluster on return.
      step(bodies.current, Math.min(delta, 1 / 30), p ? cursor.current : null);
      const scrolled = Math.min(window.scrollY / window.innerHeight, 1);
      g.position.y = scrolled * 1.5;
      g.rotation.y = scrolled * 0.6;
    }
    bodies.current.forEach((b, i) => {
      const planet = planets.current[i];
      if (!planet) return;
      planet.position.copy(b.position);
      planet.rotation.copy(b.tilt);
      planet.children[0]!.rotation.y = b.angle;
    });
  });

  return (
    <group ref={group}>
      {looks.map((_, i) => (
        <group key={i} ref={(el) => void (planets.current[i] = el)}>
          <mesh geometry={sphere} material={materials[i]} />
          {rings[i] && <mesh geometry={disc} material={rings[i]} rotation={[Math.PI / 2, 0, 0]} />}
        </group>
      ))}
    </group>
  );
}

interface Props {
  compact: boolean;
  animate: boolean;
  onReady: () => void;
}

export default function Cluster({ compact, animate, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} className="h-full w-full">
      <Canvas
        // Measuring on scroll would postpone the canvas until scrolling stops.
        resize={{ scroll: false }}
        camera={{ position: [0, 0, 11], fov: 42 }}
        dpr={compact ? 1 : [1, 1.5]}
        frameloop={animate && visible ? 'always' : 'demand'}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <fog attach="fog" args={['#05060A', 10, 16]} />
        <directionalLight position={[-4, 6, 8]} intensity={2.6} />
        <directionalLight position={[6, -3, 2]} intensity={0.8} color="#818CF8" />
        <Studio />
        <Ready onReady={onReady} />
        <Pieces count={compact ? 16 : 30} animate={animate} offset={compact ? 0 : 0.14} />
      </Canvas>
    </div>
  );
}
