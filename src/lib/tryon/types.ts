import type { Kind } from "../clothing-types";

export type TryOnRequest = {
  /** JPEG of the person, full body. */
  person: Buffer;
  garments: (Kind & { image: Buffer; name: string })[];
};

export interface TryOnProvider {
  /** Stored with each render, and part of its cache key. Change it when the output would change. */
  id: string;
  /** Any image format. A see-through background lets people choose what goes behind them. */
  tryOn(request: TryOnRequest): Promise<Buffer>;
}
