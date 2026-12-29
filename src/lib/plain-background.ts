/** Pixels as red, green, blue, one byte each. */
export type Pixels = { data: Uint8Array; width: number; height: number };

/** How far a border pixel may be from the usual border colour. Paper-plain, with room for JPEG noise and a soft falloff. */
const BORDER_SPREAD = 14;
/** Closer than this to the background is background. Beyond `CLOTH` is certainly not. In between is an edge. */
const BACKGROUND = 16;
const CLOTH = 60;

/**
 * Makes a plain backdrop see-through, the way shops photograph things. Null when the backdrop isn't plain,
 * or the piece runs off the edge of the photo. Costs nothing, but only suits photos that are already good.
 */
export function clearPlainBackground({ data, width, height }: Pixels): Uint8Array | null {
  const at = (x: number, y: number) => (y * width + x) * 3;
  const backdrop = borderColour({ data, width, height });
  if (!backdrop) return null;
  const [r, g, b] = backdrop;
  const distance = (i: number) => Math.hypot(data[i] - r, data[i + 1] - g, data[i + 2] - b);
  /** A soft shadow: the backdrop's own colour, only darker. */
  const isShade = (i: number) => {
    const light = (data[i] + data[i + 1] + data[i + 2]) / (r + g + b);
    if (light > 1.02 || light < 0.75) return false;
    return Math.max(Math.abs(data[i] - r * light), Math.abs(data[i + 1] - g * light), Math.abs(data[i + 2] - b * light)) < 5;
  };
  /** Shadows fade gently. Cloth starts suddenly, and has a weave. */
  const isSmooth = (x: number, y: number) => {
    const here = data[at(x, y) + 1];
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (Math.abs(data[at(nx, ny) + 1] - here) > 5) return false;
    }
    return true;
  };

  // Spreads in from the edges, so white buttons on a white backdrop stay.
  const clear = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let end = 0;
  const visit = (x: number, y: number) => {
    const p = y * width + x;
    if (clear[p]) return;
    if (distance(p * 3) > BACKGROUND && !(isShade(p * 3) && isSmooth(x, y))) return;
    clear[p] = 1;
    queue[end++] = p;
  };
  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    visit(0, y);
    visit(width - 1, y);
  }
  for (let start = 0; start < end; start++) {
    const p = queue[start];
    const x = p % width;
    const y = (p - x) / width;
    if (x) visit(x - 1, y);
    if (x < width - 1) visit(x + 1, y);
    if (y) visit(x, y - 1);
    if (y < height - 1) visit(x, y + 1);
  }

  dropSpecks(clear, width, height);

  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (clear[p]) continue;
      const i = p * 3;
      // Along the outline a pixel is part cloth, part backdrop. Work out how much, and take the backdrop out of it.
      const share = nearClear(clear, x, y, width, height) ? Math.min(1, Math.max(0.05, distance(i) / CLOTH)) : 1;
      for (let c = 0; c < 3; c++) {
        out[p * 4 + c] = Math.min(255, Math.max(0, Math.round((data[i + c] - backdrop[c] * (1 - share)) / share)));
      }
      out[p * 4 + 3] = Math.round(share * 255);
    }
  }
  return out;
}

/** Clears bits left behind by a shadow. Both shoes of a pair are big enough to stay, and so is an earring. */
function dropSpecks(clear: Uint8Array, width: number, height: number) {
  const seen = new Uint8Array(clear);
  const queue = new Int32Array(width * height);
  const pieces: Int32Array[] = [];
  for (let first = 0; first < seen.length; first++) {
    if (seen[first]) continue;
    let end = 0;
    queue[end++] = first;
    seen[first] = 1;
    for (let start = 0; start < end; start++) {
      const p = queue[start];
      const x = p % width;
      for (const [near, there] of [[p - 1, x > 0], [p + 1, x < width - 1], [p - width, p >= width], [p + width, p < seen.length - width]] as const) {
        if (!there || seen[near]) continue;
        seen[near] = 1;
        queue[end++] = near;
      }
    }
    pieces.push(queue.slice(0, end));
  }
  const biggest = Math.max(0, ...pieces.map((piece) => piece.length));
  for (const piece of pieces) if (piece.length < biggest * 0.05) for (const p of piece) clear[p] = 1;
}

function nearClear(clear: Uint8Array, x: number, y: number, width: number, height: number) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && clear[ny * width + nx]) return true;
    }
  }
  return false;
}

/** The colour all the way round, or null when it isn't one colour. */
function borderColour({ data, width, height }: Pixels): [number, number, number] | null {
  const edge: number[] = [];
  const inset = Math.max(1, Math.round(Math.min(width, height) * 0.01));
  for (let x = 0; x < width; x += 2) edge.push((inset * width + x) * 3, ((height - 1 - inset) * width + x) * 3);
  for (let y = 0; y < height; y += 2) edge.push((y * width + inset) * 3, (y * width + width - 1 - inset) * 3);
  const middle = [0, 1, 2].map((c) => {
    const values = edge.map((i) => data[i + c]).sort((a, z) => a - z);
    return values[values.length >> 1];
  }) as [number, number, number];
  const odd = edge.filter((i) => Math.hypot(data[i] - middle[0], data[i + 1] - middle[1], data[i + 2] - middle[2]) > BORDER_SPREAD);
  return odd.length / edge.length < 0.01 ? middle : null;
}
