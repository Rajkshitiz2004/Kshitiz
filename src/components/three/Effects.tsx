import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** Frames to let the scene finish setting up before warming it. */
const SETTLE_FRAMES = 4;

interface Props {
  strength: RefObject<number>;
  compact: boolean;
  /** Called once every shader and buffer has been prepared. */
  onWarm: () => void;
}

/**
 * Renders the scene with bloom, falling back to a plain render on devices that can't
 * keep up. Before that it draws everything once, so nothing is built mid-scroll.
 */
export function Effects({ strength, compact, onWarm }: Props) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const slow = useRef({ frames: 0, total: 0, off: false });
  const age = useRef(0);

  const { composer, bloom } = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: compact ? 0 : 4 });
    const composer = new EffectComposer(gl, target);
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.35, 0.92);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, bloom };
  }, [gl, scene, camera, compact]);

  useEffect(() => {
    composer.setPixelRatio(compact ? dpr * 0.6 : dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size, dpr, compact]);

  useEffect(
    () => () => {
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
    },
    [composer],
  );

  /** Draws every object once, visible or not, through both render paths. */
  const warmUp = () => {
    const changed: [THREE.Object3D, boolean, boolean][] = [];
    scene.traverse((o) => {
      changed.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    composer.render();
    gl.setRenderTarget(null);
    gl.render(scene, camera);
    changed.forEach(([o, visible, culled]) => {
      o.visible = visible;
      o.frustumCulled = culled;
    });
  };

  useFrame((_, delta) => {
    if (age.current <= SETTLE_FRAMES) {
      if (++age.current > SETTLE_FRAMES) {
        warmUp();
        onWarm();
      }
    }
    const s = slow.current;
    // Ignore stalls from tab switches; watch a sustained average.
    if (age.current > SETTLE_FRAMES && delta < 0.2 && !s.off) {
      s.total += delta;
      if (++s.frames === 90) {
        s.off = s.total / s.frames > 0.028;
        s.frames = s.total = 0;
      }
    }
    const amount = strength.current * (compact ? 0.75 : 1);
    if (s.off || amount < 0.02) {
      gl.setRenderTarget(null);
      gl.render(scene, camera);
      return;
    }
    bloom.strength = amount;
    composer.render(delta);
  }, 1);

  return null;
}
