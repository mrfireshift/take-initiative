import { ID } from "./constants.js";

const STATE = ID + "/state", META = ID + "/meta", SPELLS = ID + "/spells", CONCENTRATION = ID + "/concentration";
const list = v => Array.isArray(v) ? v : Array.isArray(v?.instances) ? v.instances : [];
const meta = item => item?.metadata?.[META];
const byId = (items,id) => items.find(t => t.id === id);
const character = t => t?.type === "IMAGE" && t.layer === "CHARACTER" && !t.attachedTo;
const active = s => s && s.active !== false && s.castContext?.phase !== "prepare";
const match = (s,{ spellId,casterId,lifecycleId }) => active(s) && !!lifecycleId && s.spellId === spellId
  && s.instanceId === lifecycleId && (s.casterId || s.source) === casterId && s.appliedAt
  && !s.appliedAt.turnKey && !s.appliedAt.actorId;
const applied = (item,call) => list(meta(item)?.[SPELLS]).some(s => match(s,call));

// No active order AND no character still marked as participating. The SDK
// can return a completely fresh scene with no state key. A failed read or
// a corrupt roster never authorises a private cue.
export function outsideState(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const state = metadata[STATE];
  return state === undefined || (Array.isArray(state?.order) && !state.order.length);
}

export const outsideActors = items => Array.isArray(items) &&
  !items.some(t => character(t) && meta(t)?.inInitiative === true);
export const assignedViewer = item => {
  const id = meta(item)?.assignedPlayer?.id;
  return typeof id === "string" && id.trim() ? id : "";
};

export function currentCharm(item, call) {
  return applied(item,call) && list(meta(item)?.conditions).some(c => active(c)
    && c.condition === "Affascinato" && c.parentEffectId === call.lifecycleId
    && (!c.spellId || c.spellId === call.spellId) && (!c.sourceId || c.sourceId === call.casterId));
}

// Filter the visual event itself, so a failed heal, an immune creature or a
// successful save never becomes a recipient, even on a channel with no video.
export function confirmedOutside(metadata, items, call) {
  const { spellId, casterId, lifecycleId, targetIds, zoneId, zoneKey, restoring, personal, facts } = call;
  if (!casterId || !lifecycleId || !outsideState(metadata) || !outsideActors(items)) return null;
  const caster = byId(items,casterId);
  if (!character(caster)) return null;
  let ids = [...new Set(targetIds)].filter(id => character(byId(items,id)));
  const result = { ...facts, outside:true, restoring:!!restoring };
  const has = (key,id) => Array.isArray(facts?.[key]) && facts[key].includes(id);
  const supported = id => (restoring || personal || has("applied",id)) && applied(byId(items,id),call);
  switch (spellId) {
    case "message":
    case "nondetection":
      if (ids.length !== 1 || !supported(ids[0]) || (spellId === "message" && (restoring || ids[0] === casterId))) return null;
      result.applied = ids;
      break;
    case "scrying": {
      const holds = Object.values(meta(caster)?.[CONCENTRATION] || {}).some(s =>
        active(s) && s.instanceId === lifecycleId && s.spellId === spellId && (!s.casterId || s.casterId === casterId)
        && !s.appliedAt?.turnKey && !s.appliedAt?.actorId);
      if (!holds || !(supported(casterId) || (facts?.active && !restoring && !personal))) return null;
      result.active = true;
      ids = [casterId];
      break;
    }
    case "tiny-hut": {
      const root = byId(items,zoneId);
      const zone = root?.metadata?.[zoneKey];
      if (!zoneId || !applied(caster,call) || !zone || zone.instanceId !== lifecycleId || zone.casterId !== casterId
          || zone.spellId !== spellId || (zone.role || "root") !== "root") return null;
      result.hut = true;
      ids = [];
      break;
    }
    case "prayer-of-healing":
      if (restoring || personal || ids.length > 6) return null;
      ids = ids.filter(id => has("healed",id));
      if (!ids.length) return null;
      break;
    case "animal-friendship":
      ids = ids.filter(id => (restoring || (has("applied",id) && facts?.outcomes?.[id] === "failed"))
        && currentCharm(byId(items,id),call));
      if (!ids.length) return null;
      result.charmed = result.applied = ids;
      break;
    default: return null;
  }
  return { targetIds:ids, facts:result };
}

export async function resolveOutside(api, call) {
  const [metadata,items] = await Promise.all([
    api.scene.getMetadata().catch(() => null), api.scene.items.getItems().catch(() => null),
  ]);
  return confirmedOutside(metadata,items,call);
}
