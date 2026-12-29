const LIST = new Intl.ListFormat("en-GB");
type Worn = { name: string; category?: string };

/** "Kurta, jeans and sneakers". Accessories are left out, or the names get as long as the shopping list. */
export function lookName(pieces: Worn[]) {
  const clothes = pieces.filter((p) => p.category !== "accessory");
  return LIST.format((clothes.length ? clothes : pieces).map((g) => g.name)) || "Your look";
}
