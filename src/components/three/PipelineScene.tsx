import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Point3D } from '../../lib/pipelinePath';
import { MOTION_OK } from '../../lib/motion';
import { useMediaQuery } from '../../hooks/useMediaQuery';

const TUBULAR_SEGMENTS = 520;
const RADIAL_SEGMENTS = 24;

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIsCap;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 R = reflect(-V, N);

    float ndotv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 2.5);

    // Subtle animated light drift so metallic reflections feel alive in open space.
    float drift = sin(uTime * 0.55) * 0.14;
    vec3 keyDir = normalize(vec3(0.45 + drift, 0.72, 0.55));
    vec3 rimDir = normalize(vec3(-0.78, -0.35 + drift * 0.6, 0.52));
    vec3 fillDir = normalize(vec3(0.18, -0.85, 0.45));

    // High-contrast studio reflection environment (deep obsidian voids + icy silver-blue sky).
    vec3 voidColor = vec3(0.025, 0.038, 0.065);
    vec3 silverBlue = vec3(0.58, 0.74, 0.90);
    vec3 iceTint = vec3(0.84, 0.93, 1.0);

    float horizon = smoothstep(-0.35, 0.55, R.y);
    vec3 env = mix(voidColor, silverBlue * 0.72, horizon);

    // Crisp studio softbox specular bands along the curved cylinder.
    float keyBand = pow(smoothstep(0.58, 0.95, dot(R, keyDir)), 2.8);
    float rimBand = pow(smoothstep(0.52, 0.92, dot(R, rimDir)), 3.2);
    float fillBand = smoothstep(0.2, 0.85, dot(R, fillDir));

    // Frosted micro-sheen scatter + sharp clearcoat highlight.
    float frostDiffuse = pow(max(dot(N, keyDir), 0.0), 3.0) * 0.28;
    float clearcoat = pow(max(dot(reflect(-keyDir, N), V), 0.0), 42.0) * 1.15;

    // Traveling luminous wave gliding along the spline arc.
    float pulse = 0.0;
    if (uIsCap < 0.5 && uTime > 0.0) {
      float wave = fract(vUv.x * 2.0 - uTime * 0.16);
      pulse = exp(-pow(wave - 0.5, 2.0) * 75.0) * 0.35;
    }

    vec3 color = env;
    color += iceTint * frostDiffuse;
    color += vec3(1.0) * (keyBand * 1.35 + clearcoat);
    color += vec3(0.70, 0.90, 1.0) * (rimBand * 0.9 + pulse);
    color += vec3(0.32, 0.48, 0.75) * (fillBand * 0.35);

    // Fresnel frosted-glass edge halo.
    color = mix(color, iceTint * 1.05, fresnel * 0.52);

    // Subtle 3D z-depth contrast so foreground coils pop cleanly over background turns.
    float depthShade = mix(0.76, 1.06, clamp((vWorldPos.z + 180.0) / 360.0, 0.0, 1.0));
    color *= depthShade;

    gl_FragColor = vec4(color, 1.0);
  }
`;

interface SceneProps {
  containerRef: RefObject<HTMLDivElement | null>;
  stickyRef: RefObject<HTMLDivElement | null>;
  points3d: Point3D[];
  width: number;
  animate: boolean;
}

function SweptTube({ containerRef, stickyRef, points3d, width, animate }: SceneProps) {
  const camera = useThree((s) => s.camera);
  const tubeRef = useRef<THREE.Mesh>(null);
  const startCapRef = useRef<THREE.Mesh>(null);
  const endCapRef = useRef<THREE.Mesh>(null);
  const drawn = useRef(animate ? 0.08 : 1);

  const radius = width < 768 ? 10 : 15;

  const { curve, tubeGeometry, capGeometry, tubeMaterial, capMaterial, timeUniform } = useMemo(() => {
    const vectors = points3d.map((p) => new THREE.Vector3(p.x - width * 0.5, -p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'centripetal', 0.45);
    const tubeGeometry = new THREE.TubeGeometry(curve, TUBULAR_SEGMENTS, radius, RADIAL_SEGMENTS, false);
    const capGeometry = new THREE.SphereGeometry(radius, 20, 16);
    const timeUniform = { value: 0 };

    const makeMaterial = (isCap: number) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: {
          uTime: timeUniform,
          uIsCap: { value: isCap },
        },
      });

    return {
      curve,
      tubeGeometry,
      capGeometry,
      tubeMaterial: makeMaterial(0),
      capMaterial: makeMaterial(1),
      timeUniform,
    };
  }, [points3d, width, radius]);

  useEffect(() => {
    const startPt = curve.getPointAt(0);
    if (startCapRef.current) startCapRef.current.position.copy(startPt);
    const initialSegs = Math.max(1, Math.min(TUBULAR_SEGMENTS, Math.round(drawn.current * TUBULAR_SEGMENTS)));
    tubeGeometry.setDrawRange(0, initialSegs * RADIAL_SEGMENTS * 6);
    if (endCapRef.current) {
      endCapRef.current.position.copy(curve.getPointAt(initialSegs / TUBULAR_SEGMENTS));
    }
    return () => {
      tubeGeometry.dispose();
      capGeometry.dispose();
      tubeMaterial.dispose();
      capMaterial.dispose();
    };
  }, [curve, tubeGeometry, capGeometry, tubeMaterial, capMaterial]);

  useFrame((_, delta) => {
    const container = containerRef.current;
    const sticky = stickyRef.current;
    if (!container || !sticky) return;

    const cRect = container.getBoundingClientRect();
    const sRect = sticky.getBoundingClientRect();
    const vh = window.innerHeight || sRect.height;

    // Lock the orthographic camera Y directly to the sticky canvas offset inside `container`.
    const scrollInside = sRect.top - cRect.top;
    camera.position.y = -(scrollInside + sRect.height * 0.5);

    if (animate) {
      const span = Math.max(1, cRect.height - vh * 0.25);
      const target = THREE.MathUtils.clamp((vh * 0.78 - cRect.top) / span, 0.07, 1);
      drawn.current = THREE.MathUtils.damp(drawn.current, target, 7.5, Math.min(delta, 0.05));
      timeUniform.value += delta;
    } else {
      drawn.current = 1;
      timeUniform.value = 0;
    }

    const segs = Math.max(1, Math.min(TUBULAR_SEGMENTS, Math.round(drawn.current * TUBULAR_SEGMENTS)));
    tubeGeometry.setDrawRange(0, segs * RADIAL_SEGMENTS * 6);

    if (endCapRef.current) {
      endCapRef.current.position.copy(curve.getPointAt(segs / TUBULAR_SEGMENTS));
    }
  });

  return (
    <>
      <mesh ref={tubeRef} geometry={tubeGeometry} material={tubeMaterial} frustumCulled={false} />
      <mesh ref={startCapRef} geometry={capGeometry} material={capMaterial} frustumCulled={false} />
      <mesh ref={endCapRef} geometry={capGeometry} material={capMaterial} frustumCulled={false} />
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
        <SweptTube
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
