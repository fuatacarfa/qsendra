// Static orbital paths, with only the small nodes varying in luminance.
export default function Quantum() {
  return (
    <svg className="quantum" viewBox="0 0 400 400" aria-hidden>
      <g transform="translate(218 202) rotate(-24)">
        {[0, 60, 120].map((angle, i) => (
          <g key={angle} transform={"rotate(" + angle + ")"}>
            {[0, 1, 2, 3, 4, 5, 6].map((k) => (
              <ellipse
                key={k}
                rx={164 - k * 2}
                ry={54 + k * 4}
                strokeWidth={k === 3 ? 1.1 : 0.6}
                opacity={k === 3 ? 0.68 : 0.25}
              />
            ))}
            <ellipse
              rx="175"
              ry="90"
              strokeDasharray="1 6"
              strokeLinecap="round"
              opacity=".55"
              strokeWidth="1.6"
            />
            <g
              className="qubit"
              style={{ animationDelay: -i * 3 + "s" }}
              fill="#daeaff"
              stroke="none"
            >
              <circle cx="-158" cy="0" r="13" opacity=".1" />
              <circle cx="-158" cy="0" r="4" />
              <circle cx="0" cy="66" r="2.5" />
            </g>
          </g>
        ))}
        <g transform="rotate(24)" fill="#c7dfff" stroke="none" opacity=".85">
          <rect x="-12" y="-12" width="24" height="24" rx="3" />
          {[-18, 10].flatMap((x) =>
            [-18, 10].map((y) => (
              <rect key={x + ":" + y} x={x} y={y} width="8" height="8" rx="1" />
            )),
          )}
        </g>
      </g>
    </svg>
  );
}
