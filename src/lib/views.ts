/** Extra pictures of a look. Each kind is one AI picture with four figures in it, named here in order. */
export const VIEWS = {
  turn: { label: "All round", names: ["Turned", "Side", "From behind", "Back"] },
  poses: { label: "Poses", names: ["Walking", "Hand on hip", "Hands in pockets", "Sitting"] },
  stickers: { label: "Stickers", names: ["Laughing", "Blowing a kiss", "Thumbs up", "Namaste"] },
} as const;

export type ViewKind = keyof typeof VIEWS;
export const VIEW_KINDS = Object.keys(VIEWS) as ViewKind[];
export const isViewKind = (value: unknown): value is ViewKind => VIEW_KINDS.some((kind) => kind === value);
