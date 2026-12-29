import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { env } from "./env.ts";

export type PhotoSize = "full" | "thumb";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const EXTENSION = { full: "jpg", thumb: "thumb.webp" };
export const PHOTO_TYPE = { full: "image/jpeg", thumb: "image/webp" };

/**
 * Photos live at <PHOTO_DIR>/<user id>/<photo id>. The user id always comes from the session, never from
 * a link, so there is no path that leads to someone else's photo. Only UUIDs are allowed in a path.
 */
function folder(userId: string) {
  if (!UUID.test(userId)) throw new Error("Bad user id");
  return join(/* turbopackIgnore: true */ env.photoDir, userId);
}

function file(userId: string, photoId: string, size: PhotoSize) {
  if (!UUID.test(photoId)) throw new Error("Bad photo id");
  return join(/* turbopackIgnore: true */ folder(userId), `${photoId}.${EXTENSION[size]}`);
}

export const photoUrl = (photoId: string, size: PhotoSize) => `/photos/${photoId}/${size}`;

export async function savePhoto(userId: string, jpeg: Buffer) {
  const photoId = randomUUID();
  const thumb = await sharp(jpeg)
    .resize(480, 720, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  await mkdir(/* turbopackIgnore: true */ folder(userId), { recursive: true, mode: 0o700 });
  await Promise.all([
    writeFile(/* turbopackIgnore: true */ file(userId, photoId, "full"), jpeg, { mode: 0o600 }),
    writeFile(/* turbopackIgnore: true */ file(userId, photoId, "thumb"), thumb, { mode: 0o600 }),
  ]);
  return photoId;
}

/** Null when this person has no such photo. */
export async function readPhoto(userId: string, photoId: string, size: PhotoSize) {
  if (!UUID.test(photoId)) return null;
  try {
    return await readFile(/* turbopackIgnore: true */ file(userId, photoId, size));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deletePhoto(userId: string, photoId: string) {
  await Promise.all([
    rm(/* turbopackIgnore: true */ file(userId, photoId, "full"), { force: true }),
    rm(/* turbopackIgnore: true */ file(userId, photoId, "thumb"), { force: true }),
  ]);
}

export async function deleteAllPhotos(userId: string) {
  await rm(/* turbopackIgnore: true */ folder(userId), { recursive: true, force: true });
}
