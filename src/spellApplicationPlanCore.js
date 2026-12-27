import {
  getAreaSaveAutomation,
  getSpellChoiceTiming,
  getProposedConditions,
  getSpellEffectChoices,
  getSpellEffects,
  getSpellSummaryParts,
  getSpellAttackResolution,
} from "./spells-srd.js";
import { buildSpellCastAutomationPlan } from "./spellCastAutomationCore.js";
import { resolveSpellConcentration, spellForCastContext } from "./spellCastContextCore.js";
import { resolveSaveSpellResolution } from "./saveSpellCore.js";
import { getSpellSaveWorkflowRule } from "./spellSaveWorkflowRules.js";
import {
  getSpellCastPhasePlan,
  spellPreparedRoundSummaryParts,
  withSpellPhaseTransitionOperations,
} from "./spellCastPhaseCore.js";
import { catalogSpellApplicationOperations } from "./spellLifecycleOperationsCore.js";
import { spellEffectThemeFor } from "./spellColorCore.js";
import { blinkInitialCastContext } from "./blinkRules.js";
import {
  TELEKINESIS_OUTCOMES,
  telekinesisCastContext,
  telekinesisRestrainedConditionOptions,
  telekinesisStateFromCastContext,
} from "./telekinesisRules.js";

const uniqueIds = (values) => Array.from(new Set((values || []).filter(Boolean)));

function normalizeAttackOutcome(value) {
  const outcome = String(value || "").trim().toLocaleLowerCase("it");
  if (["hit", "colpito", "successo"].includes(outcome)) return "hit";
  if (["miss", "mancato", "fallimento"].includes(outcome)) return "miss";
  if (["critical", "critico", "critico!", "crit"].includes(outcome)) return "critical";
  return "";
}

function normalizedSaveOutcomes(value, targetIds, singleOutcome) {
  const result = {};
  if (value instanceof Map) {
    for (const [targetId, outcome] of value.entries()) {
      if (targetId) result[String(targetId)] = String(outcome || "").trim().toLocaleLowerCase("it");
    }
  } else if (value && typeof value === "object") {
    for (const [targetId, outcome] of Object.entries(value)) {
      if (targetId) result[targetId] = String(outcome || "").trim().toLocaleLowerCase("it");
    }
  }
  const scalar = String(singleOutcome || "").trim().toLocaleLowerCase("it");
  if (scalar && targetIds.length === 1 && !result[targetIds[0]]) result[targetIds[0]] = scalar;
  return result;
}

const INITIAL_SPELL_USE_RULES = Object.freeze({
  "xanathar-corona-di-stelle": Object.freeze({
    key: "stars",
    label: "stelle",
    baseSlot: 7,
    baseUses: 7,
    usesPerSlot: 2,
  }),
  "xanathar-frecce-infuocate": Object.freeze({
    key: "ammunition",
    label: "munizioni",
    baseSlot: 3,
    baseUses: 12,
    usesPerSlot: 2,
  }),
  // CAP-RESOURCE (PHB 2014): a counter each use consumes, the spell ends at zero.
  "mirror-image": Object.freeze({
    key: "duplicates",
    label: "duplicati",
    baseSlot: 2,
    baseUses: 3,
    usesPerSlot: 0,
  }),
  "goodberry": Object.freeze({
    key: "berries",
    label: "bacche",
    baseSlot: 1,
    baseUses: 10,
    usesPerSlot: 0,
  }),
  // The zone triggers consume them (zoneResourceCore.js): a piece of ammunition per creature, the damage dealt.
  "phb2014-cordone-di-frecce": Object.freeze({
    key: "ammunition",
    label: "munizioni",
    baseSlot: 2,
    baseUses: 4,
    usesPerSlot: 2,
  }),
  "guardian-of-faith": Object.freeze({
    key: "damage",
    label: "danni",
    baseSlot: 4,
    baseUses: 60,
    usesPerSlot: 0,
  }),
  // Xanathar: six meteors, two more for each slot above the 3rd. The cast resolves the first one in the panel, so it
  // is already spent; each later one is an explosion of its own (spellActiveResolutionRules.js, melf-meteor).
  "xanathar-minuscole-meteore-di-melf": Object.freeze({
    key: "meteors",
    label: "meteore",
    baseSlot: 3,
    baseUses: 6,
    usesPerSlot: 2,
    spentAtCast: 1,
  }),
});

// A spell whose cast sets a counter (the table above).
export function spellHasInitialUses(spell) {
  return Object.hasOwn(INITIAL_SPELL_USE_RULES, String(spell?.id || ""));
}

export function initialSpellUses(spell, castContext = {}) {
  const context = castContext && typeof castContext === "object" ? { ...castContext } : {};
  const rule = INITIAL_SPELL_USE_RULES[spell?.id];
  if (!rule) return context;
  const slotLevel = Math.max(
    rule.baseSlot,
    Math.min(9, Math.floor(Number(context.slotLevel) || rule.baseSlot)),
  );
  const total = rule.baseUses + Math.max(0, slotLevel - rule.baseSlot) * rule.usesPerSlot;
  return {
    ...context,
    uses: {
      key: rule.key,
      label: rule.label,
      remaining: Math.max(0, total - (rule.spentAtCast || 0)),
      total,
      showInPill: true,
    },
  };
}

export function buildSpellApplicationIntent({
  spell = null,
  enteredName = "",
  turns = 1,
  casterId = "",
  targetIds = [],
  castContext = {},
  selectedChoice = "",
  phasePlan = null,
  applyAutomatedConditions = true,
  activeConcentration = null,
  historyLabel = "",
  requestedConcentration = false,
  attackOutcome = undefined,
  saveOutcomes = undefined,
  saveOutcome = "",
  damageValue = undefined,
  primaryDamageValue = undefined,
  primaryTargetId = "",
  manualAttackOutcomeRequired = false,
  ignoreTargetLimit = false,
} = {}) {
  const subjects = uniqueIds(targetIds);
  if (!subjects.length) return null;

  // The spell as this cast has it: its slot may lift the concentration (Bestow Curse).
  spell = spellForCastContext(spell, castContext);
  const name = spell?.displayName || enteredName;
  const resolvedPhasePlan = phasePlan || getSpellCastPhasePlan(spell, "", castContext);
  const wantsConcentration = resolveSpellConcentration(spell, requestedConcentration);
  const baseCastContext = initialSpellUses(spell, {
    ...(castContext && typeof castContext === "object" ? castContext : {}),
    phase: resolvedPhasePlan.phase,
    choice: String(selectedChoice || ""),
    applyAutomatedConditions: applyAutomatedConditions !== false,
  });
  // A readied Blink is held, not cast (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): no plane yet, and no return to resolve
  // when its hold ends.
  let persistedCastContext = spell?.id === "blink"
    && !(resolvedPhasePlan.readied === true && resolvedPhasePlan.phase === "prepare")
    ? blinkInitialCastContext(baseCastContext)
    : baseCastContext;
  // A readied spell is held, not yet cast at anyone (lot T6a of docs/STUDIO_AZIONI_DI_TURNO.md): no attack roll at its
  // preparation, so its record and its concentration are kept like any other hold's.
  const attackResolution = resolvedPhasePlan.readied === true && resolvedPhasePlan.phase === "prepare"
    ? null
    : getSpellAttackResolution(
      spell,
      selectedChoice,
      persistedCastContext,
    );
  const normalizedAttackOutcome = normalizeAttackOutcome(attackOutcome);
  const attackContract = resolvedPhasePlan.attack && typeof resolvedPhasePlan.attack === "object"
    ? resolvedPhasePlan.attack
    : null;
  const attackOutcomeSupplied = attackOutcome !== undefined;
  if (
    resolvedPhasePlan.phase === "resolve"
    && attackContract?.required === true
    && manualAttackOutcomeRequired === true
    && !normalizedAttackOutcome
  ) {
    throw new Error("attack-outcome-required");
  }
  if (attackOutcomeSupplied && !normalizedAttackOutcome) {
    throw new Error("attack-outcome-invalid");
  }
  const normalizedSaveOutcomeMap = normalizedSaveOutcomes(
    saveOutcomes,
    subjects,
    saveOutcome,
  );
  if (spell?.id === "telekinesis") {
    if (subjects.length !== 1) throw new Error("telekinesis-single-creature-required");
    const outcome = normalizedSaveOutcomeMap[subjects[0]];
    if (!TELEKINESIS_OUTCOMES.includes(String(outcome || "").trim())) {
      throw new Error("telekinesis-contest-outcome-required");
    }
    persistedCastContext = telekinesisCastContext({
      castContext: persistedCastContext,
      casterId,
      targetId: subjects[0],
      outcome,
    });
  }
  const catalogEffects = getSpellEffects(spell, selectedChoice, persistedCastContext);
  const phaseEffects = resolvedPhasePlan.effects === null
    ? catalogEffects
    : resolvedPhasePlan.effects;
  let castAutomationPlan = resolvedPhasePlan.useCatalogAutomation
    ? buildSpellCastAutomationPlan({
      proposedConditions: getProposedConditions(spell, selectedChoice),
      proposedEffects: phaseEffects,
      saveAutomation: getAreaSaveAutomation(spell, selectedChoice, persistedCastContext),
      applyAutomatedConditions,
      hasEffectChoices: getSpellEffectChoices(spell).length > 0,
    })
    : {
      conditions: [],
      effects: phaseEffects,
      usedSaveAutomation: false,
    };
  const choiceTiming = getSpellChoiceTiming(spell, selectedChoice, persistedCastContext);
  // A choice describes the resolution: at the preparation it cannot dismiss a concentration that has yet to start.
  const concentrationAction = castAutomationPlan.concentrationAction
    || (resolvedPhasePlan.phase === "prepare" ? "" : choiceTiming?.concentrationAction)
    || resolvedPhasePlan.concentrationAction
    || "replace";
  const summaryParts = getSpellSummaryParts(spell, selectedChoice, persistedCastContext);
  const saveRequired = resolvedPhasePlan.phase === "resolve"
    && !!resolvedPhasePlan.resolution?.mechanics?.savingThrow;
  if (
    saveRequired
    && manualAttackOutcomeRequired === true
    && normalizedAttackOutcome !== "miss"
    && subjects.some((targetId) => !normalizedSaveOutcomeMap[targetId])
  ) {
    throw new Error("save-outcome-required");
  }
  const explicitSaveOutcomes = Object.keys(normalizedSaveOutcomeMap).length > 0;
  const saveResolution = explicitSaveOutcomes && saveRequired
    ? resolveSaveSpellResolution({
      spell,
      casterId,
      targetIds: subjects,
      outcomes: normalizedSaveOutcomeMap,
      automation: getAreaSaveAutomation(spell, selectedChoice, persistedCastContext),
      saveWorkflowRule: getSpellSaveWorkflowRule(spell?.id),
      choiceValue: selectedChoice,
      slotLevel: persistedCastContext?.slotLevel,
      validateSpatial: false,
      ignoreTargetLimit,
    })
    : null;
  if (saveResolution && !saveResolution.valid) {
    throw new Error(`save-resolution-invalid: ${saveResolution.errors.join(", ")}`);
  }
  if (saveResolution) {
    // Quando il tavolo ha già fornito l'esito, le regole di automazione non
    // possono più trattare implicitamente tutti i bersagli come falliti.
    // Le applicazioni target-specifiche arrivano dal resolver condiviso.
    castAutomationPlan = {
      ...castAutomationPlan,
      conditions: [],
    };
  }
  if (
    resolvedPhasePlan.phase === "resolve"
    && concentrationAction === "extend"
    && !activeConcentration?.instanceId
  ) {
    throw new Error("prepared-instance-required");
  }

  return {
    activeConcentration,
    castAutomationPlan,
    casterId,
    choiceTiming,
    concentrationAction,
    enteredName,
    historyLabel,
    name,
    persistedCastContext,
    summaryParts,
    phasePlan: resolvedPhasePlan,
    spell,
    attackResolution,
    attackOutcome: normalizedAttackOutcome,
    attackOutcomeSupplied,
    manualAttackOutcomeRequired: manualAttackOutcomeRequired === true,
    primaryDamageValue,
    primaryTargetId: String(primaryTargetId || "").trim(),
    ignoreTargetLimit: ignoreTargetLimit === true,
    saveOutcomes: normalizedSaveOutcomeMap,
    saveResolution,
    damageValue,
    subjects,
    turns,
    wantsConcentration,
  };
}

export function buildSpellApplicationPlan({
  intent = null,
  instanceId = "",
  appliedAt = null,
  casterName = "",
} = {}) {
  if (!intent) return null;

  const {
    activeConcentration,
    castAutomationPlan,
    casterId,
    choiceTiming,
    concentrationAction,
    enteredName,
    historyLabel,
    name,
    persistedCastContext,
    summaryParts,
    phasePlan,
    spell,
    attackResolution,
    attackOutcome,
    damageValue,
    primaryDamageValue,
    primaryTargetId,
    saveResolution,
    saveOutcomes,
    subjects,
    turns,
    wantsConcentration,
  } = intent;
  const telekinesisConditionApplications = spell?.id === "telekinesis"
    && persistedCastContext?.applyAutomatedConditions !== false
    && telekinesisStateFromCastContext(persistedCastContext).contest === "passed"
    ? [{
      targetIds: subjects,
      conditionName: "Trattenuto",
      options: telekinesisRestrainedConditionOptions({
        casterId,
        casterName,
        instanceId,
        appliedAt,
      }),
    }]
    : [];
  const spellExpiry = phasePlan?.phase === "prepare" && phasePlan?.preparedExpiry
    ? { ...phasePlan.preparedExpiry }
    : choiceTiming && Object.prototype.hasOwnProperty.call(
      choiceTiming,
      "spellExpiry",
    )
      ? choiceTiming.spellExpiry
      : spell?.expiry ? { ...spell.expiry } : null;
  const expiry = spellExpiry || (wantsConcentration
    ? { mode: "concentration" }
    : { mode: "rounds", remaining: turns });
  const spellEffectTheme = spellEffectThemeFor(spell);
  const initialDamage = phasePlan?.resolution?.mechanics?.damageBonus || null;
  const hasPersistentResolutionEffect = castAutomationPlan.conditions.length > 0
    || castAutomationPlan.effects.length > 0
    || (saveResolution?.conditionApplications?.length || 0) > 0
    || telekinesisConditionApplications.length > 0;
  const resolvedConcentrationAction = phasePlan.phase === "resolve"
    && concentrationAction === "extend"
    && saveResolution
    && !hasPersistentResolutionEffect
    ? "dismiss"
    : concentrationAction;
  // CAP-ORIGIN, lotto O4: a kept globe says the round it explodes at.
  const recordSummaryParts = [
    ...summaryParts,
    ...spellPreparedRoundSummaryParts(spell, persistedCastContext, appliedAt),
  ];
  const lifecycleOperations = catalogSpellApplicationOperations({
    targetIds: subjects,
    casterId,
    enteredName,
    name,
    storedName: spell?.name,
    turns,
    concentration: wantsConcentration,
    instanceId,
    spellId: spell?.id || "",
    spellExpiry,
    appliedAt,
    castContext: persistedCastContext,
    ...(recordSummaryParts.length ? { summaryParts: recordSummaryParts } : {}),
    proposedConditions: castAutomationPlan.conditions,
    // The attack's hit effect is often the catalog effect itself (Chill Touch): one pill, never two.
    proposedEffects: [
      ...castAutomationPlan.effects,
      ...(attackResolution?.effect && !castAutomationPlan.effects.some((effect) => effect?.id === attackResolution.effect.id)
        ? [attackResolution.effect] : []),
    ],
    conditionApplications: [
      ...(saveResolution?.conditionApplications || []),
      ...telekinesisConditionApplications,
    ],
    conditionOptions: {
      sourceId: casterId || "",
      sourceName: casterName,
      appliedAt,
      ...(String(persistedCastContext?.spellSaveDC ?? "").trim() && Number.isFinite(Number(persistedCastContext.spellSaveDC))
        ? {
          spellSaveDC: Math.max(
            0,
            Math.min(99, Math.round(Number(persistedCastContext.spellSaveDC))),
          ),
        }
        : {}),
      expiry,
      ...(spellEffectTheme ? { theme: spellEffectTheme } : {}),
    },
    concentrationAction: resolvedConcentrationAction,
    concentrationReference: phasePlan.phase === "resolve"
      ? activeConcentration?.instanceId || null
      : null,
    casterName,
    onSpellEnd: spell?.onSpellEnd,
    persistSpell: !attackResolution,
  });
  const operations = withSpellPhaseTransitionOperations({
    operations: lifecycleOperations,
    phasePlan,
    concentrationAction: resolvedConcentrationAction,
    activeConcentration,
    casterId,
  });

  const attackHistory = attackResolution
    ? ` · ${attackResolution.outcomeLabel}: ${attackResolution.initialDamage.dice} ${attackResolution.initialDamage.factor === "half" ? "(metà)" : "(pieno)"} manuali`
    : "";
  return {
    concentrationAction: resolvedConcentrationAction,
    historyLabel: historyLabel || (
      phasePlan.phase === "prepare"
        ? "Preparazione: " + name
        : phasePlan.phase === "resolve"
          ? "Risoluzione: " + name
          : "Incantesimo: " + name
    ) + attackHistory,
    name,
    operations,
    attackResolution,
    attackOutcome,
    damageValue,
    primaryDamageValue,
    primaryTargetId,
    saveOutcomes,
    initialDamage,
    summaryParts,
    damageRequired: phasePlan.phase === "resolve" && !!initialDamage,
    phasePlan,
    spellExpiry,
  };
}
