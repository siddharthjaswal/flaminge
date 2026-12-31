import type { Pixels } from "./plain-background.ts";

type Colour = [number, number, number];

/** Backdrops to ask an AI for when it can't leave one out. Light, and far from skin, which is why pink isn't here. */
export const WALLS = [
  { name: "light turquoise", hex: "#9adbe8" },
  { name: "light lime green", hex: "#bfe87a" },
  { name: "soft violet", hex: "#c9a2f5" },
] as const;
export type Wall = (typeof WALLS)[number];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour;
const apart = (data: Uint8Array, i: number, [r, g, b]: Colour) => Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);

/** The backdrop least like anything in these photos, so a pale blue shirt isn't taken away with a pale blue wall. */
export function pickWall(photos: Pixels[]): Wall {
  const alike = WALLS.map(({ hex }) => {
    const wall = tintOf(rgb(hex));
    // The worst photo decides. In a sum, one small pale blue top would be lost among the rest.
    return Math.max(0, ...photos.map(({ data }) => {
      let n = 0;
      for (let i = 0; i < data.length; i += 3) if (wall.share(data, i) > 0.3 && wall.isHue(data, i, 0.8) && brightness(data, i) > 0.3 * wall.brightness) n++;
      return n / (data.length / 3);
    }));
  });
  // Close enough counts as equal: the first one is the best tried.
  const best = Math.min(...alike);
  return WALLS[alike.findIndex((n) => n <= best + 0.01)];
}

const brightness = (data: Uint8Array, i: number) => data[i] + data[i + 1] + data[i + 2];

/** How much of this colour's tint is in a pixel: 0 for grey, or the opposite colour, and 1 for the colour itself. */
function tintOf(colour: Colour) {
  const mean = (colour[0] + colour[1] + colour[2]) / 3;
  const off = colour.map((c) => c - mean) as Colour;
  const strength = Math.hypot(...off) || 1;
  const way = off.map((c) => c / strength) as Colour;
  /** Adding up to nothing, the three ways leave brightness out by themselves. */
  const amount = (data: Uint8Array, i: number) => data[i] * way[0] + data[i + 1] * way[1] + data[i + 2] * way[2];
  /** Whether it's the same hue, however strong: 1 is exactly the same. Pale blue isn't turquoise. */
  const isHue = (data: Uint8Array, i: number, alike: number) => {
    const grey = brightness(data, i) / 3;
    return amount(data, i) > alike * Math.hypot(data[i] - grey, data[i + 1] - grey, data[i + 2] - grey);
  };
  return { way, amount, isHue, brightness: mean * 3, share: (data: Uint8Array, i: number) => amount(data, i) / strength };
}

/** Everything below is in pixels, or in distance between two colours (0 to 441). */
const BLOCK = 24;
/** How far in from the outline hair and cloth can let the backdrop through, or catch its light. */
const REACH = 14;
/** How solid the first pixels in from the wall may be. */
const FADE: Record<number, number> = { 1: 0.15, 2: 0.65 };

/**
 * Makes a backdrop we asked for see-through. An AI doesn't paint it perfectly even, so this follows it as it gets
 * lighter or darker, clears the gaps between arms and body, and takes its tint out of loose hair.
 * Null when what came back isn't one colour all the way round.
 */
export function clearWall({ data, width, height }: Pixels): Uint8Array | null {
  const size = width * height;
  const middle = commonest({ data, width, height });
  const edge = [...rim(width, height)];
  if (edge.filter((p) => apart(data, p * 3, middle) > 75).length > edge.length * 0.15) return null;

  const clear = new Uint8Array(size);
  const queue = new Int32Array(size);
  const around = function* (p: number) {
    const x = p % width;
    if (x) yield p - 1;
    if (x < width - 1) yield p + 1;
    if (p >= width) yield p - width;
    if (p < size - width) yield p + width;
  };

  // In from the edges, remembering the colour nearby, so slow shading is followed and a sudden change stops it.
  const nearby = new Float32Array(size * 3);
  const wall = tintOf(middle);
  // Shading makes a wall darker, and stronger or paler too. Its hue is what stays.
  const isShade = (i: number) => {
    const light = brightness(data, i) / wall.brightness;
    return light > 0.6 && light < 1.14 && wall.share(data, i) > 0.5 && wall.isHue(data, i, 0.93);
  };
  let end = 0;
  const visit = (p: number, from: number | null) => {
    if (clear[p] || !isShade(p * 3)) return;
    const near: Colour = from === null ? middle : [nearby[from * 3], nearby[from * 3 + 1], nearby[from * 3 + 2]];
    if (apart(data, p * 3, near) > (from === null ? 75 : 14)) return;
    clear[p] = 1;
    queue[end++] = p;
    for (let c = 0; c < 3; c++) nearby[p * 3 + c] = near[c] + (data[p * 3 + c] - near[c]) * (from === null ? 1 : 0.08);
  };
  for (let x = 0; x < width; x++) for (const p of [x, size - width + x]) visit(p, null);
  for (let y = 0; y < height; y++) for (const p of [y * width, y * width + width - 1]) visit(p, null);
  for (let start = 0; start < end; start++) for (const p of around(queue[start])) visit(p, queue[start]);
  // What's left along the sides isn't a person. Feet may touch the bottom.
  const sides = Array.from({ length: height }, (_, y) => [y * width, y * width + width - 1]).flat();
  if (sides.filter((p) => !clear[p]).length > sides.length * 0.02) return null;

  const wallAt = wallColours({ data, width, height }, clear, middle);
  const off = (p: number) => apart(data, p * 3, wallAt(p));

  // Closed gaps, such as between an arm and the body. In loose hair they can come out stronger than the wall itself, so
  // its tint alone is enough there. Nothing else has that tint, or `pickWall` would have picked another.
  const isWall = (p: number, room: number) =>
    off(p) < room || (wall.share(data, p * 3) > 0.7 && wall.isHue(data, p * 3, 0.95) && brightness(data, p * 3) > 0.6 * wall.brightness);
  const seen = Uint8Array.from(clear);
  const patch = (first: number, belongs: (p: number) => boolean) => {
    let n = 0;
    queue[n++] = first;
    seen[first] = 1;
    for (let start = 0; start < n; start++) {
      for (const p of around(queue[start])) {
        if (seen[p] || !belongs(p)) continue;
        seen[p] = 1;
        queue[n++] = p;
      }
    }
    return n;
  };
  for (let p = 0; p < size; p++) {
    if (seen[p] || !isWall(p, 16)) continue;
    const n = patch(p, (q) => isWall(q, 18));
    if (n > size * 0.00001) for (let i = 0; i < n; i++) clear[queue[i]] = 1;
  }

  // Bits that belong to nobody.
  seen.set(clear);
  const bits: Int32Array[] = [];
  for (let p = 0; p < size; p++) if (!seen[p]) bits.push(queue.slice(0, patch(p, () => true)));
  const biggest = Math.max(0, ...bits.map((bit) => bit.length));
  for (const bit of bits) if (bit.length < biggest * 0.03) for (const p of bit) clear[p] = 1;

  return soften({ data, width, height }, clear, wallAt, wall, around);
}

/** Works out how much backdrop shows through along the outline, and takes it out of the colour that's left. */
function soften(
  { data, width, height }: Pixels,
  clear: Uint8Array,
  wallAt: (p: number) => Colour,
  wall: ReturnType<typeof tintOf>,
  around: (p: number) => Iterable<number>,
) {
  const size = width * height;
  const FAR = 255;
  const away = new Uint8Array(size).fill(FAR);
  const queue = new Int32Array(size);
  let end = 0;
  for (let p = 0; p < size; p++) {
    if (!clear[p]) continue;
    away[p] = 0;
    queue[end++] = p;
  }
  for (let start = 0; start < end; start++) {
    const next = away[queue[start]] + 1;
    if (next > REACH) break;
    for (const p of around(queue[start])) {
      if (away[p] !== FAR) continue;
      away[p] = next;
      queue[end++] = p;
    }
  }

  // How tinted the cloth or hair is by itself, carried out from just inside. A turquoise dress keeps its colour.
  const own = new Float32Array(size).fill(-1);
  end = 0;
  for (let p = 0; p < size; p++) {
    if (away[p] !== FAR) continue;
    own[p] = Math.max(0, wall.amount(data, p * 3));
    for (const q of around(p)) {
      if (away[q] === FAR) continue;
      queue[end++] = p;
      break;
    }
  }
  for (let start = 0; start < end; start++) {
    for (const p of around(queue[start])) {
      if (clear[p] || own[p] >= 0) continue;
      own[p] = own[queue[start]];
      queue[end++] = p;
    }
  }

  const out = new Uint8Array(size * 4);
  for (let p = 0; p < size; p++) {
    if (clear[p]) continue;
    const i = p * 3;
    const o = p * 4;
    if (away[p] === FAR) {
      out.set([data[i], data[i + 1], data[i + 2], 255], o);
      continue;
    }
    const behind = wallAt(p);
    // Never more than the pixel could hold, nor than its tint says, beyond what the cloth has itself.
    const tint = wall.amount(data, i);
    const most = Math.min(1, data[i] / behind[0], data[i + 1] / behind[1], data[i + 2] / behind[2]);
    const guess = Math.min(most, Math.max(0, tint - Math.max(0, own[p])) / Math.max(1, wall.amount(Uint8Array.from(behind), 0) - Math.max(0, own[p])));
    const isEdge = away[p] <= 2;
    const leans = isEdge || wall.isHue(data, i, 0.8);
    let through = isEdge || (leans && guess > 0.25) ? guess : 0;
    if (away[p] === 1) through = Math.max(through, 1 - Math.min(1, apart(data, i, behind) / 60));
    const solid = 1 - through;
    if (solid < 0.12) continue;
    // The outermost pixels always carry some light from the wall, and show up as a line around the person. Let them fade.
    const fade = FADE[away[p]] ?? 1;
    const cloth = [0, 1, 2].map((c) => (data[i + c] - behind[c] * through) / solid);
    const caught = cloth[0] * wall.way[0] + cloth[1] * wall.way[1] + cloth[2] * wall.way[2] - Math.max(0, own[p]) - 4;
    for (let c = 0; c < 3; c++) {
      const value = leans && caught > 0 ? cloth[c] - caught * wall.way[c] : cloth[c];
      out[o + c] = Math.min(255, Math.max(0, Math.round(value)));
    }
    out[o + 3] = Math.round(solid * fade * 255);
  }
  return out;
}

/** The backdrop's colour at any point, even behind the person: averaged in blocks, and carried inwards. */
function wallColours({ data, width, height }: Pixels, clear: Uint8Array, middle: Colour) {
  const across = Math.ceil(width / BLOCK);
  const down = Math.ceil(height / BLOCK);
  const blockOf = (p: number) => Math.floor(Math.floor(p / width) / BLOCK) * across + Math.floor((p % width) / BLOCK);
  const sums = Array.from({ length: across * down }, () => [0, 0, 0, 0]);
  for (let p = 0; p < clear.length; p++) {
    if (!clear[p]) continue;
    const sum = sums[blockOf(p)];
    for (let c = 0; c < 3; c++) sum[c] += data[p * 3 + c];
    sum[3]++;
  }
  const blocks = sums.map((s) => (s[3] > BLOCK ? ([s[0] / s[3], s[1] / s[3], s[2] / s[3]] as Colour) : null));
  for (;;) {
    const found: [number, Colour][] = [];
    for (let b = 0; b < blocks.length; b++) {
      if (blocks[b]) continue;
      const x = b % across;
      const near = [x ? b - 1 : -1, x < across - 1 ? b + 1 : -1, b - across, b + across].flatMap((n) => blocks[n] ?? []);
      if (!near.length) continue;
      const mean = [0, 1, 2].map((c) => near.filter((_, i) => i % 3 === c).reduce((sum, v) => sum + v, 0) / (near.length / 3));
      found.push([b, mean as Colour]);
    }
    if (!found.length) break;
    for (const [b, colour] of found) blocks[b] = colour;
  }
  return (p: number) => blocks[blockOf(p)] ?? middle;
}

function* rim(width: number, height: number) {
  for (let x = 0; x < width; x += 2) yield* [3 * width + x, (height - 4) * width + x];
  for (let y = 0; y < height; y += 2) yield* [y * width + 3, y * width + width - 4];
}

function commonest({ data, width, height }: Pixels) {
  const edge = [...rim(width, height)];
  return [0, 1, 2].map((c) => edge.map((p) => data[p * 3 + c]).sort((a, z) => a - z)[edge.length >> 1]) as Colour;
}
