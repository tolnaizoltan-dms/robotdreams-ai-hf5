// core/cost.ts — durva (BECSÜLT) költségszámítás a naplóhoz és a business case-hez.
// Ár: claude-haiku-4-5 — $1.00 / 1M input token, $5.00 / 1M output token (Anthropic pricing).
const INPUT_USD_PER_TOKEN = 1.0 / 1_000_000;
const OUTPUT_USD_PER_TOKEN = 5.0 / 1_000_000;

export function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  const usd = inputTokens * INPUT_USD_PER_TOKEN + outputTokens * OUTPUT_USD_PER_TOKEN;
  // 6 tizedesre kerekítve (a tokenszám kicsi, a költség tört cent).
  return Math.round(usd * 1_000_000) / 1_000_000;
}
