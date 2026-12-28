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

// Druido 003, scena.py. The main and secondary healing accents are
// separated by 16 frames (Chalice) or 18 (Unicorn). The shared balm's
// accent is at F16. Keep the two events separate for their own audiences.
export function sendClassHealing(emit, events, primary, score) {
  const cue = score?.phases?.find(p => p.when === "healed" && Number.isFinite(p.accent));
  for (const event of events) {
    const gap = event.featureId === UNICORN_SPIRIT ? 18 : event.featureId === STARRY + "-calice" ? 16 : 0;
    if (!cue || !gap || !primary) {
      void emit(event).catch(() => {});
      continue;
    }
    void primary.then(sent => {
      if (!sent?.sent) return emit(event);
      const wait = (cue.at || 0) + cue.accent + gap - 16;
      // Owlbear uses the same relative wait without a shared host clock.
      return emit({ ...event, facts: { wait,
        ...(Number.isFinite(sent.startAt) ? { healingStart:sent.startAt } : {}) } });
    }).catch(() => {});
  }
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
