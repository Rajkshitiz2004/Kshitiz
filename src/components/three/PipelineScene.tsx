import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Point3D } from '../../lib/pipelinePath';
import { MOTION_OK } from '../../lib/motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

/*
 * Perlin / Simplex Curl-Noise Flow Field.
 *
 * - Layer 1: Volumetric noise-warped aurora bands (deep olive/emerald wash + bright lime core).
 * - Layer 2: 140+ ultra-fine streamlines displaced by 3D Simplex FBM & curl-like flow fields,
 *            pinching into white-hot caustics and fanning wide organically.
 * - Layer 3: 520+ stardust particles continuously advected along the flow tangent + curl field.
 */

const SEGMENTS = 1800;

const SIMPLEX_NOISE_GLSL = /* glsl */ `
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  // 2-octave divergence-free-like curl perturbation in 2D driven by 3D Simplex noise.
  vec2 curlField(vec2 p, float t) {
    float n1 = snoise(vec3(p, t));
    float n2 = snoise(vec3(p * 2.05 + vec2(5.2, 1.3), t * 1.25));
    float a = (n1 * 0.68 + n2 * 0.32) * 3.14159265;
    return vec2(cos(a), sin(a));
  }
`;

// Smooth leading edge for scroll reveal, plus soft fade-in off right edge and dissolve off side at bottom.
const REVEAL_GLSL = /* glsl */ `
  uniform float uProgress;
  float revealAt(float arc) {
    float r = 1.0 - smoothstep(max(0.0, uProgress - 0.14), uProgress + 0.02, arc);
    return r * smoothstep(0.0, 0.025, arc) * smoothstep(1.0, 0.87, arc);
  }
`;

const BAND_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uBundle;
  uniform float uThickness;
  uniform float uParallax;
  uniform float uHaze;
  uniform vec2 uPointer;

  attribute vec3 aTangent;
  attribute float aArc;
  attribute float aSide;
  attribute float aLane;
  attribute float aSeed;
  attribute float aHue;
  attribute float aCurvature;

  varying float vArc;
  varying float vAcross;
  varying float vSeed;
  varying float vHue;
  varying float vLane;
  varying float vFacing;
  varying float vDepth;
  varying float vCurlEnergy;
  varying float vTurn;

  ${SIMPLEX_NOISE_GLSL}

  void main() {
    // Enter already full-width from beyond the right screen edge; taper softly only as it dissolves off-screen.
    float env = smoothstep(1.0, 0.90, aArc);

    vec2 t2 = normalize(aTangent.xy + vec2(0.0001));
    vec2 perp = vec2(-t2.y, t2.x);

    // Coherent, silky 3D ribbon roll shared smoothly across all strands.
    float noiseRoll = snoise(vec3(aArc * 2.0, 0.0, uTime * 0.06)) * 0.75;
    float theta = aArc * 8.0 + uTime * 0.10 + noiseRoll;
    float c = cos(theta);
    float s = sin(theta);

    // Keep the ribbon lush and wide across the full viewport instead of pinching to zero.
    float rollSpread = mix(0.54, 1.0, 0.5 + 0.5 * c);

    // Turning-point expansion: gently wider around bends.
    float turnStrength = clamp(abs(aCurvature) * 220.0, 0.0, 1.0);
    float turnBoost = 1.0 + turnStrength * 0.28;

    // Coherent Perlin/Simplex flow field: neighboring lanes sample adjacent noise coordinates.
    vec2 flowSample = vec2(aArc * 4.5 - uTime * 0.06, aLane * 1.1);
    vec2 curl = curlField(flowSample, uTime * 0.12);
    float fbm = snoise(vec3(aArc * 3.2 - uTime * 0.08, aLane * 0.8, 0.5));

    float breathe = 0.88 + 0.20 * snoise(vec3(aArc * 2.4, 0.0, uTime * 0.10));
    float flowDisplace = (curl.x * 0.15 + fbm * 0.11) * (1.0 - uHaze * 0.85);
    float rawLane = (aLane + flowDisplace) * uBundle * breathe * rollSpread * turnBoost * env;

    // Curvature-safe rational clamp on the inner side of turns:
    // never crosses center of curvature (zero knots / zero fan stripes),
    // while packing inner-turn streamlines densely and fanning outer-turn streamlines wide.
    float innerLane = max(0.0, rawLane * aCurvature);
    float safeLane = rawLane / (1.0 + innerLane * 1.85);

    vec3 pos = position;
    pos.xy += perp * safeLane;
    pos.z += rawLane * s * 0.45 + curl.y * 24.0 * (1.0 - uHaze);

    // Subtle desktop pointer eddy perturbation.
    pos.x += uPointer.x * (16.0 + 18.0 * abs(aLane)) * env;
    pos.y += uPointer.y * 12.0 * env;

    // Apply the same curvature-safe clamp to wide haze quads so bends never fold into radial wedges.
    float rawThick = uThickness * mix(1.0, rollSpread * turnBoost * mix(0.5, 1.0, env), uHaze);
    float sideOffset = aSide * rawThick;
    float innerSide = max(0.0, sideOffset * aCurvature) * uHaze;
    float safeSideOffset = sideOffset / (1.0 + innerSide * 1.3);
    pos.xy += perp * safeSideOffset;

    // Velocity lean with scroll speed.
    pos.x += (pos.z / 130.0) * uParallax;

    vArc = aArc;
    vAcross = aSide;
    vSeed = aSeed;
    vHue = aHue;
    vLane = aLane;
    vFacing = rollSpread;
    vDepth = clamp(0.5 + (rawLane * s * 0.45) / (uBundle * 1.8 + 1.0), 0.0, 1.0);
    vCurlEnergy = clamp(0.5 + 0.5 * fbm, 0.0, 1.0);
    vTurn = turnStrength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const STRAND_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  ${REVEAL_GLSL}

  varying float vArc;
  varying float vAcross;
  varying float vSeed;
  varying float vHue;
  varying float vLane;
  varying float vFacing;
  varying float vDepth;
  varying float vCurlEnergy;
  varying float vTurn;

  void main() {
    float reveal = revealAt(vArc);
    if (reveal <= 0.002) discard;

    float profile = exp(-vAcross * vAcross * 2.5);

    vec3 lime = vec3(0.78, 1.00, 0.20);
    vec3 yellow = vec3(0.95, 1.00, 0.50);
    vec3 cyan = vec3(0.26, 0.84, 1.00);
    vec3 hot = vec3(0.99, 1.00, 0.92);

    vec3 col = mix(lime, yellow, fract(vSeed * 7.13));
    col = mix(col, cyan, vHue * 0.90);

    // Travelling energy glints along each Perlin streamline.
    float glint = pow(
      0.5 + 0.5 * sin(vArc * (64.0 + vSeed * 88.0) - uTime * (1.35 + vSeed * 1.5) + vSeed * 40.0),
      14.0
    );
    // Caustic white-hot core amplified around wide, dense turning points.
    float crease = (1.0 - vFacing) * (1.0 - abs(vLane)) + vTurn * 0.28 * (1.0 - abs(vLane));
    col = mix(col, hot, clamp(crease * 0.65 + glint * 0.60 + vCurlEnergy * 0.18, 0.0, 1.0));

    float centre = 1.0 - abs(vLane);
    float strength = (0.42 + 0.58 * centre) * mix(0.65, 1.0, fract(vSeed * 3.71));
    strength *= mix(0.76, 1.24, vDepth) * (0.92 + glint * 1.35) * (1.0 + vTurn * 0.32);

    float alpha = clamp(profile * strength * reveal * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const HAZE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  ${REVEAL_GLSL}

  varying float vArc;
  varying float vAcross;
  varying float vFacing;
  varying float vCurlEnergy;

  void main() {
    float reveal = revealAt(vArc);
    if (reveal <= 0.002) discard;
    float g = exp(-vAcross * vAcross * 3.2);
    float cloud = 0.82 + 0.18 * sin(vArc * 10.0 - uTime * 0.35 + vCurlEnergy * 2.5);
    float alpha = clamp(g * reveal * uOpacity * cloud * mix(0.75, 1.0, vFacing), 0.0, 1.0);
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

const DUST_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uParallax;
  ${REVEAL_GLSL}
  ${SIMPLEX_NOISE_GLSL}

  attribute vec3 aTangent;
  attribute float aArc;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aDrift;

  varying float vAlpha;
  varying float vTint;

  void main() {
    // Continuous forward advection along local tangent + Simplex curl swirl, seamless lifecycle fade.
    float life = fract(uTime * aSpeed + aPhase);
    float lifeFade = sin(life * 3.14159265);

    vec2 t2 = normalize(aTangent.xy + vec2(0.0001));
    vec2 perp = vec2(-t2.y, t2.x);
    vec2 curl = curlField(vec2(aArc * 10.0 + life * 1.6, aPhase * 3.1), uTime * 0.22);

    vec3 pos = position;
    pos.xy += t2 * ((life - 0.5) * 210.0);
    pos.xy += perp * (curl.x * aDrift.x * 2.2);
    pos.z += curl.y * aDrift.z * 2.0;
    pos.x += (pos.z / 130.0) * uParallax;

    float twinkle = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * 2.1 + aPhase * 12.0), 3.0);
    vAlpha = revealAt(aArc) * lifeFade * twinkle;
    vTint = fract(aPhase * 1.618);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * uPixelRatio;
  }
`;

const DUST_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vTint;

  void main() {
    if (vAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;
    vec3 col = vTint < 0.60
      ? vec3(0.76, 0.98, 0.28)
      : (vTint < 0.84 ? vec3(0.36, 0.80, 1.0) : vec3(0.96, 1.0, 0.88));
    float alpha = exp(-d * d * 3.8) * vAlpha * 0.95;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

interface StrandSpec {
  lane: number;
  seed: number;
  hue: number;
}

function makeStrands(count: number): StrandSpec[] {
  return Array.from({ length: count }, (_, i) => {
    const u = ((i + 0.5) / count) * 2 - 1;
    const lane = THREE.MathUtils.clamp(
      Math.sign(u) * Math.pow(Math.abs(u), 1.12) + (rand(i + 11) - 0.5) * 0.025,
      -1,
      1,
    );
    const cyanChance = 0.14 + 0.52 * Math.max(0, lane);
    return { lane, seed: rand(i + 37), hue: rand(i + 59) < cyanChance ? 1 : 0 };
  });
}

function buildBandGeometry(curve: THREE.CatmullRomCurve3, strands: StrandSpec[]) {
  const perStrand = (SEGMENTS + 1) * 2;
  const total = perStrand * strands.length;
  const position = new Float32Array(total * 3);
  const tangent = new Float32Array(total * 3);
  const arc = new Float32Array(total);
  const side = new Float32Array(total);
  const lane = new Float32Array(total);
  const seed = new Float32Array(total);
  const hue = new Float32Array(total);
  const curvature = new Float32Array(total);
  const index = new Uint32Array(SEGMENTS * 6 * strands.length);

  const pts: THREE.Vector3[] = [];
  const tans: THREE.Vector3[] = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    pts.push(curve.getPointAt(t));
    tans.push(curve.getTangentAt(t));
  }

  // Compute signed 2D curvature along the XY projection and smooth it so turning-point
  // widening and inner-bend clamping transition seamlessly without discontinuities.
  const rawCurv = new Float32Array(SEGMENTS + 1);
  for (let i = 1; i < SEGMENTS; i++) {
    const pPrev = pts[i - 1]!;
    const pNext = pts[i + 1]!;
    const ds = Math.hypot(pNext.x - pPrev.x, pNext.y - pPrev.y);
    if (ds < 1e-4) continue;
    const tPrev = tans[i - 1]!;
    const tNext = tans[i + 1]!;
    const tCurr = tans[i]!;
    const lenC = Math.hypot(tCurr.x, tCurr.y) || 1;
    const lenP = Math.hypot(tPrev.x, tPrev.y) || 1;
    const lenN = Math.hypot(tNext.x, tNext.y) || 1;
    const tx = tCurr.x / lenC;
    const ty = tCurr.y / lenC;
    const dtx = tNext.x / lenN - tPrev.x / lenP;
    const dty = tNext.y / lenN - tPrev.y / lenP;
    rawCurv[i] = (tx * dty - ty * dtx) / ds;
  }
  rawCurv[0] = rawCurv[1]!;
  rawCurv[SEGMENTS] = rawCurv[SEGMENTS - 1]!;

  const smoothPass = (src: Float32Array, radius: number) => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      let sum = 0;
      let count = 0;
      const start = Math.max(0, i - radius);
      const end = Math.min(src.length - 1, i + radius);
      for (let j = start; j <= end; j++) {
        sum += src[j]!;
        count++;
      }
      out[i] = sum / count;
    }
    return out;
  };
  const curvSmooth = smoothPass(smoothPass(rawCurv, 8), 8);

  let ii = 0;
  strands.forEach((spec, k) => {
    const base = k * perStrand;
    for (let i = 0; i <= SEGMENTS; i++) {
      const p = pts[i]!;
      const tn = tans[i]!;
      const cv = curvSmooth[i]!;
      for (let s = 0; s < 2; s++) {
        const v = base + i * 2 + s;
        position.set([p.x, p.y, p.z], v * 3);
        tangent.set([tn.x, tn.y, tn.z], v * 3);
        arc[v] = i / SEGMENTS;
        side[v] = s === 0 ? -1 : 1;
        lane[v] = spec.lane;
        seed[v] = spec.seed;
        hue[v] = spec.hue;
        curvature[v] = cv;
      }
      if (i < SEGMENTS) {
        const a = base + i * 2;
        index.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], ii);
        ii += 6;
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('aTangent', new THREE.BufferAttribute(tangent, 3));
  geo.setAttribute('aArc', new THREE.BufferAttribute(arc, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  geo.setAttribute('aLane', new THREE.BufferAttribute(lane, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aHue', new THREE.BufferAttribute(hue, 1));
  geo.setAttribute('aCurvature', new THREE.BufferAttribute(curvature, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

function buildDustGeometry(curve: THREE.CatmullRomCurve3, count: number, bundle: number) {
  const position = new Float32Array(count * 3);
  const tangent = new Float32Array(count * 3);
  const arc = new Float32Array(count);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const drift = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const t = rand(i + 1);
    const p = curve.getPointAt(t);
    const tn = curve.getTangentAt(t);
    const env = Math.sin(Math.PI * THREE.MathUtils.clamp(t, 0.02, 0.98));
    const across = (rand(i + 307) * 2 - 1) * bundle * 1.45 * env;
    const along = (rand(i + 409) - 0.5) * 48;
    position[i * 3] = p.x - tn.y * across + tn.x * along;
    position[i * 3 + 1] = p.y + tn.x * across + tn.y * along;
    position[i * 3 + 2] = p.z + (rand(i + 503) - 0.5) * 120;
    tangent.set([tn.x, tn.y, tn.z], i * 3);
    arc[i] = t;
    size[i] = 1.6 + Math.pow(rand(i + 601), 2.8) * 6.5;
    phase[i] = rand(i + 701);
    speed[i] = 0.06 + rand(i + 751) * 0.14;
    drift.set([8 + rand(i + 809) * 18, 8 + rand(i + 907) * 16, 10 + rand(i + 1009) * 18], i * 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('aTangent', new THREE.BufferAttribute(tangent, 3));
  geo.setAttribute('aArc', new THREE.BufferAttribute(arc, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  geo.setAttribute('aDrift', new THREE.BufferAttribute(drift, 3));
  return geo;
}

interface SceneProps {
  containerRef: RefObject<HTMLDivElement | null>;
  stickyRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
  endY: number;
  animate: boolean;
}

function FlowFieldRenderer({ containerRef, stickyRef, points3d, width, endY, animate }: SceneProps) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const dpr = useThree((s) => s.viewport.dpr);

  const progressRef = useRef(animate ? 0 : 1);
  const lastTop = useRef<number | null>(null);
  const parallaxRef = useRef(0);
  const pointerTarget = useRef(new THREE.Vector2(0, 0));
  const pointerSmooth = useRef(new THREE.Vector2(0, 0));
  const isCompact = width < 768;

  // Track subtle desktop mouse movement (mouse only, never touch).
  useEffect(() => {
    if (!animate || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointerTarget.current.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [animate]);

  const resources = useMemo(() => {
    const vectors = points3d.map((p) => new THREE.Vector3(p.x - width * 0.5, -p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'chordal', 0.5);
    const bundle = isCompact ? Math.min(width * 0.34, 175) : Math.min(width * 0.3, 420);

    const strandGeo = buildBandGeometry(curve, makeStrands(isCompact ? 34 : 58));
    const hazeGeo = buildBandGeometry(curve, [{ lane: 0, seed: 0.5, hue: 0 }]);
    const dustGeo = buildDustGeometry(curve, isCompact ? 130 : 260, bundle);

    const shared = {
      uTime: { value: 0 },
      uProgress: { value: animate ? 0 : 1 },
      uParallax: { value: 0 },
      uBundle: { value: bundle },
      uPointer: { value: new THREE.Vector2(0, 0) },
    };

    const additive = {
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    } as const;

    const strandMat = new THREE.ShaderMaterial({
      ...additive,
      vertexShader: BAND_VERTEX,
      fragmentShader: STRAND_FRAGMENT,
      uniforms: {
        ...shared,
        uThickness: { value: isCompact ? 0.9 : 1.05 },
        uHaze: { value: 0 },
        uOpacity: { value: 1.1 },
      },
    });

    const makeHaze = (thickness: number, color: string, opacity: number) =>
      new THREE.ShaderMaterial({
        ...additive,
        vertexShader: BAND_VERTEX,
        fragmentShader: HAZE_FRAGMENT,
        uniforms: {
          ...shared,
          uThickness: { value: thickness },
          uHaze: { value: 1 },
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
        },
      });

    const hazeWide = makeHaze(bundle * 0.95, '#65a30d', 0.38);
    const hazeCore = makeHaze(bundle * 0.52, '#bef264', 0.32);

    const dustMat = new THREE.ShaderMaterial({
      ...additive,
      vertexShader: DUST_VERTEX,
      fragmentShader: DUST_FRAGMENT,
      uniforms: { ...shared, uPixelRatio: { value: dpr } },
    });

    const flowScene = new THREE.Scene();
    const hazeWideMesh = new THREE.Mesh(hazeGeo, hazeWide);
    const hazeCoreMesh = new THREE.Mesh(hazeGeo, hazeCore);
    const strandMesh = new THREE.Mesh(strandGeo, strandMat);
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    hazeWideMesh.frustumCulled = false;
    hazeCoreMesh.frustumCulled = false;
    strandMesh.frustumCulled = false;
    dustPoints.frustumCulled = false;
    flowScene.add(hazeWideMesh, hazeCoreMesh, strandMesh, dustPoints);

    return {
      flowScene,
      strandGeo,
      hazeGeo,
      dustGeo,
      strandMat,
      hazeWide,
      hazeCore,
      dustMat,
      shared,
    };
  }, [points3d, width, isCompact, dpr, animate]);

  // Clean up all GPU resources on unmount.
  useEffect(
    () => () => {
      resources.strandGeo.dispose();
      resources.hazeGeo.dispose();
      resources.dustGeo.dispose();
      resources.strandMat.dispose();
      resources.hazeWide.dispose();
      resources.hazeCore.dispose();
      resources.dustMat.dispose();
    },
    [resources],
  );

  useFrame((_, delta) => {
    const container = containerRef.current;
    const sticky = stickyRef.current;
    if (!container || !sticky) return;

    const dt = Math.min(delta, 0.05);
    const cRect = container.getBoundingClientRect();
    const sRect = sticky.getBoundingClientRect();
    const vh = window.innerHeight || sRect.height;

    // Align orthographic camera vertically with the sticky viewport inside the container.
    const viewCenterY = sRect.top - cRect.top + sRect.height * 0.5;
    camera.position.y = -viewCenterY;

    const safeEndY = Math.max(1, endY);
    const { shared, flowScene } = resources;

    if (!animate) {
      shared.uProgress.value = 1;
      shared.uTime.value = 0;
      shared.uParallax.value = 0;
    } else {
      const span = Math.max(1, safeEndY - vh * 0.15);
      const targetProgress = THREE.MathUtils.clamp((vh * 0.9 - cRect.top) / span, 0, 1);
      progressRef.current = THREE.MathUtils.damp(progressRef.current, targetProgress, 4.5, dt);

      const vel = lastTop.current === null ? 0 : (lastTop.current - cRect.top) / Math.max(0.008, dt);
      lastTop.current = cRect.top;
      parallaxRef.current = THREE.MathUtils.damp(
        parallaxRef.current,
        THREE.MathUtils.clamp(vel * 0.012, -14, 14),
        5,
        dt,
      );

      pointerSmooth.current.x = THREE.MathUtils.damp(pointerSmooth.current.x, pointerTarget.current.x, 4, dt);
      pointerSmooth.current.y = THREE.MathUtils.damp(pointerSmooth.current.y, pointerTarget.current.y, 4, dt);

      shared.uTime.value += dt;
      shared.uProgress.value = progressRef.current;
      shared.uParallax.value = parallaxRef.current;
      shared.uPointer.value.copy(pointerSmooth.current);
    }

    gl.setRenderTarget(null);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(flowScene, camera);
  }, 1);

  return null;
}

export default function PipelineScene({
  containerRef,
  points3d,
  width,
  endY,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
  endY: number;
}) {
  const stickyRef = useRef<HTMLDivElement>(null);
  const animate = useMediaQuery(MOTION_OK);

  if (points3d.length < 2) return null;

  return (
    <div ref={stickyRef} className="sticky top-0 h-svh w-full overflow-hidden">
      <Canvas
        orthographic
        dpr={[1, 2]}
        resize={{ scroll: false }}
        camera={{ near: 1, far: 1200, position: [0, 0, 450], zoom: 1 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <FlowFieldRenderer
          containerRef={containerRef}
          stickyRef={stickyRef}
          points3d={points3d}
          width={width}
          endY={endY}
          animate={animate}
        />
      </Canvas>
    </div>
  );
}
