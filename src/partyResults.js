import { BASTION } from "./sorcererOptions.js";
import { directionFor } from "./spellDirection.js";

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
  if (spellId === "phb2014-raggio-di-infermita") return selected;
  if (spellId === "dispel-magic") return selected.filter(id => cleanse?.subjectIds?.includes(id));
  const score = directionFor(spellId);
  if (score?.elemental) {
    // Every creature the spell was resolved on; a cantrip the save avoided shows nothing on it.
    const out = new Set([...(resolved.immuneIds || []), ...(score.level === 0 && !score.attempt ? resolved.passedIds || [] : [])]);
    return selected.filter(id => !out.has(id));
  }
  const subjects = resolved.spellTargetIds || [];
  if (subjects.length || !instantRecipients.has(spellId)) return subjects;
  return selected.filter(id => !(resolved.immuneIds || []).includes(id));
}

// The fires whose slot says how many clips: Melf's embers, Scorching Ray's rays.
const slotCounts = (spellId) => ["xanathar-minuscole-meteore-di-melf", "scorching-ray"].includes(spellId);
export function areaVisualFacts(plan, mutation) {
  const entries = plan.entries || [];
  const outcomes = { ...plan.command?.outcomes?.byTarget, ...plan.visualOutcomes };
  // An attack resolved on one creature: its outcome, or the choice that stands for it.
  const attack = String(plan.command?.outcomes?.attack || "");
  const only = plan.command?.targeting?.targetIds;
  if (attack && only?.length === 1 && directionFor(plan.spell?.id)?.attempt) outcomes[only[0]] ||= attack;
  const damaged = entries.filter(({ change }) => change?.mode === "damage" && change.requested > 0).map(({ item }) => item.id);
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
  const slotLevel = plan.command?.spell?.slotLevel;
  // A failed save, damage or selection alone does not establish a lasting state.
  const applied = directionFor(plan.spell?.id)?.confirmSpell && (mutation?.changes || []).filter(change =>
    change.after?.spells?.some(s => s.instanceId && s.instanceId === plan.spellInstanceId && s.spellId === plan.spell.id)
  ).map(change => change.id);
  return { outcomes, healed, reduced, damaged, affected: [...affected], ...(applied ? { applied } : {}),
    ...(slotLevel && slotCounts(plan.spell?.id) ? { slotLevel } : {}), ...(Object.keys(darts).length ? { darts } : {}) };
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

// Spirit Shield, in the same command: the ancestor stands by the creature protected, towards the attacker (fallen: the one
// protected); with Vengeful Ancestors (onlyWith) it then strikes back. Nothing when no damage was taken away.
function spiritShieldVisuals(records, attackerId, commandId) {
  const guardian = "barbaro-cammino-del-guardiano-ancestrale";
  return (Array.isArray(records) ? records : [])
    .filter((record) => record?.reactionId === "spirit-shield" && record.reactorId && record.id && commandId && Number(record.amount) > 0)
    .flatMap((record) => {
      const event = (name) => ({ featureId: `${guardian}-${name}`, casterId: String(record.reactorId),
        targetIds: [String(record.id), ...(attackerId && attackerId !== record.id ? [String(attackerId)] : [])],
        eventId: `${commandId}:${name}:${record.reactorId}:${record.id}`, facts: { fallen: String(record.id) } });
      if (record.vengeance===false) return [event("spiriti-protettori")];
      return [event("spiriti-protettori"), { ...event("antenati-vendicativi"), onlyWith: `${guardian}-antenati-vendicativi` }];
    });
}

// Spectral Defense, in the same command: on the Ranger, against whoever struck.
function spectralDefenseVisuals(records, attackerId, commandId) {
  return (Array.isArray(records) ? records : [])
    .filter((record) => record?.reactionId === "spectral-defense" && record.reactorId && commandId && attackerId && attackerId !== record.reactorId)
    .map((record) => ({ featureId: "ranger-viandante-dell-orizzonte-difesa-spettrale", casterId: String(record.reactorId),
      targetIds: [String(attackerId)], eventId: `${commandId}:spectral-defense:${record.reactorId}` }));
}

// The Fighter's, in the same command: on the creature protected, towards whoever struck (to the right, without one on the map).
const GUARDS = { "song-of-defense": "mago-canto-della-lama-canzone-di-difesa", "parry-maneuver": "guerriero-maestro-di-battaglia-manovre-parata", "warding-maneuver": "guerriero-cavaliere-errante-manovra-protettrice",
  "protective-bond": "chierico-dominio-della-pace-legame-protettivo",
  "aura-of-guardian": "paladino-giuramento-di-redenzione-aura-del-guardiano",
  "protective-field": "guerriero-guerriero-psionico-potere-psionico-campo-protettivo" };
function guardVisuals(records, attackerId, commandId) {
  return (Array.isArray(records) ? records : []).filter((record) => GUARDS[record?.reactionId] && record.reactorId && record.id && commandId)
    .map((record) => ({ featureId: record.reactionId==="parry-maneuver" && record.featureId==="tecnica-superiore-parata"
      ? record.featureId : GUARDS[record.reactionId], casterId: String(record.reactorId),
      targetIds: [String(record.id), ...(!["aura-of-guardian","protective-bond"].includes(record.reactionId) && attackerId && attackerId !== record.id ? [String(attackerId)] : [])],
      eventId: `${commandId}:${record.reactionId}:${record.reactorId}:${record.id}`, facts: { fallen: String(record.id) } }));
}

function bastionVisuals(records,attackerId,commandId) {
  return (Array.isArray(records)?records:[]).filter(r=>r?.reactionId==="bastion-law" && r.amount>0 &&
    r.id && r.wardSource && r.wardParent && commandId).map(r=>({
    featureId:BASTION,casterId:r.wardSource,lifecycleId:r.wardParent,
    targetIds:[r.id,...(attackerId && attackerId!==r.id && attackerId!==r.wardSource?[attackerId]:[])],
    eventId:commandId+":bastion:"+r.id,facts:{cue:"hit",fallen:r.id},
  }));
}

export const damageReactionVisuals = (records, rollerId, commandId) =>
  [...cuttingWordsVisuals(records, rollerId, commandId), ...dampenVisuals(records, commandId), ...spiritShieldVisuals(records, rollerId, commandId),
    ...spectralDefenseVisuals(records, rollerId, commandId), ...guardVisuals(records, rollerId, commandId), ...bastionVisuals(records,rollerId,commandId)];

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
