import { selfRange, spellTargetRangeMeters } from "./spellAreaCatalog.js";

// Only the distance from the caster changes. Never scale the distance between targets or an area radius.
export function distantRange(spell,meters) {
  const range=String(spell?.range || "").trim().toLowerCase();
  if (!range || selfRange(range) || /^(self|sight|vista|unlimited|illimitata)\b/.test(range)) return null;
  if (range==="touch" || range==="contatto") return 9;
  const base=spellTargetRangeMeters(spell);
  return base>=1.5 ? (meters ?? base)*2 : null;
}

export function extendedTargetRange(spell,meters,context) {
  return context?.distantSpell && meters>0 ? distantRange(spell,meters) ?? meters : meters;
}
