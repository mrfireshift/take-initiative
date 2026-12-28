import { HEALER } from "./clericHealing.js";
import { GUARDIAN_SPIRIT, STARRY, UNICORN_SPIRIT, shepherdSummon } from "./druidOptions.js";
import { ID } from "./constants.js";
import { guardianSpiritUpdates } from "./druidGuardian.js";

// A secondary heal may share the spell's HP write. Show it once, on the
// additional recipients only, after the executor has committed that write.
export function classHealingVisuals({ casterId, entries, primaryIds, healer, mutation, eventId, sceneEpoch }) {
  if (!casterId || !eventId || mutation?.duplicate) return [];
  const targets = new Map();
  for (const { item, change, unicorn, chalice } of entries || []) {
    const id = item?.id;
    if (!id || primaryIds.includes(id) || change?.mode !== "heal") continue;
    const featureId = unicorn ? UNICORN_SPIRIT : chalice ? STARRY + "-calice" : id === healer ? HEALER : "";
    if (!featureId) continue;
    const final = mutation?.changes?.find(row => row.id === id)?.afterMetadata?.hp?.value;
    // The area executor also has a direct HP path, with no coordinator HP patch.
    const after = mutation ? final : change.afterHP;
    if (!(after > change.hp)) continue;
    if (!targets.has(featureId)) targets.set(featureId, new Set());
    targets.get(featureId).add(id);
  }
  return [...targets].map(([featureId, ids]) => ({
    featureId, casterId, targetIds: [...ids], eventId: eventId + ":" + featureId, sceneEpoch, persistent: false,
  }));
}

export async function showGuardianHealing(api, emit, mutation, sceneEpoch) {
  const tick = mutation.operations?.find(op => op.type === "effects:tick-boundaries");
  if (!tick?.boundaries?.some(b => b.phase === "end")) return;
  const healed = mutation.changes?.filter(c => c.afterMetadata?.hp?.value > c.beforeMetadata?.hp?.value) || [];
  if (!healed.length) return;
  const items = await api.scene.items.getItems();
  const key = ID + "/meta";
  // The committed command retains the turn boundary, not the generated HP
  // operation. Check the same summon, aura and amount against the prior HP.
  const before = items.map(item => {
    const change = healed.find(c => c.id === item.id);
    if (!change || item.metadata?.[key]?.hp !== change.afterMetadata.hp.value) return item;
    return { ...item, metadata: { ...item.metadata, [key]: { ...item.metadata[key], hp: change.beforeMetadata.hp.value } } };
  });
  for (const { itemId, hp, hpIntent } of guardianSpiritUpdates(before, tick.boundaries, tick.targetIds)) {
    if (!healed.some(c => c.id === itemId && c.afterMetadata.hp.value === hp)) continue;
    const target = items.find(t => t.id === itemId);
    const casterId = shepherdSummon(target?.metadata?.[key])?.sourceId;
    if (!casterId) continue;
    await emit({ featureId: GUARDIAN_SPIRIT, casterId, targetIds: [itemId],
      eventId: hpIntent.eventId + ":" + itemId, sceneEpoch, persistent: false });
  }
}
