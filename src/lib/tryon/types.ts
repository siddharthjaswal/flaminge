import type { Kind } from "../clothing-types";

export type TryOnRequest = {
  /** JPEG of the person, full body. */
  person: Buffer;
  garments: (Kind & { image: Buffer; name: string; /** What to call it, when its kind doesn't say enough. */ words?: string })[];
  /** How they should stand, or null for the way they stand in the photo. */
  pose: string | null;
  /** Whether the person in the photo lets OpenAI have it. */
  openaiAllowed: boolean;
};

export interface TryOnProvider {
  /** Stored with each render, and part of its cache key. Change it when old looks should be made again. */
  id: string;
  /** Any image format. A see-through background lets people choose what goes behind them. */
  tryOn(request: TryOnRequest): Promise<Buffer>;
}
