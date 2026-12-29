export type Box = { left: number; top: number; width: number; height: number };

/** A line counts as empty when at most this many of its pixels are solid. Ignores stray specks. */
const SPECKS = 2;

/**
 * Finds where to cut a two-by-two sheet into its four pieces, given how solid each pixel is. The cuts go
 * through empty lines near the middle, since pieces rarely sit exactly in their quarter. Null when there's
 * no clean way through: cutting anyway would slice a sleeve off.
 */
export function quarters(alpha: Uint8Array, width: number, height: number, solid = 96): Box[] | null {
  const across = middleGap(height, (y) => count(width, (x) => alpha[y * width + x] >= solid));
  if (across === null) return null;
  const boxes: Box[] = [];
  for (const [top, bottom] of [
    [0, across],
    [across, height],
  ]) {
    const down = middleGap(width, (x) => count(bottom - top, (y) => alpha[(top + y) * width + x] >= solid));
    if (down === null) return null;
    boxes.push(
      { left: 0, top, width: down, height: bottom - top },
      { left: down, top, width: width - down, height: bottom - top },
    );
  }
  return boxes;
}

function count(length: number, test: (i: number) => boolean) {
  let n = 0;
  for (let i = 0; i < length; i++) if (test(i)) n++;
  return n;
}

/** The empty line closest to the middle, looking no further than a tenth of the way either side. */
function middleGap(length: number, solidAt: (i: number) => number) {
  const middle = Math.round(length / 2);
  for (let off = 0; off <= length / 10; off++) {
    for (const i of [middle + off, middle - off]) if (solidAt(i) <= SPECKS) return i;
  }
  return null;
}
