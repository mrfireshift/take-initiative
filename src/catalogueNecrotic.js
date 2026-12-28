import { ID } from "./constants.js";
import { currentInitiativeTurnKey, initiativeTurnMarkOrdinal } from "./turnBoundaryCore.js";

const finger = "finger-of-death", flood = "xanathar-flusso-di-energia-negativa";
const effects = new Map([
  [finger, "finger-of-death-zombie"],
  [flood, "negative-energy-flood-zombie"],
]);
const meta = t => t?.metadata?.[ID + "/meta"];
const placed = t => t?.id && t.type === "IMAGE" && !t.attachedTo
  && Number.isFinite(t.position?.x) && Number.isFinite(t.position?.y);
const creature = t => placed(t) && t.layer === "CHARACTER";
const actor = id => String(id || "").replace(/::p\d+$/u, "");

// A "consume" reminder is informational. Reading it does not resolve it,
// remove a condition, create a zombie or advance the turn.
export function awakening(row) {
  const r = row?.resolution, a = r?.activation, e = r?.effect;
  const casterId = r?.source?.id, targetId = r?.target?.id;
  if (!casterId || !targetId || r.mode !== "consume" || a?.kind !== "deferred-effect"
    || e?.kind !== "condition" || !e.instanceId || e.targetId !== targetId
    || !a.turnKey || a.activationId !== row.activationId) return;
  const targets = row.targets || (row.target ? [row.target] : []);
  if (targets.length !== 1 || targets[0]?.id !== targetId) return;
  for (const [spellId, effectId] of effects) {
    const prefix = targetId + ":" + e.instanceId + ":deferred:" + effectId + ":turn-start:";
    if (row.activationId === prefix + a.turnKey) return {
      casterId, targetId, spellId, effectId, instanceId:e.instanceId,
      turnKey:a.turnKey, eventId:prefix + "rise", needsHumanoid:spellId === finger,
    };
  }
}

// A deferred notification can recur while the GM keeps the pill. Only the
// first actual occurrence of the source after the cast is the studio cue.
// Rebase a moved initiative entry in exactly the same way as the turn owner.
function nextTurn(state, appliedAt, casterId, key) {
  const order = state?.order;
  if (!Array.isArray(order) || !order.length || currentInitiativeTurnKey(state) !== key
    || actor(order[state.current]) !== casterId) return false;
  const match = /^(\d+):(\d+):(.+)$/u.exec(appliedAt?.turnKey || "");
  if (!match || Number(match[1]) < 1 || Number(match[1]) !== appliedAt?.round) return false;
  const from = initiativeTurnMarkOrdinal({round:appliedAt.round,index:Number(match[2]),actorId:match[3]},order);
  const to = (Number(state.round)-1)*order.length + Number(state.current);
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from || to-from > order.length) return false;
  for (let n=from+1;n<to;n++) if (actor(order[n%order.length]) === casterId) return false;
  return true;
}

export function awakeningAt(row, items, state) {
  const cue = awakening(row);
  if (!cue || !Array.isArray(items)) return;
  const { casterId, targetId, instanceId, spellId, effectId, turnKey } = cue;
  const victim = items.find(t => t.id === targetId);
  if (!creature(victim) || !creature(items.find(t => t.id === casterId))) return;
  const body = meta(victim), conditions = body?.conditions?.instances ?? body?.conditions;
  if (!Number.isFinite(body?.hp) || body.hp !== 0 || !Array.isArray(conditions)) return;
  const pill = conditions.find(c => c?.id === instanceId && c.active !== false);
  if (pill?.effectId !== effectId || pill.targetId !== targetId || pill.sourceId !== casterId
    || pill.spellId !== spellId || !nextTurn(state,pill.appliedAt,casterId,turnKey)) return;
  if (!Array.isArray(pill.deferredEffects) || !pill.deferredEffects.some(d =>
    d?.id === effectId && d.timing === "turn-start" && d.actor === "source"
    && d.anchor === "next-turn" && d.provenance?.spellId === spellId
    && d.provenance.casterId === casterId)) return;
  // PCs at 0 can be unconscious. Only the committed death qualifies.
  if (String(body.attitude || "").toLowerCase() === "pc"
    && !conditions.some(c => c?.condition === "Morto" && c.active !== false)) return;
  const kind = String(body.creatureType || body.creatureTypeName || body.creatureTypeLabel || "").trim();
  if (cue.needsHumanoid && kind && !/\bh?umanoid(?:e|i|s)?\b/iu.test(kind)) return;
  return cue;
}

export function riseVisual(row, items, state, humanoidConfirmed = false) {
  const cue = awakeningAt(row,items,state);
  if (!cue || (cue.needsHumanoid && humanoidConfirmed !== true)) return;
  const {spellId,casterId,targetId,eventId} = cue;
  return {spellId,casterId,targetIds:[targetId],eventId,persistent:false,
    facts:{cue:"rise",raised:[targetId]}};
}

// An ordinary plant is scenery, not a creature with an invented save.
// Only an existing selected image on the objects layer is an anchor.
export function plantVisual({ items, selected, casterId, confirmed, eventId }) {
  if (confirmed !== true || !eventId || !Array.isArray(selected) || selected.length !== 1
    || !Array.isArray(items) || !creature(items.find(t => t.id === casterId))) return;
  const prop = items.find(t => t.id === selected[0]);
  if (!placed(prop) || prop.layer !== "PROP" || prop.metadata?.[ID+"/spellBoardToken"]
    || prop.metadata?.[ID+"/spellStaticZone"] || meta(prop)?.inInitiative
    || meta(prop)?.hp != null || meta(prop)?.hpMax != null || meta(prop)?.initiativeCard) return;
  return {spellId:"blight",casterId,targetIds:[prop.id],eventId,persistent:false,
    facts:{cue:"plant",plants:[prop.id]}};
}
