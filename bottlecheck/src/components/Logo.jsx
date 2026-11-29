// The BottleCheck mark. Colours come from the page's CSS variables, so it works in light and dark mode.
export default function Logo({ height = 44 }) {
  return (
    <svg
      viewBox="0 0 420 140"
      role="img"
      aria-label="BottleCheck"
      style={{ height, width: "auto", display: "block" }}
    >
      <g transform="translate(8 6)">
        <rect x="52" y="6" width="16" height="11" rx="2" style={{ fill: "var(--ink)" }} />
        <path d="M54 17 H66 V36 Q84 44 84 62 V106 Q84 116 74 116 H46 Q36 116 36 106 V62 Q36 44 54 36 Z" style={{ fill: "var(--ink)" }} />
        <rect x="44" y="70" width="32" height="32" style={{ fill: "var(--card)" }} />
        <g style={{ fill: "var(--ink)" }}>
          <rect x="44" y="70" width="8" height="8" /><rect x="56" y="70" width="8" height="8" /><rect x="68" y="70" width="8" height="8" />
          <rect x="44" y="82" width="8" height="8" /><rect x="60" y="82" width="8" height="8" />
          <rect x="44" y="94" width="8" height="8" /><rect x="56" y="94" width="8" height="8" /><rect x="68" y="94" width="8" height="8" />
        </g>
        <rect x="56" y="82" width="8" height="8" fill="#b8711a" />
      </g>
      <text x="170" y="72" fontFamily="'Source Serif 4', Georgia, serif" fontWeight="700" fontSize="40" style={{ fill: "var(--ink)" }}>BottleCheck</text>
      <text x="172" y="98" fontFamily="'IBM Plex Sans', system-ui, sans-serif" fontSize="14" style={{ fill: "var(--mute)" }}>Bottle authentication and traceability</text>
    </svg>
  );
}
