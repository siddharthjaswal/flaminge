export function Hanger({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 62"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M50 13a10 10 0 1 1 15 9c-3 2-5 4-5 8v2" />
      <path d="M60 32 10 54c-4 2-3 5 1 5h98c4 0 5-3 1-5z" />
    </svg>
  );
}

export function HangerLoading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 py-16">
      <Hanger className="sway w-28" />
      <p>{label}</p>
    </div>
  );
}
