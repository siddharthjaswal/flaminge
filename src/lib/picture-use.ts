import { sql } from "drizzle-orm";
import { pictureUse } from "./db/schema.ts";

/** Someone's AI pictures so far: `used` out of their free ones, then out of those they bought. */
export type Pictures = { used: number; bought: number; boughtUsed: number };

/** Gives pictures back, the bought ones first, since those never run out. */
export const givenBack = (n: number) => ({
  boughtUsed: sql`${pictureUse.boughtUsed} - least(${n}::int, ${pictureUse.boughtUsed})`,
  n: sql`greatest(${pictureUse.n} - (${n}::int - least(${n}::int, ${pictureUse.boughtUsed})), 0)`,
});
