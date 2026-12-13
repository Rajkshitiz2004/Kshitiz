/** Stand-in artwork for a project with no preview image. Varies with `seed`. */
export function Schematic({ seed }: { seed: number }) {
  const nodes = Array.from({ length: 9 }, (_, i) => ({
    x: 60 + ((i * 137 + seed * 71) % 680),
    y: 60 + ((i * 89 + seed * 113) % 380),
  }));
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <circle cx={400} cy={250} r={150 + (seed % 3) * 40} fill="none" className="stroke-violet" opacity={0.3} />
      {nodes.map((n, i) => {
        const next = nodes[(i + 1 + (seed % 3)) % nodes.length]!;
        return <path key={i} d={`M${n.x} ${n.y}H${next.x}V${next.y}`} fill="none" className="stroke-cyan" opacity={0.22} />;
      })}
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={4} className="fill-ink" />
      ))}
    </svg>
  );
}
