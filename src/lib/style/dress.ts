import type { Category } from "../categories.ts";

/** Which pixels are cloth or person, from a small copy of the cut-out. */
export type Mask = { width: number; height: number; alpha: Uint8Array };
/** Where something goes, as fractions of the person's picture. May stick out past its edges. */
export type Spot = { left: number; top: number; width: number; height: number };
/** `from` is the part of the cloth's own picture to use, across, when it isn't all of it. */
export type Laid = Spot & { from?: { left: number; width: number } };
type Run = { from: number; to: number };

const SOLID = 110;
const span = (run: Run) => run.to - run.from + 1;
const middle = (run: Run) => (run.from + run.to) / 2;

function runs({ width, alpha }: Mask, y: number): Run[] {
  const found: Run[] = [];
  let from = -1;
  for (let x = 0; x <= width; x++) {
    const solid = x < width && alpha[y * width + x] > SOLID;
    if (solid && from < 0) from = x;
    if (!solid && from >= 0) {
      found.push({ from, to: x - 1 });
      from = -1;
    }
  }
  return found;
}

/** The run nearest a column. With the arms held away from the body, this one is the body. */
const nearest = (all: Run[], x: number) =>
  all.reduce<Run | null>((best, run) => {
    const off = (r: Run) => Math.max(r.from - x, x - r.to, 0);
    return !best || off(run) < off(best) || (off(run) === off(best) && span(run) > span(best)) ? run : best;
  }, null);

/** The part of the picture that isn't empty. */
function bounds(mask: Mask) {
  let [top, bottom, left, right] = [-1, -1, mask.width, -1];
  for (let y = 0; y < mask.height; y++) {
    const row = runs(mask, y);
    if (!row.length) continue;
    if (top < 0) top = y;
    bottom = y;
    left = Math.min(left, row[0].from);
    right = Math.max(right, row[row.length - 1].to);
  }
  return top < 0 ? null : { top, bottom, left, right };
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

export type Body = {
  /** Rows, and widths in columns, of the person's small picture. */
  neck: number;
  waist: number;
  feet: number;
  centre: number;
  /** Beside the hips, where a hand would hold a bag. */
  hand: number;
  shoulders: number;
  torso: number;
  /** The middle of each foot. */
  toes: [number, number];
  height: number;
};

/** Finds the neck, waist and feet of someone standing and facing the camera. Null when it's any other kind of picture. */
export function readBody(mask: Mask): Body | null {
  const box = bounds(mask);
  if (!box) return null;
  const height = box.bottom - box.top + 1;
  const width = box.right - box.left + 1;
  // Sitting, cropped at the knee or arms out: better to show nothing than something silly.
  if (height / width < 2.1 || height / width > 5.5) return null;
  const row = (part: number) => Math.min(mask.height - 1, Math.round(box.top + part * height));
  const head = nearest(runs(mask, row(0.06)), (box.left + box.right) / 2);
  if (!head) return null;
  const at = (part: number) => nearest(runs(mask, row(part)), middle(head));

  // Long hair hides the neck, so the shoulders are what counts: where the width stops growing fast.
  const widest = Math.max(...[0.2, 0.21, 0.22, 0.23, 0.24].map((p) => (at(p) ? span(at(p)!) : 0)));
  let neck = 0.17;
  for (let p = 0.12; p < 0.24; p += 0.004) {
    const run = at(p);
    if (run && span(run) >= widest * 0.8) {
      neck = p - 0.022;
      break;
    }
  }
  const torsos = [0.36, 0.38, 0.4, 0.42].flatMap((p) => at(p) ?? []);
  const feet = runs(mask, row(0.965));
  if (!torsos.length || !feet.length) return null;
  return {
    neck: row(neck),
    waist: row(0.4),
    feet: box.bottom,
    centre: median(torsos.map(middle)),
    hand: Math.max(...runs(mask, row(0.5)).map((r) => r.to), 0),
    shoulders: widest,
    // With the arms against the body it all reads as one, so it can't be more than this share of the shoulders.
    torso: Math.min(median(torsos.map(span)), widest * 0.72),
    toes: feet.length > 1 ? [middle(feet[0]), middle(feet[feet.length - 1])] : [feet[0].from + span(feet[0]) * 0.27, feet[0].from + span(feet[0]) * 0.73],
    height,
  };
}

type Cloth = { mask: Mask; category: Category; type: string | null; /** Worn below a jacket, so nothing sticks out. */ under?: boolean };
const SHORT_LEGS = /shorts|skirt|capri|skort|dhoti/;

/** The accessories that sit somewhere easy to find. Sizes and heights are shares of how tall the person is. */
const WORN_AT: Record<string, { on: "neck" | "hand"; top: number; size: number }> = {
  necklace: { on: "neck", top: 0.012, size: 0.085 },
  tie: { on: "neck", top: 0.02, size: 0.04 },
  "bow-tie": { on: "neck", top: 0.014, size: 0.06 },
  handbag: { on: "hand", top: 0.47, size: 0.17 },
  "tote-bag": { on: "hand", top: 0.45, size: 0.2 },
  clutch: { on: "hand", top: 0.5, size: 0.13 },
};

/** Lays one piece over the person. Nothing for a watch, which is too small, or for
 * glasses, which are photographed at an angle and look silly on a face. */
export function place(body: Body, person: Mask, { mask, category, type, under }: Cloth): Laid[] {
  const box = bounds(mask);
  if (!box || DRAPED.includes(type ?? "")) return [];
  const [tall, wide] = [box.bottom - box.top + 1, box.right - box.left + 1];
  const centre = (box.left + box.right) / 2;
  const across = (part: number) => {
    const run = nearest(runs(mask, Math.round(box.top + part * (tall - 1))), centre);
    return run ? span(run) : wide;
  };
  /** From scales, and where the cloth's top middle goes, to fractions of the picture. */
  const spot = (x: number, y: number, top: number): Spot => ({
    left: (body.centre - centre * x) / person.width,
    top: (top - box.top * y) / person.height,
    width: (mask.width * x) / person.width,
    height: (mask.height * y) / person.height,
  });

  if (category === "accessory") {
    const worn = WORN_AT[type ?? ""];
    if (!worn) return [];
    const x = (body.height * worn.size) / wide;
    const at = { neck: body.centre, hand: body.hand - wide * x * 0.2 }[worn.on];
    const top = body.feet - body.height * (1 - worn.top);
    return [{ ...spot(x, x, worn.on === "neck" ? body.neck + body.height * worn.top : top), left: (at - centre * x) / person.width }];
  }
  if (category === "shoes") {
    // One for each foot, however far apart they stand. Photographed from above, but worn they're seen from the front.
    const each = body.height * 0.078;
    const x = each / (wide / 2);
    const y = x * 0.72;
    return [0, 1].map((i) => ({
      left: (body.toes[i] - each / 2) / person.width,
      top: (body.feet - tall * y * 0.93 - box.top * y) / person.height,
      width: each / person.width,
      height: (mask.height * y) / person.height,
      from: { left: (box.left + (wide / 2) * i) / mask.width, width: wide / 2 / mask.width },
    }));
  }
  if (category === "bottom") {
    const x = (body.torso * 1.06) / median([0.03, 0.05, 0.07].map(across));
    const top = body.waist - body.height * 0.012;
    // Trousers reach the ankles whatever the photo's proportions. Skirts and shorts keep theirs.
    const y = type && SHORT_LEGS.test(type) ? x : Math.min(x * 1.35, Math.max(x * 0.8, (body.feet - body.height * 0.035 - top) / tall));
    return [spot(x, y, top)];
  }
  const outer = category === "outerwear";
  const edge = (part: number) => {
    const row = runs(mask, Math.round(box.top + part * (tall - 1)));
    return row.length ? row[row.length - 1].to - row[0].from + 1 : wide;
  };
  // Sleeves start at the shoulders, so that's where it has to fit. Without sleeves, the trunk says more.
  const byShoulder = (body.shoulders * (outer ? 1.12 : 1.02)) / median([0.13, 0.16, 0.19].map(edge));
  // An open jacket has nothing in the middle to measure.
  const fitted = outer ? byShoulder : Math.min(byShoulder, (body.torso * 1.2) / median([0.55, 0.62, 0.7].map(across)));
  const x = under ? fitted * 0.78 : fitted;
  return [spot(x, x, body.neck - body.height * (outer ? 0.01 : under ? -0.02 : 0.004))];
}

/**
 * The parts of the person to leave out, so their own trousers or skirt don't show around the new ones. Beside the
 * hips only the middle goes, since that's where the hands are. `hem` is where the new clothes end, as a share of the
 * picture: below a skirt, their own legs stay.
 */
export function hidden(body: Body, person: Mask, worn: { category: Category; type: string | null }[], hem: number): Spot[] {
  const long = worn.find((g) => g.category === "bottom" || g.category === "one_piece");
  if (!long) return [];
  const trousers = long.category === "bottom" && !(long.type && SHORT_LEGS.test(long.type));
  const y = (part: number) => (body.feet - body.height * (1 - part)) / person.height;
  const width = body.torso * 1.02;
  const hands = y(0.635);
  const end = trousers ? y(0.94) : Math.min(hem - 0.01, y(0.94));
  return [
    { left: (body.centre - width / 2) / person.width, top: y(0.42), width: width / person.width, height: hands - y(0.42) },
    { left: 0, top: hands, width: 1, height: Math.max(0, end - hands) },
  ];
}

/**
 * Rubs out their own collar and shoulder seams, which would show above the new ones. Goes by the colour of what they
 * have on, so hair and skin stay. Changes `pixels`, the person's whole picture as RGBA.
 */
export function rubOutCollar(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number, body: Body, person: Mask) {
  const [x, y] = [width / person.width, height / person.height];
  const at = (px: number, py: number) => (Math.round(py) * width + Math.round(px)) * 4;
  const chest = [0.24, 0.27, 0.3].flatMap((part) =>
    [-0.55, -0.25, 0.25, 0.55].map((side) => at((body.centre + (side * body.torso) / 2) * x, (body.feet - body.height * (1 - part)) * y)),
  );
  const own = [0, 1, 2].map((c) => median(chest.map((i) => pixels[i + c])));
  const brightness = own[0] + own[1] + own[2] + 1;
  const from = Math.round((body.neck - body.height * 0.02) * y);
  const to = Math.min(height, Math.round((body.neck + body.height * 0.075) * y));
  const cloth = new Set<number>();
  const empty = (i: number) => pixels[i + 3] < 40;
  for (let row = from; row < to; row++)
    for (let column = 0; column < width; column++) {
      const i = at(column, row);
      if (empty(i)) continue;
      // A beard can match a black T-shirt, so leave the neck alone.
      if (row < (body.neck + body.height * 0.016) * y && Math.abs(column - body.centre * x) < body.height * 0.052 * y) continue;
      // Folds are darker, not another colour, so compare the mix and allow for the light.
      const sum = pixels[i] + pixels[i + 1] + pixels[i + 2] + 1;
      const light = sum / brightness;
      const off = Math.max(...own.map((c, k) => Math.abs(pixels[i + k] - c * light)));
      if (off < 18 && light > 0.4 && (light < 1.6 || sum - brightness < 110)) cloth.add(i);
    }
  // Its outline is a blend with whatever was behind, so that goes too: anything between the cloth and thin air.
  const reach = Math.max(2, Math.round(height / 260));
  const outline: number[] = [];
  for (let row = Math.max(reach, from - reach); row < to; row++)
    for (let column = reach; column < width - reach; column++) {
      const i = at(column, row);
      if (empty(i) || cloth.has(i)) continue;
      let [byCloth, byAir] = [false, false];
      for (let step = 1; step <= reach; step++)
        for (const n of [i - step * 4, i + step * 4, i - step * width * 4, i + step * width * 4]) {
          if (cloth.has(n)) byCloth = true;
          else if (n >= 0 && n < pixels.length && empty(n)) byAir = true;
        }
      if (byCloth && byAir) outline.push(i);
    }
  for (const i of [...cloth, ...outline]) pixels[i + 3] = 0;
}

/** Kept folded, and only a shape once it's draped on someone. Laying the folded cloth over a person looks absurd. */
const DRAPED = ["saree", "dupatta", "shawl", "scarf"];
/** Whether a quick preview says anything true about these clothes. A saree is the outfit, so without it there's none. */
export const canLay = (worn: { category: Category; type: string | null }[]) => !worn.some((g) => g.category !== "accessory" && g.category !== "outerwear" && DRAPED.includes(g.type ?? ""));

/** What goes on first, so a jacket ends up over the shirt. */
export const LAYERS: Category[] = ["shoes", "bottom", "top", "one_piece", "outerwear", "accessory"];
