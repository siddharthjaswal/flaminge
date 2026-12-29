/** Shown in this order. The value is what the stylist is told. */
export const OCCASIONS = [
  ["everyday", "Everyday"],
  ["work", "Work"],
  ["date", "Date night"],
  ["party", "Party"],
  ["wedding", "Wedding"],
  ["festival", "Festival"],
  ["travel", "Travel"],
] as const;
export type Occasion = (typeof OCCASIONS)[number][0];

export const WEATHERS = [
  ["hot", "Hot"],
  ["mild", "Mild"],
  ["cold", "Cold"],
] as const;
export type Weather = (typeof WEATHERS)[number][0];

export type Ask = { occasion: Occasion; weather: Weather; /** Anything else, in their own words. */ note: string };

export const isOccasion = (value: unknown): value is Occasion => OCCASIONS.some(([id]) => id === value);
export const isWeather = (value: unknown): value is Weather => WEATHERS.some(([id]) => id === value);
export const occasionName = (occasion: Occasion) => OCCASIONS.find(([id]) => id === occasion)![1];
