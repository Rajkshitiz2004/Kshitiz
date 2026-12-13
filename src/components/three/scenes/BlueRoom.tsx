import { useEffect, useMemo, useRef } from 'react';
import { ramp } from '../../../lib/utils';
import { mark, within } from '../../../lib/journey';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { noise, usePainted, type SceneProps } from './shared';

/** Room size; the display's screen is cut to match its cross-section. */
export const roomSize = (compact: boolean) => ({ halfW: compact ? 3 : 7.4, halfH: 4.4 });
/** Front and back of the room, relative to the boy's origin. */
export const ROOM_FRONT = 3;
const ROOM_DEPTH = 42;

/** Rounded white shapes scattered over blue: rings, discs and clover knots. */
function paintWall(ctx: CanvasRenderingContext2D, seed: number) {
  ctx.fillStyle = '#123BFF';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.fillStyle = ctx.strokeStyle = '#DDE3FF';
  for (let i = 0; i < 16; i++) {
    const n = seed * 97 + i * 13;
    const x = 80 + (i % 4) * 256 + (noise(n) - 0.5) * 100;
    const y = 80 + Math.floor(i / 4) * 256 + (noise(n + 1) - 0.5) * 100;
    const r = 34 + noise(n + 2) * 54;
    const kind = Math.floor(noise(n + 3) * 3);
    ctx.lineWidth = 20 + noise(n + 4) * 14;
    ctx.beginPath();
    if (kind === 0) {
      ctx.ellipse(x, y, r, r * (0.5 + noise(n + 5) * 0.5), noise(n + 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 1) {
      ctx.ellipse(x, y, r * 0.7, r * 0.4, noise(n + 6) * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + noise(n + 6) * 3;
        ctx.moveTo(x + Math.cos(a) * r * 0.6 + r * 0.5, y + Math.sin(a) * r * 0.6);
        ctx.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
  }
}

function useWall(seed: number, repeatX: number, repeatY: number) {
  const texture = usePainted(1024, 1024, (ctx) => paintWall(ctx, seed), String(seed));
  useEffect(() => {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }, [texture, repeatX, repeatY]);
  return texture;
}

/** An arched doorway outline. */
function doorShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.8, -1.8);
  s.lineTo(-0.8, 0.8);
  s.absarc(0, 0.8, 0.8, Math.PI, 0, true);
  s.lineTo(0.8, -1.8);
  return s;
}

/** A solid blue room with white decoration, glowing doorways and floating rings. */
export function BlueRoom({ at, timeline: t, origin, compact }: SceneProps) {
  const root = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const { halfW, halfH } = roomSize(compact);
  const floor = useWall(1, 1, 4.5);
  const ceiling = useWall(2, 1, 4.5);
  const left = useWall(3, 4.5, 1);
  const right = useWall(4, 4.5, 1);
  const back = useWall(5, 1, 0.6);
  // Trims the room back to the screen's edge as the camera pulls out of it.
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), []);
  const planes = useMemo(() => [clip], [clip]);
  const door = useMemo(() => new THREE.ShapeGeometry(doorShape(), 24), []);
  useEffect(() => () => door.dispose(), [door]);

  useFrame(({ clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    g.visible = s > t.blue[0] && s < mark(t.finale, 0.3);
    if (!g.visible) return;

    const front = 24 + (ROOM_FRONT - 24) * ramp(s, t.blue[1] - 8, mark(t.display, 0.2));
    clip.constant = origin + front;
    // Drops away together with the screen around it.
    const gone = ramp(s, mark(t.display, 0.75), mark(t.finale, 0.3));
    g.position.set(0, -gone * 13, -gone * 6);
    const time = clock.elapsedTime;
    const p = within([t.blue[0], t.display[1]], s);
    const slide = p * 1.4 + time * 0.025;
    // The decoration streams past, which reads as travelling through the room.
    floor.offset.y = slide;
    ceiling.offset.y = -slide;
    left.offset.x = slide;
    right.offset.x = -slide;
    rings.current!.children.forEach((ring, i) => {
      ring.rotation.set(time * 0.35 + i, time * 0.25 + i * 2, i);
      ring.position.y = Math.sin(time * 0.6 + i * 1.7) * 1.6 + (i % 2 ? 1 : -1);
    });
  });

  const length = ROOM_DEPTH + 21;
  const middle = ROOM_FRONT + 21 - length / 2;
  const walls = [
    { map: floor, at: [0, -halfH, middle], turn: [-Math.PI / 2, 0, 0], size: [halfW * 2, length], shade: '#b9c2ff' },
    { map: ceiling, at: [0, halfH, middle], turn: [Math.PI / 2, 0, 0], size: [halfW * 2, length], shade: '#dfe4ff' },
    { map: left, at: [-halfW, 0, middle], turn: [0, Math.PI / 2, 0], size: [length, halfH * 2], shade: '#ffffff' },
    { map: right, at: [halfW, 0, middle], turn: [0, -Math.PI / 2, 0], size: [length, halfH * 2], shade: '#cdd5ff' },
    { map: back, at: [0, 0, ROOM_FRONT - ROOM_DEPTH], turn: [0, 0, 0], size: [halfW * 2, halfH * 2], shade: '#ffffff' },
  ] as const;

  return (
    <group position={[0, 0, origin]}>
      <group ref={root}>
        {walls.map((w) => (
          <mesh key={w.at.join()} position={[...w.at]} rotation={[...w.turn]}>
            <planeGeometry args={[...w.size]} />
            <meshBasicMaterial map={w.map} color={w.shade} fog={false} clippingPlanes={planes} />
          </mesh>
        ))}
        {[-5, -15, -25].map((z) =>
          [-1, 1].map((side) => (
            <mesh key={`${z}${side}`} geometry={door} position={[side * (halfW - 0.03), -halfH + 2.2, z]} rotation={[0, -side * Math.PI / 2, 0]} scale={1.2}>
              <meshBasicMaterial color={[0.95, 1, 1.25]} fog={false} />
            </mesh>
          )),
        )}
        <group ref={rings}>
          {Array.from({ length: compact ? 4 : 9 }, (_, i) => (
            <mesh key={i} position={[(i % 2 ? 1 : -1) * halfW * (0.45 + noise(i) * 0.35), 0, -3 - i * 2.6]} scale={0.45 + noise(i + 3) * 0.6}>
              <torusGeometry args={[0.8, 0.24, 16, 40]} />
              <meshStandardMaterial color="#ffffff" roughness={0.25} metalness={0.1} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
