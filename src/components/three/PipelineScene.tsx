import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Point3D } from '../../lib/pipelinePath';
import { MOTION_OK } from '../../lib/motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

const RIBBON_SEGMENTS = 520;
const PARTICLE_COUNT = 220;

const RIBBON_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWidth;
  uniform float uAmp;
  uniform float uFreq;
  uniform float uPhase;
  uniform float uParallax;

  attribute vec3 aTangent;
  attribute float aSide;
  attribute float aArc;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = vec2(aArc, aSide * 0.5 + 0.5);

    // Envelope expands from a concentrated pinpoint at About Me (0.0)
    // and converges back to a pinpoint just after Projects (1.0).
    float originEnv = smoothstep(0.0, 0.11, aArc);
    float tailEnv = smoothstep(1.0, 0.87, aArc);
    float env = originEnv * tailEnv;

    // Perpendicular screen-space normal for crisp ribbon width.
    vec2 tang2 = normalize(aTangent.xy + vec2(0.0001, 0.0001));
    vec2 perp = vec2(-tang2.y, tang2.x);

    // Organic braided displacement for surrounding laser filaments.
    float wave = sin(aArc * uFreq - uTime * 1.15 + uPhase) * uAmp * env;
    float zWave = cos(aArc * (uFreq * 0.72) + uTime * 0.85 + uPhase) * (uAmp * 0.85) * env;

    float halfW = uWidth * mix(0.18, 1.0, env);
    vec3 displaced = position;
    displaced.xy += perp * (aSide * halfW + wave);
    displaced.z += zWave;

    // Subtle scroll-linked parallax based on 3D depth.
    displaced.x += (displaced.z / 120.0) * uParallax;

    vDepth = clamp((displaced.z + 140.0) / 280.0, 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const RIBBON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uMode; // 0 = atmospheric haze, 1 = primary core, 2 = laser filament
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    float arc = vUv.x;
    float across = abs(vUv.y - 0.5) * 2.0; // 0 at center, 1 at edge

    // Smooth scroll-synchronized reveal with soft feathered leading energy front.
    float reveal = 1.0 - smoothstep(max(0.0, uProgress - 0.09), uProgress + 0.015, arc);
    if (reveal <= 0.001) discard;

    // Head flare right near the advancing stream tip.
    float headDist = abs(arc - uProgress);
    float headBoost = exp(-headDist * headDist * 260.0) * 0.55 * step(0.01, uProgress);

    // Subtle traveling energy ripples along the stream.
    float shimmer = 0.86 + 0.14 * sin(arc * 36.0 - uTime * 2.2);

    // Envelope dims cleanly at origin awakening and post-Projects convergence.
    float endFade = smoothstep(0.0, 0.04, arc) * smoothstep(1.0, 0.90, arc);

    vec3 forest = vec3(0.02, 0.22, 0.09);
    vec3 emerald = vec3(0.13, 0.77, 0.37);
    vec3 neonLime = vec3(0.64, 0.90, 0.21);
    vec3 hotCore = vec3(0.97, 1.00, 0.91);

    float intensity = 0.0;
    vec3 color = emerald;

    if (uMode < 0.5) {
      // Wide atmospheric forest/emerald haze.
      float gauss = exp(-across * across * 5.2);
      color = mix(forest, emerald, gauss * 0.78);
      intensity = gauss * 0.38;
    } else if (uMode < 1.5) {
      // Primary luminous ribbon: emerald/lime halo + brilliant white-lime core.
      float halo = exp(-across * across * 7.5);
      float mid = exp(-across * across * 24.0);
      float core = exp(-across * across * 95.0);
      color = mix(emerald, neonLime, mid);
      color = mix(color, hotCore, core * 0.92 + headBoost * 0.35);
      intensity = (halo * 0.45 + mid * 0.65 + core * 1.15) * shimmer;
    } else {
      // Fine laser-like filament.
      float line = exp(-across * across * 32.0);
      float crisp = exp(-across * across * 120.0);
      color = mix(neonLime, hotCore, crisp * 0.78);
      intensity = (line * 0.45 + crisp * 0.85) * shimmer;
    }

    float depthScale = mix(0.65, 1.12, vDepth);
    float alpha = intensity * reveal * endFade * uOpacity * depthScale * (1.0 + headBoost);
    alpha = clamp(alpha, 0.0, 1.0);

    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

const PARTICLE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uPixelRatio;
  uniform float uParallax;

  attribute float aArc;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aScatter;

  varying float vAlpha;
  varying float vTint;

  void main() {
    float reveal = 1.0 - smoothstep(max(0.0, uProgress - 0.06), uProgress + 0.02, aArc);

    // Extra dispersion as particles dissolve beyond the final project.
    float tailFactor = smoothstep(0.84, 1.0, aArc);
    float driftAmp = mix(1.0, 2.35, tailFactor);

    vec3 pos = position;
    pos.x += sin(uTime * 0.9 + aPhase) * aScatter.x * driftAmp;
    pos.y += cos(uTime * 0.75 + aPhase * 1.3) * aScatter.y * driftAmp;
    pos.z += sin(uTime * 0.6 + aPhase * 0.7) * aScatter.z;
    pos.x += (pos.z / 120.0) * uParallax;

    // Gentle fade at origin and slow dissolution at the tail.
    float originFade = smoothstep(0.0, 0.03, aArc);
    float tailFade = smoothstep(1.0, 0.91, aArc);
    float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + aPhase * 3.0);

    vAlpha = reveal * originFade * tailFade * twinkle;
    vTint = fract(aPhase * 1.618);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uPixelRatio * mix(0.8, 1.25, clamp((pos.z + 140.0) / 280.0, 0.0, 1.0));
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vTint;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c) * 2.0;
    if (d > 1.0) discard;

    float glow = exp(-d * d * 4.5);
    vec3 emerald = vec3(0.20, 0.85, 0.45);
    vec3 neonLime = vec3(0.75, 0.95, 0.35);
    vec3 hot = vec3(0.98, 1.00, 0.92);

    vec3 col = mix(emerald, neonLime, vTint);
    col = mix(col, hot, exp(-d * d * 14.0) * 0.75);

    float alpha = glow * vAlpha * 0.82;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const SPARK_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPARK_FRAGMENT = /* glsl */ `
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    if (uIntensity <= 0.005) discard;
    float d = length(vUv - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    float halo = exp(-d * d * 5.0);
    float core = exp(-d * d * 24.0);
    vec3 col = mix(vec3(0.55, 0.92, 0.25), vec3(0.97, 1.0, 0.92), core);
    float alpha = clamp((halo * 0.55 + core * 0.95) * uIntensity, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

function buildRibbonGeometry(curve: THREE.CatmullRomCurve3, segments: number) {
  const vertexCount = (segments + 1) * 2;
  const positions = new Float32Array(vertexCount * 3);
  const tangents = new Float32Array(vertexCount * 3);
  const sides = new Float32Array(vertexCount);
  const arcs = new Float32Array(vertexCount);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);

    for (let s = 0; s < 2; s++) {
      const idx = i * 2 + s;
      positions[idx * 3] = pt.x;
      positions[idx * 3 + 1] = pt.y;
      positions[idx * 3 + 2] = pt.z;

      tangents[idx * 3] = tan.x;
      tangents[idx * 3 + 1] = tan.y;
      tangents[idx * 3 + 2] = tan.z;

      sides[idx] = s === 0 ? -1 : 1;
      arcs[idx] = t;
    }

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aTangent', new THREE.BufferAttribute(tangents, 3));
  geo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
  geo.setAttribute('aArc', new THREE.BufferAttribute(arcs, 1));
  geo.setIndex(indices);
  return geo;
}

function buildParticleGeometry(curve: THREE.CatmullRomCurve3, count: number, isCompact: boolean) {
  const positions = new Float32Array(count * 3);
  const arcs = new Float32Array(count);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const scatters = new Float32Array(count * 3);

  // Deterministic pseudo-random generator so particles stay stable across resizes.
  const rand = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < count; i++) {
    // Concentrate extra particles near the awakening start and dissolving ending.
    let t = rand(i + 1);
    if (i % 5 === 0) t = rand(i + 101) * 0.14;
    else if (i % 5 === 1) t = 0.85 + rand(i + 203) * 0.15;

    const pt = curve.getPointAt(t);
    const spread = isCompact ? 34 : 58;
    const ox = (rand(i + 307) - 0.5) * spread * 2;
    const oy = (rand(i + 409) - 0.5) * spread * 1.4;
    const oz = (rand(i + 503) - 0.5) * 90;

    positions[i * 3] = pt.x + ox;
    positions[i * 3 + 1] = pt.y + oy;
    positions[i * 3 + 2] = pt.z + oz;

    arcs[i] = t;
    sizes[i] = (isCompact ? 4 : 6) + rand(i + 601) * (isCompact ? 7 : 10);
    phases[i] = rand(i + 701) * Math.PI * 2;

    scatters[i * 3] = 8 + rand(i + 809) * 22;
    scatters[i * 3 + 1] = 8 + rand(i + 907) * 20;
    scatters[i * 3 + 2] = 10 + rand(i + 1009) * 24;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aArc', new THREE.BufferAttribute(arcs, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aScatter', new THREE.BufferAttribute(scatters, 3));
  return geo;
}

interface SceneProps {
  containerRef: RefObject<HTMLDivElement | null>;
  stickyRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
  animate: boolean;
}

const FILAMENT_SPECS = [
  { amp: 24, freq: 22, phase: 0.4, opacity: 0.72 },
  { amp: 34, freq: 16, phase: 2.1, opacity: 0.58 },
  { amp: 18, freq: 28, phase: 4.0, opacity: 0.64 },
  { amp: 44, freq: 12, phase: 5.2, opacity: 0.44 },
];

function LightStream({ containerRef, stickyRef, points3d, width, animate }: SceneProps) {
  const camera = useThree((s) => s.camera);
  const dpr = useThree((s) => s.viewport.dpr);
  const progressRef = useRef(animate ? 0 : 1);
  const lastTop = useRef<number | null>(null);
  const parallaxRef = useRef(0);
  const isCompact = width < 768;

  const {
    ribbonGeo,
    particleGeo,
    sparkGeo,
    sharedUniforms,
    materials,
    originSparkMat,
    tailSparkMat,
    originPt,
    tailPt,
  } = useMemo(() => {
    const vectors = points3d.map((p) => new THREE.Vector3(p.x - width * 0.5, -p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'centripetal', 0.48);

    const ribbonGeo = buildRibbonGeometry(curve, RIBBON_SEGMENTS);
    const particleGeo = buildParticleGeometry(curve, PARTICLE_COUNT, isCompact);
    const sparkGeo = new THREE.PlaneGeometry(1, 1);

    const sharedUniforms = {
      uTime: { value: 0 },
      uProgress: { value: animate ? 0 : 1 },
      uParallax: { value: 0 },
    };

    const makeRibbonMaterial = (
      mode: number,
      ribbonWidth: number,
      amp: number,
      freq: number,
      phase: number,
      opacity: number,
    ) =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERTEX,
        fragmentShader: RIBBON_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: sharedUniforms.uTime,
          uProgress: sharedUniforms.uProgress,
          uParallax: sharedUniforms.uParallax,
          uMode: { value: mode },
          uWidth: { value: ribbonWidth },
          uAmp: { value: amp },
          uFreq: { value: freq },
          uPhase: { value: phase },
          uOpacity: { value: opacity },
        },
      });

    const scale = isCompact ? 0.62 : 1;
    const hazeMat = makeRibbonMaterial(0, 118 * scale, 0, 1, 0, 0.85);
    const coreMat = makeRibbonMaterial(1, 36 * scale, 0, 1, 0, 0.92);
    const filamentMats = FILAMENT_SPECS.map((f) =>
      makeRibbonMaterial(2, 7.5 * scale, f.amp * scale, f.freq, f.phase, f.opacity),
    );

    const particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uProgress: sharedUniforms.uProgress,
        uParallax: sharedUniforms.uParallax,
        uPixelRatio: { value: dpr },
      },
    });

    const makeSparkMat = () =>
      new THREE.ShaderMaterial({
        vertexShader: SPARK_VERTEX,
        fragmentShader: SPARK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uIntensity: { value: 0 } },
      });

    return {
      ribbonGeo,
      particleGeo,
      sparkGeo,
      sharedUniforms,
      materials: { hazeMat, coreMat, filamentMats, particleMat },
      originSparkMat: makeSparkMat(),
      tailSparkMat: makeSparkMat(),
      originPt: curve.getPointAt(0.004),
      tailPt: curve.getPointAt(0.994),
    };
  }, [points3d, width, isCompact, dpr, animate]);

  useEffect(() => {
    return () => {
      ribbonGeo.dispose();
      particleGeo.dispose();
      sparkGeo.dispose();
      materials.hazeMat.dispose();
      materials.coreMat.dispose();
      materials.filamentMats.forEach((m) => m.dispose());
      materials.particleMat.dispose();
      originSparkMat.dispose();
      tailSparkMat.dispose();
    };
  }, [ribbonGeo, particleGeo, sparkGeo, materials, originSparkMat, tailSparkMat]);

  const originSparkRef = useRef<THREE.Mesh>(null);
  const tailSparkRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const container = containerRef.current;
    const sticky = stickyRef.current;
    if (!container || !sticky) return;

    const dt = Math.min(delta, 0.05);
    const cRect = container.getBoundingClientRect();
    const sRect = sticky.getBoundingClientRect();
    const vh = window.innerHeight || sRect.height;

    // Lock the camera Y 1:1 to the sticky viewport inside `container`.
    const scrollInside = sRect.top - cRect.top;
    camera.position.y = -(scrollInside + sRect.height * 0.5);

    if (animate) {
      // Awakening starts right as About Me enters the lower viewport; ends cleanly after Projects.
      const span = Math.max(1, cRect.height - vh * 0.18);
      const target = THREE.MathUtils.clamp((vh * 0.88 - cRect.top) / span, 0, 1);
      progressRef.current = THREE.MathUtils.damp(progressRef.current, target, 6.5, dt);

      // Subtle velocity-driven parallax between depth layers.
      const vel = lastTop.current === null ? 0 : (lastTop.current - cRect.top) / Math.max(0.008, dt);
      lastTop.current = cRect.top;
      const targetParallax = THREE.MathUtils.clamp(vel * 0.012, -14, 14);
      parallaxRef.current = THREE.MathUtils.damp(parallaxRef.current, targetParallax, 5, dt);

      sharedUniforms.uTime.value += dt;
      sharedUniforms.uProgress.value = progressRef.current;
      sharedUniforms.uParallax.value = parallaxRef.current;

      const p = progressRef.current;
      // Origin point awakens brightly when About Me enters, then softens into the stream.
      const originPulse =
        THREE.MathUtils.smoothstep(p, 0.005, 0.05) * (1.0 - THREE.MathUtils.smoothstep(p, 0.08, 0.25) * 0.55);
      if (originSparkMat.uniforms.uIntensity) originSparkMat.uniforms.uIntensity.value = originPulse;
      if (originSparkRef.current) {
        const s = (isCompact ? 48 : 72) * (0.45 + originPulse * 0.7);
        originSparkRef.current.scale.set(s, s, 1);
      }

      // Tail point converges, flares briefly, then shrinks and dims into particles.
      const tailAppear = THREE.MathUtils.smoothstep(p, 0.88, 0.96);
      const tailDissolve = 1.0 - THREE.MathUtils.smoothstep(p, 0.96, 1.0) * 0.65;
      const tailInt = tailAppear * tailDissolve;
      if (tailSparkMat.uniforms.uIntensity) tailSparkMat.uniforms.uIntensity.value = tailInt;
      if (tailSparkRef.current) {
        const s = (isCompact ? 42 : 64) * Math.max(0.2, tailDissolve);
        tailSparkRef.current.scale.set(s, s, 1);
      }
    } else {
      progressRef.current = 1;
      sharedUniforms.uProgress.value = 1;
      sharedUniforms.uTime.value = 0;
      sharedUniforms.uParallax.value = 0;
      if (originSparkMat.uniforms.uIntensity) originSparkMat.uniforms.uIntensity.value = 0.45;
      if (tailSparkMat.uniforms.uIntensity) tailSparkMat.uniforms.uIntensity.value = 0.35;
      if (originSparkRef.current) {
        const s = isCompact ? 34 : 52;
        originSparkRef.current.scale.set(s, s, 1);
      }
      if (tailSparkRef.current) {
        const s = isCompact ? 28 : 44;
        tailSparkRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <>
      <mesh geometry={ribbonGeo} material={materials.hazeMat} frustumCulled={false} />
      <mesh geometry={ribbonGeo} material={materials.coreMat} frustumCulled={false} />
      {materials.filamentMats.map((mat, i) => (
        <mesh key={i} geometry={ribbonGeo} material={mat} frustumCulled={false} />
      ))}
      <points geometry={particleGeo} material={materials.particleMat} frustumCulled={false} />
      <mesh
        ref={originSparkRef}
        position={[originPt.x, originPt.y, originPt.z]}
        geometry={sparkGeo}
        material={originSparkMat}
        frustumCulled={false}
      />
      <mesh
        ref={tailSparkRef}
        position={[tailPt.x, tailPt.y, tailPt.z]}
        geometry={sparkGeo}
        material={tailSparkMat}
        frustumCulled={false}
      />
    </>
  );
}

export default function PipelineScene({
  containerRef,
  points3d,
  width,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
}) {
  const stickyRef = useRef<HTMLDivElement>(null);
  const animate = useMediaQuery(MOTION_OK);

  if (points3d.length < 2) return null;

  return (
    <div ref={stickyRef} className="sticky top-0 h-svh w-full overflow-hidden">
      <Canvas
        orthographic
        dpr={[1, 2]}
        camera={{ near: 1, far: 1200, position: [0, 0, 450], zoom: 1 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <LightStream
          containerRef={containerRef}
          stickyRef={stickyRef}
          points3d={points3d}
          width={width}
          animate={animate}
        />
      </Canvas>
    </div>
  );
}
