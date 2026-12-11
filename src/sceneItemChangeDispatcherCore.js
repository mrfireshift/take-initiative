import { ACTIVE_TURN_LABEL_META, ID } from "./constants.js";

const META_KEY = ID + "/meta";
const SPELLS_META_KEY = ID + "/spells";
const CONCENTRATION_META_KEY = ID + "/concentration";
const CONDITION_WIDGET_META = ID + "/condWidgetOf";
const CONCENTRATION_WIDGET_META = ID + "/concWidgetOf";
const HP_BAR_META = ID + "/hpbar";
const HP_TEXT_META = ID + "/hptext";
const SPELL_AURA_META = ID + "/spellAura";
const CLASS_FEATURE_AURA_META = ID + "/classFeatureAura";
const CUSTOM_AURA_META = ID + "/customAura";
const STATIC_SPELL_ZONE_META = ID + "/spellStaticZone";
const AOE_AREA_META = ID + "/aoeArea";
const REMINDER_RESOLUTIONS_META_FIELD = "reminderResolutions";

export const TRACKER_LOCAL_METADATA_KEYS = new Set([
  "hp",
  "hpMax",
  "tempHp",
  "tempHpSource",
  "conditions",
  SPELLS_META_KEY,
  CONCENTRATION_META_KEY,
  "legendary",
  "legendaryResistances",
  "initTouched",
  "elevation",
  "climbing",
  "customAuras",
]);

const DERIVED_ITEM_METADATA_KEYS = new Set([
  ACTIVE_TURN_LABEL_META,
  CONDITION_WIDGET_META,
  CONCENTRATION_WIDGET_META,
  HP_BAR_META,
  HP_TEXT_META,
  SPELL_AURA_META,
  CLASS_FEATURE_AURA_META,
  CUSTOM_AURA_META,
  STATIC_SPELL_ZONE_META,
  AOE_AREA_META,
]);

function fingerprint(value) {
  const seen = new WeakSet();
  const json = JSON.stringify(value, (_key, current) => {
    if (!current || typeof current !== "object") return current;
    if (seen.has(current)) return "[Circular]";
    seen.add(current);
    if (Array.isArray(current)) return current;
    return Object.keys(current).sort().reduce((result, key) => {
      result[key] = current[key];
      return result;
    }, {});
  });
  return json === undefined ? "undefined" : json;
}

function metadataObject(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function hasCanonicalHP(snapshot) {
  const meta = snapshot?.item?.metadata?.[META_KEY] || {};
  return meta.hp !== undefined && meta.hp !== null
    || meta.hpMax !== undefined && meta.hpMax !== null;
}

function hasQuickActions(snapshot) {
  const actions = snapshot?.item?.metadata?.[META_KEY]?.initiativeCard?.quickActions;
  return Array.isArray(actions) && actions.length > 0;
}

function derivedItemKind(item) {
  const metadata = metadataObject(item?.metadata);
  for (const key of DERIVED_ITEM_METADATA_KEYS) {
    if (!metadata[key]) continue;
    if (key === ACTIVE_TURN_LABEL_META) return "active-label";
    if (key === CONDITION_WIDGET_META || key === CONCENTRATION_WIDGET_META) {
      return "effects-widget";
    }
    if (key === HP_BAR_META || key === HP_TEXT_META) return "hp-widget";
    if (
      key === SPELL_AURA_META
      || key === CLASS_FEATURE_AURA_META
      || key === CUSTOM_AURA_META
    ) return "aura-visual";
    if (key === STATIC_SPELL_ZONE_META || key === AOE_AREA_META) return "zone-visual";
  }
  return null;
}

function changedMetadataSignatures(pluginMeta) {
  const meta = metadataObject(pluginMeta);
  return Object.fromEntries(
    Object.keys(meta).sort().map((key) => [key, fingerprint(meta[key])]),
  );
}

export function changedSceneItemMetadataKeys(beforeSnapshot, afterSnapshot) {
  const before = metadataObject(beforeSnapshot?.metadataSignatures);
  const after = metadataObject(afterSnapshot?.metadataSignatures);
  return new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ].filter((key) => before[key] !== after[key]));
}

// The item as the SDK delivered it, in one plain string. Owlbear hands every iframe fresh clones on each emission,
// so the reference checks below never match there: an identical string (same values in the same order) gives the
// same signatures, without fingerprinting the whole item again. Null when it cannot be serialised.
function rawItemJson(item) {
  try { return JSON.stringify(item); } catch { return null; }
}

function canReuseItemSnapshot(previous, item, rawJson = null) {
  if (!previous?.item || !item) return false;
  if (previous.item === item) return true;
  if (rawJson !== null && previous.rawJson === rawJson) return true;
  const before = previous.item;
  return before.id === item.id
    && before.type === item.type
    && before.layer === item.layer
    && before.name === item.name
    && before.attachedTo === item.attachedTo
    && before.rotation === item.rotation
    && before.width === item.width
    && before.height === item.height
    && before.visible === item.visible
    && before.locked === item.locked
    && before.zIndex === item.zIndex
    && before.position === item.position
    && before.scale === item.scale
    && before.image === item.image
    && before.text === item.text
    && before.metadata === item.metadata;
}

function snapshotItem(item) {
  const metadata = item?.metadata || {};
  const pluginMeta = metadata[META_KEY];
  const metadataSignatures = changedMetadataSignatures(pluginMeta);
  const missingSignature = fingerprint(undefined);
  const metadataSignature = (key) => metadataSignatures[key] ?? missingSignature;
  const speedCheckSignature = metadataSignature("speedCheckMovement");
  const trackerMetaSignature = Object.entries(metadataSignatures)
    .filter(([key]) => key !== "speedCheckMovement")
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, signature]) => `${key}:${signature}`)
    .join("\u0000");
  const geometrySignature = fingerprint({
    type: item?.type,
    layer: item?.layer,
    attachedTo: item?.attachedTo,
    position: item?.position,
    rotation: item?.rotation,
    scale: item?.scale,
    width: item?.width,
    height: item?.height,
    visible: item?.visible,
    locked: item?.locked,
    zIndex: item?.zIndex,
  });
  const derivedKind = derivedItemKind(item);
  const externalMetadataSignature = derivedKind
    ? fingerprint(
      Object.fromEntries(
        Object.keys(metadata)
          .filter((key) => key !== META_KEY)
          .sort()
          .map((key) => [key, fingerprint(metadata[key])]),
      ),
    )
    : "none";
  return {
    id: item.id,
    item,
    isPluginToken: !!pluginMeta,
    derivedKind,
    isActiveTurnLabel: !!metadata[ACTIVE_TURN_LABEL_META],
    isConditionWidget: !!metadata[CONDITION_WIDGET_META],
    isConcentrationWidget: !!metadata[CONCENTRATION_WIDGET_META],
    isHPWidget: !!metadata[HP_BAR_META] || !!metadata[HP_TEXT_META],
    nameSignature: fingerprint(item?.name),
    imageSignature: fingerprint(item?.image),
    positionSignature: fingerprint(item?.position),
    geometrySignature,
    pluginMetaSignature: `${trackerMetaSignature}\u0001${speedCheckSignature}`,
    trackerMetaSignature,
    speedCheckSignature,
    metadataSignatures,
    externalMetadataSignature,
    // The temporary hit points too (CAP-TEMP): the map text and the card show them beside the HP.
    hpSignature: `${metadataSignature("hp")}\u0001${metadataSignature("hpMax")}\u0001${metadataSignature("tempHp")}`,
    attitudeSignature: metadataSignature("attitude"),
    conditionsSignature: metadataSignature("conditions"),
    spellsSignature: metadataSignature(SPELLS_META_KEY),
    concentrationSignature: metadataSignature(CONCENTRATION_META_KEY),
    cardSignature: metadataSignature("initiativeCard"),
    actorProfileSignature: metadataSignature("actorProfileId"),
    initiativeSignature: metadataSignature("inInitiative"),
    hasActorProfileId: !!String(pluginMeta?.actorProfileId || "").trim(),
    hasQuickActions: hasQuickActions({ item }),
    isCharacter: item?.layer === "CHARACTER" && !item?.attachedTo,
    isInInitiative: pluginMeta?.inInitiative === true,
    contentSignature: [
      fingerprint(item?.type),
      fingerprint(item?.name),
      fingerprint(item?.image),
      fingerprint(item?.text),
      geometrySignature,
      trackerMetaSignature,
      speedCheckSignature,
      externalMetadataSignature,
    ].join("\u0001"),
  };
}

// L5-2 of the VTT's docs/PIANO_FASE_5.md: `dirtyIds`, the items the host says changed or came since the snapshot before
// (capability itemDiffs). The others keep their signatures without being read again; one without a previous snapshot is
// fingerprinted all the same. Without `dirtyIds`, every item is compared as on Owlbear.
export function createSceneItemsSnapshot(items = [], previousSnapshot = null, dirtyIds = null) {
  return new Map((Array.isArray(items) ? items : [])
    .filter((item) => item?.id)
    .map((item) => {
      const previous = previousSnapshot?.get(item.id);
      if (dirtyIds) {
        if (previous?.item && !dirtyIds.has(item.id)) return [item.id, { ...previous, item }];
        return [item.id, { ...snapshotItem(item), rawJson: null }];
      }
      const rawJson = rawItemJson(item);
      if (canReuseItemSnapshot(previous, item, rawJson)) {
        return [item.id, { ...previous, item, rawJson }];
      }
      return [item.id, { ...snapshotItem(item), rawJson }];
    }));
}

function createFlags() {
  return {
    any: false,
    added: false,
    removed: false,
    movement: false,
    speedCheck: false,
    tracker: false,
    hpBars: false,
    hpMemory: false,
    hpMemoryAutofill: false,
    quickActionHydration: false,
    legacyHpHydration: false,
    conditions: false,
    concentration: false,
    reminderResolutions: false,
    widgets: false,
    activeTurnLabelOnly: false,
    trackerStructure: false,
    visibility: false,
    tokenScale: false,
    attitude: false,
    aura: false,
    zone: false,
    preparedSpells: false,
    elevation: false,
    derivedOutput: false,
    derivedEffects: false,
  };
}

function mergeFlags(target, source) {
  for (const key of Object.keys(target)) {
    if (typeof target[key] === "boolean" && source?.[key] === true) {
      target[key] = true;
    }
  }
  return target;
}

function tokenScaleSignature(item) {
  return JSON.stringify([item?.scale?.x ?? null, item?.scale?.y ?? null, item?.image?.width ?? null,
    item?.image?.height ?? null, item?.grid?.dpi ?? null]);
}

function markPluginTokenChange(flags, before, after, lifecycleChange) {
  if (!before?.isPluginToken && !after?.isPluginToken) return;

  const nameChanged = lifecycleChange || before?.nameSignature !== after?.nameSignature;
  const imageChanged = lifecycleChange || before?.imageSignature !== after?.imageSignature;
  const metaChanged = lifecycleChange || before?.trackerMetaSignature !== after?.trackerMetaSignature;
  const speedCheckChanged = lifecycleChange || before?.speedCheckSignature !== after?.speedCheckSignature;
  const hpChanged = lifecycleChange || before?.hpSignature !== after?.hpSignature;
  const attitudeChanged = lifecycleChange || before?.attitudeSignature !== after?.attitudeSignature;
  const conditionsChanged = lifecycleChange || before?.conditionsSignature !== after?.conditionsSignature;
  const spellsChanged = lifecycleChange || before?.spellsSignature !== after?.spellsSignature;
  const concentrationChanged = lifecycleChange || before?.concentrationSignature !== after?.concentrationSignature;
  const cardChanged = lifecycleChange || before?.cardSignature !== after?.cardSignature;
  const actorProfileChanged = lifecycleChange
    || before?.actorProfileSignature !== after?.actorProfileSignature;
  const initiativeChanged = lifecycleChange
    || before?.initiativeSignature !== after?.initiativeSignature;
  const hpBecameMissing = hasCanonicalHP(before) && !hasCanonicalHP(after);
  const pluginMetadataRemoved = before?.isPluginToken && !after?.isPluginToken;
  const changedKeys = changedSceneItemMetadataKeys(before, after);
  const trackerStructureChanged = lifecycleChange
    || nameChanged
    || [...changedKeys].some((key) => !TRACKER_LOCAL_METADATA_KEYS.has(key));

  const movementChanged = !lifecycleChange && before?.positionSignature !== after?.positionSignature;
  // Hidden or shown by the GM (lot L16): the players' HP bar, auras and tracker card follow the token.
  const visibilityChanged = !lifecycleChange && (before?.item?.visible !== false) !== (after?.item?.visible !== false);
  flags.movement ||= movementChanged;
  flags.speedCheck ||= speedCheckChanged;
  flags.tracker ||= nameChanged || imageChanged || metaChanged;
  flags.trackerStructure ||= trackerStructureChanged || visibilityChanged;
  flags.visibility ||= visibilityChanged;
  // Scaled by the GM (lot L20): the map HP bar is measured again on the token's new size. Its rotation is not here:
  // the bar never turns with the token.
  const tokenScaleChanged = !lifecycleChange && tokenScaleSignature(before?.item) !== tokenScaleSignature(after?.item);
  flags.tokenScale ||= tokenScaleChanged;
  flags.hpBars ||= hpChanged || attitudeChanged || visibilityChanged;
  flags.attitude ||= attitudeChanged;
  flags.hpMemory ||= nameChanged || imageChanged || attitudeChanged;
  const quickActionCandidate = after?.isCharacter
    && (after?.isInInitiative || (pluginMetadataRemoved && before?.isInInitiative))
    && !after?.hasQuickActions
    && (nameChanged || imageChanged || cardChanged || actorProfileChanged || initiativeChanged
      || pluginMetadataRemoved);
  const afterAttitude = String(after?.item?.metadata?.[META_KEY]?.attitude || "")
    .trim()
    .toLowerCase();
  const beforeAttitude = String(before?.item?.metadata?.[META_KEY]?.attitude || "")
    .trim()
    .toLowerCase();
  const legacyEligible = after?.isCharacter
    && !after?.hasActorProfileId
    && (after?.isInInitiative
      || afterAttitude === "pc"
      || afterAttitude === "ally"
      || pluginMetadataRemoved && (before?.isInInitiative
        || beforeAttitude === "pc"
        || beforeAttitude === "ally"));
  const legacyHpCandidate = after?.isCharacter
    && legacyEligible
    && !hasCanonicalHP(after)
    && (lifecycleChange || nameChanged || imageChanged || attitudeChanged || hpBecameMissing
      || pluginMetadataRemoved);
  flags.quickActionHydration ||= !!quickActionCandidate;
  flags.legacyHpHydration ||= !!legacyHpCandidate;
  flags.hpMemoryAutofill ||= flags.quickActionHydration || flags.legacyHpHydration;
  flags.conditions ||= conditionsChanged;
  flags.concentration ||= spellsChanged || concentrationChanged;
  flags.reminderResolutions ||= changedKeys.has(REMINDER_RESOLUTIONS_META_FIELD);
  // ME-0 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md): auras and zones measure in 3D since MP-7, so a token lifted or
  // lowered may enter or leave them without moving on the map.
  const elevationChanged = changedKeys.has("elevation");
  flags.aura ||= lifecycleChange
    || visibilityChanged
    || movementChanged
    || tokenScaleChanged
    || spellsChanged
    || concentrationChanged
    || attitudeChanged
    || conditionsChanged
    || changedKeys.has("classFeatureState")
    || changedKeys.has("customAuras")
    || elevationChanged;
  // A token resized: its auras start from its new footprint, and that footprint may be inside a zone now.
  flags.zone ||= lifecycleChange || movementChanged || tokenScaleChanged || spellsChanged || concentrationChanged || attitudeChanged || conditionsChanged
    || elevationChanged;
  flags.preparedSpells ||= lifecycleChange || movementChanged || spellsChanged || concentrationChanged;
  flags.elevation ||= lifecycleChange
    || before?.geometrySignature !== after?.geometrySignature
    || changedKeys.has("elevation");
}

function markNonTokenDomainChanges(flags, before, after, lifecycleChange) {
  const geometryChanged = lifecycleChange
    || before?.geometrySignature !== after?.geometrySignature;
  const derivedKind = after?.derivedKind || before?.derivedKind;
  const movementChanged = !lifecycleChange
    && before?.positionSignature !== after?.positionSignature
    && ["aura-visual", "zone-visual"].includes(derivedKind);
  const metadataChanged = lifecycleChange
    || before?.externalMetadataSignature !== after?.externalMetadataSignature;
  flags.movement ||= movementChanged;
  if ((geometryChanged || metadataChanged)
      && (derivedKind === "aura-visual" || derivedKind === "zone-visual")) {
    flags.aura ||= derivedKind === "aura-visual";
    flags.zone ||= derivedKind === "zone-visual";
  }
  if ((geometryChanged || metadataChanged) && derivedKind === "hp-widget") {
    flags.elevation = true;
  }
}

function deriveEventDomains(flags) {
  const domains = new Set();
  if (flags.tracker) domains.add("tracker");
  if (flags.trackerStructure) domains.add("tracker-structure");
  if (flags.hpBars) domains.add("hp");
  if (flags.hpMemory) domains.add("hp-memory");
  if (flags.hpMemoryAutofill) domains.add("hp-memory-autofill");
  if (flags.quickActionHydration) domains.add("quick-action-hydration");
  if (flags.legacyHpHydration) domains.add("legacy-hp-hydration");
  if (flags.speedCheck) domains.add("speed-check");
  if (flags.conditions || flags.concentration || flags.reminderResolutions) domains.add("effects");
  if (flags.widgets) domains.add("effects-widgets");
  if (flags.movement) domains.add("movement");
  if (flags.tokenScale) domains.add("token-scale");
  if (flags.elevation) domains.add("elevation");
  if (flags.activeTurnLabelOnly) domains.add("active-label");

  if (flags.aura) domains.add("aura");
  if (flags.zone) domains.add("zone");
  if (flags.preparedSpells && !flags.derivedOutput) domains.add("prepared-spells");
  if (flags.derivedOutput) domains.add("derived");
  if (flags.derivedEffects) domains.add("derived-effects");
  return [...domains];
}

function domainItemIds(changedRecords) {
  const output = {};
  for (const record of changedRecords) {
    const id = record?.after?.id || record?.before?.id;
    if (!id) continue;
    for (const domain of record?.domains || []) {
      if (!output[domain]) output[domain] = [];
      if (!output[domain].includes(id)) output[domain].push(id);
    }
  }
  return output;
}

export function classifySceneItemSnapshots(beforeSnapshot, afterSnapshot) {
  const before = beforeSnapshot || new Map();
  const after = afterSnapshot || new Map();
  const changedItems = [];
  const removedItems = [];
  const changedRecords = [];
  const flags = createFlags();

  for (const [id, next] of after) {
    const previous = before.get(id);
    if (previous && previous.contentSignature === next.contentSignature) continue;
    changedItems.push(next.item);
    changedRecords.push({ before: previous || null, after: next });
    if (!previous) {
      flags.added = true;
      // CompatibilitÃ  con consumer legacy: il flag storico resta informativo
      // per ogni nuovo CHARACTER, mentre i subscriber produttivi usano i due
      // domini precisi calcolati piÃ¹ sotto.
      flags.hpMemoryAutofill ||= next?.item?.layer === "CHARACTER" && !next?.item?.attachedTo;
    }
  }

  for (const [id, previous] of before) {
    if (after.has(id)) continue;
    removedItems.push(previous.item);
    changedRecords.push({ before: previous, after: null });
    flags.removed = true;
  }

  flags.any = changedRecords.length > 0;
  const allItems = [...after.values()].map((entry) => entry.item);
  const changedIds = changedRecords
    .map(({ before: previous, after: next }) => next?.id || previous?.id)
    .filter(Boolean);

  if (!flags.any) {
    return {
      flags,
      domains: [],
      invalidations: {},
      candidateIds: { quickActionHydration: [], legacyHpHydration: [] },
      derived: { output: false, effects: false },
      items: [],
      removedItems: [],
      allItems,
      changedIds: [],
      changedRecords: [],
    };
  }

  flags.activeTurnLabelOnly = changedRecords.every(({ before: previous, after: next }) =>
    !!(next?.isActiveTurnLabel || previous?.isActiveTurnLabel)
  );
  if (flags.activeTurnLabelOnly) {
    const domains = ["active-label"];
    return {
      flags,
      domains,
      invalidations: { "active-label": [...changedIds] },
      candidateIds: { quickActionHydration: [], legacyHpHydration: [] },
      derived: { output: true, effects: false },
      items: changedItems,
      removedItems,
      allItems,
      changedIds,
      changedRecords,
    };
  }

  for (const record of changedRecords) {
    const { before: previous, after: next } = record;
    const lifecycleChange = !previous || !next;
    const recordFlags = createFlags();
    recordFlags.any = true;
    markPluginTokenChange(recordFlags, previous, next, lifecycleChange);
    markNonTokenDomainChanges(recordFlags, previous, next, lifecycleChange);

    const conditionWidgetChanged = !!(previous?.isConditionWidget || next?.isConditionWidget);
    const concentrationWidgetChanged = !!(previous?.isConcentrationWidget || next?.isConcentrationWidget);
    const hpWidgetChanged = !!(previous?.isHPWidget || next?.isHPWidget);
    recordFlags.widgets ||= conditionWidgetChanged || concentrationWidgetChanged || hpWidgetChanged;
    recordFlags.derivedOutput = !!(previous?.derivedKind || next?.derivedKind);
    record.flags = recordFlags;
    record.derived = { output: recordFlags.derivedOutput, effects: false };
    record.domains = deriveEventDomains(recordFlags);
    mergeFlags(flags, recordFlags);

    // I widget sono output derivati. Non devono riattivare i due renderer:
    // il coordinatore li esegue già in ordine (spell, poi condizioni).
  }

  flags.derivedOutput = changedRecords.every(({ before, after }) => {
    const kinds = [before?.derivedKind, after?.derivedKind].filter(Boolean);
    return kinds.length > 0;
  });

  const domains = [...new Set(changedRecords.flatMap((record) => record.domains || []))];
  const invalidations = domainItemIds(changedRecords);
  return {
    flags,
    domains,
    invalidations: {
      ...invalidations,
      quickActionHydration: invalidations["quick-action-hydration"] || [],
      legacyHpHydration: invalidations["legacy-hp-hydration"] || [],
    },
    candidateIds: {
      quickActionHydration: invalidations["quick-action-hydration"] || [],
      legacyHpHydration: invalidations["legacy-hp-hydration"] || [],
    },
    derived: {
      output: flags.derivedOutput,
      effects: flags.derivedEffects,
    },
    items: changedItems,
    removedItems,
    allItems,
    changedIds,
    changedRecords,
  };
}

export function classifySceneItemChanges(beforeItems = [], afterItems = []) {
  return classifySceneItemSnapshots(
    createSceneItemsSnapshot(beforeItems),
    createSceneItemsSnapshot(afterItems)
  );
}

export async function hydrateSceneItemChangeDispatcher({
  dispatcher,
  readItems,
  isCurrent = null,
} = {}) {
  if (!dispatcher || typeof dispatcher.resume !== "function" ||
      typeof dispatcher.getSuspendedRevision !== "function") {
    throw new TypeError("scene-items-hydration-requires-dispatcher");
  }
  if (typeof readItems !== "function") {
    throw new TypeError("scene-items-hydration-requires-reader");
  }
  const canResume = () => typeof isCurrent !== "function" || isCurrent();

  while (canResume()) {
    const suspendedRevision = dispatcher.getSuspendedRevision();
    const items = await readItems();
    if (!canResume()) return false;
    if (dispatcher.resume(items, { expectedSuspendedRevision: suspendedRevision })) {
      return true;
    }
  }
  return false;
}

export function createSceneItemChangeDispatcher({
  subscribeSource,
  debounceMs = 50,
  initialItems = [],
  getEpoch = null,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  // L5-2 of the VTT: the host's diffs (`sourceContext.diff`, capability itemDiffs) spare the comparison of the items it
  // says did not change. Off on Owlbear.
  useHostDiffs = false,
} = {}) {
  if (typeof subscribeSource !== "function") {
    throw new TypeError("subscribeSource must be a function");
  }

  const subscribers = new Set();
  let currentSnapshot = createSceneItemsSnapshot(initialItems);
  let batchBaseSnapshot = null;
  let batchEpoch = null;
  let timer = null;
  let unsubscribeSource = null;
  let suspended = false;
  let suspendedRevision = 0;
  let sourceRevision = 0;
  let snapshotGeneration = 0;
  let batchSequence = 0;
  let batchCorrelation = null;
  // L5-2: the host's revision the current snapshot was built from; null when it is not known (first event, after a
  // suspension, a resume or a reset), and then the next event is compared whole.
  let hostRevision = null;
  let hintedEvents = 0;
  let wholeEvents = 0;

  function currentEpoch() {
    return typeof getEpoch === "function" ? getEpoch() : undefined;
  }

  function attachContext(event, {
    epoch,
    revision = sourceRevision,
    generation = snapshotGeneration,
    batchId = null,
    correlationId = null,
    commandId = null,
    origin = null,
  } = {}) {
    if (epoch !== undefined) event.sceneEpoch = epoch;
    // L3-2 of the VTT's docs/PIANO_FASE_5.md: "undo" or "redo" when the host's own Undo or Redo wrote these items.
    if (origin) event.origin = origin;
    event.revision = revision;
    event.generation = generation;
    event.batchId = batchId || `scene-items:${revision}`;
    if (correlationId) event.correlationId = correlationId;
    if (commandId) event.commandId = commandId;
    return event;
  }

  function clearPendingBatch() {
    if (timer) {
      clearTimer(timer);
      timer = null;
    }
    batchBaseSnapshot = null;
    batchEpoch = null;
    batchCorrelation = null;
  }

  function runSubscriber(subscriber, event, immediate) {
    if (subscriber.filter && !subscriber.filter(event)) return null;
    if (immediate) {
      try {
        const result = subscriber.handler(event);
        if (result?.catch) {
          result.catch((error) => console.error("[scene-items] immediate subscriber", error));
        }
      } catch (error) {
        console.error("[scene-items] immediate subscriber", error);
      }
      return null;
    }

    const run = () => subscriber.handler(event);
    subscriber.queue = subscriber.queue.then(run, run);
    subscriber.queue.catch((error) => console.error("[scene-items] subscriber", error));
    return subscriber.queue;
  }

  function flush() {
    if (timer) {
      clearTimer(timer);
      timer = null;
    }
    if (!batchBaseSnapshot) return Promise.resolve();

    const event = attachContext(
      classifySceneItemSnapshots(batchBaseSnapshot, currentSnapshot),
      {
        epoch: batchEpoch,
        revision: sourceRevision,
        batchId: `scene-items-batch:${++batchSequence}`,
        correlationId: batchCorrelation?.correlationId,
        commandId: batchCorrelation?.commandId,
        origin: batchCorrelation?.origin,
      },
    );
    batchBaseSnapshot = null;
    batchEpoch = null;
    batchCorrelation = null;
    if (!event.flags.any) return Promise.resolve();

    const pending = [];
    for (const subscriber of subscribers) {
      if (subscriber.immediate) continue;
      const task = runSubscriber(subscriber, event, false);
      if (task) pending.push(task);
    }
    return Promise.allSettled(pending);
  }

  function scheduleFlush() {
    if (timer) clearTimer(timer);
    timer = setTimer(() => { void flush(); }, debounceMs);
  }

  function onSourceChange(items = [], sourceContext = null) {
    if (suspended) {
      suspendedRevision += 1;
      hostRevision = null;
      return;
    }
    // L5-2: the host's diff counts only right after the event the current snapshot came from.
    const diff = useHostDiffs ? sourceContext?.diff : null;
    const diffRevision = Number.isInteger(diff?.revision) ? diff.revision : null;
    const hinted = diffRevision !== null && hostRevision !== null && diffRevision === hostRevision + 1
      && Array.isArray(diff.changed) && Array.isArray(diff.added);
    const dirtyIds = hinted ? new Set([...diff.changed, ...diff.added].map(String)) : null;
    if (hinted) hintedEvents += 1; else wholeEvents += 1;
    hostRevision = diffRevision;
    const nextSnapshot = createSceneItemsSnapshot(items, currentSnapshot, dirtyIds);
    const sourceEpoch = currentEpoch();
    const revision = ++sourceRevision;
    const correlationId = String(
      sourceContext?.correlationId
        || sourceContext?.source?.correlationId
        || "",
    ).trim() || null;
    const commandId = String(sourceContext?.commandId || "").trim() || null;
    const origin = sourceContext?.origin === "undo" || sourceContext?.origin === "redo" ? sourceContext.origin : null;
    const nextGeneration = snapshotGeneration + 1;
    const immediateEvent = attachContext(
      classifySceneItemSnapshots(currentSnapshot, nextSnapshot),
      {
        epoch: sourceEpoch,
        revision,
        generation: nextGeneration,
        correlationId,
        commandId,
        origin,
      },
    );
    if (!immediateEvent.flags.any) return;
    if (!batchBaseSnapshot) {
      batchBaseSnapshot = currentSnapshot;
      batchCorrelation = { correlationId, commandId, origin };
    } else if (batchCorrelation && batchCorrelation.origin !== origin) {
      // A batch is an Undo (or a Redo) only when every change in it is.
      batchCorrelation.origin = null;
    }
    if (batchEpoch === null) batchEpoch = sourceEpoch;
    currentSnapshot = nextSnapshot;
    snapshotGeneration = nextGeneration;

    for (const subscriber of subscribers) {
      if (subscriber.immediate) runSubscriber(subscriber, immediateEvent, true);
    }
    if ([...subscribers].some((subscriber) => !subscriber.immediate)) scheduleFlush();
  }

  function suspend() {
    clearPendingBatch();
    hostRevision = null;
    currentSnapshot = new Map();
    suspended = true;
    suspendedRevision += 1;
    snapshotGeneration += 1;
  }

  function resume(items = [], { expectedSuspendedRevision = null } = {}) {
    if (
      expectedSuspendedRevision !== null
      && Number(expectedSuspendedRevision) !== suspendedRevision
    ) {
      return false;
    }
    clearPendingBatch();
    hostRevision = null;
    currentSnapshot = createSceneItemsSnapshot(items);
    suspended = false;
    snapshotGeneration += 1;
    return true;
  }

  function getSuspendedRevision() {
    return suspendedRevision;
  }

  function reset(items = []) {
    clearPendingBatch();
    hostRevision = null;
    currentSnapshot = createSceneItemsSnapshot(items);
    sourceRevision = 0;
    snapshotGeneration += 1;
  }

  function subscribe(handler, options = {}) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    const domains = Array.isArray(options.domains)
      ? options.domains.map((domain) => String(domain || "").trim()).filter(Boolean)
      : options.domains
        ? [String(options.domains).trim()].filter(Boolean)
        : [];
    const filter = typeof options.filter === "function" ? options.filter : null;
    const subscriber = {
      handler,
      filter: (event) => (
        (!domains.length || domains.some((domain) => event?.domains?.includes(domain)))
        && (!filter || filter(event))
      ),
      immediate: options.immediate === true,
      queue: Promise.resolve(),
    };
    subscribers.add(subscriber);
    if (!unsubscribeSource) unsubscribeSource = subscribeSource(onSourceChange);

    return () => {
      subscribers.delete(subscriber);
      if (subscribers.size || !unsubscribeSource) return;
      unsubscribeSource();
      unsubscribeSource = null;
      clearPendingBatch();
    };
  }

  return {
    subscribe,
    flush,
    suspend,
    resume,
    reset,
    getSuspendedRevision,
    getSnapshot: () => ({
      complete: !suspended,
      generation: snapshotGeneration,
      revision: sourceRevision,
      items: [...currentSnapshot.values()].map((entry) => entry.item),
    }),
    getState: () => ({
      sourceRevision,
      snapshotGeneration,
      batchSequence,
      suspended,
      subscribers: subscribers.size,
      hostDiffs: { hinted: hintedEvents, whole: wholeEvents },
    }),
  };
}
