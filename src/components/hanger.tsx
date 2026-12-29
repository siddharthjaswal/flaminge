type Props = {
  className?: string;
  /** Leaves a gap where the rail passes in front of the hook's tip, so the hook really loops over it. */
  onRail?: boolean;
  /** Trousers and skirts hang from clips instead of shoulders. */
  clips?: boolean;
  /** In the colour of the text beside it, for buttons. */
  plain?: boolean;
};

/** The open end of the hook, which goes behind the rail. */
const TIP = "M60 4.5A10 10 0 0 0 50 14.5c0 2.2.4 3.8 1.3 5";

/** A slim hanger. At any size, the rail it hangs on covers 6 to 12 of its 72 units. */
export function Hanger({ className, onRail, clips, plain }: Props) {
  return (
    <svg
      viewBox="0 0 120 72"
      className={className}
      aria-hidden
      fill="none"
      stroke={plain ? "currentColor" : "var(--hanger)"}
      strokeWidth={plain ? 6 : 3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {onRail ? (
        <>
          <svg x="40" y="0" width="20.5" height="6" viewBox="40 0 20.5 6">
            <path d={TIP} />
          </svg>
          <svg x="40" y="12" width="20.5" height="12" viewBox="40 12 20.5 12">
            <path d={TIP} />
          </svg>
        </>
      ) : (
        <path d={TIP} />
      )}
      <path d="M60 4.5a10 10 0 0 1 10 10c0 10-10 10.5-10 16.5v5" />
      {clips ? (
        <>
          <path d="M60 36c-6 5-18 8-28 8M60 36c6 5 18 8 28 8M26 44h68" />
          <path d="M34 46h10v13H34ZM76 46h10v13H76Z" fill="var(--hanger)" strokeWidth="2" />
        </>
      ) : (
        <path d="M60 36C52 39 20 54 10 60c-5 3-3 7 2 7h96c5 0 7-4 2-7C100 54 68 39 60 36Z" />
      )}
    </svg>
  );
}
