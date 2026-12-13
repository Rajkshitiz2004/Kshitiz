import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { SkillCategory } from '../../types/portfolio';
import { mark, moods, within, zoneAt, type Timeline, type TunnelLayout } from '../../lib/journey';
import { ramp } from '../../lib/utils';
import { Boy, restingBoy } from './Boy';
import { Effects } from './Effects';
import { BlueRoom } from './scenes/BlueRoom';
import { Display } from './scenes/Display';
import { MirrorTunnel } from './scenes/MirrorTunnel';
import { Portal } from './scenes/Portal';
import { SkillArches, ZONE } from './scenes/SkillArches';
import { Stickers } from './scenes/Stickers';
import { Vortex } from './scenes/Vortex';
import { Studio } from './Studio';

export interface DiveProps {
  /** Scroll progress through the journey, 0 to 1. */
  progress: RefObject<number>;
  timeline: Timeline;
  skills: SkillCategory[];
  layout: TunnelLayout;
  headline: string;
  compact: boolean;
  /** True once the visitor reaches the end of the following section. */
  runOff: RefObject<boolean>;
  /** Space the boy stands in on narrow screens: after landing, then for the run. */
  landingSpot: RefObject<HTMLDivElement | null>;
  runway: RefObject<HTMLDivElement | null>;
}

const TAN = Math.tan((45 / 2) * (Math.PI / 180));
const { lerp, damp, clamp } = THREE.MathUtils;

/** Smooth curve through (position, value) keys that never overshoots or stops dead. */
function glide(keys: [number, number][], x: number) {
  const n = keys.length;
  if (x <= keys[0]![0]) return keys[0]![1];
  if (x >= keys[n - 1]![0]) return keys[n - 1]![1];
  const i = keys.findIndex((k) => k[0] > x) - 1;
  const slope = (j: number) => (keys[j + 1]![1] - keys[j]![1]) / (keys[j + 1]![0] - keys[j]![0]);
  const tangent = (j: number) => {
    if (j === 0 || j === n - 1) return 0;
    const before = slope(j - 1);
    const after = slope(j);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const [x0, y0] = keys[i]!;
  const [x1, y1] = keys[i + 1]!;
  const h = x1 - x0;
  const u = (x - x0) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * tangent(i) + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * h * tangent(i + 1)
  );
}

function World(props: DiveProps & { onWarm: () => void }) {
  const { progress, timeline: T, skills, layout, headline, compact, runOff, landingSpot, runway } = props;
  const at = useRef(progress.current * T.total);
  const boyState = useRef(restingBoy());
  const boy = useRef<THREE.Group>(null);
  const bloom = useRef(0.7);
  const flash = useRef<THREE.Mesh>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const flashAmount = useRef(0);
  /** Distance run so far towards the edge of the screen, speed, and total ground covered. */
  const run = useRef({ x: 0, speed: 0, travelled: 0 });
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const length = skills.length * ZONE;
  /** Where the boy is when the tunnel ends. */
  const E = -6 - (length + 9);
  /** Where he stands after bursting out of the screen. */
  const F = E + 7;

  const moodList = useMemo(
    () => moods(T).map((m) => ({ ...m, background: new THREE.Color(m.background), key: new THREE.Color(m.key), rim: new THREE.Color(m.rim) })),
    [T],
  );
  const sky = useMemo(() => ({ background: new THREE.Color('#000000'), fog: new THREE.Fog('#000000', 14, 46) }), []);

  useEffect(() => {
    scene.fog = sky.fog;
    invalidate();
    return () => {
      scene.fog = null;
    };
  }, [scene, sky, invalidate]);

  useFrame(({ camera, size, clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const time = clock.elapsedTime;
    at.current = damp(at.current, progress.current * T.total, 7, dt);
    const s = at.current;

    // Mood: sky, fog, light colours and bloom.
    let i = 0;
    while (i < moodList.length - 2 && s > moodList[i + 1]!.at) i++;
    const a = moodList[i]!;
    const b = moodList[i + 1]!;
    const k = clamp((s - a.at) / (b.at - a.at || 1), 0, 1);
    sky.background.copy(a.background).lerp(b.background, k);
    sky.fog.color.copy(sky.background);
    sky.fog.near = lerp(a.fog[0], b.fog[0], k);
    sky.fog.far = lerp(a.fog[1], b.fog[1], k);
    key.current!.color.copy(a.key).lerp(b.key, k);
    rim.current!.color.copy(a.rim).lerp(b.rim, k);
    // See-through while he arrives and once he has landed, so the site's background shows.
    const solid = ramp(s, mark(T.opening, 0.1), mark(T.opening, 0.5)) * (1 - ramp(within(T.exit, s), 0.15, 0.85));
    gl.setClearColor(sky.background, solid);
    // Bloom would paint the transparent areas black.
    bloom.current = lerp(a.bloom, b.bloom, k) * (solid < 0.999 ? 0 : 1);

    const open = within(T.opening, s);
    const u = within(T.tunnel, s);
    const settle = ramp(s, T.reveal[0] - 8, T.reveal[0] + 40); // upright again after the tunnel
    const breakout = ramp(s, mark(T.display, 0.52), mark(T.finale, 0.15));
    const land = ramp(within(T.exit, s), 0, 0.9);

    const pose = boyState.current;
    pose.turn = ramp(open, 0.35, 0.6) * (1 - settle);
    pose.dive = ramp(open, 0.55, 0.85) * (1 - settle);
    pose.glide = ramp(u, 0.02, 0.14) * (1 - ramp(u, 0.86, 0.96));
    pose.burst = ramp(s, mark(T.display, 0.45), mark(T.display, 0.65)) * (1 - ramp(s, mark(T.finale, 0.04), mark(T.finale, 0.2)));
    pose.crouch = ramp(s, mark(T.finale, 0.1), mark(T.finale, 0.2)) * (1 - ramp(s, mark(T.finale, 0.22), mark(T.finale, 0.4)));
    pose.stand = ramp(s, mark(T.finale, 0.06), mark(T.finale, 0.36));
    pose.wave = ramp(within(T.finale, s), 0.45, 0.65) * (1 - ramp(within(T.exit, s), 0, 0.3));

    const narrow = size.width < size.height ? 1.35 : 1;
    const side = size.width >= 1024;

    // Weave across the tunnel, away from each zone's object.
    const zone = zoneAt(layout, u);
    const phase = (zone.index + zone.q) * Math.PI;
    const weave = (compact ? 0.4 : 1.3) * ramp(u, 0, 0.08) * (1 - ramp(u, 0.9, 1));
    pose.bank = Math.cos(phase) * weave * 0.3;

    // Where he stands beside the next section: a point on screen mapped into the world.
    const standDistance = 10 * narrow;
    const halfH = standDistance * TAN;
    const halfW = (halfH * size.width) / size.height;
    let standX = 0.6 * halfW;
    let standY = -0.1 * halfH;
    let scale = 1;
    if (!side) {
      // He follows a gap in the page: the one above the next section, later the one below it.
      const landing = landingSpot.current?.getBoundingClientRect();
      const after = runway.current?.getBoundingClientRect();
      if (landing && after) {
        const canvas = gl.domElement.getBoundingClientRect();
        const late = landing.bottom < canvas.top && after.top < canvas.bottom;
        const centre = late ? after.top + landing.height * 0.6 : landing.top + landing.height / 2;
        const ndc = 1 - ((centre - canvas.top) / size.height) * 2;
        standX = 0;
        // While landing, the gap may still be below the screen; don't follow it down there.
        standY = (late ? ndc : Math.max(ndc, -0.3)) * halfH;
        scale = Math.min(((landing.height / size.height) * 2 * halfH) / 4.6, 1);
      }
    }

    // The run plays at its own speed, so he never freezes mid-stride.
    const r = run.current;
    const edge = halfW + 2.2 - standX;
    const remaining = (runOff.current && within(T.exit, s) > 0.97 ? edge : 0) - r.x;
    const arrived = Math.abs(remaining) < 0.03;
    const want = arrived ? 0 : Math.sign(remaining) * Math.min(6.5, Math.abs(remaining) * 4 + 0.5);
    r.speed = damp(r.speed, want, arrived ? 14 : 5, dt);
    r.x = clamp(r.x + r.speed * dt, 0, edge);
    r.travelled += Math.abs(r.speed) * dt;
    pose.run = Math.min(Math.abs(r.speed) / 3, 1);
    pose.stride = (r.travelled / (2.4 * scale)) * Math.PI * 2;

    // Stands turned towards the timeline; turns the way he runs.
    const idle = side ? -0.45 * land : 0;
    const heading = (r.speed >= 0 ? 1 : -1) * (Math.PI / 2);
    pose.yaw = lerp(idle, heading, pose.run);
    pose.headYaw = side ? -0.35 * land * (1 - pose.run) : 0;

    // Position: dive in, fly the tunnel, float through the scenes, burst out, step aside.
    const rise = ramp(open, 0, 0.3);
    const flyZ = -6 * ramp(open, 0.55, 1) - u * (length + 9);
    const boyZ = s < T.reveal[0] ? flyZ : lerp(E, F, breakout);
    const floatY = -0.35 - (1 - rise) * 6 - pose.dive * 0.3;
    const bounce = Math.abs(Math.sin(pose.stride)) * 0.16 * pose.run;
    const x = lerp(-Math.sin(phase) * weave, standX, land) + r.x;
    const y = lerp(floatY, standY - 0.33 * scale, land) - pose.crouch * 0.42 * scale + bounce;
    const body = boy.current!;
    const floating = 1 - pose.stand;
    body.position.set(x, y + Math.sin(time * 1.1) * 0.09 * floating, boyZ);
    body.scale.setScalar(lerp(1, scale, land));
    // Weightless sway, and one slow tumble while crossing the mirror tunnel and vortex.
    const roll = ramp(s, T.mirror[0], mark(T.vortex, 0.85));
    const sway = settle * floating;
    body.rotation.set(
      Math.sin(roll * Math.PI) * 0.6 + Math.sin(time * 0.7) * 0.06 * sway,
      Math.sin(roll * Math.PI * 2) * 0.5 + Math.sin(time * 0.45) * 0.16 * sway,
      roll * Math.PI * 2 + Math.sin(time * 0.55) * 0.05 * sway,
    );

    // Camera: trails him through the tunnel, then follows the scene's own path.
    const trailing = (7.6 + ramp(open, 0.62, 0.9) * 3 - ramp(u, 0, 0.1) * 2.4) * narrow;
    const distance = glide(
      (
        [
          [T.reveal[0], 8.2],
          [mark(T.reveal, 0.3), 10.5],
          [T.reveal[1], 8.4],
          [mark(T.portal, 0.75), 9.8],
          [T.shrink[1], 56],
          [mark(T.mirror, 0.5), 36],
          [T.mirror[1], 30],
          [T.shift[1], 26],
          [mark(T.vortex, 0.5), 30],
          [mark(T.vortex, 0.95), 17],
          [mark(T.blue, 0.2), 17],
          [T.blue[1], 12.5],
          [mark(T.display, 0.35), 21],
          [mark(T.display, 0.6), 22],
          [mark(T.finale, 0.3), 17],
          [T.finale[1], 16.6],
        ] as [number, number][]
      ).map(([p, d]) => [p, d * narrow]),
      s,
    );
    const level = settle;
    const lift = ramp(open, 0.75, 1) * 1.5 * (1 - level);
    const trail = lerp(-Math.sin(phase) * weave * 0.35, 0, level);
    const baseY = lerp(0.3, 0, level);
    const flying = s < T.reveal[0];
    const anchorZ = flying ? flyZ : E;
    const camZ = lerp(anchorZ + (flying ? trailing : distance), F + standDistance, land);
    camera.position.set(trail, baseY + lift, camZ);
    camera.lookAt(trail * 0.57, baseY + lift * 0.3, anchorZ - 5);

    // The white-pink peak. It can only change so fast, so quick scrolling can't strobe it.
    const peak = ramp(s, mark(T.vortex, 0.84), T.vortex[1]) * (1 - ramp(s, T.blue[0], mark(T.blue, 0.24)));
    flashAmount.current += clamp(peak - flashAmount.current, -2.4 * dt, 2.4 * dt);
    const veil = flash.current!;
    veil.visible = flashAmount.current > 0.005;
    veil.position.set(trail, baseY + lift, camZ - 1);
    (veil.material as THREE.MeshBasicMaterial).opacity = flashAmount.current * 0.88;
  }, -1);

  const scenes = { at, timeline: T, origin: E, compact };

  return (
    <>
      <ambientLight intensity={0.3} />
      <directionalLight ref={key} position={[-4, 6, 8]} intensity={1.25} />
      <directionalLight ref={rim} position={[5, 3, -6]} intensity={2.4} />
      <Studio />

      <group ref={boy}>
        <Boy state={boyState} />
      </group>

      <SkillArches {...scenes} skills={skills} layout={layout} boy={boy} />
      <Portal {...scenes} words={headline} />
      <MirrorTunnel {...scenes} boy={boy} />
      <Vortex {...scenes} />
      <BlueRoom {...scenes} />
      <Display {...scenes} />
      <Stickers {...scenes} />

      <mesh ref={flash} renderOrder={20}>
        <planeGeometry args={[4, 3]} />
        <meshBasicMaterial color="#f4c9ef" transparent depthTest={false} depthWrite={false} fog={false} />
      </mesh>

      <Effects strength={bloom} compact={compact} onWarm={props.onWarm} />
    </>
  );
}

export default function DiveScene({ active, onReady, ...props }: DiveProps & { active: boolean; onReady: () => void }) {
  const [warm, setWarm] = useState(false);
  return (
    <Canvas
      // No tone mapping: it greys out the saturated colours.
      flat
      // Measuring on scroll would postpone the canvas until scrolling stops.
      resize={{ scroll: false }}
      camera={{ position: [0, 0.3, 7.6], fov: 45, far: 160 }}
      dpr={props.compact ? 1 : [1, 1.5]}
      frameloop={active || !warm ? 'always' : 'demand'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => (gl.localClippingEnabled = true)}
    >
      <World
        {...props}
        onWarm={() => {
          setWarm(true);
          onReady();
        }}
      />
    </Canvas>
  );
}
