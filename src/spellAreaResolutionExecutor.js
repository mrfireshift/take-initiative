import { gainPowerSurges } from "./wizardWarMagic.js";
import { watchCastCue } from "./stageCue.js";
import { spellMovementOffers } from "./spellMovementOffers.js";
import { PUSH_FIELD, pushPatches } from "./spellPushCore.js";
import { wardState, wardAdjustment } from "./wizardWard.js";
import { pcAttackHasPotentCantrip } from "./pcAttackRiderCatalog.js";
import { evokerFactor, sculptLimit, validSculpt } from "./wizardSculpt.js";
import { applyProjectedWards } from "./projectedWard.js";
import { wardOperations, wardRecords, wardedBondParts } from "./wizardWardDamage.js";
import { emissaryReturn } from "./emissaryDamage.js";
import { creatureKey, emissaryExclusions } from "./redemptionEmissary.js";
import OBR from "@owlbear-rodeo/sdk";
import { broadcastConcentrationSaveWarnings, broadcastEffectSaveDamageNotices } from "./concentrationSaveReminder.js";
import { spellForCastContext } from "./spellCastContextCore.js";
import { buildSharedHpPreview, sharedHpIntents, sharedHpCommittedUpdates, sharedHpDamageEntries } from "./sharedHpViewCore.js";
import { resolveSharedHpGroup, sharedHpScopeIds } from "./sharedHpCore.js";
import { ID } from "./constants.js";
import {
  DEATH_SAVE_STABLE_CONDITION,
  DEATH_SAVES_FIELD,
  deathSaveConditionOperation,
  planDeathSaveHpChange,
  takesDeathSaveDamage,
} from "./deathSaveCore.js";
import {
  QUICK_HP_FACTORS,
  QUICK_HP_MODES,
  calculateQuickHPChange,
  quickHPStateOf,
  quickHPTempHpChangeMode,
  quickHPTempHpSourceAfter,
  createQuickHPVisualTransaction,
  quickHPVisualUpdates,
  quickHPZeroReconcileTargetIds,
} from "./quickHpCore.js";
import { getConditionInstances } from "./conditions.js";
import { planMaxHpChange } from "./maxHpModifierCore.js";
import {
  resolveDamageEndsConditionRemovals,
  resolveZeroHPUnconsciousAction,
} from "./hpConditionRulesCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import {
  prismaticWallCastContext,
} from "./prismaticWallRules.js";
import {
  getAreaSaveAutomation,
  getSpellDurationTurns,
  getSpellAttackResolution,
  getSpellDefinition,
  getSpellSummaryParts,
} from "./spells-srd.js";
import {
  AREA_HEALING_SPELL_ID_SET,
  AREA_SAVE_RULE_CHOICES,
} from "./areaSaveSpellRules.js";
import {
  normalizeConditionRule,
  normalizeSaveSpellAutomation,
  resolveSaveSpellResolution,
  SAVE_SPELL_OUTCOMES,
} from "./saveSpellCore.js";
import { CLEANSE_SPELL_ID_SET, massHealSkipped, planCleanseTarget } from "./cleanseSpellRules.js";
import { spellHpRelationChanges, spellHpRelationRule } from "./spellHpRelationCore.js";
import { MASS_HEAL_SPELL_ID, massHealAllocation, massHealAllocationText } from "./massHealCore.js";
import { deathWardPill, planDeathWard, planWardingBondDamage, wardingBondEnd } from "./reactionHpCore.js";
import {
  TRANSFORMATION_REVERTED_FLAG,
  lockedTemporaryHpPill,
  transformationRevertedChange,
  transformationTemporaryHpOf,
} from "./transformationHpCore.js";
import { transformationSpellTemplate } from "./transformationFormsCore.js";
import { transformationSpellApplications } from "./transformationSpellsCore.js";
import { initialSpellUses, spellHasInitialUses } from "./spellApplicationPlanCore.js";
import { ZONE_RESOURCE_SPENDS, zoneTriggerResourceSpend } from "./zoneResourceCore.js";
import {
  MAGIC_MISSILE_SPELL_ID,
  magicMissileAllocationText,
  magicMissileDartAllocation,
  magicMissileDeathSaveHits,
  magicMissileTargetDamage,
  magicMissileTargetGuard,
  magicMissileTargetText,
} from "./magicMissileCore.js";
import {
  HP_BRANCH_SPELL_ID_SET,
  planHpBranchAfterDamage,
  planHpBranchBeforeDamage,
} from "./hpBranchSpellRules.js";
import { spellUndeadTemporaryHpAmount } from "./spellTemporaryHpRules.js";
import { sharedBond } from "./clericPeace.js";
import { damageTransfer, bondDamage, damageReactionAppliesTo, spellDamageWithReactions } from "./damageReactionCore.js";
import {
  magicalDamageDefensesForItem,
  spellDamageAfterDefense,
  spellDamageDefenseApplied,
  spellDamageDefenseRows,
  spellSeriesAfterDefense,
  spellDamagePartsAfterDefense,
  spellDamagePartsDefenses,
  spellDamageTypes,
} from "./spellDamageDefenseCore.js";
import { fungalCriticalGuard, FUNGAL_HIT } from "./druidFungalBody.js";
import { spellWrath } from "./clericWrath.js";
import { graveHit, evasionFactor, evasionForItem, featResistanceBypassForItem } from "./damageDefensesCore.js";
import { planStabilizeTarget, returnFromDeathCondition, STABILIZE_SPELL_ID_SET } from "./stabilizeSpellRules.js";
import { spellEffectConditionOptions } from "./spellEffectCore.js";
import { twinnedSaveRule } from "./metamagicTwinned.js";
import {
  getSpellSaveWorkflowRule,
} from "./spellSaveWorkflowRules.js";
import {
  getSpellCastResolutionRule,
  spellCastPrimaryHit,
  spellPrimaryDamage,
  spellCastPrimaryHitTypes,
  spellCastHpFloor,
  spellCastSaveAbility,
  spellSaveDamageFactor,
  withSpellHpFloor,
} from "./spellCastResolutionRules.js";
import {
  resolveTurbineTargetChains,
  turbineRestrainedOperations,
} from "./xanatharTurbineCore.js";
import { spellCasterHealingChange } from "./spellDamageHealingCore.js";
import { createSpellInstanceId } from "./spells.js";
import {
  confirmedSpellAreaTargetIds,
} from "./quickHpAreaWorkflowCore.js";
import {
  buildCallLightningCloudPreview,
} from "./spellAreaPlacementCore.js";
import {
  getSpellAreaRuleById,
  getSpellAreaRuleForPlacement,
  getSpellAreaRules,
  spellZoneChoiceIsInstant,
} from "./spellAreaRules.js";
import {
  areaMembershipPlan,
} from "./spellAreaMembershipCore.js";
import {
  buildStaticSpellZoneItems,
  getStaticSpellZoneItems,
  protectStaticSpellZoneInstances,
  releaseStaticSpellZoneInstances,
} from "./spellStaticZone.js";
import {
  SPELL_STATIC_ZONE_META_KEY,
  staticSpellZoneOwnerOperation,
  translatedZoneArea,
} from "./spellStaticZoneCore.js";
import { spellCarriageExit } from "./zoneCarriageCore.js";
import {
  getSpellBoardTokenItems,
  buildSpellBoardTokenItem,
} from "./spellBoardToken.js";
import {
  createSpellBoardTokenId,
  SPELL_BOARD_TOKEN_META_KEY,
  spellBoardTokenPlacementPosition,
} from "./spellBoardTokenCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { circleOfMortality } from "./clericGrave.js";
import { applyDruidHealing, askUnicorn } from "./druidUnicorn.js";
import { graveHealing, applyGraveHealing, applyLifeCast, drainBonus, lifeCast, lifeDomain } from "./clericHealing.js";
import { MISTY_WANDERER } from "./rangerFeyMagic.js";
import { feyStepArrival } from "./rangerFeyStep.js";
import {
  getSpellTeleportRule,
  getSpellTeleportStepRule,
  isTeleportSpell,
  spellTeleportDestinationPosition,
  spellTeleportDestinationForSubject,
  validateSpellTeleportPassenger,
} from "./spellTeleportCore.js";
import { markTrigger } from "./cavalier.js";
import { beguileEnds } from "./arcaneArrow.js";
import { spendEldritchMark } from "./eldritchStrike.js";
import { spellFoe } from "./rangerFoeSpell.js";
import { warMagicTurn } from "./monkTurn.js";
import { getSpellStructureRule, spellStructureInitialState, spellStructureSegments } from "./spellStructureCore.js";
import { expandAnimatedObjectComposition } from "./animatedObjectsCore.js";
import { EMBERS_ZONE_VISUAL_KEY, icePanels, zoneVisualMetadata } from "./embersVisualRehydrationCore.js";
import { SPELL_AURA_META_KEY } from "./spellAuraCore.js";
import {
  getZeroHPConditionHistoryIds,
} from "./hpConditionAutomation.js";
import {
  saveSpellResolutionOperations,
  saveSpellTriggerResolutionOperations,
} from "./saveSpellOperationsCore.js";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import {
  getHistoryEntries,
  withItemMetaHistory,
} from "./history.js";
import {
  decorateCompositeEffectsHistoryEntry,
} from "./effectsMutationCompositeHistoryCore.js";
import { buildSpellCausality } from "./combatLogCausalityCore.js";
import {
  applyMonsterActionContext,
  normalizeMonsterActionContext,
} from "./monsterActionContextCore.js";
import { BOSS_ACTION_STATE_FIELD, bossInstanceForItem, buildBossActionUse, isBossActionCreature } from "./bossActionExecutionCore.js";
import { validateBossActionProfile, bossSpellReferenceIds } from "./bossActionProfileCore.js";
import { createBossActionProfileStore } from "./bossActionProfileStore.js";
import { syncHPBatchToMemory } from "./hpMemory.js";
import { syncHPBarNow, syncHPTextBatchNow } from "./hpbar-items.js";
import { announceImpacts } from "./consoleImpacts.js";
import { areaVisualFacts, areaVisualTargets, confirmedDoor, reactionVisuals } from "./partyResults.js";
import { GROUND, groundPatch } from "./catalogueGround.js";
import { frostDeposit, launchedFrost } from "./catalogueFrostFacts.js";
import { dustPush } from "./catalogueTerrainFacts.js";
import { marshPanel } from "./catalogueMarshFacts.js";
import { silkPanel } from "./catalogueSilkFacts.js";
import { revZonesPanel } from "./revZonesFacts.js";
import { showDamageReactions } from "./damageReactionVisuals.js";
import { classHealingVisuals, sendClassHealing } from "./classHealingVisuals.js";
import { directionFor } from "./spellDirection.js";
import { stepPace, stepStart, visualHpWrite, withPrisonOrigin } from "./catalogueFacts.js";
import { elementTint } from "./elementScores.js";
import { hostClock } from "#platform";
import { areaImpacts } from "./consoleImpactCore.js";
import { hitReactions } from "./animationReactionCore.js";
import { emitFireballVisual } from "./fireballVisualRenderer.js";
import { emitMatchedClassFeatureVisual, emitMatchedSpellVisual } from "./embersMatchedVisualRenderer.js";
import { isMatchedSpellVisualSpell } from "./embersMatchedVisualCore.js";
import { PRISMATIC_SPRAY_SPELL_ID } from "./prismaticSprayRules.js";
import {
  consumeSpellZoneTrigger,
  pendingSpellZoneTriggerActivations,
} from "./spellZoneTriggerCore.js";
import {
  SPELL_AREA_RESOLUTION_COMMAND_TYPE,
} from "./spellAreaResolutionCommandCore.js";
import {
  DELAYED_BLAST_FIREBALL_ID,
  delayedBlastFireballCastContext,
  delayedBlastFireballSummaryParts,
  isDelayedBlastFireball,
} from "./delayedBlastFireballRules.js";
import { buildTerminationResumeOperation } from "./spellTerminationGatewayCore.js";
import { withSpellCastCost } from "./spellCastRecordCore.js";

import { areaFortitude } from "./druidFortitude.js";
import { fungalZombie, hasNatureWard, natureWardResolution } from "./druidOptions.js";
import { revisedCreatureType } from "./rangerRevised.js";
import { destructiveWave, unaffectedByWilting, waveEnergy, wilting } from "./revHitsRules.js";
const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;
const CONCENTRATION_KEY = `${ID}/concentration`;

const RESULT_STATUSES = Object.freeze({
  APPLIED: "applied",
  NOOP: "noop",
  REJECTED: "rejected",
  FAILED: "failed",
});

const text = (value) => String(value ?? "").trim();

function uniqueIds(values = []) {
  const source = values instanceof Set
    ? [...values]
    : Array.isArray(values)
      ? values
      : [];
  return [...new Set(source.map(text).filter(Boolean))];
}

function clone(value) {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function teleportDestinationFromCommand(command, placement) {
  const explicit = command?.teleport?.destination;
  const x = Number(explicit?.x);
  const y = Number(explicit?.y);
  return Number.isFinite(x) && Number.isFinite(y)
    ? { x, y }
    : spellTeleportDestinationPosition(placement?.preview);
}

function normalizedError(error, fallbackCode = "spell-area-resolution-failed") {
  if (typeof error === "string") return { code: fallbackCode, message: error };
  return {
    code: text(error?.code || error?.reason || error?.name) || fallbackCode,
    message: text(error?.message || error?.reason || error) || fallbackCode,
  };
}

function errorList(errors = [], fallbackCode = "spell-area-resolution-invalid") {
  return (Array.isArray(errors) ? errors : [errors])
    .filter((error) => error !== null && error !== undefined && error !== "")
    .map((error) => normalizedError(error, fallbackCode));
}

function resultBase(command, status, extra = {}) {
  return {
    status: status,
    commandType: text(command?.type) || SPELL_AREA_RESOLUTION_COMMAND_TYPE,
    spellId: text(command?.spell?.spellId),
    instanceId: text(extra.instanceId),
    casterId: text(command?.spell?.casterId),
    changedIds: uniqueIds(extra.changedIds),
    hpChanges: Array.isArray(extra.hpChanges) ? extra.hpChanges : [],
    effectChanges: Array.isArray(extra.effectChanges) ? extra.effectChanges : [],
    sceneItemChanges: Array.isArray(extra.sceneItemChanges) ? extra.sceneItemChanges : [],
    triggerChanges: Array.isArray(extra.triggerChanges) ? extra.triggerChanges : [],
    historyEntryId: text(extra.historyEntryId),
    undoAvailable: extra.undoAvailable === true,
    visualEvents: Array.isArray(extra.visualEvents) ? extra.visualEvents : [],
    warnings: Array.isArray(extra.warnings) ? extra.warnings : [],
    errors: Array.isArray(extra.errors) ? extra.errors : [],
    ...(Array.isArray(extra.notes) && extra.notes.length ? { notes: extra.notes.map(text).filter(Boolean) } : {}),
    ...(extra.committed === true ? { committed: true } : {}),
    ...(extra.partial === true ? { partial: true } : {}),
    ...(extra.postCommitPending === true ? { postCommitPending: true } : {}),
    ...(extra.stale === true ? { stale: true } : {}),
  };
}

function trackedHP(item) {
  const meta = item?.metadata?.[META_KEY];
  return !!meta
    && Number.isFinite(Number(meta.hp))
    && Number.isFinite(Number(meta.hpMax));
}

function itemName(item) {
  return text(item?.name) || "Token";
}

function itemMeta(item) {
  return item?.metadata?.[META_KEY] && typeof item.metadata[META_KEY] === "object"
    ? item.metadata[META_KEY]
    : {};
}

function spellNames(spell) {
  return new Set([
    spell?.id,
    spell?.name,
    spell?.displayName,
    spell?.catalogLabel,
  ].map((value) => text(value).toLocaleLowerCase("it")).filter(Boolean));
}

function activeConcentrationForSpell(caster, spell) {
  const concentrations = itemMeta(caster)[CONCENTRATION_KEY];
  if (!spell || !concentrations || typeof concentrations !== "object") return null;
  const names = spellNames(spell);
  return Object.entries(concentrations)
    .map(([key, entry]) => ({
      key,
      ...(entry && typeof entry === "object" ? entry : {}),
    }))
    .find((entry) => (
      text(entry.spellId) === text(spell.id)
      || names.has(text(entry.name || entry.key).toLocaleLowerCase("it"))
    )) || null;
}

function remainingSpellTurns(items, instanceId, fallback = 1) {
  const wanted = text(instanceId);
  const turns = (Array.isArray(items) ? items : []).flatMap((item) => {
    const spells = itemMeta(item)[SPELLS_KEY];
    if (!Array.isArray(spells)) return [];
    return spells
      .filter((entry) => text(entry?.instanceId || entry?.id) === wanted)
      .map((entry) => Math.floor(Number(entry?.turns) || 0))
      .filter((value) => value > 0);
  });
  return turns.length
    ? Math.min(...turns)
    : Math.max(1, Math.floor(Number(fallback) || 1));
}

function appliedAtForState(state, actorId = null) {
  if (!state || typeof state !== "object") return null;
  const order = Array.isArray(state.order) ? state.order : [];
  const current = Math.max(0, Math.min(
    order.length ? order.length - 1 : 0,
    Math.floor(Number(state.current) || 0),
  ));
  return {
    round: Math.max(1, Math.floor(Number(state.round) || 1)),
    actorId: actorId || (order[current] ? text(order[current]).replace(/::p\d+$/u, "") : null),
    phase: "turn",
    // Usa la stessa chiave canonica del turn controller, così le active action
    // disponibili dal turno successivo non si aprono nel turno del cast.
    turnKey: currentInitiativeTurnKey(state),
  };
}

// Thunder Step's clips: the caster is gone under the mist at their 15th frame, and there at once where it arrives.
function thunderStepPace() {
  const lead = hostClock() ? 350 : 0;
  return { hide: lead + 467, move: lead + 500, show: lead + 534 };
}

function normalizeFactor(value) {
  return value === "half" ? QUICK_HP_FACTORS.HALF : QUICK_HP_FACTORS.FULL;
}

function casterHealingEntryFromAppliedDamage({ entries = [], caster = null, ratio = 0, bonus = 0 } = {}) {
  if (!trackedHP(caster)) return null;
  const meta = itemMeta(caster);
  const change = spellCasterHealingChange({
    damageChanges: (Array.isArray(entries) ? entries : []).map((entry) => entry?.change),
    ratio, bonus,
    hp: meta.hp,
    hpMax: meta.hpMax,
    tempHp: meta.tempHp,
  });
  return change.changed ? { item: caster, change, outcome: "healing" } : null;
}

function prismaticSprayHPEntries(items, prismaticSprayPlan, wards, ignoredDefenses = {}, bypass = [], source = null) {
  const contributionsByTarget = new Map();
  for (const contribution of prismaticSprayPlan?.damageContributions || []) {
    const targetId = text(contribution?.targetId);
    if (!targetId) continue;
    const entries = contributionsByTarget.get(targetId) || [];
    entries.push(clone(contribution));
    contributionsByTarget.set(targetId, entries);
  }
  return (Array.isArray(items) ? items : [])
    .filter(trackedHP)
    .map((item) => {
      const rays=contributionsByTarget.get(text(item.id));
      if (!rays?.length) return null;
      const {contributions,absorbed}=spellSeriesAfterDefense(rays,
        magicalDamageDefensesForItem(item,META_KEY,{source,bypass}),ignoredDefenses?.[text(item.id)],wardState(item)?.current);
      spendSpellWard(wards,item,absorbed);
      const value = contributions.reduce(
        (total, contribution) => total + Math.max(0, Math.floor(Number(contribution.amount) || 0)),
        0,
      );
      const change = calculateQuickHPChange({
        mode: QUICK_HP_MODES.DAMAGE,
        value,
        factor: QUICK_HP_FACTORS.FULL,
        hp: itemMeta(item).hp,
        hpMax: itemMeta(item).hpMax,
        tempHp: itemMeta(item).tempHp,
        deathSaveDamage: takesDeathSaveDamage(itemMeta(item)),
      });
      return {
        item,
        outcome: prismaticSprayPlan.targetPlans
          ?.find((target) => target.targetId === item.id)?.outcome || "",
        change: {
          ...change,
          prismaticContributions: contributions,
        },
      };
    })
    .filter((entry) => entry?.change?.changed);
}

// Magic Missile: the sum of the darts each target takes, each one after its force defense and Shield.
function magicMissileAllocationFor(command) {
  return magicMissileDartAllocation({
    targetIds: command?.targeting?.targetIds || [],
    targetContexts: command?.targeting?.targetContexts || {},
    slotLevel: command?.spell?.slotLevel,
  });
}

function spendSpellWard(wards,item,absorbed) {
  if (!absorbed) return;
  const previous=wards.get(item.id);
  const ward=previous?.ward ?? wardState(item);
  const after=(previous?.after ?? ward.current)-absorbed;
  wards.set(item.id,{ward,after,absorbed:ward.current-after,operation:wardAdjustment(item,ward,after,"absorb")});
}

function magicMissileHPEntries(command, items, allItems, wards) {
  const allocation = magicMissileAllocationFor(command);
  return (Array.isArray(items) ? items : [])
    .filter(trackedHP)
    .map((item) => {
      const rolls = allocation.damagesByTarget[text(item.id)] || [];
      if (!rolls.length) return null;
      const meta = itemMeta(item);
      const magicMissile = magicMissileTargetDamage({ rolls, guard: magicMissileTargetGuard(item) });
      spendSpellWard(wards,item,magicMissile.absorbed);
      const change = calculateQuickHPChange({
        mode: QUICK_HP_MODES.DAMAGE,
        value: magicMissile.damage,
        factor: QUICK_HP_FACTORS.FULL,
        hp: meta.hp,
        hpMax: meta.hpMax,
        tempHp: meta.tempHp,
        deathSaveDamage: takesDeathSaveDamage(meta) && magicMissile.damage > 0,
      });
      return {
        item,
        outcome: SAVE_SPELL_OUTCOMES.FAILED,
        change: {
          ...change,
          magicMissile,
          // Each dart is its own damage: never massive damage from the sum, one death save failure per dart at 0 HP.
          ...magicMissileDeathSaveHits({ ...quickHPStateOf(meta), dartDamages: magicMissile.dartDamages }),
        },
      };
    })
    .filter((entry) => entry && (entry.change.changed || resolveSharedHpGroup(allItems, entry.item.id).memberIds?.length > 1));
}

function spellHpDefenseRows(hp, spell, item) {
  return spellDamageDefenseRows({
    types: Array.isArray(hp?.damageTypes) ? hp.damageTypes : spellDamageTypes(spell?.id),
    defenses: magicalDamageDefensesForItem(item, META_KEY, { grave:!hp?.gravePrimary && hp?.graveTarget===item.id, source:hp?.damageSource, bypass: hp?.resistanceBypass }),
    ignoredTypes: hp?.ignoredDefenses?.[text(item?.id)],
  });
}

// The parts of a two-type damage the command carries (spellCastDamageParts), or null for a damage of one type.
function spellHpDamageParts(hp) {
  return Array.isArray(hp?.parts) && hp.parts.length > 1 ? hp.parts : null;
}

// The defenses a two-type damage met on this creature, one row per part, for the combat log.
function spellHpDamagePartRows(hp, item) {
  const parts = spellHpDamageParts(hp);
  return parts
    ? spellDamagePartsAfterDefense({
      parts,
      defenses: magicalDamageDefensesForItem(item, META_KEY, { grave:!hp.gravePrimary && hp.graveTarget===item.id, source:hp?.damageSource, bypass: hp?.resistanceBypass }),
      ignoredTypes: hp?.ignoredDefenses?.[text(item?.id)],
    }).rows
    : null;
}

// The defense of the primary target against a cast's own hit (Ice Knife's shard), with what the GM ignored in this cast.
function spellPrimaryHitDefenseRows(hp, primaryHit, item) {
  return spellDamageDefenseRows({
    types: Array.isArray(hp?.primaryDamageTypes) ? hp.primaryDamageTypes : spellCastPrimaryHitTypes(primaryHit),
    defenses: magicalDamageDefensesForItem(item, META_KEY, { grave:hp?.gravePrimary && hp?.graveTarget===item.id, source:hp?.damageSource, bypass: hp?.resistanceBypass }),
    ignoredTypes: hp?.ignoredDefenses?.[text(item?.id)],
  });
}

// The preliminary HP branch check uses its own balance. Only the final pass commits it.
function hpEntries({ command, wards = new Map(), items, allItems = items, spell, prismaticSprayPlan = null, prevented = [] }) {
  if (spell?.id === PRISMATIC_SPRAY_SPELL_ID && prismaticSprayPlan) {
    return prismaticSprayHPEntries(items, prismaticSprayPlan, wards, command?.hp?.ignoredDefenses, command?.hp?.resistanceBypass, command?.hp?.damageSource);
  }
  if (spell?.id === MAGIC_MISSILE_SPELL_ID) return magicMissileHPEntries(command, items, allItems, wards);
  const hp = command?.hp || {};
  if (![QUICK_HP_MODES.DAMAGE, QUICK_HP_MODES.HEAL].includes(hp.mode)) return [];
  const amount = Math.max(0, Math.floor(Number(hp.amount) || 0));
  const primaryAmount = hp.primaryAmount === null || hp.primaryAmount === undefined
    ? 0
    : Math.max(0, Math.floor(Number(hp.primaryAmount) || 0));
  const primaryTargetId = text(hp.primaryTargetId || command?.targeting?.primaryTargetId);
  const outcomes = command?.outcomes?.byTarget || {};
  const mode = hp.mode === "heal" || AREA_HEALING_SPELL_ID_SET.has(text(spell?.id))
    ? QUICK_HP_MODES.HEAL
    : QUICK_HP_MODES.DAMAGE;
  // Evasion: a Dexterity save that halves the damage takes nothing on a success and half on a failure, for the creature
  // that has it now, as the panel's preview counts it (spellUnifiedPanelViewCore.js).
  // Match the panel's initial save. A workflow with custom outcome labels can be an attack or a contest.
  const workflow = command?.outcomes?.required && !command?.outcomes?.attack ? getSpellSaveWorkflowRule(spell?.id) : null;
  const workflowAbility = workflow?.outcomeLabels?.failed ? "" : workflow?.ability;
  const saveAbility = text(command?.outcomes?.save?.ability || workflowAbility || spellCastSaveAbility(spell?.id)).toLowerCase();
  const evasionSave = mode === QUICK_HP_MODES.DAMAGE && saveAbility === "dex"
    && (spellSaveDamageFactor(spell?.id, "passed") || QUICK_HP_FACTORS.HALF) === QUICK_HP_FACTORS.HALF;
  // CAP-MAXHP, lotto X2: Harm's damage never takes a creature below 1 hit point (spellCastHpFloor), as the preview shows.
  const hpFloor = mode === QUICK_HP_MODES.DAMAGE ? spellCastHpFloor(spell?.id) : 0;
  const targets=(Array.isArray(items)?items:[]).filter(item => trackedHP(item)
    && (spell?.id !== wilting || !unaffectedByWilting(revisedCreatureType(item))));
  const reserves=new Map();
  const resolveTarget=(item,balances=wards)=>{
      const targetId = text(item.id);
      const outcome = text(outcomes[targetId]);
      // CAP-TEMP, lotto T3e: Negative Energy Flood on an undead: half the roll as temporary hit points, no damage.
      const undeadTempHp = spellUndeadTemporaryHpAmount(spell?.id, outcome, amount);
      if (undeadTempHp !== null) {
        return { item, outcome, change: calculateQuickHPChange({ mode: QUICK_HP_MODES.TEMP, value: undeadTempHp,
          hp: itemMeta(item).hp, hpMax: itemMeta(item).hpMax, tempHp: itemMeta(item).tempHp }) };
      }
      const evasion = evasionSave && (outcome === SAVE_SPELL_OUTCOMES.PASSED || outcome === SAVE_SPELL_OUTCOMES.FAILED)
        && evasionForItem(item, META_KEY);
      const outcomeFactor = evasion ? evasionFactor(normalizeFactor(hp.outcomeFactors?.[targetId])) : hp.outcomeFactors?.[targetId];
      const zeroDamage = outcomeFactor === "zero";
      const factorName = zeroDamage
        ? QUICK_HP_FACTORS.FULL
        : normalizeFactor(outcomeFactor);
      const noDamage = zeroDamage || outcome === SAVE_SPELL_OUTCOMES.IMMUNE;
      // Two types in one damage (hp.parts): each part after the save and its own defense, then the sum, as the panel's
      // preview counts it. One damage all the same: one concentration save, one death save failure.
      const parts = mode === QUICK_HP_MODES.DAMAGE && !noDamage && spellHpDamageParts(hp)
        ? spellDamagePartsAfterDefense({
          parts: spellHpDamageParts(hp),
          factor: factorName,
          defenses: magicalDamageDefensesForItem(item, META_KEY, { grave:!hp.gravePrimary && hp.graveTarget===item.id, source:hp?.damageSource, bypass: hp?.resistanceBypass }),
          ignoredTypes: hp?.ignoredDefenses?.[targetId],
        })
        : null;
      // The creature's defense against this damage, the same as the panel's preview (hpPreviewFor).
      const defense = mode === QUICK_HP_MODES.DAMAGE && !noDamage && !parts
        ? spellDamageDefenseApplied(spellHpDefenseRows(hp, spell, item))
        : null;
      // Avvisi di reazione, lot R3b-5: this creature's reactions to the damage (Spirit Shield, Dampen Elements...), as the
      // panel's preview counts them; the reactors' reaction and resource are in the command's extra operations.
      const reactionTypes = Array.isArray(hp?.damageTypes) ? hp.damageTypes : spellDamageTypes(spell?.id);
      // Resolve the direct hit first so the explosion only sees the ward left over.
      const primaryHit = spellCastPrimaryHit(spell?.id);
      const primaryTarget = mode === QUICK_HP_MODES.DAMAGE && targetId === primaryTargetId;
      const wardHP=()=>balances.get(item.id)?.after ?? wardState(item)?.current ?? 0;
      const shard=primaryHit && primaryTarget ? spellPrimaryDamage({
        primaryHit,outcome:hp.primaryAttackOutcome,roll:primaryAmount,wardHP:wardHP(),
        defense:spellDamageDefenseApplied(spellPrimaryHitDefenseRows(hp,primaryHit,item)),
      }) : null;
      spendSpellWard(balances,item,shard?.absorbed);
      let primaryValue=primaryTarget ? shard?.after ?? primaryAmount : 0;
      if (primaryTarget && hp.orderPrimary) {
        const absorbed=Math.min(wardHP(),hp.orderPrimary.amount);
        spendSpellWard(balances,item,absorbed);
        primaryValue+=spellDamagePartsAfterDefense({
          parts:[{...hp.orderPrimary,amount:hp.orderPrimary.amount-absorbed}],
          defenses:magicalDamageDefensesForItem(item,META_KEY,{
            grave:hp.gravePrimary && hp.graveTarget===item.id,source:hp.damageSource,bypass:hp.resistanceBypass}),
          ignoredTypes:hp?.ignoredDefenses?.[targetId]}).after;
      }
      const reacted = mode !== QUICK_HP_MODES.DAMAGE || noDamage ? null : spellDamageWithReactions({
        wardHP:Math.max(0,wardHP()-(reserves.get(item.id) || 0)),
        parts: spellHpDamageParts(hp) || [{ type: reactionTypes[0], amount }],
        factor: factorName,
        defenseFor: (type) => (!spellHpDamageParts(hp) && reactionTypes.length > 1 ? null : spellDamageDefenseApplied(spellDamageDefenseRows({
          types: [type], defenses: magicalDamageDefensesForItem(item, META_KEY, { grave:!hp?.gravePrimary && hp?.graveTarget===item.id, source:hp?.damageSource, bypass: hp?.resistanceBypass }), ignoredTypes: hp?.ignoredDefenses?.[targetId] }))),
        reactions: (Array.isArray(hp?.damageReactions) ? hp.damageReactions : []).filter((row) => damageReactionAppliesTo(row, targetId)),
      });
      spendSpellWard(balances,item,reacted?.absorbed);
      const reactionRecords = reacted ? reacted.records.map((record) => ({ id: targetId, ...record })) : [];
      const scaledChange = calculateQuickHPChange({
        mode,
        value: noDamage ? 0 : reacted ? reacted.value : parts ? parts.after : defense ? spellDamageAfterDefense(amount, factorName, defense) : amount,
        factor: defense || parts || reacted ? QUICK_HP_FACTORS.FULL : factorName,
        hp: itemMeta(item).hp,
        hpMax: itemMeta(item).hpMax,
        tempHp: itemMeta(item).tempHp,
        deathSaveDamage: takesDeathSaveDamage(itemMeta(item)),
      });
      // The factor stays the outcome's: the log says "half" for a passed save, and the defense on its own line.
      const areaChange = defense || parts || reacted ? { ...scaledChange, factor: factorName } : scaledChange;

      if (!primaryTarget || primaryValue <= 0) {
        return { item, change: withSpellHpFloor(shard && balances.has(item.id) ? {...areaChange,primaryRequested:0,areaRequested:areaChange.requested} : areaChange, hpFloor), outcome, ...(reactionRecords.length ? { reactionRecords } : {}) };
      }
      const primaryChange = calculateQuickHPChange({
        mode,
        value: primaryValue,
        factor: primaryHit ? QUICK_HP_FACTORS.FULL : normalizeFactor(hp.primaryOutcomeFactor),
        hp: itemMeta(item).hp,
        hpMax: itemMeta(item).hpMax,
        tempHp: itemMeta(item).tempHp,
        deathSaveDamage: takesDeathSaveDamage(itemMeta(item)),
      });
      const combinedChange = calculateQuickHPChange({
        mode,
        value: areaChange.requested,
        factor: QUICK_HP_FACTORS.FULL,
        hp: primaryChange.afterHP,
        hpMax: itemMeta(item).hpMax,
        tempHp: primaryChange.afterTempHp,
        deathSaveDamage: takesDeathSaveDamage(itemMeta(item)),
      });
      const delta = combinedChange.afterHP + combinedChange.afterTempHp - primaryChange.hp - primaryChange.tempHp;
      return {
        item,
        outcome,
        change: {
          ...combinedChange,
          factor: areaChange.factor,
          hp: primaryChange.hp,
          tempHp: primaryChange.tempHp,
          requested: primaryChange.requested + combinedChange.requested,
          absorbedByTempHp: primaryChange.absorbedByTempHp + combinedChange.absorbedByTempHp,
          hpDelta: combinedChange.afterHP - primaryChange.hp,
          tempDelta: combinedChange.afterTempHp - primaryChange.tempHp,
          delta,
          // A PC already at 0 HP: no HP change, but the hit counts on its death saves.
          changed: delta !== 0
            || primaryChange.deathSaveDamage === true || combinedChange.deathSaveDamage === true,
          primaryRequested: primaryChange.requested,
          primaryFactor: primaryChange.factor,
          // A critical hit on a PC at 0 HP: two death save failures (sharedHpIntents).
          ...(primaryHit && hp.primaryCritical === true ? { primaryCritical: true } : {}),
          areaRequested: combinedChange.requested,
          areaFactor: areaChange.factor,
        },
        ...(reactionRecords.length ? { reactionRecords } : {}),
      };
  };
  // Resolve only the chosen recipient in a scratch ledger before simultaneous damage.
  for (const r of hp.damageReactions || []) {
    if (r.reactionId!=="projected-ward" || !targets.some(t=>t.id===r.reactorId)) continue;
    const target=targets.find(t=>t.id===r.targetId);
    if (!target) continue;
    const hit=resolveTarget(target,new Map(wards));
    for (const row of hit.reactionRecords || []) if (row.reactionId==="projected-ward") reserves.set(row.reactorId,row.amount);
  }
  return targets.map(item=>resolveTarget(item))
    .filter((entry) => {
      if(entry.change.changed || entry.reactionRecords?.some(damageTransfer) || resolveSharedHpGroup(allItems,entry.item.id).memberIds?.length>1) return true;
      // Preserve the record of a full reduction without manufacturing a zero-value HP write.
      for(const row of entry.reactionRecords || []) if(["stone-endurance","hadozee-dodge","projected-ward"].includes(row.reactionId)) prevented.push(row);
      return false;
    });
}

// The Paladin may already be in the area. Keep the protected target's saving throw and
// effects there, and add an independent damage intent to the Paladin's own hit.
async function transferGuardianDamage(entries,allItems,reactions,wards) {
  const transfers=(reactions || []).filter(damageTransfer);
  const distance=transfers.some(r=>r.reactionId==="protective-bond")
    ? await (await import("./reactionSceneContext.js")).loadReactionSceneGrid() : null;
  const records=entries.flatMap(e=>e.reactionRecords || []);
  for (const {reactionId,reactorId,targetId} of transfers) {
    const item=allItems.find(i=>i.id===reactorId);
    const record=records.find(r=>r.reactionId===reactionId && r.reactorId===reactorId && r.id===targetId);
    if (!item || !trackedHP(item) || reactorId===targetId || !(record?.amount>0) ||
        transfers.some(r=>r.reactorId!==reactorId && r.targetId===targetId) ||
        transfers.filter(r=>r.reactorId===reactorId).length!==1)
      return "Verifica PF, danno e destinatario del trasferimento.";
    const meta=itemMeta(item);
    let amount=record.amount;
    if (reactionId==="protective-bond") {
      const link=sharedBond(item,allItems.find(i=>i.id===targetId),distance,true);
      if (!link) return "Verifica Legame Protettivo e distanza.";
      amount=bondDamage(record,item,META_KEY,link,true,wardedBondParts(record,item,wards));
      if (!amount) continue;
    }
    const prior=entries.find(e=>e.item.id===reactorId);
    if (prior && prior.change.mode!==QUICK_HP_MODES.DAMAGE) return "Verifica gli effetti sul Guardiano.";
    const change=calculateQuickHPChange({mode:QUICK_HP_MODES.DAMAGE,value:(prior?.change.requested ?? 0)+amount,
      hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,deathSaveDamage:takesDeathSaveDamage(meta)});
    if (prior) {
      prior.change={...prior.change,...change,guardianRequested:amount};
    } else entries.push({item,outcome:"",change});
  }
  return "";
}

// CAP-HP-BRANCH (hpBranchSpellRules.js): for each creature, the pills and the death its hit points decide, read
// from the live items: before the damage (Power Word Kill, Divine Word) and after it (Disintegrate, Finger of Death).
function planAreaHpBranch({ spell, command, resolution, liveItems, allItems, caster, targetContexts = {} }) {
  const outcomeOf = (id) => (resolution.failedIds || []).includes(id) ? SAVE_SPELL_OUTCOMES.FAILED
    : (resolution.passedIds || []).includes(id) ? SAVE_SPELL_OUTCOMES.PASSED
      : (resolution.immuneIds || []).includes(id) ? SAVE_SPELL_OUTCOMES.IMMUNE : "";
  const changes = new Map(hpEntries({ command, allItems, items: liveItems, spell })
    .map((entry) => [entry.item.id, entry.change]));
  const conditionApplications = [];
  const deaths = new Map();
  const wardedIds = new Set();
  for (const item of liveItems) {
    const outcome = outcomeOf(item.id);
    const context = targetContexts?.[item.id] || {};
    const before = planHpBranchBeforeDamage({ spellId: spell.id, outcome, item, context });
    // Trasformazioni, lotto W5c (G40): a form brought to 0 HP is back to the creature with the excess, and the spell
    // reads that one: Disintegrate turns to dust, and Finger of Death kills, only a creature down to 0 of its own HP.
    const formChange = changes.get(item.id);
    const reverted = transformationRevertedChange({ itemId: item.id, meta: itemMeta(item), change: formChange });
    const after = planHpBranchAfterDamage({
      spellId: spell.id, outcome, item, context,
      change: reverted
        ? { ...reverted.change, requested: reverted.revert.excess + Math.max(0, Number(formChange.absorbedByTempHp) || 0) }
        : formChange,
      casterId: text(caster?.id), casterName: itemName(caster),
    });
    // CAP-REACTION, lotto 2: Death Ward negates the death (and what follows it: the zombie, the dust); it ends.
    const warded = !!(before.death || after.death || after.pills.length) && !!deathWardPill(item);
    if (warded) wardedIds.add(item.id);
    for (const pill of [...before.pills, ...(warded ? [] : after.pills)]) {
      const rule = normalizeConditionRule(pill);
      if (rule) {
        conditionApplications.push({
          outcome: outcome || SAVE_SPELL_OUTCOMES.FAILED,
          targetIds: [item.id],
          conditionName: rule.conditionName,
          options: rule.options,
        });
      }
    }
    const death = before.death || after.death;
    if (death && !warded) deaths.set(item.id, death);
  }
  return { conditionApplications, deaths, wardedIds };
}

// Trasformazioni, lotto W5c (docs/PIANO_TRASFORMAZIONI.md §5.5), on the HP this command writes itself: a form brought to 0
// HP is back to the creature, with its own HP less the excess (transformationRevertedChange). The entry becomes the
// creature's: its change, and its item with its own HP, for Death Ward, the death saves and Privo di sensi; the form's
// metadata stay for the restore of a failed commit. The form's pill ends with the mark, so the coordinator does not write
// the whole stash over these HP.
function applyAreaTransformationReverts(entries) {
  const operations = [];
  const records = [];
  for (const entry of entries) {
    const meta = itemMeta(entry.item);
    // Lotto W7e: Mass Polymorph's temporary hit points, which no other source replaces (Negative Energy Flood's, here).
    const locked = lockedTemporaryHpPill(meta);
    if (locked && entry.change?.afterTempHp > entry.change?.tempHp) {
      entry.change = { ...entry.change, afterTempHp: entry.change.tempHp, delta: entry.change.afterHP - entry.change.hp,
        changed: entry.change.afterHP !== entry.change.hp };
      records.push({ id: entry.item.id, kind: "temp-hp-locked",
        text: `${String(locked.displayLabel || locked.condition || "Forma").trim()}: i PF temporanei della forma non si sostituiscono con altri` });
      continue;
    }
    if (fungalZombie(meta) && deathWardPill(entry.item)) continue;
    const reverted = transformationRevertedChange({ itemId: entry.item?.id, meta, change: entry.change });
    if (!reverted) continue;
    entry.transformationFormMeta = meta;
    entry.item = { ...entry.item, metadata: { ...entry.item.metadata,
      [META_KEY]: { ...meta, hp: reverted.revert.stash.hp, hpMax: reverted.revert.stash.hpMax } } };
    entry.change = reverted.change;
    operations.push({ type: "condition:remove-instances",
      removals: [{ itemId: entry.item.id, instanceId: reverted.revert.instanceId, [TRANSFORMATION_REVERTED_FLAG]: true }] });
    records.push(reverted.revert.record);
  }
  return { operations, records };
}

// CAP-REACTION, lotto 2 (reactionHpCore.js), on the HP this command writes itself: Warding Bond's damage on the
// caster (its own entry, or on top of it) and Death Ward (1 HP instead of 0, or no death), with their pills removed.
async function applyAreaReactionHp(entries, allItems, wardedIds, spell, command, ask, wards) {
  const operations = [];
  const notes = [];
  // Lot U3b: the same reasons, one per creature, for the History's payload.reactions and the combat log.
  const records = [];
  const itemsById = new Map((Array.isArray(allItems) ? allItems : []).filter((item) => item?.id).map((item) => [item.id, item]));
  const bond = planWardingBondDamage({
    wards,
    writes: entries.map((entry) => ({ itemId: entry.item.id,
      damage: entry.change.mode === QUICK_HP_MODES.DAMAGE && entry.change.withoutDamage !== true ? entry.change.requested : 0 })),
    itemsById,
    hpById: new Map(entries.map((entry) => [entry.item.id, entry.change.afterHP])),
    tempHpById: new Map(entries.map((entry) => [entry.item.id, entry.change.afterTempHp])),
  });
  for (const write of bond.writes) {
    if (!write.damage) continue;
    const entry = entries.find((candidate) => candidate.item.id === write.itemId);
    if (entry) {
      const absorbed = Math.max(0, entry.change.afterTempHp - write.tempHp);
      entry.change = { ...entry.change, afterHP: write.hp, afterTempHp: write.tempHp, changed: true,
        delta: write.hp + write.tempHp - entry.change.hp - entry.change.tempHp,
        absorbedByTempHp: (entry.change.mode === QUICK_HP_MODES.DAMAGE ? entry.change.absorbedByTempHp || 0 : 0) + absorbed,
        requested: (entry.change.mode === QUICK_HP_MODES.DAMAGE ? entry.change.requested : 0) + write.damage,
        mode: QUICK_HP_MODES.DAMAGE };
      continue;
    }
    const item = itemsById.get(write.itemId);
    const meta = itemMeta(item);
    entries.push({ item, outcome: "", change: calculateQuickHPChange({ mode: QUICK_HP_MODES.DAMAGE, value: write.damage,
      factor: QUICK_HP_FACTORS.FULL, hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp, deathSaveDamage: takesDeathSaveDamage(meta) }) });
  }
  notes.push(...bond.notes);
  records.push(...bond.records);
  if (!await areaFortitude(OBR,entries,spell,command,ask,records,operations)) return null;
  const reverts = applyAreaTransformationReverts(entries);
  operations.push(...reverts.operations);
  records.push(...reverts.records);
  const wardsUsed = new Set();
  for (const entry of entries) {
    if (entry.change.mode !== QUICK_HP_MODES.DAMAGE) continue;
    const ward = planDeathWard({ item: entry.item, hpAfter: entry.change.afterHP,
      damage: entry.change.withoutDamage === true ? 0 : entry.change.requested, instantDeath: entry.change.instantDeath === true });
    if (!ward) continue;
    entry.change = { ...entry.change, afterHP: ward.hp, instantDeath: false, deathDetail: "",
      delta: ward.hp + (entry.change.afterTempHp || 0) - entry.change.hp - (entry.change.tempHp || 0) };
    operations.push({ type: "condition:remove-instances",
      removals: ward.removeInstanceIds.map((instanceId) => ({ itemId: entry.item.id, instanceId })) });
    wardsUsed.add(entry.item.id);
    notes.push(ward.note);
    records.push(ward.record);
  }
  for (const { item, change } of entries) {
    const ending = wardingBondEnd(item, change.afterHP, itemsById.values());
    if (!ending) continue;
    operations.push({ type: "condition:remove-instances", removals: ending.removals });
    notes.push(ending.note);
    records.push(ending.record);
  }
  // A death negated without damage (Power Word Kill, Divine Word): the ward ends all the same.
  for (const itemId of wardedIds) {
    const item = itemsById.get(itemId);
    const pill = wardsUsed.has(itemId) ? null : deathWardPill(item);
    if (!pill) continue;
    operations.push({ type: "condition:remove-instances", removals: [{ itemId, instanceId: String(pill.id) }] });
    notes.push(`Interdizione alla morte: ${item?.name || "la creatura"} non muore e l'interdizione termina.`);
    records.push({ id: itemId, kind: "death-ward", text: "Interdizione alla morte: non muore, l'interdizione termina" });
  }
  return { operations, notes, records };
}

// CAP-CLEANSE (cleanseSpellRules.js): what ends on each creature, read from the live items: its pills, its spells
// (with the concentration of their caster) and the healing of Heal and Power Word Heal.
// Mass Heal's shares (massHealCore.js), in the panel's order of the targets, from the live items' hit points: the same
// count as the panel's. A creature it cannot heal (massHealSkipped) takes nothing on its own: the 700 go to the others.
function massHealAllocationFor(command, liveItems = []) {
  const live = new Set(liveItems.map((item) => item.id));
  return massHealAllocation({
    targetIds: (command?.targeting?.targetIds || []).filter((id) => live.has(id)),
    targetContexts: command?.targeting?.targetContexts || {},
    hpById: Object.fromEntries(liveItems
      .filter((item) => !massHealSkipped(item))
      .map((item) => [item.id, { hp: itemMeta(item).hp, hpMax: itemMeta(item).hpMax }])),
  });
}

function planAreaCleanse({ spell, command, liveItems, targetContexts = {} }) {
  const removals = [];
  const spellRemovals = [];
  const heals = [];
  const subjectIds = [];
  const notes = [];
  const exhaustionOperations = [];
  const addOperations = [];
  const metadataPatches = [];
  const massHeal = spell.id === MASS_HEAL_SPELL_ID ? massHealAllocationFor(command, liveItems) : null;
  for (const item of liveItems) {
    const plan = planCleanseTarget({
      spellId: spell.id,
      item,
      slotLevel: command?.spell?.slotLevel,
      context: massHeal
        ? { ...(targetContexts?.[item.id] || {}), massHealShare: massHeal.byTarget[item.id] || 0 }
        : targetContexts?.[item.id] || {},
      levelOf: (spellId) => getSpellDefinition(spellId)?.level,
    });
    if (plan.removeInstanceIds.length) {
      removals.push(...plan.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })));
      subjectIds.push(item.id);
    }
    for (const ended of plan.endSpells) {
      spellRemovals.push({ type: "spell:remove-requested", targetIds: [item.id], instanceId: ended.instanceId });
      subjectIds.push(item.id);
      const entry = itemMeta(item)[SPELLS_KEY]?.find?.((candidate) => candidate?.instanceId === ended.instanceId);
      const casterId = text(entry?.casterId || entry?.source);
      if (casterId) subjectIds.push(casterId);
    }
    if (plan.healing > 0) heals.push({ item, amount: plan.healing, removedInstanceIds: plan.removeInstanceIds });
    // CAP-MAXHP, lotto X3: Greater Restoration's level of exhaustion less, as a reminder's reconcile does it; a sheet that
    // keeps the base level follows, or opening it would put the level back.
    if (Number.isInteger(plan.exhaustionLevel)) {
      exhaustionOperations.push({ type: "condition:reconcile-exhaustion", targetIds: [item.id], level: plan.exhaustionLevel });
      subjectIds.push(item.id);
      const card = itemMeta(item).initiativeCard;
      if (card && typeof card === "object" && Object.hasOwn(card, "exhaustion") && Number(card.exhaustion) !== plan.exhaustionLevel) {
        metadataPatches.push({ id: item.id, fields: { initiativeCard: {
          expected: { present: true, value: clone(card) },
          value: { ...clone(card), exhaustion: plan.exhaustionLevel, updatedAt: Date.now() },
        } } });
      }
    }
    // CAP-MAXHP, lotto X4: the pill Heroes' Feast leaves on each creature, after its cures in the same command.
    for (const condition of plan.addConditions || []) {
      addOperations.push({ type: "condition:add", targetIds: [item.id], conditionName: condition.conditionName,
        options: condition.options });
      subjectIds.push(item.id);
    }
    if (plan.note) notes.push(plan.note);
  }
  return {
    operations: [
      ...(removals.length ? [
        { type: "condition:remove-instances", removals },
        { type: "condition:automate", subjectIds: uniqueIds(removals.map((removal) => removal.itemId)) },
      ] : []),
      ...exhaustionOperations,
      ...addOperations,
      ...(addOperations.length ? [{ type: "condition:automate", subjectIds: uniqueIds(addOperations.flatMap((operation) => operation.targetIds)) }] : []),
      ...spellRemovals,
    ],
    heals,
    subjectIds: uniqueIds(subjectIds),
    notes,
    metadataPatches,
  };
}

// CAP-STABILIZE (stabilizeSpellRules.js): the cast on each creature, read from the live items. errors refuses it; a
// creature whose HP do not change but whose death saves empty (Spare the Dying) goes in tallies.
function planAreaStabilize({ spell, liveItems }) {
  const plans = liveItems.map((item) => ({ item, plan: planStabilizeTarget({ spellId: spell.id, item }) }));
  const removals = plans.flatMap(({ item, plan }) => plan.removeInstanceIds.map((instanceId) => ({ itemId: item.id, instanceId })));
  return {
    errors: plans.filter(({ plan }) => plan.error)
      .map(({ plan }) => ({ code: "stabilize-target-invalid", message: plan.error })),
    operations: [
      ...plans.filter(({ plan }) => plan.stabilize)
        .map(({ item }) => deathSaveConditionOperation(item.id, DEATH_SAVE_STABLE_CONDITION)),
      ...(removals.length ? [{ type: "condition:remove-instances", removals }] : []),
      ...plans.flatMap(({ item, plan }) => (plan.endSpells || [])
        .map((ended) => ({ type: "spell:remove-requested", targetIds: [item.id], instanceId: ended.instanceId }))),
      ...plans.filter(({ plan }) => plan.returnPenalty > 0).map(({ item, plan }) => (
        { type: "condition:add", targetIds: [item.id], ...returnFromDeathCondition(plan.returnPenalty) })),
    ],
    heals: plans.filter(({ plan }) => plan.healing > 0).map(({ item, plan }) => ({ item, amount: plan.healing })),
    tallies: plans.filter(({ plan }) => plan.clearTally).map(({ item }) => item),
    subjectIds: uniqueIds([
      ...plans.filter(({ plan }) => plan.stabilize || plan.removeInstanceIds.length || plan.endSpells?.length || plan.returnPenalty > 0)
        .map(({ item }) => item.id),
      ...plans.flatMap(({ plan }) => (plan.endSpells || []).map((ended) => ended.casterId)),
    ]),
    notes: plans.map(({ plan }) => plan.note).filter(Boolean),
  };
}

// The death saves emptied without an HP change: the command's own HP write takes them with the same HP.
function applyStabilizeTallies(entries, items = []) {
  for (const item of items) {
    if (!trackedHP(item) || entries.some((entry) => entry.item?.id === item.id)) continue;
    const meta = itemMeta(item);
    const change = calculateQuickHPChange({ mode: QUICK_HP_MODES.HEAL, value: 0, factor: QUICK_HP_FACTORS.FULL,
      hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp });
    entries.push({ item, change: { ...change, deathSaves: { mode: "delete" } }, outcome: SAVE_SPELL_OUTCOMES.FAILED });
  }
}

// The healing of Heal and Power Word Heal: an HP write of the area command, temporary hit points untouched.
// CAP-MAXHP, decision M10: a cure that also ends a reduction of the maximum (Harm's disease) heals up to the maximum that
// comes back. Its write then says the maximum itself, so the coordinator leaves that creature to it (maxHpAwareIds).
function applyCleanseHeals(entries, heals = [], maxHpAwareIds = null) {
  for (const { item, amount, removedInstanceIds = [] } of heals) {
    if (!trackedHP(item) || entries.some((entry) => entry.item?.id === item.id)) continue;
    const meta = itemMeta(item);
    const removed = new Set(removedInstanceIds);
    const pills = getConditionInstances(meta.conditions || {});
    const restored = removed.size ? planMaxHpChange({
      beforeInstances: pills,
      afterInstances: pills.filter((instance) => !removed.has(String(instance?.id || ""))),
      state: quickHPStateOf(meta),
    }) : null;
    const change = calculateQuickHPChange({
      mode: QUICK_HP_MODES.HEAL,
      value: amount,
      factor: QUICK_HP_FACTORS.FULL,
      hp: meta.hp,
      hpMax: restored ? restored.hpMax : meta.hpMax,
      tempHp: meta.tempHp,
    });
    if (restored) maxHpAwareIds?.add(item.id);
    if (change.changed || restored) {
      entries.push({ item, change: restored ? { ...change, changed: true } : change, outcome: SAVE_SPELL_OUTCOMES.FAILED });
    }
  }
}

// A death the spell decides: the creature's HP write goes to 0 with instantDeath, which the coordinator turns into
// Morto (deathSaveCore.js); a creature the spell deals no damage to gets its own write.
function applyHpBranchDeaths(entries, deaths, items = []) {
  for (const [itemId, death] of deaths) {
    const entry = entries.find((candidate) => candidate.item?.id === itemId);
    const item = entry?.item || items.find((candidate) => candidate?.id === itemId);
    if (!item || !trackedHP(item)) continue;
    const meta = itemMeta(item);
    const state = quickHPStateOf(meta);
    const hp = Math.max(0, Math.floor(Number(entry?.change?.hp ?? state.hp) || 0));
    const hpMax = Math.max(0, Math.floor(Number(entry?.change?.hpMax ?? meta.hpMax) || 0));
    const tempHp = Math.max(0, Math.floor(Number(entry?.change?.tempHp ?? state.tempHp) || 0));
    const change = {
      ...(entry?.change || { mode: QUICK_HP_MODES.DAMAGE, factor: QUICK_HP_FACTORS.FULL, hp, hpMax, tempHp, requested: hp,
        withoutDamage: true }),
      afterHP: 0,
      afterTempHp: 0,
      delta: -hp - tempHp,
      changed: true,
      instantDeath: true,
      deathDetail: death.detail,
    };
    if (entry) entry.change = change;
    else entries.push({ item, change, outcome: SAVE_SPELL_OUTCOMES.FAILED });
  }
}

// Death saves (deathSaveCore.js) of the HP this command writes itself (updateHP), which the coordinator's HP block
// never sees: the tally goes with the HP, Morto and the end of Stabile or Privo di sensi with the effects.
function planAreaDeathSaves(entries) {
  const operations = [];
  const instantDeathIds = new Set();
  for (const entry of entries) {
    const meta = itemMeta(entry.item);
    const consequence = planDeathSaveHpChange({
      meta,
      instances: getConditionInstances(meta.conditions || {}),
      hpAfter: entry.change.afterHP,
      hpMax: entry.change.hpMax,
      damage: entry.change.mode === QUICK_HP_MODES.DAMAGE
        ? entry.change.damageInstance ?? Math.max(0, entry.change.requested - (entry.change.absorbedByTempHp || 0))
        : 0,
      ...(entry.change.hitsAtZero !== undefined ? { hitsAtZero: entry.change.hitsAtZero } : {}),
      instantDeath: entry.change.instantDeath === true,
      deathDetail: entry.change.deathDetail || "",
    });
    if (!consequence) continue;
    if (consequence.deathSaves) entry.change = { ...entry.change, deathSaves: consequence.deathSaves };
    if (consequence.removeInstanceIds.length) {
      operations.push({
        type: "condition:remove-instances",
        removals: consequence.removeInstanceIds.map((instanceId) => ({ itemId: entry.item.id, instanceId })),
      });
    }
    if (consequence.addCondition) {
      operations.push(deathSaveConditionOperation(entry.item.id, consequence.addCondition, consequence.deathDetail || ""));
    }
    if (consequence.instantDeath) instantDeathIds.add(entry.item.id);
  }
  return { operations, instantDeathIds };
}

// CAP-STRUCTURE: each panel's hit points on the caster's pill, counted from the line drawn as the zone's children are
// (spellStructureCore.js, spellStaticZone.js).
function structureCastState({ spell, command, placement }) {
  const structure = getSpellStructureRule(spell?.id);
  if (!structure || command?.source?.kind !== "cast" || !placement?.preview) return null;
  const choice = text(placement?.ruleChoice || command?.spell?.choiceValue);
  return spellStructureInitialState(structure, spellStructureSegments(structure, placement.preview, choice), choice);
}

function castContextFor({ spell, resolution, command, mobileAura, boardToken, placement, caster }) {
  const structureState = structureCastState({ spell, command, placement });
  // CAP-RESOURCE: the counter its zone triggers consume, on the owner instance (zoneResourceCore.js).
  if (ZONE_RESOURCE_SPENDS[text(spell?.id)] && command?.source?.kind === "cast") {
    return initialSpellUses(spell, {
      ...(command?.spell?.castContext && typeof command.spell.castContext === "object"
        ? clone(command.spell.castContext)
        : {}),
      slotLevel: command?.spell?.slotLevel,
    });
  }
  const monsterActionSaveDC = command?.monsterActionContext?.spellcasting?.saveDC;
  const hasActiveResolution = Array.isArray(spell?.activeActions)
    && spell.activeActions.some((action) => action?.resolutionKind);
  const spiritAuraContext = mobileAura && ["tasha-sudario-spirituale", "spirit-guardians"].includes(spell?.id)
    ? {
      ...(Number.isFinite(Number(command?.spell?.slotLevel))
        ? { slotLevel: Math.max(0, Math.floor(Number(command.spell.slotLevel))) }
        : {}),
      ...(text(command?.spell?.choiceValue)
        ? { choice: text(command.spell.choiceValue) }
        : {}),
    }
    : {};
  if (spell?.id === "prismatic-wall" && command?.source?.kind === "cast") {
    const requested = command?.spell?.castContext && typeof command.spell.castContext === "object"
      ? command.spell.castContext
      : {};
    const shape = String(
      placement?.ruleChoice
      || command?.spell?.choiceValue
      || requested?.prismaticWall?.shape
      || "wall",
    ).trim();
    const hasTargetSelection = Array.isArray(command?.targeting?.targetIds);
    const selectedExemptions = hasTargetSelection
      ? uniqueIds(command.targeting.targetIds)
      : uniqueIds([
        ...(Array.isArray(requested?.prismaticWall?.exemptCreatureIds)
          ? requested.prismaticWall.exemptCreatureIds
          : []),
        ...(Array.isArray(requested?.exemptCreatureIds)
          ? requested.exemptCreatureIds
          : []),
      ]);
    const effectiveCastContext = hasTargetSelection
      ? {
        ...requested,
        exemptCreatureIds: selectedExemptions,
        prismaticWall: {
          ...(requested?.prismaticWall && typeof requested.prismaticWall === "object"
            ? requested.prismaticWall
            : {}),
          exemptCreatureIds: selectedExemptions,
        },
      }
      : requested;
    return prismaticWallCastContext({
      castContext: effectiveCastContext,
      shape,
      ruleChoice: shape,
      casterId: command?.spell?.casterId || caster?.id,
      exemptCreatureIds: selectedExemptions,
    });
  }
  if (isDelayedBlastFireball(spell) && command?.source?.kind === "cast") {
    const previewPosition = placement?.preview?.position
      || placement?.preview?.origin
      || placement?.preview?.start
      || placement?.preview?.gridOrigin;
    const casterSaveDC = Number(caster?.metadata?.[META_KEY]?.initiativeCard?.spellSaveDC);
    return delayedBlastFireballCastContext({
      transmutedType: command?.spell?.castContext?.transmutedType,
      slotLevel: command?.spell?.slotLevel,
      position: previewPosition,
      spellSaveDC: command?.spell?.castContext?.spellSaveDC
        ?? (Number.isFinite(casterSaveDC) ? casterSaveDC : null),
      accumulatedDice: command?.spell?.castContext?.delayedBlastFireball?.accumulatedDice,
    });
  }
  if (monsterActionSaveDC !== undefined) {
    return {
      ...(command?.spell?.castContext && typeof command.spell.castContext === "object"
        ? clone(command.spell.castContext)
        : {}),
      spellSaveDC: monsterActionSaveDC,
      ...(structureState ? { structure: structureState } : {}),
    };
  }
  // A reminder that grows with the slot reads it from the pill (effectSaveReminderCore.js): Tasha's Caustic Brew.
  const hasScaledReminder = Array.isArray(spell?.saveAutomation?.failed)
    && spell.saveAutomation.failed.some((rule) => Number(rule?.saveReminder?.damage?.additionalPerSlotAbove) > 0);
  // CAP-ORIGIN, lotto O6: a choice of the cast that the pill says and a later action reads (the Illusory Dragon's damage
  // type, read by its breath): kept in the pill's context.
  const keptChoice = (Array.isArray(AREA_SAVE_RULE_CHOICES[text(spell?.id)]) ? AREA_SAVE_RULE_CHOICES[text(spell.id)] : [])
    .some((choice) => choice.summaryLabel && choice.id === text(command?.spell?.choiceValue))
    ? text(command.spell.choiceValue)
    : "";
  const maximized = command?.spell?.castContext?.overchannel === true;
  if (!maximized && !command?.spell?.castContext?.shadowDarkness && !command?.spell?.castContext?.transmutedType && !hasActiveResolution && !hasScaledReminder && !mobileAura && !boardToken
    && !resolution?.targeting && !resolution?.choice && !keptChoice) return null;
  const context = {
    ...(command?.spell?.castContext && typeof command.spell.castContext === "object"
      ? clone(command.spell.castContext)
      : {}),
    ...(maximized || hasActiveResolution || hasScaledReminder ? { slotLevel: command.spell.slotLevel } : {}),
    ...(mobileAura ? { mobileAura: true } : {}),
    ...spiritAuraContext,
    ...(boardToken ? { boardToken: true } : {}),
    ...(resolution?.targeting?.slotLevel !== undefined
      ? { slotLevel: resolution.targeting.slotLevel }
      : {}),
    ...(resolution?.choice?.value ? { choice: resolution.choice.value } : {}),
    ...(keptChoice ? { choice: keptChoice } : {}),
    ...(resolution?.targetContexts && Object.keys(resolution.targetContexts).length
      ? { targetContexts: resolution.targetContexts }
      : {}),
    ...(structureState ? { structure: structureState } : {}),
  };
  // CAP-RESOURCE on an area spell that leaves no zone (Melf's Minute Meteors): the cast sets its counter, which the
  // caster's pill keeps (casterHoldsAreaCounter below).
  return casterHoldsAreaCounter({ spell, command, mobileAura, boardToken })
    ? initialSpellUses(spell, context)
    : context;
}

// An area spell cast with a counter and no zone to keep it (Melf's Minute Meteors): its pill goes on the caster, and its
// later actions spend it there. A zone keeps its own counter on its owner instance (ZONE_RESOURCE_SPENDS above).
function casterHoldsAreaCounter({ spell, command, mobileAura, boardToken }) {
  return command?.source?.kind === "cast"
    && spellHasInitialUses(spell)
    && !ZONE_RESOURCE_SPENDS[text(spell?.id)]
    && !mobileAura
    && !boardToken
    && placementRuleFor(command, spell)?.kind !== "zone";
}

function serializableEffectChanges(mutation) {
  return (Array.isArray(mutation?.changes) ? mutation.changes : [])
    .map((change) => ({
      id: text(change?.id),
      fields: Object.keys(change?.fields || change?.after || {}).filter(Boolean),
    }))
    .filter((change) => change.id);
}

function serializableSceneChanges(plan) {
  return uniqueIds(plan?.staticZoneSceneItemIds)
    .map((id) => ({ id, kind: "scene-item" }));
}

function defaultSyncHPVisuals(updates = [], isCurrent = null) {
  if (typeof isCurrent === "function" && !isCurrent()) return;
  for (const update of updates) syncHPBarNow(update.tokenId, update.hp, update.hpMax);
  return syncHPTextBatchNow(updates);
}

async function defaultReadAuthoritativeHPVisualUpdates(
  itemIds = [],
  sceneEpoch = currentSceneEpoch(),
  isCurrent = null,
) {
  const current = typeof isCurrent === "function"
    ? () => isCurrent()
    : () => isCurrentSceneEpoch(sceneEpoch);
  if (!current()) return [];
  const ids = uniqueIds(itemIds);
  if (!ids.length) return [];
  const items = await OBR.scene.items.getItems(ids);
  if (!current()) return [];
  return items.filter(trackedHP).map((item) => ({
    tokenId: item.id,
    hp: Math.max(0, Math.floor(Number(itemMeta(item).hp) || 0)),
    hpMax: Math.max(0, Math.floor(Number(itemMeta(item).hpMax) || 0)),
  }));
}

// The concentration saves of the damaged targets, after the commit: one per creature with the damage it took, one
// per dart for Magic Missile (each dart is its own damage). The cause lets an Undo withdraw them.
let areaConcentrationWarningSequence = 0;
async function defaultConcentrationWarnings(entries = [], _plan = {}, { sceneEpoch, causeHistoryEntryId = "" } = {}) {
  const damaged = (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry?.item?.id && entry.change?.mode === QUICK_HP_MODES.DAMAGE);
  const baseEventId = `area-${Date.now()}-${++areaConcentrationWarningSequence}`;
  const waves = [];
  const darts = Math.max(0, ...damaged.map((entry) => entry.change.magicMissile?.darts || 0));
  for (let dart = 0; dart < darts; dart += 1) {
    waves.push(damaged
      .filter((entry) => (entry.change.magicMissile?.darts || 0) > dart)
      .map((entry) => ({ itemId: entry.item.id, damage: entry.change.magicMissile.dartDamages[dart] })));
  }
  const whole = damaged.filter((entry) => !entry.change.magicMissile && (!entry.overchannel || entry.change.requested>entry.overchannel))
    .map((entry) => ({ itemId: entry.item.id, damage: entry.change.requested-(entry.overchannel || 0) }));
  if (whole.length) waves.unshift(whole);
  const backlash=damaged.filter(e=>e.overchannel).map(e=>({itemId:e.item.id,damage:e.overchannel}));
  if (backlash.length) waves.push(backlash);
  for (const [index, changes] of waves.entries()) {
    // The tokens as the commit left them, read again: a concentration the hit already ended (0 HP, Privo di
    // sensi) asks for no save.
    await broadcastConcentrationSaveWarnings(changes, {
      sceneEpoch,
      causeHistoryEntryId,
      eventId: `${baseEventId}:${index + 1}`,
    });
    // The saves the damage itself asks for (Dominate, Hideous Laughter): one per dart too.
    await broadcastEffectSaveDamageNotices(changes, {
      eventId: `${baseEventId}:effect:${index + 1}`,
    }).catch((error) => {
      console.warn("[spell-area] effect save notices:", error?.message || error);
    });
  }
}

function defaultRuntime(overrides = {}) {
  const epoch = currentSceneEpoch();
  const runtime = {
    sceneEpoch: epoch,
    visualSceneEpoch: epoch,
    isCurrent: (value = epoch) => isCurrentSceneEpoch(value),
    readItems: (ids = []) => ids.length ? OBR.scene.items.getItems(ids) : Promise.resolve([]),
    readAllItems: () => OBR.scene.items.getItems(),
    readSceneMetadata: () => OBR.scene.getMetadata(),
    readBossActionProfile: (binding) => createBossActionProfileStore().get(binding.profileId, binding.profileRevision),
    updateItems: (ids, callback) => OBR.scene.items.updateItems(ids, callback),
    addItems: (items) => OBR.scene.items.addItems(items),
    deleteItems: (ids) => OBR.scene.items.deleteItems(ids),
    getStaticZoneItems: (selector) => getStaticSpellZoneItems(selector),
    getItemBounds: (ids = []) => OBR.scene.items.getItemBounds(ids),
    getBoardTokenItems: (selector) => getSpellBoardTokenItems(selector),
    targetItems: [],
    buildStaticZoneItems: (options) => buildStaticSpellZoneItems(options),
    buildBoardTokenItem: (options) => buildSpellBoardTokenItem(options),
    createSpellInstanceId,
    runEffectsMutation,
    requireAppliedEffectsMutation,
    withItemMetaHistory,
    getHistoryEntries,
    syncHPVisuals: defaultSyncHPVisuals,
    readAuthoritativeHPVisualUpdates: defaultReadAuthoritativeHPVisualUpdates,
    syncHPBatchToMemory,
    emitFireballVisual,
    emitMatchedSpellVisual,
    emitMatchedClassFeatureVisual,
    getZeroHPConditionHistoryIds,
    onConcentrationWarnings: defaultConcentrationWarnings,
    onEffectSaveWarnings: async () => {},
    buildCallLightningCloudPlacement: async (_casterId, preview) => {
      const cloudPreview = buildCallLightningCloudPreview(preview);
      return cloudPreview
        ? {
          ruleId: "call-lightning:cloud",
          spellId: "call-lightning",
          preview: cloudPreview,
        }
        : null;
    },
    getInitiativeActorId: async () => null,
    validateSpatial: async () => ({ valid: true, errors: [] }),
    zoneTriggerRootItems: async (activation, runtime) => defaultZoneTriggerRootItems(
      activation,
      runtime,
    ),
    consumeZoneTrigger: (activation, runtime) => defaultConsumeZoneTrigger(
      activation,
      runtime,
    ),
    restoreZoneTrigger: (snapshot, runtime) => defaultRestoreZoneTrigger(
      snapshot,
      runtime,
    ),
    ...overrides,
  };
  if (!Number.isInteger(overrides.visualSceneEpoch)) {
    runtime.visualSceneEpoch = runtime.sceneEpoch;
  }
  return runtime;
}

async function defaultZoneTriggerRootItems(activation, runtime) {
  const ids = uniqueIds([
    ...(activation?.zoneItemIds || []),
    activation?.zoneItemId,
  ]);
  if (!ids.length) return [];
  const items = await runtime.readItems(ids);
  return items.filter((item) => pendingSpellZoneTriggerActivations([item])
    .some((entry) => entry.id === activation.id));
}

async function defaultConsumeZoneTrigger(activation, runtime) {
  const ids = uniqueIds([
    ...(activation?.zoneItemIds || []),
    activation?.zoneItemId,
  ]);
  if (!ids.length) return;
  await runtime.updateItems(ids, (drafts) => {
    for (const item of drafts) {
      const metadataKey = item.metadata?.[SPELL_STATIC_ZONE_META_KEY]
        ? SPELL_STATIC_ZONE_META_KEY
        : item.metadata?.[SPELL_AURA_META_KEY]
          ? SPELL_AURA_META_KEY
          : "";
      const metadata = item.metadata?.[metadataKey];
      if (!metadataKey || !metadata) continue;
      item.metadata = {
        ...(item.metadata || {}),
        [metadataKey]: {
          ...metadata,
          triggerRuntime: consumeSpellZoneTrigger(
            metadata.triggerRuntime,
            activation.id,
          ),
        },
      };
    }
  });
}

function zoneTriggerConsumeSideEffects(activation, rootItems = []) {
  const activationId = text(activation?.id || activation?.activationId);
  if (!activationId) return [];
  const targetId = uniqueIds(activation?.targetIds)[0] || "";
  return (Array.isArray(rootItems) ? rootItems : []).flatMap((item) => {
    const metadataKey = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
      ? SPELL_STATIC_ZONE_META_KEY
      : item?.metadata?.[SPELL_AURA_META_KEY]
        ? SPELL_AURA_META_KEY
        : "";
    if (!item?.id || !metadataKey) return [];
    return [{
      type: "reminder:consume-zone-activation",
      itemId: item.id,
      metadataKey,
      activationId,
      ...(targetId ? { targetId } : {}),
    }];
  });
}

async function defaultRestoreZoneTrigger(snapshot, runtime) {
  const snapshots = Array.isArray(snapshot) ? snapshot : [snapshot];
  const ids = snapshots.map((entry) => entry?.id).filter(Boolean);
  if (!ids.length) return;
  const byId = new Map(snapshots.map((entry) => [entry.id, entry]));
  await runtime.updateItems(ids, (drafts) => {
    for (const item of drafts) {
      const original = byId.get(item.id);
      const metadataKey = original?.metadata?.[SPELL_STATIC_ZONE_META_KEY]
        ? SPELL_STATIC_ZONE_META_KEY
        : original?.metadata?.[SPELL_AURA_META_KEY]
          ? SPELL_AURA_META_KEY
          : "";
      const metadata = original?.metadata?.[metadataKey];
      if (!metadataKey || !metadata) continue;
      item.metadata = {
        ...(item.metadata || {}),
        [metadataKey]: clone(metadata),
      };
    }
  });
}

// The duration a variant declares for itself (Pyrotechnics: the fireworks until the end of the caster's next turn, the
// smoke for 1 minute). The spell's pill ends with it, and the conditions under the pill go with the pill.
function spellWithChoiceTiming(spell, choiceValue) {
  const choices = Array.isArray(spell?.effectChoices) ? spell.effectChoices : [];
  const selected = choices.find((choice) => choice.id === choiceValue) || choices[0] || null;
  const declaresExpiry = !!selected && Object.prototype.hasOwnProperty.call(selected, "spellExpiry");
  const declaresTurns = Number(selected?.defaultTurns) > 0;
  if (!declaresExpiry && !declaresTurns) return spell;
  return {
    ...spell,
    ...(declaresTurns ? { defaultTurns: Math.floor(Number(selected.defaultTurns)) } : {}),
    ...(declaresExpiry ? { expiry: selected.spellExpiry ? { ...selected.spellExpiry } : null } : {}),
  };
}

function placementRuleFor(command, spell) {
  const placementId = text(command?.placement?.ruleId);
  if (placementId) {
    const placementChoice = text(
      command?.placement?.ruleChoice || command?.spell?.choiceValue,
    );
    return getSpellAreaRuleForPlacement(
      placementId,
      placementChoice,
    ) || getSpellAreaRuleById(placementId);
  }
  const triggerId = text(command?.execution?.zoneTrigger?.ruleId);
  if (triggerId) return getSpellAreaRuleById(triggerId);
  return getSpellAreaRules(spell?.id, { triggerType: "cast" })
    .find((rule) => rule.kind === "aura" || rule.kind === "zone" || rule.kind === "board-token")
    || null;
}

function auraMembershipOwnsCasterEffects(rule) {
  const targeting = rule?.zonePolicy?.membershipTargeting
    || rule?.targeting
    || {};
  const effectPolicy = rule?.effectPolicy || {};
  const hasMembershipEffects = !!effectPolicy.effect
    || (Array.isArray(effectPolicy.effects) && effectPolicy.effects.length > 0);
  return effectPolicy.mode === "while-inside"
    && targeting.includeCaster === true
    && hasMembershipEffects;
}

function appliedTargetIds(command, placement) {
  const placementTargets = uniqueIds(placement?.targetIds);
  return placementTargets.length && placement?.status === "confirmed"
    ? placementTargets
    : uniqueIds(command?.targeting?.targetIds);
}

function triggerFrom(command, runtime) {
  if (command?.source?.kind !== "zone-trigger") return null;
  return runtime.zoneTrigger || command.execution?.zoneTrigger || null;
}

async function buildPlan(command, runtime) {
  const spellId = text(command?.spell?.spellId);
  // A Wild Magic Surge casts it without concentration (spellCastContextCore.js).
  const spell = spellWithChoiceTiming(
    spellForCastContext(getSpellDefinition(spellId), command?.spell?.castContext),
    text(command?.spell?.choiceValue),
  );
  if (!spell) return { valid: false, errors: [{ code: "spell-not-found", message: "Incantesimo non trovato." }] };
  const teleportRule = getSpellTeleportRule(spell.id);
  // Thunder Step (CAP-TELEPORT, lotto T2): a teleport that is a step of the area cast. The thunder keeps its targets and
  // its own HP path; the passenger travels with the caster, out of the thunder (D1); the move joins the same entry (D2).
  const teleportStepRule = teleportRule ? null : getSpellTeleportStepRule(spell.id);
  const stepCommand = teleportStepRule && command?.teleportStep && typeof command.teleportStep === "object"
    ? command.teleportStep
    : null;
  if (teleportStepRule && !stepCommand) {
    return {
      valid: false,
      errors: [{
        code: "teleport-destination-required",
        message: "Scegli la destinazione del teletrasporto.",
      }],
    };
  }
  const movingRule = teleportRule || teleportStepRule;
  const stepPassengerId = text(stepCommand?.passengerId);
  const commandTargetIds = uniqueIds(command?.targeting?.targetIds)
    .filter((id) => !stepPassengerId || id !== stepPassengerId);
  const passengerId = text(
    command?.teleport?.passengerId
      || stepPassengerId
      || (teleportRule && commandTargetIds.length === 1 ? commandTargetIds[0] : ""),
  );
  const targetIds = uniqueIds([
    ...commandTargetIds,
    ...(teleportRule && passengerId ? [passengerId] : []),
  ]);
  const liveItems = targetIds.length ? await runtime.readItems(targetIds) : [];
  const liveById = new Map(liveItems.map((item) => [item.id, item]));
  const missingTargetIds = targetIds.filter((id) => !liveById.has(id));
  if (missingTargetIds.length) {
    return {
      valid: false,
      errors: [{
        code: "target-missing",
        message: `Bersagli non più presenti: ${missingTargetIds.join(", ")}.`,
      }],
    };
  }
  const allItems = await runtime.readAllItems();
  const allById = new Map(allItems.map((item) => [item.id, item]));
  const casterId = text(command?.spell?.casterId);
  const caster = casterId
    ? allById.get(casterId)
      || liveById.get(casterId)
      || (await runtime.readItems([casterId]))[0]
      || null
    : null;
  const sculpted=command.outcomes?.sculptedIds;
  if (sculpted?.length && !validSculpt(sculpted,casterId,targetIds,command.outcomes.byTarget,
      sculptLimit(caster,spell,command.spell))) {
    return {valid:false,errors:[{code:"sculpt-changed",message:"Verifica Plasmare Incantesimi e i bersagli visibili."}]};
  }
  // Read the current caster as in Attacchi. Do not turn the successful save into a failed one.
  if (spell.level===0 && command.hp?.mode==="damage" && command.hp.outcomeFactors &&
      pcAttackHasPotentCantrip(caster?.metadata?.[META_KEY]?.initiativeCard)) {
    const factors={...command.hp.outcomeFactors};
    for (const id of targetIds) {
      factors[id]=evokerFactor(factors[id],command.outcomes?.byTarget?.[id],true,sculpted,id);
    }
    command={...command,hp:{...command.hp,outcomeFactors:factors}};
  }
  // Lot F7-2 of docs/STUDIO_TALENTI.md: the resistances the caster's spells ignore, read from its card (never from the
  // request), for every defense of this cast (hp.resistanceBypass), as the panel's preview counts them.
  if (command?.hp && typeof command.hp === "object") {
    command = { ...command, hp: { ...command.hp, graveTarget:null, gravePrimary:false, orderPrimary:null, damageSource:caster ? {id:caster.id,creatureKey:creatureKey(caster)} : null,
      resistanceBypass: featResistanceBypassForItem(caster, META_KEY, { spell: true }) } };
  }
  let bossActionProfile = null;
  let bossAction = null;
  if (command.monsterActionContext) {
    const binding = caster?.metadata?.[META_KEY]?.initiativeCard?.bossActionBinding;
    const cause = command.monsterActionContext.cause;
    if (!isBossActionCreature(caster) || !binding || binding.profileId !== cause.profileId || binding.profileRevision !== cause.profileRevision
        || binding.phaseId !== cause.phaseId || bossInstanceForItem(caster,binding) !== cause.bossInstanceId) {
      return { valid: false, errors: [{ code: "monster-action-binding-stale", message: "Il binding del boss è cambiato: riapri Spellcasting." }] };
    }
    try {
      bossActionProfile = validateBossActionProfile(await runtime.readBossActionProfile(binding));
      bossAction = bossActionProfile.abilities.find((action) => action.id === cause.actionId);
      if (bossActionProfile.profileId !== binding.profileId
        || bossActionProfile.profileRevision !== binding.profileRevision
        || bossActionProfile.phaseId !== binding.phaseId
        || bossActionProfile.bossDefinitionId !== binding.bossDefinitionId
        || !bossAction || bossAction.name !== cause.actionName
        || !["SUPPORTED", "PARTIAL"].includes(bossAction.automation)
        || bossAction.execution?.kind !== "spell-reference"
        // The cast spell must be one the Spellcasting action lists, and the one the context names.
        || !bossSpellReferenceIds(bossAction.execution).includes(spell.id)
        || command.monsterActionContext.referencedSpell?.id !== spell.id
        || bossAction.execution.saveDC !== command.monsterActionContext.spellcasting?.saveDC
        || bossAction.execution.attackBonus !== command.monsterActionContext.spellcasting?.attackBonus) {
        throw new Error("monster-action-definition-invalid");
      }
    } catch {
      return { valid: false, errors: [{ code: "monster-action-definition-invalid", message: "La definizione locale dell’azione boss non corrisponde: riapri Spellcasting." }] };
    }
  }
  const passenger = passengerId
    ? allById.get(passengerId) || liveById.get(passengerId) || null
    : null;
  if (movingRule) {
    if (passengerId && !passenger) {
      return {
        valid: false,
        errors: [{
          code: "target-missing",
          message: `Passeggero non più presente: ${passengerId}.`,
        }],
      };
    }
    const passengerValidation = validateSpellTeleportPassenger({
      rule: spell.id==="misty-step" && passenger
        ? getSpellTeleportRule(spell.id,{mistyWanderer:getEnabledClassFeatures(caster?.metadata?.[META_KEY]?.initiativeCard || {})
            .some(f=>f.id===MISTY_WANDERER)}) : movingRule,
      caster,
      passenger,
    });
    if (!passengerValidation.valid) {
      return {
        valid: false,
        errors: errorList(passengerValidation.errors, "passenger-invalid"),
      };
    }
    if (command?.targeting?.spatialValidation?.passengerAdjacent === false) {
      return {
        valid: false,
        errors: [{
          code: "passenger-not-adjacent",
          message: "Il passeggero deve essere adiacente al caster.",
        }],
      };
    }
  }
  const teleportSubjectIds = movingRule
    ? uniqueIds([casterId, passengerId])
    : [];
  const placement = command?.placement || null;
  const placementRuleChoice = text(
    placement?.ruleChoice || command?.spell?.choiceValue,
  );
  const placementRule = placementRuleFor(command, spell);
  const zoneTriggerResolution = command?.source?.kind === "zone-trigger";
  const mobileAura = !zoneTriggerResolution && placementRule?.kind === "aura";
  const mobileAuraMembershipOwnsCasterEffects = mobileAura
    && auraMembershipOwnsCasterEffects(placementRule);
  const boardToken = !zoneTriggerResolution && placementRule?.kind === "board-token";
  const cloudPending = spell.id === "call-lightning"
    && text(placement?.ruleId) === "call-lightning:cast";
  const terminalResolutionRequest = command?.source?.kind === "terminal-resolution";
  const staticZonePlacement = !zoneTriggerResolution
    && !terminalResolutionRequest
    && placementRule?.kind === "zone"
    && placement?.status === "confirmed";
  const delayedBlastFireballCast = isDelayedBlastFireball(spell)
    && command?.source?.kind === "cast"
    && text(command?.spell?.phase) === "cast";
  const targetScopedStaticZone = staticZonePlacement
    && placementRule?.zonePolicy?.targetScope === "spell-targets";
  const allowEmptyTargets = command?.targeting?.allowEmptyTargets === true
    || staticZonePlacement
    || mobileAura
    || boardToken
    || cloudPending
    || isTeleportSpell(spell.id)
    // Thunder Step: the thunder may roll over nobody, the caster goes all the same.
    || !!stepCommand;
  const targetContexts = command?.targeting?.targetContexts || {};
  const outcomeEntries = Object.entries(command?.outcomes?.byTarget || {});
  const outcomes = new Map(outcomeEntries);
  const saveWorkflowRule = twinnedSaveRule(getSpellSaveWorkflowRule(spell.id),command?.targeting?.twinnedSave);
  // The outcome the panel records for the attack: with the choice alone, a miss still applied the effects of a hit.
  const attackResolution = getSpellAttackResolution(
    spell,
    text(command?.outcomes?.attack) || text(command?.spell?.choiceValue),
    { slotLevel: command?.spell?.slotLevel, transmutedType:command?.spell?.castContext?.transmutedType },
  );
  const phaseResolution = command?.phaseResolution && typeof command.phaseResolution === "object"
    ? command.phaseResolution
    : null;
  const directDamageCast = command?.source?.kind === "cast"
    && text(command?.spell?.phase) === "cast"
    && getSpellCastResolutionRule(spell)?.resolution === "manual-damage";
  const configuredAutomation = command?.automation
    || getAreaSaveAutomation(spell, text(command?.spell?.choiceValue), command?.spell?.castContext)
    || spell.saveAutomation
    || null;
  const suppressInitialZoneAutomation = staticZonePlacement
    && placementRule?.zonePolicy?.initialResolution === "none";
  const automation = suppressInitialZoneAutomation
    ? {
      ...(configuredAutomation?.concentrationAction
        ? { concentrationAction: configuredAutomation.concentrationAction }
        : {}),
      trackOutcomes: [],
    }
    : configuredAutomation;
  let validation;
  try {
    validation = await runtime.validateSpatial({
      command,
      spell,
      items: allItems,
      targetIds,
      caster,
    });
  } catch (error) {
    if (!teleportRule) throw error;
    // Range/occupancy/visibility decisions that cannot be measured by the
    // plugin stay GM-assisted. The explicit destination and the shared
    // teleport side effect remain executable; a deterministic validation
    // result is still honored above this fallback.
    validation = {
      valid: true,
      errors: [],
      unavailable: true,
      diagnostic: error?.message || error?.name || "spatial-validation-unavailable",
    };
  }
  if (validation?.valid === false) {
    return {
      valid: false,
      errors: errorList(validation.errors, "spatial-validation-failed"),
    };
  }
  // Far Step (CAP-TELEPORT): a teleport that lasts keeps its pill, with the concentration, on the caster who moves.
  // Misty Step and Dimension Door have none.
  const lastingTeleport = !!teleportRule && spell.concentration === true && !!casterId;
  const resolution = teleportRule
    ? {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: lastingTeleport,
      casterId,
      targetIds,
      spellTargetIds: lastingTeleport ? [casterId] : [],
      ...(lastingTeleport ? { persistence: { owner: "caster" } } : {}),
      conditionApplications: [],
    }
    : terminalResolutionRequest
    ? {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: false,
      casterId,
      targetIds,
      spellTargetIds: [],
      conditionApplications: [],
    }
    : delayedBlastFireballCast
    ? {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: spell.concentration === true,
      casterId,
      targetIds: [],
      spellTargetIds: casterId ? [casterId] : [],
      persistence: { owner: "caster" },
      conditionApplications: [],
    }
    : attackResolution
    ? {
      valid: true,
      errors: [],
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      concentration: spell.concentration === true,
      casterId,
      targetIds,
      spellTargetIds: [],
      conditionApplications: [],
    }
    : phaseResolution
      ? {
        valid: true,
        errors: [],
        spellId: spell.id,
        spellName: spell.displayName || spell.name,
        concentration: spell.concentration === true,
        casterId,
        targetIds,
        spellTargetIds: [...targetIds],
        conditionApplications: [],
      }
    : directDamageCast
      ? {
        valid: true,
        errors: [],
        spellId: spell.id,
        spellName: spell.displayName || spell.name,
        concentration: spell.concentration === true,
        casterId,
        targetIds,
        spellTargetIds: [...targetIds],
        conditionApplications: Array.isArray(command?.resolution?.conditionApplications)
          ? command.resolution.conditionApplications
          : [],
      }
    : resolveSaveSpellResolution({
      spell,
      casterId,
      targetIds,
      outcomes: command?.outcomes?.required
        ? outcomes
        : saveWorkflowRule?.manualSaveAtTable === true
          ? new Map(targetIds.map((id) => [
            id,
            outcomes.get(id) || saveWorkflowRule.assumedOutcome || SAVE_SPELL_OUTCOMES.FAILED,
          ]))
          : new Map(targetIds.map((id) => [id, SAVE_SPELL_OUTCOMES.FAILED])),
      automation,
      allowEmptyTargets,
      saveWorkflowRule,
      slotLevel: command?.spell?.slotLevel,
      choiceValue: text(command?.spell?.choiceValue),
      pairwiseDistancesMeters: command?.targeting?.spatialValidation?.pairwiseDistancesMeters,
      casterDistancesMeters: command?.targeting?.spatialValidation?.casterDistancesMeters,
      validateSpatial: false,
      targetContexts,
      ignoreTargetLimit: command?.targeting?.ignoreTargetLimit === true,
    });
  if (!resolution.valid) {
    return { valid: false, errors: errorList(resolution.errors, "spell-resolution-invalid") };
  }
  // Trasformazioni, lotto W7 (docs/PIANO_TRASFORMAZIONI.md): each target the spell takes gets the form of its row, a pill
  // of the spell's instance; the coordinator swaps the hit points (lotto W5).
  if (transformationSpellTemplate(spell.id) && !zoneTriggerResolution) {
    const shaped = transformationSpellApplications({ spellId: spell.id, takenIds: resolution.failedIds || [], targetContexts,
      sourceFeatureId:command?.spell?.castContext?.sourceFeatureId,
      items: [...liveItems, ...(caster ? [caster] : [])], caster });
    if (shaped.errors.length) {
      return { valid: false, errors: shaped.errors.map((message) => ({ code: "transformation-form", message })) };
    }
    resolution.conditionApplications = [...(resolution.conditionApplications || []), ...shaped.applications];
  }
  const monsterActionSaveDC = command?.monsterActionContext?.spellcasting?.saveDC;
  if (monsterActionSaveDC !== undefined) {
    for (const application of resolution.conditionApplications || []) {
      if (!application.options?.saveReminder) continue;
      application.options = {
        ...application.options,
        saveReminder: spellEffectConditionOptions({
          saveReminder: application.options.saveReminder,
        }, { spellSaveDC: monsterActionSaveDC }).saveReminder,
      };
    }
  }

  const turbineChains = spell.id === "xanathar-turbine" && !zoneTriggerResolution
    ? resolveTurbineTargetChains({
      targetIds,
      outcomes,
      targetContexts,
      targetItems: liveItems,
      gridDpi: placement?.preview?.dpi,
    })
    : null;
  if (turbineChains && !turbineChains.valid) {
    return {
      valid: false,
      errors: turbineChains.errors.map((error) => ({
        code: error.code,
        message: `${error.targetId}: ${error.message}`,
      })),
    };
  }

  const stateMetadata = await runtime.readSceneMetadata();
  const war=caster && command?.source?.kind==="cast" && !command.monsterActionContext && !command.readiedRelease?.instanceId
    ? warMagicTurn(caster,stateMetadata?.[ID+"/state"],spell) : null;
  const previous=itemMeta(caster).pcAttackState;
  let warPatch=runtime.elderCast?.patch || war && {id:casterId,fields:{pcAttackState:{
    expected:previous===undefined?{present:false}:{present:true,value:clone(previous)},
    value:{...previous,version:1,monkTurn:war},
  }}};
  let bossActionUse = null;
  if (bossAction) {
    try {
      bossActionUse = buildBossActionUse({
        profile: bossActionProfile, action: bossAction, sourceItem: caster,
        actionInstanceId: command.monsterActionContext.cause.actionInstanceId,
        round: stateMetadata?.[`${ID}/state`]?.round,
        spellId: spell.id,
      });
    } catch (error) {
      return { valid: false, errors: [{ code: "monster-action-usage-unavailable", message: normalizedError(error).message }] };
    }
  }
  const appliedAt = appliedAtForState(
    stateMetadata?.[`${ID}/state`] || {},
    await runtime.getInitiativeActorId(),
  );
  const activeConcentration = activeConcentrationForSpell(caster, spell);
  if (terminalResolutionRequest) {
    const parentInstanceId = text(command?.source?.parentInstanceId);
    const requestId = text(command?.source?.requestId);
    const pending = activeConcentration?.pendingTermination;
    if (!parentInstanceId || !requestId
      || text(activeConcentration?.instanceId) !== parentInstanceId
      || text(pending?.instanceId) !== parentInstanceId
      || text(pending?.requestId) !== requestId) {
      return {
        valid: false,
        errors: [{
          code: "terminal-resolution-stale",
          message: "La risoluzione terminale non è più attiva per questa istanza.",
        }],
      };
    }
  }
  if (command?.source?.kind === "prepared-resolution") {
    const parentInstanceId = text(command.source.parentInstanceId);
    if (!parentInstanceId) {
      return {
        valid: false,
        errors: [{
          code: "prepared-instance-required",
          message: "La risoluzione preparata richiede l'istanza parent.",
        }],
      };
    }
    // Without concentration the prepared instance is the caster's pill (Symbol's glyph).
    const preparedInstance = spell.concentration === true
      ? activeConcentration
      : (Array.isArray(itemMeta(caster)[SPELLS_KEY]) ? itemMeta(caster)[SPELLS_KEY] : []).find((entry) => (
        text(entry?.instanceId) === parentInstanceId
        && text(entry?.spellId) === text(spell.id)
        && text(entry?.castContext?.phase) === "prepare"
      )) || null;
    if (!preparedInstance?.instanceId) {
      return {
        valid: false,
        errors: [{
          code: "prepared-instance-missing",
          message: "L'istanza preparata non è più attiva.",
        }],
      };
    }
    if (text(preparedInstance.instanceId) !== parentInstanceId) {
      return {
        valid: false,
        errors: [{
          code: "prepared-instance-stale",
          message: "L'istanza preparata è cambiata: ripeti la risoluzione.",
        }],
      };
    }
  }
  // The release of a readied spell (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): its hold still on the caster, read live.
  const readiedHoldId = text(command?.readiedRelease?.instanceId);
  if (readiedHoldId && !(Array.isArray(itemMeta(caster)[SPELLS_KEY]) ? itemMeta(caster)[SPELLS_KEY] : []).some((entry) => (
    text(entry?.instanceId) === readiedHoldId && entry?.castContext?.readied === true
  ))) {
    return {
      valid: false,
      errors: [{
        code: "readied-hold-missing",
        message: "L'incantesimo preparato non c'è più: è svanito o è già stato rilasciato.",
      }],
    };
  }
  const rawTrigger = triggerFrom(command, runtime);
  const trigger = command?.execution?.zoneTrigger || null;
  let spellInstanceId = text(trigger?.instanceId);
  let concentrationAction = "";
  let resolved = {
    ...resolution,
    spellTargetIds: [...(resolution.spellTargetIds || [])],
  };
  const hpBranch = !trigger && HP_BRANCH_SPELL_ID_SET.has(spell.id)
    ? planAreaHpBranch({ spell, command, resolution: resolved, liveItems, allItems, caster, targetContexts })
    : null;
  if (hpBranch?.conditionApplications.length) {
    resolved.conditionApplications = [...(resolved.conditionApplications || []), ...hpBranch.conditionApplications];
  }
  const cleanse = !trigger && CLEANSE_SPELL_ID_SET.has(spell.id)
    ? planAreaCleanse({ spell, command, liveItems, targetContexts })
    : null;
  const stabilize = !trigger && STABILIZE_SPELL_ID_SET.has(spell.id)
    ? planAreaStabilize({ spell, liveItems })
    : null;
  if (stabilize?.errors.length) return { valid: false, errors: stabilize.errors };
  if ((mobileAura || boardToken) && casterId) {
    resolved.spellTargetIds = boardToken && placementRule?.boardToken?.spellOwner === "caster"
      ? [casterId]
      : mobileAura && placementRule?.targeting?.confirmTargets === false
        ? [casterId]
        : uniqueIds([...resolved.spellTargetIds, casterId]);
  }
  // The counter of an area spell without a zone (Melf's Minute Meteors) needs a pill to live on: the caster's.
  if (!trigger && casterId && casterHoldsAreaCounter({ spell, command, mobileAura, boardToken })) {
    resolved.persistence = { ...(resolved.persistence || {}), owner: "caster" };
  }
  if (caster && resolved.conditionApplications?.length) {
    const warded=new Set(liveItems.filter(item=>hasNatureWard(item.metadata?.[META_KEY]?.initiativeCard)).map(item=>item.id));
    if (warded.size) resolved=natureWardResolution(resolved,revisedCreatureType(caster),warded);
  }
  const effectSubjectIds = uniqueIds([
    ...resolved.spellTargetIds,
    ...(resolved.conditionApplications || []).flatMap((application) => application.targetIds || []),
    ...teleportSubjectIds,
  ]);
  let effectOperations = [];
  if (terminalResolutionRequest) {
    spellInstanceId = text(command?.source?.parentInstanceId);
    concentrationAction = "terminal";
  } else if (trigger) {
    concentrationAction = "trigger";
    effectOperations = saveSpellTriggerResolutionOperations({
      resolution: resolved,
      instanceId: spellInstanceId,
      casterName: itemName(caster),
      turns: remainingSpellTurns(allItems, spellInstanceId, spell.defaultTurns || 1),
      spellExpiry: spell.concentration ? { mode: "concentration" } : spell.expiry || null,
      appliedAt,
    });
  } else {
    const preparedParentInstanceId = text(command?.source?.parentInstanceId);
    concentrationAction = command?.source?.kind === "prepared-resolution"
      ? "dismiss"
      : automation?.concentrationAction === "dismiss"
      ? "dismiss"
      : "replace";
    spellInstanceId = concentrationAction === "extend"
      ? text(activeConcentration.instanceId)
      : concentrationAction === "dismiss" && preparedParentInstanceId
        ? preparedParentInstanceId
      : (await runtime.createSpellInstanceId?.() || `spell:${Date.now().toString(36)}`);
    effectOperations = saveSpellResolutionOperations({
      resolution: resolved,
      instanceId: spellInstanceId,
      casterName: itemName(caster),
      turns: getSpellDurationTurns(spell, command?.spell?.castContext) || 1,
      spellExpiry: spell.concentration ? { mode: "concentration" } : spell.expiry || null,
      appliedAt,
      concentrationAction,
      ...(command?.source?.kind === "prepared-resolution"
        ? { concentrationReference: preparedParentInstanceId }
        : {}),
      castContext: castContextFor({
        spell,
        resolution: resolved,
        command,
        mobileAura,
        boardToken,
        placement,
        caster,
      }),
      summaryParts: getSpellSummaryParts(
        spell,
        text(command?.spell?.choiceValue),
        castContextFor({
          spell,
          resolution: resolved,
          command,
          mobileAura,
          boardToken,
          placement,
          caster,
        }) || { slotLevel: command?.spell?.slotLevel },
      ),
    });
    if (spell.id === "xanathar-prigione-mentale") effectOperations = withPrisonOrigin(effectOperations, liveById);
    // CAP-ORIGIN, lotto O4: a prepared spell whose resolution leaves nothing behind (Freezing Sphere's kept globe, an
    // instant explosion) ends with it: its pill on the caster goes in the same command, and one Undo puts it back.
    // Symbol's glyph becomes its zone instead, with the same instance.
    if (command?.source?.kind === "prepared-resolution" && preparedParentInstanceId && casterId
      && spell.concentration !== true && placementRule?.kind === "instant") {
      effectOperations.push({
        type: "spell:remove-instance",
        targetIds: [casterId],
        instanceId: preparedParentInstanceId,
      });
    }
    const attackEffects = Array.isArray(attackResolution?.effects)
      ? attackResolution.effects
      : attackResolution?.effect
        ? [attackResolution.effect]
        : [];
    const hitTargets=command.outcomes?.attacks?.filter(a=>a.outcome!=="miss").map(a=>a.id) || targetIds;
    if (attackEffects.length && hitTargets.length) {
      for (const effect of attackEffects) {
        const attackEffectOptions = spellEffectConditionOptions(
          effect,
          {
            sourceId: casterId,
            sourceName: itemName(caster),
            ...(appliedAt ? { appliedAt } : {}),
            expiry: effect.expiry || spell.expiry || { mode: "manual" },
          },
        );
        effectOperations.push({
          type: "condition:add",
          targetIds:hitTargets,
          conditionName: text(effect.label),
          options: {
            ...attackEffectOptions,
            parentEffectId: "",
            type: "automatic",
            spellId: spell.id,
            spellName: spell.displayName || spell.name,
          },
        });
      }
      effectOperations.push({
        type: "condition:automate",
        subjectIds: hitTargets,
      });
    }
    if (mobileAura && casterId && Array.isArray(spell.effects)) {
      // Se la membership include il caster, il controller dell’aura applica
      // già l’effetto condiviso sul caster. Gli effetti personali restano
      // soltanto per le aure che lo escludono dalla membership.
      const personalEffects = mobileAuraMembershipOwnsCasterEffects
        ? []
        : spell.effects
          .filter((effect) => (
            (effect?.kind === "buff" || effect?.kind === "debuff")
            && text(effect?.label)
          ))
          .map((effect) => ({
            type: "condition:add",
            targetIds: [casterId],
            conditionName: text(effect.label),
            options: spellEffectConditionOptions(effect, {
              sourceId: casterId,
              sourceName: itemName(caster),
              appliedAt,
              expiry: spell.concentration ? { mode: "concentration" } : { mode: "manual" },
            }, spellInstanceId),
          }));
      if (personalEffects.length) {
        effectOperations.push(...personalEffects, {
          type: "condition:automate",
          subjectIds: [casterId],
        });
      }
    }
  }

  if (turbineChains?.captureTargetIds?.length) {
    effectOperations.push(...turbineRestrainedOperations({
      targetIds: turbineChains.captureTargetIds,
      parentEffectId: spellInstanceId,
      sourceId: casterId,
      sourceName: itemName(caster),
      spellName: spell.displayName || spell.name,
      spellId: spell.id,
      appliedAt,
    }));
  }

  if (terminalResolutionRequest) {
    effectOperations.push(buildTerminationResumeOperation({
      casterId,
      instanceId: spellInstanceId,
      requestId: text(command?.source?.requestId),
    }));
    effectSubjectIds.push(casterId);
  }

  // Thunder Step's destination is its own point, never the thunder's area.
  const teleportDestination = teleportRule
    ? teleportDestinationFromCommand(command, placement)
    : stepCommand
      ? teleportDestinationFromCommand({ teleport: { destination: stepCommand.destination } }, null)
      : null;
  if (stepCommand && !teleportDestination) {
    return {
      valid: false,
      errors: [{
        code: "teleport-destination-required",
        message: "Scegli la destinazione del teletrasporto.",
      }],
    };
  }
  const teleportOperationId = text(
    command?.commandId
      || command?.correlationId
      || runtime.operationId
      || runtime.commandId,
  );
  const teleportOrigin = caster?.position
    && Number.isFinite(Number(caster.position.x))
    && Number.isFinite(Number(caster.position.y))
    ? {
      x: Number(caster.position.x),
      y: Number(caster.position.y),
    }
    : null;
  const passengerRelativeOffset = command?.teleport?.passengerRelativeOffset
    && Number.isFinite(Number(command.teleport.passengerRelativeOffset.x))
    && Number.isFinite(Number(command.teleport.passengerRelativeOffset.y))
    ? {
      x: Number(command.teleport.passengerRelativeOffset.x),
      y: Number(command.teleport.passengerRelativeOffset.y),
    }
    : null;
  const livePassengerDestination = passengerId && teleportDestination
    ? spellTeleportDestinationForSubject(
      teleportDestination,
      teleportOrigin,
      passenger?.position,
    )
    : null;
  let passengerDestination = passengerId && teleportDestination
    ? livePassengerDestination
      || (passengerRelativeOffset ? {
        x: teleportDestination.x + passengerRelativeOffset.x,
        y: teleportDestination.y + passengerRelativeOffset.y,
      } : null)
    : null;
  if (spell.id==="misty-step" && passenger && caster) {
    const arrival=await feyStepArrival({caster,passenger,destination:teleportDestination,side:command.teleport?.passengerSide,
      dpi:Number(placement?.preview?.dpi),items:allItems,getItemBounds:runtime.getItemBounds});
    if (arrival.error) return {valid:false,errors:[{code:"fey-step-invalid",message:arrival.error}]};
    passengerDestination=arrival.position;
  }
  if (movingRule && passengerId && !passengerDestination) {
    return {
      valid: false,
      errors: [{
        code: "passenger-relative-position-missing",
        message: "La posizione relativa del passeggero non è disponibile.",
      }],
    };
  }
  const teleportSideEffects = movingRule && teleportDestination && casterId
    ? teleportSubjectIds.map((targetId) => ({
      type: "token:teleport",
      spellId: spell.id,
      targetId,
      position: targetId === casterId ? teleportDestination : passengerDestination,
      ...(spell.id === "xanathar-passo-del-tuono" ? { pace: thunderStepPace() } : {}),
      ...(directionFor(spell.id)?.teleport ? { pace: stepPace(directionFor(spell.id).teleport, hostClock()) } : {}),
      ...(teleportOperationId ? { operationId: teleportOperationId } : {}),
    }))
    : [];

  const visualSceneEpoch = Number.isInteger(runtime.visualSceneEpoch)
    ? runtime.visualSceneEpoch
    : runtime.sceneEpoch;

  const fireballVisualContext = spell.id === "fireball" && placement?.preview
    ? {
      casterId,
      eventId: spellInstanceId,
      preview: clone(placement.preview),
      sceneEpoch: visualSceneEpoch,
      // AN-4 of the VTT: the creatures the explosion takes, tinted as it bursts.
      targetIds: uniqueIds(command?.targeting?.targetIds),
    }
    : null;
  let matchedVisualContext = null;
  const chainLightningVisualTargetIds = uniqueIds(command?.targeting?.targetIds);
  // A cure or instant damage can be committed without leaving a spell pill.
  // Keep the command's resolved recipients, never the occupants of a template.
  const directedParty = directionFor(spell.id)?.party;
  const visualTargets = spell.id === "revivify" ? (stabilize?.heals || []).map(h => h.item.id)
    : spell.id === "lesser-restoration" ? chainLightningVisualTargetIds.filter(id => cleanse?.subjectIds.includes(id))
    : spell.id === "grease" ? resolved.failedIds || []
    : spell.id === wilting ? chainLightningVisualTargetIds.filter(id =>
        !unaffectedByWilting(revisedCreatureType(liveById.get(id))))
    : spell.id === "fog-cloud" || spell.id === "shatter" ? [] // Only the chosen point is public, never the occupants.
    : areaVisualTargets(spell.id, resolved, chainLightningVisualTargetIds, cleanse);
  // These branches follow the exact choice that created (or skipped) the static zone.
  const matchedVisualPlacementChoice = spell.id === destructiveWave ? waveEnergy(command)
    : directionFor(spell.id)?.partial || directionFor(spell.id)?.rev === "Zones" ? placementRuleChoice : text(
    command?.spell?.choiceValue || placement?.ruleChoice,
  );
  if (movingRule && teleportDestination) {
    matchedVisualContext = {
      spellId: spell.id,
      casterId,
      targetIds: casterId ? [casterId] : [],
      eventId: spellInstanceId,
      lifecycleId: spellInstanceId,
      preview: {
        destination: teleportDestination,
        origin: teleportOrigin || teleportDestination,
        start: teleportDestination,
        end: teleportDestination,
        type: "circle",
      },
      ...(spell.id === "xanathar-passo-del-tuono" && passengerDestination && passenger?.position
        ? { facts: { passenger: { id: passengerId, origin: clone(passenger.position), destination: clone(passengerDestination) } } } : {}),
      sceneEpoch: visualSceneEpoch,
    };
  } else if (spell.id === "chain-lightning" && chainLightningVisualTargetIds.length) {
    matchedVisualContext = {
      spellId: spell.id,
      casterId,
      targetIds: chainLightningVisualTargetIds,
      eventId: spellInstanceId,
      lifecycleId: spellInstanceId,
      sceneEpoch: visualSceneEpoch,
    };
  } else if (
    !placement?.preview
    && isMatchedSpellVisualSpell(spell.id)
    && (visualTargets.length || (directionFor(spell.id)?.catalogue && directionFor(spell.id).selfOnly && casterId))
  ) {
    matchedVisualContext = {
      spellId: spell.id,
      casterId,
      targetIds: visualTargets,
      eventId: spellInstanceId,
      lifecycleId: spellInstanceId,
      ...(directedParty && matchedVisualPlacementChoice ? { placementChoice: matchedVisualPlacementChoice } : {}),
      sceneEpoch: visualSceneEpoch,
    };
  } else if (placement?.preview && !teleportRule && !boardToken) {
    const matchedVisualPreview = clone(placement.preview);
    if (spell.id === "wall-of-fire" && placementRule?.geometry?.widthAnchor) {
      matchedVisualPreview.widthAnchor = placementRule.geometry.widthAnchor;
    }
    matchedVisualContext = {
      spellId: spell.id,
      casterId,
      targetIds: visualTargets,
      eventId: spellInstanceId,
      lifecycleId: spellInstanceId,
      preview: matchedVisualPreview,
      ...(matchedVisualPlacementChoice
        ? { placementChoice: matchedVisualPlacementChoice }
        : {}),
      // The cloud is placed below; the first bolt falls here.
      ...(spell.id === "call-lightning" ? { facts: { strike: clone(placement.preview.start) } } : {}),
      sceneEpoch: visualSceneEpoch,
    };
  }

  // A zone's later saves are no new cast of it: the pearl that bursts and the fire that burns have a moment of their own.
  if (directionFor(spell.id)?.catalogue && (trigger || terminalResolutionRequest)) matchedVisualContext = null;
  if (directionFor(spell.id)?.elemental && (trigger || terminalResolutionRequest)) {
    const cue = terminalResolutionRequest ? "blast" : "burn";
    const eventId = terminalResolutionRequest ? `${spellInstanceId}:blast` : trigger?.activationId || command.commandId;
    const preview = terminalResolutionRequest ? placement?.preview : null;
    matchedVisualContext = directionFor(spell.id).phases.some((phase) => phase.cue === cue) && (preview || (trigger && visualTargets.length))
      ? { spellId: spell.id, casterId, targetIds: visualTargets, eventId, lifecycleId: eventId, facts: { cue }, persistent: false,
        ...(preview ? { preview: clone(preview) } : {}), sceneEpoch: visualSceneEpoch }
      : null;
  }
  if (["xanathar-diavoletto-di-polvere","gust-of-wind"].includes(spell.id) && trigger) {
    matchedVisualContext = dustPush({ spellId:spell.id,casterId,instanceId:spellInstanceId,
      activationId:trigger.activationId || command.commandId,
      triggerId:rawTrigger?.triggerId || rawTrigger?.activation?.triggerId || trigger.triggerId,
      targetIds:chainLightningVisualTargetIds,
      outcomes:Object.fromEntries((resolved.failedIds || []).map(id => [id,"failed"])),
      sceneEpoch:visualSceneEpoch }) || null;
  }
  if (spell.id === "grease" && trigger) {
    // A repeat save never creates or restarts the terrain.
    const key = rawTrigger?.triggerId || rawTrigger?.activation?.triggerId || trigger.triggerId;
    matchedVisualContext = ["grease-save-on-entry", "grease-save-on-turn-end"].includes(key) && visualTargets.length
      ? { spellId: spell.id, casterId, targetIds: visualTargets, eventId: trigger.activationId || command.commandId,
        persistent: false, sceneEpoch: visualSceneEpoch }
      : null;
  }
  if (spell.id === "wall-of-thorns" && trigger) {
    const key = rawTrigger?.triggerId || rawTrigger?.activation?.triggerId || trigger.triggerId;
    matchedVisualContext = key === "wall-of-thorns-save-on-entry" && chainLightningVisualTargetIds.length
      ? { spellId: spell.id, casterId, targetIds: chainLightningVisualTargetIds, facts: { cue:"step" },
          eventId: [spellInstanceId,"step",trigger.activationId || command.commandId].join(":"),
          persistent:false, sceneEpoch:visualSceneEpoch }
      : null;
  }
  if (spell.id === "moonbeam" && trigger) {
    // Movement of the source never constitutes a creature entering the cylinder.
    const valid = /^moonbeam-save-on-(entry|turn-start)$/.test(rawTrigger?.triggerId || rawTrigger?.activation?.triggerId || trigger.triggerId || "");
    matchedVisualContext = valid ? { spellId: spell.id, casterId, targetIds: chainLightningVisualTargetIds,
      eventId: trigger.activationId || command.commandId, facts: { cue: "pulse" }, persistent: false, sceneEpoch: visualSceneEpoch } : null;
  }
  if (spell.id === "glyph-of-warding") {
    const mode = runtime.glyphMode;
    const intruder = liveItems.find(t => t.id === chainLightningVisualTargetIds[0]);
    const start = intruder?.position;
    const preview = placement?.preview || (start && { start, end: start, type: "circle" });
    matchedVisualContext = preview && ["fire","shock","ice","acid","peal"].includes(mode) ? {
      spellId: spell.id, casterId, targetIds: chainLightningVisualTargetIds, preview,
      persistent: false, facts: { cue: mode }, sceneEpoch: visualSceneEpoch, eventId: command.commandId || spellInstanceId,
    } : null;
  }
  let cloudPlacement = null;
  let cloudRule = null;
  if (cloudPending) {
    cloudPlacement = await runtime.buildCallLightningCloudPlacement(casterId, placement?.preview);
    cloudRule = cloudPlacement ? getSpellAreaRuleById(cloudPlacement.ruleId) : null;
    if (!cloudPlacement || !cloudRule) {
      return {
        valid: false,
        errors: [{ code: "call-lightning-cloud-placement-unavailable", message: "Posizionamento della nube non disponibile." }],
      };
    }
    if (matchedVisualContext) matchedVisualContext.preview = clone(cloudPlacement.preview);
  }

  const staticZoneTargetIds = uniqueIds(resolved.spellTargetIds);
  // La baseline dei trigger di una zona è la membership geometrica al cast,
  // non soltanto i target che il save workflow decide di tracciare.
  // Spell come Unto usano track:false: senza questa baseline, i token già
  // presenti al cast verrebbero scambiati per nuovi ingressi al primo reconcile.
  // Hallow: who stays unticked at the cast, and the caster unless ticked, is left out of the zone for good.
  const staticZoneUnselectedIds = staticZonePlacement && placementRule?.zonePolicy?.unselectedStayOut === true
    ? uniqueIds([casterId, ...confirmedSpellAreaTargetIds(placement, allItems.map((item) => item.id))])
      .filter((id) => !commandTargetIds.includes(id))
    : [];
  const staticZoneCastMemberIds = staticZonePlacement
    ? (targetScopedStaticZone
      ? staticZoneTargetIds
      : confirmedSpellAreaTargetIds(placement, allItems.map((item) => item.id)))
      .filter((id) => !staticZoneUnselectedIds.includes(id))
    : [];
  const committedStaticZonePlacement = staticZonePlacement
    && !spellZoneChoiceIsInstant(placementRule, placementRuleChoice)
    && (!targetScopedStaticZone || staticZoneTargetIds.length > 0);
  if (committedStaticZonePlacement) {
    const hasTrackedSpellInstance = effectOperations.some((operation) => (
      operation?.type === "spell:upsert"
      && text(operation.instanceId) === spellInstanceId
    ));
    // A zone that carries the creatures it holds (Watery Sphere, CAP-CARRIAGE) keeps its record on the caster even when
    // they carry theirs: the caster's pill has the ⚡ that moves it, with the creatures in it. So does every zone that
    // stays without its creatures (Entangle, Reverse Gravity: not one scoped to the spell's targets): freed by hand or
    // by a save, the last of them leaves the spell, its concentration and its zone on the caster (effectsMutationCore.js).
    const carriesCreatures = (placementRule?.zonePolicy?.movement?.carriedEffectIds?.length || 0) > 0
      || !targetScopedStaticZone;
    const ownerOperation = staticSpellZoneOwnerOperation({
      rule: placementRule,
      spell,
      instanceId: spellInstanceId,
      casterId,
      appliedAt,
      trackConcentration: spell.concentration === true && (!hasTrackedSpellInstance || carriesCreatures),
      ruleChoice: placementRuleChoice,
      slotLevel: command?.spell?.slotLevel,
      turns: getSpellDurationTurns(spell, command?.spell?.castContext),
      castContext: castContextFor({
        spell,
        resolution: resolved,
        command,
        mobileAura,
        boardToken,
        placement,
        caster,
      }),
      summaryParts: getSpellSummaryParts(
        spell,
        placementRuleChoice,
        castContextFor({
          spell,
          resolution: resolved,
          command,
          mobileAura,
          boardToken,
          placement,
          caster,
        }) || { slotLevel: command?.spell?.slotLevel },
      ),
    });
    if (ownerOperation) effectOperations.push(ownerOperation);
    const passiveTargetIds = staticZoneCastMemberIds;
    // Muro di Luce usa la membership dinamica della zona come unica fonte
    // della pill sui token. Applicarla anche qui al commit del cast può
    // concorrere con il primo reconcile e creare due istanze identiche.
    const runtimeOwnedZoneMembership = spell.id === "xanathar-muro-di-luce";
    if (!runtimeOwnedZoneMembership) {
      const membershipItems = Array.isArray(runtime.targetItems) && runtime.targetItems.length
        ? runtime.targetItems
        : allItems;
      const passivePlan = areaMembershipPlan({
        instanceId: spellInstanceId,
        sourceId: casterId,
        rule: placementRule,
        ruleChoice: placementRuleChoice,
        desiredTargetIds: passiveTargetIds,
        castContext: command?.spell?.castContext,
        items: membershipItems,
        metaKey: META_KEY,
        sourceName: itemName(caster),
        defaultExpiry: { mode: "manual" },
      });
      effectOperations.push(...passivePlan.operations);
    }
    effectSubjectIds.push(...passiveTargetIds);
  }
  if (cloudPlacement && cloudRule) {
    const ownerOperation = staticSpellZoneOwnerOperation({
      rule: cloudRule,
      spell,
      instanceId: spellInstanceId,
      casterId,
      appliedAt,
      trackConcentration: true,
      slotLevel: command?.spell?.slotLevel,
    });
    if (ownerOperation) effectOperations.push(ownerOperation);
  }

  const breaksExistingConcentration = effectOperations.some((operation) => (
    operation?.type === "concentration:break"
  ));
  // concentration:break comes with every concentration cast, also when the caster holds nothing: it ends the zones
  // and the board tokens of the spell the caster concentrates on, never those it keeps without concentration
  // (Guardian of Faith, Grease, a Glyph, Spiritual Weapon).
  const concentratedInstanceIds = new Set(Object.values(itemMeta(caster)[CONCENTRATION_KEY] || {})
    .map((entry) => text(entry?.instanceId))
    .filter(Boolean));
  const heldByConcentration = (metadataKey) => (item) => (
    concentratedInstanceIds.has(text(item?.metadata?.[metadataKey]?.instanceId))
  );
  const previousBoardTokenItems = breaksExistingConcentration
    ? (await runtime.getBoardTokenItems({ casterId })).filter(heldByConcentration(SPELL_BOARD_TOKEN_META_KEY))
    : boardToken
      ? await runtime.getBoardTokenItems({ instanceId: spellInstanceId })
      : [];
  const compositionKey = text(placementRule?.composition?.key) || "composition";
  const compositionObjects = boardToken && placementRule?.composition
    ? expandAnimatedObjectComposition(command?.spell?.castContext?.[compositionKey], { slotLevel: command?.spell?.slotLevel })
    : [];
  const batchPlacements = boardToken && placementRule?.composition
    ? (Array.isArray(placement?.preview?.positions) ? placement.preview.positions : [])
      .map((entry, index) => ({
        position: spellBoardTokenPlacementPosition(entry),
        objectSize: text(entry?.objectSize || compositionObjects[index]?.id),
        ordinal: Number.isInteger(Number(entry?.ordinal)) ? Number(entry.ordinal) : index,
      }))
      .filter((entry) => entry.position)
    : boardToken
      ? [{ position: spellBoardTokenPlacementPosition(placement?.preview), objectSize: "", ordinal: 0 }]
      : [];
  if (boardToken && placementRule?.composition
    && (batchPlacements.length !== compositionObjects.length
      || compositionObjects.some((object, index) => (
        text(batchPlacements[index]?.objectSize) !== object.id
      )))) {
    return {
      valid: false,
      errors: [{
        code: "animated-objects-placement-incomplete",
        message: "Ogni oggetto animato deve avere una posizione confermata.",
      }],
    };
  }
  const boardTokenEntityIds = batchPlacements.map(() => createSpellBoardTokenId());
  const boardTokenEntityId = boardTokenEntityIds[0] || "";
  if (["spiritual-weapon","phb2014-rampicante-afferrante"].includes(spell.id) && boardTokenEntityId && batchPlacements[0]?.position) {
    const start = batchPlacements[0].position;
    matchedVisualContext = { spellId: spell.id, casterId, zoneId: boardTokenEntityId, targetIds: [],
      preview: { start, end: start, type: "circle" }, eventId: spellInstanceId, lifecycleId: spellInstanceId, sceneEpoch: visualSceneEpoch };
  }
  const spellBoardTokenSideEffects = [
    ...teleportSideEffects,
    ...(breaksExistingConcentration ? [{
      type: "static-zone:remove-ended",
      selectors: [{ casterId }],
    }] : []),
    ...batchPlacements.map((entry, index) => ({
      type: "spell-board-token:place",
      entityId: boardTokenEntityIds[index],
      ...(placement?.preview?.reviewKey ? { reviewKey: placement.preview.reviewKey } : {}),
      spellId: spell.id,
      instanceId: spellInstanceId,
      casterId,
      slotLevel: command?.spell?.slotLevel,
      position: entry.position,
      ...(entry.objectSize ? { objectSize: entry.objectSize } : {}),
      ...(placementRule?.composition ? { batch: true, number: index + 1 } : {}),
      // The GM's exception to the range, given on the map (aoeTargetTool.js).
      ...(placement?.preview?.rangeOverride === true ? { rangeOverride: true } : {}),
    })),
  ];
  const previousStaticZoneItems = terminalResolutionRequest
    ? await runtime.getStaticZoneItems({ instanceId: spellInstanceId })
    : breaksExistingConcentration
    ? (await runtime.getStaticZoneItems({ casterId })).filter(heldByConcentration(SPELL_STATIC_ZONE_META_KEY))
    : (committedStaticZonePlacement || cloudPlacement)
      ? await runtime.getStaticZoneItems({ instanceId: spellInstanceId })
      : [];
  const nextStaticZoneItems = [
    ...(committedStaticZonePlacement ? runtime.buildStaticZoneItems({
      ruleId: placement.ruleId,
      instanceId: spellInstanceId,
      casterId,
      spellName: spell.displayName || spell.name,
      preview: placement.preview,
      ruleChoice: placementRuleChoice,
      targetIds: staticZoneCastMemberIds,
      exemptCreatureIds: [
        ...(castContextFor({
          spell,
          resolution: resolved,
          command,
          mobileAura,
          boardToken,
          placement,
          caster,
        })?.prismaticWall?.exemptCreatureIds || []),
        ...staticZoneUnselectedIds,
      ],
      followCaster: placementRule?.zonePolicy?.followCaster === true,
      casterOrigin: caster?.position,
    }) : []),
    ...(cloudPlacement ? runtime.buildStaticZoneItems({
      ruleId: cloudPlacement.ruleId,
      instanceId: spellInstanceId,
      casterId,
      spellName: spell.displayName || spell.name,
      preview: cloudPlacement.preview,
    }) : []),
  ];
  if (matchedVisualContext && nextStaticZoneItems.length) {
    const zoneRoot = nextStaticZoneItems.find((item) => (
      item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.role === "root"
    ));
    if (zoneRoot?.id) matchedVisualContext.zoneId = zoneRoot.id;
    if (spell.id === "wall-of-ice") {
      matchedVisualContext.facts = icePanels(nextStaticZoneItems, spellInstanceId, SPELL_STATIC_ZONE_META_KEY);
      if (matchedVisualContext.preview?.type === "circle") {
        matchedVisualContext.placementChoice = runtime.iceWallForm === "globe" ? "globe" : "dome";
      }
    }
    // The placement the loop is drawn from, so a reopened room can draw it again (embersVisualRehydrationCore).
    const zoneVisual = zoneRoot?.id ? zoneVisualMetadata({
      preview: matchedVisualContext.preview,
      placementChoice: matchedVisualContext.placementChoice,
      zonePosition: zoneRoot.position,
    }) : null;
    if (zoneVisual) zoneRoot.metadata = { ...zoneRoot.metadata, [EMBERS_ZONE_VISUAL_KEY]: zoneVisual };
  }

  effectSubjectIds.push(
    ...effectOperations.flatMap((operation) => [
      ...(Array.isArray(operation?.targetIds) ? operation.targetIds : []),
      ...(Array.isArray(operation?.subjectIds) ? operation.subjectIds : []),
    ]),
  );
  const teleportHPItems = liveItems;
  const magicMissileAllocation = spell.id === MAGIC_MISSILE_SPELL_ID ? magicMissileAllocationFor(command) : null;
  if (magicMissileAllocation && !magicMissileAllocation.valid) {
    return { valid: false, errors: [{
      code: "magic-missile-darts",
      message: magicMissileAllocation.error === "invalid"
        ? "Scrivi i danni dei dardi come numeri separati da spazi (es. 4 3)."
        : magicMissileAllocation.error === "missing"
        ? `${magicMissileAllocationText(magicMissileAllocation)}: inserisci il danno di ogni dardo.`
        : `${magicMissileAllocationText(magicMissileAllocation)}: ogni dardo deve avere un bersaglio.`,
    }] };
  }
  // CAP-ALLOCATION: Mass Heal's boxes are numbers, and their sum stays within the 700 (massHealCore.js).
  const massHealShares = spell.id === MASS_HEAL_SPELL_ID ? massHealAllocationFor(command, liveItems) : null;
  if (massHealShares && !massHealShares.valid) {
    return { valid: false, errors: [{
      code: "mass-heal-shares",
      message: massHealShares.error === "invalid"
        ? "Scrivi i PF di ogni bersaglio come numeri interi."
        : massHealShares.error === "no-targets"
        ? "Scegli le creature da curare."
        : `${massHealAllocationText(massHealShares)}: al massimo ${massHealShares.total} PF in tutto.`,
    }] };
  }
  const primary=!!spellCastPrimaryHit(spell.id);
  const prevented=[], entries=[], hitRetaliations=[], wards=new Map();
  let foe=null, returnedDamage=0;
  const cast=command;
  // Each attack has its own roll, defenses and on-hit features. The cast and
  // its slot, point cost and undo are still a single transaction.
  for (const strike of cast.outcomes?.attacks || [null]) {
    if (strike?.outcome==="miss") continue;
    if (strike) command={...cast,outcomes:{...cast.outcomes,attack:strike.outcome},
      hp:{...cast.hp,amount:strike.damage,outcomeFactors:{[strike.id]:"full"}}};
    const foeTarget=primary ? command.hp?.primaryTargetId || command.targeting?.primaryTargetId
      : strike ? strike.id : targetIds.length===1 ? targetIds[0] : "";
    const hit=primary ? command.hp?.primaryAttackOutcome : strike ? "hit" : attackResolution?.outcome;
    // Direct spells collapse critical to hit for their on-hit effects. Check the original roll before applying damage.
    const critical=primary ? hit==="critical" : (attackResolution || strike) && command.outcomes?.attack==="critical";
    if (critical && foeTarget && fungalCriticalGuard(liveById.get(foeTarget)))
      return {valid:false,errors:[{code:"fungal-body",message:FUNGAL_HIT}]};
    const bonusFoe=!foe && (attackResolution || primary || strike) && foeTarget && !spell.concentration
      ? await spellFoe({source:caster,target:liveById.get(foeTarget),state:stateMetadata?.[ID+"/state"],
        command,primary,instanceId:spellInstanceId || command.commandId || runtime.operationId || crypto.randomUUID(),
        appliedAt,ask:runtime.askFoe}) : null;
    if (bonusFoe?.error) return {valid:false,errors:[{code:"ranger-foe-cancelled",message:bonusFoe.error}]};
    if (bonusFoe) {
      foe=bonusFoe;
      command=foe.command;
      effectOperations.push(...foe.operations);
      effectSubjectIds.push(casterId);
    }
    // Resolve only the immediate attack. A miss can still deal acid damage and Ice Knife has a separate save.
    if (command.hp && foeTarget && (primary || attackResolution || strike)) {
      const wrath=await spellWrath(caster,liveById.get(foeTarget),hit,runtime.askOrderWrath);
      if (wrath?.reason) return {valid:false,errors:[{code:"order-wrath",message:wrath.reason}]};
      if (wrath) {
        const hp=command.hp;
        const bonus={type:"psychic",amount:wrath.amount};
        const base=spellHpDamageParts(hp) || [{type:hp.damageTypes?.[0] || spellDamageTypes(spell.id)[0],amount:hp.amount}];
        command={...command,hp:primary ? {...hp,orderPrimary:bonus} :
          {...hp,parts:[...base,bonus],amount:Number(hp.amount)+wrath.amount}};
        effectOperations.push(wrath.operation);
      }
      const spent=graveHit(caster,liveById.get(foeTarget),META_KEY,hit);
      if (spent.length) {
        command={...command,hp:{...command.hp,graveTarget:foeTarget,gravePrimary:primary}};
        effectOperations.push(...spent);
      }
    }
    const changes = hpEntries({
      command,prevented,wards,
      allItems,
      items: strike ? teleportHPItems.filter(item=>item.id===strike.id) : teleportHPItems,
      spell,
      prismaticSprayPlan: resolution.prismaticSpray,
    });
    // Ice Knife: only the direct hit can return damage. The explosion is a separate save.
    entries.push(...changes);
    const directHit=changes.find(e=>e.item.id===foeTarget);
    const returned=emissaryReturn(directHit?.item,caster,hit,
      primary?directHit?.change?.primaryRequested:directHit?.change?.requested,wards);
    if (returned) hitRetaliations.push(returned);
    if (returned?.damage && !returned.manual) returnedDamage+=returned.damage;
  }
  if (cast.outcomes?.attacks) command=cast;
  if (returnedDamage) {
    const meta=itemMeta(caster);
    const prior=entries.find(e=>e.item.id===caster.id);
    const change=calculateQuickHPChange({value:(prior?.change.requested || 0)+returnedDamage,
      hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,deathSaveDamage:takesDeathSaveDamage(meta)});
    if (prior) prior.change={...prior.change,...change};
    else entries.push({item:caster,outcome:"",change});
  }
  const guardianError=await transferGuardianDamage(entries,allItems,command?.hp?.damageReactions,wards);
  if (guardianError) return {valid:false,errors:[{code:"guardian-damage",message:guardianError}]};
  if (foe) warPatch=foe.turnPatch(entries,warPatch);
  // CAP-RELATION: Life Transference's two rows in place of a damage on the target: the caster's damage, the whole roll
  // with no defense, then the healing it gives (spellHpRelationCore.js).
  if (spellHpRelationRule(spell.id)) {
    const relationTargets = teleportHPItems.filter(trackedHP);
    const relationError = !caster || !trackedHP(caster)
      ? "il caster deve avere i PF tracciati."
      : relationTargets.length !== 1
        ? "scegli la creatura da curare."
        : text(relationTargets[0].id) === text(caster.id)
          ? "il caster non può scegliere sé stesso."
          : "";
    if (relationError) {
      return { valid: false, errors: [{ code: "hp-relation-target",
        message: `${spell.displayName || spell.name || "Trasferimento di vita"}: ${relationError}` }] };
    }
    const relation = spellHpRelationChanges({
      spellId: spell.id,
      amount: command?.hp?.amount,
      caster: itemMeta(caster),
      target: itemMeta(relationTargets[0]),
      life: lifeCast(lifeDomain(itemMeta(caster).initiativeCard),spell.id,command.spell.slotLevel),
      deathSaveDamage: takesDeathSaveDamage(itemMeta(caster)),
    });
    entries.splice(0, entries.length,
      { item: caster, outcome: "", change: relation.casterChange },
      ...(relation.targetChange?.changed ? [{ item: relationTargets[0], outcome: "healing", change: relation.targetChange }] : []));
  }
  if (hpBranch?.deaths.size) applyHpBranchDeaths(entries, hpBranch.deaths, liveItems);
  // CAP-MAXHP: the creatures whose cure here writes the maximum that comes back (applyCleanseHeals).
  const maxHpAwareIds = new Set();
  if (cleanse) {
    applyCleanseHeals(entries, cleanse.heals, maxHpAwareIds);
    effectOperations.push(...cleanse.operations);
    if (spell.id==="dispel-magic") {
      const ended=new Set(cleanse.operations.filter(op=>op.type==="spell:remove-requested").map(op=>op.instanceId));
      const gain=gainPowerSurges(caster,ended.size);
      if (gain) effectOperations.push(gain);
    }
    effectSubjectIds.push(...cleanse.subjectIds);
  }
  if (stabilize) {
    applyCleanseHeals(entries, stabilize.heals, maxHpAwareIds);
    applyStabilizeTallies(entries, stabilize.tallies);
    effectOperations.push(...stabilize.operations);
    effectSubjectIds.push(...stabilize.subjectIds);
  }
  let healer;
  if (caster && !spellHpRelationRule(spell.id) && entries.some(e=>e.change?.mode===QUICK_HP_MODES.HEAL)) {
    const card=itemMeta(caster).initiativeCard;
    const grave=graveHealing(circleOfMortality(card),spell.id,command.spell.slotLevel,
      entries.filter(e=>e.change?.mode===QUICK_HP_MODES.HEAL).map(e=>itemMeta(e.item)));
    if (grave?.mixed && !applyGraveHealing(entries,itemMeta,command.hp?.graveHealing))
      return {valid:false,errors:[{code:"grave-healing",message:"Indica anche la cura massima per i bersagli a 0 PF."}]};
    const features=lifeDomain(card);
    healer=applyLifeCast(entries,caster,itemMeta,lifeCast(features,spell.id,command.spell.slotLevel));
  }
  const casterHealingRatio = Number(getSpellCastResolutionRule(spell.id)?.casterHealingFromAppliedDamage) || 0;
  const damagePreview = casterHealingRatio > 0 ? buildSharedHpPreview(allItems, entries, command.sharedHp || {}) : null;
  if (damagePreview?.conflicts.length) return { valid: false,
    errors: damagePreview.conflicts.map(conflict => ({ code: conflict.reason, message: "Scegli l'importo per la riserva di PF condivisa." })) };
  const casterHealingEntry = casterHealingEntryFromAppliedDamage({
    entries: damagePreview?.groups.length ? sharedHpDamageEntries(entries, damagePreview.groups) : entries,
    caster,
    ratio: casterHealingRatio,
    bonus: casterHealingRatio ? drainBonus(itemMeta(caster).initiativeCard,spell.id,command.spell.slotLevel) : 0,
  });
  if (casterHealingEntry && !entries.some((entry) => entry.item?.id === casterHealingEntry.item?.id)) {
    entries.push(casterHealingEntry);
  }
  try {
    await applyDruidHealing({caster,entries,operations:runtime.extraOperations,readItems:()=>allItems,
      round:stateMetadata?.[ID+"/state"]?.round,
      ask:runtime.askChalice || runtime.askUnicorn || (request=>askUnicorn(OBR,request))});
  } catch (error) {
    return {valid:false,errors:[{code:error.code==="chalice-healing"?"chalice-healing":"unicorn-healing",message:error.message}]};
  }
  // Backlash is a separate hit after the spell. When the caster also stands in
  // the area there must still be a single guarded HP write for that creature.
  const overchannel=runtime.extraOperations?.some(op=>op.expectedUses!==undefined && op.pool?.id==="mago-saturazione-magica-usi");
  const backlash=overchannel && runtime.extraOperations.find(op=>op.type==="hp:set" && op.overchannel)?.updates?.[0];
  if (backlash) {
    const meta=itemMeta(caster);
    const prior=entries.find(e=>e.item.id===caster?.id);
    if (!caster || backlash.itemId!==caster.id || meta.hp!==backlash.expectedHP?.value ||
        meta.hpMax!==backlash.expectedHPMax?.value || prior && prior.change.mode!==QUICK_HP_MODES.DAMAGE)
      return {valid:false,errors:[{code:"overchannel-changed",message:"Verifica i PF del Mago prima di usare Saturazione Magica."}]};
    const amount=backlash.hpIntent.amount;
    const change=calculateQuickHPChange({value:(prior?.change.requested || 0)+amount,mode:QUICK_HP_MODES.DAMAGE,
      hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,deathSaveDamage:takesDeathSaveDamage(meta)});
    if (prior) {
      prior.change={...prior.change,...change};
      prior.overchannel=amount;
    } else entries.push({item:caster,outcome:"",change,overchannel:amount});
  }
  const sharedHpPreview = buildSharedHpPreview(allItems, entries, command.sharedHp || {});
  if (sharedHpPreview.conflicts.length) return { valid: false, errors: sharedHpPreview.conflicts.map(conflict => ({
    code: conflict.reason, message: conflict.reason === "shared-hp-selection-required"
      ? "Scegli l'importo da applicare alla riserva di PF condivisa." : "Verifica il collegamento dei PF del bersaglio.",
  })) };
  // With shared HP or a teleport the HP go through the coordinator, which applies the death saves, Death Ward and
  // Warding Bond itself.
  const reactionHp = !sharedHpPreview.groups.length && !isTeleportSpell(spell.id)
    ? await applyAreaReactionHp(entries, allItems, hpBranch?.wardedIds || new Set(), spell, command, runtime.askFortitude, wards)
    : { operations: [], notes: [], records: [] };
  if (!reactionHp) return {valid:false,errors:[{code:"fortitude-cancelled",message:"Tempra dei Non Morti annullata."}]};
  // Transfers and direct hits spend one balance. Publish it only after both are known.
  effectOperations.push(...wardOperations(wards));
  const projections=command.hp?.damageReactions?.filter(row=>row.reactionId==="projected-ward");
  if (projections?.length) {
    const message=applyProjectedWards(effectOperations,allItems,projections,
      [...prevented,...entries.flatMap(entry=>entry.reactionRecords || [])],runtime.extraOperations || []);
    if (message) return {valid:false,errors:[{code:"projected-ward",message}]};
    effectSubjectIds.push(...projections.map(row=>row.reactorId));
  }
  effectSubjectIds.push(...wards.keys());
  effectOperations.push(...reactionHp.operations);
  for (const operation of reactionHp.operations) {
    if (operation.type === "condition:remove-instances") {
      effectSubjectIds.push(...operation.removals.map(removal => removal.itemId));
    }
  }
  // CAP-TEMP, lotto T3a: the pill that ends when the temporary hit points it gave are gone (Armor of Agathys), for the
  // HP this command writes itself (the coordinator does it for its own).
  if (!sharedHpPreview.groups.length && !isTeleportSpell(spell.id)) {
    for (const entry of entries) {
      const meta = itemMeta(entry.item);
      const source = String(meta.tempHpSource || "").trim();
      if (!source || !(entry.change.tempHp > 0) || entry.change.afterTempHp !== 0) continue;
      const pill = getConditionInstances(meta.conditions || {})
        .find((instance) => instance?.active !== false && String(instance?.id || "") === source
          && instance?.mechanics?.endsWhenTempHpGone === true);
      if (pill) effectOperations.push({ type: "condition:remove-instances", removals: [{ itemId: entry.item.id, instanceId: pill.id }] });
    }
  }
  if (command.source?.kind==="cast" && command.spell?.phase==="cast") {
    for (const id of targetIds) {
      if (!["passed","failed"].includes(outcomes.get(id))) continue;
      const spent=spendEldritchMark(allById.get(id),casterId);
      if (spent.length) {
        effectOperations.push(...spent);
        effectSubjectIds.push(id);
      }
    }
  }
  for (const id of targetIds) {
    const ended=beguileEnds(allById.get(id),casterId);
    if (!ended.length) continue;
    const rolled=["passed","failed","hit","miss","critical"].includes(outcomes.get(id))
      || ["hit","miss","critical"].includes(command.outcomes?.attack);
    if (rolled || entries.some(row=>row.item.id===id && row.change?.requested>0 && command.hp?.mode==="damage")) {
      effectOperations.push({type:"condition:remove-instances",removals:ended.map(({itemId,instanceId})=>({itemId,instanceId}))});
      effectSubjectIds.push(id);
    }
  }
  if (caster && command.hp?.mode==="damage") {
    const marked=markTrigger(caster,entries.filter(row=>row.change?.requested>0).map(row=>row.item.id),stateMetadata?.[ID+"/state"]);
    if (marked.length) {
      effectOperations.push(...marked);
      effectSubjectIds.push(casterId);
    }
  }
  const areaDeathSaves = !sharedHpPreview.groups.length && !isTeleportSpell(spell.id)
    ? planAreaDeathSaves(entries)
    : { operations: [], instantDeathIds: new Set() };
  effectOperations.push(...areaDeathSaves.operations);
  // Lotto W7e: dead in a Mass Polymorph form, the creature is back to its own (the pill ends, its temporary hit points
  // with it).
  for (const entry of entries) {
    if (!areaDeathSaves.instantDeathIds.has(entry.item.id)) continue;
    const removals = getConditionInstances(itemMeta(entry.item).conditions || {})
      .filter((instance) => instance?.active !== false && transformationTemporaryHpOf(instance) !== null)
      .map((instance) => ({ itemId: entry.item.id, instanceId: String(instance.id || "") }));
    if (removals.length) effectOperations.push({ type: "condition:remove-instances", removals });
  }
  const zeroHPBoardTokenIds = uniqueIds(entries
    .filter((entry) => (
      entry.change.afterHP === 0
      && entry.item?.layer === "PROP"
      && entry.item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]?.kind === "spell-board-token"
    ))
    .map((entry) => entry.item.id));
  const damageEndsRemovals = entries
    .filter((entry) => entry.change?.delta < 0 || (entry.unicorn || entry.chalice)?.before?.delta < 0 || entry.change?.blessedHealer > 0 || entry.change?.transformationReverted === true)
    .flatMap((entry) => {
      const meta = itemMeta(entry.item);
      const instances = getConditionInstances(meta.conditions || {});
      const removalIds = resolveDamageEndsConditionRemovals(instances);
      return removalIds.map((instanceId) => ({
        itemId: entry.item.id,
        instanceId,
      }));
    });
  const zeroHPReconcileIds = quickHPZeroReconcileTargetIds(
    // Morto, never Privo di sensi, for a creature the command kills.
    entries.filter((entry) => !zeroHPBoardTokenIds.includes(entry.item.id) && !areaDeathSaves.instantDeathIds.has(entry.item.id)),
    (entry) => {
      const meta = itemMeta(entry.item);
      return resolveZeroHPUnconsciousAction({
        ...meta,
        hp: entry.change.afterHP,
        hpMax: entry.change.hpMax,
        tempHp: entry.change.afterTempHp,
      }, getConditionInstances(meta.conditions || {}));
    },
  );
  spellBoardTokenSideEffects.push(...zeroHPBoardTokenIds.map((itemId) => ({
    type: "spell-board-token:remove",
    itemId,
  })));
  // Mano arcana at 0 HP: its spell ends with the caster's concentration, as with an HP write (the coordinator's
  // planZeroHpSpellBoardToken), not only its token.
  for (const entry of entries) {
    if (!zeroHPBoardTokenIds.includes(entry.item.id)) continue;
    const boardTokenMeta = entry.item.metadata?.[SPELL_BOARD_TOKEN_META_KEY];
    const handCasterId = text(boardTokenMeta?.casterId);
    const handInstanceId = text(boardTokenMeta?.instanceId);
    if (text(boardTokenMeta?.spellId) !== "arcane-hand" || !handCasterId || !handInstanceId) continue;
    effectOperations.push(
      { type: "concentration:break", casterIds: [handCasterId], reference: handInstanceId },
      { type: "spell:remove-instance", targetIds: [handCasterId], instanceId: handInstanceId },
    );
    effectSubjectIds.push(handCasterId);
  }
  // A creature the area brings to 0 HP loses its concentration (decision D4 of the bugfix pass), as with an HP write
  // through the coordinator: Privo di sensi broke it only for a character, and Morto never did.
  for (const entry of entries) {
    if (zeroHPBoardTokenIds.includes(entry.item.id)) continue;
    if (!(Number(entry.change?.hp) > 0) || !(Number(entry.change?.afterHP) <= 0)) continue;
    const concentration = itemMeta(entry.item)[CONCENTRATION_KEY];
    if (!concentration || typeof concentration !== "object" || !Object.keys(concentration).length) continue;
    effectOperations.push({ type: "concentration:break", casterIds: [entry.item.id] });
    effectSubjectIds.push(entry.item.id);
  }
  const requestedZoneTrigger = trigger ? (rawTrigger || trigger) : null;
  const triggerRootItems = requestedZoneTrigger
    ? await runtime.zoneTriggerRootItems(requestedZoneTrigger, runtime)
    : [];
  if (requestedZoneTrigger && !triggerRootItems.length) {
    return {
      valid: false,
      errors: [{ code: "zone-trigger-unavailable", message: "L'attivazione della zona non è più disponibile." }],
    };
  }
  // CAP-RESOURCE: the trigger consumes the counter of the spell on the caster; at zero the spell ends with its zone.
  const zoneResource = requestedZoneTrigger && caster
    ? zoneTriggerResourceSpend({
      spellId: spell.id,
      spellName: spell.displayName || spell.name,
      ownerEntry: (Array.isArray(itemMeta(caster)[SPELLS_KEY]) ? itemMeta(caster)[SPELLS_KEY] : [])
        .find((entry) => text(entry?.instanceId) === spellInstanceId) || null,
      casterId,
      targetIds,
      damages: entries.filter((entry) => entry.change?.mode === QUICK_HP_MODES.DAMAGE)
        .map((entry) => entry.change.requested),
    })
    : null;
  if (zoneResource) {
    effectOperations.push(...zoneResource.operations);
    effectSubjectIds.push(casterId);
  }
  // CAP-CARRIAGE (decision SA-D1): who makes the save leaves the zone that holds creatures (Watery Sphere) for the
  // nearest free space outside it, in this command (prepareZoneEjections in effectsMutations.js). The area as placed for
  // a cast, its zone being added after the conditions; as it stands for a trigger. It also tells the coordinator where
  // the zone is for those that fall out or are too large to be held.
  const carriageExit = spellCarriageExit(normalizeSaveSpellAutomation(
    getAreaSaveAutomation(spell, text(command?.spell?.choiceValue)) || {},
  ));
  const ejectionRoot = carriageExit
    ? (zoneTriggerResolution ? triggerRootItems : nextStaticZoneItems)
      .find((item) => item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.role === "root") || null
    : null;
  const ejectionArea = ejectionRoot ? translatedZoneArea(ejectionRoot) : null;
  const zoneEjectionSideEffects = Array.isArray(ejectionArea?.cells) && ejectionArea.cells.length ? [{
    type: "token:eject-from-zone",
    instanceId: text(ejectionRoot.metadata[SPELL_STATIC_ZONE_META_KEY]?.instanceId) || spellInstanceId,
    area: {
      cells: ejectionArea.cells.map((cell) => ({ x: cell.x, y: cell.y, width: cell.width, height: cell.height })),
    },
    targetIds: uniqueIds(resolution.passedIds || []).filter((id) => targetIds.includes(id)),
    spellName: spell.displayName || spell.name || "",
  }] : [];
  // Area spells keep their own History around a coordinator call with history disabled.
  const pushes = pushPatches({
    spellId: spell.id, caster, items: allItems, roots: triggerRootItems,
    eventId: command.commandId || runtime.operationId || spellInstanceId,
    trigger: trigger && { ...trigger, triggerId: rawTrigger?.triggerId || rawTrigger?.activation?.triggerId || trigger.triggerId },
    failedIds: targetIds.filter(id => outcomes.get(id) === "failed" && !resolved.immuneIds?.includes(id)),
  });
  if (!bossActionUse) await spellMovementOffers(pushes,{
    source:caster,targets:targetIds.map(id=>allById.get(id)),event:command.commandId || runtime.operationId || spellInstanceId,
    cast:!trigger,outcome:id=>resolved.immuneIds?.includes(id) ? "immune" : outcomes.get(id),
    damaged:id=>entries.some(e=>e.item.id===id && e.change?.mode===QUICK_HP_MODES.DAMAGE && e.change.requested>0),
  });
  effectSubjectIds.push(...pushes.map(patch => patch.id));
  const exclusions=emissaryExclusions(allItems,{source:"spell-area",casterId,
    targets:uniqueIds([...targetIds,...effectSubjectIds]).map(id=>({id}))});
  const ids = entries.map((entry) => entry.item.id);
  const affectedIds = uniqueIds([
    ...ids,
    ...effectSubjectIds,
    ...(bossActionUse ? [casterId] : []),
    ...(requestedZoneTrigger ? targetIds : []),
  ]);
  // Keep the last frame in the same commit and history as the real cast.
  // Restoring an old cast cannot start the eruption or apply its damage again.
  const ice = frostDeposit(command,matchedVisualContext,runtime.frostWater,stateMetadata?.[ID+"/state"]);
  const deposit = groundPatch(caster,ice || matchedVisualContext,ice ? "water" : matchedVisualPlacementChoice);
  const historyIds = uniqueIds([
    ...ids,
    ...sharedHpScopeIds(allItems, ids),
    ...effectSubjectIds,
    ...(bossActionUse || warPatch || deposit || exclusions ? [casterId] : []),
    // The spell slot spent with the cast: the caster's entry keeps the History even when the area is empty.
    ...(Array.isArray(runtime.extraOperations) && runtime.extraOperations.length && casterId ? [casterId] : []),
    // Lot R3b-5: the creatures that reacted to the damage (their reaction and resource), for the Undo.
    ...(Array.isArray(command?.hp?.damageReactions) ? command.hp.damageReactions.map((row) => text(row?.reactorId)).filter(Boolean) : []),
    ...(command?.source?.kind === "prepared-resolution" && casterId ? [casterId] : []),
    // Concentration lives on the caster: when every target saves, it is all the cast changes, and it needs its Undo.
    // Only the History's snapshot: the caster is no target of the spell, in the combat log either.
    ...(casterId && effectOperations.some((operation) => ["concentration:register", "concentration:break"].includes(operation?.type)) ? [casterId] : []),
    ...(cloudPlacement || movingRule ? teleportSubjectIds : []),
    ...await runtime.getZeroHPConditionHistoryIds(ids),
  ]);
  const staticZoneSceneItemIds = uniqueIds([
    ...previousStaticZoneItems.map((item) => item.id),
    ...nextStaticZoneItems.map((item) => item.id),
    ...previousBoardTokenItems.map((item) => item.id),
    ...boardTokenEntityIds,
    ...zeroHPBoardTokenIds,
    ...triggerRootItems.map((item) => item.id),
    ...(movingRule ? teleportSubjectIds : []),
  ]);
  return {
    valid: true,
    command,
    runtime,
    spell,
    caster,
    // Thunder Step (CAP-TELEPORT, lotto T2): the step's rule and the cell reached, for the commit and the combat log.
    teleportStepRule: stepCommand ? teleportStepRule : null,
    teleportDestination,
    bossActionUse,
    allItems,
    liveItems,
    entries,
    healer,
    ids,
    sharedHpPreview,
    effectOperations,
    effectSubjectIds: uniqueIds(effectSubjectIds),
    ...(overchannel ? {overchannel:true} : {}),
    ...(wards.size ? {wardDamage:true,wardTargetIds:[...wards.keys()]} : {}),
    spellInstanceId,
    concentrationAction,
    requestedZoneTrigger,
    triggerRootItems,
    previousStaticZoneItems,
    nextStaticZoneItems,
    previousBoardTokenItems,
    boardTokenEntityId,
    boardTokenEntityIds,
    spellBoardTokenSideEffects,
    zoneEjectionSideEffects,
    // CAP-MAXHP: the cure's own metadata (a sheet's exhaustion), and patches with no field that tell the coordinator this
    // command wrote their maximum itself.
    ...(warPatch ? {warPatch} : {}),
    ...(foe?{favoredFoe:foe.record,foeChecks:foe.turnChecks}:{}),
    ...(hitRetaliations.length?{hitRetaliations}:{}),
    ...(exclusions?{redemptionExclusions:true}:{}),
    ...(deposit ? { groundVisual:true } : {}),
    coordinatedMetadataPatches: [
      ...pushes,
      ...(deposit ? [deposit] : []),
      ...(exclusions?[exclusions]:[]),
      ...(foe?.guards || []),
      ...(warPatch ? [warPatch] : []),
      ...(cleanse?.metadataPatches || []),
      ...[...maxHpAwareIds].map((id) => ({ id, maxHpAware: true, fields: {} })),
    ],
    zeroHPReconcileIds,
    damageEndsRemovals,
    affectedIds,
    historyIds,
    staticZoneSceneItemIds,
    fireballVisualContext,
    matchedVisualContext,
    ...(directedParty ? { visualConfirmed: {
      cleansed: cleanse?.subjectIds || [], revived: stabilize?.heals.map(h => h.item.id) || [],
    }, visualOutcomes: {
      ...Object.fromEntries((resolved.failedIds || []).map(id => [id, "failed"])),
      ...Object.fromEntries((resolved.passedIds || []).map(id => [id, "passed"])),
      ...Object.fromEntries((resolved.immuneIds || []).map(id => [id, "immune"])),
    } } : {}),
    ...(spell.id === "harm" ? { reducedIds: hpBranch?.conditionApplications.flatMap(a => a.targetIds) || [] } : {}),
    prismaticSprayPlan: resolution.prismaticSpray || null,
    // CAP-CLEANSE: what the GM still has to do (Dispel Magic's spells above its limit, a construct Heal leaves).
    zoneResourceSideEffects: zoneResource?.sideEffects || [],
    reactionRecords: [...reactionHp.records, ...prevented, ...wardRecords(wards), ...entries.flatMap((entry) => entry.reactionRecords || [])],
    notes: [
      ...(cleanse?.notes || []),
      ...(stabilize?.notes || []),
      ...(zoneResource?.note ? [zoneResource.note] : []),
      ...reactionHp.notes,
      // Every target of the darts, those Shield protects included (no HP change, so no entry).
      ...(magicMissileAllocation ? liveItems.filter((item) => magicMissileAllocation.byTarget[item.id] > 0)
        .map((item) => `${item.name || "Bersaglio"}: ${magicMissileTargetText(
          entries.find((entry) => entry.item.id === item.id)?.change.magicMissile
            || magicMissileTargetDamage({
              rolls: magicMissileAllocation.damagesByTarget[item.id],
              guard: magicMissileTargetGuard(item),
            }),
        )}`) : []),
    ],
    ...(turbineChains ? { turbineChains } : {}),
    appliedAt,
    hpMode: command?.hp?.mode,
    operationSceneEpoch: runtime.sceneEpoch,
  };
}

function primaryTargetIdOf(command) {
  return text(command?.targeting?.primaryTargetId || command?.hp?.primaryTargetId);
}

function causalDamageFactor(value) {
  const number = Number(value);
  if (Number.isFinite(number)) return number;
  return {
    zero: 0,
    none: 0,
    quarter: 0.25,
    half: 0.5,
    full: 1,
    double: 2,
  }[text(value).toLocaleLowerCase("it")];
}

export function spellAreaCausality(plan) {
  const command = plan?.command || {};
  const allItems = Array.isArray(plan?.allItems) ? plan.allItems : [];
  const itemsById = new Map(allItems.map((item) => [String(item?.id || ""), item]));
  const changesById = new Map((Array.isArray(plan?.entries) ? plan.entries : [])
    .map((entry) => [String(entry?.item?.id || ""), entry]));
  // Thunder Step (CAP-TELEPORT, lotto T2): its step teleports the caster too.
  const teleportRule = getSpellTeleportRule(plan?.spell?.id) || plan?.teleportStepRule || null;
  const targetIds = uniqueIds([
    ...(command?.targeting?.targetIds || []),
    ...(plan?.effectSubjectIds || []),
    ...(plan?.ids || []),
    ...(teleportRule && plan?.caster?.id ? [plan.caster.id] : []),
  ]);
  const attacks=command?.outcomes?.attacks;
  const outcomeMap = attacks ? Object.fromEntries(attacks.map(a=>[a.id,a.outcome])) : command?.outcomes?.byTarget || {};
  const hpMode = text(command?.hp?.mode);
  const rawAmount = Number(command?.hp?.amount);
  const hasRawDamage = hpMode === QUICK_HP_MODES.DAMAGE && Number.isFinite(rawAmount);
  const targets = targetIds.map((id) => {
    const item = itemsById.get(id);
    const entry = changesById.get(id);
    const change = entry?.change;
    const outcome = text(outcomeMap?.[id]);
    // CAP-TEMP, lotto T3e: no damage and no HP for an undead under Negative Energy Flood: its temporary hit points are
    // in the History's own record (payload.tempHp).
    if (change?.mode === QUICK_HP_MODES.TEMP) return { id, ...(item?.name ? { name: item.name } : {}), outcome: "undead" };
    const factor = attacks && outcome==="miss" ? 0 : change?.factor !== undefined
      ? causalDamageFactor(change.factor)
      : hasRawDamage
        ? causalDamageFactor(command?.hp?.outcomeFactors?.[id] || (
          outcome === SAVE_SPELL_OUTCOMES.IMMUNE ? "zero" : "full"
        ))
        : undefined;
    const requestedDamage = change?.requested !== undefined
      ? Number(change.requested)
      : plan?.wardTargetIds?.includes(id) ? 0
      : hasRawDamage && factor !== undefined
        ? Math.floor(Math.max(0, attacks ? attacks.find(a=>a.id===id)?.damage ?? 0 : rawAmount) * factor)
        : undefined;
    const meta = itemMeta(item);
    const appliedHpDelta = change?.delta !== undefined
      ? Number(change.delta)
      : hasRawDamage
        && Object.prototype.hasOwnProperty.call(meta, "hp")
        && Number.isFinite(Number(meta.hp))
        ? 0
        : undefined;
    // The defenses that changed the number or that the GM ignored, for the combat log. Two types in one number stay with the GM.
    const areaDefenses = Array.isArray(change?.prismaticContributions)
      ? spellDamagePartsDefenses(change.prismaticContributions)
      : hasRawDamage && factor !== 0
        ? (spellHpDamagePartRows(command?.hp, item) || spellHpDefenseRows(command?.hp, plan?.spell, item))
          .filter((row) => !row.manual)
          .map(({ type, defense, ignored }) => ({ type, defense, ...(ignored ? { ignored: true } : {}) }))
        : [];
    // Ice Knife's target: its defense against the shard too, when the shard hit it.
    const primaryHit = spellCastPrimaryHit(plan?.spell?.id);
    const hitDefenses = primaryHit && id === primaryTargetIdOf(command) && Number(change?.primaryRequested) >= 0
      && change?.primaryRequested !== undefined
      ? spellPrimaryHitDefenseRows(command?.hp, primaryHit, item)
        .filter((row) => !row.manual && !areaDefenses.some((entry) => entry.type === row.type))
        .map(({ type, defense, ignored }) => ({ type, defense, ...(ignored ? { ignored: true } : {}) }))
      : [];
    const defenses = [...areaDefenses, ...hitDefenses];
    return {
      id,
      ...(item?.name ? { name: item.name } : {}),
      ...(outcome ? { outcome } : {}),
      ...(Number.isFinite(requestedDamage) ? { requestedDamage } : {}),
      ...(Number.isFinite(appliedHpDelta) ? { appliedHpDelta } : {}),
      ...(factor !== undefined ? { damageFactor: factor } : {}),
      ...(defenses.length ? { defenses } : {}),
      ...(Array.isArray(change?.prismaticContributions)
        ? { damageContributions: clone(change.prismaticContributions) }
        : {}),
    };
  });
  const placement = command?.placement || {};
  const trigger = plan?.requestedZoneTrigger || command?.execution?.zoneTrigger;
  const zone = trigger
    ? {
      action: "resolve",
      zoneItemId: trigger.zoneItemId,
      ruleId: trigger.ruleId,
    }
    : placement?.ruleId
      ? {
        action: "place",
        zoneItemId: placement.zoneItemId,
        ruleId: placement.ruleId,
      }
      : undefined;
  const concentrationAction = plan?.spell?.concentration === true
    || ["dismiss", "end", "break", "trigger", "extend"].includes(plan?.concentrationAction)
    ? plan?.concentrationAction
    : undefined;
  const attackOutcome = attacks ? "" : text(command?.outcomes?.attack);
  const primaryTargetId = text(
    command?.targeting?.primaryTargetId || command?.hp?.primaryTargetId,
  );
  const primaryAmount = Number(command?.hp?.primaryAmount);
  const primaryFactor = causalDamageFactor(command?.hp?.primaryOutcomeFactor);
  // The level of the slot the spell is cast with, for the combat log (cantrips have none).
  const slotLevel = Math.floor(Number(command?.spell?.slotLevel));
  return applyMonsterActionContext({
    source: "spell-area",
    spellId: plan?.spell?.id || "",
    spellName: plan?.spell?.displayName || plan?.spell?.name || plan?.spell?.id || "",
    ...(slotLevel >= 1 && slotLevel <= 9 ? { slotLevel } : {}),
    casterId: plan?.caster?.id || "",
    ...(plan?.caster?.name ? { casterName: plan.caster.name } : {}),
    ...(teleportRule
      ? {
        teleport: true,
        destination: plan?.teleportDestination || teleportDestinationFromCommand(command, placement),
        ...(text(command?.teleport?.passengerId || command?.teleportStep?.passengerId)
          ? { passengerId: text(command?.teleport?.passengerId || command?.teleportStep?.passengerId) }
          : {}),
        ...(command?.teleport?.passengerRelativeOffset
          ? { passengerRelativeOffset: clone(command.teleport.passengerRelativeOffset) }
          : {}),
      }
      : {}),
    targets,
    outcomes: outcomeMap,
    ...(attackOutcome ? { attackOutcome } : {}),
    ...(plan.favoredFoe?{favoredFoe:plan.favoredFoe}:{}),
    ...(primaryTargetId ? { primaryTargetId } : {}),
    ...(Number.isFinite(primaryAmount) && primaryAmount >= 0
      ? {
        primaryDamage: {
          targetId: primaryTargetId || undefined,
          // What the hit dealt, after its outcome and the target's defense (Ice Knife), or the number as written.
          requestedDamage: Math.max(0, Math.floor(
            changesById.get(primaryTargetId)?.change?.primaryRequested ?? (plan?.wardTargetIds?.includes(primaryTargetId) ? 0 : primaryAmount),
          )),
          ...(primaryFactor !== undefined ? { damageFactor: primaryFactor } : {}),
          ...(text(command?.hp?.primaryAttackOutcome) ? { attackOutcome: text(command.hp.primaryAttackOutcome) } : {}),
        },
      }
      : {}),
    damageRoll: hasRawDamage && !attacks ? Math.max(0, Math.floor(rawAmount)) : undefined,
    concentrationAction,
    concentrationInstanceId: plan?.spellInstanceId,
    zone,
    reminder: trigger?.activationId ? { activationId: trigger.activationId } : undefined,
    ...(plan?.bossActionUse ? { resources: clone(plan.bossActionUse.resources) } : {}),
  }, plan?.bossActionUse?.context || command.monsterActionContext);
}

async function updateHP(runtime, entries, visualWrites) {
  if (!entries.length) return;
  const updates = new Map(entries.map((entry) => [entry.item.id, entry.change]));
  await runtime.updateItems(entries.map((entry) => entry.item.id), (drafts) => {
    for (const item of drafts) {
      const update = updates.get(item.id);
      if (!update) continue;
      const previous = item.metadata?.[META_KEY] || {};
      const next = { ...previous, hp: update.afterHP, hpMax: update.hpMax };
      // CAP-TEMP: the temporary hit points the change leaves (absent at 0), and their source (lotto T3a): none
      // left, none; the command gives none from a pill.
      if (update.afterTempHp > 0) next.tempHp = update.afterTempHp;
      else if (update.afterTempHp === 0) delete next.tempHp;
      if (update.afterTempHp !== undefined) {
        const source = quickHPTempHpSourceAfter({ beforeTemp: quickHPStateOf(previous).tempHp, afterTemp: update.afterTempHp,
          currentSource: previous.tempHpSource });
        if (source === "") delete next.tempHpSource;
      }
      // The death saves tally (planAreaDeathSaves), with the HP it follows.
      if (update.deathSaves?.mode === "delete") delete next[DEATH_SAVES_FIELD];
      else if (update.deathSaves?.value) next[DEATH_SAVES_FIELD] = clone(update.deathSaves.value);
      if (visualWrites) visualWrites.push(visualHpWrite(item.id, previous, next));
      item.metadata = {
        ...(item.metadata || {}),
        [META_KEY]: next,
      };
    }
  });
}

async function restoreHPIfUnchanged(runtime, entries) {
  if (!entries.length) return;
  const ids = entries.map((entry) => entry.item.id);
  const current = await runtime.readItems(ids);
  const currentById = new Map(current.map((item) => [item.id, item]));
  await runtime.updateItems(ids, (drafts) => {
    for (const item of drafts) {
      const entry = entries.find((candidate) => candidate.item.id === item.id);
      const currentItem = currentById.get(item.id);
      if (!entry || !currentItem) continue;
      const meta = itemMeta(item);
      if (Number(meta.hp) !== Number(entry.change.afterHP)
        || Number(meta.hpMax) !== Number(entry.change.hpMax)
        || entry.change.afterTempHp !== undefined && Math.max(0, Number(meta.tempHp) || 0) !== entry.change.afterTempHp) continue;
      // Trasformazioni, lotto W5c: after a return at 0 the change is the creature's; the form's HP come back.
      const formMeta = entry.transformationFormMeta || null;
      const restored = { ...meta, hp: formMeta ? formMeta.hp : entry.change.hp, hpMax: formMeta ? formMeta.hpMax : entry.change.hpMax };
      // The temporary hit points as they were (the field as it was, the old encoding included).
      const before = formMeta || itemMeta(entry.item);
      if (entry.change.afterTempHp !== undefined) {
        restored.hp = before.hp;
        for (const field of ["tempHp", "tempHpSource"]) {
          if (Object.prototype.hasOwnProperty.call(before, field)) restored[field] = before[field];
          else delete restored[field];
        }
      }
      // The death saves tally written with these HP goes back to its value before the command.
      if (entry.change.deathSaves) {
        const original = itemMeta(entry.item);
        if (Object.prototype.hasOwnProperty.call(original, DEATH_SAVES_FIELD)) {
          restored[DEATH_SAVES_FIELD] = clone(original[DEATH_SAVES_FIELD]);
        } else delete restored[DEATH_SAVES_FIELD];
      }
      item.metadata = {
        ...(item.metadata || {}),
        [META_KEY]: restored,
      };
    }
  });
}

function hpResultChanges(entries) {
  return entries.map((entry) => ({
    id: entry.item.id,
    before: entry.change.hp,
    after: entry.change.afterHP,
    delta: entry.change.delta,
    requested: entry.change.requested,
    mode: entry.change.mode,
    factor: entry.change.factor,
    ...(entry.change.primaryRequested !== undefined
      ? {
        primaryRequested: entry.change.primaryRequested,
        primaryFactor: entry.change.primaryFactor,
        areaRequested: entry.change.areaRequested,
        areaFactor: entry.change.areaFactor,
      }
      : {}),
    outcome: entry.outcome || null,
    ...(Array.isArray(entry.change.prismaticContributions)
      ? { damageContributions: clone(entry.change.prismaticContributions) }
      : {}),
  }));
}

function triggerResultChanges(plan) {
  return plan.requestedZoneTrigger
    ? [{
      activationId: text(plan.requestedZoneTrigger.id || plan.requestedZoneTrigger.activationId),
      instanceId: plan.spellInstanceId,
      consumed: true,
    }]
    : [];
}

function warningsFromMutation(mutation) {
  return [
    ...(Array.isArray(mutation?.postCommitErrors) ? mutation.postCommitErrors : []),
    ...(Array.isArray(mutation?.sideEffectsPending) && mutation.sideEffectsPending.length
      ? [{ code: "side-effects-pending", message: "Alcuni effetti visivi o di scena sono in attesa." }]
      : []),
  ].map((entry) => normalizedError(entry, "effects-side-effect-warning"));
}

function changedIdsFrom(plan, mutation) {
  return uniqueIds([
    ...plan.affectedIds,
    ...(mutation?.changedIds || []),
    ...plan.staticZoneSceneItemIds,
  ]);
}

export async function buildSpellAreaResolutionExecutionPlan(
  command,
  runtimeDependencies = {},
) {
  if (command?.type !== SPELL_AREA_RESOLUTION_COMMAND_TYPE) {
    return {
      valid: false,
      errors: [{ code: "command-type-invalid", message: "Comando di incantesimo ad area non valido." }],
    };
  }
  const runtime = defaultRuntime(runtimeDependencies);
  if (command.valid !== true) {
    return {
      valid: false,
      errors: errorList(command.errors, "command-invalid"),
      runtime,
    };
  }
  if (command.monsterActionContext != null
    && !normalizeMonsterActionContext(command.monsterActionContext, {
      casterId: command.spell?.casterId, spellId: command.spell?.spellId,
    })) {
    return {
      valid: false,
      errors: [{ code: "monster-action-context-invalid", message: "Contesto azione del mostro non valido." }],
      runtime,
    };
  }
  const lane = command.execution?.lane;
  const boardTokenLifecycle = lane === "spell-lifecycle"
    && command.execution?.hasTokens === true;
  if (lane !== "area-transaction" && lane !== "active-resolution" && !boardTokenLifecycle) {
    return {
      valid: false,
      errors: [{ code: "lane-incompatible", message: "Il comando non appartiene alla lane area-transaction." }],
      runtime,
    };
  }
  const expectedEpoch = command.source?.sceneEpoch;
  if (expectedEpoch !== null && expectedEpoch !== undefined
    && String(expectedEpoch) !== String(runtime.sceneEpoch)) {
    return {
      valid: false,
      errors: [{ code: "scene-epoch-mismatch", message: "La scena è cambiata durante la risoluzione." }],
      runtime,
    };
  }
  if (!runtime.isCurrent(runtime.sceneEpoch)) {
    return {
      valid: false,
      errors: [{ code: "scene-epoch-stale", message: "La scena non è più attiva." }],
      runtime,
    };
  }
  return buildPlan(command, runtime);
}

export async function executeSpellAreaResolution(
  command,
  runtimeDependencies = {},
) {
  const plan = await buildSpellAreaResolutionExecutionPlan(command, runtimeDependencies);
  if (!plan.valid) return resultBase(command, RESULT_STATUSES.REJECTED, { errors: plan.errors });
  if (
    command?.source?.kind === "prepared-resolution"
    && command?.spell?.spellId === "phb2014-raffica-di-spine"
    && command?.outcomes?.attack === "miss"
  ) {
    return {
      ...resultBase(command, RESULT_STATUSES.NOOP, {}),
      instanceId: plan.spellInstanceId,
      pending: true,
      reason: "prepared-attack-miss",
    };
  }
  const {
    runtime,
    entries,
    effectOperations,
    spellBoardTokenSideEffects,
  } = plan;
  // Committed with the spell, in the same command (the spell slot spent: spellSlotSpendCore.js). A slot is
  // spent even when the area catches nobody.
  const extraOperations = Array.isArray(runtime.extraOperations) ? runtime.extraOperations.filter(op=>!(plan.overchannel && op.overchannel && op.type==="hp:set")) : [];
  if (!entries.length && !effectOperations.length && !extraOperations.length
    && !plan.coordinatedMetadataPatches?.some(patch => patch.fields?.[PUSH_FIELD])
    && !plan.nextStaticZoneItems.length && !plan.requestedZoneTrigger
    && !spellBoardTokenSideEffects.length
    && !plan.fireballVisualContext
    && !plan.matchedVisualContext
    && !plan.bossActionUse?.metadataPatches.length && !plan.warPatch) {
    return resultBase(command, RESULT_STATUSES.NOOP, {
      instanceId: plan.spellInstanceId,
      warnings: [],
      notes: plan.notes,
    });
  }

  let hpVisualTransaction = null;
  const visualEvents = [];
  const warnings = [];
  let coordinatedMutation = null;
  let recordedEntry = null;
  let removedPreviousZone = false;
  let addedNextZone = false;
  let canonicalCommitted = false;
  let suppressMatchedVisual = false;
  let teleportVisualSent = false;
  const visualWrites = directionFor(plan.spell.id)?.catalogue ? [] : undefined;
  let thunderStep = null;
  let teleportHistoryPending = false;
  const sceneEpoch = plan.operationSceneEpoch;
  const optimisticUpdates = plan.sharedHpPreview.groups.length ? plan.sharedHpPreview.updates : quickHPVisualUpdates(entries);
  if (optimisticUpdates.length && runtime.isCurrent(sceneEpoch)) {
    hpVisualTransaction = createQuickHPVisualTransaction(optimisticUpdates, {
      syncVisuals: (updates) => runtime.syncHPVisuals(
        updates,
        () => runtime.isCurrent(sceneEpoch),
      ),
      onPreviewError: (error) => warnings.push(normalizedError(error, "hp-visual-preview")),
    });
  }
  const pendingZoneInstanceIds = uniqueIds(plan.nextStaticZoneItems.map((item) => (
    item?.metadata?.[SPELL_STATIC_ZONE_META_KEY]?.instanceId
  )));
  if (pendingZoneInstanceIds.length) {
    protectStaticSpellZoneInstances(pendingZoneInstanceIds);
  }
  try {
    const isTeleport = isTeleportSpell(plan.spell.id);
    let historyResult;
    if (isTeleport) {
      const hpUpdates = entries.map((entry) => ({
        itemId: entry.item.id,
        hp: entry.change.afterHP,
        hpMax: entry.change.hpMax,
        tempHp: entry.change.afterTempHp,
        hpIntents: sharedHpIntents(entry, command.commandId || runtime.operationId || plan.spellInstanceId),
        expectedHP: entry.change.hp,
        expectedHPMax: entry.change.hpMax,
      }));
      const operations = [
        ...(hpUpdates.length ? [{
          type: "hp:set",
          updates: hpUpdates,
        }] : []),
        ...(plan.zeroHPReconcileIds.length ? [{
          type: "condition:reconcile-zero-hp",
          targetIds: plan.zeroHPReconcileIds,
        }] : []),
        ...(plan.damageEndsRemovals?.length ? [{
          type: "condition:remove-instances",
          removals: plan.damageEndsRemovals,
        }] : []),
        ...effectOperations,
        ...extraOperations,
      ];
      const coordinatedSideEffects = spellBoardTokenSideEffects;
      // Only legacy jumps use a pre-commit mist. For the new score require a
      // confirmed displacement, including when a command is replayed.
      if (plan.matchedVisualContext && !directionFor(plan.spell.id)?.teleport) {
        teleportVisualSent = true;
        visualEvents.push({ type: "matched-spell", phase: "pre-commit", spellId: plan.spell.id });
        void runtime.emitMatchedSpellVisual(plan.matchedVisualContext).catch((error) => {
          warnings.push(normalizedError(error, "matched-spell-visual"));
        });
      }
      const mutation = await runtime.runEffectsMutation(operations, {
        ...(plan.warPatch ? {metadataPatches:[plan.warPatch]} : {}),
        ...(runtime.elderCast?{sceneMetadataPreconditions:runtime.elderCast.checks}:{}),
        sharedHp: command.sharedHp,
        history: {
          kind: "spell",
          label: `Lancio incantesimo · ${plan.spell.displayName || plan.spell.name || "Porta Dimensionale"}`,
          payload: { causality: withSpellCastCost(spellAreaCausality(plan), runtime.castCost) },
        },
        kind: "spell",
        label: `Lancio incantesimo · ${plan.spell.displayName || plan.spell.name || "Porta Dimensionale"}`,
        targetIds: uniqueIds([
          ...plan.ids,
          ...plan.effectSubjectIds,
          plan.caster?.id,
          plan.command?.teleport?.passengerId,
        ]),
        sideEffects: coordinatedSideEffects,
        sceneEpoch,
        ...(runtime.sceneIdentity ? { sceneIdentity: runtime.sceneIdentity } : {}),
        ...((command?.commandId || runtime.operationId)
          ? { commandId: command.commandId || runtime.operationId }
          : {}),
        ...((command?.correlationId || command?.commandId || runtime.operationId)
          ? { correlationId: command.correlationId || command.commandId || runtime.operationId }
          : {}),
      });
      if (!runtime.isCurrent(sceneEpoch)) throw new Error("scene-epoch-stale-after-teleport");
      runtime.requireAppliedEffectsMutation(mutation);
      coordinatedMutation = mutation;
      canonicalCommitted = mutation.committed === true
        || mutation.commitResult?.committed === true;
      recordedEntry = mutation.historyEntry || null;
      suppressMatchedVisual = mutation.duplicate === true;
      teleportHistoryPending = mutation.historyPending === true;
      warnings.push(...warningsFromMutation(mutation));
      historyResult = {
        partial: false,
        committed: canonicalCommitted,
        historyEntryId: recordedEntry?.id || null,
        historyPending: mutation.historyPending === true,
        changes: mutation.changes || mutation.commitResult?.changes || [],
      };
    } else {
      // Thunder Step (CAP-TELEPORT, lotto T2): the token's timers start in the coordinated mutation below, so the mist
      // starts now, as for Misty Step; the thunder's HP keep the area's own path.
      if (plan.teleportStepRule && plan.matchedVisualContext) {
        teleportVisualSent = true;
        visualEvents.push({ type: "matched-spell", phase: "pre-commit", spellId: plan.spell.id });
        thunderStep = runtime.emitMatchedSpellVisual(plan.matchedVisualContext).catch((error) => {
          warnings.push(normalizedError(error, "matched-spell-visual"));
        });
      }
      // A cast that asks the GM for no save (a heal, Power Word Kill, Dispel Magic): a spell, not a saving throw.
      const castWithoutSave = plan.command?.outcomes?.required !== true;
      historyResult = await runtime.withItemMetaHistory({
        kind: "save-resolution",
        // A readied spell going off (lot T6c): «Rilascio».
        label: `${text(plan.command?.readiedRelease?.instanceId) ? "Rilascio" : castWithoutSave ? "Incantesimo" : "Effetti ad area"} · ${plan.spell.displayName || plan.spell.name || plan.spell.id}`,
      itemIds: plan.historyIds,
      sceneItemIds: plan.staticZoneSceneItemIds,
      fields: ["hp", "hpMax", "tempHp", "tempHpSource", DEATH_SAVES_FIELD, "conditions", SPELLS_KEY, CONCENTRATION_KEY,
        ...(plan.coordinatedMetadataPatches?.some(patch => patch.fields?.[PUSH_FIELD]) ? [PUSH_FIELD] : []),
        ...(plan.groundVisual ? [GROUND] : []),
        ...(plan.redemptionExclusions ? ["redemptionExcluded"] : []),
        ...(plan.warPatch ? ["pcAttackState"] : []),
        ...(plan.favoredFoe?.marking ? ["classFeatureState"] : []),
        ...(plan.bossActionUse ? [BOSS_ACTION_STATE_FIELD] : [])],
      onRecorded: (entry) => { recordedEntry = entry; },
      decorateEntry: (entry) => {
        // The coordinator owns boss usage. Keep an outer snapshot only when
        // a lost acknowledgement still proves this action's exact commit.
        const bossStatePatch = plan.bossActionUse?.metadataPatches
          .find((patch) => patch.id === plan.caster.id)?.fields[BOSS_ACTION_STATE_FIELD];
        const ownedEntry = bossStatePatch ? {
          ...entry,
          changes: (entry.changes || []).map((change) => {
            if (Object.hasOwn(change, "sceneBefore") || Object.hasOwn(change, "sceneAfter")) return change;
            const before = { ...change.before };
            const after = { ...change.after };
            const unknownAcknowledgement = !coordinatedMutation
              || (coordinatedMutation.status === "failed"
                && coordinatedMutation.error?.name === "BackgroundTransportError");
            const lostAcknowledgement = unknownAcknowledgement && change.id === plan.caster.id
              && JSON.stringify(before[BOSS_ACTION_STATE_FIELD]) === JSON.stringify(bossStatePatch.expected)
              && JSON.stringify(after[BOSS_ACTION_STATE_FIELD]) === JSON.stringify({ present: true, value: bossStatePatch.value });
            if (!lostAcknowledgement) {
              delete before[BOSS_ACTION_STATE_FIELD];
              delete after[BOSS_ACTION_STATE_FIELD];
            }
            return JSON.stringify(before) === JSON.stringify(after) ? null : { ...change, before, after };
          }).filter(Boolean),
        } : entry;
        const decorated = decorateCompositeEffectsHistoryEntry({
          entry: ownedEntry,
          mutation: coordinatedMutation,
          effectMetadataFields: ["conditions", SPELLS_KEY, CONCENTRATION_KEY, BOSS_ACTION_STATE_FIELD],
        });
        // CAP-TEMP: the temporary hit points the command's own HP write changed, for the combat log (the
        // coordinator records its own when the HP go through it).
        const ownTempHp = plan.sharedHpPreview.groups.length ? [] : entries.map((entry) => {
          const mode = quickHPTempHpChangeMode({ before: entry.change.tempHp, after: entry.change.afterTempHp,
            damage: entry.change.mode === QUICK_HP_MODES.DAMAGE && entry.change.withoutDamage !== true,
            instantDeath: entry.change.instantDeath === true && entry.change.withoutDamage === true });
          return mode ? { id: entry.item.id, before: entry.change.tempHp, after: entry.change.afterTempHp, mode } : null;
        }).filter(Boolean);
        return {
          ...decorated,
          payload: {
            ...(decorated?.payload || {}),
            ...(ownTempHp.length ? { tempHp: [...(decorated?.payload?.tempHp || []), ...ownTempHp] } : {}),
            ...(plan.reactionRecords?.length
              ? { reactions: [...(decorated?.payload?.reactions || []), ...plan.reactionRecords] } : {}),
            causality: withSpellCastCost(spellAreaCausality(plan), runtime.castCost),
            ...(plan.hitRetaliations ? {hitRetaliations:plan.hitRetaliations} : {}),
            ...(castWithoutSave ? { castWithoutSave: true } : {}),
          },
        };
      },
      sceneEpoch,
      isCurrent: () => runtime.isCurrent(sceneEpoch),
    }, async () => {
      try {
        if (!runtime.isCurrent(sceneEpoch)) throw new Error("scene-epoch-stale-before-commit");
        if (plan.previousStaticZoneItems.length) {
          await runtime.deleteItems(plan.previousStaticZoneItems.map((item) => item.id));
          removedPreviousZone = true;
          canonicalCommitted = true;
          if (!runtime.isCurrent(sceneEpoch)) throw new Error("scene-epoch-stale-after-zone-delete");
        }
        // The ward and any damage that gets through must pass the same preconditions.
        const coordinatedHP = plan.sharedHpPreview.groups.length > 0 || plan.wardDamage || plan.overchannel;
        if (!coordinatedHP) await updateHP(runtime, entries, visualWrites);
        if (entries.length && !coordinatedHP) {
          canonicalCommitted = true;
          if (!runtime.isCurrent(sceneEpoch)) throw new Error("scene-epoch-stale-after-hp-commit");
        }
        const operations = [
          ...(coordinatedHP && entries.length ? [{ type: "hp:set",
            // With shared HP the coordinator alone plans the transfer. Otherwise
            // applyAreaReactionHp already included it in these same HP values.
            ...(!plan.sharedHpPreview.groups.length ? {bondResolved:true} : {}),
            updates: entries.map(entry => ({
            itemId: entry.item.id, hp: entry.change.afterHP, hpMax: entry.change.hpMax, tempHp: entry.change.afterTempHp,
            hpIntents: sharedHpIntents(entry, command.commandId || runtime.operationId || plan.spellInstanceId),
            ...(plan.wardDamage || plan.overchannel ? {expectedHP:entry.change.hp,expectedHPMax:entry.change.hpMax} : {}),
          })) }] : []),
          ...(plan.zeroHPReconcileIds.length ? [{
            type: "condition:reconcile-zero-hp",
            targetIds: plan.zeroHPReconcileIds,
          }] : []),
          ...(plan.damageEndsRemovals?.length ? [{
            type: "condition:remove-instances",
            removals: plan.damageEndsRemovals,
          }] : []),
          ...effectOperations,
          ...extraOperations,
        ];
        const zoneTriggerSideEffects = plan.requestedZoneTrigger
          ? zoneTriggerConsumeSideEffects(plan.requestedZoneTrigger, plan.triggerRootItems)
          : [];
        const coordinatedSideEffects = [
          ...spellBoardTokenSideEffects,
          ...zoneTriggerSideEffects,
          ...(plan.zoneResourceSideEffects || []),
          // CAP-CARRIAGE: who leaves the zone that holds creatures, placed by the coordinator.
          ...(plan.zoneEjectionSideEffects || []),
        ];
        const commitCoordinatedEffects = async () => {
          if (!operations.length && !coordinatedSideEffects.length && !plan.bossActionUse?.metadataPatches.length
            && !plan.coordinatedMetadataPatches?.length) return true;
          coordinatedMutation = await runtime.runEffectsMutation(operations, {
            history: false,
            sharedHp: command.sharedHp,
            ...(plan.bossActionUse ? {
              metadataPatches: [...plan.bossActionUse.metadataPatches, ...(plan.coordinatedMetadataPatches || [])],
              sceneMetadataPreconditions: plan.bossActionUse.sceneMetadataPreconditions,
            } : plan.coordinatedMetadataPatches?.length ? { metadataPatches: plan.coordinatedMetadataPatches } : {}),
            ...(plan.foeChecks?.length || runtime.elderCast ? {sceneMetadataPreconditions:[
              ...(plan.foeChecks || []),...(runtime.elderCast?.checks || []),
            ]} : {}),
            kind: isTeleport ? "spell" : "save-resolution",
            label: isTeleport
              ? `Lancio incantesimo · ${plan.spell.displayName || plan.spell.name || "Passo Velato"}`
              : "Effetti collegati alla risoluzione dell'incantesimo",
            targetIds: uniqueIds([
              ...plan.ids,
              ...plan.effectSubjectIds,
              ...(plan.bossActionUse || plan.warPatch || plan.groundVisual || plan.redemptionExclusions ? [plan.caster.id] : []),
              ...(isTeleport
                ? [plan.caster?.id, plan.command?.teleport?.passengerId]
                : []),
            ]),
            sideEffects: coordinatedSideEffects,
            ...(runtime.sceneIdentity ? { sceneIdentity: runtime.sceneIdentity } : {}),
            ...((command?.commandId || runtime.operationId)
              ? { commandId: command.commandId || runtime.operationId }
              : {}),
            ...((command?.correlationId || command?.commandId || runtime.operationId)
              ? { correlationId: command.correlationId || command.commandId || runtime.operationId }
              : {}),
          });
          if (coordinatedMutation?.committed === true
            || coordinatedMutation?.commitResult?.committed === true) canonicalCommitted = true;
          if (!runtime.isCurrent(sceneEpoch)) return false;
          runtime.requireAppliedEffectsMutation(coordinatedMutation);
          warnings.push(...warningsFromMutation(coordinatedMutation));
          return true;
        };
        // La nuova zona deve nascere dopo la persistenza dell'owner spell.
        // Il controller static-zone è un servizio separato e può osservare il
        // root nel breve intervallo precedente: senza questo ordine il primo
        // cast può essere classificato come zona orfana e rimosso.
        if (plan.nextStaticZoneItems.length) {
          if (!await commitCoordinatedEffects()) return;
          await runtime.addItems(plan.nextStaticZoneItems);
          addedNextZone = true;
          canonicalCommitted = true;
          if (!runtime.isCurrent(sceneEpoch)) throw new Error("scene-epoch-stale-after-zone-add");
        } else {
          await commitCoordinatedEffects();
        }
      } catch (error) {
        if (runtime.isCurrent(sceneEpoch)) {
          if (addedNextZone) await runtime.deleteItems(plan.nextStaticZoneItems.map((item) => item.id)).catch(() => {});
          if (removedPreviousZone) await runtime.addItems(plan.previousStaticZoneItems).catch(() => {});
          if (!plan.sharedHpPreview.groups.length) await restoreHPIfUnchanged(runtime, entries).catch(() => {});
        }
        throw error;
      }
      });
    }
    if (historyResult?.partial) {
      if (hpVisualTransaction) {
        await hpVisualTransaction.recover((ids) => runtime.readAuthoritativeHPVisualUpdates(
          ids, sceneEpoch, () => runtime.isCurrent(sceneEpoch),
        )).catch((error) => warnings.push(normalizedError(error, "hp-visual-recovery")));
      }
      return resultBase(command, RESULT_STATUSES.APPLIED, {
        instanceId: plan.spellInstanceId,
        committed: true, partial: true,
        changedIds: (historyResult.changes || []).map((change) => change.id),
        historyEntryId: historyResult.historyEntryId,
        undoAvailable: !historyResult.historyPending && !!historyResult.historyEntryId,
        warnings: [...warnings, normalizedError(historyResult.error, "partial-commit")],
        visualEvents,
      });
    }
  } catch (error) {
    if (!runtime.isCurrent(sceneEpoch)) {
      return resultBase(command, canonicalCommitted ? RESULT_STATUSES.APPLIED : RESULT_STATUSES.REJECTED, {
        instanceId: plan.spellInstanceId,
        changedIds: canonicalCommitted ? changedIdsFrom(plan, coordinatedMutation) : [],
        warnings,
        errors: [normalizedError(error, canonicalCommitted
          ? "scene-epoch-stale-post-commit"
          : "scene-epoch-stale")],
        visualEvents,
        committed: canonicalCommitted,
        postCommitPending: canonicalCommitted,
        stale: true,
      });
    }
    if (hpVisualTransaction) {
      await hpVisualTransaction.recover((ids) => runtime.readAuthoritativeHPVisualUpdates(
        ids,
        sceneEpoch,
        () => runtime.isCurrent(sceneEpoch),
      ))
        .catch((recoveryError) => warnings.push(normalizedError(recoveryError, "hp-visual-recovery")));
    }
    return resultBase(command, RESULT_STATUSES.FAILED, {
      instanceId: plan.spellInstanceId,
      changedIds: [],
      warnings,
      errors: [normalizedError(error)],
      visualEvents,
    });
  } finally {
    if (pendingZoneInstanceIds.length) {
      releaseStaticSpellZoneInstances(pendingZoneInstanceIds);
    }
  }

  if (!runtime.isCurrent(sceneEpoch)) {
    return resultBase(command, canonicalCommitted ? RESULT_STATUSES.APPLIED : RESULT_STATUSES.REJECTED, {
      instanceId: plan.spellInstanceId,
      changedIds: canonicalCommitted ? changedIdsFrom(plan, coordinatedMutation) : [],
      warnings,
      errors: [{
        code: canonicalCommitted ? "scene-epoch-stale-post-commit" : "scene-epoch-stale",
        message: canonicalCommitted
          ? "Commit completato nella scena precedente; gli output successivi sono sospesi."
          : "La scena è cambiata prima del commit.",
      }],
      visualEvents,
      committed: canonicalCommitted,
      postCommitPending: canonicalCommitted,
      stale: true,
    });
  }

  // The damage write, any saves, and the scene check must succeed before the ray
  // is public. Replays and rejected transactions have no second explosion.
  let explosion, fireball;
  if (plan.fireballVisualContext && !suppressMatchedVisual && !coordinatedMutation?.duplicate) {
    visualEvents.push({ type: "fireball", phase: "post-commit", spellId: plan.spell.id });
    fireball = runtime.emitFireballVisual({ ...plan.fireballVisualContext, targetIds: [],
      onExplosion: (url, playAt, accentMs) => { explosion = { url, playAt, accentMs }; } }).catch((error) => {
      warnings.push(normalizedError(error, "fireball-visual"));
    });
    if (canonicalCommitted) watchCastCue(plan.spell.id, command.commandId || runtime.operationId || plan.spellInstanceId, fireball);
  }
  let healing, healingStart;
  if (!suppressMatchedVisual && !coordinatedMutation?.duplicate) {
    if (runtime.emitMatchedClassFeatureVisual) {
      healing = classHealingVisuals({
        casterId: plan.caster?.id, entries: plan.entries, healer: plan.healer,
        primaryIds: plan.matchedVisualContext?.targetIds || [],
        mutation: coordinatedMutation?.operations?.some(op=>op.type==="hp:set") ? coordinatedMutation : null,
        eventId: command.commandId || plan.spellInstanceId, sceneEpoch: runtime.visualSceneEpoch ?? sceneEpoch,
      });
    }
    for (const reaction of reactionVisuals(plan.reactionRecords)) {
      void runtime.emitMatchedSpellVisual({ ...reaction, sceneEpoch: runtime.visualSceneEpoch ?? sceneEpoch }).catch(() => {});
    }
    if (runtime.emitMatchedClassFeatureVisual) showDamageReactions(runtime.emitMatchedClassFeatureVisual, plan.reactionRecords, plan.caster?.id,
      plan.spellInstanceId || command.commandId, runtime.visualSceneEpoch ?? sceneEpoch);
  }
  const impactIds = suppressMatchedVisual || coordinatedMutation?.duplicate ? [] : areaImpacts(plan);
  const grips = suppressMatchedVisual ? [] : [...marshPanel(plan,coordinatedMutation,visualWrites),
    ...silkPanel(plan,coordinatedMutation,visualWrites),
    ...revZonesPanel(plan,coordinatedMutation,visualWrites)];
  if (grips.length) {
    for (const event of grips) {
      visualEvents.push({ type:"matched-spell", phase:"post-commit", spellId:event.spellId });
      void runtime.emitMatchedSpellVisual({ ...event, impactIds:event.facts.damaged,
        sceneEpoch:runtime.visualSceneEpoch ?? sceneEpoch }).catch(error => {
        warnings.push(normalizedError(error,"matched-spell-visual"));
      });
    }
  } else if (plan.matchedVisualContext && !suppressMatchedVisual && !coordinatedMutation?.duplicate && !teleportVisualSent && !plan.fireballVisualContext) {
    const directed = directionFor(plan.spell.id)?.party;
    const cue = directed ? {
      ...plan.matchedVisualContext, facts: { ...areaVisualFacts(plan, coordinatedMutation, visualWrites), ...plan.visualConfirmed, ...plan.matchedVisualContext.facts },
    } : plan.matchedVisualContext;
    const context = plan.spell.id === "freezing-sphere"
      ? launchedFrost(cue,command,coordinatedMutation,plan.groundVisual)
      : plan.spell.id === "dimension-door"
      ? confirmedDoor(cue, coordinatedMutation, plan.command?.teleport?.passengerId) : cue;
    if (context) {
      visualEvents.push({ type: "matched-spell", phase: "post-commit", spellId: plan.spell.id });
      const frame = directionFor(plan.spell.id)?.teleport;
      const pending = runtime.emitMatchedSpellVisual({
        ...context, impactIds, ...stepStart(coordinatedMutation,context.casterId,frame),
      }).catch((error) => {
        warnings.push(normalizedError(error, "matched-spell-visual"));
      });
      if (canonicalCommitted) watchCastCue(plan.spell.id, command.commandId || runtime.operationId || plan.spellInstanceId, pending);
      if (healing?.length) healingStart = pending;
      // The resolution popup can be disposed as soon as the command returns.
      // Let the new field reach the clients first. This waits for dispatch
      // only, never for the opening movie or the persistent loop.
      if (frame || directionFor(plan.spell.id)?.silk || directionFor(plan.spell.id)?.rev) await pending;
    }
  } else if (thunderStep) {
    // The thunder strikes with its boom, where the caster was: not at the commit, which comes earlier.
    const { at, accent } = directionFor(plan.spell.id)?.phases?.find((phase) => phase.how === "left") || {};
    void thunderStep.then((sent) => announceImpacts(impactIds, runtime.visualSceneEpoch ?? sceneEpoch, Number.isFinite(sent?.startAt) && Number.isFinite(at + accent)
      ? impactIds.map((tokenId) => ({ tokenId, color: elementTint(plan.spell.id), at: sent.startAt + (at + accent) * 1000 / 30 })) : []));
  } else {
    // Both the commit and the optional beam plan must be known, in either order. Never block the command.
    void Promise.resolve(fireball).then(() => announceImpacts(impactIds, runtime.visualSceneEpoch ?? sceneEpoch,
      explosion ? hitReactions({ ...explosion, targetIds: impactIds, area: true }) : []));
  }
  if (healing?.length) sendClassHealing(runtime.emitMatchedClassFeatureVisual, healing, healingStart, directionFor(plan.spell.id));
  const hpChanges = hpResultChanges(entries);
  const committedHpUpdates = sharedHpCommittedUpdates(coordinatedMutation, entries);
  if (plan.sharedHpPreview.groups.length) await runtime.syncHPVisuals(committedHpUpdates, () => runtime.isCurrent(sceneEpoch));
  await Promise.all([
    runtime.syncHPBatchToMemory(committedHpUpdates.map((update) => ({
      itemId: update.tokenId,
      hp: update.hp,
      hpMax: update.hpMax,
    })), {
      sceneEpoch,
      items: plan.allItems,
      isCurrent: () => runtime.isCurrent(sceneEpoch),
    }).catch((error) => warnings.push(normalizedError(error, "hp-memory"))),
    Promise.resolve(runtime.onConcentrationWarnings(entries, plan, {
      sceneEpoch,
      causeHistoryEntryId: recordedEntry?.id || "",
    }))
      .catch((error) => warnings.push(normalizedError(error, "concentration-warning"))),
    Promise.resolve(runtime.onEffectSaveWarnings(entries, plan))
      .catch((error) => warnings.push(normalizedError(error, "effect-save-warning"))),
  ]);
  if (!runtime.isCurrent(sceneEpoch)) {
    return resultBase(command, canonicalCommitted ? RESULT_STATUSES.APPLIED : RESULT_STATUSES.REJECTED, {
      instanceId: plan.spellInstanceId,
      changedIds: canonicalCommitted ? changedIdsFrom(plan, coordinatedMutation) : [],
      warnings,
      errors: [{
        code: "scene-epoch-stale-post-commit",
        message: "Commit completato nella scena precedente; gli output successivi sono sospesi.",
      }],
      visualEvents,
      committed: canonicalCommitted,
      postCommitPending: true,
      stale: true,
    });
  }
  if (hpVisualTransaction) await hpVisualTransaction.completion;
  if (!runtime.isCurrent(sceneEpoch)) {
    return resultBase(command, RESULT_STATUSES.APPLIED, {
      instanceId: plan.spellInstanceId,
      changedIds: changedIdsFrom(plan, coordinatedMutation),
      warnings,
      errors: [{
        code: "scene-epoch-stale-post-commit",
        message: "Commit completato nella scena precedente; gli output successivi sono sospesi.",
      }],
      visualEvents,
      committed: true,
      postCommitPending: true,
      stale: true,
    });
  }
  const history = await runtime.getHistoryEntries().catch(() => []);
  const undoAvailable = !!recordedEntry?.id
    && history.some((entry) => entry?.id === recordedEntry.id);
  return resultBase(command, RESULT_STATUSES.APPLIED, {
    instanceId: plan.spellInstanceId,
    changedIds: changedIdsFrom(plan, coordinatedMutation),
    hpChanges,
    effectChanges: serializableEffectChanges(coordinatedMutation),
    sceneItemChanges: serializableSceneChanges(plan),
    triggerChanges: triggerResultChanges(plan),
    historyEntryId: recordedEntry?.id,
    undoAvailable,
    ...(isTeleportSpell(plan.spell.id) && teleportHistoryPending
      ? { historyPending: true, recoveryPending: coordinatedMutation?.recoveryPending === true }
      : {}),
    visualEvents,
    warnings,
    notes: plan.notes,
  });
}

export const SPELL_AREA_RESOLUTION_RESULT_STATUSES = RESULT_STATUSES;
