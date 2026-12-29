/** A walk-in closet to stand in. Quiet colours close to the page, so the person in front stands out. */
export function ClosetRoom({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <rect x="-600" y="-400" width="1800" height="1200" fill="var(--room)" />
      <rect x="-600" y="694" width="1800" height="120" fill="var(--room-floor)" />
      <rect x="-600" y="686" width="1800" height="8" fill="var(--room-deep)" />

      {/* The mirror, straight behind the person. */}
      <path d="M176 686V206a124 124 0 0 1 248 0v480Z" fill="var(--room-lit)" />
      <path d="M176 686V206a124 124 0 0 1 248 0v480" fill="none" stroke="var(--rail)" strokeWidth="4" />
      <path d="M212 590 388 250M212 640 300 470" stroke="var(--room)" strokeWidth="10" opacity=".55" />

      {/* Left: clothes on a rail, drawers under them. */}
      <rect x="-10" y="112" width="152" height="574" fill="var(--room-deep)" />
      <path d="M-10 150h152" stroke="var(--rail)" strokeWidth="4" />
      <g stroke="var(--hanger)" strokeWidth="2.5" fill="none">
        <path d="M18 146v18M48 146v18M78 146v18M108 146v18" />
      </g>
      <path d="M4 172q14-12 28 0l3 214H1Z" fill="var(--wear-1)" />
      <path d="M34 172q14-12 28 0l4 258H30Z" fill="var(--wear-2)" />
      <path d="M64 172q14-12 28 0l3 190H61Z" fill="var(--wear-3)" />
      <path d="M94 172q14-12 28 0l4 236H90Z" fill="var(--wear-4)" />
      <path d="M18 200v178M48 200v222M78 200v154M108 200v200" stroke="var(--room-deep)" strokeWidth="1.5" opacity=".6" />
      <g fill="var(--room)">
        <rect x="-10" y="478" width="144" height="60" />
        <rect x="-10" y="546" width="144" height="60" />
        <rect x="-10" y="614" width="144" height="64" />
      </g>
      <path d="M52 508h28M52 576h28M52 646h28" stroke="var(--rail)" strokeWidth="4" strokeLinecap="round" />

      {/* Right: shelves. */}
      <rect x="446" y="112" width="166" height="574" fill="var(--room-deep)" />
      <g fill="var(--room)">
        <rect x="446" y="232" width="166" height="8" />
        <rect x="446" y="352" width="166" height="8" />
        <rect x="446" y="472" width="166" height="8" />
        <rect x="446" y="582" width="166" height="8" />
      </g>
      <g transform="translate(-22 0)">
      <path d="M482 232c0-10 12-12 20-12 0-24 6-34 26-34s26 10 26 34c8 0 20 2 20 12Z" fill="var(--wear-2)" />
      <path d="M502 218q26 8 52 0" stroke="var(--hanger)" strokeWidth="4" fill="none" />
      <g>
        <rect x="478" y="336" width="54" height="16" rx="4" fill="var(--wear-1)" />
        <rect x="480" y="320" width="50" height="16" rx="4" fill="var(--wear-3)" />
        <rect x="478" y="304" width="54" height="16" rx="4" fill="var(--wear-4)" />
        <rect x="546" y="336" width="50" height="16" rx="4" fill="var(--wear-2)" />
        <rect x="548" y="320" width="46" height="16" rx="4" fill="var(--wear-1)" />
      </g>
      <path d="M494 472v-46h72v46Z" fill="var(--wear-3)" />
      <path d="M512 426c0-30 36-30 36 0" stroke="var(--wear-3)" strokeWidth="5" fill="none" />
      <path d="M494 442h72" stroke="var(--rail)" strokeWidth="3" />
      <path d="M478 582v-22c8 0 12-4 14-8 10 14 22 16 38 18v12ZM540 582v-22c8 0 12-4 14-8 10 14 22 16 38 18v12Z" fill="var(--wear-4)" />
      <path d="M478 686v-28c8 6 16 6 20 0 8 14 20 18 32 20v8ZM544 686v-28c8 6 16 6 20 0 8 14 20 18 32 20v8Z" fill="var(--wear-1)" />
      </g>

      <ellipse cx="300" cy="756" rx="216" ry="34" fill="var(--room-rug)" />
      <ellipse cx="300" cy="756" rx="196" ry="28" fill="none" stroke="var(--room-lit)" strokeWidth="2.5" />
    </svg>
  );
}
