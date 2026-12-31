"use client";

type Props<T extends string> = {
  legend: string;
  name: string;
  /** Null until something is picked, for questions with no fair default. */
  value: T | null;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  className?: string;
};

/** A pill with two or three choices, one picked. */
export function Segmented<T extends string>({ legend, name, value, options, onChange, className = "" }: Props<T>) {
  return (
    <fieldset className={`flex rounded-[calc(var(--pill)+0.25rem)] bg-panel p-1 ${className}`}>
      <legend className="sr-only">{legend}</legend>
      {options.map(([option, label]) => (
        <label
          key={option}
          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-pill px-4 text-center whitespace-nowrap has-checked:bg-pick has-checked:font-semibold has-checked:text-on-pick has-focus-visible:outline-3 has-focus-visible:outline-offset-2"
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
