import { useEffect, useRef } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { MOTION_OK } from '../../lib/motion';

const FINE = `${MOTION_OK} and (hover: hover) and (pointer: fine)`;
/** Points along the trail. Must match the array size in the shader. */
const POINTS = 24;
/** Room around the trail that the glow can reach, in CSS pixels. */
const MARGIN = 120;
/** Stop redrawing after the mouse has rested this long. */
const REST_MS = 6000;
/** Where the system cursor stays in charge. */
const NATIVE = 'input, textarea, select, [contenteditable="true"], dialog, iframe';
const LINK = 'a, button, [role="button"], summary, label, .preview';

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uTrail[${POINTS}];
uniform vec2 uHead;
uniform float uTime, uHover, uBurst;
out vec4 colour;

const vec3 CYAN = vec3(0.22, 0.74, 0.97);
const vec3 VIOLET = vec3(0.51, 0.55, 0.97);
const vec3 PINK = vec3(1.0, 0.45, 0.82);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}

void main() {
  vec2 p = gl_FragCoord.xy;
  // Liquid distortion, so the energy ripples like waves through glass.
  vec2 warp = vec2(noise(p * 0.035 + uTime * 1.7), noise(p * 0.035 - uTime * 1.3 + 40.0)) - 0.5;

  vec3 light = vec3(0.0);
  float best = 1e5, along = 0.0;
  for (int i = 0; i < ${POINTS - 1}; i++) {
    vec2 a = uTrail[i], b = uTrail[i + 1];
    vec2 q = p + warp * 26.0 - a, ab = b - a;
    float h = clamp(dot(q, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0);
    float d = length(q - ab * h);
    if (d < best) { best = d; along = (float(i) + h) / ${POINTS - 1}.0; }
  }
  // The ribbon thins, ripples and cools from cyan to violet towards its tail.
  float stretch = smoothstep(4.0, 60.0, distance(uTrail[0], uTrail[${POINTS - 1}]));
  float fade = (1.0 - along) * stretch;
  float wave = sin(along * 22.0 - uTime * 9.0) * 5.0 * along;
  float width = mix(1.0, 11.0, fade);
  vec3 tint = mix(mix(CYAN, VIOLET, smoothstep(0.0, 0.55, along)), PINK, smoothstep(0.55, 1.0, along));
  float d = abs(best - wave);
  light += tint * (exp(-d * d / (width * width)) * 0.55 + exp(-d / (width * 2.2)) * 0.25) * fade;
  // Bright glassy edges on both sides of the ribbon.
  light += vec3(0.8, 0.92, 1.0) * exp(-pow(d - width, 2.0) / 2.5) * 0.5 * fade;

  // The nova: a white-hot core, flickering rays and a glass bubble.
  vec2 c = p - uHead;
  float r = length(c);
  vec2 dir = c / max(r, 0.001);
  float radius = mix(15.0, 26.0, uHover);
  float flare = noise(dir * 3.5 + uTime * 1.4) * noise(dir * 7.0 - uTime * 2.3);
  light += vec3(1.0, 0.97, 0.95) * exp(-r * r / 14.0);
  light += mix(CYAN, VIOLET, noise(dir * 2.0 + uTime)) * exp(-r / (5.0 + flare * 30.0)) * 0.6;

  float ripple = (noise(dir * 2.5 + uTime * 2.0) - 0.5) * 5.0;
  // Each channel has its own rim radius, which splits the edge like a lens.
  vec3 rim = exp(-pow(vec3(r) - (radius + ripple + vec3(-1.6, 0.0, 1.6)), vec3(2.0)) / 2.2);
  light += rim * vec3(0.55, 0.75, 1.0) * 0.75;
  light += CYAN * smoothstep(radius + ripple, 0.0, r) * smoothstep(0.0, radius, r) * 0.14;
  light += vec3(1.0) * exp(-dot(c - vec2(-0.45, 0.5) * radius, c - vec2(-0.45, 0.5) * radius) / 7.0) * 0.55;

  // Click shockwave: uBurst runs from 0 to 1.
  if (uBurst < 1.0) {
    float ring = r - (12.0 + uBurst * 90.0) + ripple * 2.0;
    light += mix(PINK, CYAN, uBurst) * exp(-ring * ring / 30.0) * (1.0 - uBurst);
  }

  light *= 1.0 - smoothstep(${MARGIN * 0.6}.0, ${MARGIN}.0, min(best, r));
  light = min(light, 1.0);
  colour = vec4(light, max(light.r, max(light.g, light.b)));
}`;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

/** A glowing, wavy energy trail that replaces the mouse cursor. */
export function NovaCursor() {
  const ref = useRef<HTMLCanvasElement>(null);
  const fine = useMediaQuery(FINE);

  useEffect(() => {
    const canvas = ref.current;
    if (!fine || !canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: false });
    const program = gl && createProgram(gl);
    // Without it, the normal cursor stays.
    if (!gl || !program) return;

    const root = document.documentElement;
    gl.useProgram(program);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const uniforms = { trail: at('uTrail'), head: at('uHead'), time: at('uTime'), hover: at('uHover'), burst: at('uBurst') };

    const head = { x: 0, y: 0 };
    const points = Array.from({ length: POINTS }, () => ({ x: 0, y: 0 }));
    const data = new Float32Array(POINTS * 2);
    let shown = false;
    let overLink = false;
    let hover = 0;
    let clicked = -1e4;
    let moved = 0;
    let last = 0;
    let frame = 0;

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      const follow = 1 - Math.pow(0.5, dt * 60);
      let lead = head;
      for (const point of points) {
        point.x += (lead.x - point.x) * follow;
        point.y += (lead.y - point.y) * follow;
        lead = point;
      }
      hover += ((overLink ? 1 : 0) - hover) * (1 - Math.exp(-12 * dt));

      let left = head.x;
      let right = head.x;
      let top = head.y;
      let bottom = head.y;
      points.forEach((point, i) => {
        data[i * 2] = point.x;
        data[i * 2 + 1] = canvas.height - point.y;
        left = Math.min(left, point.x);
        right = Math.max(right, point.x);
        top = Math.min(top, point.y);
        bottom = Math.max(bottom, point.y);
      });

      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Shade only the pixels the effect can reach.
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(left - MARGIN, canvas.height - bottom - MARGIN, right - left + MARGIN * 2, bottom - top + MARGIN * 2);
      gl.uniform2fv(uniforms.trail, data);
      gl.uniform2f(uniforms.head, head.x, canvas.height - head.y);
      gl.uniform1f(uniforms.time, (now / 1000) % 1000);
      gl.uniform1f(uniforms.hover, hover);
      gl.uniform1f(uniforms.burst, Math.min((now - clicked) / 500, 1));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      frame = now - moved < REST_MS ? requestAnimationFrame(draw) : 0;
    };

    const wake = () => {
      moved = performance.now();
      if (!frame && shown) {
        last = moved;
        frame = requestAnimationFrame(draw);
      }
    };

    const hide = () => {
      shown = false;
      cancelAnimationFrame(frame);
      frame = 0;
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      root.classList.remove('nova-cursor');
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return hide();
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(NATIVE)) return hide();
      overLink = !!target?.closest(LINK);
      head.x = e.clientX;
      head.y = e.clientY;
      if (!shown) {
        shown = true;
        points.forEach((point) => Object.assign(point, head));
        root.classList.add('nova-cursor');
      }
      wake();
    };
    const onDown = (e: PointerEvent) => {
      onMove(e);
      clicked = performance.now();
    };
    // Scrolling moves the page under a resting mouse; keep the nova alive.
    const onScroll = () => wake();
    const onVisibility = () => document.hidden && hide();
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      wake();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', onVisibility);
    root.addEventListener('pointerleave', hide);
    canvas.addEventListener('webglcontextlost', hide);

    return () => {
      hide();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('blur', hide);
      document.removeEventListener('visibilitychange', onVisibility);
      root.removeEventListener('pointerleave', hide);
      canvas.removeEventListener('webglcontextlost', hide);
      gl.deleteProgram(program);
    };
  }, [fine]);

  return fine ? <canvas ref={ref} className="nova-canvas" aria-hidden="true" /> : null;
}
