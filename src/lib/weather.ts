import { isWeather } from "./occasions";
import { remembered } from "./remembered";

/** The weather they last dressed for. Asked once, then used wherever outfits are suggested. */
export const { use: useWeather, save: saveWeather } = remembered("weather", "mild", isWeather);
