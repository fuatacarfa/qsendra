export default function Quantum() {
  return (
    <svg className="ribbon" viewBox="0 0 400 400" aria-hidden>
      {Array.from({ length: 72 }, (_, i) => (
        <ellipse
          key={i}
          cx={268 - i * 0.62}
          cy={200}
          rx={177 - i * 0.6}
          ry={55 + i * 1.3}
          transform={"rotate(" + i * 2.5 + " 235 200)"}
        />
      ))}
    </svg>
  );
}
