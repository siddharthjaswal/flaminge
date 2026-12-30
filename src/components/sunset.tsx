/** The middle always fits the height. Sky and sea run past both sides to fill any width.
 *  With `fill` it covers the whole box instead, cropping the sides if it has to.
 *  Miami at sunset by day, dusk by night. Decoration for the empty closet. */
export function Sunset({ className, fill }: { className?: string; fill?: boolean }) {
  return (
    <svg
      viewBox="200 0 400 420"
      preserveAspectRatio={fill ? "xMidYMax slice" : undefined}
      className={`sunset overflow-visible ${className}`}
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop style={{ stopColor: "var(--sky-top)" }} />
          <stop offset=".55" style={{ stopColor: "var(--sky-mid)" }} />
          <stop offset=".85" style={{ stopColor: "var(--sky-low)" }} />
        </linearGradient>
        <path
          id="palm"
          d="M96 300C92 220 96 150 112 92l8 2C108 152 106 222 112 300ZM115 94C96 60 52 52 14 84c36-14 66-10 101 10ZM115 94C82 82 40 104 26 146c24-32 52-46 89-52ZM115 94C104 48 70 22 34 26c38 12 62 34 81 68ZM115 94C118 48 146 18 184 22c-34 14-54 38-69 72ZM115 94c22-32 58-36 82-10-32-10-54-6-82 10ZM115 94c34-8 66 16 74 56-22-32-42-48-74-56Z"
        />
      </defs>
      <rect x="-1600" width="4000" height="420" fill="url(#sky)" />
      <circle cx="400" cy="318" r="104" fill="var(--sun)" />
      <rect x="-1600" y="350" width="4000" height="70" fill="var(--sea)" />
      <g fill="var(--shade)">
        <use href="#palm" transform="translate(500 168) scale(.86)" />
        <use href="#palm" transform="translate(306 222) scale(-.68 .68)" />
      </g>
    </svg>
  );
}
