"use client";

import { useState } from "react";
import { preload } from "react-dom";
import { Photo } from "@/components/photo";
import { Rail } from "@/components/rail";
import { Scene } from "@/components/scene";
import { PEOPLE, picture, SAMPLE_CLOTHES, type PersonId } from "@/lib/samples";

/** The real rails with sample clothes and people, so anyone can try the app before signing in. */
export function SampleCloset({ canDress = false }: { canDress?: boolean }) {
  const [who, setWho] = useState<PersonId>(PEOPLE[0].id);
  /** By id, for the women's clothes and the men's alike. Whoever is picked next keeps what they had on. */
  const [picks, setPicks] = useState({ women: { top: "shirt", bottom: "trousers" }, men: { top: "overshirt", bottom: "denim" } });
  const [started, setStarted] = useState(false);
  const person = PEOPLE.find((p) => p.id === who)!;
  const { wears } = person;
  const clothes = SAMPLE_CLOTHES[wears];
  const [tops, bottoms] = [clothes.filter((g) => g.category === "top"), clothes.filter((g) => g.category === "bottom")];
  const { top, bottom } = picks[wears];
  const put = (change: Partial<typeof picks.women>) => setPicks((now) => ({ ...now, [wears]: { ...now[wears], ...change } }));

  // Once someone starts trying things, the rest are fetched ahead, so each is there the moment it's picked.
  if (started) {
    for (const t of tops) for (const b of bottoms) preload(picture(who, t.id, b.id), { as: "image", fetchPriority: "low" });
    for (const other of PEOPLE) preload(picture(other.id, picks[other.wears].top, picks[other.wears].bottom), { as: "image", fetchPriority: "low" });
  }
  /** Goes round every top and bottom, always changing both. */
  const dressMe = () => {
    const after = (list: typeof tops, id: string) => list[(list.findIndex((g) => g.id === id) + 1) % list.length].id;
    const next = after(tops, top);
    put({ top: next, bottom: next === tops[0].id ? after(bottoms, after(bottoms, bottom)) : after(bottoms, bottom) });
  };
  const name = (id: string) => clothes.find((g) => g.id === id)!.name;
  return (
    <section aria-label="Try the sample closet" onPointerDown={() => setStarted(true)} onKeyDown={() => setStarted(true)}>
      <div className="relative mx-5 lg:mx-0">
        <Scene
          lively
          isCutout
          src={picture(who, top, bottom)}
          alt={`${person.name} wearing: ${name(top)}, ${name(bottom)}`}
          className="h-[35dvh] min-h-60 lg:h-[30rem]"
        />
        <fieldset className="absolute inset-y-0 right-2.5 flex items-center lg:right-4">
          <legend className="sr-only">Who to dress</legend>
          <div className="flex flex-col gap-2 lg:gap-3">
            {PEOPLE.map(({ id, name }) => (
              <label key={id} title={name} className="block cursor-pointer rounded-full has-focus-visible:outline-3 has-focus-visible:outline-offset-3">
                <input type="radio" name="who" className="sr-only" checked={who === id} onChange={() => setWho(id)} />
                <Photo
                  eager="quietly"
                  src={picture(id, "face")}
                  alt={name}
                  className={`size-11 rounded-full object-cover transition lg:size-14 ${who === id ? "outline-3 outline-offset-2 outline-pick" : "opacity-85"}`}
                />
              </label>
            ))}
          </div>
        </fieldset>
        {canDress && (
          <button type="button" onClick={dressMe} className="absolute bottom-3 left-3 min-h-11 rounded-pill bg-ground px-4 font-semibold">
            Dress me
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <Rail key={`${wears} tops`} quietly label="Sample tops" garments={tops} emptyHanger="none" selected={top} onSelect={(id) => id && put({ top: id })} />
        <Rail key={`${wears} bottoms`} quietly label="Sample bottoms" garments={bottoms} emptyHanger="none" selected={bottom} onSelect={(id) => id && put({ bottom: id })} />
      </div>
      <p className="px-5 text-center">Pick other clothes, or someone else to wear them.</p>
    </section>
  );
}
