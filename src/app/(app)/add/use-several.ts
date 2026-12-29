"use client";

import { useEffect, useRef, useState } from "react";
import { addSeveral, describeSeveral } from "@/app/actions";
import type { Category } from "@/lib/categories";
import type { Details } from "@/lib/describe";
import { shrinkPhoto } from "@/lib/shrink-photo";

export const MOST = 12;
/** Pieces are read, checked and cut out in fours: that's how many fit in one AI picture. */
const AT_ONCE = 4;

export type Piece = {
  key: number;
  file: File;
  preview: string;
  name: string;
  category: Category | null;
  type: string | null;
  /** Null until they type one. */
  size: string | null;
  /** Read from the photo and saved along with it. They can be changed later from the closet. */
  found: Details | null;
  reading: boolean;
  error: string | null;
};

const fours = <T,>(list: T[]) =>
  Array.from({ length: Math.ceil(list.length / AT_ONCE) }, (_, i) => list.slice(i * AT_ONCE, (i + 1) * AT_ONCE));

/** Many photos picked at once: reads what each one is, and saves the lot. */
export function useSeveral() {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState<{ done: number; of: number } | null>(null);
  const nextKey = useRef(0);
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const change = (key: number, update: Partial<Piece>) =>
    setPieces((all) => all.map((p) => (p.key === key ? { ...p, ...update } : p)));

  async function add(files: File[]) {
    const room = MOST - pieces.length;
    const tooMany = files.length > room;
    setNotice(tooMany ? `${MOST} at a time is the most. Add the rest after these.` : null);
    const added: Piece[] = [];
    let unreadable = 0;
    for (const file of files.slice(0, room)) {
      const small = await shrinkPhoto(file).catch(() => null);
      if (!small) {
        unreadable++;
        continue;
      }
      const preview = URL.createObjectURL(small);
      previews.current.add(preview);
      const piece: Piece = {
        key: nextKey.current++,
        file: small,
        preview,
        name: "",
        category: null,
        type: null,
        size: null,
        found: null,
        reading: true,
        error: null,
      };
      added.push(piece);
      setPieces((all) => [...all, piece]);
    }
    if (unreadable) {
      setNotice(`${unreadable === 1 ? "One photo" : `${unreadable} photos`} couldn't be opened. Try a JPEG or PNG.`);
    }
    for (const group of fours(added)) {
      const formData = new FormData();
      for (const piece of group) formData.append("photo", piece.file);
      const read = await describeSeveral(formData).catch(() => []);
      setPieces((all) =>
        all.map((p) => {
          const i = group.findIndex((g) => g.key === p.key);
          if (i < 0) return p;
          const found = read[i] ?? null;
          // Whatever they typed or chose in the meantime wins.
          const kind = p.category ? p : { category: found?.category ?? null, type: found?.type ?? null };
          return { ...p, found, reading: false, name: p.name || found?.name || "", category: kind.category, type: kind.type };
        }),
      );
    }
  }

  /** True when everything is in. Pieces that couldn't be added stay, each with its reason. */
  async function save(wished: boolean, sizeOf: (piece: Piece) => string) {
    setNotice(null);
    if (pieces.some((p) => !p.category)) {
      setPieces((all) => all.map((p) => ({ ...p, error: p.category ? null : "Choose what this is." })));
      setNotice("Choose what each piece is first.");
      return false;
    }
    const reasons = new Map<number, string | null>();
    let done = 0;
    try {
      for (const group of fours(pieces)) {
        setSaving({ done, of: pieces.length });
        const formData = new FormData();
        if (wished) formData.set("wished", "yes");
        group.forEach((piece, i) => {
          formData.append("photo", piece.file);
          formData.set(`name${i}`, piece.name);
          formData.set(`category${i}`, piece.category!);
          formData.set(`type${i}`, piece.type ?? "");
          formData.set(`worn_by${i}`, piece.found?.wornBy ?? "");
          formData.set(`size${i}`, sizeOf(piece));
          for (const key of ["colour", "brand"] as const) formData.set(`${key}${i}`, piece.found?.[key] ?? "");
        });
        const results = await addSeveral(formData);
        group.forEach((piece, i) => reasons.set(piece.key, results[i]?.error ?? null));
        done += group.length;
      }
    } catch {
      setNotice("The connection dropped. The pieces still here haven't been added, so try again.");
      return false;
    } finally {
      setSaving(null);
      // When everything is in, the list stays up until the closet opens.
      if (pieces.some((p) => reasons.get(p.key) !== null)) {
        setPieces((all) => all.filter((p) => reasons.get(p.key) !== null).map((p) => ({ ...p, error: reasons.get(p.key) ?? null })));
      }
    }
    const refused = [...reasons.values()].filter(Boolean).length;
    if (refused) setNotice(`${refused === 1 ? "One piece wasn't" : `${refused} pieces weren't`} added. The rest are in.`);
    return !refused;
  }

  return {
    pieces,
    notice,
    saving,
    add,
    save,
    change,
    remove: (key: number) => setPieces((all) => all.filter((p) => p.key !== key)),
  };
}
