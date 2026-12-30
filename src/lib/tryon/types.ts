import type { Kind } from "../clothing-types";

export type TryOnRequest = {
  /** JPEG of the person, full body. */
  person: Buffer;
  garments: (Kind & { image: Buffer; name: string; /** What to call it, when its kind doesn't say enough. */ words?: string })[];
  /** How they should stand, or null for the way they stand in the photo. */
  pose: string | null;
};

export interface TryOnProvider {
  /** Stored with each render, and part of its cache key. Change it when the output would change. */
  id: string;
  /** Any image format. A see-through background lets people choose what goes behind them. */
  tryOn(request: TryOnRequest): Promise<Buffer>;
}
