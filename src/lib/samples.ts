import type { Garment } from "./closet";

/**
 * Drawn clothes for the intro page. Each one is drawn on a 200 x 460 figure, so the same shape
 * works on a hanger (cropped to the cloth) and on the figure.
 */
type Drawing = { name: string; category: Garment["category"]; crop: string; art: string };

const DRAWINGS = {
  shirt: {
    name: "Teal camp shirt",
    category: "top",
    crop: "46 78 108 140",
    art: `<path d="M84 80 66 88 48 134l19 7 7-17-1 92h54l-1-92 7 17 19-7-18-46-18-8q-16 14-32 0Z" fill="#3f7f80"/><path d="m84 80 16 26-13 10-9-32Zm32 0-16 26 13 10 9-32Z" fill="#336b6c"/><path d="M100 106v110" stroke="#2b5a5b" stroke-width="1.5"/><path d="M107 134h13v16h-13Z" fill="#377374"/><g fill="#efe3d0"><circle cx="103" cy="126" r="1.6"/><circle cx="103" cy="152" r="1.6"/><circle cx="103" cy="178" r="1.6"/></g>`,
  },
  kurta: {
    name: "Ivory kurta",
    category: "top",
    crop: "42 76 116 216",
    art: `<path d="M86 79 68 87 46 206l15 4 14-80-6 160h62l-6-160 14 80 15-4-22-119-18-8q-14 10-28 0Z" fill="#efe2cc"/><path d="M100 86v72M86 79q14 12 28 0" stroke="#c0935a" stroke-width="3" fill="none"/><path d="m69 282 62 0M47 199l15 4M153 199l-15 4" stroke="#c0935a" stroke-width="3"/><path d="M76 226l-4 56M124 226l4 56" stroke="#d8c6a8" stroke-width="1.5"/>`,
  },
  tee: {
    name: "Plum tee",
    category: "top",
    crop: "48 78 104 140",
    art: `<path d="M85 80 66 88 50 130l18 7 6-15-1 90h54l-1-90 6 15 18-7-16-42-19-8q-15 17-30 0Z" fill="#8a4a6f"/><path d="M85 80q15 17 30 0" stroke="#6d3857" stroke-width="3" fill="none"/>`,
  },
  trousers: {
    name: "Cream trousers",
    category: "bottom",
    crop: "62 194 76 232",
    art: `<path d="M76 196h48l11 228h-31l-4-170-4 170H65Z" fill="#e2d1b6"/><path d="M76 196h48l.6 10H75.5Z" fill="#cdb996"/><path d="M85 212 80 420M115 212l5 208" stroke="#cdb996" stroke-width="1.5"/>`,
  },
  jeans: {
    name: "Indigo jeans",
    category: "bottom",
    crop: "68 194 64 232",
    art: `<path d="M76 196h48l4 228h-23l-5-172-5 172H72Z" fill="#44587d"/><path d="M76 196h48l.4 10H75.6Z" fill="#36476a"/><path d="M100 206v46M78 214q10 6 16-6M122 214q-10 6-16-6" stroke="#7288b0" stroke-width="1.5" fill="none"/>`,
  },
  skirt: {
    name: "Rose pleated skirt",
    category: "bottom",
    crop: "48 194 104 170",
    art: `<path d="M78 196h44l28 166H50Z" fill="#c27a8b"/><path d="M78 196h44l1.5 9h-47Z" fill="#a8606f"/><path d="m85 206-17 156M95 206l-7 156M105 206l7 156M115 206l17 156" stroke="#a8606f" stroke-width="1.5"/>`,
  },
  saree: {
    name: "Rosewood saree",
    category: "one_piece",
    crop: "40 80 120 348",
    art: `<path d="M66 90C52 150 44 232 42 330l19 5c2-90 6-160 15-226Z" fill="#983353"/><path d="m42 318-.4 12 19 5 .4-12Z" fill="#cfa56c"/><path d="M84 82 66 90l-9 34 17 5 2 24h48l2-24 17-5-9-34-18-8q-16 16-32 0Z" fill="#cfa56c"/><path d="M75 188h50l15 238H60Z" fill="#a83e60"/><path d="m92 200-6 212M100 200v212M108 200l6 212" stroke="#8c2f4e" stroke-width="1.5"/><path d="M61 410h78l1 16H60Z" fill="#cfa56c"/><path d="M126 206C122 168 104 118 78 84l-13 7c12 38 16 78 10 115Z" fill="#b54c6e"/><path d="M126 206C122 168 104 118 78 84" stroke="#cfa56c" stroke-width="3.5" fill="none"/>`,
  },
} satisfies Record<string, Drawing>;

export type SampleId = keyof typeof DRAWINGS;

export const SAMPLE_GARMENTS: (Garment & { id: SampleId })[] = (Object.keys(DRAWINGS) as SampleId[]).map((id) => {
  const { name, category, crop, art } = DRAWINGS[id];
  const [, , width, height] = crop.split(" ").map(Number);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crop}" width="${width * 5}" height="${height * 5}">${art}</svg>`;
  return {
    id,
    name,
    category,
    type: null,
    wornBy: null,
    detail: "",
    brand: null,
    price: null,
    note: "",
    wished: false,
    tag: null,
    isCutout: true,
    cutout: "done",
    imageUrl: `data:image/svg+xml,${encodeURIComponent(svg)}`,
  };
});

/** Layers for the figure, bottom first so tops hang over waistbands. */
export function sampleArt(ids: SampleId[]) {
  const order: Garment["category"][] = ["bottom", "one_piece", "top"];
  return [...ids]
    .sort((a, b) => order.indexOf(DRAWINGS[a].category) - order.indexOf(DRAWINGS[b].category))
    .map((id) => DRAWINGS[id].art)
    .join("");
}
