/** Procedural planets for the hero: one material per planet, all sharing one shader program. */
import * as THREE from 'three';

const KIND = { gas: 0, rocky: 1, terra: 2, ice: 3, lava: 4, desert: 5, haze: 6 } as const;

interface Look {
  kind: keyof typeof KIND;
  /** Dark, main and accent colour. Their use depends on the kind. */
  colors: [string, string, string];
  /** Size of the surface pattern. */
  scale?: number;
  ring?: string;
}

/** No two entries are alike. The first 16 are the ones small screens get. */
export const LOOKS: Look[] = [
  { kind: 'gas', colors: ['#8a5a3b', '#e6cfa8', '#c96a3d'], scale: 5 },
  { kind: 'terra', colors: ['#0a2f6b', '#2f7d3a', '#b59a6a'], scale: 1.8 },
  { kind: 'rocky', colors: ['#3d3b3a', '#9a948d', '#c9c3ba'], scale: 2.2 },
  { kind: 'lava', colors: ['#120a09', '#3a1d16', '#ff5a14'], scale: 2.4 },
  { kind: 'ice', colors: ['#5f93b8', '#dcecf6', '#2b5f8c'], scale: 2 },
  { kind: 'desert', colors: ['#7c2d12', '#c2602d', '#e8a46a'], scale: 2 },
  { kind: 'gas', colors: ['#8d7a4e', '#e4d3a0', '#b59a63'], scale: 7, ring: '#d9c79a' },
  { kind: 'haze', colors: ['#a8691c', '#e8b75a', '#f6dc9c'], scale: 1.6 },
  { kind: 'gas', colors: ['#1d3fa8', '#4f7fe0', '#a9ccff'], scale: 3 },
  { kind: 'rocky', colors: ['#4a2f23', '#a0714f', '#d8b08a'], scale: 3 },
  { kind: 'terra', colors: ['#06466b', '#6b8f2a', '#d6c28a'], scale: 2.8 },
  { kind: 'ice', colors: ['#7ab8b4', '#e8fbf8', '#1f6f78'], scale: 3.2 },
  { kind: 'gas', colors: ['#3b2a78', '#8f6fd6', '#f0b8e8'], scale: 4 },
  { kind: 'lava', colors: ['#0b0b10', '#26232e', '#ffb01f'], scale: 3.4 },
  { kind: 'haze', colors: ['#2d8f8a', '#8fd8cf', '#d8fff6'], scale: 1.2, ring: '#9fd9e6' },
  { kind: 'desert', colors: ['#6b4a1f', '#c99b4e', '#f2d79a'], scale: 3 },
  { kind: 'rocky', colors: ['#16181d', '#4b5160', '#8f98ab'], scale: 1.6 },
  { kind: 'gas', colors: ['#6e1f1f', '#c4573b', '#f3c4a0'], scale: 6 },
  { kind: 'terra', colors: ['#1a1f5c', '#7a4fa3', '#d9a0c8'], scale: 2.2 },
  { kind: 'ice', colors: ['#8d9fd6', '#f1f3ff', '#5563b0'], scale: 1.4, ring: '#c4ccf5' },
  { kind: 'haze', colors: ['#5c6b1a', '#a9bf3a', '#e6f08a'], scale: 2.2 },
  { kind: 'lava', colors: ['#14050c', '#3d0f22', '#ff2f6d'], scale: 1.8 },
  { kind: 'gas', colors: ['#0f5257', '#3fb6a8', '#d4f5e2'], scale: 4.5 },
  { kind: 'desert', colors: ['#4c1d2f', '#9d4b5e', '#dfa0a0'], scale: 2.4 },
  { kind: 'rocky', colors: ['#5b5348', '#c2b6a0', '#efe6d2'], scale: 4 },
  { kind: 'terra', colors: ['#083b3f', '#c2551f', '#f0d9a8'], scale: 1.4 },
  { kind: 'gas', colors: ['#5a4632', '#b8a58c', '#f1e8da'], scale: 9, ring: '#a89478' },
  { kind: 'haze', colors: ['#6d2a6f', '#c36ab0', '#ffd0ee'], scale: 2 },
  { kind: 'ice', colors: ['#3a5566', '#a9bcc6', '#12252f'], scale: 4.2 },
  { kind: 'lava', colors: ['#05080f', '#111c33', '#28c8ff'], scale: 2.8 },
];

const NOISE = /* glsl */ `
uniform float uKind, uScale, uSeed;
uniform vec3 uDark, uMain, uAccent;
varying vec3 vPlanet;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + 11.7;
    amp *= 0.5;
  }
  return sum;
}
/* Bowls with a bright rim, scattered over the surface. */
float craters(vec3 p) {
  vec3 i = floor(p - 0.5);
  float shade = 0.0;
  for (int x = 0; x < 2; x++)
  for (int y = 0; y < 2; y++)
  for (int z = 0; z < 2; z++) {
    vec3 cell = i + vec3(x, y, z);
    vec3 centre = cell + 0.25 + 0.5 * vec3(hash(cell), hash(cell + 19.1), hash(cell + 47.3));
    float size = 0.15 + 0.3 * hash(cell + 7.7);
    float d = length(p - centre) / size;
    if (d < 1.3) shade += smoothstep(0.7, 1.0, d) * (1.0 - smoothstep(1.0, 1.3, d)) - (1.0 - smoothstep(0.0, 0.95, d)) * 0.6;
  }
  return shade;
}
`;

/** Sets albedo, glow and gloss from the object-space position, so the pattern turns with the planet. */
const SURFACE = /* glsl */ `
vec3 n = normalize(vPlanet);
vec3 q = n * uScale + uSeed;
vec3 surface = uMain;
vec3 planetGlow = vec3(0.0);
float gloss = 0.9;

if (uKind < 0.5) {
  float swirl = fbm(n * 3.0 + uSeed);
  float lat = n.y * uScale + (swirl - 0.5) * 2.2 + (fbm(n * 9.0 + swirl) - 0.5) * 0.7;
  surface = mix(uDark, uMain, smoothstep(-0.35, 0.35, sin(lat * 2.4)));
  surface = mix(surface, uAccent, smoothstep(0.45, 0.75, noise(vec3(lat * 1.7, uSeed, 0.0))));
  vec3 eye = normalize(vec3(0.75, -0.3, 0.6));
  float storm = 1.0 - smoothstep(0.1, 0.3, length((n - eye) * vec3(1.0, 2.0, 1.0)) + (swirl - 0.5) * 0.25);
  surface = mix(surface, uAccent * 0.8, storm);
  gloss = 0.75;
} else if (uKind < 1.5) {
  float h = fbm(q * 1.4);
  surface = mix(uDark, uMain, smoothstep(0.3, 0.65, h));
  surface = mix(surface, uAccent, smoothstep(0.62, 0.8, fbm(q * 4.0)));
  surface *= clamp(1.0 + craters(q * 1.3) * 0.7 + craters(q * 3.1) * 0.45, 0.35, 1.7);
} else if (uKind < 2.5) {
  float h = fbm(q + fbm(q * 2.0) * 0.6);
  float land = smoothstep(0.54, 0.57, h);
  vec3 sea = mix(uDark, uDark * 2.2, smoothstep(0.35, 0.55, h));
  vec3 ground = mix(uMain, uAccent, smoothstep(0.58, 0.72, h + (fbm(q * 5.0) - 0.5) * 0.3));
  surface = mix(sea, ground, land);
  float ice = smoothstep(0.78, 0.86, abs(n.y) + (fbm(q * 4.0) - 0.5) * 0.2);
  float cloud = smoothstep(0.5, 0.75, fbm(n * vec3(2.5, 5.0, 2.5) + fbm(n * 4.0 + uSeed) * 1.5 + uSeed * 2.0));
  surface = mix(surface, vec3(0.85), max(ice, cloud * 0.85));
  gloss = mix(0.3, 0.9, max(land, cloud));
} else if (uKind < 3.5) {
  float h = fbm(q);
  surface = mix(uDark, uMain, smoothstep(0.25, 0.6, h));
  float crack = 1.0 - smoothstep(0.0, 0.035, abs(fbm(q * 1.7 + 4.0) - 0.5));
  surface = mix(surface, uAccent, crack * 0.8);
  surface = mix(surface, vec3(0.9), smoothstep(0.7, 0.9, abs(n.y)));
  gloss = 0.4;
} else if (uKind < 4.5) {
  float h = fbm(q * 1.3);
  surface = mix(uDark, uMain, smoothstep(0.35, 0.65, h)) * (0.8 + craters(q * 2.0) * 0.3);
  float river = 1.0 - smoothstep(0.0, 0.06, abs(fbm(q + 2.0) - 0.5));
  float pool = smoothstep(0.62, 0.75, fbm(q * 0.8 + 9.0));
  planetGlow = uAccent * max(river, pool) * (1.2 + noise(q * 8.0));
} else if (uKind < 5.5) {
  float h = fbm(q + fbm(q * 3.0));
  surface = mix(uDark, uMain, smoothstep(0.3, 0.55, h));
  surface = mix(surface, uAccent, smoothstep(0.55, 0.75, h));
  float canyon = 1.0 - smoothstep(0.0, 0.03, abs(fbm(q * 0.9 + 6.0) - 0.5));
  surface *= (1.0 - canyon * 0.5) * (1.0 + craters(q * 1.8) * 0.3);
  surface = mix(surface, vec3(0.9), smoothstep(0.86, 0.92, abs(n.y)));
} else {
  float warp = fbm(n * 2.0 + uSeed);
  float h = fbm(vec3(n.x, n.y * 3.0, n.z) * uScale + warp * 2.5 + uSeed);
  surface = mix(uDark, uMain, smoothstep(0.3, 0.55, h));
  surface = mix(surface, uAccent, smoothstep(0.55, 0.75, h));
  gloss = 0.65;
}
diffuseColor.rgb = surface;
`;

export function planetMaterial(look: Look, index: number) {
  const uniforms = {
    uKind: { value: KIND[look.kind] },
    uScale: { value: look.scale ?? 2 },
    uSeed: { value: (index + 1) * 3.71 },
    uDark: { value: new THREE.Color(look.colors[0]) },
    uMain: { value: new THREE.Color(look.colors[1]) },
    uAccent: { value: new THREE.Color(look.colors[2]) },
  };
  const material = new THREE.MeshStandardMaterial({ metalness: 0 });
  material.customProgramCacheKey = () => 'planet';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlanet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlanet = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <color_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace(
        '#include <emissivemap_fragment>',
        // A thin atmosphere at the edge lifts each planet off the background.
        `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
         totalEmissiveRadiance += planetGlow + mix(uMain, uAccent, 0.5) * rim * 0.55;`,
      );
  };
  return material;
}

export const RING_INNER = 0.94;
export const RING_OUTER = 1.2;

/** A banded, see-through ring. */
export function ringMaterial(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      varying float vRadius;
      void main() {
        vRadius = (length(position.xy) - ${RING_INNER}) / ${(RING_OUTER - RING_INNER).toFixed(2)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vRadius;
      void main() {
        float bands = 0.55 + 0.45 * sin(vRadius * 38.0) * sin(vRadius * 13.0 + 1.0);
        float edge = smoothstep(0.0, 0.08, vRadius) * (1.0 - smoothstep(0.9, 1.0, vRadius));
        gl_FragColor = vec4(uColor, bands * edge * 0.8);
        #include <colorspace_fragment>
      }`,
  });
}
