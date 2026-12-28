import { blessed, countercharm, frenzy, genieGift, genies, lethargy, nightSteps, primal } from "./classCatalogueScores.js";
import { ID } from "./constants.js";
import { publicToken } from "./visualAudience.js";
import { hearsCountercharm } from "./bardSongs.js";
import { ANIMAL, STORM_UA, animalLink, beastHas } from "./revisedBond.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";

const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];

// Use the very link, turn owner and distances the beast's own console uses.
export function stormSelection(picked, rangerId, actorId, distance) {
  const meta = t => t?.metadata?.[ID + "/meta"];
  const master = picked.find(t => t.id === rangerId);
  const animal = picked.find(t => t.id === actorId);
  const data = meta(animal), link = animalLink(data);
  if (!distance || !link || link.sourceId !== rangerId || !link.parentEffectId || !beastHas(data,STORM_UA)
    || data.hp === 0 || ["Morto","Incapacitato"].some(name => hasEffectiveCondition(list(data.conditions), name))
    || !list(meta(master)?.classFeatureState).some(i => i.featureId === ANIMAL && i.instanceId === link.parentEffectId
      && i.targetIds?.includes(animal.id))) return null;
  const targetIds = picked.filter(t => t.id !== animal.id && t.id !== rangerId && t.layer === "CHARACTER")
    .filter(t => {
      const meters = distance(animal,t);
      return Number.isFinite(meters) && meters >= 0 && meters <= 1.5;
    }).map(t => t.id);
  return { casterId: animal.id, targetIds: [...new Set(targetIds)] };
}

export function appliedClassPill(meta, featureId, instanceId, sourceId) {
  return instanceId && sourceId && list(meta?.conditions).find(c => c.active !== false && c.type === "class-feature"
    && c.parentEffectId === instanceId && c.sourceId === sourceId && c.effectId === featureId
    && (featureId !== lethargy || c.mechanics?.movement?.addMeters === -3));
}

// Use the result of the item side effect, not the command's requested placement.
// In a replacement the old pet disappears silently.
export function primalVisual(mutation, history) {
  if (mutation?.status !== "applied" || mutation.duplicate || history?.automaticConsequence) return null;
  const result = mutation.commitResult;
  if (result?.sideEffectsPending?.length) return null;
  const generated = item => item?.metadata?.[ID + "/meta"]?.rangerSummon;
  const items = list(result?.sideEffectChanges).filter(e => e?.type === "item");
  const created = items.find(e => !e.before && generated(e.after))?.after;
  const pet = created || items.find(e => !e.after && generated(e.before))?.before;
  const point = pet?.position, owner = generated(pet);
  if (!owner?.sourceId || !owner.instanceId || !pet.id || pet.layer !== "CHARACTER"
    || !Number.isFinite(point?.x) || !Number.isFinite(point?.y) || !publicToken(pet)) return null;
  const ranger = list(mutation.changes).find(c => c.id === owner.sourceId);
  const bonded = snapshot => list(snapshot?.classFeatureState?.value).some(e => e.featureId === primal
    && e.instanceId === owner.instanceId && e.targetIds?.[0] === pet.id);
  if (created ? !bonded(ranger?.afterMetadata) : !bonded(ranger?.beforeMetadata) || bonded(ranger?.afterMetadata)) return null;
  const lifecycleId = owner.instanceId + ":acero";
  return { featureId: primal, eventId: mutation.commandId + ":" + lifecycleId, lifecycleId,
    mode: created ? "start" : "end", casterId: owner.sourceId, targetIds: created ? [pet.id] : [],
    preview: { start: point, destination: point, type: "circle" } };
}

// Both the single attack and the area attack record the defended components per creature.
export function blessedRecipient(causality) {
  const recipients = list(causality?.targets).filter(row => row?.id && !["immune","miss"].includes(row.outcome)
    && list(row.damageComponents).some(c => c?.type === "radiant" && c.amount > 0
      && (c.id === "r:" + blessed || c.source?.featureId === blessed)));
  return recipients.length === 1 ? recipients[0].id : "";
}

export function confirmedStrike(score, activation, outcome, spellId) {
  if (!["hit","critical"].includes(outcome)) return null;
  if (score?.maneuver) {
    const save = activation.save?.outcome;
    if (score.maneuver === "adesca" && !["passed","failed"].includes(save)) return null;
    return { swing: true, landed: activation.effect?.applied === true && save !== "passed" };
  }
  if (score?.id === lethargy && spellId === "eldritch-blast" && activation.effect?.applied === true) return { landed: true };
  return null;
}

// Removing a condition by hand, or simply making another attack, does not identify
// a consumed advantage. Only a source boundary that removed this very pill says it expired.
export function distractionExpired(operations, pill, targetId) {
  const expiry = pill?.expiry;
  return !!pill?.sourceId && expiry?.actorId === pill.sourceId && expiry.mode === "turn-start"
    && expiry.anchor === "next-turn" && expiry.remaining === 1 && list(operations).some(operation =>
      ["effects:tick-boundaries","condition:tick-boundaries"].includes(operation.type)
      && operation.targetIds?.includes(targetId) && operation.boundaries?.some(b =>
        (b.phase === "start" || b.mode === "turn-start") && b.actorId?.replace(/::p\d+$/u,"") === pill.sourceId));
}

// Require the same attack, recipient and condition id. A missed roll by
// another attacker spends the advantage too. Unknown exits fade quietly.
export function distractionSpent(mutation, history, pill, targetId) {
  const turn = history?.causality;
  const attacker = turn?.actor?.tokenId || turn?.actor?.id;
  return mutation?.status === "applied" && !mutation.duplicate
    && !!attacker && !!pill?.sourceId && attacker !== pill.sourceId
    && !!pill.id && !!pill.condition && !!targetId
    && turn.cause?.kind === "pc-attack" && !!mutation.commandId
    && turn.cause.attackInstanceId === mutation.commandId
    && ["hit","critical","miss"].includes(turn.action?.attackOutcome)
    && turn.targets?.[0]?.id === targetId
    && list(turn.linkEnds).some(link => link.itemId === targetId && link.condition === pill.condition)
    && list(mutation.operations || mutation.plan?.operations).some(op =>
      op.type === "condition:remove-instances" &&
      list(op.removals).some(r => r.itemId === targetId && r.instanceId === pill.id));
}

export function frenzyJoined(meta, instanceId) {
  const active = list(meta?.classFeatureState);
  const attached = active.find(i => i.featureId === frenzy && i.instanceId === instanceId);
  return !!attached?.parentInstanceId && active.some(i => i.featureId === "barbaro-ira" && i.instanceId === attached.parentInstanceId);
}

// Barbarian 012, src/ira.js. The composed film matches F15 exactly. At every
// other pose the running image keeps its time and only the embers are added.
export function rageClosing(seconds, now, startAt) {
  if (!Number.isFinite(seconds) || seconds < 0 || !Number.isFinite(now) || !Number.isFinite(startAt) || startAt > now) return null;
  if (Math.floor(seconds * 30) % 120 === 15) return { clip: "f-ira-fine-A" };
  return { clip: "f-ira-fine-braci-A", timing: {
    wipe: { at: now, duration: 800, from: 280/400, to: -410/400, band: 250/400,
      stops: [[0,1],[.25,.93],[.67,.27],[1,0]] },
    fadeOutMs: 700, stopMs: now - startAt + 700,
  } };
}

export function giftEntry(source, target, casterId, cell) {
  if (!source || !target?.center || !casterId || !(cell > 0)) return "";
  if (target.id === casterId) return "entra";
  const dx = target.center.x - source.x;
  return Math.abs(Math.abs(dx) - cell) <= .5 && Math.abs(target.center.y - source.y) <= .5
    ? dx > 0 ? "dono" : "destra" : "";
}

// The resource and even the activation are insufficient. Read the actual projected movement effect.
export function flightFacts(featureId, instanceId, sourceId, meta, ending = false) {
  if (!sourceId || !instanceId || ![nightSteps, genieGift].includes(featureId)) return null;
  if (!ending) {
    const pill = appliedClassPill(meta, featureId, instanceId, sourceId);
    const fly = pill?.mechanics?.movement?.modes?.fly;
    if (featureId === nightSteps ? fly?.copyFrom !== "walk" : fly?.grantMeters !== 9) return null;
  }
  if (featureId === nightSteps) return { flight: true };
  const enabled = meta?.initiativeCard?.enabledClassFeatureIds;
  const patrons = genies.filter(g => Array.isArray(enabled) && enabled.includes("warlock-il-genio-lista-degli-incantesimi-espansa-" + g));
  return patrons.length === 1 ? { flight: true, element: patrons[0] } : null;
}

// A different lifecycle per listener. Membership is decided by the aura controller, including
// the range, floor and allies. Re-reading hearing prevents a stale mark from reopening on reload.
export function countercharmEchoes(conditions, targetId, leaving = false) {
  if (!targetId || (!leaving && !hearsCountercharm({ conditions }))) return [];
  return list(conditions).filter(c => c.active !== false && c.type === "class-feature-area"
    && c.effectId === countercharm + ":area" && c.parentEffectId && c.sourceId && c.sourceId !== targetId)
    .map(c => ({ featureId: countercharm, casterId: c.sourceId, targetIds: [targetId],
      lifecycleId: c.parentEffectId + ":eco:" + targetId, facts: { element: "eco" } }));
}

export function changedEchoes(change) {
  const before = countercharmEchoes(change.before?.conditions, change.id, true);
  const after = countercharmEchoes(change.after?.conditions, change.id, true);
  const absent = list => entry => !list.some(other => other.lifecycleId === entry.lifecycleId);
  return [...before.filter(absent(after)).map(e => ({ ...e, mode: "end" })),
    ...countercharmEchoes(change.after?.conditions, change.id).filter(absent(before)).map(e => ({ ...e, mode: "start" }))];
}
