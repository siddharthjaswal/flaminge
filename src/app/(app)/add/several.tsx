"use client";

import { useRouter } from "next/navigation";
import { alertBox, primaryButton, quietButton, screenTitle } from "@/components/button";
import { Photo } from "@/components/photo";
import { PhotoButtons } from "@/components/photo-buttons";
import { Segmented } from "@/components/segmented";
import { CATEGORIES, type Category } from "@/lib/categories";
import { MOST, type Piece, type useSeveral } from "./use-several";

const small = "min-h-11 w-full min-w-0 bg-ground px-3 placeholder:text-ink/60";

type Props = {
  several: ReturnType<typeof useSeveral>;
  wished: boolean;
  onWished: (wished: boolean) => void;
};

/** A pile of photos on their way in. The AI names each one, so there's usually nothing to do but check. */
export function Several({ several, wished, onWished }: Props) {
  const { pieces, notice, saving, add, save, change, remove } = several;
  const router = useRouter();
  const reading = pieces.filter((p) => p.reading).length;
  const count = `${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`;
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save(wished)) router.push(wished ? "/wishlist" : "/");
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
          : "Check the names. You can add sizes and shop links later, from your closet."}
      </p>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {pieces.map((piece) => (
          <Row
            key={piece.key}
            piece={piece}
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
            ? `Checking and adding, ${saving.done} of ${saving.of} done`
            : `Add ${count} to ${wished ? "wishlist" : "closet"}`}
        </button>
      </div>
    </form>
  );
}

type RowProps = { piece: Piece; busy: boolean; onChange: (update: Partial<Piece>) => void; onRemove: () => void };

function Row({ piece, busy, onChange, onRemove }: RowProps) {
  const label = piece.name || "this piece";
  return (
    <li className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 bg-panel p-3">
      <Photo eager src={piece.preview} alt="" className="h-34 w-24 bg-card object-cover" />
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
          value={piece.category ?? ""}
          onChange={(e) => onChange({ category: e.target.value as Category, error: null })}
          className={`${small} pl-2`}
        >
          <option value="" disabled>
            What is it?
          </option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={onRemove} className={`${quietButton} -my-1 self-start`}>
          Remove<span className="sr-only"> {label}</span>
        </button>
      </div>
      {piece.error && <p className="col-span-2 font-semibold text-alert">{piece.error}</p>}
    </li>
  );
}
