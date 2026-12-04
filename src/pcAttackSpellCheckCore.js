// The attack console's Incantesimi tab (05/12): beside the casting time and the range, what the spell asks of its targets
// with the caster's numbers, «TS Destrezza CD 12» for a save, «Attacco +7» for a spell attack. The sheet's values (a PC's
// computed from its classes, characterDerivedStatsCore.js; a monster's from its stat block); "" when the spell asks
// neither or the sheet has no number.
import { buildSpellUnifiedPanelContract } from "./spellUnifiedPanelCore.js";

const SAVE_LABELS = Object.freeze({ str: "Forza", dex: "Destrezza", con: "Costituzione", int: "Intelligenza", wis: "Saggezza", cha: "Carisma" });
const known = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

export function pcAttackSpellCheckLabel(spellId, card = {}) {
  const id = String(spellId || "").trim();
  if (!id) return "";
  let outcomes = null;
  try {
    outcomes = buildSpellUnifiedPanelContract({ spellId: id, phase: "cast" })?.presentation?.outcomes || null;
  } catch {
    return "";
  }
  const ability = String(outcomes?.save?.ability || "").trim().toLowerCase();
  if (ability && known(card?.spellSaveDC)) return `TS ${SAVE_LABELS[ability] || ability} CD ${Math.round(Number(card.spellSaveDC))}`;
  if (outcomes?.mode === "attack" && known(card?.spellAttackBonus)) {
    const bonus = Math.round(Number(card.spellAttackBonus));
    return `Attacco ${bonus >= 0 ? "+" : ""}${bonus}`;
  }
  return "";
}
