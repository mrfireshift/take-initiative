import { ID } from "./constants.js";
import { wizard } from "./wizardScores.js";
import { WARD_HP } from "./wizardOptions.js";

export const WIZARD_WARD_META_KEY = `${ID}/wizardWardVisual`;
export const FEATURE_STAYS_META_KEY = `${ID}/featureStays`;

// Mantieni replaces the rules instance, but the hold on the same creature is continuous.
export function wizardVisualLifecycle(featureId, instanceId, casterId, targetIds) {
  if (featureId !== wizard.gaze || !instanceId || !casterId || targetIds?.length !== 1 || !targetIds[0]) return instanceId;
  return `gaze:${JSON.stringify([casterId, targetIds[0]])}`;
}

const wardBalance = state => state?.resources?.[WARD_HP]?.current ?? null;
const mindId = state => state?.instances?.find(i => i.featureId === wizard.mind)?.instanceId;
const legacyWardId = id => `ward:${id}:existing`;

// Other VTT viewers can read a visual marker, but never the private resource pool.
// The marker is derived in the same item write, including the inverse History plan.
export function wizardVisualChanges(item, change, commandId) {
  const before = change.beforeMetadata?.classFeatureState?.value;
  const after = change.afterMetadata?.classFeatureState?.value;
  if (!before && !after) return [];
  const patches = [];
  const balance = wardBalance(before), next = wardBalance(after);
  const kept = item.metadata?.[WIZARD_WARD_META_KEY];
  if (balance !== next) {
    const previous = kept?.instanceId || (balance > 0 ? legacyWardId(item.id) : "");
    const instanceId = next > 0
      ? (balance > 0 && previous ? previous : `ward:${item.id}:${commandId}`)
      : "";
    change.wizardWard = { balance, next, previous, instanceId };
    const value = instanceId ? { instanceId, featureId: wizard.ward, targetId: item.id } : undefined;
    patches.push({ metadataKey: WIZARD_WARD_META_KEY, before: snapshot(kept), after: snapshot(value) });
  }
  const parent = mindId(before), current = mindId(after);
  const stays = item.metadata?.[FEATURE_STAYS_META_KEY];
  if (parent !== current && Array.isArray(stays)) {
    // Keep the last confirmed point for Undo. A closed placement is never a live loop.
    const updated = stays.map(stay => {
      if (stay.featureId !== wizard.mind) return stay;
      const parentId = stay.parentId || parent;
      if (!parentId || (parentId !== parent && parentId !== current)) return stay;
      return { ...stay, parentId, closed: parentId !== current };
    });
    if (updated.some((stay, i) => stay !== stays[i])) {
      patches.push({ metadataKey: FEATURE_STAYS_META_KEY, before: snapshot(stays), after: snapshot(updated) });
    }
  }
  return patches;
}

function snapshot(value) {
  return value === undefined ? { present: false } : { present: true, value };
}

export function visibleWard(item) {
  const kept = item.metadata?.[WIZARD_WARD_META_KEY];
  const current = wardBalance(item.metadata?.[ID + "/meta"]?.classFeatureState);
  if (current === 0) return null;
  if (kept?.featureId === wizard.ward) return kept;
  return current > 0 ? { instanceId: legacyWardId(item.id), featureId: wizard.ward, targetId: item.id } : null;
}
