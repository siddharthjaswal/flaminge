"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Garment } from "@/lib/closet";
import { guessType } from "@/lib/clothing-types";
import { canLay, hidden, LAYERS, place, readBody, rubOutCollar, type Mask } from "@/lib/style/dress";

type Drawn = { image: HTMLImageElement; mask: Mask };

/** Everything is drawn from pictures the page has anyway, so once seen they're instant. */
const seen = new Map<string, Promise<Drawn | null>>();
function load(src: string): Promise<Drawn | null> {
  const before = seen.get(src);
  if (before) return before;
  const loading = (async () => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const scale = Math.min(200 / image.naturalWidth, 400 / image.naturalHeight);
    const [width, height] = [image.naturalWidth, image.naturalHeight].map((n) => Math.max(1, Math.round(n * scale)));
    const small = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
    small.drawImage(image, 0, 0, width, height);
    const { data } = small.getImageData(0, 0, width, height);
    return { image, mask: { width, height, alpha: Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3]) } };
  })().catch(() => {
    seen.delete(src); // Offline for a moment, perhaps. It can try again.
    return null;
  });
  seen.set(src, loading);
  return loading;
}

const HEIGHT = 1100;
/** Room on each side for sleeves and wide skirts, as a share of the height. */
const SIDE = 0.12;

async function dress(canvas: HTMLCanvasElement, personUrl: string, worn: Garment[], isCurrent: () => boolean) {
  // Nobody may have said what kind it is, but a name like "Denim Shorts" does.
  const clothes = worn.map((g) => ({ ...g, type: g.type ?? guessType(g.name)?.id ?? null }));
  if (!canLay(clothes)) return false;
  const [person, ...pieces] = await Promise.all([personUrl, ...clothes.map((g) => g.imageUrl)].map(load));
  const body = person && readBody(person.mask);
  if (!body || pieces.some((p) => !p) || !isCurrent()) return false;

  const width = (HEIGHT * person.mask.width) / person.mask.height;
  const side = HEIGHT * SIDE;
  canvas.width = Math.round(width + side * 2);
  canvas.height = HEIGHT;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  const jacket = clothes.some((g) => g.category === "outerwear");
  const layers = clothes
    .map((g, i) => {
      const { image, mask } = pieces[i]!;
      return { g, image, spots: place(body, person.mask, { mask, category: g.category, type: g.type, under: jacket && g.category === "top" }) };
    })
    .sort((a, b) => LAYERS.indexOf(a.g.category) - LAYERS.indexOf(b.g.category));

  pen.translate(side, 0);
  pen.drawImage(person.image, 0, 0, width, HEIGHT);
  // Many dresses show the shoulders, and rubbing those out would leave a hole.
  if (clothes.some((g) => g.category === "top")) {
    const whole = pen.getImageData(side, 0, Math.floor(width), HEIGHT);
    rubOutCollar(whole.data, whole.width, HEIGHT, body, person.mask);
    pen.putImageData(whole, side, 0);
  }
  const hem = Math.max(0, ...layers.filter(({ g }) => g.category === "bottom" || g.category === "one_piece").flatMap(({ spots }) => spots.map((s) => s.top + s.height)));
  for (const gone of hidden(body, person.mask, clothes, hem))
    pen.clearRect(gone.left * width, gone.top * HEIGHT, gone.width * width, gone.height * HEIGHT);

  // A little shadow, so a shirt sits on the trousers instead of being printed on them.
  pen.shadowColor = "rgb(0 0 0 / 0.28)";
  pen.shadowBlur = 14;
  pen.shadowOffsetY = 5;
  for (const { image, spots } of layers)
    for (const { from = { left: 0, width: 1 }, ...spot } of spots)
      // prettier-ignore
      pen.drawImage(image,
        from.left * image.naturalWidth, 0, from.width * image.naturalWidth, image.naturalHeight,
        spot.left * width, spot.top * HEIGHT, spot.width * width, spot.height * HEIGHT);
  return true;
}

type Props = {
  /** The person's cut-out. */
  personUrl: string;
  clothes: Garment[];
  className?: string;
  /** Shown until it's drawn, and instead of it when this photo or these clothes can't be. */
  children: ReactNode;
  onDrawn?: (drawn: boolean) => void;
};

/** A rough idea of an outfit on someone, drawn here in a blink and for free: their clothes laid over their photo. */
export function Dressed({ personUrl, clothes, className = "", children, onDrawn }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const wearing = clothes.map((g) => g.imageUrl).join();
  const latest = useRef({ clothes, onDrawn });
  useEffect(() => {
    latest.current = { clothes, onDrawn };
  });
  useEffect(() => {
    let current = true;
    const { clothes } = latest.current;
    const can = clothes.length > 0 && clothes.every((g) => g.isCutout);
    (can ? dress(canvas.current!, personUrl, clothes, () => current) : Promise.resolve(false)).then((done) => {
      if (!current) return;
      setDrawn(done);
      latest.current.onDrawn?.(done);
    });
    return () => {
      current = false;
    };
  }, [personUrl, wearing]);
  return (
    <>
      <canvas ref={canvas} role="img" aria-label="You, roughly, in this outfit" hidden={!drawn} className={className} />
      {!drawn && children}
    </>
  );
}
