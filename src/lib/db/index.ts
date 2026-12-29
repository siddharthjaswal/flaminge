import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../env.ts";
import * as schema from "./schema.ts";

const connect = () => drizzle(new Pool({ connectionString: env.databaseUrl, max: 10 }), { schema });
type Database = ReturnType<typeof connect>;

// Kept on globalThis so reloading code in development doesn't open a new pool each time.
const shared = globalThis as { flamingleDb?: Database };

/** The whole database. App code goes through `closetOf` or `auth` instead, which only see one person's data. */
export function db(): Database {
  return (shared.flamingleDb ??= connect());
}
