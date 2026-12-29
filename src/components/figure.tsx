import { sampleArt, type SampleId } from "@/lib/samples";

/** A drawn person wearing sample clothes. Stands in for a real try-on on the intro page. */
export function Figure({ wearing, label, className }: { wearing: SampleId[]; label: string; className?: string }) {
  return (
    <svg viewBox="20 12 160 432" className={className} role="img" aria-label={label}>
      <g fill="none" stroke="#a96d50" strokeLinecap="round">
        <path strokeWidth="19" d="M87 206 85 418M113 206l2 212" />
        <path strokeWidth="12" d="M72 94C62 130 59 172 55 220M128 94c10 36 13 78 17 126" />
      </g>
      <path d="M94 58h12v20c8 4 18 5 25 9l-9 83 5 38H73l5-38-9-83c7-4 17-5 25-9Z" fill="#a96d50" />
      <path d="M94 66q6 7 12 0v9q-6 5-12 0Z" fill="#925a40" />
      <ellipse cx="100" cy="45" rx="15" ry="19" fill="#b5785a" />
      <circle cx="112" cy="24" r="9" fill="#5e3a34" />
      <path d="M84 47c-4-30 36-33 33-3-5-10-13-14-19-14-7 0-12 6-14 17Z" fill="#5e3a34" />
      <path d="M76 424h17v8H70c0-5 3-7 6-8ZM124 424h-17v8h23c0-5-3-7-6-8Z" fill="#2c1528" />
      <g dangerouslySetInnerHTML={{ __html: sampleArt(wearing) }} />
    </svg>
  );
}
