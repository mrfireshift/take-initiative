import { blessed } from "./classCatalogueScores.js";

const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];

// Both the single attack and the area attack record the defended components per creature.
export function blessedRecipient(causality) {
  const recipients = list(causality?.targets).filter(row => row?.id && !["immune","miss"].includes(row.outcome)
    && list(row.damageComponents).some(c => c?.type === "radiant" && c.amount > 0
      && (c.id === "r:" + blessed || c.source?.featureId === blessed)));
  return recipients.length === 1 ? recipients[0].id : "";
}
