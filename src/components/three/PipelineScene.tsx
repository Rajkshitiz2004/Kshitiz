import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Point3D } from '../../lib/pipelinePath';
import { MOTION_OK } from '../../lib/motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

const RIBBON_SEGMENTS = 560;
const PARTICLE_COUNT = 260;
const PI = Math.PI;

const RIBBON_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uWidth;
  uniform float uSpread;
  uniform float uLane;
  uniform float uTwist;
  uniform float uParallax;

  attribute vec3 aTangent;
  attribute float aSide;
  attribute float aArc;

  varying vec2 vUv;
  varying float vDepth;
  varying float vPinch;

  void main() {
    vUv = vec2(aArc, aSide * 0.5 + 0.5);

    // Taper smoothly from a concentrated pinpoint in About Me (0.0)
    // and converge back to a concentrated point after Projects (1.0).
    float originEnv = smoothstep(0.0, 0.085, aArc);
    float tailEnv = smoothstep(1.0, 0.88, aArc);
    float endMask = originEnv * tailEnv;

    // Fan wide across sweeping stretches and pinch/braid into white-hot twists.
    float pinchWave = sin(aArc * ${PI.toFixed(5)} * 4.5 + 0.45 + uLane * 0.16);
    float pinchFactor = mix(0.06, 1.0, pow(abs(pinchWave), 0.72));
    float signedSpread = sign(pinchWave) * pinchFactor;

    vec2 tang2 = normalize(aTangent.xy + vec2(0.0001, 0.0001));
    vec2 perp = vec2(-tang2.y, tang2.x);

    // Subtle organic curtain drift so strands breathe gently without sinusoidal jitter.
    float drift = sin(aArc * 8.0 - uTime * 0.65 + uLane * 2.1 + uTwist) * 14.0 * pinchFactor;
    float lateral = (uLane * uSpread * signedSpread + drift) * endMask;
    float zFan = uLane * (uSpread * 0.52) * signedSpread * endMask;

    float halfW = uWidth * mix(0.25, 1.0, endMask);
    vec3 displaced = position;
    displaced.xy += perp * (aSide * halfW + lateral);
    displaced.z += zFan;

    // Subtle scroll-linked parallax based on 3D depth.
    displaced.x += (displaced.z / 130.0) * uParallax;

    vDepth = clamp((displaced.z + 150.0) / 300.0, 0.0, 1.0);
    vPinch = 1.0 - pinchFactor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const RIBBON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uMode; // 0 = wide aurora haze, 1 = crisp fiber strand
  uniform float uLane;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vDepth;
  varying float vPinch;

  void main() {
    float arc = vUv.x;
    float across = abs(vUv.y - 0.5) * 2.0;

    // Smooth scroll-synchronized reveal with soft feathered leading energy front.
    float reveal = 1.0 - smoothstep(max(0.0, uProgress - 0.085), uProgress + 0.015, arc);
    if (reveal <= 0.001) discard;

    float headDist = abs(arc - uProgress);
    float headBoost = exp(-headDist * headDist * 240.0) * 0.45 * step(0.01, uProgress);
    float endFade = smoothstep(0.0, 0.035, arc) * smoothstep(1.0, 0.90, arc);

    vec3 forest = vec3(0.02, 0.20, 0.08);
    vec3 emerald = vec3(0.11, 0.72, 0.34);
    vec3 chartreuse = vec3(0.56, 0.88, 0.19);
    vec3 neonLime = vec3(0.76, 0.97, 0.38);
    vec3 hotCore = vec3(0.98, 1.00, 0.92);

    float intensity = 0.0;
    vec3 color = emerald;

    if (uMode < 0.5) {
      // Wide painterly emerald/chartreuse aurora haze.
      float gauss = exp(-across * across * 3.8);
      color = mix(forest, mix(emerald, chartreuse, 0.35), gauss);
      intensity = gauss * 0.34;
    } else {
      // Ultra-crisp fiber-optic thread with traveling energy pulse.
      float pulse = 0.82 + 0.22 * sin(arc * 22.0 - uTime * 2.1 + uLane * 2.6);
      float halo = exp(-across * across * 14.0);
      float crisp = exp(-across * across * 95.0);

      float centerBias = 1.0 - abs(uLane);
      vec3 strandTone = mix(emerald, chartreuse, smoothstep(0.0, 0.65, centerBias));
      strandTone = mix(strandTone, neonLime, smoothstep(0.45, 1.0, centerBias));

      color = mix(strandTone, hotCore, crisp * (0.45 + vPinch * 0.45) + headBoost * 0.3);
      intensity = (halo * 0.28 + crisp * 0.92) * pulse;
    }

    float depthScale = mix(0.72, 1.12, vDepth);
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
    float reveal = 1.0 - smoothstep(max(0.0, uProgress - 0.055), uProgress + 0.02, aArc);

    float tailFactor = smoothstep(0.85, 1.0, aArc);
    float driftAmp = mix(1.0, 2.2, tailFactor);

    vec3 pos = position;
    pos.x += sin(uTime * 0.85 + aPhase) * aScatter.x * driftAmp;
    pos.y += cos(uTime * 0.72 + aPhase * 1.3) * aScatter.y * driftAmp;
    pos.z += sin(uTime * 0.55 + aPhase * 0.8) * aScatter.z;
    pos.x += (pos.z / 130.0) * uParallax;

    float originFade = smoothstep(0.0, 0.03, aArc);
    float tailFade = smoothstep(1.0, 0.91, aArc);
    float twinkle = 0.6 + 0.4 * sin(uTime * 2.5 + aPhase * 3.0);

    vAlpha = reveal * originFade * tailFade * twinkle;
    vTint = fract(aPhase * 1.618);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uPixelRatio * mix(0.8, 1.2, clamp((pos.z + 150.0) / 300.0, 0.0, 1.0));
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

    float glow = exp(-d * d * 5.0);
    vec3 emerald = vec3(0.24, 0.86, 0.44);
    vec3 neonLime = vec3(0.76, 0.96, 0.36);
    vec3 hot = vec3(0.98, 1.00, 0.92);

    vec3 col = mix(emerald, neonLime, vTint);
    col = mix(col, hot, exp(-d * d * 16.0) * 0.75);

    float alpha = glow * vAlpha * 0.78;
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
    float halo = exp(-d * d * 5.5);
    float core = exp(-d * d * 26.0);
    vec3 col = mix(vec3(0.60, 0.93, 0.25), vec3(0.98, 1.0, 0.92), core);
    float alpha = clamp((halo * 0.5 + core * 0.95) * uIntensity, 0.0, 1.0);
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

  const rand = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < count; i++) {
    let t = rand(i + 1);
    if (i % 5 === 0) t = rand(i + 101) * 0.12;
    else if (i % 5 === 1) t = 0.86 + rand(i + 203) * 0.14;

    const pt = curve.getPointAt(t);
    const spread = (isCompact ? 55 : 110) * Math.sin(Math.min(1, Math.max(0.05, t)) * Math.PI);
    const ox = (rand(i + 307) - 0.5) * spread * 2;
    const oy = (rand(i + 409) - 0.5) * spread * 1.1;
    const oz = (rand(i + 503) - 0.5) * 95;

    positions[i * 3] = pt.x + ox;
    positions[i * 3 + 1] = pt.y + oy;
    positions[i * 3 + 2] = pt.z + oz;

    arcs[i] = t;
    sizes[i] = (isCompact ? 3.5 : 5) + rand(i + 601) * (isCompact ? 5.5 : 8);
    phases[i] = rand(i + 701) * Math.PI * 2;

    scatters[i * 3] = 7 + rand(i + 809) * 18;
    scatters[i * 3 + 1] = 7 + rand(i + 907) * 16;
    scatters[i * 3 + 2] = 10 + rand(i + 1009) * 20;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aArc', new THREE.BufferAttribute(arcs, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aScatter', new THREE.BufferAttribute(scatters, 3));
  return geo;
}

// 15 individual fiber-optic strands spanning outer hairlines (-1..+1) to bright central core (0).
const STRAND_SPECS = Array.from({ length: 15 }, (_, i) => {
  const lane = (i / 14) * 2 - 1;
  const centerBias = 1 - Math.abs(lane);
  return {
    lane,
    width: 2.0 + centerBias * 3.1,
    twist: (i % 5) * 0.45,
    opacity: 0.2 + centerBias * 0.34,
  };
});

interface SceneProps {
  containerRef: RefObject<HTMLDivElement | null>;
  stickyRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
  animate: boolean;
}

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

    const scale = isCompact ? 0.55 : 1;
    const spreadWidth = 135 * scale;

    const makeRibbonMaterial = (
      mode: number,
      ribbonWidth: number,
      lane: number,
      twist: number,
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
          uSpread: { value: spreadWidth },
          uLane: { value: lane },
          uTwist: { value: twist },
          uOpacity: { value: opacity },
        },
      });

    // Dual atmospheric aurora washes (wide deep forest + mid chartreuse glow).
    const hazeOuterMat = makeRibbonMaterial(0, 340 * scale, 0, 0, 0.42);
    const hazeInnerMat = makeRibbonMaterial(0, 165 * scale, 0, 0, 0.48);
    const strandMats = STRAND_SPECS.map((s) =>
      makeRibbonMaterial(1, s.width * scale, s.lane, s.twist, s.opacity),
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
      materials: { hazeOuterMat, hazeInnerMat, strandMats, particleMat },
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
      materials.hazeOuterMat.dispose();
      materials.hazeInnerMat.dispose();
      materials.strandMats.forEach((m) => m.dispose());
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

    const scrollInside = sRect.top - cRect.top;
    camera.position.y = -(scrollInside + sRect.height * 0.5);

    if (animate) {
      const span = Math.max(1, cRect.height - vh * 0.18);
      const target = THREE.MathUtils.clamp((vh * 0.88 - cRect.top) / span, 0, 1);
      progressRef.current = THREE.MathUtils.damp(progressRef.current, target, 6.5, dt);

      const vel = lastTop.current === null ? 0 : (lastTop.current - cRect.top) / Math.max(0.008, dt);
      lastTop.current = cRect.top;
      const targetParallax = THREE.MathUtils.clamp(vel * 0.012, -14, 14);
      parallaxRef.current = THREE.MathUtils.damp(parallaxRef.current, targetParallax, 5, dt);

      sharedUniforms.uTime.value += dt;
      sharedUniforms.uProgress.value = progressRef.current;
      sharedUniforms.uParallax.value = parallaxRef.current;

      const p = progressRef.current;
      const originPulse =
        THREE.MathUtils.smoothstep(p, 0.005, 0.05) * (1.0 - THREE.MathUtils.smoothstep(p, 0.08, 0.24) * 0.55);
      if (originSparkMat.uniforms.uIntensity) originSparkMat.uniforms.uIntensity.value = originPulse;
      if (originSparkRef.current) {
        const s = (isCompact ? 46 : 68) * (0.45 + originPulse * 0.7);
        originSparkRef.current.scale.set(s, s, 1);
      }

      const tailAppear = THREE.MathUtils.smoothstep(p, 0.88, 0.96);
      const tailDissolve = 1.0 - THREE.MathUtils.smoothstep(p, 0.96, 1.0) * 0.68;
      const tailInt = tailAppear * tailDissolve;
      if (tailSparkMat.uniforms.uIntensity) tailSparkMat.uniforms.uIntensity.value = tailInt;
      if (tailSparkRef.current) {
        const s = (isCompact ? 40 : 60) * Math.max(0.2, tailDissolve);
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
      <mesh geometry={ribbonGeo} material={materials.hazeOuterMat} frustumCulled={false} />
      <mesh geometry={ribbonGeo} material={materials.hazeInnerMat} frustumCulled={false} />
      {materials.strandMats.map((mat, i) => (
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
