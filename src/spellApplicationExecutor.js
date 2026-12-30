import { wardedSpellHit, wardOperations, wardRecords } from "./wizardWardDamage.js";
import { watchCastCue } from "./stageCue.js";
import { wardState, wardAdjustment } from "./wizardWard.js";
import { emissaryReturn } from "./emissaryDamage.js";
import { handAction } from "./catalogueHandRuntime.js";
import { dragonBreath } from "./revSpirit.js";
import { notifyLastMirror } from "./revSpiritRuntime.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { endSurgeVeil } from "./wildMagicInvisibility.js";
import { activeDamageRoll, activeRollOffers, EMPOWERED, SEEKING, addRollMetamagic } from "./metamagicCast.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { resolveSharedHpGroup } from "./sharedHpCore.js";
import { createSpellInstanceId } from "./spells.js";
import { getConditionInstances, refreshConditionLabels } from "./conditions.js";
import { CAST_CLEANSE_SPELL_ID_SET, planCleanseTarget } from "./cleanseSpellRules.js";
import {
  spellEffectConditionName,
  spellEffectConditionOptions,
} from "./spellEffectCore.js";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
} from "./effectsMutations.js";
import {
  buildSpellApplicationIntent,
  buildSpellApplicationPlan,
} from "./spellApplicationPlanCore.js";
import { buildSpellActiveActionPlan, getSpellActiveAction } from "./spellActiveActionCore.js";
import {
  buildSpellActiveResolutionFailureOperations,
  buildSpellActiveResolutionSuccessOperations,
  buildSpellActiveResolutionPostDamageOperations,
  buildSpellActiveResolutionLinkedEffectRemovals,
  buildSpellActiveResolutionResourceOperations,
  normalizeActiveResolutionTargetIds,
  resolveSpellActiveResolutionDamage,
  resolveSpellActiveResolutionDirectHitDamage,
  resolveSpellActiveResolutionHealing,
  isPrismaticWallActiveResolutionKind,
  validateSpellActiveResolutionPayload,
} from "./spellActiveResolutionCore.js";
import {
  telekinesisParentFromItems,
  validateSpellActiveResolutionCommit,
  validateTelekinesisCast,
} from "./spellActiveResolutionValidation.js";
import {
  calculateQuickHPChange,
  QUICK_HP_FACTORS,
  QUICK_HP_MODES,
  quickHPTempHpPatchField,
} from "./quickHpCore.js";
import { spellCasterHealingChange } from "./spellDamageHealingCore.js";
import {
  magicalDamageDefensesForItem,
  spellActionDamageTypes,
  spellDamageAfterDefense,
  spellDamageDefenseApplied,
  spellDamageDefenseRows,
  spellSeriesAfterDefense,
  spellDamagePartsDefenses,
  spellPanelDamageTypes,
} from "./spellDamageDefenseCore.js";
import { fungalCriticalGuard, FUNGAL_HIT } from "./druidFungalBody.js";
import { spellWrath } from "./clericWrath.js";
import { graveHit, evasionForItem, featResistanceBypassForItem } from "./damageDefensesCore.js";
import { applyDruidHealing, askUnicorn } from "./druidUnicorn.js";
import { lifeRepeat, drainBonus, lifeCast, lifeDomain, applyLifeCast, healed } from "./clericHealing.js";
import { spellCastHealingDice, spellCastTemporaryHpAmount, spellCastTemporaryHpRule } from "./spellTemporaryHpRules.js";
import {
  resolveZeroHPUnconsciousAction,
  resolveDamageEndsConditionRemovals,
  ZERO_HP_UNCONSCIOUS_TYPE,
} from "./hpConditionRulesCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { announceImpacts } from "./consoleImpacts.js";
import { struckTargets } from "./consoleImpactCore.js";
import { directionFor } from "./spellDirection.js";
import { hostClock, hostAnimation } from "#platform";
import { windEscape } from "./catalogueWindEscape.js";
import { showGateAction } from "./catalogueBarrierFacts.js";
import { catalogueFacts, committedStep, prisonBreach, stepPace, stepStart } from "./catalogueFacts.js";
import { emitMatchedSpellVisual, emitMatchedSpellVisualEnd, emitMatchedClassFeatureVisual } from "./embersMatchedVisualRenderer.js";
import { classHealingVisuals, sendClassHealing } from "./classHealingVisuals.js";
import { elementAction } from "./partySecondary.js";
import { remainingMeteors } from "./catalogueMeteors.js";
import { terrainClamp } from "./catalogueTerrainFacts.js";
import { revNatureAction } from "./revNatureFacts.js";
import { revWallsBeam, revWallsLine } from "./revWallsFacts.js";
import { currentSceneEpoch } from "./sceneEpoch.js";
import {
  requestSpellAreaPlacement,
  requestSpellZoneMovement,
} from "./spellAreaPlacementClient.js";
import {
  createSpellBoardTokenId,
  getSpellBoardTokenRule,
} from "./spellBoardTokenCore.js";
import {
  buildStaticSpellChildZoneItem,
  buildStaticSpellStructureBarItems,
  requestStaticSpellZoneReconcile,
} from "./spellStaticZone.js";
import { whirlpoolMovement } from "./forcedMovementFeatures.js";
import { spellMovementOffers } from "./spellMovementOffers.js";
import { PUSH_FIELD, pushOrigin, pushPatches } from "./spellPushCore.js";
import { spellcastingModifierFromProfile } from "./abilityModifiersCore.js";
import { SPELL_STATIC_ZONE_META_KEY, translatedZoneArea } from "./spellStaticZoneCore.js";
import { planWallOfLightShortening } from "./wallOfLightActiveCore.js";
import {
  PRISMATIC_WALL_SPELL_ID,
  prismaticWallLayerManagementPlan,
  prismaticWallStateFromCastContext,
  prismaticWallSpellUpsertOperation,
  prismaticWallTraversalMarker,
  prismaticWallTraversalPlan,
} from "./prismaticWallRules.js";
import {
  BLINK_ID,
  buildBlinkReturnOperations,
  blinkStateFromCastContext,
} from "./blinkRules.js";
import { spellTeleportActionSubject } from "./spellTeleportCore.js";
import {
  getSpellStructureRule,
  planSpellStructureSegmentChange,
  SPELL_STRUCTURE_BAR_FILL_KIND,
  SPELL_STRUCTURE_BAR_KIND,
  spellStructureChangeLabel,
  spellStructureResiduePreview,
  spellStructureSummaryParts,
} from "./spellStructureCore.js";
import {
  TELEKINESIS_CONTEST_RESOLUTION_KIND,
  TELEKINESIS_SPELL_ID,
  telekinesisActivationId,
  telekinesisCastContext,
  telekinesisRestrainedConditionOptions,
  telekinesisStateFromCastContext,
  telekinesisSummaryParts,
} from "./telekinesisRules.js";
import {
  attachSpellExecutionHistory,
} from "./spellExecutionHistoryCore.js";
import { buildSpellCausality } from "./combatLogCausalityCore.js";
import { executeSpellCastRecord, recordInCombatLog } from "./spellCastRecord.js";
import { spellHpCeiling, spellHpCeilingRefuses } from "./hpBranchSpellRules.js";
import { withSpellCastCost } from "./spellCastRecordCore.js";

const STATE_KEY = `${ID}/state`;

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean),
));

export async function executeSpellZoneMovement({
  group = null,
  action = null,
  casterName = "",
  movementChoice = "",
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
  carriedItemIds = [],
} = {}) {
  const ruleId = String(action?.ruleId || "").trim();
  const instanceId = String(group?.instanceId || action?.instanceId || "").trim();
  const zoneItemId = String(action?.zoneItemId || "").trim();
  const casterId = String(group?.casterId || "").trim();
  if (!ruleId || !instanceId || !zoneItemId || !casterId) {
    throw new Error("Invalid spell zone movement: context-required");
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-zone-movement");
  }
  const result = await requestSpellZoneMovement({
    ruleId,
    casterId,
    instanceId,
    zoneItemId,
    movementChoice,
  }, {
    broadcast: OBR.broadcast,
    windowRef: globalThis.window,
  });
  if (result?.status !== "confirmed" || !result?.preview) {
    if (result?.status === "cancelled") return [];
    throw new Error(
      String(result?.error || "Il movimento della zona non è stato confermato."),
    );
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-zone-mutation");
  }
  const preview = result.preview;
  const carriedIds = uniqueIds([
    ...(Array.isArray(carriedItemIds) ? carriedItemIds : []),
    ...(Array.isArray(action?.carriedItemIds) ? action.carriedItemIds : []),
  ]);
  const movement = await runEffectsMutation([], {
    kind: "spell-zone-move",
    label: `Sposta zona: ${String(group?.name || "Incantesimo").trim()}`,
    targetIds: [casterId],
    sideEffects: [{
      type: "static-zone:move",
      zoneItemId,
      instanceId,
      ruleId,
      casterId,
      initialPosition: preview.initialPosition,
      proposedPosition: preview.proposedPosition,
      ...(preview.contactTargetId
        ? { contactTargetId: String(preview.contactTargetId).trim() }
        : {}),
      ...(preview.movementChoice
        ? { movementChoice: String(preview.movementChoice).trim() }
        : {}),
      ...(carriedIds.length ? { carriedItemIds: carriedIds } : {}),
    }],
    history: {
      kind: "spell-zone-move",
      label: `Sposta zona: ${String(group?.name || casterName || "Incantesimo").trim()}`,
      payload: {
        instanceId,
        zoneItemId,
        ruleId,
        causality: buildSpellCausality({
          eventType: "zone-move",
          spellId: group?.spellId,
          spellName: group?.name,
          instanceId,
          casterId,
          casterName: casterName || group?.casterName,
          phase: group?.castContext?.phase,
          targetIds: preview?.contactTargetId ? [preview.contactTargetId] : [],
          zone: {
            action: "move",
            zoneItemId,
            ruleId,
            movementChoice: preview?.movementChoice || movementChoice,
          },
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(movement);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(movement.changedIds || [], {
      ...movement,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory(movement.changedIds || [], movement);
}

export async function executeSpellZoneDirection({
  group = null,
  action = null,
  casterName = "",
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  const ruleId = String(action?.ruleId || "").trim();
  const instanceId = String(group?.instanceId || action?.instanceId || "").trim();
  const zoneItemId = String(action?.zoneItemId || "").trim();
  const casterId = String(group?.casterId || "").trim();
  if (!ruleId || !instanceId || !zoneItemId || !casterId) {
    throw new Error("Invalid spell zone direction: context-required");
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-zone-direction");
  }
  const result = await requestSpellAreaPlacement({
    ruleId,
    casterId,
    context: {
      instanceId,
      zoneItemId,
      directionChange: true,
    },
  }, {
    broadcast: OBR.broadcast,
    windowRef: globalThis.window,
  });
  if (result?.status !== "confirmed" || !result?.preview) {
    if (result?.status === "cancelled") return [];
    throw new Error(
      String(result?.error || "La nuova direzione della zona non è stata confermata."),
    );
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-zone-mutation");
  }
  const preview = result.preview;
  const direction = await runEffectsMutation([], {
    kind: "spell-zone-direction",
    label: `Cambia direzione: ${String(group?.name || "Incantesimo").trim()}`,
    targetIds: [casterId],
    sideEffects: [{
      type: "static-zone:reorient",
      zoneItemId,
      instanceId,
      ruleId,
      casterId,
      preview,
    }],
    history: {
      kind: "spell-zone-direction",
      label: `Cambia direzione: ${String(group?.name || casterName || "Incantesimo").trim()}`,
      payload: {
        instanceId,
        zoneItemId,
        ruleId,
        causality: buildSpellCausality({
          eventType: "zone-reorient",
          spellId: group?.spellId,
          spellName: group?.name,
          instanceId,
          casterId,
          casterName: casterName || group?.casterName,
          phase: group?.castContext?.phase,
          zone: { action: "reorient", zoneItemId, ruleId },
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(direction);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(direction.changedIds || [], {
      ...direction,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory(direction.changedIds || [], direction);
}

export async function getCurrentSpellAppliedAt() {
  try {
    const metadata = await OBR.scene.getMetadata();
    const state = metadata?.[STATE_KEY] || {};
    const order = Array.isArray(state.order) ? state.order : [];
    return {
      round: Math.max(1, Number(state.round || 1)),
      actorId: order[state.current] || null,
      phase: "turn",
      turnKey: currentInitiativeTurnKey(state),
    };
  } catch {
    return null;
  }
}

// The tokens that hold a spell instance, with the rounds each one has left (lot L17): a resource spent from the spell
// panel updates them, a spell cast on another creature included (Flame Arrows), with its own remaining rounds.
async function spellInstanceHolders(instanceId) {
  const wanted = String(instanceId || "").trim();
  if (!wanted) return [];
  const items = await OBR.scene.items.getItems();
  return items.flatMap((item) => {
    const spells = item?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`];
    const entry = Array.isArray(spells)
      ? spells.find((spell) => String(spell?.instanceId || "").trim() === wanted)
      : null;
    return entry ? [{ itemId: item.id, turns: entry.turns ?? null }] : [];
  });
}

export async function executeSpellActiveAction({
  spell = null,
  actionId = "",
  group = null,
  selectedTargetIds = [],
  appliedAt = undefined,
  casterName = "",
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
  ignoreTargetLimit = false,
} = {}) {
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-active-action");
  }
  const resolvedAppliedAt = appliedAt === undefined
    ? await getCurrentSpellAppliedAt()
    : appliedAt;
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-active-action");
  }
  // CAP-ORIGIN, D7: an action that writes who the selected creature is (the globe's holder) reads its name.
  const selectedTargetNames = {};
  if (getSpellActiveAction(spell, actionId)?.holder === true && Array.isArray(selectedTargetIds) && selectedTargetIds.length) {
    const selectedItems = await OBR.scene.items.getItems(selectedTargetIds.map((id) => String(id || "").trim()).filter(Boolean));
    for (const item of selectedItems) selectedTargetNames[item.id] = String(item.name || "").trim();
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-active-action");
    }
  }
  const planFor = (planGroup) => buildSpellActiveActionPlan({
    spell,
    actionId,
    group: planGroup,
    selectedTargetIds,
    selectedTargetNames,
    appliedAt: resolvedAppliedAt,
    casterName,
    ignoreTargetLimit,
  });
  let actionPlan = planFor(group);
  let holderIds = [];
  if (actionPlan.valid && actionPlan.action?.resource) {
    const holders = await spellInstanceHolders(group?.instanceId);
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-active-action");
    }
    if (holders.length) {
      actionPlan = planFor({ ...group, holders });
      holderIds = holders.map((holder) => holder.itemId);
    }
  }
  if (!actionPlan.valid) {
    throw new Error("Invalid active spell action: " + actionPlan.errors.join(", "));
  }

  const sideEffects = [];
  if (actionPlan.zoneRuleChoice) {
    sideEffects.push({
      type: "static-zone:set-rule-choice",
      selector: { instanceId: group?.instanceId || "" },
      ruleChoice: actionPlan.zoneRuleChoice,
      requireMatch: true,
    });
    if (actionPlan.action?.clearChildZones === true) {
      sideEffects.push({
        type: "static-zone:child-zones",
        parentZoneId: String(group?.zoneItemId || "").trim(),
        parentInstanceId: String(group?.instanceId || "").trim(),
        casterId: String(group?.casterId || "").trim(),
        removeAllChildren: true,
        items: [],
      });
    }
  }
  if (actionPlan.entityAction) {
    sideEffects.push({
      type: "spell-board-token:update-state",
      instanceId: String(group?.instanceId || "").trim(),
      action: actionPlan.entityAction,
      targetIds: actionPlan.subjectIds,
    });
  }
  const mutation = await runEffectsMutation(actionPlan.operations, {
    kind: "spell",
    label: actionPlan.historyLabel,
    targetIds: [...new Set([String(group?.casterId || "").trim(), ...selectedTargetIds, ...holderIds].filter(Boolean))],
    sideEffects,
    history: {
      kind: "spell",
      label: actionPlan.historyLabel,
      payload: {
        causality: buildSpellCausality({
          eventType: "active-action",
          spellId: spell?.id || group?.spellId,
          spellName: spell?.displayName || spell?.name || group?.name,
          instanceId: group?.instanceId,
          slotLevel: group?.castContext?.slotLevel,
          phase: group?.castContext?.phase,
          casterId: group?.casterId,
          casterName: casterName || group?.casterName,
          targets: group?.targets,
          targetIds: actionPlan.subjectIds,
          action: actionPlan.action,
          concentrationAction: actionPlan.action?.concentrationAction,
          concentrationInstanceId: group?.instanceId,
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  const changedIds = mutation.changedIds;
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  if (actionId==="mirror-image-duplicate-destroyed" && spell?.id==="mirror-image")
    await notifyLastMirror(OBR,group,mutation).catch(error=>console.warn("[riflesso]",error));
  const hexMove = actionId === "hex-move" && spell?.id === "phb2014-sortilegio";
  if ((hexMove || (actionId === "hunters-mark-move" && spell?.id === "hunters-mark")) && !mutation.duplicate
      && group?.casterId && group.instanceId && selectedTargetIds.length === 1) {
    // The existing bonus action is the table's confirmation of a later turn and 0 HP.
    await emitMatchedSpellVisual({ spellId: spell.id, casterId: group.casterId, targetIds: selectedTargetIds,
      ...(hexMove ? { facts: catalogueFacts({ spellId: spell.id, instanceId: group.instanceId,
        casterId: group.casterId, targetIds: selectedTargetIds }, mutation) } : {}),
      eventId: commandId || mutation.commandId, lifecycleId: group.instanceId, sceneEpoch: currentSceneEpoch(),
    }).catch(error => console.warn("[spell] transfer visual", error));
  }
  if (actionId === "spirit-shroud-mark-hit" && spell?.id === "tasha-sudario-spirituale"
      && !mutation.duplicate && group?.casterId && selectedTargetIds.length === 1) {
    await emitMatchedSpellVisual({
      spellId: spell.id, casterId: group.casterId, targetIds: selectedTargetIds, persistent: false,
      eventId: commandId || mutation.commandId, sceneEpoch: currentSceneEpoch(),
      facts: { cue: /necrot/i.test(group.castContext?.choice || group.choice || "") ? "darkHit" : "hit" },
    }).catch(error => console.warn("[spell] shroud visual", error));
  }
  if (actionPlan.zoneRuleChoice) {
    // Il cambio di variante è una scrittura della zona persistente: completa
    // subito la stessa pipeline static-zone, anche quando l'azione arriva dal
    // popup di turno (il suo overview può non esporre zoneItemId).
    await requestStaticSpellZoneReconcile({
      reason: "active-action",
      force: true,
      immediate: true,
    });
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      return attachSpellExecutionHistory(changedIds, {
        ...mutation,
        stale: true,
        postCommitPending: true,
      });
    }
  }
  await refreshConditionLabels(changedIds);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory(changedIds, mutation);
}

// CAP-TEMP: the temporary hit points field of an HP patch (quickHpCore.js), or none.
function tempHpPatchFields(meta, change) {
  const field = quickHPTempHpPatchField(meta, change.afterTempHp, metadataSnapshot(meta, "tempHp"));
  return field ? { tempHp: field } : {};
}

// The same, on a patch already written by an earlier hit of the same command.
function setTempHpPatchFields(patch, meta, change) {
  delete patch.fields.tempHp;
  Object.assign(patch.fields, tempHpPatchFields(meta, change));
}

function metadataSnapshot(meta, field) {
  return Object.prototype.hasOwnProperty.call(meta || {}, field)
    ? { present: true, value: meta[field] }
    : { present: false };
}

function manualDamageValue(value) {
  const raw = value && typeof value === "object"
    ? value.amount ?? value.total ?? value.damage ?? value.value
    : value;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

function banishmentThresholdTargetIds({ spell, phasePlan, damageTargets = [] } = {}) {
  if (spell?.id !== "phb2014-punizione-esiliante") return null;
  const threshold = Number(phasePlan?.resolution?.mechanics?.banishmentThresholdHp);
  if (!Number.isFinite(threshold)) return null;
  return Array.from(new Set((Array.isArray(damageTargets) ? damageTargets : [])
    .filter((target) => Number(target?.afterHP) <= threshold
      && Number(target?.afterHP) < Number(target?.beforeHP))
    .map((target) => String(target?.id || "").trim())
    .filter(Boolean)));
}

function scopeBanishmentOperations(operations, eligibleTargetIds) {
  if (!Array.isArray(operations) || eligibleTargetIds === null) return operations;
  const eligible = new Set(eligibleTargetIds);
  return operations.flatMap((operation) => {
    if (!operation || typeof operation !== "object") return [];
    if (operation.type === "condition:add") {
      const targetIds = (Array.isArray(operation.targetIds) ? operation.targetIds : [])
        .filter((targetId) => eligible.has(String(targetId || "").trim()));
      return targetIds.length ? [{ ...operation, targetIds }] : [];
    }
    if (operation.type === "condition:automate") {
      const subjectIds = (Array.isArray(operation.subjectIds) ? operation.subjectIds : [])
        .filter((targetId) => eligible.has(String(targetId || "").trim()));
      return subjectIds.length ? [{ ...operation, subjectIds }] : [];
    }
    if (operation.type === "spell:upsert" || operation.type === "concentration:register") {
      return eligible.size ? [operation] : [];
    }
    return [operation];
  });
}

// The outcome of an attack in an activation's label, as the PC attack console names it: "Goblin: mancato".
const ACTIVE_ATTACK_OUTCOME_WORDS = Object.freeze({ hit: "colpito", critical: "critico", miss: "mancato" });

function activeAttackSummary(action, attackOutcome, attackEntries, ids, byId, directHit = null) {
  const name = (id) => String(byId.get(id)?.name || "bersaglio").trim();
  const word = (outcome) => ACTIVE_ATTACK_OUTCOME_WORDS[String(outcome || "").trim()] || "";
  // Lightning Arrow: the arrow's target and its outcome; the burst's creatures follow in the log.
  if (directHit && word(directHit.attackOutcome)) return `${name(directHit.targetId)}: ${word(directHit.attackOutcome)}`;
  if (attackEntries.length) {
    const parts = attackEntries.filter((entry) => word(entry.attackOutcome))
      .map((entry) => `${name(entry.targetId)}: ${word(entry.attackOutcome)}`);
    return parts.length > 3 ? `${parts.length} attacchi` : parts.join(", ");
  }
  if (action?.resolutionKind !== "single-attack" || !ids.length || !word(attackOutcome)) return "";
  return `${name(ids[0])}: ${word(attackOutcome)}`;
}

function spellApplicationNoop(status, reason, extra = {}) {
  const result = [];
  Object.defineProperties(result, {
    status: { value: status, enumerable: false, configurable: true },
    reason: { value: reason, enumerable: false, configurable: true },
    changedIds: { value: [], enumerable: false, configurable: true },
    ...Object.fromEntries(Object.entries(extra).map(([key, value]) => [key, {
      value,
      enumerable: false,
      configurable: true,
    }])),
  });
  return result;
}

async function preparedInstanceIsCurrent(casterId, activeConcentration, spellId) {
  const instanceId = String(activeConcentration?.instanceId || "").trim();
  const caster = String(casterId || "").trim();
  if (!instanceId || !caster) return true;
  const [item] = await OBR.scene.items.getItems([caster]);
  const meta = item?.metadata?.[`${ID}/meta`] || {};
  const spells = Array.isArray(meta[`${ID}/spells`]) ? meta[`${ID}/spells`] : [];
  return spells.some((entry) => (
    String(entry?.instanceId || "").trim() === instanceId
    && (!spellId || String(entry?.spellId || "").trim() === String(spellId).trim())
    && String(entry?.castContext?.phase || "").trim() === "prepare"
  ));
}

// CAP-TEMP, lotto T3b: the temporary hit points a cast gives (spellTemporaryHpRules.js), as metadata patches of the
// same command as its pill. The pill's id is given here, before the coordinator would, so it can be their source
// (lotto T3a): its end takes the ones left. targets: each creature's temporary hit points before and after.
// CAP-REPEAT-HEAL: the healing of the cast of a tracked spell (Regenerate), in the command of its pill. The HP write
// is an hp:set: the coordinator empties the death saves of a PC back above 0 HP and ends its automatic Privo di sensi
// (a metadata patch left Privo di sensi on).
async function buildCastHealingMutation({ spell, casterId, extraOperations, slotLevel, phase = "", targetIds = [], value = undefined } = {}) {
  if (!spellCastHealingDice(spell?.id) || phase === "prepare") return { operations: [] };
  const amount = Math.floor(Number(value));
  if (value === undefined || value === "" || !Number.isFinite(amount) || amount < 0) throw new Error("spell-healing-required");
  const ids = Array.from(new Set((targetIds || []).filter(Boolean)));
  const items = ids.length ? await OBR.scene.items.getItems([...new Set([...ids, casterId].filter(Boolean))]) : [];
  const metaOf = item => item?.metadata?.[`${ID}/meta`] || {};
  const caster = items.find(item => item.id === casterId);
  const cast = lifeCast(lifeDomain(metaOf(caster).initiativeCard), spell.id, slotLevel);
  const entries = [];
  for (const item of items) {
    if (!ids.includes(item.id)) continue;
    const meta = metaOf(item);
    if (!Object.prototype.hasOwnProperty.call(meta, "hp") || !Object.prototype.hasOwnProperty.call(meta, "hpMax")) continue;
    entries.push({ item, change: healed(meta, amount) });
  }
  const healer = applyLifeCast(entries, caster, metaOf, cast);
  await applyDruidHealing({caster,entries,operations:extraOperations,readItems:()=>OBR.scene.items.getItems(),
    readRound:async()=>(await OBR.scene.getMetadata())?.[ID+"/state"]?.round,
    ask:request=>askUnicorn(OBR,request)});
  const updates = [];
  for (const {item, change, unicorn, chalice} of entries) {
    const extra=unicorn||chalice;
    const meta = metaOf(item);
    if (!change.changed) continue;
    updates.push({
      itemId: item.id,
      hp: change.afterHP,
      hpMax: change.hpMax,
      tempHp: change.afterTempHp,
      ...(extra ? {hpIntents:[
        ...(extra.before ? [{mode:QUICK_HP_MODES.HEAL,amount:extra.before.requested,eventId:"cast-healing:"+spell.id+":"+item.id}] : []),
        {mode:QUICK_HP_MODES.HEAL,amount:extra.amount,eventId:"cast-healing:"+spell.id+(chalice?":chalice":":unicorn")},
      ]} : {hpIntent: { mode: QUICK_HP_MODES.HEAL, amount: change.requested, eventId: `cast-healing:${spell.id}:${item.id}` }}),
      expectedHP: metadataSnapshot(meta, "hp"),
      expectedHPMax: metadataSnapshot(meta, "hpMax"),
    });
  }
  return { operations: updates.length ? [{ type: "hp:set", updates }] : [], entries, healer };
}

// CAP-CLEANSE on this lane: what the cast ends on its targets, read live, in the command and the History entry of its
// pill (Protection from Poison, cleanseSpellRules.js). The panel's "apply conditions" off leaves the creature as it is.
async function buildCastCleanseOperations({ spell, phase = "", targetIds = [], applyAutomatedConditions = true } = {}) {
  if (!CAST_CLEANSE_SPELL_ID_SET.has(spell?.id) || phase === "prepare" || applyAutomatedConditions === false) return [];
  const ids = Array.from(new Set((targetIds || []).filter(Boolean)));
  const items = ids.length ? await OBR.scene.items.getItems(ids) : [];
  const removals = items.flatMap((item) => planCleanseTarget({ spellId: spell.id, item }).removeInstanceIds
    .map((instanceId) => ({ itemId: item.id, instanceId })));
  return removals.length
    ? [
      { type: "condition:remove-instances", removals },
      { type: "condition:automate", subjectIds: Array.from(new Set(removals.map((removal) => removal.itemId))) },
    ]
    : [];
}

async function buildCastTemporaryHpMutation({ spell, phase = "", targetIds = [], operations = [], slotLevel = null, roll = undefined, choiceValue = "" } = {}) {
  const rule = spellCastTemporaryHpRule(spell?.id, choiceValue);
  if (!rule || phase === "prepare") return { metadataPatches: [], targets: [] };
  const amount = spellCastTemporaryHpAmount(rule, { slotLevel, roll });
  if (amount === null) throw new Error("spell-temporary-hp-roll-required");
  const ids = Array.from(new Set((targetIds || []).filter(Boolean)));
  const pillOperation = rule.effectId
    ? operations.find((operation) => operation?.type === "condition:add" && operation.options?.effectId === rule.effectId)
    : null;
  const items = ids.length ? await OBR.scene.items.getItems(ids) : [];
  const metadataPatches = [];
  const targets = [];
  for (const item of items) {
    const meta = item?.metadata?.[`${ID}/meta`] || {};
    if (!Object.prototype.hasOwnProperty.call(meta, "hp") || !Object.prototype.hasOwnProperty.call(meta, "hpMax")) continue;
    let sourceId = "";
    if (pillOperation && (pillOperation.targetIds || []).includes(item.id)) {
      pillOperation.instanceIds = { ...(pillOperation.instanceIds || {}) };
      pillOperation.instanceIds[item.id] ||= `condition-${createSpellInstanceId()}`;
      sourceId = pillOperation.instanceIds[item.id];
    }
    const change = calculateQuickHPChange({
      mode: QUICK_HP_MODES.TEMP,
      value: amount,
      hp: meta.hp,
      hpMax: meta.hpMax,
      tempHp: meta.tempHp,
    });
    targets.push({ id: item.id, name: item.name || item.id, amount, before: change.tempHp, after: change.afterTempHp });
    if (!change.changed) continue;
    metadataPatches.push({
      id: item.id,
      ...(sourceId ? { tempHpSourceId: sourceId } : {}),
      fields: {
        hp: { expected: metadataSnapshot(meta, "hp"), value: change.afterHP },
        hpMax: { expected: metadataSnapshot(meta, "hpMax"), value: change.hpMax },
        ...tempHpPatchFields(meta, change),
      },
    });
  }
  return { metadataPatches, targets };
}

// A smite's damage, written apart from the weapon's: each target's defense against its type counts, as in every other spell
// (spellDamageDefenseCore.js), unless the GM ignored it with a click on its chip (ignoredDefenses, by target).
// bypass (lot F7-2 of docs/STUDIO_TALENTI.md): the resistances the caster's spells ignore.
function wardedFullDamage(wards,item,roll,rows) {
  const defense=spellDamageDefenseApplied(rows);
  const damage={valid:true,roll,factor:1,amount:spellDamageAfterDefense(roll,"full",defense)};
  return wardedSpellHit(wards,item,damage,defense).amount;
}

async function attackWrath({source,item,outcome,ask,current,grave,ignoredTypes,operations}) {
  const wrath=await spellWrath(source,item,outcome,ask || (async question=>{
    const {askGame}=await import("./gameQuestion.js");
    return askGame(OBR,{actorId:source.id,current,...question});
  }));
  if (!wrath) return null;
  if (wrath.reason || !current()) throw new Error(wrath.reason || "scene-epoch-stale-before-attack");
  const defenses=spellDamageDefenseRows({types:["psychic"],
    defenses:magicalDamageDefensesForItem(item,ID+"/meta",{source,grave}),ignoredTypes});
  operations.push(wrath.operation);
  return {roll:wrath.amount,defenses};
}

async function buildPreparedInitialDamageMutation({
  targetIds = [],
  amount = null,
  damageTypes = [],
  ignoredDefenses = {},
  source, attackOutcome, instanceId, askOrderWrath, currentScene,
} = {}) {
  const damage = manualDamageValue(amount);
  if (damage === null || damage <= 0) {
    return { metadataPatches: [], operations: [], applied: 0, targets: [] };
  }
  const ids = Array.from(new Set((targetIds || []).filter(Boolean)));
  const items = await OBR.scene.items.getItems(ids);
  const byId = new Map(items.map((item) => [item.id, item]));
  const metadataPatches = [];
  const operations = [];
  const unconsciousIds = [];
  const unconsciousRemovals = [];
  const targets = [];
  const wards = new Map();
  const currentHpById = new Map();
  if (attackOutcome==="critical" && items.some(fungalCriticalGuard)) throw new Error(FUNGAL_HIT);
  const hitRetaliations=[];

  for (const targetId of ids) {
    const item = byId.get(targetId);
    const meta = item?.metadata?.[`${ID}/meta`] || {};
    if (
      !item
      || !Object.prototype.hasOwnProperty.call(meta, "hp")
      || !Object.prototype.hasOwnProperty.call(meta, "hpMax")
    ) {
      throw new Error("spell-initial-damage-hp-required");
    }
    const current = currentHpById.get(targetId) || { hp: meta.hp, tempHp: meta.tempHp };
    const currentHp = current.hp;
    const spent=graveHit(source,item,`${ID}/meta`,attackOutcome);
    operations.push(...spent);
    const defenses = spellDamageDefenseRows({
      types: damageTypes,
      defenses: magicalDamageDefensesForItem(item, `${ID}/meta`, { source, grave:spent.length>0, bypass:featResistanceBypassForItem(source, `${ID}/meta`, { spell:true }) }),
      ignoredTypes: ignoredDefenses?.[targetId],
    });
    const wrath=await attackWrath({source,item,outcome:attackOutcome,ask:askOrderWrath,current:currentScene,
      grave:spent.length>0,ignoredTypes:ignoredDefenses?.[targetId],operations});
    const taken = wardedFullDamage(wards,item,damage,defenses)
      + (wrath ? wardedFullDamage(wards,item,wrath.roll,wrath.defenses) : 0);
    if (wrath) defenses.push(...wrath.defenses);
    const returned=emissaryReturn(item,source,attackOutcome,taken,wards);
    if (returned) hitRetaliations.push(returned);
    const hpChange = calculateQuickHPChange({
      mode: QUICK_HP_MODES.DAMAGE,
      value: taken,
      factor: QUICK_HP_FACTORS.FULL,
      hp: current.hp,
      hpMax: meta.hpMax,
      tempHp: current.tempHp,
      deathSaveDamage: takesDeathSaveDamage(meta),
    });
    currentHpById.set(targetId, { hp: hpChange.afterHP, tempHp: hpChange.afterTempHp });
    targets.push({
      id: targetId,
      name: item.name,
      requestedDamage: taken,
      ...(wards.has(targetId) ? {wardAbsorbed:wards.get(targetId).absorbed} : {}),
      appliedDamage: Math.max(0, -hpChange.delta),
      beforeHP: currentHp,
      afterHP: hpChange.afterHP,
      // The combat log says which defense counted, or that the GM ignored it.
      ...(defenses.length
        ? { defenses: defenses.map(({ type, defense, ignored }) => ({ type, defense, ...(ignored ? { ignored: true } : {}) })) }
        : {}),
    });
    if (!hpChange.changed) continue;
    metadataPatches.push({
      id: targetId,
      hpIntent: { mode: "damage", amount: taken, eventId: "prepared-initial-damage" },
      fields: {
        hp: {
          expected: metadataSnapshot(meta, "hp"),
          value: hpChange.afterHP,
        },
        hpMax: {
          expected: metadataSnapshot(meta, "hpMax"),
          value: hpChange.hpMax,
        },
        ...tempHpPatchFields(meta, hpChange),
      },
    });
    const zeroAction = resolveZeroHPUnconsciousAction({
      ...meta,
      hp: hpChange.afterHP,
      hpMax: hpChange.hpMax,
    }, getConditionInstances(meta.conditions || {}));
    if (zeroAction.add) unconsciousIds.push(targetId);
    unconsciousRemovals.push(...zeroAction.removeInstanceIds.map((instanceId) => ({
      itemId: targetId,
      instanceId,
    })));
    if (hpChange.delta < 0) {
      for (const instanceId of resolveDamageEndsConditionRemovals(
        getConditionInstances(meta.conditions || {}),
      )) {
        unconsciousRemovals.push({ itemId: targetId, instanceId });
      }
    }
  }

  if (unconsciousIds.length) {
    operations.push({
      type: "condition:add",
      targetIds: Array.from(new Set(unconsciousIds)),
      conditionName: "Privo di sensi",
      options: { type: ZERO_HP_UNCONSCIOUS_TYPE, expiry: { mode: "manual" } },
    }, {
      type: "condition:automate",
      subjectIds: Array.from(new Set(unconsciousIds)),
    });
  }
  if (unconsciousRemovals.length) {
    operations.push({ type: "condition:remove-instances", removals: unconsciousRemovals });
  }
  operations.push(...wardOperations(wards));
  const reflected=hitRetaliations.reduce((n,r)=>n+(r.manual?0:r.damage),0);
  if (reflected) {
    const meta=source.metadata?.[`${ID}/meta`];
    const change=calculateQuickHPChange({value:reflected,hp:meta?.hp,hpMax:meta?.hpMax,tempHp:meta?.tempHp,
      deathSaveDamage:takesDeathSaveDamage(meta)});
    if (change.changed) operations.push({type:"hp:set",updates:[{
      itemId:source.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,
      hpIntent:{mode:"damage",amount:reflected,eventId:instanceId+":emissary"},
      expectedHP:metadataSnapshot(meta,"hp"),expectedHPMax:metadataSnapshot(meta,"hpMax")
    }]});
  }
  return {
    metadataPatches,
    operations,
    applied: damage,
    hitRetaliations,
    targets,
  };
}

function activeResolutionAction(payload) {
  return payload?.action && typeof payload.action === "object"
    ? payload.action
    : null;
}

function cloneValue(value) {
  if (value === undefined) return undefined;
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function prismaticWallSpellEntry(item, payload) {
  const spells = item?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`];
  return (Array.isArray(spells) ? spells : []).find((entry) => (
    String(entry?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
    && String(entry?.spellId || "").trim() === PRISMATIC_WALL_SPELL_ID
    && String(entry?.casterId || payload?.casterId || "").trim() === String(payload?.casterId || "").trim()
  )) || null;
}

function hasActiveEffect(item, effectId) {
  const wanted = String(effectId || "").trim();
  if (!wanted) return false;
  return getConditionInstances(item?.metadata?.[`${ID}/meta`]?.conditions)
    .some((instance) => (
      instance?.active !== false
      && String(instance?.effectId || "").trim() === wanted
    ));
}

function activeResolutionOutcome(payload, targetId, attackOutcome) {
  return payload?.action?.resolutionKind === "single-attack"
    ? String(attackOutcome || "").trim()
    : String(payload?.outcomes?.[targetId] || "").trim();
}

function childPlacementEntries(placement) {
  if (Array.isArray(placement?.children)) return placement.children.filter(Boolean);
  return placement?.start && placement?.end ? [placement] : [];
}

async function executeBlinkReturnResolution({
  payload = null,
  placement = null,
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  const [casterItem, dpi, scale] = await Promise.all([
    OBR.scene.items.getItems([payload.casterId]).then((items) => items[0] || null),
    OBR.scene.grid.getDpi().catch(() => 150),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
  ]);
  const casterSpells = casterItem?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`];
  const parent = (Array.isArray(casterSpells) ? casterSpells : []).find((entry) => (
    String(entry?.instanceId || "").trim() === String(payload.instanceId || "").trim()
    && String(entry?.spellId || "").trim() === BLINK_ID
  ));
  if (!parent || !casterItem) throw new Error("blink-parent-missing");
  const chosenPosition = placement?.position || placement?.returnPosition || placement;
  const returnPlan = buildBlinkReturnOperations({
    targetId: payload.casterId,
    spellEntry: parent,
    chosenPosition,
    fallback: placement?.fallback === true,
    dpi,
    scale: scale?.parsed || scale,
  });
  if (!returnPlan.valid) {
    throw new Error(`blink-return-invalid: ${(returnPlan.errors || []).join(", ")}`);
  }
  const mutation = await runEffectsMutation(returnPlan.operations, {
    kind: "spell",
    label: "Ritorno da Intermittenza",
    targetIds: [payload.casterId],
    sideEffects: returnPlan.sideEffects,
    history: {
      kind: "spell",
      label: "Ritorno da Intermittenza",
      payload: {
        causality: buildSpellCausality({
          eventType: "active-resolution",
          spellId: BLINK_ID,
          spellName: payload.spellName,
          instanceId: payload.instanceId,
          casterId: payload.casterId,
          casterName: payload.casterName,
          action: payload.action,
          targets: [casterItem],
          targetIds: [payload.casterId],
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  const changedIds = mutation.changedIds || [];
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory(changedIds, mutation);
}

function teleportPoint(value) {
  const x = Number(value?.x);
  const y = Number(value?.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

// CAP-TELEPORT: the teleport of a spell already active (Far Step's next turns, Arcane Gate's traversal). A move only,
// in one History entry: Undo puts the token back, and the speed check does not count it as walked. With
// teleport.animated the token vanishes in the spell's mist like the cast (the visual starts before the commit, on the
// clock of the token's timers); otherwise it moves at once, like Blink's return.
async function executeTeleportResolution({
  payload = null,
  placement = null,
  targetIds = [],
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  const subject = spellTeleportActionSubject(payload?.action);
  const casterId = String(payload?.casterId || "").trim();
  const subjectId = subject === "caster" ? casterId : String(targetIds?.[0] || "").trim();
  const [item] = subjectId ? await OBR.scene.items.getItems([subjectId]) : [];
  const position = teleportPoint(placement?.position || placement);
  if (!item || !position) throw new Error("teleport-resolution-invalid");
  const spellName = String(payload?.spellName || "Incantesimo").trim();
  const label = subject === "caster"
    ? `${spellName} · teletrasporto`
    : `${spellName} · ${String(item.name || "creatura").trim()} attraversa`;
  const animated = payload?.action?.teleport?.animated === true;
  const operationId = String(commandId || "").trim() || createSpellInstanceId();
  const jump = animated && directionFor(payload.spellId)?.teleport;
  const showStep = result => {
    return emitMatchedSpellVisual({
      ...(jump ? { facts: { moved: true }, persistent: false, ...stepStart(result,subjectId,jump) } : {}),
      spellId: payload.spellId,
      casterId: subjectId,
      targetIds: [subjectId],
      eventId: operationId,
      lifecycleId: operationId,
      preview: {
        destination: position,
        origin: teleportPoint(item.position) || position,
        start: position,
        end: position,
        type: "circle",
      },
      sceneEpoch: Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch(),
    }).catch((error) => {
      console.warn("[spell] teleport visual:", error?.message || error);
    });
  }
  if (animated && !jump) void showStep();
  const mutation = await runEffectsMutation([], {
    kind: "spell",
    label,
    targetIds: [subjectId],
    sideEffects: [{
      type: "token:teleport",
      spellId: payload.spellId,
      targetId: subjectId,
      position,
      ...(jump ? { pace: stepPace(jump, hostClock()) } : {}),
      ...(animated ? { operationId } : { skipAnimation: true }),
    }],
    history: {
      kind: "spell",
      label,
      payload: {
        causality: buildSpellCausality({
          eventType: "active-resolution",
          spellId: payload.spellId,
          spellName: payload.spellName,
          instanceId: payload.instanceId,
          casterId,
          casterName: payload.casterName,
          action: payload.action,
          targets: [item],
          targetIds: [subjectId],
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  const changedIds = mutation.changedIds || [];
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  // The action popup closes immediately on return. Wait for the broadcast,
  // not for playback. The existing concentration owns the only trace.
  if (jump && committedStep(mutation, subjectId)) await showStep(mutation);
  if (payload?.action?.id === "arcane-gate-traverse") {
    await showGateAction(OBR, emitMatchedSpellVisual, payload, mutation, [subjectId], operationId,
      Number.isInteger(sceneEpoch) ? sceneEpoch : currentSceneEpoch(),
      () => typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))
      .catch(error => console.warn("[spell] transito", error));
  }
  return attachSpellExecutionHistory(changedIds, mutation);
}

// CAP-STRUCTURE: a panel or pillar damaged, or brought down by hand (Wall of Stone's collapse). Its hit points live in
// the caster's pill, never in a creature's HP; at 0 the segment leaves the map with its residue (the frigid air of an
// ice panel), in the same History entry, which Undo puts back.
async function executeStructureSegmentResolution({
  payload = null,
  segmentIndex = 0,
  damageRoll = 0,
  damageType = "",
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  const rule = getSpellStructureRule(payload?.spellId);
  const operation = String(payload?.action?.structure?.operation || "damage").trim();
  const allItems = await OBR.scene.items.getItems();
  const caster = allItems.find((item) => item?.id === payload?.casterId);
  const casterSpells = caster?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`];
  const parent = (Array.isArray(casterSpells) ? casterSpells : []).find((entry) => (
    String(entry?.instanceId || "").trim() === String(payload?.instanceId || "").trim()
  ));
  if (!rule || !caster || !parent) throw new Error("structure-parent-missing");
  const plan = planSpellStructureSegmentChange({
    rule,
    state: parent.castContext?.structure,
    index: segmentIndex,
    amount: Number(damageRoll) || 0,
    type: damageType,
    operation,
  });
  if (!plan.valid) throw new Error(`structure-segment-invalid: ${plan.errors.join(", ")}`);
  const castContext = { ...(parent.castContext || {}), structure: plan.state };
  const turns = Math.max(0, Math.floor(Number(parent.turns) || 0));
  const operations = [{
    type: "spell:upsert",
    targetIds: [payload.casterId],
    name: String(parent.name || payload.spellName || rule.spellId).trim(),
    source: payload.casterId,
    casterName: String(parent.casterName || payload.casterName || "").trim(),
    spellId: rule.spellId,
    instanceId: payload.instanceId,
    turns,
    ...(turns === 0 ? { allowZeroTurns: true } : {}),
    conc: parent.conc === true,
    appliedAt: parent.appliedAt,
    castContext,
    summaryParts: spellStructureSummaryParts(rule, plan.state),
    expectedInstanceId: payload.instanceId,
    expectedCastContext: parent.castContext || {},
  }];
  // The segment on the map, a child of the wall's invisible root, and the bar under it: gone at 0, its residue in its
  // place; still standing, a new fill for its bar.
  const segmentChildren = (childKind) => allItems.filter((item) => {
    const metadata = item?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    return metadata?.role === "subzone"
      && String(metadata.parentInstanceId || "") === String(payload.instanceId || "")
      && String(metadata.childKind || "") === childKind
      && Number(metadata.childIndex) === plan.segment.index;
  });
  const [segmentItem] = segmentChildren(rule.segmentKind);
  const barTracks = segmentChildren(SPELL_STRUCTURE_BAR_KIND);
  const barFills = segmentChildren(SPELL_STRUCTURE_BAR_FILL_KIND);
  const sideEffects = [];
  if (plan.destroyed && segmentItem) {
    const metadata = segmentItem.metadata[SPELL_STATIC_ZONE_META_KEY];
    // A wall's frigid air on the panel itself, a pillar's rubble 3 m around it.
    const residuePreview = rule.residueRuleId ? spellStructureResiduePreview(rule, metadata.geometry) : null;
    const residue = residuePreview
      ? buildStaticSpellChildZoneItem({
        ruleId: rule.residueRuleId,
        instanceId: payload.instanceId,
        casterId: payload.casterId,
        parentId: metadata.parentZoneId,
        spellName: payload.spellName,
        preview: residuePreview,
        childKind: rule.residueKind,
        childIndex: plan.segment.index,
        activationId: `${payload.instanceId}:residue:${plan.segment.index}`,
        sceneEpoch: Number(payload.sceneEpoch) || 0,
      })
      : null;
    sideEffects.push({
      type: "static-zone:child-zones",
      parentZoneId: metadata.parentZoneId,
      parentInstanceId: payload.instanceId,
      casterId: payload.casterId,
      removeChildItemIds: [segmentItem.id, ...barTracks.map((item) => item.id), ...barFills.map((item) => item.id)],
      items: residue ? [residue] : [],
    });
  } else if (segmentItem && plan.after !== plan.before) {
    // The track stays; a segment from before the bars gets its whole bar.
    const metadata = segmentItem.metadata[SPELL_STATIC_ZONE_META_KEY];
    const bars = buildStaticSpellStructureBarItems({
      instanceId: payload.instanceId,
      casterId: payload.casterId,
      parentId: metadata.parentZoneId,
      spellName: payload.spellName,
      segmentItem,
      hp: plan.after,
      hpMax: plan.segment.hpMax,
      sceneEpoch: Number(payload.sceneEpoch) || 0,
      parts: barTracks.length ? [SPELL_STRUCTURE_BAR_FILL_KIND] : [SPELL_STRUCTURE_BAR_KIND, SPELL_STRUCTURE_BAR_FILL_KIND],
    });
    if (bars.length || barFills.length) {
      sideEffects.push({
        type: "static-zone:child-zones",
        parentZoneId: metadata.parentZoneId,
        parentInstanceId: payload.instanceId,
        casterId: payload.casterId,
        removeChildItemIds: barFills.map((item) => item.id),
        items: bars,
      });
    }
  }
  const label = spellStructureChangeLabel(rule, payload.spellName || parent.name, plan, operation);
  const structureMutation = await runEffectsMutation(operations, {
    kind: "spell",
    label,
    targetIds: [payload.casterId],
    ...(sideEffects.length ? { sideEffects } : {}),
    history: {
      kind: "spell",
      label,
      payload: {
        causality: buildSpellCausality({
          eventType: "active-resolution",
          spellId: rule.spellId,
          spellName: payload.spellName,
          instanceId: payload.instanceId,
          casterId: payload.casterId,
          casterName: payload.casterName,
          action: payload.action,
          targets: [],
          targetIds: [],
        }),
        structure: {
          index: plan.segment.index,
          before: plan.before,
          after: plan.after,
          dealt: plan.dealt,
          ...(plan.defense ? { defense: plan.defense } : {}),
          ...(String(damageType || "").trim() ? { damageType: String(damageType).trim() } : {}),
          destroyed: plan.destroyed,
        },
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(structureMutation);
  const changedIds = structureMutation.changedIds || [];
  if (rule.spellId === "wall-of-stone" && plan.destroyed && segmentItem && !structureMutation.duplicate
    && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    // Break only the committed segment. The other panels keep their own poses.
    const preview = segmentItem.metadata[SPELL_STATIC_ZONE_META_KEY].geometry;
    await emitMatchedSpellVisual({ spellId: rule.spellId, casterId: payload.casterId, targetIds: [],
      eventId: (commandId || structureMutation.commandId || payload.instanceId) + ":gap:" + plan.segment.index,
      facts: { cue:"gap" }, preview, persistent:false, sceneEpoch:currentSceneEpoch(),
    }).catch(error => console.warn("[spell] breccia di pietra",error));
  }
  if (rule.spellId === "wall-of-ice" && plan.destroyed && segmentItem && !structureMutation.duplicate
    && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    // The panel breaks, and its sheet of frigid air stays as long as the wall.
    const { start, end } = segmentItem.metadata[SPELL_STATIC_ZONE_META_KEY].geometry || {};
    const panel = { id: segmentItem.id, index: plan.segment.index, start, end };
    const veil = sideEffects.flatMap((effect) => effect.items || []).find((item) => item.id);
    const shared = { spellId: rule.spellId, casterId: payload.casterId, targetIds: [], lifecycleId: payload.instanceId, sceneEpoch: currentSceneEpoch() };
    // Awaited: the action's own window closes as soon as this returns.
    await Promise.all([emitMatchedSpellVisual({ ...shared, zoneId: segmentItem.metadata[SPELL_STATIC_ZONE_META_KEY].parentZoneId,
      eventId: `${payload.instanceId}:breach:${plan.segment.index}`,
      facts: { cue: "breach", panels: [panel], veils: veil ? [{ ...panel, id: veil.id }] : [] },
    }), emitMatchedSpellVisualEnd({ ...shared, targetIds: [segmentItem.id], partial: true, eventId: `${payload.instanceId}:panel:${plan.segment.index}` })])
      .catch((error) => console.warn("[spell] ice panel", error));
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, { ...structureMutation, stale: true, postCommitPending: true });
  }
  return attachSpellExecutionHistory(changedIds, { ...structureMutation, structure: { ...plan, label } });
}

async function executeTelekinesisContestResolution({
  payload = null,
  targetIds = [],
  outcomes = {},
  commitInput = null,
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  const ids = normalizeActiveResolutionTargetIds(targetIds);
  const targetId = ids[0];
  const instanceId = String(payload?.instanceId || "").trim();
  const casterId = String(payload?.casterId || "").trim();
  if (!instanceId || !casterId || !targetId) {
    throw new Error("telekinesis-context-required");
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-telekinesis-resolution");
  }
  const snapshotState = telekinesisStateFromCastContext(payload?.castContext);
  const itemIds = uniqueIds([
    casterId,
    targetId,
    payload?.linkedTargetId,
    snapshotState.targetId,
  ]);
  const items = await OBR.scene.items.getItems(itemIds);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-telekinesis-resolution");
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const parent = telekinesisParentFromItems(items, payload);
  const target = byId.get(targetId);
  const liveState = telekinesisStateFromCastContext(parent?.castContext);
  if (!parent || !target) throw new Error("telekinesis-parent-or-target-missing");
  const outcome = String(outcomes?.[targetId] || "").trim();
  const action = activeResolutionAction(payload);
  const nextCastContext = telekinesisCastContext({
    castContext: parent.castContext,
    casterId,
    targetId,
    outcome,
    turnKey: payload.turnKey,
    activationId: payload.activationId || telekinesisActivationId(
      instanceId,
      payload.actionId,
      payload.turnKey,
    ),
    actionId: payload.actionId,
  });
  const name = String(parent.name || payload.spellName || "Telecinesi").trim();
  const casterName = String(parent.casterName || payload.casterName || "").trim();
  const appliedAt = parent.appliedAt && typeof parent.appliedAt === "object"
    ? cloneValue(parent.appliedAt)
    : null;
  const previousTarget = byId.get(liveState.targetId || snapshotState.targetId);
  const currentTargetSpell = (Array.isArray(
    previousTarget?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`],
  ) ? previousTarget.metadata[`${ID}/meta`][`${ID}/spells`] : []).find((spell) => (
    String(spell?.instanceId || "").trim() === instanceId
    && String(spell?.spellId || "").trim() === TELEKINESIS_SPELL_ID
  ));
  if (!currentTargetSpell) {
    throw new Error("telekinesis-current-target-instance-missing");
  }
  const turns = Math.max(
    1,
    Math.floor(Number(currentTargetSpell.turns) || Number(parent.turns) || 1),
  );
  const conditionAppliedAt = {
    ...(appliedAt || {}),
    actorId: casterId,
    phase: "turn",
    turnKey: String(payload?.turnKey || "").trim(),
  };
  const upsert = {
    type: "spell:upsert",
    targetIds: [targetId],
    name,
    turns,
    conc: true,
    source: casterId,
    ...(casterName ? { casterName } : {}),
    instanceId,
    spellId: TELEKINESIS_SPELL_ID,
    ...(appliedAt ? { appliedAt } : {}),
    castContext: nextCastContext,
    summaryParts: telekinesisSummaryParts(nextCastContext),
  };
  if (currentTargetSpell && liveState.targetId === targetId) {
    upsert.expectedInstanceId = instanceId;
    upsert.expectedCastContext = cloneValue(currentTargetSpell.castContext || {});
  }
  const operations = [
    upsert,
    {
      type: "concentration:register",
      casterId,
      targetIds: [targetId],
      name,
      instanceId,
      spellId: TELEKINESIS_SPELL_ID,
      ...(appliedAt ? { appliedAt } : {}),
      castContext: nextCastContext,
    },
  ];
  if (outcome === "passed") {
    operations.push({
      type: "condition:add",
      targetIds: [targetId],
      conditionName: "Trattenuto",
      options: telekinesisRestrainedConditionOptions({
        casterId,
        casterName,
        instanceId,
        appliedAt: conditionAppliedAt,
      }),
    });
    operations.push({
      type: "condition:automate",
      subjectIds: [targetId],
    });
  }
  if (liveState.targetId && liveState.targetId !== targetId) {
    operations.push({
      type: "concentration:break-targets",
      casterIds: [casterId],
      reference: instanceId,
      targetIds: [liveState.targetId],
    });
  }
  const label = `Attivazione: ${name} · ${String(
    action?.buttonLabel || action?.label || "Contesa",
  ).trim()}`;
  const validationSideEffect = commitInput && typeof commitInput === "object"
    ? { ...commitInput, payload: { ...payload, outcomes } }
    : {
      payload: { ...payload, outcomes },
      targetIds: ids,
      outcomes,
    };
  const telekinesisMutation = await runEffectsMutation(operations, {
    metadataPatches:pushPatches({spellId:"telekinesis",actionId:"contest",items,eventId:commandId ||
      payload.activationId || telekinesisActivationId(instanceId,payload.actionId,payload.turnKey),
      failedIds:outcome==="passed"?[targetId]:[]}),
    kind: "spell-active-resolution",
    label,
    targetIds: uniqueIds([casterId, liveState.targetId, targetId]),
    sideEffects: [{
      type: "spell-active-resolution:validate",
      ...validationSideEffect,
    }],
    history: {
      kind: "spell-active-resolution",
      label,
      payload: {
        type: payload.type,
        spellId: payload.spellId,
        instanceId,
        casterId,
        actionId: payload.actionId,
        turnKey: payload.turnKey,
        activationId: payload.activationId,
        targetIds: [targetId],
        outcomes: { [targetId]: outcome },
        telekinesis: {
          operation: action?.telekinesisOperation,
          previousTargetId: liveState.targetId,
          targetId,
          outcome,
          mode: "creature",
        },
        causality: buildSpellCausality({
          eventType: "resolution",
          spellId: payload.spellId,
          spellName: name,
          instanceId,
          slotLevel: payload.slotLevel,
          phase: nextCastContext?.phase || payload.castContext?.phase,
          casterId,
          casterName,
          targets: [target],
          targetIds: [targetId],
          outcomes: { [targetId]: outcome },
          actionId: payload.actionId,
          action: {
            ...action,
            telekinesisOutcome: outcome,
            activationId: payload.activationId,
            turnKey: payload.turnKey,
          },
          concentrationAction: "extend",
          concentrationInstanceId: instanceId,
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(telekinesisMutation);
  const changedIds = telekinesisMutation.changedIds || [];
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(changedIds, {
      ...telekinesisMutation,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory(changedIds, telekinesisMutation);
}

export async function executeSpellActiveResolution({
  windBearing,
  gustPushes,
  empoweredChoice = "",
  seekingChoice = null,
  askFoe = null,
  askOrderWrath = null,
  payload = null,
  placement = null,
  targetIds = [],
  outcomes = {},
  layerOutcomes = {},
  layerDamage = {},
  layerId = "",
  traversalId = "",
  damageRoll = 0,
  attackOutcome = "",
  saveAbility = "",
  attacks = [],
  // Lightning Arrow's own hit: { targetId, attackOutcome, damageRoll }, on the creature its burst is anchored to.
  directHit = null,
  sharedHp = {},
  shorteningFrom = "",
  naturalStormBonus = false,
  // The damage defenses the GM ignores in this action: { targetId: [type] }.
  ignoredDefenses = {},
  // CAP-STRUCTURE: the panel or pillar chosen on the map, and the type of the damage it takes.
  segmentIndex = 0,
  damageType = "",
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-active-resolution");
  }
  const normalizedPayload = {
    ...(payload && typeof payload === "object" ? payload : {}),
    ...(outcomes && typeof outcomes === "object" ? { outcomes } : {}),
  };
  // Lot F7-2 of docs/STUDIO_TALENTI.md: the resistances the caster's spell ignores, read from its card when a damage needs them.
  let activeDefenses;
  const casterDefenseOptions = async () => {
    if (!activeDefenses) {
      const [source]=await OBR.scene.items.getItems([payload?.casterId]).catch(() => []);
      activeDefenses={source,bypass:featResistanceBypassForItem(source,`${ID}/meta`,{spell:true})};
    }
    return activeDefenses;
  };
  const payloadValidation = validateSpellActiveResolutionPayload(payload);
  if (!payloadValidation.valid) {
    throw new Error("Invalid active spell resolution: " + payloadValidation.errors.join(", "));
  }
  const attackEntries = (Array.isArray(attacks) ? attacks : [])
    .map((entry) => ({
      targetId: String(entry?.targetId || entry?.id || "").trim(),
      attackOutcome: String(entry?.attackOutcome || entry?.outcome || "").trim(),
      damageRoll: entry?.damageRoll ?? entry?.damage ?? 0,
    }))
    .filter((entry) => entry.targetId);
  const directHitEntry = payload?.action?.directHit && directHit && typeof directHit === "object"
    ? {
      targetId: String(directHit.targetId || "").trim(),
      attackOutcome: String(directHit.attackOutcome || "").trim(),
      damageRoll: directHit.damageRoll ?? "",
    }
    : null;
  const ids = normalizeActiveResolutionTargetIds([
    ...targetIds,
    ...attackEntries.map((entry) => entry.targetId),
  ]);
  const prismaticWallResolution = isPrismaticWallActiveResolutionKind(payload?.action);
  const blinkReturnResolution = payload?.action?.resolutionKind === "blink-return";
  const teleportResolution = payload?.action?.resolutionKind === "teleport";
  const structureResolution = payload?.action?.resolutionKind === "structure-segment";
  if (!ids.length
    && payload?.action?.resolutionKind !== "child-zone"
    && payload?.action?.allowEmptyTargets !== true
    && payload?.action?.resolutionKind !== "prismatic-wall-layers"
    && !blinkReturnResolution
    && !teleportResolution
    && !structureResolution) {
    throw new Error("active-resolution-targets-required");
  }
  const commitInput = {
    payload: normalizedPayload,
    placement,
    targetIds: ids,
    outcomes,
    layerOutcomes,
    layerDamage,
    layerId,
    traversalId,
    damageRoll,
    attackOutcome,
    saveAbility,
    attacks: attackEntries,
    shorteningFrom,
    ...(directHitEntry ? { directHit: directHitEntry } : {}),
    ...(structureResolution ? { segmentIndex, damageType } : {}),
  };
  const preflight = await validateSpellActiveResolutionCommit(commitInput);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-active-resolution");
  }
  if (!preflight.valid) {
    throw new Error("Invalid active spell resolution: " + preflight.errors.join(", "));
  }

  if (payload?.action?.resolutionKind === TELEKINESIS_CONTEST_RESOLUTION_KIND) {
    return executeTelekinesisContestResolution({
      payload: normalizedPayload,
      targetIds: ids,
      outcomes,
      commitInput,
      sceneEpoch,
      sceneIdentity,
      commandId,
      isCurrent,
    });
  }

  if (blinkReturnResolution) {
    return executeBlinkReturnResolution({
      payload,
      placement,
      sceneEpoch,
      sceneIdentity,
      commandId,
      isCurrent,
    });
  }

  if (teleportResolution) {
    return executeTeleportResolution({
      payload,
      placement,
      targetIds: ids,
      sceneEpoch,
      sceneIdentity,
      commandId,
      isCurrent,
    });
  }

  if (structureResolution) {
    return executeStructureSegmentResolution({
      payload,
      segmentIndex,
      damageRoll,
      damageType,
      sceneEpoch,
      sceneIdentity,
      commandId,
      isCurrent,
    });
  }

  const itemIds = prismaticWallResolution
    ? normalizeActiveResolutionTargetIds([payload.casterId, ...ids])
    : directHitEntry
      ? normalizeActiveResolutionTargetIds([...ids, directHitEntry.targetId])
      : ids;
  const sharedHpSceneItems = await OBR.scene.items.getItems();
  const items = sharedHpSceneItems.filter(item => itemIds.includes(item.id));
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-active-resolution");
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const metadataPatches = [];
  const sharedHpIntents = [];
  const operations = [];
  const unconsciousIds = [];
  const unconsciousRemovals = [];
  const resolutionDamageByTarget = new Map();
  const wards = new Map();
  const resolutionHealingByTarget = new Map();
  const action = activeResolutionAction(payload);
  let rollPayment=null;
  if (empoweredChoice || seekingChoice) {
    const caster=sharedHpSceneItems.find(item=>item.id===payload.casterId);
    const turn=(await OBR.scene.getMetadata())[STATE_KEY] || {};
    const rows=attackEntries.length ? attackEntries : [{targetId:ids[0],attackOutcome}];
    const spend=(choice,option,field)=>{
      if (!activeRollOffers(caster,turn,payload,option).some(o=>o.value===choice))
        throw new Error((option===EMPOWERED?"Incantesimo Potenziato":"Incantesimo Mirato")+" non più disponibile per questo lancio.");
      rollPayment=addRollMetamagic(rollPayment,caster,{id:payload.spellId},turn,{slotLevel:payload.slotLevel},
        choice,commandId,option);
      operations.push({type:"spell:use-roll-metamagic",casterId:caster.id,instanceId:payload.instanceId,
        spellId:payload.spellId,field});
    };
    if (seekingChoice) {
      const row=rows[seekingChoice.index];
      if (payload.action.resolutionKind!=="single-attack" || !row?.targetId ||
          row.targetId!==seekingChoice.targetId || !["hit","miss","critical"].includes(row.attackOutcome))
        throw new Error("Verifica il bersaglio di Incantesimo Mirato.");
      spend(seekingChoice.value,SEEKING,"seekingSpell");
    }
    if (empoweredChoice) {
      const selected=Object.fromEntries(ids.map(id=>[id,outcomes[id]]));
      if (!activeDamageRoll(payload,selected,rows,directHitEntry)) throw new Error("Manca il danno per Incantesimo Potenziato.");
      spend(empoweredChoice,EMPOWERED,"empoweredSpell");
    }
    operations.push(rollPayment.pointCost);
    if (rollPayment.rollCost) operations.push(rollPayment.rollCost);
  }
  let foe=null,foeTurnPatch=null;
  let staticZoneShortening = null;
  let lightOrigin = null;
  if (!prismaticWallResolution && action?.shortenStaticZone && payload?.zoneItemId) {
    const [[zoneItem], scale] = await Promise.all([
      OBR.scene.items.getItems([payload.zoneItemId]),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1.5, unit: "m" } })),
    ]);
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-active-resolution");
    }
    const zoneMetadata = zoneItem?.metadata?.[SPELL_STATIC_ZONE_META_KEY];
    if (
      !zoneItem
      || zoneMetadata?.role !== "root"
      || String(zoneMetadata.instanceId || "") !== String(payload.instanceId || "")
      || String(zoneMetadata.casterId || "") !== String(payload.casterId || "")
    ) {
      throw new Error("active-resolution-zone-shortening-context-invalid");
    }
    const configuredFrom = String(action.shortenStaticZone.from || "end").trim();
    const requestedFrom = String(shorteningFrom || "").trim();
    const shorteningSide = action.shortenStaticZone.chooseFrom === true
      && ["start", "end"].includes(requestedFrom)
      ? requestedFrom
      : configuredFrom;
    const shortening = planWallOfLightShortening({
      zoneItem,
      scale: scale?.parsed || scale,
      meters: action.shortenStaticZone.meters,
      from: shorteningSide,
    });
    if (!shortening.valid) {
      throw new Error(
        `active-resolution-zone-shortening-invalid: ${(shortening.errors || []).join(", ")}`,
      );
    }
    staticZoneShortening = {
      ...shortening,
      ruleId: String(zoneMetadata.ruleId || ""),
    };
    lightOrigin = revWallsLine(zoneItem,shorteningSide);
    if (shortening.endsSpell && action.shortenStaticZone.endSpellAtZero === true) {
      operations.push(
        {
          type: "concentration:break",
          casterIds: [payload.casterId],
          reference: payload.instanceId,
        },
        {
          type: "spell:remove-instance",
          targetIds: [payload.casterId],
          instanceId: payload.instanceId,
        },
      );
    }
  }
  if (!prismaticWallResolution && action?.resource) {
    const [casterItem] = await OBR.scene.items.getItems([payload.casterId]);
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-active-resolution");
    }
    const casterMeta = casterItem?.metadata?.[`${ID}/meta`] || {};
    const casterSpells = Array.isArray(casterMeta[`${ID}/spells`]) ? casterMeta[`${ID}/spells`] : [];
    const spellEntry = casterSpells.find((entry) => (
      String(entry?.instanceId || "").trim() === String(payload.instanceId || "").trim()
    ));
    const resourcePlan = buildSpellActiveResolutionResourceOperations({
      action,
      payload,
      spellEntry,
    });
    if (!resourcePlan.valid) {
      throw new Error(`Invalid active spell resource: ${(resourcePlan.errors || []).join(", ")}`);
    }
    operations.push(...resourcePlan.operations);
    if (casterItem) byId.set(payload.casterId, casterItem);
  }
  if (!prismaticWallResolution && action?.concentrationAction === "dismiss") {
    operations.push(
      {
        type: "concentration:break",
        casterIds: [payload.casterId],
        reference: payload.instanceId,
      },
      {
        type: "spell:remove-instance",
        targetIds: [payload.casterId],
        instanceId: payload.instanceId,
      },
    );
  }
  const linkedEffectOutcome = activeResolutionOutcome(
    normalizedPayload,
    ids[0],
    attackOutcome,
  );
  const replaceLinkedEffect = !prismaticWallResolution
    && action?.replaceLinkedEffectId
    && (action.replaceLinkedEffectOnSuccess !== true || linkedEffectOutcome === "passed");
  if (replaceLinkedEffect) {
    const linkedItems = await OBR.scene.items.getItems();
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-active-resolution");
    }
    const removals = buildSpellActiveResolutionLinkedEffectRemovals({
      action,
      payload,
      items: linkedItems,
      targetIds: ids,
    });
    if (removals.length) {
      operations.push({ type: "condition:remove-instances", removals });
    }
  }
  const sideEffects = [{
    type: "spell-active-resolution:validate",
    ...commitInput,
    naturalStormBonus: naturalStormBonus === true,
  }];
  if (staticZoneShortening?.endsSpell) {
    sideEffects.push({
      type: "static-zone:remove-ended",
      selectors: [{
        instanceId: payload.instanceId,
        casterId: payload.casterId,
      }],
    });
  } else if (staticZoneShortening?.preview) {
    sideEffects.push({
      type: "static-zone:reorient",
      zoneItemId: payload.zoneItemId,
      instanceId: payload.instanceId,
      ruleId: staticZoneShortening.ruleId,
      casterId: payload.casterId,
      preview: staticZoneShortening.preview,
    });
  }
  if (!prismaticWallResolution && action?.moveRootToTarget === true && ids.length === 1 && payload?.zoneItemId) {
    const target = byId.get(ids[0]);
    const targetPosition = target?.position;
    if (targetPosition && Number.isFinite(Number(targetPosition.x)) && Number.isFinite(Number(targetPosition.y))) {
      sideEffects.push({
        type: "token:teleport",
        targetId: payload.zoneItemId,
        position: { x: Number(targetPosition.x), y: Number(targetPosition.y) },
        skipAnimation: true,
      });
    }
  }
  if (action?.childZone?.ruleChoice) {
    sideEffects.push({
      type: "static-zone:set-rule-choice",
      selector: { instanceId: payload.instanceId },
      ruleChoice: action.childZone.ruleChoice,
      requireMatch: true,
    });
  }
  let prismaticWallHistory = null;
  if (prismaticWallResolution) {
    const casterItem = byId.get(payload.casterId);
    const parent = prismaticWallSpellEntry(casterItem, payload);
    if (!parent) throw new Error("prismatic-wall-parent-missing");
    const liveState = prismaticWallStateFromCastContext(parent.castContext);
    const snapshotState = prismaticWallStateFromCastContext(payload.castContext);
    if (
      liveState.shape !== snapshotState.shape
      || JSON.stringify(liveState.remainingLayers) !== JSON.stringify(snapshotState.remainingLayers)
      || JSON.stringify(liveState.exemptCreatureIds) !== JSON.stringify(snapshotState.exemptCreatureIds)
    ) {
      throw new Error("prismatic-wall-state-stale");
    }
    const sourceName = String(parent.casterName || payload.casterName || "").trim();
    const isLayerManagement = action?.resolutionKind === "prismatic-wall-layers";
    let traversalExempt = false;
    let nextCastContext = null;
    if (isLayerManagement) {
      const plan = prismaticWallLayerManagementPlan({
        remainingLayers: liveState.remainingLayers,
        layerId,
      });
      if (!plan.valid) {
        throw new Error(`prismatic-wall-layer-invalid: ${(plan.errors || []).join(", ")}`);
      }
      nextCastContext = {
        ...(parent.castContext && typeof parent.castContext === "object"
          ? cloneValue(parent.castContext)
          : {}),
        prismaticWall: {
          ...liveState,
          remainingLayers: plan.remainingLayers,
        },
      };
      prismaticWallHistory = {
        command: "layer-management",
        layerId: String(layerId || "").trim(),
        layerLabel: plan.layer?.label || String(layerId || "").trim(),
        remainingLayersBefore: liveState.remainingLayers,
        remainingLayersAfter: plan.remainingLayers,
      };
    } else {
      const targetId = ids[0];
      const exempt = liveState.exemptCreatureIds.includes(targetId);
      traversalExempt = exempt;
      const plan = prismaticWallTraversalPlan({
        targetId,
        remainingLayers: liveState.remainingLayers,
        outcomes: layerOutcomes,
        damageTotals: layerDamage,
        parentEffectId: payload.instanceId,
        sourceId: payload.casterId,
        sourceName,
        exempt,
      });
      if (!plan.valid) {
        throw new Error(`prismatic-wall-traversal-invalid: ${(plan.errors || []).map((error) => error.code || error).join(", ")}`);
      }
      const target = byId.get(targetId);
      const targetPlan = plan.targetPlans?.[0] || null;
      // Each layer with its own type and save, after the creature's defense. A copy: the plan is frozen, and the commit's
      // validation reads it as it is.
      const wallDefenses = await casterDefenseOptions();
      const ward=wardState(target);
      const {contributions:damageContributions,absorbed}=spellSeriesAfterDefense(targetPlan?.damageContributions || [],
        magicalDamageDefensesForItem(target,`${ID}/meta`,wallDefenses),ignoredDefenses?.[targetId],ward?.current);
      if (absorbed) operations.push(wardAdjustment(target,ward,ward.current-absorbed,"absorb"));
      const currentHpById = new Map();
      for (const contribution of damageContributions) {
        const item = byId.get(contribution.targetId);
        const meta = item?.metadata?.[`${ID}/meta`] || {};
        const amount = Math.max(0, Math.floor(Number(contribution.amount) || 0));
        sharedHpIntents.push({ targetId: contribution.targetId, mode: "damage", amount,
          eventId: `prismatic-layer:${sharedHpIntents.length}` });
        if (amount <= 0) continue;
        if (
          !item
          || !Object.prototype.hasOwnProperty.call(meta, "hp")
          || !Object.prototype.hasOwnProperty.call(meta, "hpMax")
        ) {
          throw new Error("active-resolution-hp-required");
        }
        const current = currentHpById.get(contribution.targetId) || { hp: meta.hp, tempHp: meta.tempHp };
        const hpChange = calculateQuickHPChange({
          mode: QUICK_HP_MODES.DAMAGE,
          value: amount,
          factor: QUICK_HP_FACTORS.FULL,
          hp: current.hp,
          hpMax: meta.hpMax,
          tempHp: current.tempHp,
          deathSaveDamage: takesDeathSaveDamage(meta),
        });
        currentHpById.set(contribution.targetId, { hp: hpChange.afterHP, tempHp: hpChange.afterTempHp });
        const existingPatch = metadataPatches.find((patch) => patch.id === contribution.targetId);
        if (hpChange.changed) {
          if (existingPatch) {
            existingPatch.fields.hp.value = hpChange.afterHP;
            existingPatch.fields.hpMax.value = hpChange.hpMax;
            setTempHpPatchFields(existingPatch, meta, hpChange);
          } else {
            metadataPatches.push({
              id: contribution.targetId,
              fields: {
                hp: {
                  expected: metadataSnapshot(meta, "hp"),
                  value: hpChange.afterHP,
                },
                hpMax: {
                  expected: metadataSnapshot(meta, "hpMax"),
                  value: hpChange.hpMax,
                },
                ...tempHpPatchFields(meta, hpChange),
              },
            });
          }
        }
      }
      if (targetPlan) {
        const totalDamage = damageContributions
          .reduce((sum, contribution) => sum + Math.max(0, Number(contribution.amount) || 0), 0);
        resolutionDamageByTarget.set(targetId, {
          outcome: targetPlan.layers.map((entry) => `${entry.layerId}:${entry.outcome}`).join(","),
          damage: { amount: totalDamage, factor: 1 },
          prismaticContributions: cloneValue(damageContributions),
          defenses: spellDamagePartsDefenses(damageContributions),
        });
      }
      const conditionOperations = [];
      for (const application of targetPlan?.conditionApplications || []) {
        const effectId = application.options?.effectId;
        if (hasActiveEffect(target, effectId)) continue;
        conditionOperations.push({
          type: "condition:add",
          targetIds: application.targetIds,
          conditionName: application.conditionName,
          options: cloneValue(application.options),
        });
      }
      if (conditionOperations.length) {
        operations.push(...conditionOperations);
        operations.push({
          type: "condition:automate",
          subjectIds: [targetId],
        });
      }
      for (const patch of metadataPatches) {
        const item = byId.get(patch.id);
        const meta = item?.metadata?.[`${ID}/meta`] || {};
        const zeroAction = resolveSharedHpGroup(sharedHpSceneItems, patch.id).memberIds?.length > 1
          ? { add: false, removeInstanceIds: [] }
          : resolveZeroHPUnconsciousAction(
          { ...meta, hp: patch.fields.hp.value, hpMax: patch.fields.hpMax.value },
          getConditionInstances(meta.conditions || {}),
        );
        if (zeroAction.add) unconsciousIds.push(patch.id);
        unconsciousRemovals.push(...zeroAction.removeInstanceIds.map((removedInstanceId) => ({
          itemId: patch.id,
          instanceId: removedInstanceId,
        })));
        if (patch.fields.hp.value < patch.fields.hp.expected.value) {
          for (const removedInstanceId of resolveDamageEndsConditionRemovals(
            getConditionInstances(meta.conditions || {}),
          )) {
            unconsciousRemovals.push({ itemId: patch.id, instanceId: removedInstanceId });
          }
        }
      }
      nextCastContext = prismaticWallTraversalMarker(parent.castContext, traversalId);
      prismaticWallHistory = {
        command: "traversal",
        traversalId: String(traversalId || "").trim(),
        targetId,
        exempt,
        layers: cloneValue((targetPlan?.layers || []).map((entry) => (entry.damage
          ? { ...entry, damage: damageContributions.find((part) => part.layerId === entry.layerId) || entry.damage }
          : entry))),
        damageContributions: cloneValue(damageContributions),
        ...(absorbed ? {wardAbsorbed:absorbed} : {}),
      };
    }
    if (isLayerManagement || !traversalExempt) {
      operations.push(prismaticWallSpellUpsertOperation({
        parent,
        payload,
        castContext: nextCastContext,
      }));
    }
  } else if (action?.resolutionKind === "child-zone") {
    const childZone = action.childZone || {};
    const [parentZone] = payload.zoneItemId
      ? await OBR.scene.items.getItems([payload.zoneItemId])
      : [];
    const parentArea = translatedZoneArea(parentZone);
    const activationId = String(
      placement?.activationId
      || `${payload.instanceId}:${payload.actionId}:${Date.now()}`,
    ).trim();
    const childItems = childPlacementEntries(placement).map((preview, index) =>
      buildStaticSpellChildZoneItem({
        ruleId: childZone.placementRuleId || action.placementRuleId,
        instanceId: payload.instanceId,
        casterId: payload.casterId,
        parentId: payload.zoneItemId,
        parentArea,
        spellName: payload.spellName,
        preview,
        childKind: childZone.childKind,
        childIndex: index,
        activationId,
        sceneEpoch: payload.sceneEpoch,
        variant: childZone.ruleChoice || "",
        depthRoll: preview?.depthRoll,
      })
    );
    if (payload.actionId==="control-water-whirlpool")
      whirlpoolMovement(metadataPatches,sharedHpSceneItems,translatedZoneArea(childItems[0]),activationId);
    sideEffects.push({
      type: "static-zone:child-zones",
      parentZoneId: payload.zoneItemId,
      parentInstanceId: payload.instanceId,
      casterId: payload.casterId,
      items: childItems,
      ...(childZone.replaceChildKind
        ? { replaceChildKind: childZone.replaceChildKind }
        : {}),
      ...(childZone.singleActivation === true
        ? { singleActivation: true }
        : {}),
    });
    const failureEffect = childZone.failureEffect;
    const failedIds = ids.filter((targetId) => outcomes?.[targetId] === "failed");
    if (failureEffect && failedIds.length) {
      operations.push({
        type: "condition:add",
        targetIds: failedIds,
        conditionName: String(failureEffect.label || "Caduto nella fessura").trim(),
        options: {
          sourceId: payload.casterId,
          sourceName: payload.casterName,
          parentEffectId: payload.instanceId,
          type: "spell",
          effectId: String(failureEffect.effectId || `${payload.spellId}-${childZone.childKind}`).trim(),
          effectDetail: String(failureEffect.detail || "").trim(),
          manualRemoval: true,
          endsParentOnRemoval: true,
          expiry: { mode: "concentration" },
        },
      });
      operations.push({ type: "condition:automate", subjectIds: failedIds });
    }
  } else {
    if (action?.resolutionKind === "single-heal") {
      const targetId = ids[0];
      const item = byId.get(targetId);
      const meta = item?.metadata?.[`${ID}/meta`] || {};
      const healing = resolveSpellActiveResolutionHealing({
        action,
        slotLevel: payload.slotLevel,
        roll: damageRoll,
      });
      if (!healing.valid) throw new Error("active-resolution-healing-invalid");
      const source=sharedHpSceneItems.find(i=>i.id===payload.casterId);
      const life=lifeRepeat(source?.metadata?.[`${ID}/meta`]?.initiativeCard,payload.spellId,payload.slotLevel,meta?.hp);
      if (life) {
        if (life.fixed===null && (!Number.isInteger(Number(damageRoll)) || healing.roll<2 || healing.roll>12))
          throw new Error("Aura di Vitalità · inserisci il totale di 2d6.");
        healing.amount=(life.fixed ?? healing.roll)+life.bonus;
      }
      if (!item
        || !Object.prototype.hasOwnProperty.call(meta, "hp")
        || !Object.prototype.hasOwnProperty.call(meta, "hpMax")) {
        throw new Error("active-resolution-hp-required");
      }
      const hpChange = calculateQuickHPChange({
        mode: QUICK_HP_MODES.HEAL,
        value: healing.amount,
        factor: QUICK_HP_FACTORS.FULL,
        hp: meta.hp,
        hpMax: meta.hpMax,
        tempHp: meta.tempHp,
      });
      resolutionHealingByTarget.set(targetId, { healing, hpChange });
      sharedHpIntents.push({ targetId, mode: "heal", amount: healing.amount, eventId: "active-healing" });
      if (hpChange.changed) {
        metadataPatches.push({
          id: targetId,
          fields: {
            hp: {
              expected: metadataSnapshot(meta, "hp"),
              value: hpChange.afterHP,
            },
            hpMax: {
              expected: metadataSnapshot(meta, "hpMax"),
              value: hpChange.hpMax,
            },
            ...tempHpPatchFields(meta, hpChange),
          },
        });
      }
      // The coordinator projects the chosen shared outcome before reconciling
      // every member. Per-target clamping here may be discarded by that choice.
      const zeroAction = resolveSharedHpGroup(sharedHpSceneItems, targetId).memberIds?.length > 1
        ? { add: false, removeInstanceIds: [] }
        : resolveZeroHPUnconsciousAction(
        { ...meta, hp: hpChange.afterHP, hpMax: hpChange.hpMax },
        getConditionInstances(meta.conditions || {}),
      );
      unconsciousRemovals.push(...zeroAction.removeInstanceIds.map((instanceId) => ({
        itemId: targetId,
        instanceId,
      })));
    } else {
      const resolutionEntries = [
        ...(attackEntries.length
          ? attackEntries
          : ids.map((targetId) => ({ targetId, attackOutcome, damageRoll }))),
        // Lightning Arrow's own hit, on the target the burst spares: its own outcome, sum and event.
        ...(directHitEntry ? [{ ...directHitEntry, directHit: true }] : []),
      ];
      const currentHpById = new Map();
      if (directHitEntry || action?.resolutionKind==="single-attack")
        operations.push(...endSurgeVeil(sharedHpSceneItems.find(item=>item.id===payload.casterId)));
      // Check the whole sequence before prompting for any extra damage on its first hit.
      if (resolutionEntries.some(entry => (entry.directHit || action?.resolutionKind==="single-attack")
        && entry.attackOutcome==="critical" && fungalCriticalGuard(byId.get(entry.targetId)))) throw new Error(FUNGAL_HIT);
      const consumed=new Set(),wrathSpent=new Set();
      for (const entry of resolutionEntries) {
        const targetId = entry.targetId;
        const item = byId.get(targetId);
        const meta = item?.metadata?.[`${ID}/meta`] || {};
        const direct = entry.directHit === true;
        const attack = direct || action?.resolutionKind === "single-attack";
        const outcome = attack
          ? entry.attackOutcome
          : activeResolutionOutcome(normalizedPayload, targetId, attackOutcome);
        const damageAction = direct ? action.directHit : action;
        if (!damageAction?.damage) {
          resolutionDamageByTarget.set(targetId, { damage: null, outcome });
          continue;
        }
        if (attack && !foe && ["hit","critical"].includes(outcome)) {
          const source=sharedHpSceneItems.find(i=>i.id===payload.casterId);
          const card=source?.metadata?.[ID+"/meta"]?.initiativeCard;
          if (card?.classFeaturesConfigured && card.enabledClassFeatureIds?.includes("ranger-favored-foe")) {
            const [{spellFoeBonus},{askGame},{bossConditionAppliedAt},scene]=await Promise.all([
              import("./rangerFoeSpell.js"),import("./gameQuestion.js"),import("./bossActionExecutionCore.js"),OBR.scene.getMetadata()]);
            const state=scene[ID+"/state"];
            const current=()=>!isCurrent || sceneEpoch==null || isCurrent(sceneEpoch);
            const firstBlade=action.id==="blade-of-disaster-attacks" && entry===attackEntries[0] && attackEntries.length>1;
            foe=await spellFoeBonus({source,target:item,state,outcome,base:Number(entry.damageRoll),
              instanceId:commandId || crypto.randomUUID(),appliedAt:bossConditionAppliedAt(state),
              warning:firstBlade?" La lama svanirà prima del secondo attacco.":"",
              ask:askFoe || (question=>askGame(OBR,{actorId:payload.casterId,current,...question}))});
            if (!current() || foe?.error) throw new Error(foe?.error || "scene-epoch-stale-before-active-resolution");
            if (foe) {
              entry.damageRoll=foe.amount;
              if (!attackEntries.length && !direct) damageRoll=foe.amount;
              if (firstBlade && foe.record.marking) {
                attackEntries.length=1;
                resolutionEntries.length=1;
              }
            }
          }
        }
        // The creature's defense against this damage, the same as the popup's preview.
        const options=await casterDefenseOptions();
        const spent=attack && !consumed.has(targetId) ? graveHit(options.source,item,`${ID}/meta`,outcome) : [];
        if (spent.length) {
          consumed.add(targetId);
          operations.push(...spent);
        }
        const defenses = spellDamageDefenseRows({
          types: spellActionDamageTypes(damageAction),
          defenses: magicalDamageDefensesForItem(item, `${ID}/meta`, {...options,grave:spent.length>0}),
          ignoredTypes: ignoredDefenses?.[targetId],
        });
        let damage = direct
          ? resolveSpellActiveResolutionDirectHitDamage({
            action,
            slotLevel: payload.slotLevel,
            outcome,
            roll: entry.damageRoll,
            defense: spellDamageDefenseApplied(defenses),
          })
          : resolveSpellActiveResolutionDamage({
            action,
            slotLevel: payload.slotLevel,
            outcome,
            roll: action?.resolutionKind === "single-attack" ? entry.damageRoll : damageRoll,
            defense: spellDamageDefenseApplied(defenses),
            evasion: evasionForItem(item, `${ID}/meta`),
          });
        if (!damage.valid) throw new Error(direct ? "active-resolution-direct-hit-invalid" : "active-resolution-damage-invalid");
        damage=wardedSpellHit(wards,item,damage,spellDamageDefenseApplied(defenses));
        if (attack && !wrathSpent.has(targetId)) {
          const wrath=await attackWrath({source:options.source,item,outcome,ask:askOrderWrath,
            current:()=>!isCurrent || sceneEpoch==null || isCurrent(sceneEpoch),grave:spent.length>0,
            ignoredTypes:ignoredDefenses?.[targetId],operations});
          if (wrath) {
            wrathSpent.add(targetId);
            damage={...damage,amount:damage.amount+wardedFullDamage(wards,item,wrath.roll,wrath.defenses)};
            defenses.push(...wrath.defenses);
          }
        }
        if (foe && attack && foe.record.targetId===targetId && !foeTurnPatch) foeTurnPatch=foe.turnPatch(damage.amount);
        const prior=resolutionDamageByTarget.get(targetId)?.damage?.amount || 0;
        resolutionDamageByTarget.set(targetId, { damage:prior ? {...damage,amount:prior+damage.amount} : damage, outcome, defenses });
        sharedHpIntents.push({ targetId, mode: "damage", amount: damage.amount,
          eventId: direct ? "active-direct-hit"
            : action?.resolutionKind === "single-attack" ? `active-attack:${sharedHpIntents.length}` : "active-save",
          // A critical hit on a PC at 0 HP: two death save failures.
          ...(attack && outcome === "critical" ? { critical: true } : {}) });
        if (damage.amount <= 0) continue;
        if (!item
          || !Object.prototype.hasOwnProperty.call(meta, "hp")
          || !Object.prototype.hasOwnProperty.call(meta, "hpMax")) {
          throw new Error("active-resolution-hp-required");
        }
        const current = currentHpById.get(targetId) || { hp: meta.hp, tempHp: meta.tempHp };
        const hpChange = calculateQuickHPChange({
          mode: QUICK_HP_MODES.DAMAGE,
          value: damage.amount,
          factor: QUICK_HP_FACTORS.FULL,
          hp: current.hp,
          hpMax: meta.hpMax,
          tempHp: current.tempHp,
          deathSaveDamage: takesDeathSaveDamage(meta),
        });
        currentHpById.set(targetId, { hp: hpChange.afterHP, tempHp: hpChange.afterTempHp });
        if (!hpChange.changed) continue;
        const existingPatch = metadataPatches.find((patch) => patch.id === targetId);
        if (existingPatch) {
          existingPatch.fields.hp.value = hpChange.afterHP;
          existingPatch.fields.hpMax.value = hpChange.hpMax;
          setTempHpPatchFields(existingPatch, meta, hpChange);
        } else {
          metadataPatches.push({
            id: targetId,
            fields: {
              hp: {
                expected: metadataSnapshot(meta, "hp"),
                value: hpChange.afterHP,
              },
              hpMax: {
                expected: metadataSnapshot(meta, "hpMax"),
                value: hpChange.hpMax,
              },
              ...tempHpPatchFields(meta, hpChange),
            },
          });
        }
      }
    }
    const casterHealingRatio = Number(action?.casterHealingFromAppliedDamage) || 0;
    if (casterHealingRatio > 0) {
      const damageChanges = ids.map((targetId) => ({
        requested: resolutionDamageByTarget.get(targetId)?.damage?.amount,
      }));
      const [casterItem] = await OBR.scene.items.getItems([payload.casterId]);
      if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
        throw new Error("scene-epoch-stale-before-active-resolution");
      }
      const casterMeta = casterItem?.metadata?.[`${ID}/meta`] || {};
      if (casterItem
        && Object.prototype.hasOwnProperty.call(casterMeta, "hp")
        && Object.prototype.hasOwnProperty.call(casterMeta, "hpMax")) {
        const healingChange = spellCasterHealingChange({
          damageChanges,
          ratio: casterHealingRatio,
          bonus: drainBonus(casterMeta.initiativeCard,payload.spellId,payload.slotLevel),
          hp: casterMeta.hp,
          hpMax: casterMeta.hpMax,
          tempHp: casterMeta.tempHp,
        });
        if (healingChange.changed) {
          metadataPatches.push({
            id: payload.casterId,
            fields: {
              hp: {
                expected: metadataSnapshot(casterMeta, "hp"),
                value: healingChange.afterHP,
              },
              hpMax: {
                expected: metadataSnapshot(casterMeta, "hpMax"),
                value: healingChange.hpMax,
              },
            },
          });
          byId.set(payload.casterId, casterItem);
        }
      }
    }
    for (const patch of metadataPatches) {
      const item = byId.get(patch.id);
      const meta = item?.metadata?.[`${ID}/meta`] || {};
      const zeroAction = resolveSharedHpGroup(sharedHpSceneItems, patch.id).memberIds?.length > 1
        ? { add: false, removeInstanceIds: [] }
        : resolveZeroHPUnconsciousAction(
        { ...meta, hp: patch.fields.hp.value, hpMax: patch.fields.hpMax.value },
        getConditionInstances(meta.conditions || {}),
      );
      if (zeroAction.add) unconsciousIds.push(patch.id);
      unconsciousRemovals.push(...zeroAction.removeInstanceIds.map((instanceId) => ({
        itemId: patch.id,
        instanceId,
      })));
      if (patch.fields?.hp?.value < patch.fields?.hp?.expected?.value) {
        for (const instanceId of resolveDamageEndsConditionRemovals(getConditionInstances(meta.conditions || {}))) {
          unconsciousRemovals.push({ itemId: patch.id, instanceId });
        }
      }
    }
    operations.push(...buildSpellActiveResolutionPostDamageOperations({
      action,
      payload,
      targetIds: ids,
    }));
    operations.push(...buildSpellActiveResolutionFailureOperations({
      action,
      payload,
      targetIds: ids,
      outcomes,
    }));
    operations.push(...buildSpellActiveResolutionSuccessOperations({
      action,
      payload,
      targetIds: ids,
      outcomes,
    }));
    const actionEffects = Array.isArray(action?.effects) ? action.effects : [];
    const hitEffectTargetIds = attackEntries.length
      ? normalizeActiveResolutionTargetIds(
        attackEntries
          .filter((entry) => ["hit", "critical"].includes(entry.attackOutcome))
          .map((entry) => entry.targetId),
      )
      : ["hit", "critical"].includes(attackOutcome) && action?.resolutionKind === "single-attack"
        ? ids
        : [];
    if (hitEffectTargetIds.length && action?.effectOn === "hit") {
      for (const effect of actionEffects) {
        const conditionName = spellEffectConditionName(effect);
        if (!conditionName) continue;
        operations.push({
          type: "condition:add",
          targetIds: hitEffectTargetIds,
          conditionName,
          options: spellEffectConditionOptions(
            effect,
            {
              sourceId: payload.casterId,
              sourceName: payload.casterName,
              expiry: effect.expiry || { mode: "manual" },
            },
            payload.instanceId,
          ),
        });
      }
      if (operations.some((operation) => operation.type === "condition:add")) {
        operations.push({ type: "condition:automate", subjectIds: hitEffectTargetIds });
      }
    }
  }
  if (unconsciousIds.length) {
    operations.push({
      type: "condition:add",
      targetIds: unconsciousIds,
      conditionName: "Privo di sensi",
      options: { type: ZERO_HP_UNCONSCIOUS_TYPE, expiry: { mode: "manual" } },
    });
    operations.push({ type: "condition:automate", subjectIds: unconsciousIds });
  }
  if (unconsciousRemovals.length) {
    operations.push({ type: "condition:remove-instances", removals: unconsciousRemovals });
  }
  const spellName = String(payload.spellName || payload.spellId).trim();
  operations.push(...wardOperations(wards));
  for (const targetId of new Set(sharedHpIntents.map(entry => entry.targetId))) {
    const meta = byId.get(targetId)?.metadata?.[`${ID}/meta`] || {};
    let patch = metadataPatches.find(entry => entry.id === targetId);
    if (!patch && Number.isFinite(Number(meta.hp)) && Number(meta.hpMax) > 0) {
      patch = { id: targetId, fields: { hp: { value: meta.hp, expected: metadataSnapshot(meta, "hp") },
        hpMax: { value: meta.hpMax, expected: metadataSnapshot(meta, "hpMax") } } };
      metadataPatches.push(patch);
    }
    if (patch) patch.hpIntents = sharedHpIntents.filter(entry => entry.targetId === targetId)
      .map(({ mode, amount, eventId, critical }) => ({ mode, amount, eventId, ...(critical === true ? { critical: true } : {}) }));
  }
  const actionLabel = String(action.buttonLabel || action.label || "Attivazione").trim();
  // The log names every creature written: the burst's and, for Lightning Arrow, the arrow's target with its outcome.
  const causalTargetIds = directHitEntry ? normalizeActiveResolutionTargetIds([...ids, directHitEntry.targetId]) : ids;
  const causalTargets = causalTargetIds.map((targetId) => {
    const item = byId.get(targetId);
    const resolution = resolutionDamageByTarget.get(targetId);
    const damage = resolution?.damage;
    const healing = resolutionHealingByTarget.get(targetId)?.healing;
    const patch = metadataPatches.find((entry) => entry.id === targetId);
    const meta = item?.metadata?.[`${ID}/meta`] || {};
    const beforeHP = Number(meta.hp);
    const afterHP = patch ? Number(patch.fields.hp.value) : beforeHP;
    const appliedHpDelta = Number.isFinite(beforeHP) && Number.isFinite(afterHP)
      ? afterHP - beforeHP
      : undefined;
    return {
      id: targetId,
      ...(item?.name ? { name: item.name } : {}),
      ...(resolution?.outcome ? { outcome: resolution.outcome } : {}),
      ...(damage ? { requestedDamage: damage.amount, damageFactor: damage.factor } : {}),
      ...(damage?.factor > 0 && resolution?.defenses?.length
        ? { defenses: resolution.defenses.map(({ type, defense, ignored }) => ({ type, defense, ...(ignored ? { ignored: true } : {}) })) }
        : {}),
      ...(resolution?.prismaticContributions
        ? { prismaticContributions: cloneValue(resolution.prismaticContributions) }
        : {}),
      ...(healing ? { requestedHealing: healing.amount } : {}),
      ...(appliedHpDelta !== undefined ? { appliedHpDelta } : {}),
    };
  });
  const causalAction = {
    ...(foe?{favoredFoe:foe.record}:{}),
    ...(action || {}),
    ...(prismaticWallResolution
      ? {
        layerOutcomes: cloneValue(layerOutcomes),
        layerDamage: cloneValue(layerDamage),
        layerId: String(layerId || "").trim(),
        traversalId: String(traversalId || "").trim(),
      }
      : action?.resolutionKind === "single-heal"
      ? { healingRoll: damageRoll }
      : action?.resolutionKind === "single-attack" && attackEntries.length === 1
      ? { damageRoll: attackEntries[0].damageRoll, attackOutcome: attackEntries[0].attackOutcome }
      : { damageRoll }),
  };
  // An attack names its target and outcome, hit or miss, as the PC attack console does (Mano arcana's Pugno serrato).
  const attackSummary = activeAttackSummary(action, attackOutcome, attackEntries, ids, byId, directHitEntry);
  const activationLabel = `Attivazione: ${spellName} · ${actionLabel}${attackSummary ? ` → ${attackSummary}` : ""}`;
  const historyPayload = {
    ...(["holy-weapon-dismiss","hail-of-thorns-area"].includes(payload.actionId) && placement?.start
      ? { armOrigin: {x:placement.start.x,y:placement.start.y} } : {}),
    type: payload.type,
    spellId: payload.spellId,
    instanceId: payload.instanceId,
    casterId: payload.casterId,
    actionId: payload.actionId,
    slotLevel: payload.slotLevel,
    targetIds: ids,
    outcomes,
    ...(action?.resolutionKind === "single-save" && saveAbility
      ? { saveAbility: String(saveAbility).trim().toLowerCase() }
      : {}),
    attackOutcome: String(attackOutcome || ""),
    ...(action?.resolutionKind === "single-heal"
      ? { healingRoll: Math.max(0, Math.floor(Number(damageRoll) || 0)) }
      : { damageRoll: Math.max(0, Math.floor(Number(damageRoll) || 0)) }),
    attacks: attackEntries,
    ...(directHitEntry
      ? { directHit: { ...directHitEntry, damageRoll: Math.max(0, Math.floor(Number(directHitEntry.damageRoll) || 0)) } }
      : {}),
    ...(prismaticWallHistory ? { prismaticWall: prismaticWallHistory } : {}),
    ...(wards.size ? {damageReactions:wardRecords(wards)} : {}),
    ...(action?.shortenStaticZone ? { shorteningFrom: String(shorteningFrom || action.shortenStaticZone.from || "end") } : {}),
    naturalStormBonus: naturalStormBonus === true,
    causality: buildSpellCausality({
      eventType: "resolution",
      spellId: payload.spellId,
      spellName: payload.spellName,
      instanceId: payload.instanceId,
      slotLevel: payload.slotLevel,
      phase: payload.castContext?.phase || payload.phase,
      casterId: payload.casterId,
      casterName: payload.casterName,
      targets: causalTargets,
      targetIds: causalTargetIds,
      outcomes,
      attacks: attackEntries,
      actionId: payload.actionId,
      action: causalAction,
      concentrationAction: action?.concentrationAction,
      concentrationInstanceId: payload.instanceId,
      zone: payload.zoneItemId
        ? {
          action: action?.childZone ? "resolve" : undefined,
          zoneItemId: payload.zoneItemId,
          ruleId: action?.placementRuleId || action?.childZone?.placementRuleId,
        }
        : undefined,
    }),
  };
  if (["arcane-hand-forceful","grasping-vine-lash","wind-investiture-gust"].includes(payload.actionId)) {
    const source=sharedHpSceneItems.find(i=>i.id===payload.casterId);
    const zone=sharedHpSceneItems.find(i=>i.id===payload.zoneItemId);
    const modifier=spellcastingModifierFromProfile(source?.metadata?.[ID+"/meta"]?.initiativeCard);
    metadataPatches.push(...pushPatches({spellId:payload.spellId,actionId:payload.actionId,
      eventId:commandId || payload.activationId || `${payload.instanceId}:${payload.actionId}:${Date.now()}`,items:sharedHpSceneItems,
      origin:payload.actionId==="wind-investiture-gust" ? pushOrigin(null,placement) : pushOrigin(zone),
      distance:payload.actionId==="arcane-hand-forceful" && modifier!==null ? 1.5*(1+modifier) : undefined,
      failedIds:ids.filter(id=>activeResolutionOutcome(normalizedPayload,id,attackOutcome)==="failed"),
    }));
  }
  if (causalTargets.some(t=>t.requestedDamage>0)) {
    await spellMovementOffers(metadataPatches,{source:sharedHpSceneItems.find(i=>i.id===payload.casterId),
      targets:causalTargetIds.map(id=>byId.get(id)),cast:false,
      event:commandId || payload.activationId || `${payload.instanceId}:${payload.actionId}:${Date.now()}`,
      damaged:id=>resolutionDamageByTarget.get(id)?.damage?.amount>0});
    if (typeof isCurrent==="function" && sceneEpoch!=null && !isCurrent(sceneEpoch))
      throw new Error("scene-epoch-stale-before-spell-active-resolution");
  }
  if (rollPayment) metadataPatches.push(rollPayment.patch);
  if (foe) {
    operations.push(...foe.operations);
    metadataPatches.push(...foe.guards);
    if (foeTurnPatch) metadataPatches.push(foeTurnPatch);
  }
  const mutation = await runEffectsMutation(operations, {
    kind: "spell-active-resolution",
    ...(foe || rollPayment ? {sceneMetadataPreconditions:[...(foe?.turnChecks || []),...(rollPayment?.checks || [])]}:{}),
    sharedHp,
    label: activationLabel,
    targetIds: uniqueIds([payload.casterId, ...causalTargetIds,...metadataPatches.filter(p=>p.fields?.[PUSH_FIELD]).map(p=>p.id)]),
    metadataPatches,
    sideEffects,
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
    history: {
      kind: "spell-active-resolution",
      label: activationLabel,
      payload: historyPayload,
    },
  });
  requireAppliedEffectsMutation(mutation);
  if (payload?.spellId === "arcane-hand" && !mutation.duplicate && ids.length === 1
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const outcome = attackEntries[0]?.attackOutcome || activeResolutionOutcome(normalizedPayload,ids[0],attackOutcome);
    await handAction(OBR,payload,ids[0],outcome,commandId || mutation.commandId,mutation)
      .catch(error=>console.warn("[mano arcana] esito",error));
  }
  if (action?.id === "xanathar-turbine-escape" && windBearing && ids.length === 1 && hostAnimation()?.escapeView
    && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const event = windEscape({ input:windBearing, payload, mutation, targetId:ids[0], items:sharedHpSceneItems,
      outcome:activeResolutionOutcome(normalizedPayload,ids[0],attackOutcome) });
    if (event) await emitMatchedSpellVisual({ ...event, sceneEpoch:currentSceneEpoch() })
      .catch(error => console.warn("[turbine] espulsione",error));
  }
  if (action?.id === "grasping-vine-lash" && ids.length === 1
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const vine = revNatureAction({ payload, mutation, commandId, items:sharedHpSceneItems, sceneEpoch:currentSceneEpoch(),
      targetId:ids[0], outcome:activeResolutionOutcome(normalizedPayload,ids[0],attackOutcome) });
    if (vine) await emitMatchedSpellVisual(vine).catch(error=>console.warn("[rampicante] esito",error));
  }
  if (action?.id === "arcane-gate-far-portal") {
    await showGateAction(OBR, emitMatchedSpellVisual, payload, mutation, ids, commandId, currentSceneEpoch(),
      () => typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))
      .catch(error => console.warn("[spell] secondo portale", error));
  }
  if (action?.id === "mental-prison-break" && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const breach = prisonBreach(payload, mutation, ids);
    if (breach) await emitMatchedSpellVisual({ ...breach, spellId: payload.spellId, casterId: payload.casterId,
      eventId: payload.instanceId + ":breach", persistent: false, sceneEpoch: currentSceneEpoch(),
    }).catch(error => console.warn("[spell] mental prison", error));
  }
  if (!mutation.duplicate && action?.id === "maximilian-earth-grasp-crush" && ids.length === 1
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    await terrainClamp(OBR,{ payload,mutation,targetId:ids[0],outcome:resolutionDamageByTarget.get(ids[0])?.outcome,
      commandId,sceneEpoch:currentSceneEpoch() }).then(event => event && emitMatchedSpellVisual(event))
      .catch(error => console.warn("[spell] earth clamp",error));
  }
  if (!mutation.duplicate && action?.id === "spiritual-weapon-attack" && payload.zoneItemId
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const target = attackEntries[0]?.targetId || ids[0];
    const outcome = attackEntries[0]?.attackOutcome || attackOutcome;
    if (target && ["hit","critical","miss"].includes(outcome)) {
      await emitMatchedSpellVisual({ spellId: payload.spellId, casterId: payload.casterId, zoneId: payload.zoneItemId,
        targetIds: [target], eventId: commandId || mutation.commandId, persistent: false,
        facts: { cue: outcome === "miss" ? "miss" : "hit" }, sceneEpoch: currentSceneEpoch(),
      }).catch(error => console.warn("[spell] weapon visual", error));
    }
  }
  // What an ice, lightning, acid or thunder spell does again after its cast; its targets take their colour with the clip.
  const again = mutation.duplicate || (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) ? null
    : action?.id === "enervation-repeat" && payload.spellId === "xanathar-debilitazione"
    ? { targetIds: ids, facts: { ...catalogueFacts({ spellId: payload.spellId, instanceId: payload.instanceId,
        casterId: payload.casterId, targetIds: ids }, mutation), cue: "drain" } }
    : elementAction({ actionId: action?.id, instanceId: payload.instanceId, placement, targetIds: ids, attacks: attackEntries,
      attackOutcome, directHit: directHitEntry, outcomes: normalizedPayload.outcomes?.byTarget || normalizedPayload.outcomes });
  if (again && action.id === "melf-meteor") {
    const left = remainingMeteors(mutation,payload);
    if (left !== null) again.facts.embers = left;
  }
  if (again && action.id === "wind-investiture-gust" && gustPushes) {
    const { turbineSizeFromToken } = await import("./xanatharTurbineCore.js");
    const pushes = ids.filter(id => again.facts.outcomes[id] === "failed" && [1,2].includes(gustPushes[id])
      && turbineSizeFromToken({ item:sharedHpSceneItems.find(t => t.id === id), dpi:placement?.dpi }) === "large-or-smaller");
    if (pushes.length) again.facts.pushes = Object.fromEntries(pushes.map(id=>[id,gustPushes[id]]));
  }
  const struckIds = struckTargets([...causalTargets, ...attackEntries.map(entry => ({ id: entry.targetId, outcome: entry.attackOutcome }))]);
  if (!mutation.duplicate && action?.id === "wall-of-light-beam" && lightOrigin
    && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const beam = revWallsBeam({ payload, attackEntries, attackOutcome, ids, lightOrigin,
      commandId: commandId || mutation.commandId, sceneEpoch: currentSceneEpoch() });
    if (beam) await emitMatchedSpellVisual(beam).catch(error => console.warn("[spell] raggio dal muro",error));
  }
  // Awaited: the action's own window closes as soon as this returns.
  // Lightning Arrow ends here, and may take the window away sooner: the coordinator shows it (committedStrike).
  if (again && action.id !== "lightning-arrow-area") {
    await emitMatchedSpellVisual({ ...again, spellId: payload.spellId, casterId: payload.casterId, persistent: false, impactIds: struckIds,
      eventId: `${commandId || mutation.commandId}:${action.id}`, sceneEpoch: currentSceneEpoch() })
      .catch(error => console.warn("[spell] action visual", error));
  }
  if (!mutation.duplicate && action?.id === "aura-of-vitality-heal" && payload.spellId === "phb2014-aura-di-vitalita"
      && ids.length === 1 && resolutionHealingByTarget.has(ids[0])
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    const { spellId,casterId,instanceId } = payload;
    const { healed } = catalogueFacts({ spellId,casterId,instanceId,targetIds:ids },mutation);
    if (healed.includes(ids[0])) await emitMatchedSpellVisual({
      spellId,casterId,targetIds:ids,eventId:commandId || mutation.commandId,persistent:false,
      facts:{ cue:"heal",healed },sceneEpoch:currentSceneEpoch(),
    }).catch(error => console.warn("[spell] vitality visual",error));
  }
  if (!mutation.duplicate && action?.id === "goodberry-eat" && payload.spellId === "goodberry"
      && ids.length === 1 && resolutionHealingByTarget.has(ids[0])
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    await emitMatchedSpellVisual({
      spellId: payload.spellId, casterId: payload.casterId, targetIds: ids,
      eventId: commandId || mutation.commandId, persistent: false,
      facts: { cue: "eat" }, sceneEpoch: currentSceneEpoch(),
    }).catch(error => console.warn("[spell] berry visual", error));
  }
  if (action?.id==="illusory-dragon-breath"
      && (typeof isCurrent!=="function" || sceneEpoch==null || isCurrent(sceneEpoch))) {
    const breath=dragonBreath(payload,placement,mutation,commandId);
    if (breath) await emitMatchedSpellVisual({...breath,sceneEpoch:currentSceneEpoch()})
      .catch(error=>console.warn("[drago] soffio",error));
  }
  if (!mutation.duplicate && action?.id === "sunbeam-line" && placement?.end
      && (typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch))) {
    await emitMatchedSpellVisual({
      spellId: "sunbeam", casterId: payload.casterId, targetIds: causalTargetIds,
      preview: placement, persistent: false, eventId: commandId || mutation.commandId,
      sceneEpoch: currentSceneEpoch(),
    }).catch(error => console.warn("[spell] sunbeam visual", error));
  }
  if (!mutation.duplicate && !again) announceImpacts(struckIds, sceneEpoch);
  // A missed attack changes nothing, so the coordinator keeps no History entry and the combat log hears nothing of it:
  // it is recorded in the log alone, as a cast that spends nothing (spellCastRecord.js), like the PC console's misses.
  if (attackSummary && !mutation.historyEntryId && !mutation.historyEntry?.id && mutation.historyPending !== true
    && mutation.duplicate !== true) {
    await recordInCombatLog({
      id: "",
      kind: "spell-active-resolution",
      label: activationLabel,
      at: Date.now(),
      changes: [],
      payload: historyPayload,
      provenance: { recordingSource: "spell-active-resolution" },
    }, sceneEpoch ?? currentSceneEpoch()).catch((error) => {
      console.warn("[spell] active attack log:", error?.message || error);
    });
  }
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(mutation, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  await refreshConditionLabels(mutation.changedIds || []);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(mutation, {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  const execution = attachSpellExecutionHistory(mutation, mutation);
  return action?.successNotice && linkedEffectOutcome === "passed"
    ? { ...execution, manualNotice: String(action.successNotice).trim() }
    : execution;
}

export async function executeSpellBoardTokenStateUpdate({
  group = null,
  hp = undefined,
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-board-token-update");
  }
  const instanceId = String(group?.instanceId || "").trim();
  const casterId = String(group?.casterId || "").trim();
  const itemId = String(group?.itemId || "").trim();
  if (!instanceId || !casterId) throw new Error("Invalid spell board token state: context-required");
  const rule = getSpellBoardTokenRule(group?.spellId);
  const endsAtZero = rule?.spellId === "arcane-hand"
    && hp !== undefined
    && Number.isFinite(Number(hp))
    && Number(hp) === 0;
  const removesAtZero = (endsAtZero || rule?.spellId === "animate-objects")
    && hp !== undefined
    && Number.isFinite(Number(hp))
    && Number(hp) === 0;
  const operations = endsAtZero
    ? [
      {
        type: "concentration:break",
        casterIds: [casterId],
        reference: instanceId,
      },
      {
        type: "spell:remove-instance",
        targetIds: [casterId],
        instanceId,
      },
    ]
    : [];
  const label = endsAtZero
    ? `Terminata pedina: ${String(group?.name || "Incantesimo").trim()}`
    : `Aggiorna pedina: ${String(group?.name || "Incantesimo").trim()}`;
  const mutation = await runEffectsMutation(operations, {
    kind: "spell-board-token",
    label,
    targetIds: [casterId],
    sideEffects: [{
      type: "spell-board-token:update-state",
      instanceId,
      ...(itemId ? { itemId } : {}),
      hp,
      ...(removesAtZero ? { removeWhenZero: true } : {}),
    }],
    history: {
      kind: "spell-board-token",
      label,
      payload: {
        causality: buildSpellCausality({
          eventType: "board-token-update",
          spellId: group?.spellId,
          spellName: group?.name,
          instanceId,
          slotLevel: group?.castContext?.slotLevel,
          phase: group?.castContext?.phase,
          casterId,
          casterName: group?.casterName,
          actionLabel: label,
          concentrationAction: endsAtZero ? "break" : undefined,
          concentrationInstanceId: instanceId,
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(
      mutation.commitResult?.sideEffectChanges || [],
      { ...mutation, stale: true, postCommitPending: true },
    );
  }
  return attachSpellExecutionHistory(
    mutation.commitResult?.sideEffectChanges || [],
    mutation,
  );
}

export async function executeSpellBoardTokenRecreate({
  group = null,
  position = null,
  sceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
} = {}) {
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-board-token-recreate");
  }
  const instanceId = String(group?.instanceId || "").trim();
  const casterId = String(group?.casterId || "").trim();
  const rule = getSpellBoardTokenRule(group?.spellId);
  if (
    !instanceId
    || !casterId
    || !rule
    || !Number.isFinite(Number(position?.x))
    || !Number.isFinite(Number(position?.y))
  ) {
    throw new Error("Invalid spell board token recreation: context-required");
  }
  const label = `Ricrea pedina: ${String(group?.name || rule.label).trim()}`;
  const mutation = await runEffectsMutation([], {
    kind: "spell-board-token",
    label,
    targetIds: [casterId],
    sideEffects: [{
      type: "spell-board-token:place",
      entityId: createSpellBoardTokenId(),
      spellId: rule.spellId,
      instanceId,
      casterId,
      slotLevel: group?.castContext?.slotLevel,
      position: { x: Number(position.x), y: Number(position.y) },
    }],
    history: {
      kind: "spell-board-token",
      label,
      payload: {
        causality: buildSpellCausality({
          eventType: "board-token-update",
          spellId: rule.spellId,
          spellName: group?.name || rule.label,
          instanceId,
          slotLevel: group?.castContext?.slotLevel,
          phase: group?.castContext?.phase,
          casterId,
          casterName: group?.casterName,
          action: { id: "recreate", label },
        }),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory(
      mutation.commitResult?.sideEffectChanges || [],
      { ...mutation, stale: true, postCommitPending: true },
    );
  }
  return attachSpellExecutionHistory(
    mutation.commitResult?.sideEffectChanges || [],
    mutation,
  );
}

export async function executeSpellApplication({
  askOrderWrath = null,
  spell,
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
  // The release of a readied spell (lot T6c of docs/STUDIO_AZIONI_DI_TURNO.md): { instanceId } of its hold, which must
  // still be on the caster; the panel's operations end it in this command.
  readiedRelease = null,
  requestedConcentration = false,
  appliedAt = undefined,
  casterName = "",
  sceneEpoch = null,
  visualSceneEpoch = null,
  sceneIdentity = null,
  commandId = "",
  isCurrent = null,
  attackOutcome = undefined,
  saveOutcomes = undefined,
  saveOutcome = "",
  damageValue = undefined,
  primaryDamageValue = undefined,
  primaryTargetId = "",
  manualAttackOutcomeRequired = false,
  ignoreTargetLimit = false,
  // The damage defenses the GM ignores in a smite's resolution: { targetId: [type] }.
  ignoredDefenses = {},
  // Operations committed with the spell in the same command and History entry (the spell slot spent).
  extraOperations = [],
  elderCast = null,
  preparedEmpoweredChoice = "",
  // What the cast spends (planSpellCastCost's spent), named in the combat log: "slot di 3° livello".
  castCost = "",
  // The die rolled at the table for the temporary hit points of the cast (False Life's 1d4, lotto T3b of CAP-TEMP).
  temporaryHpRoll = undefined,
  // The healing of the cast, its total entered in the panel (Regenerate's 4d8 + 15).
  castHealingValue = undefined,
  // A spell the plugin does not automate, launched from a quick action, the spellbook or the spell panel: the cast is
  // recorded with what it spends, without a pill (spellCastRecord.js).
  recordOnly = false,
} = {}) {
  if (recordOnly === true) {
    return executeSpellCastRecord({
      spell,
      attackOutcome,
      saveOutcomes,
      enteredName,
      casterId,
      casterName,
      targetIds,
      castContext,
      sceneEpoch,
      visualSceneEpoch,
      sceneIdentity,
      commandId,
      isCurrent,
      extraOperations,
      elderCast,
      castCost,
    });
  }
  // Above the threshold the spell has no effect: the cast is spent and recorded, and the panel says why.
  if (spellHpCeiling(spell?.id) !== null) {
    const liveTargets = await OBR.scene.items.getItems(uniqueIds(targetIds)).catch(() => []);
    const refused=new Set(liveTargets.filter(item=>spellHpCeilingRefuses(spell.id,item)).map(item=>item.id));
    if (liveTargets.length && refused.size===liveTargets.length) {
      const recorded = await executeSpellCastRecord({
        spell,
        enteredName,
        casterId,
        casterName,
        targetIds,
        castContext,
        sceneEpoch,
        visualSceneEpoch,
        sceneIdentity,
        commandId,
        isCurrent,
        extraOperations,
        elderCast,
        castCost,
      });
      const names = liveTargets.map((item) => String(item?.name || "")).filter(Boolean).join(", ");
      return Object.assign(recorded, { notes: [`Nessun effetto: ${names || "il bersaglio"} ha più di ${spellHpCeiling(spell.id)} PF`] });
    }
    // A twinned spell can affect one creature even when the other is above the ceiling.
    if (refused.size) targetIds=targetIds.filter(id=>!refused.has(id));
  }
  const matchedVisualSceneEpoch = Number.isInteger(visualSceneEpoch)
    ? visualSceneEpoch
    : currentSceneEpoch();
  const intent = buildSpellApplicationIntent({
    spell,
    enteredName,
    turns,
    casterId,
    targetIds,
    castContext,
    selectedChoice,
    phasePlan,
    applyAutomatedConditions,
    activeConcentration,
    historyLabel,
    requestedConcentration,
    attackOutcome,
    saveOutcomes,
    saveOutcome,
    damageValue,
    primaryDamageValue,
    primaryTargetId,
    manualAttackOutcomeRequired,
    ignoreTargetLimit,
  });
  if (!intent) return [];

  if (
    intent.phasePlan?.phase === "resolve"
    && intent.attackOutcome === "miss"
    && intent.phasePlan.attack?.consumeOnMiss !== true
  ) {
    return spellApplicationNoop("miss", "prepared-attack-miss", { pending: true });
  }

  if (spell?.id === BLINK_ID) {
    const [liveCaster] = await OBR.scene.items.getItems([casterId]).catch(() => []);
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-spell-application");
    }
    const liveSpells = liveCaster?.metadata?.[`${ID}/meta`]?.[`${ID}/spells`];
    const alreadyEthereal = (Array.isArray(liveSpells) ? liveSpells : []).some((entry) => (
      String(entry?.spellId || "").trim() === BLINK_ID
      && blinkStateFromCastContext(entry?.castContext).plane === "ethereal"
    ));
    if (alreadyEthereal) throw new Error("blink-already-ethereal");
  }

  if (spell?.id === TELEKINESIS_SPELL_ID) {
    const liveItems = await OBR.scene.items.getItems(uniqueIds([
      casterId,
      ...intent.subjects,
    ]));
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-spell-application");
    }
    const validation = await validateTelekinesisCast({
      casterId,
      targetIds: intent.subjects,
      outcomes: intent.saveOutcomes,
      allItems: liveItems,
    });
    if (!validation.valid) {
      throw new Error(`telekinesis-cast-invalid: ${validation.errors.join(", ")}`);
    }
  }

  // The chosen square is only a creation instruction, never a saved token position.
  const spiritPlacement = intent.persistedCastContext?.spiritPlacement;
  const packPlacement = intent.persistedCastContext?.packPlacement;
  if (packPlacement) {
    intent.persistedCastContext = { ...intent.persistedCastContext };
    delete intent.persistedCastContext.packPlacement;
  }
  if (spiritPlacement) {
    intent.persistedCastContext = { ...intent.persistedCastContext };
    delete intent.persistedCastContext.spiritPlacement;
  }
  const instanceId = String(activeConcentration?.instanceId || "").trim()
    || createSpellInstanceId();
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-spell-application");
  }
  if (
    intent.phasePlan?.phase === "resolve"
    && activeConcentration?.instanceId
    && !(await preparedInstanceIsCurrent(casterId, activeConcentration, spell?.id))
  ) {
    return spellApplicationNoop("stale", "prepared-instance-stale", { stale: true });
  }
  if (readiedRelease?.instanceId && !(await preparedInstanceIsCurrent(casterId, readiedRelease, spell?.id))) {
    return spellApplicationNoop("stale", "readied-hold-missing", { stale: true });
  }
  const resolvedAppliedAt = appliedAt === undefined
    ? await getCurrentSpellAppliedAt()
    : appliedAt;
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-spell-application");
  }
  if (spell?.id === "mislead") {
    const [actor] = await OBR.scene.items.getItems([casterId]).catch(() => []);
    if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
      throw new Error("scene-epoch-stale-before-spell-application");
    }
    const pos = actor?.position;
    if (Number.isFinite(pos?.x) && Number.isFinite(pos?.y)) {
      intent.persistedCastContext = { ...intent.persistedCastContext, doubleOrigin: { x: pos.x, y: pos.y } };
    }
  }
  if (preparedEmpoweredChoice) {
    if (elderCast || intent.phasePlan?.phase!=="resolve" || !activeConcentration?.instanceId ||
        !intent.phasePlan.resolution?.mechanics?.damageBonus?.dice || intent.attackOutcome!=="hit" ||
        manualDamageValue(damageValue)===null)
      throw new Error("Incantesimo Potenziato richiede il danno del colpo preparato.");
    const [caster]=await OBR.scene.items.getItems([casterId]);
    const turn=(await OBR.scene.getMetadata())[STATE_KEY] || {};
    const prepared={instanceId,spellId:spell.id,castContext,slotLevel:castContext?.slotLevel};
    if (!activeRollOffers(caster,turn,prepared,EMPOWERED).some(o=>o.value===preparedEmpoweredChoice))
      throw new Error("Incantesimo Potenziato non più disponibile.");
    elderCast=addRollMetamagic(null,caster,spell,turn,prepared,preparedEmpoweredChoice,commandId,EMPOWERED);
    intent.persistedCastContext={...intent.persistedCastContext,empoweredSpell:true};
    castCost=elderCast.spent;
  }
  const applicationPlan = buildSpellApplicationPlan({
    intent,
    instanceId,
    appliedAt: resolvedAppliedAt,
    casterName,
  });
  const initialDamage = applicationPlan.initialDamage;
  const manualDamage = manualDamageValue(damageValue);
  if (
    applicationPlan.damageRequired
    && intent.manualAttackOutcomeRequired === true
    && intent.attackOutcome !== "miss"
    && manualDamage === null
  ) {
    throw new Error("spell-initial-damage-required");
  }
  const initialDamageMutation = initialDamage && intent.attackOutcome !== "miss"
    ? await buildPreparedInitialDamageMutation({
      targetIds: intent.subjects,
      amount: manualDamage,
      damageTypes: spellPanelDamageTypes(spell?.id, null, castContext?.transmutedType),
      ignoredDefenses,
      attackOutcome:intent.attackOutcome, instanceId, askOrderWrath,
      currentScene:()=>!isCurrent || sceneEpoch==null || isCurrent(sceneEpoch),
      source: (await OBR.scene.items.getItems([casterId]).catch(() => []))[0],
    })
    : { metadataPatches: [], operations: [], applied: 0, targets: [] };
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-spell-application");
  }
  if (
    intent.phasePlan?.phase === "resolve"
    && activeConcentration?.instanceId
    && !(await preparedInstanceIsCurrent(casterId, activeConcentration, spell?.id))
  ) {
    return spellApplicationNoop("stale", "prepared-instance-stale", { stale: true });
  }
  const returns=initialDamageMutation.hitRetaliations || [];
  const banishmentEligibleTargetIds = banishmentThresholdTargetIds({
    spell,
    phasePlan: applicationPlan.phasePlan,
    damageTargets: initialDamageMutation.targets,
  });
  const castCleanseOperations = await buildCastCleanseOperations({
    spell,
    phase: applicationPlan.phasePlan?.phase,
    targetIds: intent.subjects,
    applyAutomatedConditions,
  });
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-spell-application");
  }
  const applicationOperations = [
    ...(["simulacrum","mage-hand"].includes(spell.id) && applicationPlan.phasePlan?.phase!=="prepare"
      ? ((await OBR.scene.items.getItems([casterId]))[0]?.metadata?.[ID+"/meta"]?.[ID+"/spells"] || [])
        .filter(p=>p.spellId===spell.id && p.casterId===casterId && p.castContext?.pack && p.instanceId!==instanceId)
        .map(p=>({type:"spell:remove-instance",targetIds:[casterId],instanceId:p.instanceId})) : []),
    ...(preparedEmpoweredChoice ? [{type:"spell:use-roll-metamagic",casterId,instanceId,
      spellId:spell.id,field:"empoweredSpell"},elderCast.pointCost] : []),
    ...scopeBanishmentOperations(applicationPlan.operations, banishmentEligibleTargetIds),
    ...initialDamageMutation.operations,
    ...castCleanseOperations,
    ...(Array.isArray(extraOperations) ? extraOperations : []),
  ];
  const castTemporaryHp = await buildCastTemporaryHpMutation({
    spell,
    phase: applicationPlan.phasePlan?.phase,
    targetIds: intent.subjects,
    operations: applicationOperations,
    slotLevel: intent.persistedCastContext?.slotLevel ?? castContext?.slotLevel,
    roll: temporaryHpRoll,
    choiceValue: selectedChoice,
  });
  const castHealing = await buildCastHealingMutation({
    extraOperations,
    spell, casterId, slotLevel: intent.persistedCastContext?.slotLevel ?? castContext?.slotLevel,
    phase: applicationPlan.phasePlan?.phase,
    targetIds: intent.subjects,
    value: castHealingValue,
  });
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    throw new Error("scene-epoch-stale-before-spell-application");
  }
  const removeReplacedZones = intent.wantsConcentration
    && applicationPlan.concentrationAction === "replace"
    && casterId;
  const boardTokenRule = applicationPlan.phasePlan?.phase === "prepare"
    ? null
    : getSpellBoardTokenRule(spell);
  const sideEffects = [];
  if (packPlacement && applicationPlan.phasePlan?.phase!=="prepare") {
    sideEffects.push({type:"pack:cast",spellId:spell.id,casterId,instanceId,placement:packPlacement});
  }
  if (intent.persistedCastContext?.summon && applicationPlan.phasePlan?.phase!=="prepare") {
    sideEffects.push({type:"spirit:cast",spellId:spell.id,casterId,instanceId,placement:spiritPlacement});
  }
  if (removeReplacedZones) {
    sideEffects.push({
      type: "static-zone:remove-ended",
      selectors: [{ casterId }],
    });
  }
  const castPushes=[];
  const phase=applicationPlan.phasePlan?.phase;
  const control=spell.id===TELEKINESIS_SPELL_ID;
  if ((phase!=="prepare" && targetIds?.length && casterId) || control || (phase==="resolve" && spell.id==="phb2014-punizione-tonante" && ["hit","critical"].includes(intent.attackOutcome))
    || ["tasha-lenza-elettrizzante","xanathar-infestazione","phb2014-frusta-di-spine"].includes(spell.id)) {
    const subjects=control ? intent.subjects : targetIds;
    const tokens=await OBR.scene.items.getItems(uniqueIds([casterId,...subjects]));
    if (typeof isCurrent==="function" && sceneEpoch!=null && !isCurrent(sceneEpoch))
      throw new Error("scene-epoch-stale-before-spell-application");
    castPushes.push(...pushPatches({spellId:spell.id,caster:tokens.find(i=>i.id===casterId),items:tokens,
      eventId:commandId || instanceId,actionId:control?"contest":undefined,
      failedIds:subjects.filter(id=>spell.id==="phb2014-frusta-di-spine" ? ["hit","critical"].includes(intent.attackOutcome)
        : intent.saveOutcomes?.[id]===(control?"passed":"failed")),
    }));
    if (phase!=="prepare") await spellMovementOffers(castPushes,{
      source:tokens.find(i=>i.id===casterId),targets:subjects.map(id=>tokens.find(i=>i.id===id)),event:commandId || instanceId,
      outcome:id=>intent.saveOutcomes?.[id] || intent.attackOutcome,
      damaged:id=>initialDamageMutation.targets.some(t=>t.id===id && t.requestedDamage>0),
    });
    if (typeof isCurrent==="function" && sceneEpoch!=null && !isCurrent(sceneEpoch))
      throw new Error("scene-epoch-stale-before-spell-application");
  }
  const mutation = await runEffectsMutation([...applicationOperations, ...castHealing.operations], {
    kind: "spell",
    label: applicationPlan.historyLabel,
    targetIds: [casterId, ...targetIds],
    metadataPatches: [...castPushes, ...initialDamageMutation.metadataPatches, ...castTemporaryHp.metadataPatches, ...(elderCast?[elderCast.patch]:[])],
    ...(elderCast?{sceneMetadataPreconditions:elderCast.checks}:{}),
    sideEffects,
    history: {
      kind: "spell",
      label: applicationPlan.historyLabel,
      payload: {
        ...(returns.length?{hitRetaliations:returns}:{}),
        ...(applicationPlan.phasePlan?.phase === "resolve" && spell.id === "branding-smite"
          ? { weaponRange: castContext?.attackRange === "melee" ? "melee" : "ranged" } : {}),
        ...(applicationPlan.phasePlan?.phase === "resolve" && spell.id === "phb2014-punizione-collerica"
          ? { fearSave: intent.saveOutcomes?.[targetIds[0]] || saveOutcome } : {}),
        causality: withSpellCastCost(buildSpellCausality({
          eventType: applicationPlan.phasePlan?.phase === "prepare"
            ? "prepare"
            : applicationPlan.phasePlan?.phase === "resolve"
              ? "resolution"
              : "application/cast",
          spellId: spell?.id,
          spellName: spell?.displayName || spell?.name || intent.name,
          instanceId,
          slotLevel: intent.persistedCastContext?.slotLevel || castContext?.slotLevel,
          phase: applicationPlan.phasePlan?.phase || intent.persistedCastContext?.phase,
          casterId,
          casterName,
          targetIds: intent.subjects,
          actionId: castContext?.actionId || intent.persistedCastContext?.actionId,
          actionLabel: applicationPlan.historyLabel,
          concentrationAction: intent.wantsConcentration
            ? applicationPlan.concentrationAction
            : undefined,
          concentrationInstanceId: instanceId,
          attackOutcome: intent.attackOutcome || undefined,
          damageRoll: initialDamage ? initialDamageMutation.applied : undefined,
          outcomes: intent.saveOutcomes,
          targets: initialDamageMutation.targets.length
            ? initialDamageMutation.targets
            : intent.subjects,
          ...(initialDamage
            ? {
              initialDamage: {
                dice: initialDamage.dice,
                type: initialDamage.type,
                amount: initialDamageMutation.applied,
                targets: initialDamageMutation.targets,
              },
            }
            : {}),
          ...(Object.keys(intent.saveOutcomes || {}).length
            ? { saveOutcomes: intent.saveOutcomes }
            : {}),
          ...(banishmentEligibleTargetIds !== null
            ? { banishmentEligibleTargetIds }
            : {}),
        }), castCost),
      },
    },
    ...(sceneIdentity ? { sceneIdentity } : {}),
    ...(commandId ? { commandId } : {}),
  });
  requireAppliedEffectsMutation(mutation);
  const changedIds = mutation.changedIds;
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory([...changedIds], {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  // Backlash is committed with the hold. Project that same damage after the new concentration exists.
  const backlash = !mutation.duplicate && intent.persistedCastContext?.readied
    && applicationOperations.find(op => op?.type === "hp:set" && op.overchannel)?.updates?.find(u => u.itemId === casterId);
  if (backlash) {
    const current = () => typeof isCurrent !== "function" || sceneEpoch == null || isCurrent(sceneEpoch);
    try {
      const [{ postBossDamage }, [item]] = await Promise.all([
        import("./bossActionExecution.js"), OBR.scene.items.getItems([casterId]),
      ]);
      if (item && current()) {
        const change = { changed: true, requested: backlash.hpIntent.amount, afterHP: backlash.hp,
          hpMax: backlash.hpMax, afterTempHp: backlash.tempHp };
        const warnings = await postBossDamage({ item, change, result: mutation, sceneEpoch, sceneIdentity, isCurrent: current });
        for (const warning of warnings) console.warn("[spell] overchannel:", warning);
      }
    } catch (error) {
      console.warn("[spell] overchannel:", error?.message || error);
    }
    if (!current()) return attachSpellExecutionHistory([...changedIds], { ...mutation, stale: true, postCommitPending: true });
  }
  // Only on the creatures the spell reached (29/11): never on a missed attack, nor on a creature whose passed save left it
  // as it was (a save-or-suck: the command changed nothing on it); a passed save with half damage still shows.
  const changedTargetIds = new Set(changedIds || []);
  const visualTargetIds = intent.attackOutcome === "miss" ? [] : (targetIds || []).filter((targetId) => (
    intent.saveOutcomes?.[targetId] !== "passed" || changedTargetIds.has(targetId)
  ));
  let healingStart;
  const healing = classHealingVisuals({
    casterId, entries: castHealing.entries, healer: castHealing.healer, primaryIds: visualTargetIds,
    mutation, eventId: instanceId, sceneEpoch,
  });
  const ensnaring = spell?.id === "phb2014-colpo-intrappolante";
  const resolvingSnare = ensnaring && applicationPlan.phasePlan?.phase === "resolve";
  const element = directionFor(spell?.id)?.elemental === true;
  // A ray, an arrow or a lash shows where it goes, also when it misses or the save holds.
  const catalogue = directionFor(spell?.id)?.catalogue === true;
  const attempt = (element && directionFor(spell.id).attempt === true) || (catalogue && directionFor(spell.id).attempts);
  const outcomes = { ...(attempt && intent.attackOutcome ? Object.fromEntries((targetIds || []).map(id => [id, intent.attackOutcome])) : {}), ...intent.saveOutcomes };
  const smite = ["smite","wrath","thunder","brand"].includes(directionFor(spell?.id)?.encounter);
  const strike = (smite || spell.id==="phb2014-punizione-accecante") && applicationPlan.phasePlan?.phase === "resolve";
  if (!(spell.id==="mislead" && packPlacement) && !strike && !mutation.duplicate && !resolvingSnare && (applicationPlan.phasePlan?.phase !== "prepare" || ensnaring || smite || element || catalogue) && !boardTokenRule
    && (attempt || ((visualTargetIds.length || !(targetIds || []).length || smite) && intent.attackOutcome !== "miss"))) {
    healingStart = emitMatchedSpellVisual({
      spellId: spell?.id,
      casterId,
      targetIds: attempt ? targetIds || [] : visualTargetIds,
      ...(directionFor(spell?.id)?.party ? {
        facts: {
          outcomes,
          affected: visualTargetIds, ...(attempt ? { damaged: struckTargets(initialDamageMutation.targets) } : {}),
          ...(spell.id === "protection-from-poison" ? {
            cleansed: castCleanseOperations.flatMap(op => (op.removals || []).map(r => r.itemId)),
          } : {}),
          ...(spell.id === "mislead" ? { doubleOrigin: intent.persistedCastContext?.doubleOrigin } : {}),
          healed: castHealing.operations.flatMap(op => op.updates.map(u => u.itemId)),
          ...(catalogue ? catalogueFacts({ spellId: spell.id, instanceId, casterId, targetIds, outcomes }, mutation) : {}),
        },
        placementChoice: intent.persistedCastContext?.choiceValue || intent.persistedCastContext?.choice || castContext?.choiceValue
          || (["xanathar-assorbire-elementi","phb2014-arma-elementale","xanathar-guardiano-della-natura"].includes(spell.id) ? selectedChoice : ""),
      } : {}),
      impactIds: mutation.duplicate ? [] : [...struckTargets(initialDamageMutation.targets),
        ...visualTargetIds.filter(id => ["hit", "critical"].includes(intent.attackOutcome) || intent.saveOutcomes?.[id] === "failed")],
      eventId: instanceId,
      lifecycleId: instanceId,
      sceneEpoch: matchedVisualSceneEpoch,
    }).catch((error) => {
      console.warn("[spell] matched visual:", error?.message || error);
    });
    if (!mutation.stale && !mutation.postCommitPending && applicationPlan.phasePlan?.phase !== "prepare"
      && !intent.persistedCastContext?.readied && intent.attackOutcome !== "miss") {
      watchCastCue(spell.id, commandId || instanceId, healingStart, [casterId, ...(attempt ? targetIds || [] : visualTargetIds)]);
    }
  }
  if (healing.length) sendClassHealing(emitMatchedClassFeatureVisual, healing, healingStart, directionFor(spell?.id));
  await refreshConditionLabels(changedIds);
  if (typeof isCurrent === "function" && sceneEpoch != null && !isCurrent(sceneEpoch)) {
    return attachSpellExecutionHistory([...changedIds], {
      ...mutation,
      stale: true,
      postCommitPending: true,
    });
  }
  return attachSpellExecutionHistory([...changedIds], mutation);
}
