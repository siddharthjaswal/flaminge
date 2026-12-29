import type { Category } from "../categories.ts";

/** Which pixels are cloth or person, from a small copy of the cut-out. */
export type Mask = { width: number; height: number; alpha: Uint8Array };
/** Where something goes, as fractions of the person's picture. May stick out past its edges. */
export type Spot = { left: number; top: number; width: number; height: number };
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
  shoulders: number;
  torso: number;
  stance: number;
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
    shoulders: widest,
    // With the arms against the body it all reads as one, so it can't be more than this share of the shoulders.
    torso: Math.min(median(torsos.map(span)), widest * 0.72),
    stance: feet[feet.length - 1].to - feet[0].from + 1,
    height,
  };
}

type Cloth = { mask: Mask; category: Category; type: string | null; /** Worn below a jacket, so nothing sticks out. */ under?: boolean };
const SHORT_LEGS = /shorts|skirt|capri|skort|dhoti/;

/** Lays one piece over the person. Null for things too small to guess at, like a watch. */
export function place(body: Body, person: Mask, { mask, category, type, under }: Cloth): Spot | null {
  const box = bounds(mask);
  if (!box || category === "accessory") return null;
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

  if (category === "shoes") {
    // Shoes are photographed from above, and worn they're seen from the front.
    const x = (body.stance * 1.04) / wide;
    const y = x * 0.72;
    return spot(x, y, body.feet - tall * y * 0.93);
  }
  if (category === "bottom") {
    const x = (body.torso * 1.06) / median([0.03, 0.05, 0.07].map(across));
    const top = body.waist - body.height * 0.012;
    // Trousers reach the ankles whatever the photo's proportions. Skirts and shorts keep theirs.
    const y = type && SHORT_LEGS.test(type) ? x : Math.min(x * 1.35, Math.max(x * 0.8, (body.feet - body.height * 0.035 - top) / tall));
    return spot(x, y, top);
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
  const x = under ? fitted * 0.9 : fitted;
  return spot(x, x, body.neck - body.height * (outer ? 0.02 : under ? -0.004 : 0.014));
}

/**
 * The part of the person to leave out, so their own trousers don't show between the legs of the new ones. Only the
 * middle, since the hands are beside it.
 */
export function hidden(body: Body, person: Mask, worn: { category: Category; type: string | null }[]): Spot | null {
  const trousers = worn.find((g) => g.category === "bottom" && !(g.type && SHORT_LEGS.test(g.type)));
  if (!trousers) return null;
  const width = body.torso * 1.02;
  return {
    left: (body.centre - width / 2) / person.width,
    top: (body.waist + body.height * 0.02) / person.height,
    width: width / person.width,
    height: (body.height * 0.505) / person.height,
  };
}

/** What goes on first, so a jacket ends up over the shirt. */
export const LAYERS: Category[] = ["shoes", "bottom", "top", "one_piece", "outerwear"];
