import { ID } from "./constants.js";
import { DEATH_SAVE_OUTCOME_LABELS } from "./deathSaveCore.js";

function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

const EVENT_CATEGORY_BY_KIND = Object.freeze({
  hp: "hp",
  attack: "attack",
  spell: "spell",
  save: "save",
  condition: "condition",
  resource: "resource",
  movement: "movement",
  turn: "turn",
  roster: "roster",
  undo: "undo",
  note: "note",
  other: "other",
});

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value || {}, key);
}

export function combatEventCategory(kind) {
  const value = String(kind || "").trim().toLowerCase();
  if (value === "hp" || value.startsWith("hp-")) return EVENT_CATEGORY_BY_KIND.hp;
  // Attacks of the PCs and actions of the bosses: one category, filtered together.
  if (value === "pc-attack" || value === "monster-action") return EVENT_CATEGORY_BY_KIND.attack;
  if (value === "spell" || value.startsWith("spell-")) return EVENT_CATEGORY_BY_KIND.spell;
  if (value === "save-resolution" || value === "reminder-resolution") return EVENT_CATEGORY_BY_KIND.save;
  if (value === "condition" || value.startsWith("condition-")) return EVENT_CATEGORY_BY_KIND.condition;
  if (value === "class-feature" || value.startsWith("class-feature-") || value === "initiative-card" || value === "resource") {
    return EVENT_CATEGORY_BY_KIND.resource;
  }
  // ME-6 of the VTT: a link between floors taken in a fight (floorTransferCore.js), a movement of its own.
  if (value === "move" || value === "movement" || value === "floor-transfer") return EVENT_CATEGORY_BY_KIND.movement;
  if (value === "turn" || value === "round") return EVENT_CATEGORY_BY_KIND.turn;
  if (value === "scene" || value === "initiative" || value.startsWith("scene-") || value.startsWith("initiative-")) {
    return EVENT_CATEGORY_BY_KIND.roster;
  }
  if (value === "undo") return EVENT_CATEGORY_BY_KIND.undo;
  if (value === "note") return EVENT_CATEGORY_BY_KIND.note;
  return EVENT_CATEGORY_BY_KIND.other;
}

function unwrapSnapshot(value) {
  if (value && typeof value === "object" && typeof value.present === "boolean") {
    return value.present ? clone(value.value) : undefined;
  }
  return clone(value);
}

function fieldSnapshot(change, side, field) {
  const aliases = {
    spells: ["spells", `${ID}/spells`],
    concentrations: ["concentrations", `${ID}/concentration`],
  }[field] || [field];
  const containers = [change?.[side], change?.[`${side}Metadata`]];
  for (const container of containers) {
    const alias = aliases.find((candidate) => hasOwn(container, candidate));
    if (alias) {
      const raw = container[alias];
      if (raw && typeof raw === "object" && typeof raw.present === "boolean") {
        return {
          present: raw.present,
          value: raw.present ? clone(raw.value) : undefined,
        };
      }
      return { present: true, value: unwrapSnapshot(raw) };
    }
  }
  return { present: false, value: undefined };
}

function snapshotValue(change, side, field) {
  const snapshot = fieldSnapshot(change, side, field);
  return snapshot.present ? clone(snapshot.value) : undefined;
}

function numberText(value) {
  if (value === null || value === undefined || value === "") return "?";
  const number = Number(value);
  if (!Number.isFinite(number)) return "?";
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function targetSnapshot(change, names = null) {
  const id = String(change?.id || "");
  const knownName = names?.get(id);
  const name = String(
    change?.name
      || change?.targetName
      || change?.target?.name
      || knownName
      || "Token",
  ).trim() || "Token";
  return {
    id,
    name,
  };
}

function numericOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function reminderHpSnapshotChanges(changes, reminderHpChange, targetId) {
  if (!reminderHpChange || typeof reminderHpChange !== "object") return changes;
  const hasSnapshot = ["before", "after", "hpMax"].some((field) => hasOwn(reminderHpChange, field));
  if (!hasSnapshot) return changes;
  const normalizedTargetId = String(targetId || changes[0]?.id || "").trim();
  if (!normalizedTargetId) return changes;
  const index = changes.findIndex((change) => String(change?.id || "") === normalizedTargetId);
  const base = index >= 0 ? changes[index] : { id: normalizedTargetId };
  const patched = {
    ...base,
    before: {
      ...(base.before || {}),
      hp: reminderHpChange.before,
      hpMax: reminderHpChange.hpMax,
    },
    after: {
      ...(base.after || {}),
      hp: reminderHpChange.after,
      hpMax: reminderHpChange.hpMax,
    },
  };
  if (index < 0) return [...changes, patched];
  return changes.map((change, changeIndex) => changeIndex === index ? patched : change);
}

// CAP-TEMP: the temporary hit points of a change on one side, when its History recorded them (0 when the field was
// absent), else null: an entry written before them stays as it was.
function tempHpSnapshot(change, side) {
  const recorded = [change?.[side], change?.[`${side}Metadata`]].some((container) => hasOwn(container, "tempHp"));
  if (!recorded) return null;
  return Math.max(0, numericOrNull(snapshotValue(change, side, "tempHp")) || 0);
}

function hpPayload(
  changes,
  names = null,
  reminderHpChange = null,
  reminderTargetId = null,
) {
  const sourceChanges = reminderHpSnapshotChanges(changes, reminderHpChange, reminderTargetId);
  const targets = sourceChanges
    .filter((change) => (
      fieldSnapshot(change, "before", "hp").present
      || fieldSnapshot(change, "after", "hp").present
      || fieldSnapshot(change, "before", "hpMax").present
      || fieldSnapshot(change, "after", "hpMax").present
      || tempHpSnapshot(change, "before") !== null
      || tempHpSnapshot(change, "after") !== null
    ))
    .map((change) => {
    const beforeHP = numericOrNull(snapshotValue(change, "before", "hp"));
    const afterHP = numericOrNull(snapshotValue(change, "after", "hp"));
    // An unchanged maximum is not a field of the entry: History keeps it as context (effectsMutations.js).
    const contextMax = numericOrNull(change?.context?.hpMax);
    const beforeMax = numericOrNull(snapshotValue(change, "before", "hpMax")) ?? contextMax;
    const afterMax = numericOrNull(snapshotValue(change, "after", "hpMax")) ?? contextMax;
    const recordedTemp = tempHpSnapshot(change, "before") !== null || tempHpSnapshot(change, "after") !== null;
    const beforeTemp = recordedTemp ? tempHpSnapshot(change, "before") ?? 0 : null;
    const afterTemp = recordedTemp ? tempHpSnapshot(change, "after") ?? 0 : null;
    const bothHP = Number.isFinite(beforeHP) && Number.isFinite(afterHP);
    return {
      ...targetSnapshot(change, names),
      before: {
        hp: beforeHP,
        hpMax: beforeMax,
        ...(recordedTemp ? { tempHp: beforeTemp } : {}),
      },
      after: {
        hp: afterHP,
        hpMax: afterMax,
        ...(recordedTemp ? { tempHp: afterTemp } : {}),
      },
      // Damage the temporary hit points took is damage: the delta counts them (CAP-TEMP).
      delta: recordedTemp
        ? (bothHP ? afterHP + afterTemp - beforeHP - beforeTemp : afterTemp - beforeTemp)
        : bothHP
          ? afterHP - beforeHP
          : null,
      hpMaxDelta: Number.isFinite(beforeMax) && Number.isFinite(afterMax)
        ? afterMax - beforeMax
        : null,
    };
  });
  const deltas = targets
    .map((target) => target.delta)
    .filter((delta) => Number.isFinite(delta) && delta !== 0);
  const allDeltasKnown = targets.every((target) => Number.isFinite(target.delta));
  const action = allDeltasKnown && deltas.length && deltas.every((delta) => delta < 0)
    ? "damage"
    : allDeltasKnown && deltas.length && deltas.every((delta) => delta > 0)
      ? "healing"
      : "change";
  return { action, targets };
}

function mergeHistoryChanges(entry) {
  const sources = [
    ...(Array.isArray(entry?.changes) ? entry.changes : []),
    ...(Array.isArray(entry?.effectsMutation?.changes) ? entry.effectsMutation.changes : []),
  ];
  for (const sideEffect of Array.isArray(entry?.effectsMutation?.sideEffects) ? entry.effectsMutation.sideEffects : []) {
    if (sideEffect?.type === "item" && sideEffect.id) {
      sources.push({
        id: sideEffect.id,
        name: sideEffect.after?.name || sideEffect.before?.name || "",
        beforePosition: sideEffect.before?.position,
        afterPosition: sideEffect.after?.position,
      });
    }
  }
  const causality = entry?.payload?.causality;
  if (causality?.casterId) {
    sources.push({
      id: causality.casterId,
      name: causality.casterName || "",
    });
  }
  for (const target of Array.isArray(causality?.targets) ? causality.targets : []) {
    if (target?.id) {
      sources.push({
        id: target.id,
        name: target.name || "",
      });
    }
  }
  const byId = new Map();
  const anonymous = [];
  for (const raw of sources) {
    if (!raw || typeof raw !== "object") continue;
    const id = String(raw.id || "");
    if (!id) {
      anonymous.push(clone(raw));
      continue;
    }
    const previous = byId.get(id);
    if (!previous) {
      byId.set(id, clone(raw));
      continue;
    }
    const merged = {
      ...previous,
      ...clone(raw),
      ...(previous.name || raw.name ? { name: previous.name || raw.name } : {}),
      before: { ...(previous.before || {}), ...(raw.before || {}) },
      after: { ...(previous.after || {}), ...(raw.after || {}) },
      beforeMetadata: { ...(previous.beforeMetadata || {}), ...(raw.beforeMetadata || {}) },
      afterMetadata: { ...(previous.afterMetadata || {}), ...(raw.afterMetadata || {}) },
      fields: { ...(previous.fields || {}), ...(raw.fields || {}) },
      metadataFields: { ...(previous.metadataFields || {}), ...(raw.metadataFields || {}) },
    };
    for (const key of ["beforeMetadata", "afterMetadata", "fields", "metadataFields"]) {
      if (!Object.keys(merged[key] || {}).length) delete merged[key];
    }
    byId.set(id, merged);
  }
  return [...byId.values(), ...anonymous];
}

function historyNameMap(entry, changes) {
  const names = new Map();
  for (const change of [
    ...(Array.isArray(entry?.changes) ? entry.changes : []),
    ...(Array.isArray(entry?.effectsMutation?.changes) ? entry.effectsMutation.changes : []),
    ...(Array.isArray(changes) ? changes : []),
  ]) {
    const id = String(change?.id || "");
    const name = String(change?.name || change?.targetName || "").trim();
    if (id && name) names.set(id, name);
  }
  return names;
}

function uniqueTargets(changes, names) {
  const targets = [];
  const seen = new Set();
  for (const change of changes) {
    const target = targetSnapshot(change, names);
    const key = target.id || `anonymous:${targets.length}`;
    if (seen.has(key)) continue;
    seen.add(key);
    targets.push(target);
  }
  return targets;
}

function collectionItems(value, field) {
  const unwrapped = unwrapSnapshot(value);
  if (Array.isArray(unwrapped)) return unwrapped.map(clone);
  if (unwrapped && typeof unwrapped === "object") {
    const nested = unwrapped[field] ?? unwrapped.instances;
    if (Array.isArray(nested)) return nested.map(clone);
  }
  return [];
}

function collectionIdentity(value, field, index) {
  if (value && typeof value === "object") {
    const stable = field === "concentrations"
      ? value.instanceId || value.id || value.key || value.name
      : value.instanceId || value.id || value.spellId || value.name;
    if (stable) return String(stable);
  }
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : `${field}:${index}`;
}

function concentrationItems(value) {
  const unwrapped = unwrapSnapshot(value);
  if (Array.isArray(unwrapped)) return unwrapped.map(clone);
  if (!unwrapped || typeof unwrapped !== "object") return [];
  return Object.entries(unwrapped).map(([key, item]) => ({
    ...(item && typeof item === "object" ? clone(item) : { value: clone(item) }),
    key,
  }));
}

function sameSemanticValue(left, right) {
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return left === right;
  }
}

function diffCollection(before, after, field, targetId) {
  const beforeItems = field === "concentrations"
    ? concentrationItems(before)
    : collectionItems(before, field);
  const afterItems = field === "concentrations"
    ? concentrationItems(after)
    : collectionItems(after, field);
  const beforeMap = new Map(beforeItems.map((item, index) => [collectionIdentity(item, field, index), item]));
  const afterMap = new Map(afterItems.map((item, index) => [collectionIdentity(item, field, index), item]));
  const added = [];
  const removed = [];
  const updated = [];
  for (const [id, item] of afterMap) {
    if (!beforeMap.has(id)) added.push(clone(item));
    else if (!sameSemanticValue(beforeMap.get(id), item)) {
      updated.push({ id, targetId, before: clone(beforeMap.get(id)), after: clone(item) });
    }
  }
  for (const [id, item] of beforeMap) {
    if (!afterMap.has(id)) removed.push(clone(item));
  }
  return { added, removed, updated };
}

function collectionFacet(changes, field, names) {
  const targets = [];
  const added = [];
  const removed = [];
  const updated = [];
  for (const change of changes) {
    const before = fieldSnapshot(change, "before", field);
    const after = fieldSnapshot(change, "after", field);
    if (!before.present && !after.present) continue;
    const target = targetSnapshot(change, names);
    const diff = diffCollection(
      before.present ? before.value : [],
      after.present ? after.value : [],
      field,
      target.id,
    );
    if (!diff.added.length && !diff.removed.length && !diff.updated.length) continue;
    targets.push({ ...target, ...diff });
    added.push(...diff.added.map(clone));
    removed.push(...diff.removed.map(clone));
    updated.push(...diff.updated.map(clone));
  }
  if (!targets.length) return null;
  return { added, removed, updated, targets };
}

function buildFacets(changes, names, reminderHpChange = null, reminderTargetId = null) {
  const facets = {};
  const hp = hpPayload(changes, names, reminderHpChange, reminderTargetId);
  if (hp.targets.length) facets.hp = hp;
  for (const field of ["conditions", "spells", "concentrations"]) {
    const facet = collectionFacet(changes, field, names);
    if (facet) facets[field] = facet;
  }
  return Object.keys(facets).length ? facets : undefined;
}

function originalPayload(entry) {
  return hasOwn(entry, "payload") ? clone(entry.payload) : {};
}

// The category of a History entry: an area command that asked for no save (castWithoutSave: a heal, Power Word
// Kill, Dispel Magic) is a spell, not a saving throw.
function historyEntryCategory(entry, kind) {
  if (kind === "save-resolution" && entry?.payload?.castWithoutSave === true) return EVENT_CATEGORY_BY_KIND.spell;
  return combatEventCategory(kind);
}

export function combatEventFromHistoryEntry(entry, context = {}) {
  const changes = mergeHistoryChanges(entry);
  const names = historyNameMap(entry, changes);
  const kind = String(entry?.kind || "change");
  const reminderHpChange = kind === "reminder-resolution"
    ? entry?.payload?.hpChange
    : null;
  const reminderTargetId = kind === "reminder-resolution"
    ? entry?.payload?.targetId
    : null;
  const facets = buildFacets(changes, names, reminderHpChange, reminderTargetId);
  const base = {
    version: 2,
    at: Number.isFinite(Number(entry?.at)) ? Number(entry.at) : Date.now(),
    kind,
    category: historyEntryCategory(entry, kind),
    action: "change",
    label: String(entry?.label || "Modifica"),
    source: entry?.source === "manual" ? "manual" : "automatic",
    round: Math.max(1, Number(context?.round ?? entry?.round) || 1),
    turn: context?.turn ? clone(context.turn) : (entry?.turn ? clone(entry.turn) : null),
    historyEntryId: String(entry?.id || entry?.historyEntryId || ""),
    ...(entry?.effectsMutation?.commandId || entry?.commandId || context?.commandId
      ? { commandId: String(entry?.effectsMutation?.commandId || entry?.commandId || context.commandId) }
      : {}),
    ...(entry?.effectsMutation?.correlationId || entry?.correlationId || context?.correlationId
      ? { correlationId: String(entry?.effectsMutation?.correlationId || entry?.correlationId || context.correlationId) }
      : {}),
    targets: uniqueTargets(changes, names),
    payload: originalPayload(entry),
    ...(facets ? { facets } : {}),
  };

  if (combatEventCategory(kind) === "hp") {
    const hp = hpPayload(changes, names, reminderHpChange, reminderTargetId);
    return { ...base, action: hp.action, targets: hp.targets };
  }
  if (kind === "move") {
    const targets = changes.map((change) => ({
      ...targetSnapshot(change, names),
      cells: Math.round((Number(change?.movement?.cells) || 0) * 100) / 100,
      from: clone(change?.beforePosition),
      to: clone(change?.afterPosition),
      // A change of elevation recorded with the move (meters).
      ...(Number.isFinite(Number(change?.movement?.verticalMeters)) ? {
        fromElevation: Number(change.movement.beforeElevation) || 0,
        toElevation: Number(change.movement.afterElevation) || 0,
        verticalMeters: Number(change.movement.verticalMeters),
      } : {}),
    }));
    return { ...base, action: "move", targets };
  }
  if (combatEventCategory(kind) === "condition") return { ...base, action: kind };
  if (combatEventCategory(kind) === "spell") return { ...base, action: kind };
  if (combatEventCategory(kind) === "save") return { ...base, action: kind };
  if (kind === "class-feature") return { ...base, action: "resource" };
  if (kind === "initiative-card") return { ...base, action: "sheet" };
  if (kind === "undo") return { ...base, action: "undo" };
  if (kind === "note") return { ...base, action: "note" };
  return base;
}

export function normalizeCombatLogEvent(event) {
  const copy = clone(event && typeof event === "object" ? event : {}) || {};
  const kind = String(copy.kind || "change");
  const version = Number(copy.version);
  return {
    ...copy,
    version: version === 3 ? 3 : version === 2 ? 2 : 1,
    kind,
    category: String(copy.category || combatEventCategory(kind)),
    source: String(copy.source || "automatic"),
    targets: Array.isArray(copy.targets) ? copy.targets : [],
    payload: hasOwn(copy, "payload") ? copy.payload : {},
  };
}

export function combatEventDetail(event) {
  const targets = Array.isArray(event?.targets) ? event.targets : [];
  if (combatEventCategory(event?.kind) === "hp") {
    return targets.map((target) => {
      const before = target?.before || {};
      const after = target?.after || {};
      const delta = Number(target?.delta) || 0;
      const signed = delta > 0 ? `+${numberText(delta)}` : numberText(delta);
      return `${target.name}: ${numberText(before.hp)}/${numberText(before.hpMax)} → ${numberText(after.hp)}/${numberText(after.hpMax)} (${signed})`;
    }).join(" | ");
  }
  if (event?.kind === "floor-transfer") {
    return targets.map((target) => `${target.name}: ${event?.label || "Passaggio"}`).join(" | ");
  }
  if (combatEventCategory(event?.kind) === "movement") {
    return targets.map((target) => {
      const vertical = Number(target?.verticalMeters) || 0;
      const height = vertical ? ` · quota ${numberText(target.fromElevation)} → ${numberText(target.toElevation)} m` : "";
      return `${target.name}: ${numberText(target.cells)} caselle${height}`;
    }).join(" | ");
  }
  if (event?.kind === "turn") return String(event?.payload?.actorName || event?.turn?.name || "");
  if (event?.kind === "note") return String(event?.payload?.text || "");
  if (event?.kind === "undo") return String(event?.payload?.description || "");
  if (event?.kind === "reminder-resolution") {
    const outcome = {
      passed: "Superato",
      failed: "Fallito",
      immune: "Immune",
      ...DEATH_SAVE_OUTCOME_LABELS,
    }[String(event?.payload?.outcome || "").trim().toLowerCase()] || "Risolto";
    const damage = Number(event?.payload?.damage) || 0;
    return `${outcome}${damage > 0 ? ` · ${numberText(damage)} danni` : ""}`;
  }
  if (event?.kind === "scene-add" || event?.kind === "scene-remove" || event?.kind === "initiative-add" || event?.kind === "initiative-remove") {
    return targets.map((target) => target.name).join(", ");
  }
  const names = targets.slice(0, 4).map((target) => target.name).filter(Boolean);
  return `${names.join(", ")}${targets.length > 4 ? ` +${targets.length - 4}` : ""}`;
}

export function aggregateCombatLogEvents(events) {
  const movementGroups = new Map();
  const output = [];
  const normalizedEvents = (Array.isArray(events) ? events : []).map(normalizeCombatLogEvent);
  const movementOrigins = new Map();
  for (const event of normalizedEvents) {
    if (event?.category !== EVENT_CATEGORY_BY_KIND.movement) continue;
    if (event?.action === "move-undo" || event?.payload?.nativeUndo) continue;
    const historyEntryId = String(event?.historyEntryId || "").trim();
    if (!historyEntryId) continue;
    movementOrigins.set(historyEntryId, {
      round: Math.max(1, Number(event.round) || 1),
      turn: clone(event.turn),
      turnId: String(event?.turn?.id || "no-turn"),
    });
  }

  for (const event of normalizedEvents) {
    // A link between floors keeps its own line: its cost is not cells walked.
    if (event?.category !== EVENT_CATEGORY_BY_KIND.movement || event?.kind === "floor-transfer") {
      output.push(event);
      continue;
    }
    const targets = Array.isArray(event.targets) ? event.targets : [];
    for (const target of targets) {
      const undoOfHistoryEntryId = String(target?.undoOfHistoryEntryId || "").trim();
      const origin = undoOfHistoryEntryId
        ? movementOrigins.get(undoOfHistoryEntryId)
        : null;
      const round = origin?.round ?? Math.max(1, Number(event.round) || 1);
      const turnId = origin?.turnId ?? String(event?.turn?.id || "no-turn");
      const targetId = String(target?.id || target?.name || "token");
      const key = `${round}\u0000${turnId}\u0000${targetId}`;
      let aggregate = movementGroups.get(key);
      if (!aggregate) {
        const aggregateTarget = {
          ...clone(target),
          cells: 0,
          from: clone(target?.from),
          to: clone(target?.to),
        };
        delete aggregateTarget.verticalMeters;
        delete aggregateTarget.toElevation;
        const aggregateContext = origin
          ? { ...event, round: origin.round, turn: clone(origin.turn) }
          : event;
        aggregate = {
          ...aggregateContext,
          id: `movement-total:${key}`,
          category: EVENT_CATEGORY_BY_KIND.movement,
          action: "move-total",
          label: `Movimento totale: ${target?.name || "Token"}`,
          targets: [aggregateTarget],
          payload: { targets: [aggregateTarget] },
          // The stored events this total is made of: deleting the row deletes them (history-modal.ts).
          sourceEventIds: [],
        };
        movementGroups.set(key, aggregate);
      }
      const sourceEventId = String(event?.id || "").trim();
      if (sourceEventId && !aggregate.sourceEventIds.includes(sourceEventId)) aggregate.sourceEventIds.push(sourceEventId);
      const aggregateTarget = aggregate.targets[0];
      aggregateTarget.cells = Math.round((Number(aggregateTarget.cells) + (Number(target?.cells) || 0)) * 100) / 100;
      if (!aggregateTarget.from && target?.from) aggregateTarget.from = clone(target.from);
      if (target?.to) aggregateTarget.to = clone(target.to);
      // The height of the turn's moves: from the first recorded one to the last.
      if (Number.isFinite(Number(target?.verticalMeters))) {
        if (!Number.isFinite(Number(aggregateTarget.fromElevation))) aggregateTarget.fromElevation = Number(target.fromElevation) || 0;
        aggregateTarget.toElevation = Number(target.toElevation) || 0;
        aggregateTarget.verticalMeters = Math.round((aggregateTarget.toElevation - aggregateTarget.fromElevation) * 100) / 100;
      }
      if (
        event?.action === "move-undo"
        || event?.payload?.movementCorrection
        || event?.payload?.nativeUndo
      ) {
        const currentSource = String(event?.payload?.undoSource || "").trim()
          || (event?.payload?.nativeUndo ? "obr-native" : "unknown");
        const existingSources = Array.isArray(aggregate?.payload?.undoSources)
          ? aggregate.payload.undoSources
          : [aggregate?.payload?.undoSource].filter(Boolean);
        const undoSources = Array.from(new Set([...existingSources, currentSource]));
        aggregate.payload = {
          ...(aggregate.payload && typeof aggregate.payload === "object" ? aggregate.payload : {}),
          movementCorrection: true,
          nativeUndo: Boolean(aggregate?.payload?.nativeUndo || event?.payload?.nativeUndo),
          undoSource: undoSources.length === 1 ? undoSources[0] : "mixed",
          undoSources,
        };
      }
      aggregate.at = Math.max(Number(aggregate.at) || 0, Number(event.at) || 0);
      aggregate.sequence = Math.max(Number(aggregate.sequence) || 0, Number(event.sequence) || 0);
    }
  }
  output.push(...Array.from(movementGroups.values()).filter((event) =>
    Math.abs(Number(event?.targets?.[0]?.cells) || 0) >= 0.01
    || Math.abs(Number(event?.targets?.[0]?.verticalMeters) || 0) >= 0.01
  ));
  return output.sort((a, b) => {
    const aOrder = Number(a?.sequence) || Number(a?.at) || 0;
    const bOrder = Number(b?.sequence) || Number(b?.at) || 0;
    return aOrder - bOrder;
  });
}

export function serializeCombatLogText(session, events) {
  const lines = [
    `Registro combattimento: ${session?.name || "Combattimento"}`,
    `Inizio: ${new Date(Number(session?.startedAt) || Date.now()).toLocaleString("it-IT")}`,
    "",
  ];
  let lastRound = null;
  for (const event of aggregateCombatLogEvents(events)) {
    const round = Math.max(1, Number(event?.round) || 1);
    if (round !== lastRound) {
      if (lastRound !== null) lines.push("");
      lines.push(`ROUND ${round}`);
      lastRound = round;
    }
    const time = new Date(Number(event?.at) || Date.now()).toLocaleTimeString("it-IT", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    lines.push(`[${time}] ${event?.label || "Evento"}`);
    const detail = combatEventDetail(event);
    if (detail) lines.push(`  ${detail}`);
  }
  return lines.join("\n");
}
