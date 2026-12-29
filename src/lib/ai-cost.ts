type Usage = { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number };

/** Google's paid prices, in dollars per million tokens. From aistudio.google.com/docs/pricing on 29 December 2026. */
const PRICES: Record<string, (at: Date) => { in: number; out: number }> = {
  "gemini-nano-banana-3": () => ({ in: 1.5, out: 30 }),
  "gemini-3.5-flash-lite": () => ({ in: 0.3, out: 2.5 }),
  "gemini-3.8-flash": (at) => (at < new Date("2027-01-01T00:00:00Z") ? { in: 0.75, out: 3.75 } : { in: 1.5, out: 7.5 }),
};

/** What a call cost, in millionths of a dollar. An unknown model counts as nothing rather than as a guess. */
export function aiCost(model: string, usage: Usage | undefined, at = new Date()) {
  const price = PRICES[model]?.(at);
  if (!price || !usage) return 0;
  const out = (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0);
  return Math.round((usage.total_input_tokens ?? 0) * price.in + out * price.out);
}
