import { useRef, type ReactNode } from 'react';
import { useMagnetic } from '../../hooks/usePointerEffect';

/** Wraps a button or link so it leans toward the cursor. */
export function Magnetic({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useMagnetic(ref);
  return (
    <span ref={ref} className="inline-block">
      {children}
    </span>
  );
}
