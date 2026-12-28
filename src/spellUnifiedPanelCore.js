import { normalizeMonsterActionContext } from "./monsterActionContextCore.js";
import { spellForCastContext } from "./spellCastContextCore.js";
import { spellCastHealingDice, spellCastTemporaryHpDie, spellCastTemporaryHpRollRange } from "./spellTemporaryHpRules.js";
import {
  getAreaSaveRuleChoices,
  getSpellDefinition,
  getSpellEffectChoices,
  getSpellAttackResolution,
  getSpellDurationTurns,
  isSpellCastRecordOnly,
} from "./spells-srd.js";
import {
  getSpellCastPhaseOptions,
  getSpellCastPhasePlan,
  READIED_SPELL_RELEASE_LABEL,
  spellReadiedPhaseAvailable,
  spellPhaseAttackOutcomeRequired,
  spellPhaseUsesPrimaryTargetAnchor,
} from "./spellCastPhaseCore.js";
import { getSpellActiveResolutionActions } from "./spellActiveResolutionRules.js";
import {
  AREA_HEALING_SPELL_ID_SET,
  AREA_POPOVER_SAVE_SPELL_ID_SET,
  AREA_SAVE_SPELL_ID_SET,
} from "./areaSaveSpellRules.js";
import {
  getSpellAreaPlacementChoices,
  getSpellAreaRuleForPlacement,
  getSpellAreaRules,
  spellPlacedDamageCastAllowsEmptyTargets,
  spellZoneChoiceIsInstant,
  spellZoneInitialSaveForChoice,
} from "./spellAreaRules.js";
import { spellTargetRangeMeters } from "./spellAreaCatalog.js";
import {
  getSpellTeleportRule,
  getSpellTeleportStepRule,
  isTeleportSpell,
} from "./spellTeleportCore.js";
import {
  getSpellSaveWorkflowChoiceOptions,
  getSpellSaveWorkflowRule,
  getSpellSaveWorkflowTargetContext,
} from "./spellSaveWorkflowRules.js";
import {
  applyTargetingLimitState,
  resolveTargetingCapacity,
} from "./spellTargetingCapacityCore.js";
import {
  spellTargetContextFieldRequired,
} from "./spellSaveTargetingCore.js";
import {
  getSpellBoardTokenPlacementRule,
  getSpellBoardTokenRule,
} from "./spellBoardTokenCore.js";
import {
  CHAIN_LIGHTNING_TARGETING,
} from "./chainLightningTargetingCore.js";
import {
  getSpellCastResolutionRule,
  spellCastDamageParts,
  spellCastDamagePartsTypeChoice,
  spellCastPrimaryHit,
  spellCastSaveAbility,
  spellCastSaveOnlyIfUnwilling,
  spellCastSparesEveryTarget,
  spellHasExplicitInitialHPPolicy,
} from "./spellCastResolutionRules.js";
import {
  spellAttackResolutionChoiceOptions,
} from "./spellAttackResolutionCore.js";
import { validateAnimatedObjectComposition } from "./animatedObjectsCore.js";
import { MAGIC_MISSILE_SPELL_ID, magicMissileDartAllocation } from "./magicMissileCore.js";
import { MASS_HEAL_SPELL_ID, massHealAllocation } from "./massHealCore.js";

export const SPELL_UNIFIED_PANEL_LANES = Object.freeze({
  SPELL_LIFECYCLE: "spell-lifecycle",
  AREA_TRANSACTION: "area-transaction",
  ACTIVE_RESOLUTION: "active-resolution",
});

export const SPELL_UNIFIED_TARGETING_MODES = Object.freeze({
  NONE: "none",
  DISCRETE: "discrete",
  GEOMETRIC: "geometric",
});

export const SPELL_PANEL_PLACEMENT_POLICIES = Object.freeze({
  UNAVAILABLE: "unavailable",
  REQUIRED: "required",
  OPTIONAL: "optional",
  AUTOMATIC: "automatic",
});

export const SPELL_PANEL_FEEDBACK_STATES = Object.freeze({
  IDLE: "idle",
  INFO: "info",
  LOADING: "loading",
  ERROR: "error",
  SUCCESS: "success",
});

export const SPELL_PANEL_COMMIT_STATES = Object.freeze({
  IDLE: "idle",
  COMMITTING: "committing",
  COMMITTED: "committed",
  FAILED: "failed",
});

export const SPELL_PANEL_UNDO_STATES = Object.freeze({
  UNAVAILABLE: "unavailable",
  AVAILABLE: "available",
  UNDOING: "undoing",
  UNDONE: "undone",
  FAILED: "failed",
});

export const SPELL_PANEL_ACTIVE_ACTION_STATES = Object.freeze({
  IDLE: "idle",
  SELECTED: "selected",
  LOADING: "loading",
  OPENED: "opened",
  EXECUTED: "executed",
  FAILED: "failed",
});

export const SPELL_PANEL_VALIDATION_LABELS = Object.freeze({
  spell: "incantesimo",
  caster: "caster",
  "slot-level": "livello dello slot",
  duration: "durata",
  variant: "variante",
  passenger: "passeggero",
  "rule-choice": "variante della sagoma",
  targets: "bersagli",
  "primary-target": "bersaglio primario",
  "target-context": "contesto dei bersagli",
  darts: "dardi",
  shares: "PF da ripartire",
  placement: "posizione dell'area",
  teleportDestination: "destinazione del teletrasporto",
  outcomes: "esiti dei bersagli",
  damage: "danno",
  healing: "cura",
  temporaryHp: "PF temporanei",
  execution: "pannello dedicato",
});

const SPELL_PANEL_VALIDATION_MESSAGES = Object.freeze({
  spell: "Seleziona un incantesimo",
  caster: "Seleziona il caster",
  "slot-level": "Scegli il livello dello slot",
  duration: "Inserisci la durata",
  variant: "Scegli una variante",
  passenger: "Scegli un eventuale passeggero",
  "rule-choice": "Scegli la forma della sagoma",
  targets: "Seleziona almeno un bersaglio",
  "primary-target": "Seleziona il bersaglio primario",
  "target-context": "Completa il contesto dei bersagli",
  darts: "Assegna ogni dardo e inseriscine il danno",
  shares: "Scrivi i PF di ogni bersaglio come numeri interi",
  placement: "Posiziona e conferma l'area",
  teleportDestination: "Scegli la destinazione del teletrasporto",
  outcomes: "Registra l'esito di ogni bersaglio",
  damage: "Inserisci il valore del danno",
  secondDamage: "Inserisci il danno di tutte e due le parti",
  healing: "Inserisci il valore della cura",
  temporaryHp: "Inserisci il tiro dei PF temporanei",
  execution: "Apri il pannello dedicato per continuare",
});

export function spellPanelValidationMessage(field) {
  return SPELL_PANEL_VALIDATION_MESSAGES[text(field)] || "Completa la configurazione";
}

const LANE_ORDER = Object.freeze([
  SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE,
  SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION,
  SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION,
]);

const CONTROL_ORDER = Object.freeze([
  "phase",
  "caster",
  "slot-level",
  "duration",
  "concentration",
  "passenger",
  "targets",
  "primary-target",
  "placement",
  "teleport-destination",
  "rule-choice",
  "variant",
  "composition",
  "save-workflow",
  "save-outcomes",
  "attack-outcomes",
  "target-context",
  "hp",
  "damage",
  "healing",
  "active-action",
  "manual-effect",
  "undo",
]);

function text(value) {
  return String(value || "").trim();
}

function integerOrNull(value) {
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

function positiveIntegerOrNull(value) {
  const number = integerOrNull(value);
  return number !== null && number > 0 ? number : null;
}

function numericOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function unique(values) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => text(value))
      .filter(Boolean),
  ));
}

function uniqueById(values = []) {
  const seen = new Set();
  return values.filter((value) => {
    const id = text(value?.id);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function uniqueByKey(values = [], key = "id") {
  const seen = new Set();
  return values.filter((value) => {
    const id = text(value?.[key]);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function choiceDetail(choice) {
  const direct = text(choice?.detail);
  if (direct) return direct;
  return (Array.isArray(choice?.effects) ? choice.effects : [])
    .map((effect) => text(effect?.detail))
    .find(Boolean) || "";
}

function sourcedChoiceOptions(options = [], source, detailsByValue = new Map()) {
  return (Array.isArray(options) ? options : [])
    .map((option) => {
      const value = text(option?.value);
      const label = text(option?.label) || value;
      const detail = text(detailsByValue.get(value));
      return {
        value,
        label,
        source,
        ...(detail ? { detail } : {}),
      };
    })
    .filter((option) => option.value);
}

function effectChoiceOptions(spell) {
  const rawChoices = Array.isArray(spell?.effectChoices) ? spell.effectChoices : [];
  const detailsByValue = new Map(rawChoices.map((choice) => [
    text(choice?.id),
    choiceDetail(choice),
  ]));
  return sourcedChoiceOptions(getSpellEffectChoices(spell), "effect", detailsByValue);
}

function sameChoiceOptions(left = [], right = []) {
  return left.length === right.length
    && left.every((option, index) => (
      text(option?.value) === text(right[index]?.value)
      && text(option?.label) === text(right[index]?.label)
    ));
}

function variantChoicePresentation(spell, choices, variantOptions) {
  // The aura always follows its caster. Use the existing cast choice for the
  // visual and its replay, without introducing a placement or a damage roll.
  if (spell.id === "spirit-guardians" && !variantOptions.length) {
    return {
      options: sourcedChoiceOptions([
        { value: "radiant", label: "Radioso" },
        { value: "necrotic", label: "Necrotico" },
      ], "visual"),
      label: "Aspetto dell’aura",
      placeholder: "Radioso",
      control: "visual",
    };
  }
  const attackOptions = spellAttackResolutionChoiceOptions(spell);
  const effectChoicesAreAttackOutcomes = choices.effect.length > 0
    && choices.save.length === 0
    && choices.area.length === 0
    && sameChoiceOptions(choices.effect, attackOptions);
  const options = effectChoicesAreAttackOutcomes ? [] : variantOptions;
  const sources = new Set(options.map((option) => text(option?.source)).filter(Boolean));
  const label = spellCastDamagePartsTypeChoice(spell)
    ? "Tipo di danno"
    : sources.size === 1 && sources.has("effect")
    ? "Effetto"
    : sources.size === 1 && sources.has("area")
      ? "Modalità"
      : sources.size === 1 && sources.has("save")
        ? "Scelta"
        : "Scelta";
  return {
    options,
    label,
    placeholder: "Scegli",
    control: effectChoicesAreAttackOutcomes ? "attack-outcome" : "choice",
  };
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, cloneValue(entry)]),
  );
}

function freezeValue(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeValue(child);
  return Object.freeze(value);
}

function immutable(value) {
  return freezeValue(cloneValue(value));
}

function resolveSpell(value, spellId = "") {
  if (value && typeof value === "object") return value;
  return getSpellDefinition(value || spellId);
}

function phaseOptions(spell, requestedPhase = "") {
  const options = getSpellCastPhaseOptions(spell, requestedPhase);
  if (options.length) {
    return options.map((option) => ({
      value: text(option.value),
      label: text(option.label) || text(option.value),
      ...(option.readied === true ? { readied: true } : {}),
    }));
  }
  return [{ value: "cast", label: "Lancio" }];
}

// The readied spell (lot T6b of docs/STUDIO_AZIONI_DI_TURNO.md, decision P1): «prepare» is its hold when the spell has no
// phases of its own (its option is readied), and a session on it carries castContext.readied, which the cast's plan and
// its concentration read (spellCastPhaseCore.js, spellCastContextCore.js); no other session of a contract does.
function readiedPrepareRequested(spell, requestedPhase = "") {
  return text(requestedPhase) === "prepare" && spellReadiedPhaseAvailable(spell);
}
function readiedSessionCastContext(contract, castContext) {
  if (!contract) return castContext;
  const { readied, ...rest } = castContext || {};
  return contract.presentation?.phase?.plan?.readied === true ? { ...rest, readied: true } : rest;
}

// Its release (lot T6c, decisions P6, P7): the panel opened on the hold (phase "resolve" and the hold's instance) casts
// the spell itself, with the targets, outcomes and duration of a cast; the session names the hold apart
// (readiedRelease), never as its concentration, so that the cast gets an instance and a duration of its own.
export function readiedReleaseHoldId({ spellId = "", phase = "", parentInstanceId = "" } = {}) {
  const hold = text(parentInstanceId);
  return hold && text(phase) === "resolve" && spellReadiedPhaseAvailable(resolveSpell(null, spellId)) ? hold : "";
}

function selectedPhase(options, requestedPhase = "") {
  const requested = text(requestedPhase);
  return options.some((option) => option.value === requested)
    ? requested
    : options[0]?.value || "cast";
}

function mergeActionDeclarations(spell, boardTokenRule, castRules = []) {
  const declarations = new Map();
  const sources = new Map();

  const add = (action, source) => {
    const id = text(action?.id);
    if (!id) return;
    declarations.set(id, {
      ...(declarations.get(id) || {}),
      ...cloneValue(action),
    });
    sources.set(id, unique([
      ...(sources.get(id) || []),
      source,
    ]));
  };

  for (const action of getSpellActiveResolutionActions(spell?.id)) {
    add(action, "active-resolution");
  }
  for (const action of Array.isArray(spell?.activeActions) ? spell.activeActions : []) {
    add(action, "catalog");
  }
  for (const action of Array.isArray(boardTokenRule?.actions) ? boardTokenRule.actions : []) {
    add(action, "board-token");
  }
  return [...declarations.entries()].map(([id, action]) => ({
    id,
    action,
    sources: sources.get(id) || [],
  }));
}

function actionSource(sources = []) {
  if (sources.includes("active-resolution")) return "active-resolution";
  if (sources.includes("board-token")) return "board-token";
  return "catalog";
}

function actionPlacementRule(action, choiceValue = "") {
  const ruleId = text(action?.placementRuleId);
  return ruleId
    ? getSpellAreaRuleForPlacement(ruleId, text(choiceValue) || action?.ruleChoice)
    : null;
}

function actionDescriptor(entry) {
  const action = entry.action;
  const rule = actionPlacementRule(action);
  const sources = entry.sources;
  const source = actionSource(sources);
  const resolutionKind = text(action.resolutionKind)
    || (source === "board-token" ? "board-token" : "");
  const maxTargets = Number.isInteger(Number(action.maxTargets))
    ? Math.max(0, Number(action.maxTargets))
    : null;
  const targeting = action.targeting && typeof action.targeting === "object"
    ? cloneValue(action.targeting)
    : {
      subjectMode: text(action.subjectMode) || "none",
      requiresTargets: action.requiresTargets === true,
      ...(maxTargets === null ? {} : { maxTargets }),
      primaryTarget: action.primaryTarget ? cloneValue(action.primaryTarget) : null,
    };
  const availability = action.availability && typeof action.availability === "object"
    ? cloneValue(action.availability)
    : {
      ...(action.availableAfterCast === true ? { afterCast: true } : {}),
      ...(action.turnStartPrompt === true ? { turnStartPrompt: true } : {}),
    };
  const resource = action.resource && typeof action.resource === "object"
    ? cloneValue(action.resource)
    : action.uses && typeof action.uses === "object"
      ? cloneValue(action.uses)
      : action.charges && typeof action.charges === "object"
        ? cloneValue(action.charges)
        : null;
  const outcomeBehavior = action.outcomeBehavior && typeof action.outcomeBehavior === "object"
    ? cloneValue(action.outcomeBehavior)
    : action.outcomes && typeof action.outcomes === "object"
      ? cloneValue(action.outcomes)
      : null;
  const termination = action.termination && typeof action.termination === "object"
    ? cloneValue(action.termination)
    : action.terminationPolicy && typeof action.terminationPolicy === "object"
      ? cloneValue(action.terminationPolicy)
      : null;
  return {
    ...cloneValue(action),
    id: entry.id,
    definition: cloneValue(action),
    label: text(action.label) || "Azione",
    buttonLabel: text(action.buttonLabel) || text(action.label) || "Azione",
    detail: text(action.detail),
    economy: text(action.economy || action.actionEconomy),
    resolutionKind,
    subjectMode: text(action.subjectMode) || "none",
    requiresTargets: action.requiresTargets === true,
    maxTargets,
    range: action.range ? cloneValue(action.range) : null,
    rangeOrigin: text(action.rangeOrigin),
    requiresParentInstance: action.requiresParentInstance === true,
    requiresZoneRoot: action.requiresZoneRoot === true,
    placementRuleId: text(action.placementRuleId) || text(rule?.id),
    source,
    sources,
    capabilities: {
      placement: !!rule,
      save: resolutionKind === "save-area" || !!action.save,
      attack: Array.isArray(action.attack?.outcomes)
        && action.attack.outcomes.length > 0,
      hp: !!action.damage || !!action.healing,
      zone: ["child-zone", "zone-movement"].includes(resolutionKind)
        || rule?.kind === "zone",
    },
    requirements: {
      parentInstance: action.requiresParentInstance === true,
      zoneRoot: action.requiresZoneRoot === true,
      targets: action.requiresTargets === true,
      choice: action.choice?.required === true,
    },
    resolution: {
      kind: resolutionKind || "manual",
      sourcePhase: text(action.sourcePhase || action.phaseSource),
      resultPhase: text(action.resultPhase || action.phaseResult),
    },
    targeting,
    area: action.area && typeof action.area === "object" ? cloneValue(action.area) : null,
    geometry: action.geometry && typeof action.geometry === "object"
      ? cloneValue(action.geometry)
      : null,
    zone: {
      ...(action.zone && typeof action.zone === "object" ? cloneValue(action.zone) : {}),
      root: action.requiresZoneRoot === true,
      parent: action.requiresParentInstance === true,
      child: action.childZone ? cloneValue(action.childZone) : null,
      movement: action.movement ? cloneValue(action.movement) : null,
    },
    attack: action.attack ? cloneValue(action.attack) : null,
    save: action.save ? cloneValue(action.save) : null,
    resource,
    availability,
    outcomeBehavior,
    termination,
  };
}

export function getSpellUnifiedActiveActionDeclarations(spellValue = null) {
  const spell = resolveSpell(spellValue);
  if (!spell) return [];
  const castRules = getSpellAreaRules(spell.id, { triggerType: "cast" });
  const boardTokenRule = getSpellBoardTokenRule(spell);
  return mergeActionDeclarations(spell, boardTokenRule, castRules)
    .map(actionDescriptor);
}

function placementDescriptor(rule, primaryTargetAnchor = false) {
  if (!rule) return null;
  const placement = rule.placement || {};
  const geometry = rule.geometry || {};
  const choices = (Array.isArray(rule.placementChoices) ? rule.placementChoices : [])
    .map((choice) => ({
      value: text(choice.id),
      label: text(choice.label) || text(choice.id),
    }))
    .filter((choice) => choice.value);
  const automatic = rule.kind === "aura"
    && placement.origin === "caster"
    && !choices.length;
  const optional = rule.zonePolicy?.placementOptional === true;
  const policy = automatic
    ? SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC
    : optional
      ? SPELL_PANEL_PLACEMENT_POLICIES.OPTIONAL
      : SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED;
  return {
    ruleId: text(rule.id),
    spellId: text(rule.spellId),
    kind: text(rule.kind),
    mode: rule.kind === "board-token"
      ? "board-token"
      : text(placement.mode) || "area",
    shape: text(geometry.shape),
    origin: primaryTargetAnchor ? "primary-target" : text(placement.origin),
    direction: text(placement.direction),
    anchor: primaryTargetAnchor ? "primary-target" : text(placement.anchor),
    centered: placement.centered === true,
    range: placement.range ? cloneValue(placement.range) : null,
    choice: text(rule.placementChoice) || null,
    // What the shape cannot say, written for the GM: Wall of Ice's panels, Sleep's hit points.
    note: text(rule.placementNote) || null,
    policy,
    required: policy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED,
    automatic,
    optional,
    choices,
  };
}

function placementFor({
  castRules,
  boardTokenPlacementRule,
  selectedAction,
  choiceValue = "",
  phasePlan = null,
}) {
  const primaryTargetAnchor = spellPhaseUsesPrimaryTargetAnchor(phasePlan);
  const rules = selectedAction
    ? [actionPlacementRule(selectedAction, choiceValue)].filter(Boolean)
    : [
      ...castRules.map((rule) => {
        const requestedChoice = text(choiceValue);
        const hasChoice = (rule.placementChoices || [])
          .some((choice) => choice.id === requestedChoice);
        return hasChoice
          ? getSpellAreaRuleForPlacement(rule.id, requestedChoice)
          : rule;
      }),
      ...(castRules.length ? [] : [boardTokenPlacementRule].filter(Boolean)),
    ];
  const descriptors = uniqueByKey(
    rules.map((rule) => placementDescriptor(rule, primaryTargetAnchor)).filter(Boolean),
    "ruleId",
  );
  const selected = descriptors[0] || null;
  return {
    available: descriptors.length > 0,
    required: descriptors.some((descriptor) => descriptor.required),
    policy: selected?.policy || SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE,
    mode: selected?.mode || "none",
    ruleId: selected?.ruleId || null,
    rules: descriptors,
    choices: descriptors.flatMap((descriptor) => descriptor.choices),
  };
}

function ruleTargeting(rule) {
  const targeting = rule?.targeting || {};
  const selectionPolarity = text(targeting.selectionPolarity);
  return {
    filter: text(targeting.filter) || null,
    includeCaster: targeting.includeCaster === true,
    confirmTargets: targeting.confirmTargets === true,
    selectionMode: text(targeting.selectionMode) || "area",
    ...(selectionPolarity ? { selectionPolarity } : {}),
    ...(text(targeting.preselect) ? { preselect: text(targeting.preselect) } : {}),
    maximum: integerOrNull(
      targeting.maximum !== undefined ? targeting.maximum : targeting.maxTargets,
    ),
    unbounded: targeting.unbounded === true || targeting.unlimitedTargets === true,
    spatialRules: targeting.spatial ? cloneValue(targeting.spatial) : null,
  };
}

function chainLightningTargeting(spell) {
  return text(spell?.id) === CHAIN_LIGHTNING_TARGETING.spellId
    ? CHAIN_LIGHTNING_TARGETING
    : null;
}

function targetingLimit({
  spell,
  targetingRule,
  selectedAction,
  chainRule,
  mode = SPELL_UNIFIED_TARGETING_MODES.NONE,
  slotLevel = null,
  characterLevel = null,
  castContext = null,
}) {
  if (chainRule) {
    return resolveTargetingCapacity({
      mode: SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
      declaration: {
        baseMaximum: 1 + Number(chainRule.baseSecondaryMaximum || 0),
        additionalPerSlotAbove: Number(chainRule.additionalSecondaryPerSlotAbove || 0),
        baseSlot: Number(chainRule.baseSlot),
      },
      slotLevel,
      characterLevel,
      castContext,
      source: "chain-lightning-targeting",
    });
  }
  if (targetingRule) {
    return resolveTargetingCapacity({
      mode,
      declaration: targetingRule,
      slotLevel,
      characterLevel,
      castContext,
      initialTargeting: mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
      defaultDiscreteTargeting: false,
      source: "save-workflow",
    });
  }
  if (selectedAction) {
    const actionDeclaration = selectedAction.targeting
      || (selectedAction.maxTargets !== null && selectedAction.maxTargets !== undefined
        ? { maximum: selectedAction.maxTargets }
        : null);
    return resolveTargetingCapacity({
      mode,
      declaration: actionDeclaration,
      slotLevel,
      characterLevel,
      castContext,
      minimum: selectedAction.requiresTargets ? 1 : null,
      initialTargeting: mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
      defaultDiscreteTargeting: false,
      source: "active-action",
    });
  }
  const spellTargeting = spell?.targeting && typeof spell.targeting === "object"
    ? spell.targeting
    : null;
  return resolveTargetingCapacity({
    mode,
    declaration: spellTargeting,
    slotLevel,
    characterLevel,
    castContext,
    initialTargeting: mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
    defaultDiscreteTargeting: mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE,
    source: spellTargeting ? "spell-targeting" : null,
  });
}

function primaryTargetDescriptor({ chainRule, selectedAction, spell, phasePlan }) {
  if (chainRule) {
    return {
      required: true,
      maximum: 1,
      source: "chain-lightning-targeting",
      rangeMeters: numericOrNull(chainRule.primaryRangeMeters),
    };
  }
  if (selectedAction?.primaryTarget && typeof selectedAction.primaryTarget === "object") {
    return {
      required: selectedAction.primaryTarget.required === true,
      maximum: integerOrNull(selectedAction.primaryTarget.maximum),
      source: "active-action",
      ...cloneValue(selectedAction.primaryTarget),
    };
  }
  if (spell?.id === "xanathar-coltello-di-ghiaccio") {
    return {
      required: true,
      maximum: 1,
      source: "primary-splash-target",
      rangeMeters: null,
    };
  }
  if (
    spellPhaseUsesPrimaryTargetAnchor(phasePlan)
  ) {
    return {
      required: true,
      maximum: 1,
      source: "prepared-hit-target",
      rangeMeters: null,
    };
  }
  return {
    required: false,
    maximum: null,
    source: null,
    rangeMeters: null,
  };
}

function targetingSpatialRules({
  teleportRule,
  selectedAction,
  chainRule,
  workflowTargeting,
  selectedRuleTargeting,
  spellTargeting,
}) {
  if (chainRule) {
    return {
      mode: "primary-and-secondary-range",
      primaryRangeMeters: numericOrNull(chainRule.primaryRangeMeters),
      secondaryRangeMeters: numericOrNull(chainRule.secondaryRangeMeters),
      selectionMode: text(chainRule.selectionMode) || "primary-then-secondary",
      unit: "meters",
      source: "chain-lightning-targeting",
    };
  }
  if (teleportRule && !selectedAction) {
    return {
      mode: "teleport",
      maxMeters: numericOrNull(teleportRule.rangeMeters),
      passengerMaxMeters: numericOrNull(teleportRule.passengerMaxDistanceMeters),
      passengerAdjacency: teleportRule.passenger?.adjacency || null,
      unit: "meters",
      source: "spell-teleport",
    };
  }
  if (workflowTargeting?.spatial) return cloneValue(workflowTargeting.spatial);
  if (selectedAction?.range && typeof selectedAction.range === "object") {
    return {
      mode: "action-range",
      range: cloneValue(selectedAction.range),
      origin: selectedAction.rangeOrigin || null,
      source: "active-action",
    };
  }
  if (spellTargeting?.spatial) return cloneValue(spellTargeting.spatial);
  return selectedRuleTargeting.spatialRules
    ? cloneValue(selectedRuleTargeting.spatialRules)
    : null;
}

function targetingDescriptor({
  spell,
  teleportRule,
  phasePlan,
  castRules,
  boardTokenPlacementRule,
  selectedAction,
  choiceValue = "",
  workflowRule,
  areaPlacement,
  slotLevel = null,
  characterLevel = null,
  castContext = null,
}) {
  const areaCatalogEnabled = phasePlan.phase !== "prepare";
  const actionRule = selectedAction
    ? actionPlacementRule(selectedAction, choiceValue)
    : null;
  const subjectMode = text(selectedAction?.subjectMode)
    || (!selectedAction && teleportRule ? "self" : text(phasePlan.subjectMode) || "selected");
  let mode = SPELL_UNIFIED_TARGETING_MODES.NONE;
  let source = "subject-mode";
  let rule = actionRule || castRules[0] || null;

  if (selectedAction) {
    if (actionRule) {
      mode = SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC;
      source = "active-action-placement";
    } else if (
      selectedAction.requiresTargets
      || (selectedAction.maxTargets || 0) > 0
      || subjectMode === "selected"
      || selectedAction.resolutionKind === "single-attack"
      || selectedAction.source === "board-token"
    ) {
      mode = SPELL_UNIFIED_TARGETING_MODES.DISCRETE;
      source = "active-action";
      rule = null;
    }
  } else if (castRules.length || boardTokenPlacementRule) {
    mode = SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC;
    source = castRules.length ? "area-rule" : "board-token-placement";
    rule = castRules[0] || boardTokenPlacementRule;
  } else if (
    workflowRule
    || (areaCatalogEnabled && AREA_POPOVER_SAVE_SPELL_ID_SET.has(spell.id))
    || subjectMode === "selected"
  ) {
    mode = SPELL_UNIFIED_TARGETING_MODES.DISCRETE;
    source = workflowRule ? "save-workflow" : "area-save-catalog";
    rule = null;
  }

  const selectedRuleTargeting = ruleTargeting(rule);
  const workflowTargeting = workflowRule?.targeting
    ? cloneValue(workflowRule.targeting)
    : null;
  const chainRule = chainLightningTargeting(spell);
  let limit = targetingLimit({
    spell,
    targetingRule: workflowRule || chainRule,
    selectedAction,
    chainRule,
    mode,
    slotLevel,
    characterLevel,
    castContext,
  });
  if (limit.maximum === null && selectedRuleTargeting.maximum !== null) {
    limit = resolveTargetingCapacity({
      mode,
      declaration: {
        maximum: selectedRuleTargeting.maximum,
        minimum: selectedRuleTargeting.confirmTargets ? 1 : 0,
      },
      slotLevel,
      characterLevel,
      castContext,
      initialTargeting: false,
      defaultDiscreteTargeting: false,
      source: "placement-targeting",
    });
  }
  const primaryTarget = primaryTargetDescriptor({
    chainRule,
    selectedAction,
    spell,
    phasePlan,
  });
  const spatialRules = targetingSpatialRules({
    teleportRule,
    selectedAction,
    chainRule,
    workflowTargeting,
    selectedRuleTargeting,
    spellTargeting: spell?.targeting,
  });
  // The range of the spell's text, measured at each cast by the scene provider. It is not one of the spatial rules: those
  // require a caster and send the quick launch to the panel. Without a caster or a measure it stays with the GM.
  const targetRangeMeters = mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE
    && !selectedAction
    && !chainRule
    && spatialRules?.mode !== "caster-range"
    && (text(phasePlan.phase) || "cast") === "cast"
    ? spellTargetRangeMeters(spell)
    : null;
  return {
    mode,
    source,
    subjectMode,
    ...(targetRangeMeters ? { casterRange: { maxMeters: targetRangeMeters, source: "spell-range" } } : {}),
    areaAnchor: spellPhaseUsesPrimaryTargetAnchor(phasePlan)
      ? "primary-target"
      : null,
    ruleIds: unique([
      ...castRules.map((entry) => entry.id),
      actionRule?.id,
      areaPlacement.ruleId,
    ]),
    ...selectedRuleTargeting,
    primaryTarget,
    limit,
    spatialRules,
    workflow: workflowTargeting,
  };
}

function hasExplicitDamage({
  spell,
  phasePlan,
  boardTokenRule,
  actions,
  castRules,
  choiceValue = "",
}) {
  const teleportRule = getSpellTeleportRule(spell);
  if (teleportRule) return false;
  const explicitPolicy = spellHasExplicitInitialHPPolicy(spell, phasePlan?.phase === "prepare" ? "" : choiceValue);
  if (explicitPolicy !== null) return explicitPolicy;
  if (getSpellAttackResolution(spell)) return true;
  if (AREA_HEALING_SPELL_ID_SET.has(text(spell?.id))) return true;
  if (phasePlan?.phase !== "prepare" && (phasePlan?.effects || []).some((effect) =>
    !!effect?.mechanics?.areaDamage
    || !!effect?.mechanics?.damage
    || !!effect?.mechanics?.ongoingDamage
  )) return true;
  if (phasePlan?.resolution?.mechanics?.areaDamage
    || phasePlan?.resolution?.mechanics?.damage
    || phasePlan?.resolution?.mechanics?.damageReplacement
    || phasePlan?.resolution?.mechanics?.damageBonus) return true;
  if ((castRules || []).some((rule) => rule?.zonePolicy?.initialResolution === "manual-save")) {
    return true;
  }
  return (castRules || []).some((rule) => rule?.kind === "instant")
    && text(spell?.damageType) !== "";
}

function hasPersistentArea(areaRules = []) {
  return areaRules.some((rule) => ["zone", "aura"].includes(rule.kind));
}

function hasAreaTransaction({
  spell,
  phasePlan,
  castRules,
  selectedAction,
  selectedActionRule,
}) {
  const areaCatalogEnabled = phasePlan.phase !== "prepare";
  const telekinesis = text(spell?.id) === "telekinesis";
  const castResolution = getSpellCastResolutionRule(spell);
  return castRules.length > 0
    || castResolution?.resolution === "manual-damage"
    || (phasePlan?.phase === "resolve" && (
      !!phasePlan?.resolution?.mechanics?.areaDamage
      || !!phasePlan?.resolution?.mechanics?.damageReplacement
    ))
    || (areaCatalogEnabled && !!getSpellAttackResolution(spell))
    || (areaCatalogEnabled && AREA_POPOVER_SAVE_SPELL_ID_SET.has(text(spell?.id)))
    || (areaCatalogEnabled && AREA_SAVE_SPELL_ID_SET.has(text(spell?.id)))
    || (areaCatalogEnabled && AREA_HEALING_SPELL_ID_SET.has(text(spell?.id)))
    || (!telekinesis && areaCatalogEnabled && !!getSpellSaveWorkflowRule(spell?.id))
    || !!selectedActionRule
    || ["save-area", "child-zone"].includes(selectedAction?.resolutionKind);
}

function saveOutcomeRequired({
  spell,
  phasePlan,
  castRules,
  selectedAction,
  workflowRule = null,
}) {
  const areaCatalogEnabled = phasePlan.phase !== "prepare";
  if (phasePlan?.resolution?.mechanics?.savingThrow) return true;
  if (selectedAction) {
    return selectedAction.capabilities.save;
  }
  if (workflowRule?.manualSaveAtTable === true) {
    return Array.isArray(workflowRule?.outcomeOptions) && workflowRule.outcomeOptions.length > 0;
  }
  if (castRules.some((rule) => rule.zonePolicy?.initialResolution === "manual-save")) {
    return true;
  }
  if (areaCatalogEnabled
    && !castRules.length
    && (AREA_POPOVER_SAVE_SPELL_ID_SET.has(spell.id) || !!getSpellSaveWorkflowRule(spell.id))) {
    return true;
  }
  return areaCatalogEnabled
    && AREA_SAVE_SPELL_ID_SET.has(spell.id)
    && castRules.some((rule) => rule.effectPolicy?.mode === "on-confirm");
}

function durationDescriptor(spell, castContext = {}) {
  const label = text(spell?.duration);
  const defaultTurns = positiveIntegerOrNull(getSpellDurationTurns(spell, castContext));
  const normalizedLabel = label.toLocaleLowerCase("it");
  const policy = normalizedLabel === "instantaneous"
    ? "instantaneous"
    : defaultTurns !== null
      ? "catalog-default"
      : label
        ? "catalog"
        : "manual";
  return {
    policy,
    label: label || null,
    defaultTurns,
    minTurns: policy === "manual" ? 1 : null,
    maxTurns: null,
    editable: policy === "manual",
  };
}

function slotDescriptor({ spell, workflowRule, selectedAction }) {
  const chainRule = chainLightningTargeting(spell);
  const actionSlot = selectedAction?.damage?.baseSlot;
  const minimum = Math.max(
    0,
    integerOrNull(workflowRule?.targeting?.baseSlot)
      ?? (chainRule ? Number(chainRule.baseSlot) : null)
      ?? integerOrNull(actionSlot)
      ?? Math.floor(Number(spell?.level) || 0),
  );
  const maximum = minimum > 0
    ? Math.max(
      minimum,
      integerOrNull(workflowRule?.targeting?.maxSlot)
        ?? (chainRule ? Number(chainRule.maxSlot) : 9),
    )
    : 0;
  const options = minimum > 0
    ? Array.from({ length: maximum - minimum + 1 }, (_, index) => {
      const value = minimum + index;
      return { value, label: `${value}° livello` };
    })
    : [];
  return {
    required: options.length > 0,
    visible: options.length > 0,
    min: options.length > 0 ? minimum : null,
    max: options.length > 0 ? maximum : null,
    default: options.length > 0 ? minimum : null,
    options,
    source: workflowRule?.targeting
      ? "save-workflow"
      : chainRule
        ? "chain-lightning-targeting"
        : "spell-level",
  };
}

function casterDescriptor({ spell, targeting, placement, selectedAction, saveOutcomes = false }) {
  const reasons = [];
  if (spell?.concentration === true) reasons.push("concentration");
  if (saveOutcomes) reasons.push("save");
  if (targeting.spatialRules?.requiresCaster === true) reasons.push("targeting-source");
  if (["self", "caster"].includes(targeting.subjectMode)) reasons.push("subject");
  if (["caster-range", "primary-and-secondary-range", "action-range"].includes(
    targeting.spatialRules?.mode,
  )) reasons.push("targeting-spatial");
  if (placement.rules.some((rule) => (
    ["caster", "caster-adjacent"].includes(rule.origin) || !!rule.range
  ))) {
    reasons.push("placement");
  }
  if (selectedAction?.requiresParentInstance === true) reasons.push("parent-instance");
  if (["caster", "root"].includes(selectedAction?.rangeOrigin)) reasons.push("action-range");
  return {
    required: reasons.length > 0,
    mode: reasons.length > 0 ? "required" : "optional",
    source: reasons[0] || null,
    reasons,
    optionsSource: "runtime",
  };
}

function concentrationDescriptor({ spell, phasePlan }) {
  const required = spell?.concentration === true;
  return {
    required,
    policy: required ? "catalog" : "none",
    action: text(phasePlan?.concentrationAction) || "replace",
    editable: false,
  };
}

function automationDescriptor({ spell, phasePlan }) {
  const available = phasePlan?.useCatalogAutomation === true && (
    !!spell?.automation
    || !!spell?.saveAutomation
    || (Array.isArray(spell?.effects) && spell.effects.length > 0)
    || (Array.isArray(spell?.effectChoices) && spell.effectChoices.length > 0)
  );
  return {
    available,
    policy: available ? "catalog" : "none",
    editable: available,
  };
}

function zoneTriggerCapability(allAreaRules = []) {
  const triggers = allAreaRules.flatMap((rule) => (
    Array.isArray(rule?.zonePolicy?.triggers)
      ? rule.zonePolicy.triggers.map((trigger) => ({
        ruleId: text(rule.id),
        type: text(trigger.type || trigger.timing || trigger.event),
        resolution: text(trigger.resolution || trigger.resolutionKind),
        data: cloneValue(trigger),
      }))
      : []
  ));
  return {
    available: triggers.length > 0,
    triggers,
    runtimeActivation: triggers.length > 0,
  };
}

function manualSpellEffectCapability({ spell, phasePlan, selectedAction, workflowContext }) {
  const phaseManual = phasePlan?.useCatalogAutomation === false;
  const targetContextManual = !!workflowContext?.manualAction;
  const actionManual = !!selectedAction;
  return {
    available: phaseManual || targetContextManual || actionManual,
    mode: phaseManual || targetContextManual || actionManual ? "manual" : "catalog",
    source: phaseManual
      ? "phase"
      : targetContextManual
        ? "target-context"
        : actionManual
          ? "active-action"
          : "catalog",
    supportsRuntimeActivation: phaseManual || targetContextManual || actionManual,
  };
}

function inputDescriptor({
  spell,
  choiceValue = "",
  teleport,
  teleportStep = null,
  phasePlan,
  duration,
  slot,
  caster,
  targeting,
  placement,
  choices,
  workflowContext,
  workflowRule,
  saveOutcomes,
  selectedAction,
  automation,
  execution,
  composition,
}) {
  const healing = AREA_HEALING_SPELL_ID_SET.has(text(spell?.id));
  const explicitInitialHpPolicy = spellHasExplicitInitialHPPolicy(spell);
  const persistentInitialWithoutHp = placement?.mode === "board-token"
      && explicitInitialHpPolicy !== true
    || placement?.policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC
      && placement?.rules?.some((rule) => rule?.kind === "aura");
  const actionInputRequirements = selectedAction?.inputRequirements
    || selectedAction?.inputs
    || {};
  const selectedActionNeedsHpInput = !selectedAction
    || selectedAction.requiresHPInput === true
    || actionInputRequirements.hp === true
    || actionInputRequirements.damage === true
    || actionInputRequirements.healing === true;
  const currentHp = selectedAction
    ? execution.activeActionHasHP === true
    : execution.castHasHP === true;
  const hpInputApplicable = currentHp
    && !persistentInitialWithoutHp
    && (phasePlan?.phase !== "prepare" || !!selectedAction);
  const hpInputVisible = hpInputApplicable && selectedActionNeedsHpInput;
  const targetSelectionRequired = targeting.mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE
    || targeting.confirmTargets
    || selectedAction?.requiresTargets === true
    || (selectedAction?.maxTargets || 0) > 0;
  const outcomeRequired = saveOutcomes
    || spellPhaseAttackOutcomeRequired(phasePlan)
    || selectedAction?.capabilities.attack === true
    || (phasePlan?.readied!==true && !!getSpellAttackResolution(spell));
  const choiceRequired = choices.some((choice) => choice.source !== "visual");
  // Magic Missile: each dart's damage is written on its target, never one damage for the cast.
  const damageRequired = hpInputVisible && !healing && text(spell?.id) !== MAGIC_MISSILE_SPELL_ID;
  // A cast's own hit on its primary target (Ice Knife's shard): its damage, asked when the attack hits.
  const primaryHit = phasePlan?.phase === "prepare" ? null : spellCastPrimaryHit(spell);
  const primaryDamageRequired = !!primaryHit && damageRequired;
  // Two types in one damage (Flame Strike, Ice Storm, Meteor Swarm, Destructive Wave): a second box for the second part, each
  // with its type and its defense (spellCastDamageParts). Only the cast's own damage: an action or a trigger says its own.
  const damageParts = phasePlan?.phase === "prepare" || selectedAction
    ? []
    : spellCastDamageParts(spell, { choiceValue });
  const secondDamageRequired = damageRequired && damageParts.length > 1;
  const healingRequired = hpInputVisible && healing;
  // CAP-TEMP, lotto T3b: the die of the temporary hit points the cast gives (False Life's 1d4, the 2d6 of a variant of
  // Enhance Ability), rolled at the table.
  const temporaryHpDie = phasePlan?.phase === "prepare" ? "" : spellCastTemporaryHpDie(spell?.id, choiceValue);
  // CAP-REPEAT-HEAL: the healing of the cast of a tracked spell (Regenerate's 4d8 + 15).
  const castHealingDice = phasePlan?.phase === "prepare" ? "" : spellCastHealingDice(spell?.id);
  const compositionRequired = !!composition;
  return {
    phase: { required: phasePlan?.phase === "prepare", visible: false },
    // Always shown: the caster spends the slot and the reaction and is named in the combat log, even when the
    // spell itself does not need it (a recorded cast, a spell without range or save).
    caster: { required: caster.required, visible: true },
    slot: { required: slot.required, visible: slot.visible },
    duration: {
      required: duration.policy === "manual",
      visible: duration.editable,
    },
    variant: { required: choiceRequired, visible: choices.length > 0 },
    composition: { required: compositionRequired, visible: compositionRequired },
    passenger: {
      required: false,
      visible: teleport?.available === true && teleport?.passenger?.available === true,
      maximum: teleport?.passenger?.maximum ?? null,
    },
    // Thunder Step (CAP-TELEPORT, lotto T2): the cell the caster reaches, a second point after the thunder's area.
    teleportDestination: {
      required: teleportStep?.available === true && !selectedAction,
      visible: teleportStep?.available === true && !selectedAction,
    },
    // A recorded cast names its targets in the combat log, when the GM picks them; it needs none.
    targets: {
      required: targetSelectionRequired && execution?.recordOnly !== true,
      visible: targetSelectionRequired,
      maximum: targeting.limit.maximum,
    },
    primaryTarget: {
      ...targeting.primaryTarget,
      visible: targeting.primaryTarget.required,
    },
    targetContext: {
      required: !!workflowContext,
      visible: !!workflowContext,
    },
    placement: {
      required: placement.policy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED,
      visible: placement.policy !== SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE,
      policy: placement.policy,
    },
    outcomes: {
      required: outcomeRequired,
      visible: outcomeRequired,
    },
    hp: {
      required: damageRequired || healingRequired,
      visible: damageRequired || healingRequired,
      mode: healing ? "healing" : "damage",
    },
    damage: {
      required: damageRequired,
      visible: damageRequired,
    },
    secondDamage: {
      required: secondDamageRequired,
      visible: secondDamageRequired,
    },
    primaryDamage: {
      required: primaryDamageRequired,
      visible: primaryDamageRequired,
      mode: "damage",
      // Nothing on a miss: the damage is asked only on a hit or a critical, as in the PC attack console.
      ...(primaryHit && primaryHit.onMiss !== "half" ? { onHitOnly: true } : {}),
    },
    healing: { required: healingRequired || !!castHealingDice, visible: healingRequired || !!castHealingDice,
      ...(castHealingDice ? { dice: castHealingDice } : {}) },
    temporaryHp: { required: !!temporaryHpDie, visible: !!temporaryHpDie, die: temporaryHpDie },
    automation: { required: false, visible: automation.available },
  };
}

function outcomeOptions({
  spell,
  phasePlan,
  selectedAction,
  saveOutcomes,
  workflowRule = null,
}) {
  if (spellPhaseAttackOutcomeRequired(phasePlan)) {
    const labels = {
      hit: "Colpito",
      miss: "Mancato",
      critical: "Critico",
    };
    return (phasePlan.attack.outcomes || [])
      .map((value) => text(value).toLocaleLowerCase("it"))
      .filter(Boolean)
      .map((value) => ({ value, label: labels[value] || value }));
  }
  const declaredAttackOutcomes = Array.isArray(selectedAction?.attack?.outcomes)
    ? selectedAction.attack.outcomes
    : [];
  if (declaredAttackOutcomes.length) {
    const labels = {
      hit: "Colpito",
      miss: "Mancato",
      critical: "Critico",
    };
    return declaredAttackOutcomes
      .map((value) => text(value).toLocaleLowerCase("it"))
      .filter(Boolean)
      .map((value) => ({ value, label: labels[value] || value }));
  }
  const castAttackOptions = spellAttackResolutionChoiceOptions(spell);
  if (castAttackOptions.length) return castAttackOptions;
  if (!saveOutcomes) return [];
  const labels = {
    passed: "Superato",
    failed: "Fallito",
    immune: "Immune",
  };
  const customLabels = workflowRule?.outcomeLabels && typeof workflowRule.outcomeLabels === "object"
    ? workflowRule.outcomeLabels
    : {};
  const declaredSaveOutcomes = Array.isArray(workflowRule?.outcomeOptions)
    ? workflowRule.outcomeOptions
    : ["passed", "failed", "immune"];
  return declaredSaveOutcomes
    .map((value) => text(value).toLocaleLowerCase("it"))
    .filter(Boolean)
    .map((value) => ({ value, label: customLabels[value] || labels[value] || value }));
}

function saveOutcomeOptions({ saveOutcomes, workflowRule }) {
  if (!saveOutcomes) return [];
  const labels = {
    passed: "Superato",
    failed: "Fallito",
    immune: "Immune",
  };
  const customLabels = workflowRule?.outcomeLabels && typeof workflowRule.outcomeLabels === "object"
    ? workflowRule.outcomeLabels
    : {};
  const declaredSaveOutcomes = Array.isArray(workflowRule?.outcomeOptions)
    ? workflowRule.outcomeOptions
    : ["passed", "failed", "immune"];
  return declaredSaveOutcomes
    .map((value) => text(value).toLocaleLowerCase("it"))
    .filter(Boolean)
    .map((value) => ({ value, label: customLabels[value] || labels[value] || value }));
}

const SAVE_ABILITY_LABELS = Object.freeze({
  str: "Forza",
  dex: "Destrezza",
  con: "Costituzione",
  int: "Intelligenza",
  wis: "Saggezza",
  cha: "Carisma",
});

function initialSaveDescriptor(castRules = [], choiceValue = "", fallbackAbility = "") {
  const rule = (Array.isArray(castRules) ? castRules : []).find((entry) => (
    entry?.zonePolicy?.initialResolution === "manual-save"
      && entry?.zonePolicy?.initialSave?.ability
  ));
  const ability = text(spellZoneInitialSaveForChoice(rule, choiceValue)?.ability || fallbackAbility).toLowerCase();
  if (!ability) return null;
  return {
    ability,
    label: SAVE_ABILITY_LABELS[ability] || ability,
    timing: "cast",
  };
}

function controlList({
  spell,
  teleport,
  phaseOptions: phases,
  phasePlan,
  targeting,
  placement,
  choices,
  workflowRule,
  workflowContext,
  composition,
  selectedAction,
  activeActions,
  saveOutcomes,
  automation,
}) {
  const controls = new Set();
  // The readied hold is the «Prepara» button, not a tab (lot T6b).
  if (phases.filter((option) => !option.readied).length > 1) controls.add("phase");
  if (Number(spell?.level) > 0) controls.add("slot-level");
  if (teleport?.available === true && teleport?.passenger?.available === true) {
    controls.add("passenger");
  }
  if (
    spell?.concentration === true
    || ["self", "caster"].includes(targeting.subjectMode)
    || placement.rules.some((rule) => ["caster", "caster-adjacent"].includes(rule.origin)
      || !!rule.range)
    || selectedAction?.requiresParentInstance === true
    || ["caster", "root"].includes(selectedAction?.rangeOrigin)
    || saveOutcomes
  ) {
    controls.add("caster");
  }
  if (
    targeting.mode === SPELL_UNIFIED_TARGETING_MODES.DISCRETE
    || targeting.confirmTargets
    || selectedAction?.requiresTargets === true
    || (selectedAction?.maxTargets || 0) > 0
  ) {
    controls.add("targets");
  }
  if (placement.required) controls.add("placement");
  if (choices.length) controls.add("rule-choice");
  if (workflowRule) controls.add("save-workflow");
  if (saveOutcomes) controls.add("save-outcomes");
  if (
    selectedAction?.capabilities.attack
    || (phasePlan?.readied!==true && getSpellAttackResolution(spell))
    || spellPhaseAttackOutcomeRequired(phasePlan)
  ) {
    controls.add("attack-outcomes");
  }
  if (workflowContext) controls.add("target-context");
  if (composition) controls.add("composition");
  if (automation.available) controls.add("automations");
  if (activeActions.length) controls.add("active-action");
  return CONTROL_ORDER.filter((control) => controls.has(control));
}

function executionDescriptor({
  spell,
  choiceValue = "",
  castContext = {},
  phasePlan,
  castRules,
  allAreaRules,
  boardTokenRule,
  actions,
  selectedAction,
  selectedActionRule,
  areaTransaction,
}) {
  const castHasHP = hasExplicitDamage({
    spell,
    phasePlan,
    boardTokenRule,
    actions,
    castRules,
    choiceValue,
  });
  const phaseHasHP = (phasePlan?.effects || []).some((effect) =>
    !!effect?.mechanics?.areaDamage
    || !!effect?.mechanics?.damage
    || !!effect?.mechanics?.ongoingDamage
  );
  const phaseResolutionHasHP = !!phasePlan?.resolution?.mechanics?.areaDamage
    || !!phasePlan?.resolution?.mechanics?.damage
    || !!phasePlan?.resolution?.mechanics?.damageReplacement
    || !!phasePlan?.resolution?.mechanics?.damageBonus;
  const activeActionHasHP = !!selectedAction?.capabilities?.hp
    || selectedAction?.requiresHPInput === true
    || selectedAction?.inputRequirements?.hp === true
    || selectedAction?.inputRequirements?.damage === true
    || selectedAction?.inputs?.hp === true
    || selectedAction?.inputs?.damage === true;
  const tokenHasHP = boardTokenRule?.hasHitPoints === true;
  const deferredHP = !!getSpellCastResolutionRule(spell)?.deferredHP
    || actions.some((action) => action.capabilities.hp);
  const hasHP = castHasHP
    || phaseHasHP
    || phaseResolutionHasHP
    || activeActionHasHP
    || tokenHasHP
    || deferredHP;
  const hasZones = hasPersistentArea(allAreaRules)
    && !allAreaRules.some((rule) => spellZoneChoiceIsInstant(rule, choiceValue))
    && !(phasePlan?.phase === "prepare" && phasePlan?.preparedExpiry);
  const hasTokens = !!boardTokenRule;
  const lanes = [SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE];
  if (areaTransaction) lanes.push(SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION);
  if (actions.length) lanes.push(SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION);
  const selectedLane = selectedAction
    ? SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION
    : areaTransaction
      ? SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION
      : SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE;
  const compositeUndo = areaTransaction || hasZones || hasTokens;
  const undoCapable = selectedLane === SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION
    || (selectedLane !== SPELL_UNIFIED_PANEL_LANES.ACTIVE_RESOLUTION
      && (selectedLane === SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE || compositeUndo));
  // A spell the plugin does not automate: the cast is recorded with what it spends (spellCastRecord.js). Its hold as a
  // readied spell is not (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md): the pill and the concentration on the caster, as any
  // hold's, so that Scorching Ray or Guiding Bolt, released in the attack console, can be readied.
  const recordOnly = selectedLane === SPELL_UNIFIED_PANEL_LANES.SPELL_LIFECYCLE
    && !selectedAction
    && isSpellCastRecordOnly(spell)
    && phasePlan?.readied !== true;
  return {
    lane: selectedLane,
    recordOnly,
    lanes: LANE_ORDER.filter((lane) => lanes.includes(lane)),
    requiresCompositeUndo: compositeUndo,
    undo: {
      capable: undoCapable,
      scope: compositeUndo ? "composite" : undoCapable ? "history" : "none",
    },
    hasHP,
    castHasHP,
    phaseHasHP: phaseHasHP || phaseResolutionHasHP,
    activeActionHasHP,
    deferredHP,
    tokenHasHP,
    hasZones,
    hasTokens,
    activeResolution: actions.length > 0,
    selectedActionId: selectedAction?.id || null,
    selectedActionRuleId: selectedActionRule?.id || null,
    castRuleIds: castRules.map((rule) => rule.id),
  };
}

export function buildSpellUnifiedPanelContract({
  spell: spellValue = null,
  spellId = "",
  phase = "",
  actionId = "",
  choiceValue = "",
  castContext = {},
} = {}) {
  const requestedSpell = resolveSpell(spellValue, spellId);
  // The readied hold (lot T6b): its cast context says so, so that its plan and its concentration are the hold's.
  if (requestedSpell && readiedPrepareRequested(requestedSpell, phase)) castContext = { ...(castContext || {}), readied: true, phase: "prepare" };
  const spell = spellForCastContext(requestedSpell, castContext);
  if (!spell) return null;

  const teleportRule = getSpellTeleportRule(spell,castContext);
  const teleport = teleportRule
    ? {
      available: true,
      spellId: teleportRule.spellId,
      rangeMeters: teleportRule.rangeMeters,
      destination: {
        required: true,
        source: "placement",
      },
      passenger: teleportRule.allowPassenger === true
        ? {
          available: true,
          optional: teleportRule.passenger?.optional !== false,
          maximum: Number(teleportRule.passenger?.maximum) || 1,
          requireCreature: teleportRule.passenger?.requireCreature === true,
          maxSizeRelation: teleportRule.passenger?.maxSizeRelation || null,
          maxDistanceMeters: teleportRule.passengerMaxDistanceMeters ?? null,
          adjacency: teleportRule.passenger?.adjacency || null,
          destinationPlacement: teleportRule.passenger?.destinationPlacement || null,
        }
        : { available: false, optional: true, maximum: 0 },
    }
    : null;
  // Thunder Step (CAP-TELEPORT, lotto T2): a teleport that is a step of the cast, after its area. Not a teleport spell:
  // its targets stay the thunder's, the passenger is a role of its own (D1).
  const teleportStepRule = teleportRule ? null : getSpellTeleportStepRule(spell);
  const teleportStep = teleportStepRule
    ? {
      available: true,
      spellId: teleportStepRule.spellId,
      rangeMeters: teleportStepRule.rangeMeters,
      destinationRuleId: teleportStepRule.destinationRuleId,
      excludePassengerFromArea: teleportStepRule.excludePassengerFromArea === true,
      passenger: {
        available: teleportStepRule.allowPassenger === true,
        optional: true,
        maximum: Number(teleportStepRule.passenger?.maximum) || 1,
        maxDistanceMeters: teleportStepRule.passengerMaxDistanceMeters ?? null,
        adjacency: teleportStepRule.passenger?.adjacency || null,
        maxSizeRelation: teleportStepRule.passenger?.maxSizeRelation || null,
      },
    }
    : null;

  const phases = phaseOptions(spell, phase);
  const selected = selectedPhase(phases, phase);
  const phasePlan = getSpellCastPhasePlan(
    spell,
    selected === "cast" ? "" : selected,
    castContext,
  );
  const castRules = getSpellAreaRules(spell.id, { triggerType: "cast" });
  // A variant may change the zone's own cast: Pyrotechnics' smoke asks no save.
  const presentationCastRules = phasePlan.phase === "prepare"
    ? []
    : castRules.map((rule) => ((rule.placementChoices || []).some((choice) => choice.id === text(choiceValue) && choice.zonePolicy)
      ? getSpellAreaRuleForPlacement(rule.id, text(choiceValue))
      : rule));
  const allAreaRules = getSpellAreaRules(spell.id);
  // The token is placed at release. The hold itself only enters the caster's concentration.
  const holdingToken = phasePlan.readied === true && !text(actionId);
  const boardTokenRule = holdingToken ? null : getSpellBoardTokenRule(spell);
  const boardTokenPlacementRule = holdingToken ? null : getSpellBoardTokenPlacementRule(spell);
  const actionEntries = mergeActionDeclarations(spell, boardTokenRule, presentationCastRules);
  const actions = actionEntries.map(actionDescriptor);
  const selectedAction = actions.find((action) => action.id === text(actionId)) || null;
  const selectedActionRule = selectedAction
    ? actionPlacementRule(selectedAction, choiceValue)
    : null;
  const areaPlacement = placementFor({
    castRules: presentationCastRules,
    boardTokenPlacementRule,
    selectedAction,
    choiceValue,
    phasePlan,
  });
  // A readied spell is held by its caster. Its targets and their rolls belong to the release.
  const holding=phasePlan.readied===true && !selectedAction;
  const workflowRule = holding ? null : getSpellSaveWorkflowRule(spell.id);
  const workflowContext = holding ? null : getSpellSaveWorkflowTargetContext(spell.id);
  const choices = {
    placement: sourcedChoiceOptions(getSpellAreaPlacementChoices(spell.id), "placement"),
    save: sourcedChoiceOptions(getSpellSaveWorkflowChoiceOptions(spell.id), "save"),
    area: sourcedChoiceOptions(getAreaSaveRuleChoices(spell), "area"),
    effect: effectChoiceOptions(spell),
  };
  const variantOptions = uniqueByKey([
    ...choices.save,
    ...choices.area,
    ...choices.effect,
  ].filter((choice) => text(choice?.value)), "value");
  const variantPresentation = variantChoicePresentation(spell, choices, variantOptions);
  const visibleChoiceOptions = uniqueByKey([
    ...choices.placement,
    ...variantPresentation.options,
  ], "value");
  const targeting = targetingDescriptor({
    spell,
    teleportRule,
    phasePlan,
    castRules: presentationCastRules,
    boardTokenPlacementRule,
    selectedAction,
    choiceValue,
    workflowRule,
    areaPlacement,
    slotLevel: integerOrNull(castContext?.slotLevel),
    characterLevel: integerOrNull(castContext?.characterLevel),
    castContext,
  });
  const saveOutcomes = saveOutcomeRequired({
    spell,
    phasePlan,
    castRules: presentationCastRules,
    selectedAction,
    workflowRule,
  });
  const outcomeOptionsValue = outcomeOptions({
    spell,
    phasePlan,
    selectedAction,
    saveOutcomes,
    workflowRule,
  });
  const saveOutcomeOptionsValue = saveOutcomeOptions({ saveOutcomes, workflowRule });
  // A workflow's ability is a save only when the panel asks for its outcome: without outcomes it is a placeholder
  // (Magic Missile, Revivify...), and custom labels are something else (Telekinesis's contest).
  const workflowSaveAbility = saveOutcomes && !workflowRule?.outcomeLabels?.failed ? workflowRule?.ability : "";
  // A spell with a later phase asks for its save in that phase: the smite's preparation has none.
  const initialSave = initialSaveDescriptor(
    presentationCastRules,
    choiceValue,
    workflowSaveAbility || (saveOutcomes || phases.length <= 1 ? spellCastSaveAbility(spell) : ""),
  );
  // Ice Knife: the outcome of its attack beside the burst's saves, as a prepared spell's attack in its resolution.
  const castPrimaryHit = phasePlan?.phase === "prepare" ? null : spellCastPrimaryHit(spell);
  const combinedAttackAndSave = (spellPhaseAttackOutcomeRequired(phasePlan) || !!castPrimaryHit)
    && saveOutcomes;
  const attackOptionsValue = castPrimaryHit
    ? ["hit", "critical", "miss"]
      .filter((value) => castPrimaryHit.outcomes.includes(value))
      .map((value) => ({ value, label: { hit: "Colpito", critical: "Critico", miss: "Mancato" }[value] }))
    : outcomeOptionsValue;
  const automation = automationDescriptor({ spell, phasePlan });
  const controls = controlList({
    spell,
    teleport,
    phaseOptions: phases,
    phasePlan,
    targeting,
    placement: areaPlacement,
    choices: visibleChoiceOptions,
    workflowRule,
    workflowContext,
    composition: boardTokenRule?.composition || null,
    selectedAction,
    activeActions: actions,
    saveOutcomes,
    automation,
  });
  const areaTransaction = hasAreaTransaction({
    spell,
    phasePlan,
    castRules: presentationCastRules,
    selectedAction,
    selectedActionRule,
  });
  const execution = executionDescriptor({
    spell,
    choiceValue,
    castContext,
    phasePlan,
    castRules: presentationCastRules,
    allAreaRules,
    boardTokenRule,
    actions,
    selectedAction,
    selectedActionRule,
    areaTransaction,
  });
  const duration = durationDescriptor(spell, castContext);
  const slot = slotDescriptor({ spell, workflowRule, selectedAction });
  const caster = casterDescriptor({
    spell,
    targeting,
    placement: areaPlacement,
    selectedAction,
    saveOutcomes,
  });
  const concentration = concentrationDescriptor({ spell, phasePlan });
  const zoneTrigger = zoneTriggerCapability(allAreaRules);
  const manualSpellEffect = manualSpellEffectCapability({
    spell,
    phasePlan,
    selectedAction,
    workflowContext,
  });
  const composition = boardTokenRule?.composition || null;
  const inputs = inputDescriptor({
    choiceValue,
    spell,
    teleport,
    teleportStep: phasePlan.phase === "prepare" ? null : teleportStep,
    phasePlan,
    duration,
    slot,
    caster,
    targeting,
    placement: areaPlacement,
    choices: variantPresentation.options,
    workflowContext,
    workflowRule,
    saveOutcomes,
    selectedAction,
    automation,
    execution,
    composition,
  });
  const compositionKey = text(composition?.key) || "composition";
  const selectedComposition = composition
    ? cloneValue(castContext?.[compositionKey] || null)
    : null;

  return immutable({
    spell: {
      id: text(spell.id),
      label: text(spell.displayName || spell.name || spell.id),
      level: Number(spell.level) || 0,
      concentration: spell.concentration === true,
    },
    presentation: {
      phase: {
        selected,
        options: phases,
        plan: {
          phase: text(phasePlan.phase),
          ...(phasePlan.readied === true ? { readied: true } : {}),
          subjectMode: text(phasePlan.subjectMode),
          useCatalogAutomation: phasePlan.useCatalogAutomation === true,
          concentrationAction: text(phasePlan.concentrationAction),
          attack: phasePlan.attack ? cloneValue(phasePlan.attack) : null,
          resolution: phasePlan.resolution ? cloneValue(phasePlan.resolution) : null,
        },
      },
      // The Ready action can hold this spell: the «Prepara» button beside the primary one (lot T6b, decision P1).
      readied: { available: spellReadiedPhaseAvailable(spell) },
      subjectMode: targeting.subjectMode,
      ...(teleport ? { teleport } : {}),
      ...(teleportStep && phasePlan.phase !== "prepare" ? { teleportStep } : {}),
      choice: text(choiceValue) || null,
      variant: {
        selected: variantPresentation.options.some((option) => (
          text(option.value) === text(choiceValue)
        )) ? text(choiceValue) : null,
        options: variantPresentation.options,
        required: inputs.variant.required,
        label: variantPresentation.label,
        placeholder: variantPresentation.placeholder,
        control: variantPresentation.control,
        preserveTargets: workflowRule?.preserveTargetsOnChoiceChange === true,
        // The variant only names a damage type (Destructive Wave): the panel keeps area, targets, outcomes and boxes.
        ...(spellCastDamagePartsTypeChoice(spell) ? { damageTypeOnly: true } : {}),
      },
      composition: composition
        ? {
          ...cloneValue(composition),
          key: compositionKey,
          visible: inputs.composition.visible,
          required: inputs.composition.required,
          selected: selectedComposition,
        }
        : {
          visible: false,
          required: false,
          selected: null,
        },
      duration,
      slot,
      caster,
      concentration,
      automation,
      targeting,
      outcomes: {
        mode: combinedAttackAndSave
          ? "attack-and-save"
          : spellPhaseAttackOutcomeRequired(phasePlan)
          || getSpellAttackResolution(spell)
          || selectedAction?.capabilities?.attack
          ? "attack"
          : "save",
        options: combinedAttackAndSave ? saveOutcomeOptionsValue : outcomeOptionsValue,
        ...(combinedAttackAndSave ? { attackOptions: attackOptionsValue } : {}),
        ...(initialSave
          ? { save: { ...initialSave, ...(spellCastSaveOnlyIfUnwilling(spell) ? { onlyIfUnwilling: true } : {}) } }
          : {}),
      },
      placement: areaPlacement,
      inputs,
      controls,
      choices,
      capabilities: {
        concentration: spell.concentration === true,
        automation,
        phases: phases.length > 1,
        placement: areaPlacement.available,
        saveOutcomes,
        activeActions: actions.length > 0,
        boardToken: !!boardTokenRule,
        zone: execution.hasZones,
        hp: execution.hasHP,
        zoneTrigger: zoneTrigger.available,
        undo: execution.undo,
        manualSpellEffect,
      },
      zoneTrigger,
      activeActions: actions,
    },
    execution,
  });
}

export const buildSpellUnifiedPanelModel = buildSpellUnifiedPanelContract;

function recordValue(value) {
  if (value instanceof Map) return Object.fromEntries(value.entries());
  return value && typeof value === "object" && !Array.isArray(value)
    ? cloneValue(value)
    : {};
}

function recordWithoutTeleportOutcome(value) {
  return Object.fromEntries(
    Object.entries(recordValue(value))
      .filter(([key]) => key !== "teleportOutcome"),
  );
}

function normalizedActiveConcentration(value) {
  if (!value || typeof value !== "object") return null;
  return cloneValue(value);
}

function normalizedExecutionGate(value) {
  if (!value || typeof value !== "object") {
    return { allowed: true, code: null, message: "" };
  }
  return {
    allowed: value.allowed !== false,
    code: text(value.code) || null,
    message: text(value.message),
  };
}

function normalizedActiveActionState(value) {
  if (typeof value === "string") {
    return {
      state: value || SPELL_PANEL_ACTIVE_ACTION_STATES.IDLE,
      instanceId: null,
      actionId: null,
      choiceValue: "",
      error: null,
    };
  }
  const state = value && typeof value === "object" ? value : {};
  return {
    state: text(state.state || state.status) || SPELL_PANEL_ACTIVE_ACTION_STATES.IDLE,
    instanceId: text(state.instanceId) || null,
    actionId: text(state.actionId) || null,
    choiceValue: text(state.choiceValue),
    error: text(state.error) || null,
  };
}

function optionalInteger(value) {
  if (value === null || value === undefined || text(value) === "") return null;
  return integerOrNull(value);
}

function inputValue(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  return cloneValue(value);
}

function normalizedFeedback(value) {
  if (typeof value === "string") {
    return {
      state: value ? SPELL_PANEL_FEEDBACK_STATES.INFO : SPELL_PANEL_FEEDBACK_STATES.IDLE,
      message: value,
      field: null,
    };
  }
  const feedback = value && typeof value === "object" ? value : {};
  const state = text(feedback.state || feedback.status)
    || SPELL_PANEL_FEEDBACK_STATES.IDLE;
  return {
    state,
    message: text(feedback.message),
    field: text(feedback.field) || null,
  };
}

function normalizedCommitState(value) {
  if (typeof value === "string") {
    return {
      state: value || SPELL_PANEL_COMMIT_STATES.IDLE,
      activationId: null,
      error: null,
    };
  }
  const commit = value && typeof value === "object" ? value : {};
  return {
    state: text(commit.state || commit.status) || SPELL_PANEL_COMMIT_STATES.IDLE,
    activationId: text(commit.activationId) || null,
    error: text(commit.error) || null,
  };
}

function normalizedUndoState(value) {
  if (typeof value === "string") {
    return {
      state: value || SPELL_PANEL_UNDO_STATES.UNAVAILABLE,
      available: value === SPELL_PANEL_UNDO_STATES.AVAILABLE,
      activationId: null,
      error: null,
    };
  }
  const undo = value && typeof value === "object" ? value : {};
  const state = text(undo.state || undo.status)
    || (undo.available === true
      ? SPELL_PANEL_UNDO_STATES.AVAILABLE
      : SPELL_PANEL_UNDO_STATES.UNAVAILABLE);
  return {
    state,
    available: undo.available === true || state === SPELL_PANEL_UNDO_STATES.AVAILABLE,
    activationId: text(undo.activationId) || null,
    error: text(undo.error) || null,
  };
}

function normalizedHpValues(value = {}, overrides = {}) {
  const source = value && typeof value === "object" ? value : {};
  const normalized = {
    hp: inputValue(overrides.hp !== undefined ? overrides.hp : source.hp),
    damage: inputValue(overrides.damage !== undefined ? overrides.damage : source.damage),
    healing: inputValue(overrides.healing !== undefined ? overrides.healing : source.healing),
  };
  if (overrides.graveHealing !== undefined || source.graveHealing !== undefined)
    normalized.graveHealing = inputValue(overrides.graveHealing !== undefined ? overrides.graveHealing : source.graveHealing);
  if (overrides.primaryDamage !== undefined || source.primaryDamage !== undefined) {
    normalized.primaryDamage = inputValue(
      overrides.primaryDamage !== undefined ? overrides.primaryDamage : source.primaryDamage,
    );
  }
  // The second part of a two-type damage (spellCastDamageParts); damage holds the first.
  if (overrides.secondDamage !== undefined || source.secondDamage !== undefined) {
    normalized.secondDamage = inputValue(
      overrides.secondDamage !== undefined ? overrides.secondDamage : source.secondDamage,
    );
  }
  if (overrides.temporaryHp !== undefined || source.temporaryHp !== undefined) {
    normalized.temporaryHp = inputValue(overrides.temporaryHp !== undefined ? overrides.temporaryHp : source.temporaryHp);
  }
  return normalized;
}

function contractPhase(contract, requestedPhase = "") {
  const options = contract?.presentation?.phase?.options || [];
  if (!options.length) return text(requestedPhase || contract?.presentation?.phase?.selected) || "cast";
  return selectedPhase(options, requestedPhase || contract?.presentation?.phase?.selected);
}

function contractSlotDefault(contract) {
  return optionalInteger(contract?.presentation?.slot?.default);
}

// A quick launch that opens the panel takes the saves as failed: every target without an outcome starts from it, and
// the GM marks only who passes. It never overwrites a choice.
export function withAssumedSaveOutcomes(session, contract, assumedOutcome = "") {
  const outcome = text(assumedOutcome);
  const outcomes = contract?.presentation?.outcomes;
  if (!outcome
    || contract?.presentation?.inputs?.outcomes?.required !== true
    || !["save", "attack-and-save"].includes(outcomes?.mode)
    || !(outcomes?.options || []).some((option) => option?.value === outcome)) {
    return session;
  }
  const current = session?.outcomes || {};
  const missing = (Array.isArray(session?.targetIds) ? session.targetIds : []).filter((id) => !current[id]);
  if (!missing.length) return session;
  return {
    ...session,
    outcomes: { ...current, ...Object.fromEntries(missing.map((id) => [id, outcome])) },
  };
}

export function createSpellPanelSession({
  monsterActionContext = null,
  monsterActionCompleted = false,
  contract = null,
  spellId = "",
  phase = "",
  activeActionId = "",
  activeInstanceId = "",
  activeActionState = null,
  actionId = "",
  casterId = "",
  enteredName = "",
  slotLevel,
  variant = "",
  choiceValue = "",
  castContext = {},
  applyAutomatedConditions = true,
  requestedConcentration = false,
  activeConcentration = null,
  readiedRelease = null,
  durationTurns,
  targetIds = [],
  passengerId = "",
  stepPassengerId = "",
  teleportDestination = null,
  ignoreTargetLimit = false,
  rangeRefusedIds = [],
  rangeOverrideIds = [],
  ignoredDefenses = {},
  primaryTargetId = "",
  outcomes = {},
  attackOutcome = "",
  targetContext = {},
  placement = null,
  hpValues = {},
  sharedHp = {},
  hpValue,
  damageValue,
  primaryDamageValue,
  healingValue,
  triggerRuntime = null,
  feedback = null,
  commitState = null,
  undoState = null,
  executionGate = null,
} = {}) {
  const resolvedSpellId = text(spellId || contract?.spell?.id);
  const actionContext = monsterActionContext == null ? null : normalizeMonsterActionContext(monsterActionContext, { casterId: text(casterId), spellId: resolvedSpellId });
  if (monsterActionContext != null && !actionContext) throw new Error("monster-action-context-invalid");
  const resolvedSlot = slotLevel === undefined
    ? contractSlotDefault(contract)
    : optionalInteger(slotLevel);
  const resolvedDuration = durationTurns === undefined
    ? optionalInteger(contract?.presentation?.duration?.defaultTurns)
    : optionalInteger(durationTurns);
  const resolvedVariant = text(variant || choiceValue)
    || text(contract?.presentation?.variant?.options?.[0]?.value);
  // Thunder Step (CAP-TELEPORT, lotto T2): the creature that travels with the caster is never one of the thunder's
  // targets (D1), whoever selected it there.
  const stepPassenger = text(stepPassengerId);
  const stepDestination = Number.isFinite(Number(teleportDestination?.x)) && Number.isFinite(Number(teleportDestination?.y))
    ? { x: Number(teleportDestination.x), y: Number(teleportDestination.y) }
    : null;
  const holding=contract?.presentation?.phase?.plan?.readied===true && !text(activeActionId || actionId);
  const sessionOutcomes = holding ? {} : recordValue(outcomes);
  if (stepPassenger) delete sessionOutcomes[stepPassenger];
  return immutable({
    spellId: resolvedSpellId,
    ...(actionContext ? { monsterActionContext: actionContext, monsterActionCompleted: monsterActionCompleted === true } : {}),
    phase: contractPhase(contract, phase),
    activeActionId: text(activeActionId || actionId),
    activeInstanceId: text(activeInstanceId),
    activeActionState: normalizedActiveActionState(activeActionState),
    casterId: text(casterId),
    enteredName: text(enteredName || contract?.spell?.label),
    slotLevel: resolvedSlot,
    variant: resolvedVariant,
    castContext: readiedSessionCastContext(contract, recordWithoutTeleportOutcome(castContext)),
    applyAutomatedConditions: applyAutomatedConditions !== false,
    requestedConcentration: requestedConcentration === true,
    activeConcentration: normalizedActiveConcentration(activeConcentration),
    // The release of a readied spell (lot T6c): the hold this cast ends, with the reaction instead of a slot.
    readiedRelease: text(readiedRelease?.instanceId) ? { instanceId: text(readiedRelease.instanceId) } : null,
    targetIds: holding ? [] : unique(targetIds).filter((id) => !stepPassenger || id !== stepPassenger),
    passengerId: text(passengerId),
    stepPassengerId: stepPassenger,
    teleportDestination: stepDestination,
    ignoreTargetLimit: ignoreTargetLimit === true,
    // The exception to the range: a target refused once, then chosen again (spell-unified-panel.js).
    rangeRefusedIds: unique(rangeRefusedIds),
    rangeOverrideIds: unique(rangeOverrideIds),
    // The damage defenses the GM ignores in this cast: { targetId: [type] } (spellDamageDefenseCore.js).
    ignoredDefenses: recordValue(ignoredDefenses),
    primaryTargetId: holding ? "" : text(primaryTargetId),
    outcomes: sessionOutcomes,
    attackOutcome: holding ? "" : text(attackOutcome).toLocaleLowerCase("it"),
    targetContext: holding ? {} : recordValue(targetContext),
    placement: placement && typeof placement === "object" ? cloneValue(placement) : null,
    durationTurns: resolvedDuration,
    hpValues: normalizedHpValues(hpValues, {
      hp: hpValue,
      damage: damageValue,
      primaryDamage: primaryDamageValue,
      healing: healingValue,
    }),
    sharedHp: { policy: sharedHp?.policy === "per-token" ? "per-token" : "once",
      chosenTargetIds: recordValue(sharedHp?.chosenTargetIds) },
    triggerRuntime: triggerRuntime && typeof triggerRuntime === "object"
      ? cloneValue(triggerRuntime)
      : null,
    feedback: normalizedFeedback(feedback),
    commitState: normalizedCommitState(commitState),
    undoState: normalizedUndoState(undoState),
    executionGate: normalizedExecutionGate(executionGate),
  });
}

export function updateSpellPanelSession(session, patch = {}) {
  const current = createSpellPanelSession(session || {});
  return createSpellPanelSession({
    ...current,
    ...patch,
    castContext: patch.castContext === undefined
      ? current.castContext
      : recordWithoutTeleportOutcome({
        ...recordValue(current.castContext),
        ...recordValue(patch.castContext),
      }),
    hpValues: patch.hpValues === undefined ? current.hpValues : patch.hpValues,
    passengerId: patch.passengerId === undefined ? current.passengerId : patch.passengerId,
    targetIds: patch.targetIds === undefined ? current.targetIds : patch.targetIds,
    outcomes: patch.outcomes === undefined ? current.outcomes : patch.outcomes,
    attackOutcome: patch.attackOutcome === undefined
      ? current.attackOutcome
      : patch.attackOutcome,
    targetContext: patch.targetContext === undefined
      ? current.targetContext
      : patch.targetContext,
  });
}

function allowedValues(values) {
  return Array.isArray(values)
    ? values.map((value) => text(value)).filter(Boolean)
    : [];
}

function validCasterId(casterId, contract, validCasterIds) {
  const id = text(casterId);
  if (!id) return false;
  const allowed = allowedValues(validCasterIds);
  return allowed.length === 0 || allowed.includes(id);
}

function validSlotLevel(slotLevel, contract, validSlotLevels) {
  const value = optionalInteger(slotLevel);
  if (value === null) return false;
  const explicit = Array.isArray(validSlotLevels)
    ? validSlotLevels.map((entry) => optionalInteger(entry)).filter((entry) => entry !== null)
    : [];
  if (explicit.length > 0) return explicit.includes(value);
  const options = contract?.presentation?.slot?.options || [];
  return options.length > 0 && options.some((option) => Number(option.value) === value);
}

function resetRuntimeState(current) {
  return {
    ...current,
    activeActionId: "",
    activeInstanceId: "",
    activeActionState: normalizedActiveActionState(null),
    targetIds: [],
    passengerId: "",
    stepPassengerId: "",
    teleportDestination: null,
    ignoreTargetLimit: false,
    rangeRefusedIds: [],
    rangeOverrideIds: [],
    ignoredDefenses: {},
    primaryTargetId: "",
    outcomes: {},
    attackOutcome: "",
    targetContext: {},
    placement: null,
    hpValues: { hp: null, damage: null, healing: null },
    sharedHp: { policy: "once", chosenTargetIds: {} },
    triggerRuntime: null,
    activeConcentration: null,
    feedback: normalizedFeedback(null),
    commitState: normalizedCommitState(null),
    undoState: normalizedUndoState(null),
    executionGate: normalizedExecutionGate(null),
  };
}

function transitionSession(currentSession, contract, {
  phase = "",
  activeActionId = "",
  activeInstanceId = "",
  activeActionState = null,
  variant = "",
  resetDuration = false,
  resetSlot = false,
  validCasterIds = [],
  validSlotLevels = [],
  resetCastContext = false,
  preserveTargets = false,
} = {}) {
  const current = createSpellPanelSession(currentSession || {});
  const next = resetRuntimeState(current);
  const casterId = validCasterId(current.casterId, contract, validCasterIds)
    ? current.casterId
    : "";
  const slotLevel = resetSlot
    ? contractSlotDefault(contract)
    : validSlotLevel(current.slotLevel, contract, validSlotLevels)
      ? current.slotLevel
      : contractSlotDefault(contract);
  return createSpellPanelSession({
    contract,
    ...next,
    spellId: text(contract?.spell?.id || current.spellId),
    phase: contractPhase(contract, phase),
    activeActionId: text(activeActionId),
    activeInstanceId: text(activeInstanceId),
    activeActionState: normalizedActiveActionState(activeActionState),
    casterId,
    enteredName: text(contract?.spell?.label || current.enteredName),
    slotLevel,
    variant: text(variant),
    targetIds: preserveTargets ? current.targetIds : next.targetIds,
    passengerId: preserveTargets ? current.passengerId : next.passengerId,
    stepPassengerId: preserveTargets ? current.stepPassengerId : next.stepPassengerId,
    teleportDestination: preserveTargets ? current.teleportDestination : next.teleportDestination,
    primaryTargetId: preserveTargets ? current.primaryTargetId : next.primaryTargetId,
    castContext: {
      ...(resetCastContext ? {} : recordValue(current.castContext)),
      phase: contractPhase(contract, phase),
      ...(slotLevel === null || slotLevel === undefined ? {} : { slotLevel }),
    },
    durationTurns: resetDuration
      ? optionalInteger(contract?.presentation?.duration?.defaultTurns)
      : current.durationTurns,
  });
}

export function changeSpellPanelSpell(session, contract, options = {}) {
  return transitionSession(session, contract, {
    ...options,
    phase: contract?.presentation?.phase?.selected,
    activeActionId: "",
    variant: "",
    resetDuration: true,
    resetSlot: true,
    resetCastContext: true,
  });
}

export function changeSpellPanelPhase(session, contract, phase, options = {}) {
  return transitionSession(session, contract, {
    ...options,
    phase,
    activeActionId: "",
    variant: "",
  });
}

export function changeSpellPanelActiveAction(session, contract, actionId, options = {}) {
  return transitionSession(session, contract, {
    ...options,
    phase: contract?.presentation?.phase?.selected,
    activeActionId: actionId,
    variant: "",
  });
}

export function changeSpellPanelVariant(session, contract, variant, options = {}) {
  return transitionSession(session, contract, {
    ...options,
    phase: contract?.presentation?.phase?.selected,
    activeActionId: contract?.execution?.selectedActionId || "",
    variant,
    preserveTargets: contract?.presentation?.variant?.preserveTargets === true,
  });
}

export function transitionSpellPanelSession(session, event = {}) {
  const type = text(event.type);
  if (type === "spell") return changeSpellPanelSpell(session, event.contract, event);
  if (type === "phase") return changeSpellPanelPhase(
    session,
    event.contract,
    event.phase,
    event,
  );
  if (type === "active-action") return changeSpellPanelActiveAction(
    session,
    event.contract,
    event.actionId,
    event,
  );
  if (type === "variant") return changeSpellPanelVariant(
    session,
    event.contract,
    event.variant,
    event,
  );
  return updateSpellPanelSession(session, event.patch || {});
}

function hasSessionValue(value, field = null) {
  const type = text(field?.type || field?.valueType || field?.inputType).toLocaleLowerCase("it");
  if (["text", "select", "string", "enum"].includes(type)) {
    return typeof value === "string" && value.trim() !== "";
  }
  if (["number", "integer", "numeric"].includes(type)) {
    return (typeof value === "number" && Number.isFinite(value))
      || (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)));
  }
  if (["boolean", "checkbox"].includes(type)) {
    return value === true || value === false || value === "true" || value === "false";
  }
  // Trasformazioni, lotto W7: a form (its snapshot) is a value of its own.
  if (["structured", "object", "record", "json", "transformation-form"].includes(type)) {
    return !!value
      && typeof value === "object"
      && Object.keys(value).length > 0;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string") return value.trim() !== "" && Number.isFinite(Number(value));
  return value !== null && value !== undefined;
}

function optionContains(options, value) {
  return Array.isArray(options)
    && options.some((option) => String(option?.value) === String(value));
}

function initialZoneResolutionMayHaveNoTargets(contract, targetIds = []) {
  const targeting = contract?.presentation?.targeting || {};
  const placementRules = Array.isArray(contract?.presentation?.placement?.rules)
    ? contract.presentation.placement.rules
    : [];
  return targetIds.length === 0
    && contract?.execution?.hasZones === true
    && targeting.mode === SPELL_UNIFIED_TARGETING_MODES.GEOMETRIC
    && targeting.confirmTargets !== true
    && placementRules.some((rule) => rule?.kind === "zone");
}

function placedDamageCastMayHaveNoTargets(contract) {
  const placementRules = Array.isArray(contract?.presentation?.placement?.rules)
    ? contract.presentation.placement.rules
    : [];
  return spellPlacedDamageCastAllowsEmptyTargets({
    sourceKind: "cast",
    phase: contract?.presentation?.phase?.selected,
    activeActionId: contract?.execution?.selectedActionId,
    damageRequired: contract?.presentation?.inputs?.damage?.required === true,
    targeting: contract?.presentation?.targeting,
    rule: placementRules[0],
  });
}

function emptyPlacedDamageCast(contract, targetIds = []) {
  return targetIds.length === 0 && placedDamageCastMayHaveNoTargets(contract);
}

function outcomeFor(outcomes, targetId) {
  return outcomes && typeof outcomes === "object"
    ? outcomes[targetId]
    : null;
}

function targetContextComplete(contextContract, targetIds, targetContext, outcomes = {}) {
  const fields = Array.isArray(contextContract?.fields)
    ? contextContract.fields
    : [];
  if (!fields.length) return true;
  return targetIds.every((targetId) => {
    const values = targetContext?.[targetId];
    return fields.every((field) => !spellTargetContextFieldRequired(
      field,
      values || {},
      outcomes?.[targetId],
    ) || hasSessionValue(values?.[field.id], field));
  });
}

function placementView(contract, session) {
  const descriptor = contract?.presentation?.placement || {
    available: false,
    policy: SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE,
  };
  const policy = descriptor.policy || (
    descriptor.required
      ? SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED
      : descriptor.available
        ? SPELL_PANEL_PLACEMENT_POLICIES.OPTIONAL
        : SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE
  );
  const runtime = session?.placement && typeof session.placement === "object"
    ? session.placement
    : null;
  const choices = Array.isArray(descriptor.choices)
    ? cloneValue(descriptor.choices)
    : [];
  const choice = text(runtime?.ruleChoice || session?.variant || descriptor.choice);
  const runtimeState = text(runtime?.state || runtime?.status);
  const confirmed = policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC
    || runtime?.confirmed === true
    || runtimeState === "confirmed";
  const pending = runtimeState === "pending" || runtimeState === "loading";
  const cancelled = runtimeState === "cancelled";
  const stale = runtimeState === "stale";
  const state = policy === SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE
    ? "unavailable"
    : policy === SPELL_PANEL_PLACEMENT_POLICIES.AUTOMATIC
      ? "automatic"
      : pending
        ? "pending"
        : stale
          ? "stale"
          : cancelled
            ? "cancelled"
            : ["error", "failed"].includes(runtimeState)
              ? "failed"
              : confirmed
                ? "confirmed"
                : "idle";
  return {
    available: descriptor.available === true,
    policy,
    state,
    pending,
    confirmed,
    requestId: text(runtime?.requestId) || null,
    targetLocked: runtime?.targetLocked === true,
    // Modifica bersagli: the confirmed area stays, its targets chosen by hand.
    ...(runtime?.targetsEdited === true ? { targetsEdited: true } : {}),
    required: policy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED,
    choice,
    choices,
    choiceRequired: choices.length > 0,
    rules: cloneValue(descriptor.rules || []),
    mode: descriptor.mode || "none",
    kind: descriptor.rules?.[0]?.kind || null,
    batchIndex: Math.max(0, Math.floor(Number(runtime?.batchIndex) || 0)),
    batchTotal: Math.max(0, Math.floor(Number(runtime?.batchTotal) || 0)),
    preview: runtime?.preview ? cloneValue(runtime.preview) : null,
    error: text(runtime?.error) || null,
  };
}

function validationFor(contract, session, placement) {
  if (!contract) {
    return {
      valid: false,
      firstInvalidField: "spell",
      errors: ["spell-required"],
    };
  }
  const inputs = contract.presentation.inputs || {};
  const errors = [];
  const add = (field, error = `${field}-invalid`) => {
    if (!errors.some((entry) => entry.field === field)) errors.push({ field, error });
  };
  if (session.executionGate?.allowed === false) {
    add("execution", session.executionGate.code || "workflow-unavailable");
  }
  if (session.spellId && session.spellId !== contract.spell.id) {
    add("spell", "spell-mismatch");
  }
  if (inputs.caster?.required && !session.casterId) add("caster", "caster-required");
  if (inputs.slot?.required && !optionContains(
    contract.presentation.slot.options,
    session.slotLevel,
  )) add("slot-level", "slot-level-invalid");
  if (inputs.duration?.required && !hasSessionValue(session.durationTurns)) {
    add("duration", "duration-required");
  }
  if (inputs.variant?.required && !optionContains(
    contract.presentation.variant.options,
    session.variant,
  )) add("variant", "variant-required");
  if (inputs.composition?.required) {
    const key = text(contract.presentation.composition?.key) || "composition";
    const value = session.castContext?.[key];
    if (!value) add("composition", "composition-required");
    else if (!validateAnimatedObjectComposition(value, { slotLevel: session.slotLevel }).valid) {
      add("composition", "composition-invalid");
    }
  }
  if (placement.choiceRequired && !optionContains(placement.choices, placement.choice)) {
    add("rule-choice", "choice-required");
  }
  const postPlacementTargeting = contract.presentation.targeting?.selectionMode === "post-placement";
  if (postPlacementTargeting && inputs.placement?.required && !placement.confirmed) {
    add("placement", "placement-required");
  }
  if (inputs.targets?.required
    && session.targetIds.length < 1
    && !placedDamageCastMayHaveNoTargets(contract)) {
    add("targets", "targets-required");
  }
  if (inputs.passenger?.visible
    && session.passengerId
    && !session.targetIds.includes(session.passengerId)) {
    add("passenger", "passenger-invalid");
  }
  const targetingCapacity = applyTargetingLimitState(
    contract.presentation?.targeting?.limit || {
      maximum: inputs.targets?.maximum,
    },
    {
      ignoreTargetLimit: session.ignoreTargetLimit === true,
      targetIds: session.targetIds,
    },
  );
  if (targetingCapacity.exceeded) {
    add("targets", "target-limit-exceeded");
  }
  if (inputs.primaryTarget?.required && (
    !session.primaryTargetId || !session.targetIds.includes(session.primaryTargetId)
  )) {
    add("primary-target", "primary-target-required");
  }
  if (inputs.targetContext?.required && !targetContextComplete(
    contract.presentation.targeting?.workflow?.context,
    session.targetIds,
    session.targetContext,
    session.outcomes,
  )) add("target-context", "target-context-required");
  // Magic Missile: every dart needs a target, with its damage written on it.
  if (contract.spell?.id === MAGIC_MISSILE_SPELL_ID
    && session.targetIds.length
    && !magicMissileDartAllocation({
      targetIds: session.targetIds,
      targetContexts: session.targetContext,
      slotLevel: session.slotLevel,
    }).valid) add("darts", "magic-missile-darts");
  // Mass Heal: the boxes written are whole numbers. The 700 depend on the targets' hit points (a box stops at what its
  // target misses): the target view counts them in red, the area command refuses a sum beyond them.
  if (contract.spell?.id === MASS_HEAL_SPELL_ID
    && session.targetIds.length
    && massHealAllocation({
      targetIds: session.targetIds,
      targetContexts: session.targetContext,
    }).invalidIds.length) add("shares", "mass-heal-shares");
  if (!postPlacementTargeting && inputs.placement?.required && !placement.confirmed) {
    add("placement", "placement-required");
  }
  // Thunder Step (CAP-TELEPORT, lotto T2): after the thunder's area, the cell the caster reaches.
  if (inputs.teleportDestination?.required && !session.teleportDestination) {
    add("teleportDestination", "teleport-destination-required");
  }
  const preparedHailMiss = contract?.spell?.id === "phb2014-raffica-di-spine"
    && contract?.presentation?.phase?.selected === "resolve"
    && session.attackOutcome === "miss";
  if (inputs.outcomes?.required) {
    const outcomeMode = contract.presentation.outcomes?.mode;
    const attackOutcomes = ["attack", "attack-and-save"].includes(outcomeMode);
    if (attackOutcomes) {
      if (!hasSessionValue(session.attackOutcome, { type: "text" })) {
        add("outcomes", "outcomes-required");
      }
    }
    if (outcomeMode !== "attack"
      && !preparedHailMiss
      && session.targetIds.some((id) => !outcomeFor(session.outcomes, id))) {
      add("outcomes", "outcomes-required");
    }
  }
  const damageAsked = !preparedHailMiss
    && !spellCastSparesEveryTarget(contract?.spell?.id, session.targetIds, session.outcomes)
    && !initialZoneResolutionMayHaveNoTargets(contract, session.targetIds)
    && !emptyPlacedDamageCast(contract, session.targetIds);
  if (inputs.damage?.required && damageAsked && !hasSessionValue(session.hpValues.damage)) {
    add("damage", "damage-required");
  }
  // Two types in one damage: both boxes, as the dice of both parts are rolled.
  if (inputs.secondDamage?.required && damageAsked && !hasSessionValue(session.hpValues.secondDamage)) {
    add("secondDamage", "second-damage-required");
  }
  if (inputs.primaryDamage?.required
    && (inputs.primaryDamage.onHitOnly !== true || ["hit", "critical"].includes(text(session.attackOutcome)))
    && !hasSessionValue(session.hpValues.primaryDamage)) {
    add("primaryDamage", "primary-damage-required");
  }
  if (inputs.healing?.required && !hasSessionValue(session.hpValues.healing)) {
    add("healing", "healing-required");
  }
  // The die's roll, within what the die can give (False Life: 1–4; Bear's Endurance: 2–12).
  if (inputs.temporaryHp?.required) {
    const range = spellCastTemporaryHpRollRange(inputs.temporaryHp.die);
    const roll = Number(session.hpValues?.temporaryHp);
    if (!range || !hasSessionValue(session.hpValues?.temporaryHp) || !Number.isInteger(roll) || roll < range.min || roll > range.max) {
      add("temporaryHp", "temporary-hp-required");
    }
  }
  return {
    valid: errors.length === 0,
    firstInvalidField: errors[0]?.field || null,
    errors: errors.map((entry) => entry.error),
  };
}

function visibleControlsFor(contract, session, placement) {
  if (!contract) return [];
  const controls = new Set(contract.presentation.controls || []);
  const inputs = contract.presentation.inputs || {};
  const addInputControl = (field, control = field) => {
    if (inputs[field]?.visible) controls.add(control);
  };
  addInputControl("duration");
  if (contract.presentation.concentration?.required) controls.add("concentration");
  addInputControl("passenger");
  addInputControl("teleportDestination", "teleport-destination");
  addInputControl("targets");
  addInputControl("primaryTarget", "primary-target");
  addInputControl("variant");
  addInputControl("composition");
  if (placement.available) controls.add("placement");
  addInputControl("targetContext", "target-context");
  addInputControl("outcomes", "save-outcomes");
  if (emptyPlacedDamageCast(contract, session.targetIds)) controls.delete("damage");
  else addInputControl("damage");
  addInputControl("primaryDamage");
  addInputControl("healing");
  if (contract.presentation.capabilities?.manualSpellEffect?.available) {
    controls.add("manual-effect");
  }
  if (contract.execution?.undo?.capable && session.undoState?.available) controls.add("undo");
  // A release (lot T6c): its caster and its slot are the hold's.
  if (session.readiedRelease) {
    controls.delete("caster");
    controls.delete("slot-level");
  }
  return CONTROL_ORDER.filter((control) => controls.has(control));
}

function primaryActionFor(contract, session, validation, placement, activeAction) {
  if (!contract) {
    return {
      id: "select-spell",
      label: "Seleziona un incantesimo",
      disabled: true,
    };
  }
  const execution = contract?.execution || {};
  const inputs = contract?.presentation?.inputs || {};
  const isBoardTokenCast = execution.hasTokens === true
    && placement?.mode === "board-token"
    && !activeAction;
  const isAuraCast = execution.hasZones === true
    && placement?.kind === "aura"
    && !activeAction;
  const isZoneCast = execution.hasZones === true
    && !isAuraCast
    && !activeAction;

  const applyLabel = () => {
    if (execution.recordOnly === true) return "Registra lancio";
    if (isBoardTokenCast && contract?.spell?.id === "xanathar-stretta-della-terra-di-maximilian") {
      return "Crea mano e afferra";
    }
    if (isBoardTokenCast) return "Crea pedina";
    if (isAuraCast) return "Applica aura";
    if (isZoneCast && !(
      inputs.targets?.visible === true
      || inputs.outcomes?.visible === true
      || inputs.damage?.visible === true
      || inputs.healing?.visible === true
    )) return "Crea zona";
    if (isZoneCast && placement.policy === SPELL_PANEL_PLACEMENT_POLICIES.OPTIONAL
      && placement.state !== "confirmed") {
      return "Usa senza placement";
    }
    if (isZoneCast && placement.state === "confirmed") return "Crea zona e applica";
    if (isZoneCast && placement.policy === SPELL_PANEL_PLACEMENT_POLICIES.REQUIRED) {
      return "Crea zona e applica";
    }
    return "Applica incantesimo";
  };

  if (session.monsterActionContext && session.monsterActionCompleted) {
    return { id: "unavailable", label: "Azione risolta — riapri Spellcasting", disabled: true };
  }
  const commitState = session.commitState?.state;
  if (commitState === SPELL_PANEL_COMMIT_STATES.COMMITTING) {
    return { id: "commit", label: execution.recordOnly === true ? "Registrazione in corso" : "Applicazione in corso", disabled: true };
  }
  if (commitState === SPELL_PANEL_COMMIT_STATES.COMMITTED) {
    return { id: "apply", label: execution.recordOnly === true ? "Registra di nuovo" : "Applica di nuovo", disabled: false };
  }
  if (placement.pending) {
    return { id: "placement", label: "Placement in corso", disabled: true };
  }
  if (validation.firstInvalidField === "execution") {
    return {
      id: "unavailable",
      label: session.executionGate?.message || "Workflow dedicato richiesto",
      disabled: true,
    };
  }
  if (validation.firstInvalidField === "placement") {
    const isTeleportCast = isTeleportSpell(contract?.spell?.id);
    return {
      id: "place",
      label: isTeleportCast
        ? "Posiziona destinazione"
        // Animate Objects: its objects are placed one at a time, never an area.
        : contract?.presentation?.composition?.required
          ? "Posiziona oggetti"
        : isBoardTokenCast
          ? "Posiziona pedina"
          : "Posiziona area",
      disabled: false,
    };
  }
  if (validation.firstInvalidField === "teleportDestination") {
    return { id: "teleport-destination", label: "Scegli destinazione", disabled: false };
  }
  if (!validation.valid) {
    return {
      id: "complete",
      label: spellPanelValidationMessage(validation.firstInvalidField),
      disabled: true,
    };
  }
  if (session.triggerRuntime) {
    return { id: "resolve-trigger", label: "Risolvi trigger", disabled: false };
  }
  if (activeAction) {
    return {
      id: "resolve-active-action",
      label: activeAction.buttonLabel || activeAction.label || "Risolvi azione",
      disabled: false,
    };
  }
  // A readied spell goes off (lot T6c): «Rilascia», with the reaction.
  if (session.readiedRelease) return { id: "apply", label: READIED_SPELL_RELEASE_LABEL, disabled: false };
  if (contract.presentation.phase?.selected === "prepare") {
    // A spell that can also be cast at once names its own preparation (CAP-ORIGIN, Freezing Sphere: "Trattieni il globo").
    const phaseOptions = Array.isArray(contract.presentation.phase.options) ? contract.presentation.phase.options : [];
    const named = phaseOptions.some((option) => option?.value === "cast")
      ? phaseOptions.find((option) => option?.value === "prepare")?.label
      : "";
    return { id: "prepare", label: named || "Prepara incantesimo", disabled: false };
  }
  if (execution.lane === SPELL_UNIFIED_PANEL_LANES.AREA_TRANSACTION
    && session.targetIds.length > 0
    && !isZoneCast
    && !isAuraCast
    && !isBoardTokenCast) {
    const count = session.targetIds.length;
    return {
      id: "apply",
      label: count === 1 ? "Applica a 1 bersaglio" : `Applica a ${count} bersagli`,
      disabled: false,
    };
  }
  return { id: "apply", label: applyLabel(), disabled: false };
}

function summaryFor(contract, session, placement, activeAction) {
  if (!contract) {
    return {
      title: "Nessun incantesimo selezionato",
      lines: [],
      text: "Seleziona un incantesimo dal catalogo",
    };
  }
  const phase = contract.presentation.phase?.options?.find(
    (option) => option.value === contract.presentation.phase.selected,
  );
  const lines = [
    session.readiedRelease ? "Rilascio" : phase?.label || contract.presentation.phase.selected,
    `${session.targetIds.length} bersagli`,
  ];
  if (placement.policy !== SPELL_PANEL_PLACEMENT_POLICIES.UNAVAILABLE) {
    const placementState = {
      idle: "da posizionare",
      pending: "in corso",
      confirmed: "confermata",
      cancelled: "annullata",
      stale: "da rinnovare",
      failed: "da riprovare",
      automatic: "gestita automaticamente",
    }[placement.state] || placement.state;
    lines.push(`Area ${placementState}`);
  }
  if (session.primaryTargetId) lines.push("Bersaglio primario selezionato");
  if (activeAction) lines.push("Azione attiva selezionata");
  if (session.executionGate?.allowed === false) {
    lines.push(session.executionGate.message || "Workflow dedicato richiesto");
  }
  return {
    title: contract.spell.label,
    lines,
    text: [contract.spell.label, ...lines].join(" · "),
  };
}

export function buildSpellPanelViewModel(contract, sessionValue = {}) {
  const session = createSpellPanelSession({
    ...(sessionValue || {}),
    contract,
  });
  const placement = placementView(contract, session);
  const validation = validationFor(contract, session, placement);
  const activeActionId = text(
    session.activeActionId || contract?.execution?.selectedActionId,
  );
  const activeAction = activeActionId
    ? contract?.presentation?.activeActions?.find((action) => action.id === activeActionId) || null
    : null;
  const primaryAction = primaryActionFor(
    contract,
    session,
    validation,
    placement,
    activeAction,
  );
  // «Prepara» beside the primary button on a spell the Ready action can hold, «Lancia» back from its hold (lot T6b).
  const readiedActive = contract?.presentation?.phase?.selected === "prepare" && session.castContext?.readied === true;
  const readied = contract?.presentation?.readied?.available === true && !activeAction && !session.triggerRuntime
    && !session.monsterActionContext && !session.readiedRelease
    ? {
      visible: true,
      active: readiedActive,
      phase: readiedActive ? "cast" : "prepare",
      label: readiedActive ? "Lancia" : "Prepara",
      title: readiedActive
        ? "Torna al lancio: bersagli ed esiti ora"
        : "Azione preparata: si lancia ora, lo slot si spende, la concentrazione lo trattiene; si rilascia con la reazione",
    }
    : { visible: false };
  const undoCapable = contract?.execution?.undo?.capable === true;
  const undoAvailable = session.undoState?.available === true;
  const view = {
    spell: contract
      ? {
        label: contract.spell.label,
        level: contract.spell.level,
        concentration: contract.spell.concentration,
      }
      : null,
    phase: contract?.presentation?.phase || null,
    subjectMode: contract?.presentation?.subjectMode || "none",
    activeAction,
    controls: visibleControlsFor(contract, session, placement),
    primaryAction,
    readied,
    // A readied spell going off (lot T6c): the footer says «Rilascia» from the start, the area still to place.
    readiedRelease: !!session.readiedRelease,
    disabled: primaryAction.disabled,
    summary: summaryFor(contract, session, placement, activeAction),
    validation: {
      valid: validation.valid,
      firstInvalidField: validation.firstInvalidField,
      errors: validation.errors,
    },
    placement,
    feedback: session.feedback,
    commit: session.commitState,
    undo: {
      capable: undoCapable,
      available: undoAvailable,
      state: session.undoState.state,
      disabled: !undoCapable || !undoAvailable || session.undoState.state === SPELL_PANEL_UNDO_STATES.UNDOING,
    },
    execution: session.executionGate,
  };
  return immutable(view);
}
