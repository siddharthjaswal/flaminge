/** The Flamingle logo: a flamingo in sunglasses, taking no questions. The same drawing as src/app/icon.svg,
 *  in the colours of the look that is on. */
export function Logo({ className = "", nodding = false }: { className?: string; nodding?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" className={`overflow-hidden rounded-[23%] ${className}`} aria-hidden>
      <rect width="200" height="200" fill="var(--logo-tile)" />
      <g className={nodding ? "nod" : undefined}>
        <path
          d="M88 400 148 220C168 160 172 92 118 76"
          fill="none"
          stroke="var(--logo-bird)"
          strokeWidth="46"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(114 77) rotate(2) scale(2.6)">
          <path d="M-13-7C-27-8-37 2-36 20-28 19-17 14-9 9Z" fill="var(--logo-beak)" />
          <path d="M-33.5 5C-37 11-37 17-35.5 23-27 21-19 17-12 10.5-21 12.5-30 10.5-33.5 5Z" fill="var(--logo-dark)" />
          <ellipse cx="-4" rx="14" ry="11.5" fill="var(--logo-bird)" />
          <path d="M-19.5-8C-12-9.5-4-9.5 6-10.5 5-2 1 4.5-6 4.5-13 4.5-18-1-19.5-8Z" fill="var(--logo-dark)" />
          <path d="M4-8 10-7" stroke="var(--logo-dark)" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M-13.5-4.5q2 4 6 5"
            stroke="#fff"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity=".75"
          />
        </g>
      </g>
    </svg>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="appear flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
      <Logo nodding className="w-24" />
      <p>{label}</p>
    </div>
  );
}
