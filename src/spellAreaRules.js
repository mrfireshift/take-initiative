import { CATALOG_SPELL_AREA_SPECS } from "./spellAreaCatalog.js";
import { PHB2014_EFFECTS } from "./phb2014SpellRules.js";
import { AREA_SAVE_SPELL_ID_SET } from "./areaSaveSpellRules.js";
import { getSpellBoardTokenPlacementRuleById } from "./spellBoardTokenCore.js";
import { spiritPlacement } from "./spellSpiritCore.js";
import { packPlacement } from "./summonPackCore.js";
import { isTeleportSpell } from "./spellTeleportCore.js";
import { getSpellStructureRule } from "./spellStructureCore.js";
import { pcBreathAreaRuleId, pcMonsterAreaRuleId } from "./pcAttackBreathId.js";
import { spellMultiAreaRuleErrors } from "./spellMultiAreaCore.js";
import {
  DELAYED_BLAST_FIREBALL_ID,
  DELAYED_BLAST_FIREBALL_RANGE_METERS,
  DELAYED_BLAST_FIREBALL_RADIUS_METERS,
} from "./delayedBlastFireballRules.js";

export const SPELL_AREA_KINDS = Object.freeze([
  "instant",
  "zone",
  "aura",
  "emission",
]);

export const SPELL_AREA_SHAPES = Object.freeze([
  "circle",
  "square",
  "cone",
  "line",
  "rectangle",
]);

export const SPELL_AREA_TRIGGER_TYPES = Object.freeze([
  "cast",
  "active-action",
  // CAP-TELEPORT, lotto T2: the destination of a teleport that is a step of the cast (Thunder Step), never its area.
  "teleport-step",
  // CAP-STRUCTURE: a panel or pillar raised by the cast, and what a destroyed one leaves (spellStructureCore.js).
  "structure-segment",
]);

const SPELL_AREA_ORIGINS = Object.freeze(["caster", "caster-adjacent", "point"]);
const SPELL_AREA_DIRECTIONS = Object.freeze(["none", "pointer"]);
const SPELL_AREA_ANCHORS = Object.freeze(["world", "caster"]);
const SPELL_AREA_PERSISTENCE = Object.freeze(["preview", "spell"]);
const SPELL_AREA_TARGET_FILTERS = Object.freeze(["all", "hostile", "friendly", "non-hostile"]);
export const SPELL_AREA_SELECTION_MODES = Object.freeze(["area", "manual", "area-subset"]);
const SPELL_AREA_SELECTION_POLARITIES = Object.freeze(["include", "exclude"]);
// The creatures an area-subset placement selects first: the caster's side (a heal), the other side (a harm), or
// everyone but the caster, whatever the side; the GM then adds or removes from the list.
const SPELL_AREA_PRESELECTIONS = Object.freeze(["friendly", "hostile", "others"]);
const SPELL_AREA_EFFECT_MODES = Object.freeze([
  "on-confirm",
  "while-inside",
  "manual-trigger",
]);
const SPELL_ZONE_OWNERS = Object.freeze(["caster"]);
const SPELL_ZONE_MOVEMENTS = Object.freeze(["fixed", "manual", "drift"]);
// A zone that counts only who is entirely inside it (2014: Silence, Stinking Cloud; Forcecage's cage).
const FULLY_INSIDE_ZONE_SPELL_IDS = new Set(["forcecage", "silence", "stinking-cloud"]);
// A zone that applies to whom the caster chooses (2014: Hallow): who stays unticked at the cast is left out of it, and so
// is the caster unless ticked. Who comes in later is in.
const UNSELECTED_STAY_OUT_ZONE_SPELL_IDS = new Set(["hallow"]);
export const SPELL_ZONE_MOVEMENT_MODES = Object.freeze(["action", "bonus-action"]);
export const SPELL_ZONE_MOVEMENT_ECONOMIES = Object.freeze(["action", "bonus-action"]);

export function spellPlacedDamageCastAllowsEmptyTargets({
  sourceKind = "cast",
  phase = "cast",
  activeActionId = "",
  damageRequired = false,
  targeting = null,
  rule = null,
} = {}) {
  const kind = String(rule?.kind || "").trim();
  const targetingMode = String(targeting?.mode || "").trim();
  const selectionMode = String(targeting?.selectionMode || "").trim();
  const selectionPolarity = String(targeting?.selectionPolarity || "").trim();
  const areaAnchor = String(targeting?.areaAnchor || "").trim();
  return String(sourceKind || "").trim() === "cast"
    && String(phase || "").trim() === "cast"
    && !String(activeActionId || "").trim()
    && targetingMode === "geometric"
    && (
      ["area", "area-subset"].includes(selectionMode)
      || selectionPolarity === "exclude"
    )
    && areaAnchor !== "primary-target"
    && targeting?.primaryTarget?.required !== true
    && (kind === "zone" || (kind === "instant" && damageRequired === true));
}

const SPELL_ZONE_EVENTS = Object.freeze([
  "cast",
  "enter",
  "leave",
  "turn-start",
  "turn-end",
  "move",
]);
const SPELL_ZONE_FREQUENCIES = Object.freeze([
  "once",
  "once-per-turn",
  "always",
]);
const SPELL_ZONE_RESOLUTIONS = Object.freeze([
  "informational",
  "manual-save",
  "manual-effect",
  "manual-heal",
  "manual-condition",
]);
const SPELL_ZONE_TARGET_MODES = Object.freeze([
  "actor",
  "members",
  "direct-members",
  "caster",
]);
const SPELL_ZONE_TARGET_SCOPES = Object.freeze(["spell-targets"]);
const SPELL_ZONE_INITIAL_RESOLUTIONS = Object.freeze([
  "none",
  "manual-save",
]);
const SPELL_SAVE_ABILITIES = new Set(["str", "dex", "con", "int", "wis", "cha"]);

// Geometrie che crescono con il livello dello slot. La misura dichiarata nella
// regola resta quella dello slot base; il placement riceve una copia scalata.
const SPELL_AREA_SLOT_GEOMETRY_SCALING = Object.freeze({
  confusion: Object.freeze({
    baseSlot: 4,
    sizeMetersPerSlotAbove: 1.5,
  }),
  "fog-cloud": Object.freeze({
    baseSlot: 1,
    sizeMetersPerSlotAbove: 6,
  }),
});

const MEASURE_BY_SHAPE = Object.freeze({
  circle: "radius",
  square: "side",
  cone: "length",
  line: "length",
  rectangle: "length",
});

const allowed = (values, value) => values.includes(value);

export function normalizeSpellZoneMovement(value) {
  if (typeof value === "string") return value.trim().toLowerCase();
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const mode = String(value.mode || "").trim().toLowerCase();
  const economy = String(value.economy || "").trim().toLowerCase();
  const maximumMeters = Number(value.maximumMeters);
  if (
    !SPELL_ZONE_MOVEMENT_MODES.includes(mode)
    || !SPELL_ZONE_MOVEMENT_ECONOMIES.includes(economy)
    || !Number.isFinite(maximumMeters)
    || maximumMeters <= 0
    || typeof value.triggerOnAreaMove !== "boolean"
    || typeof value.stopOnFirstContact !== "boolean"
    || (value.sweptArea !== undefined && typeof value.sweptArea !== "boolean")
    || (value.carriedEffectIds !== undefined
      && (!Array.isArray(value.carriedEffectIds)
        || value.carriedEffectIds.some((effectId) => !String(effectId || "").trim())))
  ) return null;
  const choice = normalizeSpellZoneMovementChoice(value.choice);
  if (value.choice !== undefined && !choice) return null;
  const label = String(value.label || "").trim();
  const buttonLabel = String(value.buttonLabel || "").trim();
  const carriedEffectIds = Array.from(new Set(
    (Array.isArray(value.carriedEffectIds) ? value.carriedEffectIds : [])
      .map((effectId) => String(effectId || "").trim())
      .filter(Boolean),
  ));
  return {
    mode,
    economy,
    maximumMeters,
    triggerOnAreaMove: value.triggerOnAreaMove,
    stopOnFirstContact: value.stopOnFirstContact,
    ...(value.sweptArea === true ? { sweptArea: true } : {}),
    ...(label ? { label } : {}),
    ...(buttonLabel ? { buttonLabel } : {}),
    ...(carriedEffectIds.length ? { carriedEffectIds } : {}),
    ...(choice ? { choice } : {}),
  };
}

export function normalizeSpellZoneMovementChoice(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const id = String(value.id || "").trim();
  const required = value.required === true;
  const options = Array.from(new Map(
    (Array.isArray(value.options) ? value.options : [])
      .map((option) => {
        const optionValue = String(option?.value || "").trim();
        const label = String(option?.label || "").trim();
        return optionValue && label ? [optionValue, { value: optionValue, label }] : null;
      })
      .filter(Boolean),
  ).values());
  if (!id || !options.length) return null;
  return { id, required, options };
}

export function normalizeSpellZoneMovementChoiceValue(movement, value = "") {
  const choice = normalizeSpellZoneMovement(movement)?.choice;
  const selected = String(value || "").trim();
  if (!choice) return selected ? null : "";
  if (!selected) return choice.required ? null : "";
  return choice.options.some((option) => option.value === selected)
    ? selected
    : null;
}

function validSpellZoneMovement(value) {
  if (typeof value === "string") return allowed(SPELL_ZONE_MOVEMENTS, value);
  return !!normalizeSpellZoneMovement(value);
}

function validMeasure(value, expectedMeasure = "") {
  return value
    && Number.isFinite(Number(value.value))
    && Number(value.value) > 0
    && value.unit === "m"
    && (!expectedMeasure || value.measure === expectedMeasure);
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const entry of Object.values(value)) deepFreeze(entry);
  return Object.freeze(value);
}

function validateMembershipEffect(effect, errors) {
  if (!String(effect?.id || "").trim()) errors.push("zone-effect-id-required");
  const condition = String(effect?.condition || "").trim();
  if (!String(effect?.label || condition).trim()) {
    errors.push("zone-effect-label-required");
  }
  if (!condition && !["buff", "debuff"].includes(effect?.kind)) {
    errors.push("zone-effect-kind-invalid");
  }
  if (
    effect?.mechanics !== undefined
    && (!effect.mechanics || typeof effect.mechanics !== "object")
  ) {
    errors.push("zone-effect-mechanics-invalid");
  }
}

function validateTriggerEntries(triggers, errors) {
  for (const trigger of triggers) {
    if (!String(trigger?.id || "").trim()) errors.push("zone-trigger-id-required");
    if (!String(trigger?.label || "").trim()) errors.push("zone-trigger-label-required");
    if (!allowed(SPELL_ZONE_EVENTS, trigger?.event)) {
      errors.push("zone-trigger-event-invalid");
    }
    if (!allowed(SPELL_ZONE_FREQUENCIES, trigger?.frequency)) {
      errors.push("zone-trigger-frequency-invalid");
    }
    if (!allowed(SPELL_ZONE_RESOLUTIONS, trigger?.resolution)) {
      errors.push("zone-trigger-resolution-invalid");
    }
    if (
      trigger?.healing !== undefined
      && (
        !trigger.healing
        || typeof trigger.healing !== "object"
        || !String(trigger.healing.dice || "").trim()
        || !Number.isInteger(Number(trigger.healing.baseSlot))
        || Number(trigger.healing.baseSlot) < 0
        || !Number.isInteger(Number(trigger.healing.additionalPerSlotAbove))
        || Number(trigger.healing.additionalPerSlotAbove) < 0
      )
    ) {
      errors.push("zone-trigger-healing-invalid");
    }
    if (trigger?.resolution === "manual-heal" && !trigger?.healing) {
      errors.push("zone-trigger-healing-required");
    }
    if (
      trigger?.ability !== undefined
      && !SPELL_SAVE_ABILITIES.has(String(trigger.ability || "").trim().toLowerCase())
    ) {
      errors.push("zone-trigger-ability-invalid");
    }
    if (
      trigger?.failureCondition !== undefined
      && (
        !trigger.failureCondition
        || typeof trigger.failureCondition !== "object"
        || !String(
          trigger.failureCondition.condition
          || trigger.failureCondition.name
          || "",
        ).trim()
      )
    ) {
      errors.push("zone-trigger-failure-condition-invalid");
    }
    if (
      trigger?.requiresOwnTurn !== undefined
      && typeof trigger.requiresOwnTurn !== "boolean"
    ) {
      errors.push("zone-trigger-own-turn-invalid");
    }
    if (
      trigger?.triggerOnAreaMove !== undefined
      && typeof trigger.triggerOnAreaMove !== "boolean"
    ) {
      errors.push("zone-trigger-area-move-invalid");
    }
    if (
      trigger?.requiresCrossing !== undefined
      && typeof trigger.requiresCrossing !== "boolean"
    ) {
      errors.push("zone-trigger-crossing-invalid");
    }
    if (
      trigger?.targetArea !== undefined
      && !["body", "hot-band", "body-or-hot-band", "proximity"].includes(trigger.targetArea)
    ) {
      errors.push("zone-trigger-target-area-invalid");
    }
    if (
      trigger?.requiresAreaMove !== undefined
      && typeof trigger.requiresAreaMove !== "boolean"
    ) {
      errors.push("zone-trigger-requires-area-move-invalid");
    }
    if (
      trigger?.persistsAfterExit !== undefined
      && typeof trigger.persistsAfterExit !== "boolean"
    ) {
      errors.push("zone-trigger-persists-after-exit-invalid");
    }
    if (
      trigger?.removeLinkedConditionOnLeave !== undefined
      && typeof trigger.removeLinkedConditionOnLeave !== "boolean"
    ) {
      errors.push("zone-trigger-linked-condition-leave-invalid");
    }
    if (
      trigger?.requiresConcentration !== undefined
      && typeof trigger.requiresConcentration !== "boolean"
    ) {
      errors.push("zone-trigger-concentration-invalid");
    }
    if (
      trigger?.requiresSourceTurn !== undefined
      && typeof trigger.requiresSourceTurn !== "boolean"
    ) {
      errors.push("zone-trigger-source-turn-invalid");
    }
    if (
      trigger?.targetMode !== undefined
      && !allowed(SPELL_ZONE_TARGET_MODES, trigger.targetMode)
    ) {
      errors.push("zone-trigger-target-mode-invalid");
    }
    if (
      trigger?.requiresRuleChoices !== undefined
      && (
        !Array.isArray(trigger.requiresRuleChoices)
        || trigger.requiresRuleChoices.some((choice) =>
          !String(choice || "").trim()
        )
      )
    ) {
      errors.push("zone-trigger-rule-choices-invalid");
    }
    if (
      trigger?.skipLinkedConditions !== undefined
      && (
        !Array.isArray(trigger.skipLinkedConditions)
        || trigger.skipLinkedConditions.some((name) => !String(name || "").trim())
      )
    ) {
      errors.push("zone-trigger-skip-conditions-invalid");
    }
    if (
      trigger?.skipConditions !== undefined
      && (
        !Array.isArray(trigger.skipConditions)
        || trigger.skipConditions.some((name) => !String(name || "").trim())
      )
    ) {
      errors.push("zone-trigger-skip-conditions-invalid");
    }
    if (
      trigger?.requireConditions !== undefined
      && (
        !Array.isArray(trigger.requireConditions)
        || trigger.requireConditions.some((name) => !String(name || "").trim())
      )
    ) {
      errors.push("zone-trigger-require-conditions-invalid");
    }
    if (
      trigger?.requireMovementModes !== undefined
      && (
        !Array.isArray(trigger.requireMovementModes)
        || trigger.requireMovementModes.some((mode) => !String(mode || "").trim())
      )
    ) {
      errors.push("zone-trigger-require-movement-modes-invalid");
    }
    if (
      trigger?.failureEffect !== undefined
      && !String(trigger.failureEffect || "").trim()
    ) {
      errors.push("zone-trigger-failure-effect-invalid");
    }
    if (
      trigger?.damage !== undefined
      && (
        !trigger.damage
        || typeof trigger.damage !== "object"
        || !String(trigger.damage.dice || "").trim()
        || !String(trigger.damage.type || "").trim()
        || !["none", "half"].includes(trigger.damage.onSave)
      )
    ) {
      errors.push("zone-trigger-damage-invalid");
    }
  }
}

function validateZonePolicy(policy, errors) {
  if (!policy || typeof policy !== "object") {
    errors.push("zone-policy-required");
    return;
  }
  if (typeof policy.placementOptional !== "boolean") {
    errors.push("zone-placement-optional-required");
  }
  if (!allowed(SPELL_ZONE_OWNERS, policy.owner)) {
    errors.push("zone-owner-invalid");
  }
  if (!validSpellZoneMovement(policy.movement)) {
    errors.push("zone-movement-invalid");
  }
  if (
    policy.carriedEffectIds !== undefined
    && (
      !Array.isArray(policy.carriedEffectIds)
      || policy.carriedEffectIds.some((effectId) => !String(effectId || "").trim())
    )
  ) {
    errors.push("zone-carried-effect-ids-invalid");
  }
  if (
    policy.followCaster !== undefined
    && typeof policy.followCaster !== "boolean"
  ) {
    errors.push("zone-follow-caster-invalid");
  }
  if (!allowed(SPELL_ZONE_INITIAL_RESOLUTIONS, policy.initialResolution)) {
    errors.push("zone-initial-resolution-invalid");
  }
  if (policy.initialSave !== undefined) {
    const ability = String(policy.initialSave?.ability || "").trim().toLowerCase();
    if (
      !policy.initialSave
      || typeof policy.initialSave !== "object"
      || Array.isArray(policy.initialSave)
      || !SPELL_SAVE_ABILITIES.has(ability)
    ) {
      errors.push("zone-initial-save-invalid");
    }
    if (policy.initialResolution !== "manual-save") {
      errors.push("zone-initial-save-resolution-invalid");
    }
  }
  if (policy.initialSaveByChoice !== undefined && (
    !policy.initialSave
    || !policy.initialSaveByChoice
    || typeof policy.initialSaveByChoice !== "object"
    || Array.isArray(policy.initialSaveByChoice)
    || Object.values(policy.initialSaveByChoice).some((save) => (
      !SPELL_SAVE_ABILITIES.has(String(save?.ability || "").trim().toLowerCase())
    ))
  )) {
    errors.push("zone-initial-save-by-choice-invalid");
  }
  if (policy.instantChoices !== undefined && (
    !Array.isArray(policy.instantChoices)
    || policy.instantChoices.some((choice) => !String(choice || "").trim())
  )) {
    errors.push("zone-instant-choices-invalid");
  }
  if (
    policy.membershipPaddingSquares !== undefined
    && (
      !Number.isInteger(policy.membershipPaddingSquares)
      || policy.membershipPaddingSquares < 0
    )
  ) {
    errors.push("zone-membership-padding-invalid");
  }
  if (
    policy.targetScope !== undefined
    && !allowed(SPELL_ZONE_TARGET_SCOPES, policy.targetScope)
  ) {
    errors.push("zone-target-scope-invalid");
  }
  if (
    !policy.membershipTargeting
    || typeof policy.membershipTargeting !== "object"
  ) {
    errors.push("zone-membership-targeting-required");
  } else {
    if (!allowed(SPELL_AREA_TARGET_FILTERS, policy.membershipTargeting.filter)) {
      errors.push("zone-membership-filter-invalid");
    }
    if (typeof policy.membershipTargeting.includeCaster !== "boolean") {
      errors.push("zone-membership-include-caster-required");
    }
  }
  if (!Array.isArray(policy.membershipEffects)) {
    errors.push("zone-membership-effects-required");
  } else {
    for (const effect of policy.membershipEffects) {
      validateMembershipEffect(effect, errors);
    }
  }
  if (policy.membershipEffectsByChoice !== undefined) {
    if (
      !policy.membershipEffectsByChoice
      || typeof policy.membershipEffectsByChoice !== "object"
      || Array.isArray(policy.membershipEffectsByChoice)
    ) {
      errors.push("zone-membership-effects-by-choice-invalid");
    } else {
      for (const effects of Object.values(policy.membershipEffectsByChoice)) {
        if (!Array.isArray(effects)) {
          errors.push("zone-membership-effects-by-choice-invalid");
          continue;
        }
        for (const effect of effects) validateMembershipEffect(effect, errors);
      }
    }
  }
  if (!Array.isArray(policy.triggers)) {
    errors.push("zone-triggers-required");
  } else {
    validateTriggerEntries(policy.triggers, errors);
  }
}

export function validateSpellAreaRule(rule) {
  const errors = [];
  const triggerType = rule?.trigger?.type;
  const shape = rule?.geometry?.shape;
  const kind = rule?.kind;
  const persistence = rule?.lifecycle?.persistence;

  if (!String(rule?.id || "").trim()) errors.push("id-required");
  if (!String(rule?.spellId || "").trim()) errors.push("spell-id-required");
  if (!allowed(SPELL_AREA_TRIGGER_TYPES, triggerType)) errors.push("trigger-invalid");
  if (
    triggerType === "active-action"
    && !String(rule?.trigger?.actionId || "").trim()
  ) {
    errors.push("action-id-required");
  }
  if (
    triggerType !== "active-action"
    && String(rule?.trigger?.actionId || "").trim()
  ) {
    errors.push("action-id-unexpected");
  }
  if (!allowed(SPELL_AREA_KINDS, kind)) errors.push("kind-invalid");
  if (!allowed(SPELL_AREA_SHAPES, shape)) errors.push("shape-invalid");
  if (!validMeasure(rule?.geometry?.size, MEASURE_BY_SHAPE[shape])) {
    errors.push("size-invalid");
  }
  if (
    rule?.geometry?.height !== undefined
    && !validMeasure(rule.geometry.height, "height")
  ) {
    errors.push("height-invalid");
  }
  if (
    rule?.geometry?.width !== undefined
    && !validMeasure(rule.geometry.width, "width")
  ) {
    errors.push("width-invalid");
  }
  if (
    ["line", "rectangle"].includes(shape)
    && !validMeasure(rule?.geometry?.width, "width")
  ) {
    errors.push("line-width-required");
  }
  if (!allowed(SPELL_AREA_ORIGINS, rule?.placement?.origin)) {
    errors.push("origin-invalid");
  }
  if (!allowed(SPELL_AREA_DIRECTIONS, rule?.placement?.direction)) {
    errors.push("direction-invalid");
  }
  if (!allowed(SPELL_AREA_ANCHORS, rule?.placement?.anchor)) {
    errors.push("anchor-invalid");
  }
  if (
    rule?.placement?.range !== undefined
    && rule.placement.range !== null
    && !validMeasure(rule.placement.range, "range")
  ) {
    errors.push("range-invalid");
  }
  if (
    rule?.placement?.origin === "point"
    && rule?.placement?.range !== null
    && !validMeasure(rule?.placement?.range, "range")
  ) {
    errors.push("point-range-required");
  }
  if (
    rule?.placement?.origin === "caster-adjacent"
    && !["cone", "line", "rectangle"].includes(shape)
  ) {
    errors.push("caster-adjacent-shape-invalid");
  }
  if (
    ["cone", "line", "rectangle"].includes(shape)
    && rule?.placement?.direction !== "pointer"
  ) {
    errors.push("direction-required");
  }
  if (
    ["circle", "square"].includes(shape)
    && rule?.placement?.direction !== "none"
  ) {
    errors.push("direction-unexpected");
  }
  // CAP-MULTIAREA: several shapes of one cast (spellMultiAreaCore.js).
  errors.push(...spellMultiAreaRuleErrors(rule));
  if (!allowed(SPELL_AREA_PERSISTENCE, persistence)) {
    errors.push("persistence-invalid");
  }
  if (rule?.lifecycle?.endsWithSpell !== (persistence === "spell")) {
    errors.push("spell-lifecycle-mismatch");
  }
  if (!allowed(SPELL_AREA_TARGET_FILTERS, rule?.targeting?.filter)) {
    errors.push("target-filter-invalid");
  }
  if (typeof rule?.targeting?.includeCaster !== "boolean") {
    errors.push("include-caster-required");
  }
  if (typeof rule?.targeting?.confirmTargets !== "boolean") {
    errors.push("confirm-targets-required");
  }
  if (
    rule?.targeting?.selectionMode !== undefined
    && !allowed(SPELL_AREA_SELECTION_MODES, rule.targeting.selectionMode)
  ) {
    errors.push("target-selection-mode-invalid");
  }
  if (
    rule?.targeting?.selectionPolarity !== undefined
    && !allowed(SPELL_AREA_SELECTION_POLARITIES, rule.targeting.selectionPolarity)
  ) {
    errors.push("target-selection-polarity-invalid");
  }
  if (
    rule?.targeting?.preselect !== undefined
    && (!allowed(SPELL_AREA_PRESELECTIONS, rule.targeting.preselect)
      || rule.targeting.selectionMode !== "area-subset")
  ) {
    errors.push("target-preselect-invalid");
  }
  if (!allowed(SPELL_AREA_EFFECT_MODES, rule?.effectPolicy?.mode)) {
    errors.push("effect-mode-invalid");
  }
  if (rule?.effectPolicy?.mode === "while-inside") {
    const effect = rule.effectPolicy.effect;
    const condition = String(effect?.condition || "").trim();
    if (!String(effect?.id || "").trim()) errors.push("inside-effect-id-required");
    if (!String(effect?.label || condition).trim()) {
      errors.push("inside-effect-label-required");
    }
    if (!condition && !["buff", "debuff"].includes(effect?.kind)) {
      errors.push("inside-effect-kind-invalid");
    }
  }
  if (
    kind === "aura"
    && (
      rule?.placement?.origin !== "caster"
      || rule?.placement?.anchor !== "caster"
      || persistence !== "spell"
    )
  ) {
    errors.push("aura-lifecycle-invalid");
  }
  if (
    kind === "emission"
    && (triggerType !== "active-action" || persistence !== "preview")
  ) {
    errors.push("emission-lifecycle-invalid");
  }
  if (kind === "zone") {
    validateZonePolicy(rule?.zonePolicy, errors);
  } else if (rule?.zonePolicy !== undefined) {
    errors.push("zone-policy-unexpected");
  }
  if (rule?.triggerPolicy !== undefined) {
    if (kind !== "aura" || !Array.isArray(rule.triggerPolicy?.triggers)) {
      errors.push("trigger-policy-invalid");
    } else {
      validateTriggerEntries(rule.triggerPolicy.triggers, errors);
    }
  }

  return {
    valid: errors.length === 0,
    errors: Object.freeze(errors),
  };
}

// Instant areas the 2014 texts write "each creature within N feet of you" (or "within range" of a Self range): a circle of
// that radius, measured from the caster's space, so a Large caster reaches as far as a Medium one (docs/AREE_SU_GRIGLIA.md,
// D-B as changed on 4/11/2026). Only an area written as a cube is a square.
const WITHIN_DISTANCE_RULE_IDS = new Set([
  "divine-word:cast",
  "phb2014-braccia-di-hadar:cast",
  "phb2014-onda-distruttiva:cast",
  "xanathar-parola-radiosa:cast",
  "xanathar-rombo-di-tuono:cast",
  "xanathar-passo-del-tuono:cast",
  "tasha-turbine-di-spade:cast",
]);

function withGridMetric(rule) {
  if (!WITHIN_DISTANCE_RULE_IDS.has(rule?.id) || rule?.geometry?.shape !== "circle") return rule;
  return { ...rule, geometry: { ...rule.geometry, metric: "grid" } };
}

function defineRule(rule) {
  const nextRule = withReminderResolutionData(withGridMetric(rule));
  const validation = validateSpellAreaRule(nextRule);
  if (!validation.valid) {
    throw new Error(`Invalid spell area rule "${nextRule?.id || "unknown"}": ${validation.errors.join(", ")}`);
  }
  return deepFreeze(nextRule);
}

const meters = (value, measure) => Object.freeze({ value, unit: "m", measure });

const CAST_TRIGGER = Object.freeze({ type: "cast" });
const COMMON_TARGETING = Object.freeze({
  filter: "all",
  includeCaster: false,
  confirmTargets: true,
});
const CASTER_INCLUDED_TARGETING = Object.freeze({
  ...COMMON_TARGETING,
  includeCaster: true,
});
// "The creatures you choose in the area": the GM keeps or removes each one; the caster's side first (2014 texts).
const FRIENDLY_SUBSET_TARGETING = Object.freeze({
  ...CASTER_INCLUDED_TARGETING,
  selectionMode: "area-subset",
  preselect: "friendly",
});
const PLACEMENT_ONLY_TARGETING_BY_SPELL = Object.freeze({
  // The creatures the caster designates: everyone in the area first; the caster in the list, ticked by hand.
  "hallow": Object.freeze({
    ...CASTER_INCLUDED_TARGETING,
    selectionMode: "area-subset",
    preselect: "others",
  }),
  "holy-aura": FRIENDLY_SUBSET_TARGETING,
  // Up to six creatures of the caster's choice in the sphere, the caster too.
  "mass-cure-wounds": FRIENDLY_SUBSET_TARGETING,
});
const SELF_CAST_AURA_TARGETING = Object.freeze({
  ...COMMON_TARGETING,
  confirmTargets: false,
});
const SELF_CAST_AURA_TARGETING_BY_SPELL = Object.freeze({
  "antilife-shell": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    includeCaster: true,
  }),
  // "A sphere surrounds the caster": nobody to choose, and the magic of the caster stops inside it too.
  "antimagic-field": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    includeCaster: true,
  }),
  // Nonhostile to the caster, including neutrals. Purity's caster keeps the pill of the cast.
  "phb2014-aura-di-purezza": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    filter: "non-hostile",
    relativeToCaster: true,
  }),
  "phb2014-aura-di-vita": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    filter: "non-hostile",
    relativeToCaster: true,
    includeCaster: true,
  }),
  "legacy-crusaders-mantle": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    filter: "non-hostile",
    relativeToCaster: true,
    includeCaster: true,
  }),
  "phb2014-aura-di-vitalita": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    includeCaster: true,
  }),
  // "Each friendly creature in the area": the enemies stay out of it. The caster keeps the pill of the cast.
  "phb2014-cerchio-di-potere": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    filter: "friendly",
  }),
  // "Each creature you choose within 30 feet of you (including you)": the caster's side, read from the attitudes.
  "pass-without-trace": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    filter: "friendly",
    includeCaster: true,
  }),
  // Xanathar's Guide: the wind deafens the caster as well as the others; nobody to choose, it takes everyone in it.
  "xanathar-vento-di-interdizione": Object.freeze({
    ...SELF_CAST_AURA_TARGETING,
    includeCaster: true,
  }),
});
const NO_CONFIRM_TARGETING = Object.freeze({
  ...COMMON_TARGETING,
  confirmTargets: false,
});
const NO_CONFIRM_AREA_SAVE_TARGETING = Object.freeze({
  ...CASTER_INCLUDED_TARGETING,
  confirmTargets: false,
});
const NO_CONFIRM_AREA_SAVE_SPELL_IDS = new Set([
  "wall-of-fire",
]);
const SELF_CAST_AURA_SPELL_IDS = new Set([
  "antilife-shell",
  "antimagic-field",
  "pass-without-trace",
  "phb2014-aura-di-purezza",
  "phb2014-aura-di-vita",
  "legacy-crusaders-mantle",
  "phb2014-aura-di-vitalita",
  "phb2014-cerchio-di-potere",
  // The plants around the caster: no creature to choose.
  "speak-with-plants",
  "xanathar-vento-di-interdizione",
]);
const CASTER_EXCLUDED_AREA_SAVE_SPELL_IDS = new Set([
  // Thunder Step: the thunder is where the caster was, and the caster has gone.
  "xanathar-passo-del-tuono",
  "phb2014-braccia-di-hadar",
  "phb2014-onda-distruttiva",
  "xanathar-parola-radiosa",
  "xanathar-rombo-di-tuono",
  "xanathar-scossa-tellurica",
  "tasha-turbine-di-spade",
]);
// Saves on the creatures the caster chooses in the area, the others first.
const AREA_SUBSET_SAVE_SPELL_IDS = new Set([
  "phb2014-onda-distruttiva",
  "slow",
  "divine-word",
  "xanathar-parola-radiosa",
]);
const AREA_SUBSET_TARGETING = Object.freeze({
  filter: "all",
  includeCaster: true,
  confirmTargets: true,
  selectionMode: "area-subset",
  preselect: "hostile",
});
const CASTER_EXCLUDED_AREA_SUBSET_TARGETING = Object.freeze({
  ...AREA_SUBSET_TARGETING,
  includeCaster: false,
});
const areaSaveTargeting = (spellId) => {
  if (isTeleportSpell(spellId)) return NO_CONFIRM_TARGETING;
  if (SELF_CAST_AURA_SPELL_IDS.has(spellId)) {
    return SELF_CAST_AURA_TARGETING_BY_SPELL[spellId] || SELF_CAST_AURA_TARGETING;
  }
  if (NO_CONFIRM_AREA_SAVE_SPELL_IDS.has(spellId)) return NO_CONFIRM_AREA_SAVE_TARGETING;
  if (AREA_SUBSET_SAVE_SPELL_IDS.has(spellId)) {
    return CASTER_EXCLUDED_AREA_SAVE_SPELL_IDS.has(spellId)
      ? CASTER_EXCLUDED_AREA_SUBSET_TARGETING
      : AREA_SUBSET_TARGETING;
  }
  return PLACEMENT_ONLY_TARGETING_BY_SPELL[spellId]
    || (AREA_SAVE_SPELL_ID_SET.has(spellId)
      && !CASTER_EXCLUDED_AREA_SAVE_SPELL_IDS.has(spellId)
      ? CASTER_INCLUDED_TARGETING
      : COMMON_TARGETING);
};
const PREVIEW_LIFECYCLE = Object.freeze({
  persistence: "preview",
  endsWithSpell: false,
});
const SPELL_LIFECYCLE = Object.freeze({
  persistence: "spell",
  endsWithSpell: true,
});
const ON_CONFIRM = Object.freeze({ mode: "on-confirm" });
const difficultTerrainEffect = (id, label, detail, costMultiplier = 2) => ({
  id,
  kind: "debuff",
  label,
  detail,
  mechanics: {
    movement: {
      costMultiplier,
      category: "difficult-terrain",
      label,
    },
  },
});
const conditionMembershipEffect = (id, condition, detail, mechanics = null) => ({
  id,
  condition,
  label: condition,
  detail,
  ...(mechanics ? { mechanics } : {}),
});
const ZONE_INITIAL_SAVE_SPELL_IDS = new Set([
  "symbol",
  "antipathy-sympathy",
  "earthquake",
  "entangle",
  "grease",
  "ice-storm",
  "incendiary-cloud",
  "insect-plague",
  "reverse-gravity",
  "storm-of-vengeance",
  "wall-of-fire",
  "wall-of-ice",
  "wall-of-thorns",
  "wind-wall",
  "xanathar-alba",
  "xanathar-creare-falo",
  "xanathar-muro-di-luce",
  "xanathar-sfera-acquea",
  "xanathar-sfera-della-tempesta",
  "xanathar-trasmutare-roccia",
  "xanathar-turbine",
  "xanathar-scossa-tellurica",
  "xanathar-pirotecnica",
  "phb2014-tsunami",
  // CAP-STRUCTURE, lotto S3: who is under a pillar saves on Dexterity, at the cast only.
  "xanathar-ossa-della-terra",
]);
// Symbol: each effect of the glyph, its save and the condition that spares a new one.
const SYMBOL_ZONE_EFFECTS = Object.freeze([
  { choice: "death", label: "Morte", ability: "con", abilityLabel: "Costituzione", failureEffect: "10d10 necrotici, metà se superato.", damage: { dice: "10d10", type: "necrotici", onSave: "half" } },
  { choice: "discord", label: "Discordia", ability: "con", abilityLabel: "Costituzione", failureEffect: "Svantaggio ad attacchi e prove per 1 minuto.", skip: "Discordia: svantaggio ad attacchi e prove" },
  { choice: "despair", label: "Disperazione", ability: "cha", abilityLabel: "Carisma", failureEffect: "Non può attaccare né bersagliare con effetti dannosi per 1 minuto.", skip: "Disperazione: non può attaccare" },
  { choice: "fear", label: "Paura", ability: "wis", abilityLabel: "Saggezza", failureEffect: "Spaventato per 1 minuto.", skip: "Spaventato" },
  { choice: "insanity", label: "Follia", ability: "int", abilityLabel: "Intelligenza", failureEffect: "Azioni incontrollate per 1 minuto.", skip: "Follia: azioni incontrollate" },
  { choice: "pain", label: "Dolore", ability: "con", abilityLabel: "Costituzione", failureEffect: "Incapacitato per 1 minuto.", skip: "Incapacitato" },
  { choice: "sleep", label: "Sonno", ability: "wis", abilityLabel: "Saggezza", failureEffect: "Privo di sensi per 10 minuti.", skip: "Privo di sensi" },
  { choice: "stunning", label: "Stordimento", ability: "wis", abilityLabel: "Saggezza", failureEffect: "Stordito per 1 minuto.", skip: "Stordito" },
]);

const CATALOG_ZONE_TRIGGERS = Object.freeze({
  "symbol": SYMBOL_ZONE_EFFECTS.flatMap(({ choice, label, ability, abilityLabel, failureEffect, damage, skip }) => [
    ["on-entry", "enter", `${label}: TS ${abilityLabel} entrando nella sfera`],
    ["on-turn-end", "turn-end", `${label}: TS ${abilityLabel} a fine turno nella sfera`],
  ].map(([when, event, triggerLabel]) => ({
    id: `symbol-${choice}-save-${when}`,
    group: `symbol-${choice}-save-${when}`,
    label: triggerLabel,
    event,
    frequency: "once-per-turn",
    resolution: "manual-save",
    ability,
    ...(event === "enter" ? { requiresOwnTurn: false, triggerOnAreaMove: false } : {}),
    requiresRuleChoices: [choice],
    ...(skip ? { skipConditions: [skip] } : {}),
    ...(damage ? { damage: { ...damage } } : {}),
    failureEffect,
  }))),
  // Lotto L3 (2014 texts). Forbiddance: the chosen types take the damage chosen at cast, no save; the GM skips
  // the others.
  "forbiddance": [
    {
      id: "forbiddance-radiant-on-enter",
      group: "forbiddance-damage",
      label: "Proibizione: 5d10 radiosi ai tipi scelti che entrano nell'area.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      ruleChoice: "radiant",
      requiresRuleChoices: ["radiant"],
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "5d10",
        type: "radiosi",
        onSave: "none",
      },
    },
    {
      id: "forbiddance-radiant-on-turn-start",
      group: "forbiddance-damage",
      label: "Proibizione: 5d10 radiosi ai tipi scelti che iniziano il turno nell'area.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      ruleChoice: "radiant",
      requiresRuleChoices: ["radiant"],
      damage: {
        dice: "5d10",
        type: "radiosi",
        onSave: "none",
      },
    },
    {
      id: "forbiddance-necrotic-on-enter",
      group: "forbiddance-damage",
      label: "Proibizione: 5d10 necrotici ai tipi scelti che entrano nell'area.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      ruleChoice: "necrotic",
      requiresRuleChoices: ["necrotic"],
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "5d10",
        type: "necrotici",
        onSave: "none",
      },
    },
    {
      id: "forbiddance-necrotic-on-turn-start",
      group: "forbiddance-damage",
      label: "Proibizione: 5d10 necrotici ai tipi scelti che iniziano il turno nell'area.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      ruleChoice: "necrotic",
      requiresRuleChoices: ["necrotic"],
      damage: {
        dice: "5d10",
        type: "necrotici",
        onSave: "none",
      },
    },
  ],
  // Antipathy/Sympathy: a creature of the chosen kind that comes within reach saves on Wisdom.
  "antipathy-sympathy": [
    {
      id: "antipathy-sympathy-antipathy-on-entry",
      group: "antipathy-sympathy-entry",
      label: "Antipatia: TS Saggezza per la creatura del tipo scelto che si avvicina",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "wis",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      ruleChoice: "antipathy",
      requiresRuleChoices: ["antipathy"],
      skipLinkedConditions: ["Spaventato"],
      failureEffect: "Spaventato.",
    },
    {
      id: "antipathy-sympathy-sympathy-on-entry",
      group: "antipathy-sympathy-entry",
      label: "Simpatia: TS Saggezza per la creatura del tipo scelto che si avvicina",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "wis",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      ruleChoice: "sympathy",
      requiresRuleChoices: ["sympathy"],
      skipLinkedConditions: ["Simpatia: attratto dalla destinazione"],
      failureEffect: "Simpatia: attratto dalla destinazione.",
    },
  ],
  // Hallow: entering or starting the turn there, a creature may save on Charisma to ignore the extra effect.
  "hallow": [
    {
      id: "hallow-extra-effect-on-entry",
      group: "hallow-extra-effect",
      label: "Santificare: TS Carisma per ignorare l'effetto aggiuntivo finché non esce.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "hallow-extra-effect-on-turn-start",
      group: "hallow-extra-effect",
      label: "Santificare: TS Carisma per ignorare l'effetto aggiuntivo finché non esce.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "informational",
    },
  ],
  "xanathar-turbine": [
    {
      id: "xanathar-turbine-entry-save",
      group: "xanathar-turbine-entry",
      label: "Entrando o attraversando il Turbine: TS Destrezza",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "dex",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      requiresCrossing: true,
      persistsAfterExit: true,
      skipLinkedConditions: ["Trattenuto"],
      failureEffect: "TS Des fallito: 10d6 contundenti; se Grande o inferiore, TS Forza e Trattenuto nel Turbine se fallisce.",
      damage: {
        dice: "10d6",
        type: "contundenti",
        onSave: "half",
      },
      resolutionData: { turbine: true },
    },
    {
      id: "xanathar-turbine-area-move-save",
      group: "xanathar-turbine-entry",
      label: "Il Turbine entra o attraversa lo spazio: TS Destrezza",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "dex",
      requiresOwnTurn: false,
      triggerOnAreaMove: true,
      requiresAreaMove: true,
      requiresCrossing: true,
      persistsAfterExit: true,
      skipLinkedConditions: ["Trattenuto"],
      failureEffect: "TS Des fallito: 10d6 contundenti; se Grande o inferiore, TS Forza e Trattenuto nel Turbine se fallisce.",
      damage: {
        dice: "10d6",
        type: "contundenti",
        onSave: "half",
      },
      resolutionData: { turbine: true },
    },
  ],
  "phb2014-aura-di-vita": [
    {
      id: "aura-of-life-heal-on-turn-start",
      group: "aura-of-life-heal",
      label: "A inizio turno: +1 PF se vivente, a 0 PF e non ostile",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-heal",
      targetMode: "actor",
      requiresConcentration: true,
      healing: { dice: "1", baseSlot: 0, additionalPerSlotAbove: 0 },
      resolutionData: {
        requiresLiving: true,
        requiresHpZero: true,
        requiresNonHostile: true,
        healing: { dice: "1", baseSlot: 0, additionalPerSlotAbove: 0 },
      },
    },
  ],
  "control-water": [
    {
      id: "control-water-whirlpool-save-on-entry",
      group: "control-water-whirlpool-save",
      label: "Se entra nel vortice (raggio 7,5 m): TS Forza",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "2d8 contundenti e resta intrappolato; metà danni e non resta intrappolato se supera.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      persistsAfterExit: true,
      requiresChildZone: true,
      requiresRuleChoices: ["whirlpool"],
      ruleChoice: "whirlpool",
      damage: {
        dice: "2d8",
        type: "contundenti",
        onSave: "half",
      },
    },
    {
      id: "control-water-whirlpool-save-on-turn-start",
      group: "control-water-whirlpool-save",
      label: "Se inizia il turno nel vortice (raggio 7,5 m): TS Forza",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "2d8 contundenti e resta intrappolato; metà danni e non resta intrappolato se supera.",
      requiresRuleChoices: ["whirlpool"],
      requiresChildZone: true,
      ruleChoice: "whirlpool",
      damage: {
        dice: "2d8",
        type: "contundenti",
        onSave: "half",
      },
    },
    {
      id: "control-water-flood-wave-on-source-turn-start",
      group: "control-water-flood-wave",
      label: "Inondazione: ripeti l'onda all'inizio del turno del caster",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
      ruleChoice: "flood",
      requiresRuleChoices: ["flood"],
    },
  ],
  "earthquake": [
    {
      id: "earthquake-concentration-save-on-cast",
      group: "earthquake-concentration-save-on-cast",
      label: "TS Costituzione: se fallisce, perde la concentrazione.",
      event: "cast",
      frequency: "once",
      resolution: "informational",
      requiresConcentration: true,
    },
    {
      id: "earthquake-structure-damage-on-cast",
      group: "earthquake-structure-damage-on-cast",
      label: "Strutture: 50 danni contundenti al lancio; se crollano, TS Des (5d6, Prono e sepolto se fallisce).",
      event: "cast",
      frequency: "once",
      resolution: "informational",
      targetMode: "caster",
    },
    {
      id: "earthquake-fissures-on-source-turn-start",
      group: "earthquake-fissures-on-source-turn-start",
      label: "Genera 1d6 fessure; TS Destrezza per chi occupa uno spazio scelto, o cade nella fessura.",
      event: "turn-start",
      frequency: "once",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
      resolutionData: { actionId: "earthquake-fissures" },
    },
    {
      id: "earthquake-structure-damage-on-source-turn-start",
      group: "earthquake-structure-damage-on-source-turn-start",
      label: "Strutture: 50 danni contundenti; se crollano, TS Des (5d6, Prono e sepolto se fallisce).",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
    },
    {
      id: "earthquake-ground-save-on-source-turn-end",
      group: "earthquake-ground-save-on-source-turn-end",
      label: "TS Destrezza a fine turno del caster per le creature a terra",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Cade Prono.",
      requiresSourceTurn: true,
      targetMode: "members",
      skipConditions: ["Prono"],
    },
  ],
  "xanathar-collera-della-natura": [
    {
      id: "wrath-of-nature-trees-on-source-turn-start",
      group: "wrath-of-nature-trees-on-source-turn-start",
      label: "Alberi: verifica i nemici entro 3 m; TS Destrezza, 4d6 taglienti se falliscono.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
    },
    {
      id: "wrath-of-nature-vines-on-source-turn-end",
      group: "wrath-of-nature-vines-on-source-turn-end",
      label: "Liane: scegli una creatura a terra nella zona; TS Forza, Trattenuto se fallisce.",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
    },
  ],
  "guardian-of-faith": [
    {
      id: "guardian-of-faith-save-on-entry",
      group: "guardian-of-faith-approach",
      label: "TS Destrezza entrando entro 3 m dal Guardiano della Fede",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "20 danni radiosi, 10 se superato. Il guardiano svanisce dopo avere inflitto 60 danni totali.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "20",
        type: "radiosi",
        onSave: "half",
      },
    },
    {
      id: "guardian-of-faith-save-on-move-within",
      group: "guardian-of-faith-approach",
      label: "TS Destrezza muovendosi entro 3 m dal Guardiano della Fede",
      event: "move",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "20 danni radiosi, 10 se superato. Il guardiano svanisce dopo avere inflitto 60 danni totali.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "20",
        type: "radiosi",
        onSave: "half",
      },
    },
  ],
  "gust-of-wind": [{
    id: "gust-of-wind-save-on-turn-start",
    group: "gust-of-wind-save-on-turn-start",
    label: "TS Forza a inizio turno nella Folata di Vento",
    event: "turn-start",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "Spinta di 4,5 m lontano dal caster, nella direzione della linea.",
  }],
  "spike-growth": [
    {
      id: "spike-growth-damage-on-entry",
      group: "spike-growth-movement-damage",
      label: "Conta 2d4 danni perforanti per ogni 1,5 m percorsi nella Crescita di Spine.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "spike-growth-damage-on-move",
      group: "spike-growth-movement-damage",
      label: "Conta 2d4 danni perforanti per ogni 1,5 m percorsi nella Crescita di Spine.",
      event: "move",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "spike-growth-damage-on-leave",
      group: "spike-growth-movement-damage",
      label: "Conta 2d4 danni perforanti per ogni 1,5 m percorsi nella Crescita di Spine.",
      event: "leave",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
  ],
  "black-tentacles": [
    {
      id: "black-tentacles-save-on-entry",
      group: "black-tentacles-save",
      label: "TS Destrezza entrando nei Tentacoli Neri",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "3d6 danni contundenti ed è Trattenuto. Può usare un'azione per effettuare una prova di Forza o Destrezza contro la CD dell'incantesimo e liberarsi.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "black-tentacles-save-on-turn-start",
      group: "black-tentacles-save",
      label: "TS Destrezza a inizio turno nei Tentacoli Neri",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "3d6 danni contundenti ed è Trattenuto. Può usare un'azione per effettuare una prova di Forza o Destrezza contro la CD dell'incantesimo e liberarsi.",
      skipConditions: ["Trattenuto"],
    },
    {
      id: "black-tentacles-restrained-damage-on-turn-start",
      group: "black-tentacles-restrained-damage",
      label: "3d6 danni contundenti automatici a inizio turno perché è già Trattenuto dai Tentacoli Neri. Può usare un'azione per effettuare una prova di Forza o Destrezza contro la CD dell'incantesimo e liberarsi.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      requireConditions: ["Trattenuto"],
      damage: {
        dice: "3d6",
        type: "contundenti",
        onSave: "none",
      },
    },
  ],
  "xanathar-trasmutare-roccia": [
    {
      id: "transmute-rock-mud-save-on-entry",
      group: "transmute-rock-mud-save-on-entry",
      label: "TS Forza entrando nel fango",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "str",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      requiresRuleChoices: ["rock-to-mud"],
      skipConditions: ["Trattenuto"],
      failureEffect: "Trattenuto.",
    },
    {
      id: "transmute-rock-mud-save-on-turn-end",
      group: "transmute-rock-mud-save-on-turn-end",
      label: "TS Forza a fine turno nel fango",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      ability: "str",
      requiresRuleChoices: ["rock-to-mud"],
      skipConditions: ["Trattenuto"],
      failureEffect: "Trattenuto.",
    },
  ],
  "grease": [
    {
      id: "grease-save-on-entry",
      group: "grease-save-on-entry",
      label: "TS Destrezza entrando nell'Unto",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Cade Prono.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      skipConditions: ["Prono"],
    },
    {
      id: "grease-save-on-turn-end",
      group: "grease-save-on-turn-end",
      label: "TS Destrezza a fine turno nell'Unto",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Cade Prono.",
      skipConditions: ["Prono"],
    },
  ],
  "sleet-storm": [
    {
      id: "sleet-storm-save-on-entry",
      group: "sleet-storm-prone-save",
      label: "TS Destrezza entrando nella Tempesta di Nevischio",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Cade Prono.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "sleet-storm-save-on-turn-start",
      group: "sleet-storm-prone-save",
      label: "TS Destrezza a inizio turno nella Tempesta di Nevischio",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Cade Prono.",
    },
    {
      id: "sleet-storm-concentration-save-on-cast",
      group: "sleet-storm-concentration-save",
      label: "TS Costituzione per mantenere la concentrazione; se fallisce, la perde.",
      event: "cast",
      frequency: "once-per-turn",
      resolution: "manual-save",
      requiresConcentration: true,
    },
    {
      id: "sleet-storm-concentration-save-on-entry",
      group: "sleet-storm-concentration-save",
      label: "TS Costituzione per mantenere la concentrazione; se fallisce, la perde.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      requiresConcentration: true,
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "sleet-storm-concentration-save-on-turn-start",
      group: "sleet-storm-concentration-save",
      label: "TS Costituzione per mantenere la concentrazione; se fallisce, la perde.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      requiresConcentration: true,
    },
  ],
  "stinking-cloud": [{
    id: "stinking-cloud-save-on-turn-start",
    group: "stinking-cloud-save-on-turn-start",
    label: "TS Costituzione a inizio turno nella Nube Maleodorante",
    event: "turn-start",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "Usa l'azione del turno per vomitare. Le creature che non respirano o sono immuni al veleno superano automaticamente.",
  }],
  "phb2014-nube-di-pugnali": [
    {
      id: "cloud-of-daggers-damage-on-entry",
      group: "cloud-of-daggers-damage",
      label: "Danni taglienti automatici entrando nella Nube di Pugnali.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "4d4",
        type: "taglienti",
        onSave: "none",
        baseSlot: 2,
        additionalPerSlotAbove: 2,
      },
    },
    {
      id: "cloud-of-daggers-damage-on-turn-start",
      group: "cloud-of-daggers-damage",
      label: "Danni taglienti automatici a inizio turno nella Nube di Pugnali.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      damage: {
        dice: "4d4",
        type: "taglienti",
        onSave: "none",
        baseSlot: 2,
        additionalPerSlotAbove: 2,
      },
    },
  ],
  // 2014: who enters for the first time on a turn or starts its turn there saves. Who fails cannot lie while it stays:
  // it is not asked again, and the label goes when it leaves (the same link as the Web's Restrained).
  "zone-of-truth": [
    {
      id: "zone-of-truth-save-on-entry",
      group: "zone-of-truth-save",
      label: "TS Carisma entrando nella Zona di Verità",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Non può mentire deliberatamente mentre rimane nella zona.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      skipLinkedConditions: ["Zona di Verità: non può mentire"],
      removeLinkedConditionOnLeave: true,
    },
    {
      id: "zone-of-truth-save-on-turn-start",
      group: "zone-of-truth-save",
      label: "TS Carisma a inizio turno nella Zona di Verità",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Non può mentire deliberatamente mentre rimane nella zona.",
      skipLinkedConditions: ["Zona di Verità: non può mentire"],
      removeLinkedConditionOnLeave: true,
    },
  ],
  "blade-barrier": [
    {
      id: "blade-barrier-save-on-entry",
      group: "blade-barrier-save-on-entry",
      label: "TS Destrezza entrando nella Barriera di Lame",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "6d10 danni taglienti (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "6d10",
        type: "taglienti",
        onSave: "half",
      },
    },
    {
      id: "blade-barrier-save-on-turn-start",
      group: "blade-barrier-save-on-turn-start",
      label: "TS Destrezza a inizio turno nella Barriera di Lame",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "6d10 danni taglienti (metà se superato).",
      damage: {
        dice: "6d10",
        type: "taglienti",
        onSave: "half",
      },
    },
  ],
  "cloudkill": [
    {
      // 2014: the fog moves 3 m away from the caster at the start of each of the caster's turns: the GM drags the zone.
      id: "cloudkill-drift-on-source-turn-start",
      group: "cloudkill-drift",
      label: "Nube mortale: sposta la nube di 3 m lontano dal caster",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "informational",
      requiresSourceTurn: true,
      targetMode: "caster",
    },
    {
      id: "cloudkill-save-on-entry",
      group: "cloudkill-save-on-entry",
      label: "TS Costituzione entrando nella Nube Mortale",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "5d8 danni da veleno, +1d8 per slot sopra il 5° (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "5d8",
        type: "veleno",
        onSave: "half",
        baseSlot: 5,
        additionalPerSlotAbove: 1,
      },
    },
    {
      id: "cloudkill-save-on-turn-start",
      group: "cloudkill-save-on-turn-start",
      label: "TS Costituzione a inizio turno nella Nube Mortale",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "5d8 danni da veleno, +1d8 per slot sopra il 5° (metà se superato).",
      damage: {
        dice: "5d8",
        type: "veleno",
        onSave: "half",
        baseSlot: 5,
        additionalPerSlotAbove: 1,
      },
    },
  ],
  "flaming-sphere": [{
    id: "flaming-sphere-save-on-turn-end",
    group: "flaming-sphere-save-on-turn-end",
    label: "TS Destrezza a fine turno vicino alla Sfera Infuocata",
    event: "turn-end",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "2d6 danni da fuoco, +1d6 per slot sopra il 2° (metà se superato).",
    damage: {
      dice: "2d6",
      type: "fuoco",
      onSave: "half",
      baseSlot: 2,
      additionalPerSlotAbove: 1,
    },
  }, {
    id: "flaming-sphere-save-on-contact",
    group: "flaming-sphere-save-on-contact",
    label: "TS Destrezza per contatto con la Sfera Infuocata",
    event: "enter",
    frequency: "once-per-turn",
    resolution: "manual-save",
    targetMode: "direct-members",
    requiresAreaMove: true,
    triggerOnAreaMove: true,
    persistsAfterExit: true,
    failureEffect: "2d6 danni da fuoco, +1d6 per slot sopra il 2° (metà se superato).",
    damage: {
      dice: "2d6",
      type: "fuoco",
      onSave: "half",
      baseSlot: 2,
      additionalPerSlotAbove: 1,
    },
  }],
  "incendiary-cloud": [
    {
      id: "incendiary-cloud-save-on-entry",
      group: "incendiary-cloud-save-on-entry",
      label: "TS Destrezza entrando nella Nube Incendiaria",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "10d8 danni da fuoco (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "10d8",
        type: "fuoco",
        onSave: "half",
      },
    },
    {
      id: "incendiary-cloud-save-on-turn-end",
      group: "incendiary-cloud-save-on-turn-end",
      label: "TS Destrezza a fine turno nella Nube Incendiaria",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "10d8 danni da fuoco (metà se superato).",
      damage: {
        dice: "10d8",
        type: "fuoco",
        onSave: "half",
      },
    },
  ],
  "insect-plague": [
    {
      id: "insect-plague-save-on-entry",
      group: "insect-plague-save-on-entry",
      label: "TS Costituzione entrando nella Piaga degli Insetti",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "4d10 danni perforanti, +1d10 per slot sopra il 5° (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "4d10",
        type: "perforanti",
        onSave: "half",
        baseSlot: 5,
        additionalPerSlotAbove: 1,
      },
    },
    {
      id: "insect-plague-save-on-turn-end",
      group: "insect-plague-save-on-turn-end",
      label: "TS Costituzione a fine turno nella Piaga degli Insetti",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "4d10 danni perforanti, +1d10 per slot sopra il 5° (metà se superato).",
      damage: {
        dice: "4d10",
        type: "perforanti",
        onSave: "half",
        baseSlot: 5,
        additionalPerSlotAbove: 1,
      },
    },
  ],
  "wall-of-fire": [
    {
      id: "wall-of-fire-damage-on-entry",
      group: "wall-of-fire-damage-on-entry",
      label: "5d8 danni da fuoco automatici attraversando il Muro di Fuoco.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      requiresCrossing: true,
      persistsAfterExit: true,
      targetArea: "body",
      damage: {
        dice: "5d8",
        type: "fuoco",
        onSave: "none",
        baseSlot: 4,
        additionalPerSlotAbove: 1,
      },
    },
    {
      id: "wall-of-fire-damage-on-turn-end",
      group: "wall-of-fire-damage-on-turn-end",
      label: "5d8 danni da fuoco automatici se nel muro o entro 3 m dal lato caldo.",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-effect",
      targetArea: "body-or-hot-band",
      damage: {
        dice: "5d8",
        type: "fuoco",
        onSave: "none",
        baseSlot: 4,
        additionalPerSlotAbove: 1,
      },
    },
  ],
  // The sheet of frigid air a destroyed panel leaves (CAP-STRUCTURE, D2 of 7/11/2026): the save of whoever moves through
  // it, the first time on a turn, as Wall of Fire's damage on crossing; the sheet is as thin as the wall.
  "wall-of-ice": [
    {
      id: "wall-of-ice-frigid-sheet-save-on-crossing",
      group: "wall-of-ice-frigid-sheet-save",
      label: "Se attraversa una sezione distrutta del Muro di Ghiaccio: TS Costituzione.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "5d6 danni da freddo, +1d6 per slot sopra il 6° (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      requiresCrossing: true,
      persistsAfterExit: true,
      targetArea: "body",
      damage: {
        dice: "5d6",
        type: "freddo",
        onSave: "half",
        baseSlot: 6,
        additionalPerSlotAbove: 1,
      },
    },
  ],
  "wall-of-thorns": [
    {
      id: "wall-of-thorns-save-on-entry",
      group: "wall-of-thorns-save-on-entry",
      label: "TS Destrezza entrando nel Muro di Spine",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "7d8 danni taglienti, +1d8 per slot sopra il 6° (metà se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "7d8",
        type: "taglienti",
        onSave: "half",
        baseSlot: 6,
        additionalPerSlotAbove: 1,
      },
    },
    {
      id: "wall-of-thorns-save-on-turn-end",
      group: "wall-of-thorns-save-on-turn-end",
      label: "TS Destrezza a fine turno nel Muro di Spine",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "7d8 danni taglienti, +1d8 per slot sopra il 6° (metà se superato).",
      damage: {
        dice: "7d8",
        type: "taglienti",
        onSave: "half",
        baseSlot: 6,
        additionalPerSlotAbove: 1,
      },
    },
  ],
  "xanathar-alba": [{
    id: "dawn-save-on-turn-end",
    group: "dawn-save",
    label: "TS Costituzione a fine turno in Alba",
    event: "turn-end",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "4d10 danni radiosi (metà se superato).",
  }],
  "xanathar-diavoletto-di-polvere": [{
    id: "dust-devil-save-on-turn-end",
    group: "dust-devil-save",
    label: "TS Forza a fine turno vicino al Diavoletto di Polvere",
    event: "turn-end",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "Danni contundenti e spinta di 3 m (metà danni e nessuna spinta se superato).",
    damage: {
      dice: "1d8",
      type: "contundenti",
      onSave: "half",
      additionalPerSlotAbove: 1,
      baseSlot: 2,
    },
  }],
  "xanathar-fulgore-nauseante": [
    {
      id: "sickening-radiance-save-on-entry",
      group: "sickening-radiance-save-on-entry",
      label: "TS Costituzione entrando nel Fulgore Nauseante",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "4d10 danni radiosi, +1 livello di Indebolimento e invisibilità inefficace (nessun danno se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "4d10",
        type: "radiosi",
        onSave: "none",
      },
    },
    {
      id: "sickening-radiance-save-on-turn-start",
      group: "sickening-radiance-save-on-turn-start",
      label: "TS Costituzione a inizio turno nel Fulgore Nauseante",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "4d10 danni radiosi, +1 livello di Indebolimento e invisibilità inefficace (nessun danno se superato).",
      damage: {
        dice: "4d10",
        type: "radiosi",
        onSave: "none",
      },
    },
  ],
  "xanathar-maelstrom": [{
    id: "maelstrom-save-on-turn-start",
    group: "maelstrom-save-on-turn-start",
    label: "TS Forza a inizio turno nel Maelstrom",
    event: "turn-start",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "6d6 danni contundenti e trascinamento di 3 m verso il centro (nessun danno se superato).",
    damage: {
      dice: "6d6",
      type: "contundenti",
      onSave: "none",
    },
  }],
  "xanathar-controllare-venti": [
    {
      id: "control-winds-downdraft-save-on-entry",
      group: "control-winds-downdraft-save",
      label: "TS Forza entrando in volo nella Corrente Discendente",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Se sta volando, cade Prono.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      ruleChoice: "downdraft",
      requiresRuleChoices: ["downdraft"],
      requireMovementModes: ["fly"],
    },
    {
      id: "control-winds-downdraft-save-on-turn-start",
      group: "control-winds-downdraft-save",
      label: "TS Forza a inizio turno in volo nella Corrente Discendente",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Se sta volando, cade Prono.",
      ruleChoice: "downdraft",
      requiresRuleChoices: ["downdraft"],
      requireMovementModes: ["fly"],
    },
  ],
  "xanathar-sfera-acquea": [{
    id: "watery-sphere-save-on-ram",
    group: "watery-sphere-save-on-ram",
    label: "TS Forza: la Sfera Acquea investe il bersaglio.",
    event: "enter",
    frequency: "always",
    resolution: "manual-save",
    failureEffect: "È Trattenuto, immerso nell'acqua e viene trasportato dalla sfera. Le creature Enormi o più grandi superano automaticamente.",
    requiresOwnTurn: false,
    triggerOnAreaMove: true,
    requiresAreaMove: true,
    persistsAfterExit: true,
  }],
  "xanathar-spirito-guaritore": [
    {
      id: "healing-spirit-heal-on-entry",
      group: "healing-spirit-heal",
      label: "Il caster può far recuperare 1d6 PF; +1d6 per slot sopra il 2°. Non funziona su Costrutti o Non Morti.",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-heal",
      healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
    },
    {
      id: "healing-spirit-heal-on-turn-start",
      group: "healing-spirit-heal",
      label: "Il caster può far recuperare 1d6 PF; +1d6 per slot sopra il 2°. Non funziona su Costrutti o Non Morti.",
      event: "turn-start",
      frequency: "once-per-turn",
      resolution: "manual-heal",
      healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
    },
  ],
  "xanathar-creare-falo": [
    {
      id: "create-bonfire-save-on-entry",
      group: "create-bonfire-save-on-entry",
      label: "TS Destrezza entrando nel Falò",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "1d8 danni da fuoco, fino a 4d8 in base al livello del caster (nessun danno se superato).",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "1d8",
        type: "fuoco",
        onSave: "none",
      },
    },
    {
      id: "create-bonfire-save-on-turn-end",
      group: "create-bonfire-save-on-turn-end",
      label: "TS Destrezza a fine turno nel Falò",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "1d8 danni da fuoco, fino a 4d8 in base al livello del caster (nessun danno se superato).",
      damage: {
        dice: "1d8",
        type: "fuoco",
        onSave: "none",
      },
    },
  ],
  "xanathar-oscurita-della-follia": [{
    id: "maddening-darkness-save-on-turn-start",
    group: "maddening-darkness-save",
    label: "TS Saggezza a inizio turno nell'Oscurità della Follia",
    event: "turn-start",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "8d8 danni psichici (metà se superato).",
  }],
  "xanathar-sfera-della-tempesta": [{
    id: "storm-sphere-save-on-turn-end",
    group: "storm-sphere-save",
    label: "TS Forza a fine turno nella Sfera della Tempesta",
    event: "turn-end",
    frequency: "once-per-turn",
    resolution: "manual-save",
    failureEffect: "2d6 danni contundenti (nessun danno se superato).",
  }],
  "xanathar-muro-di-luce": [{
    id: "wall-of-light-damage-on-turn-end",
    group: "wall-of-light-damage-on-turn-end",
    label: "4d8 danni radiosi automatici a fine turno nel Muro di Luce.",
    event: "turn-end",
    frequency: "once-per-turn",
    resolution: "manual-effect",
    damage: {
      dice: "4d8",
      type: "radiosi",
      onSave: "none",
      baseSlot: 5,
      additionalPerSlotAbove: 1,
    },
  }],
  "phb2014-cordone-di-frecce": [
    {
      id: "cordon-of-arrows-save-on-entry",
      group: "cordon-of-arrows-save-on-entry",
      label: "TS Destrezza entrando nel Cordone di Frecce",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Se non designato: 1d6 danni perforanti; la munizione si distrugge anche se il TS è superato.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      damage: {
        dice: "1d6",
        type: "perforanti",
        onSave: "none",
      },
    },
    {
      id: "cordon-of-arrows-save-on-turn-end",
      group: "cordon-of-arrows-save-on-turn-end",
      label: "TS Destrezza a fine turno nel Cordone di Frecce",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Se non designato: 1d6 danni perforanti; la munizione si distrugge anche se il TS è superato.",
      damage: {
        dice: "1d6",
        type: "perforanti",
        onSave: "none",
      },
    },
  ],
  "phb2014-fame-di-hadar": [
    {
      id: "hunger-of-hadar-damage-on-turn-start",
      group: "hunger-of-hadar-damage-on-turn-start",
      label: "Danni da freddo automatici a inizio turno nella Fame di Hadar.",
      event: "turn-start",
      frequency: "once-per-turn",
      // Damage with no save, like the Cloud of Daggers: the reminder asks the 2d6 and applies them.
      resolution: "manual-effect",
      damage: {
        dice: "2d6",
        type: "freddo",
        onSave: "none",
      },
    },
    {
      id: "hunger-of-hadar-save-on-turn-end",
      group: "hunger-of-hadar-save-on-turn-end",
      label: "TS Destrezza a fine turno nella Fame di Hadar",
      event: "turn-end",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "2d6 danni da acido (nessun danno se superato).",
      damage: {
        dice: "2d6",
        type: "acido",
        onSave: "none",
      },
    },
  ],
  // Xanathar's Guide: the trap springs when a creature moves onto the ground in the circle. A failed save applies the
  // spell's own rule (areaSaveSpellRules.js): Trattenuto, with its save at the end of each of the creature's turns.
  "xanathar-trabocchetto": [
    {
      id: "snare-save-on-entry",
      group: "snare-save-on-entry",
      label: "TS Destrezza entrando nel Trabocchetto",
      event: "enter",
      frequency: "once-per-turn",
      resolution: "manual-save",
      failureEffect: "Trattenuto. Se lo supera, la trappola è scattata a vuoto: termina l'incantesimo a mano.",
      requiresOwnTurn: false,
      triggerOnAreaMove: false,
      // A token dragged across the circle has moved onto it too, and may have left it by the time the GM answers.
      requiresCrossing: true,
      persistsAfterExit: true,
      skipLinkedConditions: ["Trattenuto"],
    },
  ],
});

// Only triggers with an explicit entry here become actionable reminders.  The
// catalog labels remain presentation text; they are never parsed to infer a
// saving throw or an effect.
const PRISMATIC_WALL_PROXIMITY_REMINDER = Object.freeze({
  ability: "con",
  failureCondition: {
    condition: "Accecato",
    options: {
      expiry: { mode: "rounds", remaining: 10 },
      manualRemoval: true,
      effectDetail: "Accecato per 1 minuto; il RAW locale non prevede un tiro salvezza ripetuto.",
    },
  },
});

const TRANSMUTE_ROCK_MUD_SAVE = Object.freeze({
  ability: "str",
  failureCondition: {
    condition: "Trattenuto",
    options: {
      manualRemoval: true,
      effectDetail: "Trattenuto dal fango: con un'azione può terminare l'effetto su sé stesso.",
    },
  },
});

const ZONE_OF_TRUTH_FAILURE = Object.freeze({
  condition: "Zona di Verità: non può mentire",
  options: Object.freeze({
    manualRemoval: true,
    effectKind: "debuff",
    effectDetail: "Non può pronunciare deliberatamente una menzogna mentre rimane nella zona.",
    summaryParts: Object.freeze([Object.freeze({ id: "zone-of-truth-no-lies", label: "No menzogne" })]),
  }),
});

const REMINDER_TRIGGER_RESOLUTION_DATA = Object.freeze({
  ...Object.fromEntries(SYMBOL_ZONE_EFFECTS.flatMap(({ choice, ability }) => ["on-entry", "on-turn-end"].map((when) => [
    `symbol-${choice}-save-${when}`,
    { ability, failureAutomation: "spell-save" },
  ]))),
  "transmute-rock-mud-save-on-entry": TRANSMUTE_ROCK_MUD_SAVE,
  "transmute-rock-mud-save-on-turn-end": TRANSMUTE_ROCK_MUD_SAVE,
  "antipathy-sympathy-antipathy-on-entry": {
    ability: "wis",
    failureCondition: {
      condition: "Spaventato",
      options: { manualRemoval: true, effectDetail: "Spaventato dall'oggetto o dall'area finché dura l'incantesimo; a fine turno lontano oltre 18 m o fuori vista, nuovo TS Saggezza per liberarsi." },
    },
  },
  "antipathy-sympathy-sympathy-on-entry": {
    ability: "wis",
    failureCondition: {
      condition: "Simpatia: attratto dalla destinazione",
      options: { manualRemoval: true, effectKind: "debuff", effectId: "sympathy-attraction", effectDetail: "Deve usare il movimento per raggiungere la destinazione e non può allontanarsene volontariamente; a fine turno lontano oltre 18 m o fuori vista, nuovo TS Saggezza per liberarsi." },
    },
  },
  "control-water-whirlpool-save-on-entry": {
    ability: "str",
    failureCondition: { condition: "Intrappolato nel vortice" },
  },
  "control-water-whirlpool-save-on-turn-start": {
    ability: "str",
    failureCondition: { condition: "Intrappolato nel vortice" },
  },
  "earthquake-ground-save-on-source-turn-end": {
    ability: "dex",
    failureCondition: { condition: "Prono", options: { parentEffectId: "" } },
  },
  "guardian-of-faith-save-on-entry": { ability: "dex" },
  "guardian-of-faith-save-on-move-within": { ability: "dex" },
  "black-tentacles-save-on-entry": {
    ability: "dex",
    failureCondition: { condition: "Trattenuto" },
    damage: { dice: "3d6", type: "contundenti", onSave: "none" },
  },
  "black-tentacles-save-on-turn-start": {
    ability: "dex",
    failureCondition: { condition: "Trattenuto" },
    damage: { dice: "3d6", type: "contundenti", onSave: "none" },
  },
  "grease-save-on-entry": {
    ability: "dex",
    failureCondition: { condition: "Prono", options: { parentEffectId: "" } },
  },
  "grease-save-on-turn-end": {
    ability: "dex",
    failureCondition: { condition: "Prono", options: { parentEffectId: "" } },
  },
  "zone-of-truth-save-on-entry": { ability: "cha", failureCondition: ZONE_OF_TRUTH_FAILURE },
  "zone-of-truth-save-on-turn-start": { ability: "cha", failureCondition: ZONE_OF_TRUTH_FAILURE },
  "sleet-storm-save-on-entry": {
    ability: "dex",
    failureCondition: {
      condition: "Prono",
      options: { parentEffectId: "" },
    },
  },
  "sleet-storm-save-on-turn-start": {
    ability: "dex",
    failureCondition: {
      condition: "Prono",
      options: { parentEffectId: "" },
    },
  },
  "sleet-storm-concentration-save-on-cast": { ability: "con" },
  "sleet-storm-concentration-save-on-entry": { ability: "con" },
  "sleet-storm-concentration-save-on-turn-start": { ability: "con" },
  "blade-barrier-save-on-entry": { ability: "dex" },
  "blade-barrier-save-on-turn-start": { ability: "dex" },
  "cloudkill-save-on-entry": { ability: "con" },
  "cloudkill-save-on-turn-start": { ability: "con" },
  "flaming-sphere-save-on-turn-end": { ability: "dex" },
  "flaming-sphere-save-on-contact": { ability: "dex" },
  "dust-devil-save-on-turn-end": {
    ability: "str",
    damage: {
      dice: "1d8",
      type: "contundenti",
      onSave: "half",
      additionalPerSlotAbove: 1,
      baseSlot: 2,
    },
  },
  "incendiary-cloud-save-on-entry": { ability: "dex" },
  "incendiary-cloud-save-on-turn-end": { ability: "dex" },
  "insect-plague-save-on-entry": { ability: "con" },
  "insect-plague-save-on-turn-end": { ability: "con" },
  "wall-of-ice-frigid-sheet-save-on-crossing": { ability: "con" },
  "wall-of-thorns-save-on-entry": { ability: "dex" },
  "wall-of-thorns-save-on-turn-end": { ability: "dex" },
  "dawn-save-on-turn-end": {
    ability: "con",
    damage: { dice: "4d10", type: "radiosi", onSave: "half" },
  },
  "sickening-radiance-save-on-entry": {
    ability: "con",
    failureAutomation: "spell-save",
  },
  "sickening-radiance-save-on-turn-start": {
    ability: "con",
    failureAutomation: "spell-save",
  },
  "maelstrom-save-on-turn-start": { ability: "str" },
  "control-winds-downdraft-save-on-entry": {
    ability: "str",
    failureCondition: { condition: "Prono" },
  },
  "control-winds-downdraft-save-on-turn-start": {
    ability: "str",
    failureCondition: { condition: "Prono" },
  },
  // CAP-CARRIAGE (decision C-D2): the cast's own Trattenuto, with its repeat save, its Prono at the end and its carriage.
  "watery-sphere-save-on-ram": {
    ability: "str",
    failureAutomation: "spell-save",
  },
  "create-bonfire-save-on-entry": { ability: "dex" },
  "create-bonfire-save-on-turn-end": { ability: "dex" },
  "maddening-darkness-save-on-turn-start": {
    ability: "wis",
    damage: { dice: "8d8", type: "psichici", onSave: "half" },
  },
  "storm-sphere-save-on-turn-end": {
    ability: "str",
    damage: {
      dice: "2d6",
      type: "contundenti",
      onSave: "none",
      baseSlot: 4,
      additionalPerSlotAbove: 1,
    },
  },
  "stinking-cloud-save-on-turn-start": { ability: "con", failureAutomation: "spell-save" },
  "gust-of-wind-save-on-turn-start": { ability: "str" },
  "cordon-of-arrows-save-on-entry": { ability: "dex" },
  "cordon-of-arrows-save-on-turn-end": { ability: "dex" },
  "hunger-of-hadar-save-on-turn-end": { ability: "dex" },
  "snare-save-on-entry": { ability: "dex", failureAutomation: "spell-save" },
  "web-save-on-entry": {
    ability: "dex",
    failureCondition: {
      condition: "Trattenuto",
      options: {
        manualRemoval: true,
        effectDetail: "Può usare un'azione per effettuare una prova di Forza contro la CD del tiro salvezza dell'incantesimo. Se ha successo, non è più Trattenuto.",
      },
    },
  },
  "web-save-on-turn-start": {
    ability: "dex",
    failureCondition: {
      condition: "Trattenuto",
      options: {
        manualRemoval: true,
        effectDetail: "Può usare un'azione per effettuare una prova di Forza contro la CD del tiro salvezza dell'incantesimo. Se ha successo, non è più Trattenuto.",
      },
    },
  },
  "moonbeam-save-on-entry": { ability: "con" },
  "moonbeam-save-on-turn-start": { ability: "con" },
  "healing-spirit-heal-on-entry": {
    healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
  },
  "healing-spirit-heal-on-turn-start": {
    healing: { dice: "1d6", additionalPerSlotAbove: 1, baseSlot: 2 },
  },
  "spirit-guardians-save-on-entry": { ability: "wis" },
  "spirit-guardians-save-on-turn-start": { ability: "wis" },
  "prismatic-wall-proximity-blindness-on-entry": PRISMATIC_WALL_PROXIMITY_REMINDER,
  "prismatic-wall-proximity-blindness": PRISMATIC_WALL_PROXIMITY_REMINDER,
});

function enrichReminderTriggers(triggers) {
  if (!Array.isArray(triggers)) return triggers;
  return triggers.map((trigger) => {
    const data = REMINDER_TRIGGER_RESOLUTION_DATA[trigger?.id];
    if (!data) return trigger;
    const resolutionData = {
      ...(trigger?.resolutionData && typeof trigger.resolutionData === "object"
        ? trigger.resolutionData
        : {}),
      ...(trigger?.damage ? { damage: trigger.damage } : {}),
      ...(trigger?.healing ? { healing: trigger.healing } : {}),
      ...data,
    };
    return {
      ...trigger,
      ...(data.ability ? { ability: data.ability } : {}),
      resolutionData,
    };
  });
}

function withReminderResolutionData(rule) {
  if (!rule || typeof rule !== "object") return rule;
  const zonePolicy = rule.zonePolicy && typeof rule.zonePolicy === "object"
    ? {
      ...rule.zonePolicy,
      triggers: enrichReminderTriggers(rule.zonePolicy.triggers),
    }
    : rule.zonePolicy;
  const triggerPolicy = rule.triggerPolicy && typeof rule.triggerPolicy === "object"
    ? {
      ...rule.triggerPolicy,
      triggers: enrichReminderTriggers(rule.triggerPolicy.triggers),
    }
    : rule.triggerPolicy;
  return {
    ...rule,
    ...(zonePolicy ? { zonePolicy } : {}),
    ...(triggerPolicy ? { triggerPolicy } : {}),
  };
}

// Variant memberships of catalog zones (lotto L3, 2014 texts): the effect of the variant chosen at cast.
const MAGIC_CIRCLE_TYPES = "celestiali, elementali, folletti, immondi o non morti scelti";
const HALLOW_WARD = Object.freeze({
  id: "hallow-ward",
  kind: "buff",
  label: "Santificato",
  detail: "Celestiali, elementali, folletti, immondi e non morti (salvo i tipi esclusi) non entrano nell'area e non possono affascinare, spaventare o possedere chi è dentro.",
  summaryParts: [
    { id: "hallow-ward-no-entry", label: "Tipi esclusi: non entrano" },
    { id: "hallow-ward-no-charm", label: "No charme/paura/possessione" },
  ],
});
const hallowExtra = (id, kind, label, detail) => [HALLOW_WARD, { id: `hallow-${id}`, kind, label, detail }];
const CATALOG_MEMBERSHIP_EFFECTS_BY_CHOICE = Object.freeze({
  "xanathar-trasmutare-roccia": {
    "rock-to-mud": [difficultTerrainEffect(
      "transmute-rock-mud",
      "Fango: terreno difficile (×4)",
      "Ogni 30 cm di movimento costano 1,2 m, anche strisciando.",
      4,
    )],
  },
  "xanathar-pirotecnica": {
    fireworks: [],
    smoke: [conditionMembershipEffect("pyrotechnics-smoke", "Accecato", "Il fumo rende l'area pesantemente oscurata per 1 minuto o finché un vento forte non lo disperde.")],
  },
  "magic-circle": {
    ward: [{
      id: "magic-circle-ward",
      kind: "buff",
      label: "Cerchio magico: protetto",
      detail: `I ${MAGIC_CIRCLE_TYPES} non entrano volontariamente nel cilindro (per teletrasporto serve un TS Carisma), hanno svantaggio agli attacchi contro chi è dentro e non possono affascinarlo, spaventarlo o possederlo.`,
      summaryParts: [
        { id: "magic-circle-no-entry", label: "Tipi scelti: non entrano" },
        { id: "magic-circle-attack-disadvantage", label: "Loro att. svant." },
        { id: "magic-circle-no-charm", label: "No charme/paura/possessione" },
      ],
    }],
    prison: [{
      id: "magic-circle-prison",
      kind: "debuff",
      label: "Cerchio magico: trattenuto",
      detail: `Invertito: i ${MAGIC_CIRCLE_TYPES} dentro il cilindro non possono uscirne volontariamente né attaccare chi è fuori; il resto delle creature non è toccato.`,
      summaryParts: [
        { id: "magic-circle-no-exit", label: "Tipi scelti: non escono" },
      ],
    }],
  },
  "hallow": {
    courage: hallowExtra("courage", "buff", "Coraggio", "Le creature scelte non possono essere spaventate nell'area."),
    darkness: [HALLOW_WARD, conditionMembershipEffect("hallow-darkness", "Accecato", "L'oscurità magica riempie l'area: la luce non la rischiara.")],
    daylight: hallowExtra("daylight", "buff", "Luce intensa", "Luce intensa riempie l'area; l'oscurità magica non la attenua."),
    "energy-protection": hallowExtra("energy-protection", "buff", "Res. al tipo scelto", "Le creature scelte hanno resistenza al tipo di danno scelto al lancio (al tavolo)."),
    "energy-vulnerability": hallowExtra("energy-vulnerability", "debuff", "Vuln. al tipo scelto", "Le creature scelte hanno vulnerabilità al tipo di danno scelto al lancio (al tavolo)."),
    "everlasting-rest": [HALLOW_WARD],
    "extradimensional-interference": hallowExtra("extradimensional-interference", "debuff", "No viaggi extradimensionali", "Le creature scelte non possono teletrasportarsi né viaggiare tra i piani dall'area."),
    fear: [HALLOW_WARD, conditionMembershipEffect("hallow-fear", "Spaventato", "Le creature scelte sono spaventate finché restano nell'area.")],
    silence: [HALLOW_WARD, conditionMembershipEffect("hallow-silence", "Assordato", "Nessun suono nasce né arriva nell'area.")],
    tongues: hallowExtra("tongues", "buff", "Linguaggi", "Le creature scelte comunicano con qualunque creatura che parli una lingua, anche senza conoscerla."),
  },
});

function catalogAreaRule(spec) {
  const zone = spec.kind === "zone";
  const aura = spec.kind === "aura";
  const persistent = zone || aura;
  const membershipEffects = {
    "antimagic-field": [{
      id: "antimagic-field-suppression",
      kind: "debuff",
      label: "Magia soppressa / Campo anti-magia",
      detail: "Gli effetti magici sono soppressi finché la creatura resta nel campo.",
    }],
    "black-tentacles": [
      difficultTerrainEffect(
        "black-tentacles-difficult-terrain",
        "Terreno difficile / Tentacoli Neri",
        "I tentacoli rendono l'area terreno difficile.",
      ),
    ],
    "blade-barrier": [
      difficultTerrainEffect(
        "blade-barrier-difficult-terrain",
        "Terreno difficile / Barriera di Lame",
        "Lo spazio occupato dal muro raddoppia il costo del movimento.",
      ),
    ],
    "cloudkill": [
      conditionMembershipEffect(
        "cloudkill-obscured",
        "Accecato",
        "La nube rende l'area pesantemente oscurata.",
      ),
    ],
    "darkness": [
      conditionMembershipEffect(
        "darkness-obscured",
        "Accecato",
        "L'oscurità magica rende la zona pesantemente oscurata.",
      ),
    ],
    "earthquake": [
      difficultTerrainEffect(
        "earthquake-difficult-terrain",
        "Terreno difficile / Terremoto",
        "Il terreno sconvolto raddoppia il costo del movimento.",
      ),
    ],
    "fog-cloud": [
      conditionMembershipEffect(
        "fog-cloud-obscured",
        "Accecato",
        "La nube rende la zona pesantemente oscurata.",
      ),
    ],
    "grease": [{
      ...difficultTerrainEffect(
        "grease-difficult-terrain",
        "Terreno difficile / Unto",
        "Il grasso rende l'area terreno difficile.",
      ),
      // Unto deve essere visibile nella card: la membership è una condizione
      // standard con meccanica di terreno difficile, non un debuff nascosto.
      condition: "Terreno difficile / Unto",
    }],
    "gust-of-wind": [{
      id: "gust-of-wind-headwind",
      kind: "debuff",
      label: "Movimento verso il caster ×2",
      detail: "Nell'area, ogni metro di movimento verso il caster costa due metri.",
      mechanics: {
        movement: {
          directional: {
            direction: "toward-source",
            costMultiplier: 2,
            label: "Folata di vento: movimento verso il caster ×2",
          },
          label: "Folata di vento: costo direzionale",
        },
      },
    }],
    "incendiary-cloud": [
      conditionMembershipEffect(
        "incendiary-cloud-obscured",
        "Accecato",
        "La nube incendiaria rende l'area pesantemente oscurata.",
      ),
    ],
    "insect-plague": [
      difficultTerrainEffect(
        "insect-plague-difficult-terrain",
        "Terreno difficile / Piaga degli Insetti",
        "Lo sciame raddoppia il costo del movimento.",
      ),
    ],
    "silence": [
      conditionMembershipEffect(
        "silence-zone",
        "Assordato",
        "Nessun suono nella zona. Immune ai danni da tuono; niente incantesimi con componente verbale.",
        { damageDefenses: { immunities: ["thunder"] } },
      ),
    ],
    "sleet-storm": [
      conditionMembershipEffect(
        "sleet-storm-obscured",
        "Accecato",
        "Nevischio e ghiaccio rendono l'area pesantemente oscurata.",
      ),
      difficultTerrainEffect(
        "sleet-storm-difficult-terrain",
        "Terreno difficile / Tempesta di Nevischio",
        "Il ghiaccio raddoppia il costo del movimento.",
      ),
    ],
    "spike-growth": [
      difficultTerrainEffect(
        "spike-growth-difficult-terrain",
        "Terreno difficile / Crescita di spine",
        "La vegetazione spinosa raddoppia il costo del movimento.",
      ),
    ],
    "stinking-cloud": [
      conditionMembershipEffect(
        "stinking-cloud-obscured",
        "Accecato",
        "La nube rende l'area pesantemente oscurata.",
      ),
    ],
    "wall-of-thorns": [
      difficultTerrainEffect(
        "wall-of-thorns-difficult-terrain",
        "Terreno difficile ×4 / Muro di Spine",
        "Ogni metro percorso nel muro costa quattro metri di movimento.",
        4,
      ),
    ],
    "xanathar-maelstrom": [
      difficultTerrainEffect(
        "maelstrom-difficult-terrain",
        "Terreno difficile / Maelstrom",
        "Le acque turbolente raddoppiano il costo del movimento.",
      ),
    ],
    "xanathar-sfera-della-tempesta": [
      difficultTerrainEffect(
        "storm-sphere-difficult-terrain",
        "Terreno difficile / Sfera della Tempesta",
        "L'aria turbinante raddoppia il costo del movimento.",
      ),
    ],
    "xanathar-muro-di-luce": [{
      id: "wall-of-light-membership",
      kind: "debuff",
      label: "Muro di Luce",
      detail: "La creatura si trova attualmente nell'area del Muro di Luce.",
    }],
    "xanathar-collera-della-natura": [
      difficultTerrainEffect(
        "wrath-of-nature-difficult-terrain",
        "Terreno difficile / Collera della Natura",
        "Erba e sottobosco ostacolano le creature ostili.",
      ),
    ],
    "xanathar-oscurita-della-follia": [
      conditionMembershipEffect(
        "maddening-darkness-obscured",
        "Accecato",
        "L'oscurità magica rende la zona pesantemente oscurata.",
      ),
    ],
    "phb2014-fame-di-hadar": [
      conditionMembershipEffect(
        "hunger-of-hadar-blinded",
        "Accecato",
        "Le creature completamente immerse nell'area sono accecate.",
      ),
      difficultTerrainEffect(
        "hunger-of-hadar-difficult-terrain",
        "Terreno difficile / Fame di Hadar",
        "L'area raddoppia il costo del movimento.",
      ),
    ],
    "xanathar-vento-di-interdizione": [
      conditionMembershipEffect(
        "warding-wind-deafened",
        "Assordato",
        "Il vento assorda l'incantatore e le altre creature nella sua area.",
      ),
      // Xanathar's Guide: the wind deafens the caster too, but it is difficult terrain only for the others.
      {
        ...difficultTerrainEffect(
          "warding-wind-difficult-terrain",
          "Terreno difficile / Vento di Interdizione",
          "Il vento raddoppia il costo del movimento per le altre creature.",
        ),
        targeting: Object.freeze({ filter: "all", includeCaster: false }),
      },
    ],
    "pass-without-trace": [{
      id: "pass-without-trace-aura",
      kind: "buff",
      label: "+10 Furtività",
      detail: "Aggiunge 10 alle prove di Destrezza (Furtività); non lascia tracce e non può essere seguito con mezzi non magici.",
      summaryParts: [
        { id: "pass-without-trace-stealth", label: "Furtività +10" },
      ],
      mechanics: {
        deriveLabel: true,
        abilityCheck: { bonus: 10, skill: "Furtività" },
      },
    }],
    "phb2014-aura-di-purezza": [{
      id: "aura-of-purity-zone",
      kind: "buff",
      label: "Res. veleno / vant. TS / no malattie",
      detail: "Resistenza ai veleni e vantaggio ai TS contro varie condizioni.",
      summaryParts: [
        { id: "damage-defense-resistance-poison", label: "Res. veleno" },
        { id: "aura-of-purity-disease-immunity", label: "Imm. malattie" },
        { id: "aura-of-purity-condition-save-advantage", label: "Vant. TS condizioni" },
      ],
      mechanics: { damageDefenses: { resistances: ["poison"] } },
    }],
    "legacy-crusaders-mantle": PHB2014_EFFECTS["legacy-crusaders-mantle"],
    "phb2014-aura-di-vita": [{
      id: "aura-of-life-zone",
      kind: "buff",
      label: "Res. necrotici / max PF / +1 PF a 0",
      detail: "Resistenza ai danni necrotici e protezione della vita nell'aura.",
      summaryParts: [
        { id: "damage-defense-resistance-necrotic", label: "Res. necrotici" },
        { id: "aura-of-life-hit-point-maximum", label: "Max PF protetto" },
        { id: "aura-of-life-heal-at-zero", label: "+1 PF a 0" },
      ],
      mechanics: {
        damageDefenses: { resistances: ["necrotic"] },
        hitPointMaximumProtected: true,
        healingAtTurnStart: {
          amount: 1,
          whenAtHp: 0,
          requiresLiving: true,
          requiresNonHostile: true,
        },
      },
    }],
    // Lotto L3 (2014 texts).
    "ice-storm": [
      difficultTerrainEffect(
        "ice-storm-difficult-terrain",
        "Terreno difficile / Tempesta di ghiaccio",
        "La grandine rende l'area terreno difficile fino alla fine del prossimo turno del caster.",
      ),
    ],
    "xanathar-scossa-tellurica": [
      difficultTerrainEffect(
        "earth-tremor-difficult-terrain",
        "Terreno difficile / Scossa Tellurica",
        "Su terra smossa o pietra il terreno resta difficile finché non viene sgomberato (1 minuto per ogni porzione di 1,5 m).",
      ),
    ],
    // CAP-TERRAIN, lotto G1 (2014): 1,2 m of movement for each 30 cm, and the wall's space difficult terrain.
    "plant-growth": [
      difficultTerrainEffect(
        "plant-growth-overgrowth",
        "Terreno difficile ×4 / Crescita vegetale",
        "Ogni metro percorso nel groviglio costa quattro metri di movimento.",
        4,
      ),
    ],
    "xanathar-muro-dacqua": [
      difficultTerrainEffect(
        "wall-of-water-difficult-terrain",
        "Terreno difficile / Muro d'Acqua",
        "Lo spazio del muro è terreno difficile.",
      ),
    ],
    "xanathar-muro-di-sabbia": [
      conditionMembershipEffect(
        "wall-of-sand-blinded",
        "Accecato",
        "Dentro il muro di sabbia la creatura è accecata.",
      ),
      difficultTerrainEffect(
        "wall-of-sand-difficult-terrain",
        "Terreno difficile ×3 / Muro di Sabbia",
        "Ogni metro percorso nel muro costa tre metri di movimento.",
        3,
      ),
    ],
    "globe-of-invulnerability": [{
      id: "globe-of-invulnerability-zone",
      kind: "buff",
      label: "Globo: incantesimi ≤5° dall'esterno senza effetto",
      detail: "Gli incantesimi di 5° livello o inferiore lanciati dall'esterno non hanno effetto su chi è dentro, anche se lanciati con uno slot superiore; la barriera esclude un livello in più per ogni slot oltre il 6°. Dall'interno si lancia normalmente.",
      summaryParts: [
        { id: "globe-of-invulnerability-outside-spells", label: "Incantesimi ≤5° dall'esterno: nulla" },
        { id: "globe-of-invulnerability-upcast", label: "+1 livello per slot oltre il 6°" },
      ],
    }],
    "phb2014-cerchio-di-potere": [{
      id: "circle-of-power-zone",
      kind: "buff",
      label: "Cerchio di Potere",
      detail: "Vantaggio ai TS contro incantesimi ed effetti magici nell'aura.",
      summaryParts: [
        { id: "circle-of-power-magic-save-advantage", label: "Vant. TS magia" },
        { id: "circle-of-power-zero-save-damage", label: "TS riuscito: 0 danni" },
      ],
    }],
  }[spec.spellId] || [];
  // Membership effects by zone variant (the rule choice of the cast or of an active action).
  const membershipEffectsByChoice = {
    "xanathar-controllare-venti": {
      gusts: [{
        id: "control-winds-membership",
        kind: "debuff",
        label: "Folate / Svantaggio a distanza / Controvento ×2",
        detail: "Folate attive / Svantaggio con vento moderato o forte / Costo controvento raddoppiato con vento forte / Intensità e direzione scelte dal caster.",
        summaryParts: [
          { id: "control-winds-gusts", label: "Folate attive" },
          { id: "control-winds-ranged-disadvantage", label: "Svant. att. distanza" },
          { id: "control-winds-counterwind-double", label: "Controvento ×2" },
        ],
      }],
      downdraft: [{
        id: "control-winds-membership",
        kind: "debuff",
        label: "Discendente / Svantaggio a distanza / TS Forza se vola",
        detail: "Corrente discendente / Svantaggio agli attacchi a distanza / TS Forza alle creature volanti / Prono su fallimento tramite il trigger condiviso.",
        summaryParts: [
          { id: "control-winds-downdraft", label: "Corrente discendente" },
          { id: "control-winds-ranged-disadvantage", label: "Svant. att. distanza" },
        ],
      }],
      updraft: [{
        id: "control-winds-membership",
        kind: "buff",
        label: "Ascendente / Caduta dimezzata / Salto in alto +3 m",
        detail: "Corrente ascendente / Danni da caduta dimezzati / Salti in alto fino a 3 m aggiuntivi.",
        summaryParts: [
          { id: "control-winds-updraft", label: "Corrente ascendente" },
          { id: "control-winds-fall-half", label: "Caduta ½" },
          { id: "control-winds-jump-bonus", label: "Salto +3 m" },
        ],
      }],
      paused: [],
    },
    ...CATALOG_MEMBERSHIP_EFFECTS_BY_CHOICE,
  }[spec.spellId] || null;
  const placementChoices = Array.isArray(spec.placementChoices)
    ? spec.placementChoices.map((choice) => {
      const choiceShape = choice?.shape || spec.shape;
      const choiceWidth = choice?.widthMeters ?? spec.widthMeters;
      const hotBand = choice?.hotBand && typeof choice.hotBand === "object"
        ? {
          side: String(choice.hotBand.side || "").trim(),
          width: meters(choice.hotBand.widthMeters, "width"),
        }
        : null;
      return {
        id: String(choice?.id || "").trim(),
        label: String(choice?.label || "").trim(),
        geometry: {
          shape: choiceShape,
          size: meters(
            choice?.sizeMeters,
            MEASURE_BY_SHAPE[choiceShape],
          ),
          ...(["line", "rectangle"].includes(choiceShape)
            ? {
              width: meters(choiceWidth, "width"),
              ...(choice?.widthAnchor === "edge"
                ? { widthAnchor: "edge" }
                : {}),
            }
            : choiceWidth
              ? { width: meters(choiceWidth, "width") }
              : {}),
          ...(choice?.ring === true
            ? {
              ring: true,
              innerSize: meters(choice?.innerSizeMeters, "radius"),
            }
            : {}),
          ...(hotBand?.side && hotBand.width
            ? { hotBand }
            : {}),
        },
        placement: {
          direction: ["cone", "line", "rectangle"].includes(choiceShape)
            ? "pointer"
            : "none",
          ...(choice?.snapOrigin === "vertex" ? { snapOrigin: "vertex" } : {}),
          // CAP-STRUCTURE (D3 of 7/11/2026): a wall's panels drawn one by one.
          ...(choice?.multiArea && typeof choice.multiArea === "object"
            ? { multiArea: { ...choice.multiArea } }
            : {}),
        },
        // A variant may change the zone's own cast: Pyrotechnics' smoke asks no save.
        ...(choice?.zonePolicy ? { zonePolicy: { ...choice.zonePolicy } } : {}),
      };
    })
    : [];
  return defineRule({
    id: `${spec.spellId}:cast`,
    spellId: spec.spellId,
    trigger: CAST_TRIGGER,
    kind: spec.kind,
    geometry: {
      shape: spec.shape,
      size: meters(
        spec.sizeMeters,
        MEASURE_BY_SHAPE[spec.shape],
      ),
      ...(Number.isFinite(Number(spec.heightMeters))
        ? { height: meters(spec.heightMeters, "height") }
        : {}),
      ...(["line", "rectangle"].includes(spec.shape)
        ? {
          width: meters(spec.widthMeters, "width"),
          ...(spec.widthAnchor === "edge" ? { widthAnchor: "edge" } : {}),
        }
        : {}),
    },
    placement: {
      origin: spec.origin,
      direction: ["cone", "line", "rectangle"].includes(spec.shape)
        ? "pointer"
        : "none",
      anchor: spec.origin === "point" ? "world" : "caster",
      ...(spec.origin === "point"
        ? { range: meters(spec.rangeMeters, "range") }
        : {}),
      ...(isTeleportSpell(spec.spellId) ? { mode: "point" } : {}),
      ...(spec.centered === true ? { centered: true } : {}),
      ...(spec.snapOrigin === "vertex" ? { snapOrigin: "vertex" } : {}),
      ...(spec.multiArea ? { multiArea: { ...spec.multiArea } } : {}),
    },
    lifecycle: persistent ? SPELL_LIFECYCLE : PREVIEW_LIFECYCLE,
    ...(placementChoices.length ? { placementChoices } : {}),
    targeting: areaSaveTargeting(spec.spellId),
    effectPolicy: aura
      ? membershipEffects.length
        ? {
          mode: "while-inside",
          effect: membershipEffects[0],
          effects: membershipEffects,
        }
        : { mode: "manual-trigger" }
      : zone
        ? { mode: "manual-trigger" }
        : ON_CONFIRM,
    ...(aura && (CATALOG_ZONE_TRIGGERS[spec.spellId] || []).length
      ? {
        triggerPolicy: {
          triggers: CATALOG_ZONE_TRIGGERS[spec.spellId],
        },
      }
      : {}),
    ...(zone
      ? {
          zonePolicy: {
          placementOptional: typeof spec.placementOptional === "boolean"
            ? spec.placementOptional
            : true,
          owner: "caster",
          movement: spec.movement,
          ...(Array.isArray(spec.carriedEffectIds) && spec.carriedEffectIds.length
            ? { carriedEffectIds: [...spec.carriedEffectIds] }
            : {}),
          ...(spec.ownerLabelTargets
            ? { ownerLabelTargets: spec.ownerLabelTargets }
            : {}),
          ...(spec.followCaster === true ? { followCaster: true } : {}),
          ...(Number.isInteger(spec.membershipPaddingSquares)
            ? { membershipPaddingSquares: spec.membershipPaddingSquares }
            : {}),
          initialResolution: ZONE_INITIAL_SAVE_SPELL_IDS.has(spec.spellId)
            ? "manual-save"
            : "none",
          ...(spec.initialSave ? { initialSave: { ...spec.initialSave } } : {}),
          ...(spec.initialSaveByChoice ? { initialSaveByChoice: { ...spec.initialSaveByChoice } } : {}),
          ...(spec.instantChoices ? { instantChoices: [...spec.instantChoices] } : {}),
          ...(UNSELECTED_STAY_OUT_ZONE_SPELL_IDS.has(spec.spellId) ? { unselectedStayOut: true } : {}),
          membershipTargeting: {
            filter: [
              "guardian-of-faith",
              "xanathar-collera-della-natura",
            ].includes(spec.spellId)
              ? "hostile"
              : "all",
            includeCaster: ![
              "guardian-of-faith",
              "gust-of-wind",
              "phb2014-cordone-di-frecce",
            ].includes(spec.spellId),
            ...(FULLY_INSIDE_ZONE_SPELL_IDS.has(spec.spellId)
              ? { containment: "fully-inside" }
              : {}),
          },
          membershipEffects,
          ...(membershipEffectsByChoice ? { membershipEffectsByChoice } : {}),
          // CAP-STRUCTURE: the wall itself triggers nothing; its residues do (the frigid air of a destroyed panel).
          triggers: getSpellStructureRule(spec.spellId) ? [] : CATALOG_ZONE_TRIGGERS[spec.spellId] || [],
          ...(getSpellStructureRule(spec.spellId) ? { structure: true } : {}),
        },
      }
      : {}),
    ...(spec.note ? { placementNote: spec.note } : {}),
  });
}

// CAP-STRUCTURE: a panel or pillar the cast raises under the wall's invisible root, or the residue a destroyed one
// leaves (spellStructureCore.js). Built from the cast's own placement: no click places it.
function structureChildRule({
  id,
  spellId,
  shape,
  size,
  width = null,
  triggers = [],
}) {
  return defineRule({
    id,
    spellId,
    trigger: { type: "structure-segment" },
    kind: "zone",
    geometry: {
      shape,
      size: meters(size, MEASURE_BY_SHAPE[shape]),
      ...(width === null ? {} : { width: meters(width, "width") }),
    },
    placement: {
      origin: "point",
      direction: ["line", "rectangle"].includes(shape) ? "pointer" : "none",
      anchor: "world",
      range: null,
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
    },
    effectPolicy: { mode: "manual-trigger" },
    zonePolicy: {
      placementOptional: false,
      owner: "caster",
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [],
      triggers,
    },
  });
}

// CAP-STRUCTURE: the click on the panel or pillar an action damages or brings down; the popup takes the segment
// nearest to it (spellStructureCore.js).
function structurePickRule(id, spellId, actionId) {
  return defineRule({
    id,
    spellId,
    trigger: { type: "active-action", actionId },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: null,
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  });
}

function childZoneRule({
  id,
  spellId,
  actionId,
  shape,
  size,
  width = null,
  triggers = [],
}) {
  return defineRule({
    id,
    spellId,
    trigger: { type: "active-action", actionId },
    kind: "zone",
    geometry: {
      shape,
      size: meters(size, MEASURE_BY_SHAPE[shape]),
      ...(width === null ? {} : { width: meters(width, "width") }),
    },
    placement: {
      origin: "point",
      direction: ["line", "rectangle"].includes(shape) ? "pointer" : "none",
      anchor: "world",
      range: meters(1500, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: true,
    },
    effectPolicy: { mode: "manual-trigger" },
    zonePolicy: {
      placementOptional: false,
      owner: "caster",
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [],
      triggers,
    },
  });
}

export const SPELL_AREA_RULES = Object.freeze([
  defineRule({
    id: "blink:return",
    spellId: "blink",
    trigger: { type: "active-action", actionId: "blink-return" },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      // Il rule riusa il picker puntuale condiviso; la scelta dello spazio e
      // ogni valutazione RAW restano GM-assisted.
      range: null,
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  }),
  // Thunder Step (CAP-TELEPORT, lotto T2): the cell the caster reaches, within 27 m. The thunder keeps its own cast rule.
  defineRule({
    id: "xanathar-passo-del-tuono:destination",
    spellId: "xanathar-passo-del-tuono",
    trigger: { type: "teleport-step" },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(27, "range"),
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  }),
  // Steel Wind Strike (CAP-TELEPORT, lotto T3): the cell the caster reaches after the attacks, picked from the attack
  // console. No range: the cell must be within 5 feet of a creature attacked, which the console warns about.
  defineRule({
    id: "xanathar-colpo-del-vento-dacciaio:teleport",
    spellId: "xanathar-colpo-del-vento-dacciaio",
    trigger: { type: "teleport-step" },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: null,
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  }),
  // Far Step (CAP-TELEPORT, lotto T1): the teleport of the next turns, one cell within 18 m of the caster, like the cast.
  defineRule({
    id: "xanathar-passo-remoto:teleport",
    spellId: "xanathar-passo-remoto",
    trigger: { type: "active-action", actionId: "far-step-teleport" },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(18, "range"),
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "phb2014-allucinazione-di-forza:cast",
    spellId: "phb2014-allucinazione-di-forza",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "square",
      size: meters(3, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(18, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: true,
      selectionMode: "manual",
    },
    effectPolicy: { mode: "manual-trigger" },
    zonePolicy: {
      placementOptional: false,
      owner: "caster",
      movement: "fixed",
      membershipPaddingSquares: 1,
      targetScope: "spell-targets",
      // The save at the cast decides everything: a zone without it would suppress the failed save's effect.
      initialResolution: "manual-save",
      initialSave: { ability: "int" },
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [],
      triggers: [{
        id: "phantasmal-force-caster-turn-damage",
        label: "Allucinazione di Forza: 1d6 danni psichici opzionali",
        event: "turn-start",
        frequency: "once-per-turn",
        resolution: "manual-effect",
        targetMode: "members",
        requiresSourceTurn: true,
        damage: { dice: "1d6", type: "psichici", onSave: "none" },
      }],
    },
  }),
  defineRule({
    id: `${DELAYED_BLAST_FIREBALL_ID}:cast`,
    spellId: DELAYED_BLAST_FIREBALL_ID,
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "circle",
      size: meters(DELAYED_BLAST_FIREBALL_RADIUS_METERS, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(DELAYED_BLAST_FIREBALL_RANGE_METERS, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: { mode: "manual-trigger" },
    zonePolicy: {
      placementOptional: false,
      owner: "caster",
      // The pearl is repositioned with the existing scene-item tools.  It is
      // not an action in the spell panel and therefore must not consume turn
      // economy or expose a generated "move" CTA here.
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: false,
      },
      membershipEffects: [],
      triggers: [],
    },
  }),
  defineRule({
    id: "fireball:cast",
    spellId: "fireball",
    trigger: CAST_TRIGGER,
    kind: "instant",
    geometry: {
      shape: "circle",
      size: meters(6, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(45, "range"),
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: areaSaveTargeting("fireball"),
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "call-lightning:cast",
    spellId: "call-lightning",
    trigger: CAST_TRIGGER,
    kind: "instant",
    geometry: {
      shape: "circle",
      size: meters(1.5, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(36, "range"),
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: areaSaveTargeting("call-lightning"),
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "call-lightning:cloud",
    spellId: "call-lightning",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "circle",
      size: meters(18, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(36, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: {
      mode: "manual-trigger",
    },
    zonePolicy: {
      placementOptional: true,
      owner: "caster",
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: false,
      },
      membershipEffects: [],
      triggers: [],
    },
  }),
  defineRule({
    id: "xanathar-arma-sacra:burst",
    spellId: "xanathar-arma-sacra",
    trigger: {
      type: "active-action",
      actionId: "holy-weapon-dismiss",
    },
    kind: "emission",
    geometry: {
      shape: "circle",
      size: meters(9, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(1500, "range"),
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: true,
    },
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "burning-hands:cast",
    spellId: "burning-hands",
    trigger: CAST_TRIGGER,
    kind: "instant",
    geometry: {
      shape: "cone",
      size: meters(4.5, "length"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: areaSaveTargeting("burning-hands"),
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "cone-of-cold:cast",
    spellId: "cone-of-cold",
    trigger: CAST_TRIGGER,
    kind: "instant",
    geometry: {
      shape: "cone",
      size: meters(18, "length"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: areaSaveTargeting("cone-of-cold"),
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "lightning-bolt:cast",
    spellId: "lightning-bolt",
    trigger: CAST_TRIGGER,
    kind: "instant",
    geometry: {
      shape: "line",
      size: meters(30, "length"),
      width: meters(1.5, "width"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: areaSaveTargeting("lightning-bolt"),
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "prismatic-wall:cast",
    spellId: "prismatic-wall",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "line",
      size: meters(27, "length"),
      // Il runtime lavora per caselle: 2,5 cm è conservato come RAW ma viene
      // proiettato alla larghezza minima di una casella nella scena.
      width: meters(0.025, "width"),
      // La fascia esterna rappresenta la distanza RAW di 6 m / 20 ft su
      // entrambi i lati della parete; la membership usa la stessa larghezza.
      hotBand: { side: "both", width: meters(6, "width") },
    },
    placement: {
      origin: "point",
      direction: "pointer",
      anchor: "world",
      range: meters(18, "range"),
    },
    placementChoices: [
      {
        id: "wall",
        label: "Muro · 27 m × 9 m",
        geometry: {
          shape: "line",
          size: meters(27, "length"),
          width: meters(0.025, "width"),
          hotBand: { side: "both", width: meters(6, "width") },
        },
        placement: { snapOrigin: "vertex" },
      },
      {
        id: "sphere",
        label: "Sfera · diametro 9 m",
        geometry: {
          shape: "circle",
          size: meters(4.5, "radius"),
          hotBand: { side: "outside", width: meters(6, "width") },
        },
      },
    ],
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
      selectionMode: "manual",
      selectionPolarity: "exclude",
    },
    effectPolicy: { mode: "manual-trigger" },
    zonePolicy: {
      placementOptional: false,
      owner: "caster",
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [],
      triggers: [{
        id: "prismatic-wall-proximity-blindness-on-entry",
        group: "prismatic-wall-proximity-blindness",
        label: "Quando giunge entro 6 m dal Muro Prismatico: TS Costituzione per Accecato (verifica manuale della visuale)",
        instruction: "Il requisito RAW che la creatura possa vedere il muro resta una verifica del GM; il trigger automatico usa la membership di prossimità disponibile.",
        event: "enter",
        frequency: "once-per-turn",
        resolution: "manual-save",
        targetArea: "proximity",
        proximityMeters: 6,
        proximityPaddingSquares: 4,
        triggerOnAreaMove: false,
        failureEffect: "Accecato per 1 minuto.",
        skipConditions: ["Accecato"],
        skipLinkedConditions: ["Accecato"],
      }, {
        id: "prismatic-wall-proximity-blindness",
        group: "prismatic-wall-proximity-blindness",
        label: "TS Costituzione per Accecato entro 6 m dal Muro Prismatico (verifica manuale della visuale)",
        instruction: "Il requisito RAW che la creatura possa vedere il muro resta una verifica del GM; il trigger automatico usa la membership di prossimità disponibile.",
        event: "turn-start",
        frequency: "once-per-turn",
        resolution: "manual-save",
        targetArea: "proximity",
        proximityMeters: 6,
        proximityPaddingSquares: 4,
        failureEffect: "Accecato per 1 minuto.",
        skipConditions: ["Accecato"],
        skipLinkedConditions: ["Accecato"],
      }],
    },
    placementNote: "Muro verticale fino a 27 m × 9 m × 2,5 cm, oppure sfera di diametro massimo 9 m. Il muro è disegnato come una linea larga una casella, la sfera come un cerchio; altezza e visuale restano al tavolo.",
  }),
  defineRule({
    id: "web:cast",
    spellId: "web",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "square",
      size: meters(6, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(18, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: areaSaveTargeting("web"),
    effectPolicy: {
      mode: "manual-trigger",
    },
    zonePolicy: {
      placementOptional: true,
      owner: "caster",
      movement: "fixed",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [
        difficultTerrainEffect(
          "web-difficult-terrain",
          "Terreno difficile / Ragnatela",
          "La zona di ragnatele raddoppia il costo del movimento.",
        ),
      ],
      triggers: [
        {
          id: "web-save-on-entry",
          group: "web-save",
          label: "TS Destrezza entrando nella Ragnatela",
          event: "enter",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "Trattenuto dalla Ragnatela.",
          requiresOwnTurn: true,
          triggerOnAreaMove: false,
          skipLinkedConditions: ["Trattenuto"],
          removeLinkedConditionOnLeave: true,
        },
        {
          id: "web-save-on-turn-start",
          group: "web-save",
          label: "TS Destrezza a inizio turno nella Ragnatela",
          event: "turn-start",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "Trattenuto dalla Ragnatela.",
          skipLinkedConditions: ["Trattenuto"],
          removeLinkedConditionOnLeave: true,
        },
      ],
    },
  }),
  defineRule({
    id: "entangle:cast",
    spellId: "entangle",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "square",
      size: meters(6, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(27, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: areaSaveTargeting("entangle"),
    effectPolicy: {
      mode: "manual-trigger",
    },
    zonePolicy: {
      placementOptional: true,
      owner: "caster",
      movement: "fixed",
      initialResolution: "manual-save",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [
        difficultTerrainEffect(
          "entangle-difficult-terrain",
          "Terreno difficile / Intralciare",
          "La vegetazione della zona raddoppia il costo del movimento.",
        ),
      ],
      triggers: [],
    },
  }),
  defineRule({
    id: "moonbeam:cast",
    spellId: "moonbeam",
    trigger: CAST_TRIGGER,
    kind: "zone",
    geometry: {
      shape: "circle",
      size: meters(1.5, "radius"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(36, "range"),
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: areaSaveTargeting("moonbeam"),
    effectPolicy: {
      mode: "manual-trigger",
    },
    zonePolicy: {
      placementOptional: true,
      owner: "caster",
      movement: "manual",
      initialResolution: "none",
      membershipTargeting: {
        filter: "all",
        includeCaster: true,
      },
      membershipEffects: [],
      triggers: [
        {
          id: "moonbeam-save-on-entry",
          group: "moonbeam-save",
          label: "TS Costituzione entrando nel Raggio Lunare",
          event: "enter",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "Danni radiosi dell'incantesimo (metà se superato).",
          requiresOwnTurn: false,
          triggerOnAreaMove: false,
          ruleChoice: "damage",
          damage: {
            dice: "2d10",
            type: "radiosi",
            onSave: "half",
            baseSlot: 2,
            additionalPerSlotAbove: 1,
          },
        },
        {
          id: "moonbeam-save-on-turn-start",
          group: "moonbeam-save",
          label: "TS Costituzione a inizio turno nel Raggio Lunare",
          event: "turn-start",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "Danni radiosi dell'incantesimo (metà se superato).",
          ruleChoice: "damage",
          damage: {
            dice: "2d10",
            type: "radiosi",
            onSave: "half",
            baseSlot: 2,
            additionalPerSlotAbove: 1,
          },
        },
      ],
    },
  }),
  defineRule({
    id: "spirit-guardians:aura",
    spellId: "spirit-guardians",
    trigger: CAST_TRIGGER,
    kind: "aura",
    geometry: {
      shape: "circle",
      size: meters(4.5, "radius"),
    },
    placement: {
      origin: "caster",
      direction: "none",
      anchor: "caster",
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "hostile",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: {
      mode: "while-inside",
      effect: {
        id: "spirit-guardians-speed",
        kind: "debuff",
        label: "Velocità dimezzata / Guardiani Spirituali",
        detail: "La velocità è dimezzata finché la creatura resta nell'aura.",
        mechanics: {
          movement: {
            multiplier: 0.5,
            label: "Guardiani Spirituali: velocità dimezzata",
          },
        },
      },
    },
    triggerPolicy: {
      triggers: [
        {
          id: "spirit-guardians-save-on-entry",
          group: "spirit-guardians-save",
          label: "TS Saggezza entrando nei Guardiani Spirituali",
          event: "enter",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "3d8 danni radiosi o necrotici, +1d8 per slot sopra il 3° (metà se superato).",
          requiresOwnTurn: false,
          triggerOnAreaMove: false,
          damage: {
            dice: "3d8",
            type: "radiosi o necrotici",
            onSave: "half",
            baseSlot: 3,
            additionalPerSlotAbove: 1,
          },
        },
        {
          id: "spirit-guardians-save-on-turn-start",
          group: "spirit-guardians-save",
          label: "TS Saggezza a inizio turno nei Guardiani Spirituali",
          event: "turn-start",
          frequency: "once-per-turn",
          resolution: "manual-save",
          failureEffect: "3d8 danni radiosi o necrotici, +1d8 per slot sopra il 3° (metà se superato).",
          damage: {
            dice: "3d8",
            type: "radiosi o necrotici",
            onSave: "half",
            baseSlot: 3,
            additionalPerSlotAbove: 1,
          },
        },
      ],
    },
  }),
  defineRule({
    id: "tasha-sudario-spirituale:aura",
    spellId: "tasha-sudario-spirituale",
    trigger: CAST_TRIGGER,
    kind: "aura",
    geometry: {
      shape: "circle",
      size: meters(3, "radius"),
    },
    placement: {
      origin: "caster",
      direction: "none",
      anchor: "caster",
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: {
      mode: "while-inside",
      effect: {
        id: "spirit-shroud-aura-damage",
        kind: "debuff",
        label: "Subisce 1d8 danni extra",
        detail: "Quando il caster colpisce una creatura entro 3 metri, l'attacco infligge +1d8 danni del tipo scelto; bonus e applicazione restano manuali al tavolo.",
        targeting: {
          filter: "hostile",
          includeCaster: false,
        },
        summaryParts: [
          { id: "spirit-shroud-aura-damage", label: "Subisce 1d8 danni extra" },
        ],
        mechanics: {
          deriveLabel: true,
          damageBonus: {
            dice: {
              count: { base: 1, baseSlot: 3, perSlotAbove: 1, step: 2 },
              sides: 8,
            },
            type: "danni",
          },
        },
      },
    },
    triggerPolicy: {
      triggers: [
        {
          id: "spirit-shroud-slow-on-turn-start",
          group: "spirit-shroud-slow",
          label: "Sudario Spirituale",
          event: "turn-start",
          frequency: "once-per-turn",
          resolution: "manual-condition",
          targetMode: "actor",
          persistsAfterExit: true,
          requiresConcentration: true,
          resolutionData: {
            choiceLabels: {
              passed: "Applica -3 m",
              failed: "Ignora",
            },
            condition: {
              id: "spirit-shroud-slow",
              kind: "debuff",
              label: "Velocità -3 m",
              detail: "La velocità è ridotta di 3 m fino all'inizio del prossimo turno del caster.",
              summaryParts: [
                { id: "spirit-shroud-slow", label: "-3 m velocità" },
              ],
              mechanics: {
                movement: {
                  addMeters: -3,
                  label: "Sudario Spirituale: -3 m velocità",
                },
              },
              expiry: {
                mode: "turn-start",
                actor: "source",
                remaining: 1,
                anchor: "next-turn",
              },
            },
          },
        },
      ],
    },
  }),
  defineRule({
    id: "xanathar-investitura-del-vento:cubo-di-vento",
    spellId: "xanathar-investitura-del-vento",
    trigger: {
      type: "active-action",
      actionId: "wind-investiture-gust",
    },
    kind: "emission",
    geometry: {
      shape: "square",
      size: meters(4.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: meters(18, "range"),
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: true,
    },
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "xanathar-investitura-della-fiamma:aura",
    spellId: "xanathar-investitura-della-fiamma",
    trigger: CAST_TRIGGER,
    kind: "aura",
    geometry: {
      shape: "circle",
      size: meters(1.5, "radius"),
    },
    placement: {
      origin: "caster",
      direction: "none",
      anchor: "caster",
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: {
      mode: "while-inside",
      effect: {
        id: "flame-investiture-aura",
        kind: "debuff",
        label: "Nell’aura di fuoco",
        detail: "La creatura si trova entro 1,5 m dall’incantatore e può subire 1d10 danni da fuoco entrando o a fine turno.",
      },
    },
    triggerPolicy: {
      triggers: [
        {
          id: "flame-investiture-damage-on-entry",
          group: "flame-investiture-damage-on-entry",
          label: "1d10 fuoco entrando nell'aura",
          event: "enter",
          frequency: "once-per-turn",
          resolution: "manual-effect",
          failureEffect: "1d10 danni da fuoco (nessun TS).",
          requiresOwnTurn: false,
          triggerOnAreaMove: false,
          damage: {
            dice: "1d10",
            type: "fuoco",
            onSave: "none",
          },
        },
        {
          id: "flame-investiture-damage-on-turn-end",
          group: "flame-investiture-damage-on-turn-end",
          label: "1d10 fuoco a fine turno nell'aura",
          event: "turn-end",
          frequency: "once-per-turn",
          resolution: "manual-effect",
          failureEffect: "1d10 danni da fuoco (nessun TS).",
          damage: {
            dice: "1d10",
            type: "fuoco",
            onSave: "none",
          },
        },
      ],
    },
  }),
  defineRule({
    id: "xanathar-investitura-della-fiamma:linea-di-fuoco",
    spellId: "xanathar-investitura-della-fiamma",
    trigger: {
      type: "active-action",
      actionId: "flame-investiture-line",
    },
    kind: "emission",
    geometry: {
      shape: "line",
      size: meters(4.5, "length"),
      width: meters(1.5, "width"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: true,
    },
    effectPolicy: ON_CONFIRM,
  }),
  defineRule({
    id: "xanathar-investitura-del-ghiaccio:aura",
    spellId: "xanathar-investitura-del-ghiaccio",
    trigger: CAST_TRIGGER,
    kind: "aura",
    geometry: {
      shape: "circle",
      size: meters(3, "radius"),
    },
    placement: {
      origin: "caster",
      direction: "none",
      anchor: "caster",
    },
    lifecycle: SPELL_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: false,
    },
    effectPolicy: {
      mode: "while-inside",
      effect: {
        id: "ice-investiture-difficult-terrain",
        kind: "debuff",
        label: "Terreno difficile / aura ghiacciata",
        detail: "Il terreno ghiacciato dell'aura raddoppia il costo del movimento.",
        mechanics: {
          movement: {
            costMultiplier: 2,
            category: "difficult-terrain",
            label: "Aura ghiacciata: terreno difficile",
          },
        },
      },
    },
  }),
  defineRule({
    id: "xanathar-investitura-del-ghiaccio:ice-investiture-cone",
    spellId: "xanathar-investitura-del-ghiaccio",
    trigger: {
      type: "active-action",
      actionId: "ice-investiture-cone",
    },
    kind: "emission",
    geometry: {
      shape: "cone",
      size: meters(4.5, "length"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: false,
      confirmTargets: true,
    },
    effectPolicy: ON_CONFIRM,
  }),
  // CAP-ORIGIN, lotto O6. The Illusory Dragon's breath (XGtE): a 18 m cone from the dragon's own space. The ⚡ asks the
  // area tool and the check with the dragon's token as origin (placementOrigin "root"), so "caster-adjacent" is the
  // dragon's edge; the real caster is a creature as any other, and the breath takes it when it stands in the cone.
  defineRule({
    id: "xanathar-drago-illusorio:breath",
    spellId: "xanathar-drago-illusorio",
    trigger: {
      type: "active-action",
      actionId: "illusory-dragon-breath",
    },
    kind: "emission",
    geometry: {
      shape: "cone",
      size: meters(18, "length"),
    },
    placement: {
      origin: "caster-adjacent",
      direction: "pointer",
      anchor: "caster",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: true,
    },
    effectPolicy: ON_CONFIRM,
  }),
  childZoneRule({
    id: "control-water:whirlpool",
    spellId: "control-water",
    actionId: "control-water-whirlpool",
    shape: "circle",
    size: 7.5,
    triggers: CATALOG_ZONE_TRIGGERS["control-water"],
  }),
  childZoneRule({
    id: "earthquake:fissure",
    spellId: "earthquake",
    actionId: "earthquake-fissures",
    shape: "rectangle",
    size: 60,
    width: 3,
  }),
  // CAP-STRUCTURE: the walls' panels and the frigid air a destroyed ice panel leaves, with the save the whole wall
  // asked before (decision D6).
  // Thin walls on the grid lines since 7/11/2026 (D1): the thickness of each segment is in its own geometry.
  structureChildRule({
    id: "wall-of-stone:panel",
    spellId: "wall-of-stone",
    shape: "line",
    size: 3,
    width: 0.15,
  }),
  structureChildRule({
    id: "wall-of-ice:panel",
    spellId: "wall-of-ice",
    shape: "line",
    size: 3,
    width: 0.3,
  }),
  structureChildRule({
    id: "wall-of-ice:frigid-air",
    spellId: "wall-of-ice",
    shape: "line",
    size: 3,
    width: 0.3,
    triggers: CATALOG_ZONE_TRIGGERS["wall-of-ice"],
  }),
  structurePickRule("wall-of-stone:pick-damage", "wall-of-stone", "wall-of-stone-damage"),
  structurePickRule("wall-of-stone:pick-collapse", "wall-of-stone", "wall-of-stone-collapse"),
  structurePickRule("wall-of-ice:pick-damage", "wall-of-ice", "wall-of-ice-damage"),
  // CAP-STRUCTURE, lotto S3: Bones of the Earth's pillars, one cell each, and the rubble a destroyed one leaves, 3 m
  // around it (decision D8). The rubble is drawn for the GM: its difficult terrain is counted at the table, because the
  // movement cost of a zone comes from its root (membership), not from its children.
  structureChildRule({
    id: "xanathar-ossa-della-terra:pillar",
    spellId: "xanathar-ossa-della-terra",
    shape: "square",
    size: 1.5,
  }),
  structureChildRule({
    id: "xanathar-ossa-della-terra:rubble",
    spellId: "xanathar-ossa-della-terra",
    shape: "circle",
    size: 3,
  }),
  structurePickRule("xanathar-ossa-della-terra:pick-damage", "xanathar-ossa-della-terra", "bones-of-the-earth-damage"),
  // Arcane Gate (CAP-TELEPORT, lotto T4): the second portal, like the first, within 150 m of the caster (the action's range).
  childZoneRule({
    id: "phb2014-portale-arcano:far",
    spellId: "phb2014-portale-arcano",
    actionId: "arcane-gate-far-portal",
    shape: "circle",
    size: 1.5,
  }),
  // Arcane Gate: the cell where the creature comes out, beside the other portal. No range: the portals are where the GM
  // drew them.
  defineRule({
    id: "phb2014-portale-arcano:exit",
    spellId: "phb2014-portale-arcano",
    trigger: { type: "active-action", actionId: "arcane-gate-traverse" },
    kind: "instant",
    geometry: {
      shape: "square",
      size: meters(1.5, "side"),
    },
    placement: {
      origin: "point",
      direction: "none",
      anchor: "world",
      range: null,
      mode: "point",
    },
    lifecycle: PREVIEW_LIFECYCLE,
    targeting: {
      filter: "all",
      includeCaster: true,
      confirmTargets: false,
      selectionMode: "manual",
    },
    effectPolicy: ON_CONFIRM,
  }),
  ...CATALOG_SPELL_AREA_SPECS.map(catalogAreaRule),
]);

const RULES_BY_ID = new Map();
const RULES_BY_SPELL_ID = new Map();

for (const rule of SPELL_AREA_RULES) {
  if (RULES_BY_ID.has(rule.id)) {
    throw new Error(`Duplicate spell area rule id: ${rule.id}`);
  }
  RULES_BY_ID.set(rule.id, rule);
  const spellRules = RULES_BY_SPELL_ID.get(rule.spellId) || [];
  spellRules.push(rule);
  RULES_BY_SPELL_ID.set(rule.spellId, spellRules);
}

for (const [spellId, rules] of RULES_BY_SPELL_ID.entries()) {
  RULES_BY_SPELL_ID.set(spellId, Object.freeze(rules));
}

export function getSpellAreaRuleById(ruleId) {
  const normalizedRuleId = String(ruleId || "").trim();
  return RULES_BY_ID.get(normalizedRuleId)
    || getSpellBoardTokenPlacementRuleById(normalizedRuleId)
    || spiritPlacement(normalizedRuleId)
    || packPlacement(normalizedRuleId)
    || getBossActionAreaRuleById(normalizedRuleId)
    || getPcBreathAreaRuleById(normalizedRuleId)
    || getPcMonsterAreaRuleById(normalizedRuleId)
    || null;
}

// A dragonborn's breath weapon drawn from the PC attack console: the cone (4.5 m) or the line (9 m by 1.5 m) leaves
// the character's token like Burning Hands and Lightning Bolt, the pointer gives the direction, the dragonborn is never
// hit. The shape is a preview, gone once the GM confirms. The spell id carries the damage type, for the colour
// (spellAreaStyleCore.js). The console builds the id with pcBreathAreaRuleId (pcAttackBreathId.js).
export { pcBreathAreaRuleId };
export const PC_BREATH_AREA_SPELL_PREFIX = "pc-breath-";
const PC_BREATH_AREA_RULE_PATTERN = /^pc-breath-area:(cone|line):([a-z]+)$/;
const PC_BREATH_AREA_RULES = new Map();
const PC_BREATH_AREA_GEOMETRY = Object.freeze({
  cone: Object.freeze({ shape: "cone", size: meters(4.5, "length") }),
  line: Object.freeze({ shape: "line", size: meters(9, "length"), width: meters(1.5, "width") }),
});

export function getPcBreathAreaRuleById(ruleId) {
  const match = String(ruleId || "").trim().match(PC_BREATH_AREA_RULE_PATTERN);
  if (!match) return null;
  const id = match[0];
  if (!PC_BREATH_AREA_RULES.has(id)) {
    PC_BREATH_AREA_RULES.set(id, defineRule({
      id,
      spellId: `${PC_BREATH_AREA_SPELL_PREFIX}${match[2]}`,
      trigger: CAST_TRIGGER,
      kind: "instant",
      geometry: PC_BREATH_AREA_GEOMETRY[match[1]],
      placement: { origin: "caster-adjacent", direction: "pointer", anchor: "caster" },
      lifecycle: PREVIEW_LIFECYCLE,
      targeting: COMMON_TARGETING,
      effectPolicy: ON_CONFIRM,
    }));
  }
  return PC_BREATH_AREA_RULES.get(id);
}

// A monster's area drawn from the PC attack console (attacchi dei mostri, fase 5, lotto 1), at the stat block's size:
// the cone, the line and the cube leave the monster's token like Cone of Cold (the pointer gives the direction), the
// sphere "within N feet of" the monster is centred on it, any other sphere on a free point (like Fireball). The monster
// is never hit. A preview, gone once the GM confirms; coloured by the action's damage type, as the breath. The console
// builds the id with pcMonsterAreaRuleId (pcAttackBreathId.js).
export { pcMonsterAreaRuleId };
const PC_MONSTER_AREA_RULE_PATTERN = /^pc-monster-area:(?:(cone|cube|sphere|emanation):(\d{1,3})ft|line:(\d{1,3})ft:(\d{1,3})ft):([a-z]+)$/;
const PC_MONSTER_AREA_RULES = new Map();
const feetToMetres = (feet) => (feet / 5) * 1.5;

export function getPcMonsterAreaRuleById(ruleId) {
  const match = String(ruleId || "").trim().match(PC_MONSTER_AREA_RULE_PATTERN);
  if (!match) return null;
  const [id, shape = "line", size, lineLength, lineWidth, type] = match;
  const feet = Number(size || lineLength);
  const width = Number(lineWidth || 0);
  if (!(feet >= 5) || feet % 5 !== 0 || (lineWidth && (!(width >= 5) || width % 5 !== 0))) return null;
  if (!PC_MONSTER_AREA_RULES.has(id)) {
    const fromToken = { origin: "caster-adjacent", direction: "pointer", anchor: "caster" };
    const placed = {
      cone: { geometry: { shape: "cone", size: meters(feetToMetres(feet), "length") }, placement: fromToken },
      line: { geometry: { shape: "line", size: meters(feetToMetres(feet), "length"), width: meters(feetToMetres(width), "width") }, placement: fromToken },
      // A cube's face touches the monster: a square that leaves its token.
      cube: { geometry: { shape: "rectangle", size: meters(feetToMetres(feet), "length"), width: meters(feetToMetres(feet), "width") }, placement: fromToken },
      sphere: { geometry: { shape: "circle", size: meters(feetToMetres(feet), "radius") },
        placement: { origin: "point", direction: "none", anchor: "world", range: null } },
      // A monster's "each creature within N feet of it": a circle of that radius from its space, like the console's proposal.
      emanation: { geometry: { shape: "circle", size: meters(feetToMetres(feet), "radius"), metric: "grid" },
        placement: { origin: "caster", direction: "none", anchor: "caster", range: null } },
    }[shape];
    PC_MONSTER_AREA_RULES.set(id, defineRule({
      id,
      spellId: `${PC_BREATH_AREA_SPELL_PREFIX}${type}`,
      trigger: CAST_TRIGGER,
      kind: "instant",
      ...placed,
      lifecycle: PREVIEW_LIFECYCLE,
      targeting: COMMON_TARGETING,
      effectPolicy: ON_CONFIRM,
    }));
  }
  return PC_MONSTER_AREA_RULES.get(id);
}

// Boss Action areas reuse the shared placement tool with a free origin: the GM picks the
// point (a multi-token boss has no single caster cell) and the pointer gives the direction.
// Feet from the stat block become the same metres used by the spell catalog (5 ft = 1.5 m).
// A circle is centred on a free point (like Fireball); an emanation is centred on the boss token
// (like the Spirit Guardians aura), which is passed as the caster and so never hit.
export const BOSS_ACTION_AREA_SPELL_ID = "boss-action-area";
const BOSS_ACTION_AREA_RULE_PATTERN = /^boss-action-area:(cone|circle|emanation):([1-9]\d{0,2})ft$/;
const BOSS_ACTION_AREA_RULES = new Map();
const BOSS_ACTION_AREA_SHAPES = Object.freeze({
  cone: (metres) => ({ geometry: { shape: "cone", size: meters(metres, "length") },
    placement: { origin: "point", direction: "pointer", anchor: "world", range: null } }),
  circle: (metres) => ({ geometry: { shape: "circle", size: meters(metres, "radius") },
    placement: { origin: "point", direction: "none", anchor: "world", range: null } }),
  emanation: (metres) => ({ geometry: { shape: "circle", size: meters(metres, "radius") },
    placement: { origin: "caster", direction: "none", anchor: "caster", range: null } }),
});

// A line between two free points, up to the printed length (Cucitura del Non-Luogo), and the wider line laid
// on that seam (Strappare la Cucitura: the console gives the tool the seam's two points).
const BOSS_ACTION_LINE_RULE_PATTERN = /^boss-action-area:(?:line:([1-9]\d{0,2})ft:([1-9]\d?)ft|seam:([1-9]\d?)ft)$/;
const BOSS_SEAM_LINE_MAX_FEET = 300;
function bossActionLineRule(ruleId) {
  const match = String(ruleId || "").trim().match(BOSS_ACTION_LINE_RULE_PATTERN);
  if (!match) return null;
  const [lengthFeet, widthFeet] = match[3] ? [BOSS_SEAM_LINE_MAX_FEET, Number(match[3])] : [Number(match[1]), Number(match[2])];
  if (lengthFeet % 5 !== 0 || widthFeet % 5 !== 0) return null;
  const id = match[0];
  if (!BOSS_ACTION_AREA_RULES.has(id)) {
    BOSS_ACTION_AREA_RULES.set(id, defineRule({
      id,
      spellId: BOSS_ACTION_AREA_SPELL_ID,
      trigger: CAST_TRIGGER,
      kind: "instant",
      geometry: { shape: "line", size: meters((lengthFeet / 5) * 1.5, "length"), width: meters((widthFeet / 5) * 1.5, "width"), lengthUpTo: true },
      placement: { origin: "point", direction: "pointer", anchor: "world", range: null },
      lifecycle: PREVIEW_LIFECYCLE,
      targeting: COMMON_TARGETING,
      effectPolicy: ON_CONFIRM,
    }));
  }
  return BOSS_ACTION_AREA_RULES.get(id);
}

// The boss's teleport destination (Il Corpo Non Era Qui): one cell within range of the boss, like Misty Step.
// The token is centred on that cell (a Huge 3x3 token stays on the grid).
const BOSS_ACTION_TELEPORT_RULE_PATTERN = /^boss-action-area:teleport:([1-9]\d{0,2})ft$/;
function bossActionTeleportRule(ruleId) {
  const match = String(ruleId || "").trim().match(BOSS_ACTION_TELEPORT_RULE_PATTERN);
  if (!match || Number(match[1]) % 5 !== 0) return null;
  const id = match[0];
  if (!BOSS_ACTION_AREA_RULES.has(id)) {
    BOSS_ACTION_AREA_RULES.set(id, defineRule({
      id,
      spellId: BOSS_ACTION_AREA_SPELL_ID,
      trigger: CAST_TRIGGER,
      kind: "instant",
      geometry: { shape: "square", size: meters(1.5, "side") },
      placement: { origin: "point", direction: "none", anchor: "world", range: meters((Number(match[1]) / 5) * 1.5, "range"), mode: "point" },
      lifecycle: PREVIEW_LIFECYCLE,
      targeting: { filter: "all", includeCaster: false, confirmTargets: false },
      effectPolicy: ON_CONFIRM,
      placementNote: "Scegli la casella libera di destinazione del boss",
    }));
  }
  return BOSS_ACTION_AREA_RULES.get(id);
}

export function getBossActionAreaRuleById(ruleId) {
  const match = String(ruleId || "").trim().match(BOSS_ACTION_AREA_RULE_PATTERN);
  if (!match) return bossActionLineRule(ruleId) || bossActionTeleportRule(ruleId);
  const shape = match[1];
  const feet = Number(match[2]);
  if (feet % 5 !== 0) return null;
  const id = `boss-action-area:${shape}:${feet}ft`;
  if (!BOSS_ACTION_AREA_RULES.has(id)) {
    BOSS_ACTION_AREA_RULES.set(id, defineRule({
      id,
      spellId: BOSS_ACTION_AREA_SPELL_ID,
      trigger: CAST_TRIGGER,
      kind: "instant",
      ...BOSS_ACTION_AREA_SHAPES[shape]((feet / 5) * 1.5),
      lifecycle: PREVIEW_LIFECYCLE,
      targeting: COMMON_TARGETING,
      effectPolicy: ON_CONFIRM,
    }));
  }
  return BOSS_ACTION_AREA_RULES.get(id);
}

export function getSpellAreaPlacementChoices(value) {
  const spellId = typeof value === "object"
    ? String(value?.id || "").trim()
    : String(value || "").trim();
  const rule = getSpellAreaRules(spellId, { triggerType: "cast" })
    .find((entry) => Array.isArray(entry.placementChoices));
  return (rule?.placementChoices || []).map((choice) => ({
    value: choice.id,
    label: choice.label,
  }));
}

// The save of a zone's cast may change with the variant; without one, the zone's own save.
export function spellZoneInitialSaveForChoice(rule, ruleChoice = "") {
  const policy = rule?.zonePolicy;
  return policy?.initialSaveByChoice?.[String(ruleChoice || "").trim()]
    || policy?.initialSave
    || null;
}

// A variant resolved at the cast leaves no zone on the map.
export function spellZoneChoiceIsInstant(rule, ruleChoice = "") {
  const choice = String(ruleChoice || "").trim();
  return !!choice && (rule?.zonePolicy?.instantChoices || []).includes(choice);
}

export function getSpellAreaRuleForPlacement(ruleId, ruleChoice = "", castContext = null) {
  let rule = getSpellAreaRuleById(ruleId);
  if (!rule) return null;
  // The range circle and every point of the cast share this local rule. Keep the shape and zone intact.
  if (castContext?.distantRangeMeters && castContext.phase==="cast" && castContext.spellId===rule.spellId &&
      rule.placement?.origin==="point" && rule.placement.range?.unit==="m" &&
      rule.placement.range.value>=1.5 && (!isTeleportSpell(rule.spellId) || rule.spellId==="dimension-door")) {
    const range={...rule.placement.range,value:castContext.distantRangeMeters};
    if (range.value===rule.placement.range.value*2 || (rule.placement.range.value===1.5 && range.value===9))
      rule=deepFreeze({...rule,placement:{...rule.placement,range}});
  }
  const choiceId = String(ruleChoice || "").trim();
  const choice = rule?.placementChoices?.find((entry) => entry.id === choiceId);
  const choiceRule = choice
    ? deepFreeze({
      ...rule,
      geometry: {
        ...rule.geometry,
        ...choice.geometry,
      },
      placement: {
        ...rule.placement,
        ...(choice.placement || {}),
      },
      ...(choice.zonePolicy ? { zonePolicy: { ...rule.zonePolicy, ...choice.zonePolicy } } : {}),
      placementChoice: choice.id,
    })
    : rule;
  const scaling = SPELL_AREA_SLOT_GEOMETRY_SCALING[choiceRule.spellId];
  const slotLevel = Math.floor(Number(castContext?.slotLevel));
  if (!scaling || !Number.isInteger(slotLevel) || slotLevel <= scaling.baseSlot) {
    return choiceRule;
  }
  const additionalLevels = slotLevel - scaling.baseSlot;
  const additionalMeters = additionalLevels * scaling.sizeMetersPerSlotAbove;
  return deepFreeze({
    ...choiceRule,
    geometry: {
      ...choiceRule.geometry,
      size: {
        ...choiceRule.geometry.size,
        value: Number(choiceRule.geometry.size.value) + additionalMeters,
      },
    },
  });
}

export function getSpellAreaRules(spellId, {
  triggerType = "",
  actionId = "",
} = {}) {
  const rules = RULES_BY_SPELL_ID.get(String(spellId || "").trim()) || [];
  const normalizedTrigger = String(triggerType || "").trim();
  const normalizedAction = String(actionId || "").trim();
  return rules.filter((rule) =>
    (!normalizedTrigger || rule.trigger.type === normalizedTrigger)
    && (!normalizedAction || rule.trigger.actionId === normalizedAction)
  );
}
