import Image from "next/image";

/** Private photos are already sized and need the sign-in cookie, so they skip the shared image optimiser. */
export function Photo({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return <Image src={src} alt={alt} width={600} height={800} unoptimized className={className} draggable={false} />;
}
