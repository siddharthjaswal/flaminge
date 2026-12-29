/** A slim hanger. Its hook loops over the rail. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 70"
      className={className}
      aria-hidden
      fill="none"
      stroke="var(--hanger)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M60 34v-5c0-6 9-6 9-15a9 9 0 1 0-18 0" />
      <path d="M60 34C52 37 20 52 10 58c-5 3-3 7 2 7h96c5 0 7-4 2-7C100 52 68 37 60 34Z" />
    </svg>
  );
}
