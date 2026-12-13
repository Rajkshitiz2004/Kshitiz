import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkillVisual } from '../../types/portfolio';

const CYAN = '#38BDF8';
const VIOLET = '#818CF8';

const Solid = ({ color = '#232842' }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.25} metalness={0.6} />;
const Glow = ({ color = CYAN, power = 1.4 }: { color?: string; power?: number }) => (
  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={power} />
);

/** Runs `animate` every frame on the children of a group. */
function Animated({ animate, children }: { animate: (group: THREE.Group, t: number) => void; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => ref.current && animate(ref.current, clock.elapsedTime));
  return <group ref={ref}>{children}</group>;
}

type Vec = [number, number, number];

function Bar({ from, to, color = CYAN, radius = 0.07 }: { from: Vec; to: Vec; color?: string; radius?: number }) {
  const a = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(a);
  const length = direction.length();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return (
    <mesh position={a.addScaledVector(direction, 0.5)} quaternion={quaternion}>
      <capsuleGeometry args={[radius, length, 4, 12]} />
      <Glow color={color} />
    </mesh>
  );
}

/** Code brackets turning around a core. */
const Code = () => (
  <Animated animate={(g, t) => (g.rotation.y = Math.sin(t * 0.7) * 0.6)}>
    {[-1, 1].map((s) => (
      <group key={s}>
        <Bar from={[s * 0.8, 0.8, 0]} to={[s * 1.5, 0, 0]} radius={0.12} />
        <Bar from={[s * 1.5, 0, 0]} to={[s * 0.8, -0.8, 0]} radius={0.12} />
      </group>
    ))}
    <Bar from={[-0.3, -0.9, 0]} to={[0.3, 0.9, 0]} color={VIOLET} radius={0.12} />
  </Animated>
);

/** Interface panels separating into layers. */
const Frontend = () => (
  <group rotation={[0.1, -0.55, 0]}>
    <Animated animate={(g, t) => g.children.forEach((c, i) => (c.position.z = (i - 1) * (0.5 + Math.sin(t * 1.2) * 0.3)))}>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[(i - 1) * 0.22, (i - 1) * 0.18, 0]}>
          <mesh>
            <boxGeometry args={[2.1, 1.4, 0.06]} />
            <meshStandardMaterial color={i === 2 ? VIOLET : '#232842'} transparent opacity={0.6} roughness={0.2} />
          </mesh>
          <Bar from={[-0.9, 0.52, 0.06]} to={[-0.3, 0.52, 0.06]} radius={0.035} />
          {[0.1, -0.15, -0.4].map((y, k) => (
            <Bar key={y} from={[-0.9, y, 0.06]} to={[0.8 - ((k + i) % 3) * 0.4, y, 0.06]} color="#F4F6FB" radius={0.025} />
          ))}
        </group>
      ))}
    </Animated>
  </group>
);

/** Server rack with blinking lights. */
const Backend = () => (
  <group rotation={[0.1, -0.5, 0]}>
    <Animated
      animate={(g, t) =>
        g.children.forEach((unit, i) =>
          unit.children.slice(1).forEach((led, k) => (led.visible = Math.sin(t * (3 + k) + i * 2 + k) > -0.4)),
        )
      }
    >
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[0, (i - 1.5) * 0.52, 0]}>
          <mesh>
            <boxGeometry args={[1.9, 0.42, 1.1]} />
            <Solid />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[-0.7 + k * 0.2, 0, 0.57]}>
              <sphereGeometry args={[0.05, 12, 8]} />
              <Glow color={k === 1 ? VIOLET : CYAN} power={2} />
            </mesh>
          ))}
        </group>
      ))}
    </Animated>
  </group>
);

/** Stacked discs with rotating rings. */
const Database = () => (
  <group rotation={[0.35, 0, 0]}>
    {[-0.65, 0, 0.65].map((y) => (
      <group key={y} position={[0, y, 0]}>
        <mesh>
          <cylinderGeometry args={[0.95, 0.95, 0.48, 48]} />
          <Solid />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.24, 0]}>
          <torusGeometry args={[0.95, 0.025, 8, 64]} />
          <Glow />
        </mesh>
      </group>
    ))}
    <Animated animate={(g, t) => g.rotation.set(Math.sin(t * 0.8) * 0.3, t * 0.9, 0.25)}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.55, 0.03, 8, 80, Math.PI * 1.5]} />
        <Glow color={VIOLET} />
      </mesh>
    </Animated>
  </group>
);

/** Cubes orbiting a hub. */
const Cloud = () => (
  <group rotation={[0.4, 0, 0]}>
    <mesh>
      <icosahedronGeometry args={[0.55, 1]} />
      <Glow color={VIOLET} power={0.8} />
    </mesh>
    <Animated animate={(g, t) => (g.rotation.y = t * 0.6)}>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        const at: Vec = [Math.cos(a) * 1.5, Math.sin(a * 2) * 0.4, Math.sin(a) * 1.5];
        return (
          <group key={i}>
            <Bar from={[0, 0, 0]} to={at} radius={0.018} />
            <mesh position={at} rotation={[a, a, 0]}>
              <boxGeometry args={[0.44, 0.44, 0.44]} />
              <Solid color="#3b4270" />
            </mesh>
          </group>
        );
      })}
    </Animated>
  </group>
);

const LAYERS = [3, 4, 2].map((count, l) =>
  Array.from({ length: count }, (_, i): Vec => [(l - 1) * 1.2, (i - (count - 1) / 2) * 0.65, Math.sin(i * 3 + l) * 0.3]),
);
const LINKS = LAYERS.slice(0, -1).flatMap((layer, l) => layer.flatMap((a) => LAYERS[l + 1]!.map((b) => [a, b] as const)));

/** Neural network with pulses travelling along its links. */
const Ai = () => (
  <Animated animate={(g, t) => (g.rotation.y = Math.sin(t * 0.5) * 0.7)}>
    {LAYERS.flat().map((at) => (
      <mesh key={at.join()} position={at}>
        <sphereGeometry args={[0.15, 20, 14]} />
        <Glow color={VIOLET} power={1} />
      </mesh>
    ))}
    {LINKS.map(([a, b]) => (
      <Bar key={`${a}-${b}`} from={a} to={b} color="#4a5280" radius={0.01} />
    ))}
    <Animated
      animate={(g, t) =>
        g.children.forEach((pulse, i) => {
          const [a, b] = LINKS[(i * 3) % LINKS.length]!;
          const k = (t * 0.7 + i * 0.17) % 1;
          pulse.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
        })
      }
    >
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.065, 10, 8]} />
          <Glow power={2.5} />
        </mesh>
      ))}
    </Animated>
  </Animated>
);

function Gear({ radius, teeth, color, speed, position }: { radius: number; teeth: number; color: string; speed: number; position: Vec }) {
  return (
    <group position={position}>
      <Animated animate={(g, t) => (g.rotation.z = t * speed)}>
        <mesh>
          <torusGeometry args={[radius * 0.7, radius * 0.24, 10, 48]} />
          <Solid color={color} />
        </mesh>
        <mesh>
          <torusGeometry args={[radius * 0.25, radius * 0.09, 8, 24]} />
          <Glow />
        </mesh>
        {Array.from({ length: teeth }, (_, i) => {
          const a = (i / teeth) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * radius, Math.sin(a) * radius, 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[radius * 0.28, radius * 0.22, radius * 0.4]} />
              <Solid color={color} />
            </mesh>
          );
        })}
      </Animated>
    </group>
  );
}

/** Interlocking gears. */
const Tools = () => (
  <group rotation={[0, -0.4, 0]}>
    <Gear radius={0.95} teeth={14} color="#5057c9" speed={0.6} position={[-0.45, -0.2, 0]} />
    <Gear radius={0.6} teeth={9} color="#3b4270" speed={-0.93} position={[0.95, 0.65, 0]} />
  </group>
);

/** Used when a category names no visual. */
const Core = () => (
  <Animated animate={(g, t) => g.rotation.set(t * 0.3, t * 0.5, 0)}>
    <mesh>
      <octahedronGeometry args={[0.8]} />
      <Solid color="#3b4270" />
    </mesh>
    <mesh>
      <icosahedronGeometry args={[1.35, 0]} />
      <meshBasicMaterial color={CYAN} wireframe />
    </mesh>
  </Animated>
);

const VISUALS: Record<SkillVisual, () => ReactNode> = {
  code: Code,
  frontend: Frontend,
  backend: Backend,
  database: Database,
  cloud: Cloud,
  ai: Ai,
  tools: Tools,
};

export function SkillObject({ visual }: { visual?: SkillVisual }) {
  const Shape = (visual && VISUALS[visual]) || Core;
  return <Shape />;
}
