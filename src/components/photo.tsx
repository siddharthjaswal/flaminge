import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  className?: string;
  /** For the main picture on a page, so it doesn't wait its turn. "quietly" is on screen too, but gives way to everything else. */
  eager?: boolean | "quietly";
};

/** Private photos are already sized and need the sign-in cookie, so they skip the shared image optimiser. */
export function Photo({ src, alt, className, eager }: Props) {
  return (
    <Image
      src={src}
      alt={alt}
      width={600}
      height={800}
      unoptimized
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager === "quietly" ? "low" : undefined}
      className={className}
      draggable={false}
    />
  );
}
