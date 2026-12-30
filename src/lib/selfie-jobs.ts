import "server-only";
import { randomUUID } from "node:crypto";

/** What came of one selfie. */
export type SelfieJob = { state: "working" } | { state: "done"; added: string[]; missed: string[] };

/**
 * Kept in memory on purpose: the selfie is only ever in the running server, never on its disk. If the
 * server restarts, the job is gone and the person is asked to try again.
 */
const store = globalThis as typeof globalThis & { selfieJobs?: Map<string, { userId: string; job: SelfieJob }> };
const jobs = (store.selfieJobs ??= new Map());
const KEEP_MS = 10 * 60 * 1000;

export function startJob(userId: string) {
  const id = randomUUID();
  jobs.set(id, { userId, job: { state: "working" } });
  setTimeout(() => jobs.delete(id), KEEP_MS).unref();
  return id;
}
export function finishJob(id: string, added: string[], missed: string[]) {
  const found = jobs.get(id);
  if (found) found.job = { state: "done", added, missed };
}
/** Whether clothes are still being taken from a photo of theirs. */
export const isTaking = (userId: string) => [...jobs.values()].some((found) => found.userId === userId && found.job.state === "working");

/** Null when it's someone else's, or gone. */
export function readJob(userId: string, id: string): SelfieJob | null {
  const found = jobs.get(id);
  return found?.userId === userId ? found.job : null;
}
