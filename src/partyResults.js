// Visual facts only, read after the action has been committed. Never infer a cost,
// hit, failed save or the consumption of Death Ward from damage alone.
// Instant spells can resolve without a persistent spell entry. A successful
// save against a control spell must never fall back to the original selection.
const instantRecipients = new Set([
  "magic-missile", "fire-bolt", "shocking-grasp", "produce-flame", "hellish-rebuke", "cure-wounds", "healing-word",
  "spare-the-dying", "mass-healing-word", "mass-cure-wounds",
  "xanathar-trasferimento-di-vita", "harm", "phb2014-sussurri-dissonanti",
  "xanathar-parola-radiosa", "divine-word", "sunburst", "feeblemind",
  "xanathar-scossa-sinaptica", "xanathar-urlo-psichico",
]);

export function areaVisualTargets(spellId, resolved, selected, cleanse) {
  if (spellId === "dispel-magic") return selected.filter(id => cleanse?.subjectIds?.includes(id));
  const subjects = resolved.spellTargetIds || [];
  if (subjects.length || !instantRecipients.has(spellId)) return subjects;
  return selected.filter(id => !(resolved.immuneIds || []).includes(id));
}

export function areaVisualFacts(plan) {
  const entries = plan.entries || [];
  const outcomes = { ...plan.command?.outcomes?.byTarget, ...plan.visualOutcomes };
  const healed = [], reduced = [...(plan.reducedIds || [])], affected = new Set(plan.effectSubjectIds || []);
  for (const { item, change, outcome } of entries) {
    if (!item || !change) continue;
    if (outcome) outcomes[item.id] = outcome;
    if (change.afterHP > change.hp) healed.push(item.id);
    if (change.afterHpMax < change.hpMax || change.afterHPMax < change.hpMax) reduced.push(item.id);
    if (change.changed) affected.add(item.id);
  }
  const darts = Object.fromEntries(entries.filter(e => e.change?.magicMissile).map(({ item, change }) => [
    item.id, { count: change.magicMissile.darts, shielded: change.magicMissile.shielded === true },
  ]));
  return { outcomes, healed, reduced, affected: [...affected], ...(Object.keys(darts).length ? { darts } : {}) };
}

// Cutting Words, spent within the command of the damage it lowers: once for each Bard, on the creature that rolled.
export function cuttingWordsVisuals(records, rollerId, commandId) {
  const bards = new Set((Array.isArray(records) ? records : [])
    .filter((record) => record?.reactionId === "cutting-words" && record.reactorId).map((record) => String(record.reactorId)));
  if (!rollerId || !commandId) return [];
  return [...bards].map((casterId) => ({ featureId: "bardo-collegio-della-sapienza-parole-taglienti", casterId,
    targetIds: [String(rollerId)], eventId: `${commandId}:cutting-words:${casterId}` }));
}

// Dampen Elements, in the same command: on the creature its Cleric protected.
function dampenVisuals(records, commandId) {
  return (Array.isArray(records) ? records : []).filter((record) => record?.reactionId === "dampen-elements" && record.reactorId && record.id && commandId)
    .map((record) => ({ featureId: "chierico-dominio-della-natura-mitigare-elementi", casterId: String(record.reactorId),
      targetIds: [String(record.id)], eventId: `${commandId}:dampen-elements:${record.reactorId}:${record.id}` }));
}

export const damageReactionVisuals = (records, rollerId, commandId) =>
  [...cuttingWordsVisuals(records, rollerId, commandId), ...dampenVisuals(records, commandId)];

export function reactionVisuals(records = []) {
  const events = [];
  for (const record of records || []) {
    if (!record?.id) continue;
    if (record.kind === "death-ward") events.push({
      spellId: "death-ward", targetIds: [record.id], facts: { cue: "consumed" },
    });
    if (record.kind === "warding-bond" && record.protectedId) events.push({
      spellId: "warding-bond", casterId: record.id, targetIds: [record.protectedId], facts: { cue: "damage" },
    });
  }
  return events;
}
