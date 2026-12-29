import { ID } from "./constants.js";
import { DRAGON_PRESENCE } from "./sorcererOptions.js";
import { immuneToPresence, presenceActive, affectedByPresence } from "./draconicPresence.js";
import { SANCTUARY } from "./clericOptions.js";
import { lifeReminder } from "./clericHealing.js";
import { nonHostileAreaTarget } from "./spellAreaMembershipCore.js";
import { wardAdjustment, wardState } from "./wizardWard.js";
import { calculateQuickHPChange, QUICK_HP_MODES, quickHPTempHpPatchField } from "./quickHpCore.js";
import {
  resolveDamageEndsConditionRemovals,
  resolveZeroHPUnconsciousAction,
  ZERO_HP_UNCONSCIOUS_TYPE,
} from "./hpConditionRulesCore.js";
import {
  exhaustionLevelFromInstances,
  normalizeExhaustionLevel,
} from "./exhaustionCore.js";
import { normalizeSaveSpellAutomation } from "./saveSpellCore.js";
import { carriageExitOf, spellCarriageExit } from "./zoneCarriageCore.js";
import { legendReaction } from "./paladinCapstone.js";
import { indomitableSpend } from "./fighterCore.js";
import { DIAMOND, LUCK } from "./monkOptions.js";
import { slowFallReduction, monkHighLevelOperation } from "./monkDefenseCore.js";
import { ZONE_FALL_EFFECT_ID } from "./zoneLandingCore.js";
import {
  DEATH_SAVE_DEAD_CONDITION,
  DEATH_SAVE_RESOLUTION_MODE,
  DEATH_SAVES_FIELD,
  deathSaveConditionOperation,
  isDeathSaveOutcome,
  planDeathSaveRoll,
} from "./deathSaveCore.js";
// Generated copy of getAreaSaveAutomation (spells-srd.js), so that the turn notice and Quick HP skip the catalog.
import { lookupAreaSaveAutomation as getAreaSaveAutomation } from "./spellAreaIndex.js";
import { zoneTriggerResourceSpend } from "./zoneResourceCore.js";
import {
  magicalDamageDefensesForItem,
  spellActionDamageTypes,
  spellDamageAfterDefense,
  spellDamageDefenseApplied,
  spellDamageDefenseRows,
} from "./spellDamageDefenseCore.js";
import { evasionFactor, evasionForItem, featResistanceBypassForItem } from "./damageDefensesCore.js";
import {
  resolveTurbineSaveChain,
  turbineSizeFromToken,
  turbineRestrainedOperations,
} from "./xanatharTurbineCore.js";
import {
  BLINK_ID,
  buildBlinkReturnOperations,
  buildBlinkRollStateOperation,
  blinkStateUpsertOperation,
  blinkStateFromCastContext,
} from "./blinkRules.js";
import { planReactionSpend } from "./reactionTrackerCore.js";
import { initiativeTurnMark, initiativeTurnMarkOrdinal } from "./turnBoundaryCore.js";

export const REMINDER_RESOLUTION_VERSION = 1;
export const REMINDER_RESOLUTIONS_FIELD = "reminderResolutions";
export const REMINDER_OUTCOMES = Object.freeze({
  PASSED: "passed",
  FAILED: "failed",
  IMMUNE: "immune",
});
// Twilight Sanctuary (docs/STUDIO_SANTUARIO_HOMEBREW.md): instead of the temporary hit points of a manual-heal reminder,
// the creature drops a condition its resolutionData names (removableConditions: Charmed, Frightened).
export const REMINDER_REMOVE_CONDITION_OUTCOME = "remove-condition";

const META_KEY = `${ID}/meta`;
const OUTCOME_KEYS = Object.freeze([
  REMINDER_OUTCOMES.PASSED,
  REMINDER_OUTCOMES.FAILED,
  REMINDER_OUTCOMES.IMMUNE,
]);
// zone/eject: the target leaves the zone that holds it (CAP-CARRIAGE, zoneEjectionCore.js).
const ACTION_KINDS = new Set(["condition", "spell", "concentration", "movement", "zone"]);
const ACTIONS = new Set([
  "apply",
  "keep",
  "none",
  "remove-instance",
  "remove-name",
  "remove-parent",
  "reconcile-exhaustion",
  "break",
  "break-targets",
  "spend",
  "eject",
]);
const DAMAGE_FACTORS = new Set(["full", "half", "zero"]);
const ABILITIES = Object.freeze({
  str: "str",
  dex: "dex",
  con: "con",
  int: "int",
  wis: "wis",
  cha: "cha",
});
const ABILITY_ALIASES = new Map([
  ["str", "str"], ["strength", "str"], ["for", "str"], ["forza", "str"],
  ["dex", "dex"], ["dexterity", "dex"], ["des", "dex"], ["destrezza", "dex"],
  ["con", "con"], ["constitution", "con"], ["cos", "con"], ["costituzione", "con"],
  ["int", "int"], ["intelligence", "int"], ["intelligenza", "int"],
  ["wis", "wis"], ["wisdom", "wis"], ["sag", "wis"], ["saggezza", "wis"],
  ["cha", "cha"], ["charisma", "cha"], ["car", "cha"], ["carisma", "cha"],
]);

const clone = (value) => {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") {
    try {
      return globalThis.structuredClone(value);
    } catch {
      // OBR drafts may be Immer proxies; JSON is the persistence contract.
    }
  }
  return JSON.parse(JSON.stringify(value));
};

const text = (value, fallback = "", maxLength = 240) =>
  (String(value || "").trim() || fallback).slice(0, maxLength);

function normalizedAbility(value) {
  const key = String(value || "")
    .trim()
    .toLocaleLowerCase("it")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return ABILITIES[ABILITY_ALIASES.get(key)] || "";
}

function optionalDC(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number)
    ? Math.max(0, Math.min(99, Math.round(number)))
    : null;
}

function uniqueIds(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value, "", 200))
      .filter(Boolean),
  ));
}

function normalizedTarget(value, fallbackId = "") {
  const id = text(value?.id || value || fallbackId, "", 200);
  return id ? { id, ...(value?.name ? { name: text(value.name, "Token", 100) } : {}) } : null;
}

function normalizeDamage(value) {
  if (!value || typeof value !== "object") return null;
  const dice = text(value.dice, "", 80);
  const type = text(value.type, "", 80);
  if (!dice || !type) return null;
  const factor = (candidate, fallback) => {
    const normalized = String(candidate || "").trim().toLowerCase();
    return DAMAGE_FACTORS.has(normalized) ? normalized : fallback;
  };
  const onSave = String(value.onSave || "").trim().toLowerCase();
  const additionalPerSlotAbove = Number(value.additionalPerSlotAbove);
  const baseSlot = Number(value.baseSlot);
  return {
    dice,
    type,
    onFailed: factor(value.onFailed || value.onFailure, "full"),
    onPassed: factor(
      value.onPassed || value.onSuccess,
      onSave === "half" ? "half" : "zero",
    ),
    onImmune: factor(value.onImmune, "zero"),
    ...(Number.isInteger(additionalPerSlotAbove) && additionalPerSlotAbove > 0
      ? { additionalPerSlotAbove }
      : {}),
    ...(Number.isInteger(baseSlot) && baseSlot >= 0 ? { baseSlot } : {}),
  };
}

function normalizeHealing(value) {
  if (!value || typeof value !== "object") return null;
  const dice = text(value.dice, "", 80);
  const additionalPerSlotAbove = Number(value.additionalPerSlotAbove);
  const baseSlot = Number(value.baseSlot);
  if (
    !dice
    || !Number.isInteger(additionalPerSlotAbove)
    || additionalPerSlotAbove < 0
    || !Number.isInteger(baseSlot)
    || baseSlot < 0
  ) return null;
  return { dice, additionalPerSlotAbove, baseSlot };
}

function scaledDiceFormula(value, slotLevel = null) {
  const normalized = value && typeof value === "object" ? { ...value } : null;
  if (!normalized) return null;
  const level = Number(slotLevel);
  const baseSlot = Number(normalized.baseSlot);
  const additional = Number(normalized.additionalPerSlotAbove);
  if (
    !Number.isInteger(level)
    || !Number.isInteger(baseSlot)
    || !Number.isInteger(additional)
    || additional <= 0
    || level <= baseSlot
  ) return normalized;
  const extra = (level - baseSlot) * additional;
  const match = String(normalized.dice || "").trim().match(/^(\d+)d(\d+)$/i);
  if (!match) return { ...normalized, slotLevel: level };
  return {
    ...normalized,
    dice: `${Number(match[1]) + extra}d${match[2]}`,
    slotLevel: level,
  };
}

export function scaleReminderResolutionData({
  damage = null,
  healing = null,
  slotLevel = null,
} = {}) {
  return {
    ...(damage ? { damage: scaledDiceFormula(normalizeDamage(damage), slotLevel) } : {}),
    ...(healing ? { healing: scaledDiceFormula(normalizeHealing(healing), slotLevel) } : {}),
    ...(Number.isInteger(Number(slotLevel)) ? { slotLevel: Number(slotLevel) } : {}),
  };
}

function normalizeAction(value) {
  if (!value || typeof value !== "object") return null;
  const kind = text(value.kind, "", 32).toLowerCase();
  const action = text(value.action, "", 40).toLowerCase();
  if (!ACTION_KINDS.has(kind) || !ACTIONS.has(action)) return null;
  const output = { kind, action };
  const target = normalizedTarget(value.targetId || value.target);
  if (target) output.targetId = target.id;
  for (const key of ["instanceId", "name", "parentEffectId", "casterId", "reference"]) {
    const valueText = text(value[key], "", 200);
    if (valueText) output[key] = valueText;
  }
  if (value.options && typeof value.options === "object") {
    output.options = clone(value.options);
  }
  return output;
}

function outcomeMode(value) {
  const mode = text(value, "", 40).toLowerCase();
  if (["remove-effect", "keep-effect", "none"].includes(mode)) return mode;
  return "";
}

function normalizeOutcome(value) {
  const mode = typeof value === "string" ? outcomeMode(value) : "";
  if (mode) return { mode, actions: [] };
  if (!value || typeof value !== "object") return null;
  const actions = (Array.isArray(value.actions) ? value.actions : [])
    .map(normalizeAction)
    .filter(Boolean);
  const objectMode = outcomeMode(value.mode);
  if (!actions.length && !objectMode) return null;
  return {
    ...(objectMode ? { mode: objectMode } : {}),
    actions,
  };
}

function outcomeValue(value, key) {
  if (value?.outcomes && typeof value.outcomes === "object") {
    return value.outcomes[key];
  }
  return value?.[key === REMINDER_OUTCOMES.PASSED
    ? "success"
    : key === REMINDER_OUTCOMES.FAILED
      ? "failure"
      : "immune"];
}

export function normalizeReminderResolution(value, context = {}) {
  if (!value || typeof value !== "object") return null;
  const target = normalizedTarget(value.target, context.targetId);
  const source = normalizedTarget(value.source, context.sourceId);
  const saveSource = value.save && typeof value.save === "object" ? value.save : value;
  const ability = normalizedAbility(saveSource.ability || context.ability);
  const dc = optionalDC(saveSource.dc ?? context.dc);
  const damage = normalizeDamage(value.damage || context.damage);
  const healing = normalizeHealing(value.healing || context.healing);
  const outcomes = {};
  for (const key of OUTCOME_KEYS) {
    const normalized = normalizeOutcome(outcomeValue(value, key));
    if (normalized) outcomes[key] = normalized;
  }
  const activation = value.activation && typeof value.activation === "object"
    ? clone(value.activation)
    : context.activation && typeof context.activation === "object"
      ? clone(context.activation)
      : null;
  const effect = value.effect && typeof value.effect === "object"
    ? clone(value.effect)
    : context.effect && typeof context.effect === "object"
      ? clone(context.effect)
      : null;
  const mode = [
    "consume",
    "manual-heal",
    "manual-damage",
    "manual-condition",
    "choice",
    DEATH_SAVE_RESOLUTION_MODE,
  ].includes(value.mode)
    ? value.mode
    : "";
  const choiceLabels = value.choiceLabels && typeof value.choiceLabels === "object"
    ? Object.fromEntries(OUTCOME_KEYS
      .map((key) => [key, text(value.choiceLabels[key], "", 80)])
      .filter(([, label]) => label))
    : {};
  const slotLevel = Number(value.slotLevel ?? context.slotLevel);
  if (!ability && dc === null && !damage && !healing && !Object.keys(outcomes).length && !mode) return null;
  return {
    version: REMINDER_RESOLUTION_VERSION,
    ...(mode ? { mode } : {}),
    ...(target ? { target } : {}),
    ...(source ? { source } : {}),
    ...(ability ? { save: { ability, ...(dc !== null ? { dc } : {}) } } : {}),
    ...(damage ? { damage } : {}),
    ...(healing ? { healing } : {}),
    ...(Number.isInteger(slotLevel) && slotLevel >= 0 ? { slotLevel } : {}),
    ...(Object.keys(choiceLabels).length ? { choiceLabels } : {}),
    ...(Object.keys(outcomes).length ? { outcomes } : {}),
    ...(activation ? { activation } : {}),
    ...(effect ? { effect } : {}),
  };
}

function conditionInstances(item) {
  const value = item?.metadata?.[META_KEY]?.conditions;
  if (Array.isArray(value)) return value;
  return Array.isArray(value?.instances) ? value.instances : [];
}

// Twilight Sanctuary (docs/STUDIO_SANTUARIO_HOMEBREW.md). The conditions a manual-heal reminder can take away instead
// of its temporary hit points, as its resolutionData names them.
export function reminderRemovableConditions(resolution) {
  const data = resolution?.activation?.resolutionData;
  return resolution?.mode === "manual-heal" && Array.isArray(data?.removableConditions)
    ? [...new Set(data.removableConditions.map((name) => text(name, "", 80)).filter(Boolean))]
    : [];
}

// The active pills of one condition on a creature: the ones its button takes away.
export function reminderConditionInstances(item, conditionName) {
  const wanted = text(conditionName, "", 160).toLocaleLowerCase("it");
  return wanted
    ? conditionInstances(item).filter((instance) => instance?.active !== false
      && text(instance?.id, "", 200)
      && conditionNameKey(instance) === wanted)
    : [];
}

// The official sanctuary ends one effect. The table variant removes the named condition.
export function reminderRemovalChoices(item, name, featureId) {
  const effects=reminderConditionInstances(item,name);
  if (!effects.length) return [];
  if (featureId!==SANCTUARY) return [{name,instanceId:"",label:"Togli "+name}];
  return effects.map((effect,index)=>{
    const source=text(effect.sourceName || effect.displayLabel,"",40);
    const suffix=effects.length>1 ? " · "+(index+1)+(source?" "+source:"") : "";
    return {name,instanceId:effect.id,label:"Togli "+name+suffix};
  });
}

// What the plugin adds to the die the GM enters for the temporary hit points (the cleric's level, written by the
// aura's reminder from the card), with the die's faces: { bonus: 0 } when the GM enters the total.
export function reminderTemporaryHpBonus(resolution) {
  const data = resolution?.activation?.resolutionData;
  const bonus = Math.floor(Number(data?.temporaryHpBonus));
  if (resolution?.mode !== "manual-heal" || data?.temporaryHp !== true || !Number.isInteger(bonus) || bonus < 1) {
    return { bonus: 0, faces: 0, dice: "" };
  }
  const dice = text(resolution?.healing?.dice || data?.healing?.dice, "", 40);
  const faces = Number(/^1d(\d+)$/iu.exec(dice)?.[1]) || 0;
  return faces ? { bonus, faces, dice } : { bonus: 0, faces: 0, dice: "" };
}

// Whether the source's own turn has begun since that turn (a key "round:index:entry", the turn that ended): its
// reaction is back then (reactionTrackerCore.js), so a benefit given late spends nothing.
function sourceTurnBegunSince(state, turnKey, sourceId) {
  const order = Array.isArray(state?.order) ? state.order : [];
  const id = text(sourceId, "", 200);
  const [round, index, ...rest] = String(turnKey || "").split(":");
  if (!order.length || !id || !rest.length) return false;
  const from = initiativeTurnMarkOrdinal({ round: Number(round), index: Number(index), actorId: rest.join(":") }, order);
  const now = initiativeTurnMarkOrdinal(initiativeTurnMark(state), order);
  if (from < 0 || now <= from) return false;
  if (now - from > order.length) return order.includes(id);
  for (let ordinal = from + 1; ordinal <= now; ordinal += 1) {
    if (String(order[ordinal % order.length] || "").trim() === id) return true;
  }
  return false;
}

function spellInstances(item) {
  const value = item?.metadata?.[META_KEY]?.[`${ID}/spells`];
  return Array.isArray(value) ? value : [];
}

function concentrationEntries(item) {
  const value = item?.metadata?.[META_KEY]?.[`${ID}/concentration`];
  return value && typeof value === "object" ? value : {};
}

function metadataSnapshot(meta, field) {
  const present = Object.prototype.hasOwnProperty.call(meta || {}, field);
  return present ? { present: true, value: clone(meta[field]) } : { present: false };
}

function effectSaveIsRecognized(instance, reminder) {
  return !!instance?.id && (
    !!reminder?.resolution
    || instance?.manualRemoval === true
    || instance?.endsParentOnRemoval === true
    || !!String(instance?.parentEffectId || "").trim()
    || !!String(instance?.effectId || "").trim()
  );
}

function replaceReminderReference(action, context) {
  const next = { ...action };
  if (next.instanceId === "$reminder") next.instanceId = context.instanceId;
  if (next.targetId === "$target") next.targetId = context.targetId;
  if (next.targetId === "$source") next.targetId = context.sourceId;
  if (next.parentEffectId === "$parent") next.parentEffectId = context.parentEffectId;
  if (next.options && typeof next.options === "object") {
    const options = { ...next.options };
    if (options.sourceId === "$source") options.sourceId = context.sourceId;
    if (options.parentEffectId === "$parent") options.parentEffectId = context.parentEffectId;
    next.options = options;
  }
  return next;
}

function materializeOutcome(outcome, context, fallbackMode = "none") {
  const normalized = normalizeOutcome(outcome) || { mode: fallbackMode, actions: [] };
  const actions = normalized.actions
    .map((action) => replaceReminderReference(action, context))
    .map((action) => ({
      ...action,
      ...(action.targetId ? {} : { targetId: context.targetId }),
    }));
  if (normalized.mode === "remove-effect") {
    actions.push({
      kind: "condition",
      action: "remove-instance",
      targetId: context.targetId,
      instanceId: context.instanceId,
    });
  }
  return {
    ...(normalized.mode ? { mode: normalized.mode } : {}),
    actions: [...new Map(actions.map((action) => [
      JSON.stringify(action),
      action,
    ])).values()],
  };
}

export function buildEffectSaveReminderResolution({
  item = null,
  instance = null,
  reminder = null,
  dc = null,
  activationId = "",
  turnKey = "",
  slotLevel = null,
  suggestedTempHp = null,
} = {}) {
  if (!effectSaveIsRecognized(instance, reminder)) return null;
  const targetId = text(item?.id, "", 200);
  const instanceId = text(instance?.id, "", 200);
  if (!targetId || !instanceId) return null;
  const sourceId = text(instance?.sourceId, "", 200);
  // CAP-TEMP, lotto T3d: the popup of a manual roll for temporary hit points (Twilight Sanctuary's), the pill their
  // source (buildReminderResolutionPlan). healing only says the popup has an amount to read: nothing is rolled.
  // A fixed healing (Regenerate's 1 hit point) is the same popup, with the amount entered and any creature type.
  if (reminder?.temporaryHp || reminder?.fixedHealing) {
    const fixedHealing = Number(reminder.fixedHealing) || 0;
    return normalizeReminderResolution({
      mode: "manual-heal",
      ...(fixedHealing ? { slotLevel: slotLevel ?? instance?.slotLevel } : {}),
      healing: { dice: fixedHealing ? String(fixedHealing) : "mod. incantatore", additionalPerSlotAbove: 0, baseSlot: 0 },
      target: { id: targetId },
      source: { id: sourceId },
      activation: {
        kind: "effect-save",
        activationId: text(activationId, "", 300),
        turnKey: text(turnKey, "", 300),
        resolutionData: fixedHealing
          ? { suggestedAmount: fixedHealing, anyCreature: true }
          : {
            temporaryHp: true,
            ...(Number.isInteger(suggestedTempHp) ? { suggestedAmount: suggestedTempHp } : {}),
          },
      },
      effect: {
        kind: "condition",
        targetId,
        instanceId,
        parentEffectId: text(instance?.parentEffectId, "", 200),
        ...(instance?.spellName ? { spellName: text(instance.spellName, "", 120) } : {}),
        ...(instance?.spellId ? { spellId: text(instance.spellId, "", 120) } : {}),
      },
    });
  }
  const explicit = reminder?.resolution && typeof reminder.resolution === "object"
    ? reminder.resolution
    : {};
  const explicitHasActions = Object.values(explicit.outcomes || {}).some((outcome) =>
    Array.isArray(outcome?.actions) && outcome.actions.length > 0,
  );
  const isDamageOnly = !explicit.ability && !reminder?.ability && (explicit.damage || reminder?.damage);
  const scaled = scaleReminderResolutionData({
    damage: explicit.damage || reminder?.damage,
    slotLevel: slotLevel ?? instance?.slotLevel,
  });
  const informational = !explicit.ability
    && !reminder?.ability
    && !scaled.damage
    && reminder?.mode === "consume"
    && !explicitHasActions;
  if (informational) {
    return normalizeReminderResolution({
      mode: "consume",
      target: { id: targetId },
      source: { id: sourceId },
      activation: {
        kind: "effect-save",
        activationId: text(activationId, "", 300),
        turnKey: text(turnKey, "", 300),
      },
      effect: {
        kind: "condition",
        targetId,
        instanceId,
        parentEffectId: text(instance?.parentEffectId, "", 200),
        ...(instance?.spellName ? { spellName: text(instance.spellName, "", 120) } : {}),
        ...(instance?.spellId ? { spellId: text(instance.spellId, "", 120) } : {}),
      },
    });
  }
  if (isDamageOnly) {
    if (!scaled.damage) return null;
    return normalizeReminderResolution({
      mode: "manual-damage",
      damage: scaled.damage,
      slotLevel: scaled.slotLevel,
      target: { id: targetId },
      source: { id: sourceId },
      activation: {
        kind: "effect-save",
        activationId: text(activationId, "", 300),
        turnKey: text(turnKey, "", 300),
      },
      effect: {
        kind: "condition",
        targetId,
        instanceId,
        parentEffectId: text(instance?.parentEffectId, "", 200),
        ...(instance?.spellName ? { spellName: text(instance.spellName, "", 120) } : {}),
        ...(instance?.spellId ? { spellId: text(instance.spellId, "", 120) } : {}),
      },
    });
  }
  const resolution = normalizeReminderResolution({
    ...explicit,
    ability: explicit.ability || reminder?.ability,
    dc: explicit.dc ?? dc,
    damage: scaled.damage,
    slotLevel: scaled.slotLevel,
    success: explicit.success || reminder?.success || "remove-effect",
    failure: explicit.failure || "keep-effect",
    immune: explicit.immune || "remove-effect",
  }, {
    targetId,
    sourceId,
    activation: {
      kind: "effect-save",
      activationId: text(activationId, "", 300),
      turnKey: text(turnKey, "", 300),
    },
    effect: {
      kind: "condition",
      targetId,
      instanceId,
      parentEffectId: text(instance?.parentEffectId, "", 200),
      ...(instance?.spellName ? { spellName: text(instance.spellName, "", 120) } : {}),
      ...(instance?.spellId ? { spellId: text(instance.spellId, "", 120) } : {}),
    },
  });
  if (!resolution) return null;
  const context = {
    targetId,
    sourceId,
    instanceId,
    parentEffectId: text(instance?.parentEffectId, "", 200),
  };
  const outcomes = {
    [REMINDER_OUTCOMES.PASSED]: materializeOutcome(
      resolution.outcomes?.[REMINDER_OUTCOMES.PASSED],
      context,
      "remove-effect",
    ),
    [REMINDER_OUTCOMES.FAILED]: materializeOutcome(
      resolution.outcomes?.[REMINDER_OUTCOMES.FAILED],
      context,
      "keep-effect",
    ),
    [REMINDER_OUTCOMES.IMMUNE]: materializeOutcome(
      resolution.outcomes?.[REMINDER_OUTCOMES.IMMUNE],
      context,
      "remove-effect",
    ),
  };
  // CAP-CARRIAGE (decision SA-D1): who makes the repeat save leaves the zone that held it (the Watery Sphere's pill),
  // for the nearest free space outside (prepareZoneEjections in effectsMutations.js).
  if (carriageExitOf(instance?.mechanics) && context.parentEffectId) {
    outcomes[REMINDER_OUTCOMES.PASSED] = {
      ...outcomes[REMINDER_OUTCOMES.PASSED],
      actions: [
        ...outcomes[REMINDER_OUTCOMES.PASSED].actions,
        {
          kind: "zone",
          action: "eject",
          targetId,
          parentEffectId: context.parentEffectId,
          ...(instance?.spellName ? { options: { spellName: text(instance.spellName, "", 120) } } : {}),
        },
      ],
    };
  }
  return {
    ...resolution,
    outcomes,
  };
}

export function buildMovementEscapeReminderResolution({
  targetId = "",
  restrictionInstanceId = "",
  activationId = "",
  turnKey = "",
  costMeters = 1.5,
} = {}) {
  const target = text(targetId, "", 200);
  const restriction = text(restrictionInstanceId, "", 200);
  const activation = text(activationId, "", 300);
  const cost = Number(costMeters);
  if (!target || !restriction || !activation || !Number.isFinite(cost) || cost <= 0) {
    return null;
  }
  return normalizeReminderResolution({
    mode: "choice",
    target: { id: target },
    activation: {
      kind: "movement-escape",
      activationId: activation,
      turnKey: text(turnKey, "", 300),
    },
    choiceLabels: {
      passed: `Spendi ${String(cost).replace(".", ",")} m`,
      failed: "Non ora",
    },
    outcomes: {
      passed: {
        actions: [
          {
            kind: "movement",
            action: "spend",
            targetId: target,
            options: { meters: cost },
          },
          {
            kind: "condition",
            action: "remove-instance",
            targetId: target,
            instanceId: restriction,
          },
        ],
      },
      failed: { actions: [] },
    },
  });
}

export function buildDeferredEffectResolution({
  item = null,
  instance = null,
  deferredEffect = null,
  activationId = "",
  turnKey = "",
} = {}) {
  const targetId = text(item?.id, "", 200);
  const instanceId = text(instance?.id, "", 200);
  if (!targetId || !instanceId || !deferredEffect?.id) return null;
  const save = deferredEffect.save && typeof deferredEffect.save === "object"
    ? clone(deferredEffect.save)
    : null;
  const explicit = deferredEffect.resolution && typeof deferredEffect.resolution === "object"
    ? clone(deferredEffect.resolution)
    : {};
  const sourceId = text(
    instance?.sourceId || deferredEffect.provenance?.casterId || explicit?.source?.id,
    "",
    200,
  );
  const resolution = normalizeReminderResolution({
    ...explicit,
    ...(save ? { save } : (explicit.mode ? {} : { mode: "consume" })),
    target: { id: targetId },
    ...(sourceId && !explicit.source ? { source: { id: sourceId } } : {}),
    activation: {
      kind: "deferred-effect",
      ...(instance.effectId === ZONE_FALL_EFFECT_ID ? {
        resolutionData: { fall: true, manualFall: instance.mechanics?.manualFall || null },
      } : {}),
      activationId: text(activationId, "", 300),
      turnKey: text(turnKey, "", 300),
    },
    effect: {
      kind: "condition",
      targetId,
      instanceId,
      removeOnResolve: true,
    },
  });
  if (!resolution) return null;
  const context = {
    targetId,
    instanceId,
    sourceId: text(resolution.source?.id || sourceId, "", 200),
  };
  if (resolution.mode === "consume") {
    return resolution;
  }
  return {
    ...resolution,
    outcomes: Object.fromEntries(OUTCOME_KEYS.map((outcome) => [
      outcome,
      materializeOutcome(resolution.outcomes?.[outcome], context, "none"),
    ])),
  };
}

function zoneFailureActions({
  failureCondition,
  targetId,
  sourceId,
  sourceName,
  parentEffectId,
  triggerId,
  effectType = "",
} = {}) {
  const condition = failureCondition && typeof failureCondition === "object"
    ? failureCondition
    : null;
  const name = text(condition?.condition || condition?.name, "", 160);
  if (!name) return [];
  // A standalone condition (a custom aura's failed save, e.g. Prono) outlives the zone: a standard,
  // independent condition removed by hand, never tied to the aura's membership or cleanup.
  if (condition?.standalone === true) {
    return [{
      kind: "condition",
      action: "apply",
      targetId,
      name,
      options: { type: "automatic", sourceId, sourceName, parentEffectId: "", manualRemoval: true, expiry: { mode: "manual" } },
    }];
  }
  const conditionOptions = condition?.options && typeof condition.options === "object"
    ? clone(condition.options)
    : {};
  const options = {
    type: "spell",
    sourceId,
    sourceName,
    parentEffectId,
    ...(triggerId ? { effectId: triggerId } : {}),
    expiry: { mode: "manual" },
    ...conditionOptions,
    ...(String(effectType || "").trim()
      ? { type: String(effectType).trim() }
      : {}),
  };
  return [{
    kind: "condition",
    action: "apply",
    targetId,
    name,
    options,
  }];
}

function zoneFailureAutomationActions({
  failureAutomation,
  spellId,
  choiceValue = "",
  targetId,
  sourceId,
  sourceName,
  parentEffectId,
  triggerId,
} = {}) {
  const automationSource =
    typeof failureAutomation === "string"
      ? failureAutomation
      : failureAutomation?.source;
  if (automationSource !== "spell-save" || !spellId || !targetId) {
    return [];
  }

  const automation = normalizeSaveSpellAutomation(
    getAreaSaveAutomation(spellId, choiceValue) || {},
  );

  return automation.rulesByOutcome.failed.map((rule) => {
    const ruleOptions =
      rule.options && typeof rule.options === "object"
        ? rule.options
        : {};
    return {
      kind: "condition",
      action: "apply",
      targetId,
      name: rule.conditionName,
      options: {
        type: "spell",
        sourceId,
        sourceName,
        expiry: { mode: "manual" },
        ...(triggerId ? { effectId: triggerId } : {}),
        ...ruleOptions,
        ...(parentEffectId ? { parentEffectId } : {}),
      },
    };
  });
}

// CAP-CARRIAGE (decision SA-D1): a target that makes the save of a zone whose failure is the spell's own carried effect
// (the Watery Sphere's ram) leaves the zone for the nearest free space outside it (prepareZoneEjections in
// effectsMutations.js).
function zoneSuccessAutomationActions({
  failureAutomation,
  spellId,
  choiceValue = "",
  targetId,
  parentEffectId,
  spellName = "",
} = {}) {
  const automationSource = typeof failureAutomation === "string"
    ? failureAutomation
    : failureAutomation?.source;
  if (automationSource !== "spell-save" || !spellId || !targetId || !parentEffectId) return [];
  const exit = spellCarriageExit(normalizeSaveSpellAutomation(getAreaSaveAutomation(spellId, choiceValue) || {}));
  return exit
    ? [{ kind: "zone", action: "eject", targetId, parentEffectId, ...(spellName ? { options: { spellName } } : {}) }]
    : [];
}

export function buildZoneTriggerReminderResolution({
  activation = null,
  targetId = "",
  sourceId = "",
  sourceName = "",
  dc = null,
  metadataKey = "",
  slotLevel = null,
} = {}) {
  if (!["manual-save", "manual-heal", "manual-effect", "manual-condition"].includes(activation?.resolution)) {
    return null;
  }
  const normalizedTargetId = text(targetId, "", 200);
  const normalizedSourceId = text(sourceId || activation?.casterId, "", 200);
  const resolutionData = activation?.resolutionData
    && typeof activation.resolutionData === "object"
    ? activation.resolutionData
    : {};
  const scaled = scaleReminderResolutionData({
    damage: activation?.damage || resolutionData.damage,
    healing: activation?.healing || resolutionData.healing,
    slotLevel: slotLevel ?? activation?.slotLevel ?? resolutionData.slotLevel,
  });
  const activationContext = {
    kind: "zone",
    activationId: text(activation?.id, "", 300),
    ...(activation?.sourceActivationId
      ? { sourceActivationId: text(activation.sourceActivationId, "", 300) }
      : {}),
    zoneItemId: text(activation?.zoneItemId, "", 200),
    instanceId: text(activation?.instanceId, "", 200),
    ...(activation?.ruleId
      ? { ruleId: text(activation.ruleId, "", 200) }
      : {}),
    ...(activation?.spellId || resolutionData.spellId
      ? { spellId: text(activation?.spellId || resolutionData.spellId, "", 200) }
      : {}),
    ...(activation?.spellName || resolutionData.spellName
      ? { spellName: text(activation?.spellName || resolutionData.spellName, "", 120) }
      : {}),
    ...(activation?.casterId || normalizedSourceId
      ? { casterId: text(activation?.casterId || normalizedSourceId, "", 200) }
      : {}),
    ...(activation?.casterName || sourceName
      ? { casterName: text(activation?.casterName || sourceName, "", 100) }
      : {}),
    triggerId: text(activation?.triggerId, "", 200),
    turnKey: text(activation?.turnKey, "", 300),
    ...(metadataKey ? { metadataKey } : {}),
    ...(activation?.effectType || resolutionData.effectType
      ? { effectType: text(activation?.effectType || resolutionData.effectType, "", 80) }
      : {}),
    ...(Object.keys(resolutionData).length
      ? { resolutionData: clone(resolutionData) }
      : {}),
  };
  if (activation?.resolution === "manual-condition") {
    const condition = resolutionData.condition && typeof resolutionData.condition === "object"
      ? resolutionData.condition
      : null;
    const conditionName = text(condition?.label || condition?.condition, "", 160);
    const conditionId = text(condition?.id || activation?.triggerId, "", 200);
    const conditionKind = ["buff", "debuff"].includes(condition?.kind)
      ? condition.kind
      : "";
    const expiry = condition?.expiry && typeof condition.expiry === "object"
      ? clone(condition.expiry)
      : null;
    if (!normalizedTargetId || !conditionName || !conditionId || !conditionKind || !expiry) {
      return null;
    }
    const choiceLabels = resolutionData.choiceLabels
      && typeof resolutionData.choiceLabels === "object"
      ? resolutionData.choiceLabels
      : {};
    const options = {
      type: "spell",
      sourceId: normalizedSourceId,
      ...(sourceName ? { sourceName } : {}),
      ...(text(activation?.instanceId, "", 200)
        ? { parentEffectId: text(activation.instanceId, "", 200) }
        : {}),
      effectId: conditionId,
      effectKind: conditionKind,
      effectDetail: text(condition.detail, "", 240),
      ...(Array.isArray(condition.summaryParts)
        ? { summaryParts: clone(condition.summaryParts) }
        : {}),
      ...(condition.mechanics && typeof condition.mechanics === "object"
        ? { mechanics: clone(condition.mechanics) }
        : {}),
      magical: true,
      expiry,
    };
    return normalizeReminderResolution({
      mode: "manual-condition",
      choiceLabels: {
        passed: text(choiceLabels.passed, "Applica", 80),
        failed: text(choiceLabels.failed, "Ignora", 80),
      },
      outcomes: {
        passed: {
          actions: [{
            kind: "condition",
            action: "apply",
            targetId: normalizedTargetId,
            name: conditionName,
            options,
          }],
        },
        failed: { mode: "none", actions: [] },
      },
      target: { id: normalizedTargetId },
      source: { id: normalizedSourceId },
      activation: activationContext,
    });
  }
  if (activation?.resolution === "manual-heal") {
    if (!normalizedTargetId || !scaled.healing) return null;
    return normalizeReminderResolution({
      mode: "manual-heal",
      healing: scaled.healing,
      slotLevel: scaled.slotLevel,
      target: { id: normalizedTargetId },
      source: { id: normalizedSourceId },
      activation: activationContext,
    });
  }
  if (activation?.resolution === "manual-effect") {
    if (!normalizedTargetId || !scaled.damage) return null;
    return normalizeReminderResolution({
      mode: "manual-damage",
      damage: scaled.damage,
      slotLevel: scaled.slotLevel,
      target: { id: normalizedTargetId },
      source: { id: normalizedSourceId },
      activation: activationContext,
    });
  }
  const ability = normalizedAbility(
    activation?.ability || resolutionData.ability,
  );
  if (!normalizedTargetId || !ability) return null;
  const resolution = normalizeReminderResolution({
    ability,
    dc,
    damage: scaled.damage,
    target: { id: normalizedTargetId },
    source: { id: normalizedSourceId },
    slotLevel: scaled.slotLevel,
    outcomes: {
      passed: activation?.success && typeof activation.success === "object"
        ? activation.success
        : {
          actions: zoneSuccessAutomationActions({
            failureAutomation: activation?.failureAutomation || resolutionData.failureAutomation,
            spellId: activation?.spellId || resolutionData.spellId,
            choiceValue: activation?.choiceValue || activation?.ruleChoice || resolutionData.choiceValue
              || resolutionData.ruleChoice || "",
            targetId: normalizedTargetId,
            parentEffectId: activation?.instanceId,
            spellName: activation?.spellName || resolutionData.spellName,
          }),
        },
      failed: {
        actions: [
          ...zoneFailureActions({
            failureCondition: activation?.failureCondition || resolutionData.failureCondition,
            targetId: normalizedTargetId,
            sourceId: normalizedSourceId,
            sourceName,
            parentEffectId: activation?.instanceId,
            triggerId: activation?.triggerId,
            effectType: activation?.effectType || resolutionData.effectType,
          }),
          ...zoneFailureAutomationActions({
            failureAutomation:
              activation?.failureAutomation || resolutionData.failureAutomation,
            spellId: activation?.spellId || resolutionData.spellId,
            choiceValue:
              activation?.choiceValue ||
              activation?.ruleChoice ||
              resolutionData.choiceValue ||
              resolutionData.ruleChoice ||
              "",
            targetId: normalizedTargetId,
            sourceId: normalizedSourceId,
            sourceName,
            parentEffectId: activation?.instanceId,
            triggerId: activation?.triggerId,
          }),
          ...(activation?.requiresConcentration === true
            ? [{
              kind: "concentration",
              action: "break",
              targetId: normalizedTargetId,
            }]
            : []),
        ],
      },
      immune: activation?.immune && typeof activation.immune === "object"
        ? activation.immune
        : { actions: [] },
    },
    targetId: normalizedTargetId,
    sourceId: normalizedSourceId,
    activation: activationContext,
  });
  if (!resolution) return null;
  const context = { targetId: normalizedTargetId, sourceId: normalizedSourceId };
  return {
    ...resolution,
    outcomes: {
      [REMINDER_OUTCOMES.PASSED]: materializeOutcome(
        resolution.outcomes?.[REMINDER_OUTCOMES.PASSED],
        context,
        "none",
      ),
      [REMINDER_OUTCOMES.FAILED]: materializeOutcome(
        resolution.outcomes?.[REMINDER_OUTCOMES.FAILED],
        context,
        "none",
      ),
      [REMINDER_OUTCOMES.IMMUNE]: materializeOutcome(
        resolution.outcomes?.[REMINDER_OUTCOMES.IMMUNE],
        context,
        "none",
      ),
    },
  };
}

// evasion: the target has Evasion (the rogue's, the monk's, the hunter's, a monster's). A Dexterity save that halves the
// damage then takes nothing on a success and half on a failure.
function reminderResolutionDamageFactor(resolution, outcome, evasion = false) {
  const damage = resolution?.damage;
  if (!damage) return "zero";
  if (resolution?.mode === "manual-damage") return outcome === "ignore" ? "zero" : "full";
  const normalizedOutcome = String(outcome || "").trim().toLowerCase();
  const factor = normalizedOutcome === REMINDER_OUTCOMES.FAILED
    ? damage.onFailed
    : normalizedOutcome === REMINDER_OUTCOMES.IMMUNE
      ? damage.onImmune
      : damage.onPassed;
  const evaded = evasion && damage.onPassed === "half"
    && String(resolution?.save?.ability || "").trim().toLowerCase() === "dex"
    && (normalizedOutcome === REMINDER_OUTCOMES.PASSED || normalizedOutcome === REMINDER_OUTCOMES.FAILED);
  return evaded ? evasionFactor(factor) : factor;
}

export function reminderResolutionOutcomeNeedsDamage(resolution, outcome, evasion = false) {
  const factor = reminderResolutionDamageFactor(resolution, outcome, evasion);
  return factor === "full" || factor === "half";
}

// defense: the target's, against this damage (spellDamageDefenseCore.js): after the save, as in the panel.
export function reminderResolutionDamage(resolution, outcome, roll, defense = null, evasion = false, wardHP = 0) {
  const damage = resolution?.damage;
  if (!damage) return { roll: 0, factor: "zero", amount: 0 };
  const factor = reminderResolutionDamageFactor(resolution, outcome, evasion);
  const numericRoll = Math.max(0, Math.floor(Number(roll) || 0));
  const incoming = factor === "full" || factor === "half"
    ? spellDamageAfterDefense(numericRoll, factor, null)
    : 0;
  const absorbed = Math.min(incoming, Math.max(0, wardHP));
  const amount = spellDamageAfterDefense(incoming - absorbed, "full", defense);
  return { roll: numericRoll, factor, amount, ...(absorbed ? { absorbed } : {}) };
}

// The notice is shown before choosing the save result. Use the same two
// resolutions as the command, leaving the ward untouched until confirmation.
export function reminderWardPreview(resolution,target,roll) {
  const available=wardState(target)?.current;
  if (!(available>0) || !(roll>0)) return null;
  const evasion=evasionForItem(target,META_KEY);
  const resolve=outcome=>reminderResolutionDamage(resolution,outcome,roll,null,evasion,available);
  const failed=resolve("failed");
  if (!failed.absorbed) return null;
  const passed=resolve("passed");
  return {incoming:failed.amount,absorbed:failed.absorbed,passed:passed.absorbed || 0};
}

// The target's defenses against a reminder's damage: its type is on the damage ("taglienti"), and a type left to the caster
// ("radiosi o necrotici") stays with the GM. The notice shows these rows, and the plan applies them. A resistance to spells
// (the Aura of Warding) counts when the zone or the effect says its spell; a class feature's damage has none.
// source (lot F7-2 of docs/STUDIO_TALENTI.md): the creature whose effect it is; the resistances its feats ignore are struck
// through (Elemental Adept only on a spell's damage, Poisoner on any).
export function reminderDamageDefenseRows({ resolution = null, target = null, ignoredTypes = [], source = null } = {}) {
  const spell = Boolean(resolution?.activation?.spellId || resolution?.effect?.spellId || resolution?.spellId);
  return spellDamageDefenseRows({
    types: spellActionDamageTypes(resolution),
    defenses: magicalDamageDefensesForItem(target, META_KEY, { source, spell, bypass: featResistanceBypassForItem(source, META_KEY, { spell }) }),
    ignoredTypes,
  });
}

export function reminderResolutionNeedsDamage(resolution) {
  return !!resolution?.damage;
}

export function reminderResolutionControls({ role = "PLAYER", resolution = null } = {}) {
  if (String(role || "").toUpperCase() !== "GM" || !resolution) return [];
  return resolution.mode === DEATH_SAVE_RESOLUTION_MODE
    ? ["death-success", "death-failure", "death-nat1", "death-nat20"]
    : resolution.mode === "manual-damage"
    ? ["confirmed"]
    : resolution.mode === "manual-condition"
      ? ["passed", "failed"]
    : OUTCOME_KEYS;
}

function conditionNameKey(instance) {
  return text(instance?.condition || instance?.name, "", 160)
    .toLocaleLowerCase("it");
}

function findCondition(item, instanceId) {
  const wanted = text(instanceId, "", 200);
  return conditionInstances(item).find((instance) =>
    String(instance?.id || "") === wanted
    && instance?.active !== false,
  ) || null;
}

export function activeFeatherFall(item) {
  return spellInstances(item).find(spell => spell?.spellId === "feather-fall"
    && spell.active !== false && spell.castContext?.phase !== "prepare" && spell.instanceId);
}

function actionTargetId(action, targetId) {
  return text(action?.targetId || targetId, "", 200);
}

function sceneTurnKey(sceneMetadata) {
  const state = sceneMetadata?.[`${ID}/state`];
  const order = Array.isArray(state?.order) ? state.order : [];
  const current = Math.max(0, Math.min(
    order.length - 1,
    Math.floor(Number(state?.current) || 0),
  ));
  const actorId = String(order[current] || "").trim();
  return actorId
    ? [Math.max(1, Math.floor(Number(state?.round) || 1)), current, actorId].join(":")
    : "";
}

function spellByInstance(item, instanceId) {
  const wanted = text(instanceId, "", 200);
  return spellInstances(item).find((spell) =>
    String(spell?.instanceId || "") === wanted,
  ) || null;
}

function normalizedMarkerMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return clone(value);
}

function reminderMarkerBelongsToEffectInstance(activationId, {
  activationKind = "",
  effectInstanceId = "",
} = {}) {
  const key = String(activationId || "").trim();
  const instanceId = String(effectInstanceId || "").trim();
  if (!key || !instanceId) return false;
  if (activationKind === "effect-save") return key.startsWith(`${instanceId}:`);
  if (activationKind === "deferred-effect") {
    return key.startsWith(`${instanceId}:deferred:`)
      || key.includes(`:${instanceId}:deferred:`);
  }
  return false;
}

function reminderMarkerBaseMap(markerMap, context = {}) {
  const entries = Object.entries(normalizedMarkerMap(markerMap));
  if (!context.effectInstanceId
    || !["effect-save", "deferred-effect"].includes(context.activationKind)) {
    return Object.fromEntries(entries);
  }
  return Object.fromEntries(entries.filter(([key]) =>
    !reminderMarkerBelongsToEffectInstance(key, context)
  ));
}

function reminderMarkerHistoryDelta(markerMap, nextMarkers, { beforePresent = false } = {}) {
  const before = normalizedMarkerMap(markerMap);
  const after = normalizedMarkerMap(nextMarkers);
  const touchedKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const beforeOwned = {};
  const afterOwned = {};
  for (const key of touchedKeys) {
    const beforeHas = Object.prototype.hasOwnProperty.call(before, key);
    const afterHas = Object.prototype.hasOwnProperty.call(after, key);
    if (beforeHas === afterHas
      && (!beforeHas || JSON.stringify(before[key]) === JSON.stringify(after[key]))) {
      continue;
    }
    if (beforeHas) beforeOwned[key] = clone(before[key]);
    if (afterHas) afterOwned[key] = clone(after[key]);
  }
  return {
    before: beforePresent
      ? { present: true, value: beforeOwned }
      : { present: false },
    after: { present: true, value: afterOwned },
  };
}

function blinkReminderPlan({
  notice,
  target,
  meta,
  resolution,
  resolutionData,
  normalizedOutcome,
  activationId,
  itemsById,
  gridDpi,
  gridScale,
  sceneMetadata,
  now,
} = {}) {
  const instanceId = text(resolution?.activation?.instanceId, "", 200);
  const parent = spellByInstance(target, instanceId);
  if (
    !parent
    || String(parent?.spellId || "").trim() !== BLINK_ID
  ) {
    return { status: "stale", message: "L'istanza di Intermittenza non è più attiva." };
  }
  const state = blinkStateFromCastContext(parent.castContext);
  const sourceId = text(
    resolution?.activation?.casterId
      || resolution?.source?.id
      || parent?.casterId
      || target?.id,
    "",
    200,
  );
  if (sourceId && text(parent?.casterId || sourceId, "", 200) !== sourceId) {
    return { status: "stale", message: "Il caster di Intermittenza è cambiato." };
  }

  const kind = text(resolutionData?.kind, "", 60);
  const pendingBoundary = state.pendingTurnBoundary;
  const pendingBoundaryMatches = pendingBoundary
    && String(pendingBoundary.activationId || "").trim() === activationId;
  if (pendingBoundary && !pendingBoundaryMatches) {
    return { status: "stale", message: "Questo esito di Intermittenza appartiene a un altro turno." };
  }
  let operations = [];
  let sideEffects = [];
  if (kind === "blink-roll") {
    if (state.plane !== "material") {
      return { status: "stale", message: "Questo esito di Intermittenza è già stato superato." };
    }
    if (!pendingBoundaryMatches
      && Number.isFinite(Number(parent?.turns))
      && Number(parent.turns) <= 0) {
      return { status: "stale", message: "La durata di Intermittenza è già terminata." };
    }
    const resolvedTurnBoundary = pendingBoundaryMatches
      || (Number.isFinite(Number(parent?.turns)) && Number(parent.turns) <= 1)
      ? (pendingBoundaryMatches
        ? pendingBoundary
        : {
          activationId,
          descriptorId: String(resolution?.activation?.descriptorId || "blink-turn-end").trim(),
          timing: "turn-end",
          actorId: sourceId,
          turnKey: text(resolution?.activation?.turnKey || notice?.turnKey, "", 300),
        })
      : null;
    const operation = buildBlinkRollStateOperation({
      targetId: target.id,
      spellEntry: parent,
      outcome: normalizedOutcome,
      currentPosition: target.position,
      departureTurnKey: resolution?.activation?.turnKey,
      // L'idempotenza del ritorno è governata dalla state machine persistita:
      // il runtime emette il notice solo all'inizio del turno del caster.
      // Il notice di fine turno conosce soltanto il boundary successivo, che
      // può appartenere a un altro attore e non è un returnTurnKey Blink.
      returnTurnKey: null,
      resolvedTurnBoundary,
    });
    const finalPassedOperation = normalizedOutcome === "passed"
      && resolvedTurnBoundary
      ? blinkStateUpsertOperation({
        targetId: target.id,
        spellEntry: parent,
        nextState: {
          ...state,
          pendingTurnBoundary: pendingBoundaryMatches ? null : state.pendingTurnBoundary,
          resolvedTurnBoundary,
        },
      })
      : null;
    if (normalizedOutcome === "failed" && !operation) {
      return { status: "invalid", message: "La posizione corrente del caster non è disponibile." };
    }
    const stateOperation = operation || finalPassedOperation;
    if (stateOperation) operations.push(stateOperation);
    if (pendingBoundaryMatches && stateOperation) {
      operations.push({
        type: "spell:remove-instance",
        targetIds: [target.id],
        instanceId: parent.instanceId,
        reason: "expiry",
      });
    }
  } else if (kind === "blink-return") {
    if (state.plane !== "ethereal") {
      return { status: "stale", message: "Il ritorno di Intermittenza è già stato risolto." };
    }
    const expectedReturnTurnKey = text(state.returnTurnKey, "", 300);
    const actualTurnKey = text(
      resolution?.activation?.turnKey || notice?.turnKey,
      "",
      300,
    );
    if (expectedReturnTurnKey && actualTurnKey && expectedReturnTurnKey !== actualTurnKey) {
      return { status: "stale", message: "Il ritorno appartiene a un turno diverso." };
    }
    const returnPlan = buildBlinkReturnOperations({
      targetId: target.id,
      spellEntry: parent,
      chosenPosition: resolutionData.returnPosition,
      fallback: resolutionData.fallback === true,
      dpi: gridDpi,
      scale: gridScale,
    });
    if (!returnPlan.valid) {
      return {
        status: "invalid",
        message: returnPlan.errors.includes("blink-return-out-of-range")
          ? "Lo spazio scelto supera la distanza massima di 3 m."
          : "Scegli uno spazio valido per il ritorno di Intermittenza.",
        errors: returnPlan.errors,
      };
    }
    operations = returnPlan.operations;
    sideEffects = returnPlan.sideEffects;
  } else {
    return { status: "unsupported", message: "Risoluzione Blink non riconosciuta." };
  }

  const markerMap = normalizedMarkerMap(meta[REMINDER_RESOLUTIONS_FIELD]);
  const markerBase = reminderMarkerBaseMap(markerMap, {
    activationKind: "spell-turn-boundary",
    effectInstanceId: "",
  });
  const nextMarkers = {
    ...markerBase,
    [activationId]: {
      version: REMINDER_RESOLUTION_VERSION,
      outcome: normalizedOutcome,
      ...(kind === "blink-return" && resolutionData.fallback === true
        ? { fallback: true }
        : {}),
      resolvedAt: Math.max(0, Math.floor(Number(now) || Date.now())),
    },
  };
  const markerSnapshot = metadataSnapshot(meta, REMINDER_RESOLUTIONS_FIELD);
  const markerHistoryDelta = reminderMarkerHistoryDelta(
    markerMap,
    nextMarkers,
    { beforePresent: markerSnapshot.present },
  );
  const metadataFields = {
    [REMINDER_RESOLUTIONS_FIELD]: {
      expected: markerSnapshot,
      value: Object.fromEntries(Object.entries(nextMarkers).slice(-128)),
      historyBefore: markerHistoryDelta.before,
      historyAfter: markerHistoryDelta.after,
    },
  };
  const targetName = text(target?.name, "Token", 100) || "Token";
  const sourceItem = itemsById.get(sourceId);
  return {
    status: "ready",
    outcome: normalizedOutcome,
    targetId: target.id,
    sourceId,
    activationId,
    // Blink non applica danno, ma il contratto condiviso della risoluzione
    // espone comunque un risultato danno normalizzato ai consumer History /
    // causality. Manteniamo qui il valore neutro invece di lasciare il campo
    // assente e farlo leggere come `plan.damage.amount`.
    damage: { roll: 0, factor: "zero", amount: 0 },
    operations,
    metadataPatches: [{ id: target.id, fields: metadataFields }],
    sideEffects,
    targetIds: uniqueIds([target.id, sourceId]),
    sceneMetadataPreconditions: sceneMetadata
      && Object.prototype.hasOwnProperty.call(sceneMetadata, `${ID}/state`)
      ? [{ key: `${ID}/state`, value: clone(sceneMetadata[`${ID}/state`]) }]
      : [],
    message: kind === "blink-return"
      ? `Intermittenza: ritorno di ${targetName} sul Piano Materiale.`
      : normalizedOutcome === "failed"
        ? `Intermittenza: ${targetName} è passato sul Piano Etereo.`
        : `Intermittenza: ${targetName} resta sul piano corrente.`,
    ...(sourceItem ? { sourceName: text(sourceItem.name, "", 100) } : {}),
  };
}

function outcomeActions(resolution, outcome) {
  const value = resolution?.outcomes?.[outcome];
  return Array.isArray(value?.actions) ? value.actions : [];
}

function actionOperations({ action, targetId, itemsById, sceneMetadata = null, now = Date.now() }) {
  const resolvedTargetId = actionTargetId(action, targetId);
  const targetItem = itemsById.get(resolvedTargetId);
  if (!resolvedTargetId || !targetItem) {
    return { error: "Il bersaglio del promemoria non esiste più." };
  }
  const kind = text(action?.kind, "", 32).toLowerCase();
  const type = text(action?.action, "", 40).toLowerCase();
  if (type === "none" || type === "keep") return { operations: [] };
  // CAP-CARRIAGE: out of the zone, to the nearest free space; the coordinator finds the zone by its spell's instance.
  if (kind === "zone" && type === "eject") {
    const instanceId = text(action?.parentEffectId, "", 200);
    if (!instanceId) return { operations: [] };
    const spellName = text(action?.options?.spellName, "", 120);
    return {
      operations: [],
      sideEffects: [{
        type: "token:eject-from-zone",
        instanceId,
        targetIds: [resolvedTargetId],
        ...(spellName ? { spellName } : {}),
      }],
    };
  }
  if (kind === "movement" && type === "spend") {
    const meters = Number(action?.options?.meters ?? action?.meters);
    if (!Number.isFinite(meters) || meters <= 0) {
      return { error: "Il promemoria non indica un costo di movimento valido." };
    }
    const meta = targetItem?.metadata?.[META_KEY] || {};
    const payload = meta.speedCheckMovement && typeof meta.speedCheckMovement === "object"
      ? meta.speedCheckMovement
      : null;
    const currentTurnKey = sceneTurnKey(sceneMetadata);
    const sameTurn = payload?.turnKey
      && currentTurnKey
      && String(payload.turnKey) === currentTurnKey
      && String(currentTurnKey.split(":").slice(2).join(":"))
        .replace(/::p\d+$/u, "") === resolvedTargetId;
    if (!sameTurn || !Number.isFinite(Number(payload?.totalMeters))) {
      // Se lo Speed Tracker non sta seguendo questo attore, il pulsante
      // resta comunque una conferma manuale del costo RAW.
      return { operations: [] };
    }
    return {
      operations: [],
      metadataPatches: [{
        id: resolvedTargetId,
        fields: {
          speedCheckMovement: {
            expected: { present: true, value: clone(payload) },
            value: {
              ...clone(payload),
              totalMeters: Math.round((Number(payload.totalMeters) + meters) * 1000) / 1000,
            },
          },
        },
      }],
    };
  }
  if (kind === "condition" && type === "remove-instance") {
    const instanceId = text(action?.instanceId, "", 200);
    if (!findCondition(targetItem, instanceId)) {
      return { error: "La condizione del promemoria non è più attiva." };
    }
    return {
      operations: [{
        type: "condition:remove-instances",
        removals: [{ itemId: resolvedTargetId, instanceId }],
      }],
    };
  }
  if (kind === "condition" && type === "apply") {
    const name = text(action?.name || action?.conditionName, "", 160);
    if (!name) return { error: "Il promemoria non descrive la condizione da applicare." };
    const options = action?.options && typeof action.options === "object"
      ? clone(action.options)
      : {};
    if (options.expiry?.anchor === "next-turn" && !options.appliedAt) {
      const currentTurnKey = sceneTurnKey(sceneMetadata);
      if (currentTurnKey) {
        const state = sceneMetadata?.[`${ID}/state`] || {};
        options.appliedAt = {
          round: Math.max(1, Math.floor(Number(state.round) || 1)),
          phase: "turn",
          turnKey: currentTurnKey,
        };
      }
    }
    if (String(action?.parentEffectId || "").trim()) {
      options.parentEffectId = String(action.parentEffectId).trim();
    }
    return {
      operations: [
        {
          type: "condition:add",
          targetIds: [resolvedTargetId],
          conditionName: name,
          options,
        },
        { type: "condition:automate", subjectIds: [resolvedTargetId] },
      ],
    };
  }
  if (kind === "condition" && type === "reconcile-exhaustion") {
    const options = action?.options && typeof action.options === "object"
      ? action.options
      : {};
    // The base level (the one the reconcile writes): without the levels other effects add (Frenzy, Sickening Radiance).
    const currentLevel = exhaustionLevelFromInstances(conditionInstances(targetItem)
      .filter((entry) => entry?.exhaustionContribution !== true));
    const level = normalizeExhaustionLevel(options.level === undefined
      ? currentLevel + (Number(options.delta) || 1)
      : Number(options.level));
    // A character sheet that stores its exhaustion base takes the new level too: opening the sheet realigns the
    // condition to that base, which would take the level away again (Tenser's Transformation).
    const card = targetItem.metadata?.[META_KEY]?.initiativeCard;
    const cardPatch = card && typeof card === "object" && Object.hasOwn(card, "exhaustion") && Number(card.exhaustion) !== level
      ? [{ id: resolvedTargetId, fields: { initiativeCard: {
        expected: { present: true, value: clone(card) },
        value: { ...clone(card), exhaustion: level, updatedAt: Math.max(0, Math.floor(Number(now) || Date.now())) },
      } } }]
      : [];
    return {
      operations: [{
        type: "condition:reconcile-exhaustion",
        targetIds: [resolvedTargetId],
        level,
      }],
      ...(cardPatch.length ? { metadataPatches: cardPatch } : {}),
    };
  }
  if (kind === "condition" && type === "remove-name") {
    const name = text(action?.name || action?.conditionName, "", 160);
    if (!name || !conditionInstances(targetItem).some((entry) => conditionNameKey(entry) === name.toLocaleLowerCase("it"))) {
      return { error: "La condizione del promemoria non è più attiva." };
    }
    return {
      operations: [{ type: "condition:remove-name", targetIds: [resolvedTargetId], conditionName: name }],
    };
  }
  if (kind === "condition" && type === "remove-parent") {
    const parentEffectId = text(action?.parentEffectId, "", 200);
    if (!parentEffectId) return { error: "Il promemoria non indica l'effetto da terminare." };
    const hasParent = conditionInstances(targetItem).some((entry) =>
      String(entry?.parentEffectId || "") === parentEffectId,
    );
    if (!hasParent) return { error: "L'effetto del promemoria non è più attivo." };
    return {
      operations: [{
        type: "condition:remove-parent-effects",
        removals: [{ itemId: resolvedTargetId, parentEffectId }],
        conditionTypes: ["spell"],
      }],
    };
  }
  if (kind === "spell" && type === "remove-instance") {
    const instanceId = text(action?.instanceId, "", 200);
    const spell = spellByInstance(targetItem, instanceId);
    if (!spell) return { error: "L'incantesimo legato al promemoria non è più attivo." };
    const operations = [];
    const casterId = text(action?.casterId || spell?.casterId, "", 200);
    if (spell?.conc === true && casterId) {
      operations.push({
        type: "concentration:break-targets",
        casterIds: [casterId],
        reference: instanceId,
        targetIds: [resolvedTargetId],
      });
    }
    operations.push({
      type: "spell:remove-instance",
      targetIds: [resolvedTargetId],
      instanceId,
    });
    return { operations };
  }
  if (kind === "concentration" && type === "break") {
    const sourceId = text(action?.casterId || action?.targetId, "", 200);
    const reference = text(action?.reference || action?.instanceId || action?.name, "", 200);
    const entries = concentrationEntries(itemsById.get(sourceId));
    const matchedEntries = reference
      ? Object.entries(entries).filter(([key, entry]) =>
        key.toLocaleLowerCase("it") === reference.toLocaleLowerCase("it")
        || String(entry?.instanceId || "") === reference,
      ).slice(0, 1)
      : Object.entries(entries);
    if (!sourceId || !matchedEntries.length) {
      return { error: "La concentrazione del promemoria non è più attiva." };
    }
    const instanceIds = matchedEntries
      .map(([, entry]) => text(entry?.instanceId, "", 200))
      .filter(Boolean);
    const effectiveReference = reference
      || (matchedEntries.length === 1
        ? text(matchedEntries[0][1]?.instanceId || matchedEntries[0][0], "", 200)
        : "");
    return {
      operations: [{
        type: "concentration:break",
        casterIds: [sourceId],
        reference: effectiveReference || null,
      }],
      sideEffects: instanceIds.length ? [{
        type: "static-zone:remove-ended",
        selectors: instanceIds.map((instanceId) => ({ instanceId })),
      }] : [],
    };
  }
  if (kind === "concentration" && type === "break-targets") {
    const sourceId = text(action?.casterId, "", 200);
    const reference = text(action?.reference || action?.instanceId || action?.name, "", 200);
    if (!sourceId || !reference) return { error: "Il promemoria non indica la concentrazione da terminare." };
    return {
      operations: [{
        type: "concentration:break-targets",
        casterIds: [sourceId],
        reference,
        targetIds: [resolvedTargetId],
      }],
    };
  }
  return { error: "Il promemoria contiene un'azione non supportata." };
}

function activationMetadata(root, metadataKey, activationId, targetId) {
  const metadata = root?.metadata?.[metadataKey];
  const pending = Array.isArray(metadata?.triggerRuntime?.pending)
    ? metadata.triggerRuntime.pending
    : [];
  const activation = pending.find((entry) => String(entry?.id || "") === activationId);
  if (!metadata || !activation || !uniqueIds(activation.targetIds).includes(targetId)) return null;
  return { metadata, activation };
}

// A death saving throw from the popup (deathSaveCore.js): the tally, the Stabile or Morto pill, the HP of a
// natural 20, and the reminder's marker, in one command (one Undo).
function deathSaveReminderPlan({ target, meta, targetId, activationId, markerMap, normalizedOutcome, sceneMetadata, now }) {
  const instances = conditionInstances(target);
  const roll = planDeathSaveRoll({ meta, instances, outcome: normalizedOutcome });
  if (roll.status !== "ready") return roll;
  const operations = roll.addCondition ? [deathSaveConditionOperation(targetId, roll.addCondition)] : [];
  // A natural 20 wakes the creature up; a death ends Privo di sensi, which Morto replaces.
  const zeroAction = resolveZeroHPUnconsciousAction(
    { ...meta, hp: roll.hpChange ? roll.hpChange.after : meta.hp },
    roll.addCondition === DEATH_SAVE_DEAD_CONDITION ? [...instances, { condition: DEATH_SAVE_DEAD_CONDITION }] : instances,
  );
  if (zeroAction.removeInstanceIds.length) {
    operations.push({
      type: "condition:remove-instances",
      removals: zeroAction.removeInstanceIds.map((instanceId) => ({ itemId: targetId, instanceId })),
    });
  }
  const nextMarkers = {
    ...markerMap,
    [activationId]: {
      version: REMINDER_RESOLUTION_VERSION,
      outcome: normalizedOutcome,
      resolvedAt: Math.max(0, Math.floor(Number(now) || Date.now())),
    },
  };
  const markerSnapshot = metadataSnapshot(meta, REMINDER_RESOLUTIONS_FIELD);
  const markerHistoryDelta = reminderMarkerHistoryDelta(markerMap, nextMarkers, { beforePresent: markerSnapshot.present });
  const tallySnapshot = metadataSnapshot(meta, DEATH_SAVES_FIELD);
  const fields = {
    [REMINDER_RESOLUTIONS_FIELD]: {
      expected: markerSnapshot,
      value: Object.fromEntries(Object.entries(nextMarkers).slice(-128)),
      historyBefore: markerHistoryDelta.before,
      historyAfter: markerHistoryDelta.after,
    },
    ...(roll.deathSaves.mode === "delete"
      ? (tallySnapshot.present ? { [DEATH_SAVES_FIELD]: { mode: "delete", expected: tallySnapshot } } : {})
      : { [DEATH_SAVES_FIELD]: { value: roll.deathSaves.value, expected: tallySnapshot } }),
    ...(roll.hpChange ? {
      hp: { expected: metadataSnapshot(meta, "hp"), value: roll.hpChange.after },
      hpMax: { expected: metadataSnapshot(meta, "hpMax"), value: roll.hpChange.hpMax },
    } : {}),
  };
  return {
    status: "ready",
    outcome: normalizedOutcome,
    resolutionMode: DEATH_SAVE_RESOLUTION_MODE,
    deathSaveResult: roll.result,
    // For the Combat Log: the result and the tally after the roll.
    deathSave: { result: roll.result, ...roll.tally },
    targetId,
    sourceId: "",
    activationId,
    damage: { roll: 0, factor: "zero", amount: 0 },
    healing: { roll: 0, amount: 0 },
    hpChange: roll.hpChange,
    operations,
    metadataPatches: [{ id: targetId, fields }],
    sideEffects: [],
    targetIds: [targetId],
    sceneMetadataPreconditions: sceneMetadata && Object.prototype.hasOwnProperty.call(sceneMetadata, `${ID}/state`)
      ? [{ key: `${ID}/state`, value: clone(sceneMetadata[`${ID}/state`]) }]
      : [],
    message: roll.message,
  };
}

export function buildReminderResolutionPlan({
  notice = null,
  items = [],
  outcome = "",
  damageRoll = 0,
  slowFall = false,
  legendReroll = false,
  indomitable = false,
  diamondSoul = false,
  drunkLuck = false,
  // REMINDER_REMOVE_CONDITION_OUTCOME: the condition the creature drops (one of resolutionData.removableConditions).
  removeCondition = "",
  removeConditionInstanceId = "",
  turbineSize = "",
  turbineStrengthOutcome = "",
  // The damage defenses the GM ignores in this reminder: the types.
  ignoredDefenses = [],
  gridDpi = 150,
  gridScale = { parsed: { multiplier: 1.5, unit: "m" } },
  sceneMetadata = null,
  now = Date.now(),
} = {}) {
  const resolution = normalizeReminderResolution(notice?.resolution);
  const normalizedOutcome = String(outcome || "").trim().toLowerCase();
  const resolutionData = resolution?.activation?.resolutionData
    && typeof resolution.activation.resolutionData === "object"
    ? resolution.activation.resolutionData
    : {};
  const blinkResolution = ["blink-roll", "blink-return"].includes(
    String(resolutionData?.kind || "").trim(),
  );
  const turbine = resolutionData.turbine === true;
  const consumeOnly = resolution?.mode === "consume";
  const manualHeal = resolution?.mode === "manual-heal";
  // CAP-TEMP: a manual roll that gives temporary hit points instead of healing (Twilight Sanctuary at the end of a
  // creature's turn): the same popup and roll, the hit points apart from the HP (quickHpCore.js).
  const manualTempHp = manualHeal && resolutionData.temporaryHp === true;
  // Twilight Sanctuary (docs/STUDIO_SANTUARIO_HOMEBREW.md): Charmed or Frightened taken away instead of the temporary
  // hit points, and the plugin adding the cleric's level to the die the GM enters.
  const removableConditions = reminderRemovableConditions(resolution);
  const removalName = normalizedOutcome === REMINDER_REMOVE_CONDITION_OUTCOME
    ? removableConditions.find((name) => name.toLocaleLowerCase("it") === text(removeCondition, "", 80).toLocaleLowerCase("it")) || ""
    : "";
  const temporaryHpBonus = reminderTemporaryHpBonus(resolution);
  const manualDamage = resolution?.mode === "manual-damage";
  const manualCondition = resolution?.mode === "manual-condition";
  const deathSave = resolution?.mode === DEATH_SAVE_RESOLUTION_MODE;
  const validOutcome = deathSave
    ? isDeathSaveOutcome(normalizedOutcome)
    : blinkResolution
    ? [REMINDER_OUTCOMES.PASSED, REMINDER_OUTCOMES.FAILED].includes(normalizedOutcome)
    : turbine
    ? ["passed", "failed"].includes(normalizedOutcome)
    : manualHeal
    ? ["apply", "ignore"].includes(normalizedOutcome) || !!removalName
    : manualDamage
      ? normalizedOutcome === "confirmed" || (normalizedOutcome === "ignore" && resolutionData.fall === true)
      : manualCondition
        ? [REMINDER_OUTCOMES.PASSED, REMINDER_OUTCOMES.FAILED].includes(normalizedOutcome)
      : consumeOnly || OUTCOME_KEYS.includes(normalizedOutcome);
  if (manualHeal && normalizedOutcome === REMINDER_REMOVE_CONDITION_OUTCOME && !removalName) {
    return { status: "invalid", message: "Questa condizione non si toglie da questo promemoria." };
  }
  if (!resolution || !validOutcome) {
    if (blinkResolution) {
      return { status: "invalid", message: "Esito di Intermittenza non valido." };
    }
    return { status: "informational", message: "Questo promemoria è solo informativo." };
  }
  const noticeTargetIds = uniqueIds((notice?.targets || []).map((target) => target?.id));
  if (noticeTargetIds.length > 1) {
    return { status: "unsupported", message: "La risoluzione aggregata di più bersagli non è disponibile." };
  }
  const targetIds = uniqueIds(
    resolution.target?.id
      ? [resolution.target.id]
      : noticeTargetIds,
  );
  if (targetIds.length !== 1) {
    return { status: "unsupported", message: "La risoluzione aggregata di più bersagli non è disponibile." };
  }
  if (noticeTargetIds.length === 1 && noticeTargetIds[0] !== targetIds[0]) {
    return { status: "stale", message: "Il bersaglio del promemoria è cambiato." };
  }
  const targetId = targetIds[0];
  const activationId = text(
    resolution.activation?.activationId || notice?.activationId,
    "",
    300,
  );
  if (!activationId) return { status: "unsupported", message: "Il promemoria non ha un identificativo risolvibile." };
  const sourceActivationId = text(
    resolution.activation?.sourceActivationId
      || resolution.activation?.rootActivationId,
    "",
    300,
  );
  const pendingActivationId = sourceActivationId || activationId;
  const itemsById = new Map((Array.isArray(items) ? items : []).map((item) => [String(item?.id || ""), item]));
  const target = itemsById.get(targetId);
  if (!target) return { status: "stale", message: "Il bersaglio del promemoria non esiste più." };
  const meta = target?.metadata?.[META_KEY] || {};
  const markerMap = normalizedMarkerMap(meta[REMINDER_RESOLUTIONS_FIELD]);
  if (Object.prototype.hasOwnProperty.call(markerMap, activationId)) {
    return { status: "already-resolved", message: "Questo promemoria è già stato risolto." };
  }

  if (deathSave) {
    return deathSaveReminderPlan({
      target, meta, targetId, activationId, markerMap, normalizedOutcome, sceneMetadata, now,
    });
  }

  const sourceId = text(resolution.source?.id, "", 200);
  const activationKind = text(resolution.activation?.kind, "", 40);
  const sourceCanBeAbsent = activationKind === "zone"
    || (activationKind === "effect-save"
      && (!resolution.save || resolution.save.dc !== undefined));
  if (sourceId && !itemsById.has(sourceId) && !sourceCanBeAbsent) {
    return { status: "stale", message: "La sorgente dell'effetto non esiste più." };
  }

  if (["blink-roll", "blink-return"].includes(String(resolutionData?.kind || "").trim())) {
    return blinkReminderPlan({
      notice,
      target,
      meta,
      resolution,
      resolutionData,
      normalizedOutcome,
      activationId,
      itemsById,
      gridDpi,
      gridScale,
      sceneMetadata,
      now,
    });
  }

  let zoneSideEffect = null;
  if (activationKind === "zone") {
    const zoneItemId = text(resolution.activation?.zoneItemId, "", 200);
    const metadataKey = text(resolution.activation?.metadataKey, "", 200);
    const root = itemsById.get(zoneItemId);
    const currentActivation = activationMetadata(root, metadataKey, pendingActivationId, targetId);
    if (!root || !currentActivation) {
      return { status: "stale", message: "L'attivazione della zona non è più disponibile." };
    }
    const pending=currentActivation.activation;
    if (pending.ruleId===DRAGON_PRESENCE && (pending.casterId!==sourceId ||
        pending.instanceId!==resolution.activation.instanceId ||
        !presenceActive(itemsById.get(sourceId),pending.instanceId) || immuneToPresence(target,sourceId)))
      return {status:"stale",message:"Presenza Draconica non più applicabile."};
    zoneSideEffect = {
      type: "reminder:consume-zone-activation",
      itemId: zoneItemId,
      metadataKey,
      activationId: pendingActivationId,
      targetId,
    };
  }

  const effectInstanceId = text(resolution.effect?.instanceId, "", 200);
  if ((activationKind === "effect-save" || activationKind === "deferred-effect") && effectInstanceId) {
    const instance = findCondition(target, effectInstanceId);
    if (!instance) return { status: "stale", message: "L'effetto del promemoria non è più attivo." };
    if (sourceId && String(instance.sourceId || "") !== sourceId) {
      return { status: "stale", message: "La sorgente dell'effetto è cambiata." };
    }
  }

  const fall = manualDamage && activationKind === "deferred-effect"
    && findCondition(target, effectInstanceId)?.effectId === ZONE_FALL_EFFECT_ID;
  if (manualDamage && normalizedOutcome === "ignore" && !fall) {
    return { status: "invalid", message: "Questo danno non può essere ignorato." };
  }
  const feather = fall && normalizedOutcome === "confirmed" && activeFeatherFall(target);
  if (feather && slowFall) return { status: "unsupported", message: "Caduta morbida è già attiva." };
  const normalizedDamageRoll = feather || (fall && normalizedOutcome === "ignore") ? 0 : resolution.damage
    ? (damageRoll === "" || damageRoll === null || damageRoll === undefined
      ? null
      : Number(damageRoll))
    : 0;
  const evasion = evasionForItem(target, META_KEY);
  if (
    reminderResolutionOutcomeNeedsDamage(resolution, normalizedOutcome, evasion)
    && (normalizedDamageRoll === null
      || (fall && !Number.isSafeInteger(normalizedDamageRoll))
      || !Number.isFinite(normalizedDamageRoll)
      || normalizedDamageRoll < 0)
  ) {
    return { status: "invalid", message: "Inserisci un risultato dei dadi valido." };
  }
  const turbineChain = turbine
    ? resolveTurbineSaveChain({
      dexOutcome: normalizedOutcome,
      size: turbineSizeFromToken({ item: target, dpi: gridDpi }) || turbineSize,
      strengthOutcome: turbineStrengthOutcome,
    })
    : null;
  if (turbineChain && !turbineChain.valid) {
    return {
      status: "invalid",
      message: turbineChain.status === "needs-strength-save"
        ? "Indica il risultato del TS Forza."
        : "La footprint del bersaglio non è disponibile.",
      turbineChain,
    };
  }
  const damageDefenses = resolution.damage
    ? reminderDamageDefenseRows({ resolution, target, ignoredTypes: ignoredDefenses, source: itemsById.get(sourceId) || null })
    : [];
  const reduction = slowFall && manualDamage && activationKind === "deferred-effect" && normalizedOutcome === "confirmed"
    ? slowFallReduction(target, effectInstanceId) : 0;
  if (slowFall && !reduction) return { status: "unsupported", message: "Caduta Lenta o reazione non disponibile." };
  const arcaneWard = resolution.damage && wardState(target);
  const damage = reminderResolutionDamage(
    resolution,
    normalizedOutcome,
    reduction ? Math.max(0, normalizedDamageRoll - reduction) : normalizedDamageRoll,
    spellDamageDefenseApplied(damageDefenses),
    evasion,
    arcaneWard?.current || 0,
  );
  const life = lifeReminder(itemsById.get(sourceId)?.metadata?.[META_KEY]?.initiativeCard, resolution, meta.hp);
  const healingRoll = resolution.healing && normalizedOutcome === "apply"
    ? (damageRoll === "" || damageRoll === null || damageRoll === undefined
      ? null
      : (life?.fixed ?? Number(damageRoll)))
    : 0;
  if (
    manualHeal
    && normalizedOutcome === "apply"
    && (healingRoll === null || !Number.isFinite(healingRoll) || healingRoll < 0)
  ) {
    return { status: "invalid", message: "Inserisci un risultato dei dadi valido." };
  }
  // With the cleric's level known the GM enters the die alone, and the plugin adds the level.
  if (manualTempHp && normalizedOutcome === "apply" && temporaryHpBonus.bonus
    && (!Number.isInteger(healingRoll) || healingRoll < 1 || healingRoll > temporaryHpBonus.faces)) {
    return { status: "invalid", message: `Inserisci il risultato del ${temporaryHpBonus.dice}, da 1 a ${temporaryHpBonus.faces}.` };
  }
  const hpBefore = Number(meta.hp);
  const hpMax = Number(meta.hpMax);
  const creatureType = String(
    meta.creatureType || meta.creatureTypeName || meta.creatureTypeLabel || "",
  ).trim().toLocaleLowerCase("it");
  if (manualHeal && !manualTempHp && normalizedOutcome === "apply" && resolutionData.anyCreature !== true
    && /costrutt|non.?morto/u.test(creatureType)) {
    return { status: "unsupported", message: "Costrutti e Non Morti non possono recuperare PF." };
  }
  if (manualHeal && normalizedOutcome === "apply"
    && resolutionData.requiresHpZero === true
    && Number.isFinite(hpBefore)
    && Math.floor(hpBefore) !== 0) {
    return { status: "unsupported", message: "Il bersaglio deve avere 0 PF all'inizio del turno." };
  }
  if (manualHeal && normalizedOutcome === "apply"
    && resolutionData.requiresNonHostile === true
    && !nonHostileAreaTarget(itemsById.get(sourceId), target, META_KEY)) {
    return { status: "unsupported", message: "Aura di Vita non cura una creatura ostile." };
  }
  const healing = manualTempHp && normalizedOutcome === "apply"
    ? {
      roll: Math.max(0, Math.floor(Number(healingRoll) || 0)),
      amount: Math.max(0, Math.floor(Number(healingRoll) || 0)) + temporaryHpBonus.bonus,
    }
    : manualHeal && normalizedOutcome === "apply"
    ? {
      roll: Math.max(0, Math.floor(Number(healingRoll) || 0)),
      amount: Math.max(
        0,
        Math.min(
          Number.isFinite(hpMax) ? Math.floor(hpMax) : 0,
          Number.isFinite(hpBefore) ? Math.floor(hpBefore) + Math.floor(Number(healingRoll) || 0) + (healingRoll > 0 ? life?.bonus || 0 : 0) : 0,
        ) - (Number.isFinite(hpBefore) ? Math.floor(hpBefore) : 0),
      ),
    }
    : { roll: 0, amount: 0 };
  const hasDamage = damage.amount > 0;
  const hasHealing = healing.amount > 0;
  if ((hasDamage || (manualHeal && normalizedOutcome === "apply")) && (
    !Object.prototype.hasOwnProperty.call(meta, "hp")
    || !Object.prototype.hasOwnProperty.call(meta, "hpMax")
    || !Number.isFinite(hpBefore)
    || !Number.isFinite(hpMax)
    || hpMax <= 0
  )) {
    return { status: "unsupported", message: "Il bersaglio non ha PF canonici configurati." };
  }
  // CAP-TEMP: the damage goes to the temporary hit points first, a healing leaves them as they are (quickHpCore.js).
  const quickChange = hasDamage || hasHealing
    ? calculateQuickHPChange({
      mode: hasDamage ? QUICK_HP_MODES.DAMAGE : manualTempHp ? QUICK_HP_MODES.TEMP : QUICK_HP_MODES.HEAL,
      value: hasDamage ? damage.amount : healing.amount,
      hp: hpBefore,
      hpMax,
      tempHp: meta.tempHp,
    })
    : null;
  const hpChange = quickChange
    ? {
      before: quickChange.hp,
      after: quickChange.afterHP,
      hpMax: quickChange.hpMax,
      ...(quickChange.tempHp || quickChange.afterTempHp
        ? { beforeTempHp: quickChange.tempHp, afterTempHp: quickChange.afterTempHp } : {}),
    }
    : null;

  const operations = [];
  if (damage.absorbed) operations.push(wardAdjustment(target,arcaneWard,arcaneWard.current-damage.absorbed,"absorb"));
  if (drunkLuck) {
    const spend = resolution.save?.ability && !resolution.mode && ["passed","failed"].includes(normalizedOutcome)
      && monkHighLevelOperation(target,LUCK);
    if (!spend) return {status:"unsupported",message:"Fortuna dell’Ubriacone richiede un TS e 2 ki disponibili."};
    operations.push(spend);
  }
  if (indomitable) {
    const spend = resolution.save?.ability && !resolution.mode && ["passed","failed"].includes(normalizedOutcome)
      && indomitableSpend(target);
    if (!spend) return {status:"unsupported",message:"Indomito richiede un TS e un uso disponibile."};
    operations.push(spend);
  }
  if (diamondSoul) {
    const spend = resolution.save?.ability && !resolution.mode && ["passed","failed"].includes(normalizedOutcome)
      && monkHighLevelOperation(target,DIAMOND);
    if (!spend) return {status:"unsupported",message:"Anima Adamantina richiede un TS e 1 ki disponibile."};
    operations.push(spend);
  }
  const actionSideEffects = [];
  const actionMetadataPatches = [];
  for (const action of turbine ? [] : outcomeActions(resolution, normalizedOutcome)) {
    if (resolution.activation?.ruleId===DRAGON_PRESENCE && normalizedOutcome==="failed" &&
        action.kind==="condition" && affectedByPresence(target,resolution.activation.instanceId)) continue;
    const result = actionOperations({ action, targetId, itemsById, sceneMetadata, now });
    if (result.error) return { status: "stale", message: result.error };
    operations.push(...result.operations);
    actionSideEffects.push(...(result.sideEffects || []));
    actionMetadataPatches.push(...(result.metadataPatches || []));
  }

  if (removalName) {
    let instances = reminderConditionInstances(target, removalName);
    if ((resolution.activation?.spellId || notice?.spellId)===SANCTUARY) {
      if (removeConditionInstanceId) instances=instances.filter(c=>c.id===removeConditionInstanceId);
      else if (instances.length>1) return {status:"stale",message:"Scegli un solo effetto da terminare."};
    }
    if (!instances.length) {
      return {
        status: "stale",
        message: `La condizione ${removalName} non è più attiva su ${text(target?.name, "questa creatura", 100)}.`,
      };
    }
    operations.push({
      type: "condition:remove-instances",
      removals: instances.map((instance) => ({ itemId: targetId, instanceId: text(instance.id, "", 200) })),
    });
  }
  // The homebrew's cost: the source's reaction, in the same command, so one Undo gives both back. Nothing when its own
  // turn has begun since the turn that ended (the creature just before it, answered on its turn): it is back by then.
  let reaction = null;
  if (legendReroll) {
    const spend=resolution.save?.ability && !resolution.mode && ["passed","failed"].includes(normalizedOutcome)
      && !indomitable && !diamondSoul && !reduction && legendReaction(target,sceneMetadata?.[ID+"/state"]);
    if (!spend) return {status:"unsupported",message:"Leggenda Vivente richiede una reazione e il nuovo esito del TS."};
    operations.push(...spend.operations);
    reaction={sourceId:targetId,sourceName:text(target.name,"",100)};
  }
  if (reduction) {
    const spend = planReactionSpend({ casterId: targetId, casterName: target.name,
      conditions: { instances: conditionInstances(target) }, initiativeState: sceneMetadata?.[`${ID}/state`] });
    if (spend.alreadyUsed) return { status: "unsupported", message: spend.message };
    operations.push(...spend.operations);
    if (spend.applies) reaction = { sourceId: targetId, sourceName: text(target.name, "", 100) };
  }
  if (resolutionData.spendsSourceReaction === true && (normalizedOutcome === "apply" || removalName)) {
    const source = itemsById.get(sourceId);
    const state = sceneMetadata?.[`${ID}/state`] || null;
    if (source && !sourceTurnBegunSince(state, resolution.activation?.turnKey, sourceId)) {
      const spend = planReactionSpend({
        casterId: sourceId,
        casterName: source.name,
        conditions: { instances: conditionInstances(source) },
        initiativeState: state,
      });
      if (spend.alreadyUsed) return { status: "unsupported", message: `${spend.message} Scegli Ignora.` };
      operations.push(...spend.operations);
      if (spend.applies) reaction = { sourceId, sourceName: text(source.name, "", 100) };
    }
  }

  if (turbine && turbineChain?.capture) {
    const parentEffectId = text(resolution.activation?.instanceId, "", 200);
    if (!parentEffectId) {
      return { status: "stale", message: "L'istanza del Turbine non è più disponibile." };
    }
    operations.push(...turbineRestrainedOperations({
      targetIds: [targetId],
      parentEffectId,
      sourceId,
      sourceName: notice?.sourceName || resolution.source?.name || "",
      spellName: notice?.spellName || resolution.activation?.spellName || "Turbine",
      spellId: notice?.spellId || resolution.activation?.spellId || "xanathar-turbine",
    }));
  }

  if (
    activationKind === "deferred-effect"
    && effectInstanceId
    && resolution.effect?.removeOnResolve !== false
    && !operations.some((operation) => operation.type === "condition:remove-instances"
      && operation.removals?.some((removal) => removal.instanceId === effectInstanceId))
  ) {
    operations.push({
      type: "condition:remove-instances",
      removals: [{ itemId: targetId, instanceId: effectInstanceId }],
    });
  }

  if (feather?.instanceId) {
    operations.push({ type: "spell:remove-instance", instanceId: feather.instanceId, targetIds: [targetId] });
  }
  if (hpChange && !manualHeal) {
    if (hpChange.after < hpChange.before || hpChange.afterTempHp < hpChange.beforeTempHp) {
      const damageEndsRemovalIds = resolveDamageEndsConditionRemovals(conditionInstances(target));
      if (damageEndsRemovalIds.length) {
        operations.push({
          type: "condition:remove-instances",
          removals: damageEndsRemovalIds.map((instanceId) => ({
            itemId: targetId,
            instanceId,
          })),
        });
      }
    }
    const zeroAction = resolveZeroHPUnconsciousAction(
      { ...meta, hp: hpChange.after, hpMax: hpChange.hpMax },
      conditionInstances(target),
    );
    if (zeroAction.add) {
      operations.push({
        type: "condition:add",
        targetIds: [targetId],
        conditionName: "Privo di sensi",
        options: { type: ZERO_HP_UNCONSCIOUS_TYPE, expiry: { mode: "manual" } },
      });
      operations.push({ type: "condition:automate", subjectIds: [targetId] });
    }
    if (zeroAction.removeInstanceIds?.length) {
      operations.push({
        type: "condition:remove-instances",
        removals: zeroAction.removeInstanceIds.map((instanceId) => ({
          itemId: targetId,
          instanceId,
        })),
      });
    }
  }

  // I marker servono soltanto a rendere idempotente una specifica attivazione.
  // Per reminder ricorrenti della stessa istanza, i marker dei turni precedenti
  // sono ormai tecnici/stali: conservarli per decine di round gonfia sia il
  // metadata del token sia gli snapshot History. Manteniamo quindi al massimo
  // il marker piu recente per quella istanza, lasciando intatti gli altri effetti.
  const markerBase = reminderMarkerBaseMap(markerMap, {
    activationKind,
    effectInstanceId,
  });
  const nextMarkers = {
    ...markerBase,
    [activationId]: {
      version: REMINDER_RESOLUTION_VERSION,
      outcome: normalizedOutcome,
      ...(damage.amount ? { damage: damage.amount } : {}),
      ...(healing.amount ? { healing: healing.amount } : {}),
      ...(removalName ? { condition: removalName } : {}),
      ...(turbine ? {
        turbine: {
          size: turbineChain?.size || "",
          strengthOutcome: turbineChain?.strengthOutcome || "",
          capture: turbineChain?.capture === true,
        },
      } : {}),
      resolvedAt: Math.max(0, Math.floor(Number(now) || Date.now())),
    },
  };
  const markerEntries = Object.entries(nextMarkers);
  const boundedMarkers = Object.fromEntries(markerEntries.slice(-128));
  const markerSnapshot = metadataSnapshot(meta, REMINDER_RESOLUTIONS_FIELD);
  const markerHistoryDelta = reminderMarkerHistoryDelta(
    markerMap,
    nextMarkers,
    { beforePresent: markerSnapshot.present },
  );
  const metadataFields = {
    [REMINDER_RESOLUTIONS_FIELD]: {
      expected: markerSnapshot,
      value: boundedMarkers,
      // Il live resta compattato; History possiede soltanto i key realmente
      // aggiunti, rimossi o modificati dalla compaction corrente.
      historyBefore: markerHistoryDelta.before,
      historyAfter: markerHistoryDelta.after,
    },
  };
  if (hpChange) {
    metadataFields.hp = {
      expected: metadataSnapshot(meta, "hp"),
      value: hpChange.after,
    };
    metadataFields.hpMax = {
      expected: metadataSnapshot(meta, "hpMax"),
      value: hpChange.hpMax,
    };
    const tempHpField = quickHPTempHpPatchField(meta, hpChange.afterTempHp, metadataSnapshot(meta, "tempHp"));
    if (tempHpField) metadataFields.tempHp = tempHpField;
  }
  // CAP-RESOURCE: a zone's trigger answered from its notice spends the counter of the spell too, as from the panel: the
  // damage Guardian of Faith has left, Cordon of Arrows' ammunition. At zero the spell ends with its zone.
  const zoneResource = activationKind === "zone"
    ? zoneTriggerResourceSpend({
      spellId: text(notice?.spellId || resolution.activation?.spellId || resolutionData.spellId, "", 200),
      spellName: text(notice?.spellName || resolution.activation?.spellName, "", 120),
      ownerEntry: spellInstances(itemsById.get(sourceId))
        .find((entry) => text(entry?.instanceId, "", 200) === text(resolution.activation?.instanceId, "", 200)) || null,
      casterId: sourceId,
      targetIds: [targetId],
      damages: hasDamage ? [damage.amount] : [],
    })
    : null;
  if (zoneResource) operations.push(...zoneResource.operations);
  // CAP-CARRIAGE (H-4): a fall from a zone lands the creature prone when it takes damage (Player's Handbook); with none
  // (Feather Fall, a 0 written) it stands.
  if (activationKind === "deferred-effect" && effectInstanceId && hasDamage
    && String(findCondition(target, effectInstanceId)?.effectId || "").trim() === ZONE_FALL_EFFECT_ID
    && !conditionInstances(target).some((instance) => instance?.active !== false && conditionNameKey(instance) === "prono")) {
    operations.push({
      type: "condition:add",
      targetIds: [targetId],
      conditionName: "Prono",
      options: { type: "automatic", expiry: { mode: "manual" }, effectDetail: "È caduto dalla sua quota." },
    });
  }
  const commandTargetIds = uniqueIds([
    targetId,
    sourceId,
    zoneSideEffect?.itemId,
    ...operations.flatMap((operation) => operation.targetIds || []),
  ]);
  return {
    status: "ready",
    outcome: normalizedOutcome,
    ...(consumeOnly ? { resolutionMode: "consume" } : {}),
    ...(manualHeal ? { resolutionMode: "manual-heal" } : {}),
    ...(manualDamage ? { resolutionMode: "manual-damage" } : {}),
    ...(manualCondition ? { resolutionMode: "manual-condition" } : {}),
    targetId,
    sourceId,
    activationId,
    damage,
    healing,
    hpChange,
    ...(removalName ? { removedCondition: removalName } : {}),
    ...(reaction ? { reaction } : {}),
    ...(damage.factor === "full" || damage.factor === "half"
      ? { damageDefenses }
      : {}),
    ...(turbine ? { turbineChain } : {}),
    ...(zoneResource?.note ? { zoneResourceNote: zoneResource.note } : {}),
    operations,
    metadataPatches: [
      {
        id: targetId,
        fields: metadataFields,
        // CAP-TEMP, lotto T3d: the pill that offers them is their source, so its end takes the ones left.
        ...(manualTempHp && activationKind === "effect-save" && effectInstanceId ? { tempHpSourceId: effectInstanceId } : {}),
        // The damage dealt, not only the HP left: at 0 HP it is a death save failure, and its leftover can kill
        // (effectsMutations.js, deathSaveCore.js).
        ...(hpChange && hasDamage
          ? { hpIntent: { mode: "damage", amount: damage.amount, eventId: `reminder:${activationId}` } }
          : {}),
      },
      ...actionMetadataPatches,
    ],
    sideEffects: [
      ...(zoneSideEffect ? [zoneSideEffect] : []),
      ...actionSideEffects,
      ...(zoneResource?.sideEffects || []),
    ],
    targetIds: commandTargetIds,
    sceneMetadataPreconditions: sceneMetadata && Object.prototype.hasOwnProperty.call(sceneMetadata, `${ID}/state`)
      ? [{ key: `${ID}/state`, value: clone(sceneMetadata[`${ID}/state`]) }]
      : [],
    message: "Promemoria risolto.",
  };
}

export function reminderResolutionMetadataKey() {
  return META_KEY;
}
