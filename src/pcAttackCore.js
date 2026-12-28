// PC attack tracking: one attack of an actor against one creature, as one command.
// Pure: no SDK, DOM or runtime state. The GM enters the rolled total of each typed component;
// check recorded properties and uses here. The table decides visibility and the net advantage.
// Phase 1 adds the extra damage on a hit: class feature riders (pcAttackRiderCatalog.js), counted per
// initiative turn, and components the GM adds on the fly (Booming Blade, Hunter's Mark, a magic weapon).
// Phase 3A adds the activations on a hit (pcAttackActivationCatalog.js): the class feature's resource, its die,
// its save and its pill, committed with the attack.
import { ZEALOUS, DIVINE_FURY, ZEALOT, divineRider, divineRollBlocker } from "./zealot.js";
import { buildPcNoOpportunityMutation } from "./pcAttackTurnActionViaCore.js";
import { ANGEL, AVENGER, swornEnemy } from "./paladinVengeance.js";
import { aimReady } from "./rogueAim.js";
import { studiedDice } from "./rogueInquisitive.js";
import { isBlade, SOUL_DICE, REND, rendCost, soulAttackCost } from "./soulknife.js";
import { WAILS, COMPANION, carryingTrinket, soulTrinkets, wailsError, wailsOption } from "./phantom.js";
import { BITES, swarmRollError } from "./rangerSwarm.js";
import { SNEAK, sneakRollError, sneakHint } from "./rogueAttack.js";
import { emissaryProtects } from "./redemptionEmissary.js";
import { PROTECTORS } from "./ancestralGuardian.js";
import { WOLF_TRIP, wolfSizeBlocker } from "./totemWarrior.js";
import { invocationRuleId } from "./warlockOptions.js";
import { majestyAttempt } from "./bardPresence.js";
import { whisperEnds, WHISPER_BLADES, whisperBladeBlock } from "./bardWhispers.js";
import { GUARD, SLASH, MOBILE_BLADE, flourishError, FLOURISH, MASTER, bladeActionMode, bladeSpeed } from "./bardSwords.js";
import { PERFORMANCE } from "./bardSongs.js";
import { beguileEnds, replaceBrambles, weakenedWeapon } from "./arcaneArrow.js";
import { markTrigger, renewMark, cavalierOpportunity } from "./cavalier.js";
import { MARK, BEGUILE, BRAMBLES, MAGIC_ARROW } from "./classProgression.js";
import { ELDRITCH_STRIKE, spendEldritchMark } from "./eldritchStrike.js";
import { assassination, doubleHit, targetNotActedYet } from "./rogueAssassin.js";
import { FOE } from "./rangerOptions.js";
import { foeView, foeOption, foeChoiceError, foeDamageError, spendFoe, foeOperations, foeGuards } from "./rangerFoe.js";
import { PLANAR, PREY, HORIZON, SLAYER, distantMode, planarBond, markedDamage, planarComponents } from "./rangerHorizon.js";
import { DREAD, STALKER, dreadMode, dreadDamage } from "./rangerGloom.js";
import { hunterModes, multiKey, volleyPoint } from "./rangerMultiattack.js";
import { hunterDefenseOperations } from "./rangerHunterDefense.js";
import { fungalCriticalGuard, FUNGAL_HIT } from "./druidFungalBody.js";
import { sculptLimit, validSculpt } from "./wizardSculpt.js";
import { EMPOWERED_EVOCATION, POWER_SURGE, surgePool, SONG_VICTORY, bladesongBonus } from "./wizardOptions.js";
import { maximum as maximumSpellDamage } from "./wildMagicCast.js";
import { transpositionRecharge } from "./wizardConjuration.js";
import { overchannelOffer, resolveOverchannel } from "./wizardOverchannel.js";
import { powerSurgeOffer } from "./wizardWarMagic.js";
import { wizardBookAttackOptions } from "./wizardBookDamage.js";
import { planSpellSlotSpend } from "./spellSlotSpendCore.js";
import { empoweredEvocation, wizardOrigin } from "./wizardSpells.js";
import { AFFINITY, ancestryTypes, draconicElement } from "./sorcererOptions.js";
import { ENHANCED_BOND, enhancedBondParent, STAR_ARROW, wildfireSource, fungalZombie, hasNatureWard, natureWardBlocks } from "./druidOptions.js";
import { thrallDamage } from "./wizardThralls.js";
import { revisedCreatureType, revisedWeaponBonus } from "./rangerRevised.js";
import { slayerPlan } from "./rangerSlayer.js";
import { duelistError, spendDuelist, strokeError, spendStroke } from "./rogueLuck.js";
import { attackAdvantageBlock } from "./attackAdvantageBlock.js";
import { ID } from "./constants.js";
import { endSurgeVeil } from "./wildMagicInvisibility.js";
import { calculateQuickHPChange, QUICK_HP_MODES } from "./quickHpCore.js";
import { projectedCost, projectedInputs, guardianDamage, adjustForDamageReactions, damageReactionAppliesTo } from "./damageReactionCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { shepherdSummon } from "./druidOptions.js";
import { drainBonus } from "./clericHealing.js";
import { spellCasterHealingChange } from "./spellDamageHealingCore.js";
import { sanitizeQuickAction, sanitizeQuickActions, QUICK_ACTION_ATTACK_DAMAGE_TYPES, QUICK_ACTION_VERSION, quickActionRechargeState,
  quickActionUsesLeft } from "./quickActionsCore.js";
import { pcAttackBreathActionId, pcAttackBreathFeatureId, pcAttackBreathVariant } from "./pcAttackBreathId.js";
import { activeBardBook } from "./bardSpells.js";
import { sanitizeSpellbook } from "./spellbookCore.js";
import {
  isBossActionCreature, isBossActionTargetItem, bossMetadataSnapshot, bossConditionAppliedAt,
  damageAmount, defendedComponents, targetProfileAssert, bossGroupConditionInstanceId,
} from "./bossActionExecutionCore.js";
import { wardOperations, wardRecords } from "./wizardWardDamage.js";
import { bossDefendedDamage, bossDefenseCounts } from "./bossActionsViewCore.js";
import { getSpellDefinition, getSpellEffects, getSpellSummaryParts } from "./spells-srd.js";
import { catalogSpellApplicationOperations } from "./spellLifecycleOperationsCore.js";
import { spellEffectThemeFor } from "./spellColorCore.js";
import { DAMAGE_TYPES, graveAttack, graveHit, attackDefensesFor, protectedByAncestors, actorHasEvasion, creatureConditionImmunities, damageDefenseCount, damageDefenseFor, damageDefenseTag, damageDefensesForItem, damageTypeLabel, evasionFactor,
  markNonmagicalDefenses, nonmagicalDefenseMarkerForItem, relevantDamageDefenses, withSpellDamageResistance,
  featResistanceBypassForItem, withResistanceBypass, HEAVY_ARMOR_DEFENSE, HEAVY_ARMOR_MASTER_NAME, heavyArmorInputs,
  heavyArmorMasterForItem } from "./damageDefensesCore.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { hasEldritchSpear } from "./warlockChecks.js";
import { CLASS_FEATURE_RESOURCE_POOL_BY_ID, getClassFeatureDefinition, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { planSpeciesHpTrait } from "./speciesHpTraitCore.js";
import {
  CLASS_FEATURE_STATE_FIELD, classFeatureConditionInstancesForActivation, classFeatureResourceEntries, normalizeClassFeatureState,
  planClassFeatureActivation, planClassFeatureDeactivation, planClassFeatureResourceAdjustment,
} from "./classFeatureCore.js";
import {
  pcAttackActivationsForCard, pcAttackActivationLabel, pcAttackActivationCosts, pcAttackActivationDice, pcAttackActivationSaveDC,
  pcAttackActivationLimitKey, pcAttackActivationLimit, pcAttackActivationDealsDamage, pcAttackActivationEffect, getPcAttackActivation,
  pcAttackActivationRollBonus, pcAttackModesForCard,
} from "./pcAttackActivationCatalog.js";
import { areaHitsBounds, buildFootprintEmanationArea, gridFootprintCells } from "./aoeGeometryCore.js";
import { PC_ATTACK_CANTRIPS, PC_ATTACK_SAVE_LABELS, getPcAttackCantrip, pcAttackCantripBeams, pcAttackCantripDice, pcAttackWeaponCantripDice } from "./pcAttackCantripCatalog.js";
import { PC_ATTACK_SPELLS, getPcAttackSpell, pcAttackSpellCount, pcAttackSpellDice } from "./pcAttackSpellCatalog.js";
import { abilityModifier, abilitySaveDC, classSpellDC, proficiencyBonusForLevel, totalCharacterLevel, weaponAttackBonusFromDamage } from "./abilityModifiersCore.js";
import { acolyteCast } from "./clericNature.js";
import { symbioticDamage } from "./druidSporeAttack.js";
import { wrathDamage } from "./clericWrath.js";
import { ORDER_STRIKE, ORDER_WRATH, graveSide, DAWN, warPriestPool, BLESSED_STRIKES } from "./clericOptions.js";
import { blessedState,blessedSpent,blessedComponents,blessedRollError,blessedDamageError } from "./clericStrikes.js";
import { BLESSED, blessedCantrips, clericCantrips } from "./paladinOptions.js";
import { DRUIDIC_WARRIOR, druidicChoices } from "./rangerOptions.js";
import { featFeaturesForProfile, featSpellcastingAbility } from "./featCatalog.js";
import { speciesNaturalWeaponActionId } from "./speciesNaturalWeaponCore.js";
import { spellTargetRangeMeters } from "./spellAreaCatalog.js";
import { consumedAdvantagePills, hiddenPills } from "./attackAdvantagePillsCore.js";
import { hasReadiedAction, isOffTurn, planReactionSpend, readiedSpellHold } from "./reactionTrackerCore.js";
import { chargeBlocker,withPrimalCharge } from "./rangerPrimalCharge.js";
import { animalMulti, animalStats } from "./revisedBond.js";
import { companionSave, companionStrike } from "./rangerCompanion.js";
import { hasPurity, wardNote, wardBlocks, wardSource } from "./paladinWard.js";
import { turnedActionBlock, extraplanarTypes, oathTargetType, paladinSpellDC } from "./paladinTurning.js";
import { forgeBonus } from "./clericForge.js";
import { sacredWeaponBenefit } from "./sacredWeapon.js";
import { auraImmunities } from "./paladinAura.js";
import { defensiveSave } from "./wizardWarMagic.js";
import { stoneSave } from "./wizardStoneSave.js";
import { frostBonus } from "./runeKnight.js";
import { rageImmunities, hasEffectiveCondition } from "./conditionRulesCore.js";
import { INFECTION, infectionError } from "./beastOptions.js";
import { HUNT, huntRollError, BITE, naturalAttack, beastAttack, biteHealing } from "./beastForm.js";
import { rageActivityFields, rageCastingBlock } from "./barbarianRage.js";
import { wildCastBlock } from "./druidCasting.js";
import { spellCastingLimit } from "./spellCastingLimits.js";
import { classActionTurn, suddenStrike, warMagicTurn, flurryTechnique, luckAvailable, attackFocus, kiActionTurn, monkAttackPlan, monkBonusPlan, monkStrike } from "./monkTurn.js";
import { coverSave, STRIKE, ADEPT, withThrust } from "./psiWarrior.js";
import { commandDamage, maneuverBlocker, pushingAttack } from "./battleMaster.js";
import { fightingStyleDamage, fightingStyles } from "./fightingStyle.js";
import { kenseiAttack, kenseiWeapon, parryInstance } from "./monkKensei.js";
import { mercyActivation } from "./monkMercy.js";
import { astralState } from "./monkAstral.js";
import { ARMS, BODY, HARM, BOLT, BURST, BLADE_STRIKE, OPEN_HAND, PALM, SHADOW_STEP, FANGS } from "./monkOptions.js";
import { replacePalm } from "./monkHandCore.js";
import { isMissileReturn, missileReturn } from "./monkDefenseCore.js";
import { KI_POOL, monkSummary } from "./monkCore.js";
import { consoleDashCount } from "./pcAttackTurnDashCore.js";
import { resolveSpeedCheckTurn } from "./speedCheckCore.js";
import { NO_OPPORTUNITY_FROM_PREFIX, noOpportunityFromIds } from "./opportunityAttackCore.js";
import { activeTransformation, transformedCardView } from "./transformationFormsCore.js";
import { transformationPreviewReturn, transformationStashForMeta } from "./transformationHpCore.js";
import { legendError } from "./paladinCapstone.js";
import { INSPIRING, inspiringHpUpdates, LEGEND, MORTAL_BULWARK } from "./paladinGlory.js";
import { SMITE, IMPROVED_SMITE, smiteRollError, smiteTarget, thrownMeleeWeapon } from "./paladinSmite.js";
import { spellSlotMaximums } from "./spellSlotCore.js";
import { PC_ATTACK_RIDERS, PC_ATTACK_SPELL_RIDERS, getPcAttackRider, pcAttackHasPotentCantrip, pcAttackRiderDice, pcAttackRiderFeatureActive, pcAttackRidersForCard, pcAttackRiderSlotLevels } from "./pcAttackRiderCatalog.js";

export const PC_ATTACK_HISTORY_KIND = "pc-attack";
// The attacker's last attack and the riders it used in the current turn. Every attack rewrites it,
// so a miss is still a command with a History entry (and a Combat Log event).
export const PC_ATTACK_STATE_FIELD = "pcAttackState";
const SCOUT_AMBUSH="ladro-esploratore-maestro-di-imboscate";
export const PC_ATTACK_STATE_VERSION = 1;
export const PC_ATTACK_OUTCOMES = Object.freeze(["hit", "critical", "miss"]);
// Saving throw cantrips (C2): the target saves; a failure takes the damage, a success none.
export const PC_ATTACK_SAVE_OUTCOMES = Object.freeze(["failed", "passed"]);
// Darts that hit without an attack roll (Magic Missile, lotto L4): the only outcome is the hit.
export const PC_ATTACK_AUTO_OUTCOMES = Object.freeze(["hit"]);
const DAMAGING_OUTCOMES = new Set(["hit", "critical", "failed"]);
// Activations need an attack roll (a saving throw cantrip has none) and, except those used on the roll itself
// (a bonus to hit), a hit.
const ATTACK_HITS = new Set(["hit", "critical"]);
const ATTACK_ROLL_OUTCOMES = new Set(["hit", "critical", "miss"]);

// The save that replaces the attack roll: a saving throw cantrip's, or an arrow's without attack roll (3C).
export function pcAttackSave(attack) {
  return attack?.cantrip?.save || attack?.save || "";
}

// A monster's save action has a third outcome (fase 5, lotto 2): «Immune», not affected at all (no damage, no condition).
export const PC_ATTACK_MONSTER_SAVE_OUTCOMES = Object.freeze(["failed", "passed", "immune"]);
export function pcAttackAreaOutcomes(attack) {
  return attack?.monster ? PC_ATTACK_MONSTER_SAVE_OUTCOMES : PC_ATTACK_SAVE_OUTCOMES;
}

// A target's bonus to this save, shown beside its outcome (the dice stay the table's, decision D2): the sheet's saving
// throw, else, for an NPC's monster card, its ability modifier (a monster without proficiency); null when unknown.
export function pcAttackTargetSaveBonus(item, ability) {
  const meta = item?.metadata?.[META_KEY] || {};
  // Trasformazioni, lotto W3b (G26): a creature in a form saves with the form's physical abilities.
  const card = transformedCardView(meta.initiativeCard || {}, activeTransformation(meta));
  if (animalStats(meta) && Number.isFinite(card.abilityModifiers?.[ability]))
    return defensiveSave(meta,coverSave(meta,ability,frostBonus(meta,ability,companionSave(meta,ability,null))));
  const save = Number(card.savingThrows?.[ability]);
  if (card.savingThrows?.[ability] !== null && card.savingThrows?.[ability] !== undefined && Number.isFinite(save)) return defensiveSave(meta,coverSave(meta,ability,frostBonus(meta,ability,companionSave(meta,ability,stoneSave(meta,ability,Math.trunc(save),card)))));
  const modifier = Number(card.abilityModifiers?.[ability]);
  const npc = String(meta.attitude || "").trim().toLowerCase() !== "pc" && !!card[MONSTER_PROFILE_FIELD];
  return npc && card.abilityModifiers?.[ability] !== null && card.abilityModifiers?.[ability] !== undefined && Number.isFinite(modifier) ? defensiveSave(meta,coverSave(meta,ability,stoneSave(meta,ability,Math.trunc(modifier),card))) : null;
}

// The conditions of a monster's action a target is immune to (its monster card's immunities, D3), and those of its species
// and class features (a monk of 10th level is never poisoned), as the effects engine reads them.
export function pcAttackTargetConditionImmune(item, condition, sourceItem=null) {
  const meta=item?.metadata?.[META_KEY];
  if (sourceItem && hasNatureWard(meta?.initiativeCard) && natureWardBlocks(revisedCreatureType(sourceItem),condition)) return true;
  if (sourceItem && wardBlocks(hasPurity(meta?.initiativeCard),meta?.conditions,wardSource(sourceItem.metadata?.[META_KEY]),condition)) return true;
  const card = item?.metadata?.[META_KEY]?.initiativeCard;
  const monster = card?.[MONSTER_PROFILE_FIELD]?.conditionImmunities;
  // Trasformazioni, lotto W3b (G27): a form's immunities join the creature's own.
  const form = activeTransformation(item?.metadata?.[META_KEY])?.form?.conditionImmunities;
  const wanted = String(condition || "").trim().toLocaleLowerCase("it");
  return !!wanted && [...(Array.isArray(monster) ? monster : []), ...(Array.isArray(form) ? form : []), ...rageImmunities(conditionInstancesOf(item)), ...auraImmunities(conditionInstancesOf(item)), ...creatureConditionImmunities(card)]
    .some((name) => String(name || "").trim().toLocaleLowerCase("it") === wanted);
}

// Evasion on Dexterity saves for half damage, including single shots and areas.
export function pcAttackTargetEvasion(attack, item) {
  if (!attack || pcAttackSave(attack) !== "dex" || !attack.saveHalf) return false;
  const card = item?.metadata?.[META_KEY]?.initiativeCard || {};
  return actorHasEvasion(card) || card[MONSTER_PROFILE_FIELD]?.evasion === true;
}

// The immunity a success gives (fase 5, lotto 3: "immune to the dragon's Frightful Presence for the next 24 hours"):
// a buff pill on the creature, for this monster's action. A creature that carries it is Immune to the action.
export function pcAttackActionImmunityId(attack, sourceId) {
  return attack?.monster && attack.immuneHours ? `monster-action:${sourceId}:${attack.id}:immune` : "";
}
export function pcAttackTargetActionImmune(item, attack, sourceId) {
  const effectId = pcAttackActionImmunityId(attack, sourceId);
  if (!effectId) return false;
  const value = item?.metadata?.[META_KEY]?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.some((instance) => instance?.effectId === effectId && instance.active !== false);
}

// A monster's failure as the condition commands write it (fase 5, lotto 3, decision D7). A repeated save closes the
// condition through its reminder (caratteristica, CD, end or start of the creature's turn), never by counting rounds;
// without one it ends after its rounds, or at the end or start of the next turn of the creature or of the monster.
export function pcAttackMonsterConditionTiming(attack, { sourceId = "", targetId = "" } = {}) {
  const onFail = attack?.monster?.onFail;
  if (!onFail) return null;
  if (onFail.repeat) {
    return { expiry: { mode: "manual" }, manualRemoval: true,
      saveReminder: { ability: pcAttackSave(attack), timing: onFail.repeat, dc: attack.saveDC } };
  }
  if (onFail.until) {
    return { manualRemoval: false, expiry: { mode: onFail.until, remaining: 1, actor: onFail.anchor === "source" ? "source" : "target",
      actorId: onFail.anchor === "source" ? sourceId : targetId, anchor: "next-turn" } };
  }
  if (onFail.rounds) return { manualRemoval: false, expiry: { mode: "rounds", remaining: onFail.rounds } };
  return { manualRemoval: true, expiry: { mode: "manual" } };
}

const ROUND_TEXT = (rounds) => (rounds % 600 === 0 ? `${rounds / 600} ${rounds === 600 ? "ora" : "ore"}`
  : rounds % 10 === 0 ? `${rounds / 10} ${rounds === 10 ? "minuto" : "minuti"}` : `${rounds} ${rounds === 1 ? "round" : "round"}`);
// What a monster's weapon attack adds on a hit (fase 5, lotto 4): a second save of the target (its damage, half or none
// on a success, and its conditions with their duration and repeated save, as a save action's), a grapple (Afferrato,
// its source the monster, removed by hand; Trattenuto while held), prone, a push (moved by hand). hitEffect: the
// console's { saveOutcome: "failed" | "passed", amounts: { h1, h2 } }. Returns { components (defended), operations,
// causality, blocker, labelTargetIds }; nothing on a miss.
const GRAPPLED_CONDITION = "Afferrato";
function bindingStrikeBlocked(attack,source,target,items) {
  if (!attack?.onHit?.grapple?.bindingStrike || !target?.id) return "";
  return items.some(item=>item.id!==target.id && conditionInstancesOf(item).some(c=>
    c.active!==false && c.condition===GRAPPLED_CONDITION && c.sourceId===source.id && c.mechanics?.bindingStrike))
    ? "Colpo Vincolante già in uso su un altro bersaglio. Termina la presa prima di cambiare bersaglio." : "";
}
function heldBy(item, sourceId, bindingStrike=false) {
  const value = item?.metadata?.[META_KEY]?.conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.some((instance) => instance?.active !== false && (instance?.condition || instance?.name) === GRAPPLED_CONDITION
    && String(instance?.sourceId || "") === sourceId && (!bindingStrike || instance.mechanics?.bindingStrike));
}
export function pcAttackHitEffectPlan({ attack, outcome = "", hitEffect = null, targetItem = null, sourceItem = null, attackInstanceId = "",
  turnState = null, wards = null } = {}) {
  const onHit = attack?.onHit;
  const empty = { components: [], operations: [], causality: null, blocker: "", labelTargetIds: [] };
  if (!onHit || !["hit", "critical"].includes(outcome)) return empty;
  const sourceId = sourceItem?.id || "", targetId = targetItem?.id || "";
  const sourceName = sourceItem?.name || sourceId;
  const appliedAt = bossConditionAppliedAt(turnState);
  const save = onHit.save || null;
  const saveOutcome = save ? hitEffect?.saveOutcome || "" : "";
  if (save && !["failed", "passed"].includes(saveOutcome)) return { ...empty, blocker: "Scegli l'esito del tiro salvezza al colpo." };
  const factor = !save ? "zero" : saveOutcome === "failed" ? "full" : save.half ? "half" : "zero";
  const damage = save?.damage || [];
  const amounts = hitEffect?.amounts || {};
  const components = damage.map((entry, index) => ({ id: `h${index + 1}`, type: entry.type, source: { kind: "monster-hit", name: attack.label } }));
  if (factor !== "zero" && components.some((component) => !validAmount(amounts[component.id])))
    return { ...empty, blocker: "Inserisci il danno del tiro salvezza al colpo." };
  const defended = factor !== "zero" && targetItem && components.length
    ? defendedComponents(components, Object.fromEntries(components.map((component) => [component.id, Number(amounts[component.id])])), factor, targetItem, [], undefined, false, {source:sourceItem,wards})
    : [];
  const condition = (name, extra = {}) => ({ type: "condition:add", targetIds: [targetId], conditionName: name,
    instanceIds: { [targetId]: bossGroupConditionInstanceId(`${attackInstanceId}:hit`, name, targetId) },
    options: { sourceId, sourceName, parentEffectId: "", type: "automatic", manualRemoval: true, expiry: { mode: "manual" }, ...extra,
      ...(appliedAt ? { appliedAt } : {}) } });
  const operations = [];
  const onFail = saveOutcome === "failed" ? save.onFail : null;
  if (onFail) {
    const pseudo = { monster: { onFail }, save: save.ability, saveDC: save.dc };
    for (const name of [onFail.condition, ...(onFail.also || [])].filter((entry) => !pcAttackTargetConditionImmune(targetItem, entry, sourceItem))) {
      const timing = pcAttackMonsterConditionTiming(pseudo, { sourceId, targetId });
      operations.push(condition(name, { manualRemoval: timing.manualRemoval, expiry: timing.expiry,
        ...(timing.saveReminder ? { saveReminder: { ...timing.saveReminder, label: `Se supera il TS, termina ${name}.` } } : {}) }));
    }
  }
  const grapple = onHit.grapple && !heldBy(targetItem, sourceId, onHit.grapple.bindingStrike) && !pcAttackTargetConditionImmune(targetItem, GRAPPLED_CONDITION) ? onHit.grapple : null;
  if (grapple) {
    operations.push(condition(GRAPPLED_CONDITION, { escapeDC: grapple.escapeDC,
      ...(grapple.bindingStrike?{mechanics:{bindingStrike:true}}:{}) }));
    if (grapple.restrained && !pcAttackTargetConditionImmune(targetItem, "Trattenuto")) operations.push(condition("Trattenuto"));
  }
  if (onHit.prone && !pcAttackTargetConditionImmune(targetItem, "Prono")) operations.push(condition("Prono"));
  // A condition the hit gives by itself (fase 3, lotto 6), with its duration; never on a creature immune to it.
  if (onHit.apply) {
    const pseudo = { monster: { onFail: onHit.apply }, save: "", saveDC: null };
    for (const name of [onHit.apply.condition, ...(onHit.apply.also || [])].filter((entry) => !pcAttackTargetConditionImmune(targetItem, entry, sourceItem))) {
      const timing = pcAttackMonsterConditionTiming(pseudo, { sourceId, targetId });
      operations.push(condition(name, { manualRemoval: timing.manualRemoval, expiry: timing.expiry }));
    }
  }
  const targetName = targetItem?.name || targetId;
  const manual = onHit.pushFeet ? `Sposta ${targetName} di ${pcAttackFeetLabel(onHit.pushFeet)} lontano da ${sourceName} sulla mappa.` : "";
  const causality = {
    ...(save ? { save: { ability: save.ability, dc: save.dc, outcome: saveOutcome, ...(damage.length ? { factor } : {}) } } : {}),
    ...(operations.length ? { conditions: operations.map((operation) => operation.conditionName) } : {}),
    ...(grapple ? { grapple: { escapeDC: grapple.escapeDC } } : {}),
    ...(manual ? { manual } : {}),
  };
  return { components: defended, operations, causality: Object.keys(causality).length ? causality : null, blocker: "",
    labelTargetIds: operations.length ? [targetId] : [], manual };
}

// The failure in words, for the area note: "spaventato per 1 minuto, TS a fine turno".
export function pcAttackMonsterFailureText(onFail) {
  if (!onFail?.condition) return "";
  // A pill of the action (decision D12 of STUDIO_IMPORT_STATBLOCK_TESTO.md) keeps its name as written.
  const names = onFail.effect ? `«${onFail.condition}»` : [onFail.condition, ...(onFail.also || [])].map((name) => name.toLowerCase()).join(" e ");
  const timing = onFail.repeat ? `${onFail.rounds ? ` fino a ${ROUND_TEXT(onFail.rounds)}` : ""}, TS ${onFail.repeat === "turn-end" ? "a fine" : "a inizio"} turno`
    : onFail.until ? ` fino ${onFail.until === "turn-end" ? "alla fine" : "all'inizio"} del prossimo turno${onFail.anchor === "source" ? " del mostro" : ""}`
    : onFail.rounds ? ` per ${ROUND_TEXT(onFail.rounds)}` : "";
  return `${names}${timing}`;
}

// What this outcome deals: the full damage on a hit, a critical or a failed save; half on a passed save when the
// caster has Potent Cantrip, or for an arrow that halves it (Seeking, Piercing); nothing otherwise.
export function pcAttackDamageFactor(attack, outcome, card = {}) {
  if (DAMAGING_OUTCOMES.has(outcome)) return "full";
  if (outcome === "passed" && attack?.saveHalf) return "half";
  return outcome === "passed" && attack?.cantrip?.save && pcAttackHasPotentCantrip(card) ? "half" : "zero";
}

// The extras (riders, components added on the fly) follow the damage: a hit, a failed save, or a passed save that
// still halves the arrow's damage.
function extrasAllowedFor(attack, outcome) {
  return DAMAGING_OUTCOMES.has(outcome) || (!!attack?.saveHalf && outcome === "passed");
}

// The outcomes the GM picks for this (resolved) attack.
export function pcAttackOutcomesFor(attack) {
  if (attack?.spell?.delivery === "auto") return PC_ATTACK_AUTO_OUTCOMES;
  return pcAttackSave(attack) ? PC_ATTACK_SAVE_OUTCOMES : PC_ATTACK_OUTCOMES;
}
export const MAX_PC_ATTACK_EXTRAS = 3;
const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const damageTypeSet = new Set(QUICK_ACTION_ATTACK_DAMAGE_TYPES);

export function pcAttackAction(action) {
  if (action?.source?.kind === "breath") return breathActionShape(action);
  const normalized = sanitizeQuickAction(action);
  return normalized?.kind === "attack" ? normalized : null;
}

// A dragonborn's breath weapon (a species trait with a breath spec): an area of creatures picked by hand, a save that
// halves the damage, one damage roll of the ancestry's type. Built from the trait, never stored: its id is
// "breath:<trait id>" (pcAttackBreathId.js) and its use is the trait's own, spent with the damage.
// A breath without damage (the metallic breath) has no component and an option ("variant") with its condition.
function breathActionShape(action) {
  const featureId = pcAttackBreathFeatureId(action?.id);
  const variant = pcAttackBreathVariant(action?.id);
  const breath = featureId === action?.source?.featureId ? getClassFeatureDefinition(featureId)?.breath : null;
  const component = Array.isArray(action?.components) ? action.components[0] : null;
  // Dragon Fear (lot F9-4 of docs/STUDIO_TALENTI.md): the roar instead of a breath with damage, no component.
  const roar = variant === DRAGON_FEAR_VARIANT;
  if (!breath || (breath.damageType && !roar && component?.type !== breath.damageType)) return null;
  if (roar ? featureId === BURST || featureId === DAWN || !breath.damageType : breath.variants ? !breath.variants[variant] : !!variant) return null;
  return {
    version: QUICK_ACTION_VERSION, id: pcAttackBreathActionId(featureId, variant), label: String(action.label || ""), kind: "attack",
    targetMode: "selection", range: "ranged", source: { kind: "breath", featureId, ...(variant ? { variant } : {}) },
    components: breath.damageType && !roar
      ? [{ id: "c1", type: breath.damageType, ...(component.formula ? { formula: String(component.formula) } : {}) }] : [],
  };
}

// Dragon Fear (lot F9-4): the option of a dragonborn's breath with damage that roars instead, for a card with the feat.
// Each creature chosen within 9 m saves on Wisdom (8 + proficiency + Charisma) or is Frightened for 1 minute, saving
// again when it takes damage; it spends the breath's use.
export const DRAGON_FEAR_VARIANT = "paura-draconica";
const DRAGON_FEAR_FEATURE_ID = "talento-paura-draconica";
const hasDragonFear = (card) => featFeaturesForProfile(card).some((feature) => feature.id === DRAGON_FEAR_FEATURE_ID);

// Lot F2-1 of docs/STUDIO_TALENTI.md (decision M6): Squat Nimbleness's advantage on the check to escape a grapple, for
// the console's row of the grapple: the feat's name, "" without it.
const SQUAT_NIMBLENESS_FEATURE_ID = "talento-agilita-tarchiata";
export function pcAttackGrappleEscapeAdvantage(card = {}) {
  return featFeaturesForProfile(card).find((feature) => feature.id === SQUAT_NIMBLENESS_FEATURE_ID)?.name || "";
}

// Lot F2-2 of docs/STUDIO_TALENTI.md (decisions M1, M2, M5): Mobile, and Fancy Footwork on the attacker's own turn. A
// melee attack registered from the console, hit or miss, keeps the target's opportunity attacks off the attacker for the
// rest of the turn: a pill on the attacker, «No AdO: <target>», with the target's id in mechanics.noOpportunityFrom
// (opportunityAttackCore.js), ending at the end of the turn, in the tracker and not on the map. Out of combat nothing,
// and nothing more when a pill already names the target. turn: bossConditionAppliedAt.
export const PC_ATTACK_MOBILE_FEATURE_ID = "talento-mobilita";
export const PC_ATTACK_FANCY_FOOTWORK_FEATURE_ID = "ladro-spadaccino-gioco-di-gambe";
export function pcAttackNoOpportunityPlan({ attack, sourceItem, targetItem, turn = null, attackInstanceId = "" } = {}) {
  if (attack?.range !== "melee" || !turn?.actorId || !sourceItem?.id || !targetItem?.id || !attackInstanceId) return null;
  const features = getEnabledClassFeatures(sourceItem.metadata?.[META_KEY]?.initiativeCard || {});
  const feature = features.find((entry) => entry.id === PC_ATTACK_MOBILE_FEATURE_ID)
    || (turn.actorId === sourceItem.id ? features.find((entry) => entry.id === PC_ATTACK_FANCY_FOOTWORK_FEATURE_ID) : null);
  if (!feature || noOpportunityFromIds(sourceItem).has(targetItem.id)) return null;
  return noOpportunityPill({ moverItem: sourceItem, sourceItem, targetItem, feature, turn, key: `${attackInstanceId}:no-opportunity` });
}

// The pill «No AdO: <target>» on the creature that moves (the attacker, or Maneuvering Attack's ally), put by the attacker.
function noOpportunityPill({ moverItem, sourceItem, targetItem, feature, turn, key }) {
  const sourceName = sourceItem.name || sourceItem.id;
  const moverName = moverItem.name || moverItem.id;
  const targetName = targetItem.name || targetItem.id;
  const condition = `${NO_OPPORTUNITY_FROM_PREFIX}${targetName}`;
  const instanceId = bossGroupConditionInstanceId(key, condition, moverItem.id);
  return {
    featureId: feature.id, featureName: feature.name, moverId: moverItem.id, targetId: targetItem.id, condition, instanceId,
    operation: { type: "condition:add", targetIds: [moverItem.id], conditionName: condition, instanceIds: { [moverItem.id]: instanceId },
      options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", manualRemoval: true, mapVisible: false,
        expiry: { mode: "turn-end", actor: "source", actorId: turn.actorId, remaining: 1 },
        mechanics: { noOpportunityFrom: [targetItem.id] },
        effectDetail: `${feature.name}: ${targetName} non fa attacchi di opportunità a ${moverName} fino alla fine del turno.`,
        appliedAt: turn } },
  };
}

// Lot F2-3 (decision M4): Maneuvering Attack's ally, chosen in the console (allyId), optional: another creature on the
// fighter's side than the fighter and the target, its reaction not used this round. On a hit the command puts «No AdO:
// <target>» on it and spends its reaction; how far it moves stays the table's (half its speed, off its turn). Out of
// combat there is no turn to end the pill: nothing is marked.
const sideOf = (item) => {
  const attitude = String(item?.metadata?.[META_KEY]?.attitude || "").toLocaleLowerCase("it");
  return attitude === "enemy" ? "enemy" : attitude === "pc" || attitude === "ally" ? "friendly" : "neutral";
};
// BA6b. Aura membership tracks the hostile creature, including when a friend attacks with reach.
export function totemAttackNotes(source,target,range,items=[],{includeElusive=true}={}) {
  if (!source || !target || source.id===target.id) return [];
  const path="barbaro-cammino-del-combattente-totemico";
  const wolf=path+"-spirito-totemico-lupo", bear=path+"-sintonia-totemica-orso";
  const on=(item,id)=>conditionInstancesOf(item).filter(c=>c?.active!==false && c?.effectId===id+":area" && c.sourceId);
  const notes=[];
  const ward=wardNote(target,source);
  if (ward) notes.push(ward);
  const blocked=attackAdvantageBlock(target);
  if (blocked && includeElusive) notes.push(blocked);
  if (!blocked && conditionInstancesOf(target).some(c=>c?.active!==false && c.effectId===ANGEL+":fear")
    && hasEffectiveCondition(conditionInstancesOf(target),"Spaventato")) notes.push("Vantaggio · Angelo Vendicatore");
  if (!blocked && conditionInstancesOf(source).some(c=>c.active!==false && c.effectId===MORTAL_BULWARK)
      && extraplanarTypes.includes(oathTargetType(target))) notes.push("Vantaggio · Baluardo dei Mortali");
  if (!blocked && swornEnemy(source,target)) notes.push("Vantaggio · Giuramento di Inimicizia");
  if (!blocked && conditionInstancesOf(source).some(c=>c.active!==false && c.effectId===ZEALOUS)) notes.push("Vantaggio · Presenza Zelante");
  if (protectedByAncestors(source,target,META_KEY)) notes.push("Protettori Ancestrali · svantaggio al tiro, bersaglio resistente ai danni dell’attacco");
  if (!blocked && range==="melee" && on(target,wolf).some(c=>{
    const ally=items.find(i=>i.id===c.sourceId);
    return ally && ally.id!==source.id && sideOf(ally)!=="neutral" && sideOf(ally)===sideOf(source) && sideOf(target)!==sideOf(ally);
  })) notes.push("Vantaggio · Spirito Totemico del Lupo");
  if (on(source,bear).some(c=>c.sourceId!==target.id) &&
      !getEnabledClassFeatures(target.metadata?.[META_KEY]?.initiativeCard || {}).some(f=>f.id===bear) &&
      !pcAttackTargetConditionImmune(source,"Spaventato") &&
      !["Accecato","Assordato"].every(name=>hasEffectiveCondition(conditionInstancesOf(source),name))) {
    notes.push("Svantaggio · Sintonia dell’Orso se vedi o senti il Barbaro");
  }
  return notes;
}

export function houndPackAdvantage(source,target,items,distance) {
  const link=source?.metadata?.[META_KEY]?.shadowHound;
  if (!link || link.targetId!==target?.id || !target || !distance || attackAdvantageBlock(target)) return false;
  return pcAttackAllyCandidates({sourceItem:source,targetItem:target,items}).some(ally=>{
    const data=ally.metadata?.[META_KEY];
    if (!data || data.hp===0 || hasEffectiveCondition(conditionInstancesOf(ally),"Incapacitato")) return false;
    const gap=distance(ally,target);
    return Number.isFinite(gap) && gap<=1.5;
  });
}

export function pcAttackAllyCandidates({ sourceItem, targetItem = null, items = [] } = {}) {
  const side = sideOf(sourceItem);
  return (Array.isArray(items) ? items : []).filter((item) => isBossActionCreature(item) && item.id !== sourceItem?.id
    && item.id !== targetItem?.id && sideOf(item) === side);
}
function allyBlocker(option, request, { sourceItem, targetItem, items, turnState }) {
  if (!request?.allyId) return ""; // An ally without a token is resolved at the table.
  const ally = pcAttackAllyCandidates({ sourceItem, targetItem, items }).find((item) => item.id === request.allyId);
  if (!ally) return `${option.label}: scegli come alleato un'altra creatura dalla parte dell'attaccante.`;
  if (option.id===BEGUILE) return "";
  const reaction = planReactionSpend({ casterId: ally.id, casterName: ally.name || ally.id, conditions: ally.metadata?.[META_KEY]?.conditions,
    initiativeState: turnState });
  return reaction.alreadyUsed ? `${option.label}: ${reaction.message}` : "";
}

// The breath's dice at the character's total level ("3d6" at 6th level for the PHB breath).
export function pcAttackBreathDice(breath, card = {}) {
  if (breath?.dawn) return "2d10+"+(card.characterBuild?.find(c=>c.classId==="chierico")?.level || 0);
  const level = totalCharacterLevel(card?.characterBuild) || 1;
  const steps = Object.entries(breath?.dice || {}).map(([from, dice]) => [Number(from), dice]).sort((left, right) => left[0] - right[0]);
  return steps.filter(([from]) => level >= from).at(-1)?.[1] || steps[0]?.[1] || "";
}

// The breath action of this card for that id, or null when the card has no such enabled trait (another species,
// another ancestry, a level too low).
// Without an option the metallic breath opens on its first one (the console's picker offers the other).
export function pcAttackBreathAction(card = {}, actionId = "") {
  const featureId = pcAttackBreathFeatureId(actionId);
  const feature = featureId ? getEnabledClassFeatures(card).find((entry) => entry.id === featureId && entry.breath) : null;
  if (!feature) return null;
  const variant = pcAttackBreathVariant(actionId) || Object.keys(feature.breath.variants || {})[0] || "";
  if (variant === DRAGON_FEAR_VARIANT) {
    if (featureId === BURST || featureId === DAWN || !feature.breath.damageType || !hasDragonFear(card)) return null;
    return breathActionShape({ id: pcAttackBreathActionId(featureId, variant), label: `${feature.name}: Paura Draconica (ruggito)`,
      source: { kind: "breath", featureId }, components: [] });
  }
  const option = variant ? feature.breath.variants?.[variant] : null;
  return breathActionShape({ id: pcAttackBreathActionId(featureId, variant), label: option ? `${feature.name}: ${option.label}` : feature.name,
    source: { kind: "breath", featureId },
    components: feature.breath.damageType ? [{ type: feature.breath.damageType, formula: option?.dice || pcAttackBreathDice(feature.breath, card) }] : [] });
}

// The breath weapons a card offers: one per enabled breath trait, one per option of the metallic breath, and Dragon
// Fear's roar beside a breath with damage (lot F9-4).
export function pcAttackBreathActionsForCard(card = {}) {
  return getEnabledClassFeatures(card).filter((feature) => feature.breath)
    .flatMap((feature) => [...(feature.breath.variants ? Object.keys(feature.breath.variants) : [""]),
      ...(feature.id !== BURST && feature.id !== DAWN && feature.breath.damageType && hasDragonFear(card) ? [DRAGON_FEAR_VARIANT] : [])]
      .map((variant) => pcAttackBreathAction(card, pcAttackBreathActionId(feature.id, variant))))
    .filter(Boolean);
}

// The cantrips a cantrip quick action offers: the ones the actor knows, or every attack cantrip.
export function pcAttackCantripIds(action) {
  const attack = pcAttackAction(action);
  if (attack?.source?.kind !== "cantrip") return [];
  const offered = attack.source.spellIds?.length ? [...attack.source.spellIds] : PC_ATTACK_CANTRIPS.map((cantrip) => cantrip.spellId);
  // Booming Blade and Green-Flame Blade are woven into a melee weapon attack, Create Bonfire is the spell panel's:
  // never picked here.
  return offered.filter((spellId) => getPcAttackCantrip(spellId) && !["weapon", "panel"].includes(getPcAttackCantrip(spellId).delivery));
}

// The leveled spells an attack spell quick action offers (lotto L4): the ones the actor knows, or every attack spell.
export function pcAttackSpellIds(action) {
  const attack = pcAttackAction(action);
  if (attack?.source?.kind !== "spell") return [];
  return attack.source.spellIds?.length ? [...attack.source.spellIds] : PC_ATTACK_SPELLS.map((spell) => spell.spellId);
}

// What the console's notes point to for a cantrip action: the cantrips it lists; one that lists none offers them all, unless the
// actor has a book, whose own rows say how each is cast.
function pcAttackActionNotedCantrips(attack, card) {
  if (attack.source.spellIds?.length) return attack.source.spellIds;
  return sanitizeSpellbook(card?.spellbook).spellIds.length ? [] : PC_ATTACK_CANTRIPS.map((cantrip) => cantrip.spellId);
}

// The cantrips a cantrip action lists that the spell panel casts (Create Bonfire): the console points there.
export function pcAttackActionPanelCantripIds(action, card = null) {
  const attack = pcAttackAction(action);
  if (attack?.source?.kind !== "cantrip") return [];
  return pcAttackActionNotedCantrips(attack, card).filter((spellId) => getPcAttackCantrip(spellId)?.delivery === "panel");
}

// The weapon cantrips a cantrip action lists (Booming Blade, Green-Flame Blade): not picked in its console but
// woven into a melee weapon attack, so the console points there.
export function pcAttackActionWeaponCantripIds(action, card = null) {
  const attack = pcAttackAction(action);
  if (attack?.source?.kind !== "cantrip") return [];
  return pcAttackActionNotedCantrips(attack, card).filter((spellId) => getPcAttackCantrip(spellId)?.delivery === "weapon");
}

// The weapon cantrips (C4) a melee weapon attack offers: those of the actor's book and those its cantrip quick actions
// list (an action that lists none offers them all).
export function pcAttackWeaponCantripIds(action, card = {}) {
  const attack = pcAttackAction(action);
  if (!attack || ["cantrip", "spell"].includes(attack.source?.kind) || attack.range !== "melee") return [];
  const book = sanitizeSpellbook(activeBardBook(card));
  const known = new Set(book.spellIds);
  if (book.pact?.cantrips && getEnabledClassFeatureIds(card).has("warlock-dono-del-patto-patto-del-tomo")) {
    for (const id of book.pact.cantrips) known.add(id);
  }
  for (const quick of sanitizeQuickActions(card?.quickActions, { limit: 64 })) {
    if (quick.kind !== "attack" || quick.source?.kind !== "cantrip") continue;
    for (const spellId of quick.source.spellIds?.length ? quick.source.spellIds : PC_ATTACK_CANTRIPS.map((cantrip) => cantrip.spellId)) known.add(spellId);
  }
  return PC_ATTACK_CANTRIPS.filter((cantrip) => cantrip.delivery === "weapon" && known.has(cantrip.spellId)).map((cantrip) => cantrip.spellId);
}

// Only the turn counter treats this strike as a cantrip. Weapon riders keep the real attack.
function missedBlade(action,card,mode,woven) {
  return ["attack","surge"].includes(mode) && !woven.secondary && woven.amount==null &&
    pcAttackWeaponCantripIds(action,card).includes(woven.spellId);
}

function turnStrike(attack,weaponCantrip) {
  return weaponCantrip ? {...attack,cantrip:{spellId:weaponCantrip.spellId}} : attack;
}

export function pcAttackWeaponCantripOptions(action, card = {}) {
  const level = totalCharacterLevel(card?.characterBuild);
  return pcAttackWeaponCantripIds(action, card).map((spellId) => {
    const cantrip = getPcAttackCantrip(spellId);
    return { spellId, name: cantrip.name, type: cantrip.type, dice: pcAttackWeaponCantripDice(cantrip, level),
      trigger: !!cantrip.trigger, secondary: !!cantrip.secondary };
  });
}

// The attack as it is resolved: a weapon attack as configured; a cantrip attack with the range and the
// damage component of the cantrip chosen in the console (null when that cantrip is not offered).
// attackMode (3C): an arrow that replaces the attack roll (Seeking, Piercing): a save that halves the damage, and for
// Piercing an area of creatures. An area cantrip carries its area too.
export function pcAttackResolvedAction(action, spellId = "", attackMode = "") {
  const attack = pcAttackAction(action);
  if (!attack) return null;
  if (attack.source?.kind === "breath") {
    const feature = getClassFeatureDefinition(attack.source.featureId);
    const breath = feature?.breath;
    if (!breath) return null;
    // Dragon Fear's roar (lot F9-4): the creatures chosen within 9 m proposed, no damage, Frightened for 1 minute with
    // the save again when damaged.
    if (attack.source.variant === DRAGON_FEAR_VARIANT) {
      return { ...attack, save: "wis", saveHalf: false,
        area: { manual: true, shape: "sphere", sizeFeet: 30, origin: "self", proposeFeet: 30, chosen: true },
        breath: { featureId: feature.id, name: attack.label || feature.name, damageType: "", half: false, variant: DRAGON_FEAR_VARIANT,
          dragonFear: true, onFail: { condition: "Spaventato", expiry: { mode: "rounds", remaining: 10 }, when: "per 1 minuto",
            repeat: "damage" } } };
    }
    // Acid Spit: one creature ticked (shape "target"); the metallic breath: its option's save and condition.
    const option = attack.source.variant ? breath.variants?.[attack.source.variant] : null;
    const onFail = option?.condition
      ? { condition: option.condition, ...(option.expiry ? { expiry: option.expiry, when: option.when } : {}), ...(option.note ? { note: option.note } : {}) } : null;
    return { ...attack, save: option?.save || breath.save, saveHalf: breath.half !== false,
      area: feature.id === DAWN ? {manual:true,shape:"sphere",sizeFeet:30,origin:"self",proposeFeet:30,chosen:true} : feature.id === BURST ? {manual:true,shape:"sphere",sizeFeet:20,origin:"point",rangeFeet:150} : breath.shape === "target"
        ? { manual: true, shape: "target", maxTargets: breath.maxTargets || 1, rangeFeet: breath.rangeFeet }
        : { manual: true, shape: breath.shape, lengthFeet: breath.lengthFeet, ...(breath.widthFeet ? { widthFeet: breath.widthFeet } : {}) },
      breath: { featureId: feature.id, name: attack.label || feature.name, damageType: breath.damageType || "", half: breath.half !== false,
        ...(option ? { variant: attack.source.variant } : {}), ...(onFail ? { onFail } : {}) } };
  }
  // A leveled attack spell (lotto L4): its range and one damage component, of the first of its types until the
  // console picks one (pcAttackWithSpellType).
  if (attack.source?.kind === "spell") {
    const spell = getPcAttackSpell(spellId);
    if (!spell || !pcAttackSpellIds(attack).includes(spell.spellId)) return null;
    return { ...attack, range: spell.range, components: [{ id: "c1", type: spell.types ? spell.types[0] : spell.type }],
      spell: { spellId: spell.spellId, name: spell.name, level: spell.level, ...(spell.delivery ? { delivery: spell.delivery } : {}),
        ...(spell.types ? { types: [...spell.types] } : {}), ...(spell.ruleNote ? { ruleNote: spell.ruleNote } : {}),
        ...(spell.leap ? { leap: { ...spell.leap } } : {}), ...(spell.casterHealRatio ? { casterHealRatio: spell.casterHealRatio } : {}),
        ...(spell.fromActiveSpell ? { fromActiveSpell: true } : {}) } };
  }
  // A monster's save action (attacchi dei mostri, lotto 2): its own save, DC and area, the creatures ticked by hand
  // (one creature without an area, like Acid Spit); half on a passed save when it says so, its condition on a failure.
  if (attack.save && !attack.source) {
    const area = attack.area || { shape: "target", maxTargets: 1 };
    // A sphere "within N feet of" the monster (fase 5, lotto 1, decision D1): the creatures within N feet are proposed,
    // as an area cantrip's; "of its choice" says the GM unticks those it spares. Still ticked by hand at will.
    const proposeFeet = area.origin === "self" && ["sphere", "cylinder"].includes(area.shape) ? area.sizeFeet : 0;
    return { ...attack, saveHalf: attack.saveHalf === true,
      area: { ...area, manual: true, ...(proposeFeet ? { proposeFeet } : {}), ...(area.choice ? { chosen: true } : {}) },
      monster: { name: attack.label, half: attack.saveHalf === true, ...(attack.onFail ? { onFail: { ...attack.onFail } } : {}) } };
  }
  if (attack.source?.kind !== "cantrip") {
    if (!attackMode) return attack;
    const mode = getPcAttackActivation(attackMode);
    if (!mode?.mode || (mode.requires?.range && attack.range !== mode.requires.range)) return null;
    return { ...attack, save: mode.save, saveHalf: true,
      mode: { id: mode.id, kind: mode.mode, label: pcAttackActivationLabel(mode), type: mode.type },
      ...(mode.mode === "area" ? { area: { manual: true } } : {}) };
  }
  const cantrip = getPcAttackCantrip(spellId);
  if (!cantrip || !pcAttackCantripIds(attack).includes(cantrip.spellId)) return null;
  return { ...attack, range: cantrip.range, components: [{ id: "c1", type: cantrip.type }],
    cantrip: { spellId: cantrip.spellId, name: cantrip.name, ...(cantrip.save ? { save: cantrip.save } : {}),
      ...(cantrip.ruleNote ? { ruleNote: cantrip.ruleNote } : {}), ...(cantrip.effectNote ? { effectNote: cantrip.effectNote } : {}) },
    ...(cantrip.area ? { area: { ...cantrip.area } } : {}) };
}

// The dice of the chosen cantrip at the attacker's character level (5th/11th/17th), shown and recorded.
// targetItem: Toll the Dead rolls its larger die against a creature missing hit points (temporary hit points,
// stored above hpMax, never count as missing ones).
export function pcAttackCantripDiceFor(attack, card = {}, targetItem = null) {
  if (!attack?.cantrip) return null;
  const meta = targetItem?.metadata?.[META_KEY] || {};
  const targetDamaged = Number.isFinite(meta.hp) && Number.isFinite(meta.hpMax) && Math.min(meta.hp, meta.hpMax) < meta.hpMax;
  return pcAttackCantripDice(getPcAttackCantrip(attack.cantrip.spellId), totalCharacterLevel(card?.characterBuild), { targetDamaged });
}

// Lotto L4: the damage type picked in the console for a spell with several (Chromatic Orb, Chaos Bolt's d8).
export function pcAttackWithSpellType(attack, damageType = "", sourceItem, spellCast, turnState) {
  if (attack?.spell && spellCast) {
    const book=attackBookChoice(attack.spell.spellId,sourceItem,spellCast,turnState);
    if (book) return {...attack,spell:{...attack.spell,types:undefined},components:[{...attack.components[0],type:book.type}]};
  }
  if (!attack?.spell?.types?.includes(damageType)) return attack;
  return { ...attack, components: [{ ...attack.components[0], type: damageType }] };
}

// The first ray must really spend a slot. Later rays reuse that decision even when it was the last slot.
export function pcAttackBookOptions(item,id,slotLevel,pact=false) {
  const meta=item?.metadata?.[META_KEY],card=meta?.initiativeCard;
  const spell=getPcAttackSpell(id);
  if (!spell || !card?.characterBuild?.some(c=>c.subclassId==="mago-ordine-degli-scribi")) return [];
  const {spend}=planSpellSlotSpend({card,spellId:id,characterBuild:card.characterBuild,
    resources:meta.classFeatureState?.resources,spellLevel:spell.level,slotLevel,source:pact?"pact":""});
  return spend?.level===slotLevel ? wizardBookAttackOptions(card,id,slotLevel) : [];
}

function attackBookChoice(spellId,sourceItem,spellCast,turnState) {
  const open=pcAttackOpenSpellCast({sourceItem,spellId,turnState});
  if (open && open.castId===spellCast?.castId) return open.bookDamage;
  if (!spellCast?.bookChoice || pcAttackReadiedRelease({sourceItem,spellId,turnState})) return null;
  const offer=pcAttackBookOptions(sourceItem,spellId,spellCast.slotLevel,spellCast.pact)
    .find(o=>o.value===spellCast.bookChoice);
  return offer && {value:offer.value,type:offer.transmutedType.bookTo};
}

const CONCENTRATION_FIELD = `${ID}/concentration`;
// The caster's own active cast of a spell (Vampiric Touch): its concentration entry, with the slot level it was cast at.
function activeSpellCast(sourceMeta, spellId) {
  const entries = sourceMeta?.[CONCENTRATION_FIELD] && typeof sourceMeta[CONCENTRATION_FIELD] === "object" ? Object.values(sourceMeta[CONCENTRATION_FIELD]) : [];
  const entry = entries.find((value) => value?.spellId === spellId && value.castContext?.readied !== true);
  if (!entry) return null;
  const slotLevel = Math.floor(Number(entry.castContext?.slotLevel));
  return { instanceId: String(entry.instanceId || ""), slotLevel: Number.isInteger(slotLevel) ? slotLevel : null,
    overchannel: entry.castContext?.overchannel === true && slotLevel >= 1 && slotLevel <= 5 };
}

function shieldedFrom(targetItem, spellId) {
  return conditionInstancesOf(targetItem).some((instance) => instance?.active !== false
    && Array.isArray(instance?.mechanics?.immunities) && instance.mechanics.immunities.includes(spellId));
}

// The release of a readied spell (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md, decisions P6, P11): off its turn, the
// creature holds this very spell, so the attack is its release, whatever opened the console. Its slot was spent at the
// hold, its level is the hold's; the attack ends the hold in its own command. null otherwise.
export function pcAttackReadiedRelease({ sourceItem, spellId = "", turnState = null } = {}) {
  const id = String(spellId || "").trim();
  if (!id || !sourceItem?.id || !isOffTurn(turnState, sourceItem.id)) return null;
  const meta = sourceItem.metadata?.[META_KEY] || {};
  const conditions = Array.isArray(meta.conditions) ? { instances: meta.conditions } : meta.conditions;
  const hold = readiedSpellHold(conditions, meta[`${ID}/spells`]);
  return hold && hold.spellId === id ? hold : null;
}

// The cast of this spell the console may continue: same spell and turn, with rays or darts left or a pending leap.
export function pcAttackOpenSpellCast({ sourceItem, spellId = "", turnState = null } = {}) {
  const live = sourceItem?.metadata?.[META_KEY]?.[PC_ATTACK_STATE_FIELD]?.spellCast || null;
  if (!live || live.spellId !== spellId) return null;
  if ((live.turnKey || "") !== (attackTurn(turnState)?.turnKey || "")) return null;
  // Steel Wind Strike: after its last attack the cast stays open for the teleport (teleportPending). A complete cast
  // (lot DM1 of docs/STUDIO_GIOCO_ONLINE.md) stays too, so that only «Nuovo lancio» starts another one.
  return live.index < live.total || live.leapPending === true || live.teleportPending === true || live.complete === true
    ? { ...live, targetIds: [...(live.targetIds || [])] } : null;
}

// A beam is a new roll, not a second casting. Like leveled rays, a cast is scoped to
// this actor and turn and replaced by another attack. The first shot may replace an attack.
function beamPlan(attack,sourceItem,turnState,spellCast,monkMode,useReaction=false,attackInstanceId="") {
  const spellId=attack.cantrip?.spellId;
  if (!spellId || !sourceItem) return null;
  const total=pcAttackCantripBeams(getPcAttackCantrip(spellId),totalCharacterLevel(sourceItem.metadata?.[META_KEY]?.initiativeCard?.characterBuild));
  if (total<=1) return null;
  const live=pcAttackOpenSpellCast({sourceItem,spellId,turnState});
  const prior=live?.cantrip && !live.complete && live.total===total ? live : null;
  const index=prior ? prior.index+1 : 1;
  if (spellCast && (spellCast.beamIndex!==index || !spellCast.castId ||
      (prior ? prior.castId!==spellCast.castId : live?.castId===spellCast.castId)))
    return {reason:"Il lancio è cambiato. Riapri l’attacco."};
  if (prior && (monkMode || useReaction))
    return {reason:"Il raggio fa parte dello stesso lancio. Non usare un altro attacco o una reazione."};
  return {cantrip:true,spellId,turnKey:attackTurn(turnState)?.turnKey || "",
    castId:prior?.castId || spellCast?.castId || attackInstanceId,index,total,complete:index===total};
}

// A leveled spell's registration (lotto L4): its slot level and dice, the ray or dart it is, and whether it opens the
// cast (and spends the slot in its command) or continues the one recorded in pcAttackState.spellCast (the same cast id,
// spell and turn, with rays left or a pending leap). spellCast: the console's { castId, slotLevel, damageType, doubles }.
// Vampiric Touch spends nothing: its slot and concentration come from the cast of the spell panel.
export function pcAttackOverchannel(item,spellId,slotLevel) {
  const spell=getPcAttackSpell(spellId);
  return !spell || spell.fromActiveSpell ? null : overchannelOffer(item,getSpellDefinition(spellId),{phase:"cast",slotLevel});
}

export function pcAttackSpellCastPlan({ attack, sourceItem, targetItem = null, spellCast = null, turnState = null, outcome = "" } = {}) {
  const spell = getPcAttackSpell(attack?.spell?.spellId);
  if (!spell) return null;
  const sourceMeta = sourceItem?.metadata?.[META_KEY] || {};
  const blocked = (reason) => ({ ok: false, reason, spell });
  const book=attackBookChoice(spell.spellId,sourceItem,spellCast,turnState);
  if (spellCast?.bookChoice && spellCast.bookChoice!==book?.value)
    return blocked("Libro risvegliato non disponibile. Controlla il lancio e lo slot.");
  if (!book && spell.types && !spell.types.includes(spellCast?.damageType)) return blocked("Scegli il tipo di danno.");
  if (spell.delivery === "auto" && targetItem && shieldedFrom(targetItem, spell.spellId))
    return blocked(`Il bersaglio è protetto da Scudo: ${spell.name} non lo colpisce.`);
  if (spell.fromActiveSpell) {
    if (spellCast?.overchannel) return blocked("Saturazione Magica richiede un nuovo lancio.");
    const active = activeSpellCast(sourceMeta, spell.spellId);
    if (!active) return blocked(`${spell.name}: lancialo prima, poi registra qui il tocco.`);
    const slotLevel = Math.max(spell.level, active.slotLevel || spell.level);
    const dice = pcAttackSpellDice(spell, slotLevel);
    return { ok: true, spell, slotLevel, dice, firstOfCast: false, fromActiveSpell: true,
      ...(active.overchannel && slotLevel===active.slotLevel ? {maximum:maximumSpellDamage(dice,outcome==="critical")} : {}),
      instanceId: active.instanceId, index: 1, total: 1, next: null };
  }
  const turn = attackTurn(turnState);
  const turnKey = turn?.turnKey || "";
  const castId = String(spellCast?.castId || "").trim().slice(0, 120);
  if (!castId) return blocked("Lancio non identificato: riapri l'attacco.");
  const live = sourceMeta[PC_ATTACK_STATE_FIELD]?.spellCast || null;
  const continuing = !!live && live.castId === castId && live.spellId === spell.spellId && (live.turnKey || "") === turnKey
    && (live.index < live.total || live.leapPending === true);
  // A readied spell going off (lot T6d): a new cast at the hold's slot, already spent; its next rays go on as any cast's.
  const release = continuing ? null : pcAttackReadiedRelease({ sourceItem, spellId: spell.spellId, turnState });
  if (!continuing && !release) {
    const block=rageCastingBlock(sourceMeta) || spellCastingLimit(sourceMeta,spell.spellId);
    if (block) return blocked(block);
  }
  const requested = Math.floor(Number(release ? Math.max(spell.level, release.slotLevel || spell.level) : spellCast?.slotLevel));
  const slotLevel = continuing ? live.slotLevel : (Number.isInteger(requested) && requested >= spell.level && requested <= 9 ? requested : null);
  if (!slotLevel) return blocked("Scegli il livello dello slot.");
  if (spellCast?.overchannel && (continuing || release || !pcAttackOverchannel(sourceItem,spell.spellId,slotLevel)))
    return blocked("Saturazione Magica non disponibile per questo lancio.");
  const maximized=continuing ? live.overchannel===true : release ? release.overchannel===true : !!spellCast?.overchannel;
  const maximum=maximized ? maximumSpellDamage(pcAttackSpellDice(spell,slotLevel),outcome==="critical") : null;
  if (maximized && !maximum) return blocked("Verifica i dadi di Saturazione Magica.");
  // Lot DM1 of docs/STUDIO_GIOCO_ONLINE.md (G6): all the darts or rays of the cast are registered. Another one is a new
  // cast, which the GM starts with «Nuovo lancio» (a new cast id): never a slot spent without it. A readied release is
  // its own cast.
  if (!continuing && !release && live && live.complete === true && live.castId === castId && live.spellId === spell.spellId
    && (live.turnKey || "") === turnKey) {
    return blocked(`${spell.name}: lancio completo (${live.index}/${live.total}). Premi «Nuovo lancio» per spendere un altro slot.`);
  }
  // Steel Wind Strike: its five attacks are registered; what is left is the teleport, or a new cast.
  if (!continuing && live && live.castId === castId && live.spellId === spell.spellId && live.teleportPending === true
    && (live.turnKey || "") === turnKey) {
    return blocked(`${spell.name}: gli attacchi del lancio sono registrati. Teletrasportati o inizia un nuovo lancio.`);
  }
  const targetIds = continuing && Array.isArray(live.targetIds) ? live.targetIds : [];
  // Chaos Bolt: each creature only once per cast, the leap included.
  if (spell.leap && targetItem && targetIds.includes(targetItem.id)) return blocked("Il dardo balza solo su una creatura non ancora bersagliata da questo lancio.");
  // Steel Wind Strike: five different creatures.
  if (spell.distinctTargets && targetItem && targetIds.includes(targetItem.id)) {
    return blocked(`${spell.name}: ogni creatura una volta sola in questo lancio.`);
  }
  const index = continuing ? live.index + 1 : 1;
  const total = continuing ? (live.index < live.total ? live.total : live.total + 1) : pcAttackSpellCount(spell, slotLevel);
  const leapPending = !!spell.leap && spellCast?.doubles === true && ATTACK_HITS.has(outcome);
  // Pact Magic chosen in the console: the slot spent is the pact's (spellSlotSpendCore.js). A release spends none.
  const pact = continuing ? live.pact === true : !release && spellCast?.pact === true;
  // Steel Wind Strike: the cast stays open after any of its attacks, for the teleport the caster may take.
  const teleportPending = !!spell.teleportAfter;
  // DM1: the cast stays after its last dart or ray, marked complete, until another attack or another turn.
  const complete = !(index < total || leapPending || teleportPending);
  const next = { castId, spellId: spell.spellId, slotLevel, index, total, targetIds: [...targetIds, ...(targetItem ? [targetItem.id] : [])], turnKey,
    ...(book ? {bookDamage:book} : {}), ...(maximized ? {overchannel:true} : {}), leapPending, ...(pact ? { pact: true } : {}), ...(teleportPending ? { teleportPending: true } : {}), ...(complete ? { complete: true } : {}) };
  return { ok: true, spell, slotLevel, dice: pcAttackSpellDice(spell, slotLevel), firstOfCast: !continuing, index, total,
    ...(maximized ? {maximum} : {}), ...(continuing && live.leapPending ? { leap: true } : {}), ...(pact ? { pact: true } : {}), leapPending, next,
    ...(release ? { readiedRelease: { instanceId: release.instanceId } } : {}) };
}

// Steel Wind Strike (CAP-TELEPORT, lotto T3): the teleport after its attacks, from the cast still open, and the attack
// state once it is spent (the cast closed). The cell is the GM's: the console only warns when it is not within 5 feet
// of a creature the cast attacked (decision D3).
export function pcAttackSpellTeleportPlan({ sourceItem, castId = "", position = null, turnState = null } = {}) {
  const sourceMeta = sourceItem?.metadata?.[META_KEY] || {};
  const live = sourceMeta[PC_ATTACK_STATE_FIELD]?.spellCast || null;
  const spell = getPcAttackSpell(live?.spellId);
  const turnKey = attackTurn(turnState)?.turnKey || "";
  if (!spell?.teleportAfter || !live || live.teleportPending !== true || live.castId !== String(castId || "").trim()
    || (live.turnKey || "") !== turnKey || !(live.targetIds || []).length) {
    return { ok: false, reason: "Nessun lancio da cui teletrasportarsi: registra prima un attacco." };
  }
  const x = Number(position?.x);
  const y = Number(position?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, reason: "Scegli la casella d'arrivo." };
  const { spellCast: _spent, ...rest } = sourceMeta[PC_ATTACK_STATE_FIELD] || {};
  return {
    ok: true,
    spell,
    position: { x, y },
    attackedIds: [...live.targetIds],
    statePatch: { value: { ...rest, version: PC_ATTACK_STATE_VERSION },
      expected: bossMetadataSnapshot(sourceMeta, PC_ATTACK_STATE_FIELD) },
  };
}

// "TS Destrezza (CD 14)": the save of a saving throw cantrip, with the actor's spell save DC when the card has it; an
// arrow's save uses the Arcane Archer's DC.
export function pcAttackSaveLabel(attack, card = {}) {
  const ability = PC_ATTACK_SAVE_LABELS[pcAttackSave(attack)];
  if (!ability) return "";
  const dc = pcAttackSaveDC(attack, card);
  return `TS ${ability}${dc ? ` (CD ${dc})` : ""}`;
}

function attackSpellAbility(attack, card) {
  const id = attack?.cantrip?.spellId;
  if (acolyteCast(card,id)) return "wis";
  if (id && sanitizeSpellbook(card?.spellbook).pact?.cantrips?.includes(id)
    && getEnabledClassFeatureIds(card).has("warlock-dono-del-patto-patto-del-tomo")) return "cha";
  if (id && blessedCantrips(card?.blessedCantrips).includes(id) && getEnabledClassFeatureIds(card).has(BLESSED)) return "cha";
  if (id && druidicChoices(card?.rangerTraining).includes(id) && getEnabledClassFeatureIds(card).has(DRUIDIC_WARRIOR)) return "wis";
  return featSpellcastingAbility(card, id || attack?.spell?.spellId);
}

// A shared cantrip without an explicit class is left to the player in a multiclass build.
function clericOrigin(attack,card) {
  const id=attack?.cantrip?.spellId;
  if (!clericCantrips.includes(id) || !card?.characterBuild?.some(c=>c.classId==="chierico")) return false;
  const book=sanitizeSpellbook(card?.spellbook);
  const origin=book.classBySpell?.[id];
  if (origin && card.characterBuild?.some(c=>c.classId===origin)) return origin==="chierico";
  if (attackSpellAbility(attack,card)) return false;
  return card.characterBuild?.length===1 && card.characterBuild[0].classId==="chierico" ? true : null;
}

function potentBonus(card,attack) {
  const wis=abilityModifier(card.abilityModifiers,"wis");
  const auto=clericOrigin(attack,card)===true;
  return {...(wis>0 ? {fixedAmount:wis,auto} : {}),
    ...(!auto ? {warning:"Spunta se è un trucchetto da Chierico."} : {})};
}

export function pcAttackSaveDC(attack, card = {}) {
  // A monster's action prints its own DC: never the card's spell save DC.
  if (Number.isInteger(attack?.saveDC)) return attack.saveDC;
  if (attack?.mode) return pcAttackActivationSaveDC(getPcAttackActivation(attack.mode.id), card) || null;
  // Dragon Fear's roar (lot F9-4): 8 + proficiency + Charisma.
  if (attack?.breath) return abilitySaveDC(card, [BURST,DAWN].includes(attack.breath.featureId) ? "wis" : attack.breath.dragonFear ? "cha" : "con");
  // Decision S3 of docs/STUDIO_TALENTI.md: a spell the character knows only from a feat takes the feat's ability.
  if (clericOrigin(attack,card)===true) {
    const dc=classSpellDC(card,"wis");
    if (dc!==null) return dc;
  }
  const featAbility = attackSpellAbility(attack, card);
  const featDC = featAbility ? abilitySaveDC(card, featAbility) : null;
  if (Number.isFinite(featDC)) return featDC;
  const dc = Number(card?.spellSaveDC);
  return Number.isFinite(dc) && dc > 0 ? dc : null;
}

// The bonus to a spell attack roll of a spell the character knows only from a feat (decision S3): proficiency plus the
// feat's ability, or null (another spell, or the level or the modifier missing from the card).
function pcAttackFeatSpellAttackBonus(attack, card = {}) {
  const ability = attackSpellAbility(attack, card);
  if (!ability) return null;
  const proficiency = proficiencyBonusForLevel(totalCharacterLevel(card?.characterBuild));
  const modifier = abilityModifier(card?.abilityModifiers, ability);
  return proficiency === null || modifier === null ? null : proficiency + modifier;
}

// The bonus an attack roll adds (docs/STUDIO_INFO_RAPIDE_PG.md, console): a monster's printed bonus or one written in the
// quick action, else a spell's (the feat's, decision S3, or the card's); null for a save, an automatic hit, or a weapon
// whose bonus the card does not know.
export function pcAttackRollBonus(attack, card = {}) {
  // An attack roll can miss: an automatic hit (Magic Missile) rolls nothing.
  if (!attack || !pcAttackOutcomesFor(attack).includes("miss")) return null;
  if (Number.isInteger(attack.attackBonus)) return attack.attackBonus;
  if (!attack.cantrip && !attack.spell) return pcAttackWeaponBonus(attack, card);
  const bonus = pcAttackFeatSpellAttackBonus(attack, card) ?? card?.spellAttackBonus;
  return Number.isInteger(bonus) ? bonus : null;
}

// A character's weapon without its «Bonus al tiro»: from the sheet's modifiers, the level and the weapon's damage
// (weaponAttackBonusFromDamage). A monster's attack has only the bonus its stat block prints.
function pcAttackWeaponBonus(attack, card) {
  if (attack.source || attack.mode || card?.monster) return null;
  if (attack.fightingStyle?.startsWith("off-")) {
    const style=fightingStyleDamage(card,attack);
    const proficiency=proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
    if (style.ability && proficiency!==null) return style.bonus + proficiency;
  }
  // A saved choice can outlive the required level or lose an exclusive choice.
  // Older cards have a list but no explicit configuration flag.
  if (attack.range==="ranged" && card?.enabledClassFeatureIds?.length) {
    const profile=card.classFeaturesConfigured===undefined?{...card,classFeaturesConfigured:true}:card;
    return weaponAttackBonusFromDamage(card,attack,fightingStyles(profile).has("tiro"));
  }
  return weaponAttackBonusFromDamage(card, attack);
}

// «+5 al tiro» of a weapon whose bonus the console computed; [] when the bonus is written (pcAttackMonsterTags shows
// it) or cannot be known.
export function pcAttackWeaponBonusTags(attack, card = {}) {
  if (!attack || Number.isInteger(attack.attackBonus) || attack.cantrip || attack.spell) return [];
  const bonus = pcAttackRollBonus(attack, card);
  return bonus === null ? [] : [`${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)} al tiro`];
}

// Spell Sniper (lot F3b-3 of docs/STUDIO_TALENTI.md, decision S8): a spell that needs an attack roll has its range doubled
// (not a touch's, nor the caster's own), a ranged spell attack ignores half and three-quarters cover. A reminder for the
// table, whose feat the caller checks: the console measures no spell's range. "" for a save, an automatic hit, a weapon.
export function pcAttackSpellRangeNote(attack, card, sniper) {
  const spear = attack?.cantrip?.spellId === "eldritch-blast" && hasEldritchSpear(card);
  return [spear ? "Lancia Occulta: gittata 90 m." : "", sniper ? pcAttackSpellSniperNote(attack, spear) : ""].filter(Boolean).join(" ");
}

export function pcAttackSpellSniperNote(attack, spear = false) {
  const spellId = attack?.cantrip?.spellId || attack?.spell?.spellId;
  if (!spellId || pcAttackSave(attack) || attack.mode || attack.spell?.delivery === "auto") return "";
  const spell = getSpellDefinition(spellId);
  const touch = /^(?:touch|contatto)\b/iu.test(String(spell?.range || "").trim());
  const meters = spear ? 90 : touch ? null : spellTargetRangeMeters(spell);
  const label = (value) => `${String(Math.round(value * 10) / 10).replace(".", ",")} m`;
  const parts = [
    meters ? `gittata ${label(meters * 2)} invece di ${label(meters)}` : "",
    attack.range === "ranged" ? "l'attacco ignora mezza copertura e tre quarti di copertura" : "",
  ].filter(Boolean);
  return parts.length ? `Cecchino Magico: ${parts.join("; ")}.` : "";
}

export const PC_ATTACK_OUTCOME_LABELS = Object.freeze({ hit: "Colpito", critical: "Critico", miss: "Mancato", failed: "TS fallito", passed: "TS superato",
  immune: "Immune" });

export function pcAttackSelectionHint(status) {
  return {
    none: "Seleziona il bersaglio sulla mappa o nell'elenco.",
    boss: "Hai selezionato l'attaccante: seleziona il bersaglio.",
    untracked: "La creatura selezionata non è nel tracker.",
    invalid: "Seleziona una creatura sulla mappa.",
    multiple: "Più token selezionati: scegline uno nell'elenco.",
  }[status] || "";
}

function validAmount(value) {
  if (value === "" || value === null || value === undefined) return false;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 0 && amount <= 1000000;
}

function getEnabledClassFeatureIds(card) {
  return new Set(getEnabledClassFeatures(card || {}).map(invocationRuleId));
}

function conditionInstancesOf(item) {
  const value = item?.metadata?.[META_KEY]?.conditions;
  return Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
}

// A turn key only while the initiative order exists: out of combat nothing is counted per turn.
function attackTurn(turnState) {
  const turn = bossConditionAppliedAt(turnState);
  return turn?.turnKey ? turn : null;
}

function currentRiderUses(sourceMeta, turnKey) {
  const uses = sourceMeta?.[PC_ATTACK_STATE_FIELD]?.riderUses;
  return turnKey && Array.isArray(uses)
    ? uses.filter((use) => use && use.turnKey === turnKey && typeof use.riderId === "string").map((use) => ({ ...use }))
    : [];
}

function featureActive(sourceItem, featureId, round) {
  const meta = sourceItem?.metadata?.[META_KEY] || {};
  if (pcAttackRiderFeatureActive(meta, featureId, round)) return true;
  // The same state applied by hand from the Conditions popover (e.g. the "Ira" pill) counts too.
  const conditionName = getClassFeatureDefinition(featureId)?.effectPlan?.conditionName;
  return !!conditionName && conditionInstancesOf(sourceItem).some((instance) => instance?.active !== false && instance?.condition === conditionName);
}

// Rider requirements are checked again against the live turn at commit.
function riderBlocker(rider, { attack, sourceItem, targetItem, turn, uses, round, turnState = null, monkMode = "" }) {
  if ((rider.id===HUNT || rider.id===BITES) && (attack.spell?.delivery==="auto" || attack.breath)) return "Serve un tiro per colpire.";
  if (rider.id===SNEAK && (attack.monkWeapon==="unarmed" || naturalAttack(attack.id) || attack.sneakWeapon==="other" || pcAttackSave(attack)))
    return "Serve un tiro per colpire con arma accurata o a distanza.";
  if (rider.id===DIVINE_FURY && pcAttackSave(attack)) return "Solo con un tiro per colpire.";
  if (rider.id === "barbaro-ira") {
    if (sourceItem?.metadata?.[META_KEY]?.initiativeCard?.barbarianEquipment==="heavy") return "Nessun bonus in armatura pesante.";
    if (attack.weaponAbility && attack.weaponAbility!=="str") return "Solo con Forza.";
    if (pcAttackSave(attack)) return "Solo con un tiro per colpire.";
  }
  if (rider.id === "warlock-suppliche-occulte-succhiavita" && !pcAttackPactWeapon(attack, sourceItem?.metadata?.[META_KEY]?.initiativeCard))
    return "Scegli l’arma del Patto della Lama nella scheda.";
  const requires = rider.requires || {};
  // An arrow without attack roll (Seeking, Piercing) never "hits": no damage rider applies.
  if (attack.mode) return "Solo con un tiro per colpire.";
  // Surprise Attack: a hit with an attack roll, in combat (its first round, or a target that has not acted yet).
  if (requires.attackRoll && pcAttackSave(attack)) return "Solo con un tiro per colpire.";
  if ((requires.firstRound || requires.targetNotActed) && !turn) return "Solo in combattimento.";
  if (requires.firstRound && turn.round !== 1) return "Solo nel primo round del combattimento.";
  if (requires.targetNotActed && !targetItem) return "Scegli il bersaglio.";
  if (requires.targetNotActed && !targetNotActedYet(turnState, targetItem.id)) return "Il bersaglio ha già agito in questo combattimento.";
  // A bonus to one spell damage roll can be reserved for a later ray.
  if (rider.spellOnly && !attack.cantrip && ![AFFINITY,EMPOWERED_EVOCATION].includes(rider.id)) return "Solo per i trucchetti.";
  if (rider.potentCleric) {
    const card=sourceItem.metadata?.[META_KEY]?.initiativeCard || {};
    if (clericOrigin(attack,card)===false) return "Solo per i trucchetti da Chierico.";
    const wis=abilityModifier(card.abilityModifiers,"wis");
    if (wis!==null && wis<=0) return wis<0 ? "Sottrai "+Math.abs(wis)+" dai danni del trucchetto da Chierico." : "Saggezza +0.";
  }
  if (rider.id===BLESSED_STRIKES) {
    if (!attack.cantrip && (attack.id===BOLT || attack.spellAttack || attack.spell || pcAttackSave(attack)))
      return "Solo per gli attacchi con arma o i trucchetti.";
    if (blessedSpent(sourceItem.metadata?.[META_KEY],sourceItem.id,turnState)) return "Disponibile all’inizio del tuo prossimo turno.";
  }
  if (rider.divineStrike && (attack.spellAttack || pcAttackSave(attack)))
    return "Solo per gli attacchi con arma.";
  if (rider.spellIds && !rider.spellIds.includes(attack.cantrip?.spellId)) return rider.spellReason || "Non per questo trucchetto.";
  if ((attack.id === BOLT || attack.cantrip || attack.spell) && !rider.anyAttack && !rider.spellOnly) return "Solo per gli attacchi con arma.";
  if ([SMITE,IMPROVED_SMITE].includes(rider.id) &&
    (attack.monkWeapon==="unarmed" || attack.spellAttack || attack.source || pcAttackSave(attack)))
    return "Serve un colpo con arma.";
  if (requires.range && attack.range !== requires.range && !thrownMeleeWeapon(rider,attack)) return "Solo per gli attacchi in mischia.";
  if (rider.id==="ranger-viandante-fatato-colpi-terribili" && (attack.spellAttack || attack.source || pcAttackSave(attack)))
    return "Colpi Terribili richiede un colpo con arma.";
  if (rider.id===PLANAR || rider.id===PREY) {
    if (attack.spellAttack || attack.breath || attack.source || pcAttackSave(attack)) return "Serve un attacco con arma.";
    if (rider.id===PLANAR && (!planarBond(sourceItem.metadata?.[META_KEY],targetItem?.id,turn) ||
      turn && turn.actorId!==sourceItem.id)) return "Scegli il bersaglio del marchio in questo turno.";
  }
  if (rider.id===DREAD && monkMode) {
    if (!dreadMode(monkMode)) return "Scegli l’attacco aggiuntivo di Imboscata Terrificante.";
    return monkAttackPlan(sourceItem,turnState,attack,monkMode,false,targetItem?.id,targetItem).reason || "";
  }
  if (requires.activeFeatureId && !featureActive(sourceItem, requires.activeFeatureId, round))
    return `${getClassFeatureDefinition(requires.activeFeatureId)?.name || "Il privilegio"} non è attiva.`;
  if (rider.limit?.per === "own-turn" && turn && turn.actorId !== sourceItem.id) return "Solo nel proprio turno.";
  if (rider.limit && turn) {
    const spent = uses.some((use) => use.riderId === rider.id && (rider.limit.scope !== "target" || use.targetId === targetItem?.id));
    if (spent && rider.id===SNEAK && monkMode==="sudden") {
      const prior=uses.filter(u=>u.riderId===SNEAK);
      if (prior.length!==1 || !prior[0].targetId || !targetItem?.id || prior[0].targetId===targetItem.id)
        return "Colpo Improvviso richiede un bersaglio diverso per il secondo Attacco Furtivo.";
      return monkAttackPlan(sourceItem,turnState,attack,"sudden",false,targetItem.id,targetItem).reason || "";
    }
    if (spent) return rider.limit.scope === "target" ? "Già usato su questo bersaglio in questo turno." : "Già usato in questo turno.";
  }
  if ((requires.targetCondition || requires.targetBelowMax) && !targetItem) return "Scegli il bersaglio.";
  if (requires.targetCondition && !conditionInstancesOf(targetItem).some((instance) => (
    instance?.active !== false && instance?.condition === requires.targetCondition && instance?.sourceId === sourceItem.id
  ))) return `Il bersaglio non ha «${requires.targetCondition}» di ${sourceItem.name || "questo attaccante"}.`;
  if (requires.targetBelowMax) {
    const meta = targetItem.metadata?.[META_KEY] || {};
    // Temporary hit points are stored above hpMax: they never put a creature below its maximum.
    if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax) || Math.min(meta.hp, meta.hpMax) >= meta.hpMax)
      return "Il bersaglio è al massimo dei PF.";
  }
  return "";
}

// The riders of this attacker for this attack: availability, suggested dice and the damage types allowed.
// Recomputed from live state at commit, so a rider spent or invalidated meanwhile is refused.
export function pcAttackRiderOptions({ spellCast = null, favoredFoe = null, action, items = [], monkMode = "", distance = null, spellId = "", attackMode = "", monkAbility = "", sourceItem, targetItem = null, turnState = null } = {}) {
  const attack = pcAttackResolvedAction(action, spellId, attackMode);
  if (!attack || !sourceItem) return [];
  const options=riderOptionsFor(monkStrike(pcAttackWithSpellType(attack,spellCast?.damageType,sourceItem,spellCast,turnState),sourceItem.metadata?.[META_KEY]?.initiativeCard || {},monkAbility), { sourceItem, targetItem, turnState, monkMode, favoredFoe, spellCast });
  const sneak=options.find(o=>o.id===SNEAK && o.available);
  if (sneak) {
    const creatures=Array.isArray(items)?items.filter(isBossActionCreature):[];
    sneak.warning=[sneak.warning,sneakHint(attack,sourceItem,targetItem,creatures,distance,turnState)].filter(Boolean).join(" ");
  }
  return options;
}

function evocationOption(attack,sourceItem,spellCast,turnState,card) {
  const id=attack.cantrip?.spellId || attack.spell?.spellId;
  const boost=id && !attack.spell?.fromActiveSpell && empoweredEvocation(card,id,attackSpellAbility(attack,card));
  if (!boost) return {available:false,reason:"Solo per le Invocazioni da Mago."};
  const open=attack.spell && pcAttackOpenSpellCast({sourceItem,turnState,spellId:id});
  if (open && open.castId===spellCast?.castId && open.evocationUsed)
    return {available:false,reason:"Invocazione Potente già usata per questo lancio."};
  return {...(boost.bonus ? {fixedAmount:boost.bonus} : {}),...(boost.uncertain ? {warning:"Spunta se lanci come Mago."} : {})};
}

function affinityOption(attack,sourceItem,spellCast,turnState,card,weaponTypes) {
  const type=draconicElement(getEnabledClassFeatures(card).map(f=>f.id));
  const types=weaponTypes.filter(t=>type ? t===type : Object.hasOwn(ancestryTypes,t));
  const cha=abilityModifier(card.abilityModifiers,"cha");
  const open=attack.spell && pcAttackOpenSpellCast({sourceItem,turnState,spellId:attack.spell.spellId});
  const reason=!(attack.cantrip || attack.spell) || attack.spell?.fromActiveSpell || !types.length
    ? "Serve un incantesimo del tipo dell’antenato."
    : open && open.castId===spellCast?.castId && open.affinityUsed ? "Affinità già usata per questo lancio."
    : cha!==null && cha<=0 ? "Nessun bonus di Carisma." : "";
  return {available:!reason,reason,types,...(cha>0 ? {fixedAmount:cha} : {}),
    ...(!type && !reason ? {warning:"Solo per il tipo di danno dell’antenato."} : {})};
}
function fixedBonusError(id) {
  if (id===SONG_VICTORY) return "Verifica i danni di Canzone di Vittoria.";
  if (id===POWER_SURGE) return "Verifica i danni di Impulso di Potere.";
  if (id===EMPOWERED_EVOCATION) return "Verifica il modificatore di Intelligenza.";
  if (id===AFFINITY) return "Verifica il modificatore di Carisma.";
  return id==="barbaro-ira" ? "Verifica il bonus dell’Ira." : "Verifica il modificatore di Saggezza.";
}

const victoryLabel="Canzone di Vittoria";
function victoryOption(attack,meta,weaponTypes) {
  if (attack.range!=="melee" || attack.spellAttack || attack.spell || attack.cantrip || attack.mode ||
      pcAttackSave(attack) || !weaponTypes.length) return [];
  const bonus=bladesongBonus(meta);
  if (!bonus || !getEnabledClassFeatureIds(meta.initiativeCard).has(SONG_VICTORY)) return [];
  return [{id:SONG_VICTORY,label:victoryLabel,dice:"+"+bonus,types:weaponTypes.slice(0,1),fixedAmount:bonus,
    available:true,reason:"",auto:true,limit:null}];
}

const surgeDamageError="Impulso di Potere richiede danni dell’incantesimo.";
function surgeOption(attack,meta,turn) {
  const id=attack.cantrip?.spellId || attack.spell?.spellId;
  if (!id || pcAttackSave(attack)) return [];
  const offer=powerSurgeOffer(meta,turn?.turnKey);
  if (!offer) return [];
  const card=meta.initiativeCard,origin=wizardOrigin(card,id,attackSpellAbility(attack,card));
  if (!origin) return [];
  return [{id:POWER_SURGE,label:surgePool.name,dice:"+"+offer.damage,types:["force"],fixedAmount:offer.damage,
    available:true,reason:"",limit:{per:"turn",scope:"attacker"},
    ...(origin.uncertain ? {warning:"Spunta se lanci come Mago."} : {})}];
}

function bondOption(attack,sourceItem,spellCast,turnState) {
  if (!(attack?.spell || attack?.cantrip) || attack.spell?.fromActiveSpell ||
      !attack.components.some(c=>c.type==="fire")) return [];
  const parent=enhancedBondParent(sourceItem,META_KEY);
  if (!parent) return [];
  const open=attack.spell && pcAttackOpenSpellCast({sourceItem,turnState,spellId:attack.spell.spellId});
  if (open && open.castId===spellCast?.castId && open.bondAvailable!==parent.parentEffectId) return [];
  return [{id:ENHANCED_BOND,label:"Legame Migliorato",dice:"1d8",types:["fire"],available:true,reason:"",limit:null}];
}
function bondError(rider,outcome) {
  if (rider.id!==ENHANCED_BOND) return "";
  const count=outcome==="critical"?2:1,amount=Number(rider.amount);
  return Number.isInteger(amount) && amount>=count && amount<=8*count ? "" : "Legame Migliorato · indica "+count+"d8.";
}

function riderOptionsFor(attack, { spellCast = null, favoredFoe = null, sourceItem, targetItem = null, turnState = null, monkMode = "" }) {
  if (attack?.breath) return [];
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const card = sourceMeta.initiativeCard || {};
  const turn = attackTurn(turnState);
  const uses = currentRiderUses(sourceMeta, turn?.turnKey);
  const weaponTypes = [...new Set(attack.components.map((component) => component.type))];
  // The attacker's riders, and those a pill grants whatever its class features (Call the Hunt on a willing ally).
  const own = pcAttackRidersForCard(card).filter(r=>!r.grantedByCondition);
  const granted = PC_ATTACK_RIDERS.filter((rider) => rider.grantedByCondition && !own.includes(rider)
    && conditionInstancesOf(sourceItem).some((instance) => instance?.active !== false && instance?.condition === rider.grantedByCondition));
  const spellOptions = PC_ATTACK_SPELL_RIDERS.map((rider) => spellRiderOptionFor(rider, { attack, sourceItem, targetItem, turn, uses,
    turnState, weaponTypes })).filter(Boolean);
  return [...own, ...granted].map((rider) => {
    const slotLevels = pcAttackRiderSlotLevels(rider, card);
    const pactLevel=rider.slot?.choose && spellSlotMaximums(card.characterBuild).pact?.level;
    const reason = riderBlocker(rider, { attack, sourceItem, targetItem, turn, uses, round: turnState?.round ?? null, turnState, monkMode })
      || (rider.slot && !slotLevels.length ? "Livello da warlock mancante nel profilo." : "");
    // A smite's dice follow the slot level (and the undead/fiend bonus): one entry per level the GM may pick.
    const diceBySlot = (bonus) => Object.fromEntries(slotLevels.map((slotLevel) => [slotLevel, pcAttackRiderDice(rider, card, { slotLevel, bonus })]));
    return {
      id: rider.id, label: rider.label, dice: slotLevels.length ? pcAttackRiderDice(rider, card, { slotLevel: slotLevels[0] })
        : rider.id===SNEAK ? studiedDice(pcAttackRiderDice(rider,card),sourceItem,targetItem,turnState?.round) : pcAttackRiderDice(rider, card),
      types: rider.type === "weapon" ? weaponTypes : rider.type?.choice ? [...rider.type.choice] : [rider.type],
      limit: rider.limit ? { ...rider.limit } : null, available: !reason, reason,
      ...(slotLevels.length ? { slotLevels, diceBySlot: diceBySlot(false) } : {}),
      ...(pactLevel ? {pactLevel} : {}),
      ...(rider.bonus && slotLevels.length ? { bonus: { label: rider.bonus.label, diceBySlot: diceBySlot(true) } } : {}),
      ...(rider.onHit ? { onHit: { ...rider.onHit } } : {}),
      ...([PLANAR,PREY].includes(rider.id) && !reason ? {mandatory:true,
        ...(rider.id===PLANAR ? {warning:"Tutti i danni del colpo diventano forza."} : {types:weaponTypes.slice(0,1)})} : {}),
      ...(rider.id===DREAD && dreadMode(monkMode) && !reason ? {mandatory:true,types:weaponTypes.slice(0,1)} : {}),
      ...(rider.id===EMPOWERED_EVOCATION && !reason ? evocationOption(attack,sourceItem,spellCast,turnState,card) : {}),
      ...(rider.id===AFFINITY && !reason ? affinityOption(attack,sourceItem,spellCast,turnState,card,weaponTypes) : {}),
      ...(rider.potentCleric && !reason ? potentBonus(card,attack) : {}),
      ...(rider.id===DIVINE_FURY ? divineRider(card,!!turn && !reason) : {}),
      ...(rider.id==="barbaro-ira" ? {fixedAmount:Number(pcAttackRiderDice(rider,card)),
        ...(attack.weaponAbility==="str" ? {auto:true} : {warning:"Spunta solo se attacchi con Forza."})} : {}),
      ...(rider.id===SMITE ? {smiteBonus:smiteTarget(targetItem)} : {}),
      ...(thrownMeleeWeapon(rider,attack) ? {warning:"Spunta solo se hai lanciato un’arma da mischia."}
        : rider.auto ? { auto: true } : {}),
      ...(rider.limit && !turn ? { warning: "Fuori dal combattimento: il limite per turno non viene contato." } : {}),
    };
  }).concat(spellOptions,victoryOption(attack,sourceMeta,weaponTypes),surgeOption(attack,sourceMeta,turn),bondOption(attack,sourceItem,spellCast,turnState),pcAttackOutcomesFor(attack).includes("miss")
    ? foeOption(foeView(sourceItem,targetItem,turnState,favoredFoe),weaponTypes) : []);
}

// A spell's pill that adds damage to the hit (PC_ATTACK_SPELL_RIDERS): offered only while the pill is there, on the
// target and cast by this attacker, or on the attacker. Its dice and type are the pill's, resolved at the cast; a type
// that is only "danni" (Hunter's Mark) is the weapon's.
const SPELL_RIDER_TYPES = new Map(DAMAGE_TYPES.map((type) => [type.label, type.id]));
function spellRiderPill(rider, { sourceItem, targetItem }) {
  const holder = rider.pill === "target" ? targetItem : sourceItem;
  if (!holder?.id) return null;
  // The cast lives on the caster. Each member carries only its projected effect, even the caster.
  // Two overlapping copies of the same aura grant just one bonus.
  if (rider.auraEffectId) return conditionInstancesOf(holder).find((instance) =>
    instance?.active !== false && instance?.effectId === rider.auraEffectId && instance.parentEffectId
    && instance.mechanics?.damageBonus?.dice) || null;
  return linkedSpellPills(holder, rider.spellId).find((instance) => instance?.mechanics?.damageBonus?.dice
    && (rider.pill !== "target" || String(instance.sourceId || "") === sourceItem.id)) || null;
}
function spellRiderOptionFor(rider, { attack, sourceItem, targetItem, turn, uses, turnState, weaponTypes }) {
  const pill = spellRiderPill(rider, { sourceItem, targetItem });
  if (!pill) return null;
  const bonus = pill.mechanics.damageBonus;
  const typeWords = String(bonus.type || "").trim().toLocaleLowerCase("it").replace(/^danni\s*/u, "");
  const types = typeWords && SPELL_RIDER_TYPES.has(typeWords) ? [SPELL_RIDER_TYPES.get(typeWords)] : weaponTypes;
  const reason = riderBlocker(rider, { attack, sourceItem, targetItem, turn, uses, round: turnState?.round ?? null, turnState });
  const auto = rider.auto === "melee" ? attack.range === "melee" : rider.auto === true;
  return {
    id: rider.id, label: rider.label, dice: String(bonus.dice), types, limit: null, available: !reason, reason,
    ...(auto ? { auto: true } : {}),
    ...(rider.warning && attack.range !== "melee" ? { warning: rider.warning } : {}),
    ...(rider.consumes ? { consumes: { itemId: sourceItem.id, instanceId: pill.id, spellId: rider.spellId } } : {}),
  };
}

// The cantrip's on-hit (or failed-save) pills, built by the spell pipeline the spell panel uses: the spell
// instance on the target, its effect pills and their expiry, so the existing pill, expiry and reminder engine
// handles them. Only the operations that apply them are kept, and only when there is at least one pill (a cantrip
// without an effect leaves nothing on the target).
const CANTRIP_PILL_OPERATIONS = new Set(["spell:upsert", "condition:add", "condition:automate"]);
export function pcAttackCantripPillOperations({ attack, sourceItem, targetItem, attackInstanceId, appliedAt = null, spellId = "", slotLevel = 0 } = {}) {
  // spellId: a weapon cantrip woven into a weapon attack (Booming Blade), or a leveled spell (Guiding Bolt, with its
  // slot level); otherwise the cantrip of the attack.
  const spell = getSpellDefinition(spellId || attack?.cantrip?.spellId || "");
  if (!spell || !sourceItem?.id || !targetItem?.id) return [];
  const castContext = { slotLevel, phase: "cast", choice: "", applyAutomatedConditions: true };
  const effects = getSpellEffects(spell, "", castContext);
  if (!effects.length) return [];
  // Always the spell on the target (the large pill, in the spell's colour) with its effects as linked mini pills
  // (parentEffectId), as the spell panel lays out a cast: also for Chill Touch and Ray of Frost, whose attack
  // resolution path would otherwise leave a lone effect pill without its spell.
  const name = spell.displayName || spell.name;
  const expiry = spell.expiry ? { ...spell.expiry } : { mode: "rounds", remaining: 1 };
  const theme = spellEffectThemeFor(spell);
  const summaryParts = getSpellSummaryParts(spell, "", castContext);
  const operations = catalogSpellApplicationOperations({
    targetIds: [targetItem.id], casterId: sourceItem.id, enteredName: name, name, storedName: spell.name, turns: 1,
    concentration: false, instanceId: `${attackInstanceId}:spell`, spellId: spell.id, spellExpiry: spell.expiry ? { ...spell.expiry } : null,
    appliedAt, castContext, ...(summaryParts.length ? { summaryParts } : {}), proposedEffects: effects,
    conditionOptions: { sourceId: sourceItem.id, sourceName: sourceItem.name || "", appliedAt, expiry, ...(theme ? { theme } : {}) },
    casterName: sourceItem.name || "", onSpellEnd: spell.onSpellEnd, persistSpell: true,
  });
  return operations.filter((operation) => CANTRIP_PILL_OPERATIONS.has(operation?.type));
}

// The pill labels a cantrip applies on a hit or a failed save (shown in the console before the commit).
export function pcAttackCantripPillLabels(spellId) {
  return (getSpellDefinition(spellId)?.effects || []).map((effect) => effect.label).filter(Boolean);
}

// Activations on a hit (phase 3A). The class feature's own rules decide what the card's activation decides (its
// resource, its parent feature, a pill already on the target): the attack plans them with the same pure functions.
function activationResources(activation, card, state) {
  const costs = pcAttackActivationCosts(activation);
  if (!costs.length) return [];
  return classFeatureResourceEntries(state, [{ resourceCosts: costs }], CLASS_FEATURE_RESOURCE_POOL_BY_ID, card.characterBuild, card.abilityModifiers)
    .map((entry) => ({ poolId: entry.pool.id, name: entry.pool.name, current: entry.current, maximum: entry.maximum, unlimited: entry.unlimited,
      amount: Number(costs.find((cost) => cost.poolId === entry.pool.id)?.amount) || 1 }));
}

function planActivationPill({ feature, masterDie, card, state, sourceItem, targetId, turn, turnState, instanceId }) {
  const alternate=masterDie ? [] : rendCost(feature?.id,state);
  return planClassFeatureActivation({
    state, feature:alternate?{...feature,resourceCosts:alternate}:feature, poolsById: CLASS_FEATURE_RESOURCE_POOL_BY_ID, characterBuild: card.characterBuild, abilityModifiers: card.abilityModifiers,
    sourceId: sourceItem.id, targetIds: [targetId], currentRound: turn?.round ?? turnState?.round ?? 1, currentTurnKey: turn?.turnKey || "",
    instanceId, enabledFeatureIds: getEnabledClassFeatures(card).map((entry) => entry.id),
  });
}

function activationPlanReason(plan) {
  if (plan?.reason === "parent-feature-required") return `${getClassFeatureDefinition(plan.parentFeatureId)?.name || "La capacità di base"} non è attiva.`;
  if (plan?.reason === "feature-already-active") return "Già attiva su questo bersaglio.";
  if (plan?.reason === "resource-empty") return `${getClassFeatureResourcePool(plan.poolId)?.name || "Risorsa"}: nessun uso rimasto.`;
  return "Attivazione non disponibile.";
}

function activationBlocker(activation, { attack, sourceItem, targetItem, turn, uses, turnState, riderIds, damageTypes, resources, card, state, effect, outcome }) {
  const requires = activation.requires || {};
  const limit = pcAttackActivationLimit(activation);
  if (pcAttackSave(attack) || attack.spell?.delivery === "auto") return "Solo con un tiro per colpire.";
  if (outcome && !activation.preRoll && !ATTACK_HITS.has(outcome)) return "Solo se l'attacco colpisce.";
  // Savage Attacks: only a critical hit.
  if (activation.id===REND && !isBlade(attack.id)) return "Serve un colpo con Lama Psichica.";
  if (activation.id===PROTECTORS && featureActive(sourceItem,PROTECTORS,turnState?.round ?? null)) return "Protettori già attivi.";
  if (requires.critical && outcome !== "critical") return "Solo con un colpo critico.";
  if (activation.spellIds) {
    if (!activation.spellIds.includes(attack.cantrip?.spellId)) return "Solo con la Deflagrazione occulta.";
  } else if ((attack.id === BOLT || attack.cantrip || attack.spell) && !activation.anyAttack) return "Solo per gli attacchi con arma.";
  if (requires.range && attack.range !== requires.range) return requires.range === "melee" ? "Solo per gli attacchi in mischia." : "Solo per gli attacchi a distanza.";
  if ((requires.ownTurn || limit?.per === "own-turn") && turn && turn.actorId !== sourceItem.id) return "Solo nel proprio turno.";
  if (requires.reaction && turn && turn.actorId === sourceItem.id) return "Solo come reazione, fuori dal proprio turno.";
  if (requires.firstRound && !turn) return "Solo in combattimento.";
  if (requires.firstRound && turn && turn.round !== 1) return "Solo nel primo round del combattimento.";
  if (activation.id===WHISPER_BLADES) {
    const reason=whisperBladeBlock(sourceItem,turnState,attack);
    if (reason) return reason;
  }
  if (activation.id===SCOUT_AMBUSH && sourceItem.metadata?.[META_KEY]?.pcAttackState?.scoutFirstHit)
    return "Il primo colpo di questo combattimento è già stato registrato.";
  if (requires.activeFeatureId && !featureActive(sourceItem, requires.activeFeatureId, turnState?.round ?? null))
    return `${getClassFeatureDefinition(requires.activeFeatureId)?.name || "Il privilegio"} non è attiva.`;
  if (activation.id===INSPIRING) {
    const reason=monkBonusPlan(sourceItem,turnState,INSPIRING)?.reason;
    if (reason) return reason;
  }
  if (requires.riderId && !riderIds.includes(requires.riderId)) return `Solo insieme a ${getPcAttackRider(requires.riderId)?.label || "il suo extra"}.`;
  if (requires.damageType && !damageTypes.includes(requires.damageType)) return `Solo con danni da ${damageTypeLabel(requires.damageType)}.`;
  if (limit && turn && uses.some((use) => use.riderId === pcAttackActivationLimitKey(activation)))
    return activation.groupLimit ? `Già usato in questo turno (${activation.groupLabel}).` : "Già usato in questo turno.";
  const empty = resources.find((entry) => !entry.unlimited && entry.current !== null && entry.current < entry.amount);
  if ([SLASH,WAILS].includes(activation.id) && hasEffectiveCondition(conditionInstancesOf(sourceItem),"Accecato"))
    return "Devi vedere la seconda creatura.";
  if (empty && !(activation.id===WAILS && carryingTrinket(sourceItem.metadata?.[META_KEY]))) return `${empty.name}: nessun uso rimasto.`;
  // A pill follows the card's activation rules: its parent feature, no second copy on the same creature.
  if (effect?.kind === "pill" && (effect.self || targetItem)) {
    const plan = planActivationPill({ feature: getClassFeatureDefinition(activation.id), masterDie:activation.masterDie, card,
      state:activation.id===MARK ? renewMark(state,targetItem).state : activation.id===BRAMBLES ? replaceBrambles(state).state : state, sourceItem,
      targetId: effect.self ? sourceItem.id : targetItem.id, turn, turnState, instanceId: "pc-attack:preview" });
    if (!plan.ok) return activationPlanReason(plan);
  }
  return "";
}

// The activations of this attacker for this attack: availability, dice, save and effect. riders and extras are the
// ones chosen in the console (Wrath of the Order follows Divine Strike; Thunderbolt Strike needs lightning damage).
export function pcAttackActivationOptions({ action, masterDice = [], monkMode = "", spellId = "", attackMode = "", sourceItem, targetItem = null, turnState = null, riders = [], extras = [], outcome = "" } = {}) {
  const attack = pcAttackResolvedAction(action, spellId, attackMode);
  if (!attack || !sourceItem) return [];
  return activationOptionsFor(attack, { masterDice, sourceItem, targetItem, turnState, outcome, monkMode,
    riderIds: riders.map((rider) => rider?.id).filter(Boolean),
    damageTypes: [...riders, ...extras].map((entry) => entry?.type).filter(Boolean) });
}

// One damage die of the attack's weapon ("2d6+3" → "1d6"): Savage Attacks. null without a formula on the action.
function weaponDieOf(attack) {
  const match = /\d+d(\d+)/u.exec(String(attack?.components?.[0]?.formula || ""));
  return match ? `1d${match[1]}` : null;
}

function activationOptionsFor(attack, { masterDice = [], monkMode = "", sourceItem, targetItem = null, turnState = null, riderIds = [], damageTypes = [], outcome = "" }) {
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const card = sourceMeta.initiativeCard || {};
  const turn = attackTurn(turnState);
  const uses = currentRiderUses(sourceMeta, turn?.turnKey);
  const state = sourceMeta[CLASS_FEATURE_STATE_FIELD];
  const weaponTypes = [...new Set(attack.components.map((component) => component.type))];
  return pcAttackActivationsForCard(card).filter(base=>base.id!==MORTAL_BULWARK ||
    (ATTACK_HITS.has(outcome) && targetItem && pcAttackOutcomesFor(attack).includes("miss") &&
      featureActive(sourceItem,MORTAL_BULWARK,turnState?.round ?? null) &&
      !conditionInstancesOf(targetItem).some(c=>c.active!==false && c.effectId===MORTAL_BULWARK+"-immune")))
    .filter(base=>!base.biteId ||
    attack.id===speciesNaturalWeaponActionId(getClassFeatureDefinition(base.biteId))).map((base) => {
    const flourish=base.group==="virtuosismo";
    const master=flourish && card.characterBuild?.some(c=>c.classId==="bardo" && c.level>=14) && getEnabledClassFeatureIds(card).has(MASTER);
    const masterDie=master && masterDice.includes(base.id);
    const cost=rendCost(base.id,state);
    const activation = masterDie ? {...base,masterDie:true,dice:{fixed:"1d6"},cost:[]} : cost ? {...base,cost} : base.id===STRIKE && getEnabledClassFeatureIds(card).has(ADEPT) ? withThrust(base)
      : base.id===HARM ? mercyActivation(base,card,monkMode) : base;
    const effect = pcAttackActivationEffect(activation);
    const resources = activationResources(activation, card, state);
    const jawsBlock=activation.biteId && (monkMode?"Scegli Attacco isolato per usare il morso come azione bonus."
      :monkBonusPlan(sourceItem,turnState,activation.id)?.reason);
    const bladeBlock=flourish && (
      !turn || turn.actorId!==sourceItem.id || !bladeActionMode(monkMode) || attack.spellAttack || attack.breath ||
      attack.source || attack.monkWeapon==="unarmed" || attack.id===ARMS || !getEnabledClassFeatureIds(card).has(FLOURISH)
        ? "Serve un colpo con arma dell’azione Attacco nel proprio turno."
        : masterDice.includes(base.id) && !master ? "Virtuosismo del Maestro non disponibile." : "");
    const reason = bladeBlock || jawsBlock || (activation.id===INFECTION && (!naturalAttack(attack.id) || beastAttack(sourceItem,turnState?.round)?.id!==attack.id)
      ? "Serve un colpo con l’arma della Forma della Bestia."
      : activation.id===STRIKE && (attack.id===ARMS || attack.monkWeapon==="unarmed")
      ? "Il Colpo Psionico richiede un’arma."
      : activation.id===BODY && (attack.id!==ARMS || !turn || !astralState(sourceItem,turnState?.round).body)
      ? "Servono Corpo e Braccia astrali nel tuo turno."
      : activation.id===HARM && attack.monkWeapon!=="unarmed" ? "Serve un colpo senz’armi."
      : activation.id === BLADE_STRIKE && (!kenseiWeapon(attack,card) || !turn || turn.actorId!==sourceItem.id)
      ? "Colpo Abile richiede un’arma da kensei nel tuo turno."
      : activation.id === FANGS && (["weapon","dedicated"].includes(attack.monkWeapon) || attack.kenseiWeapon || attack.range !== "melee")
      ? "Serve un colpo senz’armi."
      : activation.id === OPEN_HAND && (monkMode || attack.monkWeapon) && monkMode !== "flurry"
      ? "Solo sui colpi della Raffica."
      : activation.id === PALM && (attack.kenseiWeapon || ["weapon","dedicated"].includes(attack.monkWeapon)) ? "Serve un colpo senz’armi."
      : (activation.id===WOLF_TRIP && (wolfSizeBlocker(targetItem) || monkBonusPlan(sourceItem,turnState,WOLF_TRIP)?.reason ||
        (attack.spellAttack && "Serve un attacco con arma in mischia."))) ||
        maneuverBlocker(activation,sourceItem,turnState,monkMode) || activationBlocker(activation, { attack, sourceItem, targetItem, turn, uses, turnState, riderIds,
      damageTypes: [...weaponTypes, ...damageTypes], resources, card, state, effect, outcome }));
    // The die is rolled once: it damages the target (damage) and/or a second creature (secondary). Inspiring Smite's dice
    // are a total of temporary hit points, never damage. An activation chosen before the roll deals its damage only if the
    // attack hits (Great Weapon Master's +10): on a miss it keeps only its bonus to the roll.
    const deals = pcAttackActivationDealsDamage(activation, card) && !activation.tempHp && !(activation.preRoll && outcome === "miss");
    const damage = deals && (!activation.secondary || activation.secondary.targetDamage);
    const dc = activation.id===MORTAL_BULWARK ? paladinSpellDC(card) : pcAttackActivationSaveDC(activation, card);
    const limit = pcAttackActivationLimit(activation);
    const rollBonus = pcAttackActivationRollBonus(activation, card);
    return {
      id: activation.id, label: pcAttackActivationLabel(activation),
      ...(base.id===MOBILE_BLADE ? {canFollow:!!turn && !planReactionSpend({casterId:sourceItem.id,
        conditions:sourceMeta.conditions,initiativeState:turnState}).alreadyUsed} : {}),
      ...(master ? {master:true,masterDie,paidDice:pcAttackActivationDice(base,card),
        canPay:activationResources(base,card,state).every(r=>r.unlimited || r.current===null || r.current>=r.amount)} : {}),
      ...(activation.id===WAILS ? {companion:getEnabledClassFeatureIds(card).has(COMPANION),
        trinkets:carryingTrinket(sourceMeta)?soulTrinkets(sourceMeta).filter(t=>t.carried===true):[]} : {}),
      ...([PROTECTORS,SCOUT_AMBUSH].includes(activation.id) && turn && !reason && ATTACK_HITS.has(outcome) ? {automatic:true} : {}),
      ...(activation.group ? { group: activation.group, groupLabel: activation.groupLabel } : {}),
      damage, dice: deals || activation.tempHp ? (activation.dice?.weaponDie ? weaponDieOf(attack) : pcAttackActivationDice(activation, card)) : null,
      ...(activation.noCriticalDouble ? { noCriticalDouble: true } : {}),
      ...(activation.tempHp ? { tempHp: true } : {}),
      ...(activation.choices ? { choices: activation.choices.map((choice) => {
        const choiceDc = pcAttackActivationSaveDC(activation, card, choice.save);
        return { id: choice.id, label: choice.label, effect: pcAttackActivationEffect(activation, choice.effect),
          save: choice.save ? { ability: choice.save, label: PC_ATTACK_SAVE_LABELS[choice.save], ...(choiceDc ? { dc: choiceDc } : {}) } : null };
      }) } : {}),
      ...(activation.hint ? { hint: activation.hint } : {}),
      ...(activation.bonus==="grab" ? {hint:"Azione bonus · aggiungi "+(activation.id.startsWith("talento-")?"1d6":
        pcAttackActivationDice(activation,card,{pool:"guerriero-dadi-superiorita"}))+" ad Atletica e indica l’esito."} : {}),
      ...(activation.burst ? { burst: { radiusFeet: activation.burst.radiusFeet } } : {}),
      ...(activation.ally ? { ally: true } : {}),
      ...(activation.damageOnFailedSave ? { damageOnFailedSave: true } : {}),
      types: !deals ? [] : activation.type === "weapon" ? weaponTypes : [activation.type],
      ...(deals && activation.secondary ? { secondary: { targetDamage: !!activation.secondary.targetDamage, note: activation.secondary.note } } : {}),
      ...(activation.preRoll ? { preRoll: true, ...(rollBonus ? { rollBonus } : {}) } : {}),
      save: activation.save ? { ability: activation.save, label: PC_ATTACK_SAVE_LABELS[activation.save], ...(dc ? { dc } : {}) } : null,
      effect, ...(activation.size ? { size: activation.size } : {}), ...(activation.note ? { note: activation.note } : {}),
      resources, limit: limit ? { ...limit } : null, available: !reason, reason,
      ...(limit && !turn ? { warning: "Fuori dal combattimento: il limite per turno non viene contato." } : {}),
      // Charger (lot F8-1): said, not blocked, when the console has no Dash of this turn.
      ...(activation.dashWarning && turn && !consoleDashCount(sourceItem, resolveSpeedCheckTurn(turnState).turnKey)
        ? { warning: "Nessuno Scatto dalla console in questo turno: serve lo Scatto con l'azione." } : {}),
    };
  });
}

// Polearm Master's record (featCatalog.js), whose other end is an attack of the card (speciesNaturalWeaponCore.js).
const POLEARM_MASTER_FEATURE_ID = "talento-maestro-delle-armi-su-asta";

// What the GM may do next because of this attack (shown after the commit, never applied by it).
// Inspiring Smite (Oath of Glory) follows a Divine Smite: a Channel Divinity the GM activates separately.
// Lot F1 of docs/STUDIO_TALENTI.md, the feats' bonus attacks: Great Weapon Master after a critical or a creature dropped to
// 0 HP with a melee weapon; Crossbow Expert after an attack with a weapon (one-handed: the table knows). Lot F6-3: Polearm
// Master's other end after a melee attack.
export function pcAttackFollowUps(card = {}, riders = [], activationIds = [], { attack = null, outcome = "", targetDown = false, canInspire = true } = {}) {
  const notes = riders.filter((rider) => rider.slotLevel)
    .map((rider) => `${rider.option?.label || rider.id}: slot${rider.pact?" del Patto":""} di ${rider.slotLevel}° livello speso.`);
  const enabled = getEnabledClassFeatureIds(card);
  if (canInspire && riders.some(rider=>rider.id===SMITE) && !activationIds.includes(INSPIRING) && enabled.has(INSPIRING))
    notes.push("Punizione Ispiratrice: puoi usare Incanalare Divinità come azione bonus (capacità di classe del paladino).");
  const weapon = !!attack && !attack.cantrip && !attack.spell && !attack.mode;
  if (weapon && attack.range === "melee" && (outcome === "critical" || targetDown) && enabled.has("talento-maestro-d-armi-possenti"))
    notes.push("Maestro d'Armi Possenti: nel tuo turno puoi fare un attacco in mischia con un'arma come azione bonus.");
  if (weapon && enabled.has("talento-esperto-di-balestre"))
    notes.push("Esperto di Balestre: se hai attaccato con un'arma a una mano, puoi attaccare con la balestra a mano come azione bonus.");
  // Polearm Master (lot F6-3 of docs/STUDIO_TALENTI.md): the other end, an attack of the card, after a melee attack that
  // is not that one.
  if (weapon && attack.range === "melee" && enabled.has(POLEARM_MASTER_FEATURE_ID)
      && attack.id !== speciesNaturalWeaponActionId({ id: POLEARM_MASTER_FEATURE_ID }))
    notes.push("Maestro delle Armi su Asta: nel tuo turno, dopo l'azione di Attacco con falcione, alabarda, bastone ferrato o lancia, l'altra estremità come azione bonus (1d4 contundenti).");
  // Lot F8-1 (decision P6): reminders of a bonus action, never counted.
  if (weapon && enabled.has("talento-maestro-degli-scudi"))
    notes.push("Maestro degli Scudi: con l'azione di Attacco, puoi spingere con lo scudo una creatura entro 1,5 m come azione bonus.");
  if (attack && ATTACK_HITS.has(outcome) && enabled.has("talento-lottatore-da-taverna")
      && (PC_ATTACK_UNARMED.test(attack.label || "") || PC_ATTACK_IMPROVISED.test(attack.label || "")))
    notes.push("Lottatore da Taverna: nel tuo turno puoi tentare di afferrare il bersaglio come azione bonus.");
  return notes;
}

// The arrows that replace the attack roll for this attack (Seeking, Piercing): availability (enabled, a use of Arcane
// Shot left, one per turn), the arrow's extra die and the save DC. Offered for a ranged weapon attack only.
export function pcAttackModeOptions({ action, sourceItem, turnState = null } = {}) {
  const attack = pcAttackAction(action);
  if (!attack || ["cantrip", "spell", "breath"].includes(attack.source?.kind) || !sourceItem) return [];
  const card = sourceItem.metadata?.[META_KEY]?.initiativeCard || {};
  return pcAttackModesForCard(card).filter((mode) => !mode.requires?.range || mode.requires.range === attack.range)
    .map((mode) => modeOptionFor(mode, { sourceItem, turnState }));
}

function modeOptionFor(mode, { sourceItem, turnState = null }) {
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const card = sourceMeta.initiativeCard || {};
  const turn = attackTurn(turnState);
  const uses = currentRiderUses(sourceMeta, turn?.turnKey);
  const resources = activationResources(mode, card, sourceMeta[CLASS_FEATURE_STATE_FIELD]);
  const limit = pcAttackActivationLimit(mode);
  const empty = resources.find((entry) => !entry.unlimited && entry.current !== null && entry.current < entry.amount);
  const reason = limit && turn && uses.some((use) => use.riderId === pcAttackActivationLimitKey(mode))
    ? `Già usato in questo turno (${mode.groupLabel}).` : empty ? `${empty.name}: nessun uso rimasto.` : "";
  const dc = pcAttackActivationSaveDC(mode, card);
  return { id: mode.id, kind: mode.mode, label: pcAttackActivationLabel(mode), damage: true, types: [mode.type],
    dice: pcAttackActivationDice(mode, card), save: { ability: mode.save, label: PC_ATTACK_SAVE_LABELS[mode.save], ...(dc ? { dc } : {}) },
    resources, limit: limit ? { ...limit } : null, available: !reason, reason,
    ...(limit && !turn ? { warning: "Fuori dal combattimento: il limite per turno non viene contato." } : {}) };
}

// The mode's resource and its per-turn use, planned on the attacker's class feature state.
function planModeSpend({ attack, sourceItem, turnState, turn, state }) {
  const mode = getPcAttackActivation(attack.mode.id);
  const option = modeOptionFor(mode, { sourceItem, turnState });
  if (!pcAttackModesForCard(sourceItem.metadata?.[META_KEY]?.initiativeCard || {}).includes(mode))
    throw new Error(`${option.label}: capacità non abilitata.`);
  if (!option.available) throw new Error(`${option.label}: ${option.reason} Riapri l'attacco.`);
  const card = sourceItem.metadata?.[META_KEY]?.initiativeCard || {};
  let next = state;
  for (const cost of pcAttackActivationCosts(mode)) {
    const pool = getClassFeatureResourcePool(cost.poolId);
    const entry = activationResources({ cost: [cost] }, card, next)[0];
    if (!pool || !entry) throw new Error(`${option.label}: risorsa sconosciuta.`);
    next = planClassFeatureResourceAdjustment(next, pool, card.characterBuild, { delta: -entry.amount }, card.abilityModifiers).state;
  }
  const spent = activationResources(mode, card, state).map((entry) => {
    const after = activationResources(mode, card, next).find((row) => row.poolId === entry.poolId);
    return { poolId: entry.poolId, name: entry.name, amount: entry.amount, ...(entry.current !== null ? { before: entry.current } : {}),
      ...(after?.current !== null && after?.current !== undefined ? { after: after.current } : {}) };
  });
  return { option, state: next, spent, uses: option.limit && turn ? [{ riderId: pcAttackActivationLimitKey(mode), turnKey: turn.turnKey }] : [] };
}

// The breath's own use (its trait's pool), read on the attacker's class feature state.
function breathOptionFor(attack, card, state) {
  const feature = getEnabledClassFeatures(card).find((entry) => entry.id === attack.breath.featureId) || null;
  const ki = feature?.id === BURST ? feature.breath.variants[attack.breath.variant]?.ki : null;
  const cost = ki ? {...feature,resourceCosts:[{poolId:"monaco-punti-ki",amount:ki}]} : feature;
  const resources = feature
    ? classFeatureResourceEntries(state, [cost], CLASS_FEATURE_RESOURCE_POOL_BY_ID, card.characterBuild, card.abilityModifiers)
      .map((entry) => ({ poolId: entry.pool.id, name: entry.pool.name, current: entry.current, unlimited: entry.unlimited, amount: ki || 1 }))
    : [];
  const empty = resources.find((entry) => !entry.unlimited && entry.current !== null && entry.current < entry.amount);
  const reason = !feature ? "tratto non disponibile per questo personaggio." : empty ? "nessun uso rimasto." : "";
  return { feature, resources, available: !reason, reason };
}

function planBreathSpend({ attack, card, state }) {
  const option = breathOptionFor(attack, card, state);
  if (!option.available) throw new Error(`${attack.breath.name}: ${option.reason} Riapri l'attacco.`);
  let next = state;
  for (const entry of option.resources) {
    next = planClassFeatureResourceAdjustment(next, getClassFeatureResourcePool(entry.poolId), card.characterBuild, { delta: -entry.amount }, card.abilityModifiers).state;
  }
  const after = breathOptionFor(attack, card, next).resources;
  const spent = option.resources.map((entry) => {
    const left = after.find((row) => row.poolId === entry.poolId)?.current;
    return { poolId: entry.poolId, name: entry.name, amount: entry.amount, ...(entry.current !== null ? { before: entry.current } : {}),
      ...(left !== null && left !== undefined ? { after: left } : {}) };
  });
  return { state: next, spent };
}

// A monster attack's counters (attacchi dei mostri, lotto 3): its uses a day and its recharge, in the actor's
// classFeatureState.resources like the spells' own uses (History, Undo, reset with the rests). The uses block the attack
// when none is left; the recharge never does.
export function pcAttackMonsterResources(action, sourceItem = null) {
  const resources = normalizeClassFeatureState(sourceItem?.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD]).resources;
  return { uses: quickActionUsesLeft(action, resources), recharge: quickActionRechargeState(action, resources) };
}

// The GM may register another PC attack at zero. Keep counting uses until zero;
// spell slots, riders, monster actions and their own resource checks are independent.
function advisoryAttackUses(sourceItem) {
  return sourceItem?.metadata?.[META_KEY]?.attitude === "pc";
}

function monsterUsesBlocker(action, sourceItem) {
  if (sourceItem?.metadata?.[META_KEY]?.sheetPending) return "Statblock in attesa di aggiornamento. Controlla la scheda.";
  if (advisoryAttackUses(sourceItem)) return "";
  const { uses } = pcAttackMonsterResources(action, sourceItem);
  return uses && !uses.current ? `${uses.pool.name.replace(/^Usi: /, "")}: nessun uso rimasto (0/${uses.maximum}).` : "";
}

// Spent with the attack, whatever its outcome: a use a day, and the recharge while it is ready. Used again while spent,
// the recharge came back at the table (the GM rolled the d6): nothing to spend, the log says so.
function planMonsterActionSpend({ action, card, state, sourceItem }) {
  const uses = quickActionUsesLeft(action, state.resources);
  const recharge = quickActionRechargeState(action, state.resources);
  if (!uses && !recharge) return { state, changed: false, spent: [] };
  if (uses && !uses.current && !advisoryAttackUses(sourceItem)) throw new Error(`${uses.pool.name.replace(/^Usi: /, "")}: nessun uso rimasto. Riapri l'attacco.`);
  let next = state;
  const spent = [];
  const spend = (pool) => { next = planClassFeatureResourceAdjustment(next, pool, card.characterBuild, { delta: -1 }, card.abilityModifiers).state; };
  if (uses?.current) {
    spend(uses.pool);
    spent.push({ poolId: uses.pool.id, name: uses.pool.name, amount: 1, before: uses.current, after: uses.current - 1 });
  }
  if (recharge?.ready) {
    spend(recharge.pool);
    spent.push({ poolId: recharge.pool.id, name: recharge.pool.name, amount: 1, before: 1, after: 0 });
  } else if (recharge) spent.push({ poolId: recharge.pool.id, name: recharge.pool.name, recharged: true });
  return { state: next, changed: JSON.stringify(next) !== JSON.stringify(state), spent };
}

// What the console shows of a breath: its dice at this level, its DC and the shape of its area.
export function pcAttackBreathInfo(attack, card = {}) {
  if (!attack?.breath) return null;
  const feature = getClassFeatureDefinition(attack.breath.featureId);
  return { name: attack.breath.name, dice: feature?.breath?.variants?.[attack.breath.variant]?.dice || pcAttackBreathDice(feature?.breath, card), damageType: attack.breath.damageType,
    shape: attack.area?.shape || "", dc: pcAttackSaveDC(attack, card), save: pcAttackSave(attack) };
}

// A distance of a monster's stat block in metres, as the table reads it: 1,5 m every 5 feet ("3 m", "4,5 m").
export function pcAttackFeetLabel(feet) {
  const meters = Math.round(Number(feet) * 3) / 10;
  return Number.isFinite(meters) ? `${String(meters).replace(".", ",")} m` : "";
}

// What a monster's attack prints beside its name (attacchi dei mostri, lotto 2): the attack bonus, reach and range, the
// recharge and the uses a day (resources: the actor's classFeatureState.resources, for the uses left and a recharge
// already used). Shown, never checked: the GM rolls at the table. [] for any other attack.
export function pcAttackMonsterTags(attack, resources = {}) {
  if (!attack || attack.source) return [];
  const range = attack.rangeFeet;
  const uses = quickActionUsesLeft(attack, resources);
  const recharge = quickActionRechargeState(attack, resources);
  return [
    ...(Number.isInteger(attack.attackBonus) ? [`${attack.attackBonus >= 0 ? "+" : "−"}${Math.abs(attack.attackBonus)} al tiro`] : []),
    ...(attack.reachFeet ? [`portata ${pcAttackFeetLabel(attack.reachFeet)}`] : []),
    ...(range?.normal ? [`gittata ${range.long ? `${pcAttackFeetLabel(range.normal).replace(" m", "")}/${pcAttackFeetLabel(range.long)}` : pcAttackFeetLabel(range.normal)}`] : []),
    ...(attack.recharge ? [`${attack.recharge === 6 ? "Ricarica 6" : `Ricarica ${attack.recharge}–6`}${recharge && !recharge.ready ? " · usata" : ""}`] : []),
    ...(uses ? [`${uses.current}/${uses.maximum} al giorno`] : []),
  ];
}

// A spell's attack roll: the caster's bonus from its card, what the GM rolls for a monster (its own attacks print theirs, above).
// Nothing for a save or a spell without a roll.
export function pcAttackSpellBonusTags(attack, card = {}) {
  if ((!attack?.cantrip && !attack?.spell) || pcAttackSave(attack) || attack.spell?.delivery === "auto") return [];
  // A feat's spell (Magic Initiate's Fire Bolt): the feat's bonus, not the card's (decision S3).
  const bonus = pcAttackFeatSpellAttackBonus(attack, card) ?? card?.spellAttackBonus;
  return Number.isInteger(bonus) ? [`${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)} al tiro`] : [];
}

const MONSTER_AREA_TEXT = Object.freeze({
  cone: (area) => `Cono di ${pcAttackFeetLabel(area.sizeFeet)}`,
  line: (area) => `Linea di ${pcAttackFeetLabel(area.sizeFeet)}${area.widthFeet ? ` larga ${pcAttackFeetLabel(area.widthFeet)}` : ""}`,
  sphere: (area) => `Sfera di ${pcAttackFeetLabel(area.sizeFeet)} di raggio`,
  cube: (area) => `Cubo di ${pcAttackFeetLabel(area.sizeFeet)} di lato`,
  cylinder: (area) => `Cilindro di ${pcAttackFeetLabel(area.sizeFeet)} di raggio`,
});

// The words of a monster's save action, for the line under the picker: where its creatures are, its save and DC, what a
// success and a failure do. How to draw it is the tooltip of Disegna. "" for any other attack.
export function pcAttackMonsterAreaNote(attack, card = {}) {
  if (!attack?.monster || !attack.area) return "";
  const area = attack.area;
  const where = area.shape === "target"
    ? (area.maxTargets > 1 ? `Fino a ${area.maxTargets} bersagli` : "Un bersaglio")
    : area.proposeFeet
      ? `Entro ${pcAttackFeetLabel(area.proposeFeet)} dal mostro${area.chosen ? ", a sua scelta" : ", alleati compresi"}`
      : MONSTER_AREA_TEXT[area.shape]?.(area) || "Area";
  const onFail = attack.monster.onFail;
  const effects = [
    ...(attack.components.length ? [attack.monster.half ? "metà se superato" : "niente se superato"] : []),
    ...(onFail ? [`chi fallisce ${onFail.effect ? "prende" : "è"} ${pcAttackMonsterFailureText(onFail)}`] : []),
    ...(attack.immuneHours ? [`chi supera è immune per ${attack.immuneHours} ore`] : []),
  ];
  return [where, pcAttackSaveLabel(attack, card), ...effects].filter(Boolean).join(" · ");
}

// Creatures near a token (3C): the circle of the area tool around the token's space, of radius radiusFeet. The caster's
// emanation (area cantrips) or the target's (Bursting Arrow); the centre itself never counts.
export function pcAttackNearbyIds({ centerId, rows = [], dpi, feetPerCell, radiusFeet } = {}) {
  const center = rows.find((row) => row?.id === centerId);
  const cell = Number(dpi);
  const squares = Math.round(Number(radiusFeet) / Number(feetPerCell));
  if (!center?.bounds || !(radiusFeet > 0) || !(cell > 0) || !(squares > 0)) return [];
  const { min, max } = center.bounds;
  const area = buildFootprintEmanationArea(
    { x: (Number(min.x) + Number(max.x)) / 2, y: (Number(min.y) + Number(max.y)) / 2 },
    gridFootprintCells(center.bounds, cell),
    squares,
    cell,
    { x: Number(min.x), y: Number(min.y) },
  );
  return rows.filter((row) => row?.id && row.id !== centerId && row.bounds)
    .filter((row) => areaHitsBounds(area, row.bounds))
    .map((row) => row.id);
}

// Weapon components first, then the chosen riders and activations, then the components added on the fly.
function attackComponents(attack, riders = [], extras = [], woven = null, activations = []) {
  return [
    ...attack.components.map((component) => ({ ...component, source: { kind: "weapon" } })),
    // A weapon cantrip's extra dice on the hit (from 5th level): a component of its own type.
    ...(woven ? [{ id: `w:${woven.spellId}`, type: woven.type, source: { kind: "cantrip", spellId: woven.spellId, name: woven.name } }] : []),
    // A spell's pill (Hunter's Mark, Hex…) is a spell's damage; the others are class features'.
    ...riders.map((rider) => {
      const definition = getPcAttackRider(rider.id);
      return { id: `r:${rider.id}`, type: rider.type, source: definition?.spellId
        ? { kind: "spell", spellId: definition.spellId, name: definition.label }
        : { kind: "class-feature", featureId: rider.id, name: definition?.label || (rider.id===POWER_SURGE ? surgePool.name : rider.id===SONG_VICTORY ? victoryLabel : rider.id) } };
    }),
    ...activations.filter((activation) => activation.option?.damage).map((activation) => ({ id: `a:${activation.id}`, type: activation.type,
      source: { kind: "class-feature", featureId: activation.id, name: activation.option.label, activation: true } })),
    ...extras.map((extra, index) => ({ id: `x${index + 1}`, type: extra.type, ...(extra.label ? { label: extra.label } : {}),
      source: { kind: "manual", ...(extra.label ? { label: extra.label } : {}) } })),
  ];
}

function extraLabel(value) {
  return String(value ?? "").trim().slice(0, 40);
}

// A spell's damage is magical: a monster's defense against nonmagical weapons does not hold (Thorn Whip's piercing), as in the
// spell panel. Its types count as ignored from the start, and the console does not offer them.
// A magic weapon (the action's magical, ✦ Magica in the console, lotto M5) gets through them too, but the console keeps them
// in view, struck through: reapplied lists the types the GM applies again to this hit.
function pcAttackMagicIgnoredDefenses(attack, targetItem, reapplied = []) {
  const spell = pcAttackSpellDamage(attack);
  if (!spell && attack?.magical !== true) return [];
  const types = nonmagicalDefenseMarkerForItem(targetItem, META_KEY)?.types;
  if (!Array.isArray(types)) return [];
  const again = new Set(!spell && Array.isArray(reapplied) ? reapplied : []);
  return types.filter((type) => !again.has(type));
}

// ✦ Magica (lotto M5): a weapon attack, a character's or a monster's, can be marked magical in the console; a save action,
// a breath or a spell cannot.
export function pcAttackMagicToggleable(action) {
  const attack = pcAttackAction(action);
  return !!attack && !attack.source && !attack.save;
}
// An area of a magic weapon (Piercing Arrow): the same defenses do not count; no chip there to apply one again.
function pcAttackAreaMagicIgnored(attack, item) {
  return attack?.magical === true ? pcAttackMagicIgnoredDefenses(attack, item) : [];
}
// Heavy Armor Master (lot F7-3): a nonmagical weapon's attack, not a cantrip, a spell, an arrow's mode, an area or a breath;
// ✦ Magica (a monster's spell attack is magical too) keeps it out.
function pcAttackHeavyArmorWeapon(attack) {
  return !!attack && !attack.cantrip && !attack.spell && !attack.mode && !attack.area && !attack.breath && attack.magical !== true;
}
export function pcAttackDefenseText(row) {
  if (row?.type === HEAVY_ARMOR_DEFENSE) {
    return row.ignored ? "Arm. Pesanti · tolto" : row.reduction ? `Arm. Pesanti: ${row.reduction.before} → ${row.reduction.after}` : "Arm. Pesanti −3";
  }
  if (row?.bypass && row.ignored) return `${damageDefenseTag(row)} · superata (${row.bypass})`;
  return row?.magic && row.ignored ? `${damageDefenseTag(row)} · superata (arma magica)` : damageDefenseCount(row);
}

// The features that make an actor's attacks magical: while ✦ Magica is off, the console reminds the one that may concern
// The pact weapon is explicitly designated. Its intrinsic magical flag stays independent.
const PC_ATTACK_UNARMED = /senz['’ ]?armi|senza armi|pugn|calci|arti marziali|unarmed/iu;
// An improvised weapon, by its label (Tavern Brawler, lot F8-1).
const PC_ATTACK_IMPROVISED = /improvvisat|improvised/iu;
const PC_ATTACK_NATURAL = /morso|artigl|coda|zanne|corna|bite|claw|tail/iu;
const PC_ATTACK_MAGIC_FEATURES = Object.freeze([
  Object.freeze({ id: "monaco-colpi-ki-potenziati", hint: "Colpi Ki Potenziati: i colpi senz'armi sono magici", applies: (attack) => attack.monkWeapon ? attack.monkWeapon === "unarmed" : PC_ATTACK_UNARMED.test(attack.label) }),
  Object.freeze({ id: "guerriero-arciere-arcano-freccia-magica", hint: "Freccia Magica: le frecce scoccate con un arco possono esserlo", applies: (attack) => attack.range === "ranged" }),
  Object.freeze({ id: "barbaro-cammino-della-bestia-anima-bestiale", hint: "Anima Bestiale: le armi naturali sono magiche", applies: (attack) => PC_ATTACK_NATURAL.test(attack.label) }),
  Object.freeze({ id: "druido-circolo-della-luna-colpo-primordiale", hint: "Colpo Primordiale: in forma bestiale gli attacchi sono magici", applies: () => true }),
  Object.freeze({ id: "warlock-dono-del-patto-patto-della-lama", hint: "Patto della Lama: l'arma del patto è magica", applies: () => true }),
  Object.freeze({ id: "monaco-via-del-kensei-tutt-uno-con-la-lama", hint: "Tutt'Uno con la Lama: le armi kensei sono magiche", applies: attack => !!attack?.kenseiWeapon }),
]);
const BLADE = "warlock-dono-del-patto-patto-della-lama";
function boundWeapon(card) {
  return sanitizeQuickActions(card?.quickActions, { limit: 64, attackLimit: 64 }).find(a => a.pactWeapon);
}

export function pcAttackPactWeapon(action, card) {
  return !!action?.id && !action.cantrip && !action.spell && !action.breath && !action.source && !action.save
    && boundWeapon(card)?.id === action.id && getEnabledClassFeatureIds(card).has(BLADE);
}

export function pcAttackPactHint(action, card, outsideAttackAction = false) {
  if (!pcAttackPactWeapon(action, card)) return "";
  const thirsty = !outsideAttackAction && getEnabledClassFeatureIds(card).has("warlock-suppliche-occulte-lama-assetata");
  return thirsty ? "Lama Assetata · con l’azione Attacco nel tuo turno puoi attaccare due volte con l’arma del patto."
    : "Arma del patto · competente e magica contro le difese non magiche.";
}

export function fireSnakeStrike(action, sourceItem, round) {
  if (action?.monkWeapon !== "unarmed" || action.range !== "melee" || !featureActive(sourceItem, FANGS, round)) return action;
  const [base,...other] = action.components;
  return {...action,reachFeet:(action.reachFeet || 5)+10,components:[{...base,type:"fire"},...other]};
}

export function pcAttackMagicArrow(action,card) {
  return action?.magicArrow===true && action.range==="ranged" && getEnabledClassFeatureIds(card || {}).has(MAGIC_ARROW);
}
export function shepherdWeapon(action,sourceItem) {
  if (!shepherdSummon(sourceItem?.metadata?.[META_KEY]) || !action || action.save || action.spell ||
      action.spellAttack || action.cantrip || action.source || action.breath || action.area || action.mode) return false;
  return /^(?:morso|artigli[oa]?|coda|zann[ae]|corn[oa]|zoccol[oi]|tentacol[oi]|becco|pungiglione|bite|claws?|tail|tusks?|horns?|hooves|hoof|tentacles?|beak|sting|talons?)\b/iu.test(String(action.label || "").trim());
}
function withPactMagic(action, sourceItem, round) {
  action = fireSnakeStrike(action, sourceItem, round);
  const card = sourceItem?.metadata?.[META_KEY]?.initiativeCard;
  return shepherdWeapon(action,sourceItem) || forgeBonus(sourceItem,action) || sacredWeaponBenefit(sourceItem,action,round) || pcAttackPactWeapon(action, card) || pcAttackKiWeapon(action, card) || pcAttackMagicArrow(action,card) ? { ...action, magical: true } : action;
}

export function pcAttackKiWeapon(action, card) {
  return action?.monkWeapon === "unarmed" && getEnabledClassFeatureIds(card).has("monaco-colpi-ki-potenziati")
    || kenseiWeapon(action,card) && getEnabledClassFeatureIds(card).has(BLADE_STRIKE);
}

export function pcAttackMagicHint(action, card = {}) {
  const attack = pcAttackMagicToggleable(action) ? pcAttackAction(action) : null;
  if (!attack || attack.magical === true) return "";
  const enabled = new Set(getEnabledClassFeatures(card || {}).map((feature) => feature.id));
  if (enabled.has(BLADE) && boundWeapon(card)) enabled.delete(BLADE);
  return PC_ATTACK_MAGIC_FEATURES.find((entry) => enabled.has(entry.id) && entry.applies(attack))?.hint || "";
}

// A spell's or a cantrip's damage: a resistance to spells (the Aura of Warding) counts on top of the target's defenses. The
// defenses the console expects at the commit stay the target's own (profileDefenses): defendedComponents adds it again.
function pcAttackSpellDamage(attack) {
  return !!(attack?.cantrip || attack?.spell);
}
function pcAttackDefensesAgainst(attack, defenses, targetItem) {
  return targetItem && pcAttackSpellDamage(attack) ? withSpellDamageResistance(defenses, targetItem, META_KEY) : defenses;
}

// Lot F7-2 of docs/STUDIO_TALENTI.md (decisions D12, N1, N2): the resistances the attacker's damage ignores, from its feats
// (Elemental Adept on a spell's or a cantrip's damage, Poisoner on any). spell: whether this damage is a spell's.
function pcAttackResistanceBypass(sourceItem, spell) {
  return sourceItem ? featResistanceBypassForItem(sourceItem, META_KEY, { spell: !!spell }) : [];
}
// The rows of the resistances it ignores, struck through with their source (N1), or applied again by the GM (kept).
function pcAttackBypassRows(defenses, raw, bypass, kept, types) {
  const wanted = new Set(types);
  const again = new Set(Array.isArray(kept) ? kept : []);
  return [
    ...(defenses?.bypassed || []).filter((row) => wanted.has(row.type))
      .map((row) => ({ type: row.type, defense: "resistance", bypass: row.source, ignored: true })),
    ...bypass.filter((row) => wanted.has(row.type) && again.has(row.type) && damageDefenseFor(raw, row.type) === "resistance")
      .map((row) => ({ type: row.type, bypass: row.source })),
  ];
}
// A defense's words with what it did ("Res. taglienti: 10 → 5"), or, struck through by a magic weapon or by a feat (lot
// F7-2), why it did not count.

// What the GM sees before committing: the defenses that apply, the damage after them and the HP it leaves.
// The commit recomputes everything from live state; this is a read model only.
export function pcAttackPreview({
  primalCharge = null, favoredFoe = null, foeSlayer = null, assassin = null, stroke = null, duelist = null, monkMode = "", monkAbility = "", focus = null, drunkLuck = false, parryId = "", accuracy = false, shotRoll = null, commandRoll = null, orderRoll = null, symbioticRoll = null,
  action, spellId = "", sourceItem = null, targetItem = null, outcome = "", amounts = {}, ignoredDefenses = [], linkItems = [],
  riders = [], extras = [], turnState = null, weaponCantrip = null, secondaryItem = null, activations = [], tempHpItems = [],
  attackMode = "", modeAmount = "", burstItems = [], spellCast = null, hitEffect = null, reappliedDefenses = [],
  // Avvisi di reazione, lot R3b: the target's reactions to this damage (Uncanny Dodge, Parry...), as the commit applies them.
  damageReactions = [],
} = {}) {
  const resolved = pcAttackResolvedAction(action, spellId, attackMode);
  if (!resolved) return { ready: false, blocker: pcAttackAction(action)
    ? (attackMode ? "Freccia non disponibile per questo attacco." : pcAttackAction(action).source?.kind === "spell" ? "Scegli l'incantesimo." : "Scegli il trucchetto.")
    : "Azione di attacco non valida.", defenses: [], profileDefenses: {}, total: 0, hp: null };
  if (outcome==="critical" && fungalCriticalGuard(targetItem))
    return {ready:false,blocker:FUNGAL_HIT,defenses:[],profileDefenses:{},total:0,hp:null};
  // A leveled spell (lotto L4): the type picked, and the cast this registration opens or continues.
  const baseAttack = companionStrike(withPactMagic(pcAttackWithSpellType(resolved, spellCast?.damageType,sourceItem,spellCast,turnState), sourceItem, turnState?.round),sourceItem);
  if (animalMulti(sourceItem?.metadata?.[META_KEY],baseAttack)) return {ready:false,blocker:"Il compagno UA perde Multiattacco.",defenses:[],profileDefenses:{},total:0,hp:null};
  const grabBlock=bindingStrikeBlocked(baseAttack,sourceItem,targetItem,linkItems);
  if (grabBlock) return {ready:false,blocker:grabBlock,defenses:[],profileDefenses:{},total:0,hp:null};
  const invalidCharge=chargeBlocker(primalCharge,sourceItem,targetItem,turnState,baseAttack,outcome,amounts);
  if (invalidCharge) return {ready:false,blocker:invalidCharge,defenses:[],profileDefenses:{},total:0,hp:null};
  const attack = withPrimalCharge(monkStrike(baseAttack,sourceItem?.metadata?.[META_KEY]?.initiativeCard || {},monkAbility),primalCharge);
  const castingBlock = turnedActionBlock(sourceItem,turnState)
    || (pcAttackOutcomesFor(attack).includes("hit") && majestyAttempt(sourceItem,targetItem,turnState)?.blocked && "Maestà Inviolabile. Cambia bersaglio o perdi l’attacco.")
    || (attack.cantrip || weaponCantrip) && (rageCastingBlock(sourceItem?.metadata?.[META_KEY]) || wildCastBlock(sourceItem?.metadata?.[META_KEY],attack.cantrip?.spellId || weaponCantrip?.spellId));
  if (castingBlock) return {ready:false,blocker:castingBlock,defenses:[],profileDefenses:{},total:0,hp:null};
  // Stroke of Luck only follows a miss, including after a failed Homing Strike.
  const focusOutcome=stroke?"miss":outcome;
  const aim = attackFocus(sourceItem,targetItem,focus,focusOutcome,pcAttackOutcomesFor(attack).includes("miss"),attack);
  const kensei = kenseiAttack(sourceItem,attack,turnState,monkMode,outcome,{shotRoll,parryId,accuracy});
  const forge=forgeBonus(sourceItem,attack);
  const style = fightingStyleDamage(sourceItem?.metadata?.[META_KEY]?.initiativeCard,attack);
  const command=commandDamage(sourceItem,turnState,attack,outcome,commandRoll);
  const wrath=wrathDamage(pcAttackOutcomesFor(attack).includes("miss")?sourceItem:null,targetItem,outcome,orderRoll);
  const spores=symbioticDamage(sourceItem,attack,outcome,turnState?.round,symbioticRoll);
  const foe=foeView(sourceItem,targetItem,turnState,favoredFoe);
  const foeRoll=pcAttackOutcomesFor(attack).includes("miss");
  const slayer=slayerPlan(foeSlayer,sourceItem,targetItem,turnState,outcome,foeRoll,foe.marking);
  const monk=monkMode || sourceItem?.metadata?.[META_KEY]?.shadowHound || attack.id===STAR_ARROW || isBlade(attack.id) || wildfireSource(sourceItem?.metadata?.[META_KEY]) || fungalZombie(sourceItem?.metadata?.[META_KEY]) ? monkAttackPlan(sourceItem,turnState,turnStrike(attack,weaponCantrip),monkMode,attackMode,targetItem?.id,targetItem) : {};
  const ambush=assassination(assassin,sourceItem,targetItem,turnState,action,spellId,outcome,pcAttackOutcomesFor(attack).includes("miss"));
  const reason = ambush.reason || (stroke?.legend?legendError(stroke,sourceItem,turnState,attack,targetItem,outcome)
    :strokeError(stroke,sourceItem,targetItem,action,spellId,ambush.record?"hit":outcome,pcAttackOutcomesFor(attack).includes("miss")))
    || duelistError(duelist,sourceItem,targetItem,action,spellId,outcome,pcAttackOutcomesFor(attack).includes("miss"))
    || foeChoiceError(foe,favoredFoe,outcome,foeRoll) || slayer.reason || command.reason || wrath.reason || spores.reason || style.reason || kensei.reason || aim.reason
    || soulAttackCost(sourceItem?.metadata?.[META_KEY]?.classFeatureState,aim,focusOutcome,Array.isArray(activations)?activations:[]) || (drunkLuck && (!luckAvailable(sourceItem) || !pcAttackOutcomesFor(attack).includes("miss"))
    ? "Fortuna dell’Ubriacone non disponibile." : "")
    || beamPlan(attack,sourceItem,turnState,spellCast,monkMode)?.reason
    || monk.reason;
  if (reason || (monkAbility && attack === baseAttack)) return {ready:false, blocker:reason || "Controlla le Arti Marziali.",
    defenses:[],profileDefenses:{},total:0,hp:null};
  const spellPlan = attack.spell && sourceItem ? pcAttackSpellCastPlan({ attack, sourceItem, targetItem, spellCast, turnState, outcome }) : null;
  if (spellPlan?.maximum) amounts={...amounts,c1:spellPlan.maximum};
  if (attack.area) return { ready: false, blocker: "Attacco ad area: scegli le creature dell'area.", defenses: [], profileDefenses: {}, total: 0, hp: null };
  const card = sourceItem?.metadata?.[META_KEY]?.initiativeCard || {};
  // A miss or a passed save deals no damage (half with Potent Cantrip); extras only with a hit or a failed save.
  const rawFactor = pcAttackDamageFactor(attack, outcome, sourceItem?.metadata?.[META_KEY]?.initiativeCard);
  const weakened = rawFactor==="full" && attack.id!==BOLT && weakenedWeapon(sourceItem,attack);
  const factor = weakened ? "half" : pcAttackTargetEvasion(attack, targetItem) ? evasionFactor(rawFactor) : rawFactor;
  const miss = factor === "zero";
  const extrasAllowed = extrasAllowedFor(attack, outcome);
  const chosenRiders = extrasAllowed ? riders : [];
  const chosenExtras = extrasAllowed ? extras.map((extra) => ({ ...extra, label: extraLabel(extra.label) })) : [];
  const wovenOption = extrasAllowed && weaponCantrip?.spellId
    ? pcAttackWeaponCantripOptions(action, card).find((option) => option.spellId === weaponCantrip.spellId) || null : null;
  const woven = wovenOption?.dice?.hit ? wovenOption : null;
  // Activations: only with an attack roll (on a miss only those used on the roll), checked like the riders.
  const activationOptions = ATTACK_ROLL_OUTCOMES.has(outcome) && activations.length && sourceItem
    ? activationOptionsFor(attack, { masterDice:activations.filter(a=>a?.masterDie).map(a=>a.id), monkMode, sourceItem, targetItem, turnState, outcome, riderIds: chosenRiders.map((rider) => rider.id),
      damageTypes: [...chosenRiders, ...chosenExtras].map((entry) => entry.type).filter(Boolean) }) : [];
  const chosenActivations = ATTACK_ROLL_OUTCOMES.has(outcome)
    ? activations.map((request) => passedSaveNoDamage({ ...request, option: wailsOption(activationOptions.find((entry) => entry.id === request.id) || null,request) }))
    : [];
  // The arrow that replaces the attack roll: its extra die is one more component, halved with the rest on a success.
  const modeOption = attack.mode && sourceItem ? modeOptionFor(getPcAttackActivation(attack.mode.id), { sourceItem, turnState }) : null;
  if (modeOption && outcome && factor !== "zero") chosenActivations.push({ id: modeOption.id, type: modeOption.types[0], amount: modeAmount, option: { ...modeOption, save: null } });
  const components = planarComponents(attackComponents(attack, chosenRiders, chosenExtras, woven, chosenActivations.filter((activation) => activation.option)),chosenRiders);
  if (wrath.component) components.push(wrath.component);
  if (spores.component) components.push(spores.component);
  const allAmounts = {
    ...amounts,
    ...(wrath.component ? {"order-wrath":wrath.amount} : {}),
    ...(spores.component ? {symbiosis:spores.amount} : {}),
    ...(woven ? { [`w:${woven.spellId}`]: weaponCantrip.amount } : {}),
    ...Object.fromEntries(chosenActivations.filter((activation) => activation.option?.damage).map((activation) => [`a:${activation.id}`, activation.amount])),
    ...Object.fromEntries(chosenRiders.map((rider) => [`r:${rider.id}`, rider.amount])),
    ...Object.fromEntries(chosenExtras.map((extra, index) => [`x${index + 1}`, extra.amount])),
  };
  const weaponId = attack.components[0]?.id;
  const thrallBonus=thrallDamage(sourceItem,attack);
  const revisedBonus=revisedWeaponBonus(sourceItem,targetItem,attack);
  if (!miss && (forge || revisedBonus || thrallBonus || attack.companionBonus || slayer.added || monk.markBonus || command.added || style.bonus || kensei.added || kensei.bonus) && validAmount(allAmounts[weaponId])) {
    allAmounts[weaponId] = Math.max(0,Number(allAmounts[weaponId]) + revisedBonus + thrallBonus + (monk.markBonus || 0) + (command.added || 0) + kensei.added + kensei.bonus + forge + style.bonus + (slayer.added || 0) + (attack.companionBonus || 0));
  }
  if (ambush.double) doubleHit(allAmounts);
  const profileDefenses = targetItem ? damageDefensesForItem(targetItem, META_KEY) : {};
  // Lot F7-2: the resistances the attacker's feats ignore, unless the GM applied them again (reappliedDefenses).
  const attackBypass = pcAttackResistanceBypass(sourceItem, pcAttackSpellDamage(attack));
  const attackSource=pcAttackOutcomesFor(attack).includes("miss")?sourceItem:null;
  const protectedHit=graveAttack(attackSource,targetItem,META_KEY) || emissaryProtects(targetItem,sourceItem) || protectedByAncestors(attackSource,targetItem,META_KEY);
  const bypassedPhysical=pcAttackMagicIgnoredDefenses(attack,targetItem,reappliedDefenses);
  const effectiveDefenses=protectedHit ? attackDefensesFor(profileDefenses,attackSource,targetItem,META_KEY,bypassedPhysical,sourceItem) : profileDefenses;
  const rawAttackDefenses = pcAttackDefensesAgainst(attack, effectiveDefenses, targetItem);
  const attackDefenses = withResistanceBypass(rawAttackDefenses, attackBypass, reappliedDefenses);
  // A spell with several types (Chromatic Orb): until one is picked no defense applies to its damage, whatever type it holds meanwhile.
  const typedComponents = attack.spell?.types && !attack.spell.types.includes(spellCast?.damageType)
    ? components.filter((component) => component.id !== attack.components[0]?.id) : components;
  const magicIgnored = protectedHit ? [] : bypassedPhysical;
  // A magic weapon's (lotto M5) stay in view, marked magic: struck through, or applied again to this hit. A spell's do not.
  const magicWeapon = !protectedHit && !pcAttackSpellDamage(attack) ? pcAttackMagicIgnoredDefenses(attack, targetItem) : [];
  const heldDefense = (row) => magicWeapon.includes(row.type) || !magicIgnored.includes(row.type);
  const magicRow = (row) => (magicWeapon.includes(row.type) ? { ...row, magic: true, ignored: row.ignored === true || magicIgnored.includes(row.type) } : row);
  const appliedIgnored = [...ignoredDefenses, ...magicIgnored];
  const typedForDefenses = typedComponents.filter((component) => damageTypeSet.has(component.type));
  const bypassRows = pcAttackBypassRows(attackDefenses, rawAttackDefenses, attackBypass, reappliedDefenses,
    typedForDefenses.map((component) => component.type));
  // Heavy Armor Master on the target (lot F7-3): its −3 on the weapon's bludgeoning, piercing and slashing, before the
  // defenses; its row in view as soon as it applies, its chip takes it off for this attack.
  const heavyArmorRow = targetItem && pcAttackHeavyArmorWeapon(attack) && heavyArmorMasterForItem(targetItem, META_KEY);
  const heavy = targetItem && outcome && !miss ? heavyArmorInputs(components, allAmounts, { item: targetItem, metaKey: META_KEY,
    weapon: pcAttackHeavyArmorWeapon(attack), ignoredTypes: ignoredDefenses }) : null;
  const defendedAmounts = heavy?.inputs || allAmounts;
  const defenses = [...(heavyArmorRow ? [{ type: HEAVY_ARMOR_DEFENSE, defense: "heavy-armor", ignored: ignoredDefenses.includes(HEAVY_ARMOR_DEFENSE),
    ...(heavy?.reduction ? { reduction: heavy.reduction } : {}) }] : []),
  ...markNonmagicalDefenses(relevantDamageDefenses(attackDefenses, typedForDefenses, ignoredDefenses),
    protectedHit ? null : targetItem?.metadata?.[META_KEY]?.initiativeCard).filter(heldDefense).map(magicRow)
    .map((row) => { const again = bypassRows.find((entry) => entry.type === row.type && !entry.ignored); return again ? { ...row, bypass: again.bypass } : row; }),
  ...bypassRows.filter((row) => row.ignored)];
  // Full damage on a hit, a critical or a failed save (the shared helper would halve a "passed" save).
  // A monster's hit effect (fase 5, lotto 4): its save's damage on top, with the target's defenses.
  const wards=new Map();
  const hitDamage = targetItem && outcome && !miss
    ? bossDefendedDamage(components, defendedAmounts, factor === "half" ? "passed" : "hit", attackDefenses, appliedIgnored, false, false, damageReactions,targetItem,wards) : 0;
  const baseInputs=wards.get(targetItem?.id)?.inputs ?? projectedInputs(components,defendedAmounts,factor,damageReactions);
  const hitPlan = targetItem ? pcAttackHitEffectPlan({ attack, outcome, hitEffect, targetItem, sourceItem, wards }) : null;
  const total = hitDamage + (hitPlan?.components || []).reduce((sum, component) => sum + component.amount, 0);
  // The count the console shows: what each defense did to the damage typed, and to a monster's save on the hit.
  const targetCard = targetItem?.metadata?.[META_KEY]?.initiativeCard;
  const defenseCounts = targetItem && outcome && !miss
    ? markNonmagicalDefenses(bossDefenseCounts(typedComponents, baseInputs ?? defendedAmounts, !baseInputs && factor === "half" ? "passed" : "hit", attackDefenses, appliedIgnored), targetCard).filter(heldDefense) : [];
  const hitEffectCounts = markNonmagicalDefenses((hitPlan?.components || []).filter((component) => component.defense)
    .map((component) => ({ type: component.type, defense: component.defense, before: Number(component.reactionInput ?? component.inputAmount), after: component.amount })), targetCard);
  const meta = targetItem?.metadata?.[META_KEY] || {};
  // Trasformazioni (G35): a hit that brings a form to 0 HP also says where the creature lands (formReturn).
  const hpChange = targetItem && Number.isFinite(meta.hp) && Number.isFinite(meta.hpMax) && !miss
    ? calculateQuickHPChange({ value: total, hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp }) : null;
  const formReturn = transformationPreviewReturn({ stash: transformationStashForMeta(meta), change: hpChange });
  const hp = targetItem && Number.isFinite(meta.hp) && Number.isFinite(meta.hpMax)
    ? { before: meta.hp, after: miss ? meta.hp : hpChange.afterHP, hpMax: meta.hpMax, ...(formReturn ? { formReturn } : {}) }
    : null;
  const furyHit=ATTACK_HITS.has(outcome) && card?.characterBuild?.some(c=>c.subclassId===ZEALOT);
  const markedHit=ATTACK_HITS.has(outcome) && card.characterBuild?.some(c=>[HORIZON,SLAYER].includes(c.subclassId));
  const options = (chosenRiders.length || furyHit || markedHit) && sourceItem ? riderOptionsFor(attack, { sourceItem, targetItem, turnState, monkMode, favoredFoe, spellCast }) : [];
  const riderBlock = foeDamageError(foe,outcome,chosenRiders,foeRoll) || markedDamage(options,outcome,chosenRiders) || dreadDamage(monkMode,outcome,chosenRiders) || (furyHit && options.some(o=>o.id===DIVINE_FURY && o.mandatory) && !chosenRiders.some(r=>r.id===DIVINE_FURY)
    ? "Applica Furia Divina al primo colpo con arma." : chosenRiders.map((rider) => {
    const option = options.find((entry) => entry.id === rider.id);
    if (!option) return "Extra non disponibile per questo attaccante.";
    if (!option.available) return `${option.label}: ${option.reason}`;
    if (rider.id===ENHANCED_BOND) return bondError(rider,outcome);
    if (rider.id===BLESSED_STRIKES || rider.id===POWER_SURGE) {
      const base=components.filter(c=>c.source?.kind==="weapon" || c.source?.kind==="cantrip");
      if (!targetItem || !bossDefendedDamage(base,defendedAmounts,"hit",attackDefenses,appliedIgnored,false,false,damageReactions,targetItem,new Map()))
        return rider.id===POWER_SURGE ? surgeDamageError : blessedDamageError;
      if (rider.id===POWER_SURGE) return Number(rider.amount)===option.fixedAmount && rider.type==="force" ? "" : fixedBonusError(rider.id);
      return blessedRollError(rider.amount,outcome==="critical");
    }
    if (rider.id===SNEAK && validAmount(rider.amount) && sneakRollError(option,rider.amount,outcome))
      return sneakRollError(option,rider.amount,outcome);
    if (option.rollBonus!=null && validAmount(rider.amount)) return option.types.includes(rider.type)
      ? divineRollBlocker(option,rider.amount,outcome==="critical") : "Verifica il tipo di Furia Divina.";
    if (rider.id===BITES && validAmount(rider.amount)) return swarmRollError(option,rider.amount,outcome);
    if (rider.id===HUNT && (huntRollError(rider,outcome) || !total)) return huntRollError(rider,outcome) || "Chiamata alla Caccia richiede danni.";
    if (option.fixedAmount!=null && Number(rider.amount)!==option.fixedAmount) return fixedBonusError(rider.id);
    if (rider.pact && (!option.pactLevel || option.pactLevel!==rider.slotLevel)) return "Verifica il livello dello slot del Patto.";
    if (option.slotLevels && !option.slotLevels.includes(rider.slotLevel)) return `${option.label}: scegli il livello dello slot.`;
    const smiteError=validAmount(rider.amount) && smiteRollError(option,rider,outcome);
    if (smiteError) return smiteError;
    return option.types.includes(rider.type) ? "" : `${option.label}: scegli il tipo di danno.`;
  }).find(Boolean) || "");
  // The second creature: Green-Flame Blade's fire or an activation's die (Sweeping Attack, Slashing Flourish, Wails
  // from the Grave). One per attack; its own defenses, its own hit points.
  const wovenSecondary = wovenOption?.secondary && weaponCantrip?.secondary?.targetId
    ? { targetId: weaponCantrip.secondary.targetId, amount: weaponCantrip.secondary.amount, type: wovenOption.type } : null;
  const activationSecondary = chosenActivations.find((activation) => activation.option?.secondary && activation.secondaryTargetId) || null;
  const secondarySource = wovenSecondary
    || (activationSecondary ? { targetId: activationSecondary.secondaryTargetId, amount: activationSecondary.amount, type: activationSecondary.type } : null);
  const secondaryWanted = !!secondarySource;
  const secondaryDefenses = secondaryWanted && secondaryItem ? damageDefensesForItem(secondaryItem, META_KEY) : {};
  // Green-Flame Blade's fire is a cantrip's damage: a resistance to spells counts on it, not on an activation's die.
  const secondaryEffective=attackDefensesFor(secondaryDefenses,null,secondaryItem,META_KEY,[],sourceItem);
  const secondaryAgainst = withResistanceBypass(wovenSecondary && secondaryItem
    ? withSpellDamageResistance(secondaryEffective, secondaryItem, META_KEY) : secondaryEffective, pcAttackResistanceBypass(sourceItem, !!wovenSecondary));
  const secondaryMeta = secondaryItem?.metadata?.[META_KEY] || {};
  const secondaryTotal = secondaryWanted && secondaryItem && validAmount(secondarySource.amount) && damageTypeSet.has(secondarySource.type)
    ? bossDefendedDamage([{ id: "s1", type: secondarySource.type }], { s1: secondarySource.amount }, "hit", secondaryAgainst, [], false, false, [],secondaryItem,wards) : 0;
  const secondWard=wards.get(secondaryItem?.id);
  const secondaryCounts = secondaryWanted && secondaryItem && validAmount(secondarySource.amount) && damageTypeSet.has(secondarySource.type)
    ? bossDefenseCounts([{ id: "s1", type: secondarySource.type }], secondWard?.inputs ?? { s1: secondarySource.amount }, "hit", secondaryAgainst, []) : [];
  const secondary = secondaryWanted && secondaryItem ? { id: secondaryItem.id, total: secondaryTotal, profileDefenses: secondaryDefenses,
    ...(secondWard?{wardAbsorbed:secondWard.absorbed}:{}),
    ...(secondaryCounts.length ? { defenseCounts: secondaryCounts } : {}),
    hp: Number.isFinite(secondaryMeta.hp) && Number.isFinite(secondaryMeta.hpMax)
      ? { before: secondaryMeta.hp, after: calculateQuickHPChange({ value: secondaryTotal, hp: secondaryMeta.hp, hpMax: secondaryMeta.hpMax, tempHp: secondaryMeta.tempHp }).afterHP, hpMax: secondaryMeta.hpMax }
      : null } : null;
  const wovenBlocker = weaponCantrip && outcome==="miss" && !missedBlade(action,card,monkMode,weaponCantrip)
    ? "Trucchetto con l'arma non disponibile sul mancato."
    : !weaponCantrip?.spellId || !extrasAllowed ? ""
    : !wovenOption ? "Trucchetto con l'arma non disponibile per questo attacco."
    : woven && !validAmount(weaponCantrip.amount) ? `Inserisci il danno di ${wovenOption.name}.`
    : wovenSecondary && !validAmount(wovenSecondary.amount) ? "Inserisci il danno della seconda creatura."
    : "";
  const secondaryBlocker = !secondaryWanted ? ""
    : wovenSecondary && activationSecondary ? "Una sola seconda creatura per attacco."
    : !secondaryItem || secondaryItem.id === targetItem?.id || secondaryItem.id !== secondarySource.targetId ? "Scegli un'altra creatura come seconda."
    : !secondary?.hp ? "La seconda creatura non ha PF canonici validi."
    : "";
  const groups = new Set();
  const activationBlock = chosenActivations.map((activation) => {
    const option = activation.option;
    if (!option) return "Attivazione non disponibile per questo attaccante.";
    if (!option.available) return `${option.label}: ${option.reason}`;
    if (option.group && groups.has(option.group)) return `${option.label}: ${option.groupLabel}.`;
    if (option.group) groups.add(option.group);
    if (option.types.length && !option.types.includes(activation.type)) return `${option.label}: scegli il tipo di danno.`;
    if (option.secondary && !activation.secondaryTargetId) return `${option.label}: scegli la seconda creatura.`;
    if (option.id===MORTAL_BULWARK && !(total>0)) return "Baluardo dei Mortali richiede danni al bersaglio.";
    if (flourishError(option,activation,outcome)) return flourishError(option,activation,outcome);
    if (wailsError(option,activation)) return wailsError(option,activation);
    if (infectionError(activation)) return infectionError(activation);
    if ((option.damage || option.secondary) && !validAmount(activation.amount)) return `Inserisci il danno di ${option.label}.`;
    const choice = option.choices ? option.choices.find((entry) => entry.id === (activation.choice || (option.id===STRIKE?"solo":""))) : null;
    if (option.choices && !choice) return `${option.label}: scegli l'effetto.`;
    if (option.tempHp) {
      const reason = tempHpBlocker(option, activation, { items: tempHpItems, sourceItem });
      if (reason) return reason;
    }
    if (option.burst) {
      const reason = burstBlocker(option, activation, { items: burstItems, targetItem, secondaryItem });
      if (reason) return reason;
    }
    if (option.ally) {
      const reason = allyBlocker(option, activation, { sourceItem, targetItem, items: tempHpItems, turnState });
      if (reason) return reason;
    }
    return (choice ? choice.save : option.save) && !PC_ATTACK_SAVE_OUTCOMES.includes(activation.saveOutcome)
      ? `${option.label}: scegli l'esito del tiro salvezza.` : "";
  }).find(Boolean) || "";
  const modeBlocker = !modeOption ? "" : !modeOption.available ? `${modeOption.label}: ${modeOption.reason}` : "";
  // Vampiric Touch: the caster regains half the necrotic damage dealt.
  const sourceMeta = sourceItem?.metadata?.[META_KEY] || {};
  // Only the spell's own necrotic damage counts (after the target's defenses), not the extras.
  const spellDamage = spellPlan?.ok && attack.spell.casterHealRatio && targetItem && outcome && !miss && validAmount(amounts?.c1)
    ? bossDefendedDamage([attack.components[0]], { c1: baseInputs?.c1 ?? amounts.c1 }, "hit", profileDefenses, appliedIgnored) : 0;
  const casterHeal = spellDamage > 0 && Number.isFinite(sourceMeta.hp) && Number.isFinite(sourceMeta.hpMax)
    ? spellCasterHealingChange({ damageChanges: [{ requested: spellDamage }], ratio: attack.spell.casterHealRatio,
      bonus: drainBonus(sourceMeta.initiativeCard,attack.spell.spellId,spellPlan.slotLevel), hp: sourceMeta.hp, hpMax: sourceMeta.hpMax, tempHp: sourceMeta.tempHp })
    : null;
  const naturalHeal=biteHealing(attack,sourceItem,attackTurn(turnState),!miss && total);
  const spellBlocker = attack.spell && !spellPlan ? "Scegli l'attaccante." : spellPlan && !spellPlan.ok ? spellPlan.reason : "";
  const usesBlocker = sourceItem ? monsterUsesBlocker(action, sourceItem) : "";
  const blocker = usesBlocker ? usesBlocker
    : !targetItem ? "Scegli il bersaglio."
    : spellBlocker ? spellBlocker
    : modeBlocker ? modeBlocker
    : !pcAttackOutcomesFor(attack).includes(outcome) ? (pcAttackSave(attack) ? "Scegli l'esito del tiro salvezza." : "Scegli l'esito dell'attacco.")
    : !miss && attack.components.some((component) => !validAmount(amounts?.[component.id])) ? "Inserisci il danno di ogni componente."
    : riderBlock ? riderBlock
    : chosenExtras.some((extra) => !damageTypeSet.has(extra.type)) ? "Scegli il tipo di ogni componente extra."
    : [...chosenRiders, ...chosenExtras].some((entry) => !validAmount(entry.amount)) ? "Inserisci il danno di ogni extra."
    : wovenBlocker ? wovenBlocker
    : activationBlock ? activationBlock
    : secondaryBlocker ? secondaryBlocker
    : hitPlan?.blocker ? hitPlan.blocker
    : !hp ? "Il bersaglio non ha PF canonici validi."
    : "";
  return { ready: !blocker, blocker, defenses, defenseCounts,
    ...(wards.has(targetItem?.id)?{wardAbsorbed:wards.get(targetItem.id).absorbed}:{}), ...(naturalHeal?{naturalHeal}:{}), ...(weakened ? {weakened:true} : {}), ...(hitEffectCounts.length ? { hitEffectCounts } : {}), profileDefenses, total, hp, ...(secondary ? { secondary } : {}),
    ...(hitPlan?.causality ? { hitEffect: hitPlan.causality } : {}),
    ...(spellPlan?.ok ? { spell: { slotLevel: spellPlan.slotLevel, dice: spellPlan.dice, index: spellPlan.index, total: spellPlan.total,
      ...(spellPlan.maximum ? {maximum:spellPlan.maximum} : {}),
      firstOfCast: spellPlan.firstOfCast, ...(spellPlan.leap ? { leap: true } : {}), ...(spellPlan.fromActiveSpell ? { fromActiveSpell: true } : {}),
      // A readied spell's release (lot T6d): no slot to ask for.
      ...(spellPlan.readiedRelease ? { readiedRelease: { ...spellPlan.readiedRelease } } : {}),
      ...(casterHeal ? { casterHeal: { amount: casterHeal.requested, before: casterHeal.hp, after: casterHeal.afterHP, hpMax: casterHeal.hpMax } } : {}) } } : {}) };
}

// A weapon or area attack must not erase a Dash or reopen the bonus action in this turn.
function carryTurn(meta, turn, next = null) {
  const prior = meta.pcAttackState;
  const monkTurn = next || prior?.monkTurn;
  return {
    ...(turn && prior?.whisperBladesRound===turn.round ? {whisperBladesRound:turn.round} : {}),
    ...(turn?.round===1 && prior?.scoutFirstHit ? {scoutFirstHit:prior.scoutFirstHit} : {}),
    ...(turn && monkTurn?.turnKey === turn.turnKey ? {monkTurn} : {}),
    ...(turn && prior?.firstAttackTurn===turn.turnKey ? {firstAttackTurn:turn.turnKey} : {}),
    ...(turn && prior?.turnActions?.turnKey === turn.turnKey ? {turnActions:prior.turnActions} : {}),
  };
}

export function buildPcAttackMutation({
  volleyCenter = null, primalCharge = null, favoredFoe = null, foeSlayer = null, assassin = null, stroke = null, duelist = null, monkMode = "", monkAbility = "", focus = null, drunkLuck = false, parryId = "", accuracy = false, shotRoll = null, commandRoll = null, orderRoll = null, symbioticRoll = null, useReaction = false, vigilant = false, avenger = false,
  action, sourceItem, targetItem, outcome = "", componentAmounts = {}, attackInstanceId,
  ignoredDefenses = [], expectedDefenses, turnState = null, riders = [], extras = [], spellId = "",
  weaponCantrip = null, secondaryItem = null, expectedSecondaryDefenses, activations = [], tempHpItems = [],
  attackMode = "", modeAmount = null, burstItems = [], expectedBurstDefenses = {}, spellCast = null, linkItems = [], hitEffect = null,
  reappliedDefenses = [],
  // Avvisi di reazione, lot R3b: the target's reactions to this damage, on the target only (decision E3: the reactor's
  // reaction and resource are added by the runtime, read again at the commit).
  damageReactions = [],
} = {}) {
  if (!isBossActionCreature(sourceItem) || !isBossActionTargetItem(targetItem))
    throw new Error("Attaccante e bersaglio devono essere token creatura reali.");
  if (sourceItem.id === targetItem.id) throw new Error("L'attaccante non può essere anche il bersaglio.");
  if (outcome==="critical" && fungalCriticalGuard(targetItem)) throw new Error(FUNGAL_HIT);
  if (!attackInstanceId || typeof attackInstanceId !== "string") throw new Error("Identità dell'attacco mancante.");
  if (!pcAttackAction(action)) throw new Error("Azione rapida di attacco non valida.");
  if (naturalAttack(action.id) && beastAttack(sourceItem,turnState?.round)?.id!==action.id)
    throw new Error("Forma della Bestia cambiata o terminata.");
  const resolved = pcAttackResolvedAction(action, spellId, attackMode);
  if (!resolved) throw new Error(attackMode ? "Freccia non disponibile per questo attacco."
    : pcAttackAction(action).source?.kind === "spell" ? "Incantesimo non disponibile per questa azione." : "Trucchetto non disponibile per questa azione.");
  const baseAttack = companionStrike(withPactMagic(pcAttackWithSpellType(resolved, spellCast?.damageType,sourceItem,spellCast,turnState), sourceItem, turnState?.round),sourceItem);
  const grabBlock=bindingStrikeBlocked(baseAttack,sourceItem,targetItem,linkItems);
  if (animalMulti(sourceItem.metadata?.[META_KEY],baseAttack)) throw new Error("Il compagno UA perde Multiattacco.");
  if (grabBlock) throw new Error(grabBlock);
  const invalidCharge=chargeBlocker(primalCharge,sourceItem,targetItem,turnState,baseAttack,outcome,componentAmounts);
  if (invalidCharge) throw new Error(invalidCharge);
  const attack = withPrimalCharge(monkStrike(baseAttack, sourceItem.metadata?.[META_KEY]?.initiativeCard || {}, monkAbility),primalCharge);
  const castingBlock = turnedActionBlock(sourceItem,turnState)
    || (pcAttackOutcomesFor(attack).includes("hit") && majestyAttempt(sourceItem,targetItem,turnState)?.blocked && "Maestà Inviolabile. Cambia bersaglio o perdi l’attacco.")
    || (attack.cantrip || weaponCantrip) && (rageCastingBlock(sourceItem.metadata?.[META_KEY]) || wildCastBlock(sourceItem.metadata?.[META_KEY],attack.cantrip?.spellId || weaponCantrip?.spellId));
  if (castingBlock) throw new Error(castingBlock);
  if (monkAbility && attack === baseAttack) throw new Error("Arti Marziali non disponibili. Verifica equipaggiamento e modificatori.");
  const beam=beamPlan(attack,sourceItem,turnState,spellCast,monkMode,useReaction,attackInstanceId);
  if (beam?.reason) throw new Error(beam.reason);
  const continuingBeam=beam?.index>1;
  const monk = monkAttackPlan(sourceItem, turnState, turnStrike(attack,weaponCantrip), monkMode, (useReaction && !["retaliation","giant-killer","soul-vengeance","slayer-counter"].includes(monkMode)) || vigilant || attackMode,targetItem.id,targetItem);
  if (monk.reason) throw new Error(monk.reason);
  if (continuingBeam && monk.next) monk.next.immediate=!!sourceItem.metadata[META_KEY].pcAttackState?.monkTurn?.immediate;
  if (monkMode==="volley" || monkMode==="volley-surge") {
    const group=monk.next[multiKey(monkMode)];
    group.center=volleyPoint(group.center,volleyCenter);
  }
  const kensei = kenseiAttack(sourceItem,attack,turnState,monkMode,outcome,{shotRoll,parryId,accuracy});
  const forge=forgeBonus(sourceItem,attack);
  const style = fightingStyleDamage(sourceItem.metadata?.[META_KEY]?.initiativeCard,attack);
  const command=commandDamage(sourceItem,turnState,attack,outcome,commandRoll);
  const wrath=wrathDamage(pcAttackOutcomesFor(attack).includes("miss")?sourceItem:null,targetItem,outcome,orderRoll);
  const spores=symbioticDamage(sourceItem,attack,outcome,turnState?.round,symbioticRoll);
  const foe=foeView(sourceItem,targetItem,turnState,favoredFoe);
  const foeRoll=pcAttackOutcomesFor(attack).includes("miss");
  const slayer=slayerPlan(foeSlayer,sourceItem,targetItem,turnState,outcome,foeRoll,foe.marking);
  const ambush=assassination(assassin,sourceItem,targetItem,turnState,action,spellId,outcome,pcAttackOutcomesFor(attack).includes("miss"));
  if (ambush.reason) throw new Error(ambush.reason);
  const invalidStroke=(stroke?.legend?legendError(stroke,sourceItem,turnState,attack,targetItem,outcome)
    :strokeError(stroke,sourceItem,targetItem,action,spellId,ambush.record?"hit":outcome,pcAttackOutcomesFor(attack).includes("miss")));
  if (invalidStroke) throw new Error(invalidStroke);
  const invalidDuel=duelistError(duelist,sourceItem,targetItem,action,spellId,outcome,pcAttackOutcomesFor(attack).includes("miss"));
  if (invalidDuel) throw new Error(invalidDuel);
  if (command.reason) throw new Error(command.reason);
  if (wrath.reason) throw new Error(wrath.reason);
  if (spores.reason) throw new Error(spores.reason);
  const foeError=foeChoiceError(foe,favoredFoe,outcome,foeRoll);
  if (foeError) throw new Error(foeError);
  if (slayer.reason) throw new Error(slayer.reason);
  if (style.reason) throw new Error(style.reason);
  if (kensei.reason) throw new Error(kensei.reason);
  if (accuracy) monk.next = {...(monk.next || {turnKey:attackTurn(turnState)?.turnKey,attacks:0}),accuracy:true};
  // Stroke of Luck only follows a miss, including after a failed Homing Strike.
  const focusOutcome=stroke?"miss":outcome;
  const aim = attackFocus(sourceItem,targetItem,focus,focusOutcome,pcAttackOutcomesFor(attack).includes("miss"),attack);
  if (aim.reason) throw new Error(aim.reason);
  const missile = isMissileReturn(action.id) ? missileReturn(sourceItem, turnState) : null;
  if (isMissileReturn(action.id)) {
    if (missile?.action.id !== action.id || useReaction || monkMode || weaponCantrip || attackMode)
      throw new Error("Rilancio non disponibile come azione o nuova reazione.");
    monk.spend = true;
    monk.label = "Rilancio";
  }
  if (attack.area) throw new Error("Attacco ad area: registralo con le creature dell'area.");
  if (!pcAttackOutcomesFor(attack).includes(outcome))
    throw new Error(pcAttackSave(attack) ? "Scegli l'esito del tiro salvezza." : "Scegli l'esito dell'attacco.");
  // A leveled spell (lotto L4): checked against the live cast (pcAttackState.spellCast) and the caster's concentration.
  const spellPlan = attack.spell ? pcAttackSpellCastPlan({ attack, sourceItem, targetItem, spellCast, turnState, outcome }) : null;
  if (spellPlan && !spellPlan.ok) throw new Error(`${spellPlan.reason} Riapri l'attacco.`);
  if (spellPlan?.maximum) componentAmounts={...componentAmounts,c1:spellPlan.maximum};
  const boost=spellPlan?.firstOfCast && spellCast?.overchannel
    ? resolveOverchannel(sourceItem,getSpellDefinition(attack.spell.spellId),{phase:"cast",slotLevel:spellPlan.slotLevel},
      spellCast.overchannel,spellCast.overchannel.roll,attackInstanceId) : null;
  const [boostCost,backlash]=boost?.operations || [];
  const recharge=spellPlan?.firstOfCast && !spellPlan.readiedRelease
    ? transpositionRecharge(sourceItem,getSpellDefinition(attack.spell.spellId)) : null;
  // The release of a readied spell (lot T6d): a leveled spell's new cast, or a cantrip, held by the attacker off its turn.
  const readiedHold = spellPlan?.readiedRelease
    ? pcAttackReadiedRelease({ sourceItem, spellId: attack.spell.spellId, turnState })
    : attack.cantrip && !continuingBeam ? pcAttackReadiedRelease({ sourceItem, spellId: attack.cantrip.spellId, turnState }) : null;
  const castId=attack.cantrip?.spellId || weaponCantrip?.spellId ||
    (spellPlan?.firstOfCast && !spellPlan.fromActiveSpell && attack.spell?.spellId);
  if (castId && !continuingBeam && !readiedHold && !useReaction) {
    const war=warMagicTurn(sourceItem,turnState,getSpellDefinition(castId));
    if (war) monk.next=(attack.cantrip || weaponCantrip) && ["attack","surge"].includes(monkMode) && monk.next
      ? {...monk.next,...(war.warSpell ? {warSpell:war.warSpell} : {})} : war;
  }
  const rawFactor = pcAttackDamageFactor(attack, outcome, sourceItem.metadata?.[META_KEY]?.initiativeCard);
  const weakened = rawFactor==="full" && attack.id!==BOLT && weakenedWeapon(sourceItem,attack);
  const factor = weakened ? "half" : pcAttackTargetEvasion(attack, targetItem) ? evasionFactor(rawFactor) : rawFactor;
  const miss = factor === "zero";
  const riderRequests = Array.isArray(riders) ? riders : [];
  const extraRequests = Array.isArray(extras) ? extras : [];
  if (!extrasAllowedFor(attack, outcome) && (riderRequests.length || extraRequests.length))
    throw new Error(pcAttackSave(attack) ? "Gli extra valgono solo se il tiro salvezza fallisce." : "Gli extra al colpo valgono solo se l'attacco colpisce.");
  if (new Set(riderRequests.map((rider) => rider?.id)).size !== riderRequests.length) throw new Error("Lo stesso extra è indicato due volte.");
  if (extraRequests.length > MAX_PC_ATTACK_EXTRAS) throw new Error(`Al massimo ${MAX_PC_ATTACK_EXTRAS} componenti extra.`);
  const turn = attackTurn(turnState);
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  // Riders are checked against the live attacker, target and turn: the console may be stale.
  const furyHit=ATTACK_HITS.has(outcome) && sourceMeta.initiativeCard?.characterBuild?.some(c=>c.subclassId===ZEALOT);
  const markedHit=ATTACK_HITS.has(outcome) && sourceMeta.initiativeCard?.characterBuild?.some(c=>[HORIZON,SLAYER].includes(c.subclassId));
  const options = riderRequests.length || furyHit || markedHit ? riderOptionsFor(attack, { sourceItem, targetItem, turnState, monkMode, favoredFoe, spellCast }) : [];
  const dreadError=foeDamageError(foe,outcome,riderRequests,foeRoll) || markedDamage(options,outcome,riderRequests) || dreadDamage(monkMode,outcome,riderRequests);
  if (dreadError) throw new Error(dreadError);
  if (furyHit && options.some(o=>o.id===DIVINE_FURY && o.mandatory) && !riderRequests.some(r=>r?.id===DIVINE_FURY))
    throw new Error("Applica Furia Divina al primo colpo con arma.");
  const chosenRiders = riderRequests.map((request) => {
    const option = options.find((entry) => entry.id === request?.id);
    if (!option) throw new Error("Extra non disponibile per questo attaccante: riapri l'attacco.");
    if (!option.available) throw new Error(`${option.label}: ${option.reason} Riapri l'attacco.`);
    if (option.fixedAmount!=null && Number(request.amount)!==option.fixedAmount) throw new Error(fixedBonusError(request.id));
    if (!option.types.includes(request.type)) throw new Error(`${option.label}: tipo di danno non valido.`);
    const rollError=bondError(request,outcome) || (request.id===BLESSED_STRIKES && blessedRollError(request.amount,outcome==="critical")) ||
      swarmRollError(option,request.amount,outcome) || sneakRollError(option,request.amount,outcome) || huntRollError(request,outcome) || divineRollBlocker(option,request.amount,outcome==="critical");
    if (rollError) throw new Error(rollError);
    // A smite needs one of its slot levels; the bonus and the on-hit effect exist only where the rider has them.
    const slotLevel = option.slotLevels ? request.slotLevel : null;
    if (request.pact && (!option.pactLevel || option.pactLevel!==slotLevel)) throw new Error("Verifica il livello dello slot del Patto.");
    if (option.slotLevels && !option.slotLevels.includes(slotLevel)) throw new Error(`${option.label}: scegli il livello dello slot.`);
    if (request.bonus === true && !option.bonus) throw new Error(`${option.label}: bonus non previsto.`);
    if (request.onHit === true && !option.onHit) throw new Error(`${option.label}: effetto non previsto.`);
    const smiteError=smiteRollError(option,request,outcome);
    if (smiteError) throw new Error(smiteError);
    const bonus = option.smiteBonus ?? (request.bonus === true);
    const dice = slotLevel ? (bonus ? option.bonus.diceBySlot : option.diceBySlot)[slotLevel] : option.dice;
    return { id: option.id, type: request.type, amount: damageAmount(request.amount), option, slotLevel, pact:request.pact===true, bonus, onHit: request.onHit === true, dice };
  });
  if (spellPlan?.next && (chosenRiders.some(r=>r.id===AFFINITY) ||
      !spellPlan.firstOfCast && sourceMeta.pcAttackState?.spellCast?.affinityUsed))
    spellPlan.next.affinityUsed=true;
  if (spellPlan?.next && (chosenRiders.some(r=>r.id===EMPOWERED_EVOCATION) ||
      !spellPlan.firstOfCast && sourceMeta.pcAttackState?.spellCast?.evocationUsed))
    spellPlan.next.evocationUsed=true;
  const usedBond=chosenRiders.some(r=>r.id===ENHANCED_BOND);
  const bond=(usedBond || spellPlan?.next && !spellPlan.next.complete) && enhancedBondParent(sourceItem,META_KEY);
  if (bond && !usedBond && spellPlan?.next && !spellPlan.next.complete &&
      (spellPlan.firstOfCast || sourceMeta.pcAttackState?.spellCast?.bondAvailable===bond.parentEffectId) &&
      (attack.spell?.leap || attack.components.some(c=>c.type==="fire")))
    spellPlan.next.bondAvailable=bond.parentEffectId;
  const chosenExtras = extraRequests.map((request) => {
    if (!damageTypeSet.has(request?.type)) throw new Error("Tipo di danno non valido in una componente extra.");
    return { type: request.type, label: extraLabel(request.label), amount: damageAmount(request.amount) };
  });
  // A weapon cantrip (Booming Blade, Green-Flame Blade): only on a hit with a melee weapon the actor weaves it into.
  let woven = null;
  if (weaponCantrip && !(outcome==="miss" && missedBlade(action,sourceMeta.initiativeCard,monkMode,weaponCantrip))) {
    if (!DAMAGING_OUTCOMES.has(outcome)) throw new Error("Il trucchetto con l'arma vale solo se l'attacco colpisce.");
    const option = pcAttackWeaponCantripOptions(action, sourceMeta.initiativeCard).find((entry) => entry.spellId === weaponCantrip.spellId);
    if (!option) throw new Error("Trucchetto con l'arma non disponibile per questo attacco: riapri l'attacco.");
    let secondary = null;
    if (weaponCantrip.secondary) {
      if (!option.secondary) throw new Error(`${option.name}: nessuna seconda creatura.`);
      if (!secondaryItem || secondaryItem.id !== weaponCantrip.secondary.targetId) throw new Error("La seconda creatura non è più nella scena.");
      if (!isBossActionCreature(secondaryItem) || [sourceItem.id, targetItem.id].includes(secondaryItem.id))
        throw new Error("Scegli come seconda creatura un'altra creatura.");
      secondary = { item: secondaryItem, amount: damageAmount(weaponCantrip.secondary.amount) };
    }
    woven = { ...option, amount: option.dice.hit ? damageAmount(weaponCantrip.amount) : null, secondary };
  }
  const activationPlan = planPcAttackActivations({ requests: activations, monkMode, attack, outcome, sourceItem, targetItem, turnState, turn,
    attackInstanceId, chosenRiders, chosenExtras, secondaryItem, wovenSecondary: !!woven?.secondary, tempHpItems, burstItems,
    modeAmount, factor });
  const bonusManeuver=activationPlan.chosen.map(a=>getPcAttackActivation(a.id)).find(a=>a?.group==="manovra" && a.bonus);
  const jaws=turn && activationPlan.chosen.find(a=>getPcAttackActivation(a.id)?.biteId);
  if(jaws){
    if(bonusManeuver || monk.next?.bonus) throw new Error("Azione bonus già usata.");
    const bonus=monkBonusPlan(sourceItem,turnState,jaws.id);
    if(bonus?.reason) throw new Error(bonus.reason);
    monk.next={...(monk.next || bonus.next),bonus:bonus.next.bonus,immediate:false};
  }
  const wolfTrip=turn && activationPlan.chosen.some(a=>a.id===WOLF_TRIP);
  if (turn && activationPlan.chosen.some(a=>a.id===INSPIRING)) {
    if (bonusManeuver || wolfTrip || monk.next?.bonus) throw new Error("Azione bonus già usata.");
    const inspired=monkBonusPlan(sourceItem,turnState,INSPIRING);
    if (inspired?.reason) throw new Error(inspired.reason);
    if (inspired) monk.next={...(monk.next || inspired.next),bonus:inspired.next.bonus,immediate:false};
  }
  if (wolfTrip) {
    if (bonusManeuver || monk.next?.bonus) throw new Error("Azione bonus già usata.");
    const wolf=monkBonusPlan(sourceItem,turnState,WOLF_TRIP);
    if (wolf?.reason) throw new Error(wolf.reason);
    if (wolf) monk.next={...(monk.next || wolf.next),bonus:wolf.next.bonus,immediate:false};
  }
  if (bonusManeuver && turn) {
    const prior=sourceMeta.pcAttackState?.monkTurn;
    const state=monk.next || (prior?.turnKey===turn.turnKey ? prior : {turnKey:turn.turnKey,attacks:0});
    monk.next={...state,bonus:bonusManeuver.bonus,immediate:false};
  }
  // A monster's uses a day and recharge, on top of what the activations spent.
  const monsterSpend = planMonsterActionSpend({ action, sourceItem, card: sourceMeta.initiativeCard || {},
    state: activationPlan.stateChanged ? activationPlan.state : normalizeClassFeatureState(sourceMeta[CLASS_FEATURE_STATE_FIELD]) });
  if (drunkLuck && (!luckAvailable(sourceItem) || !pcAttackOutcomesFor(attack).includes("miss")))
    throw new Error("Fortuna dell’Ubriacone non disponibile.");
  const kiCost = (monk.spend ? 1 : 0) + (aim.ki || 0) + (drunkLuck ? 2 : 0);
  const soulError=soulAttackCost(sourceMeta[CLASS_FEATURE_STATE_FIELD],aim,focusOutcome,activationPlan.chosen);
  if (soulError) throw new Error(soulError);
  const guidedHit=!!aim.bladeRoll && focusOutcome==="hit";
  const planar=chosenRiders.some(r=>r.id===PLANAR) && planarBond(sourceMeta,targetItem.id,turn);
  const usedSurge=chosenRiders.some(r=>r.id===POWER_SURGE);
  const featureStateChanged = usedSurge || !!recharge || !!boostCost || monkMode==="priest" || !!foe.marking || !!planar || guidedHit || !!duelist || (!!stroke && !stroke.legend) || activationPlan.stateChanged || monsterSpend.changed || kiCost > 0 || !!monk.markBonus;
  let featureState = monsterSpend.changed ? monsterSpend.state : activationPlan.state;
  if (kiCost) {
    const card = sourceMeta.initiativeCard;
    const before = activationPlan.stateChanged || monsterSpend.changed ? featureState : sourceMeta[CLASS_FEATURE_STATE_FIELD];
    if ((monkSummary(card,before)?.current || 0) < kiCost) throw new Error("Ki insufficiente per le capacità scelte.");
    featureState = planClassFeatureResourceAdjustment(before, getClassFeatureResourcePool(KI_POOL),
      card.characterBuild, {delta:-kiCost}, card.abilityModifiers).state;
  }
  if (monkMode==="priest") {
    const card=sourceMeta.initiativeCard;
    featureState=planClassFeatureResourceAdjustment(featureState,warPriestPool,
      card.characterBuild,{delta:-1},card.abilityModifiers).state;
  }
  if (guidedHit) {
    const card=sourceMeta.initiativeCard;
    featureState=planClassFeatureResourceAdjustment(featureState,getClassFeatureResourcePool(SOUL_DICE),
      card.characterBuild,{delta:-1},card.abilityModifiers).state;
  }
  if (duelist) featureState=spendDuelist(sourceItem,featureState);
  if (stroke && !stroke.legend) featureState=spendStroke(sourceItem,featureState);
  if (monk.markBonus) {
    const card=sourceMeta.initiativeCard;
    featureState=planClassFeatureResourceAdjustment(featureState ?? sourceMeta[CLASS_FEATURE_STATE_FIELD],getClassFeatureResourcePool(MARK+"-usi"),
      card.characterBuild,{delta:-1},card.abilityModifiers).state;
  }
  if (foe.marking) featureState=spendFoe(featureState ?? sourceMeta[CLASS_FEATURE_STATE_FIELD],sourceMeta.initiativeCard);
  if (planar) featureState=planClassFeatureDeactivation(featureState ?? sourceMeta[CLASS_FEATURE_STATE_FIELD],planar.instanceId).state;
  if (usedSurge) {
    const card=sourceMeta.initiativeCard;
    featureState=planClassFeatureResourceAdjustment(featureState ?? sourceMeta[CLASS_FEATURE_STATE_FIELD],surgePool,
      card.characterBuild,{delta:-1},card.abilityModifiers).state;
  }
  // Merge the use with the slot in the same guarded patch, including on a miss.
  for (const cost of [boostCost,recharge]) if (cost)
    featureState=planClassFeatureResourceAdjustment(featureState ?? sourceMeta[CLASS_FEATURE_STATE_FIELD],
      cost.pool,cost.characterBuild,cost.adjustment).state;
  if (["attack","surge"].includes(monkMode) && featureStateChanged && kiActionTurn(sourceItem,turnState)
    && monkSummary(sourceMeta.initiativeCard,featureState).current < monkSummary(sourceMeta.initiativeCard,sourceMeta[CLASS_FEATURE_STATE_FIELD]).current) {
    monk.next.kiAction = true;
  }
  const amounts = componentAmounts && typeof componentAmounts === "object" ? componentAmounts : {};
  if (!miss && Object.keys(amounts).some((id) => !attack.components.some((component) => component.id === id)))
    throw new Error("Componente di danno sconosciuta.");
  const components = planarComponents(attackComponents(attack, chosenRiders, chosenExtras, woven?.amount !== null && woven ? woven : null, activationPlan.chosen),chosenRiders);
  if (wrath.component) components.push(wrath.component);
  if (spores.component) components.push(spores.component);
  const inputs = Object.fromEntries([
    ...(wrath.component ? [["order-wrath",wrath.amount]] : []),
    ...(spores.component ? [["symbiosis",spores.amount]] : []),
    ...attack.components.map((component) => [component.id, miss ? null : damageAmount(amounts[component.id])]),
    ...(woven && woven.amount !== null ? [[`w:${woven.spellId}`, woven.amount]] : []),
    ...chosenRiders.map((rider) => [`r:${rider.id}`, rider.amount]),
    ...activationPlan.chosen.filter((activation) => activation.option.damage).map((activation) => [`a:${activation.id}`, activation.amount]),
    ...chosenExtras.map((extra, index) => [`x${index + 1}`, extra.amount]),
  ]);
  // A monster's hit effect (fase 5, lotto 4): its save's damage joins the attack's, its conditions the attack's command.
  const thrallBonus=thrallDamage(sourceItem,attack);
  const revisedBonus=revisedWeaponBonus(sourceItem,targetItem,attack);
  if (!miss && (forge || revisedBonus || thrallBonus || attack.companionBonus || slayer.added || monk.markBonus || command.added || style.bonus || kensei.added || kensei.bonus)) {
    const id=attack.components[0].id;
    inputs[id]=Math.max(0,Number(inputs[id]) + revisedBonus + thrallBonus + (monk.markBonus || 0) + (command.added || 0) + kensei.added + kensei.bonus + forge + style.bonus + (slayer.added || 0) + (attack.companionBonus || 0));
  }
  if (ambush.double) doubleHit(inputs);
  const wards=new Map();
  // A critical hit keeps the full factor: the totals the GM enters already include the doubled dice.
  const reactionsOnTarget = miss ? [] : (Array.isArray(damageReactions) ? damageReactions : []);
  // Heavy Armor Master on the target (lot F7-3): the −3 before the reactions and the defenses, as the preview counts it.
  const heavy = !miss ? heavyArmorInputs(components, inputs, { item: targetItem, metaKey: META_KEY, weapon: pcAttackHeavyArmorWeapon(attack),
    ignoredTypes: ignoredDefenses }) : null;
  const defendedInputs = heavy?.inputs || inputs;
  const attackSource=pcAttackOutcomesFor(attack).includes("miss")?sourceItem:null;
  const protectedHit=graveAttack(attackSource,targetItem,META_KEY) || emissaryProtects(targetItem,sourceItem) || protectedByAncestors(attackSource,targetItem,META_KEY);
  const bypassedPhysical=pcAttackMagicIgnoredDefenses(attack,targetItem,reappliedDefenses);
  const damageComponents = [...defendedComponents(components, defendedInputs, factor, targetItem,
    protectedHit ? ignoredDefenses : [...ignoredDefenses,...bypassedPhysical],
    expectedDefenses, false, { source:sourceItem, attacker:attackSource, bypassedPhysical, spell: pcAttackSpellDamage(attack), reactions: reactionsOnTarget,
      bypass: pcAttackResistanceBypass(sourceItem, pcAttackSpellDamage(attack)), kept: reappliedDefenses,wards })];
  const hitPlan = pcAttackHitEffectPlan({ attack, outcome, hitEffect, targetItem, sourceItem, attackInstanceId, turnState, wards });
  if (hitPlan.blocker) throw new Error(hitPlan.blocker);
  damageComponents.push(...hitPlan.components);
  if (usedSurge && !damageComponents.some(c=>c.source?.kind==="weapon" && c.amount>0)) throw new Error(surgeDamageError);
  if (chosenRiders.some(r=>r.id===BLESSED_STRIKES) &&
    !damageComponents.some(c=>["weapon","cantrip"].includes(c.source?.kind) && c.amount>0)) throw new Error(blessedDamageError);
  if (activationPlan.chosen.some(a=>a.id===ORDER_WRATH)) {
    if (!damageComponents.some(c=>c.id==="r:"+ORDER_STRIKE && c.amount>0))
      throw new Error("Ira dell’Ordine richiede danni da Colpo Divino.");
    for (const pill of activationPlan.instancesByTarget[targetItem.id] || [])
      if (pill.effectId===ORDER_WRATH) pill.mechanics={...pill.mechanics,orderSide:graveSide(sourceMeta.attitude)};
  }
  if (activationPlan.chosen.some(a=>a.id===REND) && !damageComponents.some(c=>c.id==="r:"+SNEAK && c.amount>0))
    throw new Error("Squarciare la Mente richiede i danni del Furtivo.");
  if (activationPlan.secondary?.id===WAILS && !damageComponents.some(c=>c.id==="r:"+SNEAK && c.amount>0))
    throw new Error("Lamenti dalla Tomba richiede danni inflitti dal Furtivo.");
  const psiStrike=activationPlan.chosen.find(a=>a.id===STRIKE);
  if (psiStrike) {
    if (!damageComponents.some(c=>c.source?.kind==="weapon" && c.amount>0))
      throw new Error("Colpo Psionico richiede danni inflitti con l’arma.");
    if (psiStrike.save && !damageComponents.some(c=>c.source?.featureId===STRIKE && c.amount>0))
      throw new Error("Spinta Telecinetica richiede danni da forza di Colpo Psionico.");
  }
  // Why the damage is what it is (lot R3b): one line per reaction, for the History and the combat log.
  const damageReactionRecords = reactionsOnTarget.length
    ? adjustForDamageReactions({ components, inputs: defendedInputs, factor, reactions: reactionsOnTarget }).records
      .map((record) => ({ id: targetItem.id, ...record })) : [];
  const requestedDamage = guardianDamage(damageReactionRecords,targetItem.id,damageComponents.reduce((sum, component) => sum + component.amount, 0),damageComponents);
  if (activationPlan.chosen.some(a=>a.id===MORTAL_BULWARK) && !(requestedDamage>0))
    throw new Error("Baluardo dei Mortali richiede danni al bersaglio.");
  const smiteDamage=requestedDamage>0 && damageComponents.some(c=>c.id==="r:"+SMITE && c.amount>0);
  if (activationPlan.chosen.some(a=>a.id===INSPIRING) && !smiteDamage)
    throw new Error("Punizione Ispiratrice richiede danni inflitti da Punizione Divina.");
  if (!requestedDamage && chosenRiders.some(r=>r.id===HUNT)) throw new Error("Chiamata alla Caccia richiede danni.");
  const heavyArmorRecord = heavy?.reduction?.amount > 0 ? { name: HEAVY_ARMOR_MASTER_NAME, ...heavy.reduction }
    : heavy?.off ? { name: HEAVY_ARMOR_MASTER_NAME, off: true } : null;
  const targetMeta = targetItem.metadata?.[META_KEY] || {};
  let change = null;
  if (!miss) {
    if (!Number.isFinite(targetMeta.hp) || !Number.isFinite(targetMeta.hpMax)
        || targetMeta.hp < 0 || targetMeta.hpMax < 0) throw new Error("Il bersaglio non ha PF canonici validi.");
    change = calculateQuickHPChange({ value: requestedDamage, hp: targetMeta.hp, hpMax: targetMeta.hpMax, tempHp: targetMeta.tempHp,
      deathSaveDamage: takesDeathSaveDamage(targetMeta) });
  }
  // The second creature: Green-Flame Blade's fire, or an activation's die (Sweeping Attack, Slashing Flourish, Wails from
  // the Grave); its own defenses (as seen in the console) and HP.
  const activationSecondary = activationPlan.secondary;
  const secondaryItemUsed = woven?.secondary?.item || activationSecondary?.item || null;
  const secondaryComponents = woven?.secondary
    ? defendedComponents([{ id: "s1", type: woven.type, source: { kind: "cantrip", spellId: woven.spellId, name: woven.name } }],
      { s1: woven.secondary.amount }, "full", secondaryItemUsed, [], expectedSecondaryDefenses, false,
      { source:sourceItem, wards, spell: true, bypass: pcAttackResistanceBypass(sourceItem, true) })
    : activationSecondary
      ? defendedComponents([{ id: "s1", type: activationSecondary.type, source: { kind: "class-feature", featureId: activationSecondary.id,
        name: activationSecondary.option.label, activation: true } }], { s1: activationSecondary.amount }, "full", secondaryItemUsed, [], expectedSecondaryDefenses,
        false, { source:sourceItem, wards, bypass: pcAttackResistanceBypass(sourceItem, false) })
      : [];
  // Vampiric Touch: the caster regains half the spell's necrotic damage, after the target's defenses.
  const sourceHpMeta = sourceItem.metadata?.[META_KEY] || {};
  const spellNecrotic = spellPlan?.ok && attack.spell.casterHealRatio && !miss
    ? damageComponents.find((component) => component.id === "c1")?.amount || 0 : 0;
  // Vampiric Bite: the piercing damage dealt (after the target's defenses) heals the dhampir, or becomes its bonus pill.
  const bite = activationPlan.chosen.find((entry) => entry.applies && ["caster-heal", "self-bonus"].includes(entry.effect?.kind)) || null;
  const biteDamage = bite && !miss ? damageComponents.filter((component) => component.type === bite.effect.damageType)
    .reduce((sum, component) => sum + (Number(component.amount) || 0), 0) : 0;
  const naturalHeal=biteHealing(attack,sourceItem,turn,requestedDamage);
  const biteHeal = (bite?.effect?.kind === "caster-heal" ? biteDamage : 0)+naturalHeal;
  if (naturalHeal) activationPlan.notes.push("Morso · recuperi "+naturalHeal+" PF.");
  const casterHealChange = spellNecrotic > 0 && Number.isFinite(sourceHpMeta.hp) && Number.isFinite(sourceHpMeta.hpMax)
    ? spellCasterHealingChange({ damageChanges: [{ requested: spellNecrotic }], ratio: attack.spell.casterHealRatio,
      bonus: drainBonus(sourceHpMeta.initiativeCard,attack.spell.spellId,spellPlan.slotLevel), hp: sourceHpMeta.hp, hpMax: sourceHpMeta.hpMax, tempHp: sourceHpMeta.tempHp })
    : biteHeal > 0 && Number.isFinite(sourceHpMeta.hp) && Number.isFinite(sourceHpMeta.hpMax)
      ? spellCasterHealingChange({ damageChanges: [{ requested: biteHeal }], ratio: 1, hp: sourceHpMeta.hp, hpMax: sourceHpMeta.hpMax, tempHp: sourceHpMeta.tempHp })
      : null;
  const forced=activationPlan.chosen.some(a=>a.id===INFECTION && a.applies && a.choice?.id==="strike");
  const strike=forced ? planReactionSpend({casterId:targetItem.id,casterName:targetItem.name,
    conditions:targetMeta.conditions,initiativeState:turnState}) : null;
  const canStrike=forced && !strike.alreadyUsed && !hasEffectiveCondition(conditionInstancesOf(targetItem),"Incapacitato")
    && !hasEffectiveCondition(conditionInstancesOf(targetItem),"Morto") && change?.afterHP>0;
  if (forced) activationPlan.notes.push(canStrike
    ? "Furia Contagiosa · "+(strike.applies?"reazione segnata. ":"")+"Fai attaccare in mischia un’altra creatura visibile a scelta del Barbaro."
    : "Furia Contagiosa · attacco non disponibile. Verifica eventuali effetti a 0 PF.");
  const secondaryMeta = secondaryItemUsed?.metadata?.[META_KEY] || {};
  let secondaryChange = null;
  if (secondaryItemUsed) {
    if (!Number.isFinite(secondaryMeta.hp) || !Number.isFinite(secondaryMeta.hpMax) || secondaryMeta.hp < 0 || secondaryMeta.hpMax < 0)
      throw new Error("La seconda creatura non ha PF canonici validi.");
    secondaryChange = calculateQuickHPChange({ value: secondaryComponents.reduce((sum, component) => sum + component.amount, 0),
      hp: secondaryMeta.hp, hpMax: secondaryMeta.hpMax, tempHp: secondaryMeta.tempHp, deathSaveDamage: takesDeathSaveDamage(secondaryMeta) });
  }
  // Bursting Arrow: the die hits every creature the GM kept around the target, each with its own defenses and HP.
  const burstRows = (activationPlan.burst?.items || []).map((item) => {
    const meta = item.metadata?.[META_KEY] || {};
    if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax) || meta.hp < 0 || meta.hpMax < 0)
      throw new Error(`${item.name || item.id} non ha PF canonici validi.`);
    const components = defendedComponents([{ id: "b1", type: activationPlan.burst.type, source: { kind: "class-feature",
      featureId: activationPlan.burst.id, name: activationPlan.burst.option.label, activation: true } }],
    { b1: activationPlan.burst.amount }, "full", item, [], expectedBurstDefenses?.[item.id],false,{source:sourceItem,wards});
    return { item, meta, components, change: calculateQuickHPChange({ value: components.reduce((sum, component) => sum + component.amount, 0),
      hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp, deathSaveDamage: takesDeathSaveDamage(meta) }) };
  });
  for (const row of activationPlan.tempHp) {
    const prior=row.item.id===targetItem.id ? change : row.item.id===secondaryItemUsed?.id ? secondaryChange :
      row.item.id===sourceItem.id ? casterHealChange : burstRows.find(b=>b.item.id===row.item.id)?.change;
    if (prior?.changed) row.change=calculateQuickHPChange({mode:QUICK_HP_MODES.TEMP,value:row.amount,
      hp:prior.afterHP,hpMax:prior.hpMax,tempHp:prior.afterTempHp});
  }
  const sourceName = sourceItem.name || sourceItem.id;
  const targetName = targetItem.name || targetItem.id;
  // Only the uses of the current turn are kept: the field never grows past one turn.
  const newUses = turn ? chosenRiders.filter((rider) => rider.option.limit && (rider.id!==FOE || requestedDamage>0)).map((rider) => ({
    riderId: rider.id, turnKey: turn.turnKey, ...(rider.id===DREAD && dreadMode(monkMode)?{dreadMode:monkMode}:{}), ...(rider.option.limit.scope === "target" || (rider.id===SNEAK && suddenStrike(sourceMeta.initiativeCard)) ? { targetId: targetItem.id } : {}),
  })) : [];
  if (stroke?.legend) newUses.push({riderId:LEGEND,turnKey:turn.turnKey});
  if (naturalHeal) newUses.push({riderId:BITE,turnKey:turn.turnKey});
  const riderUses = [...currentRiderUses(sourceMeta, turn?.turnKey), ...newUses, ...activationPlan.uses];
  if (aimReady(sourceItem,turn?.turnKey) && pcAttackOutcomesFor(attack).includes("miss"))
    monk.next={...(monk.next || sourceMeta.pcAttackState.monkTurn),bonus:"aim",aimUsed:true};
  const state = {
    version: PC_ATTACK_STATE_VERSION,
    lastAttack: {
      ...(pcAttackMagicArrow(attack,sourceMeta.initiativeCard) && !attack.mode && !useReaction ? {magicArrow:true} : {}),
      ...(turn?.actorId===sourceItem.id && outcome==="miss" && !attack.mode && !attack.cantrip && !attack.spell &&
        !attack.spellAttack && !attack.source && !weaponCantrip && attack.id!==BOLT && !pcAttackSave(attack) &&
        getEnabledClassFeatureIds(sourceMeta.initiativeCard || {}).has(STALKER) ? {stalkerMiss:true} : {}),
      attackInstanceId, quickActionId: attack.id, targetId: targetItem.id, outcome, ...(attack.cantrip ? { spellId: attack.cantrip.spellId } : {}),
      ...(attack.spell ? { spellId: attack.spell.spellId } : {}), ...(turn ? { round: turn.round, turnKey: turn.turnKey } : {}),
    },
    ...carryTurn(sourceMeta,turn,monk.next),
    ...blessedState(sourceMeta,sourceItem.id,turnState,chosenRiders),
    ...(slayer.record?{monkTurn:{...(monk.next || (sourceMeta.pcAttackState?.monkTurn?.turnKey===slayer.turnKey
      ?sourceMeta.pcAttackState.monkTurn:{turnKey:slayer.turnKey,attacks:0})),foeSlayer:true}}:{}),
    ...(turn && activationPlan.chosen.some(a=>a.id===WHISPER_BLADES)?{whisperBladesRound:turn.round}:{}),
    ...(activationPlan.chosen.some(a=>a.id===SCOUT_AMBUSH)?{scoutFirstHit:attackInstanceId}:{}),
    ...(turn && !attack.mode && pcAttackOutcomesFor(attack).includes("miss") &&
        sourceMeta.initiativeCard?.characterBuild?.some(c=>c.classId==="barbaro" && c.level>=2)
      ? {firstAttackTurn:turn.turnKey} : {}),
    ...(riderUses.length ? { riderUses } : {}),
    // The cast still open: rays or darts left, or a pending leap. Any other attack closes it.
    ...(beam ? {spellCast:beam} : spellPlan?.next ? { spellCast: spellPlan.next } : {}),
  };
  const componentOf = (id) => damageComponents.find((component) => component.id === id);
  const hitType=type=>planar?"force":type;
  // A cantrip is named by the spell; its dice follow the attacker's character level.
  const actionName = attack.cantrip ? attack.cantrip.name : attack.spell ? attack.spell.name : attack.label;
  const cantripDice = pcAttackCantripDiceFor(attack, sourceMeta.initiativeCard, targetItem);
  const saveLabel = pcAttackSaveLabel(attack, sourceMeta.initiativeCard);
  const causality = {
    actor: { id: sourceItem.id, tokenId: sourceItem.id, name: sourceName, role: "attacker" },
    cause: { kind: PC_ATTACK_HISTORY_KIND, quickActionId: attack.id, actionName: actionName, attackInstanceId, range: attack.range,
      ...(attack.cantrip ? { spellId: attack.cantrip.spellId, spellName: attack.cantrip.name } : {}),
      ...(attack.spell ? { spellId: attack.spell.spellId, spellName: attack.spell.name, slotLevel: spellPlan.slotLevel } : {}) },
    action: { id: attack.id, label: actionName, ...(pcAttackSave(attack) ? {} : { attackOutcome: outcome }) },
    ...(foe.marking?{favoredFoe:targetItem.id}:{}),
    ...(!miss && thrallBonus?{thrallBonus}:{}),
    ...(!miss && revisedBonus?{revisedEnemy:revisedBonus}:{}),
    ...(slayer.record?{foeSlayer:slayer.record}:{}),
    ...(command.instanceId?{commandRoll:command.added}:{}),
    ...(!miss && style.bonus ? {fightingStyle:{id:attack.fightingStyle,bonus:style.bonus}} : {}),
    ...(!miss && forge ? {forge} : {}),
    ...(kensei.added || kensei.bonus || parryId || accuracy ? {kensei:{shotRoll,bonus:kensei.bonus,parryId,accuracy}} : {}),
    ...(ambush.record ? {assassin:ambush.record} : {}),
    ...(duelist ? {duelist:{from:"miss",to:stroke?"miss":outcome,advantage:true}} : {}),
    ...(stroke?.legend ? {legend:{from:"miss",to:outcome}} : stroke ? {stroke:{from:"miss",to:outcome}} : {}),
    ...(drunkLuck ? {drunkLuck:{ki:2}} : {}),
    ...(aim.ki || aim.bladeRoll ? {focus:aim} : {}),
    ...(monk.label ? { monk:{mode:monkMode,label:monk.label,ki:monk.spend ? 1 : 0} } : {}),
    attack: { range: attack.range, outcome, source: attack.cantrip ? "cantrip" : attack.spell ? "spell" : "weapon" },
    // A monster's attack with uses a day or a recharge: what it spent.
    ...(monsterSpend.spent.length ? { monster: { name: attack.label, spent: monsterSpend.spent } } : {}),
    // slotTracked turns true when pcAttackExecution.js spends the slot in the first registration's command.
    ...(attack.spell ? { spell: { spellId: attack.spell.spellId, name: attack.spell.name, level: attack.spell.level,
      ...(spellPlan.maximum ? {overchannel:true} : {}),
      slotLevel: spellPlan.slotLevel, dice: spellPlan.dice, type: attack.components[0].type, typeLabel: damageTypeLabel(attack.components[0].type),
      index: spellPlan.index, total: spellPlan.total, firstOfCast: spellPlan.firstOfCast, slotTracked: false, ...(spellPlan.pact ? { pact: true } : {}),
      ...(spellPlan.leap ? { leap: true } : {}), ...(spellPlan.leapPending ? { leapPending: true } : {}),
      ...(spellPlan.fromActiveSpell ? { fromActiveSpell: true, instanceId: spellPlan.instanceId } : {}),
      // A readied spell's release (lot T6d): its slot was spent at the hold, never again here.
      ...(spellPlan.readiedRelease ? { readiedRelease: { ...spellPlan.readiedRelease } } : {}),
      ...(casterHealChange?.changed ? { casterHeal: { amount: casterHealChange.requested, before: casterHealChange.hp, after: casterHealChange.afterHP } } : {}) } } : {}),
    // The hold this attack releases, for the log and the console (lot T6d).
    ...(readiedHold ? { readiedRelease: { instanceId: readiedHold.instanceId, spellId: readiedHold.spellId, name: readiedHold.name,
      ...(readiedHold.slotLevel ? { slotLevel: readiedHold.slotLevel } : {}) } } : {}),
    ...(attack.cantrip ? { cantrip: { ...attack.cantrip, ...(beam ? {castId:beam.castId,index:beam.index,total:beam.total,firstOfCast:!continuingBeam} : {}),
      ...(cantripDice ? { dice: cantripDice } : {}), ...(saveLabel ? { saveLabel } : {}) } } : {}),
    ...(pcAttackSave(attack) ? { save: { ability: pcAttackSave(attack), outcome, ...(factor === "half" && !attack.saveHalf ? { potentCantrip: true } : {}),
      ...(pcAttackSaveDC(attack, sourceMeta.initiativeCard) ? { dc: pcAttackSaveDC(attack, sourceMeta.initiativeCard) } : {}) } } : {}),
    ...(weakened ? {weakened:true} : {}),
    // An arrow that replaced the attack roll (Seeking): its name and the halving on a success.
    ...(attack.mode ? { mode: { id: attack.mode.id, label: attack.mode.label, kind: attack.mode.kind } } : {}),
    ...(turn ? { turn } : {}),
    ...(chosenRiders.length ? { riders: chosenRiders.map((rider) => ({
      featureId: rider.id, name: rider.option.label, ...(rider.dice ? { dice: rider.dice } : {}),
      type: hitType(rider.type), typeLabel: damageTypeLabel(hitType(rider.type)), inputAmount: rider.amount, amount: componentOf(`r:${rider.id}`).amount,
      ...(rider.option.limit ? { limit: { ...rider.option.limit } } : {}),
      // slotTracked turns true when pcAttackExecution.js spends the slot in the attack's command.
      ...(rider.slotLevel ? { slotLevel: rider.slotLevel, slotTracked: false } : {}),
      ...(rider.pact ? {pact:true} : {}),
      ...(rider.bonus ? { bonus: rider.option.bonus.label } : {}),
      ...(rider.onHit ? { condition: rider.option.onHit.condition } : {}),
    })) } : {}),
    ...(activationPlan.chosen.length ? { activations: activationPlan.chosen.map((activation) => ({
      featureId: activation.id, name: activation.option.label, ...(activation.option.group ? { group: activation.option.group } : {}),
      ...(activation.option.damage ? { ...(activation.option.dice ? { dice: activation.option.dice } : {}), type: hitType(activation.type),
        typeLabel: damageTypeLabel(hitType(activation.type)), inputAmount: activation.amount, amount: componentOf(`a:${activation.id}`).amount } : {}),
      ...(activation.choice ? { choice: { id: activation.choice.id, label: activation.choice.label } } : {}),
      ...(activation.save ? { save: { ability: activation.save.ability, label: activation.save.label,
        ...(activation.save.dc ? { dc: activation.save.dc } : {}), outcome: activation.saveOutcome } } : {}),
      ...(activation.effect ? { effect: { kind: activation.effect.kind, label: activation.effect.label,
        ...(activation.effect.self ? { self: true } : {}), applied: activation.applies } } : {}),
      ...(activation.tempHp ? { dice: activation.option.dice, total: activation.amount, tempHp: activation.tempHp.map((row) => ({
        // The temporary hit points before and after (CAP-TEMP: apart from the HP).
        targetId: row.item.id, name: row.item.name || row.item.id, amount: row.amount, before: row.change.tempHp, after: row.change.afterTempHp })) } : {}),
      ...(activation.spent.length ? { spent: activation.spent } : {}),
      ...(activation.option.rollBonus ? { rollBonus: activation.option.rollBonus } : {}),
      ...(activationSecondary?.id === activation.id ? { secondary: { targetId: activationSecondary.item.id,
        name: activationSecondary.item.name || activationSecondary.item.id } } : {}),
      ...(activationPlan.burst?.id === activation.id ? { burst: burstRows.map((row) => ({ targetId: row.item.id, name: row.item.name || row.item.id })) } : {}),
    })) } : {}),
    ...(chosenExtras.length ? { extras: chosenExtras.map((extra, index) => ({
      ...(extra.label ? { label: extra.label } : {}), type: hitType(extra.type), typeLabel: damageTypeLabel(hitType(extra.type)),
      inputAmount: extra.amount, amount: componentOf(`x${index + 1}`).amount,
    })) } : {}),
    ...(woven ? { weaponCantrip: { spellId: woven.spellId, name: woven.name, type: woven.type,
      ...(woven.dice.hit ? { dice: woven.dice.hit } : {}), ...(woven.dice.trigger ? { triggerDice: woven.dice.trigger } : {}),
      ...(woven.secondary ? { secondaryDice: woven.dice.secondary, secondaryTargetId: secondaryItemUsed.id } : {}) } } : {}),
    targets: [{
      id: targetItem.id, name: targetName, outcome, requestedDamage,
      ...(change ? { appliedHpDelta: change.delta } : {}),
      damageComponents: structuredClone(damageComponents),
    }, ...(secondaryItemUsed ? [{
      id: secondaryItemUsed.id, name: secondaryItemUsed.name || secondaryItemUsed.id, outcome: "secondary",
      requestedDamage: secondaryComponents.reduce((sum, component) => sum + component.amount, 0),
      appliedHpDelta: secondaryChange.delta, damageComponents: structuredClone(secondaryComponents),
    }] : []), ...burstRows.map((row) => ({
      id: row.item.id, name: row.item.name || row.item.id, outcome: "burst", requestedDamage: row.change.requested,
      appliedHpDelta: row.change.delta, damageComponents: structuredClone(row.components),
    }))],
  };
  const label = `${sourceName}: ${actionName} → ${targetName}` + (monk.label ? " · " + monk.label : "")
    + (aim.bladeRoll ? " · Colpi Guidati +"+aim.bladeRoll+(guidedHit?" (un dado)":" (dado conservato)") : "")
    + (aim.ki ? " · Mira "+aim.total+" → "+aim.corrected+" ("+aim.ki+" ki)" : "");
  // On-hit conditions (Eldritch Smite: Prono): standard pills, removed by hand, undone with the attack.
  const appliedAt = bossConditionAppliedAt(turnState);
  const conditions = chosenRiders.filter((rider) => rider.onHit).map((rider) => ({
    condition: rider.option.onHit.condition, featureId: rider.id,
    instanceId: bossGroupConditionInstanceId(attackInstanceId, rider.option.onHit.condition, targetItem.id),
  }));
  const mark = (outcome==="hit" || outcome==="critical") && !attack.cantrip && !attack.spell && !attack.mode
    && !attack.breath && !attack.monster && !attack.spellAttack && attack.id!==BOLT && getEnabledClassFeatureIds(sourceMeta.initiativeCard || {}).has(ELDRITCH_STRIKE);
  if (mark) conditions.push({
    condition:"Colpo Mistico",featureId:ELDRITCH_STRIKE,
    instanceId:bossGroupConditionInstanceId(attackInstanceId,ELDRITCH_STRIKE,targetItem.id),
    expiry:{mode:"turn-end",actor:"source",remaining:1,anchor:"next-turn"},
  });
  const spellSave = (attack.cantrip || (attack.spell && !attack.spell.fromActiveSpell)) && pcAttackSave(attack)
    && (outcome==="passed" || outcome==="failed");
  const otherReaction=!!readiedHold || !!weaponCantrip || activationPlan.chosen.some(a=>getPcAttackActivation(a.id)?.requires?.reaction);
  const opportunity=cavalierOpportunity({sourceItem,targetItem,attack,outcome,turnState,vigilant,useReaction,otherReaction});
  if (opportunity.length) causality.cavalier=opportunity.map(op=>op.options.effectId);
  if (activationPlan.follow) {
    const reaction=planReactionSpend({casterId:sourceItem.id,conditions:sourceMeta.conditions,initiativeState:turnState});
    if (otherReaction || useReaction || !reaction.applies || reaction.alreadyUsed) throw new Error("Reazione non disponibile.");
    opportunity.push(...reaction.operations);
  }
  if (avenger) {
    const reaction=planReactionSpend({casterId:sourceItem.id,conditions:sourceMeta.conditions,initiativeState:turnState});
    if (!useReaction || vigilant || otherReaction || hasReadiedAction(sourceMeta.conditions) || reaction.alreadyUsed ||
      !isOffTurn(turnState,sourceItem.id) || attack.range!=="melee" || attack.cantrip || attack.spell || attack.spellAttack ||
      !["hit","critical"].includes(outcome) || !getEnabledClassFeatureIds(sourceMeta.initiativeCard || {}).has(AVENGER))
      throw new Error("Vendicatore Implacabile richiede un attacco di opportunità a segno.");
    const move=buildPcNoOpportunityMutation({featureId:AVENGER,sourceItem,turnState,attackInstanceId});
    opportunity.push(...move.operations);
    causality.avenger=move.causality.turnAction;
  }
  const markReady=markTrigger(sourceItem,causality.targets.filter(t=>t.requestedDamage>0).map(t=>t.id),turnState);
  if (monk.markBonus) causality.markAttack={added:miss?0:monk.markBonus,confirmed:!monk.spentMark};
  const strikeRemoval = mark || spellSave ? spendEldritchMark(targetItem,sourceItem.id) : [];
  // A cantrip that deals its damage (hit, critical, failed save) also applies its pills; a half on a passed save
  // (Potent Cantrip) has "no other effect".
  const cantripOperations = DAMAGING_OUTCOMES.has(outcome)
    ? [...(attack.cantrip ? pcAttackCantripPillOperations({ attack, sourceItem, targetItem, attackInstanceId, appliedAt }) : []),
      // A leveled spell's pills on a hit (Guiding Bolt); Vampiric Touch's spell stays the panel's cast on the caster.
      ...(attack.spell && !attack.spell.fromActiveSpell ? pcAttackCantripPillOperations({ spellId: attack.spell.spellId, sourceItem, targetItem,
        attackInstanceId, appliedAt, slotLevel: spellPlan.slotLevel }) : []),
      // Booming Blade: its pill from the spell catalog, with the movement damage at this level in the detail and as data
      // (mechanics.movementDamage), for the movement reminder (CAP-LINK).
      ...(woven?.trigger ? pcAttackCantripPillOperations({ spellId: woven.spellId, sourceItem, targetItem, attackInstanceId, appliedAt })
        .map((operation) => operation.type !== "condition:add" ? operation : { ...operation, options: { ...operation.options,
          effectDetail: `${operation.options?.effectDetail || ""} Danni: ${woven.dice.trigger} da tuono.`.trim(),
          mechanics: { ...(operation.options?.mechanics || {}), movementDamage: { dice: woven.dice.trigger, type: "tuono" } } } }) : [])]
    : [];
  const cantripPills = cantripOperations.filter((operation) => operation.type === "condition:add").map((operation) => operation.conditionName);
  if (cantripPills.length && attack.cantrip) causality.cantrip = { ...causality.cantrip, pills: cantripPills };
  if (cantripPills.length && attack.spell) causality.spell = { ...causality.spell, pills: cantripPills };
  if (cantripPills.length && woven) causality.weaponCantrip = { ...causality.weaponCantrip, pills: cantripPills };
  // Activations: the class feature's pills (on the target, or on the attacker for a self effect) and a standard
  // condition (Trip Attack: Prono), only when the save fails or there is none.
  const activationConditions = activationPlan.conditions.map((entry) => ({ ...entry,
    instanceId: bossGroupConditionInstanceId(`${attackInstanceId}:${entry.featureId}`, entry.condition, targetItem.id) }));
  const bladeAction=turn && bladeActionMode(monkMode) && monk.next
    && sourceMeta.initiativeCard?.characterBuild?.some(c=>c.classId==="bardo" && c.level>=3)
    && getEnabledClassFeatureIds(sourceMeta.initiativeCard).has(FLOURISH);
  if (bladeAction && !conditionInstancesOf(sourceItem).some(c=>c.active!==false && c.effectId===FLOURISH)) {
    const speed=bladeSpeed(sourceItem,turn,attackInstanceId);
    (activationPlan.instancesByTarget[sourceItem.id] ??= []).push(speed);
    activationPlan.pillFeatureIds[speed.id]=FLOURISH;
  }
  const appliedConditions = [...conditions.map((entry) => ({ targetId: targetItem.id, ...entry, ...(appliedAt ? { appliedAt } : {}) })),
    ...activationConditions.map((entry) => ({ targetId: targetItem.id, ...entry, ...(appliedAt ? { appliedAt } : {}) })),
    ...Object.entries(activationPlan.instancesByTarget).flatMap(([targetId, instances]) => instances.map((instance) => ({
      targetId, condition: instance.condition, featureId: activationPlan.pillFeatureIds[instance.id] || "", instanceId: instance.id,
      ...(appliedAt ? { appliedAt } : {}) }))),
    ...cantripPills.map((condition) => ({ targetId: targetItem.id, condition, spellId: attack.cantrip?.spellId || attack.spell?.spellId || woven?.spellId,
      ...(appliedAt ? { appliedAt } : {}) }))];
  if (appliedConditions.length) causality.conditionsApplied = appliedConditions;
  // A condition with an expiry ends by itself (Open Hand: no reactions until the end of the monk's next turn); the
  // others are removed by hand.
  const conditionOperations = [...conditions, ...activationConditions].map((entry) => ({ type: "condition:add", targetIds: [targetItem.id], conditionName: entry.condition,
    instanceIds: { [targetItem.id]: entry.instanceId },
    options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", manualRemoval: !entry.expiry || entry.featureId===ELDRITCH_STRIKE,
      ...(entry.featureId===MORTAL_BULWARK+"-immune" || entry.featureId===MORTAL_BULWARK+"-banished" ? {effectId:entry.featureId} : {}),
      ...(entry.featureId===ELDRITCH_STRIKE ? {effectId:ELDRITCH_STRIKE,effectDetail:"Svantaggio al prossimo TS contro un incantesimo di "+sourceName+"."} : {}),
      expiry: entry.expiry ? { ...entry.expiry, ...(entry.expiry.actor === "source" ? { actorId: sourceItem.id } : {}) } : { mode: "manual" },
      ...(appliedAt ? { appliedAt } : {}) } }));
  // Vampiric Bite's bonus: a pill on the dhampir with the damage dealt, removed by hand after that roll.
  const biteBonusOperations = bite?.effect?.kind === "self-bonus" && biteDamage > 0 ? [{
    type: "condition:add", targetIds: [sourceItem.id], conditionName: "Bonus del morso",
    instanceIds: { [sourceItem.id]: bossGroupConditionInstanceId(`${attackInstanceId}:bite`, "Bonus del morso", sourceItem.id) },
    options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", manualRemoval: true, expiry: { mode: "manual" },
      displayLabel: `Bonus del morso +${biteDamage}`,
      effectDetail: `+${biteDamage} alla prossima prova di caratteristica o al prossimo tiro per colpire (Morso vampirico): togli la pill dopo quel tiro.` },
  }] : [];
  // Mobile, Fancy Footwork (lot F2-2): the target's opportunity attacks kept off the attacker, hit or miss.
  const noOpportunity = pcAttackNoOpportunityPlan({ attack, sourceItem, targetItem, turn: appliedAt, attackInstanceId });
  if (noOpportunity) causality.noOpportunity = { featureId: noOpportunity.featureId, name: noOpportunity.featureName,
    targetId: noOpportunity.targetId, condition: noOpportunity.condition, instanceId: noOpportunity.instanceId };
  // Maneuvering Attack (lot F2-3): the ally's pill and reaction, on a hit, in combat.
  const ally = activationPlan.ally;
  const allyPlan = ally && appliedAt && DAMAGING_OUTCOMES.has(outcome) ? {
    pill: noOpportunityPill({ moverItem: ally.item, sourceItem, targetItem, feature: { id: ally.id, name: ally.option.label }, turn: appliedAt,
      key: `${attackInstanceId}:ally-no-opportunity` }),
    reaction: planReactionSpend({ casterId: ally.item.id, casterName: ally.item.name || ally.item.id,
      conditions: ally.item.metadata?.[META_KEY]?.conditions, initiativeState: turnState }),
  } : null;
  if (allyPlan) causality.allyNoOpportunity = { featureId: ally.id, name: ally.option.label, allyId: ally.item.id,
    allyName: ally.item.name || ally.item.id, targetId: targetItem.id, condition: allyPlan.pill.condition, instanceId: allyPlan.pill.instanceId,
    reaction: allyPlan.reaction.operations.length > 0 };
  if (bite && biteDamage > 0) causality.vampiricBite = { mode: bite.effect.kind === "caster-heal" ? "heal" : "bonus", amount: biteDamage,
    ...(biteHeal > 0 && casterHealChange ? { before: casterHealChange.hp, after: casterHealChange.afterHP } : {}) };
  if (kensei.parry) {
    (activationPlan.instancesByTarget[sourceItem.id] ??= []).push(parryInstance(sourceItem,kensei.parry,attackInstanceId,turn));
  }
  if (monkMode === "flurry" && monk.spend) {
    const technique = flurryTechnique(sourceItem,attackInstanceId);
    if (technique) (activationPlan.instancesByTarget[sourceItem.id] ??= []).push(technique);
  }
  const activationPillOperations = Object.keys(activationPlan.instancesByTarget).length
    ? [{ type: "condition:add-instances", instancesByTarget: activationPlan.instancesByTarget }] : [];
  // CAP-LINK: Invisibility and Compelled Duel ended by this attack, in its own command (one Undo brings them back).
  // Skulker (lot F8-1): a ranged weapon's miss does not reveal the attacker.
  const skulkerMiss = attack.id !== BOLT && outcome === "miss" && attack.range === "ranged" && !attack.cantrip && !attack.spell
    && getEnabledClassFeatureIds(sourceMeta.initiativeCard).has("talento-appostato");
  const linkEnds = pcAttackLinkEnds({ sourceItem, targetItem, linkItems, keepHidden: skulkerMiss, damaged: !!change?.changed && change.requested > 0,
    melee: attack.range === "melee", attackRoll: !pcAttackSave(attack) && !attack.mode && attack.spell?.delivery !== "auto", saveForced: !!pcAttackSave(attack) });
  // A spell's pill spent by the hit (Absorb Elements' first melee hit) goes with it, its spell too, in the same command.
  for (const rider of chosenRiders) {
    const consumed = rider.option.consumes;
    if (consumed) linkEnds.push({ ...consumed, reason: `Usato con il colpo: ${rider.option.label}.` });
  }
  if (linkEnds.length) causality.linkEnds = linkEnds.map(({ itemId, spellId, featureId, condition, reason }) => ({ itemId, ...(spellId ? { spellId } : {}),
    ...(featureId ? { featureId } : {}), ...(condition ? { condition } : {}), reason }));
  // The ids whose pills the attack changes outside the damaged creatures (a self pill on the attacker, an ended link).
  const pillTargetIds = [...new Set([...Object.keys(activationPlan.instancesByTarget), ...linkEnds.map((end) => end.itemId)])];
  if (activationPlan.notes.length) causality.notes = [...activationPlan.notes];
  if (hitPlan.causality) causality.onHit = hitPlan.causality;
  damageReactionRecords.push(...wardRecords(wards));
  if (damageReactionRecords.length) causality.damageReactions = structuredClone(damageReactionRecords);
  // Why the damage is 3 less, or that the GM took the feat off (lot F7-3).
  if (heavyArmorRecord) causality.heavyArmor = heavyArmorRecord;
  return {
    change, damageComponents, causality,
    ...(canStrike?{forcedAttack:{id:targetItem.id,name:targetItem.name}}:{}),
    followUps: [...pcAttackFollowUps(sourceMeta.initiativeCard, chosenRiders, activationPlan.chosen.map((activation) => activation.id),
      { attack, outcome, targetDown: !!change && targetMeta.hp > 0 && change.afterHP === 0,
        canInspire:smiteDamage && !monk.next?.bonus && !monkBonusPlan(sourceItem,turnState,INSPIRING)?.reason &&
          activationResources(getPcAttackActivation(INSPIRING),sourceMeta.initiativeCard,
            normalizeClassFeatureState(featureStateChanged?featureState:sourceMeta[CLASS_FEATURE_STATE_FIELD])).every(r=>r.unlimited || r.current>=r.amount) }), ...activationPlan.notes],
    // Temporary hit points (Inspiring Smite): their own projections after the commit (no concentration warnings).
    tempHpChanges: activationPlan.tempHp.filter((row) => row.change.changed).map((row) => ({ item: row.item, change: row.change })),
    labelTargetIds: [...new Set([...pillTargetIds,...(canStrike?[targetItem.id]:[]),...(markReady.length?[sourceItem.id]:[]),...(monk.spentMark?[targetItem.id]:[]),...opportunity.flatMap(op=>op.targetIds || []), ...(activationConditions.length || mark || strikeRemoval.length ? [targetItem.id] : []),
      ...(command.instanceId || biteBonusOperations.length || readiedHold || noOpportunity ? [sourceItem.id] : []), ...(allyPlan ? [ally.item.id] : []),
      ...hitPlan.labelTargetIds])],
    ...(secondaryItemUsed ? { secondaryChange, secondaryItem: secondaryItemUsed } : {}),
    // The creatures of Bursting Arrow: their own post-damage projections after the commit.
    burstChanges: burstRows.filter((row) => row.change.changed).map((row) => ({ item: row.item, change: row.change })),
    // Vampiric Touch's healing of the caster: its own projection after the commit (no concentration warnings).
    ...(casterHealChange?.changed ? { casterHealChange: { item: sourceItem, change: casterHealChange } } : {}),
    ...(backlash ? {overchannelDamage:{item:sourceItem,change:boost.change}} : {}),
    operations: [...(backlash ? [backlash] : []), ...(change?.changed || secondaryChange?.changed || activationPlan.tempHp.some((row) => row.change.changed)
      || burstRows.some((row) => row.change.changed) || casterHealChange?.changed ? [{ type: "hp:set", updates: inspiringHpUpdates([
      ...(change?.changed ? [{
        itemId: targetItem.id, hp: change.afterHP, hpMax: change.hpMax, tempHp: change.afterTempHp,
        // A critical hit on a PC at 0 HP: two death save failures.
        hpIntent: { mode: "damage", amount: change.requested, eventId: attackInstanceId,
          ...(outcome === "critical" && change.deathSaveDamage ? { critical: true } : {}) },
        expectedHP: bossMetadataSnapshot(targetMeta, "hp"), expectedHPMax: bossMetadataSnapshot(targetMeta, "hpMax"),
      }] : []),
      ...(secondaryChange?.changed ? [{
        itemId: secondaryItemUsed.id, hp: secondaryChange.afterHP, hpMax: secondaryChange.hpMax, tempHp: secondaryChange.afterTempHp,
        hpIntent: { mode: "damage", amount: secondaryChange.requested, eventId: attackInstanceId },
        expectedHP: bossMetadataSnapshot(secondaryMeta, "hp"), expectedHPMax: bossMetadataSnapshot(secondaryMeta, "hpMax"),
      }] : []),
      ...burstRows.filter((row) => row.change.changed).map((row) => ({
        itemId: row.item.id, hp: row.change.afterHP, hpMax: row.change.hpMax, tempHp: row.change.afterTempHp,
        hpIntent: { mode: "damage", amount: row.change.requested, eventId: attackInstanceId },
        expectedHP: bossMetadataSnapshot(row.meta, "hp"), expectedHPMax: bossMetadataSnapshot(row.meta, "hpMax"),
      })),
      ...activationPlan.tempHp.filter((row) => row.change.changed).map((row) => ({
        itemId: row.item.id, hp: row.change.afterHP, hpMax: row.change.hpMax, tempHp: row.change.afterTempHp,
        hpIntent: { mode: QUICK_HP_MODES.TEMP, amount: row.change.requested, eventId: attackInstanceId },
        expectedHP: bossMetadataSnapshot(row.item.metadata?.[META_KEY] || {}, "hp"),
        expectedHPMax: bossMetadataSnapshot(row.item.metadata?.[META_KEY] || {}, "hpMax"),
      })),
      // One write for the caster in the same command, as the boss's drain: the target is never the caster.
      ...(casterHealChange?.changed ? [{
        itemId: sourceItem.id, hp: casterHealChange.afterHP, hpMax: casterHealChange.hpMax, tempHp: casterHealChange.afterTempHp,
        hpIntent: { mode: QUICK_HP_MODES.HEAL, amount: casterHealChange.requested, eventId: attackInstanceId },
        expectedHP: bossMetadataSnapshot(sourceHpMeta, "hp"), expectedHPMax: bossMetadataSnapshot(sourceHpMeta, "hpMax"),
      }] : []),
    ]) }] : []), ...(canStrike?strike.operations:[]), ...opportunity, ...markReady, ...strikeRemoval, ...wardOperations(wards), ...conditionOperations, ...hitPlan.operations,
    ...graveHit(attackSource,targetItem,META_KEY,outcome),
    ...(wrath.removals ? [{type:"condition:remove-instances",removals:wrath.removals}] : []),
    ...(pcAttackOutcomesFor(attack).includes("miss") ? hunterDefenseOperations(sourceItem,targetItem,appliedAt,outcome,attackInstanceId) : []),
    ...(conditionOperations.length || hitPlan.operations.length ? [{ type: "condition:automate", subjectIds: [targetItem.id] }] : []), ...cantripOperations,
    ...(activationPlan.removals || []), ...activationPillOperations, ...biteBonusOperations, ...(noOpportunity ? [noOpportunity.operation] : []),
    ...(allyPlan ? [allyPlan.pill.operation, ...allyPlan.reaction.operations] : []),
    ...(foe.marking?foeOperations(sourceItem,targetItem,attackInstanceId,appliedAt):[]),
    ...(planar?[{type:"condition:remove-parent-effects",parentEffectIds:[planar.instanceId],conditionTypes:["class-feature"]}]:[]),
    ...(monk.spentMark ? [{type:"condition:remove-instances",removals:[{itemId:targetItem.id,instanceId:monk.spentMark}]}] : []),
    ...(command.instanceId ? [{ type:"condition:remove-instances", removals:[{itemId:sourceItem.id,instanceId:command.instanceId}] }] : []),
    ...(missile ? [{ type:"condition:remove-instances", removals:[{itemId:sourceItem.id,instanceId:missile.instanceId}] }] : []),
    ...(linkEnds.length ? [{ type: "condition:remove-instances", removals: linkEnds.map(({ itemId, instanceId }) => ({ itemId, instanceId })) }] : []),
    // The release ends the hold (lot T6d): its concentration broken by its instance takes its record and its pill, hit
    // or miss, as the spell panel's release does; one Undo brings the hold back.
    ...(readiedHold ? [{ type: "concentration:break", casterIds: [sourceItem.id], reference: readiedHold.instanceId, reason: "readied-release" }] : [])],
    options: {
      commandId: attackInstanceId, correlationId: attackInstanceId, sourceId: sourceItem.id,
      targetIds: [...new Set([targetItem.id, ...(backlash?[sourceItem.id]:[]), ...(markReady.length?[sourceItem.id]:[]), ...opportunity.flatMap(op=>op.targetIds || []), ...(secondaryItemUsed ? [secondaryItemUsed.id] : []), ...pillTargetIds,
        ...burstRows.map((row) => row.item.id), ...(command.instanceId || casterHealChange?.changed || biteBonusOperations.length || readiedHold || noOpportunity
          ? [sourceItem.id] : []), ...(allyPlan ? [ally.item.id] : [])])],
      kind: PC_ATTACK_HISTORY_KIND, label,
      // The quick action read from the attacker's card, and the defenses read from the target's card,
      // must still be the ones at commit.
      metadataPatches: [
        { id: sourceItem.id, fields: {
          initiativeCard: { mode: "assert", expected: bossMetadataSnapshot(sourceMeta, "initiativeCard") },
          [PC_ATTACK_STATE_FIELD]: { value: state, expected: bossMetadataSnapshot(sourceMeta, PC_ATTACK_STATE_FIELD) },
          ...(pcAttackOutcomesFor(attack).includes("miss") && !attack.mode &&
              sideOf(sourceItem)!=="neutral" && sideOf(targetItem)!=="neutral" && sideOf(sourceItem)!==sideOf(targetItem)
            ? rageActivityFields(sourceItem.id,sourceMeta,turnState) : {}),
          ...((naturalAttack(attack.id) || stroke?.legend || spores.component) && !featureStateChanged ? {[CLASS_FEATURE_STATE_FIELD]:{mode:"assert",
            expected:bossMetadataSnapshot(sourceMeta, CLASS_FEATURE_STATE_FIELD)}} : {}),
          ...(spores.component ? {tempHpSource:{mode:"assert",expected:bossMetadataSnapshot(sourceMeta,"tempHpSource")}} : {}),
          ...(usedSurge || usedBond || chosenRiders.some(r=>r.id===SONG_VICTORY) || spores.component || activationPlan.follow || activationPlan.chosen.some(a=>a.id===SLASH) ? {conditions:{
            mode:"assert",expected:bossMetadataSnapshot(sourceMeta,"conditions")}} : {}),
          ...(activationPlan.phantomTrinkets ? {phantomTrinkets:{mode:"set",
            expected:bossMetadataSnapshot(sourceMeta,"phantomTrinkets"),value:activationPlan.phantomTrinkets}} : {}),
          // The resources the activations spent and their active instances: the field the card's activation writes.
          ...(featureStateChanged ? { [CLASS_FEATURE_STATE_FIELD]: { value: featureState,
            expected: bossMetadataSnapshot(sourceMeta, CLASS_FEATURE_STATE_FIELD) } } : {}),
        } },
        ...(usedBond && bond ? [{id:bond.mechanics.wildfireId,fields:{wildfireSpirit:{mode:"assert",
          expected:{present:true,value:{sourceId:sourceItem.id,instanceId:bond.parentEffectId}}}}}] : []),
        ...(foe.marking || foe.active ? foeGuards(sourceItem,targetItem,bossMetadataSnapshot) : []),
        ...(planar || chosenRiders.some(r=>r.id===PREY) ? [{id:targetItem.id,fields:{conditions:{
          mode:"assert",expected:bossMetadataSnapshot(targetItem.metadata[META_KEY],"conditions")}}}] : []),
        ...(change?.changed ? [targetProfileAssert(targetItem)] : []),
        ...(secondaryChange?.changed ? [targetProfileAssert(secondaryItemUsed)] : []),
        ...burstRows.filter((row) => row.change.changed && row.item.id !== sourceItem.id).map((row) => targetProfileAssert(row.item)),
      ],
      // A use counted per turn belongs to the turn the GM saw: a turn change before the commit refuses it.
      ...(bladeAction || (planar || foe.marking) && turn || newUses.length || activationPlan.uses.length || activationPlan.chosen.some(a=>a.id===SCOUT_AMBUSH) || opportunity.length || wolfTrip || jaws || monk.markBonus || ((naturalAttack(attack.id) || isBlade(attack.id)) && turn) || monkMode?.startsWith("rapid") || monkMode==="sudden" || monkMode==="curve" || hunterModes.includes(monkMode) || monkMode==="horde" || monkMode==="giant-killer" || monkMode==="soul-vengeance" || monkMode==="slayer-counter" || monkMode==="companion" || monkMode==="with-companion" || distantMode(monkMode) || monk.next?.distant || monk.next?.distantSurge || dreadMode(monkMode) || monkMode==="stalker" || monkMode?.startsWith("ua-") || slayer.record ? { sceneMetadataPreconditions: [
        { key: STATE_KEY, field: "round", value: turnState?.round },
        { key: STATE_KEY, field: "current", value: turnState?.current },
        ...(jaws?[{key:STATE_KEY,field:"order",value:turnState.order}]:[]),
      ] } : {}),
      history: { kind: PC_ATTACK_HISTORY_KIND, label, payload: { causality, damageComponents: structuredClone(damageComponents),
        ...(damageReactionRecords.length ? { damageReactions: structuredClone(damageReactionRecords) } : {}),
        // The cantrip's on-hit effect is not applied yet: it is recorded as the part the GM resolves by hand.
        ...(DAMAGING_OUTCOMES.has(outcome) && attack.cantrip?.effectNote ? { manualRemainder: attack.cantrip.effectNote }
          : hitPlan.manual ? { manualRemainder: hitPlan.manual } : {}) } },
    },
  };
}

// CAP-LINK: the links an attack ends (2014 texts). The spell is read from the instance on the token (the pill's parent),
// never from the pill's name: "Invisibile" also comes from Greater Invisibility and other effects, which go on.
const SPELLS_FIELD = `${ID}/spells`;
function linkedSpellPills(item, spellId) {
  const meta = item?.metadata?.[META_KEY] || {};
  const instanceIds = new Set((Array.isArray(meta[SPELLS_FIELD]) ? meta[SPELLS_FIELD] : [])
    .filter((entry) => entry?.spellId === spellId).map((entry) => String(entry?.instanceId || "")).filter(Boolean));
  return conditionInstancesOf(item).filter((instance) => instance?.active !== false && instance?.id
    && instanceIds.has(String(instance?.parentEffectId || "")));
}
function attitudeSide(item) {
  const attitude = String(item?.metadata?.[META_KEY]?.attitude || "neutral").toLocaleLowerCase("it");
  return attitude === "enemy" ? "enemy" : attitude === "pc" || attitude === "ally" ? "friendly" : "neutral";
}
// Invisibility and Sanctuary end for their bearer who attacks or casts (any registration of the console); Compelled Duel ends when
// its caster attacks another creature, or when a creature friendly to the caster damages the duel's target.
// attackRoll (lot T2 of docs/STUDIO_AZIONI_DI_TURNO.md): an attack roll also ends its attacker's Hidden, and spends the
// target's pill that gives it advantage (Help, Distracting Strike, Guiding Bolt: attackAdvantagePillsCore.js).
// saveForced (lot T4c): the attack asks a saving throw (Psychic Veil ends on damage or on a save forced, not on a miss).
// keepHidden (Skulker, lot F8-1 of docs/STUDIO_TALENTI.md, decision P5): a ranged weapon's miss leaves Nascosto.
export function pcAttackLinkEnds({ sourceItem, targetItem, linkItems = [], damaged = false, attackRoll = false, saveForced = false,
  keepHidden = false, melee = false } = {}) {
  const ends = linkedSpellPills(sourceItem, "invisibility").map((instance) => ({ itemId: sourceItem.id, instanceId: instance.id,
    spellId: "invisibility", reason: "Ha attaccato o lanciato un incantesimo." }));
  for (const operation of endSurgeVeil(sourceItem)) {
    for (const removal of operation.removals) ends.push({...removal,condition:"Invisibile",reason:"Ha attaccato o lanciato un incantesimo."});
  }
  // Sanctuary (CAP-REACTION) ends when the warded creature attacks or casts a spell on an enemy.
  ends.push(...linkedSpellPills(sourceItem, "sanctuary").map((instance) => ({ itemId: sourceItem.id, instanceId: instance.id,
    spellId: "sanctuary", reason: "Ha attaccato." })));
  // A species trait's pill that ends when its bearer attacks (Hidden Step, speciesTraitCore.js); a class's «Invisibile»
  // (lot T4c, classFeatureCatalog.js), Psychic Veil's only when the attack deals damage or forces a save.
  for (const instance of conditionInstancesOf(sourceItem)) {
    if (attackRoll && melee && instance?.active !== false && instance?.effectId === SHADOW_STEP && instance.id)
      ends.push({itemId:sourceItem.id,instanceId:instance.id,featureId:SHADOW_STEP,reason:"Primo attacco in mischia con vantaggio."});
    const endsOnAttack = instance?.active !== false && instance?.id ? getClassFeatureDefinition(instance.effectId)?.endsOnAttack : null;
    if (!endsOnAttack || (endsOnAttack === "damage-or-save" && !damaged && !saveForced)) continue;
    ends.push({ itemId: sourceItem.id, instanceId: instance.id, featureId: instance.effectId,
      reason: endsOnAttack === "damage-or-save" ? (damaged ? "Ha inflitto danni." : "Ha imposto un tiro salvezza.") : "Ha attaccato." });
  }
  if (attackRoll || damaged || saveForced) ends.push(...beguileEnds(targetItem,sourceItem.id));
  const byId = new Map([...(Array.isArray(linkItems) ? linkItems : []), targetItem, sourceItem].filter((item) => item?.id).map((item) => [item.id, item]));
  ends.push(...whisperEnds(targetItem,sourceItem,{attackRoll,damaged,allied:id=>
    sideOf(sourceItem)!=="neutral" && sideOf(byId.get(id))===sideOf(sourceItem)}));
  if (attackRoll) {
    for (const c of conditionInstancesOf(targetItem)) {
      if (c?.active!==false && c?.id && c.effectId===PERFORMANCE && c.sourceId===sourceItem.id)
        ends.push({itemId:targetItem.id,instanceId:c.id,featureId:PERFORMANCE,reason:"Il Bardo ha attaccato la creatura affascinata."});
    }
    if (!keepHidden) ends.push(...hiddenPills(sourceItem).map((instance) => ({ itemId: sourceItem.id, instanceId: instance.id, condition: instance.condition,
      reason: "Ha attaccato: non è più nascosto." })));
    ends.push(...consumedAdvantagePills({ attackerItem: sourceItem, targetItem, items: [...byId.values()] }).map(({ instance, name }) => ({
      itemId: targetItem.id, instanceId: instance.id, condition: instance.condition, reason: `Vantaggio usato: ${name}.` })));
  }
  for (const item of byId.values()) {
    for (const instance of linkedSpellPills(item, "phb2014-duello-obbligato")) {
      const casterId = String(instance.sourceId || "");
      if (casterId === sourceItem.id && item.id !== targetItem.id) {
        ends.push({ itemId: item.id, instanceId: instance.id, spellId: "phb2014-duello-obbligato", reason: "Il caster ha attaccato un'altra creatura." });
      } else if (item.id === targetItem.id && casterId && casterId !== sourceItem.id && damaged) {
        const caster = byId.get(casterId);
        if (caster && attitudeSide(caster) !== "neutral" && attitudeSide(caster) === attitudeSide(sourceItem))
          ends.push({ itemId: item.id, instanceId: instance.id, spellId: "phb2014-duello-obbligato", reason: "Una creatura alleata del caster ha danneggiato il bersaglio." });
      }
    }
  }
  return ends;
}

// Phase 3A: the activations chosen for this attack, checked against the live attacker, target and turn, and planned
// with the class feature's own pure functions. Returns the damage rows, the new classFeatureState (resources spent,
// active instances), the pills by creature, the standard conditions, the notes and the per-turn uses.
// Poisoner's potent poison (lot F7-1): no damage when the target passes the save; the amount counts as 0 (no number
// asked), in the preview and the commit alike. strip: drop the option again (the commit keeps the request's own shape).
function passedSaveNoDamage(request, strip = false) {
  const zero = request?.option?.damageOnFailedSave && request.saveOutcome === "passed"
    || request?.id===INFECTION && request.choice==="strike";
  const { option, ...rest } = request || {};
  const next = zero ? { ...request, amount: 0 } : request;
  if (!strip) return next;
  return zero ? { ...rest, amount: 0 } : rest;
}

function planPcAttackActivations({ requests = [], monkMode = "", attack, outcome, sourceItem, targetItem, turnState, turn, attackInstanceId, chosenRiders, chosenExtras,
  secondaryItem = null, wovenSecondary = false, tempHpItems = [], burstItems = [], modeAmount = null, factor = "full" }) {
  const list = Array.isArray(requests) ? requests : [];
  const empty = { chosen: [], state: null, stateChanged: false, instancesByTarget: {}, pillFeatureIds: {}, conditions: [], notes: [], uses: [],
    secondary: null, tempHp: [], burst: null, ally: null };
  const automatic=turn && ATTACK_HITS.has(outcome) && (featureActive(sourceItem,"barbaro-ira",turnState?.round) ||
    (turn.round===1 && getEnabledClassFeatureIds(sourceItem.metadata?.[META_KEY]?.initiativeCard || {}).has(SCOUT_AMBUSH)));
  if (!list.length && !attack.mode && !automatic) return empty;
  if (list.length && !ATTACK_ROLL_OUTCOMES.has(outcome)) throw new Error("Le attivazioni richiedono un tiro per colpire.");
  if (new Set(list.map((request) => request?.id)).size !== list.length) throw new Error("La stessa attivazione è indicata due volte.");
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const card = sourceMeta.initiativeCard || {};
  const sourceName = sourceItem.name || sourceItem.id;
  const options = activationOptionsFor(attack, { masterDice:list.filter(a=>a?.masterDie).map(a=>a.id), monkMode, sourceItem, targetItem, turnState, outcome, riderIds: chosenRiders.map((rider) => rider.id),
    damageTypes: [...chosenRiders, ...chosenExtras].map((entry) => entry.type).filter(Boolean) });
  const groups = new Set();
  const originalState = normalizeClassFeatureState(sourceMeta[CLASS_FEATURE_STATE_FIELD]);
  let state = originalState;
  const result = { ...empty, chosen: [] };
  // The arrow that replaced the attack roll (Seeking): a use of Arcane Shot, one per turn, and its die as a component
  // (halved with the rest on a passed save; none recorded when the save makes it zero).
  if (attack.mode) {
    const spend = planModeSpend({ attack, sourceItem, turnState, turn, state });
    state = spend.state;
    result.uses.push(...spend.uses);
    const deals = factor !== "zero";
    if (deals && !validAmount(modeAmount)) throw new Error(`Inserisci il danno di ${spend.option.label}.`);
    result.chosen.push({ id: spend.option.id, option: { ...spend.option, damage: deals }, applies: true, spent: spend.spent, save: null, effect: null,
      choice: null, saveOutcome: null, mode: true, ...(deals ? { type: spend.option.types[0], amount: damageAmount(modeAmount) } : {}) });
  }
  const firstHits=automatic?options.filter(o=>o.automatic && !list.some(r=>r.id===o.id)).map(o=>({id:o.id})):[];
  for (const original of [...list,...firstHits]) {
    const option = wailsOption(options.find((entry) => entry.id === original?.id),original);
    const request = passedSaveNoDamage({ ...original, option }, true);
    if (infectionError(request)) throw new Error(infectionError(request));
    const base = getPcAttackActivation(request?.id);
    const payTrinket=option?.id===WAILS && request.trinketId;
    const alternate=rendCost(base?.id,state);
    const activation = alternate ? {...base,cost:alternate} : payTrinket || option?.masterDie ? {...base,cost:[]} : base?.id===HARM ? mercyActivation(base,card,monkMode) : base;
    if (!activation || !option) throw new Error("Attivazione non disponibile per questo attaccante: riapri l'attacco.");
    if (!option.available) throw new Error(`${option.label}: ${option.reason} Riapri l'attacco.`);
    if (flourishError(option,request,outcome)) throw new Error(flourishError(option,request,outcome));
    if (wailsError(option,request)) throw new Error(wailsError(option,request));
    if (payTrinket) {
      result.phantomTrinkets=soulTrinkets(sourceMeta).filter(t=>t.id!==request.trinketId);
      result.notes.push("Lamenti dalla Tomba · pegno distrutto al posto dell’uso.");
    }
    if (option.group && groups.has(option.group)) throw new Error(`${option.label}: ${option.groupLabel}.`);
    if (option.group) groups.add(option.group);
    if (option.types.length && !option.types.includes(request.type)) throw new Error(`${option.label}: tipo di danno non valido.`);
    // A choice (Open Hand Technique) brings its own save and effect.
    const choice = option.choices ? option.choices.find((entry) => entry.id === (request.choice || (option.id===STRIKE?"solo":""))) || null : null;
    if (option.id===STRIKE && request.choice && !choice) throw new Error("Spinta Telecinetica richiede Adepto Telecinetico.");
    if (option.choices && !choice) throw new Error(`${option.label}: scegli l'effetto.`);
    const save = choice ? choice.save : option.save;
    const effect = choice ? choice.effect : option.effect;
    if (save && !PC_ATTACK_SAVE_OUTCOMES.includes(request.saveOutcome)) throw new Error(`${option.label}: scegli l'esito del tiro salvezza.`);
    // Inspiring Smite: the total rolled, shared among the creatures the GM picks (not the creatures the attack damages).
    if (option.burst) {
      const reason = burstBlocker(option, request, { items: burstItems, targetItem, secondaryItem });
      if (reason) throw new Error(reason);
      result.burst = { id: activation.id, option, type: request.type, amount: damageAmount(request.amount),
        items: (request.burstTargetIds || []).map((id) => burstItems.find((item) => item.id === id)) };
    }
    if (option.tempHp) {
      const reason = tempHpBlocker(option, request, { items: tempHpItems, sourceItem });
      if (reason) throw new Error(reason);
      result.tempHp = request.tempHp.map((entry) => {
        const item = tempHpItems.find((candidate) => candidate.id === entry.targetId);
        const meta = item.metadata?.[META_KEY] || {};
        const amount = damageAmount(entry.amount);
        return { item, amount, change: calculateQuickHPChange({ mode: QUICK_HP_MODES.TEMP, value: amount, hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp }) };
      });
    }
    // The second creature of the activation's die: one per attack, another creature than the attacker and the target.
    if (option.secondary) {
      if (wovenSecondary || result.secondary) throw new Error("Una sola seconda creatura per attacco.");
      if (!request.secondaryTargetId) throw new Error(`${option.label}: scegli la seconda creatura.`);
      if (!secondaryItem || secondaryItem.id !== request.secondaryTargetId) throw new Error("La seconda creatura non è più nella scena.");
      if (!isBossActionCreature(secondaryItem) || [sourceItem.id, targetItem.id].includes(secondaryItem.id))
        throw new Error("Scegli come seconda creatura un'altra creatura.");
      result.secondary = { id: activation.id, option, item: secondaryItem, type: request.type, amount: damageAmount(request.amount) };
    }
    // Maneuvering Attack's ally (lot F2-3): its pill and its reaction, in the attack's command. The candidates are the
    // creatures the console passes (tempHpItems: the attacker and the tracked creatures).
    if (option.ally && request.allyId) {
      const reason = allyBlocker(option, request, { sourceItem, targetItem, items: tempHpItems, turnState });
      if (reason) throw new Error(`${reason} Riapri l'attacco.`);
      if (option.id!==BEGUILE) result.ally = { id: activation.id, option, item: tempHpItems.find((item) => item.id === request.allyId) };
    }
    // The effect applies without a save or with a failed one; a passed save still spends the resource and adds the die.
    const immune=option.id===REND && pcAttackTargetConditionImmune(targetItem,"Stordito");
    const applies = !immune && (!save || request.saveOutcome === "failed");
    if (immune) result.notes.push("Squarciare la Mente · immune a Stordito.");
    const feature = getClassFeatureDefinition(activation.id);
    const before = state;
    if (applies && effect?.kind === "pill") {
      const targetId = effect.self ? sourceItem.id : targetItem.id;
      const replaced = activation.id===MARK ? renewMark(state,targetItem) : activation.id===BRAMBLES ? replaceBrambles(state) : replacePalm(state, activation.id, targetId);
      result.removals = [...(result.removals || []), ...replaced.operations];
      const plan = planActivationPill({ feature, masterDie:option.masterDie, card, state:replaced.state, sourceItem, targetId, turn, turnState, instanceId: `${attackInstanceId}:${activation.id}` });
      if (!plan.ok) throw new Error(`${option.label}: ${activationPlanReason(plan)} Riapri l'attacco.`);
      state = plan.state;
      for (const instance of classFeatureConditionInstancesForActivation(feature, plan.instance, sourceName, card.characterBuild)) {
        if (option.id===GUARD) {
          const bonus=Number(request.amount);
          instance.mechanics={...instance.mechanics,armorClass:{bonus}};
          instance.displayLabel="Virtuosismo Difensivo · CA +"+bonus;
        }
        if (option.id===BEGUILE && request.allyId) {
          const ally=tempHpItems.find(i=>i.id===request.allyId);
          instance.mechanics={...instance.mechanics,charmedBy:ally.id};
          instance.displayLabel="Affascinato da "+(ally.name||ally.id);
        }
        (result.instancesByTarget[instance.targetId] ||= []).push(instance);
        result.pillFeatureIds[instance.id] = activation.id;
      }
    } else {
      for (const cost of pcAttackActivationCosts(activation)) {
        const pool = getClassFeatureResourcePool(cost.poolId);
        const entry = activationResources({ cost: [cost] }, card, state)[0];
        if (!pool || !entry) throw new Error(`${option.label}: risorsa sconosciuta.`);
        if (!entry.unlimited && entry.current !== null && entry.current < entry.amount) throw new Error(`${option.label}: ${entry.name}: nessun uso rimasto.`);
        state = planClassFeatureResourceAdjustment(state, pool, card.characterBuild, { delta: -entry.amount }, card.abilityModifiers).state;
      }
    }
    if (applies && effect?.kind === "condition" && !(effect.label===GRAPPLED_CONDITION && pcAttackTargetConditionImmune(targetItem,GRAPPLED_CONDITION))) result.conditions.push({ condition: effect.label, featureId: activation.id,
      ...(effect.expiry ? { expiry: { ...effect.expiry } } : {}) });
    if (applies && effect?.kind === "note") {
      if (option.id===MOBILE_BLADE) {
        result.follow=request.follow===true;
        if(request.pushMeters) result.notes.push("Virtuosismo Mobile · spinta di "+request.pushMeters+" m.");
        if(result.follow) result.notes.push("Virtuosismo Mobile · reazione per seguire il bersaglio.");
      } else if (pushingAttack(option.id) && request.pushMeters) {
        if (![1.5,3,4.5].includes(request.pushMeters)) throw new Error("Spinta fino a 4,5 m.");
        result.notes.push(option.label+" · spinta di "+request.pushMeters+" m.");
      } else if (option.id === OPEN_HAND && request.pushMeters) {
        if (![1.5,3,4.5].includes(request.pushMeters)) throw new Error("Spinta della Mano Aperta fino a 4,5 m.");
        result.notes.push(option.label + ": spinta di " + request.pushMeters + " m lontano dal monaco.");
      } else {
        const push = option.id === "warlock-suppliche-occulte-deflagrazione-respingente" && request.pushMeters;
        result.notes.push(`${option.label}: ${push ? "Spinto di " + push + " m lontano dal warlock." : effect.label}`);
      }
    }
    if (option.id===MORTAL_BULWARK) {
      if (request.saveOutcome==="passed") result.conditions.push({condition:"Immune a Baluardo dei Mortali · 24 ore",
        featureId:MORTAL_BULWARK+"-immune"});
      else if (request.nativePlane===true) result.notes.push("Baluardo dei Mortali · già sul piano natale.");
      else result.conditions.push({condition:"Esiliato sul piano natale",featureId:MORTAL_BULWARK+"-banished"});
    }
    if (option.note) result.notes.push(`${option.label}: ${option.note}`);
    // What this activation spent, for the Combat Log (the resource as it was before and after).
    const spent = activationResources(activation, card, before).map((entry) => {
      const after = activationResources(activation, card, state).find((next) => next.poolId === entry.poolId);
      return { poolId: entry.poolId, name: entry.name, amount: entry.amount, ...(entry.current !== null ? { before: entry.current } : {}),
        ...(after?.current !== null && after?.current !== undefined ? { after: after.current } : {}) };
    });
    if (option.limit && turn) result.uses.push({ riderId: pcAttackActivationLimitKey(activation), turnKey: turn.turnKey });
    result.chosen.push({ id: activation.id, option, applies, spent, save, effect, choice, saveOutcome: save ? request.saveOutcome : null,
      ...(option.types.length ? { type: request.type, amount: damageAmount(request.amount) } : {}),
      ...(option.tempHp ? { amount: damageAmount(request.amount), tempHp: result.tempHp } : {}) });
  }
  const jaws=result.chosen.find(a=>getPcAttackActivation(a.id)?.biteId);
  if(jaws){
    const trait=planSpeciesHpTrait({feature:getClassFeatureDefinition(jaws.id),card,targetMeta:sourceMeta,hit:ATTACK_HITS.has(outcome)});
    if(!trait.ok) throw new Error(trait.blocker);
    result.notes.push(jaws.option.label+" · "+(trait.warning || trait.detail));
    if(trait.change){
      const row={item:sourceItem,amount:trait.amount,change:trait.change};
      jaws.tempHp=[row];
      jaws.amount=trait.amount;
      // Another activation can grant temporary HP to this same creature. Keep one update, the higher reserve.
      const index=result.tempHp.findIndex(r=>r.item.id===sourceItem.id);
      if(index<0) result.tempHp=[...result.tempHp,row];
      else if(result.tempHp[index].amount<row.amount) result.tempHp=result.tempHp.map((r,i)=>i===index?row:r);
    }
  }
  if (result.secondary && result.tempHp.some((row) => row.item.id === result.secondary.item.id))
    throw new Error("La seconda creatura dell'attacco non può ricevere i PF temporanei.");
  result.state = state;
  result.stateChanged = JSON.stringify(state) !== JSON.stringify(originalState);
  // One use per limit key, even when two activations share it.
  result.uses = result.uses.filter((use, index, uses) => uses.findIndex((other) => other.riderId === use.riderId) === index);
  return result;
}

// Inspiring Smite's distribution: the total rolled, at least one creature, each once, a positive amount, the sum not over
// the total. If the recipient just took damage the gain is resolved afterwards in the same HP write.
function tempHpBlocker(option, request, { items = [], sourceItem } = {}) {
  if (!validAmount(request.amount) || Number(request.amount) <= 0) return `Inserisci il totale di ${option.label}.`;
  const entries = Array.isArray(request.tempHp) ? request.tempHp : [];
  if (!entries.length || entries.some((entry) => !entry?.targetId)) return `${option.label}: scegli chi riceve i PF temporanei.`;
  if (new Set(entries.map((entry) => entry.targetId)).size !== entries.length) return `${option.label}: la stessa creatura è indicata due volte.`;
  const level=sourceItem.metadata[META_KEY].initiativeCard.characterBuild.find(row=>row.classId==="paladino")?.level;
  if (Number(request.amount)<level+2 || Number(request.amount)>level+16)
    return option.label+": inserisci 2d8 + "+level+" PF temporanei.";
  for (const entry of entries) {
    const item = items.find((candidate) => candidate.id === entry.targetId);
    const meta = item?.metadata?.[META_KEY] || {};
    if (!item || !isBossActionCreature(item)) return `${option.label}: una creatura scelta non è più nella scena.`;
    if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax)) return `${option.label}: ${item.name || item.id} non ha PF canonici validi.`;
    if (!validAmount(entry.amount) || Number(entry.amount) <= 0) return `${option.label}: inserisci i PF temporanei di ${item.name || item.id}.`;
  }
  const sum = entries.reduce((total, entry) => total + Number(entry.amount), 0);
  return sum > Number(request.amount) ? `${option.label}: distribuiti ${sum} PF temporanei su ${Number(request.amount)}.` : "";
}

// Quivering Palm, ending the vibrations (3B-2): an action of the monk, not an attack. The target with this monk's
// vibrations makes a Constitution save: on a failure it drops to 0 hit points, on a success it takes 10d10 necrotic
// damage; the monk may also end them harmlessly. The pill and the active class feature end with them.
export const PC_ATTACK_QUIVERING_PALM_FEATURE_ID = "monaco-via-della-mano-aperta-palmo-tremante";
export const PC_ATTACK_QUIVERING_PALM_OUTCOMES = Object.freeze(["failed", "passed", "none"]);

export function pcAttackQuiveringPalm(sourceItem, targetItem) {
  if (!sourceItem?.id || !targetItem?.id) return null;
  const card = sourceItem.metadata?.[META_KEY]?.initiativeCard || {};
  if (!getEnabledClassFeatureIds(card).has(PC_ATTACK_QUIVERING_PALM_FEATURE_ID)) return null;
  const pillName = getClassFeatureDefinition(PC_ATTACK_QUIVERING_PALM_FEATURE_ID)?.effectPlan?.conditionName || "Palmo Tremante";
  const pill = conditionInstancesOf(targetItem).find((instance) => instance?.active !== false && instance?.condition === pillName
    && instance?.sourceId === sourceItem.id);
  if (!pill?.id) return null;
  const dc = abilitySaveDC(card, "wis");
  return { instanceId: pill.id, dice: "10d10", ...(dc ? { dc } : {}) };
}

export function buildPcAttackQuiveringPalmMutation({
  sourceItem, targetItem, outcome = "", amount = null, attackInstanceId, ignoredDefenses = [], expectedDefenses, turnState = null,
} = {}) {
  if (!isBossActionCreature(sourceItem) || !isBossActionCreature(targetItem)) throw new Error("Monaco e bersaglio devono essere token creatura reali.");
  if (!attackInstanceId || typeof attackInstanceId !== "string") throw new Error("Identità dell'azione mancante.");
  const palm = pcAttackQuiveringPalm(sourceItem, targetItem);
  if (!palm) throw new Error(`Il bersaglio non ha le vibrazioni del Palmo Tremante di ${sourceItem.name || "questo monaco"}.`);
  if (!PC_ATTACK_QUIVERING_PALM_OUTCOMES.includes(outcome)) throw new Error("Scegli l'esito del tiro salvezza.");
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const targetMeta = targetItem.metadata?.[META_KEY] || {};
  if (outcome !== "none" && (!Number.isFinite(targetMeta.hp) || !Number.isFinite(targetMeta.hpMax) || targetMeta.hp < 0 || targetMeta.hpMax < 0))
    throw new Error("Il bersaglio non ha PF canonici validi.");
  const name = getClassFeatureDefinition(PC_ATTACK_QUIVERING_PALM_FEATURE_ID)?.name || "Palmo Tremante";
  const wards=new Map();
  let damageComponents = [];
  let change = null;
  if (outcome === "failed") {
    // Reduced to 0 hit points, temporary ones included: not damage of a type, no defense applies.
    change = calculateQuickHPChange({ value: (Number(targetMeta.hp) || 0) + (Number(targetMeta.tempHp) || 0), hp: targetMeta.hp,
      hpMax: targetMeta.hpMax, tempHp: targetMeta.tempHp });
  } else if (outcome === "passed") {
    if (!validAmount(amount)) throw new Error("Inserisci i danni necrotici (10d10).");
    damageComponents = defendedComponents([{ id: "c1", type: "necrotic", source: { kind: "class-feature", featureId: PC_ATTACK_QUIVERING_PALM_FEATURE_ID, name } }],
      { c1: damageAmount(amount) }, "full", targetItem, ignoredDefenses, expectedDefenses,false,{source:sourceItem,wards});
    change = calculateQuickHPChange({ value: damageComponents.reduce((sum, component) => sum + component.amount, 0), hp: targetMeta.hp, hpMax: targetMeta.hpMax, tempHp: targetMeta.tempHp,
      deathSaveDamage: takesDeathSaveDamage(targetMeta) });
  }
  // The active class feature on this target ends with the vibrations (the card shows it no more).
  const state = normalizeClassFeatureState(sourceMeta[CLASS_FEATURE_STATE_FIELD]);
  const active = state.instances.find((instance) => instance.featureId === PC_ATTACK_QUIVERING_PALM_FEATURE_ID
    && (Array.isArray(instance.targetIds) ? instance.targetIds : []).includes(targetItem.id));
  const deactivation = active ? planClassFeatureDeactivation(state, active.instanceId) : { changed: false };
  const sourceName = sourceItem.name || sourceItem.id;
  const targetName = targetItem.name || targetItem.id;
  const label = `${sourceName}: ${name} → ${targetName}`;
  const turn = attackTurn(turnState);
  const causality = {
    actor: { id: sourceItem.id, tokenId: sourceItem.id, name: sourceName, role: "attacker" },
    cause: { kind: PC_ATTACK_HISTORY_KIND, actionName: name, attackInstanceId, featureId: PC_ATTACK_QUIVERING_PALM_FEATURE_ID },
    action: { id: PC_ATTACK_QUIVERING_PALM_FEATURE_ID, label: name },
    ...(wards.size ? {damageReactions:wardRecords(wards)} : {}),
    quiveringPalm: { outcome, dice: palm.dice, ...(palm.dc ? { dc: palm.dc } : {}) },
    ...(outcome !== "none" ? { save: { ability: "con", outcome, ...(palm.dc ? { dc: palm.dc } : {}) } } : {}),
    ...(turn ? { turn } : {}),
    targets: [{ id: targetItem.id, name: targetName, outcome: outcome === "none" ? "ended" : outcome,
      requestedDamage: change ? change.requested : 0, ...(change ? { appliedHpDelta: change.delta } : {}),
      damageComponents: structuredClone(damageComponents) }],
  };
  return {
    change, damageComponents, causality, labelTargetIds: [targetItem.id],
    operations: [...(change?.changed ? [{ type: "hp:set", updates: [{ itemId: targetItem.id, hp: change.afterHP, hpMax: change.hpMax, tempHp: change.afterTempHp,
      hpIntent: { mode: "damage", amount: change.requested, eventId: attackInstanceId },
      expectedHP: bossMetadataSnapshot(targetMeta, "hp"), expectedHPMax: bossMetadataSnapshot(targetMeta, "hpMax") }] }] : []),
    ...wardOperations(wards), { type: "condition:remove-instances", removals: [{ itemId: targetItem.id, instanceId: palm.instanceId }] }],
    options: {
      commandId: attackInstanceId, correlationId: attackInstanceId, sourceId: sourceItem.id, targetIds: [targetItem.id],
      kind: PC_ATTACK_HISTORY_KIND, label,
      metadataPatches: [
        { id: sourceItem.id, fields: {
          initiativeCard: { mode: "assert", expected: bossMetadataSnapshot(sourceMeta, "initiativeCard") },
          ...(deactivation.changed ? { [CLASS_FEATURE_STATE_FIELD]: { value: deactivation.state,
            expected: bossMetadataSnapshot(sourceMeta, CLASS_FEATURE_STATE_FIELD) } } : {}),
        } },
        ...(outcome === "passed" && (change?.changed || wards.size) ? [targetProfileAssert(targetItem)] : []),
      ],
      history: { kind: PC_ATTACK_HISTORY_KIND, label, payload: { causality, damageComponents: structuredClone(damageComponents),
        ...(wards.size ? {damageReactions:wardRecords(wards)} : {}) } },
    },
  };
}

// Bursting Arrow's creatures: those the GM kept around the target, each once, never the target (it takes the die as
// a component) nor the attack's second creature.
function burstBlocker(option, request, { items = [], targetItem = null, secondaryItem = null } = {}) {
  const ids = Array.isArray(request.burstTargetIds) ? request.burstTargetIds : [];
  if (new Set(ids).size !== ids.length) return `${option.label}: la stessa creatura è indicata due volte.`;
  if (ids.some((id) => id === targetItem?.id || id === secondaryItem?.id)) return `${option.label}: il bersaglio subisce già il danno della freccia.`;
  for (const id of ids) {
    const item = items.find((candidate) => candidate.id === id);
    const meta = item?.metadata?.[META_KEY] || {};
    if (!item || !isBossActionCreature(item)) return `${option.label}: una creatura scelta non è più nella scena.`;
    if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax)) return `${option.label}: ${item.name || item.id} non ha PF canonici validi.`;
  }
  return "";
}

// 3C: an attack against every creature of an area (area cantrips around the caster, Piercing Arrow's line). One damage
// roll; each creature saves on its own: a failure takes it all, a success half (Piercing Arrow, Potent Cantrip) or
// nothing; each with its own defenses and hit points. One command, one History entry, one Undo.
// Acid Spit and a monster's single-target save: one creature; a monster's "up to three creatures": three.
function areaTargetLimitText(attack) {
  const name = attack.breath?.name || attack.label;
  return attack.area.maxTargets === 1 ? `${name}: un solo bersaglio.` : `${name}: al massimo ${attack.area.maxTargets} bersagli.`;
}

export function pcAttackAreaSculpt(attack,sourceItem) {
  if (!attack?.area || !attack.cantrip || !pcAttackSave(attack)) return 0;
  return sculptLimit(sourceItem,getSpellDefinition(attack.cantrip.spellId),{phase:"cast",slotLevel:0});
}

function areaSculptError(attack,sourceItem,members) {
  const protectedIds=members.filter(m=>m.sculpted===true).map(m=>m.item.id);
  if (!protectedIds.length) return "";
  const outcomes=Object.fromEntries(members.map(m=>[m.item.id,m.outcome]));
  return validSculpt(protectedIds,sourceItem?.id,Object.keys(outcomes),outcomes,pcAttackAreaSculpt(attack,sourceItem))
    ? "" : "Plasmare Incantesimi: verifica il lanciatore e la creatura protetta.";
}

function areaFactor(attack, member, card, evasion = false) {
  if (member.sculpted===true) return "zero";
  const {outcome}=member;
  if (outcome === "immune") return "zero";
  const base = outcome === "failed" ? "full"
    : outcome === "passed" && (attack.saveHalf || (attack.cantrip && pcAttackHasPotentCantrip(card))) ? "half" : "zero";
  return evasion ? evasionFactor(base) : base;
}

// The roll's components: the cantrip's (or the weapon's), the casters' riders, the arrow's extra die, the extras.
function areaComponents(attack, riders = [], extras = [], modeOption = null) {
  return attackComponents(attack, riders, extras, null,
    modeOption ? [{ id: modeOption.id, type: modeOption.types[0], option: { ...modeOption, damage: true } }] : []);
}

function areaInputs(attack, { amounts = {}, riders = [], extras = [], modeOption = null, modeAmount = null } = {}) {
  return {
    ...Object.fromEntries(attack.components.map((component) => [component.id, amounts?.[component.id]])),
    ...Object.fromEntries(riders.map((rider) => [`r:${rider.id}`, rider.amount])),
    ...Object.fromEntries(extras.map((extra, index) => [`x${index + 1}`, extra.amount])),
    ...(modeOption ? { [`a:${modeOption.id}`]: modeAmount } : {}),
  };
}

// damageReactions (avvisi di reazione, lot R3b-4): the reactions to this damage, each with the creature it protects
// (targetId), counted on that creature's row only.
function areaProjection(member,list,reactions,attack,card,sharedComponents,blessed,inputs) {
  return projectedCost(member.item.id,reactions,id=>{
    const recipient=list.find(m=>m.item.id===id);
    if (!recipient?.outcome) return null;
    return {components:blessedComponents(sharedComponents,blessed,id),inputs,
      factor:areaFactor(attack,recipient,card,pcAttackTargetEvasion(attack,recipient.item))};
  });
}

function areaCantripTurn(sourceItem,turnState,attack,monkMode) {
  if (!monkMode) return {};
  if (!sourceItem || !attack?.cantrip || !["attack","surge"].includes(monkMode))
    return {reason:"Solo un trucchetto può sostituire un attacco."};
  return monkAttackPlan(sourceItem,turnState,attack,monkMode);
}

export function pcAttackAreaPreview({
  monkMode = "",
  action, spellId = "", attackMode = "", sourceItem = null, members = [], amounts = {}, riders = [], extras = [], modeAmount = "", turnState = null,
  damageReactions = [],
} = {}) {
  const raw = pcAttackResolvedAction(action, spellId, attackMode);
  const attack = pcAttackMagicArrow(raw,sourceItem?.metadata?.[META_KEY]?.initiativeCard) ? {...raw,magical:true} : raw;
  const castingBlock = turnedActionBlock(sourceItem,turnState) || attack?.cantrip && (rageCastingBlock(sourceItem?.metadata?.[META_KEY]) || wildCastBlock(sourceItem?.metadata?.[META_KEY],attack.cantrip?.spellId));
  if (castingBlock) return {ready:false,blocker:castingBlock,rows:[],total:0};
  if (!attack?.area) return { ready: false, blocker: "Non è un attacco ad area.", rows: [], total: 0 };
  const card = sourceItem?.metadata?.[META_KEY]?.initiativeCard || {};
  const chosen = (Array.isArray(members) ? members : []).filter((member) => member?.item);
  const blade=areaCantripTurn(sourceItem,turnState,attack,monkMode);
  if (blade.reason) return {ready:false,blocker:blade.reason,rows:[],total:0};
  const sculptError=areaSculptError(attack,sourceItem,chosen);
  if (sculptError) return {ready:false,blocker:sculptError,rows:[],total:0};
  const modeOption = attack.mode && sourceItem ? modeOptionFor(getPcAttackActivation(attack.mode.id), { sourceItem, turnState }) : null;
  const breathOption = attack.breath && sourceItem
    ? breathOptionFor(attack, card, normalizeClassFeatureState(sourceItem.metadata?.[META_KEY]?.[CLASS_FEATURE_STATE_FIELD])) : null;
  const chosenExtras = extras.map((extra) => ({ ...extra, label: extraLabel(extra.label) }));
  const sharedComponents = areaComponents(attack, riders, chosenExtras, modeOption);
  const blessed=riders.find(r=>r.id===BLESSED_STRIKES);
  let blessedHit=false;
  const inputs = areaInputs(attack, { amounts, riders, extras: chosenExtras, modeOption, modeAmount });
  const amountsReady = Object.values(inputs).every(validAmount);
  const outcomes = pcAttackAreaOutcomes(attack);
  const rows = chosen.map((member) => {
    const components=blessedComponents(sharedComponents,blessed,member.item.id);
    const evasion = pcAttackTargetEvasion(attack, member.item);
    const factor = areaFactor(attack, member, card, evasion);
    const meta = member.item.metadata?.[META_KEY] || {};
    const profileDefenses = damageDefensesForItem(member.item, META_KEY);
    const effective=attackDefensesFor(profileDefenses,null,member.item,META_KEY,pcAttackAreaMagicIgnored(attack,member.item),sourceItem);
    const memberDefenses = withResistanceBypass(pcAttackDefensesAgainst(attack, effective, member.item),
      pcAttackResistanceBypass(sourceItem, pcAttackSpellDamage(attack)));
    const magicTypes = emissaryProtects(member.item,sourceItem) ? [] : pcAttackAreaMagicIgnored(attack, member.item);
    const memberReactions = (Array.isArray(damageReactions) ? damageReactions : []).filter((reaction) => damageReactionAppliesTo(reaction, member.item.id));
    const reserved=areaProjection(member,chosen,damageReactions,attack,card,sharedComponents,blessed,inputs);
    if (blessed?.targetId===member.item.id && member.outcome && factor!=="zero" && amountsReady) {
      blessedHit=bossDefendedDamage(components.filter(c=>c.source?.kind==="weapon"),inputs,
        factor==="half"?"passed":"hit",memberDefenses,magicTypes,false,false,memberReactions,member.item,new Map(),reserved)>0;
    }
    const wards=new Map();
    const total = member.outcome && factor !== "zero" && amountsReady
      ? bossDefendedDamage(components, inputs, factor === "half" ? "passed" : "hit", memberDefenses, magicTypes, false, false, memberReactions,member.item,wards,reserved) : 0;
    const ward=wards.get(member.item.id);
    const hp = Number.isFinite(meta.hp) && Number.isFinite(meta.hpMax)
      ? { before: meta.hp, after: calculateQuickHPChange({ value: total, hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp }).afterHP, hpMax: meta.hpMax } : null;
    const conditionImmune = attack.monster?.onFail ? pcAttackTargetConditionImmune(member.item, attack.monster.onFail.condition, sourceItem) : false;
    // Its row says what it takes and why (pcAttackAreaRowDamage), once its outcome and the damage are known.
    const remaining=ward?.inputs ?? projectedInputs(components,inputs,factor,memberReactions);
    const defenseCounts = member.outcome && factor !== "zero" && amountsReady
      ? markNonmagicalDefenses(bossDefenseCounts(components, remaining ?? inputs, !remaining && factor === "half" ? "passed" : "hit", memberDefenses, magicTypes), meta.initiativeCard)
        .map((entry) => (magicTypes.includes(entry.type) ? { ...entry, magic: true } : entry)) : [];
    return { id: member.item.id, name: member.item.name || member.item.id, outcome: member.outcome || "", factor, total, hp, profileDefenses,
      ...(ward?{wardAbsorbed:ward.absorbed}:{}),
      counted: components.length > 0 && !!member.outcome && (factor === "zero" || amountsReady), ...(defenseCounts.length ? { defenseCounts } : {}),
      ...(evasion ? { evasion: true } : {}), ...(conditionImmune ? { conditionImmune: true } : {}) };
  });
  const options = riders.length && sourceItem ? riderOptionsFor(attack, { sourceItem, targetItem: null, turnState }) : [];
  const riderBlock = riders.map((rider) => {
    const option = options.find((entry) => entry.id === rider.id);
    if (!option) return "Extra non disponibile per questo attaccante.";
    if (!option.available) return `${option.label}: ${option.reason}`;
    if (rider.id===EMPOWERED_EVOCATION && option.fixedAmount!=null && Number(rider.amount)!==option.fixedAmount) return fixedBonusError(rider.id);
    if (rider.id===BLESSED_STRIKES && option.types.includes(rider.type)) return !blessed?.targetId ? "Scegli una creatura per Colpi Benedetti." :
      blessedRollError(rider.amount) || (amountsReady && !blessedHit ? blessedDamageError : "");
    return option.types.includes(rider.type) ? "" : `${option.label}: scegli il tipo di danno.`;
  }).find(Boolean) || "";
  const usesBlocker = sourceItem ? monsterUsesBlocker(action, sourceItem) : "";
  const blocker = usesBlocker ? usesBlocker
    : !chosen.length ? "Scegli le creature dell'area."
    : attack.area.maxTargets && chosen.length > attack.area.maxTargets ? areaTargetLimitText(attack)
    : modeOption && !modeOption.available ? `${modeOption.label}: ${modeOption.reason}`
    : breathOption && !breathOption.available ? `${attack.breath.name}: ${breathOption.reason}`
    : rows.some((row) => !outcomes.includes(row.outcome)) ? "Scegli l'esito del tiro salvezza di ogni creatura."
    // No roll when every target is immune or protected.
    : chosen.some(m=>m.outcome!=="immune" && m.sculpted!==true) && attack.components.some((component) => !validAmount(amounts?.[component.id])) ? "Inserisci il danno."
    : riderBlock ? riderBlock
    : chosenExtras.some((extra) => !damageTypeSet.has(extra.type)) ? "Scegli il tipo di ogni componente extra."
    : [...riders, ...chosenExtras].some((entry) => !validAmount(entry.amount)) ? "Inserisci il danno di ogni extra."
    : modeOption && !validAmount(modeAmount) ? `Inserisci il danno di ${modeOption.label}.`
    : rows.find((row) => !row.hp) ? `${rows.find((row) => !row.hp).name} non ha PF canonici validi.`
    : "";
  return { ready: !blocker, blocker, rows, total: rows.reduce((sum, row) => sum + row.total, 0) };
}

// What a creature of an area takes and why, for its row in the console: null until its outcome and the damage are known.
export function pcAttackAreaRowDamage(row) {
  if (!row?.counted) return null;
  return { amount: row.total > 0 ? `−${row.total}` : "0", reason: [row.wardAbsorbed && "Interdizione −"+row.wardAbsorbed,...(row.defenseCounts || []).map((entry) => pcAttackDefenseText(entry))].filter(Boolean).join(" · ") };
}

export function buildPcAttackAreaMutation({
  monkMode = "",
  action, spellId = "", attackMode = "", sourceItem, members = [], componentAmounts = {}, riders = [], extras = [], modeAmount = null,
  attackInstanceId, expectedDefenses = {}, turnState = null,
  // Avvisi di reazione, lot R3b-4: the reactions to this damage, each with the creature it protects (targetId); the
  // reactors' reaction and resource are added by the runtime (decision E3).
  damageReactions = [],
} = {}) {
  if (!isBossActionCreature(sourceItem)) throw new Error("L'attaccante deve essere un token creatura reale.");
  if (!attackInstanceId || typeof attackInstanceId !== "string") throw new Error("Identità dell'attacco mancante.");
  if (!pcAttackAction(action)) throw new Error("Azione rapida di attacco non valida.");
  const raw = pcAttackResolvedAction(action, spellId, attackMode);
  const attack = pcAttackMagicArrow(raw,sourceItem.metadata?.[META_KEY]?.initiativeCard) ? {...raw,magical:true} : raw;
  const castingBlock = turnedActionBlock(sourceItem,turnState) || attack?.cantrip && (rageCastingBlock(sourceItem.metadata?.[META_KEY]) || wildCastBlock(sourceItem.metadata?.[META_KEY],attack.cantrip?.spellId));
  if (castingBlock) throw new Error(castingBlock);
  if (!attack?.area) throw new Error("Non è un attacco ad area: riapri l'attacco.");
  const list = Array.isArray(members) ? members : [];
  if (!list.length) throw new Error("Scegli le creature dell'area.");
  if (new Set(list.map((member) => member?.item?.id)).size !== list.length) throw new Error("La stessa creatura è indicata due volte.");
  if (attack.area.maxTargets && list.length > attack.area.maxTargets) throw new Error(areaTargetLimitText(attack));
  for (const member of list) {
    if (!isBossActionTargetItem(member?.item)) throw new Error("Una creatura dell'area non è più nella scena.");
    if (member.item.id === sourceItem.id) throw new Error("L'attaccante non è tra le creature colpite dalla sua area.");
    if (!pcAttackAreaOutcomes(attack).includes(member.outcome)) throw new Error("Scegli l'esito del tiro salvezza di ogni creatura.");
  }
  const sculptError=areaSculptError(attack,sourceItem,list);
  if (sculptError) throw new Error(sculptError);
  const sourceMeta = sourceItem.metadata?.[META_KEY] || {};
  const card = sourceMeta.initiativeCard || {};
  const turn = attackTurn(turnState);
  const riderRequests = Array.isArray(riders) ? riders : [];
  const extraRequests = Array.isArray(extras) ? extras : [];
  if (new Set(riderRequests.map((rider) => rider?.id)).size !== riderRequests.length) throw new Error("Lo stesso extra è indicato due volte.");
  if (extraRequests.length > MAX_PC_ATTACK_EXTRAS) throw new Error(`Al massimo ${MAX_PC_ATTACK_EXTRAS} componenti extra.`);
  const options = riderRequests.length ? riderOptionsFor(attack, { sourceItem, targetItem: null, turnState }) : [];
  const chosenRiders = riderRequests.map((request) => {
    const option = options.find((entry) => entry.id === request?.id);
    if (!option) throw new Error("Extra non disponibile per questo attaccante: riapri l'attacco.");
    if (!option.available) throw new Error(`${option.label}: ${option.reason} Riapri l'attacco.`);
    if (!option.types.includes(request.type)) throw new Error(`${option.label}: tipo di danno non valido.`);
    if (option.fixedAmount!=null && Number(request.amount)!==option.fixedAmount) throw new Error(fixedBonusError(request.id));
    if (request.id===BLESSED_STRIKES) {
      if (!list.some(m=>m.item.id===request.targetId)) throw new Error("Scegli una creatura per Colpi Benedetti.");
      const error=blessedRollError(request.amount);
      if (error) throw new Error(error);
    }
    return { id: option.id, type: request.type, amount: damageAmount(request.amount), option, dice: option.dice,
      ...(request.id===BLESSED_STRIKES?{targetId:request.targetId}:{}) };
  });
  const chosenExtras = extraRequests.map((request) => {
    if (!damageTypeSet.has(request?.type)) throw new Error("Tipo di danno non valido in una componente extra.");
    return { type: request.type, label: extraLabel(request.label), amount: damageAmount(request.amount) };
  });
  // Piercing Arrow: a use of Arcane Shot (one per turn) and its extra die.
  const originalState = normalizeClassFeatureState(sourceMeta[CLASS_FEATURE_STATE_FIELD]);
  const spend = attack.mode ? planModeSpend({ attack, sourceItem, turnState, turn, state: originalState }) : null;
  const breathSpend = attack.breath ? planBreathSpend({ attack, card, state: originalState }) : null;
  const modeOption = spend ? { ...spend.option } : null;
  const sharedComponents = areaComponents(attack, chosenRiders, chosenExtras, modeOption);
  const blessed=chosenRiders.find(r=>r.id===BLESSED_STRIKES);
  const amounts = componentAmounts && typeof componentAmounts === "object" ? componentAmounts : {};
  // No roll when every target is immune or protected.
  const allImmune = list.every(member=>member.outcome==="immune" || member.sculpted===true);
  const unrolled = (value) => value === "" || value === null || value === undefined;
  const inputs = Object.fromEntries([
    ...attack.components.map((component) => [component.id, allImmune && unrolled(amounts[component.id]) ? 0 : damageAmount(amounts[component.id])]),
    ...chosenRiders.map((rider) => [`r:${rider.id}`, rider.amount]),
    ...chosenExtras.map((extra, index) => [`x${index + 1}`, extra.amount]),
    ...(modeOption ? [[`a:${modeOption.id}`, damageAmount(modeAmount)]] : []),
  ]);
  const rows = list.map((member) => {
    const meta = member.item.metadata?.[META_KEY] || {};
    if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax) || meta.hp < 0 || meta.hpMax < 0)
      throw new Error(`${member.item.name || member.item.id} non ha PF canonici validi.`);
    const evasion = pcAttackTargetEvasion(attack, member.item);
    const factor = areaFactor(attack, member, card, evasion);
    const memberReactions = factor === "zero" ? []
      : (Array.isArray(damageReactions) ? damageReactions : []).filter((reaction) => damageReactionAppliesTo(reaction, member.item.id));
    const components=blessedComponents(sharedComponents,blessed,member.item.id);
    const wards=new Map();
    const damageComponents = defendedComponents(components, inputs, factor, member.item, emissaryProtects(member.item,sourceItem) ? [] : pcAttackAreaMagicIgnored(attack, member.item),
      expectedDefenses?.[member.item.id], false, { source:sourceItem, bypassedPhysical:pcAttackAreaMagicIgnored(attack,member.item), spell: pcAttackSpellDamage(attack), reactions: memberReactions, wards,
        reserved:areaProjection(member,list,damageReactions,attack,card,sharedComponents,blessed,inputs),
        bypass: pcAttackResistanceBypass(sourceItem, pcAttackSpellDamage(attack)) });
    if (blessed?.targetId===member.item.id && !damageComponents.some(c=>c.source?.kind==="weapon" && c.amount>0))
      throw new Error(blessedDamageError);
    const requested = damageComponents.reduce((sum, component) => sum + component.amount, 0);
    const reactionRecords = memberReactions.length
      ? adjustForDamageReactions({ components, inputs, factor, reactions: memberReactions }).records.map((record) => ({ id: member.item.id, ...record })) : [];
    reactionRecords.push(...wardRecords(wards));
    return { item: member.item, meta, outcome: member.outcome, factor, damageComponents, evasion, reactionRecords,
      ...(wards.size ? {wardOperations:wardOperations(wards)} : {}),
      conditionImmune: attack.monster?.onFail ? pcAttackTargetConditionImmune(member.item, attack.monster.onFail.condition, sourceItem) : false,
      change: calculateQuickHPChange({ value: guardianDamage(reactionRecords,member.item.id,requested,damageComponents), hp: meta.hp, hpMax: meta.hpMax, tempHp: meta.tempHp, deathSaveDamage: takesDeathSaveDamage(meta) }) };
  });
  const newUses = [
    ...(turn ? chosenRiders.filter((rider) => rider.option.limit).map((rider) => ({ riderId: rider.id, turnKey: turn.turnKey })) : []),
    ...(spend?.uses || []),
  ];
  const sunAction = attack.breath?.featureId === BURST && breathSpend.spent.length && kiActionTurn(sourceItem,turnState);
  const areaWar = attack.cantrip && warMagicTurn(sourceItem,turnState,getSpellDefinition(attack.cantrip.spellId));
  const dawnAction=attack.breath?.featureId===DAWN && classActionTurn(sourceItem,turnState,DAWN);
  const blade=areaCantripTurn(sourceItem,turnState,attack,monkMode);
  if (blade.reason) throw new Error(blade.reason);
  const bladeTurn=blade.next && {...blade.next,...(areaWar?.warSpell ? {warSpell:areaWar.warSpell} : {})};
  const areaTurn = dawnAction || sunAction || bladeTurn || areaWar || sourceMeta.pcAttackState?.monkTurn;
  const markedArea=markTrigger(sourceItem,rows.filter(r=>r.change.requested>0).map(r=>r.item.id),turnState);
  const spentMarks = rows.filter(row=>["failed","passed"].includes(row.outcome)).flatMap(row=>{
    const ends=[...beguileEnds(row.item,sourceItem.id),...whisperEnds(row.item,sourceItem,{damaged:row.change.requested>0})];
    return [...(attack.cantrip ? spendEldritchMark(row.item,sourceItem.id) : []),
      ...(ends.length?[{type:"condition:remove-instances",removals:ends.map(({itemId,instanceId})=>({itemId,instanceId}))}]:[])];
  });
  const state = {
    version: PC_ATTACK_STATE_VERSION,
    lastAttack: { attackInstanceId, quickActionId: attack.id, targetIds: rows.map((row) => row.item.id), outcome: "area",
      ...(attack.cantrip ? { spellId: attack.cantrip.spellId } : {}), ...(turn ? { round: turn.round, turnKey: turn.turnKey } : {}) },
    ...carryTurn(sourceMeta,turn,areaTurn && {...areaTurn, immediate:false}),
    ...blessedState(sourceMeta,sourceItem.id,turnState,chosenRiders),
    ...([...currentRiderUses(sourceMeta, turn?.turnKey), ...newUses].length ? { riderUses: [...currentRiderUses(sourceMeta, turn?.turnKey), ...newUses] } : {}),
  };
  const sourceName = sourceItem.name || sourceItem.id;
  const actionName = attack.cantrip ? attack.cantrip.name : attack.breath ? attack.breath.name : attack.monster ? attack.monster.name
    : `${attack.label} · ${attack.mode.label}`;
  const breathInfo = attack.breath ? pcAttackBreathInfo(attack, card) : null;
  const cantripDice = attack.cantrip ? pcAttackCantripDiceFor(attack, card, null) : null;
  const dc = pcAttackSaveDC(attack, card);
  const label = `${sourceName}: ${actionName} → ${rows.length === 1 ? rows[0].item.name || rows[0].item.id : `${rows.length} creature`}`;
  const causality = {
    actor: { id: sourceItem.id, tokenId: sourceItem.id, name: sourceName, role: "attacker" },
    cause: { kind: PC_ATTACK_HISTORY_KIND, quickActionId: attack.id, actionName, attackInstanceId, range: attack.range,
      ...(attack.cantrip ? { spellId: attack.cantrip.spellId, spellName: attack.cantrip.name } : {}) },
    action: { id: attack.id, label: actionName },
    attack: { range: attack.range, outcome: "area", source: attack.cantrip ? "cantrip" : attack.breath ? "breath" : attack.monster ? "monster" : "weapon" },
    ...(breathInfo ? { breath: { featureId: attack.breath.featureId, name: breathInfo.name, dice: breathInfo.dice, shape: breathInfo.shape,
      type: breathInfo.damageType, typeLabel: breathInfo.damageType ? damageTypeLabel(breathInfo.damageType) : "", half: attack.breath.half,
      ...(attack.breath.onFail ? { onFail: { ...attack.breath.onFail } } : {}), spent: breathSpend.spent } } : {}),
    ...(attack.cantrip ? { cantrip: { ...attack.cantrip, ...(cantripDice ? { dice: cantripDice } : {}), saveLabel: pcAttackSaveLabel(attack, card) } } : {}),
    ...(attack.mode ? { mode: { id: attack.mode.id, label: attack.mode.label, kind: attack.mode.kind } } : {}),
    // A monster's save action: its dice as printed, half or nothing on a success, its condition and its note.
    ...(attack.monster ? { monster: { name: attack.monster.name, half: attack.monster.half,
      ...(attack.components.length ? { dice: attack.components.map((component) => [component.formula, damageTypeLabel(component.type)].filter(Boolean).join(" ")).join(" + ") } : {}),
      ...(attack.monster.onFail ? { onFail: { ...attack.monster.onFail } } : {}), ...(attack.note ? { note: attack.note } : {}) } } : {}),
    save: { ability: pcAttackSave(attack), ...(dc ? { dc } : {}) },
    area: attack.area.manual ? { manual: true, count: rows.length, ...(attack.area.shape ? { shape: attack.area.shape,
      ...(attack.area.lengthFeet ? { lengthFeet: attack.area.lengthFeet } : {}), ...(attack.area.sizeFeet ? { sizeFeet: attack.area.sizeFeet } : {}) } : {}) }
      : { radiusFeet: attack.area.radiusFeet, origin: "caster", count: rows.length },
    ...(turn ? { turn } : {}),
    ...(chosenRiders.length ? { riders: chosenRiders.map((rider) => ({ featureId: rider.id, name: rider.option.label, ...(rider.dice ? { dice: rider.dice } : {}),
      type: rider.type, typeLabel: damageTypeLabel(rider.type), inputAmount: rider.amount })) } : {}),
    ...(chosenExtras.length ? { extras: chosenExtras.map((extra) => ({ ...(extra.label ? { label: extra.label } : {}), type: extra.type,
      typeLabel: damageTypeLabel(extra.type), inputAmount: extra.amount })) } : {}),
    ...(spend ? { activations: [{ featureId: modeOption.id, name: modeOption.label, ...(modeOption.dice ? { dice: modeOption.dice } : {}),
      type: modeOption.types[0], typeLabel: damageTypeLabel(modeOption.types[0]), inputAmount: inputs[`a:${modeOption.id}`],
      ...(spend.spent.length ? { spent: spend.spent } : {}) }] } : {}),
    targets: rows.map((row) => ({ id: row.item.id, name: row.item.name || row.item.id, outcome: row.outcome,
      requestedDamage: row.change.requested, appliedHpDelta: row.change.delta, damageComponents: structuredClone(row.damageComponents),
      ...(row.evasion ? { evasion: "applied" } : {}), ...(row.conditionImmune ? { conditionImmune: true } : {}) })),
  };
  const changed = rows.filter((row) => row.change.changed);
  // The metallic breath: its condition on each creature that failed the save, ending with the dragonborn's turn when
  // the option says so (Incapacitato), else removed by hand (Prono). A monster's condition is removed by hand.
  const onFail = attack.breath?.onFail || attack.monster?.onFail || null;
  const appliedAt = bossConditionAppliedAt(turnState);
  // A monster's success can give a 24-hour immunity to this action (fase 5, lotto 3): a buff pill, also applied when its
  // repeated save is passed.
  const immunityId = pcAttackActionImmunityId(attack, sourceItem.id);
  const immunityOptions = immunityId ? { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", effectId: immunityId,
    effectKind: "buff", effectDetail: `Immune a ${actionName} di ${sourceName} per ${attack.immuneHours} ore.`, manualRemoval: true, expiry: { mode: "manual" } } : null;
  const immunityName = `Immune · ${actionName}`;
  // Never on a creature immune to the condition (its monster card's immunities, fase 5, lotto 2).
  const conditionOperations = !onFail ? [] : attack.monster
    ? rows.filter((row) => row.outcome === "failed").flatMap((row) => [onFail.condition, ...(onFail.also || [])]
      .filter((name) => !pcAttackTargetConditionImmune(row.item, name, sourceItem)).map((name) => {
        const timing = pcAttackMonsterConditionTiming(attack, { sourceId: sourceItem.id, targetId: row.item.id });
        const reminder = timing.saveReminder ? { ...timing.saveReminder,
          label: `Se supera il TS, termina ${name}${immunityOptions ? ` e diventa immune per ${attack.immuneHours} ore` : ""}.`,
          ...(immunityOptions ? { resolution: { success: { mode: "remove-effect", actions: [{ kind: "condition", action: "apply",
            name: immunityName, options: structuredClone(immunityOptions) }] } } } : {}) } : null;
        // A failure that is no condition of the book (decision D12): a pill with the action's name, its text in the tooltip.
        // A custom condition, as the GM's, never an effect (effectId/effectKind): the card shows an effect only for a spell.
        const effect = onFail.effect ? { effectDetail: onFail.effect } : {};
        return { type: "condition:add", targetIds: [row.item.id], conditionName: name,
          instanceIds: { [row.item.id]: bossGroupConditionInstanceId(`${attackInstanceId}:monster`, name, row.item.id) },
          options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", ...effect, manualRemoval: timing.manualRemoval,
            expiry: timing.expiry, ...(reminder ? { saveReminder: reminder } : {}), ...(appliedAt ? { appliedAt } : {}) } };
      }))
    : rows.filter((row) => row.outcome === "failed" && !row.conditionImmune).map((row) => ({
      type: "condition:add", targetIds: [row.item.id], conditionName: onFail.condition,
      instanceIds: { [row.item.id]: bossGroupConditionInstanceId(`${attackInstanceId}:breath`, onFail.condition, row.item.id) },
      options: { sourceId: sourceItem.id, sourceName, parentEffectId: "", type: "automatic", manualRemoval: !onFail.expiry,
        expiry: onFail.expiry ? { ...onFail.expiry, ...(onFail.expiry.actor === "source" ? { actorId: sourceItem.id } : {}) } : { mode: "manual" },
        // Dragon Fear (lot F9-4): the save again when the creature takes damage, with the roar's DC.
        ...(onFail.repeat ? { saveReminder: { ability: pcAttackSave(attack), timing: onFail.repeat, dc: pcAttackSaveDC(attack, card),
          label: `Se supera il TS, termina ${onFail.condition}.` } } : {}),
        ...(appliedAt ? { appliedAt } : {}) } }));
  if (conditionOperations.length) {
    causality.conditionsApplied = conditionOperations.map((operation) => ({ targetId: operation.targetIds[0], condition: operation.conditionName,
      ...(operation.options.saveReminder ? { repeat: operation.options.saveReminder.timing } : {}),
      ...(operation.options.expiry.mode !== "manual" ? { expiry: { ...operation.options.expiry } } : {}),
      ...(appliedAt ? { appliedAt } : {}) }));
  }
  const immuneNow = immunityOptions ? rows.filter((row) => row.outcome === "passed" && !pcAttackTargetActionImmune(row.item, attack, sourceItem.id))
    .map((row) => row.item.id) : [];
  if (immuneNow.length) {
    conditionOperations.push({ type: "condition:add", targetIds: immuneNow, conditionName: immunityName,
      instanceIds: Object.fromEntries(immuneNow.map((id) => [id, bossGroupConditionInstanceId(`${attackInstanceId}:monster`, "immune", id)])),
      options: { ...structuredClone(immunityOptions), ...(appliedAt ? { appliedAt } : {}) } });
    causality.immunityApplied = { hours: attack.immuneHours, targetIds: immuneNow };
  }
  const monsterSpend = planMonsterActionSpend({ action, sourceItem, card, state: spend?.state || breathSpend?.state || originalState });
  if (monsterSpend.spent.length && causality.monster) causality.monster.spent = monsterSpend.spent;
  const nextFeatureState = monsterSpend.changed ? monsterSpend.state : spend?.state || breathSpend?.state || null;
  const stateChanged = !!nextFeatureState && JSON.stringify(nextFeatureState) !== JSON.stringify(originalState);
  return {
    causality, rows, changes: changed.map((row) => ({ item: row.item, change: row.change })),
    labelTargetIds: [...new Set([...conditionOperations.flatMap((operation) => operation.targetIds),
      ...(markedArea.length?[sourceItem.id]:[]),...spentMarks.flatMap(op=>op.removals.map(removal=>removal.itemId))])],
    operations: [...(changed.length ? [{ type: "hp:set", updates: changed.map((row) => ({
      itemId: row.item.id, hp: row.change.afterHP, hpMax: row.change.hpMax, tempHp: row.change.afterTempHp,
      hpIntent: { mode: "damage", amount: row.change.requested, eventId: attackInstanceId },
      expectedHP: bossMetadataSnapshot(row.meta, "hp"), expectedHPMax: bossMetadataSnapshot(row.meta, "hpMax"),
    })) }] : []), ...rows.flatMap(row=>row.wardOperations || []), ...spentMarks, ...markedArea, ...conditionOperations],
    options: {
      commandId: attackInstanceId, correlationId: attackInstanceId, sourceId: sourceItem.id, targetIds: [...rows.map((row) => row.item.id),...(markedArea.length?[sourceItem.id]:[])],
      kind: PC_ATTACK_HISTORY_KIND, label,
      metadataPatches: [
        { id: sourceItem.id, fields: {
          initiativeCard: { mode: "assert", expected: bossMetadataSnapshot(sourceMeta, "initiativeCard") },
          [PC_ATTACK_STATE_FIELD]: { value: state, expected: bossMetadataSnapshot(sourceMeta, PC_ATTACK_STATE_FIELD) },
          ...(stateChanged ? { [CLASS_FEATURE_STATE_FIELD]: { value: nextFeatureState, expected: bossMetadataSnapshot(sourceMeta, CLASS_FEATURE_STATE_FIELD) } } : {}),
        } },
        ...changed.map((row) => targetProfileAssert(row.item)),
      ],
      ...(newUses.length ? { sceneMetadataPreconditions: [
        { key: STATE_KEY, field: "round", value: turnState?.round },
        { key: STATE_KEY, field: "current", value: turnState?.current },
      ] } : {}),
      history: { kind: PC_ATTACK_HISTORY_KIND, label, payload: { causality,
        damageComponents: structuredClone(rows.flatMap((row) => row.damageComponents)),
        ...(rows.some((row) => row.reactionRecords.length) ? { damageReactions: structuredClone(rows.flatMap((row) => row.reactionRecords)) } : {}) } },
    },
  };
}
