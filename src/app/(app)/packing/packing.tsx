"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { packSuitcase } from "@/app/actions";
import type { Garment, Suitcase } from "@/lib/closet";
import { looksFrom, type PackingLook } from "@/lib/style/pack";
import type { StylePiece } from "@/lib/style/score";
import { learn, type Opinions } from "@/lib/style/taste";
import { useWeather } from "@/lib/weather";
import { ChooseLooks } from "./choose-looks";
import { Checklist } from "./checklist";
import { PickPieces } from "./pick-pieces";

type Props = { garments: Garment[]; pieces: StylePiece[]; opinions: Opinions; suitcase: Suitcase | null };
type Step = "pick" | "looks" | "pack";
const STEPS: [Step, string][] = [["pick", "Pick"], ["looks", "Looks"], ["pack", "Pack"]];
const key = (ids: string[]) => [...ids].sort().join();

/** Three steps: what might come, which looks to keep, and ticking it off as it goes in. */
export function Packing({ garments: all, pieces, opinions, suitcase }: Props) {
  const weather = useWeather();
  const taste = useMemo(() => learn(pieces, opinions), [pieces, opinions]);
  // Not what's lent out: it can't come.
  const garments = useMemo(() => all.filter((g) => pieces.some((p) => p.id === g.id)), [all, pieces]);
  const [step, setStep] = useState<Step>(suitcase ? "pack" : "pick");
  const [picked, setPicked] = useState<string[]>(suitcase?.garmentIds ?? []);
  const [looks, setLooks] = useState<PackingLook[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const goTo = (next: Step) => {
    setError(null);
    setStep(next);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  };

  const show = (ids: string[], first: PackingLook[] = []) => {
    const chosen = pieces.filter((p) => ids.includes(p.id));
    // Looks they already had stay on the page, and stay kept.
    const before = [...first, ...(suitcase?.looks ?? []).map((l) => ({ ids: l, occasion: null }))].filter((l) => l.ids.every((id) => ids.includes(id)));
    const found = [...before, ...looksFrom(chosen, { weather, taste })];
    const once = found.filter((l, i) => found.findIndex((other) => key(other.ids) === key(l.ids)) === i);
    setPicked(ids);
    setLooks(once);
    setKept(before.map((l) => key(l.ids)));
    const inLooks = new Set(once.flatMap((l) => l.ids));
    // Something that isn't in any look, such as a second pair of shoes, was still picked for a reason.
    setExtras(ids.filter((id) => !inLooks.has(id)));
    goTo("looks");
  };
  const pack = () =>
    startTransition(async () => {
      const chosen = looks.filter((l) => kept.includes(key(l.ids))).map((l) => l.ids);
      const problem = await packSuitcase(chosen, extras);
      if (problem) setError(problem.error);
      else goTo("pack");
    });

  const now = step === "pack" && !suitcase ? "pick" : step;
  return (
    <div ref={top} tabIndex={-1} className="scroll-mt-4 outline-none">
      <ol className="mt-4 flex gap-2" aria-label="Steps">
        {STEPS.map(([id, name], i) => (
          <li
            key={id}
            aria-current={now === id ? "step" : undefined}
            className={`flex min-h-9 items-center gap-2 rounded-pill px-4 ${now === id ? "bg-pick font-semibold text-on-pick" : "bg-panel"}`}
          >
            <span className="tabular-nums">{i + 1}</span> {name}
          </li>
        ))}
      </ol>
      {now === "pick" && <PickPieces {...{ garments, pieces, taste, picked, setPicked, onNext: show, onBack: suitcase ? () => goTo("pack") : null }} />}
      {now === "looks" && (
        <ChooseLooks {...{ garments, looks, picked, kept, setKept, extras, setExtras, error, pending, onPack: pack, onBack: () => goTo("pick") }} />
      )}
      {now === "pack" && suitcase && (
        <Checklist {...{ garments, suitcase, onChange: () => goTo("pick"), onEmpty: () => { setPicked([]); goTo("pick"); } }} />
      )}
    </div>
  );
}
