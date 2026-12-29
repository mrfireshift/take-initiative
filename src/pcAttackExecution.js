import { BALM } from "./clericOptions.js";
import { tenserStrike } from "./catalogueFormsFacts.js";
import { buffDanger } from "./revBuffActions.js";
import { POWER_SURGE } from "./wizardOptions.js";
import { MANTLE } from "./bardSongs.js";
import { companionSceneItems } from "./rangerCompanion.js";
import { companionFeature } from "./rangerCompanionLink.js";
import { TWIST } from "./rangerHunterDefense.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { classFeatureTargetWithinRange } from "./classFeatureCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { MOBILE_BLADE, SLASH, mobileDistances } from "./bardSwords.js";
import { WAILS, wailsInRange } from "./phantom.js";
import { STRIKE } from "./psiWarrior.js";
import { coordinated, storm, checkAnimalStrike } from "./revisedAnimalTurn.js";
import { hordeDistance } from "./rangerHunter.js";
import { checkGloryCounter } from "./gloriousDefense.js";
import { INSPIRING } from "./paladinGlory.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { BITE, beastAttack, naturalAttack } from "./beastForm.js";
import { BITES } from "./rangerSwarm.js";
import { isBlade } from "./soulknife.js";
import { rogueStrikes } from "./rogueAttackVisual.js";
import { rogue } from "./rogueScores.js";
import { DAWN, ORDER_WRATH } from "./clericOptions.js";
import { STAR_ARROW } from "./druidOptions.js";
import { starArrow } from "./druidStars.js";
import { sunBolt, psychicBlades } from "./monkTurn.js";
import { astralFist } from "./monkAstral.js";
import { unarmedStyleAttacks } from "./fightingStyle.js";
import { ARMS, BOLT, OPEN_HAND, BURST, PALM, HARM, FANGS } from "./monkOptions.js";
import { monkStrikes } from "./monkVisuals.js";
import { pushingAttack } from "./battleMaster.js";
import { getPcAttackActivation } from "./pcAttackActivationCatalog.js";
import { getSpeciesFeatures as pushSpecies } from "./classFeatureCatalog.js";
import { hasTrait, offerMovement } from "./forcedMovementFeatures.js";
import { tokenCells } from "./tokenCellsCore.js";
import { appendPush, pushPatches } from "./spellPushCore.js";
import { REPELLING, repellingMove, pushAway } from "./warlockCombat.js";
import { hostClock } from "#platform";
import { SHORT_CLIP_LEAD_MS } from "./animationClockCore.js";
import { announceImpacts } from "./consoleImpacts.js";
import { struckTargets } from "./consoleImpactCore.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { TACTICS } from "./rogueOptions.js";
import { theftProfile } from "./spellTheft.js";
import { mockeryFacts } from "./mockeryFacts.js";
import { thunderBlade, bladeContact } from "./catalogueCantripBranches.js";
import { featureScores, strikesOnCue } from "./featureScores.js";
import { blessedRecipient, confirmedStrike } from "./classCatalogueFacts.js";
import { blessed, lethargy } from "./classCatalogueScores.js";
import { directionFor } from "./spellDirection.js";
import { catalogueFacts, committedStep, touchFacts } from "./catalogueFacts.js";
import { appendVengeance, appendHitRetaliations, hitRetaliationVisuals, appendGuardianDamage } from "./ancestralVengeance.js";
import { houndPackAdvantage, pcAttackBreathAction, pcAttackResolvedAction, pcAttackOutcomesFor } from "./pcAttackCore.js";
import { PC_ATTACK_BREATH_PREFIX } from "./pcAttackBreathId.js";
import { getInitiativeCard, saveInitiativeCard } from "./initiativeCards.js";
import { findQuickAction } from "./quickActionsCore.js";
import { bossMetadataSnapshot, isBossActionCreature } from "./bossActionExecutionCore.js";
import { bossActionTargets } from "./bossActionsViewCore.js";
import { postBossDamage, quietReads } from "./bossActionExecution.js";
import { fireSnakeStrike, buildPcAttackAreaMutation, buildPcAttackMutation, buildPcAttackQuiveringPalmMutation, pcAttackAction, pcAttackMagicToggleable, pcAttackNearbyIds,
  PC_ATTACK_STATE_FIELD, pcAttackSpellTeleportPlan } from "./pcAttackCore.js";
import { buildSpellCausality } from "./combatLogCausalityCore.js";
import { pcAttackPickerDefault, pcAttackPickerEntries } from "./pcAttackPickerCore.js";
import { spellbookActiveSpellIds, spellbookAttackAction } from "./spellbookCatalog.js";
import { isSpellbookAttackActionId } from "./spellbookCore.js";
// revArms:start
import { throwBlade, recallBlade } from "./revArmsBlade.js";
// revArms:end
import { armStrikes } from "./revArmsFacts.js";
import { isSpellGrantActionId, spellGrantedActionForItem, spellGrantedActionsForItem } from "./spellGrantedActionsCore.js";
import { buildPcGrappleEndMutation, buildPcGrapplePinMutation, buildPcManeuverMutation } from "./pcAttackManeuverCore.js";
import { buildPcReadiedSpellMutation, buildPcTurnActionMutation } from "./pcAttackTurnActionCore.js";
import { scoutTurnMatches } from "./rogueScout.js";
import { buildPcNoOpportunityMutation } from "./pcAttackTurnActionViaCore.js";
import { hunterModes, multiKey } from "./rangerMultiattack.js";
import { bossFeetPerCell, bossInnerTargetIds } from "./bossActionsViewCore.js";
import { getEffectsMutationSceneContext, runEffectsMutation, requireAppliedEffectsMutation } from "./effectsMutations.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { withBossLinkDefenses } from "./bossLinkResistanceCore.js";
import { PLANAR } from "./rangerHorizon.js";
import { invulnerableHit } from "./catalogueGesturesFacts.js";
import { agathysVisual, auraVisual, fireShieldVisual, planarVisual, retributionVisual, thunderMiss } from "./partySecondary.js";
import { BEGUILE, CURVE } from "./classProgression.js";
import { FEATURE_SPENT_META_KEY } from "./embersVisualRehydrationCore.js";
import { getPcAttackRider } from "./pcAttackRiderCatalog.js";
import { absorbId, absorbedRelease } from "./partyAbsorb.js";
import { planSpellSlotSpend, spellSlotSpendOperation } from "./spellSlotSpendCore.js";
import { CLASS_FEATURE_STATE_FIELD, planClassFeatureResourceAdjustment } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { pcAttackFeatureState } from "./pcAttackFeatureFormCore.js";
import { READIED_ACTION_CONDITION, conditionInstancesNamed, isOffTurn, planReactionSpend } from "./reactionTrackerCore.js";
import { deflectOperations, isMissileReturn, missileReturn, rangedWeapon } from "./monkDefenseCore.js";
import { loadReactionSceneContext } from "./reactionSceneContext.js";
import { applyProjectedWards } from "./projectedWard.js";
import { planReactionFeatureSpend } from "./reactionFeatureRuntime.js";
import { committedHpFor } from "./sharedHpViewCore.js";

// The slot each smite of the attack spends (Divine Smite at its level, Eldritch Smite from Pact Magic), in order:
// [{rider,name,plan}]. riders are the console's ({id}) or the plan's causality ({featureId,name}).
export function pcAttackSmiteSlotPlans(item,riders=[]) {
  const card=item?.metadata?.[`${ID}/meta`]?.initiativeCard || {};
  let resources=item?.metadata?.[`${ID}/meta`]?.classFeatureState?.resources || {};
  const plans=[];
  for(const rider of Array.isArray(riders)?riders:[]) {
    const definition=getPcAttackRider(rider?.featureId || rider?.id);
    if(!rider?.slotLevel || !definition?.slot) continue;
    const plan=planSpellSlotSpend({characterBuild:card.characterBuild,resources,spellLevel:1,slotLevel:rider.slotLevel,
      source:definition.slot.pact || rider.pact===true?"pact":"",allowPactFallback:false});
    plans.push({rider,name:rider.name || definition.label,plan});
    if(plan.spend) resources={...resources,[plan.spend.poolId]:{...resources[plan.spend.poolId],current:plan.spend.current-1}};
  }
  return plans;
}

// The smites' slots are spent in the attack's own command, so its Undo gives them back. With no slot left the
// console asks first and sends castWithoutSlot. When an activation of the attack already writes the attacker's
// classFeatureState (a metadata patch), the slot is spent inside that patch: the coordinator takes one writer per field.
function spendSmiteSlots(item,plan,castWithoutSlot=false) {
  const card=item?.metadata?.[`${ID}/meta`]?.initiativeCard || {};
  const statePatch=(plan.options?.metadataPatches || []).find(patch=>patch.id===item.id)?.fields?.[CLASS_FEATURE_STATE_FIELD];
  for(const {rider,name,plan:slotPlan} of pcAttackSmiteSlotPlans(item,plan.causality?.riders)) {
    if(slotPlan.exhausted && !castWithoutSlot) throw new Error(`${name}: ${slotPlan.message} Conferma l'attacco senza slot.`);
    if(!slotPlan.spend) {
      plan.followUps=(plan.followUps || []).map(note=>note.startsWith(name+": slot")?name+": nessuno slot scalato.":note);
      continue;
    }
    const operation=spellSlotSpendOperation({sourceId:item.id,poolId:slotPlan.spend.poolId,characterBuild:card.characterBuild,
      abilityModifiers:card.abilityModifiers || null});
    if(statePatch) statePatch.value=planClassFeatureResourceAdjustment(statePatch.value,operation.pool,operation.characterBuild,
      operation.adjustment,operation.abilityModifiers).state;
    else plan.operations.push(operation);
    rider.slotTracked=true;
  }
}

// A leveled attack spell (lotto L4): the first registration of a cast spends its slot (or Pact Magic) in its own
// command, like the smites; the next rays and darts, and Vampiric Touch's touches (cast from the spell panel), spend
// nothing, nor does a readied spell's release, paid at its hold (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md). With no
// slot left the console asks first and sends castWithoutSlot.
export function pcAttackSpellSlotPlan(item,spell) {
  if(!spell?.firstOfCast || spell.fromActiveSpell || spell.readiedRelease) return null;
  const meta=item?.metadata?.[`${ID}/meta`] || {};
  const card=meta.initiativeCard || {};
  return planSpellSlotSpend({card,spellId:spell.spellId,characterBuild:card.characterBuild,resources:meta.classFeatureState?.resources || {},
    spellLevel:spell.level,slotLevel:spell.slotLevel,source:spell.pact?"pact":""});
}

// An attack off turn with the reaction (an opportunity attack, a readied attack): "Reazione usata" in the attack's own
// command, so its Undo gives it back. Read again at the commit: in combat, still off turn, the reaction still free.
// The creature's readied action goes with it (lot T3 of docs/STUDIO_AZIONI_DI_TURNO.md): the reaction was the one it
// waited for, and without the reaction it could not go off any more. Its pill leaves in the same command.
function spendAttackReaction(item,plan,turnState,useReaction=false,retaliation=false) {
  if(!retaliation && (!useReaction || !isOffTurn(turnState,item?.id))) return null;
  const conditions=item.metadata?.[`${ID}/meta`]?.conditions;
  const reaction=planReactionSpend({casterId:item.id,casterName:item.name,conditions,initiativeState:turnState});
  if(!reaction.applies) return null;
  plan.operations.push(...reaction.operations);
  const readied=conditionInstancesNamed({instances:Array.isArray(conditions)?conditions:conditions?.instances || []},READIED_ACTION_CONDITION);
  if(readied.length) {
    plan.operations.push({type:"condition:remove-instances",removals:readied.map(instance=>({itemId:item.id,instanceId:String(instance.id)}))});
    plan.causality.linkEnds=[...(plan.causality.linkEnds || []),...readied.map(instance=>({itemId:item.id,condition:instance.condition,
      reason:"Azione preparata innescata con l'attacco."}))];
    if(plan.options) plan.options.targetIds=[...new Set([...(plan.options.targetIds || []),item.id])];
  }
  if(reaction.operations.length || readied.length) plan.labelTargetIds=[...new Set([...(plan.labelTargetIds || []),item.id])];
  return {spent:!reaction.alreadyUsed,alreadyUsed:reaction.alreadyUsed,...(readied.length?{readied:true}:{})};
}

function spendSpellCastSlot(item,plan,castWithoutSlot=false) {
  const spell=plan.causality?.spell;
  const slotPlan=pcAttackSpellSlotPlan(item,spell);
  if(!slotPlan) return;
  if(slotPlan.exhausted && !castWithoutSlot) throw new Error(`${spell.name}: ${slotPlan.message} Conferma l'attacco senza slot.`);
  const poolId=slotPlan.benefit?.pool?.id || slotPlan.spend?.poolId;
  if(!poolId) return;
  const card=item?.metadata?.[`${ID}/meta`]?.initiativeCard || {};
  const statePatch=(plan.options?.metadataPatches || []).find(patch=>patch.id===item.id)?.fields?.[CLASS_FEATURE_STATE_FIELD];
  const operation=spellSlotSpendOperation({sourceId:item.id,poolId,characterBuild:card.characterBuild,
    abilityModifiers:card.abilityModifiers || null});
  if(statePatch) statePatch.value=planClassFeatureResourceAdjustment(statePatch.value,operation.pool,operation.characterBuild,
    operation.adjustment,operation.abilityModifiers).state;
  else plan.operations.push(operation);
  spell.slotTracked=!!slotPlan.spend;
  spell.slotSpent=slotPlan.benefit?.label || (slotPlan.spend.pact?`slot del Patto (${slotPlan.spend.level}°)`:`slot di ${slotPlan.spend.level}° livello`);
}

const newId =() => `pc-attack:${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+":"+Math.random().toString(36).slice(2)}`;
// The map labels of a creature whose pills changed without damage (an activation's pill on the attacker).
const refreshPillLabels = async ids => {const {refreshConditionLabels}=await import("./conditions.js");await refreshConditionLabels(ids);};
// The cantrip's Embers animation: the same matched visual the spell panel sends, decorative and best-effort; a
// cantrip without one is ignored by the renderer. Its loop (persistent) lasts with the cantrip's pill: lifecycleId is
// the spell instance on the target; without a pill (a passed save with half damage) only the one-shot layers are sent.
// Nothing on a miss or on a save that left the creature as it was (29/11).
async function emitCantripVisual({facts,spellId,casterId,targetIds,placementChoice="",eventId,lifecycleId=eventId,persistent=false,sceneEpoch}) {
  const {emitMatchedSpellVisual}=await import("./embersMatchedVisualRenderer.js");
  const first = targetIds[0], outcome = facts?.outcomes?.[first];
  const saved = ["vicious-mockery","xanathar-rintocco-dei-morti"].includes(spellId) && outcome !== "failed";
  const avoidedSpray = spellId === "poison-spray" && outcome !== "failed" && !facts?.damaged?.includes(first);
  const noContact = outcome === "miss" || saved || avoidedSpray || facts?.cue ||
    (facts?.strike && !["hit","critical"].includes(outcome));
  return emitMatchedSpellVisual({facts,spellId,casterId,targetIds,...(placementChoice?{placementChoice}:{}),
    impactIds:noContact?[]:targetIds,eventId,lifecycleId,persistent,sceneEpoch});
}
// The clips of an activation with its own (Stunning Strike after a failed save); the loop lasts with its active instance.
async function emitActivationVisual(event) {
  const {emitMatchedClassFeatureVisual}=await import("./embersMatchedVisualRenderer.js");
  return emitMatchedClassFeatureVisual(event);
}
// Temporary hit points (Inspiring Smite): the HP bar, HP text, hpMemory and labels, like a damage projection but
// without its concentration warnings and save reminders (nothing was damaged).
async function projectTempHp({rows,sceneEpoch,isCurrent}) {
  const [{syncHPBarNow,syncHPTextBatchNow},{syncHPBatchToMemory},{refreshConditionLabels}]=await Promise.all([
    import("./hpbar-items.js"),import("./hpMemory.js"),import("./conditions.js")]);
  if(!isCurrent()) return;
  const updates=rows.map(row=>({tokenId:row.item.id,hp:row.change.afterHP,hpMax:row.change.hpMax}));
  for(const update of updates) syncHPBarNow(update.tokenId,update.hp,update.hpMax);
  await syncHPTextBatchNow(updates);
  if(!isCurrent()) return;
  await syncHPBatchToMemory(updates.map(update=>({itemId:update.tokenId,hp:update.hp,hpMax:update.hpMax})),{sceneEpoch,items:rows.map(row=>row.item),isCurrent});
  if(isCurrent()) await refreshConditionLabels(updates.map(update=>update.tokenId));
}

import { infusedWeapon } from "./wildWeapon.js";

// Same command path as a boss attack: the coordinator commits canonical HP and History, then the
// existing projections (map HP bar, HP text, hpMemory, concentration and save reminders) run once.
export function createPcAttackRuntime({
  api=OBR,getCard=getInitiativeCard,saveCard=saveInitiativeCard,
  getSceneContext=getEffectsMutationSceneContext,runMutation=runEffectsMutation,
  requireApplied=requireAppliedEffectsMutation,postDamage=postBossDamage,refreshLabels=refreshPillLabels,postTempHp=projectTempHp,
  getEpoch=currentSceneEpoch,isCurrentEpoch=isCurrentSceneEpoch,emitVisual=emitCantripVisual,emitFeature=emitActivationVisual,
}={}) {
  const busy=new Set();
  // After the commit, once. Some scores include a separate miss, without a contact or lasting mark.
  // The animation never delays or fails the command.
  const animateCantrip=({facts,spellId,casterId,targetIds,eventId,lifecycleId=eventId,persistent=false,placementChoice="",scope,timedIds=[]})=>{
    if(!scope.isCurrent()) return;
    if(!spellId) return announceImpacts(targetIds.filter(id=>!timedIds.includes(id)),scope.epoch);
    void Promise.resolve().then(()=>emitVisual({...(facts ? {facts} : {}),...(placementChoice ? {placementChoice} : {}),spellId,casterId,targetIds,eventId,lifecycleId,persistent,sceneEpoch:scope.epoch}))
      .catch(error=>console.warn("[pc-attack] matched visual:",error?.message || error));
  };
  // Retain the prepared command for lost-ACK retries; History remains in the coordinator.
  const drafts=new Map();
  async function session(sourceId) {
    const epoch=getEpoch();
    // The four reads start together; their answers are checked in the order they were read before (role, scene,
    // token, metadata), so the same error wins, and a non-GM fails without waiting for the others.
    const [role,sceneRead,itemRead,metadataRead]=quietReads([api.player.getRole(),getSceneContext(),
      api.scene.items.getItems([sourceId]),api.scene.getMetadata()]);
    if(await role!=="GM") throw new Error("Solo il GM può registrare un attacco.");
    const scene=await sceneRead;
    const [item]=await itemRead;
    if(!isBossActionCreature(item)) throw new Error("L'attaccante non è più un token creatura nella scena.");
    const metadata=await metadataRead;
    if(!isCurrentEpoch(epoch)) throw new Error("Scena cambiata: riapri l'attacco.");
    return {item,epoch,scene,turnState:metadata?.[ID+"/state"] || null,isCurrent:()=>isCurrentEpoch(epoch)};
  }
  function attackOf(item,actionId,turnState) {
    const infusion=infusedWeapon(item,getCard(item),turnState?.round);
    if (infusion && [infusion.base.id,infusion.thrown.id].includes(actionId))
      return {...pcAttackAction(actionId===infusion.base.id ? infusion.base : infusion.thrown),wildInfusion:true};
    if(/^unarmed-style-[68]$/.test(actionId)) {
      const current=unarmedStyleAttacks(getCard(item)).find(a=>a.id===actionId);
      if(!current) throw new Error("Verifica Forza e Combattere Senz’Armi in scheda.");
      return pcAttackAction(current);
    }
    if(isBlade(actionId)) {
      const current=psychicBlades(item,turnState).find(a=>a.id===actionId);
      if (!current) throw new Error("Lama Psichica non più disponibile. Riapri l’attacco.");
      return pcAttackAction(current);
    }
    if(naturalAttack(actionId)) {
      const current=beastAttack(item,turnState?.round);
      if (current?.id!==actionId) throw new Error("Forma della Bestia cambiata o terminata.");
      return pcAttackAction(current);
    }
    if(actionId===ARMS) {
      const current=astralFist(item,turnState);
      if(!current) throw new Error("Verifica Saggezza e durata delle Braccia astrali.");
      return pcAttackAction(current);
    }
    if(actionId===STAR_ARROW) {
      const arrow=starArrow(item,turnState);
      if(!arrow) throw new Error("Verifica Saggezza e Forma Siderale dell’Arciere.");
      return pcAttackAction(arrow);
    }
    if(actionId===BOLT) {
      const bolt=sunBolt(getCard(item));
      if(!bolt) throw new Error("Verifica Destrezza e Dardo del Sole Radioso nella scheda.");
      return pcAttackAction(bolt);
    }
    if(isMissileReturn(actionId)) {
      const current=missileReturn(item,turnState);
      if(!current || current.action.id!==actionId) throw new Error("Rilancio non disponibile.");
      return pcAttackAction(current.action);
    }
    // A dragonborn's breath weapon: built from the species trait, not stored among the quick actions.
    // A book's attack spells without an action on the sheet: built from the book, the same way.
    // An action a spell gives this creature (CAP-ORIGIN, Dragon's Breath): built from the pill on its token.
    const action=String(actionId || "").startsWith(PC_ATTACK_BREATH_PREFIX)
      ? pcAttackBreathAction(getCard(item),actionId)
      : isSpellGrantActionId(actionId)
        ? pcAttackAction(spellGrantedActionForItem(item,actionId))
      : isSpellbookAttackActionId(actionId)
        ? pcAttackAction(spellbookAttackAction(theftProfile(getCard(item),item,turnState?.round),actionId))
        : pcAttackAction(findQuickAction(getCard(item),actionId));
    if(!action) throw new Error("Azione di attacco non trovata nel profilo: riapri l'attacco.");
    return action;
  }
  // Rimebound Link: a token linked to its boss resists in memory while the link is active (never written back).
  async function withLinkDefenses(item,round) {
    const sourceId=item?.metadata?.[`${ID}/meta`]?.sharedHpSourceId;
    if(!item || !sourceId) return item;
    const [source]=await api.scene.items.getItems([sourceId]);
    return withBossLinkDefenses(item,source,Number(round));
  }
  async function getPcAttackPresentation(sourceId,actionId) {
    // Every item (the targets) is read while the session is: the scene check below still follows both.
    const [itemsRead]=quietReads([api.scene.items.getItems()]);
    const scope=await session(sourceId);
    // The console's picker (pcAttackPickerCore.js). Without an action: the last attack, else the first weapon; an actor
    // with spells and no attack opens with no action (the console shows its spells).
    const card=theftProfile(getCard(scope.item),scope.item,scope.turnState?.round);
    const grantedActions=spellGrantedActionsForItem(scope.item);
    const missile=missileReturn(scope.item,scope.turnState);
    const arms=astralFist(scope.item,scope.turnState);
    if(arms) grantedActions.push(arms);
    const arrow=starArrow(scope.item,scope.turnState);
    if(arrow) grantedActions.push(arrow);
    const bolt=sunBolt(card);
    if(bolt) grantedActions.push(bolt);
    const natural=beastAttack(scope.item,scope.turnState?.round);
    if(natural) grantedActions.push(natural);
    grantedActions.push(...psychicBlades(scope.item,scope.turnState));
    const infusion=infusedWeapon(scope.item,card,scope.turnState?.round);
    if (infusion) grantedActions.push(infusion.thrown);
    grantedActions.push(...unarmedStyleAttacks(card));
    if(missile) grantedActions.push(missile.action);
    const picker=pcAttackPickerEntries(card,{activeSpellIds:spellbookActiveSpellIds(scope.item?.metadata?.[`${ID}/meta`]),
      grantedActions});
    // Trasformazioni (docs/PIANO_TRASFORMAZIONI.md): an action a pill gave that is gone (a form ended with Termina or at 0
    // HP, a spell's concentration over) opens the console on the default one, not on an error.
    const asked=actionId===STAR_ARROW && !arrow?"":isBlade(actionId) && !picker.some(entry=>entry.actionId===actionId)?"":naturalAttack(actionId) && natural?.id!==actionId?"":actionId===ARMS && !arms?"":isMissileReturn(actionId) && missile?.action.id!==actionId?"":actionId && isSpellGrantActionId(actionId) && !spellGrantedActionForItem(scope.item,actionId)?"":actionId;
    const chosen=asked?null:pcAttackPickerDefault(picker,{lastAttack:scope.item?.metadata?.[`${ID}/meta`]?.pcAttackState?.lastAttack,attackOnly:true});
    const action=asked || chosen?attackOf(scope.item,asked || chosen.actionId,scope.turnState):null;
    const items=await itemsRead;
    if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
    const round=Number(scope.turnState?.round);
    const targets=bossActionTargets(items,scope.item.id).map(item=>withBossLinkDefenses(item,items.find(entry=>entry.id===item.metadata?.[`${ID}/meta`]?.sharedHpSourceId),round));
    let packAdvantage=false;
    const hound=scope.item.metadata?.[ID+"/meta"]?.shadowHound;
    if (hound && targets.length && api.scene.grid?.getDpi && api.scene.grid?.getScale) {
      const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
      if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
      if (dpi>0 && scale?.parsed?.multiplier>0) packAdvantage=houndPackAdvantage(scope.item,targets[0],items,reactionDistanceFunction({dpi,scale,squares:true}));
    }
    // The Capacità tab: each feature's active instances and resources, as the character sheet reads them.
    const featureState=picker.some(entry=>entry.featureId)
      ?pcAttackFeatureState(card,scope.item?.metadata?.[`${ID}/meta`]?.[CLASS_FEATURE_STATE_FIELD],getEnabledClassFeatures(card),Number.isFinite(round)?round:null)
      :null;
    // The trigger for Beguiling Twist may be an ally outside initiative, not an attack target.
    const twistSubjects=featureState?.enabledIds.includes(TWIST)
      ? items.filter(i=>i.id!==scope.item.id && i.layer==="CHARACTER" && !i.attachedTo).map(({id,name})=>({id,name}))
      : undefined;
    // A companion need not have an initiative slot. Keep it separate from valid attack targets.
    const companionItems=featureState?.enabledIds.some(companionFeature)?companionSceneItems(items,scope.item.metadata[ID+"/meta"]):undefined;
    return {item:scope.item,...(packAdvantage?{packAdvantage}:{}),...(companionItems?{companionItems}:{}),action,actionId:action?.id || "",...(chosen?.spellId?{spellId:chosen.spellId}:{}),picker,featureState,twistSubjects,
      targets,turnState:scope.turnState,sceneIdentity:scope.scene.sceneIdentity};
  }
  // Lot R3b: the operations of the creatures that react to the damage (reactionFeatureRuntime.js).
  async function spendDamageReactions(reactions,plan,scope,missileTarget="",attack=false) {
    const ids=[...new Set(reactions.map(reaction=>String(reaction?.reactorId || "")).filter(Boolean))];
    const reactors=ids.length?await api.scene.items.getItems(ids):[];
    const spiritContext=reactions.some(r=>r.reactionId==="projected-ward" || r.reactionId==="spirit-shield" || r.reactionId==="aura-of-guardian" || r.reactionId==="protective-bond") ? await loadReactionSceneContext(api) : null;
    if (spiritContext && !scope.isCurrent()) throw new Error("Scena cambiata. Verifica le reazioni.");
    for(const reaction of reactions) {
      const reactorItem=reactors.find(item=>item.id===reaction?.reactorId) || null;
      const spend=planReactionFeatureSpend({reactorItem,reaction,initiativeState:scope.turnState,spiritContext,
        damageRecords:plan.options?.history?.payload?.damageReactions || [], reactions,
        operationId:`${plan.options?.commandId || "attack"}:${reaction?.reactorId}:${reaction?.reactionId}`});
      if(!spend.ok) throw new Error(spend.message);
      if (reaction.reactionId==="aura-of-guardian" || spend.bond) appendGuardianDamage(plan,reactorItem,spend.bond);
      plan.operations.push(...spend.operations, ...deflectOperations(plan,reactions,reactorItem,reaction,scope.turnState,missileTarget));
      if(spend.operations.length) plan.labelTargetIds=[...new Set([...(plan.labelTargetIds || []),reactorItem.id])];
    }
    if(spiritContext) appendVengeance(plan,scope.item,reactors,attack);
    const error=applyProjectedWards(plan.operations,reactors,reactions,plan.options?.history?.payload?.damageReactions || []);
    if (error) throw new Error(error);
  }
  // The first push and the hit have already committed. Only the matching live draft may move again.
  async function completePcPush({sourceId,attackInstanceId,position}) {
    const draft=drafts.get(attackInstanceId),pending=draft?.plan.secondPush;
    if(!pending || pending.sourceId!==sourceId || !draft.result?.secondPush || busy.has(sourceId))
      throw new Error("Seconda spinta non disponibile.");
    if(!position) {delete draft.result.secondPush;return;}
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const {targetId,origin,turn}=pending;
      const [[target],dpi,scale]=await Promise.all([api.scene.items.getItems([targetId]),api.scene.grid.getDpi(),api.scene.grid.getScale()]);
      if(!scope.isCurrent() || scope.epoch!==draft.options.sceneEpoch || scope.scene.sceneIdentity!==draft.options.sceneIdentity ||
        currentInitiativeTurnKey(scope.turnState)!==turn || !isBossActionCreature(target) ||
        target.position?.x!==origin.x || target.position?.y!==origin.y)
        throw new Error("Turno o posizione cambiati. Seconda spinta annullata.");
      const cells=spellAreaGridCells({value:3,unit:"m"},scale.parsed);
      if(![position.x,position.y].every(Number.isFinite) ||
        !classFeatureTargetWithinRange({position:target.position,size:1},{position,size:1},cells,dpi))
        throw new Error("Spinta Telecinetica fino a 3 m.");
      const commandId=attackInstanceId+":thrust",label="Adepto Telecinetico · seconda spinta";
      const result=await runMutation([],{
        commandId,correlationId:attackInstanceId,sourceId,targetIds:[targetId],kind:"class-feature",label,
        sceneIdentity:scope.scene.sceneIdentity,sceneEpoch:scope.epoch,
        ...(turn?{sceneMetadataPreconditions:["round","current"].map(field=>({key:ID+"/state",field,value:scope.turnState[field]}))}:{}),
        sideEffects:[{type:"token:teleport",targetId,position,skipAnimation:true,operationId:commandId}],
        history:{kind:"class-feature",label,payload:{attackInstanceId}}
      });
      requireApplied(result);
      delete draft.result.secondPush;
    } finally {busy.delete(sourceId);}
  }

  async function executePcAttack(request={}) {
    const {sourceId,actionId,targetId}=request;
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const action=attackOf(scope.item,actionId,scope.turnState);
      if (request.monkMode==="slayer-counter" && request.counterTurnKey && request.counterTurnKey!==currentInitiativeTurnKey(scope.turnState))
        throw new Error("Il turno del Contrattacco è terminato.");
      // The definition the GM saw must be the one committed (the card assert guards the rest).
      if(request.expectedAction!==undefined && JSON.stringify(request.expectedAction)!==JSON.stringify(action))
        throw new Error("L'azione è cambiata nel profilo: riapri l'attacco.");
      const [rawTargetItem]=targetId?await api.scene.items.getItems([targetId]):[];
      const targetItem=await withLinkDefenses(rawTargetItem,scope.turnState?.round);
      if(!targetItem) throw new Error("Il bersaglio non è più presente nella scena.");
      if(actionId===STAR_ARROW) {
        const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
        const distance=reactionDistanceFunction({dpi,scale})(scope.item,targetItem);
        if (!Number.isFinite(distance) || distance>18) throw new Error("Scegli un bersaglio entro 18 m per l’Arciere.");
      }
      // The second creature (Green-Flame Blade, or an activation's die such as Sweeping Attack), read like the target.
      const secondaryId=request.weaponCantrip?.secondary?.targetId
        || (Array.isArray(request.activations)?request.activations:[]).find(activation=>activation?.secondaryTargetId)?.secondaryTargetId || "";
      const [rawSecondaryItem]=secondaryId?await api.scene.items.getItems([secondaryId]):[];
      const secondaryItem=await withLinkDefenses(rawSecondaryItem,scope.turnState?.round);
      if(secondaryId && !secondaryItem) throw new Error("La seconda creatura non è più presente nella scena.");
      // Inspiring Smite: the creatures that receive temporary hit points, read like the target. Maneuvering Attack's ally
      // (lot F2-3 of docs/STUDIO_TALENTI.md) too: its pill and its reaction are in the command.
      const tempHpIds=[...new Set((Array.isArray(request.activations)?request.activations:[])
        .flatMap(activation=>[...(Array.isArray(activation?.tempHp)?activation.tempHp.map(entry=>entry?.targetId):[]),
          ...(activation?.allyId?[activation.allyId]:[])]).filter(Boolean))];
      const tempHpItems=tempHpIds.length?await api.scene.items.getItems(tempHpIds):[];
      const inspiration=request.activations?.find?.(entry=>entry?.id===INSPIRING);
      if (inspiration?.tempHp?.length) {
        const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
        if (!scope.isCurrent()) throw new Error("Scena cambiata.");
        const distance=reactionDistanceFunction({dpi,scale});
        for (const {targetId} of inspiration.tempHp) {
          const recipient=tempHpItems.find(i=>i.id===targetId);
          if (targetId!==scope.item.id && (!recipient || (distance(scope.item,recipient) ?? Infinity)>9))
            throw new Error("Punizione Ispiratrice richiede creature entro 9 m dal Paladino.");
        }
      }
      // Bursting Arrow: the creatures around the target, read like the target.
      const burstIds=[...new Set((Array.isArray(request.activations)?request.activations:[])
        .flatMap(activation=>Array.isArray(activation?.burstTargetIds)?activation.burstTargetIds:[]).filter(Boolean))];
      const rawBurstItems=burstIds.length?await api.scene.items.getItems(burstIds):[];
      const burstItems=await Promise.all(rawBurstItems.map(item=>withLinkDefenses(item,scope.turnState?.round)));
      // The coordinator's Rimebound Link notice says the damage was already halved for these tokens.
      const bossLinkResisted=[[targetItem,rawTargetItem],[secondaryItem,rawSecondaryItem],...burstItems.map((item,index)=>[item,rawBurstItems[index]])]
        .filter(([item,raw])=>item && item!==raw).map(([item])=>item.id);
      // CAP-LINK: the creatures whose links this attack may end (a Compelled Duel on another creature).
      const linkItems=(await api.scene.items.getItems()).filter(item=>isBossActionCreature(item));
      const charm=request.activations?.find(a=>a.id===BEGUILE && a.saveOutcome==="failed");
      if (charm?.allyId) {
        const nearby=await getPcAttackNearby({sourceId,centerId:targetId,radiusFeet:30});
        if (!nearby.includes(charm.allyId)) throw new Error("Scegli un alleato entro 9 m dal bersaglio.");
      }
      if (request.monkMode==="curve") {
        const first=scope.item.metadata?.[ID+"/meta"]?.pcAttackState?.lastAttack?.targetId;
        if (!first || first===targetId) throw new Error("Scegli un bersaglio diverso dal primo.");
        const nearby=await getPcAttackNearby({sourceId,centerId:first,radiusFeet:60});
        if (!nearby.includes(targetId)) throw new Error("Tiro Curvo richiede un altro bersaglio entro 18 m dal primo.");
      }
      if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
      const attackInstanceId=request.attackInstanceId || newId();
      if (request.gloryCounter) {
        const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
        if (!scope.isCurrent()) throw new Error("Scena cambiata.");
        if (request.monkMode || request.spellId || request.attackMode || request.useReaction || request.vigilant || request.weaponCantrip)
          throw new Error("Difesa Gloriosa consente un solo attacco con arma.");
        checkGloryCounter({source:scope.item,attacker:targetItem,action,
          grid:{range:reactionDistanceFunction({dpi,scale}),melee:reactionDistanceFunction({dpi,scale,squares:true})},
          turn:scope.turnState,counter:request.gloryCounter,attackInstanceId});
      }
      const decisionKey=JSON.stringify({sourceId,actionId,targetId,outcome:request.outcome || "",gloryCounter:request.gloryCounter,
        componentAmounts:Object.entries(request.componentAmounts || {}).sort(([a],[b])=>a.localeCompare(b)),
        ignoredDefenses:request.ignoredDefenses ?? null,expectedDefenses:request.expectedDefenses ?? null,
        riders:request.riders ?? null,extras:request.extras ?? null,spellId:request.spellId || "",
        weaponCantrip:request.weaponCantrip ?? null,expectedSecondaryDefenses:request.expectedSecondaryDefenses ?? null,sharedHp:request.sharedHp || null,
        activations:request.activations ?? null,attackMode:request.attackMode || "",modeAmount:request.modeAmount ?? null,
        expectedBurstDefenses:request.expectedBurstDefenses ?? null,castWithoutSlot:request.castWithoutSlot===true,
        volleyCenter:request.volleyCenter ?? null,favoredFoe:request.favoredFoe ?? null,foeSlayer:request.foeSlayer ?? null,assassin:request.assassin ?? null,stroke:request.stroke ?? null,duelist:request.duelist ?? null,monkMode:request.monkMode || "",monkAbility:request.monkAbility || "",focus:request.focus ?? null,drunkLuck:request.drunkLuck===true,
        parryId:request.parryId || "",accuracy:request.accuracy===true,shotRoll:request.shotRoll ?? null,commandRoll:request.commandRoll ?? null,symbioticRoll:request.symbioticRoll,orderRoll:request.orderRoll ?? null,
        avenger:request.avenger===true,vigilant:request.vigilant===true,useReaction:request.useReaction===true,damageReactions:request.damageReactions ?? null,
        spellCast:request.spellCast ?? null,hitEffect:request.hitEffect ?? null,reappliedDefenses:request.reappliedDefenses ?? null});
      let draft=drafts.get(attackInstanceId);
      if(draft && (draft.decisionKey!==decisionKey || draft.options.sceneIdentity!==scope.scene.sceneIdentity))
        throw new Error("Le decisioni o la scena dell'attacco sono cambiate: riapri l'attacco.");
      if(draft?.result) return {...structuredClone(draft.result),duplicate:true};
      if(!draft) {
        const plan=buildPcAttackMutation({action,sourceItem:scope.item,targetItem,outcome:request.outcome,primalCharge:request.primalCharge,
          volleyCenter:request.volleyCenter ?? null,favoredFoe:request.favoredFoe ?? null,foeSlayer:request.foeSlayer ?? null,assassin:request.assassin ?? null,stroke:request.stroke ?? null,duelist:request.duelist ?? null,monkMode:request.monkMode,monkAbility:request.monkAbility,focus:request.focus,drunkLuck:request.drunkLuck===true,
          parryId:request.parryId,accuracy:request.accuracy===true,shotRoll:request.shotRoll,commandRoll:request.commandRoll,symbioticRoll:request.symbioticRoll,orderRoll:request.orderRoll,avenger:request.avenger===true,vigilant:request.vigilant===true,useReaction:request.useReaction===true,
          componentAmounts:request.componentAmounts || {},attackInstanceId,ignoredDefenses:request.ignoredDefenses || [],
          expectedDefenses:request.expectedDefenses,turnState:scope.turnState,riders:request.riders || [],extras:request.extras || [],
          spellId:request.spellId || "",weaponCantrip:request.weaponCantrip || null,secondaryItem:secondaryItem || null,
          expectedSecondaryDefenses:request.expectedSecondaryDefenses,activations:request.activations || [],tempHpItems,
          attackMode:request.attackMode || "",modeAmount:request.modeAmount ?? null,burstItems,expectedBurstDefenses:request.expectedBurstDefenses || {},
          spellCast:request.spellCast || null,linkItems,hitEffect:request.hitEffect || null,reappliedDefenses:request.reappliedDefenses || [],
          damageReactions:Array.isArray(request.damageReactions)?request.damageReactions:[]});
        // Avvisi di reazione, lot R3b (decision E3): the reactors' reaction and resource in the attack's own command, read
        // again now; a reaction used meanwhile stops the commit with its reason, nothing written.
        if(request.outcome!=="miss" && Array.isArray(request.damageReactions) && request.damageReactions.length)
          await spendDamageReactions(request.damageReactions,plan,scope,
            rangedWeapon(action) && !request.attackMode && !request.weaponCantrip ? targetId : "",
            pcAttackOutcomesFor(pcAttackResolvedAction(action,request.spellId,request.attackMode)).includes("miss"));
        if ([coordinated,storm].includes(request.monkMode)) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata.");
          const master=checkAnimalStrike(scope.item,targetItem,linkItems,scope.turnState,action,request.monkMode,
            reactionDistanceFunction({dpi,scale,squares:true}));
          if (master) {
            const metadata=master.metadata[ID+"/meta"];
            plan.options.metadataPatches.push({id:master.id,fields:Object.fromEntries(["pcAttackState","classFeatureState"].map(field=>
              [field,{mode:"assert",expected:{present:true,value:metadata[field]}}]))});
          }
        }
        if (hunterModes.includes(request.monkMode)) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (request.monkMode.startsWith("whirlwind")) {
            const distance=reactionDistanceFunction({dpi,scale,squares:true})(scope.item,targetItem);
            if (!Number.isFinite(distance) || distance>1.5) throw new Error("Attacco Turbinante richiede un bersaglio entro 1,5 m.");
          } else {
            const group=plan.options.metadataPatches.find(p=>p.id===sourceId)?.fields.pcAttackState.value.monkTurn[multiKey(request.monkMode)];
            const center=group.center,feetPerCell=bossFeetPerCell(scale);
            const inRadius=async(item,radiusFeet)=>bossInnerTargetIds({center,dpi,feetPerCell,radiusFeet,
              bounds:[{id:item.id,bounds:await api.scene.items.getItemBounds([item.id])}]}).includes(item.id);
            const max=action.rangeFeet?.long || action.rangeFeet?.normal;
            if (max && !await inRadius(scope.item,max)) throw new Error("Centro di Raffica fuori gittata.");
            if (!await inRadius(targetItem,10)) throw new Error("Raffica richiede un bersaglio entro 3 m dal centro.");
          }
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
        }
        if (request.monkMode==="horde") {
          const firstId=scope.item.metadata[ID+"/meta"].pcAttackState.lastAttack.targetId;
          const [[first],dpi,scale]=await Promise.all([api.scene.items.getItems([firstId]),api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          hordeDistance(scope.item,first,targetItem,action,reactionDistanceFunction({dpi,scale,squares:true}),
            reactionDistanceFunction({dpi,scale,squares:action.range==="melee"}));
        }
        if (isBlade(action.id)) {
          const melee=action.range==="melee";
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          const meters=reactionDistanceFunction({dpi,scale,squares:melee})(scope.item,targetItem);
          if (!Number.isFinite(meters) || meters>(melee?1.5:18))
            throw new Error("Lama Psichica · serve un bersaglio entro "+(melee?"1,5 m.":"18 m."));
        }
        if (request.activations?.some(entry=>entry.id===SLASH)) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          const distance=reactionDistanceFunction({dpi,scale,squares:true})(scope.item,secondaryItem);
          if (distance!==null && distance>1.5) throw new Error("Scegli una seconda creatura entro 1,5 m dal Bardo.");
        }
        if (request.activations?.some(entry=>entry.id===WAILS)) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          if (!wailsInRange(targetItem,secondaryItem,reactionDistanceFunction({dpi,scale})))
            throw new Error("Lamenti dalla Tomba richiede una seconda creatura entro 9 m dalla prima.");
        }
        const strike=request.activations?.find(entry=>entry.id===STRIKE);
        if (strike) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          const distance=reactionDistanceFunction({dpi,scale})(scope.item,targetItem);
          if (!Number.isFinite(distance) || distance>9) throw new Error("Colpo Psionico richiede un bersaglio entro 9 m.");
          if (strike.position && strike.choice==="push" && strike.saveOutcome==="failed" && !request.activations.some(a=>a.pushMeters)) {
            const {x,y}=strike.position||{};
            const cells=spellAreaGridCells({value:3,unit:"m"},scale.parsed);
            if (![x,y].every(Number.isFinite) || !classFeatureTargetWithinRange(
              {position:targetItem.position,size:1},{position:{x,y},size:1},cells,dpi))
              throw new Error("Spinta Telecinetica fino a 3 m.");
            plan.options.sideEffects=[...(plan.options.sideEffects||[]),{type:"token:teleport",targetId,
              position:{x,y},skipAnimation:true,operationId:attackInstanceId}];
          }
        }
        const hand=request.activations?.find(entry=>(pushingAttack(entry.id) || entry.id===OPEN_HAND && entry.choice==="push") && entry.saveOutcome==="failed");
        const mobile=request.activations?.find(entry=>entry.id===MOBILE_BLADE && entry.pushMeters);
        if(mobile && hand?.pushMeters) throw new Error("Risolvi una delle due spinte a mano.");
        const meters=mobile?.pushMeters || hand?.pushMeters || request.activations?.find(entry=>entry.id===REPELLING)?.pushMeters;
        if(meters) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if(!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          const move=mobile ? pushAway({source:scope.item,target:targetItem,meters,dpi,scale},mobileDistances(Number(mobile.amount)).at(-1))
            : hand ? pushAway({source:scope.item,target:targetItem,meters,dpi,scale},4.5)
            : repellingMove({source:scope.item,target:targetItem,meters,dpi,scale,activations:plan.causality.activations});
          if(move) {
            plan.options.sideEffects=[...(plan.options.sideEffects || []),{...move,operationId:attackInstanceId}];
            if(strike?.choice==="push" && strike.saveOutcome==="failed") {
              plan.secondPush={sourceId,targetId,origin:move.position,turn:currentInitiativeTurnKey(scope.turnState)};
            }
          }
        }
        // Use the validated activation of this ray, never the mere presence of an invocation on the sheet.
        const hit=["hit","critical"].includes(request.outcome);
        const spellId=plan.causality.cantrip?.spellId || plan.causality.spell?.spellId;
        const patches=plan.options.metadataPatches ??= [];
        // revArms:start
        if (isSpellGrantActionId(actionId))
          await throwBlade(api,scope,targetItem,actionId,attackInstanceId,request.outcome,patches,bossMetadataSnapshot,reactionDistanceFunction);
        // revArms:end
        if (hit || request.outcome==="failed") {
          const whip=spellId==="phb2014-frusta-di-spine";
          if (whip ? hit : request.outcome==="failed")
            patches.push(...pushPatches({spellId,caster:scope.item,items:[targetItem],failedIds:[targetId],eventId:attackInstanceId}));
        }
        if (hit) {
          const enqueue=(id,title,distance,mode,optional=true,maxCells)=>appendPush(patches,{
            item:targetItem,origin:scope.item.position,event:attackInstanceId+":"+id,spellId:id,title,distance,mode,optional,maxCells,
          });
          for (const {featureId:id,name,effect,save,choice,inputAmount} of plan.causality.activations || []) {
            const selected=request.activations?.find(a=>a.id===id);
            if (!selected || selected.pushMeters || effect?.applied===false) continue;
            const failed=save?.outcome==="failed";
            const push=failed && choice?.id==="push";
            if (id==="talento-martello-vivente") enqueue(id,name,1.5,"free",true,(tokenCells(scope.item)||1)+1);
            if (id==="chierico-dominio-della-tempesta-colpo-del-tuono-e-del-fulmine" &&
              plan.causality.targets?.find(row=>row.id===targetId)?.damageComponents?.some(c=>c.type==="lightning" && c.amount>0))
              enqueue(id,name,3,"away",true,2);
            if (id===REPELLING && spellId==="eldritch-blast") enqueue(id,name,3,"straight");
            if (id==="warlock-suppliche-occulte-stretta-di-hadar" && spellId==="eldritch-blast") enqueue(id,name,3,"pull",false);
            if ((pushingAttack(id) && failed) || (id===OPEN_HAND && push)) enqueue(id,name,4.5,"away",true,2);
            if (id===STRIKE && push && !selected.position && !plan.secondPush) enqueue(id,name,3,"free");
            if (id===MOBILE_BLADE) enqueue(id,name,mobileDistances(Number(inputAmount ?? selected.amount)).at(-1),"away");
          }
          if (action.onHit?.pushFeet && (!action.onHit.save || plan.causality.onHit?.save?.outcome==="failed"))
            enqueue(action.id,action.label || "Spinta",action.onHit.pushFeet*.3,"away",false);
        }
        const melee=action.range==="melee";
        const horns=hit && melee && !spellId && !isOffTurn(scope.turnState,sourceId) &&
          pushSpecies(scope.item.metadata?.[ID+"/meta"]?.initiativeCard || {}).some(f=>f.id.endsWith("corna-martellanti"));
        const damaged=plan.change?.requested>0 && plan.change?.mode==="damage";
        let separation=null;
        if (horns || (damaged && hasTrait(targetItem,"gem"))) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          separation=reactionDistanceFunction({dpi,scale,squares:true})(scope.item,targetItem);
        }
        offerMovement(patches,{source:scope.item,item:targetItem,event:attackInstanceId,melee,horns,hit,damaged,
          spell:!!spellId && request.outcome!=="miss",failed:request.outcome==="failed",distance:separation,
          cannon:action.range==="ranged" && !action.onHit?.pushFeet});
        spendSmiteSlots(scope.item,plan,request.castWithoutSlot===true);
        spendSpellCastSlot(scope.item,plan,request.castWithoutSlot===true);
        const forcedReaction=request.activations?.some(entry=>{
          const move=getPcAttackActivation(entry.id);
          return move?.group==="manovra" && move.requires?.reaction;
        });
        if (actionId===STAR_ARROW) {
          const fields=plan.options.metadataPatches.find(p=>p.id===sourceId).fields;
          fields.conditions ??= {mode:"assert",expected:bossMetadataSnapshot(scope.item.metadata[ID+"/meta"],"conditions")};
        }
        if (request.gloryCounter) {
          if (forcedReaction) throw new Error("La reazione è già stata usata per Difesa Gloriosa.");
          const fields=plan.options.metadataPatches.find(p=>p.id===sourceId).fields;
          fields.conditions ??= {mode:"assert",expected:bossMetadataSnapshot(scope.item.metadata[ID+"/meta"],"conditions")};
          plan.options.sceneMetadataPreconditions=["round","current","order"].map(field=>({key:ID+"/state",field,value:scope.turnState[field]}));
        }
        const counter=request.monkMode==="slayer-counter";
        const vengeance=request.monkMode==="soul-vengeance";
        const retaliation=vengeance || ["retaliation","giant-killer"].includes(request.monkMode);
        if (retaliation || counter) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri l’attacco.");
          const distance=reactionDistanceFunction({dpi,scale,squares:true})(scope.item,targetItem);
          if (counter || vengeance) {
            const feet=action.range==="melee" ? action.reachFeet || 5 : action.rangeFeet?.long || action.rangeFeet?.normal;
            if (feet && (!Number.isFinite(distance) || distance>feet*0.3)) throw new Error(vengeance?"Nemico fuori dalla portata dell’arma.":"Preda fuori dalla portata dell’arma.");
          } else if (!Number.isFinite(distance) || distance>1.5) throw new Error((request.monkMode==="giant-killer"?"Uccisore di Giganti":"Ritorsione")+" richiede un bersaglio entro 1,5 m.");
        }
        const animalReaction=request.monkMode===coordinated;
        const reaction=spendAttackReaction(scope.item,plan,scope.turnState,forcedReaction || request.useReaction===true,retaliation || counter || animalReaction);
        if ((animalReaction || retaliation || counter) && !reaction?.spent) throw new Error("Reazione non disponibile.");
        if ((forcedReaction || plan.causality.cavalier) && reaction?.alreadyUsed) throw new Error("Reazione già usata.");
        if (pcAttackOutcomesFor(pcAttackResolvedAction(action,request.spellId,request.attackMode)).includes("miss"))
          appendHitRetaliations(plan,scope.item,[{item:targetItem,outcome:request.outcome}],scope.turnState?.round);
        draft={decisionKey,plan,reaction,options:{...plan.options,...(bossLinkResisted.length?{bossLinkResisted}:{}),
          sharedHp:request.sharedHp || {},sceneIdentity:request.sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch}};
        drafts.set(attackInstanceId,draft);
      }
      const plan=draft.plan;
      const result=await runMutation(structuredClone(plan.operations),structuredClone(draft.options));
      try {requireApplied(result);}
      catch(error) {
        if(["conflict","rejected"].includes(result?.status) && result.committed!==true)
          error.message="Lo stato è cambiato prima del commit (bersaglio, profilo o turno). Riapri l'attacco e verifica.";
        throw error;
      }
      // The cantrip of the attack, or the one woven into a weapon attack (Booming Blade; Green-Flame Blade leaps to
      // its second creature). The pill's spell instance is the loop's lifecycle.
      const danger = buffDanger(targetItem,plan.causality.attack,attackInstanceId,result);
      if (danger) animateCantrip({ ...danger,scope });
      const tenser = !result.duplicate && tenserStrike(scope.item, targetItem.id, plan.causality.attack, attackInstanceId, action);
      if (tenser) animateCantrip({ ...tenser, scope });
      if (!result.duplicate && result.status==="applied" && result.committed!==false) {
        for (const strike of armStrikes(scope.item,targetItem.id,actionId,request.outcome,plan.causality.riders,attackInstanceId))
          animateCantrip({...strike,scope,persistent:strike.facts.cue==="throw" && !!currentInitiativeTurnKey(scope.turnState),
            facts:{...strike.facts,bladeTurn:currentInitiativeTurnKey(scope.turnState)}});
      }
      if (result.duplicate !== true && result.status === "applied" && result.committed !== false && plan.causality.attack?.outcome === "miss") {
        const evade = thunderMiss(scope.item, targetItem.id, plan.causality.attack, attackInstanceId, action);
        if (evade) animateCantrip({ ...evade, scope });
      }
      const woven=plan.causality.weaponCantrip;
      const withPill=plan.operations.some(operation=>operation.type==="spell:upsert");
      // Only on a creature the cantrip reached (29/11): never on a miss, nor on a save that left it as it was (a passed
      // save-or-suck: no pill, no damage) or an immune one; a passed save with half damage still shows.
      const reached=!["miss","immune"].includes(request.outcome)
        && (request.outcome!=="passed" || withPill || plan.change?.changed===true);
      const loneBlow=(plan.causality.riders || []).find(({featureId})=>featureScores.some(entry=>entry.id===featureId && entry.lone))?.featureId;
      if(result.duplicate!==true && ["hit","critical"].includes(request.outcome)) {
        const response=auraVisual(scope.item,targetItem,plan.causality.attack,attackInstanceId);
        if(response) animateCantrip({...response,scope});
        const recoil=agathysVisual(scope.item.id,targetItem,plan.causality.attack?.range,request.outcome,attackInstanceId);
        if(recoil) animateCantrip({...recoil,scope});
        const lash=fireShieldVisual(scope.item.id,targetItem,plan.causality.attack?.range,request.outcome,attackInstanceId);
        if(lash) animateCantrip({...lash,scope});
        const absorbed=invulnerableHit(scope.item.id,targetItem,plan.causality.targets?.find(row=>row.id===targetItem.id),attackInstanceId);
        if(absorbed) animateCantrip({...absorbed,scope});
        if (scope.isCurrent()) for (const visual of hitRetaliationVisuals(plan,attackInstanceId))
          void Promise.resolve().then(()=>emitFeature({...visual,sceneEpoch:scope.epoch}))
            .catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
        const retribution=scope.isCurrent()?retributionVisual(scope.item.id,targetItem,request.outcome,attackInstanceId):null;
        if(retribution) void Promise.resolve().then(()=>emitFeature({...retribution,sceneEpoch:scope.epoch}))
          .catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
        for(const rider of plan.causality.riders || []) {
          const spellId=getPcAttackRider(rider.featureId || rider.id)?.spellId;
          // One sacred blow on a hit: Divine Smite's.
          if(spellId==="divine-favor" && loneBlow) continue;
          if (spellId === "phb2014-sortilegio") {
            animateCantrip({ spellId, casterId: scope.item.id, targetIds: [targetItem.id], eventId: attackInstanceId + ":" + spellId,
              facts: { cue: "hit", outcomes: { [targetItem.id]: request.outcome } }, scope });
            continue;
          }
          if(spellId==="hunters-mark") {
            animateCantrip({spellId,casterId:scope.item.id,targetIds:[targetItem.id],eventId:attackInstanceId+":"+spellId,
              facts:{cue:"hit",weaponHit:true},scope});
            continue;
          }
          if(!["divine-favor","xanathar-assorbire-elementi","tasha-sudario-spirituale"].includes(spellId)) continue;
          animateCantrip({spellId,casterId:scope.item.id,targetIds:[targetItem.id],eventId:attackInstanceId+":"+spellId,
            ...(spellId===absorbId ? {placementChoice:absorbedRelease(scope.item,rider)} : {}),
            facts:{cue: /necrot/i.test(rider.damageType || "") && spellId==="tasha-sudario-spirituale" ? "darkHit" : "hit"},scope});
        }
      }
      // The console resolves each strike independently. The final teleport is a separate commit.
      const steel=plan.causality.spell?.spellId==="xanathar-colpo-del-vento-dacciaio";
      const mockery=plan.causality.cantrip?.spellId==="vicious-mockery";
      const elemental=directionFor(plan.causality.cantrip?.spellId || plan.causality.spell?.spellId)?.attempt===true;
      const attempt=elemental || plan.causality.cantrip?.spellId==="shocking-grasp";
      // Scorching Ray: each attack is one of its rays.
      const ray=plan.causality.spell?.spellId==="scorching-ray" ? Math.max(0,(Number(plan.causality.spell.index) || 1)-1) : null;
      if (result.duplicate !== true && plan.causality.cantrip?.spellId === "produce-flame"
          && (reached || request.outcome === "miss") && scope.isCurrent()) {
        const held = scope.item.metadata?.[ID + "/meta"]?.[ID + "/spells"]?.find(s =>
          s.spellId === "produce-flame" && s.casterId === scope.item.id);
        if (held?.instanceId) {
          // A throw consumes the hand visual only. Leave spell tracking to the GM.
          void api.scene.items.updateItems([scope.item.id], rows => {
            if (rows[0]?.metadata?.[ID + "/meta"]?.[ID + "/spells"]?.some(s => s.instanceId === held.instanceId))
              rows[0].metadata[ID + "/flameThrown"] = held.instanceId;
          }).catch(error => console.warn("[spell] held flame", error));
        }
      }
      // Each activation's clips on the creature they reach: the attacker (a guard), the die's second creature or the target.
      // A rider with clips (Divine Strike) lands with the blow; its damage type is the one dealt.
      const struckBy=["hit","critical"].includes(request.outcome)?(plan.causality.riders || []).flatMap(({featureId,type,slotLevel,amount})=>{
        if (featureId===POWER_SURGE) return [{featureId,onId:targetItem.id,self:false,accentOnly:true,
          visualFacts:{affected:amount>0?[targetItem.id]:[]}}];
        return featureScores.some(entry=>entry.id===featureId && entry.strike) && (!loneBlow || featureId===loneBlow)
          ?[{featureId,onId:targetItem.id,self:false,element:type,...(slotLevel?{slotLevel}:{}),...(strikesOnCue(featureId)?{cue:"hit"}:{})}]:[];
      }):[];
      if (actionId===STAR_ARROW && ["hit","critical"].includes(request.outcome))
        struckBy.push({featureId:STAR_ARROW,onId:targetItem.id,self:false});
      // A mechanical hit removes the bond in the attack command, including Undo.
      // Keep the visual-only marker for old uses without a target condition.
      const consumed=plan.causality.riders?.some(r=>r.featureId===PLANAR);
      const planar=result.duplicate!==true && scope.isCurrent()
        ?planarVisual(scope.item,targetItem,plan.causality.attack,request.outcome,consumed?"":scope.item.metadata?.[FEATURE_SPENT_META_KEY]):null;
      if(planar) {
        struckBy.push(planar);
        if (!consumed) void api.scene.items.updateItems([scope.item.id],rows=>{ if(rows[0]) rows[0].metadata[FEATURE_SPENT_META_KEY]=planar.spends; })
          .catch(error=>console.warn("[pc-attack] planar mark:",error?.message || error));
      }
      if (request.monkMode==="curve" && result.duplicate!==true && scope.isCurrent() && ["hit","critical"].includes(request.outcome)) {
        const first=scope.item.metadata?.[ID+"/meta"]?.pcAttackState?.lastAttack?.targetId;
        void Promise.resolve().then(()=>emitFeature({featureId:CURVE,casterId:sourceId,targetIds:[first,targetItem.id],
          eventId:attackInstanceId+":"+CURVE,lifecycleId:attackInstanceId+":"+CURVE,sceneEpoch:scope.epoch,impactIds:[targetItem.id]}))
          .catch(error=>console.warn("[pc-attack] Tiro Curvo:",error?.message || error));
      }
      // Seeking Arrow has no attack roll: it reaches its creature whatever the save says, as long as it does something.
      const seeking=featureScores.find(entry=>entry.id===plan.causality.mode?.id)?.id;
      if(seeking && reached && ["failed","passed"].includes(request.outcome)) struckBy.push({featureId:seeking,onId:targetItem.id,self:false});
      const blessedTarget=blessedRecipient(plan.causality);
      if(blessedTarget) struckBy.push({featureId:blessed,onId:blessedTarget,accentOnly:true,visualFacts:{damaged:[blessedTarget]}});
      const components=plan.causality.targets?.find(row=>row.id===targetItem.id)?.damageComponents || [];
      if (components.some(c=>c.id==="r:"+BITES && c.amount>0))
        struckBy.push({featureId:BITES,onId:targetItem.id,accentOnly:true});
      if (components.some(c=>c.id==="order-wrath" && c.amount>0))
        struckBy.push({featureId:ORDER_WRATH,onId:targetItem.id,accentOnly:true,cue:"spend"});
      if (actionId===BITE && plan.casterHealChange) {
        const change=result.changes?.find(row=>row.id===sourceId);
        if (change?.afterMetadata?.hp?.value > plan.casterHealChange.change.hp)
          struckBy.push({featureId:BITE,onId:sourceId,self:true});
      }
      if (["hit","critical"].includes(request.outcome) && (request.monkMode===storm || request.monkMode?.startsWith("whirlwind"))) {
        const turn=plan.options.metadataPatches.find(p=>p.id===sourceId)?.fields.pcAttackState?.value?.monkTurn;
        const featureId=request.monkMode.endsWith("-surge")?turn?.surgeFeature:turn?.actionFeature;
        const hit=request.monkMode===storm?turn?.animalTargets:turn?.[multiKey(request.monkMode)]?.targets;
        if (hit?.at(-1)===targetItem.id && directionFor(featureId))
          struckBy.push({featureId,onId:targetItem.id,visualFacts:{damaged:[targetItem.id]}});
      }
      if (result.duplicate!==true && scope.isCurrent() && ["hit","critical"].includes(request.outcome)) {
        const hits=plan.options.metadataPatches?.find(p=>p.id===sourceId)?.fields?.pcAttackState?.value?.monkTurn?.flurryHits;
        struckBy.push(...monkStrikes({actionId,outcome:request.outcome,mode:request.monkMode,hits,
          activations:plan.causality.activations,onId:targetItem.id,returning:isMissileReturn(actionId),
          fiery:fireSnakeStrike(action,scope.item,scope.turnState?.round)!==action}));
      }
      const shownFeatures=result.duplicate===true?[]:[...struckBy,...rogueStrikes(plan.causality,targetItem.id),...(plan.causality.activations || []).flatMap(({featureId,effect,secondary,save,burst})=>{
        if (featureId===PALM || featureId===HARM || featureId===FANGS) return [];
        if (featureId===rogue.opening || featureId===rogue.rend || featureId===rogue.wails) return [];
        if (featureId==="chierico-dominio-della-tempesta-colpo-del-tuono-e-del-fulmine" &&
          !plan.causality.targets?.find(row=>row.id===targetItem.id)?.damageComponents?.some(c=>c.type==="lightning" && c.amount>0)) return [];
        const confirmed=confirmedStrike(directionFor(featureId),{effect,save},request.outcome,plan.causality.cantrip?.spellId);
        if(confirmed) return [{featureId,onId:targetItem.id,visualFacts:confirmed,accentOnly:featureId===lethargy}];
        const score=featureScores.find(entry=>entry.id===featureId);
        if(!score || featureId===seeking || !(effect?.applied || score.strike)) return [];
        const onId=effect?.self?scope.item.id:score.strike==="secondary"?secondary?.targetId:targetItem.id;
        // A second blow on the creature waits for the first.
        // onward: the blow goes on to a second creature (Sweeping Attack); burst: it reaches those around (Bursting Arrow). The
        // save's outcome only for the clips that tell it apart.
        const nextId=score.onward && secondary?.targetId!==onId?secondary?.targetId:"";
        const alsoIds=[nextId,...(burst || []).map(row=>row.targetId)].filter(id=>id && id!==onId);
        const manualPush = ((pushingAttack(featureId) && save?.outcome === "failed")
          || (featureId === REPELLING && plan.causality.cantrip?.spellId === "eldritch-blast"
            && request.activations?.some(a => a.id === REPELLING && !a.pushMeters)))
          && effect?.applied === true
          && ["hit","critical"].includes(request.outcome) && result.status === "applied"
          && !plan.options.sideEffects?.some(op => op.type === "token:teleport" && op.targetId === onId);
        return onId?[{featureId,onId,self:effect?.self===true,...(score.strike && struckBy.some(row=>!row.accentOnly && row.onId===onId)?{wait:16}:{}),
          ...(manualPush ? {visualFacts:{manualPush:onId}} : {}),
          ...(nextId?{nextId}:{}),...(alsoIds.length?{alsoIds}:{}),
          ...(save?.outcome && score.phases.some(phase=>phase.when==="failed")?{saved:save.outcome}:{})}]:[];
      })];
      const timedByFeature=new Set();
      const spellShown=plan.causality.cantrip?.spellId || plan.causality.spell?.spellId || woven?.spellId;
      // The confirmed invocations accent the same ray. Geometry and audience lookups can finish in any order.
      const invocation = id => id === lethargy || id === REPELLING;
      const firedAt = spellShown === "eldritch-blast" && shownFeatures.some(row=>invocation(row.featureId)) ? hostClock()?.() : null;
      const blast = Number.isFinite(firedAt) ? {blastStart:firedAt + SHORT_CLIP_LEAD_MS} : null;
      for(const {featureId,onId,self,element,slotLevel,wait,cue,spends,nextId,alsoIds=[],saved,visualFacts,accentOnly} of scope.isCurrent()?shownFeatures:[]) {
        const linked = invocation(featureId) ? blast : null;
        // Only a primary blow claims the contact. An accent may still reach a second victim.
        const impactIds=[];
        for (const id of [...(self || accentOnly ? [] : [onId]), ...alsoIds]) {
          if (timedByFeature.has(id) || (spellShown && id===targetItem.id)) continue;
          timedByFeature.add(id);
          impactIds.push(id);
        }
        void Promise.resolve().then(()=>emitFeature({featureId,casterId:scope.item.id,targetIds:[onId,...(nextId?[nextId]:[])],
          eventId:`${attackInstanceId}:${featureId}`,lifecycleId:`${attackInstanceId}:${featureId}`,sceneEpoch:scope.epoch,
          ...(linked||visualFacts||element||wait||cue||nextId||saved?{facts:{...linked,...visualFacts,...(element?{element}:{}),...(slotLevel?{slotLevel}:{}),...(wait?{wait}:{}),...(cue?{cue}:{}),...(spends?{spends}:{}),
            ...(nextId?{from:onId}:{}),...(saved?{outcomes:{[onId]:saved}}:{})}}:{}),
          ...(impactIds.length?{impactIds}:{})}))
          .catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
      }
      // Inspiring Smite: on whoever took its temporary hit points, as the smite's light goes out.
      for(const {featureId,tempHp} of result.duplicate!==true && scope.isCurrent()?plan.causality.activations || []:[]) {
        const wait=featureScores.find(entry=>entry.id===featureId)?.afterBlow;
        const targetIds=(tempHp || []).filter(row=>row.after>row.before).map(row=>row.targetId);
        if(!wait || !targetIds.length) continue;
        void Promise.resolve().then(()=>emitFeature({featureId,casterId:scope.item.id,targetIds,eventId:`${attackInstanceId}:${featureId}`,
          lifecycleId:`${attackInstanceId}:${featureId}`,sceneEpoch:scope.epoch,facts:{wait}}))
          .catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
      }
      if(result.duplicate!==true && (reached || (spellShown === "vampiric-touch" && request.outcome === "miss") || steel || mockery || (attempt && request.outcome==="miss") || (elemental && request.outcome==="passed"))) animateCantrip({
        timedIds:[...timedByFeature],
        ...(attempt ? {facts:{...blast,outcomes:{[targetItem.id]:request.outcome},...(elemental ? {damaged:plan.change?.changed ? [targetItem.id] : []} : {}),...(ray!==null ? {ray} : {})}} : {}),
        ...(mockery ? {facts:mockeryFacts(targetItem, request.outcome)} : {}),
        ...(woven?.spellId===thunderBlade ? {facts:{bladeHit:bladeContact(woven)}} : {}),
        ...(spellShown==="acid-splash" ? {facts:{outcomes:{[targetItem.id]:request.outcome}}} : {}),
        ...(steel ? {facts:{strike:true,first:plan.causality.spell.firstOfCast,
          opening:result.status==="applied" && result.committed!==false && plan.causality.spell.firstOfCast===true,
          outcomes:{[targetItem.id]:request.outcome}}} : {}),
        ...(plan.causality.spell?.spellId==="inflict-wounds" ? {facts:{outcomes:{[targetItem.id]:request.outcome}}} : {}),
        ...(spellShown === "vampiric-touch" ? { facts: touchFacts(result, scope.item.id, targetItem.id, request.outcome) }
          : directionFor(spellShown)?.catalogue ? { facts: catalogueFacts({
            spellId: spellShown, instanceId: attackInstanceId + ":spell", casterId: scope.item.id,
            targetIds: [targetItem.id], outcomes: { [targetItem.id]: request.outcome },
          }, result) } : {}),
        spellId:spellShown,casterId:scope.item.id,
        targetIds:[targetItem.id,...(woven?.secondaryTargetId?[woven.secondaryTargetId]:[])],eventId:attackInstanceId,
        lifecycleId:withPill?`${attackInstanceId}:spell`:attackInstanceId,persistent:withPill,scope});
      if(result.duplicate!==true && scope.isCurrent()) {
        const animated = reached ? [targetItem.id,woven?.secondaryTargetId,...timedByFeature] : [];
        announceImpacts(struckTargets(plan.causality.targets).filter(id=>!animated.includes(id)),scope.epoch);
      }
      const warnings=[];
      // Post-commit projections run once; they never mutate canonical HP.
      const damaged=[...(plan.overchannelDamage?[plan.overchannelDamage]:[]),...(plan.guardianChanges || []),...(plan.vengeance?[plan.vengeance]:[]),...(plan.change?.changed?[{item:targetItem,change:plan.change}]:[]),
        ...(plan.secondaryChange?.changed?[{item:plan.secondaryItem,change:plan.secondaryChange}]:[]),
        ...(plan.burstChanges || []).map(row=>({item:row.item,change:row.change}))];
      if(result.duplicate!==true && scope.isCurrent()) for(const row of damaged) {
        try {warnings.push(...(await postDamage({item:row.item,change:row.change,result,sceneEpoch:scope.epoch,
          sceneIdentity:scope.scene.sceneIdentity,isCurrent:scope.isCurrent,sourceId:row.sourceId || scope.item.id}) || []));}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      if(result.duplicate!==true && plan.tempHpChanges?.length && scope.isCurrent()) {
        try {await postTempHp({rows:plan.tempHpChanges.filter(row=>row.item.id!==plan.vengeance?.item.id),sceneEpoch:scope.epoch,isCurrent:scope.isCurrent});}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      // Vampiric Touch: the caster's healing, projected like temporary hit points (HP bar, text, hpMemory, labels).
      if(result.duplicate!==true && plan.casterHealChange && !plan.vengeance && scope.isCurrent()) {
        try {await postTempHp({rows:[plan.casterHealChange],sceneEpoch:scope.epoch,isCurrent:scope.isCurrent});}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      // Pills on a creature the damage projection did not refresh (the attacker, or a target left at the same HP).
      const labelIds=(plan.labelTargetIds || []).filter(id=>!damaged.some(row=>row.item.id===id));
      if(result.duplicate!==true && labelIds.length && scope.isCurrent()) {
        try {await refreshLabels(labelIds);}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      draft.result={...result,attackInstanceId,outcome:request.outcome,damageComponents:plan.damageComponents,warnings,
        ...(plan.secondPush && !result.duplicate?{secondPush:true}:{}),
        transferText:plan.options.history?.payload?.damageReactions?.find(r=>r.reactionId==="protective-bond" && r.id===targetItem.id)?.text,
        riders:structuredClone(plan.causality.riders || []),extras:structuredClone(plan.causality.extras || []),
        activations:structuredClone(plan.causality.activations || []),
        ...(plan.causality.vampiricBite?{vampiricBite:{...plan.causality.vampiricBite}}:{}),
        tempHp:(plan.tempHpChanges || []).map(row=>({id:row.item.id,name:row.item.name || row.item.id,before:row.change.tempHp,after:row.change.afterTempHp})),
        ...(plan.forcedAttack && !result.duplicate ? {forcedAttack:plan.forcedAttack}:{}),
        followUps:[...(plan.followUps || []),...(plan.options.history?.payload?.wildRetribution || []).map(row=>row.text),
          ...(plan.options.history?.payload?.hitRetaliations || []).map(row=>row.text)],cantrip:plan.causality.cantrip ? structuredClone(plan.causality.cantrip) : null,
        spell:plan.causality.spell ? structuredClone(plan.causality.spell) : null,
        manualRemainder:plan.options?.history?.payload?.manualRemainder || "",conditions:(plan.causality.conditionsApplied || []).map(entry=>entry.condition),
        ...(draft.reaction?{reaction:{...draft.reaction}}:{}),
        ...(request.monkMode==="slayer-counter"?{counterSave:["hit","critical"].includes(request.outcome)?"passed":"roll"}:{}),
        // The readied spell this attack released (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md).
        ...(plan.causality.readiedRelease?{readiedRelease:{...plan.causality.readiedRelease}}:{}),
        target:{id:targetItem.id,name:targetItem.name || targetItem.id},
        attackDamage:plan.change?.requested ?? 0,
        ...(plan.causality.weaponCantrip?{weaponCantrip:structuredClone(plan.causality.weaponCantrip)}:{}),
        ...(plan.secondaryChange?{secondary:{id:plan.secondaryItem.id,name:plan.secondaryItem.name || plan.secondaryItem.id,
          before:plan.secondaryChange.hp,after:plan.secondaryChange.afterHP}}:{}),
        hpChange:plan.change?{before:plan.change.hp,after:committedHpFor(result,targetItem.id) ?? plan.change.afterHP,hpMax:plan.change.hpMax,
          ...(plan.change.tempHp || plan.change.afterTempHp?{tempBefore:plan.change.tempHp,tempAfter:plan.change.afterTempHp}:{})}:null,
        historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
      return structuredClone(draft.result);
    } finally {busy.delete(sourceId);}
  }
  // Steel Wind Strike (CAP-TELEPORT, lotto T3): whether the cell reached is within 5 feet of a creature the cast
  // attacked, edge to edge on the grid like the area tool. null when the scene cannot say.
  async function nextToAttacked(item,position,attackedIds) {
    try {
      const dpi=Number(await api.scene.grid.getDpi());
      const bounds=id=>api.scene.items.getItemBounds([id]).catch(()=>null);
      const [own,...others]=await Promise.all([bounds(item.id),...attackedIds.map(bounds)]);
      const dx=position.x-Number(item.position?.x),dy=position.y-Number(item.position?.y);
      if(!own || !(dpi>0) || !Number.isFinite(dx) || !Number.isFinite(dy)) return null;
      const arrived={min:{x:own.min.x+dx,y:own.min.y+dy},max:{x:own.max.x+dx,y:own.max.y+dy}};
      const gaps=others.filter(Boolean).map(box=>Math.max(0,box.min.x-arrived.max.x,arrived.min.x-box.max.x,
        box.min.y-arrived.max.y,arrived.min.y-box.max.y)/dpi);
      return gaps.length?gaps.some(gap=>gap<0.5):null;
    } catch {return null;}
  }
  // The teleport after the cast's attacks: a move only, closing the cast, in one History entry Undo puts back. The
  // GM's cell is never refused (decision D3): the answer says when it is not next to a creature attacked.
  async function executePcAttackSpellTeleport({sourceId,castId,position,sceneIdentity}={}) {
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const plan=pcAttackSpellTeleportPlan({sourceItem:scope.item,castId,position,turnState:scope.turnState});
      if(!plan.ok) throw new Error(plan.reason);
      const nextToTarget=await nextToAttacked(scope.item,plan.position,plan.attackedIds);
      if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
      const commandId=newId();
      const label=`${plan.spell.name} · teletrasporto`;
      const result=await runMutation([],{
        commandId,correlationId:commandId,sourceId:scope.item.id,targetIds:[scope.item.id],kind:"spell",label,
        metadataPatches:[{id:scope.item.id,fields:{[PC_ATTACK_STATE_FIELD]:plan.statePatch}}],
        sideEffects:[{type:"token:teleport",spellId:plan.spell.spellId,targetId:scope.item.id,position:plan.position,skipAnimation:true}],
        history:{kind:"spell",label,payload:{causality:buildSpellCausality({eventType:"active-resolution",spellId:plan.spell.spellId,
          spellName:plan.spell.name,casterId:scope.item.id,casterName:scope.item.name,action:{id:"steel-wind-teleport",label:"Teletrasporto"},
          targets:[scope.item],targetIds:[scope.item.id]})}},
        sceneIdentity:sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch,
      });
      requireApplied(result);
      if(plan.spell.spellId==="xanathar-colpo-del-vento-dacciaio" && result.committed!==false && committedStep(result,scope.item.id)){
        animateCantrip({spellId:plan.spell.spellId,casterId:scope.item.id,targetIds:[],eventId:commandId,
          facts:{returnAt:plan.position},scope});
      }
      return {...result,teleport:{position:plan.position,nextToTarget},historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
    } finally {busy.delete(sourceId);}
  }
  // 3C: the tracked creatures near a token (the caster for an area cantrip, the target for Bursting Arrow), by the
  // edge-to-edge grid distance of the area tool. A proposal: the GM ticks or unticks them.
  async function getPcAttackNearby({sourceId,centerId,radiusFeet}={}) {
    const [itemsRead]=quietReads([api.scene.items.getItems()]);
    const scope=await session(sourceId);
    const items=await itemsRead;
    const tracked=[scope.item,...bossActionTargets(items,scope.item.id)];
    if(!tracked.some(item=>item.id===centerId)) return [];
    const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
    const rows=[];
    for(const item of tracked) {
      try {rows.push({id:item.id,bounds:await api.scene.items.getItemBounds([item.id])});} catch {}
    }
    if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
    return pcAttackNearbyIds({centerId,rows,dpi,feetPerCell:bossFeetPerCell(scale),radiusFeet});
  }
  // 3C: an attack against every creature of an area (area cantrips, Piercing Arrow): one command for all of them.
  async function executePcAttackArea(request={}) {
    const {sourceId,actionId}=request;
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const action=attackOf(scope.item,actionId);
      if(request.expectedAction!==undefined && JSON.stringify(request.expectedAction)!==JSON.stringify(action))
        throw new Error("L'azione è cambiata nel profilo: riapri l'attacco.");
      const wanted=Array.isArray(request.members)?request.members:[];
      const ids=wanted.map(member=>member?.targetId).filter(Boolean);
      const rawItems=ids.length?await api.scene.items.getItems(ids):[];
      // Read like the single target: a token linked to its boss (Rimebound Link) resists as the console showed it.
      const items=await Promise.all(rawItems.map(item=>withLinkDefenses(item,scope.turnState?.round)));
      const bossLinkResisted=items.filter((item,index)=>item!==rawItems[index]).map(item=>item.id);
      const members=wanted.map(member=>{
        const item=items.find(candidate=>candidate.id===member?.targetId);
        if(!item) throw new Error("Una creatura dell'area non è più presente nella scena.");
        return {item,outcome:member.outcome,...(member.sculpted===true?{sculpted:true}:{})};
      });
      if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
      const attackInstanceId=request.attackInstanceId || newId();
      const decisionKey=JSON.stringify({kind:"area",sourceId,actionId,monkMode:request.monkMode || "",spellId:request.spellId || "",attackMode:request.attackMode || "",
        members:wanted,componentAmounts:Object.entries(request.componentAmounts || {}).sort(([a],[b])=>a.localeCompare(b)),
        riders:request.riders ?? null,extras:request.extras ?? null,modeAmount:request.modeAmount ?? null,expectedDefenses:request.expectedDefenses ?? null,
        damageReactions:request.damageReactions ?? null});
      let draft=drafts.get(attackInstanceId);
      if(draft && (draft.decisionKey!==decisionKey || draft.options.sceneIdentity!==scope.scene.sceneIdentity))
        throw new Error("Le decisioni o la scena dell'attacco sono cambiate: riapri l'attacco.");
      if(draft?.result) return {...structuredClone(draft.result),duplicate:true};
      if(action.source?.featureId===DAWN) {
        const nearby=await getPcAttackNearby({sourceId,centerId:sourceId,radiusFeet:30});
        if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
        if(ids.some(id=>!nearby.includes(id))) throw new Error("Verifica i bersagli di Fulgore dell’Alba entro 9 m.");
      }
      if(!draft) {
        const plan=buildPcAttackAreaMutation({action,monkMode:request.monkMode || "",spellId:request.spellId || "",attackMode:request.attackMode || "",sourceItem:scope.item,members,
          componentAmounts:request.componentAmounts || {},riders:request.riders || [],extras:request.extras || [],modeAmount:request.modeAmount ?? null,
          attackInstanceId,expectedDefenses:request.expectedDefenses || {},turnState:scope.turnState,
          damageReactions:Array.isArray(request.damageReactions)?request.damageReactions:[]});
        if (action.id.endsWith(":repulsivo") && action.id.startsWith(PC_ATTACK_BREATH_PREFIX)) {
          const failed=members.filter(m=>m.outcome==="failed");
          failed.forEach(({item},index)=>appendPush(plan.options.metadataPatches,{item,index,total:failed.length,
            origin:scope.item.position,event:attackInstanceId,spellId:action.id,title:"Soffio repulsivo",distance:6,mode:"away"}));
        }
        // Lot R3b-4: the reactors' reaction and resource in the attack's own command, read again now.
        if(Array.isArray(request.damageReactions) && request.damageReactions.length) await spendDamageReactions(request.damageReactions,plan,scope);
        draft={decisionKey,plan,options:{...plan.options,...(bossLinkResisted.length?{bossLinkResisted}:{}),
          sceneIdentity:request.sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch}};
        drafts.set(attackInstanceId,draft);
      }
      const plan=draft.plan;
      const result=await runMutation(structuredClone(plan.operations),structuredClone(draft.options));
      try {requireApplied(result);}
      catch(error) {
        if(["conflict","rejected"].includes(result?.status) && result.committed!==true)
          error.message="Lo stato è cambiato prima del commit (creature, profilo o turno). Riapri l'attacco e verifica.";
        throw error;
      }
      // The creatures the area reached (29/11): not the immune ones, nor a passed save that took nothing; none, no animation.
      const reachedIds=plan.rows.filter(row=>row.outcome!=="immune" && !(row.outcome==="passed" && row.factor==="zero"))
        .map(row=>row.item.id);
      const blessedTarget=blessedRecipient(plan.causality);
      if (result.duplicate!==true && blessedTarget && scope.isCurrent()) {
        const eventId=attackInstanceId+":"+blessed;
        void Promise.resolve().then(()=>emitFeature({featureId:blessed,casterId:sourceId,targetIds:[blessedTarget],
          eventId,lifecycleId:eventId,sceneEpoch:scope.epoch,facts:{damaged:[blessedTarget]}}))
          .catch(error=>console.warn("[pc-attack] Colpi Benedetti:",error?.message || error));
      }
      // Piercing Arrow: one arrow through all of them, each taking its colour as it passes.
      const lane=featureScores.find(entry=>entry.id===plan.causality.mode?.id)?.id;
      if(result.duplicate!==true && plan.causality.breath?.featureId===BURST) {
        const failed=plan.rows.filter(r=>r.outcome==="failed").map(r=>r.item.id);
        const point=request.areaCenter;
        if(scope.isCurrent()) void Promise.resolve().then(()=>emitFeature({featureId:BURST,casterId:sourceId,targetIds:failed,
          eventId:attackInstanceId,lifecycleId:attackInstanceId,sceneEpoch:scope.epoch,impactIds:failed,
          ...(point ? {preview:{type:"circle",start:point,destination:point}} : {})}))
          .catch(error=>console.warn("[pc-attack] Esplosione Solare:",error?.message || error));
      } else if(result.duplicate!==true && plan.causality.breath?.featureId===DAWN) {
        void import("./classFeatureRuntime.js").then(async({darknessInReach})=>{
          if(!scope.isCurrent()) return;
          const darkness=await darknessInReach(sourceId,9);
          if(scope.isCurrent()) return emitFeature({featureId:DAWN,casterId:sourceId,targetIds:reachedIds,
            eventId:attackInstanceId,lifecycleId:attackInstanceId,sceneEpoch:scope.epoch,facts:{darkness}});
        }).catch(error=>console.warn("[pc-attack] Fulgore:",error?.message || error));
      } else if(result.duplicate!==true && reachedIds.length && lane) {
        if(scope.isCurrent()) void Promise.resolve().then(()=>emitFeature({featureId:lane,casterId:scope.item.id,targetIds:reachedIds,eventId:`${attackInstanceId}:${lane}`,
          lifecycleId:`${attackInstanceId}:${lane}`,sceneEpoch:scope.epoch,impactIds:reachedIds})).catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
      } else if(result.duplicate!==true && (reachedIds.length || plan.causality.cantrip?.spellId==="tasha-turbine-di-spade"))
        animateCantrip({spellId:plan.causality.cantrip?.spellId,casterId:scope.item.id,
        targetIds:reachedIds,eventId:attackInstanceId,scope,
        ...(directionFor(plan.causality.cantrip?.spellId)?.elemental ? {facts:{outcomes:Object.fromEntries(plan.rows.map(row=>[row.item.id,row.outcome]))}} : {})});
      const warnings=[];
      if(result.duplicate!==true && scope.isCurrent()) for(const row of [...plan.changes,...(plan.guardianChanges || [])]) {
        try {warnings.push(...(await postDamage({item:row.item,change:row.change,result,sceneEpoch:scope.epoch,
          sceneIdentity:scope.scene.sceneIdentity,isCurrent:scope.isCurrent,sourceId:scope.item.id}) || []));}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      // The metallic breath's conditions on creatures the damage projection did not refresh.
      const areaLabelIds=(plan.labelTargetIds || []).filter(id=>!plan.changes.some(row=>row.item.id===id));
      if(result.duplicate!==true && areaLabelIds.length && scope.isCurrent()) {
        try {await refreshLabels(areaLabelIds);}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      draft.result={...result,attackInstanceId,area:true,warnings,
        rows:plan.rows.map(row=>({id:row.item.id,name:row.item.name || row.item.id,outcome:row.outcome,
          damage:row.damageComponents.reduce((sum,component)=>sum+component.amount,0),before:row.change.hp,after:row.change.afterHP})),
        historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
      return structuredClone(draft.result);
    } finally {busy.delete(sourceId);}
  }
  // Quivering Palm, ending the vibrations: an action of its own (not an attack), the same command path.
  async function endQuiveringPalm(request={}) {
    const {sourceId,targetId}=request;
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const [rawTargetItem]=targetId?await api.scene.items.getItems([targetId]):[];
      const targetItem=await withLinkDefenses(rawTargetItem,scope.turnState?.round);
      if(!targetItem) throw new Error("Il bersaglio non è più presente nella scena.");
      if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'attacco.");
      const attackInstanceId=request.attackInstanceId || newId();
      const decisionKey=JSON.stringify({kind:"quivering-palm",sourceId,targetId,outcome:request.outcome || "",amount:request.amount ?? null,
        ignoredDefenses:request.ignoredDefenses ?? null,expectedDefenses:request.expectedDefenses ?? null});
      let draft=drafts.get(attackInstanceId);
      if(draft && (draft.decisionKey!==decisionKey || draft.options.sceneIdentity!==scope.scene.sceneIdentity))
        throw new Error("Le decisioni o la scena sono cambiate: riapri l'attacco.");
      if(draft?.result) return {...structuredClone(draft.result),duplicate:true};
      if(!draft) {
        const plan=buildPcAttackQuiveringPalmMutation({sourceItem:scope.item,targetItem,outcome:request.outcome,amount:request.amount,attackInstanceId,
          ignoredDefenses:request.ignoredDefenses || [],expectedDefenses:request.expectedDefenses,turnState:scope.turnState});
        draft={decisionKey,plan,options:{...plan.options,...(targetItem!==rawTargetItem?{bossLinkResisted:[targetItem.id]}:{}),
          sceneIdentity:request.sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch}};
        drafts.set(attackInstanceId,draft);
      }
      const plan=draft.plan;
      const result=await runMutation(structuredClone(plan.operations),structuredClone(draft.options));
      try {requireApplied(result);}
      catch(error) {
        if(["conflict","rejected"].includes(result?.status) && result.committed!==true)
          error.message="Lo stato è cambiato prima del commit (bersaglio o profilo). Riapri l'attacco e verifica.";
        throw error;
      }
      const warnings=[];
      if(result.duplicate!==true && scope.isCurrent()) {
        if (request.outcome!=="none") {
          void Promise.resolve().then(()=>emitFeature({featureId:PALM,casterId:targetItem.id,targetIds:[targetItem.id],
            eventId:attackInstanceId,lifecycleId:attackInstanceId,sceneEpoch:scope.epoch,impactIds:struckTargets(plan.causality.targets)}))
            .catch(error=>console.warn("[pc-attack] Palmo Tremante:",error?.message || error));
        }
        if(plan.change?.changed) {
          try {warnings.push(...(await postDamage({item:targetItem,change:plan.change,result,sceneEpoch:scope.epoch,
            sceneIdentity:scope.scene.sceneIdentity,isCurrent:scope.isCurrent,sourceId:scope.item.id}) || []));}
          catch(error) {warnings.push(String(error?.message || error));}
        } else {
          try {await refreshLabels([targetItem.id]);}
          catch(error) {warnings.push(String(error?.message || error));}
        }
      }
      draft.result={...result,attackInstanceId,outcome:request.outcome,quiveringPalm:true,damageComponents:plan.damageComponents,warnings,
        target:{id:targetItem.id,name:targetItem.name || targetItem.id},
        hpChange:plan.change?{before:plan.change.hp,after:committedHpFor(result,targetItem.id) ?? plan.change.afterHP,hpMax:plan.change.hpMax,
          ...(plan.change.tempHp || plan.change.afterTempHp?{tempBefore:plan.change.tempHp,tempAfter:plan.change.afterTempHp}:{})}:null,
        historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
      return structuredClone(draft.result);
    } finally {busy.delete(sourceId);}
  }
  // Grapple and Shove (pcAttackManeuverCore.js), and the end of a grapple: actions of their own, the same command path.
  // The plan is built from the creatures read now; the draft keeps it for a retry after a lost acknowledgement.
  // shown: the clips of a feature with its own, once, after the commit.
  async function runManeuver(request,decision,build,shown=null) {
    const {sourceId}=request;
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const attackInstanceId=request.attackInstanceId || newId();
      const decisionKey=JSON.stringify(decision);
      let draft=drafts.get(attackInstanceId);
      if(draft && (draft.decisionKey!==decisionKey || draft.options.sceneIdentity!==scope.scene.sceneIdentity))
        throw new Error("Le decisioni o la scena sono cambiate: riapri l'azione.");
      if(draft?.result) return {...structuredClone(draft.result),duplicate:true};
      if(!draft) {
        const plan=await build(scope,attackInstanceId);
        if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri l'azione.");
        draft={decisionKey,plan,options:{...plan.options,sceneIdentity:request.sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch}};
        drafts.set(attackInstanceId,draft);
      }
      const plan=draft.plan;
      const result=await runMutation(structuredClone(plan.operations),structuredClone(draft.options));
      try {requireApplied(result);}
      catch(error) {
        if(["conflict","rejected"].includes(result?.status) && result.committed!==true)
          error.message="Lo stato è cambiato prima del commit (creature o condizioni). Riapri l'azione e verifica.";
        throw error;
      }
      if(shown && result.duplicate!==true && scope.isCurrent()) shown(scope,attackInstanceId);
      const warnings=[];
      // The pills changed without damage: the map labels of the creatures concerned.
      if(result.duplicate!==true && scope.isCurrent() && plan.labelTargetIds?.length) {
        try {await refreshLabels(plan.labelTargetIds);}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      draft.result={...result,attackInstanceId,maneuver:structuredClone(plan.causality.maneuver),warnings,
        ...(plan.causality.turnAction?{turnAction:structuredClone(plan.causality.turnAction)}:{}),
        target:{id:plan.causality.targets[0].id,name:plan.causality.targets[0].name},
        ...(plan.manualText?{manualText:plan.manualText}:{}),
        historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
      return structuredClone(draft.result);
    } finally {busy.delete(sourceId);}
  }
  async function executePcManeuver(request={}) {
    const {sourceId,targetId}=request;
    return runManeuver(request,{kind:"maneuver",sourceId,targetId,maneuver:request.kind || "",outcome:request.outcome || "",effect:request.effect || ""},
      async(scope,attackInstanceId)=>{
        const [targetItem]=targetId?await api.scene.items.getItems([targetId]):[];
        if(!targetItem) throw new Error("Il bersaglio non è più presente nella scena.");
        const plan=buildPcManeuverMutation({kind:request.kind,sourceItem:scope.item,targetItem,outcome:request.outcome,effect:request.effect,
          attackInstanceId,turnState:scope.turnState});
        if (request.kind==="shove" && ["push","charge"].includes(request.effect) && request.outcome==="success")
          appendPush(plan.options.metadataPatches,{item:targetItem,origin:scope.item.position,event:attackInstanceId,
            mode:"away",...(request.effect==="charge" ? {spellId:"charge",title:"Carica",distance:3,optional:true}
              : {spellId:"shove",title:"Spingere",distance:1.5})});
        return plan;
      });
  }
  // Dash, Disengage, Dodge, Help or Hide of the creature whose turn it is (Azioni tab): one command, as a Grapple, with its
  // Undo. Help names the creature it helps (targetId) and how (mode); Hide may carry the Stealth total.
  async function executePcTurnAction(request={}) {
    const {sourceId,targetId}=request;
    // via (lot T4a): the feature that grants the action as a bonus action, read on the live creature (its pool, Rage).
    // fortitude (lot F8-3 of docs/STUDIO_TALENTI.md): Dwarven Fortitude's roll with the Dodge.
    return runManeuver(request,{kind:"turn-action",sourceId,turnAction:request.kind || "",targetId:targetId || "",mode:request.mode || "",
      stealth:request.stealth ?? null,camouflage:request.camouflage===true,via:request.via || "",fortitude:request.fortitude ?? null},
      async(scope,attackInstanceId)=>{
        const [targetItem]=targetId?await api.scene.items.getItems([targetId]):[];
        if(targetId && !targetItem) throw new Error("La creatura scelta non è più presente nella scena.");
        if (request.kind==="help" && request.mode==="attack" && targetItem &&
          getEnabledClassFeatures(getCard(scope.item)).some(f=>f.id===TACTICS)) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          if (!scope.isCurrent()) throw new Error("Scena cambiata. Riapri la console.");
          const meters=reactionDistanceFunction({dpi,scale,squares:true})(scope.item,targetItem);
          if (Number.isFinite(meters) && meters>9) throw new Error("Maestro di Tattiche · scegli un nemico entro 9 m.");
        }
        return buildPcTurnActionMutation({kind:request.kind,sourceItem:scope.item,attackInstanceId,turnState:scope.turnState,
          targetItem:targetItem || null,mode:request.mode || "",stealth:request.stealth ?? null,camouflage:request.camouflage===true,via:request.via || "",
          fortitude:request.fortitude ?? null});
      });
  }
  // Lot T4b of docs/STUDIO_AZIONI_DI_TURNO.md: a feature that lets a creature move without opportunity attacks
  // (Skirmisher, Mantle of Inspiration…), its pill on whoever moves, its cost and reaction, in one command.
  async function executePcNoOpportunity(request={}) {
    const {sourceId}=request;
    const targetIds=[...new Set((Array.isArray(request.targetIds)?request.targetIds:[]).filter(Boolean))];
    const movingIds=request.movingIds || [],balm=request.balm || [];
    return runManeuver(request,{kind:"no-opportunity",sourceId,via:request.via || "",targetIds,movingIds,balm},
      async(scope,attackInstanceId)=>{
        const targetItems=targetIds.length?await api.scene.items.getItems(targetIds):[];
        if(targetItems.length!==targetIds.length) throw new Error("Una creatura scelta non è più presente nella scena.");
        if (request.expectedScoutTurn && !scoutTurnMatches(scope.turnState,request.expectedScoutTurn))
          throw new Error("Il turno è cambiato. Controlla Schermagliatore.");
        let distance;
        if(request.via===MANTLE) {
          const [dpi,scale]=await Promise.all([api.scene.grid.getDpi(),api.scene.grid.getScale()]);
          distance=reactionDistanceFunction({dpi,scale});
        }
        return buildPcNoOpportunityMutation({featureId:request.via || "",sourceItem:scope.item,turnState:scope.turnState,
          targetItems,movingIds,balm,distance,attackInstanceId});
      },(scope,attackInstanceId)=>{
        const score=featureScores.find(entry=>entry.id===request.via);
        if(!score) return;
        // Only confirmed recipients get a healing clip, even if the selection has since changed.
        void Promise.resolve().then(async()=>emitFeature({featureId:request.via,casterId:sourceId,
          targetIds:request.via===BALM && request.balm ? targetIds : score.optionalTargetMeters?await (await import("./classFeatureRuntime.js")).visualSelectionIds(sourceId,request.via):targetIds,
          eventId:`${attackInstanceId}:${request.via}`,lifecycleId:`${attackInstanceId}:${request.via}`,sceneEpoch:scope.epoch}))
          .catch(error=>console.warn("[pc-attack] feature visual:",error?.message || error));
      });
  }
  // Preparare → Un incantesimo (after lot T6e of docs/STUDIO_AZIONI_DI_TURNO.md): the hold in one command, read on the live
  // caster (its turn, its readied action, its slots); a retry with the same identity returns the stored result.
  async function executePcReadiedSpell(request={}) {
    const {sourceId}=request;
    if(busy.has(sourceId)) throw new Error("Registrazione già in corso.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const attackInstanceId=request.attackInstanceId || newId();
      const decisionKey=JSON.stringify({kind:"readied-spell",sourceId,overchannel:request.overchannel || null,wardChoice:request.wardChoice,recoverSlot:request.recoverSlot || "",spellId:request.spellId || "",slotLevel:request.slotLevel ?? null,
        pact:request.pact===true,castWithoutSlot:request.castWithoutSlot===true});
      let draft=drafts.get(attackInstanceId);
      if(draft && (draft.decisionKey!==decisionKey || draft.options.sceneIdentity!==scope.scene.sceneIdentity))
        throw new Error("Le decisioni o la scena sono cambiate: riapri la preparazione.");
      if(draft?.result) return {...structuredClone(draft.result),duplicate:true};
      if(!draft) {
        const plan=buildPcReadiedSpellMutation({sourceItem:scope.item,overchannel:request.overchannel,wardChoice:request.wardChoice,recoverSlot:request.recoverSlot,spellId:request.spellId,slotLevel:request.slotLevel ?? null,
          pact:request.pact===true,castWithoutSlot:request.castWithoutSlot===true,turnState:scope.turnState,
          instanceId:`spell:${newId()}`,attackInstanceId});
        if(!scope.isCurrent()) throw new Error("Scena cambiata: riapri la preparazione.");
        draft={decisionKey,plan,options:{...plan.options,sceneIdentity:request.sceneIdentity || scope.scene.sceneIdentity,sceneEpoch:scope.epoch}};
        drafts.set(attackInstanceId,draft);
      }
      const plan=draft.plan;
      const result=await runMutation(structuredClone(plan.operations),structuredClone(draft.options));
      try {requireApplied(result);}
      catch(error) {
        if(["conflict","rejected"].includes(result?.status) && result.committed!==true)
          error.message="Lo stato è cambiato prima del commit (concentrazione, slot o turno). Riapri la preparazione e verifica.";
        throw error;
      }
      const warnings=[];
      if(result.duplicate!==true && scope.isCurrent()) {
        try {await refreshLabels(plan.labelTargetIds);}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      if (result.duplicate!==true && scope.isCurrent() && plan.overchannelDamage) {
        try {warnings.push(...(await postDamage({item:scope.item,change:plan.overchannelDamage,result,sceneEpoch:scope.epoch,
          sceneIdentity:scope.scene.sceneIdentity,isCurrent:scope.isCurrent,sourceId}) || []));}
        catch(error) {warnings.push(String(error?.message || error));}
      }
      draft.result={...result,attackInstanceId,hold:structuredClone(plan.hold),spent:plan.spent || "",warnings,
        historyEntryId:result.historyEntry?.id || null,
        undoAvailable:!result.historyPending && !result.historySkipped && !!result.historyEntry?.id};
      return structuredClone(draft.result);
    } finally {busy.delete(sourceId);}
  }
  async function endPcGrapple(request={}) {
    const {sourceId,grappledId,instanceId}=request;
    return runManeuver(request,{kind:"grapple-end",sourceId,grappledId,instanceId,outcome:request.outcome || ""},
      async(scope,attackInstanceId)=>{
        const items=(await api.scene.items.getItems()).filter(item=>isBossActionCreature(item));
        const grappledItem=grappledId===scope.item.id?scope.item:items.find(item=>item.id===grappledId);
        if(!grappledItem) throw new Error("La creatura afferrata non è più presente nella scena.");
        return buildPcGrappleEndMutation({sourceItem:scope.item,grappledItem,instanceId,outcome:request.outcome,items,
          attackInstanceId,turnState:scope.turnState});
      });
  }
  // Grappler's pin (lot F8-2 of docs/STUDIO_TALENTI.md): the creature it holds and itself Restrained, one command.
  async function pinPcGrapple(request={}) {
    const {sourceId,grappledId,instanceId}=request;
    return runManeuver(request,{kind:"grapple-pin",sourceId,grappledId,instanceId},
      async(scope,attackInstanceId)=>{
        const [grappledItem]=await api.scene.items.getItems([grappledId]);
        if(!grappledItem) throw new Error("La creatura afferrata non è più presente nella scena.");
        return buildPcGrapplePinMutation({sourceItem:scope.item,grappledItem,instanceId,attackInstanceId,turnState:scope.turnState});
      });
  }
  // ✦ Magica (lotto M5): a weapon attack's flag, written on the card as the sheet writes its natural weapons, a partial
  // save that keeps every other field as stored. A setting of the card, not an event: no History, nothing to undo there.
  async function setPcAttackActionMagical({sourceId,actionId,magical}={}) {
    if(busy.has(sourceId)) throw new Error("Registrazione in corso: riprova tra poco.");
    busy.add(sourceId);
    try {
      const scope=await session(sourceId);
      const actions=Array.isArray(getCard(scope.item)?.quickActions)?getCard(scope.item).quickActions:[];
      const index=actions.findIndex(action=>action?.id===actionId);
      if(index<0 || !pcAttackMagicToggleable(actions[index])) throw new Error("Attacco con arma non trovato nella scheda: riapri l'attacco.");
      const quickActions=actions.map((action,position)=>{
        if(position!==index) return action;
        const {magical:_previous,...rest}=action;
        return magical===true?{...rest,magical:true}:rest;
      });
      await saveCard(scope.item.id,scope.item.name,{quickActions},{isCurrent:scope.isCurrent,commandId:scope.scene.commandId,
        sceneIdentity:scope.scene.sceneIdentity,preserveExhaustion:true});
      return {magical:magical===true};
    } finally {busy.delete(sourceId);}
  }
  return {getPcAttackPresentation,executePcAttack,completePcPush,endQuiveringPalm,executePcAttackArea,getPcAttackNearby,executePcManeuver,executePcTurnAction,endPcGrapple,pinPcGrapple,
    // revArms:start
    recallShadowBlade:(...args)=>recallBlade({session,runMutation,requireApplied,snapshot:bossMetadataSnapshot,animateCantrip},...args),
    // revArms:end
    executePcAttackSpellTeleport,setPcAttackActionMagical,executePcReadiedSpell,executePcNoOpportunity};
}
const runtime=createPcAttackRuntime();
export const getPcAttackPresentation=(...args)=>runtime.getPcAttackPresentation(...args);
export const executePcAttack=(...args)=>runtime.executePcAttack(...args);
export const endQuiveringPalm=(...args)=>runtime.endQuiveringPalm(...args);
export const executePcAttackArea=(...args)=>runtime.executePcAttackArea(...args);
export const getPcAttackNearby=(...args)=>runtime.getPcAttackNearby(...args);
export const executePcManeuver=(...args)=>runtime.executePcManeuver(...args);
export const endPcGrapple=(...args)=>runtime.endPcGrapple(...args);
export const pinPcGrapple=(...args)=>runtime.pinPcGrapple(...args);
export const executePcTurnAction=(...args)=>runtime.executePcTurnAction(...args);
export const executePcReadiedSpell=(...args)=>runtime.executePcReadiedSpell(...args);
export const executePcNoOpportunity=(...args)=>runtime.executePcNoOpportunity(...args);
