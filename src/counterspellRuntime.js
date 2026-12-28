// Counterspell's cast from its popup (counterspell.html): the ordinary recorded cast (spellCastRecord.js) with what
// it spends (the slot or the quick action's use, spellSlotSpendCore.js), the reaction (spellReactionCore.js) and,
// when the spell is countered, the slot the countered caster loses, in one command and one Undo.
import { reactionTurn } from "./spellReactionResume.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { endSurgeVeil } from "./wildMagicInvisibility.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { wildCastBlock } from "./druidCasting.js";
import { theftCastingBlock } from "./spellTheft.js";
import { getSpellDefinition } from "./spells-srd.js";
import { sanitizeQuickActions } from "./quickActionsCore.js";
import { transpositionRecharge } from "./wizardConjuration.js";
import { resolveWard } from "./wizardWard.js";
import { resolveDivination } from "./wizardDivination.js";
import { planSpellCastCost, spellSlotChoices } from "./spellSlotSpendCore.js";
import { planSpeciesSpellCost, speciesSpellActionId, speciesSpellCast } from "./speciesInnateSpellCore.js";
import { planSpellReactionSpend } from "./spellReactionCore.js";
import { executeSpellCastRecord } from "./spellCastRecord.js";
import { getEffectsMutationSceneContext } from "./effectsMutations.js";
import { measureItems } from "./distance3d.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import {
  COUNTERSPELL_BASE_LEVEL,
  COUNTERSPELL_OUTCOMES,
  COUNTERSPELL_SPELL_ID,
  planCounterspellContext,
} from "./counterspellCore.js";

const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;

const metaOf = (item) => item?.metadata?.[META_KEY] || {};

// The interrupted cast and the reaction share a single History entry. Re-read the grant
// on the target, including the selected ki level or the second debit for Pact/Arcanum.
export function counteredFeatureCost(target, featureId, spellId, slotLevel) {
  const meta = metaOf(target);
  const card = meta.initiativeCard || {};
  const resources = meta.classFeatureState?.resources;
  const cast = target && spellId && speciesSpellCast({
    actionId:speciesSpellActionId(featureId), card, resources, spellId, slotLevel
  });
  if (!cast || cast.slotLevel !== slotLevel) {
    return {exhausted:true, message:"Lancio della capacità non più disponibile."};
  }
  return planSpeciesSpellCost({cast,sourceId:target.id,card,resources});
}

function quickActionOf(caster, quickActionId) {
  const id = String(quickActionId || "").trim();
  if (!id) return null;
  return sanitizeQuickActions(metaOf(caster).initiativeCard?.quickActions, { limit: 64, attackLimit: 64 })
    .find((action) => action.id === id && action.spellId === COUNTERSPELL_SPELL_ID) || null;
}

// The slots the caster can counter with: its own, from the 3rd level up, then Pact Magic; a caster without slots
// (a monster, an NPC) picks the level it casts at, spending nothing.
export function counterspellSlotOptions(caster) {
  const card = metaOf(caster).initiativeCard || {};
  const choices = spellSlotChoices({
    card,spellId:COUNTERSPELL_SPELL_ID,
    characterBuild: card.characterBuild,
    resources: metaOf(caster).classFeatureState?.resources,
    spellLevel: COUNTERSPELL_BASE_LEVEL,
  });
  if (choices.length) {
    return [
      ...choices.map((choice) => ({
        value: choice.value, source: choice.pact ? "pact" : "", level: choice.level, label: choice.label, available: !!choice.benefit || choice.current > 0,
      })),
      { value: "none", source: "none", level: COUNTERSPELL_BASE_LEVEL, label: "Senza slot (3°)", available: true },
    ];
  }
  return [3, 4, 5, 6, 7, 8, 9].map((level) => ({ value: `free-${level}`, source: "none", level, label: `${level}° livello`, available: true }));
}

// The creatures the caster may be countering, nearest first, with their distance in the scene's unit.
export async function loadCounterspellScene(casterId) {
  const [items, dpi, scale] = await Promise.all([
    OBR.scene.items.getItems().catch(() => []),
    OBR.scene.grid.getDpi().catch(() => 1),
    OBR.scene.grid.getScale().catch(() => ({ parsed: { multiplier: 1, unit: "" } })),
  ]);
  const caster = items.find((item) => item.id === casterId) || null;
  const unit = String(scale?.parsed?.unit || "").trim();
  const context = { dpi: Math.max(1, Number(dpi) || 1), multiplier: Math.max(0, Number(scale?.parsed?.multiplier) || 1), spellRange: true };
  const rangeLimit = /^(ft|feet|piedi)/iu.test(unit) ? 60 : 18;
  const candidates = items
    .filter((item) => item.id !== casterId && item.layer === "CHARACTER" && !item.attachedTo && item.metadata?.[META_KEY])
    .map((item) => {
      let distance = null;
      try { distance = caster ? Math.round(measureItems(caster, item, context).spatial * 10) / 10 : null; } catch {}
      return { item, distance, inRange: distance === null || distance <= rangeLimit, inInitiative: metaOf(item).inInitiative === true };
    })
    .sort((left, right) => Number(right.inInitiative) - Number(left.inInitiative)
      || (left.distance ?? Infinity) - (right.distance ?? Infinity));
  return { caster, candidates, unit, rangeLimit };
}

/**
 * Casts Counterspell. selection: { casterId, quickActionId, slot: one of counterspellSlotOptions, targetId, spell,
 * spellName, spellLevel, checkResult, checkTotal, spendTargetSlot }. confirm(question) is asked when nothing is left
 * to spend or the reaction is already used. Returns { status: "cast" | "cancelled" | "invalid", message, context }.
 */
export async function castCounterspell(selection = {}, { confirm = () => false } = {}) {
  const sceneEpoch = currentSceneEpoch();
  const casterId = String(selection.casterId || "").trim();
  const targetId = String(selection.targetId || "").trim();
  const [caster, target] = await Promise.all([
    OBR.scene.items.getItems([casterId]).then((items) => items[0] || null),
    targetId ? OBR.scene.items.getItems([targetId]).then((items) => items[0] || null) : Promise.resolve(null),
  ]);
  if (targetId && !target) return { status: "invalid", message: "Bersaglio non disponibile." };
  if (!caster) return { status: "invalid", message: "Il lanciatore non è più sulla scena." };
  const card = metaOf(caster).initiativeCard || {};
  const block = rageCastingBlock(metaOf(caster)) || theftCastingBlock(metaOf(caster),COUNTERSPELL_SPELL_ID) || wildCastBlock(metaOf(caster),COUNTERSPELL_SPELL_ID);
  if (block) return { status:"invalid", message:block };
  const slot = selection.slot || { source: "none", level: COUNTERSPELL_BASE_LEVEL };
  const cost = planSpellCastCost({
    card,spellId:COUNTERSPELL_SPELL_ID,
    action: quickActionOf(caster, selection.quickActionId),
    sourceId: caster.id,
    characterBuild: card.characterBuild,
    abilityModifiers: card.abilityModifiers || null,
    resources: metaOf(caster).classFeatureState?.resources,
    spellLevel: COUNTERSPELL_BASE_LEVEL,
    slotLevel: slot.level,
    source: slot.source,
    phase: "cast",
  });
  const slotLevel = cost.slotLevel ?? slot.level ?? COUNTERSPELL_BASE_LEVEL;

  // The countered caster's slot: spent only when its spell is countered, and only when the plugin tracks its slots.
  const targetCard = metaOf(target).initiativeCard || {};
  const preview = planCounterspellContext({ ...selection, target, slotLevel });
  if (!preview.ok) return { status: "invalid", message: preview.error };
  const countered = preview.context.outcome === COUNTERSPELL_OUTCOMES.COUNTERED;
  const grantCost = countered && selection.targetFeatureId
    ? counteredFeatureCost(target,selection.targetFeatureId,selection.spell?.id,preview.context.spellLevel)
    : null;
  if (grantCost?.exhausted) return {status:"invalid",message:grantCost.message};
  let targetCost = grantCost || (target && countered && selection.spendTargetSlot !== false && preview.context.spellLevel >= 1
    ? planSpellCastCost({
      card:targetCard,spellId:selection.spell?.id,
      sourceId: target.id,
      characterBuild: targetCard.characterBuild,
      abilityModifiers: targetCard.abilityModifiers || null,
      resources: metaOf(target).classFeatureState?.resources,
      spellLevel: selection.spell?.level || preview.context.spellLevel,
      slotLevel: preview.context.spellLevel,
      phase: "cast",
    })
    : null);

  const before = (await OBR.scene.getMetadata())?.[STATE_KEY];
  const turn = reactionTurn(before);
  const expired = { status: "cancelled", message: "Reazione scaduta." };
  if (selection.expectedTurn && turn !== selection.expectedTurn) return expired;
  const declined = async () => reactionTurn((await OBR.scene.getMetadata())?.[STATE_KEY]) === turn
    ? { status: "cancelled", message: "Lancio annullato." } : expired;
  const context = { actorId: casterId, targetIds: targetId ? [targetId] : [],
    subject: ["Controincantesimo", target?.name].filter(Boolean).join(" → ") };
  if (cost.exhausted && !await confirm({ ...context, title: cost.message,
    action: /slot/i.test(cost.message) ? "Lancia senza slot" : "Lancia comunque" })) {
    return declined();
  }
  const reaction = planSpellReactionSpend({ spellId: COUNTERSPELL_SPELL_ID, caster, initiativeState: before });
  if (reaction.alreadyUsed && !await confirm({ ...context, title: "Reazione già usata", action: "Lancia comunque" })) {
    return declined();
  }
  if (targetCost) {
    targetCost=await resolveDivination(metaOf(target),selection.spell,targetCost,
      question=>confirm({...context,...question,actorId:target.id,targetIds:[caster.id],subject:selection.spell?.displayName}));
    if (!targetCost) return declined();
  }
  const ownWard=await resolveWard(caster,getSpellDefinition(COUNTERSPELL_SPELL_ID),slotLevel,
    question=>confirm({...context,...question}));
  if (!ownWard) return declined();
  const targetWard=countered && target
    ? await resolveWard(target,selection.spell,preview.context.spellLevel,question=>confirm({
      ...context,...question,actorId:target.id,targetIds:[caster.id],subject:selection.spell?.displayName,
    })) : {};
  if (!targetWard) return declined();
  const targetOperation = targetCost?.operation
    ? { ...targetCost.operation, operationId: `${targetCost.operation.operationId}:countered` }
    : null;
  const planned = planCounterspellContext({
    ...selection, target, slotLevel, targetSlot: targetOperation ? targetCost.spent : "",
  });
  if (cost.exhausted || reaction.alreadyUsed || targetCost?.recovery || ownWard.choice!==undefined || targetWard.choice!==undefined) {
    const now = (await OBR.scene.getMetadata())?.[STATE_KEY];
    if (reactionTurn(now) !== turn) return expired;
  }
  if (!isCurrentSceneEpoch(sceneEpoch)) return { status: "cancelled", message: "Scena cambiata." };
  const sceneContext = await getEffectsMutationSceneContext({});
  await executeSpellCastRecord({
    spell: getSpellDefinition(COUNTERSPELL_SPELL_ID),
    casterId: caster.id,
    casterName: caster.name || "",
    targetIds: target ? [target.id] : [],
    castContext: { slotLevel, counterspell: planned.context },
    sceneEpoch,
    isCurrent: isCurrentSceneEpoch,
    sceneIdentity: sceneContext.sceneIdentity,
    commandId: sceneContext.commandId,
    extraOperations: [...endSurgeVeil(caster), ...endSurgeVeil(target), ...(cost.operation ? [cost.operation] : []), ...reaction.operations, ...[ownWard.operation, targetWard.operation,
      countered && target && transpositionRecharge(target,selection.spell), targetOperation, targetCost?.slotOperation, targetCost?.recovery, targetCost?.counterOperation].filter(Boolean)],
    castCost: cost.spent,
  });
  const spent = [cost.spent, reaction.applies && !reaction.alreadyUsed ? "reazione" : "", planned.context.targetSlot
    ? `${planned.context.targetName}: ${planned.context.targetSlot}` : ""].filter(Boolean);
  return {
    status: "cast",
    context: planned.context,
    message: `${countered ? "Incantesimo annullato" : "Controincantesimo non riuscito"}${spent.length ? ` · speso: ${spent.join(", ")}` : ""}.`,
  };
}
