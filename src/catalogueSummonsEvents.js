import { ID } from "./constants.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { summonScore } from "./catalogueSummons.js";
import { spellPresence } from "./spellPresenceCore.js";

const meta = item => item?.metadata?.[ID + "/meta"];
const array = value => Array.isArray(value) ? value : [];
const actorId = actor => actor?.tokenId || actor?.id;
const landed = value => value === "hit" || value === "critical";
const dead = item => Number.isFinite(meta(item)?.hp) && meta(item).hp <= 0;
export const summonActor = item => !!item?.id && item.layer === "CHARACTER" && !item.attachedTo
  && Number.isFinite(item.position?.x) && Number.isFinite(item.position?.y);
export const summonHp = item => meta(item)?.hp;

function links(casterId, spells) {
  const list = [];
  for (const pill of array(spells)) {
    const link = pill?.castContext?.summon ?? pill?.castContext?.summonVisual;
    if (!link || pill.casterId !== casterId || pill.active === false || pill.castContext.phase === "prepare") continue;
    // Unknown legacy visual hints never established a link in the old saves.
    if (!pill.castContext.summon && !summonScore(pill.spellId)?.forms.some(f => f.id === link.form)) continue;
    const presence = spellPresence("creature", pill, link.id);
    if (presence) list.push({
      spellId: presence.spellId, casterId, instanceId: presence.instanceId,
      summon: { id: presence.itemId, form: presence.form },
    });
  }
  return list;
}

export const summonLinks = item => links(item?.id, meta(item)?.[ID + "/spells"]);

function event(link, cue, key, targetId = link.summon.id, facts = {}, preview) {
  const { spellId, casterId, instanceId, summon } = link;
  return { spellId, casterId: ["arrival", "departure"].includes(cue) ? casterId : summon.id,
    targetIds: [targetId], lifecycleId: instanceId, eventId: [key, instanceId, cue, targetId].join(":"),
    mode: cue === "departure" ? "end" : "start", persistent: false, facts: { cue, summon, ...facts },
    ...(preview ? { preview } : {}) };
}

const close = meters => Number.isFinite(meters) && meters >= 0 && meters <= 1.5;

// For a tactile action or teleport declared by the GM. Measurements are taken
// again on confirmation. These facts never change HP, conditions or positions.
export function confirmedSummonAction(link, spirit, target, { key, meters, origin, beforeHp } = {}) {
  if (!key || !summonActor(spirit) || dead(spirit) || link.summon.id !== spirit.id) return;
  if (link.spellId === "tasha-evoca-folletto") {
    const destination = spirit.position;
    if (!Number.isFinite(origin?.x) || !Number.isFinite(origin?.y)
      || Math.hypot(destination.x - origin.x, destination.y - origin.y) < 1) return;
    return event(link, "step", key, spirit.id, { moved: true },
      { type: "circle", start: origin, end: destination, origin, destination });
  }
  if (link.spellId === "tasha-evoca-bestia-dombra" && link.summon.form === "fury")
    return event(link,"howl",key);
  if (!summonActor(target) || target.id === spirit.id || !close(meters)) return;
  if (link.summon.form === "metal") return event(link, "contact", key, target.id, { contact: true });
  if (link.spellId === "tasha-evoca-celestiale" && Number.isFinite(beforeHp)
    && Number.isFinite(summonHp(target)) && summonHp(target) > beforeHp) {
    return event(link, "touch", key, target.id, { healed: [target.id] });
  }
}

function strike(history) {
  const { actor, targets, attack, cause, spell } = history?.causality || {};
  const target = targets?.[0];
  const id = actorId(actor);
  if (!id || !target?.id || id === target.id || !landed(attack?.outcome)
    || (target.outcome && !landed(target.outcome))) return;
  const component = array(target.damageComponents ?? history.damageComponents)[0];
  return { id, targetId: target.id, outcome: attack.outcome, range: attack.range || attack.mode || cause?.range,
    type: component?.type, spell: !!(spell || cause?.spellId || ["spell", "cantrip"].includes(attack.source)) };
}

function attackMatches(link, hit) {
  if (!hit || hit.spell || hit.id !== link.summon.id) return false;
  const { form } = link.summon;
  if (form === "bone") return hit.range === "ranged" && hit.type === "necrotic";
  if (hit.range !== "melee") return false;
  if (form === "fury") return hit.type === "cold";
  if (form === "flame") return hit.type === "fire";
  return link.spellId === "tasha-evocare-bestia" && hit.type === "piercing";
}

// Only the mutation owner runs this hook. The live pill, not a local timer
// or a remembered cast, identifies the spirit after a reload or an undo.
export async function dispatchSummons(obr, emit, mutation, history, sceneEpoch, distance = summonDistance) {
  if (mutation?.status !== "applied" || mutation.duplicate || !mutation.commandId) return;
  const epoch = sceneEpoch ?? currentSceneEpoch();
  if (!isCurrentSceneEpoch(epoch)) return;
  const key = mutation.commandId;
  const hit = strike(history);
  const actors = new Set(hit ? [hit.id, hit.targetId] : []);
  const deaths = new Set();
  const starts = new Map();
  const removed = new Map();
  const added = new Set();
  for (const op of array(mutation.operations ?? mutation.plan?.operations)) {
    if (op.type !== "effects:tick-boundaries") continue;
    for (const b of array(op.boundaries)) {
      if (b.phase !== "start" || !b.actorId) continue;
      const id = b.actorId.replace(/::p\d+$/u, "");
      actors.add(id);
      starts.set(id, b.turnKey || key);
    }
  }
  for (const change of array(mutation.changes ?? mutation.plan?.changes)) {
    if (change.beforeMetadata?.hp?.value > 0 && change.afterMetadata?.hp?.value === 0) {
      actors.add(change.id);
      deaths.add(change.id);
    }
    const before = links(change.id, change.before?.spells);
    const after = links(change.id, change.after?.spells);
    const missing = list => link => !list.some(old => old.instanceId === link.instanceId);
    for (const link of before.filter(missing(after))) {
      removed.set(link.instanceId, link);
      actors.add(link.summon.id);
    }
    for (const link of after.filter(missing(before))) {
      added.add(link.instanceId);
      actors.add(link.summon.id);
    }
  }
  if (!actors.size) return;
  const items = await obr.scene.items.getItems(item =>
    actors.has(item.id) || summonLinks(item).some(link => actors.has(link.summon.id)));
  if (!isCurrentSceneEpoch(epoch)) return;
  const byId = new Map(items.filter(summonActor).map(t => [t.id, t]));
  const live = new Map(items.flatMap(summonLinks).map(link => [link.instanceId, link]));
  const send = message => emit({ ...message, sceneEpoch: epoch });
  const pending = [];
  for (const [id, link] of new Map([...removed, ...live])) {
    if (!summonScore(link.spellId)?.forms.some(f => f.id === link.summon.form)) continue;
    const spirit = byId.get(link.summon.id);
    if (!spirit || !actors.has(spirit.id)) continue;
    if (deaths.has(spirit.id) || !live.has(id)) {
      // If the spirit fell earlier, a later cleanup of the mage's pill is silent.
      if (deaths.has(spirit.id) || !dead(spirit)) pending.push(event(link, "departure", key));
      continue;
    }
    if (dead(spirit)) continue;
    if (added.has(id)) {
      pending.push(event(link, "arrival", key));
      continue;
    }
    const conditions = meta(spirit)?.conditions;
    if (link.summon.form === "star" && starts.has(spirit.id)
      && !hasEffectiveCondition(conditions?.instances ?? conditions, "Incapacitato")) {
      pending.push(event(link, "whisper", starts.get(spirit.id)));
    }
    if (attackMatches(link, hit) && byId.has(hit.targetId)) {
      pending.push(event(link, "attack", key, hit.targetId, { outcomes: { [hit.targetId]: hit.outcome } }));
    }
    if (link.summon.form === "metal" && hit?.targetId === spirit.id && hit.range === "melee" && byId.has(hit.id)) {
      const attacker = byId.get(hit.id);
      const meters = await distance(obr, spirit, attacker);
      if (close(meters)) pending.push(event(link, "contact", key, hit.id, { contact: true }));
    }
  }
  if (isCurrentSceneEpoch(epoch)) await Promise.all(pending.map(send));
}

export async function summonDistance(obr, a, b) {
  const { reactionDistanceFunction } = await import("./reactionSceneContext.js");
  const [dpi, scale] = await Promise.all([obr.scene.grid.getDpi(), obr.scene.grid.getScale()]);
  if (!(dpi > 0 && scale?.parsed?.multiplier > 0)) return null;
  return reactionDistanceFunction({ dpi, scale, squares: true })(a, b);
}
