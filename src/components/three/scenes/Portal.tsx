import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { within } from '../../../lib/journey';
import { ramp } from '../../../lib/utils';
import { usePainted, type SceneProps } from './shared';

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Layered rings around a dark centre; red and blue are offset slightly for a colour fringe.
const fragment = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  varying vec2 vUv;

  float ring(float r, float at, float width) {
    float d = (r - at) / width;
    return exp(-d * d);
  }

  void main() {
    float r = length(vUv);
    float a = atan(vUv.y, vUv.x);
    float wobble = sin(a * 3.0 + uTime * 0.6) * 0.008 + sin(a * 5.0 - uTime * 0.9) * 0.005;
    float x = r + wobble;

    vec3 colour = vec3(0.0);
    colour.r += ring(x, 0.565, 0.022) * 0.7;
    colour += ring(x, 0.55, 0.018) * vec3(0.22, 0.74, 0.97) * 1.9;
    colour.b += ring(x, 0.528, 0.03) * 1.4;
    colour += ring(x, 0.63, 0.09) * vec3(0.15, 0.39, 0.92) * 0.8;
    colour += ring(x, 0.74, 0.012) * vec3(0.39, 0.4, 0.95) * 0.9;
    colour += ring(x, 0.86, 0.008) * vec3(0.22, 0.74, 0.97) * 0.35;
    colour += smoothstep(1.0, 0.55, r) * smoothstep(0.45, 0.62, r) * vec3(0.04, 0.07, 0.16);
    colour *= 0.85 + 0.15 * sin(a * 2.0 - uTime * 0.5);

    gl_FragColor = vec4(colour * uAlpha, 1.0);
    #include <colorspace_fragment>
  }
`;

/** The halo behind the boy, plus giant outlined headline copies he floats in front of. */
export function Portal({ at, timeline: t, origin, compact, words }: SceneProps & { words: string }) {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const banners = useRef<(THREE.Mesh | null)[]>([]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uAlpha: { value: 0 } }), []);
  const material = useRef<THREE.ShaderMaterial>(null);

  const banner = usePainted(
    2048,
    256,
    (ctx) => {
      let size = 170;
      ctx.font = `800 ${size}px "Syne Variable", sans-serif`;
      size *= Math.min(1, 1980 / ctx.measureText(words).width);
      ctx.font = `800 ${size}px "Syne Variable", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#8fb6ff';
      ctx.lineWidth = 3;
      ctx.strokeText(words, 1024, 128);
    },
    words,
  );

  useFrame(({ clock }) => {
    const s = at.current;
    const g = group.current;
    if (!g) return;
    g.visible = s > t.reveal[0] && s < t.mirror[0] + 20;
    if (!g.visible) return;

    const appear = ramp(within(t.reveal, s), 0.5, 1);
    const grow = ramp(within(t.portal, s), 0, 0.75);
    const pull = within(t.shrink, s);
    const u = material.current!.uniforms;
    u.uTime!.value = clock.elapsedTime;
    u.uAlpha!.value = (0.25 * appear + 0.75 * grow) * (1 - ramp(s, t.mirror[0], t.mirror[0] + 20));
    halo.current!.scale.setScalar(0.65 + grow * 0.35 + ramp(pull, 0, 1) * 1.6);

    const shown = ramp(within(t.portal, s), 0.1, 0.45) * (1 - ramp(pull, 0, 0.5));
    const slide = within([t.portal[0], t.shrink[1]], s);
    banners.current.forEach((mesh, i) => {
      if (!mesh) return;
      const way = i % 2 ? -1 : 1;
      mesh.position.x = way * (compact ? 4 : 9) * (1 - slide * 2);
      mesh.scale.setScalar(1 + slide * 0.35);
      (mesh.material as THREE.MeshBasicMaterial).opacity = shown * (i === 1 ? 0.75 : 0.4);
    });
  });

  const width = compact ? 12 : 24;
  return (
    <group ref={group} position={[0, 0, origin]}>
      <mesh ref={halo} position={[0, 0.3, -5]}>
        <planeGeometry args={[18, 18]} />
        <shaderMaterial
          ref={material}
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {[2.3, 0.2, -1.9].map((y, i) => (
        <mesh key={y} ref={(el) => void (banners.current[i] = el)} position={[0, y, -2.5 - i * 0.2]}>
          <planeGeometry args={[width, width / 8]} />
          <meshBasicMaterial map={banner} transparent depthWrite={false} fog={false} />
        </mesh>
      ))}
    </group>
  );
}
