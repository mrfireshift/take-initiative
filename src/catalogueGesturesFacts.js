import { ID } from "./constants.js";
import { gestures } from "./catalogueGestures.js";

const { flesh, crown, scatter, ward, blink, wind, stone, shield, pebble } = gestures;
const kinds = new Set(Object.values(gestures));
const list = a => Array.isArray(a) ? a : Array.isArray(a?.instances) ? a.instances : [];
const metadata = item => item?.metadata?.[ID + "/meta"];
const pills = (state, instanceId) => list(state?.conditions).filter(c => c?.active !== false &&
  instanceId && c?.parentEffectId === instanceId);
const valid = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const committed = result => result?.status === "applied" && !result.duplicate;
const changesOf = result => list(result?.changes ?? result?.commitResult?.changes ?? result?.plan?.changes);
const spells = state => list(state?.spells ?? state?.[ID + "/spells"]);
const teleports = result => list(result?.sideEffectChanges ?? result?.commitResult?.sideEffectChanges)
  .filter(c => c?.type === "token:teleport" && c.id);
const attack = result => ["hit","critical","miss"].includes(result);

function starCount(spell) {
  const uses = spell?.castContext?.uses;
  if (uses?.key === "stars" && Number.isInteger(uses.remaining) && [7,9,11].includes(uses.total)
    && uses.remaining > 0 && uses.remaining <= uses.total) return { stars:uses.remaining, total:uses.total };
}

// Unlike the last shot, undoing an earlier one restores a charge while
// keeping the same spell. Only this instance on its own caster can regain it.
export function refundedCrown(before, spell, owner) {
  if (spell?.spellId !== crown || !spell.instanceId || !owner || spell.casterId !== owner) return false;
  const prior = starCount(before.find(s => s?.instanceId === spell.instanceId
    && s.spellId === crown && s.casterId === owner));
  const after = starCount(spell);
  return !!prior && after?.total === prior.total && after.stars > prior.stars;
}

// Both a fresh commit and a reconnect must agree on which parts of the
// effect survive. Source of truth: the spell and its own linked conditions.
export function restoredGesture(spell, meta, itemId) {
  if (!spell?.instanceId || !itemId || !kinds.has(spell.spellId)) return {};
  const linked = pills(meta,spell.instanceId);
  const has = key => linked.some(c => c.effectId === key);
  if (spell.spellId === flesh) {
    if (has("flesh-to-stone-petrified")) return { bound:[itemId], statue:[itemId] };
    return has("flesh-to-stone-restrained") ? { bound:[itemId] } : {};
  }
  if (spell.casterId && spell.casterId !== itemId) return {};
  switch (spell.spellId) {
    case crown: return starCount(spell) || {};
    case ward:
      if (has("primordial-ward-immunity-fire")) return { ward:"fire" };
      return has("elemental-resistances") ? { ward:"resistance" } : {};
    case wind: case stone: return { mantle:has(spell.spellId === wind ? "wind-investiture" : "stone-investiture") };
    case shield: return { immune:has("invulnerability-immunity") };
    default: return {};
  }
}

export function gestureFacts({ spellId, instanceId, casterId, targetIds, outcomes = {} }, mutation, direct) {
  if (!kinds.has(spellId) || !casterId || (mutation ? !committed(mutation) : !direct)) return {};
  const ids = new Set(list(targetIds).filter(Boolean));
  if (spellId === scatter) {
    const transfers = {};
    for (const change of teleports(mutation)) {
      if (!ids.has(change.id) || ["passed","immune"].includes(outcomes[change.id])) continue;
      const from = change.beforePosition ?? change.before?.position;
      const to = change.afterPosition ?? change.after?.position;
      if (valid(from) && valid(to) && Math.hypot(to.x-from.x,to.y-from.y) >= 1)
        transfers[change.id] = { from, to };
    }
    return { selected:[...ids], transfers };
  }
  if (!instanceId) return {};
  const facts = {};
  for (const { id,after } of changesOf(mutation)) {
    if (spellId === flesh ? !ids.has(id) || ["passed","immune"].includes(outcomes[id]) : id !== casterId) continue;
    const spell = spells(after).find(s => s?.instanceId === instanceId && s.spellId === spellId
      && (!s.casterId || s.casterId === casterId));
    if (!spell) continue;
    if (spellId === pebble) return { charged:true };
    const active = restoredGesture(spell,after,id);
    if (spellId !== flesh) return active;
    if (active.bound) (facts.bound ||= []).push(id);
    if (active.statue) (facts.statue ||= []).push(id);
  }
  return facts;
}

// A naturally completed concentration replaces the linked condition with an
// independent, permanent one. Its new lifetime belongs to the stone alone.
export function permanentGestures(state, itemId) {
  return list(state?.conditions).filter(c => c?.active !== false && c?.type === "automatic"
    && c?.condition === "Pietrificato" && c.effectDetail === "Pietrificazione permanente da Carne in pietra."
    && /:parent-end:pietrificato$/i.test(c.id)).map(c => ({
    spellId:flesh, lifecycleId:"stone:" + c.id, casterId:itemId, targetIds:[itemId],
    facts:{ bound:[itemId], statue:[itemId], restoring:true },
  }));
}

function launchedStar(change, history) {
  const { actionId, instanceId, casterId, spellId } = history || {};
  if (spellId !== crown || actionId !== "crown-of-stars-launch" || !instanceId || casterId !== change.id) return;
  const matches = s => s?.spellId === crown && s.instanceId === instanceId && (!s.casterId || s.casterId === casterId);
  const before = starCount(spells(change.before).find(matches));
  const next = spells(change.after).find(matches);
  if (!before || (before.stars === 1 ? !!next : starCount(next)?.stars !== before.stars-1)) return;
  const entry = history.attacks?.[0], target = entry?.targetId || history.targetIds?.[0];
  const result = entry?.attackOutcome || history.attackOutcome;
  if (!target || !attack(result)) return;
  return { spellId, casterId, targetIds:[target], lifecycleId:instanceId, persistent:false,
    facts:{ cue:"launch", of:instanceId, slot:before.total-before.stars, outcomes:{ [target]:result } } };
}

// One-shot cues are emitted only by the coordinator of the committed change.
// No scheduled turn counters, no trigger on an ordinary refresh or replay.
export function gestureChanges(mutation, history) {
  if (!committed(mutation)) return [];
  const events = [];
  function add(event, name) {
    const eventId = [mutation.commandId,event.lifecycleId,name,...event.targetIds].filter(Boolean).join(":");
    // The last star, release or return survives deletion of the original spell.
    events.push({ ...event, eventId, ...(event.persistent === false ? { lifecycleId:eventId } : {}) });
  }
  for (const change of changesOf(mutation)) {
    const { id,before,after } = change;
    if (!id) continue;
    const shot = launchedStar(change,history);
    if (shot) add(shot,"launch");
    const previous = permanentGestures(before,id), current = permanentGestures(after,id);
    for (const entry of previous) if (!current.some(c => c.lifecycleId === entry.lifecycleId))
      add({ ...entry, mode:"end" },"clear");
    for (const entry of current) if (!previous.some(c => c.lifecycleId === entry.lifecycleId)) add(entry,"stone");
    for (const spell of spells(before)) {
      const { spellId, instanceId, casterId } = spell;
      if (![ward,blink,flesh].includes(spellId) || !instanceId || !casterId) continue;
      const next = spells(after).find(s => s?.instanceId === instanceId && s.spellId === spellId);
      const event = { spellId, casterId, targetIds:[id], lifecycleId:instanceId };
      if (spellId === blink && id === casterId) {
        const ethereal = spell.castContext?.blink?.plane === "ethereal";
        const plane = next?.castContext?.blink?.plane;
        if (!ethereal && plane === "ethereal") add({ ...event, persistent:false, facts:{ cue:"phase" } },"phase");
        if (ethereal && (plane === "material" || (!next && teleports(mutation).some(c => c.id === id))))
          add({ ...event, persistent:false, facts:{ cue:"resume" } },"resume");
      } else if (spellId === ward && id === casterId && next) {
        if (restoredGesture(spell,before,id).ward === "resistance" && restoredGesture(next,after,id).ward === "fire")
          add({ ...event, facts:{ ward:"fire" } },"fire");
      } else if (spellId === flesh) {
        const bound = pills(before,instanceId).find(c => c.effectId === "flesh-to-stone-restrained");
        if (!bound) continue;
        if (next && restoredGesture(next,after,id).statue)
          add({ ...event, facts:{ statue:[id] } },"statue");
        else if (!next && history?.activationId && history.targetId === id && history.outcome === "passed") {
          const marker = pills(before,instanceId).find(c => c.effectId === "flesh-to-stone-progress");
          const progress = bound.mechanics?.fleshToStoneProgress || marker?.mechanics?.fleshToStoneProgress;
          if (progress?.successes === 2) add({ ...event, persistent:false, facts:{ cue:"release" } },"release");
        }
      }
    }
  }
  return events;
}

// A condition, an ignored defense, zero incoming damage or another source
// of immunity cannot be turned into a blow against the adamant shell.
export function invulnerableHit(attackerId, target, row, actionId) {
  if (!attackerId || !actionId || !target?.id || row?.id !== target.id || !["hit","critical"].includes(row.outcome)) return;
  const meta = metadata(target);
  const spell = spells(meta).find(s => s.spellId === shield && restoredGesture(s,meta,target.id).immune);
  if (!spell || !list(row.damageComponents).some(c => c.defense === "immunity" && c.defenseSource === "effect"
    && (c.reactionInput ?? c.inputAmount) > 0 && c.amount === 0)) return;
  return { spellId:shield, casterId:target.id, targetIds:[attackerId], persistent:false,
    eventId:[actionId,spell.instanceId,"quench"].join(":"), facts:{ cue:"quench" } };
}

// For a confirmed throw by the bearer, who may not be the caster. A normal
// sling attack and an initial cast do not constitute a spent magic stone.
export function thrownPebble({ shooterId, targetId, outcome, actionId, spent } = {}) {
  if (!shooterId || !targetId || !actionId || spent !== true || !attack(outcome)) return;
  return { spellId:pebble, casterId:shooterId, targetIds:[targetId], persistent:false,
    eventId:actionId + ":pebble", facts:{ cue:"throw", outcomes:{ [targetId]:outcome } } };
}

// An undo may change a phase or restore one spent star without changing the
// spell's instance id. The renderer then adds only the missing local items.
export function missingGestureLayer(lifecycle, shown) {
  const { facts,spellId } = lifecycle;
  const present = rule => shown.some(layer => layer.gesture === rule);
  if (spellId === flesh)
    return ["bound","statue"].some(rule => facts?.[rule]?.some(id =>
      !shown.some(layer => layer.gesture === rule && layer.targetId === id)));
  if (spellId === ward) return !!facts?.ward && !present(facts.ward);
  if (spellId === crown && facts?.stars > 0) {
    for (let i=facts.total-facts.stars; i<facts.total; i++)
      if (!shown.some(layer => layer.gesture === "orbit" && layer.ember === i)) return true;
  }
  return false;
}

export function staleGesture(lifecycleId, entry, item) {
  const meta = metadata(item);
  if (!meta || !entry?.gesture) return false;
  if (lifecycleId.startsWith("stone:"))
    return !permanentGestures(meta,item.id).some(p => p.lifecycleId === lifecycleId);
  const spell = spells(meta).find(s => s?.instanceId === lifecycleId);
  if (!spell) return false; // The normal lifecycle end also owns the crossfade.
  const facts = restoredGesture(spell,meta,item.id);
  switch (entry.gesture) {
    case "orbit": return !(facts.stars > 0 && entry.ember >= facts.total-facts.stars && entry.ember < facts.total);
    case "fire": case "resistance": return facts.ward !== entry.gesture;
    case "bound": case "statue": return !facts[entry.gesture]?.includes(item.id);
    case "mantle": return !facts.mantle;
    case "adamant": return !facts.immune;
    default: return false;
  }
}
