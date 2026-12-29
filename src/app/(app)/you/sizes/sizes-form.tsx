"use client";

import { useState, useTransition } from "react";
import { saveMeasured } from "@/app/actions";
import { alertBox, primaryButton } from "@/components/button";
import { field } from "@/components/detail-fields";
import { Busy } from "@/components/loaders";
import { Segmented } from "@/components/segmented";
import { CATEGORIES } from "@/lib/categories";
import { adviseSize, NO_BODY, plausible, shoeSize, type Body, type Fit, type Measured, type Owned } from "@/lib/style/sizes";

type Unit = "cm" | "in";
const INCH = 2.54;
const PARTS: { key: keyof Body; label: string; how: string }[] = [
  { key: "height", label: "Height", how: "Barefoot, against a wall." },
  { key: "chest", label: "Chest or bust", how: "Around the fullest part, tape level." },
  { key: "waist", label: "Waist", how: "Where your trousers sit, not sucked in." },
  { key: "hips", label: "Hips", how: "Around the widest part." },
  { key: "foot", label: "Foot length", how: "Heel to longest toe, standing on paper." },
];
const show = (cm: number | null, unit: Unit) => (cm === null ? "" : String(Math.round((unit === "in" ? cm / INCH : cm) * 10) / 10));

export function SizesForm({ measured, owned, section: likely }: { measured: Measured | null; owned: Owned[]; section: "men" | "women" }) {
  const [unit, setUnit] = useState<Unit>("cm");
  const [body, setBody] = useState<Body>(measured ?? NO_BODY);
  /** What is in the boxes, which can be half a number while someone is typing. */
  const [typed, setTyped] = useState(() => Object.fromEntries(PARTS.map((p) => [p.key, show((measured ?? NO_BODY)[p.key], "cm")])));
  const [section, setSection] = useState(measured?.section ?? likely);
  const [fit, setFit] = useState<Fit>(measured?.fit ?? "regular");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const sensible = Object.fromEntries(
    PARTS.map(({ key }) => [key, body[key] !== null && plausible(key, body[key]) ? body[key] : null]),
  ) as Body;
  const now: Measured = { ...sensible, section, fit };
  const advice = CATEGORIES.flatMap(({ value, plural }) => {
    const found = adviseSize({ category: value, brand: null }, owned, now);
    return found ? [{ value, plural, ...found }] : [];
  });
  const shoes = sensible.foot ? shoeSize(sensible.foot) : null;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const problem = (await saveMeasured({ ...body, section, fit }))?.error ?? null;
          setError(problem);
          setSaved(!problem);
        });
      }}
      className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14"
    >
      <div className="flex min-w-0 flex-col gap-5">
        <Segmented
          legend="Units"
          name="unit"
          value={unit}
          onChange={(next) => {
            setUnit(next);
            setTyped(Object.fromEntries(PARTS.map((p) => [p.key, show(body[p.key], next)])));
          }}
          options={[
            ["cm", "Centimetres"],
            ["in", "Inches"],
          ]}
        />
        {PARTS.map(({ key, label, how }) => {
          const off = body[key] !== null && !plausible(key, body[key]);
          return (
            <label key={key} className="block">
              <span className="font-semibold">{label}</span>
              <span className="block text-sm">{how}</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={off}
                value={typed[key]}
                onChange={(e) => {
                  const text = e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6);
                  const number = text ? Number(text) : NaN;
                  setTyped((t) => ({ ...t, [key]: text }));
                  setBody((b) => ({ ...b, [key]: Number.isFinite(number) ? (unit === "in" ? number * INCH : number) : null }));
                  setSaved(false);
                }}
                className={`${field} mt-2`}
              />
              {off && (
                <span className="mt-1 block text-sm font-semibold text-alert">
                  That doesn&rsquo;t look right in {unit === "cm" ? "centimetres" : "inches"}.
                </span>
              )}
            </label>
          );
        })}
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-6 lg:self-start">
        <Segmented
          legend="Which section you shop in"
          name="section"
          value={section}
          onChange={setSection}
          options={[
            ["women", "Women's"],
            ["men", "Men's"],
          ]}
        />
        <Segmented
          legend="How you like clothes to fit"
          name="fit"
          value={fit}
          onChange={setFit}
          options={[
            ["fitted", "Fitted"],
            ["regular", "Regular"],
            ["loose", "Loose"],
          ]}
        />
        <div aria-live="polite">
          {advice.length ? (
            <ul className="grid grid-cols-2 gap-2">
              {advice.map(({ value, plural, size, why }) => (
                <li key={value} className="bg-panel p-4">
                  <p>{plural}</p>
                  <p className="text-4xl font-semibold">{size}</p>
                  <p className="mt-1 text-sm">
                    {value === "shoes" && shoes && why === "From your measurements"
                      ? `${section === "men" ? shoes.usMen : shoes.usWomen}, ${shoes.eu}`
                      : why}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bg-panel p-5">Your sizes show up here as you fill in the numbers. Skip any you like.</p>
          )}
        </div>
        {error && (
          <p role="alert" className={alertBox}>
            {error}
          </p>
        )}
        <div>
          <button disabled={pending} className={primaryButton}>
            {pending ? <Busy>Saving</Busy> : saved ? "Saved" : "Save"}
          </button>
          <p className="mt-3 text-sm">
            Only you can see these. Shops cut differently, so it&rsquo;s a starting point: what you already own in a brand
            counts for more. Your height also gets looks together right. Empty the boxes and save to delete them.
          </p>
        </div>
      </div>
    </form>
  );
}
