import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Change the character's look here. */
const LOOK = {
  skin: '#b9794f',
  hair: '#1a1210',
  hoodie: '#5a5fe6',
  hoodieTrim: '#4347bd',
  jeans: '#27304f',
  shoes: '#f4f6fb',
  soles: '#38bdf8',
  headphones: '#f4f6fb',
  headphonesGlow: '#38bdf8',
  face: '#140d0b',
};

/** Blend weights, 0 to 1, plus body angles in radians. Written by the scene each frame. */
export interface BoyState {
  /** 0 faces the camera, 1 faces away. */
  turn: number;
  /** 0 upright, 1 stretched out headfirst with arms ahead. */
  dive: number;
  /** 0 arms ahead, 1 arms swept out like wings. */
  glide: number;
  /** Lean into a turn. */
  bank: number;
  /** Star jump: arms thrown up and out. */
  burst: number;
  /** Relaxed standing. */
  stand: number;
  /** Knee bend on landing. */
  crouch: number;
  /** Running, and where in the stride cycle he is, in radians. */
  run: number;
  stride: number;
  /** Extra body rotation, and head turn, in radians. */
  yaw: number;
  headYaw: number;
  /** Raised hand, waving. */
  wave: number;
  /** Sitting upright on a seat. */
  seat: number;
  /** Holding a guitar, and strumming it. */
  guitar: number;
  strum: number;
  /** Typing at a desk. */
  type: number;
  /** Football tricks: a foot flick on either side, a knee lift, a header, arms out. */
  kickR: number;
  kickL: number;
  kneeUp: number;
  header: number;
  balance: number;
  /** Right hand held up for a high five, and the push of the clap. */
  highFive: number;
  slap: number;
}

export const restingBoy = (): BoyState => ({
  turn: 0, dive: 0, glide: 0, bank: 0, burst: 0, stand: 0, crouch: 0, run: 0, stride: 0, yaw: 0, headYaw: 0, wave: 0, seat: 0, guitar: 0, strum: 0, type: 0, kickR: 0, kickL: 0, kneeUp: 0, header: 0, balance: 0, highFive: 0, slap: 0,
});

/** Joint angles for the right side; the left mirrors them. */
interface Pose {
  armX: number;
  armZ: number;
  elbowX: number;
  elbowZ: number;
  hipX: number;
  hipZ: number;
  knee: number;
  head: number;
}

const FLOAT: Pose = { armX: -0.35, armZ: 1.15, elbowX: -0.5, elbowZ: 0.85, hipX: -0.25, hipZ: 0.16, knee: 0.55, head: 0.05 };
const DIVE: Pose = { armX: -2.85, armZ: 0.12, elbowX: -0.12, elbowZ: 0, hipX: 0.12, hipZ: 0.09, knee: 0.18, head: -0.55 };
const GLIDE: Pose = { armX: -0.25, armZ: 1.3, elbowX: -0.2, elbowZ: 0.1, hipX: 0.15, hipZ: 0.16, knee: 0.3, head: -0.6 };

const BURST: Pose = { armX: -0.35, armZ: 2.25, elbowX: -0.1, elbowZ: 0.25, hipX: -0.15, hipZ: 0.38, knee: 0.35, head: -0.12 };
const STAND: Pose = { armX: 0.02, armZ: 0.2, elbowX: -0.18, elbowZ: 0.06, hipX: 0, hipZ: 0.04, knee: 0.02, head: 0 };
const CROUCH: Pose = { armX: -0.55, armZ: 0.65, elbowX: -0.6, elbowZ: 0.1, hipX: -0.85, hipZ: 0.14, knee: 1.45, head: 0.18 };
/** Upright on a bench or stool, hands resting on the thighs. */
const SEAT: Pose = { armX: -0.45, armZ: 0.2, elbowX: -0.7, elbowZ: 0, hipX: -1.5, hipZ: 0.14, knee: 1.5, head: 0.03 };

const KEYS = Object.keys(FLOAT) as (keyof Pose)[];
const pose: Pose = { ...FLOAT };

function Cloth({ color, roughness = 0.82 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} />;
}

type Joint = RefObject<THREE.Group | null>;

function Arm({ side, shoulder, elbow }: { side: 1 | -1; shoulder: Joint; elbow: Joint }) {
  return (
    <group ref={shoulder} position={[side * 0.42, 0.98, 0]}>
      <mesh position={[0, -0.24, 0]}>
        <capsuleGeometry args={[0.165, 0.42, 8, 24]} />
        <Cloth color={LOOK.hoodie} />
      </mesh>
      <group ref={elbow} position={[0, -0.5, 0]}>
        <mesh position={[0, -0.18, 0]}>
          <capsuleGeometry args={[0.15, 0.34, 8, 24]} />
          <Cloth color={LOOK.hoodie} />
        </mesh>
        <mesh position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.1, 0.05, 12, 28]} />
          <Cloth color={LOOK.hoodieTrim} />
        </mesh>
        <group position={[0, -0.55, 0]}>
          <mesh scale={[0.85, 1, 0.6]}>
            <sphereGeometry args={[0.125, 24, 18]} />
            <Cloth color={LOOK.skin} roughness={0.55} />
          </mesh>
          {[-0.066, -0.022, 0.022, 0.066].map((x) => (
            <mesh key={x} position={[x, -0.13, 0]} rotation={[0, 0, x * 2.4]}>
              <capsuleGeometry args={[0.026, 0.09, 4, 12]} />
              <Cloth color={LOOK.skin} roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[-side * 0.1, -0.03, 0.04]} rotation={[0, 0, -side * 0.8]}>
            <capsuleGeometry args={[0.03, 0.08, 4, 12]} />
            <Cloth color={LOOK.skin} roughness={0.55} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Leg({ side, hip, knee }: { side: 1 | -1; hip: Joint; knee: Joint }) {
  return (
    <group ref={hip} position={[side * 0.2, 0.02, 0]}>
      <mesh position={[0, -0.3, 0]}>
        <capsuleGeometry args={[0.185, 0.44, 8, 24]} />
        <Cloth color={LOOK.jeans} />
      </mesh>
      <group ref={knee} position={[0, -0.62, 0]}>
        <mesh position={[0, -0.24, 0]}>
          <capsuleGeometry args={[0.16, 0.42, 8, 24]} />
          <Cloth color={LOOK.jeans} />
        </mesh>
        <mesh position={[0, -0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.135, 0.045, 12, 28]} />
          <Cloth color={LOOK.jeans} />
        </mesh>
        <group position={[0, -0.64, 0.08]}>
          <mesh scale={[0.8, 0.62, 1.35]}>
            <sphereGeometry args={[0.2, 28, 20]} />
            <Cloth color={LOOK.shoes} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.09, 0]} scale={[0.86, 1, 1.42]}>
            <cylinderGeometry args={[0.195, 0.185, 0.07, 32]} />
            <meshStandardMaterial color={LOOK.soles} emissive={LOOK.soles} emissiveIntensity={0.5} roughness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Tufts as [x, y, z, size], relative to the head. */
const HAIR: [number, number, number, number][] = [
  [-0.28, 0.36, 0.28, 0.17],
  [-0.1, 0.43, 0.33, 0.19],
  [0.1, 0.45, 0.32, 0.2],
  [0.28, 0.38, 0.26, 0.17],
  [0, 0.54, 0.1, 0.24],
  [0.2, 0.5, -0.06, 0.22],
  [-0.22, 0.5, -0.04, 0.22],
  [0, 0.2, -0.36, 0.26],
  [0.2, 0.06, -0.34, 0.2],
  [-0.2, 0.06, -0.34, 0.2],
];

function Head() {
  return (
    <group position={[0, 0.5, 0.02]}>
      <mesh scale={[0.98, 1, 0.94]}>
        <sphereGeometry args={[0.5, 48, 36]} />
        <Cloth color={LOOK.skin} roughness={0.55} />
      </mesh>
      {/* Hair: a shell tilted back off the forehead, then tufts */}
      <mesh rotation={[-0.5, 0, 0]} scale={[1, 1.02, 0.98]}>
        <sphereGeometry args={[0.525, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial color={LOOK.hair} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {HAIR.map(([x, y, z, size]) => (
        <mesh key={`${x},${z}`} position={[x, y, z]} scale={[1.1, 0.72, 1]}>
          <sphereGeometry args={[size, 24, 18]} />
          <Cloth color={LOOK.hair} roughness={0.7} />
        </mesh>
      ))}
      {/* Face */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.17, 0.03, 0.435]} scale={[0.8, 1.15, 0.45]}>
            <sphereGeometry args={[0.062, 24, 18]} />
            <meshStandardMaterial color={LOOK.face} roughness={0.15} />
          </mesh>
          <mesh position={[s * 0.15, 0.06, 0.464]}>
            <sphereGeometry args={[0.015, 12, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[s * 0.175, 0.165, 0.435]} rotation={[0, 0, Math.PI / 2 - s * 0.14]}>
            <capsuleGeometry args={[0.017, 0.09, 4, 12]} />
            <Cloth color={LOOK.hair} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.05, 0.475]} scale={[0.9, 0.8, 0.8]}>
        <sphereGeometry args={[0.045, 20, 16]} />
        <Cloth color={LOOK.skin} roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.12, 0.437]} rotation={[0.25, 0, Math.PI + 0.45]}>
        <torusGeometry args={[0.1, 0.014, 10, 24, Math.PI - 0.9]} />
        <Cloth color={LOOK.face} />
      </mesh>
      {/* Headphones */}
      <mesh position={[0, 0.02, -0.02]}>
        <torusGeometry args={[0.585, 0.045, 14, 48, Math.PI]} />
        <Cloth color={LOOK.headphones} roughness={0.3} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.53, -0.02, -0.02]} rotation={[0, 0, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.18, 0.18, 0.13, 36]} />
            <Cloth color={LOOK.headphones} roughness={0.3} />
          </mesh>
          <mesh position={[0, -s * 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.11, 0.018, 12, 36]} />
            <meshStandardMaterial color={LOOK.headphonesGlow} emissive={LOOK.headphonesGlow} emissiveIntensity={1.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const TORSO = [
  [0, -0.08],
  [0.3, -0.08],
  [0.36, -0.02],
  [0.36, 0.06],
  [0.39, 0.14],
  [0.41, 0.4],
  [0.42, 0.75],
  [0.38, 1],
  [0.26, 1.14],
  [0.12, 1.2],
  [0, 1.2],
].map(([x, y]) => new THREE.Vector2(x, y));
const torsoProfile = new THREE.SplineCurve(TORSO).getPoints(48).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y));

/** Stylised boy in a hoodie and headphones. Origin is at the hips; about 3.4 units tall. */
export function Boy({ state }: { state: RefObject<BoyState> }) {
  const yaw = useRef<THREE.Group>(null);
  const pitch = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const shoulderR = useRef<THREE.Group>(null);
  const shoulderL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const hipR = useRef<THREE.Group>(null);
  const hipL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const s = state.current;
    const t = clock.elapsedTime;
    const mix = THREE.MathUtils.lerp;
    for (const k of KEYS) {
      let value = mix(FLOAT[k], mix(DIVE[k], GLIDE[k], s.glide), s.dive);
      value = mix(value, BURST[k], s.burst);
      value = mix(value, STAND[k], Math.max(s.stand, s.run));
      value = mix(value, CROUCH[k], s.crouch);
      pose[k] = mix(value, SEAT[k], s.seat);
    }
    // Idle drift calms down once he is on his feet.
    const drift = Math.sin(t * 1.3) * 0.07 * (1 - 0.7 * s.stand) * (1 - s.run);
    const breathe = Math.sin(t * 1.8) * 0.02 * s.stand * (1 - s.run);
    const kick = Math.sin(t * 5) * 0.16 * s.dive;

    yaw.current?.rotation.set(0, s.turn * Math.PI + s.yaw, 0);
    pitch.current?.rotation.set(s.dive * 1.22 + drift * 0.4 + s.run * 0.24 + s.crouch * 0.18 + s.type * 0.12 + s.slap * 0.14, 0, s.bank);
    head.current?.rotation.set(
      pose.head + drift * 0.5 - s.run * 0.15 + s.type * 0.16 + Math.sin(t * 5.5) * 0.09 * s.strum + s.guitar * 0.1 - s.header * 0.55,
      s.headYaw + Math.sin(t * 0.6) * 0.1 * (1 - s.dive) * (1 - s.run),
      0,
    );
    for (const [side, shoulder, elbow, hip, knee] of [
      [1, shoulderR, elbowR, hipR, kneeR],
      [-1, shoulderL, elbowL, hipL, kneeL],
    ] as const) {
      const sway = drift * side + breathe * side;
      // Running cycle: legs and arms swing in opposite phase.
      const step = Math.sin(s.stride) * side;
      const lift = Math.max(Math.cos(s.stride) * side, 0);
      const loose = sway * 2 * (1 - s.stand);
      // Only one arm waves.
      const wave = side === 1 ? s.wave * (1 - s.run) : 0;
      const five = side === 1 ? s.highFive : 0;
      let armX = mix(pose.armX + sway + s.run * step * 1.15, mix(-0.25, -0.85, s.slap), five);
      let armZ = mix(mix(pose.armZ + drift + breathe, 2.45, wave), 2.05, five);
      let elbowX = mix(mix(pose.elbowX - s.run * 1.3, 0, wave), mix(-0.6, -0.2, s.slap), five);
      let elbowZ = mix(mix(side * pose.elbowZ + sway, 0.35 + Math.sin(t * 7) * 0.4, wave), 0.75, five);
      armZ = mix(armZ, 0.75, s.balance);
      elbowX = mix(elbowX, -0.5, s.balance);
      // Guitar: one hand on the neck, the other across the strings.
      armX = mix(armX, side === 1 ? -0.55 : -0.3, s.guitar);
      armZ = mix(armZ, side === 1 ? 0.75 : 0.35, s.guitar);
      elbowX = mix(elbowX, side === 1 ? -1.15 : -1.2 + Math.sin(t * 11) * 0.24 * s.strum, s.guitar);
      elbowZ = mix(elbowZ, side === 1 ? 0.2 : 0.5, s.guitar);
      // Typing: forearms level, hands tapping out of step.
      armX = mix(armX, -0.5, s.type);
      armZ = mix(armZ, 0.14, s.type);
      elbowX = mix(elbowX, -1.1 + Math.sin(t * 17 + side * 1.7) * 0.14, s.type);
      elbowZ = mix(elbowZ, -side * 0.18, s.type);
      shoulder.current?.rotation.set(armX, 0, side * armZ);
      elbow.current?.rotation.set(elbowX, 0, elbowZ);

      const kick_ = side === 1 ? s.kickR : s.kickL;
      const raise = side === 1 ? s.kneeUp : 0;
      let hipX = pose.hipX + side * kick + loose - s.run * step * 0.95;
      let bend = Math.max(pose.knee + loose - side * kick * 0.5 + s.run * (0.25 + lift * 1.5), 0);
      hipX = mix(mix(hipX, -0.9, kick_), -1.45, raise);
      bend = mix(mix(bend, 0.5, kick_), 1.65, raise);
      hip.current?.rotation.set(hipX, 0, side * pose.hipZ);
      knee.current?.rotation.set(bend, 0, 0);
    }
  });

  return (
    <group ref={yaw}>
      <group ref={pitch}>
        <mesh scale={[1, 1, 0.78]}>
          <latheGeometry args={[torsoProfile, 48]} />
          <Cloth color={LOOK.hoodie} />
        </mesh>
        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.78, 1]}>
          <torusGeometry args={[0.335, 0.06, 14, 48]} />
          <Cloth color={LOOK.hoodieTrim} />
        </mesh>
        {/* Front pocket and drawstrings */}
        <mesh position={[0, 0.3, 0.27]} scale={[1, 0.62, 0.28]}>
          <sphereGeometry args={[0.27, 32, 20]} />
          <Cloth color={LOOK.hoodieTrim} />
        </mesh>
        {[-0.09, 0.09].map((x) => (
          <mesh key={x} position={[x, 0.86, 0.325]} rotation={[-0.1, 0, 0]}>
            <capsuleGeometry args={[0.014, 0.2, 4, 10]} />
            <Cloth color={LOOK.headphones} />
          </mesh>
        ))}
        {/* Hood resting on the shoulders */}
        <mesh position={[0, 1.12, -0.06]} rotation={[Math.PI / 2 + 0.3, 0, 0]}>
          <torusGeometry args={[0.27, 0.12, 18, 40]} />
          <Cloth color={LOOK.hoodie} />
        </mesh>
        <mesh position={[0, 0.98, -0.3]} scale={[1, 1.05, 0.6]}>
          <sphereGeometry args={[0.28, 28, 20]} />
          <Cloth color={LOOK.hoodieTrim} />
        </mesh>
        <mesh position={[0, 1.22, 0]}>
          <cylinderGeometry args={[0.15, 0.17, 0.25, 24]} />
          <Cloth color={LOOK.skin} roughness={0.55} />
        </mesh>
        <group ref={head} position={[0, 1.26, 0]}>
          <Head />
        </group>
        <Arm side={1} shoulder={shoulderR} elbow={elbowR} />
        <Arm side={-1} shoulder={shoulderL} elbow={elbowL} />
        <mesh position={[0, 0, 0]} scale={[1.05, 0.7, 0.8]}>
          <sphereGeometry args={[0.33, 28, 20]} />
          <Cloth color={LOOK.jeans} />
        </mesh>
        <Leg side={1} hip={hipR} knee={kneeR} />
        <Leg side={-1} hip={hipL} knee={kneeL} />
      </group>
    </group>
  );
}
