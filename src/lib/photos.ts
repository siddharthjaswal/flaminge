import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { env } from "./env.ts";
import { isUuid } from "./uuid.ts";

/** "cutout" replaces "full" for pictures with a see-through background. */
export type PhotoSize = "full" | "cutout" | "thumb";

const EXTENSION = { full: "jpg", cutout: "webp", thumb: "thumb.webp" };
export const PHOTO_TYPE = { full: "image/jpeg", cutout: "image/webp", thumb: "image/webp" };
export const isPhotoSize = (size: string): size is PhotoSize => size in EXTENSION;

/**
 * Photos live at <PHOTO_DIR>/<user id>/<photo id>. The user id always comes from the session, never from
 * a link, so there is no path that leads to someone else's photo. Only UUIDs are allowed in a path.
 */
function folder(userId: string) {
  if (!isUuid(userId)) throw new Error("Bad user id");
  return join(/* turbopackIgnore: true */ env.photoDir, userId);
}

function file(userId: string, photoId: string, size: PhotoSize) {
  if (!isUuid(photoId)) throw new Error("Bad photo id");
  return join(/* turbopackIgnore: true */ folder(userId), `${photoId}.${EXTENSION[size]}`);
}

export const photoUrl = (photoId: string, size: PhotoSize) => `/photos/${photoId}/${size}`;

async function save(userId: string, size: "full" | "cutout", picture: Buffer) {
  const photoId = randomUUID();
  const thumb = await sharp(picture)
    .resize(480, 720, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  await mkdir(/* turbopackIgnore: true */ folder(userId), { recursive: true, mode: 0o700 });
  await Promise.all([
    writeFile(/* turbopackIgnore: true */ file(userId, photoId, size), picture, { mode: 0o600 }),
    writeFile(/* turbopackIgnore: true */ file(userId, photoId, "thumb"), thumb, { mode: 0o600 }),
  ]);
  return photoId;
}

export const savePhoto = (userId: string, jpeg: Buffer) => save(userId, "full", jpeg);
export const saveCutout = (userId: string, webp: Buffer) => save(userId, "cutout", webp);

/** Null when this person has no such photo. */
export async function readPhoto(userId: string, photoId: string, size: PhotoSize) {
  if (!isUuid(photoId)) return null;
  try {
    return await readFile(/* turbopackIgnore: true */ file(userId, photoId, size));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deletePhoto(userId: string, photoId: string) {
  await Promise.all(
    (Object.keys(EXTENSION) as PhotoSize[]).map((size) =>
      rm(/* turbopackIgnore: true */ file(userId, photoId, size), { force: true }),
    ),
  );
  // Saving a late picture can bring back the folder of a deleted account. This only removes empty ones.
  await rmdir(/* turbopackIgnore: true */ folder(userId)).catch(() => {});
}

export async function deleteAllPhotos(userId: string) {
  await rm(/* turbopackIgnore: true */ folder(userId), { recursive: true, force: true });
}
