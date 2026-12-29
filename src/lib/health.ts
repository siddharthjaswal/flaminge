import "server-only";
import { constants } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { db } from "./db/index.ts";
import { env } from "./env.ts";

/** Checks the two things the app can't work without: the database and a writable photo folder. */
export async function isHealthy() {
  try {
    await db().execute(sql`select 1 from "user" limit 1`);
    await mkdir(/* turbopackIgnore: true */ env.photoDir, { recursive: true, mode: 0o700 });
    await access(/* turbopackIgnore: true */ env.photoDir, constants.W_OK);
    return true;
  } catch (error) {
    console.error("Health check failed:", error);
    return false;
  }
}
