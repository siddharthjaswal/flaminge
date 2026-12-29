import { remembered } from "./remembered";

const choice = remembered("quick-preview", "on", (v): v is "on" | "off" => v === "on" || v === "off");

/** Whether outfits are shown on them as they pick. On unless someone switched it off, on this device. */
export const useQuickPreview = () => choice.use() === "on";
export const setQuickPreview = (on: boolean) => choice.save(on ? "on" : "off");
