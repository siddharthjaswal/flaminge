import type { Category } from "../categories";

export type TryOnRequest = {
  /** JPEG of the person, full body. */
  person: Buffer;
  garments: { image: Buffer; category: Category; name: string }[];
};

export interface TryOnProvider {
  /** Stored with each render, and part of its cache key. Change it when the output would change. */
  id: string;
  tryOn(request: TryOnRequest): Promise<Buffer>;
}
