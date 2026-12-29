"use client";

import { CATEGORIES, type Category } from "@/lib/categories";
import { CategoryIcon } from "./category-icon";

export const field = "min-h-13 w-full bg-panel px-4 text-lg placeholder:text-ink/60";

export type DetailValues = { name: string; category: Category | null; colour: string; brand: string; size: string };
export const NO_DETAILS: DetailValues = { name: "", category: null, colour: "", brand: "", size: "" };

type Props = {
  values: DetailValues;
  onChange: (change: Partial<DetailValues>) => void;
};

/** What a piece is: shared by adding and editing. */
export function DetailFields({ values, onChange }: Props) {
  const text = (key: "name" | "colour" | "brand" | "size", label: string, max: number, placeholder: string) => (
    <label className="block min-w-0">
      <span className="mb-2 block font-semibold">{label}</span>
      <input
        name={key}
        maxLength={max}
        placeholder={placeholder}
        autoComplete="off"
        className={field}
        value={values[key]}
        onChange={(e) => onChange({ [key]: e.target.value })}
      />
    </label>
  );
  return (
    <>
      <fieldset>
        <legend className="mb-2 font-semibold">What is it?</legend>
        <div className="grid grid-cols-5 gap-1.5 lg:gap-2">
          {CATEGORIES.map(({ value, label }) => (
            <label
              key={value}
              className="flex cursor-pointer flex-col items-center gap-1.5 bg-panel pt-3 pb-2 text-center text-[13px] whitespace-nowrap has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2 lg:pt-4 lg:pb-3 lg:text-base"
            >
              <input
                type="radio"
                name="category"
                value={value}
                className="sr-only"
                checked={values.category === value}
                onChange={() => onChange({ category: value })}
              />
              <CategoryIcon category={value} className="size-8 lg:size-10" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {text("name", "Name", 120, "Blue linen shirt")}
      <div className="grid grid-cols-[1fr_1fr_5.5rem] gap-3">
        {text("brand", "Brand", 60, "Uniqlo")}
        {text("colour", "Colour", 40, "Blue")}
        {text("size", "Size", 20, "M")}
      </div>
    </>
  );
}
