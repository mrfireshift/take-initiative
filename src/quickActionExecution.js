import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { wildCastBlock } from "./druidCasting.js";
import { theftCastingBlock } from "./spellTheft.js";
import { sanitizeQuickAction } from "./quickActionsCore.js";
import {
  buildDirectQuickActionConditionRequest,
} from "./quickActionConditionExecutionCore.js";
import {
  buildQuickActionSpellLaunchPlan,
  quickActionConcentrationNames,
} from "./quickActionSpellExecutionCore.js";
import { executeConditionApplication } from "./conditionApplicationExecutor.js";
import {
  executeSpellApplication,
  getCurrentSpellAppliedAt,
} from "./spellApplicationExecutor.js";
import { findActiveSpellConcentration } from "./spellCastPhaseCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { executeSpellUnifiedArea } from "./spellUnifiedAreaAdapter.js";
import { executeSpellUnifiedLifecycle } from "./spellUnifiedLifecycleAdapter.js";
import {
  getSpellAreaSpatialValidation,
  validateSpellAreaSceneSpatial,
  validateSpellCasterRange,
} from "./spellUnifiedPanelSceneProvider.js";
import { getSpellDefinition } from "./spells-srd.js";
import { transpositionRecharge } from "./wizardConjuration.js";
import { resolveWard } from "./wizardWard.js";
import { resolveDivination } from "./wizardDivination.js";
import { nextSpellSlotUp, planSpellCastCost } from "./spellSlotSpendCore.js";
import { planSpellReactionSpend } from "./spellReactionCore.js";

const META_KEY = `${ID}/meta`;

export async function executeDirectQuickAction({
  action = null,
  sourceItem = null,
  selectedTargetIds = null,
  confirmConcentration = null,
  // Asked when the caster has spell slots but none left for this cast: true casts with the next slot up when the
  // context names one (upcastLevel), without spending one otherwise.
  confirmSpellSlot = null,
} = {}) {
  const sceneEpoch = currentSceneEpoch();
  const normalized = sanitizeQuickAction(action);
  // An attack always needs the GM's outcome and damage: it is resolved in its own console.
  if (normalized?.kind === "attack") {
    return { mode: "review", kind: "attack", reason: "attack-requires-resolution" };
  }
  const resolvedSelectedTargetIds = normalized?.targetMode === "selection"
    ? Array.isArray(selectedTargetIds)
      ? selectedTargetIds
      : await OBR.player.getSelection().catch(() => [])
    : [];
  const buildArgs = {
    action,
    sourceId: sourceItem?.id,
    selectedTargetIds: resolvedSelectedTargetIds,
  };
  const decision = normalized?.kind === "condition"
    ? buildDirectQuickActionConditionRequest(buildArgs)
    : buildQuickActionSpellLaunchPlan(buildArgs);
  if (decision.mode !== "direct") return decision;

  const validationTargetIds = decision.kind === "spell"
    ? decision.session.targetIds
    : normalized?.targetMode === "selection"
      ? resolvedSelectedTargetIds
      : decision.request.targetIds;
  const requestedItemIds = Array.from(new Set([
    sourceItem?.id,
    ...validationTargetIds,
  ].filter(Boolean)));
  const freshItems = await OBR.scene.items
    .getItems(requestedItemIds)
    .catch(() => []);
  const freshById = new Map(freshItems.map((item) => [item.id, item]));
  const freshSource = freshById.get(sourceItem?.id);
  if (!freshSource) throw new Error("quick-action-source-missing");
  const block = decision.kind==="spell" && (rageCastingBlock(freshSource.metadata?.[META_KEY])
    || theftCastingBlock(freshSource.metadata?.[META_KEY],normalized?.spellId) || wildCastBlock(freshSource.metadata?.[META_KEY],normalized?.spellId));
  if (block) throw new Error(block);
  if (
    normalized?.targetMode === "selection"
    && validationTargetIds.some((id) => {
      const target = freshById.get(id);
      return !target
        || target.layer !== "CHARACTER"
        || target.metadata?.[META_KEY]?.inInitiative !== true;
    })
  ) {
    // The panel reviews it: the route goes with the decision, as for every other review.
    return {
      ...decision,
      mode: "review",
      reason: "target-invalid",
      ...(decision.fallbackRoute ? { route: decision.fallbackRoute } : {}),
    };
  }

  const spell = decision.kind === "spell"
    ? getSpellDefinition(decision.spellId)
    : null;
  const context = {
    actorId: freshSource.id, targetIds: validationTargetIds,
    checkSelection: normalized?.targetMode === "selection" && !Array.isArray(selectedTargetIds),
    spell: spell?.displayName || spell?.name || decision.spellId,
  };
  const concentrationNames = decision.kind === "spell" && decision.replacesConcentration
    ? quickActionConcentrationNames(freshSource)
    : [];
  if (concentrationNames.length) {
    const message = [
      `${freshSource.name || "Il personaggio"} sta già mantenendo la concentrazione su`,
      concentrationNames.join(", "),
      `Lanciare ${spell?.displayName || spell?.name || decision.spellId} la sostituirà. Continuare?`,
    ].join("\n\n");
    const confirmed = typeof confirmConcentration === "function"
      ? await confirmConcentration(message, concentrationNames, context)
      : false;
    if (!confirmed) {
      return {
        ...decision,
        mode: "cancelled",
        reason: "concentration-replacement-cancelled",
      };
    }
  }

  if (decision.kind === "condition") {
    const appliedAt = await getCurrentSpellAppliedAt();
    const changedIds = await executeConditionApplication({
      ...decision.request,
      appliedAt,
      sourceName: freshSource.name || "",
    });
    return { ...decision, mode: "executed", changedIds };
  }

  // The cost of the cast (spellSlotSpendCore.js): a spell slot, a use of the action's own counter, or nothing;
  // spent in the spell's own command, so one Undo gives both back. A Pact Magic slot casts at its own level.
  const sourceMeta = freshSource.metadata?.[META_KEY] || {};
  const cost = planSpellCastCost({
    card:sourceMeta.initiativeCard,spellId:spell?.id,
    action: normalized,
    sourceId: freshSource.id,
    characterBuild: sourceMeta.initiativeCard?.characterBuild,
    abilityModifiers: sourceMeta.initiativeCard?.abilityModifiers || null,
    resources: sourceMeta.classFeatureState?.resources,
    spellLevel: spell?.level,
    slotLevel: decision.session?.slotLevel,
    phase: decision.session?.phase,
  });
  const upcast = cost.exhausted && normalized?.cost !== "uses" ? nextSpellSlotUp({
    characterBuild: sourceMeta.initiativeCard?.characterBuild,
    resources: sourceMeta.classFeatureState?.resources,
    spellLevel: spell?.level,
    slotLevel: decision.session?.slotLevel,
  }) : null;
  if (upcast) {
    const confirmed = typeof confirmSpellSlot === "function"
      ? await confirmSpellSlot(`${cost.message}\n\nUsare uno slot di ${upcast.level}° livello?`, {
        ...context, reason: cost.message, upcastLevel: upcast.level,
      })
      : false;
    if (!confirmed) return { ...decision, mode: "cancelled", reason: "spell-slot-cancelled" };
    // Planned again at that level: its targets, duration and dice are the higher slot's. The concentration was asked.
    return executeDirectQuickAction({
      action: { ...normalized, slotLevel: upcast.level },
      sourceItem,
      selectedTargetIds: resolvedSelectedTargetIds,
      confirmConcentration: async () => true,
      confirmSpellSlot,
    });
  }
  if (cost.exhausted) {
    const message = `${cost.message}\n\nLanciare comunque ${spell?.displayName || spell?.name || decision.spellId} senza spenderlo?`;
    const confirmed = typeof confirmSpellSlot === "function"
      ? await confirmSpellSlot(message, { ...context, reason: cost.message })
      : false;
    if (!confirmed) {
      return { ...decision, mode: "cancelled", reason: "spell-slot-cancelled" };
    }
  }
  // A reaction spell spends the caster's reaction with its slot (spellReactionCore.js), in combat only; when it is
  // already used, the GM confirms as for a missing slot.
  const sceneMetadata = await Promise.resolve().then(() => OBR.scene.getMetadata()).catch(() => ({}));
  const reaction = planSpellReactionSpend({
    spellId: decision.spellId,
    caster: freshSource,
    initiativeState: sceneMetadata?.[`${ID}/state`],
  });
  if (reaction.alreadyUsed) {
    const message = `${reaction.message}\n\nLanciare comunque ${spell?.displayName || spell?.name || decision.spellId}?`;
    const confirmed = typeof confirmSpellSlot === "function"
      ? await confirmSpellSlot(message, { ...context, reaction: true })
      : false;
    if (!confirmed) {
      return { ...decision, mode: "cancelled", reason: "spell-reaction-cancelled" };
    }
  }
  const paid=await resolveDivination(sourceMeta,spell,cost,async question=>{
    const {askGame}=await import("./gameQuestion.js");
    return askGame(OBR,{...context,...question,subject:context.spell,current:()=>isCurrentSceneEpoch(sceneEpoch)});
  });
  if (!paid) return {...decision,mode:"cancelled",reason:"spell-slot-cancelled"};
  const ward=await resolveWard(freshSource,spell,paid.slotLevel ?? decision.session?.slotLevel,async question=>{
    const {askGame}=await import("./gameQuestion.js");
    return askGame(OBR,{...context,...question,subject:context.spell,current:()=>isCurrentSceneEpoch(sceneEpoch)});
  });
  if (!ward) return {...decision,mode:"cancelled",reason:"spell-slot-cancelled"};
  const extraOperations = [paid.operation,paid.recovery,ward.operation,transpositionRecharge(freshSource,spell),...reaction.operations].filter(Boolean);
  const spellCost = paid.spent;
  const session = cost.slotLevel !== null && cost.slotLevel !== decision.session?.slotLevel
    ? {
      ...decision.session,
      slotLevel: cost.slotLevel,
      castContext: { ...(decision.session?.castContext || {}), slotLevel: cost.slotLevel },
    }
    : decision.session;

  if (decision.areaExecution === true) {
    const areaResult = await executeSpellUnifiedArea({
      contract: decision.contract,
      session,
      source: { sceneEpoch },
      runtime: {
        spell,
        sceneEpoch,
        isCurrent: isCurrentSceneEpoch,
        getSpatialValidation: (input) => getSpellAreaSpatialValidation(OBR, input),
        validateSpatial: (input) => validateSpellAreaSceneSpatial(OBR, input),
        getInitiativeActorId: async () => (await getCurrentSpellAppliedAt())?.actorId || null,
        extraOperations,
        castCost: spellCost,
      },
    });
    if (areaResult.status === "rejected") {
      return {
        ...decision,
        mode: "review",
        reason: areaResult.errors?.[0]?.code || "area-session-incomplete",
        route: decision.fallbackRoute,
        areaResult,
      };
    }
    if (areaResult.status === "failed") {
      throw new Error(areaResult.errors?.[0]?.code || "quick-action-area-spell-failed");
    }
    return {
      ...decision,
      mode: "executed",
      changedIds: areaResult.changedIds,
      areaResult,
      spellCost,
    };
  }

  const appliedAt = await getCurrentSpellAppliedAt();

  const lifecycleResult = await executeSpellUnifiedLifecycle({
    contract: decision.contract,
    session,
    runtime: {
      spell,
      appliedAt,
      sceneEpoch,
      visualSceneEpoch: sceneEpoch,
      isCurrent: isCurrentSceneEpoch,
      casterName: freshSource.name || "",
      resolveActiveConcentration: async () => findActiveSpellConcentration(
        freshSource.metadata?.[META_KEY]?.[`${ID}/concentration`],
        spell,
      ),
      executor: executeSpellApplication,
      validateCasterRange: (input) => validateSpellCasterRange(OBR, input),
      extraOperations,
      castCost: spellCost,
    },
  });
  if (lifecycleResult.status === "rejected") {
    return {
      ...decision,
      mode: "review",
      reason: lifecycleResult.error?.code || "session-incomplete",
      route: decision.fallbackRoute,
      lifecycleResult,
    };
  }
  if (lifecycleResult.status === "failed") {
    throw new Error(lifecycleResult.error?.code || "quick-action-spell-failed");
  }
  if (lifecycleResult.status === "noop") {
    return {
      ...decision,
      mode: "review",
      reason: lifecycleResult.reason || "spell-resolution-noop",
      route: decision.fallbackRoute,
      lifecycleResult,
    };
  }
  return {
    ...decision,
    mode: "executed",
    changedIds: lifecycleResult.changedIds,
    lifecycleResult,
    spellCost,
    // A spell the plugin does not automate: its cast is recorded, the table resolves it.
    ...(decision.recordOnly ? { recorded: true } : {}),
  };
}
