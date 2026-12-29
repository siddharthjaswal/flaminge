const LIST = new Intl.ListFormat("en-GB");

/** "Kurta, jeans and sneakers". */
export const lookName = (garments: { name: string }[]) => LIST.format(garments.map((g) => g.name)) || "Your look";
