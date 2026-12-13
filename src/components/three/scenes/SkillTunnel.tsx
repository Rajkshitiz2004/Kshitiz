import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { within, type TunnelLayout } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { build, PALETTES, PERIOD } from './MirrorTunnel';
import { cage } from './Vortex';
import { noise, paintGlow, usePainted, type SceneProps } from './shared';

const CAGE_COLOURS = ['#FF2E63', '#38BDF8', '#8B5CF6', '#FF4FD8', '#7DD3FC'];
/** The mirror tunnel's colour sets, with its red one kept to red and teal as in the video. */
const SETS = [PALETTES[0]!, ['#3b0d14', '#164E63', '#E11D2E', '#C4002F', '#00D5C0', '#ff2a3d'].map((c) => new THREE.Color(c)), PALETTES[2]!, PALETTES[3]!];
const BACKDROPS = ['#010204', '#0a0204', '#021208', '#190720'].map((c) => new THREE.Color(c));

/**
 * Flat colour that fades with distance and can twist around the view axis. Additive,
 * so nothing needs sorting, and it writes no depth, so it can't cover a skill chip.
 */
function beamMaterial(colour = '#ffffff', far = 90) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColour: { value: new THREE.Color(colour) },
      uOpacity: { value: 0 },
      uFar: { value: far },
      uTwist: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTwist;
      uniform float uFar;
      varying vec3 vColour;
      varying float vFade;
      void main() {
        vec4 local = vec4(position, 1.0);
        vec3 facing = normal;
        vColour = vec3(1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          facing = mat3(instanceMatrix) * facing;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColour = instanceColor;
        #endif
        // Faces catch the light differently, which reads as metal without any lamps.
        vColour *= 0.55 + 0.45 * abs(dot(normalize(normalMatrix * facing), normalize(vec3(0.4, 0.7, 0.6))));
        vec4 view = modelViewMatrix * local;
        float turn = uTwist * -view.z * 0.035;
        view.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * view.xy;
        vFade = 1.0 - smoothstep(uFar * 0.3, uFar, -view.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      uniform float uOpacity;
      varying vec3 vColour;
      varying float vFade;
      void main() {
        gl_FragColor = vec4(uColour * vColour, uOpacity * vFade);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** A soft chromatic ring, like the lens flare around the centre of the frame. */
function paintLens(ctx: CanvasRenderingContext2D) {
  const g = ctx.createRadialGradient(256, 256, 150, 256, 256, 256);
  const stops = ['rgba(0,0,0,0)', 'rgba(255,40,40,0.55)', 'rgba(255,190,0,0.4)', 'rgba(40,255,120,0.45)', 'rgba(0,160,255,0.55)', 'rgba(0,0,0,0)'];
  stops.forEach((colour, i) => g.addColorStop(i / (stops.length - 1), colour));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
}

/** The lattice: the mirror corridor's frames, lights and glass, plus thin slats lining its walls. */
function lattice(compact: boolean) {
  const periods = compact ? 6 : 7;
  const parts = build(periods, compact ? 26 : 56);
  // Pull the fragments into tight knots on the four diagonals, and give the frames more body.
  for (const { position, scale } of parts.lights) {
    position.x = Math.sign(position.x) * (8 + (Math.abs(position.x) - 8) * 0.42);
    position.y = Math.sign(position.y) * (5.2 + (Math.abs(position.y) - 5.2) * 0.42);
    scale.multiplyScalar(0.82);
  }
  for (const { scale } of parts.bars) {
    if (scale.x < 0.1) scale.x *= 1.8;
    if (scale.y < 0.1) scale.y *= 1.8;
  }
  for (let i = 0; i < periods * (compact ? 90 : 200); i++) {
    const side = i % 2 ? 1 : -1;
    const flat = i % 4 < 2;
    const across = noise(i + 11) * 2 - 1;
    const length = 0.5 + noise(i + 12) * 2.6;
    parts.bars.push({
      position: new THREE.Vector3(
        flat ? across * 13 : side * (13 - noise(i + 13) * 1.4),
        flat ? side * (8.5 - noise(i + 13) * 1.2) : across * 8.5,
        -noise(i + 14) * periods * PERIOD,
      ),
      scale: new THREE.Vector3(flat ? 0.05 : 0.04, flat ? 0.04 : 0.05, length),
      tone: i % 5 === 0 ? 1 : 0,
      power: 0.5 + noise(i + 15),
    });
  }
  return parts;
}

/**
 * The skills flight in two moments: a lattice seen straight down its length, with
 * glowing fragments gathered on its diagonals, for as long as there are skills, then
 * a vortex of spinning cages.
 */
export function SkillTunnel({
  at,
  timeline: t,
  compact,
  boy,
  layout,
}: SceneProps & { boy: RefObject<THREE.Group | null>; layout: TunnelLayout }) {
  const root = useRef<THREE.Group>(null);
  const backdrop = useRef<THREE.MeshBasicMaterial>(null);
  const grid = useRef<THREE.Group>(null);
  const scroll = useRef<THREE.Group>(null);
  const bars = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const panes = useRef<THREE.InstancedMesh>(null);
  const vortex = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const rays = useRef<THREE.InstancedMesh>(null);
  const shards = useRef<THREE.InstancedMesh>(null);
  const echoes = useRef<THREE.Group>(null);
  const core = useRef<THREE.Sprite>(null);
  const lens = useRef<THREE.SpriteMaterial>(null);
  const painted = useRef(-1);
  const clear = useMemo(() => new THREE.Color(), []);
  const parts = useMemo(() => lattice(compact), [compact]);
  const glow = usePainted(512, 512, paintGlow);
  const flare = usePainted(512, 512, paintLens);

  const ringCount = compact ? 10 : 16;
  const rayCount = compact ? 80 : 200;
  const shardCount = compact ? 70 : 180;

  const cages = useMemo(
    () => Array.from({ length: ringCount }, (_, i) => cage(i % 3 === 0 ? 8 : 6, 3.6 + noise(i) * 1.2 + (i % 4) * 1.4)),
    [ringCount],
  );
  useEffect(() => () => cages.forEach((c) => c.dispose()), [cages]);

  const materials = useMemo(
    () => ({
      bars: beamMaterial(),
      lights: beamMaterial(),
      panes: beamMaterial(),
      rays: beamMaterial(),
      shards: beamMaterial(),
      cages: CAGE_COLOURS.map((c) => beamMaterial(c, 70)),
      ghost: new THREE.MeshBasicMaterial({ color: '#7fe7ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    }),
    [],
  );
  useEffect(
    () => () => [materials.bars, materials.lights, materials.panes, materials.rays, materials.shards, materials.ghost, ...materials.cages].forEach((m) => m.dispose()),
    [materials],
  );

  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const still = new THREE.Quaternion();
    const colour = new THREE.Color();
    const axis = new THREE.Vector3(0, 0, 1);
    for (const [mesh, list] of [[bars.current, parts.bars], [lights.current, parts.lights], [panes.current, parts.panes]] as const) {
      list.forEach((p, i) => {
        mesh?.setMatrixAt(i, matrix.compose(p.position, still, p.scale));
        mesh?.setColorAt(i, PALETTES[0]![p.tone]!);
      });
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    for (const [mesh, count, thin, inner, spread] of [
      [rays.current, rayCount, 0.035, 2.5, 12],
      [shards.current, shardCount, 0.16, 3, 6],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const a = noise(i + count) * Math.PI * 2;
        const r = inner + noise(i + 1) * spread;
        q.setFromAxisAngle(axis, a - Math.PI / 2);
        matrix.compose(
          new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -48 + noise(i + 2) * 48),
          q,
          new THREE.Vector3(thin, 0.2 + noise(i + 3) * (thin < 0.1 ? 2.4 : 0.5), thin),
        );
        mesh?.setMatrixAt(i, matrix);
        mesh?.setColorAt(i, colour.set(CAGE_COLOURS[i % CAGE_COLOURS.length]!).multiplyScalar(1.6));
      }
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    painted.current = -1;
  }, [parts, rayCount, shardCount]);

  useFrame(({ camera, gl, clock }) => {
    const s = at.current;
    const g = root.current;
    if (!g) return;
    // Faint copies of the boy, made as soon as he is mounted so the warm-up covers them.
    const copies = echoes.current;
    if (copies && !compact && !copies.children.length && boy.current) {
      for (let i = 0; i < 3; i++) {
        const copy = boy.current.clone(true);
        copy.traverse((o) => {
          if (o instanceof THREE.Mesh) o.material = materials.ghost;
        });
        copies.add(copy);
      }
    }

    const open = within(t.opening, s);
    const appear = ramp(open, 0.5, 0.8);
    const leave = ramp(s, t.reveal[0], t.reveal[0] + 30);
    const shown = appear * (1 - leave);
    g.visible = shown > 0.001;
    if (!g.visible) return;

    const u = within(t.tunnel, s);
    const time = clock.elapsedTime;
    // `grid` runs while there are skills, `after` from the last one to the end.
    const grid01 = Math.min(u / layout.end, 1);
    const after = Math.max((u - layout.end) / (1 - layout.end), 0);
    const turned = ramp(after, 0, 0.15);
    g.position.set(camera.position.x * 0.5, camera.position.y * 0.6, camera.position.z);

    // Sky: black, then dark red, deep green and plum, blended to the page's own at both ends.
    const stage = ramp(grid01, 0.25, 0.4) + ramp(grid01, 0.55, 0.7) + turned;
    const from = Math.min(Math.floor(stage), BACKDROPS.length - 2);
    gl.getClearColor(clear);
    backdrop.current!.color.copy(BACKDROPS[from]!).lerp(BACKDROPS[from + 1]!, stage - from);
    backdrop.current!.color.lerp(clear, 1 - shown);

    // Grid: it twists and swells as the vortex takes over.
    const lay = grid.current!;
    lay.visible = turned < 0.999;
    if (lay.visible) {
      // Moves with the scroll and keeps drifting when the visitor pauses.
      scroll.current!.position.z = (((u * 200 + time * 2.2) % PERIOD) + PERIOD) % PERIOD;
      const apart = 1 + (1 - appear) * 3 + turned * 1.6;
      lay.scale.set(apart * (compact ? 0.52 : 1), apart, 1);
      const twist = ramp(grid01, 0.94, 1);
      lay.rotation.z = Math.sin(time * 0.12) * 0.03 + twist * 0.6;
      const seen = shown * (1 - turned);
      for (const [material, opacity] of [[materials.bars, 0.62], [materials.lights, 1], [materials.panes, 0.14]] as const) {
        material.uniforms.uOpacity!.value = seen * opacity;
        material.uniforms.uTwist!.value = twist * 0.7;
      }

      // Steel, then red and cyan, emerald, and teal with yellow-green.
      const blend = ramp(grid01, 0.25, 0.32) + ramp(grid01, 0.52, 0.59) + ramp(grid01, 0.78, 0.85);
      const pulse = 1 + Math.sin(time * 2.2) * 0.12;
      const step = Math.round(blend * 60) + Math.round(pulse * 30) * 1000;
      if (step !== painted.current) {
        painted.current = step;
        const set = Math.min(Math.floor(blend), SETS.length - 2);
        const colour = new THREE.Color();
        for (const [mesh, list, gain] of [
          [bars.current, parts.bars, 1.15],
          [lights.current, parts.lights, pulse],
          [panes.current, parts.panes, 1],
        ] as const) {
          list.forEach((p, i) => {
            colour.copy(SETS[set]![p.tone]!).lerp(SETS[set + 1]![p.tone]!, blend - set);
            mesh?.setColorAt(i, colour.multiplyScalar(Math.min(p.power, 1.25) * gain));
          });
          if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    }

    // Vortex: alternate cages turn against each other and stream past.
    const swirl = vortex.current!;
    swirl.visible = turned > 0.001;
    const spin = after ** 2 * 3.1 + time * 0.16;
    if (swirl.visible) {
      const close = 1 + (1 - turned) * 2.2 + leave * 2;
      swirl.scale.set(close * (compact ? 0.56 : 1), close * (compact ? 0.8 : 1), 1);
      rings.current.forEach((ring, i) => {
        if (!ring) return;
        ring.rotation.z = (i % 2 ? -1 : 1) * spin * (0.5 + noise(i + 7)) + i * 0.4;
        ring.position.z = -52 + ((i * (48 / ringCount) + u * 108 + time * 1.2) % 48);
      });
      rays.current!.rotation.z = -spin * 0.3;
      shards.current!.rotation.z = spin * 0.5;
      materials.cages.forEach((m, i) => (m.uniforms.uOpacity!.value = turned * shown * (i % 3 === 0 ? 0.95 : 0.6)));
      materials.rays.uniforms.uOpacity!.value = turned * shown * 0.8;
      materials.shards.uniforms.uOpacity!.value = turned * shown;
    }

    // The core grows from nothing to pink-white. It rises with scroll only, so it can't flash.
    const bright = ramp(after, 0.2, 0.95) * turned * shown;
    const heart = core.current!;
    heart.visible = bright > 0.001;
    heart.scale.setScalar(3 + bright * 17);
    heart.material.opacity = bright * 0.75;
    heart.material.color.set('#8B5CF6').lerp(new THREE.Color('#FFD1F5'), bright);

    lens.current!.opacity = shown * (0.2 + Math.sin(time * 0.6) * 0.04) * (1 - turned * 0.6);

    const holder = echoes.current;
    if (holder && !compact) {
      materials.ghost.opacity = 0.09 * shown * ramp(grid01, 0.1, 0.25) * (1 - turned);
      holder.visible = materials.ghost.opacity > 0.002;
      holder.children.forEach((copy, i) => {
        copy.position.set((i % 2 ? 1 : -1) * (4.5 + i * 2.2), (i === 1 ? 3 : -2.4) + Math.sin(time * 0.6 + i) * 0.4, -16 - i * 4);
        copy.rotation.set(time * 0.12 + i, i * 1.7, time * 0.16 + i * 2);
        copy.scale.setScalar(1);
      });
    }
  });

  return (
    <group ref={root}>
      <mesh renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[110, 16, 12]} />
        <meshBasicMaterial ref={backdrop} side={THREE.BackSide} depthWrite={false} depthTest={false} fog={false} />
      </mesh>

      <group ref={grid}>
        <group position={[0, 0, PERIOD]}>
          <group ref={scroll}>
            <instancedMesh ref={bars} args={[undefined, undefined, parts.bars.length]} material={materials.bars} frustumCulled={false}>
              <boxGeometry />
            </instancedMesh>
            <instancedMesh ref={lights} args={[undefined, undefined, parts.lights.length]} material={materials.lights} frustumCulled={false}>
              <boxGeometry />
            </instancedMesh>
            <instancedMesh ref={panes} args={[undefined, undefined, parts.panes.length]} material={materials.panes} frustumCulled={false}>
              <boxGeometry />
            </instancedMesh>
          </group>
        </group>
      </group>

      <group ref={vortex}>
        {cages.map((geometry, i) => (
          <mesh key={i} ref={(el) => void (rings.current[i] = el)} geometry={geometry} material={materials.cages[i % materials.cages.length]} frustumCulled={false} />
        ))}
        <instancedMesh ref={rays} args={[undefined, undefined, rayCount]} material={materials.rays} frustumCulled={false}>
          <boxGeometry />
        </instancedMesh>
        <instancedMesh ref={shards} args={[undefined, undefined, shardCount]} material={materials.shards} frustumCulled={false}>
          <boxGeometry />
        </instancedMesh>
      </group>

      <group ref={echoes} />
      <sprite ref={core} position={[0, 0, -40]}>
        <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
      <sprite position={[0, 0, -30]} scale={[30, 30, 1]}>
        <spriteMaterial ref={lens} map={flare} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
    </group>
  );
}
