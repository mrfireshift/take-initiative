// Avvisi di reazione, lots R2b, R3a and R3b (docs/STUDIO_AVVISI_REAZIONE.md): Usa on a class feature used with a
// reaction, through the flows the plugin already has (classFeatureRuntime.js).
// - useReactionFeature (R2b, R3a): a feature with a resource spends one use of it with the reaction, in one command
//   (adjustClassFeatureResource, as the card's spend); a feature without one marks only "Reazione usata"
//   (useClassFeatureReaction, as the attack console's "Usa reazione"). The effect stays at the table.
//   visualTargetIds: the creature the reaction answers, for its clips alone.
// - planReactionFeatureSpend (R3b, decision E3): the same reaction and resource as operations for the attack's own
//   command, read again at the commit, so that one Undo gives back the damage, the reaction and the resource.
import { sharedBond } from "./clericPeace.js";
import { ARCANE_DEFLECTION, ILLUSORY_SELF } from "./wizardOptions.js";
import { HAWK_SPIRIT } from "./druidOptions.js";
import { GRAVE_SENTINEL, WARDING_FLARE, TEMPEST_WRATH } from "./clericOptions.js";
import { classFeatureResourceStatus, getClassFeatureDefinition, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { GLORIOUS } from "./paladinGlory.js";
import { TAIL } from "./beastForm.js";
import { TEMPEST_FURY } from "./sorcererOptions.js";
import { VIOLENT } from "./paladinRedemption.js";
import { STORM_FURY } from "./stormHerald.js";
import { spiritBlocker } from "./ancestralGuardian.js";
import { projectableWard, wardRecipient } from "./projectedWard.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { creatureCanReact } from "./reactionCandidatesCore.js";
import { psiDie } from "./psiWarrior.js";
import { characterClassLevel } from "./classFeatureCore.js";
import { speciesReductionRange } from "./speciesHpTraitCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { warlockPact } from "./warlockPact.js";
import { signed } from "./warlockLinks.js";
import { DISPERSE } from "./rangerSwarm.js";
import { planReactionSpend, reactionAppliedAt } from "./reactionTrackerCore.js";
import { songDefenseSlots } from "./wizardSongDefense.js";
import { spellSlotSpendOperation } from "./spellSlotSpendCore.js";
import { bastionReduction, bastionSpend } from "./bastionDamage.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { validEnergy } from "./monkAstral.js";
import { SHIELD } from "./monkOptions.js";
import { ID } from "./constants.js";

const META_KEY = `${ID}/meta`;
const text = (value) => String(value ?? "").trim();

export async function useRedirect(candidate,api) {
  const [{loadReactionSceneContext},{redirectChoices,reactionCandidates,tideChoices}] = await Promise.all([
    import("./reactionSceneContext.js"),import("./reactionCandidatesCore.js"),
  ]);
  const context = await loadReactionSceneContext(api);
  const {reactorId,attackerId,redirectId,featureId} = candidate;
  if (candidate.reactionId==="instinctive-charm") {
    const {useClassFeatureReaction}=await import("./classFeatureRuntime.js");
    if (featureId!=="mago-scuola-di-ammaliamento-fascino-istintivo") return {ok:false,message:"Capacità cambiata."};
    try {
      const {confirmRedirect}=await useClassFeatureReaction({sourceId:reactorId,featureId,attackerId,expectedTurn:candidate.expectedTurn,
        charmSave:candidate.charmSave,redirectId:redirectId || "",charmReach:candidate.charmReach});
      return {ok:true,confirmRedirect};
    } catch (error) { return {ok:false,message:error.message}; }
  }
  const cloud=candidate.reactionId==="cloud-rune";
  const misdirect=candidate.reactionId==="misdirection",tide=candidate.reactionId==="stand-against-the-tide";
  const from=cloud ? candidate.protectedId : reactorId;
  if (!from) return {ok:false,message:"Manca il bersaglio originale."};
  const event = {trigger:misdirect?"targeted":cloud?"hit":"miss",attackerId,targetIds:[from],range:"melee",attackRoll:true};
  const available = reactionCandidates(event,{...context,options:{actors:{pcs:true,npcs:true}}}).candidates
    .some(c=>c.reactionId===(tide?"stand-against-the-tide":misdirect?"misdirection":cloud?"cloud-rune":"redirect-attack") && c.reactorId===reactorId && c.featureId===featureId);
  const targets=tide?tideChoices(context.items,reactorId,attackerId,context.distance,candidate.reachFeet)
    :redirectChoices(context.items,reactorId,attackerId,context.distance,cloud?from:"");
  const target=targets.find(i=>i.id===redirectId);
  if (tide && (!available || !target)) return {ok:false,message:"Controlla ostilità, reazione e portata dell’attaccante."};
  if (!available || !target) return {ok:false,message:misdirect?"Verifica copertura, distanza entro 1,5 m e reazione.":cloud?"Controlla le due distanze di 9 m, reazione e usi della runa.":"Controlla distanza, reazione e ki disponibili."};
  return useReactionFeature({sourceId:reactorId,featureId,visualTargetIds:cloud?[attackerId,from,redirectId]:candidate.reactionId==="redirect-attack"?[attackerId,redirectId]:[redirectId]});
}

export async function useReactionFeature({ sourceId = "", featureId = "", expectedTurn, stormChoice = "", stormSave = "", wrath, protectedId, violentSave, violentDamage, tailRoll, tailTotal, glory, runtime = null, monster = false, label = "", visualTargetIds = null } = {}) {
  // Lot R4: a monster's reaction from its stat block: only its "Reazione usata".
  if (monster) return useMonsterReaction({ sourceId, label });
  const feature = getClassFeatureDefinition(text(featureId));
  if (!feature || !text(sourceId)) return { ok: false, message: "Capacità non disponibile." };
  const api = runtime || await import("./classFeatureRuntime.js");
  const cost = (Array.isArray(feature.resourceCosts) ? feature.resourceCosts : []).find((entry) => text(entry?.poolId));
  try {
    if (feature.id===ARCANE_DEFLECTION) {
      await api.useClassFeatureReaction({sourceId,featureId,expectedTurn,visualTargetIds});
      return {ok:true,feature,message:"Deviazione Arcana · +2 alla CA contro questo colpo."};
    }
    if (feature.id===HAWK_SPIRIT) {
      if (!protectedId || !visualTargetIds?.[0]) throw new Error("Verifica attaccante e bersaglio.");
      await api.useClassFeatureReaction({sourceId,featureId,visualTargetIds,protectedId});
      return {ok:true,feature,message:"Spirito Falco · vantaggio al tiro per colpire."};
    }
    if (feature.id===TEMPEST_WRATH && wrath)
      return {ok:true,feature,message:await api.tempestWrath(sourceId,visualTargetIds?.[0],wrath)};
    if ([GRAVE_SENTINEL,WARDING_FLARE,TEMPEST_WRATH].includes(feature.id)) {
      await api.useClassFeatureReaction({sourceId,featureId,...(visualTargetIds ? {visualTargetIds} : {}),
        ...(protectedId ? {protectedId} : {})});
      return {ok:true,feature,message:feature.name+" · reazione e uso segnati."};
    }
    if (feature.id===GLORIOUS && glory)
      return {ok:true,feature,...await api.gloriousDefense(sourceId,glory)};
    if (feature.id===TAIL) return {ok:true,feature,...await api.beastTailReaction(sourceId,visualTargetIds?.[0],tailRoll,tailTotal)};
    if (feature.id===VIOLENT) {
      const message=await api.rebukeViolent(sourceId,visualTargetIds?.[0],violentDamage,violentSave);
      return {ok:true,feature,message};
    }
    if (feature.id===TEMPEST_FURY)
      return {ok:true,feature,message:await api.resolveTempestFury(sourceId,visualTargetIds?.[0],stormSave)};
    if (feature.id === STORM_FURY) {
      const message=await api.resolveStormFury(sourceId,visualTargetIds?.[0],stormChoice,stormSave);
      return {ok:true,feature,message};
    }
    if (feature.id === SHIELD) {
      const amount = await api.sunShieldReaction(sourceId,visualTargetIds?.[0]);
      return {ok:true,feature,message:"Scudo Solare · "+amount+" danni radiosi."};
    }
    if (cost) {
      const amount = cost.variable === true ? 1 : Math.max(1, Math.floor(Number(cost.amount) || 1));
      await api.adjustClassFeatureResource(text(sourceId), text(cost.poolId), { delta: -amount },
        { featureId: feature.id, ...(feature.id===ILLUSORY_SELF?{expectedTurn}:{}), ...(visualTargetIds?.length ? { visualTargetIds } : {}) });
    } else {
      await api.useClassFeatureReaction({ sourceId: text(sourceId), featureId: feature.id, ...(visualTargetIds?.length ? { visualTargetIds } : {}) });
    }
  } catch (error) {
    return { ok: false, message: String(error?.message || error || "Reazione non registrata.") };
  }
  return { ok: true, feature, message: `${feature.name}: reazione${cost ? " e risorsa" : ""} segnate.` };
}

// Lot R4: a monster's reaction (Parry, a reaction after a hit): "Reazione usata", in combat only, in a command of its own.
async function useMonsterReaction({ sourceId = "", label = "" } = {}) {
  const id = text(sourceId);
  if (!id) return { ok: false, message: "Creatura non trovata." };
  try {
    const [{ default: OBR }, effects, conditions] = await Promise.all([import("@owlbear-rodeo/sdk"),
      import("./effectsMutations.js"), import("./conditions.js")]);
    const [[item], metadata] = await Promise.all([OBR.scene.items.getItems([id]), OBR.scene.getMetadata()]);
    if (!item) return { ok: false, message: "Creatura non trovata." };
    const name = text(item.name) || "La creatura";
    const spend = planReactionSpend({ casterId: item.id, casterName: name, conditions: item.metadata?.[META_KEY]?.conditions,
      initiativeState: metadata?.[`${ID}/state`] || null });
    if (spend.alreadyUsed) return { ok: false, message: spend.message };
    if (!spend.operations.length) return { ok: false, message: "Fuori dal combattimento: nessuna reazione da segnare." };
    const result = await effects.runEffectsMutation(spend.operations, { kind: "monster-reaction",
      label: `Reazione: ${text(label) || "mostro"} (${name})`, targetIds: [item.id] });
    effects.requireAppliedEffectsMutation(result);
    await conditions.refreshConditionLabels([item.id]);
  } catch (error) {
    return { ok: false, message: String(error?.message || error || "Reazione non registrata.") };
  }
  return { ok: true, feature: null, message: `${text(label) || "Reazione"}: reazione segnata.` };
}

/**
 * The operations a damage reaction adds to the attack's command (lot R3b): the reactor's "Reazione usata" (in combat
 * only, as every reaction) and one use of its feature's resource, or for Canzone di Difesa the slot of the level chosen
 * (decision E4). reactorItem: the creature read again at the commit; reaction: { reactionId, featureId, slotLevel }.
 * { ok, operations, message }: not ok when the feature left the sheet, the reaction is used or the resource is empty.
 */
import { beastHas, SUPERIOR_UA } from "./revisedBond.js";
export function planReactionFeatureSpend({ spiritContext=null, damageRecords=null, reactions=[],  reactorItem = null, reaction = {}, initiativeState = null, operationId = "" } = {}) {
  const name = text(reactorItem?.name) || "La creatura";
  if (reaction.reactionId===bastionReduction.id)
    return bastionSpend(reactorItem?.metadata?.[META_KEY],reactorItem?.id,reaction,reactions,damageRecords);
  reactions=reactions.filter(r=>r.reactionId!==bastionReduction.id);
  const entry = reactionTriggerEntry(reaction?.reactionId);
  // Lot R4: a monster's reaction (its stat block's Uncanny Dodge): only the reaction, no resource.
  if (entry?.source === "monster" && reactorItem?.id) {
    const meta = reactorItem.metadata?.[META_KEY] || {};
    const spend = planReactionSpend({ casterId: reactorItem.id, casterName: name, conditions: meta.conditions, initiativeState });
    if (spend.alreadyUsed) return { ok: false, operations: [], message: `${name} ha già usato la reazione: togli la riga.` };
    return { ok: true, operations: [...spend.operations], message: "" };
  }
  const feature = getClassFeatureDefinition(text(reaction?.featureId));
  if (!reactorItem?.id || !entry || !feature || !(entry.featureIds || []).includes(feature.id)) {
    return { ok: false, operations: [], message: `${name}: reazione non disponibile.` };
  }
  const meta = reactorItem.metadata?.[META_KEY] || {};
  const card = meta.initiativeCard || {};
  if (entry.id==="protective-bond") {
    const target=spiritContext?.items?.find(i=>i.id===reaction.targetId);
    const link=sharedBond(reactorItem,target,spiritContext?.distance,true);
    const fail=message=>({ok:false,operations:[],message});
    if (!link) return fail("Verifica il legame e la distanza fra i due partecipanti.");
    if (!creatureCanReact(reactorItem) || !initiativeState?.order?.length || reactions.filter(r=>r.reactorId===reactorItem.id).length>1)
      return fail("Verifica la reazione di chi protegge.");
    if (reactions.filter(r=>["protective-bond","aura-of-guardian"].includes(r.reactionId) && r.targetId===target.id).length>1 ||
      (damageRecords && !damageRecords.some(r=>r.id===target.id && r.reactionId===entry.id && r.reactorId===reactorItem.id && r.amount>0)))
      return fail("Serve un danno effettivo e un solo trasferimento per bersaglio.");
    const spend=planReactionSpend({casterId:reactorItem.id,casterName:name,conditions:meta.conditions,initiativeState});
    if (spend.alreadyUsed || !spend.operations.length) return fail("Reazione già usata.");
    return {ok:true,operations:spend.operations,message:"",bond:link};
  }
  if (entry.id==="aura-of-guardian") {
    const id=reactorItem.id;
    const target=spiritContext?.items?.find(i=>i.id===reaction.targetId);
    const meters=target && spiritContext.distance(reactorItem,target);
    const level=card.characterBuild?.find(c=>c.classId==="paladino")?.level;
    const radius=level>=18?9:3;
    if (!target || target.id===id || !Number.isFinite(meters) || meters>radius)
      return {ok:false,operations:[],message:"Aura del Guardiano richiede un’altra creatura entro "+radius+" m."};
    if (!creatureCanReact(reactorItem) || !initiativeState?.order?.length || reactions.filter(r=>r.reactorId===id).length>1)
      return {ok:false,operations:[],message:"Verifica la reazione del Paladino."};
    if (reactions.filter(r=>r.reactionId===entry.id && r.targetId===target.id).length>1 ||
      (damageRecords && !damageRecords.some(r=>r.id===target.id && r.reactionId===entry.id && r.reactorId===id && r.amount>0)))
      return {ok:false,operations:[],message:"Serve un danno effettivo e un solo Guardiano per bersaglio."};
  }
  if(entry.id==="chain-investment") {
    const {data,limit}=warlockPact(card);
    if(!creatureCanReact(reactorItem) || !signed(data,"familiar",reaction.targetId,limit) || reactions.filter(r=>r.reactorId===reactorItem.id).length>1)
      return {ok:false,operations:[],message:"Verifica il famiglio collegato e la reazione del Warlock."};
  }
  if (entry.id==="projected-ward") {
    const fail=message=>({ok:false,operations:[],message});
    const target=spiritContext?.items?.find(i=>i.id===reaction.targetId);
    if (!creatureCanReact(reactorItem) || !initiativeState?.order?.length || reaction.reactorId!==reactorItem.id ||
        reactions.filter(r=>r.reactorId===reactorItem.id).length>1) return fail("Verifica la reazione del Mago.");
    if (!canSeeForDodge(reactorItem) || !wardRecipient(reactorItem,target,spiritContext?.distance))
      return fail("Scegli un’altra creatura visibile entro 9 m.");
    const ward=projectableWard(reactorItem);
    if (!ward || reaction.amount!==ward.current) return fail("Verifica i PF dell’Interdizione Arcana.");
  }
  if (entry.id==="spirit-shield") {
    if (reactions.filter(r=>r.reactorId===reactorItem.id).length>1) return {ok:false,operations:[],message:"Una sola reazione disponibile."};
    const message=spiritBlocker(meta,reactorItem.id,reaction,spiritContext,damageRecords);
    if (message) return {ok:false,operations:[],message};
  }
  if (entry.id==="protective-field") {
    const bonus=abilityModifier(card.abilityModifiers,"int");
    const sides=psiDie(characterClassLevel(card.characterBuild,"guerriero"));
    const amount=Number(reaction.amount);
    if (!Number.isInteger(amount) || amount<1 || (bonus!==null && (!Number.isInteger(reaction.die)
      || reaction.die<1 || reaction.die>sides || amount!==Math.max(1,reaction.die+bonus))))
      return {ok:false,operations:[],message:"Verifica d"+sides+" e Intelligenza di Campo Protettivo."};
  }
  if (entry.id==="interception") {
    const bonus=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
    if (!bonus || !Number.isInteger(reaction.die) || reaction.die<1 || reaction.die>10 || Number(reaction.amount)!==reaction.die+bonus)
      return {ok:false,operations:[],message:"Verifica d10 e competenza di Intercettazione."};
  }
  if (entry.id==="deflect-energy" && !validEnergy(reactorItem,reaction,initiativeState?.round))
    return {ok:false,operations:[],message:"Verifica Corpo astrale e d10 di Deviare Energia."};
  if (feature.id===SUPERIOR_UA ? !beastHas(meta,SUPERIOR_UA) : !getEnabledClassFeatures(card).some((value) => value.id === feature.id)) {
    return { ok: false, operations: [], message: `${name}: ${feature.name} non è più nella scheda: togli la riga.` };
  }
  const spend = planReactionSpend({ casterId: reactorItem.id, casterName: name, conditions: meta.conditions, initiativeState });
  if (spend.alreadyUsed) return { ok: false, operations: [], message: `${name} ha già usato la reazione: togli la riga.` };
  if(feature.hpTrait?.kind==="reduce"){
    const range=speciesReductionRange(feature.hpTrait,card),amount=Number(reaction.amount);
    if(!creatureCanReact(reactorItem) || (reaction.targetId && reaction.targetId!==reactorItem.id)
      || (reaction.reactorId && reaction.reactorId!==reactorItem.id) || reactions.filter(r=>r.reactorId===reactorItem.id).length>1
      || (damageRecords && !damageRecords.some(r=>r.id===reactorItem.id && r.reactorId===reactorItem.id && r.reactionId===entry.id))
      || !Number.isInteger(amount) || !range || amount<range.min || amount>range.max)
      return {ok:false,operations:[],message:"Verifica il bersaglio, il totale della riduzione e la reazione."};
  }
  if (entry.id==="uncanny-dodge") {
    if (!creatureCanReact(reactorItem) || (reaction.targetId && reaction.targetId!==reactorItem.id)
      || (reaction.reactorId && reaction.reactorId!==reactorItem.id) || reactions.filter(r=>r.reactorId===reactorItem.id).length>1)
      return {ok:false,operations:[],message:"Schivata Prodigiosa non disponibile per questo bersaglio."};
    if (!canSeeForDodge(reactorItem))
      return {ok:false,operations:[],message:"Per Schivata Prodigiosa devi vedere chi attacca."};
  }
  const operations = [...spend.operations];
  const opId = text(operationId) || `damage-reaction:${reactorItem.id}:${entry.id}`;
  if (feature.id===DISPERSE) {
    const id=reactorItem.id;
    if (!creatureCanReact(reactorItem) || (reaction.targetId && reaction.targetId!==id) ||
        (reaction.reactorId && reaction.reactorId!==id) || reactions.filter(r=>r.reactorId===id).length>1)
      return {ok:false,operations:[],message:"Dispersione Brulicante protegge solo il Ranger con una reazione disponibile."};
    const appliedAt=reactionAppliedAt(initiativeState);
    operations.push({type:"condition:add",targetIds:[id],conditionName:"Dispersione Brulicante",
      instanceIds:{[id]:opId+":step"},options:{type:"automatic",effectId:DISPERSE,sourceId:id,sourceName:name,
        manualRemoval:true,appliedAt,effectDetail:"Scegli subito una casella libera visibile entro 9 m da Capacità in Attacchi o dalla scheda del Ranger.",
        expiry:appliedAt.actorId?{mode:"turn-end",actorId:appliedAt.actorId,actor:"source",remaining:1}:{mode:"manual"}}});
  }
  if (Number.isInteger(entry.effect?.perSlotLevel)) {
    const id=reactorItem.id;
    if (!creatureCanReact(reactorItem) || (reaction.targetId && reaction.targetId!==id) ||
        (reaction.reactorId && reaction.reactorId!==id) || reactions.filter(r=>r.reactorId===id).length>1 ||
        (damageRecords && !damageRecords.some(r=>r.id===id && r.reactorId===id && r.reactionId===entry.id && r.amount>0)))
      return {ok:false,operations:[],message:"Canzone di Difesa protegge solo il Cantore che subisce danni."};
    const slot=songDefenseSlots(reactorItem).find(s=>s.level===Number(reaction.slotLevel) && s.pact===(reaction.pact===true));
    if (!slot) return {ok:false,operations:[],message:name+": verifica Melodia della Lama e slot disponibile."};
    const operation=spellSlotSpendOperation({sourceId:id,poolId:slot.poolId,characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers || null,operationId:opId+":slot"});
    if (!operation) return {ok:false,operations:[],message:"Slot non disponibile."};
    operations.push({...operation,requireAvailable:true});
    return { ok: true, operations, message: "" };
  }
  const cost = (Array.isArray(feature.resourceCosts) ? feature.resourceCosts : []).find((value) => text(value?.poolId));
  if (cost) {
    const status = classFeatureResourceStatus(feature, card, meta.classFeatureState);
    if (!status.ready) return { ok: false, operations: [], message: `${name}: ${feature.name}, risorsa esaurita.` };
    const pool = getClassFeatureResourcePool(text(cost.poolId));
    if (!pool) return { ok: false, operations: [], message: `${name}: risorsa di ${feature.name} non trovata.` };
    const amount = cost.variable === true ? 1 : Math.max(1, Math.floor(Number(cost.amount) || 1));
    operations.push({ type: "class-feature:adjust-resource", operationId: `${opId}:resource`, sourceId: reactorItem.id, pool,
      characterBuild: card.characterBuild, abilityModifiers: card.abilityModifiers || null, adjustment: { delta: -amount },
      ...(["stone-endurance","hadozee-dodge","protective-field","magic-users-nemesis","swarming-dispersal","rebuke-the-violent","wrath-of-the-storm","warding-flare","sentinel-at-deaths-door"].includes(entry.id)?{requireAvailable:true}:{}) });
  }
  return { ok: true, operations, message: "" };
}
