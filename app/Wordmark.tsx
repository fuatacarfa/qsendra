export default function Wordmark({ symbol = false }: { symbol?: boolean }) {
  return (
    <svg
      className="wordmark"
      viewBox={symbol ? "0 0 34 34" : "0 0 150 34"}
      aria-hidden="true"
      fill="none"
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M8 2H22L30 10V22L22 30H8L0 22V10ZM10.5 8L6 12.5V19.5L10.5 24H19.5L24 19.5V12.5L19.5 8Z"
      />
      <path fill="var(--bg)" d="M12 16H22L33 27V34H29Z" />
      <path fill="var(--blue)" d="M13 18H21L33 30H25Z" />
      {!symbol && (
        <g stroke="currentColor" strokeWidth="5" strokeLinejoin="round">
          <path d="M49 14C48 9 36 9 36 14C36 19 49 16 49 22.5C49 28 37 28 35 23" />
          <path d="M55 18.5H70C70 8 55 7 55 18.5C55 28 65 29 69 24" />
          <path d="M76 29V9M76 18C76 8 90 8 90 17V29" />
          <circle cx="104" cy="19" r="7.7" />
          <path d="M111.7 29V3M120 29V9M120 19Q120 11 129 11" />
          <circle cx="139" cy="19" r="7.7" />
          <path d="M146.7 9V29" />
        </g>
      )}
    </svg>
  );
}
