/**
 * What colours are, and which go together. All arithmetic: no AI, no network, and it runs in the browser too.
 * Colours are compared in OKLCH, where equal steps look equally big to people.
 */
export type Swatch = { hex: string; /** How much of the piece it covers, 0 to 1. */ share: number };
export type Lch = { l: number; c: number; h: number };

export function toLch(hex: string): Lch {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(A, B),
    h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360,
  };
}

/** The families people think in, in the order a rainbow would put them, neutrals first. */
export const FAMILIES = [
  "black", "white", "grey", "beige", "brown", "navy", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink",
] as const;
export type Family = (typeof FAMILIES)[number];
/** These go with everything. */
export const NEUTRALS: Family[] = ["black", "white", "grey", "beige", "brown", "navy"];
export const isNeutral = (family: Family) => NEUTRALS.includes(family);

export function familyOf(hex: string): Family {
  const { l, c, h } = toLch(hex);
  if (l < 0.24 && c < 0.05) return "black";
  // White cloth is never quite white in a photo.
  if ((l > 0.845 && c < 0.01) || (l > 0.9 && c < 0.016)) return "white";
  if (l > 0.955 && c < 0.03) return "white";
  // A little warmth is enough to make something ivory and not grey.
  if (l > 0.72 && c >= 0.012 && h > 40 && h < 115 && c < 0.075) return "beige";
  if (c < 0.025) return l < 0.3 ? "black" : l > 0.9 ? "white" : "grey";
  if (h >= 225 && h < 300 && l < 0.4) return "navy";
  if (h >= 30 && h < 115 && c < (h > 48 && h < 90 ? 0.1 : 0.075)) return l > 0.68 ? "beige" : l > 0.3 ? "brown" : "black";
  if (h >= 30 && h < 85 && l < 0.56) return h < 38 && c > 0.13 ? "red" : "brown";
  // Plum, not wine.
  if ((h < 10 || h >= 335) && l < 0.45 && c < 0.1) return "purple";
  if (h < 12 || h >= 345) return l > 0.62 ? "pink" : "red";
  if (h < 38) return l > 0.72 || (l > 0.6 && c < 0.12) ? "pink" : "red";
  if (h < 72) return "orange";
  if (h < 112 && !(h > 96 && l < 0.6)) return "yellow";
  if (h < 165) return "green";
  if (h < 225) return "teal";
  if (h < 285) return "blue";
  if (h < 325) return "purple";
  return l > 0.55 || c > 0.17 ? "pink" : "purple";
}

/** What shops and people write, for pieces without a cut-out to look at. Longer names are tried first. */
const WORDS: Record<string, string> = {
  black: "#161616", charcoal: "#36383c", grey: "#8b8d90", gray: "#8b8d90", silver: "#c3c5c8", white: "#fafafa", ivory: "#f4eddc",
  cream: "#f1e6cf", "off-white": "#f3efe6", ecru: "#e6dcc3", beige: "#d9c6a5", sand: "#d8c39c", stone: "#c9bfae", taupe: "#9c8b7a", khaki: "#b5a271",
  camel: "#bd8f55", tan: "#c39a6b", brown: "#6b4530", chocolate: "#4a2d20", rust: "#a4492a", terracotta: "#c0603f", tortoiseshell: "#7a4a2a",
  navy: "#1d2a4d", indigo: "#2f3f6f", denim: "#4d6f99", blue: "#2f6fc4", "light blue": "#a5c8e8", "sky blue": "#8fc4ea", "royal blue": "#2747b8",
  teal: "#17707a", turquoise: "#2bb5ae", aqua: "#7fd6d6", mint: "#b4e3cc", green: "#2f7d46", "dark green": "#1d4a30", olive: "#6b6b34",
  sage: "#a4b494", lime: "#b6d53c", emerald: "#0f7a55", bottle: "#174a35", yellow: "#f2cf3d", mustard: "#c99a2a", gold: "#cfa03d", orange: "#ec7a24",
  peach: "#f7bd9a", coral: "#f27561", red: "#c4252d", maroon: "#6a1f2c", burgundy: "#651d31", wine: "#5f1b30", plum: "#5b2447", pink: "#ee8fb4",
  "hot pink": "#e93b8e", rose: "#d98a94", blush: "#edc3c0", fuchsia: "#cf2f86", magenta: "#c22681", purple: "#6d3a99", lavender: "#bfaee0", lilac: "#c8b2df",
};
const BY_LENGTH = Object.keys(WORDS).sort((a, b) => b.length - a.length);

/** Reads "navy and white" as navy and white. Empty when no colour is named. */
export function swatchesFromWords(text: string): Swatch[] {
  let left = ` ${text.toLowerCase()} `;
  const found: { at: number; hex: string }[] = [];
  for (const word of BY_LENGTH) {
    const at = left.search(new RegExp(`(?<![a-z])${word}(?![a-z])`));
    if (at < 0) continue;
    found.push({ at, hex: WORDS[word] });
    left = left.slice(0, at) + "·".repeat(word.length) + left.slice(at + word.length);
  }
  const named = found.sort((a, b) => a.at - b.at).slice(0, 3);
  // The first one named is the one it mostly is.
  const shares = [[1], [0.65, 0.35], [0.6, 0.25, 0.15]][named.length - 1] ?? [];
  return named.map(({ hex }, i) => ({ hex, share: shares[i] }));
}

const HEX = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

/**
 * The colours a cut-out is made of, from its own pixels. Groups them into at most four, then joins groups
 * that would look like one colour, so a crease or a shadow isn't counted as a second one.
 */
export function swatchesFromPixels(rgba: Uint8Array): Swatch[] {
  const points: { rgb: number[]; l: number; a: number; b: number }[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 200) continue;
    const rgb = [rgba[i], rgba[i + 1], rgba[i + 2]];
    const { l, c, h } = toLch(HEX(rgb));
    points.push({ rgb, l, a: c * Math.cos((h * Math.PI) / 180), b: c * Math.sin((h * Math.PI) / 180) });
  }
  if (points.length < 20) return [];
  // Light and shade matter less than hue when deciding what is a different colour.
  const far = (p: { l: number; a: number; b: number }, q: { l: number; a: number; b: number }) =>
    Math.hypot((p.l - q.l) * 0.6, (p.a - q.a) * 2, (p.b - q.b) * 2);

  // Start from points far apart, always the same ones, so the same picture always gives the same answer.
  const centres = [points[points.length >> 1]].map(({ l, a, b }) => ({ l, a, b }));
  while (centres.length < 4) {
    let best = points[0];
    let bestFar = -1;
    for (let i = 0; i < points.length; i += 3) {
      const d = Math.min(...centres.map((c) => far(points[i], c)));
      if (d > bestFar) [best, bestFar] = [points[i], d];
    }
    if (bestFar < 0.06) break;
    centres.push({ l: best.l, a: best.a, b: best.b });
  }
  for (let round = 0; round < 8; round++) {
    const groups = centres.map(() => ({ n: 0, l: 0, a: 0, b: 0 }));
    for (const p of points) {
      let nearest = 0;
      for (let c = 1; c < centres.length; c++) if (far(p, centres[c]) < far(p, centres[nearest])) nearest = c;
      const g = groups[nearest];
      g.n++;
      g.l += p.l;
      g.a += p.a;
      g.b += p.b;
    }
    groups.forEach((g, i) => {
      if (g.n) centres[i] = { l: g.l / g.n, a: g.a / g.n, b: g.b / g.n };
    });
  }
  // The colour of cloth is what it looks like in the light, so folds and shadows don't get a say in it.
  const nearestTo = (p: (typeof points)[number]) => centres.reduce((best, c, i) => (far(p, c) < far(p, centres[best]) ? i : best), 0);
  const members = centres.map(() => [] as (typeof points)[number][]);
  for (const p of points) members[nearestTo(p)].push(p);
  const means = members.flatMap((all, i) => {
    if (!all.length) return [];
    const lit = all.sort((x, y) => y.l - x.l).slice(0, Math.max(1, Math.ceil(all.length * 0.45)));
    return [{ n: all.length, ...centres[i], rgb: [0, 1, 2].map((k) => lit.reduce((sum, p) => sum + p.rgb[k], 0) / lit.length) }];
  });
  means.sort((x, y) => y.n - x.n);
  const joined: typeof means = [];
  for (const m of means) {
    const same = joined.find((j) => far(j, m) < 0.13);
    if (!same) joined.push({ ...m });
    else {
      const n = same.n + m.n;
      same.rgb = same.rgb.map((v, k) => (v * same.n + m.rgb[k] * m.n) / n);
      same.n = n;
    }
  }
  return joined
    .map(({ n, rgb }) => ({ hex: HEX(rgb), share: Math.round((n / points.length) * 100) / 100 }))
    .filter((s) => s.share >= 0.07)
    .slice(0, 3);
}

/** Two or more clearly different colours in real amounts: stripes, checks, prints. */
export const isPatterned = (swatches: Swatch[]) => swatches.length > 1 && swatches[1].share >= 0.18;

export type Match = { score: number; why: "neutral" | "tonal" | "neighbours" | "opposites" | "contrast" | "clash" | "flat" };

/** How well two colours sit together, from 0 to 1, and what makes it so. */
export function harmony(one: string, two: string): Match {
  const key = one < two ? one + two : two + one;
  const known = matches.get(key);
  if (known) return known;
  // The same few colours meet over and over: a big closet asks this a hundred thousand times.
  if (matches.size > 20_000) matches.clear();
  const match = compare(one, two);
  matches.set(key, match);
  return match;
}
const matches = new Map<string, Match>();

function compare(one: string, two: string): Match {
  const [x, y] = [toLch(one), toLch(two)];
  const [fx, fy] = [familyOf(one), familyOf(two)];
  const light = Math.abs(x.l - y.l);
  if (isNeutral(fx) && isNeutral(fy)) {
    // Black with navy, or brown with black, can look like a mistake in dim light.
    if (fx !== fy && light < 0.12 && x.l < 0.45) return { score: 0.55, why: "flat" };
    if (light > 0.35) return { score: 0.92, why: "contrast" };
    return { score: 0.82, why: "neutral" };
  }
  if (isNeutral(fx) || isNeutral(fy)) return { score: light > 0.2 ? 0.95 : 0.8, why: "neutral" };
  const turn = Math.abs(x.h - y.h);
  const apart = Math.min(turn, 360 - turn);
  const loud = Math.min(x.c, y.c) / 0.16;
  if (apart < 22) return light > 0.12 ? { score: 0.86, why: "tonal" } : { score: 0.62, why: "flat" };
  if (apart < 60) return { score: 0.8 - 0.1 * Math.min(1, loud), why: "neighbours" };
  if (apart > 145) return { score: 0.84 - 0.12 * Math.max(0, loud - 0.8), why: "opposites" };
  // In between is where colours fight, unless one of them is soft.
  const score = 0.72 - 0.42 * Math.min(1, loud);
  return { score, why: score < 0.5 ? "clash" : "neighbours" };
}
