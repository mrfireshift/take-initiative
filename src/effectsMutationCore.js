import { spendBastionDice } from "./bastionDamage.js";
import { wardBlocks } from "./paladinWard.js";
import { ANIMATE_ITEM, DANCING_DODGE } from "./bardOptions.js";
import { UNBREAKABLE } from "./bardSongs.js";
import { STORM } from "./runeKnight.js";
import { FIRE_SPIRIT, STARRY, INFEST, natureWardBlocks, SPIRIT_TOTEM, SPREAD, SYMBIOSIS, wildForm } from "./druidOptions.js";
import { BLADESONG, THIRD_EYE } from "./wizardOptions.js";
import { TELEPATHIC_SPEECH, DIVINE_WINGS, UMBRAL_FORM } from "./sorcererOptions.js";
import { astralForm } from "./monkOptions.js";
import {
  conditionKey,
  getConditionEntryAdditions,
  hasEffectiveCondition,
} from "./conditionRulesCore.js";
import { isDiseaseInstance } from "./cleanseSpellRules.js";
import { normalizeExhaustionLevel } from "./exhaustionCore.js";
import { normalizeEffectSaveReminders } from "./effectSaveReminderCore.js";
import {
  normalizeDeferredEffects,
  normalizeSpellEndConsequences,
} from "./spellLifecycleContracts.js";
import {
  createPendingTermination,
  normalizeTerminationContinuation,
  pendingTerminationForEntry,
  terminalResolutionDescriptor,
  terminationRequestId,
} from "./spellTerminationGatewayCore.js";
import { initiativeTurnKeyAtOrdinal } from "./turnBoundaryCore.js";
import { incapacitationRemovals } from "./conditionAutomationCore.js";

const CONDITION_SCHEMA_VERSION = 2;
const EXHAUSTION_CONDITION = "Indebolimento";

const clone = (value) => {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : []).map((value) => String(value || "").trim()).filter(Boolean)
));

const spellKey = (value) => String(value || "").trim().toLocaleLowerCase("it");

const FREEDOM_OF_MOVEMENT_KEYS = new Set([
  "freedom-of-movement",
  "freedom of movement",
  "libertà di movimento",
  "liberta di movimento",
]);

const FREEDOM_OF_MOVEMENT_IMMUNITIES = Object.freeze({
  names: Object.freeze(["paralizzato", "trattenuto"]),
  magicalOnly: true,
});

function conditionImmunityRules(state) {
  const rules = [];
  // The creature's own immunities (its species: effectsMutations.js), whatever the source of the condition.
  const ownNames = (Array.isArray(state?.conditionImmunities) ? state.conditionImmunities : []).map(conditionKey).filter(Boolean);
  if (ownNames.length) rules.push({ names: new Set(ownNames), magicalOnly: false });
  for (const instance of Array.isArray(state?.conditions) ? state.conditions : []) {
    if (!instance || instance.active === false) continue;
    const raw = instance?.mechanics?.conditionImmunities
      ?? instance?.mechanics?.conditions?.immunities;
    const definition = Array.isArray(raw)
      ? { names: raw }
      : raw && typeof raw === "object"
        ? raw
        : null;
    const names = Array.isArray(definition?.names)
      ? definition.names.map(conditionKey).filter(Boolean)
      : [];
    if (names.length) {
      rules.push({
        names: new Set(names),
        magicalOnly: definition.magicalOnly === true,
      });
    }
  }

  const freedomSpellActive = (Array.isArray(state?.spells) ? state.spells : [])
    .some((spell) => FREEDOM_OF_MOVEMENT_KEYS.has(spellKey(
      typeof spell === "string" ? spell : spell?.spellId,
    )) || FREEDOM_OF_MOVEMENT_KEYS.has(spellKey(
      typeof spell === "string" ? spell : spell?.name,
    )));
  if (freedomSpellActive) {
    rules.push({
      names: new Set(FREEDOM_OF_MOVEMENT_IMMUNITIES.names),
      magicalOnly: true,
    });
  }
  return rules;
}

function magicalConditionApplication(options = {}) {
  const type = String(options?.type || options?.effectType || "")
    .trim()
    .toLocaleLowerCase("it");
  return options?.magical === true
    || String(options?.sourceType || "").trim().toLocaleLowerCase("it") === "spell"
    || type === "spell"
    || type === "spell-effect";
}

function conditionBlockedByImmunity(state, conditionName, options = {}, states) {
  if (wardBlocks(state.purity,state.conditions,states?.get(options.sourceId)?.wardSource,conditionName)) return true;
  if (state.natureWard && natureWardBlocks(states?.get(options.sourceId)?.wardSourceType,conditionName)) return true;
  if (state.diseaseImmune && isDiseaseInstance(options)) return true;
  const name = conditionKey(conditionName);
  if (!name) return false;
  const magical = magicalConditionApplication(options);
  return conditionImmunityRules(state).some((rule) =>
    rule.names.has(name) && (!rule.magicalOnly || magical)
  );
}

function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

// Equal whatever the order of the object keys: a value two writers build in different orders is the same value.
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function sameValueAnyOrder(left, right) {
  return stableJson(left) === stableJson(right);
}

function normalizeState(item) {
  return {
    id: String(item?.id || "").trim(),
    name: String(item?.name || "").trim(),
    spells: Array.isArray(item?.spells) ? clone(item.spells) : [],
    concentrations: item?.concentrations && typeof item.concentrations === "object"
      ? clone(item.concentrations)
      : {},
    conditions: Array.isArray(item?.conditions) ? clone(item.conditions) : [],
    ...(item?.purity ? {purity:true} : {}),
    ...(item?.wardSource ? {wardSource:true} : {}),
    ...(item?.wardSourceType ? {wardSourceType:item.wardSourceType} : {}),
    ...(item?.natureWard ? {natureWard:true} : {}),
    ...(item?.diseaseImmune ? { diseaseImmune:true } : {}),
    ...(Array.isArray(item?.conditionImmunities) && item.conditionImmunities.length
      ? { conditionImmunities: clone(item.conditionImmunities) } : {}),
  };
}

function normalizedExpiry(value, legacyTurns = null, legacyTiming = "rounds") {
  const raw = value && typeof value === "object" ? value : {};
  const duration = (input) => {
    const parsed = Math.floor(Number(input));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  let mode = String(raw.mode || raw.kind || (legacyTurns ? legacyTiming : "manual"))
    .trim()
    .toLocaleLowerCase("it");
  if (mode === "round") mode = "rounds";
  if (!["manual", "rounds", "turn-start", "turn-end", "concentration"].includes(mode)) {
    mode = legacyTurns ? "rounds" : "manual";
  }

  const expiry = { mode };
  if (mode === "rounds" || mode === "turn-start" || mode === "turn-end") {
    expiry.remaining = duration(raw.remaining ?? raw.turns ?? legacyTurns) || 1;
  }
  const actor = String(raw.actor || "").trim().toLocaleLowerCase("it");
  if (actor === "source" || actor === "target") expiry.actor = actor;
  if (raw.actorId) expiry.actorId = String(raw.actorId);
  if (raw.actorName) expiry.actorName = String(raw.actorName);
  if (raw.anchor === "next-turn") expiry.anchor = "next-turn";
  return expiry;
}

function normalizedActivation(value, sourceId, targetId) {
  if (!value || typeof value !== "object") return null;
  const activation = normalizedExpiry(value);
  if (activation.mode !== "turn-start" && activation.mode !== "turn-end") return null;
  activation.actor = activation.actor === "source" ? "source" : "target";
  if (!activation.actorId) {
    activation.actorId = activation.actor === "source" ? sourceId : targetId;
  }
  return activation;
}

function normalizedAppliedAt(value) {
  if (!value || typeof value !== "object") return null;
  const result = {};
  const round = Math.max(1, Math.floor(Number(value.round || 1)));
  if (Number.isFinite(round)) result.round = round;
  if (value.actorId) result.actorId = String(value.actorId);
  if (value.phase) result.phase = String(value.phase);
  if (value.turnKey) result.turnKey = String(value.turnKey);
  return Object.keys(result).length ? result : null;
}

function normalizedSummaryParts(value) {
  return (Array.isArray(value) ? value : [])
    .map((part, index) => {
      const id = String(part?.id || part?.key || `part-${index + 1}`).trim();
      const label = String(part?.label || part?.text || "").trim();
      return id && label
        ? {
          id: id.slice(0, 80),
          label: label.slice(0, 160),
          ...(part?.stack === true ? { stack: true } : {}),
        }
        : null;
    })
    .filter(Boolean)
    .slice(0, 12);
}

function boundaryMatchCount(expiry, actorId, appliedAt, boundaries) {
  return boundaries.filter((boundary) => {
    if (boundary.mode !== expiry.mode || boundary.actorId !== actorId) return false;
    if (expiry.anchor !== "next-turn" || !appliedAt?.turnKey || !boundary.turnKey) return true;
    return boundary.turnKey !== appliedAt.turnKey;
  }).length;
}

export function expiresAtBoundary(instance,boundaries) {
  const expiry=instance?.expiry;
  if (!expiry?.actorId || !["turn-start","turn-end"].includes(expiry.mode) || instance.active===false) return false;
  return boundaryMatchCount(expiry,expiry.actorId,instance.appliedAt,normalizedBoundaries(boundaries))
    >=Math.max(1,Math.floor(Number(expiry.remaining) || 1));
}

function terminalAccumulationRule(spell) {
  const descriptor = terminalResolutionDescriptor(spell);
  const accumulation = descriptor?.accumulation;
  if (!accumulation || typeof accumulation !== "object") return null;
  const path = Array.isArray(accumulation.path)
    ? accumulation.path.map((part) => String(part || "").trim()).filter(Boolean)
    : [];
  const max = Number(accumulation.max);
  if (
    accumulation.mode !== "turn-end"
    || !path.length
    || !Number.isFinite(max)
    || max < 0
  ) return null;
  return {
    ...accumulation,
    path,
    max: Math.floor(max),
  };
}

function temporalActorId(value) {
  return String(value || "").trim().replace(/::p\d+$/u, "");
}

function applyTerminalAccumulation(spell, stateId, boundaries = [], mutationContext = null) {
  const rule = terminalAccumulationRule(spell);
  if (!rule || !Array.isArray(boundaries) || !boundaries.length) return spell;
  const casterId = temporalActorId(spell?.casterId || stateId || "");
  let increment = 0;
  for (const boundary of boundaries) {
    if (boundary?.mode !== rule.mode) continue;
    const actor = rule.actor === "target"
      ? temporalActorId(stateId)
      : casterId;
    if (!actor || temporalActorId(boundary?.actorId) !== actor) continue;
    increment += 1;
  }
  if (!increment) return spell;
  const context = spell?.castContext && typeof spell.castContext === "object"
    ? clone(spell.castContext)
    : {};
  let cursor = context;
  for (let index = 0; index < rule.path.length - 1; index += 1) {
    const part = rule.path[index];
    if (!cursor[part] || typeof cursor[part] !== "object" || Array.isArray(cursor[part])) {
      cursor[part] = {};
    } else {
      cursor[part] = { ...cursor[part] };
    }
    cursor = cursor[part];
  }
  const leaf = rule.path[rule.path.length - 1];
  const current = Math.max(0, Math.floor(Number(cursor[leaf]) || 0));
  const next = Math.min(rule.max, current + increment);
  if (
    next !== current
    && mutationContext
    && typeof mutationContext === "object"
  ) {
    mutationContext.terminalAccumulationApplied = true;
  }
  cursor[leaf] = next;
  return { ...spell, castContext: context };
}

function syncConcentrationCastContext(state) {
  if (!state || !state.concentrations || !Array.isArray(state.spells)) return;
  for (const spell of state.spells) {
    if (!spell?.conc || !spell?.castContext || typeof spell.castContext !== "object") continue;
    const instanceId = String(spell.instanceId || "").trim();
    if (!instanceId) continue;
    const key = Object.keys(state.concentrations).find((candidate) => (
      String(state.concentrations[candidate]?.instanceId || "") === instanceId
    ));
    if (!key) continue;
    const entry = state.concentrations[key] || {};
    // The same context in another key order is no change: rewriting it made every turn boundary a History entry
    // ("Scadenza effetti di turno") for a concentration that did not change (Mano arcana).
    if (sameValueAnyOrder(entry.castContext, spell.castContext)) continue;
    state.concentrations[key] = {
      ...entry,
      castContext: clone(spell.castContext),
    };
  }
}

function conditionInstance(operation, targetId, instanceId, conditionName, overrides = {}) {
  const options = { ...(operation?.options || {}), ...overrides };
  const condition = String(conditionName || operation?.conditionName || "").trim();
  if (!condition || !targetId || !instanceId) return null;
  const sourceId = String(options.sourceId || "").trim();
  const expiry = normalizedExpiry(
    options.expiry,
    Math.max(0, Math.floor(Number(options.turns) || 0)) || null,
    options.durationBy || options.timing || "rounds"
  );
  const activation = normalizedActivation(options.activation, sourceId, targetId);

  if (expiry.mode === "turn-start" || expiry.mode === "turn-end") {
    expiry.actor = expiry.actor === "source" ? "source" : "target";
    if (!expiry.actorId) expiry.actorId = expiry.actor === "source" ? sourceId : targetId;
  }
  const appliedAt = normalizedAppliedAt(options.appliedAt);

  const instance = {
    id: String(instanceId),
    condition,
    active: activation ? false : options.active !== false,
    targetId,
    expiry,
    createdAt: Number(operation?.createdAt) || Date.now(),
  };
  if (activation) instance.activation = activation;
  if (condition==="Afferrato" && Number.isSafeInteger(options.escapeDC) && options.escapeDC>0)
    instance.escapeDC=options.escapeDC;
  if (sourceId) instance.sourceId = sourceId;
  if (options.sourceName) instance.sourceName = String(options.sourceName);
  if (options.parentEffectId) instance.parentEffectId = String(options.parentEffectId);
  if (options.spellName) instance.spellName = String(options.spellName);
  if (options.spellId) instance.spellId = String(options.spellId);
  if (options.type || options.effectType) instance.type = String(options.type || options.effectType);
  if (options.effectId) instance.effectId = String(options.effectId);
  if (options.effectKind === "buff" || options.effectKind === "debuff") {
    instance.effectKind = options.effectKind;
  }
  const summaryParts = normalizedSummaryParts(options.summaryParts);
  if (summaryParts.length) instance.summaryParts = summaryParts;
  if (options.displayLabel) instance.displayLabel = String(options.displayLabel);
  if (options.magical === true) instance.magical = true;
  if (options.effectDetail) instance.effectDetail = String(options.effectDetail);
  if (options.theme && typeof options.theme === "object") {
    instance.theme = clone(options.theme);
  }
  const saveReminders = normalizeEffectSaveReminders(options.saveReminder);
  if (saveReminders.length) {
    instance.saveReminder = saveReminders.length === 1
      ? saveReminders[0]
      : saveReminders;
  }
  const deferredEffects = normalizeDeferredEffects(
    options.deferredEffects ?? options.deferredEffect,
  ).map((effect) => ({
    ...effect,
    ...(sourceId || options.sourceName
      ? {
        provenance: {
          ...(effect.provenance || {}),
          ...(sourceId ? { casterId: sourceId } : {}),
          ...(options.sourceName ? { casterName: String(options.sourceName) } : {}),
        },
      }
      : {}),
  }));
  if (deferredEffects.length) instance.deferredEffects = deferredEffects;
  if (options.mechanics && typeof options.mechanics === "object") {
    instance.mechanics = clone(options.mechanics);
  }
  if (options.manualRemoval === true) instance.manualRemoval = true;
  if (options.mapVisible === false) instance.mapVisible = false;
  if (options.endsParentOnRemoval === true) instance.endsParentOnRemoval = true;
  if (options.endsParentOnExpiry === true) instance.endsParentOnExpiry = true;
  if (options.parentRemoval === "target" || options.parentRemoval === "spell") {
    instance.parentRemoval = options.parentRemoval;
  }
  if (
    options.parentEndCondition
    && typeof options.parentEndCondition === "object"
    && String(options.parentEndCondition.condition || "").trim()
  ) {
    instance.parentEndCondition = clone(options.parentEndCondition);
  }
  if (options.exhaustionContribution === true) instance.exhaustionContribution = true;
  if (condition === EXHAUSTION_CONDITION) {
    instance.level = Math.max(1, normalizeExhaustionLevel(options.level || 1));
  }
  if (appliedAt) instance.appliedAt = appliedAt;
  return instance;
}

function appendCondition(state, operation, targetId, states) {
  if (conditionBlockedByImmunity(
    state,
    operation?.conditionName,
    operation?.options || {}, states,
  )) return;
  const instanceId = String(operation?.instanceIds?.[targetId] || "").trim();
  const instance = conditionInstance(operation, targetId, instanceId, operation.conditionName);
  if (!instance) return;
  if (state.conditions.some((entry) => String(entry?.id || "") === instance.id)) return;
  const parentEffectId = String(instance.parentEffectId || "").trim();
  const matchingIndex = instance.exhaustionContribution === true || !parentEffectId
    ? -1
    : state.conditions.findIndex((entry) =>
      conditionKey(entry) === conditionKey(instance)
      && String(entry?.parentEffectId || "").trim() === parentEffectId
      && String(entry?.sourceId || "").trim() === String(instance.sourceId || "").trim()
      && String(entry?.effectId || "").trim() === String(instance.effectId || "").trim()
    );
  if (matchingIndex >= 0) {
    const existing = state.conditions[matchingIndex];
    state.conditions[matchingIndex] = {
      ...existing,
      ...instance,
      id: existing.id,
      createdAt: existing.createdAt,
    };
    return;
  }

  const previous = clone(state.conditions);
  const next = [...state.conditions, instance];
  for (const addition of getConditionEntryAdditions(previous, next)) {
    const childName = String(addition?.condition || "").trim();
    const childKey = conditionKey(childName);
    const childId = String(
      operation?.consequenceInstanceIds?.[targetId]?.[childKey] || `${instance.id}:automatic:${childKey}`
    ).trim();
    if (!childName || !childId || next.some((entry) => String(entry?.id || "") === childId)) continue;
    const trigger = addition?.triggeredBy || {};
    const child = conditionInstance(operation, targetId, childId, childName, {
      // Le conseguenze automatiche (es. Prono entrando in Privo di sensi)
      // sono condizioni fisiche indipendenti: non devono ereditare lifecycle,
      // mechanics o identity dell'effetto che le ha generate.
      sourceId: "",
      sourceName: "",
      parentEffectId: "",
      spellName: "",
      spellId: "",
      type: "automatic",
      effectId: "",
      effectKind: "",
      magical: false,
      effectDetail: "",
      theme: null,
      saveReminder: null,
      deferredEffects: null,
      deferredEffect: null,
      mechanics: null,
      manualRemoval: false,
      mapVisible: true,
      endsParentOnRemoval: false,
      parentRemoval: "",
      parentEndCondition: null,
      exhaustionContribution: false,
      appliedAt: trigger.appliedAt,
      expiry: { mode: "manual" },
    });
    if (child) next.push(child);
  }
  state.conditions = next;
}

function removeLinkedConditions(state, removedSpells) {
  const parentIds = new Set((removedSpells || [])
    .map((spell) => String(spell?.instanceId || "").trim())
    .filter(Boolean));
  if (!parentIds.size) return;
  // parentEffectId è il legame autorevole col lifecycle del parent.
  // Non dipendere da type=spell: condizioni create da percorsi legacy o
  // normalizzate come condizioni standard devono comunque terminare col parent.
  state.conditions = state.conditions.filter((instance) =>
    !parentIds.has(String(instance?.parentEffectId || "").trim())
  );
}

function removeLinkedConditionsFromAllStates(states, parentEffectId) {
  const parentId = String(parentEffectId || "").trim();
  if (!parentId) return;
  for (const state of states.values()) {
    state.conditions = state.conditions.filter((instance) =>
      String(instance?.parentEffectId || "").trim() !== parentId
    );
  }
}

function applyParentEndConditions(
  state,
  parentEffectIds = [],
  { naturalOnly = false } = {},
) {
  const parentIds = new Set(uniqueIds(parentEffectIds));
  if (!parentIds.size) return;
  const linked = state.conditions.filter((instance) =>
    parentIds.has(String(instance?.parentEffectId || "").trim())
    && instance?.parentEndCondition
    && typeof instance.parentEndCondition === "object"
    && (naturalOnly || instance.parentEndCondition.naturalOnly !== true)
  );
  for (const instance of linked) {
    const consequence = instance.parentEndCondition;
    const conditionName = String(consequence.condition || "").trim();
    const key = conditionKey(conditionName);
    if (!conditionName) continue;
    const hasIndependentMatchingCondition = state.conditions.some((entry) =>
      entry?.active !== false
      && conditionKey(entry) === key
      && !parentIds.has(String(entry?.parentEffectId || "").trim())
    );
    if (hasIndependentMatchingCondition) continue;
    appendCondition(state, {
      createdAt: Number(instance.createdAt) || Date.now(),
      conditionName,
      instanceIds: {
        [state.id]: `${instance.id}:parent-end:${key}`,
      },
      options: {
        type: "automatic",
        ...(consequence.options && typeof consequence.options === "object"
          ? clone(consequence.options)
          : {}),
        expiry: consequence.expiry && typeof consequence.expiry === "object"
          ? clone(consequence.expiry)
          : { mode: "manual" },
      },
    }, state.id);
  }
}

function applyParentEndConditionsToAllStates(states, parentEffectId) {
  const parentId = String(parentEffectId || "").trim();
  if (!parentId) return;
  for (const state of states.values()) {
    applyParentEndConditions(state, [parentId]);
  }
}

function applySpellEndConsequences(state, removedSpells) {
  for (const spell of Array.isArray(removedSpells) ? removedSpells : []) {
    const consequences = normalizeSpellEndConsequences(spell?.onSpellEnd);
    if (!consequences.length) continue;
    for (const consequence of consequences) {
      const targetId = consequence.target === "source"
        ? String(spell?.casterId || "").trim()
        : state.id;
      if (!targetId || targetId !== state.id) continue;
      const parentId = String(spell?.instanceId || spell?.id || "").trim();
      const instanceId = `${parentId}:on-spell-end:${consequence.id}:${targetId}`;
      const options = {
        ...(consequence.options || {}),
        type: "automatic",
        ...(spell?.casterId ? { sourceId: String(spell.casterId) } : {}),
        ...(spell?.casterName ? { sourceName: String(spell.casterName) } : {}),
      };
      delete options.parentEffectId;
      appendCondition(state, {
        operationId: `spell-end:${parentId}:${consequence.id}`,
        createdAt: Number(spell?.appliedAt?.round) || Date.now(),
        conditionName: consequence.condition,
        instanceIds: { [targetId]: instanceId },
        options,
      }, targetId);
    }
  }
}

function removeSpells(state, predicate) {
  const removed = [];
  const next = [];
  for (const spell of state.spells) {
    if (predicate(spell)) removed.push(spell);
    else next.push(spell);
  }
  if (removed.length) {
    state.spells = next;
    applySpellEndConsequences(state, removed);
    removeLinkedConditions(state, removed);
  }
  return removed;
}

function removeSpellByNameAndSource(state, name, casterId) {
  const wanted = spellKey(name);
  const sourceId = String(casterId || "").trim();
  if (!wanted) return [];
  return removeSpells(state, (spell) => {
    if (spellKey(spell?.name) !== wanted) return false;
    if (sourceId && spell?.casterId && String(spell.casterId) !== sourceId) return false;
    return true;
  });
}

function removeSpellByInstance(state, instanceId) {
  const wanted = String(instanceId || "").trim();
  if (!wanted) return [];
  return removeSpells(state, (spell) => String(spell?.instanceId || "") === wanted);
}

function cleanupRemovedSpellLinksFromAllStates(states, removedSpells = []) {
  const parentEffectIds = uniqueIds(
    (Array.isArray(removedSpells) ? removedSpells : [])
      .map((spell) => String(spell?.instanceId || "").trim())
      .filter(Boolean),
  );
  for (const parentEffectId of parentEffectIds) {
    applyParentEndConditionsToAllStates(states, parentEffectId);
    removeLinkedConditionsFromAllStates(states, parentEffectId);
  }
}

// A spell removed from one of its targets (the × on that target's pill) still holds the others: its effects on the
// other tokens end only with the last one (Mass Suggestion on A, B and C). The removed target's own effects already
// went with removeSpells.
function spellsNoLongerHeld(states, removedSpells = []) {
  return (Array.isArray(removedSpells) ? removedSpells : []).filter((spell) => {
    const instanceId = String(spell?.instanceId || "").trim();
    return !instanceId || ![...states.values()].some((state) => (state.spells || []).some((held) => (
      String(held?.instanceId || "").trim() === instanceId
    )));
  });
}

function concentrationMatchesReference(entry, key, reference) {
  const wanted = String(reference || "").trim();
  if (!wanted) return true;
  const pending = pendingTerminationForEntry(entry);
  return spellKey(key) === spellKey(wanted)
    || String(entry?.instanceId || "") === wanted
    || String(pending?.instanceId || "") === wanted;
}

function matchingConcentrationKeys(caster, reference = null) {
  if (!caster) return [];
  const keys = Object.keys(caster.concentrations || {})
    .filter((key) => concentrationMatchesReference(caster.concentrations[key], key, reference));
  return String(reference || "").trim() ? keys.slice(0, 1) : keys;
}

function concentrationEntryForSpell(states, spell) {
  const casterId = String(spell?.casterId || "").trim();
  if (!casterId) return null;
  const caster = states.get(casterId);
  if (!caster) return null;
  const instanceId = String(spell?.instanceId || "").trim();
  const name = String(spell?.name || "").trim();
  const key = Object.keys(caster.concentrations || {}).find((candidate) => {
    const entry = caster.concentrations[candidate] || {};
    const pending = pendingTerminationForEntry(entry);
    return (instanceId && String(entry.instanceId || "") === instanceId)
      || (instanceId && String(pending?.instanceId || "") === instanceId)
      || (name && spellKey(candidate) === spellKey(name));
  });
  return key ? {
    caster,
    key,
    entry: caster.concentrations[key] || {},
  } : null;
}

function terminalResolutionForConcentration(states, caster, entry) {
  const instanceId = String(entry?.instanceId || "").trim();
  const spellCandidates = [];
  if (instanceId) {
    for (const state of states.values()) {
      const spell = state.spells.find((candidate) => (
        String(candidate?.instanceId || "") === instanceId
      ));
      if (spell) spellCandidates.push(spell);
    }
  }
  if (!spellCandidates.length && entry?.name) {
    const name = spellKey(entry.name);
    for (const state of states.values()) {
      const spell = state.spells.find((candidate) => (
        spellKey(candidate?.name) === name
        && (!candidate?.casterId || String(candidate.casterId) === caster.id)
      ));
      if (spell) spellCandidates.push(spell);
    }
  }
  return terminalResolutionDescriptor(entry, spellCandidates[0] || null);
}

function terminationEvent(caster, key, entry, pending, reused = false) {
  return {
    casterId: caster.id,
    concentrationKey: key,
    reference: String(entry?.instanceId || key || "").trim(),
    instanceId: String(pending?.instanceId || entry?.instanceId || key || "").trim(),
    pendingTermination: clone(pending),
    ...(reused ? { reused: true } : {}),
  };
}

function spellTerminationEvent(state, spell, pending, reused = false) {
  const instanceId = String(pending?.instanceId || spell?.instanceId || "").trim();
  return {
    casterId: String(spell?.casterId || state?.id || "").trim(),
    targetId: String(state?.id || "").trim(),
    reference: instanceId || String(spell?.name || "").trim(),
    instanceId,
    pendingTermination: clone(pending),
    ...(reused ? { reused: true } : {}),
  };
}

function beginPendingTermination(states, caster, key, operation = {}, context = {}) {
  const entry = caster?.concentrations?.[key];
  if (!entry || typeof entry !== "object") return null;
  const instanceId = String(entry.instanceId || key || "").trim();
  if (!instanceId) return null;
  if (String(context?.bypassInstanceId || "").trim() === instanceId) return null;

  const existing = pendingTerminationForEntry(entry);
  if (existing) return terminationEvent(caster, key, entry, existing, true);

  const terminalResolution = terminalResolutionForConcentration(states, caster, entry);
  if (!terminalResolution) return null;
  const pending = createPendingTermination({
    instanceId,
    reason: operation?.reason || context?.reason || "termination",
    requestId: operation?.requestId || operation?.operationId
      || terminationRequestId({ casterId: caster.id, instanceId }),
    terminalResolution,
    continuation: operation?.continuation,
    createdAt: operation?.createdAt,
  });
  if (!pending) return null;
  caster.concentrations[key] = {
    ...entry,
    pendingTermination: pending,
  };
  return terminationEvent(caster, key, caster.concentrations[key], pending);
}

function beginPendingSpellTermination(state, spell, operation = {}, context = {}) {
  if (!state || !spell || spell?.conc === true) return null;
  const instanceId = String(spell?.instanceId || "").trim();
  if (!instanceId || String(context?.bypassInstanceId || "").trim() === instanceId) return null;
  const existing = pendingTerminationForEntry(spell);
  if (existing) return spellTerminationEvent(state, spell, existing, true);
  const terminalResolution = applicableTerminalResolution(spell);
  if (!terminalResolution) return null;
  const pending = createPendingTermination({
    instanceId,
    reason: operation?.reason || context?.reason || "termination",
    requestId: operation?.requestId || operation?.operationId
      || terminationRequestId({
        casterId: spell?.casterId || state.id,
        instanceId,
      }),
    terminalResolution,
    continuation: operation?.continuation,
    createdAt: operation?.createdAt,
  });
  if (!pending) return null;
  const index = state.spells.findIndex((candidate) => (
    String(candidate?.instanceId || "").trim() === instanceId
  ));
  if (index < 0) return null;
  state.spells[index] = { ...state.spells[index], pendingTermination: pending };
  return spellTerminationEvent(state, state.spells[index], pending);
}

function pendingEventForSpell(states, spell, operation = {}, context = {}, ownerState = null) {
  if (spell?.conc === true) {
    const match = concentrationEntryForSpell(states, spell);
    if (!match) return null;
    return beginPendingTermination(states, match.caster, match.key, operation, context);
  }
  if (!applicableTerminalResolution(spell)) return null;
  return beginPendingSpellTermination(ownerState, spell, operation, context);
}

function spellHasPendingTermination(states, spell, ownerState = null) {
  if (pendingTerminationForEntry(spell)) return true;
  if (!spell?.conc) {
    return !!pendingTerminationForEntry(
      ownerState?.spells?.find((candidate) => (
        String(candidate?.instanceId || "") === String(spell?.instanceId || "")
      )),
    );
  }
  const match = concentrationEntryForSpell(states, spell);
  if (!match) return false;
  return !!pendingTerminationForEntry(match.entry);
}

function attachTerminationContinuation(states, event, continuation) {
  const normalized = normalizeTerminationContinuation(continuation);
  if (!normalized) return event;
  const caster = states.get(String(event?.casterId || "").trim());
  const key = String(event?.concentrationKey || "").trim();
  const concentrationEntry = caster?.concentrations?.[key];
  const directOwner = key
    ? null
    : states.get(String(event?.targetId || "").trim());
  const directIndex = directOwner && event?.instanceId
    ? directOwner.spells.findIndex((spell) => (
      String(spell?.instanceId || "") === String(event.instanceId)
    ))
    : -1;
  const entry = concentrationEntry || (directIndex >= 0 ? directOwner.spells[directIndex] : null);
  const pending = pendingTerminationForEntry(entry);
  const hasContinuation = pending?.continuation
    && (pending.continuation.operations?.length || pending.continuation.options);
  if (!entry || !pending || hasContinuation) return event;
  const nextPending = { ...pending, continuation: normalized };
  if (concentrationEntry) {
    caster.concentrations[key] = { ...entry, pendingTermination: nextPending };
  } else if (directOwner && directIndex >= 0) {
    directOwner.spells[directIndex] = { ...entry, pendingTermination: nextPending };
  }
  return {
    ...event,
    pendingTermination: clone(nextPending),
  };
}

function breakConcentration(states, casterId, reference = null, context = {}, operation = {}) {
  const caster = states.get(String(casterId || "").trim());
  if (!caster) return null;
  const matchedKeys = matchingConcentrationKeys(caster, reference);

  // Terminal rules arbitrate before ordinary cleanup, preserving the parent
  // and its concentration entry until a resolver explicitly resumes it.
  for (const matchedKey of matchedKeys) {
    const pending = beginPendingTermination(
      states,
      caster,
      matchedKey,
      operation,
      context,
    );
    if (pending) return pending;
  }

  for (const matchedKey of matchedKeys) {
    const entry = caster.concentrations[matchedKey] || {};
    const instanceId = String(entry.instanceId || "").trim();
    const spellName = String(entry.name || matchedKey).trim();
    if (instanceId) applyParentEndConditionsToAllStates(states, instanceId);
    for (const targetId of uniqueIds(entry.targets)) {
      const target = states.get(targetId);
      if (!target) continue;
      if (instanceId) removeSpellByInstance(target, instanceId);
      else removeSpellByNameAndSource(target, spellName, caster.id);
    }
    // 19/12: whoever holds this cast, listed or not: a copy of an affected token carries the spell, not the place in the
    // caster's list, and kept it for good.
    if (instanceId) {
      for (const state of states.values()) {
        removeSpells(state, (spell) => spell?.conc === true && String(spell?.instanceId || "") === instanceId
          && String(spell?.casterId || "") === caster.id);
      }
    }
    if (instanceId) removeSpellByInstance(caster, instanceId);
    else removeSpellByNameAndSource(caster, spellName, caster.id);
    if (instanceId) removeLinkedConditionsFromAllStates(states, instanceId);
    delete caster.concentrations[matchedKey];
  }
  return null;
}

// A spell whose zone stays on the map without its creatures (Entangle's plants, the Watery Sphere, Reverse Gravity): the
// caster holds the zone's owner record (spellStaticZoneCore.js). Freeing its last creature, by hand or by a save, leaves
// the concentration and the zone; a zone that follows its targets (Phantasmal Force's illusion) ends with them.
function concentrationZoneOutlivesTargets(caster, instanceId) {
  const wanted = String(instanceId || "").trim();
  return !!wanted && (caster?.spells || []).some((spell) => String(spell?.instanceId || "").trim() === wanted
    && spell?.castContext?.staticZoneOwner === true && spell?.castContext?.staticZoneTargetScope !== "spell-targets");
}

function breakConcentrationOnTargets(
  states,
  casterId,
  reference,
  targetIds = [],
  context = {},
  operation = {},
) {
  const caster = states.get(String(casterId || "").trim());
  const wanted = String(reference || "").trim();
  const scopedTargets = new Set(uniqueIds(targetIds));
  if (!caster || !wanted || !scopedTargets.size) return null;

  const matchedKey = Object.keys(caster.concentrations || {})
    .find((key) => spellKey(key) === spellKey(wanted) ||
      String(caster.concentrations[key]?.instanceId || "") === wanted);
  if (!matchedKey) return null;

  const entry = caster.concentrations[matchedKey] || {};
  const existingPending = pendingTerminationForEntry(entry);
  if (existingPending) {
    return terminationEvent(caster, matchedKey, entry, existingPending, true);
  }
  const currentTargets = uniqueIds(entry.targets);
  const removedTargets = currentTargets.filter((targetId) => scopedTargets.has(targetId));
  if (!removedTargets.length) return null;

  const instanceId = String(entry.instanceId || "").trim();
  const spellName = String(entry.name || matchedKey).trim();
  const remainingTargets = currentTargets.filter((targetId) => !scopedTargets.has(targetId));

  // Rimuovere l'ultimo target equivale a terminare davvero la concentrazione.
  // Delega al lifecycle completo così spell, parent-end e child effect remoti
  // vengono puliti nello stesso modo del normale concentration:break.
  // Not for a spell whose zone stays without its creatures (Entangle): the concentration and the zone go on.
  if (!remainingTargets.length && !concentrationZoneOutlivesTargets(caster, instanceId)) {
    const pending = beginPendingTermination(states, caster, matchedKey, operation, context);
    if (pending) return pending;
    return breakConcentration(
      states,
      caster.id,
      instanceId || matchedKey,
      context,
      operation,
    );
  }

  for (const targetId of removedTargets) {
    const target = states.get(targetId);
    if (!target) continue;
    if (instanceId) removeSpellByInstance(target, instanceId);
    else removeSpellByNameAndSource(target, spellName, caster.id);
  }

  caster.concentrations[matchedKey] = { ...entry, targets: remainingTargets };
  return null;
}

function applySpellUpsert(state, operation) {
  const expectedInstanceId = String(operation?.expectedInstanceId || "").trim();
  if (expectedInstanceId) {
    const expectedIndex = state.spells.findIndex((spell) => (
      String(spell?.instanceId || "").trim() === expectedInstanceId
    ));
    if (expectedIndex < 0) {
      return {
        reason: "spell-instance-stale",
        itemId: state.id,
        instanceId: expectedInstanceId,
      };
    }
    if (Object.prototype.hasOwnProperty.call(operation, "expectedCastContext")
      && !sameValue(
        state.spells[expectedIndex]?.castContext || {},
        operation.expectedCastContext || {},
      )) {
      return {
        reason: "spell-cast-context-stale",
        itemId: state.id,
        instanceId: expectedInstanceId,
      };
    }
  }
  const sourceId = String(operation?.source || "").trim();
  for (const previousName of uniqueIds(operation?.replaceNames)) {
    removeSpellByNameAndSource(state, previousName, sourceId);
  }

  const name = String(operation?.name || "").trim();
  if (!name) return;
  const instanceId = String(operation?.instanceId || "").trim();
  const spellId = String(operation?.spellId || "").trim();
  const index = instanceId
    ? state.spells.findIndex((spell) => String(spell?.instanceId || "") === instanceId)
    : state.spells.findIndex((spell) =>
      spellKey(spell?.name) === spellKey(name) &&
      (!sourceId || !spell?.casterId || String(spell.casterId) === sourceId)
    );
  const extra = {};
  if (sourceId) extra.casterId = sourceId;
  if (operation?.casterName) extra.casterName = String(operation.casterName);
  if (operation?.conc != null) extra.conc = operation.conc === true;
  if (instanceId) extra.instanceId = instanceId;
  if (spellId) extra.spellId = spellId;
  const appliedAt = normalizedAppliedAt(operation?.appliedAt);
  if (appliedAt) extra.appliedAt = appliedAt;
  if (operation?.castContext && typeof operation.castContext === "object") {
    extra.castContext = clone(operation.castContext);
    // A counter (e.g. Crown of Stars) may carry the context from before the same attack.
    // Only the very same casting can retain these uses.
    if (instanceId && index>=0) {
      const current=state.spells[index].castContext;
      if (current?.empoweredSpell) extra.castContext.empoweredSpell=true;
      if (current?.seekingSpell) extra.castContext.seekingSpell=true;
    }
  }
  if (Array.isArray(operation?.summaryParts)) {
    extra.summaryParts = normalizedSummaryParts(operation.summaryParts);
  }
  const onSpellEnd = normalizeSpellEndConsequences(operation?.onSpellEnd);
  if (onSpellEnd.length) extra.onSpellEnd = { conditions: onSpellEnd };
  const expiry = normalizedExpiry(operation?.expiry);
  if (operation?.expiry && expiry.mode !== "rounds") {
    if (expiry.mode === "turn-start" || expiry.mode === "turn-end") {
      expiry.actor = expiry.actor === "target" ? "target" : "source";
      if (!expiry.actorId) expiry.actorId = expiry.actor === "target" ? state.id : sourceId;
    }
    extra.expiry = expiry;
  }
  const rawTurns = Number(operation?.turns);
  const turns = operation?.allowZeroTurns === true
    ? Math.max(0, Math.floor(Number.isFinite(rawTurns) ? rawTurns : 0))
    : Math.max(1, Math.floor(Number.isFinite(rawTurns) ? rawTurns : 1));

  if (index >= 0) {
    state.spells[index] = { ...state.spells[index], turns, ...extra };
  } else {
    state.spells.push({
      id: String(operation?.entryIds?.[state.id] || `${operation.operationId}:entry:${state.id}`),
      name,
      turns,
      ...extra,
    });
  }
}

// The rounds a change of round takes from (or gives back to) one effect (lot L20, replacing decision D5): each effect
// counts from the round it was applied. Forward, it spends only the rounds after that one; back (◀ over the start of
// a round, Reset round), it gets back only the rounds it had spent, never more than its whole duration. So back,
// forward, a reset and its Undo always agree, as if the duration were tied to the round counter: an effect cast at
// round 4 for 10 rounds has 9 at round 5, 10 after a reset to round 1 (not 13), 9 again after its Undo. A step
// forward from the effect's own round or later spends one round, as before. Without the rounds of the change (a
// manual adjustment, an older command) or the effect's round, the change's delta as it is.
export function roundAnchoredDelta(operation, appliedRound) {
  const delta = Number(operation?.delta || 0);
  const from = Number(operation?.previousRound);
  const to = Number(operation?.nextRound);
  const applied = Math.floor(Number(appliedRound));
  if (!Number.isFinite(delta) || !Number.isFinite(from) || !Number.isFinite(to)
    || !Number.isFinite(applied) || applied < 1) {
    return Number.isFinite(delta) ? delta : 0;
  }
  if (to > from) return -Math.max(0, to - Math.max(from, applied)) || 0;
  if (to < from) return Math.max(0, from - Math.max(to, applied));
  return 0;
}

function applySpellAdjustment(states, operation, context = {}) {
  // Temporal descriptors normally carry raw `{ phase: "start" | "end" }`
  // boundaries.  Normalize them before applying per-instance terminal rules
  // so a boundary that also expires a spell still contributes its final
  // turn-end accumulation before the gateway preserves the parent.
  const boundaries = normalizedBoundaries(operation?.boundaries);
  const expiredConcentrations = [];
  const pendingTerminations = [];
  for (const targetId of uniqueIds(operation?.targetIds)) {
    const state = states.get(targetId);
    if (!state?.spells.length) continue;
    const next = [];
    const removed = [];
    for (const rawSpell of state.spells) {
      if (operation?.boundaries
        && rawSpell?.castContext?.pendingTurnBoundary
        && typeof rawSpell.castContext.pendingTurnBoundary === "object") {
        next.push(rawSpell);
        continue;
      }
      const spell = operation?.boundaries
        && operation?.skipTerminalAccumulation !== true
        && !spellHasPendingTermination(states, rawSpell)
        ? applyTerminalAccumulation(rawSpell, state.id, boundaries, context)
        : rawSpell;
      if (
        spell?.expiry?.mode === "manual" ||
        spell?.expiry?.mode === "turn-start" ||
        spell?.expiry?.mode === "turn-end"
      ) {
        next.push(spell);
        continue;
      }
      const delta = roundAnchoredDelta(operation, spell?.appliedAt?.round);
      // Nothing to spend or give back for this effect (applied after the rounds the change covers): left as it is.
      if (delta === 0) {
        next.push(spell);
        continue;
      }
      const current = Math.max(0, Number(spell?.turns || 0));
      const turns = Math.max(0, current + delta);
      if (turns > 0) next.push({ ...spell, turns });
      else {
        const deferred = current > 0
          && delta < 0
          && operation?.boundaries
          ? deferSpellRoundExpiry(spell, state, boundaries, operation)
          : null;
        if (deferred) {
          next.push(deferred);
          continue;
        }
        const pending = pendingEventForSpell(
          states,
          spell,
          { ...operation, reason: operation?.reason || "expiry" },
          context,
          state,
        );
        if (pending) {
          // La gateway diretta annota il parent in-place prima di restituire
          // l'evento.  Ricava quindi la copia aggiornata dall'owner state,
          // altrimenti la ricostruzione dell'array perderebbe pendingTermination
          // proprio sulle expiry non-concentration.
          const pendingSpell = state.spells.find((candidate) => (
            String(candidate?.instanceId || "").trim()
              === String(spell?.instanceId || "").trim()
          ));
          next.push(pendingSpell?.pendingTermination
            ? { ...spell, pendingTermination: clone(pendingSpell.pendingTermination) }
            : spell);
          pendingTerminations.push(pending);
        } else {
          removed.push(spell);
          if (spell?.conc) expiredConcentrations.push(spell);
        }
      }
    }
    state.spells = next;
    syncConcentrationCastContext(state);
    applySpellEndConsequences(state, removed);
    applyParentEndConditions(
      state,
      removed
        .filter((spell) => spell?.conc === true)
        .map((spell) => spell?.instanceId),
      { naturalOnly: true },
    );
    removeLinkedConditions(state, removed);
  }

  const seen = new Set();
  for (const spell of expiredConcentrations) {
    const casterId = String(spell?.casterId || "").trim();
    const reference = String(spell?.instanceId || spell?.name || "").trim();
    const signature = `${casterId}|${reference}`;
    if (!casterId || !reference || seen.has(signature)) continue;
    seen.add(signature);
    const pending = breakConcentration(
      states,
      casterId,
      reference,
      context,
      { ...operation, reason: operation?.reason || "expiry" },
    );
    if (pending) pendingTerminations.push(pending);
  }
  return pendingTerminations[0] || null;
}

function normalizedBoundaries(boundaries = []) {
  return (Array.isArray(boundaries) ? boundaries : []).map((boundary) => ({
    mode: boundary?.mode === "turn-start" || boundary?.phase === "start" ? "turn-start"
      : boundary?.mode === "turn-end" || boundary?.phase === "end" ? "turn-end"
      : "",
    actorId: String(boundary?.actorId || "").trim(),
    turnKey: String(boundary?.turnKey || "").trim(),
  })).filter((boundary) => boundary.mode && boundary.actorId);
}

function castContextPathValue(root, path) {
  return String(path || "").split(".").filter(Boolean).reduce(
    (value, key) => value && typeof value === "object" ? value[key] : undefined,
    root,
  );
}

function applicableTerminalResolution(spell) {
  const descriptor = terminalResolutionDescriptor(spell);
  if (!descriptor) return null;
  const requiredState = String(
    descriptor.requiresState || descriptor.requiresPlane || "",
  ).trim();
  const statePath = String(descriptor.statePath || "").trim();
  if (
    requiredState
    && statePath
    && String(castContextPathValue(spell?.castContext, statePath) || "").trim()
      !== requiredState
  ) {
    return null;
  }
  return descriptor;
}

function deferredTurnBoundaryForSpell(spell, state, boundaries = [], operation = {}) {
  const existing = spell?.castContext?.pendingTurnBoundary;
  if (existing && typeof existing === "object" && !Array.isArray(existing)) {
    return clone(existing);
  }
  const instanceId = String(spell?.instanceId || "").trim();
  if (!instanceId) return null;
  const descriptors = Array.isArray(spell?.castContext?.turnBoundaryNotices)
    ? spell.castContext.turnBoundaryNotices
    : [];
  const candidates = [...boundaries];
  const previousState = operation?.previousState;
  const nextState = operation?.nextState;
  const order = Array.isArray(previousState?.order) ? previousState.order : [];
  const previousRound = Math.max(1, Math.floor(Number(previousState?.round) || 1));
  const nextRound = Math.max(1, Math.floor(Number(nextState?.round) || 1));
  const expectedCaster = temporalActorId(spell?.casterId || state?.id || "");
  const casterIndex = order.findIndex((id) => temporalActorId(id) === expectedCaster);
  if (order.length && casterIndex >= 0 && nextRound > previousRound) {
    const completedRound = Math.max(previousRound, nextRound - 1);
    candidates.push({
      mode: "turn-end",
      actorId: expectedCaster,
      turnKey: initiativeTurnKeyAtOrdinal(
        order,
        ((completedRound - 1) * order.length) + casterIndex,
      ),
    });
  }
  for (const boundary of candidates) {
    for (const descriptor of descriptors) {
      if (descriptor?.deferRoundExpiry !== true
        || String(descriptor?.timing || "").trim() !== boundary.mode) continue;
      const expectedActor = descriptor.actor === "target"
        ? String(state?.id || "").trim()
        : String(spell?.casterId || state?.id || "").trim();
      if (!expectedActor
        || temporalActorId(expectedActor) !== temporalActorId(boundary.actorId)) continue;
      const requiredState = String(descriptor?.requiresPlane || "").trim();
      if (requiredState
        && String(castContextPathValue(spell?.castContext, descriptor?.statePath) || "").trim()
          !== requiredState) continue;
      const descriptorId = String(descriptor?.id || "").trim();
      const turnKey = String(boundary?.turnKey || "").trim();
      if (!descriptorId || !turnKey) continue;
      const activationId = `${instanceId}:${descriptorId}:${turnKey}`;
      const resolved = spell?.castContext?.resolvedTurnBoundary;
      if (resolved && typeof resolved === "object"
        && String(resolved.activationId || "").trim() === activationId) continue;
      return {
        activationId,
        descriptorId,
        timing: boundary.mode,
        actorId: expectedActor,
        turnKey,
      };
    }
  }
  return null;
}

function deferSpellRoundExpiry(spell, state, boundaries = [], operation = {}) {
  const pending = deferredTurnBoundaryForSpell(spell, state, boundaries, operation);
  if (!pending) return null;
  const castContext = spell?.castContext && typeof spell.castContext === "object"
    ? clone(spell.castContext)
    : {};
  castContext.pendingTurnBoundary = pending;
  return { ...spell, turns: 0, castContext };
}

function finishExpiredConcentrations(states, spells = [], context = {}, operation = {}) {
  const seen = new Set();
  let pendingTermination = null;
  for (const spell of spells) {
    const casterId = String(spell?.casterId || "").trim();
    const reference = String(spell?.instanceId || spell?.name || "").trim();
    const signature = `${casterId}|${reference}`;
    if (!casterId || !reference || seen.has(signature)) continue;
    seen.add(signature);
    const pending = breakConcentration(states, casterId, reference, context, operation);
    if (pending && !pendingTermination) pendingTermination = pending;
  }
  return pendingTermination;
}

function conditionParentRemoval(instance) {
  if (instance?.parentRemoval === "target" || instance?.parentRemoval === "spell") {
    return instance.parentRemoval;
  }
  return instance?.endsParentOnRemoval === true ? "spell" : "";
}

function applySpellBoundaryAdjustment(states, operation, context = {}) {
  const boundaries = normalizedBoundaries(operation?.boundaries);
  if (!boundaries.length) return;
  const expiredConcentrations = [];
  const pendingTerminations = [];
  for (const targetId of uniqueIds(operation?.targetIds)) {
    const state = states.get(targetId);
    if (!state?.spells.length) continue;
    const next = [];
    const removed = [];
    for (const rawSpell of state.spells) {
      const spell = operation?.skipTerminalAccumulation === true
        || spellHasPendingTermination(states, rawSpell)
        ? rawSpell
        : applyTerminalAccumulation(rawSpell, state.id, boundaries, context);
      const expiry = spell?.expiry || {};
      if (expiry.mode !== "turn-start" && expiry.mode !== "turn-end") {
        next.push(spell);
        continue;
      }
      const actorId = String(expiry.actorId || (
        expiry.actor === "target" ? state.id : spell?.casterId
      ) || "").trim();
      const matches = boundaryMatchCount(expiry, actorId, spell?.appliedAt, boundaries);
      const remaining = Math.max(1, Math.floor(Number(expiry.remaining) || 1));
      const nextRemaining = remaining - matches;
      if (nextRemaining > 0) {
        next.push({ ...spell, expiry: { ...expiry, remaining: nextRemaining } });
      } else {
        const pending = pendingEventForSpell(
          states,
          spell,
          { ...operation, reason: operation?.reason || "expiry" },
          context,
          state,
        );
        if (pending) {
          const pendingSpell = state.spells.find((candidate) => (
            String(candidate?.instanceId || "").trim()
              === String(spell?.instanceId || "").trim()
          ));
          next.push(pendingSpell?.pendingTermination
            ? { ...spell, pendingTermination: clone(pendingSpell.pendingTermination) }
            : spell);
          pendingTerminations.push(pending);
        } else {
          removed.push(spell);
          if (spell?.conc) expiredConcentrations.push(spell);
        }
      }
    }
    state.spells = next;
    syncConcentrationCastContext(state);
    applySpellEndConsequences(state, removed);
    applyParentEndConditions(
      state,
      removed
        .filter((spell) => spell?.conc === true)
        .map((spell) => spell?.instanceId),
      { naturalOnly: true },
    );
    removeLinkedConditions(state, removed);
  }
  const pending = finishExpiredConcentrations(
    states,
    expiredConcentrations,
    context,
    { ...operation, reason: operation?.reason || "expiry" },
  );
  if (pending) pendingTerminations.push(pending);
  return pendingTerminations[0] || null;
}

// Returns the spells whose effect ran out with endsParentOnExpiry (endParentsOfExpiredConditions).
function applyConditionBoundaryAdjustment(states, operation) {
  const boundaries = normalizedBoundaries(operation?.boundaries);
  const endedParents = [];
  if (!boundaries.length) return endedParents;
  for (const targetId of uniqueIds(operation?.targetIds)) {
    const state = states.get(targetId);
    if (!state?.conditions.length) continue;
    state.conditions = state.conditions.flatMap((instance) => {
      const activation = instance?.activation || null;
      if (
        instance?.active === false
        && activation
        && (activation.mode === "turn-start" || activation.mode === "turn-end")
      ) {
        const actorId = String(activation.actorId || (
          activation.actor === "source" ? instance?.sourceId : state.id
        ) || "").trim();
        const matches = boundaryMatchCount(activation, actorId, instance?.appliedAt, boundaries);
        const remaining = Math.max(1, Math.floor(Number(activation.remaining) || 1));
        const nextRemaining = remaining - matches;
        if (nextRemaining > 0) {
          return [{ ...instance, activation: { ...activation, remaining: nextRemaining } }];
        }
        const activated = { ...instance, active: true };
        delete activated.activation;
        return [activated];
      }
      if (instance?.effectId===ANIMATE_ITEM && operation.dance?.ids?.includes(targetId)) {
        const {turnKey,actorId}=operation.dance;
        return [{...instance,mechanics:{...instance.mechanics,dance:{turnKey,actorId}}}];
      }
      const expiry = instance?.expiry || {};
      if (expiry.mode !== "turn-start" && expiry.mode !== "turn-end") return [instance];
      const actorId = String(expiry.actorId || (
        expiry.actor === "source" ? instance?.sourceId : state.id
      ) || "").trim();
      const matches = boundaryMatchCount(expiry, actorId, instance?.appliedAt, boundaries);
      const remaining = Math.max(1, Math.floor(Number(expiry.remaining) || 1));
      const nextRemaining = remaining - matches;
      if (nextRemaining > 0) return [{ ...instance, expiry: { ...expiry, remaining: nextRemaining } }];
      const parentId = String(instance?.parentEffectId || "").trim();
      if (instance?.endsParentOnExpiry === true && parentId) {
        endedParents.push({ parentId, sourceId: String(instance?.sourceId || "").trim() });
      }
      return [];
    });
  }
  return endedParents;
}

// An effect that ends its spell when it runs out (endsParentOnExpiry, lot L17: Primordial Ward's immunity, until the
// end of the druid's next turn, then the spell ends). Its expiry at a turn boundary ends the spell, its concentration
// with it. endsParentOnRemoval alone stays for a removal by hand: the per-turn effects of many concentration spells
// carry it, and their running out must not end the whole spell.
function endParentsOfExpiredConditions(states, endedParents, options, context) {
  const seen = new Set();
  for (const { parentId, sourceId } of endedParents || []) {
    if (seen.has(parentId)) continue;
    seen.add(parentId);
    const holders = [...states.values()].filter((state) => state.spells.some((spell) => (
      String(spell?.instanceId || "").trim() === parentId
    )));
    if (!holders.length) continue;
    const spell = holders[0].spells.find((candidate) => String(candidate?.instanceId || "").trim() === parentId);
    const casterId = String(spell?.casterId || sourceId || holders[0].id).trim();
    const result = spell?.conc === true
      ? applyOperation(states, { type: "concentration:break", casterIds: [casterId], reference: parentId, reason: "expiry" }, options, context)
      : applyOperation(states, { type: "spell:remove-instance", targetIds: holders.map((state) => state.id), instanceId: parentId, reason: "expiry" }, options, context);
    if (result?.pendingTermination) return result;
  }
  return null;
}

function applyConditionAdjustment(states, operation) {
  const delta = Number(operation?.delta || 0);
  if (!Number.isFinite(delta) || delta === 0) return;
  for (const targetId of uniqueIds(operation?.targetIds)) {
    const state = states.get(targetId);
    if (!state?.conditions.length) continue;
    const next = [];
    for (const instance of state.conditions) {
      const expiry = instance.expiry || { mode: "manual" };
      const mode = String(expiry.mode || "").trim().toLocaleLowerCase("it");
      const duration = (input) => {
        const parsed = Math.floor(Number(input));
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      };
      const remaining = duration(expiry.remaining);
      if (mode !== "rounds" || !remaining) {
        next.push(instance);
        continue;
      }
      // Counted from the round the effect was applied, as the spells (roundAnchoredDelta).
      const instanceDelta = roundAnchoredDelta(operation, instance?.appliedAt?.round);
      if (instanceDelta === 0) {
        next.push(instance);
        continue;
      }
      const nextRemaining = Math.max(0, remaining + instanceDelta);
      if (nextRemaining > 0) {
        next.push({
          ...instance,
          expiry: { ...expiry, remaining: nextRemaining },
        });
      }
    }
    state.conditions = next;
  }
}

// Manual duration override (GM): one value for the whole effect. Conditions are matched by id or
// by their parent effect (spell or class-feature instance); spells by instance id. Turn-anchored
// timings keep their anchor and only change how many boundaries remain.
function overriddenExpiry(expiry, override) {
  const current = expiry && typeof expiry === "object" ? expiry : { mode: "manual" };
  if (override?.mode === "manual") return { mode: "manual" };
  const remaining = Math.max(1, Math.min(100000, Math.floor(Number(override?.remaining) || 1)));
  const mode = String(current.mode || "").trim().toLocaleLowerCase("it");
  if (mode === "turn-start" || mode === "turn-end") return { ...current, remaining };
  return { mode: "rounds", remaining };
}

function applyDurationOverride(states, operation) {
  const override = operation?.override;
  if (override?.mode !== "manual" && !(Math.floor(Number(override?.remaining)) > 0)) return;
  const instanceIds = new Set(uniqueIds(operation?.conditionInstanceIds));
  const parentEffectId = String(operation?.parentEffectId || "").trim();
  const spellInstanceId = String(operation?.spellInstanceId || "").trim();
  for (const targetId of uniqueIds(operation?.targetIds)) {
    const state = states.get(targetId);
    if (!state) continue;
    state.conditions = state.conditions.map((instance) => {
      const matches = instanceIds.has(String(instance?.id || ""))
        || (parentEffectId && String(instance?.parentEffectId || "").trim() === parentEffectId);
      if (!matches) return instance;
      const mode = String(instance?.expiry?.mode || "").trim();
      // A spell pill without its own timer ends with its spell, which the override updates below.
      if (mode === "concentration" || (mode === "manual" && instance?.type === "spell")) return instance;
      return { ...instance, expiry: overriddenExpiry(instance.expiry, override) };
    });
    if (!spellInstanceId) continue;
    state.spells = state.spells.map((spell) => {
      if (String(spell?.instanceId || "").trim() !== spellInstanceId) return spell;
      const mode = String(spell?.expiry?.mode || "").trim();
      if (override.mode === "manual") return { ...spell, expiry: { mode: "manual" } };
      const remaining = Math.max(1, Math.min(100000, Math.floor(Number(override.remaining))));
      if (mode === "turn-start" || mode === "turn-end") return { ...spell, expiry: { ...spell.expiry, remaining } };
      if (mode === "rounds") return { ...spell, turns: remaining, expiry: { ...spell.expiry, remaining } };
      if (mode === "manual") {
        const { expiry: _manualExpiry, ...rest } = spell;
        return { ...rest, turns: remaining };
      }
      return { ...spell, turns: remaining };
    });
  }
}

function applyConditionAutomation(states, subjectIds, context = {}, operation = {}) {
  const incapacitated = new Set();
  for (const subjectId of uniqueIds(subjectIds)) {
    const subject = states.get(subjectId);
    if (subject && hasEffectiveCondition(subject.conditions, "Incapacitato")) {
      incapacitated.add(subjectId);
    }
  }
  if (!incapacitated.size) return null;

  for (const casterId of incapacitated) {
    // Concentration uses the termination gateway. Astral forms end on the final condition set below.
    const pending = breakConcentration(states, casterId, null, context, operation);
    if (pending) return pending;
  }
  // A grapple ends when its grappler is incapacitated, never because the grappled creature is (a grapple whose source
  // is the creature itself, the condition panel's default source); the Restrained that lasts while it holds goes with it.
  const released = new Set(incapacitationRemovals([...states.values()], [...incapacitated], (state) => state.conditions)
    .map((removal) => `${removal.itemId}|${removal.instanceId}`));
  if (!released.size) return null;
  for (const state of states.values()) {
    state.conditions = state.conditions.filter((instance) =>
      !released.has(`${String(state.id || "")}|${String(instance?.id || "")}`)
    );
  }
  return null;
}

function pendingEventForSpellRemoval(states, state, predicate, operation, context) {
  const spell = state?.spells?.find((candidate) => predicate(candidate));
  return spell ? pendingEventForSpell(states, spell, operation, context, state) : null;
}

function concentrationKeyForPending(caster, operation = {}) {
  const requestedInstance = String(operation?.instanceId || "").trim();
  const reference = String(operation?.reference || "").trim();
  return Object.keys(caster?.concentrations || {}).find((key) => {
    const entry = caster.concentrations[key] || {};
    const pending = pendingTerminationForEntry(entry);
    return (requestedInstance && String(entry.instanceId || "") === requestedInstance)
      || (requestedInstance && String(pending?.instanceId || "") === requestedInstance)
      || (reference && concentrationMatchesReference(entry, key, reference));
  }) || "";
}

function directPendingSpellForOperation(states, operation = {}) {
  const requestedInstance = String(operation?.instanceId || "").trim();
  const reference = String(operation?.reference || "").trim();
  const casterId = String(operation?.casterId || operation?.casterIds?.[0] || "").trim();
  for (const state of states.values()) {
    for (const spell of Array.isArray(state?.spells) ? state.spells : []) {
      const pending = pendingTerminationForEntry(spell);
      if (!pending) continue;
      const instanceId = String(spell?.instanceId || pending?.instanceId || "").trim();
      if (requestedInstance && instanceId !== requestedInstance) continue;
      if (!requestedInstance && reference
        && spellKey(spell?.name) !== spellKey(reference)
        && instanceId !== reference) continue;
      if (casterId
        && String(spell?.casterId || state.id || "").trim() !== casterId
        && String(state.id || "").trim() !== casterId) continue;
      return { state, spell, pending, instanceId };
    }
  }
  return null;
}

function replayTerminationContinuation(states, pending, context = {}) {
  const continuation = normalizeTerminationContinuation(pending?.continuation);
  if (!continuation?.operations?.length) return null;
  for (const [index, continuationOperation] of continuation.operations.entries()) {
    const replayOperation = {
      ...continuationOperation,
      operationId: continuationOperation?.operationId
        || `${pending.requestId}:continuation:${index + 1}`,
      createdAt: continuationOperation?.createdAt || Date.now(),
    };
    const outcome = applyOperation(
      states,
      replayOperation,
      context?.options || {},
      context,
    );
    if (outcome?.terminationConflict) return outcome;
    if (outcome?.pendingTermination) {
      const remaining = continuation.operations.slice(index + 1);
      const nested = attachTerminationContinuation(
        states,
        outcome.pendingTermination,
        remaining.length ? { operations: remaining } : null,
      );
      return { ...outcome, pendingTermination: nested.pendingTermination };
    }
  }
  return null;
}

function resumeTermination(states, operation, context = {}) {
  const casterId = String(operation?.casterId || operation?.casterIds?.[0] || "").trim();
  const caster = states.get(casterId);
  if (!caster) return {
    terminationConflict: { reason: "terminal-resolution-caster-missing", casterId },
  };
  const direct = directPendingSpellForOperation(states, operation);
  if (direct) {
    const requestId = String(operation?.requestId || "").trim();
    if (!requestId || requestId !== String(direct.pending.requestId || "")) return {
      terminationConflict: {
        reason: "terminal-resolution-stale-request",
        casterId,
        instanceId: direct.instanceId || null,
        requestId: requestId || null,
      },
    };
    const removedSpells = removeSpellByInstance(direct.state, direct.instanceId);
    cleanupRemovedSpellLinksFromAllStates(states, removedSpells);
    return replayTerminationContinuation(states, direct.pending, context);
  }
  const key = concentrationKeyForPending(caster, operation);
  if (!key) return {
    terminationConflict: {
      reason: "terminal-resolution-instance-missing",
      casterId,
      instanceId: String(operation?.instanceId || operation?.reference || "").trim() || null,
    },
  };
  const entry = caster.concentrations[key] || {};
  const pending = pendingTerminationForEntry(entry);
  if (!pending) return {
    terminationConflict: {
      reason: "terminal-resolution-not-pending",
      casterId,
      instanceId: String(entry.instanceId || key),
    },
  };
  const requestId = String(operation?.requestId || "").trim();
  if (!requestId || requestId !== String(pending.requestId || "")) return {
    terminationConflict: {
      reason: "terminal-resolution-stale-request",
      casterId,
      instanceId: String(pending.instanceId || entry.instanceId || key),
      requestId: requestId || null,
    },
  };

  const instanceId = String(pending.instanceId || entry.instanceId || key).trim();
  const resumed = breakConcentration(
    states,
    caster.id,
    instanceId,
    { ...context, bypassInstanceId: instanceId },
    { ...operation, reason: "terminal-resolution-resume" },
  );
  if (resumed) return resumed;
  return replayTerminationContinuation(states, pending, context);
}

function applyOperation(states, operation, options = {}, context = {}) {
  const targetIds = uniqueIds(operation?.targetIds);
  switch (operation?.type) {
    case "spell:set":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        const nextSpells = Array.isArray(operation.spells) ? clone(operation.spells) : [];
        const nextInstanceIds = new Set(nextSpells
          .map((spell) => String(spell?.instanceId || "").trim())
          .filter(Boolean));
        for (const spell of state.spells) {
          const instanceId = String(spell?.instanceId || "").trim();
          if (!instanceId || nextInstanceIds.has(instanceId)) continue;
          const pending = pendingEventForSpell(
            states,
            spell,
            operation,
            context,
            state,
          );
          if (pending) return { pendingTermination: pending, deferOperation: true };
        }
        state.spells = nextSpells;
      }
      break;
    // One use per casting, shared by every linked target. Never restore an expired spell.
    case "spell:use-roll-metamagic": {
      const {casterId,instanceId,spellId,field}=operation;
      const matches=entry=>entry.instanceId===instanceId && entry.spellId===spellId;
      const parents=Object.values(states.get(casterId)?.concentrations || {}).filter(matches);
      const spells=Array.from(states.values()).flatMap(state=>
        state.spells.filter(entry=>matches(entry) && entry.casterId===casterId));
      const entries=[...parents,...spells];
      if (!instanceId || !spellId || !["empoweredSpell","seekingSpell"].includes(field) ||
          !entries.length || entries.some(entry=>entry.castContext?.[field]) ||
          (!parents.length && spells.some(entry=>entry.conc))) {
        return {operationConflict:{reason:"spell-cast-context-stale",itemId:casterId,instanceId}};
      }
      for (const entry of entries) entry.castContext={...entry.castContext,[field]:true};
      break;
    }
    case "spell:upsert":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        for (const previousName of uniqueIds(operation?.replaceNames)) {
          const pending = pendingEventForSpellRemoval(
            states,
            state,
            (spell) => (
              spellKey(spell?.name) === spellKey(previousName)
              && (!operation.source
                || !spell?.casterId
                || String(spell.casterId) === String(operation.source))
            ),
            { ...operation, reason: operation?.reason || "replacement" },
            context,
          );
          if (pending) return { pendingTermination: pending, deferOperation: true };
        }
        const conflict = applySpellUpsert(state, operation);
        if (conflict) return { operationConflict: conflict };
      }
      break;
    case "spell:remove-instance":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        const pending = pendingEventForSpellRemoval(
          states,
          state,
          (spell) => String(spell?.instanceId || "") === String(operation.instanceId || ""),
          operation,
          context,
        );
        if (pending) return { pendingTermination: pending, deferOperation: true };
        const removedSpells = removeSpellByInstance(state, operation.instanceId);
        cleanupRemovedSpellLinksFromAllStates(states, spellsNoLongerHeld(states, removedSpells));
      }
      break;
    case "spell:remove-name-source":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        const pending = pendingEventForSpellRemoval(
          states,
          state,
          (spell) => (
            spellKey(spell?.name) === spellKey(operation.name)
            && (!operation.casterId
              || !spell?.casterId
              || String(spell.casterId) === String(operation.casterId))
          ),
          operation,
          context,
        );
        if (pending) return { pendingTermination: pending, deferOperation: true };
        const removedSpells = removeSpellByNameAndSource(state, operation.name, operation.casterId);
        cleanupRemovedSpellLinksFromAllStates(states, spellsNoLongerHeld(states, removedSpells));
      }
      break;
    case "spell:clear-non-concentration":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        for (const spell of state.spells) {
          if (spell?.conc) continue;
          const pending = pendingEventForSpell(
            states,
            spell,
            operation,
            context,
            state,
          );
          if (pending) return { pendingTermination: pending, deferOperation: true };
        }
        removeSpells(state, (spell) => !spell?.conc);
      }
      break;
    case "spell:adjust":
      {
        const pending = applySpellAdjustment(states, operation, context);
        if (pending) return { pendingTermination: pending };
      }
      break;
    case "effects:tick-round":
      {
        const pending = applySpellAdjustment(states, operation, context);
        if (pending) return { pendingTermination: pending };
      }
      applyConditionAdjustment(states, operation);
      break;
    case "condition:spend-bastion":
      return spendBastionDice(states.get(operation.targetIds[0]),operation);
    case "condition:adjust":
      applyConditionAdjustment(states, operation);
      break;
    case "effects:set-duration":
      applyDurationOverride(states, operation);
      break;
    case "effects:tick-boundaries":
      {
        const pending = applySpellBoundaryAdjustment(states, operation, context);
        if (pending) return { pendingTermination: pending };
      }
      {
        const ended = endParentsOfExpiredConditions(states, applyConditionBoundaryAdjustment(states, operation), options, context);
        if (ended) return ended;
      }
      break;
    case "condition:tick-boundaries":
      {
        const ended = endParentsOfExpiredConditions(states, applyConditionBoundaryAdjustment(states, operation), options, context);
        if (ended) return ended;
      }
      break;
    case "concentration:register": {
      const caster = states.get(String(operation.casterId || "").trim());
      const key = spellKey(operation.name);
      if (!caster || !key) break;
      const pendingEntry = Object.entries(caster.concentrations || {})
        .find(([, entry]) => pendingTerminationForEntry(entry));
      if (pendingEntry) {
        const pending = pendingTerminationForEntry(pendingEntry[1]);
        return {
          pendingTermination: terminationEvent(
            caster,
            pendingEntry[0],
            pendingEntry[1],
            pending,
            true,
          ),
          deferOperation: true,
        };
      }
      const previous = caster.concentrations[key] && typeof caster.concentrations[key] === "object"
        ? caster.concentrations[key]
        : {};
      const entry = {
        ...previous,
        targets: uniqueIds([...(previous.targets || []), ...targetIds]),
        name: String(operation.name || "").trim(),
      };
      if (operation.instanceId) entry.instanceId = String(operation.instanceId);
      if (operation.spellId) entry.spellId = String(operation.spellId);
      const appliedAt = normalizedAppliedAt(operation.appliedAt);
      if (appliedAt) entry.appliedAt = appliedAt;
      if (operation.castContext && typeof operation.castContext === "object") {
        entry.castContext = clone(operation.castContext);
      }
      caster.concentrations[key] = entry;
      break;
    }
    case "concentration:break":
      for (const casterId of uniqueIds(operation.casterIds || [operation.casterId])) {
        const pending = breakConcentration(
          states,
          casterId,
          operation.reference ?? null,
          context,
          operation,
        );
        if (pending) return { pendingTermination: pending };
      }
      break;
    case "termination:request":
      for (const state of states.values()) {
        const requested = String(operation?.instanceId || operation?.reference || "").trim();
        const spell = state.spells.find((candidate) => (
          candidate?.conc !== true
          && (!requested
            || String(candidate?.instanceId || "") === requested
            || spellKey(candidate?.name) === spellKey(requested))
          && (!operation?.casterId
            || String(candidate?.casterId || state.id || "") === String(operation.casterId))
        ));
        if (!spell) continue;
        const pending = pendingEventForSpell(states, spell, operation, context, state);
        if (pending) return { pendingTermination: pending, deferOperation: true };
      }
      for (const casterId of uniqueIds(operation.casterIds || [operation.casterId])) {
        const pending = breakConcentration(
          states,
          casterId,
          operation.reference ?? operation.instanceId ?? null,
          context,
          operation,
        );
        if (pending) return { pendingTermination: pending };
      }
      break;
    case "concentration:break-targets":
      for (const casterId of uniqueIds(operation.casterIds || [operation.casterId])) {
        const pending = breakConcentrationOnTargets(
          states,
          casterId,
          operation.reference ?? null,
          targetIds,
          context,
          operation,
        );
        if (pending) return { pendingTermination: pending };
      }
      break;
    case "condition:add":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (state) appendCondition(state, operation, targetId, states);
      }
      break;
    case "condition:add-instances": {
      const byTarget = operation.instancesByTarget && typeof operation.instancesByTarget === "object"
        ? operation.instancesByTarget
        : {};
      for (const [targetId, additions] of Object.entries(byTarget)) {
        const state = states.get(targetId);
        if (!state || !Array.isArray(additions) || !additions.length) continue;
        const known = new Set(state.conditions.map((instance) => String(instance?.id || "")));
        for (const instance of additions) {
          const id = String(instance?.id || "").trim();
          if (!id || known.has(id)) continue;
          if (conditionBlockedByImmunity(
            state,
            instance?.condition || instance?.name,
            instance, states,
          )) continue;
          state.conditions.push(clone(instance));
          known.add(id);
        }
      }
      break;
    }
    case "condition:set-instances": {
      const byTarget = operation.instancesByTarget && typeof operation.instancesByTarget === "object"
        ? operation.instancesByTarget
        : {};
      for (const [targetId, instances] of Object.entries(byTarget)) {
        const state = states.get(targetId);
        if (!state) continue;
        const previous = clone(state.conditions);
        state.conditions = Array.isArray(instances) ? clone(instances) : [];
        if (operation.applyEntryConsequences !== true) continue;
        for (const addition of getConditionEntryAdditions(previous, state.conditions)) {
          const childName = String(addition?.condition || "").trim();
          const childKey = conditionKey(childName);
          const childId = String(
            operation?.consequenceInstanceIds?.[targetId]?.[childKey]
            || `${operation.operationId}:automatic:${targetId}:${childKey}`
          ).trim();
          if (!childName || !childId || state.conditions.some((entry) => String(entry?.id || "") === childId)) {
            continue;
          }
          const child = conditionInstance(operation, targetId, childId, childName, {
            type: "automatic",
            appliedAt: addition?.triggeredBy?.appliedAt,
            expiry: { mode: "manual" },
          });
          if (child) state.conditions.push(child);
        }
      }
      break;
    }
    case "condition:add-custom": {
      // Only the GM's custom conditions count for the limit: the effects of spells and class features, «Reazione
      // usata» and the other named instances outside the catalogue are never the one replaced.
      const known = new Set((options.knownConditionNames || []).map(conditionKey));
      const maxCustom = Math.max(1, Number(options.maxCustomConditions) || 3);
      const customOperation = { ...operation, options: { ...(operation.options || {}), type: "custom" } };
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        const customIndexes = state.conditions
          .map((instance, index) => (
            !known.has(conditionKey(instance))
            && (instance?.type === "custom" || String(instance?.id || "").startsWith("legacy:custom:"))
              ? index
              : -1
          ))
          .filter((index) => index >= 0);
        if (customIndexes.length >= maxCustom) {
          state.conditions.splice(customIndexes[customIndexes.length - 1], 1);
        }
        appendCondition(state, customOperation, targetId, states);
      }
      break;
    }
    case "condition:toggle":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (!state) continue;
        const active = state.conditions.some((instance) =>
          conditionKey(instance) === conditionKey(operation.conditionName)
        );
        if (active) {
          state.conditions = state.conditions.filter((instance) =>
            conditionKey(instance) !== conditionKey(operation.conditionName)
          );
        } else {
          appendCondition(state, operation, targetId, states);
        }
      }
      break;
    case "condition:remove-instances": {
      const byItem = new Map();
      for (const removal of operation.removals || []) {
        const itemId = String(removal?.itemId || "").trim();
        const instanceId = String(removal?.instanceId || "").trim();
        if (!itemId || !instanceId) continue;
        const ids = byItem.get(itemId) || new Set();
        ids.add(instanceId);
        byItem.set(itemId, ids);
      }
      for (const [itemId, instanceIds] of byItem) {
        const state = states.get(itemId);
        if (!state) continue;
        const parentActions = new Map();
        for (const instance of state.conditions) {
          if (!instanceIds.has(String(instance?.id || ""))) continue;
          const parentId = String(instance?.parentEffectId || "").trim();
          const policy = conditionParentRemoval(instance);
          if (!parentId || !policy) continue;
          const previous = parentActions.get(parentId);
          parentActions.set(parentId, {
            parentId,
            policy: previous?.policy === "spell" || policy === "spell" ? "spell" : "target",
            sourceId: String(instance?.sourceId || previous?.sourceId || "").trim(),
          });
        }
        // Preflight concentration termination before removing the child
        // condition or parent spell. A terminal rule must preserve the full
        // parent instance while its resolver is pending.
        for (const action of parentActions.values()) {
          const concentrationSpell = state.spells.find((spell) => (
            String(spell?.instanceId || "") === action.parentId && spell?.conc === true
          ));
          if (!concentrationSpell) continue;
          const match = concentrationEntryForSpell(states, concentrationSpell);
          const entry = match?.entry || {};
          const currentTargets = uniqueIds(entry.targets);
          const terminatesWholeInstance = action.policy === "spell"
            || (!currentTargets.some((targetId) => targetId !== itemId)
              && !concentrationZoneOutlivesTargets(states.get(String(concentrationSpell.casterId || "").trim()), action.parentId));
          if (!terminatesWholeInstance) continue;
          const pending = pendingEventForSpell(
            states,
            concentrationSpell,
            operation,
            context,
            state,
          );
          if (pending) return { pendingTermination: pending, deferOperation: true };
        }
        state.conditions = state.conditions.filter((instance) =>
          !instanceIds.has(String(instance?.id || ""))
        );
        const globallyRemovedSpells = [];
        for (const action of parentActions.values()) {
          const removedSpells = removeSpellByInstance(state, action.parentId);
          if (action.policy === "target") {
            const concentrationSpell = removedSpells.find((spell) => spell?.conc);
            const casterId = String(
              concentrationSpell?.casterId || action.sourceId || ""
            ).trim();
            if (casterId) {
              const pending = breakConcentrationOnTargets(
                states,
                casterId,
                action.parentId,
                [itemId],
                context,
                operation,
              );
              if (pending) return { pendingTermination: pending };
            }
          } else {
            globallyRemovedSpells.push(...removedSpells.filter((spell) => spell?.conc));
          }
        }
        const pending = finishExpiredConcentrations(
          states,
          globallyRemovedSpells,
          context,
          operation,
        );
        if (pending) return { pendingTermination: pending, deferOperation: true };
      }
      break;
    }
    case "condition:remove-parent-effects": {
      const byItem = new Map();
      for (const removal of operation.removals || []) {
        const itemId = String(removal?.itemId || "").trim();
        const parentEffectId = String(removal?.parentEffectId || "").trim();
        if (!itemId || !parentEffectId) continue;
        const ids = byItem.get(itemId) || new Set();
        ids.add(parentEffectId);
        byItem.set(itemId, ids);
      }
      const globalParentIds = new Set(
        (Array.isArray(operation.parentEffectIds) ? operation.parentEffectIds : [])
          .map((value) => String(value || "").trim())
          .filter(Boolean)
      );
      if (globalParentIds.size) {
        for (const itemId of states.keys()) byItem.set(itemId, globalParentIds);
      }
      for (const [itemId, parentIds] of byItem) {
        const state = states.get(itemId);
        if (state) state.conditions = state.conditions.filter((instance) => {
          if (!parentIds.has(String(instance?.parentEffectId || "").trim())) return true;
          // Se conditionTypes è esplicito, conserva il filtro richiesto dal caller
          // (es. class-feature). Senza filtro, il parentEffectId è autorevole e
          // l'intero effetto figlio va rimosso indipendentemente dal campo type.
          if (!Array.isArray(operation.conditionTypes)) return false;
          const allowedTypes = operation.conditionTypes.map((value) => String(value || ""));
          return !allowedTypes.includes(String(instance?.type || ""));
        });
      }
      break;
    }
    case "condition:remove-name":
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (state) state.conditions = state.conditions.filter((instance) =>
          conditionKey(instance) !== conditionKey(operation.conditionName)
        );
      }
      break;
    case "condition:clear":
      // The exhaustion the character sheet keeps (type initiative-card) stays: the sheet and the token stay in step.
      for (const targetId of targetIds) {
        const state = states.get(targetId);
        if (state) state.conditions = state.conditions.filter((instance) => instance?.type === "initiative-card");
      }
      break;
    case "condition:automate":
      {
        const pending = applyConditionAutomation(
          states,
          operation.subjectIds || targetIds,
          context,
          operation,
        );
        if (pending) return { pendingTermination: pending, deferOperation: true };
      }
      break;
    case "termination:resume": {
      const outcome = resumeTermination(states, operation, context);
      if (outcome?.terminationConflict || outcome?.pendingTermination) return outcome;
      break;
    }
    default:
      break;
  }
  return null;
}

export function buildEffectsMutationPlan(items = [], operations = [], options = {}) {
  const original = new Map();
  const states = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const state = normalizeState(item);
    if (!state.id || states.has(state.id)) continue;
    original.set(state.id, clone(state));
    states.set(state.id, state);
  }

  const terminationEvents = [];
  const terminationConflicts = [];
  const operationConflicts = [];
  const orderedOperations = Array.isArray(operations) ? operations : [];
  const context = {
    options,
    bypassInstanceId: "",
    terminalAccumulationApplied: false,
  };
  for (let index = 0; index < orderedOperations.length; index += 1) {
    const operation = orderedOperations[index];
    const outcome = applyOperation(states, operation, options, context);
    if (outcome?.operationConflict) {
      operationConflicts.push(clone(outcome.operationConflict));
      break;
    }
    if (outcome?.terminationConflict) {
      terminationConflicts.push(clone(outcome.terminationConflict));
      break;
    }
    if (outcome?.pendingTermination) {
      const event = outcome.pendingTermination;
      const explicitContinuation = normalizeTerminationContinuation(operation?.continuation);
      const tailOperations = orderedOperations.slice(index + 1);
      const continuationOperations = outcome.deferOperation
        ? [operation, ...tailOperations]
        : tailOperations;
      const continuation = explicitContinuation?.operations?.length
        ? explicitContinuation
        : continuationOperations.length
          ? { operations: clone(continuationOperations) }
          : null;
      const attached = attachTerminationContinuation(states, event, continuation);
      const signature = `${attached?.casterId || ""}|${attached?.instanceId || ""}`;
      if (!terminationEvents.some((candidate) => (
        `${candidate?.casterId || ""}|${candidate?.instanceId || ""}` === signature
      ))) {
        terminationEvents.push(clone(attached));
      }
      // The original lifecycle tail is the gateway continuation. Do not
      // apply it while the terminal resolution is pending.
      break;
    }
  }

  const changes = [];
  for (const [id, state] of states) {
    // At 0 HP a Bard may still be alive. Only actual death ends the object's animation.
    if (state.conditions.some(c=>c.effectId===ANIMATE_ITEM)) {
      state.conditions=state.conditions.filter(c=>c.effectId!==ANIMATE_ITEM ||
        !hasEffectiveCondition(states.get(c.sourceId)?.conditions || [],"Morto"));
    }
    if (state.conditions.some(c=>c.effectId===DANCING_DODGE) && !state.conditions.some(c=>c.effectId===ANIMATE_ITEM))
      state.conditions=state.conditions.filter(c=>c.effectId!==DANCING_DODGE);
    const before = original.get(id);
    const zombie=c=>c.effectId===INFEST && c.active!==false && c.mechanics?.transformation?.form;
    const former=before.conditions.find(zombie);
    if (!former && state.conditions.some(zombie)) {
      state.conditions=state.conditions.filter(c=>!["Morto","Privo di sensi","Stabile"].includes(c.condition));
    } else if (former && !state.conditions.some(zombie) && !hasEffectiveCondition(state.conditions,"Morto")) {
      state.conditions=state.conditions.filter(c=>c.condition!=="Privo di sensi" && c.condition!=="Stabile");
      state.conditions.push(conditionInstance({},id,"fungal-end:"+former.id,"Morto",{type:"automatic",manualRemoval:true}));
    }
    // A cloud belongs to the activation that created it. Older clouds lack the instance link.
    if (state.conditions.some(c=>c.effectId===SPREAD) && !sameValue(before.conditions,state.conditions)) {
      state.conditions=state.conditions.filter(c=>c.effectId!==SPREAD || state.conditions.some(parent=>
        parent.active!==false && parent.effectId===SYMBIOSIS && parent.sourceId===c.sourceId &&
        (!c.parentInstanceId || parent.parentEffectId===c.parentInstanceId)));
    }
    // A non-damaging loss of consciousness also ends Wild Shape. Remove it before the
    // normal transformation and class-feature cleanup restores the druid's stashed HP.
    if (state.conditions.some(c=>wildForm(c.effectId) && c.active!==false) && !sameValue(before.conditions,state.conditions)
      && (hasEffectiveCondition(state.conditions,"Privo di sensi") || hasEffectiveCondition(state.conditions,"Morto"))) {
      state.conditions=state.conditions.filter(c=>!wildForm(c.effectId) || c.active===false);
    }
    if (state.conditions.some(c=>c.effectId===FIRE_SPIRIT) && hasEffectiveCondition(state.conditions,"Morto"))
      state.conditions=state.conditions.filter(c=>c.effectId!==FIRE_SPIRIT);
    if (state.conditions.some(c=>astralForm(c.effectId) || c.effectId===STORM || c.effectId===UNBREAKABLE || c.effectId===STARRY || c.effectId===THIRD_EYE || c.effectId===BLADESONG || c.effectId===DIVINE_WINGS || c.effectId===TELEPATHIC_SPEECH || c.effectId===UMBRAL_FORM || c.effectId===SPIRIT_TOTEM) && !sameValue(before.conditions,state.conditions)
      && (hasEffectiveCondition(state.conditions,"Incapacitato") || hasEffectiveCondition(state.conditions,"Morto"))) {
      state.conditions = state.conditions.filter(c=>!astralForm(c.effectId) && c.effectId!==STORM && c.effectId!==UNBREAKABLE && c.effectId!==STARRY && c.effectId!==THIRD_EYE && c.effectId!==BLADESONG && c.effectId!==DIVINE_WINGS && c.effectId!==TELEPATHIC_SPEECH && c.effectId!==UMBRAL_FORM && c.effectId!==SPIRIT_TOTEM);
    }
    const fields = {
      spells: !sameValue(before.spells, state.spells),
      concentrations: !sameValue(before.concentrations, state.concentrations),
      conditions: !sameValue(before.conditions, state.conditions),
    };
    if (!fields.spells && !fields.concentrations && !fields.conditions) continue;
    changes.push({
      id,
      fields,
      before: {
        spells: clone(before.spells),
        concentrations: clone(before.concentrations),
        conditions: clone(before.conditions),
      },
      after: {
        spells: clone(state.spells),
        concentrations: clone(state.concentrations),
        conditions: clone(state.conditions),
      },
    });
  }

  if (terminationConflicts.length || operationConflicts.length) {
    const firstConflict = terminationConflicts[0] || operationConflicts[0] || {};
    return {
      status: "conflict",
      reason: firstConflict.reason || "operation-conflict",
      conflicts: [...terminationConflicts, ...operationConflicts],
      terminationConflicts,
      operationConflicts,
      terminationEvents,
      ...(terminationEvents.length ? { pendingTerminations: terminationEvents } : {}),
      operations: clone(operations),
      changes: [],
      changedIds: [],
      states: [...states.values()].map(clone),
    };
  }

  return {
    operations: clone(operations),
    changes,
    changedIds: changes.map((change) => change.id),
    states: [...states.values()].map(clone),
    ...(context.terminalAccumulationApplied ? { terminalAccumulationApplied: true } : {}),
    ...(terminationEvents.length ? { pendingTerminations: terminationEvents } : {}),
  };
}

export const EFFECTS_MUTATION_CONDITION_VERSION = CONDITION_SCHEMA_VERSION;
