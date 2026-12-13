import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

/** Reports once the scene has compiled and drawn a few frames. */
export function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(({ gl, scene, camera, invalidate }) => {
    if (frames.current > 2) return;
    // Also builds materials for things that are off screen or hidden at first.
    if (frames.current === 0) gl.compile(scene, camera);
    if (++frames.current > 2) onReady();
    else invalidate();
  });
  return null;
}
