"use client";

import { useRouter } from "next/navigation";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { Busy } from "@/components/loaders";
import { Photo } from "@/components/photo";
import { PhotoButtons } from "@/components/photo-buttons";
import { Segmented } from "@/components/segmented";
import { CATEGORIES, type Category } from "@/lib/categories";
import { adviseSize, type Measured, type Owned } from "@/lib/style/sizes";
import { OTHER, SIZES, typesFor } from "@/lib/clothing-types";
import { MOST, type Piece, type useSeveral } from "./use-several";

const small = "min-h-11 w-full min-w-0 rounded-small bg-ground px-3 placeholder:text-ink/60";

type Props = {
  several: ReturnType<typeof useSeveral>;
  wished: boolean;
  onWished: (wished: boolean) => void;
  owned: Owned[];
  measured: Measured | null;
};

/** One list says both what kind of thing it is and which type, so there's one choice to check and not two. */
const join = (category: Category, type: string | null) => `${category}/${type ?? OTHER}`;

/** A pile of photos on their way in. The AI names each one, so there's usually nothing to do but check. */
export function Several({ several, wished, onWished, owned, measured }: Props) {
  const { pieces, notice, saving, add, save, change, remove } = several;
  const router = useRouter();
  const sizeOf = (p: Piece) =>
    p.size ??
    p.found?.size ??
    (p.category && adviseSize({ category: p.category, brand: p.found?.brand ?? null }, owned, measured)?.size) ??
    "";
  const reading = pieces.filter((p) => p.reading).length;
  const count = `${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`;
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save(wished, sizeOf)) router.push(wished ? "/wishlist" : "/");
      }}
      className="mx-auto mt-5 flex w-full max-w-7xl flex-1 flex-col gap-5 px-5 lg:mt-8 lg:px-8"
    >
      <h1 className={screenTitle}>Add {count}</h1>
      <div className="lg:max-w-md">
        <Segmented
          legend="Do you have them?"
          name="wished"
          value={wished ? "want" : "own"}
          onChange={(choice) => onWished(choice === "want")}
          options={[
            ["own", "I have them"],
            ["want", "I want them"],
          ]}
        />
      </div>
      <p role="status">
        {reading
          ? `Google's AI is reading ${reading === 1 ? "the last photo" : `${reading} photos`} to fill these in.`
          : "Check each one. You can add shop links later, from your closet."}
      </p>
      {CATEGORIES.map((c) => (
        <datalist key={c.value} id={`sizes-${c.value}`}>
          {SIZES[c.value].map((size) => (
            <option key={size} value={size} />
          ))}
        </datalist>
      ))}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pieces.map((piece) => (
          <Row
            key={piece.key}
            piece={piece}
            size={sizeOf(piece)}
            busy={Boolean(saving)}
            onChange={(update) => change(piece.key, update)}
            onRemove={() => remove(piece.key)}
          />
        ))}
      </ul>
      {pieces.length < MOST && !saving && (
        <div className="lg:w-fit">
          <PhotoButtons many onFiles={add} />
        </div>
      )}

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-5 mt-auto -mb-14 bg-ground px-5 pt-3 pb-5 lg:static lg:m-0 lg:max-w-md lg:p-0">
        <p role="alert" className={notice ? `mb-3 ${alertBox}` : ""}>
          {notice}
        </p>
        <button disabled={Boolean(saving) || !pieces.length} className={primaryButton}>
          {saving
            ? <Busy>{`Checking and adding, ${saving.done} of ${saving.of} done`}</Busy>
            : `Add ${count} to ${wished ? "wishlist" : "closet"}`}
        </button>
      </div>
    </form>
  );
}

type RowProps = { piece: Piece; size: string; busy: boolean; onChange: (update: Partial<Piece>) => void; onRemove: () => void };

function Row({ piece, size, busy, onChange, onRemove }: RowProps) {
  const label = piece.name || "this piece";
  return (
    <li className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 bg-panel p-3">
      <div className="relative h-37 w-24 overflow-hidden">
        <Photo eager src={piece.preview} alt="" className="h-full w-full rounded-small bg-card object-cover" />
        {piece.reading && <span aria-hidden className="steam absolute inset-0" />}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <input
          aria-label="Name"
          maxLength={120}
          autoComplete="off"
          placeholder={piece.reading ? "Reading the photo" : "Name"}
          disabled={busy}
          value={piece.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className={small}
        />
        <select
          aria-label={`What ${label} is`}
          disabled={busy}
          value={piece.category ? join(piece.category, piece.type) : ""}
          onChange={(e) => {
            const [category, type] = e.target.value.split("/");
            onChange({ category: category as Category, type, error: null });
          }}
          className={`${small} pl-2`}
        >
          <option value="" disabled>
            What is it?
          </option>
          {CATEGORIES.map((c) => (
            <optgroup key={c.value} label={c.plural}>
              {typesFor(c.value, piece.found?.wornBy ?? null, piece.type).map((t) => (
                <option key={t.id} value={join(c.value, t.id)}>
                  {t.label}
                </option>
              ))}
              <option value={join(c.value, OTHER)}>Another {c.label.toLowerCase()}</option>
            </optgroup>
          ))}
        </select>
        <div className="flex items-center gap-4">
          <input
            aria-label={`Size of ${label}`}
            maxLength={20}
            autoComplete="off"
            placeholder="Size"
            list={piece.category ? `sizes-${piece.category}` : undefined}
            disabled={busy}
            value={size}
            onChange={(e) => onChange({ size: e.target.value })}
            className={`${small} max-w-24`}
          />
          <button type="button" disabled={busy} onClick={onRemove} className={quietButton}>
            Remove<span className="sr-only"> {label}</span>
          </button>
        </div>
      </div>
      {piece.error && <p className="col-span-2 font-semibold text-alert">{piece.error}</p>}
    </li>
  );
}
