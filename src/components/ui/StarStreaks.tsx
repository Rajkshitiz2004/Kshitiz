import { useEffect, useRef } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { MOTION_OK } from '../../lib/motion';

const COLOURS = ['255,255,255', '255,255,255', '170,220,255', '255,185,235', '255,214,170'];

interface Star {
  x: number;
  y: number;
  /** Distance from the viewer: 1 is far, 0 is at the screen. */
  z: number;
  speed: number;
  colour: string;
  /** A few stars are large and bright, with a longer tail. */
  bright: boolean;
}

/** A star somewhere around the centre line of view. */
function spawn(z: number): Star {
  const angle = Math.random() * Math.PI * 2;
  const reach = 0.04 + Math.random() * 0.5;
  const bright = Math.random() < 0.06;
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach,
    z,
    speed: (0.1 + Math.random() * 0.16) * (bright ? 1.8 : 1),
    colour: COLOURS[Math.floor(Math.random() * COLOURS.length)]!,
    bright,
  };
}

/** Stars that fly out from the middle of the screen and past the viewer, over the whole site. */
export function StarStreaks() {
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMediaQuery(MOTION_OK);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!motion || !canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let frame = 0;
    let last = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 1.5);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = width < 768 ? 70 : 150;
      stars = Array.from({ length: count }, () => spawn(0.1 + Math.random() * 0.9));
    };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      const cx = width / 2;
      const cy = height / 2;
      const span = Math.max(width, height) * 0.5;

      stars.forEach((star, i) => {
        star.z -= star.speed * dt;
        const x = cx + (star.x / star.z) * span;
        const y = cy + (star.y / star.z) * span;
        if (star.z <= 0.03 || x < -80 || x > width + 80 || y < -80 || y > height + 80) {
          stars[i] = spawn(1);
          return;
        }
        // The tail reaches back towards where the star was a moment ago.
        const tailZ = star.z + star.speed * (star.bright ? 0.4 : 0.22);
        const tx = cx + (star.x / tailZ) * span;
        const ty = cy + (star.y / tailZ) * span;
        const near = 1 - star.z;
        // Faint at the centre, so text there stays readable.
        const alpha = Math.min(near * 1.5, 1) * (star.bright ? 1 : 0.8);
        const size = 0.4 + near * near * (star.bright ? 4 : 2);

        const tail = ctx.createLinearGradient(tx, ty, x, y);
        tail.addColorStop(0, `rgba(${star.colour},0)`);
        tail.addColorStop(1, `rgba(${star.colour},${alpha})`);
        ctx.strokeStyle = tail;
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = `rgba(${star.colour},${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        if (star.bright) {
          ctx.fillStyle = `rgba(${star.colour},${alpha * 0.16})`;
          ctx.beginPath();
          ctx.arc(x, y, size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [motion]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-30 h-full w-full" aria-hidden="true" />;
}
