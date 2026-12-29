/** A slim brass hanger. Its hook loops over the rail. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 70"
      className={className}
      aria-hidden
      fill="none"
      stroke="var(--brass)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M60 34v-5c0-6 9-6 9-15a9 9 0 1 0-18 0" />
      <path d="M60 34C52 37 20 52 10 58c-5 3-3 7 2 7h96c5 0 7-4 2-7C100 52 68 37 60 34Z" />
    </svg>
  );
}

/** The Flamingle mark: a hanger whose hook is a flamingo's neck. Used large and on its own, never in rows. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden>
      <g fill="none" stroke="var(--accent)" strokeLinecap="round" strokeLinejoin="round">
        <path strokeWidth="5" d="M60 52C52 55 22 72 13 78c-5 4-3 9 3 9h88c6 0 8-5 3-9C98 72 68 55 60 52Z" />
        <path strokeWidth="6" d="M60 52c0-13 20-15 20-32C80 10 73 5 65 5c-7 0-12 5-13 11" />
      </g>
      <path d="M53 10c-9-1-15 5-15 17 5-1 9-4 15-5Z" fill="var(--beak)" />
      <path d="M39.5 19C38 22 37.9 24.5 38 27c3-.6 5.5-1.9 8-3-3-.6-5.200-2.200-6.5-5Z" fill="var(--beak-tip)" />
      <circle cx="53" cy="16" r="6.5" fill="var(--accent)" />
      <circle cx="52.5" cy="14.5" r="1.3" fill="var(--on-accent)" />
    </svg>
  );
}

export function HangerLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
      <Mark className="sway w-28" />
      <p>{label}</p>
    </div>
  );
}
