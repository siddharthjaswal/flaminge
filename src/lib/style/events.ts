import type { Occasion } from "../occasions.ts";
import { isNeutral, type Family } from "./colour.ts";
import { style, type StylePiece } from "./score.ts";

export type PartPlan = { name: string; occasion: Occasion };
/** Starting points. Every part can be renamed, dropped or added to. */
export const EVENT_KINDS: { id: string; label: string; name: string; parts: PartPlan[] }[] = [
  {
    id: "shaadi", label: "Indian wedding", name: "The wedding",
    parts: [
      { name: "Haldi", occasion: "festival" }, { name: "Mehendi", occasion: "festival" }, { name: "Sangeet", occasion: "party" },
      { name: "Wedding", occasion: "wedding" }, { name: "Reception", occasion: "wedding" },
    ],
  },
  {
    id: "wedding", label: "Wedding weekend", name: "The wedding",
    parts: [{ name: "Welcome Drinks", occasion: "date" }, { name: "Ceremony", occasion: "wedding" }, { name: "Brunch", occasion: "everyday" }],
  },
  { id: "hens", label: "Hen or stag", name: "The big weekend", parts: [{ name: "Friday Night", occasion: "party" }, { name: "Day Out", occasion: "travel" }, { name: "Dinner", occasion: "date" }] },
  { id: "birthday", label: "Birthday", name: "The birthday", parts: [{ name: "Party", occasion: "party" }] },
  { id: "trip", label: "Trip", name: "The trip", parts: [{ name: "Journey", occasion: "travel" }, { name: "Day Out", occasion: "everyday" }, { name: "Night Out", occasion: "date" }] },
];

/** What people traditionally wear, or don't. Matched on the part's name, so it works for ones typed in too. */
const CUSTOMS: { part: RegExp; favour: Family[]; tip: string }[] = [
  { part: /haldi/i, favour: ["yellow", "orange"], tip: "Yellow is the tradition, and turmeric stains. Wear something you can let go of." },
  { part: /mehe?ndi|mehandi/i, favour: ["green", "yellow", "pink"], tip: "Greens and brights suit it. Short or loose sleeves keep the henna safe." },
  { part: /sangeet|garba/i, favour: ["pink", "purple", "blue", "teal", "orange"], tip: "There will be dancing, so pick something that moves." },
  { part: /reception/i, favour: ["navy", "black", "purple", "teal"], tip: "The dressiest evening. Deep colours look good under the lights." },
  { part: /ceremony/i, favour: [], tip: "Leave white to whoever is getting married." },
  { part: /pheras?|vivah|nikah|wedding/i, favour: ["pink", "orange", "yellow", "teal", "purple"], tip: "Red is usually the bride's, so most guests go for another bright colour." },
];
export const customOf = (part: string) => CUSTOMS.find((c) => c.part.test(part)) ?? null;

export type Wearing = { id: string; name: string; pieces: StylePiece[] };

const mainColours = (pieces: StylePiece[]) =>
  new Set(pieces.filter((p) => ["top", "bottom", "one_piece", "outerwear"].includes(p.category)).flatMap((p) => style(p).family ?? []));

/** Bright colours the others have picked, so the suggestions can leave those to them. */
export const takenColours = (others: Wearing[]): Family[] => [
  ...new Set(others.flatMap((o) => [...mainColours(o.pieces)].filter((f) => !isNeutral(f)))),
];

/** Who else is in the same bright colour. Twinning on purpose is fine, so this only points it out. */
export function twins(mine: StylePiece[], others: Wearing[]): { name: string; colour: Family }[] {
  const own = mainColours(mine);
  return others.flatMap((o) => {
    const colour = [...mainColours(o.pieces)].find((f) => !isNeutral(f) && own.has(f));
    return colour ? [{ name: o.name, colour }] : [];
  });
}
