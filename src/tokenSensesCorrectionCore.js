// FV-8 of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md (FV-D17 (a)): the GM's correction of a token's senses, on the
// actor profile (`senses`): { darkvision: 18, blindsight: 0, … } in metres; a range replaces the one worked out from the
// rules (tokenSensesCore.js), 0 takes it away, a sense left out stays as the rules say. Pure, no imports: the card's
// sanitizer reads it.
export const SENSE_RANGES = Object.freeze(["darkvision", "blindsight", "tremorsense", "truesight", "devilsSight"]);
export const SENSES_CARD_FIELD = "senses";

export function sanitizeSensesCorrection(value) {
  if (!value || typeof value !== "object") return null;
  const kept = {};
  for (const name of SENSE_RANGES) {
    const raw = value[name];
    if (raw === undefined || raw === null || String(raw).trim() === "") continue;
    const range = Number(String(raw).replace(",", "."));
    if (Number.isFinite(range) && range >= 0) kept[name] = Math.min(Math.round(range * 100) / 100, 1000);
  }
  return Object.keys(kept).length ? kept : null;
}
