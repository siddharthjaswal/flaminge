import { TYPES } from "./clothing-types.ts";

const SMALL = new Set(["and", "with", "of", "in", "on", "the", "for", "a", "an", "or", "to"]);
const squash = (text: string) => text.replace(/\s+/g, " ").trim();
const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** Words that are never an abbreviation, however loudly a shop writes them. */
const PLAIN = new Set([...TYPES.flatMap((t) => t.label.toLowerCase().split(/[\s-]/)), "tee", "tees", "red", "tan"]);

function capital(word: string, shouting: boolean) {
  const lower = word.toLowerCase();
  const loud = word.length > 1 && word === word.toUpperCase() && word !== lower;
  // "NYC" and "H&M" mean it. "NAVY" doesn't, and nor does anything when the whole name is in capitals.
  if (loud && !shouting && word.length <= 3 && !PLAIN.has(lower)) return word;
  // "McQueen" and "iPhone" were written that way on purpose.
  if (!loud && /\p{Ll}\p{Lu}/u.test(word)) return word;
  return lower.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (_, before: string, first: string) => before + first.toUpperCase());
}

/** "OVERSIZED TEE" and "oversized tee" both become "Oversized Tee". */
export function titleCase(text: string) {
  const clean = squash(text);
  const shouting = clean === clean.toUpperCase();
  return clean
    .split(" ")
    .map((word, i) =>
      i && SMALL.has(word.toLowerCase())
        ? word.toLowerCase()
        : word
            .split(/([-/])/)
            .map((part) => capital(part, shouting))
            .join(""),
    )
    .join(" ");
}

/** Short names in capitals are usually how the brand writes them: H&M, ASOS. */
export function tidyBrand(brand: string) {
  const clean = squash(brand);
  return clean.length <= 4 && clean === clean.toUpperCase() ? clean : titleCase(clean);
}

/**
 * Web shops give their brand as "Theminimalcloset". The AI can tell where the spaces go, but it only gets
 * to change spacing and capitals: if any letter differs, it's a different brand and the shop is right.
 */
export function respell(brand: string, suggestion: string | null) {
  return suggestion && letters(suggestion) === letters(brand) ? squash(suggestion) : tidyBrand(brand);
}

const SIZE_WORDS: Record<string, string> = {
  extrasmall: "XS",
  xsmall: "XS",
  small: "S",
  sm: "S",
  medium: "M",
  med: "M",
  large: "L",
  lg: "L",
  extralarge: "XL",
  xlarge: "XL",
  xxlarge: "XXL",
  "2xl": "XXL",
  "2xlarge": "XXL",
  xxxl: "3XL",
  xxxlarge: "3XL",
  "3xlarge": "3XL",
  onesize: "One Size",
  freesize: "One Size",
  os: "One Size",
  fs: "One Size",
};

/** "size medium", "Med" and "m" are all M. Anything it doesn't know is left as it was typed. */
export function tidySize(size: string) {
  const clean = squash(size).replace(/^size[:\s]+(?=\S)/i, "");
  const known = SIZE_WORDS[clean.toLowerCase().replace(/[\s.-]/g, "")];
  if (known) return known;
  const system = /^(uk|us|eu|in)[\s-]*(\d+(?:\.5)?)$/i.exec(clean);
  if (system) return `${system[1].toUpperCase()} ${system[2]}`;
  return clean.length <= 4 ? clean.toUpperCase().replace(/["”]$/, "") : clean;
}

/** True when a name says only what kind of thing it is, like "T-Shirt" or "Collar Shirt", so any two look alike. */
export function saysLittle(name: string) {
  const words = name.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const empty = new Set([...PLAIN, "collar", "collared", "casual", "regular", "fit", "slim", "basic", "classic", "mens", "men", "womens", "women", "s"]);
  return words.every((word) => empty.has(word));
}
