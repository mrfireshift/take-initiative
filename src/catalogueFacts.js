import { gestureFacts } from "./catalogueGesturesFacts.js";
import { guiding, chill, attackMarkFacts } from "./catalogueBellFacts.js";

// The recipients in the panel can be different from the ones whose HP, conditions
// or spell entries actually changed. Always read the coordinated result first.
const list = value => Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
const number = field => field?.present && Number.isFinite(field.value) ? field.value : null;
const hp = (row, key) => {
  const value = slot => key === "tempHp" && slot?.present === false ? 0 : number(slot);
  const before = value(row.beforeMetadata?.[key]), after = value(row.afterMetadata?.[key]);
  return before === null || after === null ? 0 : after - before;
};

// Only the subject's own pill remembers where the illusion was cast. This
// survives reconnection and undo without a timer or a separate scene object.
export function withPrisonOrigin(operations, items) {
  return operations.flatMap(op => {
    if (op.type !== "spell:upsert" || op.spellId !== "xanathar-prigione-mentale") return [op];
    return op.targetIds.map(id => {
      const position = items.get(id)?.position;
      const next = { ...op, targetIds: [id] };
      if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
        next.castContext = { ...op.castContext, prisonOrigin: { x: position.x, y: position.y } };
      }
      return next;
    });
  });
}

export function prisonBreach(payload, result, crossed) {
  if (payload?.spellId !== "xanathar-prigione-mentale" || !payload.instanceId
    || result?.status !== "applied" || result.duplicate) return null;
  const origins = {}, targetIds = [];
  for (const change of result.changes || result.commitResult?.changes || []) {
    if (!crossed?.includes(change.id)) continue;
    const matches = pill => pill.instanceId === payload.instanceId && pill.spellId === payload.spellId;
    const pill = list(change.before?.spells).find(matches);
    if (!pill || list(change.after?.spells).some(matches)) continue;
    if (pill.casterId && pill.casterId !== payload.casterId) continue;
    if (pill.castContext?.prisonOrigin) origins[change.id] = pill.castContext.prisonOrigin;
    targetIds.push(change.id);
  }
  return targetIds.length ? { targetIds, facts: { cue:"breach", breached:targetIds, origins } } : null;
}

// Change position under the two overlapping veils without touching visible.
// The spell may belong to a hidden token or a token hidden during the jump.
export function stepPace(frame, clock) {
  return { move: Math.round(frame * 1000 / 30) + (clock ? 350 : 0) };
}

// The action returns after its move was queued. A new clock reading here
// would shift a veil or a gate by the round trip of that confirmation.
export function stepStart(mutation, id, frame) {
  if (!Number.isFinite(frame) || !committedStep(mutation,id)) return {};
  const time = (mutation.commitResult?.visualMoves || mutation.visualMoves)?.find(m => m.id === id)?.at;
  return Number.isFinite(time) ? { stepStartAt:time - Math.round(frame * 1000 / 30) } : {};
}

export function committedStep(mutation, id) {
  if (!id || mutation?.status !== "applied" || mutation.duplicate) return false;
  const changes = mutation.sideEffectChanges || mutation.commitResult?.sideEffectChanges || [];
  return changes.some(change => {
    if (change.id !== id || change.type !== "token:teleport") return false;
    const from = change.beforePosition || change.before?.position;
    const to = change.afterPosition || change.after?.position;
    return Math.hypot(to?.x - from?.x, to?.y - from?.y) >= 1;
  });
}

export function catalogueFacts({ spellId, instanceId, casterId, targetIds, outcomes = {} }, mutation, direct) {
  const facts = { outcomes: {}, applied: [], damaged: [], healed: [], temporary: [], reduced: [],
    cleared: [], petrified: [], destroyed: [], active: false };
  // An instantaneous save can be resolved without an effects transaction at all.
  // Direct HP writes are captured from the drafts, and supplied only after success.
  if (mutation ? mutation.status !== "applied" || mutation.committed === false || mutation.duplicate : !direct) return facts;
  facts.outcomes = outcomes;
  if (committedStep(mutation, casterId)) facts.moved = true;
  const changes = [...(mutation?.changes || mutation?.commitResult?.changes || []), ...(direct || [])];
  const selected = new Set(targetIds);
  if (spellId === guiding || spellId === chill) return attackMarkFacts(changes, instanceId, casterId, selected, outcomes, spellId);
  for (const change of changes) {
    const id = change.id;
    if (!selected.has(id) && casterId !== id) continue;
    const matches = s => instanceId && s?.instanceId === instanceId && s.spellId === spellId && (!s.casterId || s.casterId === casterId);
    const observed = change.attackVisual;
    if (list(change.after?.spells).some(matches) ||
      (spellId === "tasha-scheggia-della-mente" && instanceId && observed?.sliver === instanceId)) facts.applied.push(id);
    if (id === casterId && (facts.applied.includes(id)
      || Object.values(change.after?.concentrations || {}).some(matches))) facts.active = true;
    const before = number(change.beforeMetadata?.hp), after = number(change.afterMetadata?.hp);
    const delta = hp(change,"hp"), buffer = hp(change,"tempHp");
    if (selected.has(id) && (delta < 0 || buffer < 0 || observed?.damaged === true)) facts.damaged.push(id);
    if (delta > 0 || observed?.healed === true) facts.healed.push(id);
    if (selected.has(id) && buffer > 0) facts.temporary.push(id);
    if (hp(change,"hpMax") < 0) facts.reduced.push(id);
    if (spellId === "disintegrate" && outcomes[id] === "failed" && before > 0 && after !== null && after <= 0)
      facts.destroyed.push(id);
    if (!selected.has(id)) continue;
    // Color Spray's blindness expires on its own turn boundary. Its rule
    // deliberately clears parentEffectId, so compare the actual new instance.
    if (spellId === "color-spray" && list(change.after?.conditions).some(c =>
      c.active !== false && c.condition === "Accecato" && (!c.spellId || c.spellId === spellId)
      && (!c.sourceId || c.sourceId === casterId)
      && (instanceId && c.parentEffectId === instanceId || (!c.parentEffectId && c.spellId === spellId && c.id
        && !list(change.before?.conditions).some(prev => prev.id === c.id && prev.active !== false)))))
      (facts.blinded ||= []).push(id);
    const prison = list(change.after?.spells).find(matches)?.castContext?.prisonOrigin;
    if (spellId === "xanathar-prigione-mentale" && prison) (facts.origins ||= {})[id] = prison;
    const removed = list(change.before?.conditions).filter(c => c.active !== false && c.id
      && !list(change.after?.conditions).some(next => next.id === c.id && next.active !== false
        && !(c.condition === "Indebolimento" && next.level < c.level)));
    const lifted = list(change.before?.spells).some(s => s.instanceId
      && !list(change.after?.spells).some(next => next.instanceId === s.instanceId));
    if (removed.length || lifted || hp(change,"hpMax") > 0 || hp(change,"exhaustion") < 0)
      facts.cleared.push(id);
    if (removed.some(c => /pietrificat|petrified/i.test(c.condition || c.name || c.conditionName || c.effectId || "")))
      facts.petrified.push(id);
  }
  return Object.assign(facts, gestureFacts({ spellId, instanceId, casterId, targetIds, outcomes }, mutation, direct));
}

export function visualHpWrite(id, before, after) {
  const health = meta => ({
    hp: { present: Number.isFinite(meta.hp), value: meta.hp },
    tempHp: { present: Number.isFinite(meta.tempHp), value: meta.tempHp },
  });
  return { id, beforeMetadata: health(before), afterMetadata: health(after) };
}

// A console attack uses its own event. The concentration's veil has a different
// lifecycle and must continue across both misses and hits.
export function touchFacts(result, casterId, targetId, outcome) {
  const facts = catalogueFacts({ spellId:"vampiric-touch", casterId, targetIds:[targetId],
    outcomes:{[targetId]:outcome} }, result);
  if (!["hit", "critical"].includes(outcome) || !facts.damaged.includes(targetId)) facts.healed = [];
  return { ...facts, cue: "touch" };
}
