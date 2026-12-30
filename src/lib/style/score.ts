import type { Occasion, Weather } from "../occasions.ts";
import { familyOf, harmony, isNeutral, isPatterned, swatchesFromWords, type Family, type Match, type Swatch } from "./colour.ts";
import { heart, pairKey, type Taste } from "./taste.ts";
import { traitsOf, type Kindish, type Traits } from "./traits.ts";

/** What the engine needs to know about a piece. */
export type StylePiece = Kindish & { id: string; colour: string | null; swatches: Swatch[] | null };
/** The same with everything worked out once, since each piece turns up in many outfits. */
export type Styled = { piece: StylePiece; traits: Traits; swatches: Swatch[]; family: Family | null; /** What its owner calls the colour, or the family when that is a mouthful. */ word: string; patterned: boolean };

export function style(piece: StylePiece): Styled {
  const swatches = piece.swatches?.length ? piece.swatches : swatchesFromWords(`${piece.colour ?? ""} ${piece.name}`);
  const patterned = isPatterned(swatches) || /\b(strip\w+|check\w*|plaid|floral|print\w*|polka|paisley|bandhani|ikat|block)\b/i.test(piece.name);
  const family = swatches[0] ? familyOf(swatches[0].hex) : null;
  // "Navy and white" is mostly navy.
  const called = piece.colour?.trim().toLowerCase().split(/\s+and\s+|[,/&]/)[0].trim();
  const word = called && called.length <= 14 && !/multi|print/.test(called) ? called : (family ?? "");
  return { piece, traits: traitsOf(piece), swatches, family, word, patterned };
}

/** How dressed up each occasion wants you, and how much it likes Indian wear. */
const OCCASION: Record<Occasion, { dressy: number; indian: number }> = {
  everyday: { dressy: 1.6, indian: 0 },
  work: { dressy: 3.1, indian: 0 },
  date: { dressy: 2.9, indian: 0 },
  party: { dressy: 3.2, indian: 0.02 },
  wedding: { dressy: 4.4, indian: 0.14 },
  festival: { dressy: 3.7, indian: 0.14 },
  travel: { dressy: 1.4, indian: -0.03 },
};
const WARMTH: Record<Weather, number> = { hot: 2.4, mild: 4, cold: 7.4 };

export type Context = {
  occasion: Occasion;
  weather: Weather;
  /** Days since each piece was last worn, for those worn lately. */
  wornDaysAgo?: Record<string, number>;
  /** Colours that belong to the day, like yellow at a haldi. */
  favour?: Family[];
  /** Colours someone else is already wearing. */
  avoid?: Family[];
  /** What this person has liked and turned down before. */
  taste?: Taste;
};
export type Scored = { score: number; /** A few words to know it by, from its colours. */ title: string; why: string };

const calledForIndian = (occasion: Occasion) => occasion === "wedding" || occasion === "festival";
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** How good an outfit is, with 1 about as good as it gets, and the best thing to say about it. */
export function scoreOutfit(outfit: Styled[], { occasion, weather, wornDaysAgo = {}, favour = [], avoid = [], taste }: Context): Scored {
  const clothes = outfit.filter((o) => o.piece.category !== "accessory");
  const colours = colourScore(outfit);

  // Dressy enough for where they're going, and all of it equally so.
  const main = clothes.filter((o) => o.piece.category !== "shoes" && o.piece.category !== "outerwear");
  const indian = main.some((o) => o.traits.indian);
  // Where Indian wear belongs, a simple kurta is as dressed up as a good suit.
  const lift = indian && calledForIndian(occasion) ? 0.8 : 0;
  const dressy = clothes.map((o) => o.traits.dressy + lift);
  const mean = dressy.reduce((sum, d) => sum + d, 0) / dressy.length;
  const spread = Math.max(...dressy) - Math.min(...dressy);
  const target = OCCASION[occasion];
  // Too casual for a wedding is worse than a little too smart for lunch.
  const off = mean - target.dressy;
  const suits = clamp(1 - Math.abs(off) / (off < 0 ? 1.9 : 2.4));
  const together = clamp(1 - Math.max(0, spread - 1.1) / 2.4);

  const warm = clothes.reduce((sum, o) => sum + o.traits.warm * (o.piece.category === "shoes" ? 0.5 : o.piece.category === "one_piece" ? 2 : 1), 0);
  const cosy = clamp(1 - Math.abs(warm - WARMTH[weather]) / (weather === "cold" ? 5 : 3.2));

  // A kurta over jeans is a classic. Running shoes under a sherwani are not.
  const mixes =
    (indian && clothes.some((o) => o.piece.category === "shoes" && !o.traits.indian && o.traits.dressy < 1.2) ? -0.12 : 0) +
    (indian && main.some((o) => ["shorts", "skirt", "cargo-trousers", "joggers"].includes(o.piece.type ?? "") || /\b(shorts|skirt|joggers|cargos?)\b/i.test(o.piece.name)) ? -0.14 : 0);
  const shoesAlone = !indian && clothes.some((o) => o.piece.category === "shoes" && o.traits.indian) ? -0.07 : 0;
  const patterns = clothes.filter((o) => o.patterned).length;
  const busy = patterns > 1 ? -0.13 * (patterns - 1) : 0;
  const shod = clothes.some((o) => o.piece.category === "shoes") ? 0.03 : 0;
  // A rest for what was worn yesterday, wearing off over a week.
  const recent = Math.max(0, ...outfit.map((o) => (o.piece.id in wornDaysAgo ? 1 - wornDaysAgo[o.piece.id] / 7 : 0)));

  // Left above 1 when everything is right, so the very best still comes out ahead of the merely good.
  const worn = main.flatMap((o) => o.family ?? []);
  const themed = worn.some((f) => favour.includes(f)) ? 0.14 : 0;
  // Neutrals are nobody's. Matching someone's emerald is another story.
  const taken = main.some((o) => o.family && !isNeutral(o.family) && avoid.includes(o.family)) ? -0.2 : 0;
  const [first, second] = taste ? heart(outfit.map((o) => ({ ...o, category: o.piece.category }))) : [];
  const learned =
    taste && first && second
      ? (taste.pairs.get(pairKey(first.piece.id, second.piece.id)) ?? 0) +
        (first.piece !== second.piece && first.family && second.family ? (taste.colours.get(pairKey(first.family, second.family)) ?? 0) : 0)
      : 0;
  const score = Math.max(
    0,
    0.36 * colours.score + 0.27 * suits + 0.17 * together + 0.2 * cosy + (indian ? target.indian : 0) + mixes + shoesAlone + busy + shod + themed + taken + learned - 0.18 * recent,
  );
  return { score, title: titleOf(colours), why: sentence(colours, outfit, { occasion, weather, suits, cosy }) };
}

type Colours = { score: number; best: Match | null; pair: [Styled, Styled] | null; accent: Family | null; neutral: boolean };

/** Top against bottom counts most. Shoes and layers have a say, and accessories a small one. */
function colourScore(outfit: Styled[]): Colours {
  const weight = (o: Styled) => ({ top: 1, bottom: 1, one_piece: 1.2, outerwear: 0.8, shoes: 0.45, accessory: 0.15 })[o.piece.category];
  let sum = 0;
  let total = 0;
  let worst = 1;
  let best: Match | null = null;
  let pair: [Styled, Styled] | null = null;
  let heaviest = 0;
  for (let i = 0; i < outfit.length; i++) {
    for (let j = i + 1; j < outfit.length; j++) {
      const [a, b] = [outfit[i], outfit[j]];
      if (!a.swatches[0] || !b.swatches[0]) continue;
      // Every colour of a print against every colour of the other piece, by how much there is of each.
      let score = 0;
      let shares = 0;
      for (const x of a.swatches) {
        for (const y of b.swatches) {
          score += harmony(x.hex, y.hex).score * x.share * y.share;
          shares += x.share * y.share;
        }
      }
      const w = weight(a) * weight(b);
      const mean = score / shares;
      sum += mean * w;
      total += w;
      if (w > 0.3) worst = Math.min(worst, mean);
      if (w > heaviest && a.family && b.family) {
        heaviest = w;
        best = harmony(a.swatches[0].hex, b.swatches[0].hex);
        pair = [a, b];
      }
    }
  }
  const bold = [...new Set(outfit.flatMap((o) => (o.family && !isNeutral(o.family) ? [o.family] : [])))];
  // One clash spoils it, however well the rest agrees. More than two bright colours is a lot.
  const score = total ? 0.65 * (sum / total) + 0.35 * worst - 0.08 * Math.max(0, bold.length - 2) : 0.7;
  return { score: clamp(score), best, pair, accent: bold.length === 1 ? bold[0] : null, neutral: !bold.length && total > 0 };
}

const PLACE: Record<Occasion, string> = {
  everyday: "An easy one for every day.", work: "Smart enough for work.", date: "Right for a night out.", party: "Ready for a party.",
  wedding: "Dressed up enough for a wedding.", festival: "Festive without trying too hard.", travel: "Comfortable to travel in.",
};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const titled = (words: string) => words.replace(/(^|[\s-])(\p{L})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());

function titleOf({ pair, accent }: Colours) {
  if (!pair) return "Worth a Try";
  const [a, b] = pair;
  if (a.word === b.word) return `All ${titled(a.word)}`;
  const [front, back] = accent && b.family === accent ? [b, a] : [a, b];
  return titled(front.word) + (accent && front.family === accent ? " on " : " and ") + titled(back.word);
}

/** One thing worth saying about this outfit in particular. Where it's for goes without saying, since they chose that. */
function sentence(c: Colours, outfit: Styled[], x: { occasion: Occasion; weather: Weather; suits: number; cosy: number }) {
  const main = outfit.filter((o) => o.piece.category !== "accessory" && o.piece.category !== "shoes");
  const loud = main.filter((o) => o.patterned);
  const layer = outfit.find((o) => o.piece.category === "outerwear");
  if (x.suits < 0.35) return "The closest your closet gets to this.";
  if (x.weather === "cold" && layer) return `The ${layer.piece.name} keeps the cold out.`;
  if (loud.length === 1 && main.length > 1) {
    const plain = main.find((o) => o !== loud[0])!;
    const what = /strip/i.test(loud[0].piece.name) ? "stripes do" : /check|plaid/i.test(loud[0].piece.name) ? "checks do" : "pattern does";
    return `The ${what} the talking, and plain ${plain.word || "cloth"} lets ${what.endsWith("do") ? "them" : "it"}.`;
  }
  if (!c.pair) return PLACE[x.occasion];
  const [a, b] = c.pair;
  if (c.neutral) return a.word === b.word ? `Head to toe in ${a.word}, which always looks meant.` : `${capital(a.word)} and ${b.word} never argue.`;
  const [front, back] = c.accent && b.family === c.accent ? [b, a] : [a, b];
  if (c.accent && front.family === c.accent && back.family && isNeutral(back.family)) return `${capital(back.word)} steps back and lets ${front.word} stand out.`;
  if (c.best?.why === "tonal") return `Two shades of ${a.family}, one deeper than the other.`;
  if (c.best?.why === "opposites") return `${capital(a.word)} and ${b.word} are opposites, and that's why it works.`;
  if (c.best?.why === "neighbours" && c.score > 0.6) return `${capital(a.word)} and ${b.word} are neighbours on the colour wheel.`;
  return PLACE[x.occasion];
}
