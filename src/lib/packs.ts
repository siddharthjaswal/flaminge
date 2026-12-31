/** What people can buy, once, in rupees. Bought pictures never run out. The Terms page and the Packs page both read this. */
export const PACKS = [
  { id: "weekend", name: "Weekend", pictures: 10, rupees: 99, line: "A few new outfits before Saturday." },
  { id: "capsule", name: "Capsule", pictures: 30, rupees: 249, line: "Everything you own, worn a new way." },
  { id: "wedding", name: "Wedding Season", pictures: 75, rupees: 549, line: "From haldi to reception, and every change between." },
] as const;
export type Pack = (typeof PACKS)[number];
export type PackId = Pack["id"];
export const packOf = (id: unknown) => PACKS.find((pack) => pack.id === id);

export const REFUND_DAYS = 7;

const RUPEES = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export const inRupees = (rupees: number) => RUPEES.format(rupees);
