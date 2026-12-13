/**
 * The boy from the journey, back for the contact section: runs in, high-fives the visitor, then
 * loops between a bench under a cherry tree (guitar), a football, and his desk (coding).
 */
import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ramp } from '../../lib/utils';
import { Boy } from './Boy';
import { Bench, CherryTree, Desk, Football, Guitar, Shadow, type DeskParts } from './contact/Props';
import { applyChase, chasing, createChase, kickBall } from './contact/chase';
import { createFrame, DESK_YAW, INTRO, LOOP, routine, STILL, TRICKS_AT, TRICKS_FOR } from './contact/routine';
import { Ready } from './Ready';
import { Studio } from './Studio';

const { lerp, clamp } = THREE.MathUtils;

const FOV = 22;
const PITCH = 0.19;
/** World height the view must always hold: the tree plus a little air. */
const HEIGHT = 7;

function Performance({ playing, still }: { playing: boolean; still: boolean }) {
  const boy = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.Group>(null);
  const tree = useRef<THREE.Group>(null);
  const bench = useRef<THREE.Group>(null);
  const desk = useRef<THREE.Group>(null);
  const guitar = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const ballShadow = useRef<THREE.Mesh>(null);
  const [parts] = useState<DeskParts>(() => ({ stool: null, screens: null, light: null }));
  const glow = useRef(0);
  const [frame] = useState(createFrame);
  const state = useRef(frame.boy);
  const time = useRef(0);
  const [chase] = useState(createChase);
  const stage = useRef({ minX: 0, maxX: 0, deskX: 0 });
  const target = useRef<THREE.Mesh>(null);
  const nudged = useRef(0);

  const kick = (e: ThreeEvent<MouseEvent>, hard: boolean) => {
    e.stopPropagation();
    // Not before the run-in and high five are over.
    if (!playing || time.current < INTRO) return;
    if (!hard && performance.now() - nudged.current < 400) return;
    nudged.current = performance.now();
    // Away from the side that was touched; dead centre goes either way.
    const off = e.point.x - ball.current!.position.x;
    const direction = Math.abs(off) > 0.08 ? -Math.sign(off) : Math.random() < 0.5 ? -1 : 1;
    if (!chasing(chase)) {
      // The tricks follow a fixed path, so they start again afterwards.
      const u = (time.current - INTRO) % LOOP;
      if (u > TRICKS_AT && u < TRICKS_AT + TRICKS_FOR) time.current -= u - TRICKS_AT;
    }
    kickBall(chase, direction, hard, frame, stage.current);
  };

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 1 / 30);
    // The routine waits while he is after the ball.
    if (playing && !chasing(chase)) time.current += dt;

    // Spread the three stations to suit the width, then back the camera off until they all fit.
    const aspect = size.width / size.height;
    const wide = HEIGHT * aspect;
    const gap = clamp(wide / 2 - 3.6, 3.7, 8.5);
    const height = Math.max(HEIGHT, (2 * gap + 7) / aspect);
    const width = height * aspect;
    // On a wide screen the scene sits towards the right.
    const centre = Math.max(width / 2 - gap - 4.6, 0.4);
    const distance = height / (2 * Math.tan((FOV * Math.PI) / 360));
    const lookY = height / 2 - 0.55;
    camera.position.set(0, lookY + Math.sin(PITCH) * distance, Math.cos(PITCH) * distance);
    camera.lookAt(0, lookY, 0);

    const f = frame;
    routine(f, still ? STILL : time.current, gap, -width / 2 - 1.4, centre);
    const benchX = centre - gap;
    Object.assign(stage.current, { minX: 0.6 - width / 2, maxX: centre + gap - 1.7, deskX: centre + gap });
    if (playing) applyChase(chase, f, stage.current, dt);

    boy.current!.position.set(f.x, f.y, f.z);
    shadow.current!.position.set(f.x, 0.012, f.z);

    tree.current!.position.set(benchX - 1.35, 0, -1.5);
    bench.current!.position.set(benchX, 0, -0.05);
    desk.current!.position.set(centre + gap, 0, 0.1);

    // From leaning on the end of the bench to across his lap.
    const g = f.guitar;
    const arc = Math.sin(g * Math.PI);
    guitar.current!.position.set(
      lerp(benchX - 1.55, benchX - 0.14, g),
      lerp(0.52, 1.02, g) + arc * 0.5,
      lerp(0.3, 0.62, g) + arc * 0.4,
    );
    guitar.current!.rotation.set(lerp(-0.12, -0.15, g), lerp(0, 0.2, g), lerp(-0.2, -1.3, g));

    ball.current!.position.copy(f.ball);
    ball.current!.rotation.set(f.ball.y * 1.7, f.ball.y * 0.9, chasing(chase) ? -f.ball.x / 0.3 : 0);
    target.current!.position.copy(f.ball);
    ballShadow.current!.position.set(f.ball.x, 0.014, f.ball.z);
    ballShadow.current!.scale.setScalar(lerp(0.34, 0.16, clamp(f.ball.y / 4, 0, 1)));

    glow.current = f.glow;
    parts.stool?.position.set(0, 0, lerp(-0.8, -0.05, f.stool));
    if (parts.light) parts.light.intensity = f.glow * 7;
    if (parts.screens) {
      parts.screens.visible = f.glow > 0.01;
      parts.screens.scale.y = ramp(f.glow, 0, 1);
      parts.screens.position.y = (1 - f.glow) * 2.7;
    }

    const ring = flash.current!;
    ring.visible = f.hit > 0 && f.hit < 1;
    if (ring.visible) {
      ring.position.set(f.x + 1.1, f.y + 1.8, f.z + 0.4);
      ring.scale.setScalar(0.3 + f.hit * 1.1);
      ring.children.forEach((c) => (((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - f.hit));
    }
  }, -1);

  return (
    <>
      <group ref={tree}>
        <CherryTree falling={playing} />
      </group>
      <group ref={bench}>
        <Bench />
      </group>
      <group ref={desk} rotation={[0, DESK_YAW, 0]}>
        <Desk parts={parts} glow={glow} />
      </group>
      <Guitar ref={guitar} />
      <Football ref={ball} />
      {/* An easier thing to tap than the ball itself */}
      <mesh
        ref={target}
        visible={false}
        onClick={(e) => kick(e, true)}
        onPointerOver={(e) => e.pointerType === 'mouse' && kick(e, false)}
      >
        <sphereGeometry args={[0.6, 16, 12]} />
      </mesh>
      <Shadow ref={ballShadow} size={[0.34, 0.34]} />
      <group ref={boy}>
        <Boy state={state} />
      </group>
      <Shadow ref={shadow} size={[0.8, 0.45]} />
      {/* The clap of the high five */}
      <group ref={flash} visible={false}>
        <mesh>
          <ringGeometry args={[0.42, 0.5, 48]} />
          <meshBasicMaterial color="#38BDF8" transparent depthTest={false} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0]} rotation={[0, 0, a]}>
              <planeGeometry args={[0.24, 0.06]} />
              <meshBasicMaterial color="#818CF8" transparent depthTest={false} />
            </mesh>
          );
        })}
      </group>
    </>
  );
}

interface Props {
  compact: boolean;
  animate: boolean;
  onReady: () => void;
}

export default function ContactBoy({ compact, animate, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!!entry?.isIntersecting);
        // He waits until most of his stage is on screen.
        if (entry && entry.intersectionRatio >= 0.6) setStarted(true);
      },
      { threshold: [0, 0.6] },
    );
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={host} className="h-full w-full">
      <Canvas
        flat
        // Measuring on scroll would postpone the canvas until scrolling stops.
        resize={{ scroll: false }}
        camera={{ fov: FOV, far: 200 }}
        dpr={compact ? 1 : [1, 1.5]}
        frameloop={animate && visible ? 'always' : 'demand'}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.3} />
        <directionalLight position={[-4, 6, 8]} intensity={1.25} />
        <directionalLight position={[5, 3, -6]} intensity={2.4} color="#818CF8" />
        <Studio />
        <Ready onReady={onReady} />
        <Performance playing={animate && started && visible} still={!animate} />
      </Canvas>
    </div>
  );
}
