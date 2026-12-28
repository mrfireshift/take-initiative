// VFX-D3 (a): pure reconciliation plan for matched spell/feature visuals after Undo.
// Extracts what Undo removed (cast undone -> clean removal, no end/outro clip) and what Undo
// restored (end/removal/concentration break undone -> unlock and rehydrate persistent loops).
import { cubeStay, spiritStay } from "./druidOptions.js";
import { changedEchoes } from "./classCatalogueFacts.js";
import { refundedCrown } from "./catalogueGesturesFacts.js";
import { refundedMeteor } from "./catalogueMeteors.js";
import { ID } from "./constants.js";
import { GROUND, groundRemains } from "./catalogueGround.js";
import { CLASS_FEATURE_STATE_FIELD } from "./classFeatureCore.js";
import { heldSpells } from "./elementScores.js";
import {
  FEATURE_COPY_META_KEY,
  FEATURE_KEPT_META_KEY,
  FEATURE_PLACE_META_KEY,
  FEATURE_SPENT_META_KEY,
  FEATURE_STAYS_META_KEY,
  WIZARD_WARD_META_KEY,
} from "./embersVisualRehydrationCore.js";
import { directionFor } from "./spellDirection.js";
import { wildShapePills } from "./wildShapeVisual.js";
import { wizardVisualLifecycle } from "./wizardVisualState.js";

export const EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE = "embers-matched-undo";

const SPELL_BOARD_TOKEN_KEY = `${ID}/spellBoardToken`;
const SPELL_AURA_KEY = `${ID}/spellAura`;
const FLAME_THROWN_KEY = `${ID}/flameThrown`;
const LIGHT_VISUAL_KEY = `${ID}/lightVisual`;
const GUIDANCE_SPENT_KEY = `${ID}/guidanceSpent`;
const SPELL_SOURCE_KEY = `${ID}/spellSource`;

const text = (value) => String(value || "").trim();
const listValue = (value) => (Array.isArray(value) ? value : []);

function metadataValue(snapshot) {
  if (snapshot && typeof snapshot === "object" && snapshot.present === true) {
    return snapshot.value;
  }
  return snapshot;
}

function stateInstances(snapshot, casterId) {
  const value = metadataValue(snapshot);
  return listValue(value?.instances).map(instance => instance && ({
    ...instance, instanceId: wizardVisualLifecycle(instance.featureId, instance.instanceId, casterId, instance.targetIds),
  }));
}

function concentrationEntries(value) {
  return value && typeof value === "object" ? Object.values(value) : [];
}

function conditionInstances(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.instances)) return value.instances;
  return [];
}

function normalizeIdList(values) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value))
      .filter(Boolean),
  ));
}

function sameInstance(left, right) {
  const wanted = text(left?.instanceId);
  return !!wanted && wanted === text(right?.instanceId);
}

function diffIds(fromList, toList) {
  const toSet = new Set(normalizeIdList(toList));
  return normalizeIdList(fromList).filter((id) => !toSet.has(id));
}

function addEntry(map, {
  lifecycleId,
  casterId = "",
  targetIds = [],
  partial = true,
} = {}) {
  const normalized = text(lifecycleId);
  if (!normalized) return;
  const existing = map.get(normalized) || {
    lifecycleId: normalized,
    casterId: text(casterId),
    targetIds: new Set(),
    partial: true,
  };
  if (!existing.casterId && casterId) existing.casterId = text(casterId);
  for (const id of normalizeIdList(targetIds)) existing.targetIds.add(id);
  existing.partial = existing.partial && partial === true;
  map.set(normalized, existing);
}

function finalizeMap(map) {
  return [...map.values()].map((entry) => ({
    lifecycleId: entry.lifecycleId,
    ...(entry.casterId ? { casterId: entry.casterId } : {}),
    targetIds: [...entry.targetIds],
    partial: entry.partial,
  }));
}

function itemVisualLifecycle(item, { zoneMetaKey = "", isSpellVisual = () => true, isFeatureVisual = () => true } = {}) {
  if (!item || typeof item !== "object") return null;
  const zone = zoneMetaKey ? item.metadata?.[zoneMetaKey] : null;
  if (zone && text(zone.parentInstanceId || zone.instanceId)) {
    const spellId = text(zone.spellId);
    if (!spellId || isSpellVisual(spellId)) {
      return {
        lifecycleId: text(zone.parentInstanceId || zone.instanceId),
        casterId: text(zone.casterId),
        targetIds: [],
        partial: false,
      };
    }
  }
  const aura = item.metadata?.[SPELL_AURA_KEY];
  if (aura && text(aura.instanceId) && (!text(aura.spellId) || isSpellVisual(text(aura.spellId)))) {
    return {
      lifecycleId: text(aura.instanceId),
      casterId: text(aura.casterId),
      targetIds: [],
      partial: false,
    };
  }
  const piece = item.metadata?.[SPELL_BOARD_TOKEN_KEY];
  if (piece && text(piece.instanceId) && (!text(piece.spellId) || isSpellVisual(text(piece.spellId)))) {
    return {
      lifecycleId: text(piece.instanceId),
      casterId: text(piece.casterId),
      targetIds: [],
      partial: false,
    };
  }
  const copy = item.metadata?.[FEATURE_COPY_META_KEY];
  if (copy && text(copy.instanceId)) {
    const featureId = text(copy.featureId);
    if (!featureId || isFeatureVisual(featureId)) {
      return {
        lifecycleId: text(copy.instanceId),
        casterId: text(copy.sourceId),
        targetIds: item.id ? [text(item.id)] : [],
        partial: true,
      };
    }
  }
  return null;
}

function activeHeldConditions(conditions) {
  return conditionInstances(conditions).filter((c) => c?.id && c.active !== false && heldSpells.has(c.effectId));
}

function activeHarmConditions(conditions) {
  return conditionInstances(conditions).filter((c) => (
    c?.id && c.active !== false && c.effectId === "harm-reduction" && c.spellId === "harm"
  ));
}

export function extractUndoVisualReconciliation(mutation, {
  isSpellVisual = () => true,
  isFeatureVisual = () => true,
  zoneMetaKey = "",
} = {}) {
  if (String(mutation?.status || "") !== "applied") {
    return { removed: [], restored: [], rehydrate: false, tokenIds: [] };
  }
  const changes = Array.isArray(mutation?.changes)
    ? mutation.changes
    : Array.isArray(mutation?.plan?.changes)
      ? mutation.plan.changes
      : [];
  const sideEffects = Array.isArray(mutation?.undoSideEffects)
    ? mutation.undoSideEffects
    : Array.isArray(mutation?.plan?.undoSideEffects)
      ? mutation.plan.undoSideEffects
      : [];
  const lifecycleEntries = Array.isArray(mutation?.lifecycle)
    ? mutation.lifecycle
    : Array.isArray(mutation?.plan?.lifecycle)
      ? mutation.plan.lifecycle
      : [];

  const removed = new Map();
  const restored = new Map();
  const tokenIds = new Set();
  let rehydrate = false;

  function processExternalMetadataDiff(id, key, beforeVal, afterVal) {
    if ([FEATURE_PLACE_META_KEY, FEATURE_KEPT_META_KEY, WIZARD_WARD_META_KEY].includes(key)) {
      const beforeId = text(beforeVal?.instanceId);
      const afterId = text(afterVal?.instanceId);
      if (beforeId && beforeId !== afterId) {
        addEntry(removed, { lifecycleId: beforeId, casterId: id, partial: false });
      }
      if (afterId && afterId !== beforeId) {
        addEntry(restored, { lifecycleId: afterId, casterId: id, partial: false });
      }
    } else if (key === FEATURE_STAYS_META_KEY) {
      const beforeStays = listValue(beforeVal).filter(s => !s.closed);
      const afterStays = listValue(afterVal).filter(s => !s.closed);
      const beforeIds = new Set(beforeStays.map((s) => text(s?.instanceId)).filter(Boolean));
      const afterIds = new Set(afterStays.map((s) => text(s?.instanceId)).filter(Boolean));
      for (const stay of beforeStays) {
        const stayId = text(stay?.instanceId);
        if (stayId && !afterIds.has(stayId)) addEntry(removed, { lifecycleId: stayId, casterId: id, partial: false });
      }
      for (const stay of afterStays) {
        const stayId = text(stay?.instanceId);
        if (stayId && !beforeIds.has(stayId)) addEntry(restored, { lifecycleId: stayId, casterId: id, partial: false });
      }
    } else if ([FLAME_THROWN_KEY, GUIDANCE_SPENT_KEY, FEATURE_SPENT_KEY].includes(key)) {
      const beforeSpent = text(beforeVal);
      const afterSpent = text(afterVal);
      if (beforeSpent && beforeSpent !== afterSpent) {
        addEntry(restored, { lifecycleId: beforeSpent, casterId: id, partial: false });
      }
      if (afterSpent && afterSpent !== beforeSpent) {
        addEntry(removed, { lifecycleId: afterSpent, casterId: id, partial: false });
      }
    } else if (key === LIGHT_VISUAL_KEY) {
      const beforeId = text(beforeVal?.instanceId);
      const afterId = text(afterVal?.instanceId);
      if (beforeId && (!afterId || afterVal?.covered)) {
        addEntry(removed, { lifecycleId: beforeId, casterId: id, partial: false });
      }
      if (afterId && !afterVal?.covered) {
        addEntry(restored, { lifecycleId: afterId, casterId: id, partial: false });
      }
    } else if (key === SPELL_SOURCE_KEY) {
      if (beforeVal?.covered && !afterVal?.covered) rehydrate = true;
    }
  }

  for (const change of changes) {
    const itemId = text(change?.id);
    if (itemId) tokenIds.add(itemId);

    const beforeSpells = listValue(change?.before?.spells);
    const afterSpells = listValue(change?.after?.spells);
    const beforeSpellIds = new Set(beforeSpells.map((s) => text(s?.instanceId)).filter(Boolean));
    const afterSpellIds = new Set(afterSpells.map((s) => text(s?.instanceId)).filter(Boolean));
    for (const spell of beforeSpells) {
      const lifecycleId = text(spell?.instanceId);
      const spellId = text(spell?.spellId);
      if (!lifecycleId || afterSpellIds.has(lifecycleId) || !isSpellVisual(spellId)) continue;
      addEntry(removed, { lifecycleId, casterId: spell?.casterId || itemId, targetIds: [itemId], partial: true });
      if (spell?.casterId) tokenIds.add(text(spell.casterId));
    }
    for (const spell of afterSpells) {
      const lifecycleId = text(spell?.instanceId);
      const spellId = text(spell?.spellId);
      if (!lifecycleId || !isSpellVisual(spellId)) continue;
      if (beforeSpellIds.has(lifecycleId) && !refundedCrown(beforeSpells, spell, itemId)
        && !refundedMeteor(beforeSpells,spell,itemId)) continue;
      addEntry(restored, { lifecycleId, casterId: spell?.casterId || itemId, targetIds: [itemId], partial: true });
      if (spell?.casterId) tokenIds.add(text(spell.casterId));
    }

    const beforeConcs = concentrationEntries(change?.before?.concentrations);
    const afterConcs = concentrationEntries(change?.after?.concentrations);
    for (const beforeEntry of beforeConcs) {
      const lifecycleId = text(beforeEntry?.instanceId);
      const spellId = text(beforeEntry?.spellId);
      if (!lifecycleId || !isSpellVisual(spellId)) continue;
      const afterEntry = afterConcs.find((entry) => sameInstance(beforeEntry, entry));
      if (afterEntry) {
        const lostTargets = diffIds(beforeEntry?.targets, afterEntry?.targets);
        if (lostTargets.length) {
          addEntry(removed, { lifecycleId, casterId: itemId, targetIds: lostTargets, partial: true });
          for (const id of lostTargets) tokenIds.add(id);
        }
      } else {
        const targets = normalizeIdList(beforeEntry?.targets);
        addEntry(removed, { lifecycleId, casterId: itemId, targetIds: targets, partial: false });
        for (const id of targets) tokenIds.add(id);
      }
    }
    for (const afterEntry of afterConcs) {
      const lifecycleId = text(afterEntry?.instanceId);
      const spellId = text(afterEntry?.spellId);
      if (!lifecycleId || !isSpellVisual(spellId)) continue;
      const beforeEntry = beforeConcs.find((entry) => sameInstance(afterEntry, entry));
      if (beforeEntry) {
        const gainedTargets = diffIds(afterEntry?.targets, beforeEntry?.targets);
        if (gainedTargets.length) {
          addEntry(restored, { lifecycleId, casterId: itemId, targetIds: gainedTargets, partial: true });
          for (const id of gainedTargets) tokenIds.add(id);
        }
      } else {
        const targets = normalizeIdList(afterEntry?.targets);
        addEntry(restored, { lifecycleId, casterId: itemId, targetIds: targets, partial: false });
        for (const id of targets) tokenIds.add(id);
      }
    }

    for (const placed of [spiritStay,cubeStay]) {
      const from=placed(change?.before?.conditions),to=placed(change?.after?.conditions);
      if (from?.instanceId===to?.instanceId) continue;
      if (from) addEntry(removed,{lifecycleId:from.instanceId,casterId:itemId,partial:false});
      if (to) addEntry(restored,{lifecycleId:to.instanceId,casterId:itemId,partial:false});
    }
    for (const echo of changedEchoes(change)) {
      if (!isFeatureVisual(echo.featureId)) continue;
      tokenIds.add(echo.casterId);
      addEntry(echo.mode === "end" ? removed : restored, { ...echo, partial: false });
    }
    const beforeShapes = wildShapePills(change?.before?.conditions);
    const afterShapes = wildShapePills(change?.after?.conditions);
    const beforeShapeIds = new Set(beforeShapes.map((p) => text(p.parentEffectId || p.id)).filter(Boolean));
    const afterShapeIds = new Set(afterShapes.map((p) => text(p.parentEffectId || p.id)).filter(Boolean));
    for (const pill of beforeShapes) {
      const lifecycleId = text(pill.parentEffectId || pill.id);
      if (!lifecycleId || afterShapeIds.has(lifecycleId) || !isFeatureVisual(pill.effectId)) continue;
      addEntry(removed, { lifecycleId, casterId: itemId, targetIds: [itemId], partial: false });
    }
    for (const pill of afterShapes) {
      const lifecycleId = text(pill.parentEffectId || pill.id);
      if (!lifecycleId || beforeShapeIds.has(lifecycleId) || !isFeatureVisual(pill.effectId)) continue;
      addEntry(restored, { lifecycleId, casterId: itemId, targetIds: [itemId], partial: false });
    }

    const beforeHeld = activeHeldConditions(change?.before?.conditions);
    const afterHeld = activeHeldConditions(change?.after?.conditions);
    const beforeHeldIds = new Set(beforeHeld.map((c) => text(c.id)));
    const afterHeldIds = new Set(afterHeld.map((c) => text(c.id)));
    for (const cond of beforeHeld) {
      if (afterHeldIds.has(text(cond.id))) continue;
      const spellId = heldSpells.get(cond.effectId);
      if (!spellId || !isSpellVisual(spellId)) continue;
      addEntry(removed, { lifecycleId: `${cond.id}:film`, casterId: cond.sourceId || itemId, targetIds: [itemId], partial: true });
      if (cond.parentEffectId) {
        addEntry(removed, { lifecycleId: cond.parentEffectId, casterId: cond.sourceId || itemId, targetIds: [itemId], partial: true });
      }
    }
    for (const cond of afterHeld) {
      if (beforeHeldIds.has(text(cond.id))) continue;
      const spellId = heldSpells.get(cond.effectId);
      if (!spellId || !isSpellVisual(spellId)) continue;
      addEntry(restored, { lifecycleId: `${cond.id}:film`, casterId: cond.sourceId || itemId, targetIds: [itemId], partial: true });
    }

    const beforeHarm = activeHarmConditions(change?.before?.conditions);
    const afterHarm = activeHarmConditions(change?.after?.conditions);
    const beforeHarmIds = new Set(beforeHarm.map((c) => text(c.id)));
    const afterHarmIds = new Set(afterHarm.map((c) => text(c.id)));
    for (const cond of beforeHarm) {
      if (afterHarmIds.has(text(cond.id)) || !isSpellVisual("harm")) continue;
      addEntry(removed, { lifecycleId: cond.id, casterId: cond.sourceId || itemId, targetIds: [itemId], partial: false });
    }
    for (const cond of afterHarm) {
      if (beforeHarmIds.has(text(cond.id)) || !isSpellVisual("harm")) continue;
      addEntry(restored, { lifecycleId: cond.id, casterId: cond.sourceId || itemId, targetIds: [itemId], partial: false });
    }

    const beforeTempHp = Number(metadataValue(change?.beforeMetadata?.tempHp)) || 0;
    const afterTempHp = Number(metadataValue(change?.afterMetadata?.tempHp)) || 0;
    if (beforeTempHp <= 0 && afterTempHp > 0) rehydrate = true;

    const beforeFeatures = stateInstances(change?.beforeMetadata?.[CLASS_FEATURE_STATE_FIELD], itemId);
    const afterFeatures = stateInstances(change?.afterMetadata?.[CLASS_FEATURE_STATE_FIELD], itemId);
    for (const feature of beforeFeatures) {
      const lifecycleId = text(feature?.instanceId);
      const featureId = text(feature?.featureId);
      if (!lifecycleId || !featureId || directionFor(featureId)?.shapes || !isFeatureVisual(featureId)) continue;
      const afterFeature = afterFeatures.find((entry) => sameInstance(feature, entry));
      if (afterFeature) {
        const lostTargets = diffIds(feature?.targetIds, afterFeature?.targetIds);
        if (lostTargets.length) {
          addEntry(removed, { lifecycleId, casterId: itemId, targetIds: lostTargets, partial: true });
          for (const id of lostTargets) tokenIds.add(id);
        }
      } else {
        const targets = normalizeIdList(feature?.targetIds?.length ? feature.targetIds : [itemId]);
        addEntry(removed, { lifecycleId, casterId: itemId, targetIds: targets, partial: false });
        for (const id of targets) tokenIds.add(id);
      }
    }
    for (const feature of afterFeatures) {
      const lifecycleId = text(feature?.instanceId);
      const featureId = text(feature?.featureId);
      if (!lifecycleId || !featureId || directionFor(featureId)?.shapes || !isFeatureVisual(featureId)) continue;
      const beforeFeature = beforeFeatures.find((entry) => sameInstance(feature, entry));
      if (beforeFeature) {
        const gainedTargets = diffIds(feature?.targetIds, beforeFeature?.targetIds);
        if (gainedTargets.length) {
          addEntry(restored, { lifecycleId, casterId: itemId, targetIds: gainedTargets, partial: true });
          for (const id of gainedTargets) tokenIds.add(id);
        }
      } else {
        const targets = normalizeIdList(feature?.targetIds?.length ? feature.targetIds : [itemId]);
        addEntry(restored, { lifecycleId, casterId: itemId, targetIds: targets, partial: false });
        for (const id of targets) tokenIds.add(id);
      }
    }

    if (change?.metadataFields?.[GROUND]) {
      const remains = fields => groundRemains({ id:itemId, metadata:{
        [ID + "/meta"]:{ [GROUND]:metadataValue(fields?.[GROUND]) },
      } });
      const before = remains(change.beforeMetadata), after = remains(change.afterMetadata);
      for (const row of before) if (!after.some(next => next.lifecycleId === row.lifecycleId))
        addEntry(removed, { lifecycleId:row.lifecycleId, casterId:itemId, partial:false });
      for (const row of after) {
        const old = before.find(prev => prev.lifecycleId === row.lifecycleId);
        if (!old || old.facts.clearedCells.join(",") !== row.facts.clearedCells.join(","))
          addEntry(restored,{ lifecycleId:row.lifecycleId, casterId:itemId, partial:false });
      }
    }
    if (change?.metadataFields?.wildfireFlames) {
      processExternalMetadataDiff(itemId,FEATURE_STAYS_META_KEY,
        metadataValue(change.beforeMetadata?.wildfireFlames),metadataValue(change.afterMetadata?.wildfireFlames));
    }
    for (const ext of listValue(change?.externalMetadata)) {
      processExternalMetadataDiff(
        itemId,
        text(ext?.metadataKey),
        metadataValue(ext?.before),
        metadataValue(ext?.after),
      );
    }
    if (change?.lifecycle) {
      const beforeItem = change.lifecycle.before || null;
      const afterItem = change.lifecycle.after || null;
      if (beforeItem && !afterItem) {
        const info = itemVisualLifecycle(beforeItem, { zoneMetaKey, isSpellVisual, isFeatureVisual });
        if (info) {
          addEntry(removed, info);
          if (info.casterId) tokenIds.add(info.casterId);
        }
      } else if (afterItem && !beforeItem) {
        const info = itemVisualLifecycle(afterItem, { zoneMetaKey, isSpellVisual, isFeatureVisual });
        if (info) {
          addEntry(restored, info);
          if (info.casterId) tokenIds.add(info.casterId);
        }
      }
    }
  }

  for (const life of lifecycleEntries) {
    const id = text(life?.id);
    if (id) tokenIds.add(id);
    const beforeItem = life?.before || null;
    const afterItem = life?.after || null;
    if (beforeItem && !afterItem) {
      const info = itemVisualLifecycle(beforeItem, { zoneMetaKey, isSpellVisual, isFeatureVisual });
      if (info) {
        addEntry(removed, info);
        if (info.casterId) tokenIds.add(info.casterId);
      }
    } else if (afterItem && !beforeItem) {
      const info = itemVisualLifecycle(afterItem, { zoneMetaKey, isSpellVisual, isFeatureVisual });
      if (info) {
        addEntry(restored, info);
        if (info.casterId) tokenIds.add(info.casterId);
      }
    }
  }

  for (const sideEffect of sideEffects) {
    const type = text(sideEffect?.type);
    const id = text(sideEffect?.id);
    if (id) tokenIds.add(id);
    if (type === "item") {
      if (sideEffect.expected && !sideEffect.restore) {
        const info = itemVisualLifecycle(sideEffect.expected, { zoneMetaKey, isSpellVisual, isFeatureVisual });
        if (info) {
          addEntry(removed, info);
          if (info.casterId) tokenIds.add(info.casterId);
        }
      } else if (sideEffect.restore && !sideEffect.expected) {
        const info = itemVisualLifecycle(sideEffect.restore, { zoneMetaKey, isSpellVisual, isFeatureVisual });
        if (info) {
          addEntry(restored, info);
          if (info.casterId) tokenIds.add(info.casterId);
        }
      }
      continue;
    }
    if (type === "static-zone-move" || type === "static-zone-reorient") {
      const instanceId = text(sideEffect?.instanceId);
      if (instanceId) {
        addEntry(restored, { lifecycleId: instanceId, partial: false });
        rehydrate = true;
      }
      continue;
    }
    if (type !== "metadata") continue;
    processExternalMetadataDiff(
      id,
      text(sideEffect?.metadataKey),
      metadataValue(sideEffect?.expected),
      metadataValue(sideEffect?.restore),
    );
  }

  const removedList = finalizeMap(removed);
  const restoredList = finalizeMap(restored);
  if (removedList.length > 0 || restoredList.length > 0) rehydrate = true;

  return {
    removed: removedList,
    restored: restoredList,
    rehydrate,
    tokenIds: [...tokenIds],
  };
}

// Extracts visual lifecycle IDs of zones or spell board tokens restored by a native host Undo
// (items that appear in an onChange event with origin === "undo").
export function undoRestoredZoneLifecycleIds(items, addedIds, {
  zoneMetaKey = "",
  isSpellVisual = () => true,
  isFeatureVisual = () => true,
} = {}) {
  const added = addedIds ? new Set(normalizeIdList(addedIds)) : null;
  const ids = new Set();
  for (const item of listValue(items)) {
    const itemId = text(item?.id);
    if (!itemId || (added && !added.has(itemId))) continue;
    const info = itemVisualLifecycle(item, { zoneMetaKey, isSpellVisual, isFeatureVisual });
    if (info?.lifecycleId) ids.add(info.lifecycleId);
  }
  return [...ids];
}
