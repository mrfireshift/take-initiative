// Synthetic subjects for development only. No fallback choice in the room.
import { formScores } from "./catalogueForms.js";

const labels = {
  "upper-planes": "Piani Superiori", "lower-planes": "Piani Inferiori",
  enlarge: "Ingrandire", reduce: "Ridurre", wingless: "Senza ali", winged: "Con ali",
  creature: "Tra creature", object: "Con oggetto", hit: "Colpo con arma", change: "Nuova forma",
};

export function formOptions(score) {
  const values = [...new Set(score.phases.filter(p => p.phase !== "end").map(p => p.choice || p.cue || ""))];
  return [
    ...values.map(value => ({ value, label: labels[value] || "Lancio" })),
    { value: "end", label: score.id === "enlarge-reduce" ? "Fine ingrandimento" : "Ritorno" },
    ...(score.id === "enlarge-reduce" ? [{ value: "reduce-end", label: "Fine riduzione" }] : []),
  ];
}

export function formExample(spellId, casterId, selected, option = "") {
  const score = formScores.find(s => s.id === spellId);
  if (!score) return null;
  const ids = score.selfOnly && option !== "hit" ? [casterId] : selected.filter(id => !score.excludeSelf || id !== casterId);
  if (option === "hit") return { cue: "hit", weaponHit: true, outcomes: Object.fromEntries(ids.map(id => [id, "hit"])) };
  const choice = option === "reduce-end" ? "reduce" : score.phases.find(p => p.choice === option)?.choice || score.phases[0].choice;
  return {
    ...(option === "change" ? { cue: "change" } : {}),
    forms: ids.map((id, index) => ({ id, choice, index, count: ids.length })),
  };
}
