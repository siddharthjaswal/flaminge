/** The Flamingle logo: a flamingo in sunglasses, taking no questions. The same drawing as src/app/icon.svg. */
export function Logo({ className = "", nodding = false }: { className?: string; nodding?: boolean }) {
  return (
    <svg viewBox="0 0 200 200" className={`overflow-hidden rounded-[23%] ${className}`} aria-hidden>
      <rect width="200" height="200" fill="#ffc043" />
      <g className={nodding ? "nod" : undefined}>
        <path
          d="M88 400 148 220C168 160 172 92 118 76"
          fill="none"
          stroke="#ff6fb1"
          strokeWidth="46"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform="translate(114 77) rotate(2) scale(2.6)">
          <path d="M-13-7C-27-8-37 2-36 20-28 19-17 14-9 9Z" fill="#fff3e6" />
          <path d="M-33.5 5C-37 11-37 17-35.5 23-27 21-19 17-12 10.5-21 12.5-30 10.5-33.5 5Z" fill="#2a0f45" />
          <ellipse cx="-4" rx="14" ry="11.5" fill="#ff6fb1" />
          <path d="M-19.5-8C-12-9.5-4-9.5 6-10.5 5-2 1 4.5-6 4.5-13 4.5-18-1-19.5-8Z" fill="#2a0f45" />
          <path d="M4-8 10-7" stroke="#2a0f45" strokeWidth="3" strokeLinecap="round" />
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
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
      <Logo nodding className="w-24" />
      <p>{label}</p>
    </div>
  );
}
