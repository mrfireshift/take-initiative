import { fungalCriticalGuard, FUNGAL_HIT } from "./druidFungalBody.js";
import { bondHint } from "./clericPeace.js";
import { symbioticHit } from "./druidSporeAttack.js";
import { wrathOnHit } from "./clericWrath.js";
import { lifeDomain } from "./clericHealing.js";
import { BLESSED_STRIKES } from "./clericOptions.js";
import { BALM } from "./clericOptions.js";
import { MANTLE, mantleSummary } from "./bardSongs.js";
import { COUNTER_CHANNEL, counterButton, counterTarget } from "./rangerCounter.js";
import { elderMagicNote } from "./paladinAncients.js";
import { MORTAL_BULWARK } from "./paladinGlory.js";
import { nimbusSaveNote } from "./paladinWard.js";
import { preySaveNote } from "./rangerSlayerDefense.js";
import { askGame } from "./gameQuestion.js";
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, spatial, words as platformWords } from "#platform";
import { samuraiExtraTurn, samuraiMarker } from "./samuraiTurn.js";
import { LAST_STAND } from "./classProgression.js";
import { AVENGER } from "./paladinVengeance.js";
import { markDisadvantage, vigilantAvailable } from "./cavalier.js";
import { BEGUILE } from "./classProgression.js";
import { majestySources, MAJESTY_NOTE } from "./bardPresence.js";
import { eldritchMarks, STRIKE_NOTE } from "./eldritchStrike.js";
import { HAND, AMBUSH_NOTE, ambushSources } from "./arcaneTrickster.js";
import { HANDS, sneakNote, steadyEyeNote } from "./rogueThief.js";
import { assassinView } from "./rogueAssassin.js";
import { duelistAvailable, strokeAvailable } from "./rogueLuck.js";
import { originReuseOffer } from "./sorcererOptions.js";
import { attackAdvantageBlock } from "./attackAdvantageBlock.js";
import { ID } from "./constants.js";
import { firstFormAttackId } from "./spellGrantedActionsCore.js";
import { STAR_ARROW, fungalZombie } from "./druidOptions.js";
import { featureSheetDestination, sheetId } from "./featureSheetLink.js";
import { theftProfile } from "./spellTheft.js";
import { INFECTION } from "./beastOptions.js";
import { GUIDED, SOUL_DICE, soulDie, isBlade, isSecondBlade } from "./soulknife.js";
import { naturalAttack } from "./beastForm.js";
import { KNOWLEDGE, primalSkills } from "./barbarianOptions.js";
import { strengthCheckNote } from "./characterDerivedStatsCore.js";
import { classSaveNote, brutalDice } from "./barbarianCore.js";
import { aimReady } from "./rogueAim.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { primalChargeView,withPrimalCharge } from "./rangerPrimalCharge.js";
import { companionOf,companionFeature } from "./rangerCompanionLink.js";
import { companionLinkValid } from "./rangerCommands.js";
import { animalStats, beastHas, COORDINATED, STORM_UA } from "./revisedBond.js";
import { companionChecks, companionStrike, companionSceneItems } from "./rangerCompanion.js";
import { fightingStyleDamage, greatWeaponDice, rollGreatWeapon } from "./fightingStyle.js";
import { forgeBonus } from "./clericForge.js";
import { sacredWeaponBenefit } from "./sacredWeapon.js";
import { accuracyAvailable, kenseiBonus, kenseiShot, parryWeapons } from "./monkKensei.js";
import { STORM_AURA, STORM_FURY } from "./stormHerald.js";
import { featureReport } from "./pcAttackActiveChoices.js";
import { PLANAR, planarComponents, detectPortal } from "./rangerHorizon.js";
import { SCOUT, deepFeature, UMBRAL, gloomFeature } from "./rangerGloom.js";
import { battleCastRecorded, spiritAdvantage, canCountAttacks, luckAvailable, focusResult, monkAttackChoices, monkAttackLimit, monkStrike } from "./monkTurn.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { createPcAttackRuntime, pcAttackSmiteSlotPlans, pcAttackSpellSlotPlan } from "./pcAttackExecution.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { quickActionRechargeState } from "./quickActionsCore.js";
import { totemAttackNotes, pcAttackAreaSculpt, pcAttackAreaOutcomes, pcAttackTargetActionImmune, pcAttackTargetConditionImmune, pcAttackTargetEvasion, pcAttackTargetSaveBonus,
  pcAttackAllyCandidates, pcAttackFeetLabel, pcAttackGrappleEscapeAdvantage, pcAttackMonsterFailureText, pcAttackSave, pcAttackSaveLabel as hitSaveLabel } from "./pcAttackCore.js";
import { DODGE_SAVE_NOTE, dodgeSaveAdvantage, SHIELD_MASTER_SAVE_NOTE, shieldMasterDexSave } from "./attackAdvantagePillsCore.js";
import { PC_ATTACK_OUTCOME_LABELS, MAX_PC_ATTACK_EXTRAS, pcAttackPreview, pcAttackRiderOptions, pcAttackSelectionHint, pcAttackActivationOptions,
  pcAttackCantripDiceFor, pcAttackCantripIds, pcAttackResolvedAction, pcAttackOutcomesFor, pcAttackSaveLabel, pcAttackDamageFactor,
  pcAttackCantripPillLabels, pcAttackWeaponCantripOptions, pcAttackActionWeaponCantripIds, pcAttackQuiveringPalm,
  pcAttackModeOptions, pcAttackAreaPreview, pcAttackAreaRowDamage, pcAttackActionPanelCantripIds, pcAttackSpellIds, pcAttackOverchannel, pcAttackBookOptions, pcAttackWithSpellType, pcAttackOpenSpellCast, pcAttackReadiedRelease,
  pcAttackMonsterAreaNote, pcAttackMonsterTags, pcAttackSpellBonusTags, pcAttackWeaponBonusTags, pcAttackMagicToggleable, pcAttackMagicHint, pcAttackPactHint, pcAttackPactWeapon, shepherdWeapon, pcAttackMagicArrow, pcAttackKiWeapon, fireSnakeStrike, pcAttackDefenseText,
  pcAttackRollBonus, pcAttackSaveDC } from "./pcAttackCore.js";
import { STRIKE } from "./psiWarrior.js";
import { initiativeFeature } from "./pcAttackInitiativeCore.js";
import { speciesTeleportRuleId } from "./speciesTeleportCore.js";
import { commandStrike, pushingAttack, adjustedRoll } from "./battleMaster.js";
import { weaponCritical } from "./fighterCore.js";
import { bolstered, bolsteredTotal } from "./barbarianWild.js";
import { naturalOutcome, pcAttackTargetFacts } from "./pcAttackTargetFactsCore.js";
import { pcAttackHasStatblock, pcAttackStatblockLines } from "./pcAttackStatblockCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { MONSTER_PROFILE_FIELD, sanitizeMonsterProfile } from "./monsterProfileCore.js";
import { PC_ATTACK_MONSTER_GROUP_TITLES, pcAttackMonsterActionText, pcAttackMonsterTraitEntries } from "./pcAttackMonsterTraitsCore.js";
import { TRANSFORMATION_FORM_GROUP_TITLES, transformationFormEntries, transformationFormOf, transformationFormStatblockRef } from "./transformationStatblockCore.js";
import { transformationChangeEntries } from "./transformationSpellsCore.js";
import { transformationFormNamed } from "./transformationFormsCore.js";
import { repeatableSaveEffects } from "./monsterRepeatSaveCore.js";
import { monsterStatblockTextRef } from "./monsterStatblockTextCore.js";
import { createMonsterStatblockTextLoader } from "./monsterStatblockTextLoader.js";
import { getPcAttackSpell, pcAttackSpellDice } from "./pcAttackSpellCatalog.js";
import { spellTeleportDestinationPosition } from "./spellTeleportCore.js";
import { resolveWard } from "./wizardWard.js";
import { resolveDivination } from "./wizardDivination.js";
import { PORTENT, portentSpent, abjurerSave, SPELL_SAVE_NOTE } from "./wizardOptions.js";
import { wizardCastBenefit, wizardBookChoice } from "./wizardSpellUse.js";
import { planSpellCastCost, spellLaunchSlotChoices, spellSlotChoices } from "./spellSlotSpendCore.js";
import { pcAttackHasPotentCantrip } from "./pcAttackRiderCatalog.js";
import { getPcAttackCantrip, pcAttackCantripBeams, PC_ATTACK_SAVE_LABELS } from "./pcAttackCantripCatalog.js";
import { totalCharacterLevel } from "./abilityModifiersCore.js";
import { pcAttackCriticalDice } from "./pcAttackRiderCatalog.js";
import { bossActionTargets, bossSelectionTarget, bossTargetLabel, bossTargetParts } from "./bossActionsViewCore.js";
import { DAMAGE_TYPES, damageDefenseCount, damageTypeLabel, damageDefensesForItem, HEAVY_ARMOR_DEFENSE } from "./damageDefensesCore.js";
import { companionPopoverId, openCompanionConsole, openPcAttackConsoleForActor, PC_ATTACK_CONSOLE_CHANNEL, PC_ATTACK_HEIGHT, PC_ATTACK_POPOVER_ID, PC_ATTACK_SPELL_LAUNCH_CHANNEL, PC_ATTACK_WIDTH } from "./pcAttackLauncher.js";
import { companionPanel } from "./companionConsole.js";
import { loadSpellbookSpellReference, spellbookGroupsForProfile, spellbookSpellDetails, spellbookSpellReferenceLoaded } from "./spellbookCatalog.js";
import { spellbookQuickActionId } from "./spellbookCore.js";
import { rulesTextBlock } from "./rulesTextView.js";
import { privateTextMissingNote } from "./privatePackCore.js";
import { getClassFeatureDefinition, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classFeatureTargeting } from "./classFeatureCore.js";
import { escapeHorde, fearHint } from "./rangerHunterDefense.js";
import { multiKey } from "./rangerMultiattack.js";
import { FOE } from "./rangerOptions.js";
import { foeView } from "./rangerFoe.js";
import { thrallDamage } from "./wizardThralls.js";
import { greaterSaveNote, revisedWeaponBonus } from "./rangerRevised.js";
import { slayerPlan, slayerView } from "./rangerSlayer.js";
import { canCamouflage, camouflageLabel, revisedHide, revisedLabel } from "./rangerCamouflage.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { whisperPartners } from "./soulknife.js";
import { weaponTurnBlocker } from "./pcAttackFeatureWeaponCore.js";
import { missingFeatureChoice, pcAttackFeatureForm, pcAttackFeatureRequest } from "./pcAttackFeatureFormCore.js";
import { transformationFormField } from "./pcAttackTransformationField.js";
import { getSpellCatalog, getSpellDefinition } from "./spells-srd.js";
import { spellCanBeReadied } from "./spellCastPhaseCore.js";
import { pcAttackSpellCheckLabel } from "./pcAttackSpellCheckCore.js";
import { reactionBlocked, hasReactionUsed, hasReadiedAction, isOffTurn, isReactionClassFeature, readiedHoldName } from "./reactionTrackerCore.js";
import { openTrackedPopover } from "./popoverDragHost.js";
import { WILD_MAGIC_SURGE_POPOVER_HEIGHT } from "./wildMagicSurgeCore.js";
import { classFeatureDescription, classFeatureDescriptionsLoaded, classFeatureMissingText, loadClassFeatureDescriptions } from "./classFeatureDescriptions.js";
import { pcAttackPickerDefault, pcAttackPickerEntries, pcAttackPickerEntryFor, pcAttackPickerTabs } from "./pcAttackPickerCore.js";
import { spellGrantedActionsForItem } from "./spellGrantedActionsCore.js";
import { PC_MANEUVER_CONTEST, PC_MANEUVER_NOTES, PC_MANEUVER_OUTCOMES, PC_MANEUVER_OUTCOME_LABELS, PC_SHOVE_EFFECTS, PC_SHOVE_EFFECT_LABELS,
  elegantCheck, pcAttackManeuverEntries, pcGrappleHolds, pcGrapplePinOffered, PC_GRAPPLE_PIN_NOTE, pcGrapplesOn, pcManeuverBlocker, pcManeuverLabel } from "./pcAttackManeuverCore.js";
import { PC_STABILIZE_OUTCOMES, PC_STABILIZE_OUTCOME_LABELS } from "./pcAttackTurnActionCore.js";
import { PC_HELP_MODES, PC_HELP_MODE_LABELS, PC_READY_SPELL_NOTE, PC_TURN_ACTION_NOTES, ignoresAttackCover, pcAttackTargetNotes, pcAttackTurnActionEntries,
  pcTurnActionBlocker, pcTurnActionLabel, pcTurnActionTurnBlocker, pcDwarvenFortitudeOffered, pcDwarvenFortitudePlan } from "./pcAttackTurnActionCore.js";
import { isEpicActionId, isLairId, splitParagonId } from "./initiativeSelectionProjectionCore.js";
import { requestSpellAreaPlacement, cancelSpellAreaPlacementRequest, createSpellAreaPlacementRequestId } from "./spellAreaPlacementClient.js";
import { MIRROR_IMAGE_DESTROY_ACTION_ID, mirrorImageNotice, mirrorImageShortNotice, mirrorImageState } from "./mirrorImageCore.js";
import { renderAttackReactions } from "./attackReactionsView.js";
import { legendHit } from "./paladinCapstone.js";
import { offerGloryCounter } from "./gloriousDefense.js";
import { reactionMissVisual, showMissVisual } from "./reactionMissVisual.js";
import { REACTION_PROMPT_CONSOLE_HINT, createReactionPrompt, reactionPromptEffectText, reactionVisualTargetIds } from "./reactionPromptView.js";
import { reactionTriggerEntry } from "./reactionTriggerCatalog.js";
import { wardingInputs } from "./wardingManeuver.js";
import { bastionButtons, bastionFields, bastionInputs, bastionOffers } from "./bastionInputs.js";
import { validBastionRoll } from "./bastionDamage.js";
import { deflectInputs } from "./monkDefenseInputs.js";
import { songDefenseInput } from "./wizardSongDefense.js";
import { isMissileReturn, rangedWeapon } from "./monkDefenseCore.js";
import { isDamageRollReaction } from "./damageReactionCore.js";
import { loadMonsterReactions, readReactionGrid, reactionDistanceFunction } from "./reactionSceneContext.js";
import { pcBreathAreaRuleId, pcMonsterAreaRuleId } from "./pcAttackBreathId.js";
import "./popoverDrag.js";
import { perfBootPage } from "./perfProbe.js";
import { setIconContent } from "./iconGlyph.js";
import { registerInPageMenu } from "./inPageMenus.js";
import { attackKindOf, compactSpellCostLabel, compactTurnPillLabel, hpDeltaBarState, hpRatioState, maneuverVsSides, parseSpellComponents, resourcePipStates, slotGemStates, spellSlotNextCount, targetT4Model, turnPillCostKind } from "./pcAttackVisualCore.js";
import { createAttackBadge, createDeltaHpBar, createHoverTipController, createResourcePips, createSlotGems, createTargetHpBar, renderT4Pill, wrapAmountStepper } from "./pcAttackVisualDom.js";

perfBootPage(OBR);

const META_KEY=`${ID}/meta`;
const STATE_KEY=`${ID}/state`;
const RANGE_LABELS=Object.freeze({melee:"Mischia",ranged:"Distanza"});
const newAttackId=()=>`pc-attack:${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+":"+Math.random().toString(36).slice(2)}`;
const newLaunchId=()=>`pc-launch:${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+":"+Math.random().toString(36).slice(2)}`;
// The tracker acknowledges a launch at once; without it the tracker is closed (it hosts the 🪄 routing).
const LAUNCH_ACK_TIMEOUT_MS=1500;
// Once opened for a cast, the tracker gets this many tries (each LAUNCH_ACK_TIMEOUT_MS) to load and answer.
const TRACKER_OPEN_ATTEMPTS=5;
const newCastId=()=>`pc-cast:${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+":"+Math.random().toString(36).slice(2)}`;

// Undo goes through the existing History, only for the latest confirmed entry (same rule as Boss Actions).
async function defaultPcAttackUndo(entryId,{epoch}) {
  const [{getHistoryEntries,undoHistoryThrough},{HISTORY_UNDO_OUTCOME,normalizeHistoryUndoResult}]=await Promise.all([
    import("./history.js"),import("./historyUndoResultCore.js")]);
  const entries=await getHistoryEntries();
  if(entries[entries.length-1]?.id!==entryId) return {ok:false,message:"Sono presenti modifiche successive: usa la Cronologia."};
  const outcome=normalizeHistoryUndoResult(await undoHistoryThrough(entryId,{sceneEpoch:epoch}));
  return outcome.outcome===HISTORY_UNDO_OUTCOME.COMMITTED ? {ok:true} : {ok:false,message:"Annullamento non applicato: verifica la Cronologia."};
}

// attackMode: an arrow that replaces the attack roll (Seeking, Piercing); area: the creatures of an area attack.
function emptyDraft(action,targetId=null,spellId="",attackMode="") {
  const components=pcAttackResolvedAction(action,spellId,attackMode)?.components || [];
  // reapplied: a magic weapon's struck-through defenses the GM applies again to this hit (lotto M5).
  return {targetId,spellId,attackMode,...(isBlade(action?.id)?{monkMode:isSecondBlade(action.id)?"blade":"attack"}:{}),modeAmount:"",outcome:"",onlyOutcome:false,amounts:Object.fromEntries(components.map(component=>[component.id,""])),ignored:[],reapplied:[],
    riders:{},activations:{},extras:[],woven:{spellId:"",amount:"",secondaryTargetId:"",secondaryAmount:""},
    area:{members:{},proposalKey:""},attackInstanceId:newAttackId(),
    // Avvisi di reazione, lot R3b: the target's reactions to this damage, added by the prompt's Usa.
    damageReactions:[],
    // A leveled attack spell (lotto L4): the cast this registration belongs to, its slot, the type picked, matching d8.
    spell:{castId:newCastId(),slotLevel:null,pact:false,damageType:"",doubles:false,fresh:false}};
}
// The cantrip a cantrip action opens with: the one this attacker used last, when this action still offers it. An action
// that names no spell offers them all, the picker only those the actor knows: the console opens on one the picker shows.
export function defaultCantripId(action,sourceItem,pickerEntries=[]) {
  const offered=[...pcAttackCantripIds(action),...pcAttackSpellIds(action)];
  const listed=(Array.isArray(pickerEntries)?pickerEntries:[]).filter(entry=>entry.actionId===action?.id && offered.includes(entry.spellId)).map(entry=>entry.spellId);
  const choices=listed.length?listed:offered;
  const last=sourceItem?.metadata?.[`${ID}/meta`]?.pcAttackState?.lastAttack?.spellId;
  return choices.includes(last) ? last : choices[0] || "";
}
// Protect unsaved decisions when leaving the attack. Changing its target keeps the draft.
// A bare outcome click with empty amounts/extras is lightweight and does not block switching or closing (CA-D6).
const draftLocked=draft=>!!draft.spell?.bookChoice || !!draft.spell?.overchannel || !!draft.duelist || !!draft.redirected || Object.values(draft.amounts).some(value=>value!=="")
  || Object.values(draft.riders).some(rider=>rider.on && !rider.auto) || Object.values(draft.activations || {}).some(activation=>activation.on) || draft.extras.length>0
  || (draft.damageReactions || []).length>0
  // An area attack's saves (Immune is the console's own, not the GM's).
  || Object.values(draft.area?.members || {}).some(member=>member.on && (member.sculpted || member.outcome && member.outcome!=="immune"));
// Structurally incompatible with the current weapon/attack kind (folded under "Non applicabili (N)").
// Temporarily blocked relevant extras (0 uses, once per turn, missing active buff) stay visible in the main list.
const INCOMPATIBLE_EXTRA_REASON=/^(?:Solo per gli attacchi (?:in mischia|a distanza|con arma)|Solo con (?:la Deflagrazione occulta|un tiro per colpire|un colpo critico)|Solo per i trucchetti|Solo per le Invocazioni da Mago|Serve un colpo (?:con|senz’armi)|Il Colpo Psionico richiede|Colpo Abile richiede|Servono Corpo e Braccia|Solo sui colpi della Raffica|Solo come reazione, fuori dal proprio turno|Solo nel primo round|Il primo colpo di questo combattimento è già stato registrato)/iu;
const isIncompatibleExtraReason=reason=>INCOMPATIBLE_EXTRA_REASON.test(String(reason || "").trim());
// The outcomes that deal damage: a hit, a critical, a failed save (a miss and a passed save deal none).
const hits=outcome=>outcome==="hit" || outcome==="critical" || outcome==="failed";
// Riders and extra components only exist on a hit; a miss sends neither.
export function chosenRiders(draft) {
  return hits(draft?.outcome) ? Object.entries(draft.riders || {}).filter(([,rider])=>rider.on).map(([id,rider])=>({id,type:rider.type,
    amount:rider.rollBonus!=null && String(rider.amount || "").trim() ? Number(rider.amount)+rider.rollBonus : rider.amount,
    ...(rider.slotLevel?{slotLevel:rider.slotLevel}:{}),...(rider.pact?{pact:true}:{}),...(rider.bonus?{bonus:true}:{}),...(rider.onHit?{onHit:true}:{})})) : [];
}
// Activations (maneuvers, Arcane Shot, Stunning Strike…): only with an attack roll. On a miss the console keeps only
// those used on the roll itself (Precision Attack, Guided Strike): the others are unticked as unavailable.
import { inCorona, coronaNote, DAWN } from "./clericOptions.js";
import { ARMS, BOLT, HARM, BURST, FOCUS, OPEN_HAND, SHADOW_STEP } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";
import { MOBILE_BLADE, SLASH, mobileDistances } from "./bardSwords.js";
import { WAILS, wailsInRange } from "./phantom.js";
import { REPELLING } from "./warlockCombat.js";
export function chosenActivations(draft) {
  if(!["hit","critical","miss"].includes(draft?.outcome)) return [];
  return Object.entries(draft.activations || {}).filter(([,activation])=>activation.on).map(([id,activation])=>({id,
    ...(id===MORTAL_BULWARK && activation.nativePlane ? {nativePlane:true} : {}),
    ...(activation.type?{type:activation.type,amount:activation.amount}:{}),...(activation.saveOutcome?{saveOutcome:activation.saveOutcome}:{}),
    ...(id===MOBILE_BLADE && activation.follow ? {follow:true} : {}),
    ...(id===MOBILE_BLADE && activation.pushMeters ? {pushMeters:activation.pushMeters} : {}),
    ...(activation.masterDie ? {masterDie:true} : {}),
    ...(id===WAILS && activation.trinketId?{trinketId:activation.trinketId}:{}),
    ...(id===WAILS && activation.alsoFirst?{alsoFirst:true}:{}),
    ...(activation.secondaryTargetId?{secondaryTargetId:activation.secondaryTargetId}:{}),...(activation.choice?{choice:activation.choice}:{}),
    ...(activation.allyId?{allyId:activation.allyId}:{}),
    ...((id===REPELLING || ((pushingAttack(id) || id===OPEN_HAND && activation.choice==="push") && activation.saveOutcome==="failed")) && activation.pushMeters ? {pushMeters:activation.pushMeters} : {}),
    ...(Array.isArray(activation.tempHp)?{amount:activation.amount,tempHp:activation.tempHp.map(entry=>({targetId:entry.targetId,amount:entry.amount}))}:{}),
    ...(activation.burst?{burstTargetIds:[...activation.burst.ids]}:{})}));
}
// The weapon cantrip woven into a melee weapon attack (only on a hit), with Green-Flame Blade's second creature.
export function chosenWeaponCantrip(draft) {
  const woven=draft?.woven;
  if(!hits(draft?.outcome) || !woven?.spellId) return null;
  return {spellId:woven.spellId,amount:woven.amount,
    ...(woven.secondaryTargetId?{secondary:{targetId:woven.secondaryTargetId,amount:woven.secondaryAmount}}:{})};
}
// An arrow that replaces the attack roll still deals half on a passed save: its extras too.
export function chosenExtras(draft) {
  return hits(draft?.outcome) || (draft?.attackMode && draft?.outcome==="passed")
    ? (draft.extras || []).map(extra=>({type:extra.type,amount:extra.amount,label:extra.label})) : [];
}
// An area attack: every creature hit and its save outcome.
export function areaSummary(result,name="Attacco") {
  // An area without damage (the metallic breath) names only the outcomes: the HP did not move.
  const damaged=(result?.rows || []).some(row=>row.before!==row.after);
  const rows=(result?.rows || []).map(row=>`${row.name} ${PC_ATTACK_OUTCOME_LABELS[row.outcome] || ""}${damaged || row.before!==row.after?`, PF ${row.before} → ${row.after}`:""}`);
  return `Registrato: ${name} su ${rows.length} ${rows.length===1?"creatura":"creature"}.${rows.length?` ${rows.join("; ")}.`:""}`;
}
const typeLabel=type=>{const label=damageTypeLabel(type);return label.charAt(0).toUpperCase()+label.slice(1);};

// A leveled spell: the ray or dart it was, the slot spent at the start of the cast, the caster's healing.
export function spellResultSummary(spell) {
  if(!spell) return "";
  const progress=spell.total>1?` ${spell.leap?"balzo ":""}${spell.index}/${spell.total}`:spell.leap?" balzo":"";
  return [`${spell.name}${progress}, ${spell.slotLevel}° livello`,
    ...(spell.slotSpent?[`speso: ${spell.slotSpent}`]:spell.readiedRelease?["slot già speso alla preparazione"]
      :spell.firstOfCast && !spell.fromActiveSpell?["nessuno slot scalato"]:[]),
    ...(spell.casterHeal?[`il caster recupera ${spell.casterHeal.amount} PF (${spell.casterHeal.before} → ${spell.casterHeal.after})`]:[]),
    ...(spell.leapPending?["d8 uguali: registra il balzo su un'altra creatura entro 9 m"]:[])].join(" · ")+".";
}

// CAP-TEMP: the temporary hit points beside the HP of the result, "+N".
const tempHpText=value=>Number(value)>0?` +${value}`:"";

export function resultSummary(result) {
  const outcome=PC_ATTACK_OUTCOME_LABELS[result?.outcome] || "";
  const name=result?.target?.name || "bersaglio";
  // No damage at all: a miss or a passed save (Potent Cantrip still deals half on a passed save).
  if((result?.outcome==="miss" || result?.outcome==="passed") && !result?.hpChange) return `Registrato: ${outcome} su ${name}.`;
  const hp=result?.hpChange?` PF ${result.hpChange.before}${tempHpText(result.hpChange.tempBefore)} → ${result.hpChange.after}${tempHpText(result.hpChange.tempAfter)}.`:"";
  const damage=(result?.damageComponents || []).reduce((sum,component)=>sum+(Number(component.amount) || 0),0);
  const extras=[...(result?.weaponCantrip?[result.weaponCantrip.name]:[]),...(result?.riders || []).map(rider=>rider.name),
    ...(result?.activations || []).map(activation=>activation.save?`${activation.name} (${PC_ATTACK_OUTCOME_LABELS[activation.save.outcome] || ""})`:activation.name),
    ...(result?.extras || []).map(extra=>extra.label || extra.typeLabel)];
  const second=result?.secondary?` ${result.secondary.name}: PF ${result.secondary.before} → ${result.secondary.after}.`:"";
  // A pill's label may end with its own dot (Prossimo attacco: vant.): one dot, not two.
  const conditions=(result?.conditions || []).length?` ${name}: ${result.conditions.join(", ")}.`.replace(/\.\.$/u,"."):"";
  const tempHp=(result?.tempHp || []).length?` PF temporanei: ${result.tempHp.map(row=>`${row.name} ${row.before} → ${row.after}`).join(", ")}.`:"";
  // Vampiric Bite: the attacker's healing, or its bonus pill.
  const bite=result?.vampiricBite;
  const biteText=!bite?"":bite.mode==="heal"?` Morso vampirico: recuperi ${bite.amount} PF${Number.isFinite(bite.before)?` (${bite.before} → ${bite.after})`:""}.`
    :` Morso vampirico: bonus +${bite.amount} alla prossima prova o tiro per colpire.`;
  const hit=result?.transferText ? outcome+" su "+name+". "+result.transferText : outcome+", "+damage+" danni a "+name;
  return `Registrato: ${hit}.${result?.transferText?"":hp}${extras.length?` Extra: ${extras.join(", ")}.`:""}${second}${conditions}${tempHp}${biteText}`;
}

// Quivering Palm, ended: the save outcome and what it did.
export function quiveringPalmSummary(result) {
  const name=result?.target?.name || "bersaglio";
  if(result?.outcome==="none") return `Registrato: vibrazioni del Palmo Tremante terminate su ${name}, senza effetto.`;
  const hp=result?.hpChange?` PF ${result.hpChange.before}${tempHpText(result.hpChange.tempBefore)} → ${result.hpChange.after}${tempHpText(result.hpChange.tempAfter)}.`:"";
  return `Registrato: Palmo Tremante su ${name}, ${PC_ATTACK_OUTCOME_LABELS[result?.outcome] || ""}.${hp}`;
}

// Grapple, Shove and the end of a grapple: what was registered.
export function maneuverSummary(result) {
  const maneuver=result?.maneuver || {};
  const target=result?.target?.name || "il bersaglio";
  // Grappler's pin (lot F8-2).
  if(maneuver.kind==="grapple-pin") return `Registrato: ${maneuver.grapplerName || "chi afferra"} immobilizza ${maneuver.grappledName || target}: Trattenuti tutti e due finché la presa non finisce.`;
  if(maneuver.kind==="grapple-end") return maneuver.outcome==="release"?`Registrato: ${maneuver.grapplerName || "chi afferra"} lascia andare ${maneuver.grappledName || target}.`
    :`Registrato: ${maneuver.grappledName || target} ${maneuver.outcome==="escaped"?"sfugge alla":"non sfugge alla"} presa di ${maneuver.grapplerName || "una creatura"}.`;
  const name=pcManeuverLabel(maneuver.kind) || "Manovra";
  if(maneuver.outcome!=="success") return `Registrato: ${name} su ${target} fallita.`;
  const effect=maneuver.kind==="grapple"?`${target} Afferrato`:maneuver.effect==="prone"?`${target} Prono`:`${target} spinto via di 1,5 m`;
  return `Registrato: ${name} riuscita, ${effect}.`;
}

// Dash, Disengage, Dodge, Help, Hide and Ready (Azioni tab): what was registered. The result's target is the pill's
// bearer: the creature itself, or the one its Help is for; actor: the console's actor, the helper.
export function turnActionSummary(result,actor="") {
  const action=result?.turnAction || {};
  const name=pcTurnActionLabel(action.kind) || "Azione";
  const holder=result?.target?.name || "la creatura";
  // Lot T4a: the feature that granted it, with what it spent; Adrenaline Rush's temporary hit points after.
  const via=action.via?.name?` (${action.via.name}${action.via.spent?` · ${action.via.spent}`:""})`:"";
  const after=[...(action.via?.tempHp?[`${action.via.tempHp.amount} PF temporanei.`]:[]),...(action.via?.warning?[action.via.warning]:[])]
    .map(text=>` ${text}`).join("");
  const self=`${action.kind==="help"?actor || "la creatura":holder}${via}`;
  if([HANDS,HAND].includes(action.via?.featureId)) return `Registrata azione bonus di ${actor || holder} · ${name}${via}.`;
  if(action.kind==="dash") return `Registrato: ${name} di ${self}, uno scatto in più nel riquadro Movimento.${after}`;
  if(action.kind==="disengage") return `Registrato: ${name} di ${self}, niente attacchi di opportunità fino alla fine del turno.${after}`;
  // Dwarven Fortitude (lot F8-3): the cure with the Dodge.
  if(action.kind==="dodge") return `Registrato: ${name} di ${self}, fino all'inizio del suo prossimo turno.${action.fortitude
    ?` Tempra Nanica: ${action.fortitude.amount} PF (${action.fortitude.before} → ${action.fortitude.after}).`:""}`;
  if(action.kind==="help") return action.mode==="attack"
    ?`Registrato: ${name} di ${self} contro ${holder}, il primo attacco di un alleato ha vantaggio.${after}`
    :`Registrato: ${name} di ${self} a ${holder}, vantaggio alla prossima prova del compito.${after}`;
  if(action.kind==="hide") return `Registrato: ${name} di ${self}${Number.isFinite(action.stealth)?`, Furtività ${action.stealth}`:""}; attaccando si rivela.${after}`;
  if(action.kind==="ready") return `Registrato: ${name} di ${self}, fino all'inizio del suo prossimo turno; si innesca dal menu della card.`;
  // Lot T4b: a movement without opportunity attacks granted by a feature, on the character or the creatures chosen.
  if(action.mantle) return action.via.name+" · "+mantleSummary(action);
  if(action.kind==="no-opportunity") {
    const movers=Array.isArray(action.movers) && action.movers.length?action.movers:[holder];
    return `Registrato: ${action.via?.name || "Capacità"} di ${actor || holder}${action.via?.spent?` (${action.via.spent})`:""}: ${movers.join(", ")} ${
      movers.length>1?"si muovono":"si muove"} senza attacchi di opportunità fino alla fine del turno.${action.reaction?" Reazione segnata.":""}`;
  }
  return `Registrato: ${name}.`;
}

export function bootPcAttack(documentRef=document,overrides={}) {
  const api=overrides.api || OBR;
  const lifecycle=overrides.lifecycle || createSceneLifecycleAdapter({obr:api});
  const runtime=overrides.runtime || createPcAttackRuntime({api,
    getEpoch:()=>lifecycle.currentEpoch(),
    isCurrentEpoch:epoch=>lifecycle.isReady() && lifecycle.currentEpoch()===epoch});
  const undoEntry=overrides.undo || defaultPcAttackUndo;
  const schedule=overrides.schedule || ((callback,delay)=>setTimeout(callback,delay));
  // A monster's full stat block, kept in this browser (fase 4, lotto 5): its traits, reactions and legendary actions.
  let statblockText=overrides.statblockText || null;
  // The view the actor's attacks are read from (Testo dello statblock): its form's in a form, else its monster's; set by
  // the load that is still current (refresh), never by a stale one.
  let monsterView=null;
  async function monsterTraitEntries(item) {
    const card=item?.metadata?.[META_KEY]?.initiativeCard || {};
    // Trasformazioni (16/11/2026): an actor in a form reads the form's stat block, from the GM's archive or its snapshot.
    const shape=transformationFormOf(item?.metadata?.[META_KEY]);
    const shapeRef=transformationFormStatblockRef(shape);
    if(shapeRef) statblockText ||= createMonsterStatblockTextLoader();
    const shapeView=shapeRef?await statblockText.view(shapeRef,{fromArchive:true,revision:shapeRef}).catch(()=>null):null;
    // G28: Shapechange and Animal Shapes let the form change while they last («Cambia forma», renderFormChange).
    const shapeEntries=shape?[...transformationFormEntries(shape,shapeView),...transformationChangeEntries(item)]:[];
    // The console is the GM's (pcAttackLauncher.js): the sheet's rule, an NPC's monster card only.
    const ref=monsterStatblockTextRef({isGM:true,attitude:item?.metadata?.[META_KEY]?.attitude,card});
    if(!ref) return Object.assign(shapeEntries,{view:shape?shapeView:null});
    statblockText ||= createMonsterStatblockTextLoader();
    // Read again only when the card's monster changes (a new import): the reloads on every token change cost nothing.
    const view=await statblockText.view(ref,{itemId:item?.metadata?.[META_KEY]?.assetMonster?item.id:"",fromArchive:card[MONSTER_PROFILE_FIELD]?.source==="5etools",
      revision:JSON.stringify(card[MONSTER_PROFILE_FIELD] || null)}).catch(()=>null);
    return Object.assign([...shapeEntries,...pcAttackMonsterTraitEntries(view)],{view:shape?shapeView:view});
  }
  const params=new URLSearchParams(globalThis.location?.search || "");
  const counter=params.get("counter") && params.get("requestId") ? {
    targetId:params.get("counter"),sourceId:params.get("source"),requestId:params.get("requestId"),turn:params.get("turn"),glory:params.get("glory")==="1"
  } : null;
  const dedicated=!counter && params.get("companion")==="1" && params.get("source");
  const popoverId=counter ? PC_ATTACK_POPOVER_ID+"/"+counter.requestId :
    dedicated ? companionPopoverId(dedicated) : PC_ATTACK_POPOVER_ID;
  if (counter || dedicated) {
    const shell=documentRef.querySelector?.("[data-popover-id]");
    if (shell) shell.dataset.popoverId=popoverId;
  }
  let retaliationTarget=params.get("retaliation") || "";
  let swornTarget=params.get("vengeance") || "";
  let giantTarget=params.get("giantKiller") || "";
  // The open console follows the turn (pcAttackTurnController.js): the actor changes in place.
  let sourceId=overrides.sourceId ?? params.get("source");
  // The picker switches the action (and the spell) in place: both change with it.
  let actionId=overrides.actionId ?? params.get("action") ?? "";
  // The spell the console opens with (the spellbook's or the 🪄 menu's), when the action offers it.
  let requestedSpellId=overrides.spellId ?? params.get("spell") ?? "";
  // The entry last used with each actor, in this browser: opened for the actor without an entry asked (the card's 🗡️,
  // the turn's auto-open, a new actor in place), the console goes back to it. Never needed: storage may be refused.
  const lastEntryKey=id=>`${ID}/pc-attack-last-entry/${id}`;
  const rememberEntry=key=>{try{if(key && sourceId)globalThis.localStorage?.setItem(lastEntryKey(sourceId),key);}catch{}};
  const rememberedEntry=()=>{try{return globalThis.localStorage?.getItem(lastEntryKey(sourceId)) || "";}catch{return "";}};
  let restoreLastAsked=!counter && !actionId && !requestedSpellId;
  const confirmSwitch=(question, targetIds=[], checkSelection=false)=>{
    if(overrides.confirm) return overrides.confirm(question);
    const key=()=>JSON.stringify([sourceId,actionId,launchKey,draft,palmDraft,maneuverDraft,turnActionDraft]);
    const initial=key();
    return askGame(api,{actorId:sourceId,targetIds,checkSelection,...question,
      current:()=>!invalidated && key()===initial});
  };
  // The GM's tracker, opened for a cast (trackerPopover.js, loaded only then): the players' tracker is left as it is.
  const openTracker=overrides.openTracker || (async()=>{
    const module=await import("./trackerPopover.js");
    module.markTrackerPopoverClosed();
    await module.setTrackerPopoverOpen(true);
  });
  const $=id=>documentRef.getElementById(id);
  const form=$("pc-attack-form"),status=$("pc-attack-status"),targetSelect=$("pc-attack-target"),hint=$("pc-attack-target-hint");
  const targetCard=$("pc-attack-target-card"),t4Pill=$("pc-attack-t4-pill");
  const hoverTip=createHoverTipController($("pc-attack-hover-tip"),documentRef);
  const pickerRow=$("pc-attack-picker-row"),weaponStripWrap=$("pc-attack-weapon-strip-wrap");
  const turnPill=$("pc-attack-turn-pill"),turnPillDot=$("pc-attack-turn-pill-dot"),turnPillLabel=$("pc-attack-turn-pill-label");
  const maneuverVs=$("pc-attack-maneuver-vs");
  let lastTargetNotes=[];
  const targetNote=$("pc-attack-target-note");
  // What the roll has to beat, under the target (docs/STUDIO_INFO_RAPIDE_PG.md): the AC or the save, the d20 it needs.
  const targetFacts=$("pc-attack-target-facts");
  // The «Statblock» tab (30/11): a monster's quick reference, shown in place of the attack's form while it is chosen.
  const statblockBox=$("pc-attack-statblock");
  let statblockShown=false;
  const outcomes=$("pc-attack-outcomes"),damage=$("pc-attack-damage"),defensesBox=$("pc-attack-defenses");
  const total=$("pc-attack-total"),apply=$("pc-attack-apply"),undoButton=$("pc-attack-undo");
  const extrasSection=$("pc-attack-extras-section"),ridersBox=$("pc-attack-riders"),extrasBox=$("pc-attack-extras"),addExtra=$("pc-attack-add-extra");
  const extrasUses=$("pc-attack-extras-uses"),unavailableDrawer=$("pc-attack-unavailable-extras"),unavailableSummary=$("pc-attack-unavailable-summary"),unavailableBody=$("pc-attack-unavailable-body");
  const damageHead=$("pc-attack-damage-head"),modifiersBox=$("pc-attack-modifiers");
  let extrasCaptionFused=false;
  const wovenBox=$("pc-attack-woven");
  const activationsBox=$("pc-attack-activations"),activationsCaption=$("pc-attack-activations-caption");
  const palmBox=$("pc-attack-palm"),palmNote=$("pc-attack-palm-note"),palmOutcomes=$("pc-attack-palm-outcomes"),palmAmount=$("pc-attack-palm-amount"),palmApply=$("pc-attack-palm-apply");
  // Quivering Palm: the decision to end the vibrations of the selected target (its own command, its own identity).
  let palmDraft={targetId:"",outcome:"",amount:"",id:newAttackId()};
  // Grapple and Shove (Attacchi tab): the contest's decisions, their own identity; the grapples in progress above the form.
  const maneuverBox=$("pc-attack-maneuver"),maneuverTarget=$("pc-attack-maneuver-target"),maneuverHint=$("pc-attack-maneuver-hint");
  const maneuverEffects=$("pc-attack-maneuver-effects"),maneuverContest=$("pc-attack-maneuver-contest"),maneuverOutcomes=$("pc-attack-maneuver-outcomes");
  const maneuverNote=$("pc-attack-maneuver-note"),grappleBox=$("pc-attack-grapple");
  let maneuverDraft={kind:"",targetId:"",outcome:"",effect:"",id:newAttackId()},grappleSignature="",maneuverSignature="";
  // Help and Hide (Azioni tab): what Help is for and whom, Hide's Stealth total, above the action's card.
  const turnActionBox=$("pc-attack-turn-action"),helpModeRow=$("pc-attack-help-mode-row"),helpModes=$("pc-attack-help-modes");
  const helpTargetRow=$("pc-attack-help-target-row"),helpCaption=$("pc-attack-help-caption"),hideRow=$("pc-attack-hide-row"),hideStealth=$("pc-attack-hide-stealth");
  // Dwarven Fortitude (lot F8-3 of docs/STUDIO_TALENTI.md): its roll with the Dodge.
  const fortitudeRow=$("pc-attack-fortitude-row"),fortitudeInput=$("pc-attack-fortitude");
  const attachStaticStepper=input=>{
    if(!input?.parentNode || typeof input.parentNode.insertBefore!=="function") return;
    if(input.parentNode.className?.includes?.("amount-stepper")) return;
    const parent=input.parentNode,next=input.nextSibling || null;
    parent.insertBefore(wrapAmountStepper(input,documentRef),next);
  };
  attachStaticStepper(hideStealth);
  attachStaticStepper(fortitudeInput);
  const stabilizeRow=$("pc-attack-stabilize-row"),stabilizeOutcomes=$("pc-attack-stabilize-outcomes");
  // Ready (Preparare, lots T3 and T6b): an action (the pill), or a spell of the book, prepared in the spell panel.
  const readyModeRow=$("pc-attack-ready-mode-row"),readyModes=$("pc-attack-ready-modes"),readySpellRow=$("pc-attack-ready-spell-row"),readySpell=$("pc-attack-ready-spell");
  const readySlotRow=$("pc-attack-ready-slot-row"),readySlot=$("pc-attack-ready-slot");
  const applyRow=$("pc-attack-apply-row");
  const reactionRow=$("pc-attack-reaction");
  // ownTurnSeen: the console showed this actor on its own turn. An attack chosen there and registered after the turn
  // moved on is not an opportunity attack: the reaction box then starts unticked.
  // reactionSpentBy: the actor whose reaction the last registered attack spent.
  let useReaction=true,reactionSignature="",ownTurnSeen=false,reactionSpentBy="";
  const cantripRow=$("pc-attack-cantrip-row"),cantripSelect=$("pc-attack-cantrip"),cantripNote=$("pc-attack-cantrip-note");
  const spellControls=$("pc-attack-spell-controls");
  const picker=$("pc-attack-picker"),pickerTabs=$("pc-attack-picker-tabs"),pickerSelect=$("pc-attack-picker-select"),pickerList=$("pc-attack-picker-list");
  const pickerCaption=$("pc-attack-picker-caption");
  // The long lists' search, quick filter pills, and 1-click turn quick-actions bar.
  const pickerSearch=$("pc-attack-picker-search"),pickerFilters=$("pc-attack-picker-filters"),quickActionsBar=$("pc-attack-quick-actions");
  let detailExpanded=false,detailExpandedForKey="";
  // A menu the console draws (the picker's, a target's): its button opens it, Esc or a click elsewhere closes it, the
  // arrows move through its rows.
  const menuRegistrations=[];
  function drawnMenu(container,button,menu) {
    let open=false;
    function setOpen(next,{focus=false}={}) {
      if(!menu || !button) return;
      open=!!next && !busy;
      menu.hidden=!open;
      button.setAttribute("aria-expanded",String(open));
      if(open) {
        (menu.querySelector('[aria-pressed="true"]') || menu.querySelector("button"))?.focus?.();
        // Low in a panel that scrolls, the whole menu comes into view.
        menu.scrollIntoView?.({block:"nearest"});
      } else if(focus) button.focus?.();
    }
    button?.addEventListener("click",()=>setOpen(!open));
    button?.addEventListener("keydown",event=>{if(event.key==="ArrowDown"){event.preventDefault?.();setOpen(true);}});
    menu?.addEventListener("keydown",event=>{
      if(!["ArrowDown","ArrowUp"].includes(event.key)) return;
      event.preventDefault?.();
      const rows=[...menu.querySelectorAll("button")],at=rows.indexOf(documentRef.activeElement);
      rows[Math.max(0,Math.min(rows.length-1,at+(event.key==="ArrowDown"?1:-1)))]?.focus?.();
    });
    documentRef.addEventListener?.("click",event=>{if(open && !event.target?.closest?.(container))setOpen(false);});
    // MN-3: also a press outside the console's window, another menu opening, Escape before the console's keys.
    menuRegistrations.push(registerInPageMenu({doc:documentRef,isOpen:()=>open,close:options=>setOpen(false,options),inside:[container]}));
    return {isOpen:()=>open,setOpen};
  }
  // The attacks and cantrips in a menu of its own: the entry in use on its button, the cost of each on the right.
  const pickerDropdown=$("pc-attack-picker-dropdown"),dropdownButton=$("pc-attack-picker-dropdown-button"),pickerMenu=$("pc-attack-picker-menu");
  const pickerControl=drawnMenu("#pc-attack-picker-dropdown",dropdownButton,pickerMenu),setMenuOpen=pickerControl.setOpen;
  // The target's menus, in the attack and in a maneuver: the creature on the button, its hit points on the right.
  const targetDropdown=$("pc-attack-target-dropdown"),targetButton=$("pc-attack-target-button"),targetMenu=$("pc-attack-target-menu");
  const targetControl=drawnMenu("#pc-attack-target-dropdown",targetButton,targetMenu);
  const maneuverButton=$("pc-attack-maneuver-button"),maneuverMenu=$("pc-attack-maneuver-menu");
  const maneuverControl=drawnMenu("#pc-attack-maneuver-dropdown",maneuverButton,maneuverMenu);
  const helpButton=$("pc-attack-help-button"),helpMenu=$("pc-attack-help-menu");
  const helpControl=drawnMenu("#pc-attack-help-dropdown",helpButton,helpMenu);
  const autoOpenRow=$("pc-attack-auto-open-row"),autoOpenBox=$("pc-attack-auto-open"),autoOpenMonstersBox=$("pc-attack-auto-open-monsters");
  // The header's ⋯: the console's own options, the turn auto-open. A click elsewhere or Esc closes it.
  const moreButton=$("pc-attack-more"),moreMenu=$("pc-attack-more-menu");
  const moreOpen=()=>!!moreMenu && !moreMenu.hidden;
  function setMoreOpen(open,{focus=false}={}) {
    if(!moreMenu) return;
    moreMenu.hidden=!open;
    moreButton?.setAttribute("aria-expanded",String(!!open));
    if(open) moreMenu.querySelector("input")?.focus?.();
    else if(focus) moreButton?.focus?.();
  }
  setMoreOpen(false);
  moreButton?.addEventListener("click",()=>setMoreOpen(!moreOpen()));
  documentRef.addEventListener?.("click",event=>{if(moreOpen() && !event.target?.closest?.("#pc-attack-more-menu, #pc-attack-more"))setMoreOpen(false);});
  menuRegistrations.push(registerInPageMenu({doc:documentRef,isOpen:moreOpen,close:options=>setMoreOpen(false,options),inside:["#pc-attack-more-menu","#pc-attack-more"]}));
  const attackView=$("pc-attack-attack-view"),launchBox=$("pc-attack-launch"),casterLine=$("pc-attack-caster");
  // A monster's card: its Multiattack over the Attacchi tab, its action's note (what the console does not automate).
  const multiattackLine=$("pc-attack-multiattack"),monsterNote=$("pc-attack-monster-note");
  const statblockTextBox=$("pc-attack-statblock-text"),statblockTextBody=$("pc-attack-statblock-text-body");
  // A spell the console does not resolve (launched, woven into a weapon, or by hand): its card replaces the attack form.
  let launchKey="",launchBusy=false,launchSignature="";
  // Lancia / Usa in the fixed row; the spell's accordion in the attack form; one open state for both.
  const launchButton=$("pc-attack-launch-button"),spellDetailsBox=$("pc-attack-spell-details"),spellDetailsBody=$("pc-attack-spell-details-body");
  let detailsOpen=false,spellDetailsSignature="";
  spellDetailsBox?.addEventListener("toggle",()=>{detailsOpen=!!spellDetailsBox.open;});
  launchButton?.addEventListener("click",()=>{
    const entry=currentEntry();
    if(!launching() || !entry) return;
    // 27/11: a monster's entry that acts (renderMonsterUse) and «Cambia forma» (renderFormChange): their action on the
    // fixed button, as every other entry of the console.
    if(entry.mode==="monster"){if(fixedMonsterAction && !launchButton.disabled) void fixedMonsterAction();return;}
    if(entry.mode==="maneuver") void registerManeuver(entry);
    else if(entry.mode==="turn-action") void registerTurnAction(entry);
    else if(entry.mode==="activate") void runFeature(entry);else void launchSpell(entry);
  });
  // The turn moved on while this attack holds decisions: the actor it waits to move to ({sourceId, name}).
  const followBar=$("pc-attack-follow");
  // pendingReady: the attack that held the console is registered, the move is ready.
  let pendingFollow=null,pendingReady=false,followSignature="";
  // Off-turn actions (a reaction, an opportunity attack): the selected creature in the console, then back to the turn's.
  const useSelectedButton=$("pc-attack-use-selected"),useSelectedRow=$("pc-attack-use-selected-row");
  let offPing=null,offAutoOpen=null;
  const extrasCaption=$("pc-attack-extras-caption"),modeCaption=$("pc-attack-mode-caption"),attackFacts=$("pc-attack-facts");
  const modeSelect=$("pc-attack-mode"),outcomeBlock=$("pc-attack-outcome-block"),targetCaption=$("pc-attack-target-caption");
  const areaBox=$("pc-attack-area"),areaList=$("pc-attack-area-list");
  const areaPropose=$("pc-attack-area-propose"),areaAllFailed=$("pc-attack-area-all-failed"),areaAllPassed=$("pc-attack-area-all-passed");
  // A breath weapon's cone or line drawn on the map with the shared area tool (spellAreaRules.js): its creatures are ticked.
  const areaDraw=$("pc-attack-area-draw");
  const placeArea=overrides.placeArea || (request=>requestSpellAreaPlacement(request,{broadcast:api.broadcast,windowRef:globalThis.window}));
  const cancelArea=overrides.cancelArea || (requestId=>cancelSpellAreaPlacementRequest(requestId,{broadcast:api.broadcast}));
  let drawing="";
  // The colour of the drawn shape: the breath's damage type (the metallic breath has none: the arcane colour).
  const breathAreaType=attack=>attack?.breath?(attack.breath.damageType || "force"):"";
  // The shape drawn on the map: a breath's cone or line, a monster's area at its stat block's size (fase 5, lotto 1).
  const areaRuleId=attack=>attack?.monster || attack?.breath?.featureId===BURST?pcMonsterAreaRuleId(attack.area,attack.components?.[0]?.type)
    :pcBreathAreaRuleId(attack?.area?.shape,breathAreaType(attack));
  let presentation=null,draft=null,busy=false,committing=false,invalidated=false,lastUndo=null;
  let focusOnlyOutcome=false;
  const attackerCard=()=>presentation?.item?.metadata?.[META_KEY]?.initiativeCard || {};
  let selection={status:"none",target:null,candidates:[]},selectionSequence=0,refreshTimer=null,liveSignature="";
  // Every creature selected on the map, the attacker included: who a feature acting on the selection reaches ("Su:").
  let selectedItems=[];
  const unsubscribers=[];
  const node=(tag,text="",className="")=>{const element=documentRef.createElement(tag);element.textContent=text;if(className)element.className=className;return element;};
  // kind: "ok" (done), "warn" (cancelled, nothing done), "error"; none for plain information. The text is unchanged.
  const setStatus=(message,kind="")=>{status.textContent=message;status.dataset.kind=message?kind:"";};
  // A save's buttons: the save is named once, above them.
  const SAVE_BUTTON_LABELS=Object.freeze({failed:"Fallito",passed:"Superato",immune:"Immune"});
  const outcomeButtonLabel=outcome=>SAVE_BUTTON_LABELS[outcome] || PC_ATTACK_OUTCOME_LABELS[outcome];
  const mirrorBox=$("pc-attack-mirror-image"),mirrorNote=$("pc-attack-mirror-image-note"),mirrorHit=$("pc-attack-mirror-image-hit");
  let mirrorBusy=false;
  const reactionsBox=$("pc-attack-reactions");
  // Avvisi di reazione (lot R1): the prompt above Registra; its Usa is the reactions' own flow (castTargetReaction).
  // Counterspell at a readied spell's hold answers Prepara, not Registra (after lot T6e).
  const reactionPrompt=createReactionPrompt($("pc-attack-reaction-prompt"),{documentRef,onUse:candidate=>useReactionPrompt(candidate),
    ignoreHint:()=>readyHoldPromptEvent()?"Prepara senza usarla vale come Ignora.":REACTION_PROMPT_CONSOLE_HINT});
  // Lot R3a: the distance between two creatures, read once from the grid, for a reaction on an ally within a few meters.
  let reactionDistance=null, meleeDistance=null;
  if($("pc-attack-reaction-prompt")) void readReactionGrid(api).then(grid=>{
    reactionDistance=reactionDistanceFunction(grid);
    meleeDistance=reactionDistanceFunction({...grid,squares:true});
    reactionPrompt.update(reactionPromptContext());
    if(draft && presentation?.action && attackerCard()?.characterBuild?.some(c=>c.classId==="ladro")) updateRiders();
  }).catch(()=>{});
  // Lot R4: the monsters' reactions from their stat blocks (only with the "Mostri" switch on), read again on refresh.
  let reactionMonsters={},reactionMonstersSignature="";
  function loadReactionMonsters() {
    if(!$("pc-attack-reaction-prompt")) return;
    void loadMonsterReactions(api).then(map=>{
      const signature=JSON.stringify(map);
      if(signature===reactionMonstersSignature) return;
      reactionMonstersSignature=signature;reactionMonsters=map;reactionPrompt.update(reactionPromptContext());
    }).catch(()=>{});
  }
  loadReactionMonsters();
  let reactionsBusy=false;
  // 27/11, a monster's entry that acts (renderMonsterUse): the form chosen and the spell picked, by creature.
  const monsterFormValues=new Map();
  const monsterUseChoice=new Map();
  // Speed of the Adder used in this turn, by creature: the turn it was used in (no write: the console's own memory).
  const actionSpellAsBonusTurn=new Map();
  // The action of the fixed row's button for a monster's entry that acts (setFixedMonsterAction).
  let fixedMonsterAction=null;
  const currentTurnKey=()=>JSON.stringify([presentation?.turnState?.round ?? null,presentation?.turnState?.current ?? null]);
  const targetById=id=>presentation?.targets.find(item=>item.id===id) || null;
  // Any tracked creature, the attacker included (temporary hit points, Bursting Arrow's creatures).
  const creatureById=id=>id===presentation?.item?.id?presentation.item:targetById(id);

  function showUndo(entry) {
    // A turn action names itself when it is undone (Annullato: Schivata); an attack keeps the general line.
    lastUndo=entry?.undoAvailable && entry.historyEntryId ? {historyEntryId:entry.historyEntryId,
      ...(entry.turnAction?{undoneText:`Annullato: ${pcTurnActionLabel(entry.turnAction.kind) || "azione"}.`}:{})} : null;
    undoButton.hidden=!lastUndo;
  }
  // Lotto L4: the spell cast this registration opens or continues, as the core expects it.
  const isSpellAction=()=>presentation?.action?.source?.kind==="spell";
  const openSpellCast=()=>isSpellAction() && draft?.spellId
    ? pcAttackOpenSpellCast({sourceItem:presentation.item,spellId:draft.spellId,turnState:presentation.turnState}) : null;
  // A readied spell held off its turn (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md): this attack releases it.
  const readiedRelease=()=>presentation && draft?.spellId
    ? pcAttackReadiedRelease({sourceItem:presentation.item,spellId:draft.spellId,turnState:presentation.turnState}) : null;
  // A cast left open continues by itself (its id and slot), unless the GM starts a new one.
  function syncSpellDraft() {
    if(!isSpellAction() || !draft) return;
    const spell=getPcAttackSpell(draft.spellId);
    const open=draft.spell.fresh?null:openSpellCast();
    if(open){draft.spell.castId=open.castId;draft.spell.slotLevel=open.slotLevel;draft.spell.pact=open.pact===true;return;}
    // Released: the hold's slot, spent already.
    const release=spell && !spell.fromActiveSpell?readiedRelease():null;
    if(release){draft.spell.slotLevel=Math.max(spell.level,release.slotLevel || spell.level);draft.spell.pact=false;return;}
    if(spell && !spell.fromActiveSpell && !Number.isInteger(draft.spell.slotLevel)) {
      const choices=slotChoices();
      const choice=choices.find(entry=>entry.benefit || entry.current>0) || choices[0] || null;
      draft.spell.slotLevel=choice?.level ?? spell.level;draft.spell.pact=!!choice?.pact;
    }
  }
  function slotChoices() {
    const spell=getPcAttackSpell(draft?.spellId);
    const meta=presentation?.item?.metadata?.[META_KEY] || {};
    return spell?spellSlotChoices({card:meta.initiativeCard,spellId:draft.spellId,characterBuild:meta.initiativeCard?.characterBuild,resources:meta.classFeatureState?.resources || {},spellLevel:spell.level}):[];
  }
  // Read the same cast after reopening the console, changing target or undoing a ray.
  function beamProgress() {
    if(presentation?.action?.source?.kind!=="cantrip" || !draft?.spellId) return null;
    const total=pcAttackCantripBeams(getPcAttackCantrip(draft.spellId),characterLevel());
    if(total<=1) return null;
    const live=pcAttackOpenSpellCast({sourceItem:presentation.item,spellId:draft.spellId,turnState:presentation.turnState});
    const previous=live?.cantrip && live.total===total ? live : null;
    const continuing=previous && !previous.complete;
    return {continuing,complete:!!previous?.complete,total,index:continuing?previous.index+1:1,
      castId:continuing?previous.castId:draft.spell.castId};
  }
  function chosenSpellCast(currentDraft=draft) {
    const beam=beamProgress();
    if(beam) return {castId:beam.castId,beamIndex:beam.index};
    if(!isSpellAction() || !currentDraft?.spellId) return null;
    const spell=currentDraft.spell;
    return {castId:spell.castId,...(Number.isInteger(spell.slotLevel)?{slotLevel:spell.slotLevel}:{}),...(spell.pact?{pact:true}:{}),
      ...(spell.overchannel?{overchannel:spell.overchannel}:{}),
      ...(spell.bookChoice?{bookChoice:spell.bookChoice}:{}),
      ...(spell.damageType?{damageType:spell.damageType}:{}),...(spell.doubles?{doubles:true}:{})};
  }
  const typedAttack=()=>{
    const attack=pcAttackWithSpellType(resolved(),draft?.spell?.damageType,presentation?.item,chosenSpellCast(),presentation?.turnState);
    if (!attack?.components || !draft?.riders?.[PLANAR] || !riderOptions().some(r=>r.id===PLANAR && r.mandatory)) return attack;
    return {...attack,components:planarComponents(attack.components,[{id:PLANAR}])};
  };
  function preview() {
    return pcAttackPreview({action:presentation?.action,linkItems:presentation?.targets,primalCharge:draft?.primalCharge,...kenseiRequest(),favoredFoe:draft?.favoredFoe,foeSlayer:draft?.foeSlayer,assassin:draft?.assassin,stroke:draft?.stroke,duelist:draft?.duelist,focus:draft?.focus,drunkLuck:draft?.drunkLuck,monkMode:draft?.monkMode,monkAbility:draft?.monkAbility,spellId:draft?.spellId,sourceItem:presentation?.item,targetItem:targetById(draft?.targetId),outcome:draft?.outcome,spellCast:chosenSpellCast(),
      amounts:draft?.amounts,ignoredDefenses:draft?.ignored,riders:chosenRiders(draft),extras:chosenExtras(draft),turnState:presentation?.turnState,
      weaponCantrip:wovenCast(),secondaryItem:targetById(secondaryTargetId()),activations:chosenActivations(draft),
      tempHpItems:presentation?[presentation.item,...presentation.targets]:[],attackMode:draft?.attackMode || "",modeAmount:draft?.modeAmount ?? "",
      burstItems:presentation?[presentation.item,...presentation.targets]:[],hitEffect:draft?.hitEffect || null,reappliedDefenses:draft?.reapplied || [],
      damageReactions:activeDamageReactions().map(damageReactionRequest)});
  }
  // Avvisi di reazione, lot R3b: the target's reactions to this damage, lines on the draft (Usa writes nothing). They
  // count only for the target they were added for and an outcome with damage; Registra spends their reaction and resource
  // in the attack's own command (pcAttackExecution.js).
  function activeDamageReactions() {
    const rows=Array.isArray(draft?.damageReactions)?draft.damageReactions:[];
    // Lot R3b-4: an area's creatures with a save outcome, each with its own lines.
    if(draft && isArea()) {
      const damaged=new Set(areaMembers().filter(member=>!member.sculpted && ["failed","passed"].includes(member.outcome)).map(member=>member.item.id));
      // A reduction of the roll (Cutting Words) counts for every creature of the roll.
      return rows.filter(row=>isDamageRollReaction(row)?damaged.size>0:damaged.has(row.targetId));
    }
    if(!draft || !draft.targetId || !draft.outcome || draft.outcome==="miss") return [];
    return rows.filter(row=>row.targetId===draft.targetId);
  }
  const damageReactionRequest=row=>({reactionId:row.reactionId,reactorId:row.reactorId,reactorName:row.reactorName,featureId:row.featureId,targetId:row.targetId,
    ...(row.die?{die:row.die}:{}),...(row.catchMissile?{catchMissile:true}:{}),
    ...bastionFields(row),...(row.pact===true?{pact:true}:{}),
    ...(row.amount!==""?{amount:Number(row.amount)}:{}),...(row.slotLevel!==""?{slotLevel:Number(row.slotLevel)}:{})});
  // A reduction asks the amount rolled at the table; Canzone di Difesa the slot's level.
  const damageReactionMissing=row=>{
    const effect=reactionTriggerEntry(row.reactionId)?.effect || {};
    if(Number.isInteger(effect.perSlotLevel)) return row.slotLevel==="";
    if (row.wardId) return !validBastionRoll(row);
    return ["reduce","reduce-roll"].includes(effect.kind) && row.amount==="";
  };
  // 3C: an area attack (area cantrip, Piercing Arrow): the creatures ticked with their save outcomes, one damage roll.
  const isArea=()=>!!resolved()?.area;
  const areaRiders=()=>Object.entries(draft?.riders || {}).filter(([,rider])=>rider.on)
    .map(([id,rider])=>({id,type:rider.type,amount:rider.amount,...(id===BLESSED_STRIKES?{targetId:rider.targetId}:{})}));
  const areaMembers=()=>Object.entries(draft?.area?.members || {}).filter(([,member])=>member.on)
    .map(([id,member])=>({item:targetById(id),...(member.sculpted?{outcome:"passed",sculpted:true}:{outcome:member.outcome})})).filter(member=>member.item);
  function areaPreview() {
    return pcAttackAreaPreview({action:presentation?.action,monkMode:draft?.monkMode,spellId:draft?.spellId,attackMode:draft?.attackMode || "",sourceItem:presentation?.item,
      members:areaMembers(),amounts:draft?.amounts,riders:areaRiders(),extras:(draft?.extras || []).map(extra=>({...extra})),
      modeAmount:draft?.modeAmount ?? "",turnState:presentation?.turnState,damageReactions:activeDamageReactions().map(damageReactionRequest)});
  }
  const modeOptions=()=>pcAttackModeOptions({action:presentation?.action,sourceItem:presentation?.item,turnState:presentation?.turnState});
  // The second creature of this attack: Green-Flame Blade's, or an activation's (Sweeping Attack, Slashing Flourish…).
  const secondaryTargetId=()=>chosenWeaponCantrip(draft)?.secondary?.targetId
    || chosenActivations(draft).find(activation=>activation.secondaryTargetId)?.secondaryTargetId || "";
  function activationOptions() {
    if(isArea()) return [];
    const masterDice=Object.entries(draft?.activations || {}).filter(([,a])=>a.masterDie).map(([id])=>id);
    return pcAttackActivationOptions({masterDice,action:presentation?.action,monkMode:draft?.monkMode,spellId:draft?.spellId,attackMode:draft?.attackMode || "",sourceItem:presentation?.item,
      targetItem:targetById(draft?.targetId),turnState:presentation?.turnState,riders:chosenRiders(draft),extras:chosenExtras(draft),outcome:draft?.outcome || ""});
  }
  const wovenOptions=()=>pcAttackWeaponCantripOptions(presentation?.action,attackerCard());
  const canReplaceAttack=()=>getEnabledClassFeatures(attackerCard()).some(f=>f.id==="mago-canto-della-lama-attacco-extra");
  const missedBlade=()=>draft?.outcome==="miss" && ["attack","surge"].includes(draft.monkMode) && canReplaceAttack() && wovenOptions().length>0;
  const wovenCast=()=>missedBlade() && draft.woven.spellId ? {spellId:draft.woven.spellId} : chosenWeaponCantrip(draft);
  function riderOptions() {
    return pcAttackRiderOptions({spellCast:chosenSpellCast(),favoredFoe:draft?.favoredFoe,items:presentation?.targets || [],monkMode:draft?.monkMode,distance:meleeDistance,monkAbility:draft?.monkAbility,action:presentation?.action,spellId:draft?.spellId,attackMode:draft?.attackMode || "",sourceItem:presentation?.item,
      targetItem:isArea()?null:targetById(draft?.targetId),turnState:presentation?.turnState});
  }
  const rawAttack=()=>fireSnakeStrike(pcAttackResolvedAction(presentation?.action,draft?.spellId,draft?.attackMode || ""),
    presentation?.item,presentation?.turnState?.round);
  const forged=()=>forgeBonus(presentation?.item,presentation?.action);
  const consecration=()=>sacredWeaponBenefit(presentation?.item,presentation?.action,presentation?.turnState?.round);
  const resolved=()=>{
    const attack=withPrimalCharge(companionStrike(monkStrike(rawAttack(),attackerCard(),draft?.monkAbility),presentation?.item),draft?.primalCharge);
    const bonus=kenseiBonus(presentation?.item,attack)+forged()+(consecration()?.bonus || 0);
    if(!bonus)return attack;
    const base=pcAttackRollBonus(attack,attackerCard());
    return Number.isInteger(base)?{...attack,attackBonus:base+bonus}:attack;
  };
  const parry=$("kensei-parry"),accuracy=$("kensei-accuracy"),shot=$("kensei-shot");
  parry?.addEventListener("change",()=>{draft.parryId=parry.value;renderState();});
  accuracy?.addEventListener("change",()=>{draft.accuracy=accuracy.checked;renderState();});
  shot?.addEventListener("input",()=>{draft.shotRoll=shot.value;renderState();});
  function kenseiRequest() {
    if(!draft)return {};
    return {...(["hit","critical"].includes(draft.outcome) && draft.orderRoll ? {orderRoll:draft.orderRoll} : {}),
      ...(draft.symbioticRoll ? {symbioticRoll:draft.symbioticRoll} : {}),
      ...(["hit","critical"].includes(draft.outcome) && draft.commandRoll ? {commandRoll:Number(draft.commandRoll)} : {}),
      ...(draft.parryId && draft.monkMode==="attack"?{parryId:draft.parryId}:{}),
      ...(draft.accuracy?{accuracy:true}:{}),
      ...(["hit","critical"].includes(draft.outcome) && draft.shotRoll?{shotRoll:Number(draft.shotRoll)}:{})};
  }
  function renderKensei() {
    const box=$("kensei-options");
    if(!box)return;
    const item=presentation?.item, attack=rawAttack();
    box.hidden=!draft || !attack || !item || !attackerCard().characterBuild?.some(c=>c.subclassId==="monaco-via-del-kensei");
    if(box.hidden)return;
    const weapons=draft.monkMode==="attack" && attack.monkWeapon==="unarmed"?parryWeapons(item):[];
    const options=JSON.stringify(weapons.map(w=>[w.id,w.label]));
    if(parry.dataset.options!==options) {
      parry.dataset.options=options;
      parry.replaceChildren(...[{id:"",label:"Senza Parata Agile"},...weapons].map(w=>{
        const option=node("option",w.id?"Parata · "+w.label+" impugnata":w.label);option.value=w.id;return option;
      }));
    }
    parry.hidden=!weapons.length;
    parry.value=draft.parryId || "";
    accuracy.parentElement.hidden=!draft.accuracy && (draft.outcome!=="miss" || !accuracyAvailable(item,attack,presentation.turnState));
    accuracy.checked=!!draft.accuracy;
    shot.parentElement.hidden=!(["hit","critical"].includes(draft.outcome) && kenseiShot(item,attack));
    if(documentRef.activeElement!==shot)shot.value=draft.shotRoll || "";
    const crit=draft.outcome==="critical";
    shot.min=crit?"2":"1";shot.max=crit?"8":"4";
    $("kensei-shot-note").textContent="Tiro del Kensei · "+(crit?"2d4":"1d4")+" separato dai danni";
    parry.disabled=accuracy.disabled=shot.disabled=busy || invalidated;
    const bonus=kenseiBonus(item,attack);
    $("kensei-bonus").textContent=bonus?"Lama affilata · +"+bonus+" al tiro e ai danni. Inserisci il danno senza questo bonus.":"";
    box.hidden=parry.hidden && accuracy.parentElement.hidden && shot.parentElement.hidden && !bonus;
  }
  const monkMode=$("monk-mode"),monkAbility=$("monk-ability");
  monkMode?.addEventListener("change",()=>{draft.monkMode=monkMode.value;renderMonk();renderState();});
  monkAbility?.addEventListener("change",()=>{
    draft.monkAbility=monkAbility.value;
    renderHeader();updateDamageMeta();updateRiders();renderState();
  });
  const guided=$("blade-correction");
  const aimBox=$("monk-focus"),missed=$("monk-missed"),correction=$("monk-correction");
  const surprise=$("rogue-surprise"),deathSave=$("rogue-death-save");
  function assassinForHit() {
    if (!draft || !["hit","critical"].includes(draft.outcome) || !pcAttackOutcomesFor(resolved()).includes("miss")) return null;
    return assassinView(presentation.item,targetById(draft.targetId),presentation.turnState);
  }
  surprise?.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    const view=assassinForHit();
    if (surprise.checked && view && !view.alert) {
      draft.assassin={actionId:presentation.action.id,targetId:draft.targetId,turnKey:view.turnKey,
        spellId:draft.spellId || "",original:draft.outcome,save:""};
      if (fungalCriticalGuard(targetById(draft.targetId))) {
        draft.assassin.negated=true;
        draft.outcome="hit";
        setStatus(FUNGAL_HIT,"ok");
      } else draft.outcome="critical";
    } else if (draft.assassin) {
      draft.outcome=draft.assassin.negated?"hit":draft.assassin.original;
      delete draft.assassin;
    }
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  });
  deathSave?.addEventListener("change",()=>{
    if (!draft?.assassin || busy || invalidated) return;
    draft.assassin.save=deathSave.value;
    renderState();
  });
  function renderAssassin() {
    if (!surprise) return;
    const view=assassinForHit();
    const used=draft?.assassin;
    if (used && (!view || view.alert || used.targetId!==draft.targetId || used.turnKey!==view.turnKey
      || used.actionId!==presentation.action.id || used.spellId!==(draft.spellId || ""))) {
      const targetSwitched=used.targetId!==draft.targetId && !!draft.targetId;
      delete draft.assassin;
      if (targetSwitched && draft.outcome==="critical" && used.original==="hit") {
        draft.outcome="hit";
        setStatus("Assassinare rimosso sul nuovo bersaglio.","warn");
      } else if (["hit","critical"].includes(draft.outcome)) {
        draft.outcome="";
        if (targetSwitched) setStatus("Assassinare rimosso sul nuovo bersaglio: verifica l’esito.","warn");
      }
      renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();
    }
    $("rogue-assassin").hidden=!view || view.alert || !draft?.outcome;
    surprise.checked=!!draft?.assassin;
    surprise.disabled=deathSave.disabled=busy || invalidated;
    deathSave.parentElement.hidden=!surprise.checked || !view?.death;
    deathSave.value=draft?.assassin?.save || "";
    $("rogue-death-dc").textContent="Colpo Mortale · TS Cos "+(view?.dc?"CD "+view.dc:"CD 8 + Des + competenza");
  }
  const duelist=$("rogue-duelist");
  duelist?.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    if (duelist.checked && draft.outcome==="miss" && duelistAvailable(presentation?.item)) {
      draft.duelist={targetId:draft.targetId,actionId:presentation.action.id,spellId:draft.spellId || ""};
      draft.outcome="";
      delete draft.focus;
      delete draft.missedTotal;
    } else if (draft.duelist) {
      delete draft.duelist;
      delete draft.stroke;
      draft.outcome="miss";
    }
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  });
  const slayerBox=$("ranger-slayer"),slayerMode=$("ranger-slayer-mode"),slayerRoll=$("ranger-slayer-roll");
  const slayerConfirm=$("ranger-slayer-confirm");
  const chargeBox=node("label","","option-check class-mod-check"),chargeCheck=node("input"),chargeNote=node("span");
  chargeCheck.type="checkbox";
  chargeCheck.id="primal-charge";
  chargeBox.hidden=true;
  chargeBox.append(chargeCheck,chargeNote);
  slayerBox?.parentNode?.insertBefore?.(chargeBox,slayerBox);
  chargeCheck.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    draft.confirmCharge=chargeCheck.checked;
    renderState();
  });
  function renderCharge() {
    const view=draft && hits(draft.outcome) && primalChargeView(presentation?.item,targetById(draft.targetId),presentation?.turnState,presentation?.action);
    chargeBox.hidden=!view;
    if (!draft || !view && !draft.chargeKey) return;
    const key=view?JSON.stringify(view):"";
    const changed=key!==draft.chargeKey;
    if (changed) {
      draft.chargeKey=key;
      draft.confirmCharge=!!view?.measured;
    }
    const selected=!!view && !!draft.confirmCharge;
    if (changed || selected!==!!draft.primalCharge) {
      delete draft.hitEffect;
      hitSignature="";
      if (selected) {
        draft.primalCharge=view;
        draft.amounts.charge="";
      } else {
        delete draft.primalCharge;
        delete draft.amounts.charge;
      }
      renderDamage();
    }
    if (!view) return;
    chargeCheck.checked=selected;
    chargeCheck.disabled=busy || invalidated;
    chargeNote.textContent="Carica · "+(view.measured?"percorso rilevato":"conferma 6 m in linea retta verso il bersaglio")+
      " · +"+(draft.outcome==="critical"?"2d6":"1d6")+" taglienti e TS Forza CD "+view.dc+" per non cadere prono.";
  }
  const foeBox=node("label","","option-check class-mod-check"),foeCheck=node("input"),foeBody=node("span","","class-mod-body"),foeTitle=node("span","Avversario Prescelto","class-mod-title"),foeSub=node("span","","class-mod-sub"),foeUses=node("span","","class-mod-uses");
  foeCheck.type="checkbox";
  foeCheck.id="ranger-foe";
  foeBox.hidden=true;
  foeBody.append(foeTitle,foeSub);
  foeBox.append(foeCheck,foeBody,foeUses);
  slayerBox?.parentNode?.insertBefore?.(foeBox,slayerBox);
  function currentFoe() {
    return draft && !isArea() && ["hit","critical"].includes(draft.outcome) && resolved() &&
      pcAttackOutcomesFor(resolved()).includes("miss")
      ? foeView(presentation.item,targetById(draft.targetId),presentation.turnState,draft.favoredFoe) : {};
  }
  foeCheck.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    if (foeCheck.checked) draft.favoredFoe=currentFoe().choice;
    else delete draft.favoredFoe;
    updateRiders();renderState();
    if (draft.riders?.[FOE]?.on) focusAmount(ridersBox,"rider",FOE);
  });
  function renderFoe() {
    const view=currentFoe();
    if (draft?.favoredFoe && !view.marking) {
      delete draft.favoredFoe;
      updateRiders();
    }
    foeBox.hidden=!view.choice && !view.reason;
    if (foeBox.hidden) return;
    foeCheck.checked=!!view.marking;
    foeCheck.disabled=busy || invalidated || !view.choice;
    foeSub.textContent=view.reason || ("Marca 1 min · "+(view.previous?"sostituisce "+view.previous:"concentrazione"));
    foeUses.textContent=!view.reason && Number.isFinite(view.remaining)?`${view.remaining}/${view.maximum ?? view.remaining}`:"";
    foeUses.hidden=!foeUses.textContent;
  }
  function changeSlayer() {
    if (!draft || busy || invalidated) return;
    if (draft.foeSlayer?.mode==="attack") draft.outcome="";
    delete draft.foeSlayer;
    if (slayerMode.value) {
      const mode=slayerMode.value;
      const choice={mode,targetId:draft.targetId,confirmed:slayerConfirm.checked};
      if (mode==="attack") {
        choice.total=slayerRoll.value===""?null:Number(slayerRoll.value);
        const plan=slayerPlan(choice,presentation.item,targetById(draft.targetId),presentation.turnState,"",true);
        draft.outcome=plan.expected || "";
      }
      draft.foeSlayer=choice;
    }
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  }
  slayerMode?.addEventListener("change",changeSlayer);
  slayerRoll?.addEventListener("input",changeSlayer);
  slayerConfirm?.addEventListener("change",changeSlayer);
  function renderSlayer() {
    if (!slayerBox) return;
    const target=draft && targetById(draft.targetId);
    const view=target && resolved() && !isArea() && pcAttackOutcomesFor(resolved()).includes("miss")
      ? slayerView(presentation.item,target,presentation.turnState,!!draft.favoredFoe) : null;
    const attackChoice=slayerMode?.querySelector?.('option[value="attack"]');
    if (attackChoice) attackChoice.disabled=!!draft?.favoredFoe;
    slayerBox.hidden=!view || !!view.reason;
    if (draft?.foeSlayer && (slayerBox.hidden || draft.foeSlayer.targetId!==draft.targetId)) {
      const targetSwitched=draft.foeSlayer.targetId!==draft.targetId && !!draft.targetId;
      if (draft.foeSlayer.mode==="attack") {
        draft.outcome="";
        if (targetSwitched) setStatus("Sterminatore di Nemici rimosso sul nuovo bersaglio: verifica l’esito.","warn");
      } else if (targetSwitched) setStatus("Sterminatore di Nemici rimosso sul nuovo bersaglio.","warn");
      delete draft.foeSlayer;
    }
    if (slayerBox.hidden) return;
    const choice=draft.foeSlayer;
    slayerMode.value=choice?.mode || "";
    slayerConfirm.parentElement.hidden=view.match===true;
    slayerConfirm.checked=!!choice?.confirmed;
    slayerRoll.parentElement.hidden=choice?.mode!=="attack";
    if (slayerRoll!==documentRef.activeElement) slayerRoll.value=String(choice?.total ?? "");
    slayerMode.disabled=slayerRoll.disabled=slayerConfirm.disabled=busy || invalidated;
    const plan=slayerPlan(choice,presentation.item,target,presentation.turnState,draft.outcome,true,!!draft.favoredFoe);
    const corrected=plan.record?.corrected;
    $("ranger-slayer-note").textContent="Saggezza "+(view.bonus>=0?"+":"")+view.bonus+" · "+(plan.reason ||
      (corrected!==undefined ? "Totale "+corrected+(plan.expected?" contro CA "+plan.record.ac:" · indica l’esito.")
        : "Una volta nel tuo turno. Inserisci i valori senza il bonus."));
  }
  const legend=$("paladin-legend");
  const legendKey=()=>draft?.targetId && legendHit(presentation?.item,presentation?.turnState,resolved());
  legend?.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    const turn=legendKey();
    if (legend.checked && draft.outcome==="miss" && turn) {
      draft.stroke={targetId:draft.targetId,actionId:presentation.action.id,spellId:"",legend:turn};
      draft.outcome="hit";
    } else if (draft.stroke?.legend) {
      delete draft.stroke;
      draft.outcome="miss";
    }
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  });
  const stroke=$("rogue-stroke");
  stroke?.addEventListener("change",()=>{
    if (!draft || busy || invalidated) return;
    if (stroke.checked && draft.outcome==="miss" && strokeAvailable(presentation?.item)) {
      draft.stroke={targetId:draft.targetId,actionId:presentation.action.id,spellId:draft.spellId || ""};
      draft.outcome="hit";
    } else if (draft.stroke) {
      delete draft.stroke;
      draft.outcome="miss";
    }
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  });
  const luck=$("monk-luck");
  luck?.addEventListener("change",()=>{draft.drunkLuck=luck.checked;renderState();});
  function renderAim() {
    if (duelist) {
      const used=draft?.duelist;
      if (used && (draft.targetId!==used.targetId || (draft.spellId || "")!==used.spellId || presentation?.action?.id!==used.actionId)) {
        const targetSwitched=draft.targetId!==used.targetId && !!draft.targetId;
        delete draft.duelist;
        delete draft.stroke;
        draft.outcome="";
        if (targetSwitched) setStatus("Maestro Duellante rimosso sul nuovo bersaglio: verifica l’esito.","warn");
        renderOutcomes();renderDamage();updateRiders();updateActivations();
      }
      duelist.checked=!!draft?.duelist;
      duelist.parentElement.hidden=!duelist.checked && (!draft?.targetId || draft.outcome!=="miss" || !duelistAvailable(presentation?.item));
      duelist.disabled=busy || invalidated;
    }
    if (legend) {
      const turn=legendKey();
      const used=draft?.stroke?.legend;
      if (used && (used!==turn || draft.stroke.targetId!==draft.targetId || draft.stroke.actionId!==presentation?.action?.id)) {
        if (draft.stroke.targetId!==draft.targetId) setStatus("Leggenda Vivente rimossa sul nuovo bersaglio. Verifica l’esito.","warn");
        delete draft.stroke;
        if (draft.outcome==="hit") draft.outcome="";
        renderOutcomes();renderDamage();updateRiders();updateActivations();
      }
      legend.checked=!!draft?.stroke?.legend;
      legend.parentElement.hidden=!legend.checked && (!turn || draft.outcome!=="miss");
      legend.disabled=busy || invalidated;
    }
    if (stroke) {
      const used=draft?.stroke;
      if (used && (draft.targetId!==used.targetId || (draft.spellId || "")!==used.spellId
          || presentation?.action?.id!==used.actionId || (draft.outcome!=="hit" && !draft.assassin))) {
        const targetSwitched=draft.targetId!==used.targetId && !!draft.targetId;
        delete draft.stroke;
        if (draft.outcome==="hit") draft.outcome="";
        if (targetSwitched) setStatus("Colpo di Fortuna rimosso sul nuovo bersaglio: verifica l’esito.","warn");
        renderOutcomes();renderDamage();updateRiders();updateActivations();
      }
      stroke.checked=!!draft?.stroke && !draft.stroke.legend;
      stroke.parentElement.hidden=!stroke.checked && (!draft?.targetId || draft.outcome!=="miss" || !strokeAvailable(presentation?.item));
      stroke.disabled=busy || invalidated;
    }
    if (luck) {
      luck.parentElement.hidden=!draft || !resolved() || !pcAttackOutcomesFor(resolved()).includes("miss")
        || (!draft.drunkLuck && !luckAvailable(presentation?.item));
      luck.disabled=busy || invalidated;
      luck.checked=!!draft?.drunkLuck;
    }
    if(!aimBox)return;
    const target=targetById(draft?.targetId);
    if(draft?.focus && (draft.focus.target!==draft.targetId || draft.focus.action!==actionId)) {
      const targetSwitched=draft.focus.target!==draft.targetId && !!draft.targetId;
      draft.outcome=""; delete draft.focus; delete draft.missedTotal;
      if (targetSwitched) setStatus("Correzione al tiro rimossa sul nuovo bersaglio: verifica l’esito.","warn");
    }
    const features=draft && target?getEnabledClassFeatures(attackerCard()):[];
    const canFocus=features.some(f=>f.id===FOCUS);
    const blade=guided && draft && isBlade(resolved()?.id) && features.some(f=>f.id===GUIDED);
    aimBox.hidden=!draft || !target || (!draft.focus && draft.outcome!=="miss") ||
      (!canFocus && !blade) || !pcAttackOutcomesFor(resolved()).includes("miss");
    if(aimBox.hidden)return;
    const label=$("miss-correction-label");
    if(label) label.textContent=[canFocus && "Mira focalizzata",blade && "Colpi Guidati"].filter(Boolean).join(" · ");
    correction.hidden=!canFocus;
    if(guided) {
      guided.hidden=!blade;
      if(blade) {
        const die=soulDie(attackerCard());
        const empty=presentation.item?.metadata?.[META_KEY]?.classFeatureState?.resources?.[SOUL_DICE]?.current===0;
        const choices=[empty?"Dadi psionici esauriti":"Colpi Guidati · 1d"+die,...Array.from({length:die},(_,i)=>"+"+(i+1))];
        guided.replaceChildren(...choices.map((text,i)=>{const entry=node("option",text);entry.value=String(i);return entry;}));
        guided.value=String(draft.focus?.bladeRoll || 0);
        guided.disabled=busy || invalidated || !!draft.stroke || (empty && !draft.focus?.bladeRoll);
      }
    }
    correction.disabled=missed.disabled=busy || invalidated || !!draft.stroke;
    correction.value=String(draft.focus?.ki || 0);
    if(missed!==documentRef.activeElement)missed.value=String(draft.missedTotal ?? "");
    const aim=draft.focus?focusResult(presentation.item,target,draft.focus):null;
    $("monk-corrected").textContent=aim?.reason || (aim
      ? "Totale "+aim.corrected+" · "+(aim.outcome ? "CA "+aim.ac+(aim.outcome==="hit"?" · colpito":" · mancato") : "Verifica la CA e indica l’esito.")
      : blade?"Spendi il dado solo se la lama colpisce.":"Scegli il costo dopo un tiro mancato.");
  }
  function changeAim() {
    if(!draft || busy || invalidated)return;
    draft.missedTotal=missed.value===""?null:Number(missed.value);
    const bladeRoll=guided && !guided.hidden ? Number(guided.value) : 0;
    draft.focus={ki:correction.hidden?0:Number(correction.value),...(bladeRoll?{bladeRoll}:{}),total:draft.missedTotal,target:draft.targetId,action:actionId};
    const aim=focusResult(presentation.item,targetById(draft.targetId),draft.focus);
    if(!draft.focus.ki && !bladeRoll) delete draft.focus;
    draft.outcome=aim.outcome || "miss";
    renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
  }
  guided?.addEventListener("change",changeAim);
  correction?.addEventListener("change",changeAim);
  missed?.addEventListener("input",changeAim);
  function renderMonk() {
    const box=$("monk-options");
    if(!box)return;
    const card=attackerCard(), action=rawAttack(), item=presentation?.item, turn=presentation?.turnState;
    const order=item?.metadata?.[META_KEY]?.pcAttackState?.monkTurn;
    const beast=order?.turnKey===currentInitiativeTurnKey(turn) && order?.beastOrder?.kind==="attack";
    const woven=wovenCast(),casting=!!(action?.cantrip || woven);
    const bladeCast=casting && canReplaceAttack() && !beamProgress()?.continuing;
    box.hidden=!!counter?.glory || !draft || !action || action.id===STAR_ARROW ||
      (!bladeCast && !!(action.source || action.save || action.mode || action.spell || casting))
      || !(beast || canCountAttacks(card) || beastHas(item?.metadata?.[META_KEY],COORDINATED) || beastHas(item?.metadata?.[META_KEY],STORM_UA));
    if(box.hidden){if(turnPill)turnPill.hidden=true;return;}
    const monk=card.characterBuild?.some(c=>c.classId==="monaco");
    const choices=isMissileReturn(action.id) ? [] :
      monkAttackChoices(item,turn,woven?{...action,cantrip:woven}:action,targetById(draft.targetId));
    if (draft.monkMode===undefined && order?.turnKey===currentInitiativeTurnKey(turn) && order?.distantPending) {
      draft.monkMode=choices.find(c=>["attack","distant","surge","distant-surge"].includes(c.id))?.id;
    }
    if (draft.monkMode===undefined && beast && choices.some(c=>c.id==="companion")) draft.monkMode="companion";
    if(counter && !counter.glory && choices.some(c=>c.id==="slayer-counter")) draft.monkMode="slayer-counter";
    if(swornTarget && draft.targetId===swornTarget && choices.some(c=>c.id==="soul-vengeance")) {
      draft.monkMode="soul-vengeance";
      swornTarget="";
    }
    if(giantTarget && draft.targetId===giantTarget && choices.some(c=>c.id==="giant-killer")) {
      draft.monkMode="giant-killer";
      giantTarget="";
    }
    if(retaliationTarget && draft.targetId===retaliationTarget && choices.some(c=>c.id==="retaliation")) {
      draft.monkMode="retaliation";
      retaliationTarget="";
    }
    if ((bladeCast || (action.spellAttack && action.id!==BOLT)) && !choices.length && !draft.monkMode) {box.hidden=true;if(turnPill)turnPill.hidden=true;return;}
    const abilities=bladeCast?[]:["str","dex"].flatMap(id=>{
      const strike=monkStrike(action,card,id);
      return strike===action?[]:[{id,label:(id==="str"?"For":"Des")+" · tiro "+(strike.attackBonus>=0?"+":"")
        +strike.attackBonus+" · danno "+strike.components[0].formula}];
    });
    function list(select, options, original, value) {
      const signature=JSON.stringify(options);
      if(select.dataset.options!==signature) {
        select.dataset.options=signature;
        select.replaceChildren(...[{id:"",label:original},...options].map(({id,label})=>{
          const option=node("option",label);option.value=id;return option;
        }));
      }
      select.value=value || "";
      select.disabled=busy || invalidated;
      select.hidden=!options.length && !value;
    }
    monkMode.setAttribute("aria-label",casting?"Lancio del trucchetto":"Conteggio degli attacchi");
    list(monkMode,choices,casting?"Lancio separato":isBlade(action.id)?"Scegli l’azione":"Attacco isolato",draft.monkMode);
    list(monkAbility,abilities,action.id===ARMS?"Braccia · Saggezza":"Usa i valori della scheda",draft.monkAbility);
    if(turnPill) {
      const showPill=!monkMode.hidden && !statblockShown && !launching();
      turnPill.hidden=!showPill;
      if(showPill) {
        const selectedOpt=(monkMode.options?monkMode.options[monkMode.selectedIndex]:null)
          || [...(monkMode.children || [])].find(o=>o.value===monkMode.value) || monkMode.children?.[0];
        const fullLabel=selectedOpt?.textContent || "Attacco isolato";
        if(turnPillLabel) turnPillLabel.textContent=compactTurnPillLabel(fullLabel);
        if(turnPillDot) turnPillDot.dataset.cost=turnPillCostKind(fullLabel,monkMode.value);
        turnPill.title=fullLabel;
        const targetHost=(pickerDropdown && !pickerDropdown.hidden) || (pickerSelect && !pickerSelect.hidden)?pickerRow:weaponStripWrap;
        if(targetHost && turnPill.parentNode!==targetHost) targetHost.append(turnPill);
      }
    }
    const modeLabel=$("monk-mode-label");
    if(modeLabel) modeLabel.hidden=turnPill?monkAbility.hidden:monkMode.hidden;
    const record=item?.metadata?.[META_KEY]?.pcAttackState?.monkTurn;
    const progress=record?.turnKey===currentInitiativeTurnKey(turn) ? record : null;
    const operationalNotes=casting?[]:[
      beast ? "Ordine del Ranger · attacchi "+progress.attacks+"/"+progress.beastOrder.limit :
      progress?.actionFeature ? "Azione già usata"+(progress.bonus?" · bonus usato":"") : progress && "Attacco "+progress.attacks+"/"+monkAttackLimit(card,item,action,progress)+(progress.bonus?" · bonus usato":""),
      progress?.warSpell && !progress.bonus && (battleCastRecorded(progress)?"Magia da Battaglia":"Magia da Guerra")+" disponibile · "+(getSpellDefinition(progress.warSpell)?.displayName || progress.warSpell),
      progress?.surgeFeature ? "Azione Impetuosa già usata" : progress?.surge && "Azione Impetuosa · "+progress.surgeAttacks+" attacchi aggiuntivi",
      progress?.bonus==="flurry" && "Raffica "+progress.flurryHits+(progress.flurryTargets?"/5 · bersagli diversi":"/2"),
      draft.monkMode?.startsWith("volley") ?
        "Un tiro per bersaglio. Conferma munizioni, centro visibile e gittata. Al primo tiro scegli il centro sulla mappa." :
      draft.monkMode?.startsWith("whirlwind") ? "Un tiro per bersaglio entro 1,5 m dal Ranger." :
      draft.monkMode==="horde" && action.range==="ranged" && !action.rangeFeet?.normal ?
        "Conferma la gittata della stessa arma. La console controlla la distanza tra i due bersagli." :
      draft.monkMode==="slayer-counter" ? "Confermi che la preda ti impone un TS ancora da tirare. Se colpisci, lo superi." :
      draft.monkMode==="soul-vengeance" ? "Confermi che il nemico marchiato ha appena attaccato, anche mancando." :
      draft.monkMode==="ua-coordinated" ? "Confermi che la bestia vede il Ranger mentre usa Attacco. Spendi la reazione della bestia." :
      draft.monkMode==="ua-storm" ? "Un tiro in mischia per bersaglio entro 1,5 m dalla bestia." :
      draft.monkMode==="giant-killer" ? "Confermi che il bersaglio è Grande o più, lo vedi e ti ha appena attaccato, anche mancando." :
      draft.monkMode==="retaliation" ? "Confermi di aver appena subito danni dal bersaglio entro 1,5 m." : null,
      monk && progress?.attacks>0 && !progress.bonus && !progress.qualifies && "Il colpo bonus gratuito richiede un’arma da monaco o un colpo senz’armi.",
      abilities.length && "For e Des usano i valori base, senza bonus magici.",
    ].filter(Boolean);
    const setupNotes=bladeCast?[]:[
      monk && !action.monkWeapon && !action.kenseiWeapon && "Configura arma da monaco in scheda.",
      monk && card.monkEquipment!=="martial" && "Verifica Arti Marziali in Statistiche.",
    ].filter(Boolean);
    const monkNoteEl=$("monk-note");
    monkNoteEl.textContent=[...operationalNotes,...setupNotes].join(" ");
    monkNoteEl.className=operationalNotes.length?"card-note":"card-note monk-setup-note";
    monkNoteEl.hidden=!monkNoteEl.textContent;
    box.hidden=(turnPill?true:monkMode.hidden) && monkAbility.hidden && monkNoteEl.hidden;
  }
  const characterLevel=()=>totalCharacterLevel(presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.characterBuild);
  // Booming Blade and Green-Flame Blade are cast with a melee weapon attack: the cantrip console points there (or
  // says that this actor has no melee weapon attack to cast them with).
  function weaponCantripHint() {
    const names=pcAttackActionWeaponCantripIds(presentation?.action,attackerCard()).map(spellId=>getPcAttackCantrip(spellId)?.name).filter(Boolean);
    if(!names.length) return "";
    const listed=names.length>1?`${names.slice(0,-1).join(", ")} e ${names.at(-1)}`:names[0];
    const hasMeleeWeapon=(Array.isArray(attackerCard().quickActions)?attackerCard().quickActions:[])
      .some(action=>action?.kind==="attack" && action?.source?.kind!=="cantrip" && (action.range || "melee")==="melee");
    return hasMeleeWeapon
      ?`${listed}: usal${names.length>1?"e":"a"} dall'attacco con arma da mischia (Extra al colpo › Trucchetto con l'arma).`
      :`${listed}: aggiungi all'attore un'azione Attacco con arma da mischia per usarl${names.length>1?"e":"a"}.`;
  }
  // Create Bonfire: a lasting zone with concentration, cast from the spell panel.
  function panelCantripHint() {
    const names=pcAttackActionPanelCantripIds(presentation?.action,attackerCard()).map(spellId=>getPcAttackCantrip(spellId)?.name).filter(Boolean);
    return names.length?`${names.join(", ")}: lancialo dal pannello incantesimi (zona con concentrazione e TS all'ingresso).`:"";
  }
  // Cantrip actions: the cantrip picker, the on-hit effect still resolved by hand and Eldritch Blast's beams.
  // Leveled attack spells (lotto L4): the spell picker, its slot, the type, matching d8 and where the cast stands.
  function renderSpell() {
    const offered=pcAttackSpellIds(presentation.action);
    cantripRow.hidden=!offered.length;
    cantripSelect.setAttribute("aria-label","Incantesimo");
    cantripSelect.replaceChildren(...offered.map(spellId=>{
      const spell=getPcAttackSpell(spellId);
      const option=node("option",spell?`${spell.name} · ${spell.level}°`:spellId);option.value=spellId;return option;}));
    cantripSelect.value=draft.spellId;cantripSelect.disabled=busy;cantripSelect.hidden=pickerShown();
    const spell=getPcAttackSpell(draft.spellId);
    syncSpellDraft();
    const open=draft.spell.fresh?null:openSpellCast();
    const release=!open && spell && !spell.fromActiveSpell?readiedRelease():null;
    const controls=[];
    if(spell && !spell.fromActiveSpell) {
      const choices=slotChoices();
      const slot=node("select","","inline-select");slot.setAttribute("aria-label","Slot");
      const options=choices.length?choices.map(choice=>{const option=node("option",choice.benefit?choice.label:`Slot ${choice.label}`);option.value=choice.pact?"pact":String(choice.level);return option;})
        :[spell.level,...[1,2,3,4,5,6,7,8,9].filter(level=>level>spell.level)].map(level=>{const option=node("option",`Slot di ${level}°`);option.value=String(level);return option;});
      slot.replaceChildren(...options);
      slot.value=draft.spell.pact?"pact":String(draft.spell.slotLevel ?? spell.level);
      slot.disabled=busy || !!open || !!release;
      slot.addEventListener("change",()=>{
        const choice=choices.find(entry=>(entry.pact?"pact":String(entry.level))===slot.value);
        delete draft.spell.overchannel;
        if(draft.spell.bookChoice) {
          delete draft.spell.bookChoice;
          draft.ignored=[];draft.reapplied=[];
        }
        draft.spell.slotLevel=choice?.level ?? Number(slot.value);draft.spell.pact=!!choice?.pact;renderSpell();renderDamage();updateDamageMeta();renderState();});
      controls.push(slot);
      const optionsBook=!open && !release ? pcAttackBookOptions(presentation.item,draft.spellId,draft.spell.slotLevel,draft.spell.pact) : [];
      if(!optionsBook.some(o=>o.value===draft.spell.bookChoice)) delete draft.spell.bookChoice;
      if(optionsBook.length) {
        const select=node("select","","inline-select");
        select.setAttribute("aria-label","Libro risvegliato");
        select.disabled=busy;
        const normal=node("option","Danno originale");normal.value="";
        select.replaceChildren(normal,...optionsBook.map(o=>{
          const option=node("option","Libro · "+damageTypeLabel(o.transmutedType.bookTo));
          option.value=o.value;option.title=o.label;return option;
        }));
        select.value=draft.spell.bookChoice || "";
        select.title=optionsBook.find(o=>o.value===select.value)?.label || "Libro risvegliato";
        select.addEventListener("change",()=>{
          draft.spell.bookChoice=select.value;
          draft.ignored=[];draft.reapplied=[];
          renderSpell();renderDamage();updateRiders();updateActivations();renderState();
        });
        controls.push(select);
      }
      const offer=!open && !release && pcAttackOverchannel(presentation.item,draft.spellId,draft.spell.slotLevel);
      if(!offer) delete draft.spell.overchannel;
      else {
        const label=node("label","","option-check"), box=node("input");
        box.type="checkbox";box.dataset.overchannel="true";box.disabled=busy;box.checked=!!draft.spell.overchannel;
        box.addEventListener("change",()=>{
          if(box.checked) draft.spell.overchannel=offer;
          else delete draft.spell.overchannel;
          updateDamageMeta();renderState();
        });
        label.title="Saturazione Magica";
        label.append(box,node("span",offer.uncertain?"Massimizza se da Mago":"Massimizza"));
        controls.push(label);
        if(offer.dice) controls.push(node("small",offer.dice+"d12 necrotici su di te"));
      }
      if(open) {
        const fresh=node("button","Nuovo lancio","mini-button");fresh.type="button";fresh.disabled=busy;
        fresh.addEventListener("click",()=>{draft.spell={castId:newCastId(),slotLevel:null,pact:false,damageType:"",doubles:false,fresh:true};renderSpell();renderDamage();updateDamageMeta();renderState();});
        controls.push(fresh);
      }
    }
    if(spell?.types && !draft.spell.bookChoice && !open?.bookDamage) {
      const type=typeSelect(spell.types,draft.spell.damageType,{placeholder:"— Tipo di danno —",className:"inline-select"});type.setAttribute("aria-label","Tipo di danno");
      type.disabled=busy;
      type.addEventListener("change",()=>{draft.spell.damageType=type.value;renderDamage();renderState();});
      controls.push(type);
    }
    if(spell?.leap) {
      const label=node("label","","option-check");const box=node("input");box.type="checkbox";box.checked=draft.spell.doubles;box.disabled=busy;
      box.addEventListener("change",()=>{draft.spell.doubles=box.checked;renderState();});
      label.append(box,node("span","d8 uguali: balza"));controls.push(label);
    }
    // Steel Wind Strike (CAP-TELEPORT, lotto T3): after its attacks, the teleport next to a creature attacked.
    if(spell?.teleportAfter && open?.teleportPending && (open.targetIds || []).length) {
      const jump=node("button","Teletrasportati","mini-button");jump.type="button";jump.disabled=busy || !!drawing;
      jump.addEventListener("click",()=>void teleportAfterSpell(open));
      controls.push(jump);
    }
    if(spellControls){spellControls.replaceChildren(...controls);spellControls.hidden=!controls.length;}
    const pills=spell && !spell.fromActiveSpell?pcAttackCantripPillLabels(spell.spellId):[];
    const slotLevel=draft.spell.slotLevel ?? spell?.level;
    const book=slotLevel===spell?.level && !draft.spell.pact &&
      wizardBookChoice(presentation?.item?.metadata?.[META_KEY]?.initiativeCard,draft.spellId,slotLevel);
    const special=book?.mastery || book?.signature;
    // Lot DM1 of docs/STUDIO_GIOCO_ONLINE.md: a complete cast stays until «Nuovo lancio».
    const progress=open?`${open.leapPending?"Balzo del dardo":open.complete?`Lancio completo: ${open.index}/${open.total}`:open.index>=open.total?`Attacchi registrati: ${open.index}/${open.total}`
      :`Lancio in corso: ${open.index}/${open.total} registrati`} · ${special?"lancio già registrato":"slot di "+open.slotLevel+"° già speso"}. ${open.leapPending?"Scegli un'altra creatura entro 9 metri.":open.complete?"Per un altro lancio premi «Nuovo lancio».":""}`
      // A readied spell's release (lot T6d): no slot, the hold ends with this attack; its rays go on as a cast's.
      :release?`Rilascio dell'incantesimo preparato: ${special?"costo già risolto":"slot di "+slotLevel+"° già speso alla preparazione"}; questo attacco chiude la presa.${spell.count?` ${spell.count.noun || (spell.spellId==="magic-missile"?"Dardi":"Raggi")}: ${spell.count.base+spell.count.perSlot*Math.max(0,(slotLevel || spell.level)-spell.level)}.`:""}`
      :spell?.count?`${spell.count.noun || (spell.spellId==="magic-missile"?"Dardi":"Raggi")}: ${spell.count.base+spell.count.perSlot*Math.max(0,(slotLevel || spell.level)-spell.level)} ${special?"a questo livello.":"con questo slot; il primo spende lo slot."}`:"";
    const notes=[...(open?.bookDamage?["Libro · "+damageTypeLabel(open.bookDamage.type)+"."]:[]),...(progress?[progress.trim()]:[]),...(open?.overchannel && !open.complete?["Saturazione Magica."]:[]),...(spell?.ruleNote?[spell.ruleNote]:[]),
      ...(pills.length?[`Al colpo: etichetta ${pills.map(label=>`«${label}»`).join(", ")}.`]:[]),
      ...(spell?.casterHealRatio?["Il caster recupera metà dei danni necrotici inflitti"+(lifeDomain(presentation.item?.metadata?.[META_KEY]?.initiativeCard)?.disciple?" più il bonus di Discepolo della Vita.":".")]:[])];
    cantripNote.textContent=notes.join(" ");cantripNote.hidden=!notes.length;
    renderSpellDetails();
  }
  function renderCantrip() {
    if(isSpellAction()) return renderSpell();
    if(spellControls) spellControls.hidden=true;
    const offered=pcAttackCantripIds(presentation.action);
    cantripRow.hidden=!offered.length;
    if(!offered.length){cantripNote.hidden=true;renderSpellDetails();return;}
    cantripSelect.replaceChildren(...offered.map(spellId=>{
      const cantrip=getPcAttackCantrip(spellId);
      const option=node("option",cantrip?.save?`${cantrip.name} · ${cantrip.area?"area, ":""}TS ${PC_ATTACK_SAVE_LABELS[cantrip.save]}`:cantrip?.name || spellId);
      option.value=spellId;return option;}));
    cantripSelect.value=draft.spellId;cantripSelect.disabled=busy;cantripSelect.hidden=pickerShown();
    renderCantripNote();
    renderSpellDetails();
  }
  function renderCantripNote() {
    const cantrip=getPcAttackCantrip(draft.spellId);
    const pills=cantrip?pcAttackCantripPillLabels(cantrip.spellId):[];
    const beam=beamProgress();
    const beamNote=beam && (beam.complete?`Lancio completo · ${beam.total} raggi. Il prossimo tiro inizia un nuovo lancio.`
      :`Raggio ${beam.index} di ${beam.total} · ${beam.continuing?"stesso lancio":"un tiro per raggio"}.`);
    const notes=[
      // A readied cantrip's release (lot T6d of docs/STUDIO_AZIONI_DI_TURNO.md): the hold ends with this attack.
      ...(cantrip && readiedRelease()?["Rilascio dell'incantesimo preparato: questo attacco chiude la presa."]:[]),
      ...(beamNote?[beamNote]:[]),
      ...(cantrip?.save && pcAttackHasPotentCantrip(attackerCard())?["Trucchetto Potente: con il TS superato subisce metà danni."]:[]),
      ...(cantrip?.ruleNote?[cantrip.ruleNote]:[]),
      ...(pills.length?[`${cantrip.save?"Se fallisce":"Al colpo"}: etichetta ${pills.map(label=>`«${label}»`).join(", ")}.`]:[]),
      ...(cantrip?.effectNote?[`${cantrip.save?"Se fallisce":"Al colpo"}, da applicare a mano: ${cantrip.effectNote}`]:[]),
      ...(weaponCantripHint()?[weaponCantripHint()]:[]),...(panelCantripHint()?[panelCantripHint()]:[])];
    cantripNote.textContent=notes.join(" ");cantripNote.hidden=!notes.length;
  }
  const typeSelect=(types,value,{placeholder="",format=typeLabel,className="field"}={})=>{
    const select=node("select","",className);
    const options=[...(placeholder?[["",placeholder]]:[]),...types.map(type=>[type,format(type)])].map(([optionValue,label])=>{const option=node("option",label);option.value=optionValue;return option;});
    select.replaceChildren(...options);select.value=value;return select;
  };
  const amountInput=(value,label)=>{
    const input=node("input","","amount");input.type="number";input.min="0";input.step="1";input.inputMode="numeric";input.value=value;
    input.setAttribute("aria-label",label);input.title="Il totale tirato";return input;
  };
  // The formula is already shown clearly beside the damage type (TIP-08): the empty input uses a quiet neutral prompt.
  const amountHint=formula=>String(formula || "").trim()?"Tot.":"";
  // Every damage row shares one grid: lead (checkbox, remove or nothing), name with its dice, amount stepper.
  const componentRow=(lead,body,amount)=>{
    const row=node("div","","component-row");
    const leadCell=node(lead?.type==="checkbox"?"label":"div","","component-lead");if(lead)leadCell.append(lead);
    const amountEl=amount && amount.className?.includes?.("amount")?wrapAmountStepper(amount,documentRef):amount;
    row.append(leadCell,body,amountEl);return row;
  };
  // One row per rider of this attacker. Availability, reason and dice change in place (updateRiders),
  // so a selection or turn change never steals the caret from an amount field.
  function renderRiders() {
    const options=riderOptions();
    ridersBox.dataset.riderIds=options.map(option=>option.id).join("|");
    ridersBox.replaceChildren(...options.map(option=>{
      const state=draft.riders[option.id] ||= {on:false,type:option.types[0] || "",amount:"",
        ...(option.slotLevels?{slotLevel:option.slotLevels[0],bonus:false}:{}),...(option.onHit?{onHit:false}:{})};
      const toggle=node("input");toggle.type="checkbox";toggle.dataset.riderField="on";toggle.setAttribute("aria-label",option.label);
      toggle.addEventListener("change",()=>{state.on=toggle.checked;state.auto=false;state.touched=true;updateRiders();renderState();if(state.on)focusAmount(ridersBox,"rider",option.id);});
      const body=node("div","","component-body");
      const title=node("span",option.label,"component-title");
      const meta=node("div","","component-meta");
      const dice=node("span");dice.dataset.riderField="dice";
      const type=option.types.length>1?typeSelect(option.types,state.type,{format:damageTypeLabel,className:"inline-select"}):node("span",damageTypeLabel(option.types[0]));
      if(option.types.length>1){type.dataset.riderField="type";type.setAttribute("aria-label",`Tipo di danno di ${option.label}`);
        type.addEventListener("change",()=>{state.type=type.value;renderState();});}
      meta.append(dice,type);
      const reason=node("span","","component-reason");reason.dataset.riderField="reason";
      body.append(title,meta,reason);
      if (option.id===BLESSED_STRIKES && isArea()) {
        const recipient=node("select","","inline-select");
        recipient.dataset.riderField="recipient";
        recipient.setAttribute("aria-label","Bersaglio dei Colpi Benedetti");
        recipient.addEventListener("change",()=>{state.targetId=recipient.value;renderState();});
        body.append(recipient);
      }
      // Smites: the slot level (spent with the attack; each level shows what is left), the undead/fiend bonus, the on-hit pill.
      if(option.slotLevels || option.onHit) {
        const extra=node("div","","component-options");extra.dataset.riderField="options";
        if(option.slotLevels) {
          const slot=node("select","","inline-select");slot.dataset.riderField="slot";slot.setAttribute("aria-label",`Livello dello slot di ${option.label}`);
          slot.title="Lo slot si scala con l'attacco; l'annullamento lo restituisce.";
          const meta=presentation?.item?.metadata?.[META_KEY] || {};
          const rows=spellSlotStatus(meta.initiativeCard?.characterBuild,meta.classFeatureState?.resources);
          const slotLabel=level=>{
            const row=option.slotLevels.length===1?rows.find(entry=>entry.pact && entry.level===level) || rows.find(entry=>entry.level===level):rows.find(entry=>!entry.pact && entry.level===level);
            return `Slot ${level}°${row?` · ${row.current}/${row.maximum}`:""}`;
          };
          slot.replaceChildren(...option.slotLevels.map(level=>{const entry=node("option",slotLabel(level));entry.value=String(level);return entry;}));
          if(option.pactLevel) {
            const pact=rows.find(entry=>entry.pact);
            const entry=node("option",`Patto ${option.pactLevel}° · ${pact.current}/${pact.maximum}`);
            entry.value="pact";
            slot.append(entry);
          }
          slot.value=state.pact?"pact":String(state.slotLevel);slot.disabled=option.slotLevels.length===1;
          slot.addEventListener("change",()=>{
            state.pact=slot.value==="pact";
            state.slotLevel=state.pact?option.pactLevel:Number(slot.value);
            updateRiders();renderState();
          });
          extra.append(slot);
        }
        const check=(field,label)=>{
          const wrap=node("label","","option-check");const box=node("input");box.type="checkbox";box.dataset.riderField=field;box.checked=state[field]===true;
          box.addEventListener("change",()=>{state[field]=box.checked;updateRiders();renderState();});
          wrap.append(box,node("span",label));return wrap;
        };
        if(option.bonus) extra.append(check("bonus",option.bonus.label));
        if(option.onHit) extra.append(check("onHit",option.onHit.label));
        body.append(extra);
      }
      const amount=amountInput(state.amount,`Danni di ${option.label}`);amount.dataset.riderField="amount";
      amount.addEventListener("input",()=>{state.amount=amount.value.trim();renderState();});
      const row=componentRow(toggle,body,amount);row.dataset.riderId=option.id;
      return row;
    }));
    updateRiders(options);
  }
  // Unified single "Non applicabili (N)" drawer at the bottom of #pc-attack-extras-section (TIP-04).
  const unavailableBuckets={riders:[],activations:[]};
  function syncUnavailableExtras() {
    if(!unavailableDrawer || !unavailableBody) return;
    const all=[...unavailableBuckets.riders,...unavailableBuckets.activations];
    unavailableDrawer.hidden=!all.length;
    if(unavailableSummary) unavailableSummary.textContent=`Non applicabili (${all.length})`;
    for(const row of all) if(row.parentNode!==unavailableBody) unavailableBody.append(row);
  }
  const compactRiderReason=text=>{
    const s=String(text || "").trim();
    if(/Verifica l['’]arma accurata o a distanza\./u.test(s) && s.includes("Serve vantaggio o un altro nemico")) {
      const m=s.match(/Vantaggio da verificare · ([^.]+)\./u);
      return `Verifica arma accurata · ${m?`vantaggio (${m[1]})`:`vantaggio`} o alleato a 1,5 m`;
    }
    return s;
  };
  function updateRiders(options=riderOptions()) {
    if (draft.riders?.[FOE] && !options.some(o=>o.id===FOE)) delete draft.riders[FOE];
    // Other riders, or a new draft after a commit: rebuild the rows (fresh fields) instead of patching them.
    if(ridersBox.dataset.riderIds!==options.map(option=>option.id).join("|") || options.some(option=>!draft.riders[option.id])) return renderRiders();
    ridersBox.hidden=!options.length;
    const mainRows=[],hiddenRows=[];
    for(const option of options) {
      const row=ridersBox.querySelector(`[data-rider-id="${option.id}"]`) || unavailableBody?.querySelector(`[data-rider-id="${option.id}"]`);
      if(!row) continue;
      const state=draft.riders[option.id];
      // A rider that stops applying (another target, a new turn) is unticked; its amount stays.
      if(!option.available || (state.auto && !option.auto)) state.on=false;
      // One that applies to every hit (Improved Divine Smite) ticks itself, until the GM unticks it for this attack.
      else if(option.auto && !state.touched && !state.on){state.on=true;state.auto=true;}
      if(option.mandatory) state.on=true;
      state.rollBonus=option.rollBonus;
      if(option.types.length===1) state.type=option.types[0];
      const field=name=>row.querySelector(`[data-rider-field="${name}"]`);
      if(option.fixedAmount!=null) {
        state.amount=String(option.fixedAmount);
        field("amount").value=state.amount;
        field("amount").readOnly=true;
      }
      field("on").checked=state.on;field("on").disabled=busy || !!option.mandatory || !option.available;
      field("amount").hidden=!state.on;field("amount").disabled=busy;
      if(field("type")) field("type").disabled=busy;
      if (field("bonus")) {
        const known=typeof option.smiteBonus==="boolean";
        if (known || state.knownBonus) state.bonus=known && option.smiteBonus;
        state.knownBonus=known;
        field("bonus").checked=state.bonus;
      }
      const dice=option.slotLevels?(state.bonus?option.bonus.diceBySlot:option.diceBySlot)[state.slotLevel]:option.dice;
      field("dice").textContent=dice?(draft.outcome==="critical"?`${dice} · critico ${pcAttackCriticalDice(dice)}`:dice):"—";
      field("amount").placeholder=option.rollBonus!=null?"Tot."
        :amountHint(dice && (draft.outcome==="critical"?pcAttackCriticalDice(dice):dice));
      if(field("options")) field("options").hidden=!state.on;
      for(const name of ["slot","bonus","onHit"]) if(field(name)) field(name).disabled=busy || (name==="bonus" && state.knownBonus) || (name==="slot" && option.slotLevels.length===1);
      const rawReason=option.available?option.warning || "":option.reason;
      field("reason").textContent=compactRiderReason(rawReason);
      field("reason").title=rawReason;
      row.dataset.unavailable=option.available?"false":"true";
      if(!option.available && isIncompatibleExtraReason(option.reason)) hiddenRows.push(row);
      else mainRows.push(row);
    }
    unavailableBuckets.riders=hiddenRows;
    for(const row of mainRows) if(row.parentNode!==ridersBox) ridersBox.append(row);
    syncUnavailableExtras();
  }
  // One row per activation of this attacker (the same grid as the riders): its die and type, the resource left, the
  // save and its DC; ticked, the amount, the save outcome and the effect. Rebuilt only when the list changes.
  function renderActivations() {
    if(!activationsBox) return;
    const options=activationOptions();
    activationsBox.dataset.activationIds=options.map(option=>option.id).join("|");
    activationsBox.replaceChildren(...options.map(option=>{
      const state=draft.activations[option.id] ||= {on:false,type:option.types[0] || "",amount:"",saveOutcome:"",secondaryTargetId:"",choice:"",allyId:"",
        ...(option.tempHp?{tempHp:[{targetId:"",amount:""}]}:{})};
      let tempHpList=null;
      const toggle=node("input");toggle.type="checkbox";toggle.dataset.activationField="on";toggle.setAttribute("aria-label",option.label);
      toggle.addEventListener("change",()=>{
        state.on=toggle.checked;
        // One maneuver (one Arcane Shot, one flourish) per attack: ticking one unticks the others of its group.
        if(state.on && option.group) for(const other of activationOptions()) if(other.group===option.group && other.id!==option.id && draft.activations[other.id]) draft.activations[other.id].on=false;
        updateActivations();renderState();
        if(state.on) focusAmount(activationsBox,"activation",option.id);
      });
      const body=node("div","","component-body");
      const title=node("span",option.label,"component-title");
      const meta=node("div","","component-meta");meta.dataset.activationField="meta";
      const uses=node("span","","component-uses");uses.dataset.activationField="uses";
      const reason=node("span","","component-reason");reason.dataset.activationField="reason";
      body.append(title,meta,uses,reason);
      const extra=node("div","","component-options");extra.dataset.activationField="options";
      if(option.id===MOBILE_BLADE){
        const distance=node("select","","inline-select");
        distance.dataset.activationField="distance";
        distance.setAttribute("aria-label","Spinta del Virtuosismo");
        distance.addEventListener("change",()=>{state.pushMeters=Number(distance.value);renderState();});
        const label=node("label","Segui · reazione");
        label.dataset.activationField="follow";
        const follow=node("input");follow.type="checkbox";
        follow.addEventListener("change",()=>{state.follow=follow.checked;renderState();});
        label.prepend(follow);
        extra.append(distance,label);
      }
      if(option.master) {
        state.masterDie ??= true;
        const die=node("select","","inline-select");
        die.dataset.activationField="master";
        die.setAttribute("aria-label","Dado del Virtuosismo");
        for (const [value,label] of [["free","1d6 · Maestro"],["paid",option.paidDice+" · Ispirazione"]]) {
          const entry=node("option",label);entry.value=value;die.append(entry);
        }
        die.addEventListener("change",()=>{state.masterDie=die.value==="free";state.amount="";updateActivations();renderState();});
        extra.append(die);
      }
      if(option.types.length>1) {
        const type=typeSelect(option.types,state.type,{format:damageTypeLabel,className:"inline-select"});type.dataset.activationField="type";
        type.setAttribute("aria-label",`Tipo di danno di ${option.label}`);type.addEventListener("change",()=>{state.type=type.value;renderState();});
        extra.append(type);
      }
      if (option.rollBonus) {
        const base=amountInput(state.rollTotal ?? "","Totale del tiro prima di "+option.label);
        base.min="-999";base.placeholder="Tiro";
        const die=amountInput(state.rollDie ?? "","Dado di "+option.label);
        const dice=option.rollBonus.includes("d");
        die.min="1";die.placeholder="Dado";
        const helper=node("span","","effect-hint");
        const recalculate=()=>{
          state.rollTotal=base.value;
          state.rollDie=die.value;
          const result=adjustedRoll(state.rollTotal,option.rollBonus,state.rollDie);
          helper.textContent=result===null?"Facoltativo · calcola il tiro modificato":"Totale "+result+" · verifica l’esito";
        };
        base.addEventListener("input",recalculate);
        die.addEventListener("input",recalculate);
        recalculate();
        extra.append(base,...(dice?[die]:[]),helper);
      }
      if(option.id===REPELLING || option.id===OPEN_HAND || pushingAttack(option.id)) {
        const hand=option.id!==REPELLING;
        const push=node("select","","inline-select");
        push.setAttribute("aria-label",pushingAttack(option.id)?"Spinta lontano dall’attaccante":hand?"Spinta lontano dal monaco":"Spinta lontano dal warlock");
        for(const meters of (hand?[0,1.5,3,4.5]:[0,1.5,3])){
          const entry=node("option",meters?"Sposta di "+meters.toLocaleString("it-IT")+" m":"Sposta a mano");
          entry.value=String(meters);
          push.append(entry);
        }
        push.value=String(state.pushMeters || 0);
        push.addEventListener("change",()=>{state.pushMeters=Number(push.value);renderState();});
        const container=node("span");
        container.dataset.activationField="push";
        container.append(push,node("span","Verifica il percorso libero sulla mappa.","effect-hint"));
        extra.append(container);
      }
      // Open Hand Technique: the effect, each with its own save.
      if(option.choices) {
        const choice=node("select","","inline-select");choice.dataset.activationField="choice";choice.setAttribute("aria-label",`Effetto di ${option.label}`);
        choice.replaceChildren(...[["","Scegli l'effetto"],...option.choices.map(entry=>[entry.id,entry.label])].map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
        choice.value=state.choice;
        choice.addEventListener("change",()=>{state.choice=choice.value;state.saveOutcome="";updateActivations();renderState();});
        extra.append(choice);
      }
      // Inspiring Smite: the creatures that share the total (the row's amount), each with its temporary hit points.
      if(option.tempHp) {
        tempHpList=node("div","","temp-hp-list");tempHpList.dataset.activationField="temp-hp";
      }
      // Bursting Arrow: the creatures around the target, proposed from the map and ticked by the GM.
      if(option.burst) {
        const list=node("div","","burst-list");list.dataset.activationField="burst";
        extra.append(list);
      }
      // The second creature the die also (or only) damages: any other tracked creature than the attacker and the target.
      if(option.secondary) {
        const second=node("select","","inline-select");second.dataset.activationField="secondary";second.setAttribute("aria-label",`Seconda creatura di ${option.label}`);
        second.addEventListener("change",()=>{state.secondaryTargetId=second.value;updateActivations();renderState();});
        extra.append(second);
        if(option.id===WAILS) {
          const payment=node("select","","inline-select");
          payment.dataset.activationField="payment";
          payment.setAttribute("aria-label","Costo di Lamenti dalla Tomba");
          payment.addEventListener("change",()=>{state.trinketId=payment.value;renderState();});
          extra.append(payment);
          if(option.companion) {
            const label=node("label","","option-check"),both=node("input");
            both.type="checkbox";both.dataset.activationField="also-first";
            both.addEventListener("change",()=>{state.alsoFirst=both.checked;renderState();});
            label.append(both,node("span","Compagno della Morte · anche sulla prima"));
            extra.append(label);
          }
        }
      }
      // Maneuvering Attack (lot F2-3 of docs/STUDIO_TALENTI.md): the ally that moves with its reaction, optional.
      if(option.ally) {
        const ally=node("select","","inline-select");ally.dataset.activationField="ally";ally.setAttribute("aria-label",`Alleato di ${option.label}`);
        ally.addEventListener("change",()=>{state.allyId=ally.value;updateActivations();renderState();});
        extra.append(ally);
      }
      if(option.save || option.choices?.some(entry=>entry.save)) {
        const group=node("div","","segmented mini");group.setAttribute("role","group");group.setAttribute("aria-label",`Tiro salvezza contro ${option.label}`);
        group.dataset.activationField="save";
        for(const outcome of option.id===MORTAL_BULWARK?["failed","native","passed"]:["failed","passed"]) {
          const text=option.id===MORTAL_BULWARK?{failed:"Esiliato",native:"Nativo",passed:"Superato"}[outcome]:outcomeButtonLabel(outcome);
          const button=node("button",text);button.type="button";button.dataset.outcome=outcome;button.dataset.activationField=`save-${outcome}`;
          button.addEventListener("click",()=>{
            state.nativePlane=outcome==="native";
            state.saveOutcome=state.nativePlane?"failed":outcome;
            updateActivations();renderState();
          });
          group.append(button);
        }
        extra.append(group);
      }
      const effect=node("span","","effect-hint");effect.dataset.activationField="effect";extra.append(effect);
      body.append(extra);
      const amount=amountInput(state.amount,option.tempHp?`Totale PF temporanei di ${option.label}`:`Danni di ${option.label}`);amount.dataset.activationField="amount";
      amount.addEventListener("input",()=>{state.amount=amount.value.trim();renderState();});
      const row=componentRow(toggle,body,amount);row.dataset.activationId=option.id;
      if(tempHpList) row.append(tempHpList);
      return row;
    }));
    updateActivations(options.some(o=>o.master)?activationOptions():options);
  }
  function updateActivations(options=activationOptions()) {
    if(!activationsBox) return;
    if(activationsBox.dataset.activationIds!==options.map(option=>option.id).join("|") || options.some(option=>!draft.activations[option.id])) return renderActivations();
    activationsBox.hidden=!options.length;
    // On a miss the section already names the roll.
    if(activationsCaption) activationsCaption.hidden=!options.length || draft.outcome==="miss";
    const counted=entry=>!entry.unlimited && entry.current!==null;
    const usesLeft=entry=>`${entry.current}/${entry.maximum ?? "?"}`;
    const resourceText=option=>option.resources.map(entry=>counted(entry)?`${entry.name} ${usesLeft(entry)}`:entry.name);
    const listed=options.filter(option=>draft.outcome!=="miss" || option.preRoll).map(option=>resourceText(option).join(" · "));
    const common=activationsCaption && !activationsCaption.hidden && listed.length>1 && listed[0] && listed.every(text=>text===listed[0])?listed[0]:"";
    // The section's title says what they are for; this says only what they share: the maneuvers and their dice.
    const maneuvers=!!activationsCaption && !activationsCaption.hidden && listed.length>0 && options.every(option=>option.group==="manovra");
    if(activationsCaption) {
      // What they share: its name beside their title, the number on the right, as on every row.
      const shared=common?options.find(option=>draft.outcome!=="miss" || option.preRoll)?.resources || []:[];
      const names=shared.map(entry=>entry.name).join(" · "),numbers=shared.filter(counted).map(usesLeft).join(" · ");
      const words=node("span");
      if(maneuvers) words.append("Manovre");
      if(names) words.append(node("span",`${maneuvers?" · ":""}${names}`,"subcaption-detail"));
      activationsCaption.replaceChildren(words,...(numbers?[node("span",numbers,"component-uses")]:[]));
      if(!maneuvers && !common) activationsCaption.hidden=true;
    }
    const critical=dice=>draft.outcome==="critical" && dice?`${dice} · critico ${pcAttackCriticalDice(dice)}`:dice;
    let chipsHost=activationsBox.querySelector('[data-activation-chips="1"]');
    if(!chipsHost) {chipsHost=node("div","","activation-chips-host");chipsHost.dataset.activationChips="1";activationsBox.prepend(chipsHost);}
    const mainRows=[],hiddenRows=[],visibleByGroup=new Map();
    for(const option of options) {
      const row=activationsBox.querySelector(`[data-activation-id="${option.id}"]`) || unavailableBody?.querySelector(`[data-activation-id="${option.id}"]`);
      if(!row) continue;
      const state=draft.activations[option.id];
      // An activation that stops applying (another target, a new turn, a rider unticked) is unticked; its amount stays.
      if(!option.available) state.on=false;
      if(option.automatic) state.on=true;
      if(option.types.length && !option.types.includes(state.type)) state.type=option.types[0];
      const field=name=>row.querySelector(`[data-activation-field="${name}"]`);
      field("on").checked=state.on;field("on").disabled=busy || !!option.automatic || !option.available;
      // The number on the right of the row, what it counts in its tooltip; a pool with no number keeps its name here.
      const pools=common?[]:option.resources;
      const resource=pools.filter(entry=>!counted(entry)).map(entry=>entry.name);
      if(option.id===HARM && !option.resources.length) resource.push("Raffica · 0 ki aggiuntivi");
      field("uses").textContent=pools.filter(counted).map(usesLeft).join(" · ");
      field("uses").title=pools.filter(counted).map(entry=>`${entry.name} ${usesLeft(entry)}`).join(" · ");
      const dice=option.tempHp?`${option.dice || "2d8 + livello"} PF temporanei`
        :option.damage || option.secondary?`${(option.noCriticalDouble?option.dice:critical(option.dice)) || "dado"} ${option.types.length===1?damageTypeLabel(option.types[0]):""}`.trim():"";
      // A choice's save and effect replace the activation's (Open Hand Technique).
      const choice=option.choices?option.choices.find(entry=>entry.id===state.choice) || null:null;
      const save=choice?choice.save:option.save;
      const saveText=save?`TS ${save.label}${save.dc?` CD ${save.dc}`:""}`:"";
      // Each part keeps its words together ("TS Saggezza CD 16"): the line wraps only between parts.
      field("meta").textContent=[dice,option.rollBonus?`${option.rollBonus} al tiro per colpire`:"",
        ...resource,...(state.on?[saveText,option.size || ""]:[])].filter(Boolean).map(part=>part.replace(/ /gu," ")).join(" · ");
      field("reason").textContent=option.available?option.warning || "":option.reason;
      field("options").hidden=!state.on;
      // On a miss only the activations used on the roll itself are listed.
      row.hidden=(!draft.outcome || draft.outcome==="miss") && !option.preRoll;
      // Poisoner's potent poison (lot F7-1): no damage to write on a passed save.
      field("amount").hidden=!state.on || !(option.damage || option.secondary || option.tempHp)
        || (option.id===INFECTION && state.choice!=="psychic")
        || (option.damageOnFailedSave && state.saveOutcome==="passed");field("amount").disabled=busy;
      field("amount").placeholder=option.tempHp?"":amountHint(option.noCriticalDouble?option.dice:critical(option.dice)?.split(" · critico ").at(-1));
      if(option.id===MOBILE_BLADE){
        const distance=field("distance"),steps=mobileDistances(Number(state.amount));
        if(!steps.includes(state.pushMeters)) state.pushMeters=0;
        distance.replaceChildren(...[0,...steps].map(m=>{
          const el=node("option",m?"Spingi di "+m.toLocaleString("it-IT")+" m":"Nessuna spinta automatica");
          el.value=String(m);return el;
        }));
        distance.value=String(state.pushMeters);distance.hidden=!steps.length;distance.disabled=busy;
        const label=field("follow");
        if(!option.canFollow) state.follow=false;
        label.hidden=!option.canFollow;
        label.firstChild.checked=!!state.follow;label.firstChild.disabled=busy;
      }
      if(field("master")){
        field("master").value=state.masterDie?"free":"paid";
        field("master").disabled=busy || !option.canPay;
        if(!state.amount)field("amount").value="";
      }
      if(field("choice")){field("choice").value=state.choice;field("choice").disabled=busy;}
      if(field("push")) field("push").hidden=pushingAttack(option.id)?state.saveOutcome!=="failed":option.id===OPEN_HAND && (state.choice!=="push" || state.saveOutcome!=="failed");
      if(field("save")) field("save").hidden=!save;
      if(field("temp-hp")){field("temp-hp").hidden=!state.on;updateTempHp(field("temp-hp"),option,state);}
      if(field("burst")) updateBurst(field("burst"),option,state);
      const second=field("secondary");
      if(second) {
        const first=targetById(draft.targetId);
        const others=presentation.targets.filter(item=>item.id!==draft.targetId &&
          (option.id!==SLASH || !meleeDistance || (meleeDistance(presentation.item,item)??0)<=1.5) &&
          (option.id!==WAILS || !first || !reactionDistance || wailsInRange(first,item,reactionDistance)));
        const payment=field("payment"),both=field("also-first");
        if (payment) {
          const choices=[["","Spendi un uso"],...option.trinkets.map(t=>[t.id,"Distruggi · "+t.spirit])];
          if (state.trinketId && !choices.some(([id])=>id===state.trinketId))
            choices.push([state.trinketId,"Pegno non disponibile · scegli di nuovo"]);
          payment.replaceChildren(...choices.map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
          payment.value=state.trinketId;payment.disabled=busy;payment.hidden=!option.trinkets.length && !state.trinketId;
          if (both) {both.checked=!!state.alsoFirst;both.disabled=busy;}
        }
        if(state.secondaryTargetId && !others.some(item=>item.id===state.secondaryTargetId)) state.secondaryTargetId="";
        second.replaceChildren(...[["","Seconda creatura"],...others.map(item=>[item.id,bossTargetLabel(item)])].map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
        second.value=state.secondaryTargetId;second.disabled=busy;
      }
      const ally=field("ally");
      if(ally) {
        const allies=pcAttackAllyCandidates({sourceItem:presentation.item,targetItem:targetById(draft.targetId),
          items:[presentation.item,...presentation.targets]});
        if(state.allyId && !allies.some(item=>item.id===state.allyId)) state.allyId="";
        ally.replaceChildren(...[["",option.id===BEGUILE?"Alleato al tavolo · entro 9 m":"Alleato: nessuno"],...allies.map(item=>[item.id,bossTargetLabel(item)])].map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
        ally.value=state.allyId;ally.disabled=busy;
        ally.title=option.id===BEGUILE?"Scegli un alleato entro 9 m dal bersaglio. Non spende la reazione.":"L'alleato si muove fino a metà della sua velocità con la reazione: la pill «No AdO» e la reazione spesa arrivano con l'attacco.";
      }
      if(field("type")) field("type").disabled=busy;
      for(const outcome of option.id===MORTAL_BULWARK?["failed","native","passed"]:["failed","passed"]) {
        const button=field(`save-${outcome}`);
        if(button){button.setAttribute("aria-pressed",String((state.nativePlane?"native":state.saveOutcome)===outcome));button.disabled=busy;}
      }
      // What happens: the pill (on the target, or on the attacker), the condition or the note, and when.
      const shownEffect=choice?choice.effect:option.effect;
      const effect=shownEffect?(shownEffect.kind==="note"?shownEffect.label
        :`${save?"Se fallisce":"Effetto"}: ${shownEffect.self?`${shownEffect.label} su di sé`:shownEffect.label}`):"";
      const secondNote=option.secondary?`Seconda creatura ${option.secondary.note}${option.secondary.targetDamage?", stesso dado del bersaglio":""}.`:"";
      field("effect").textContent=[effect,secondNote,option.note || "",option.hint || ""].filter(Boolean).join(" ");
      field("effect").hidden=!field("effect").textContent;
      row.dataset.unavailable=option.available?"false":"true";
      row.dataset.selected=String(!!state.on);
      row.dataset.chipGrouped="false";
      const incompatible=!option.available && isIncompatibleExtraReason(option.reason);
      if(incompatible) hiddenRows.push(row);
      else {
        mainRows.push(row);
        if(!row.hidden && option.group) {
          const bucket=visibleByGroup.get(option.group) || [];
          bucket.push({option,row,state});
          visibleByGroup.set(option.group,bucket);
        }
      }
    }
    // Shorten repeated "Attacco (con) " / "Colpo " prefix on maneuver chips only (TIP-D4); full label stays in tooltip & expanded card.
    const shortChipLabel=option=>{
      const raw=String(option.label || "");
      if(option.group!=="manovra") return raw;
      const trimmed=raw.replace(/^(?:Attacco\s+con\s+|Attacco\s+|Colpo\s+)/iu,"").trim();
      return trimmed?trimmed.charAt(0).toUpperCase()+trimmed.slice(1):raw;
    };
    const strips=[];
    for(const [,groupItems] of visibleByGroup.entries()) {
      if(groupItems.length<4) continue;
      const strip=node("div","","activation-chip-strip");
      for(const {option,row,state} of groupItems) {
        row.dataset.chipGrouped="true";
        const chip=node("button",shortChipLabel(option),"activation-chip");chip.type="button";
        chip.dataset.chipActivationId=option.id;
        chip.setAttribute("aria-pressed",String(!!state.on));
        chip.disabled=busy || !!option.automatic || !option.available;
        chip.title=option.available?(option.dice?`${option.label} · ${option.dice}`:option.label):option.reason;
        chip.addEventListener("click",()=>{
          if(busy || option.automatic || !option.available) return;
          state.on=!state.on;
          if(state.on && option.group) for(const other of activationOptions()) if(other.group===option.group && other.id!==option.id && draft.activations[other.id]) draft.activations[other.id].on=false;
          updateActivations();renderState();
          if(state.on) focusAmount(activationsBox,"activation",option.id);
        });
        strip.append(chip);
      }
      strips.push(strip);
    }
    chipsHost.replaceChildren(...strips);
    unavailableBuckets.activations=hiddenRows;
    for(const row of mainRows) if(row.parentNode!==activationsBox) activationsBox.append(row);
    syncUnavailableExtras();
    // Fuse double header when activations are the sole extra group (TIP-D4).
    const fuseActivationHead=!!activationsCaption && !activationsCaption.hidden && !draft.extras.length && !riderOptions().length && !wovenOptions().length;
    extrasCaptionFused=fuseActivationHead && !!extrasCaption;
    if(extrasCaptionFused) {
      const shared=common?options.find(option=>draft.outcome!=="miss" || option.preRoll)?.resources || []:[];
      const names=shared.map(entry=>entry.name).join(" · "),numbers=shared.filter(counted).map(usesLeft).join(" · ");
      const headLabel=[maneuvers?"Manovre":"",names].filter(Boolean).join(" · ") || "Extra al colpo";
      extrasCaption.textContent=extrasUses?headLabel:[headLabel,numbers].filter(Boolean).join(" ");
      if(extrasUses){extrasUses.textContent=numbers;extrasUses.hidden=!numbers;}
      activationsCaption.hidden=true;
    } else if(extrasUses) {
      extrasUses.hidden=true;
    }
  }
  // Inspiring Smite: the distribution follows the damage. Anyone in range may receive temporary HP.
  function updateTempHp(list,option,state) {
    const recipients=[presentation.item,...presentation.targets].filter(item=>item.id===presentation.item.id ||
      !reactionDistance || (reactionDistance(presentation.item,item) ?? Infinity)<=9);
    for(const entry of state.tempHp) if(entry.targetId && !recipients.some(item=>item.id===entry.targetId)) entry.targetId="";
    const signature=`${state.tempHp.length}|${recipients.map(item=>item.id).join(",")}`;
    if(list.dataset.signature!==signature) {
      list.dataset.signature=signature;
      const rows=state.tempHp.map((entry,index)=>{
        const row=node("div","","temp-hp-row");row.dataset.tempHpIndex=String(index);
        const who=node("select","","inline-select");who.dataset.tempHpField="target";who.setAttribute("aria-label","Creatura che riceve i PF temporanei");
        who.replaceChildren(...[["","Creatura"],...recipients.map(item=>[item.id,item.id===presentation.item.id?`${item.name || item.id} (sé)`:bossTargetLabel(item)])]
          .map(([value,label])=>{const option=node("option",label);option.value=value;return option;}));
        who.addEventListener("change",()=>{entry.targetId=who.value;renderState();});
        const amount=amountInput(entry.amount,"PF temporanei");amount.dataset.tempHpField="amount";
        amount.addEventListener("input",()=>{entry.amount=amount.value.trim();renderState();});
        const remove=setIconContent(node("button","","lead-remove"),"close.svg");remove.type="button";remove.title="Rimuovi creatura";remove.setAttribute("aria-label","Rimuovi creatura");
        remove.addEventListener("click",()=>{state.tempHp.splice(index,1);if(!state.tempHp.length)state.tempHp.push({targetId:"",amount:""});updateActivations();renderState();});
        row.append(remove,who,amount);return row;
      });
      const add=node("button","+ Creatura","temp-hp-add");add.type="button";add.dataset.tempHpField="add";
      add.addEventListener("click",()=>{state.tempHp.push({targetId:"",amount:""});updateActivations();renderState();});
      list.replaceChildren(...rows,add);
    }
    list.querySelectorAll("[data-temp-hp-index]").forEach(row=>{
      const entry=state.tempHp[Number(row.dataset.tempHpIndex)];
      const who=row.querySelector('[data-temp-hp-field="target"]');who.value=entry.targetId;who.disabled=busy;
      row.querySelector('[data-temp-hp-field="amount"]').disabled=busy;
      row.querySelector(".lead-remove").disabled=busy;
    });
    const add=list.querySelector('[data-temp-hp-field="add"]');
    if(add) add.disabled=busy || state.tempHp.length>=Math.max(1,recipients.length);
  }
  // Bursting Arrow's creatures: those within its radius of the target (a proposal read from the map when the row is ticked
  // or the target changes), each with a tick; never the target, which takes the die as a component.
  function updateBurst(list,option,state) {
    state.burst ||= {targetId:"",ids:[]};
    if(state.on && draft.targetId && state.burst.targetId!==draft.targetId) {
      const targetId=draft.targetId;
      state.burst={targetId,ids:[],pending:true};
      if(typeof runtime.getPcAttackNearby==="function")
        void runtime.getPcAttackNearby({sourceId,centerId:targetId,radiusFeet:option.burst.radiusFeet}).then(ids=>{
          if(state.burst.targetId!==targetId) return;
          state.burst={targetId,ids:ids.filter(id=>id!==targetId && creatureById(id))};
          updateActivations();renderState();
        }).catch(()=>{if(state.burst.targetId===targetId){state.burst.pending=false;setStatus("Creature vicine non lette dalla mappa: spuntale a mano.");}});
    }
    const candidates=[presentation.item,...presentation.targets].filter(item=>item.id!==draft.targetId && item.id!==secondaryTargetId());
    state.burst.ids=state.burst.ids.filter(id=>candidates.some(item=>item.id===id));
    const signature=candidates.map(item=>item.id).join(",");
    if(list.dataset.signature!==signature) {
      list.dataset.signature=signature;
      list.replaceChildren(...candidates.map(item=>{
        const wrap=node("label","","option-check");const box=node("input");box.type="checkbox";box.dataset.burstId=item.id;
        box.addEventListener("change",()=>{state.burst.ids=box.checked?[...new Set([...state.burst.ids,item.id])]:state.burst.ids.filter(id=>id!==item.id);renderState();});
        wrap.append(box,node("span",item.id===presentation.item.id?`${item.name || item.id} (sé)`:bossTargetLabel(item)));return wrap;
      }));
    }
    list.querySelectorAll("[data-burst-id]").forEach(box=>{box.checked=state.burst.ids.includes(box.dataset.burstId);box.disabled=busy;});
  }
  // The arrow that replaces the attack roll: picked before the outcome (the outcomes become saves; Piercing an area).
  function renderMode() {
    if(!modeSelect) return;
    const options=modeOptions();
    modeSelect.hidden=!options.length;
    if(modeCaption) modeCaption.hidden=!options.length;
    if(!options.length) return;
    modeSelect.replaceChildren(...[{id:"",label:"Tiro per colpire",available:true},...options].map(option=>{
      const entry=node("option",option.id?`${option.label} · ${option.kind==="area"?"linea, ":""}TS ${option.save.label}${option.save.dc?` CD ${option.save.dc}`:""}`:option.label);
      entry.value=option.id;entry.disabled=!option.available && option.id!==draft.attackMode;if(option.reason)entry.title=option.reason;return entry;
    }));
    modeSelect.value=draft.attackMode || "";modeSelect.disabled=busy;
  }
  // The creatures of an area attack: proposed from the map around the caster (area cantrips), or ticked by hand
  // (Piercing Arrow's line); each with its save outcome.
  function renderArea() {
    if(!areaBox) return;
    const attack=resolved(),area=attack?.area;
    areaBox.hidden=!area;
    if(!area) return;
    // A monster's sphere around itself proposes its creatures like an area cantrip (proposeFeet), still ticked by hand.
    const proposeFeet=area.manual?area.proposeFeet:area.radiusFeet;
    areaPropose.hidden=!proposeFeet;
    if(areaDraw){areaDraw.hidden=!areaRuleId(attack);areaDraw.textContent=drawing?"Disegno…":"Disegna";}
    const key=`${draft.spellId}|${draft.attackMode}`;
    if(proposeFeet && draft.area.proposalKey!==key && typeof runtime.getPcAttackNearby==="function") {
      draft.area.proposalKey=key;
      void runtime.getPcAttackNearby({sourceId,centerId:sourceId,radiusFeet:proposeFeet}).then(ids=>{
        if(draft?.area?.proposalKey!==key) return;
        const dawn=attack.breath?.featureId===DAWN;
        const enemy=presentation.item?.metadata?.[META_KEY]?.attitude==="enemy";
        for(const item of presentation.targets) {
          const side=item.metadata?.[META_KEY]?.attitude;
          const proposed=!dawn || (enemy?["ally","pc"].includes(side):side==="enemy");
          draft.area.members[item.id]={on:proposed && ids.includes(item.id),outcome:draft.area.members[item.id]?.outcome || ""};
        }
        renderArea();renderState();
      }).catch(()=>{
        // Said nothing before (lot L19): the GM ticks the creatures by hand.
        if(draft?.area?.proposalKey===key) setStatus("Creature vicine non lette dalla mappa: spuntale a mano.");
      });
    }
    // A monster's action (fase 5, lotto 2): «Immune» beside the two outcomes; a creature immune to its only effect (no
    // damage, a condition in its immunities) starts on Immune, which the GM may change.
    const outcomes=pcAttackAreaOutcomes(attack),condition=attack.monster?.onFail?.condition || "";
    // A creature that passed this monster's action before keeps its immunity pill (fase 5, lotto 3): Immune too.
    if(attack.monster) {
      for(const item of presentation.targets) {
        const member=draft.area.members[item.id];
        if(!member?.on || member.outcome) continue;
        if(pcAttackTargetActionImmune(item,attack,sourceId) || (!attack.components.length && condition && pcAttackTargetConditionImmune(item,condition,presentation?.item)))
          member.outcome="immune";
      }
    }
    const sculpt=pcAttackAreaSculpt(attack,presentation.item);
    const protectedCount=Object.values(draft.area.members).filter(m=>m.on && m.sculpted).length;
    const signature=JSON.stringify([sourceId,draft.attackInstanceId,presentation.targets.map(item=>[item.id,counterTarget(item)]),outcomes,sculpt]);
    if(areaList.dataset.signature!==signature) {
      areaList.dataset.signature=signature;
      areaList.replaceChildren(...presentation.targets.map(item=>{
        const row=node("div","","area-row");row.dataset.areaId=item.id;
        const lead=node("label","","component-lead");
        const box=node("input");box.type="checkbox";box.dataset.areaField="on";box.setAttribute("aria-label",`${item.name || item.id} nell'area`);
        box.addEventListener("change",()=>{const member=draft.area.members[item.id] ||= {on:false,outcome:""};member.on=box.checked;if(!member.on) delete member.sculpted;renderArea();renderState();});
        lead.append(box);
        const label=node("span","","area-name");label.dataset.areaField="name";
        const hp=node("span","","area-hp");hp.dataset.areaField="hp";hp.title="Punti ferita";
        const save=node("span","","area-hp");save.dataset.areaField="save";save.title="Bonus al tiro salvezza";
        const outcomesBox=node("div","","segmented mini");outcomesBox.setAttribute("role","group");outcomesBox.setAttribute("aria-label",`Tiro salvezza di ${item.name || item.id}`);
        for(const outcome of outcomes) {
          // One save for all: the note above names it, each row says only how it went.
          const button=node("button",outcomeButtonLabel(outcome));button.type="button";button.dataset.outcome=outcome;button.dataset.areaField=outcome;
          button.addEventListener("click",()=>{const member=draft.area.members[item.id] ||= {on:false,outcome:""};member.on=true;delete member.sculpted;member.outcome=outcome;renderArea();renderState();});
          outcomesBox.append(button);
        }
        if (sculpt && item.id!==sourceId) {
          const protect=node("button","Proteggi");
          protect.type="button";protect.dataset.areaField="sculpt";
          protect.title="Plasmare Incantesimi · una creatura che vedi";
          protect.addEventListener("click",()=>{
            const member=draft.area.members[item.id];
            if (!member?.on || protect.disabled) return;
            member.sculpted=!member.sculpted;
            renderArea();renderState();
          });
          outcomesBox.append(protect);
        }
        if (pcAttackSave(attack) && counterTarget(item)===sourceId && outcomes.includes("passed")) {
          const pending=draft;
          outcomesBox.append(counterButton(documentRef,item.id,sourceId,
            ()=>pending===draft && !busy && !invalidated && !draft.area.members[item.id]?.outcome && !!targetById(item.id),
            ()=>{draft.area.members[item.id]={...draft.area.members[item.id],on:true,outcome:"passed"};renderArea();renderState();}));
        }
        // What this creature takes in its column; below the row, only when there is something to say (renderAreaState).
        const amount=node("span","","area-amount");amount.dataset.areaField="amount";
        const damageLine=node("span","","area-damage");damageLine.dataset.areaField="damage";damageLine.hidden=true;
        row.append(lead,label,hp,save,outcomesBox,amount,damageLine);return row;
      }));
    }
    for(const item of presentation.targets) {
      const row=areaList.querySelector(`[data-area-id="${item.id}"]`);
      if(!row) continue;
      const member=draft.area.members[item.id] || {on:false,outcome:""};
      const meta=item.metadata?.[META_KEY] || {};
      row.dataset.on=String(!!member.on);
      const box=row.querySelector('[data-area-field="on"]');box.checked=!!member.on;box.disabled=busy;
      // The name gives way, its hit points and its bonus to this save (the players and the GM roll, decision D2) never do.
      const bonus=attack.monster?pcAttackTargetSaveBonus(item,attack.save):null;
      const bonusText=bonus!==null?`${bonus>=0?"+":"−"}${Math.abs(bonus)}`:"";
      const label=row.querySelector('[data-area-field="name"]');label.textContent=item.name || item.id;
      label.title=[bossTargetLabel(item),...(bonusText?[`TS ${bonusText}`]:[])].join(" · ");
      row.querySelector('[data-area-field="hp"]').textContent=Number.isFinite(meta.hp)?`${meta.hp}/${meta.hpMax}`:"";
      row.querySelector('[data-area-field="save"]').textContent=bonusText;
      for(const outcome of outcomes) {
        const button=row.querySelector(`[data-area-field="${outcome}"]`);
        button.setAttribute("aria-pressed",String(!!member.on && !member.sculpted && member.outcome===outcome));button.disabled=busy;
      }
      const protect=row.querySelector('[data-area-field="sculpt"]');
      if (protect) {
        protect.hidden=!member.on;
        protect.disabled=busy || !member.on || !member.sculpted && protectedCount>=sculpt;
        protect.setAttribute("aria-pressed",String(!!member.sculpted));
        protect.textContent=member.sculpted?"Protetto":"Proteggi";
      }
    }
    for(const button of [areaPropose,areaAllFailed,areaAllPassed]) button.disabled=busy;
    if(areaDraw) areaDraw.disabled=busy || !!drawing;
  }
  // Quivering Palm: the target carries this monk's vibrations; ending them is an action of its own (save outcome, the
  // 10d10 on a success), committed apart from the attack.
  function renderPalm() {
    if(!palmBox) return;
    const target=targetById(draft?.targetId);
    const palm=presentation && target?pcAttackQuiveringPalm(presentation.item,target):null;
    palmBox.hidden=!palm;
    if(!palm) return;
    if(palmDraft.targetId!==target.id) palmDraft={targetId:target.id,outcome:"",amount:"",id:newAttackId()};
    const days=monkSummary(attackerCard())?.level;
    palmNote.textContent=`vibrazioni attive · TS Costituzione${palm.dc?` CD ${palm.dc}`:""} · conferma lo stesso piano e il limite di ${days || "?"} giorni.`;
    palmApply.textContent=palmDraft.outcome && palmDraft.outcome!=="none"?"Conferma i requisiti e risolvi":"Termina le vibrazioni";
    palmOutcomes.replaceChildren(...[["failed",`${outcomeButtonLabel("failed")} · 0 PF`],["passed",`${outcomeButtonLabel("passed")} · ${palm.dice}`],["none","Senza effetto"]].map(([value,label])=>{
      const button=node("button",label);button.type="button";button.dataset.outcome=value;
      button.setAttribute("aria-pressed",String(palmDraft.outcome===value));button.disabled=busy;
      button.addEventListener("click",()=>{palmDraft.outcome=value;renderPalm();});
      return button;
    }));
    palmAmount.hidden=palmDraft.outcome!=="passed";palmAmount.disabled=busy;
    if(palmAmount.value!==palmDraft.amount) palmAmount.value=palmDraft.amount;
    palmApply.disabled=busy || invalidated || !palmDraft.outcome
      || (palmDraft.outcome==="passed" && !(palmDraft.amount!=="" && Number.isSafeInteger(Number(palmDraft.amount)) && Number(palmDraft.amount)>=0));
  }
  // Booming Blade / Green-Flame Blade woven into a melee weapon attack: the cantrip picker, its extra damage on the hit
  // (from 5th level) and Green-Flame Blade's second creature. Rebuilt only when the cantrip changes (updateWoven
  // patches the rest in place, so a selection never steals the caret).
  function renderWoven() {
    if(!wovenBox) return;
    const options=wovenOptions();
    wovenBox.hidden=!options.length;
    if(!options.length){wovenBox.replaceChildren();return;}
    const state=draft.woven;
    const option=options.find(entry=>entry.spellId===state.spellId) || null;
    if(!option) state.spellId="";
    const picker=node("select","","inline-select");picker.dataset.wovenField="spell";picker.setAttribute("aria-label","Trucchetto con l'arma");
    picker.replaceChildren(...[["","Nessuno"],...options.map(entry=>[entry.spellId,entry.name])].map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
    picker.value=state.spellId;picker.disabled=busy;
    picker.addEventListener("change",()=>{
      Object.assign(state,{spellId:picker.value,amount:"",secondaryTargetId:"",secondaryAmount:""});
      if(state.spellId && (!canReplaceAttack() || !["attack","surge"].includes(draft.monkMode))) draft.monkMode="";
      renderWoven();renderMonk();renderState();
    });
    const body=node("div","","component-body");
    const title=node("span","","component-title");title.append("Trucchetto con l'arma");
    const meta=node("div","","component-meta");meta.dataset.wovenField="meta";
    const pickerLine=node("div","","component-options inline");pickerLine.append(picker);
    body.append(title,pickerLine,meta);
    const amount=amountInput(state.amount,`Danni di ${option?.name || "trucchetto"}`);amount.dataset.wovenField="amount";
    amount.hidden=!option?.dice?.hit;amount.disabled=busy;
    amount.addEventListener("input",()=>{state.amount=amount.value.trim();renderState();});
    const rows=[componentRow(null,body,amount)];
    const missed=missedBlade();
    wovenBox.dataset.missed=String(missed);
    if (missed) {amount.hidden=true;meta.hidden=true;}
    if(option?.secondary && !missed) {
      const secondBody=node("div","","component-body");
      const secondTitle=node("span","Seconda creatura","component-title");
      const target=node("select","","inline-select");target.dataset.wovenField="secondary";target.setAttribute("aria-label","Seconda creatura");
      target.addEventListener("change",()=>{state.secondaryTargetId=target.value;renderState();updateWoven();});
      const secondMeta=node("div","","component-meta");secondMeta.dataset.wovenField="secondaryMeta";
      const secondLine=node("div","","component-options inline");secondLine.append(target);
      secondBody.append(secondTitle,secondLine,secondMeta);
      const secondAmount=amountInput(state.secondaryAmount,"Danni della seconda creatura");secondAmount.dataset.wovenField="secondaryAmount";
      secondAmount.disabled=busy;
      secondAmount.addEventListener("input",()=>{state.secondaryAmount=secondAmount.value.trim();renderState();updateWoven();});
      rows.push(componentRow(null,secondBody,secondAmount));
    }
    wovenBox.replaceChildren(...rows);
    wovenBox.dataset.spellId=state.spellId;
    updateWoven();
  }
  function updateWoven() {
    if(!wovenBox) return;
    // Another cantrip, or a new draft after a commit: rebuild the rows instead of patching them.
    if((wovenBox.dataset.spellId || "")!==(draft.woven.spellId || "") || wovenBox.hidden!==!wovenOptions().length || (wovenBox.dataset.missed==="true")!==missedBlade()) return renderWoven();
    if(wovenBox.hidden) return;
    const state=draft.woven;
    const option=wovenOptions().find(entry=>entry.spellId===state.spellId) || null;
    const field=name=>wovenBox.querySelector(`[data-woven-field="${name}"]`);
    const critical=dice=>draft.outcome==="critical" && dice?`${dice} · critico ${pcAttackCriticalDice(dice)}`:dice;
    const meta=field("meta");
    if(meta) meta.textContent=!option?`${wovenOptions().map(entry=>entry.name).join(" o ")}, se l'attacco colpisce.`
      :[option.dice.hit?`${critical(option.dice.hit)} ${damageTypeLabel(option.type)}`:"",
        option.trigger?`etichetta «Movimento: danni tuono» (${option.dice.trigger}) fino all'inizio del tuo prossimo turno`:""].filter(Boolean).join(" · ")
        || "Nessun danno extra al colpo prima del 5° livello.";
    const target=field("secondary");
    if(target) {
      // The second creature: any other tracked creature than the attacker and the target, or none.
      const others=presentation.targets.filter(item=>item.id!==draft.targetId);
      if(state.secondaryTargetId && !others.some(item=>item.id===state.secondaryTargetId)) state.secondaryTargetId="";
      target.replaceChildren(...[["","Nessuna"],...others.map(item=>[item.id,bossTargetLabel(item)])].map(([value,label])=>{const entry=node("option",label);entry.value=value;return entry;}));
      target.value=state.secondaryTargetId;target.disabled=busy;
      const second=preview().secondary;
      field("secondaryMeta").textContent=`${option.dice.secondary} ${damageTypeLabel(option.type)}${second?.hp?` · PF ${second.hp.before} → ${second.hp.after}`:""}`;
      field("secondaryAmount").hidden=!state.secondaryTargetId;
    }
  }
  // Components added on the fly for this attack only (Booming Blade, Hunter's Mark, a magic weapon).
  function renderExtras() {
    extrasBox.replaceChildren(...draft.extras.map((extra,index)=>{
      const remove=setIconContent(node("button","","lead-remove"),"close.svg");remove.type="button";remove.title="Rimuovi componente";remove.setAttribute("aria-label","Rimuovi componente");
      remove.addEventListener("click",()=>{draft.extras.splice(index,1);renderExtras();renderState();});
      const type=typeSelect(DAMAGE_TYPES.map(entry=>entry.id),extra.type,{placeholder:"Tipo"});type.dataset.extraField="type";type.setAttribute("aria-label","Tipo di danno extra");
      type.addEventListener("change",()=>{extra.type=type.value;renderState();});
      const label=node("input","","field");label.type="text";label.maxLength=40;label.placeholder="Etichetta";label.title="Etichetta (es. Lama Roboante)";label.value=extra.label;
      label.dataset.extraField="label";label.setAttribute("aria-label","Etichetta della componente extra");label.addEventListener("input",()=>{extra.label=label.value;});
      const fields=node("div","","component-body extra-fields");fields.append(type,label);
      const amount=amountInput(extra.amount,"Danni extra");amount.dataset.extraField="amount";
      amount.addEventListener("input",()=>{extra.amount=amount.value.trim();renderState();});
      for(const element of [type,amount,label,remove]) element.disabled=busy;
      const row=componentRow(remove,fields,amount);row.dataset.extraIndex=String(index);
      return row;
    }));
    addExtra.disabled=busy || draft.extras.length>=MAX_PC_ATTACK_EXTRAS;
  }
  // The picker (pcAttackPickerCore.js): the actor's weapon attacks, cantrips and attack spells. With one entry it
  // hides; when it shows, the cantrip or spell select below gives way to it (its notes and slot controls stay).
  const pickerShown=()=>!!picker && !picker.hidden;
  // Whether the picker writes the entry's name: the line under it then leaves it out (renderPicker).
  let pickerNamesEntry=false;
  // The kind of attack beside the name, on the menu's button: the line above the damage then leaves it out.
  let pickerNamesRange=false;
  let pickerNamesBonus=false;
  const entryAttackKind=entry=>{
    if(!entry || entry.tab!=="attacks") return "";
    const action=(attackerCard().quickActions || []).find(item=>item?.id===entry.actionId) || (entry.actionId===actionId?rawAttack():null);
    return attackKindOf(entry,action);
  };
  const entryRange=entry=>{
    if(entry?.mode==="maneuver") return RANGE_LABELS.melee;
    if(entry?.cantrip || (entry?.tab==="attacks" && entry?.spellId)) {
      const cantrip=getPcAttackCantrip(entry.spellId);
      return cantrip && !cantrip.save && !cantrip.area?RANGE_LABELS[cantrip.range] || "":"";
    }
    if(entry?.tab!=="attacks") return "";
    const action=(attackerCard().quickActions || []).find(item=>item?.id===entry.actionId);
    return action && !action.area && !action.save?RANGE_LABELS[action.range] || "":"";
  };
  const entryBonus=entry=>{
    if(entry?.tab!=="attacks" || entry?.mode!=="attack") return "";
    const action=(attackerCard().quickActions || []).find(item=>item?.id===entry.actionId);
    if(!action || action.area || action.save) return "";
    const resolvedEntry=entry.actionId===actionId && draft?resolved():pcAttackResolvedAction(action,entry.spellId || "","");
    if(!resolvedEntry || resolvedEntry.area || resolvedEntry.save || resolvedEntry.spell?.delivery==="auto") return "";
    const bonus=pcAttackRollBonus(resolvedEntry,attackerCard());
    return Number.isInteger(bonus)?`${bonus>=0?"+":"−"}${Math.abs(bonus)}`:"";
  };
  // The casting time at a glance: azione, azione bonus, reazione, or the time itself (1 minuto, 10 minuti…); "" until
  // the reference is loaded.
  function castingTimeLabel(spellId) {
    const text=String(spellId?spellbookSpellDetails(spellId)?.castingTime || "":"").trim().toLocaleLowerCase("it");
    if(!text) return "";
    if(text.includes("reazione")) return "reazione";
    if(text.includes("azione bonus")) return "azione bonus";
    if(/^1 azione\b/u.test(text)) return "azione";
    return text.split(",")[0];
  }
  // The cost of an action, capitalised and colour-coded as in Baldur's Gate 3 (pc-attack.html: action green, bonus action
  // orange, reaction purple); any other activation or casting time keeps the neutral colour.
  const COST_KINDS=Object.freeze({"azione":"action","azione bonus":"bonus","reazione":"reaction"});
  const costKind=label=>COST_KINDS[String(label || "").trim().toLocaleLowerCase("it")] || "";
  function costTag(label,className="cost-tag",{compact=false}={}) {
    const raw=String(label || "");
    const shown=compact?compactSpellCostLabel(raw):capitalized(raw);
    const tag=node("span",shown,className);
    const kind=costKind(raw);
    if(kind) tag.dataset.cost=kind;
    if(compact && shown!==capitalized(raw)) tag.title=capitalized(raw);
    return tag;
  }
  // Optimistic pending spell-slot updates when the GM clicks a slot gem in the Magia tab.
  const spellSlotPending=new Map();
  let spellSlotWriting=false;
  const effectiveSlotResources=meta=>{
    const base=meta?.classFeatureState?.resources || {};
    if(!spellSlotPending.size) return base;
    const next={...base};
    for(const [poolId,value] of spellSlotPending) next[poolId]={...(base[poolId] || {}),current:value};
    return next;
  };
  async function flushSpellSlotWrites(actor,operation) {
    if(spellSlotWriting) return;
    spellSlotWriting=true;
    const updated=[];
    try {
      const runtime=overrides.featureRuntime || await import("./classFeatureRuntime.js");
      for(;;) {
        const meta=presentation?.item?.metadata?.[META_KEY] || {};
        const storedRows=spellSlotStatus(meta.initiativeCard?.characterBuild,meta.classFeatureState?.resources);
        const pending=[...spellSlotPending].find(([poolId,value])=>{
          const stored=storedRows.find(r=>r.poolId===poolId);
          return stored && stored.current!==value;
        });
        if(!pending){spellSlotPending.clear();break;}
        const [poolId,value]=pending;
        await runtime.adjustClassFeatureResource(actor,poolId,{current:value});
        if(!lifecycle.isCurrent(operation) || actor!==sourceId || invalidated) return;
        const storedRow=storedRows.find(r=>r.poolId===poolId);
        if(storedRow) updated.push(storedRow.pact?`Slot Patto ${storedRow.level}°: ${value}/${storedRow.maximum}`:`Slot ${storedRow.level}°: ${value}/${storedRow.maximum}`);
        const [latest]=await api.scene.items.getItems([actor]);
        if(!lifecycle.isCurrent(operation) || actor!==sourceId || invalidated) return;
        if(latest && presentation?.item?.id===actor) presentation={...presentation,item:latest};
        if(spellSlotPending.get(poolId)===value) spellSlotPending.delete(poolId);
      }
      if(updated.length) setStatus(`${updated[updated.length-1]}.`,"ok");
    } catch(error) {
      spellSlotPending.clear();
      if(lifecycle.isCurrent(operation) && actor===sourceId && !invalidated) {
        setStatus(String(error?.message || error || "Aggiornamento slot non riuscito."),"error");
      }
    } finally {
      spellSlotWriting=false;
      if(lifecycle.isCurrent(operation) && actor===sourceId && !invalidated) {
        pickerSignature="";launchSignature="";
        renderPicker();
        if(launching()) renderLaunch();
      }
    }
  }
  async function pickSpellSlotGem(row,index) {
    if(!row?.poolId || busy || launchBusy || invalidated || !sourceId) return;
    const actor=sourceId,operation=lifecycle.capture();
    const currentVal=spellSlotPending.has(row.poolId)?spellSlotPending.get(row.poolId):row.current;
    const next=spellSlotNextCount(currentVal,index,row.maximum);
    if(next===currentVal) return;
    try {
      if(await api.player.getRole()!=="GM") {
        setStatus("Solo il GM può modificare gli slot.","warn");
        return;
      }
    } catch {return;}
    if(!lifecycle.isCurrent(operation) || actor!==sourceId || invalidated) return;
    spellSlotPending.set(row.poolId,next);
    pickerSignature="";launchSignature="";
    renderPicker();
    if(launching()) renderLaunch();
    void flushSpellSlotWrites(actor,operation);
  }
  // The entry on screen: the spell card shown, else the attack in the form.
  function currentEntry() {
    const entries=presentation?.picker || [];
    if(launchKey) return entries.find(entry=>entry.key===launchKey) || null;
    return draft?pcAttackPickerEntryFor(entries,actionId,draft.spellId):null;
  }
  // The spell card replaces the form: a spell chosen in the picker, or an actor without attacks (spells only).
  const launching=()=>!!launchKey || !draft;
  let pickerSignature="";
  // Offer only the actor's current alternatives. Opening one leaves the attack draft intact.
  let hpOfferSignature="";
  function renderHpOptions(){
    const box=$("pc-attack-hp-options");
    if(!box) return;
    const pills=[];
    const seenKeys=new Set();
    const extra=samuraiMarker(presentation?.item);
    if((extra || presentation?.item?.metadata?.[META_KEY]?.hp===0) && !counter){
      for(const entry of presentation.picker || []){
        if(entry.mode!=="activate") continue;
        const def=getClassFeatureDefinition(entry.featureId);
        if(def?.hpTrait?.kind!=="relentless" && def?.id!=="barbaro-ira-implacabile" && def?.id!==LAST_STAND) continue;
        const option=featureForm(entry);
        if(option.hpOffer && !option.disabledReason) {
          seenKeys.add(entry.key);
          pills.push({entry,text:`${extra?"Samurai":"0 PF"} · ${plainLabel(option.hpOffer)}`,tone:"hp0",title:plainLabel(option.hpOffer)});
        }
      }
    }
    if(!counter) for(const entry of presentation?.picker || []) {
      if(seenKeys.has(entry.key)) continue;
      if(initiativeFeature(entry.featureId) && featureForm(entry).offer) {
        seenKeys.add(entry.key);
        const name=plainLabel(entry.label);
        pills.push({entry,text:`Iniziativa · ${name}`,tone:"urgent",title:name});
      }
    }
    // Active class/species effects: compact Proposal-C pills above the tabs, 1 click to manage/renew/end.
    const activeMap=presentation?.featureState?.active || {};
    if(!counter) for(const entry of presentation?.picker || []) {
      if(entry.mode!=="activate" || seenKeys.has(entry.key)) continue;
      const instances=activeMap[entry.featureId];
      if(!Array.isArray(instances) || !instances.length) continue;
      seenKeys.add(entry.key);
      const raw=plainLabel(entry.label);
      const sep=raw.indexOf(": ");
      const shortName=sep>0 && sep<raw.length-2?raw.slice(sep+2).trim():raw;
      const rem=instances[0]?.remainingRounds;
      const choice=instances[0]?.choiceId;
      const suffix=Number.isFinite(rem)?` · ${rem} r`:(choice && !/^\d+$/u.test(String(choice))?` · ${choice}`:"");
      pills.push({entry,text:`${shortName}${suffix}`,tone:"active",title:`${raw} (attiva · clic per gestire)`});
    }
    const key=JSON.stringify([sourceId,pills.map(p=>[p.entry.key,p.text,p.tone]),busy,launchBusy,invalidated]);
    if(key===hpOfferSignature) return;
    hpOfferSignature=key;
    box.hidden=!pills.length;
    box.replaceChildren();
    if(!pills.length) return;
    for(const pill of pills){
      const button=node("button",pill.text,"context-pill");
      button.type="button";button.dataset.tone=pill.tone;button.title=pill.title;
      button.disabled=busy || launchBusy || invalidated;
      button.addEventListener("click",()=>chooseEntry(pill.entry));
      box.append(button);
    }
  }

  function renderPicker() {
    renderHpOptions();
    if(!picker) return;
    const entries=presentation?.picker || [];
    const current=currentEntry();
    // A monster has the «Statblock» tab too: the tabs show even with a single attack.
    const hasStatblock=pcAttackHasStatblock(presentation?.item);
    if(!hasStatblock) statblockShown=false;
    picker.hidden=(entries.length<2 && !hasStatblock) || !current;
    pickerNamesEntry=false;
    pickerNamesRange=false;
    pickerNamesBonus=false;
    if(picker.hidden){pickerSignature="";renderStatblock();return;}
    const tabs=[...pcAttackPickerTabs(entries),...(hasStatblock?[{id:"statblock",label:"Statblock"}]:[])],inTab=entries.filter(entry=>entry.tab===current.tab);
    // The spells and features tabs are lists (by level, by group); the other tabs keep the select.
    const asList=["spells","features"].includes(current.tab) && !!pickerList;
    const quickActionKeys=new Set(["turn-action::dash","turn-action::disengage","turn-action::dodge"]);
    const hasQuickBar=current.tab==="actions" && inTab.some(e=>quickActionKeys.has(e.key));
    // A row or the menu's button names the entry; a tab with a single entry has neither.
    pickerNamesEntry=asList || inTab.length>=2;
    if(pickerCaption) pickerCaption.textContent=current.tab==="actions"?(hasQuickBar?"Altre":"Azione"):"Attacco";
    // A leveled spell cast left open (rays or darts still to register) says so in its entry.
    const inProgress=entry=>entry.mode==="attack" && entry.tab==="spells"
      && !!pcAttackOpenSpellCast({sourceItem:presentation.item,spellId:entry.spellId,turnState:presentation.turnState});
    // In the spells tab «Console» marks what the console resolves, ★ the favourites (as the 🪄 menu); the
    // select names the casting time too. No emoji in the panel's rows (decision D3 of its audit).
    // ✦ after a magic weapon's name (lotto M5).
    const entryName=entry=>`${plainLabel(entry.label)}${entry.magical?" ✦":""}`;
    const label=entry=>[entry.pinned?"★ ":"",entryName(entry),
      entry.spellId && castingTimeLabel(entry.spellId)?` · ${capitalized(castingTimeLabel(entry.spellId))}`:"",
      entry.tab!=="attacks" && entry.mode==="attack"?" · Console":"",inProgress(entry)?" · in corso":""].join("");
    if((current.tab==="spells" || inTab.some(e=>!!e.spellId)) && !spellbookSpellReferenceLoaded()) {
      void loadSpellbookSpellReference().then(()=>{pickerSignature="";renderPicker();}).catch(()=>{});
    }
    const featureState=presentation.featureState || {};
    const featureUses=entry=>{
      const pools=(featureState.resources?.[entry.featureId] || []).filter(row=>!row.unlimited && Number.isFinite(row.current) && Number.isFinite(row.maximum));
      if(pools.length<=1) return pools;
      // Multi-pool features (e.g. Arcanum Mistico 0/3 · 1/1 · 1/1 · 1/1): keep the row compact with its first/aggregate pool,
      // putting the full per-level breakdown in the tooltip (the launch card lists every pool in full).
      const breakdown=pools.map(row=>`${row.name}: ${row.current}/${row.maximum}`).join(" · ");
      const reuse=originReuseOffer(entry.featureId,presentation.item?.metadata?.[META_KEY]);
      const shown=reuse?.points ? pools.find(row=>row.poolId==="stregone-punti-stregoneria") : null;
      return [{...(shown || pools[0]),name:breakdown}];
    };
    const featureActive=entry=>!!featureState.active?.[entry.featureId]?.length;
    // The slots by level (the spells tab's level headers), and what a row can no longer be used with.
    const sourceMeta=presentation.item?.metadata?.[META_KEY] || {};
    const liveResources=effectiveSlotResources(sourceMeta);
    const slots=current.tab==="spells"?spellSlotStatus(sourceMeta.initiativeCard?.characterBuild,liveResources).filter(row=>row.maximum>0):[];
    const exhausted=entry=>{
      if(entry.featureId) {
        const reuse=originReuseOffer(entry.featureId,sourceMeta);
        if (reuse) return !reuse.available && !featureActive(entry);
        const first=(featureState.resources?.[entry.featureId] || [])[0];
        return !!first && !first.unlimited && first.current===0 && !featureActive(entry);
      }
      return entry.tab==="spells" && Number.isInteger(entry.level) && entry.level>0 && slots.length>0 && !inProgress(entry)
        && !slots.some(row=>row.level>=entry.level && row.current>0)
        && !wizardCastBenefit(sourceMeta.initiativeCard,entry.spellId,entry.level,liveResources);
    };
    // A row's marks: its cost first (the activation, or the casting time), coloured, then the spell's marks or the uses
    // left (the number, last: on the right; its name in the tooltip), each explained in its tooltip. A favourite spell,
    // listed apart, names its level. A legendary action says only a cost above 1: its group's title says the rest.
    const favourite=entry=>entry.tab==="spells" && !entry.featureId && entry.pinned;
    const legendaryCost=text=>{const cost=String(text || "").match(/^leggendaria(?: \((\d+)\))?$/u);return cost?(cost[1]?`costo ${cost[1]}`:""):text;};
    const rowCost=entry=>entry.featureId===STORM_FURY && presentation.featureState?.active?.[STORM_AURA]?.[0]?.choiceId==="tundra"
      ?"all’attivazione":(entry.featureId || entry.tab==="features")?legendaryCost(entry.activation):entry.tab==="attacks"?(entry.spellId?castingTimeLabel(entry.spellId):(entry.activation || "azione")):castingTimeLabel(entry.spellId);
    const rowParts=(entry,{inActiveGroup=false,compactSpells=false}={})=>(entry.featureId
      ?[entry.spellSource?{text:entry.spellSource,title:`Fonte: ${entry.spellSource}`,source:true}:null,
        featureActive(entry) && !inActiveGroup?{text:"attiva",title:"Capacità attiva",active:true}:null,
        ...featureUses(entry).map(row=>({text:`${row.current}/${row.maximum}`,title:row.name,uses:true,zero:row.current===0,current:row.current,maximum:row.maximum}))]
      :[favourite(entry)?{text:entry.level===0?"Trucchetto":`${entry.level}°`,title:entry.level===0?"Trucchetto":`Incantesimo di ${entry.level}° livello`}:null,
        entry.tab!=="attacks" && entry.mode==="attack"?{text:"Console",title:"Si risolve nella console"}:null,
        entry.concentration?{text:compactSpells?"C":"Conc.",title:"Concentrazione",micro:compactSpells?"conc":""}:null,
        entry.ritual?{text:compactSpells?"R":"Rit.",title:"Rituale",micro:compactSpells?"ritual":""}:null,
        inProgress(entry)?{text:"in corso",title:"Lancio in corso: raggi o dardi ancora da registrare"}:null]).filter(Boolean);
    const rowTags=entry=>[capitalized(rowCost(entry)),...rowParts(entry).map(part=>part.text),exhausted(entry)?"esaurita":""].filter(Boolean).join(" · ");
    // Split "Parent: Child" labels so the feature's own name stays prominent and its family sits as a subtle subtitle.
    const splitRowLabel=entry=>{
      const full=plainLabel(entry.label);
      if(!entry.featureId) return {primary:full,sub:"",full};
      const sep=full.indexOf(": ");
      if(sep<=0 || sep>=full.length-2) return {primary:full,sub:"",full};
      return {primary:full.slice(sep+2).trim(),sub:full.slice(0,sep).trim(),full};
    };
    // The cells after the name, in a protected right container so badges never collapse the name.
    const rowCells=(entry,{wrapRight=false,inActiveGroup=false,compactSpells=false}={})=>{
      const costBox=node("span","","picker-row-cost"),marks=node("span","","picker-row-marks"),cost=rowCost(entry);
      if(cost) costBox.append(costTag(cost,"cost-tag",{compact:compactSpells}));
      const parts=rowParts(entry,{inActiveGroup,compactSpells});
      parts.forEach((part,index)=>{
        if(index && !part.micro && !parts[index-1]?.micro) marks.append(node("span","·","tag-sep"));
        if(part.uses && wrapRight) {
          const pipStates=resourcePipStates(part.current,part.maximum);
          if(pipStates) {
            const pips=createResourcePips(pipStates,documentRef);
            if(pips){pips.title=part.title || "";marks.append(pips);}
          }
        }
        const cls=part.micro?"spell-micro-badge":part.uses?"uses-badge":part.source?"source-tag":part.active?"active-row-tag":"";
        const span=node("span",part.text,cls);
        if(part.micro) span.dataset.badge=part.micro;
        if(part.title) span.title=part.title;
        if(part.zero) span.dataset.zero="true";
        marks.append(span);
      });
      if(!wrapRight) return [costBox,marks];
      const right=node("span","","picker-row-right");
      right.append(costBox,marks);
      return [right];
    };
    // Semantic grouping in Capacità when there are >4 usable entries or active effects (keeps simple PCs compact).
    const usableFeatures=current.tab==="features"?inTab.filter(e=>e.group==="usable"):[];
    const splitFeatures=current.tab==="features" && (usableFeatures.length>4 || usableFeatures.some(featureActive));
    const isReactiveEntry=entry=>{const c=String(rowCost(entry) || "").toLowerCase();return c==="reazione" || c==="innesco" || c==="all’attivazione" || c==="con l'attacco";};
    const isPassiveEntry=entry=>String(rowCost(entry) || "").toLowerCase()==="passiva";
    const isUtilityEntry=entry=>{const c=String(rowCost(entry) || "").toLowerCase();return c.includes("riposo") || c.includes("minuto") || c.includes("ora");};
    const groupOf=entry=>{
      if(entry.tab==="features") {
        if(entry.group==="other" || entry.group!=="usable") return entry.group;
        if(!splitFeatures) return "usable";
        if(featureActive(entry)) return "active";
        if(isPassiveEntry(entry)) return "other";
        if(isReactiveEntry(entry)) return "reactive";
        if(isUtilityEntry(entry)) return "utility";
        return "proactive";
      }
      if(entry.featureSpellGrant) return "granted";
      return favourite(entry)?"pinned":entry.level;
    };
    const groupTitle=group=>group==="pinned"?"★ Preferiti":group==="granted"?"Da specie, classe e talenti"
      :group==="active"?"Attive ora":group==="proactive"?"Azione e Bonus":group==="reactive"?"Reazioni e Eventi"
      :group==="utility"?"Riposo e utilità":group==="usable"?"Utilizzabili":group==="other"?"Altre capacità"
      :group===0?"Trucchetti":Number.isInteger(group)?`${group}° livello`
      :PC_ATTACK_MONSTER_GROUP_TITLES[group] || TRANSFORMATION_FORM_GROUP_TITLES[group] || "Altri";
    // Order: favourites first, then book levels (0..9), then granted spells; in features: active -> proactive -> reactive -> utility -> other.
    const GROUP_ORDER=Object.freeze({pinned:-10,active:-4,proactive:-3,reactive:-2,utility:-1,usable:-2,granted:90,other:99});
    const groupRank=group=>Object.hasOwn(GROUP_ORDER,group)?GROUP_ORDER[group]:Number.isInteger(group)?group:50;
    const groups=[...new Set(inTab.map(groupOf))].sort((left,right)=>groupRank(left)-groupRank(right));
    // A level header carries its slots (data-slots + interactive socketed gems for regular & Pact slots).
    const levelSlots=group=>{
      const rows=Number.isInteger(group) && group>0?slots.filter(row=>row.level===group):[];
      if(!rows.length) return null;
      const gemGroups=rows.map(row=>({row,states:slotGemStates(row.current,row.maximum),label:`${row.current}/${row.maximum}`})).filter(item=>item.states);
      return {text:rows.map(row=>`${row.pact?"patto":"slot"} ${row.current}/${row.maximum}`).join(" · "),zero:rows.every(row=>row.current===0),gemGroups};
    };
    // The features to read (passive, triggered, reference) fold under their header: open when the GM opens it, or when
    // the entry on screen is one of them.
    const otherShown=otherOpen || (current.tab==="features" && current.group==="other");
    // Another tab starts its search and quick filter afresh.
    if(pickerQueryTab!==current.tab){pickerQueryTab=current.tab;pickerQuery="";pickerFilter="all";if(pickerSearch)pickerSearch.value="";}
    // Rebuilt only when the list changes: a live update never closes the select the GM has open, nor scrolls the list.
    const signature=JSON.stringify([tabs.map(tab=>tab.id),current.tab,asList,otherShown,splitFeatures,busy || launchBusy || invalidated,inTab.map(entry=>[entry.key,label(entry),rowTags(entry),entryRange(entry),groupOf(entry)]),
      slots.map(row=>[row.level,row.pact,row.current,row.maximum])]);
    if(signature!==pickerSignature) {
      pickerSignature=signature;
      pickerTabs.replaceChildren(...tabs.map(tab=>{
        const button=node("button",tab.label);button.type="button";button.dataset.pickerTab=tab.id;
        button.addEventListener("click",()=>{
          if(tab.id==="statblock"){statblockShown=true;renderPicker();return;}
          if(statblockShown){statblockShown=false;if(tab.id===currentEntry()?.tab){renderPicker();return;}}
          if(tab.id===currentEntry()?.tab) return;
          chooseEntry(pcAttackPickerDefault(presentation?.picker,{tab:tab.id,lastAttack:presentation?.item?.metadata?.[META_KEY]?.pcAttackState?.lastAttack}));
        });
        return button;
      }));
      pickerSelect.replaceChildren(...(asList?[]:inTab.map(entry=>{const option=node("option",label(entry));option.value=entry.key;return option;})));
      // The menu's entries, the list's rows: the name on the left, the cost and marks on the right.
      if(pickerMenu) pickerMenu.replaceChildren(...(asList?[]:inTab.map(entry=>{
        const row=node("button","","picker-row");row.type="button";row.dataset.pickerKey=entry.key;row.title=label(entry);
        const atkKind=entryAttackKind(entry);
        row.append(...(atkKind?[createAttackBadge(atkKind,documentRef)]:[]),node("span",`${entry.pinned?"★ ":""}${entryName(entry)}`,"picker-row-name"),...rowCells(entry,{wrapRight:true}));
        row.addEventListener("click",()=>{setMenuOpen(false,{focus:true});chooseEntry((presentation?.picker || []).find(item=>item.key===entry.key));});
        return row;
      })));
      // The spells by level (as in the 🪄 menu), the features by group: one row each, its marks on the right.
      const prevListScroll=pickerList?.scrollTop || 0;
      const compactSpellList=current.tab==="spells";
      if(pickerList) pickerList.replaceChildren(...(!asList?[]:groups.flatMap(group=>[
        (()=>{
          const header=node("div",groupTitle(group),"picker-level"),count=levelSlots(group);header.dataset.group=String(group);
          if(count){
            header.dataset.slots=count.text;
            if(count.zero)header.dataset.slotsZero="true";
            if(count.gemGroups.length) {
              const host=count.gemGroups.length>1?node("span","","slot-gems-groups"):header;
              for(const item of count.gemGroups) {
                const levelLabel=item.row.pact?`Patto ${item.row.level}°`:`${item.row.level}° livello`;
                const gems=createSlotGems(item.states,item.label,documentRef,{
                  pact:!!item.row.pact,interactive:true,disabled:busy || launchBusy || invalidated,
                  poolId:item.row.poolId,levelLabel,hoverTip,
                  onPick:(idx)=>{void pickSpellSlotGem(item.row,idx);},
                });
                if(gems) host.append(gems);
              }
              if(host!==header) header.append(host);
              header.dataset.hasGems="true";
            }
          }
          if(group==="other") {
            // A header that opens and closes its group, with the number of entries it holds.
            header.dataset.count=String(inTab.filter(entry=>groupOf(entry)==="other").length);header.dataset.open=String(otherShown);
            header.setAttribute("role","button");header.setAttribute("tabindex","0");header.setAttribute("aria-expanded",String(otherShown));
            const toggle=()=>{otherOpen=!otherShown;pickerSignature="";renderPicker();};
            header.addEventListener("click",toggle);
            header.addEventListener("keydown",event=>{if(event.key==="Enter" || event.key===" "){event.preventDefault?.();toggle();}});
          }
          return header;
        })(),
        ...inTab.filter(entry=>groupOf(entry)===group).map(entry=>{
          const row=node("button","","picker-row");row.type="button";row.dataset.pickerKey=entry.key;row.dataset.group=String(group);
          const parts=splitRowLabel(entry);
          row.dataset.name=parts.full;row.title=parts.full;
          if(exhausted(entry)) row.dataset.exhausted="true";
          if(isReactiveEntry(entry)) row.dataset.reactive="true";
          if(entry.concentration) row.dataset.concentration="true";
          const main=node("span","","picker-row-main");
          main.append(node("span",`${entry.pinned && !favourite(entry)?"★ ":""}${parts.primary}`,"picker-row-name"));
          if(parts.sub) main.append(node("span",parts.sub,"picker-row-sub"));
          if(compactSpellList && !entry.featureId) {
            // 2-column spell row: Name + inline circular C/R badges (directly following the name) | Aligned Cost column.
            row.dataset.spellCols="inline";
            if(entry.concentration || entry.ritual) {
              const badges=node("span","","spell-inline-badges");
              if(entry.concentration) {
                const c=node("span","C","spell-micro-badge");c.dataset.badge="conc";c.title="Concentrazione";
                badges.append(c);
              }
              if(entry.ritual) {
                const r=node("span","R","spell-micro-badge");r.dataset.badge="ritual";r.title="Rituale";
                badges.append(r);
              }
              main.append(badges);
            }
            const extras=rowParts(entry,{compactSpells:true}).filter(p=>!p.micro);
            if(extras.length) {
              const extraSpan=node("span",extras.map(p=>p.text).join(" · "),"spell-row-extra");
              extraSpan.title=extras.map(p=>p.title || p.text).join(" · ");
              main.append(extraSpan);
            }
            const costCol=node("span","","spell-cost-col");
            const cost=rowCost(entry);
            if(cost) costCol.append(costTag(cost,"cost-tag",{compact:true}));
            row.append(main,costCol);
          } else {
            row.append(main,...rowCells(entry,{wrapRight:true,inActiveGroup:group==="active",compactSpells:compactSpellList}));
          }
          row.addEventListener("click",()=>chooseEntry((presentation?.picker || []).find(item=>item.key===entry.key)));
          return row;
        })])));
      if(quickActionsBar) {
      const quickIds=["turn-action::dash","turn-action::disengage","turn-action::dodge"];
      const quickEntries=current.tab==="actions"?quickIds.map(k=>inTab.find(e=>e.key===k)).filter(Boolean):[];
      quickActionsBar.hidden=!quickEntries.length;
      if(quickEntries.length) {
        const qSig=JSON.stringify([quickEntries.map(e=>e.key),current.key,busy]);
        if(quickActionsBar.dataset.signature!==qSig) {
          quickActionsBar.dataset.signature=qSig;
          quickActionsBar.replaceChildren(...quickEntries.map(entry=>{
            const btn=node("button",entry.label);btn.type="button";
            btn.setAttribute("aria-pressed",String(entry.key===current.key));
            btn.disabled=busy;
            btn.addEventListener("click",()=>chooseEntry(entry));
            return btn;
          }));
        }
      }
    }
    if(pickerList) {
        pickerList.dataset.otherOpen=String(otherShown);
        if(prevListScroll) pickerList.scrollTop=prevListScroll;
      }
    }
    pickerTabs.hidden=tabs.length<2;
    for(const button of pickerTabs.querySelectorAll("button")){
      button.setAttribute("aria-pressed",String(statblockShown?button.dataset.pickerTab==="statblock":button.dataset.pickerTab===current.tab));
      button.disabled=busy && button.dataset.pickerTab!=="statblock";
    }
    renderStatblock();
    const asDropdown=!asList && !!pickerDropdown && !!dropdownButton && inTab.length>=2;
    pickerSelect.hidden=asList || asDropdown || inTab.length<2;
    if(!asList){pickerSelect.value=current.key;pickerSelect.disabled=busy;}
    if(pickerDropdown) {
      pickerDropdown.hidden=!asDropdown;
      if(!asDropdown) setMenuOpen(false);
      else {
        const isQuickSelected=hasQuickBar && quickActionKeys.has(current.key);
        const bonusText=entryBonus(current);
        pickerNamesRange=!!entryRange(current);
        pickerNamesBonus=!!bonusText;
        if(isQuickSelected) {
          dropdownButton.replaceChildren(node("span","Aiuto, Lotta, Nascondersi, Preparare…","picker-row-name placeholder"),node("span","","picker-dropdown-caret"));
          dropdownButton.title="Altre azioni di turno e manovre";
        } else {
          const atkKind=entryAttackKind(current);
          dropdownButton.replaceChildren(...(atkKind?[createAttackBadge(atkKind,documentRef)]:[]),
            node("span",`${current.pinned?"★ ":""}${entryName(current)}`,"picker-row-name"),
            ...(bonusText?[node("span",bonusText,"picker-row-bonus")]:[]),
            node("span",entryRange(current),"picker-row-range"),...rowCells(current),node("span","","picker-dropdown-caret"));
          dropdownButton.title=label(current);
        }
        dropdownButton.disabled=busy;
        if(busy) setMenuOpen(false);
        for(const row of pickerMenu?.querySelectorAll("button") || []){row.setAttribute("aria-pressed",String(row.dataset.pickerKey===current.key));row.disabled=busy;}
      }
    }
    if(pickerSearch) {
      pickerSearch.hidden=!(asList && inTab.length>12);
      pickerSearch.placeholder=current.tab==="features"?"Cerca capacità…":"Cerca magia…";
    }
    if(pickerFilters) {
      const filterDefs=current.tab==="spells" && inTab.length>6
        ?[["all","Tutti"],["avail","Disponibili"],["react","Reazioni"],["conc","Conc."]]
        :current.tab==="features" && usableFeatures.length>8
          ?[["all","Tutti"],["avail","Disponibili"],["react","Reazioni"]]
          :[];
      pickerFilters.hidden=!asList || !filterDefs.length;
      if(!filterDefs.length) pickerFilter="all";
      else {
        const filterSig=JSON.stringify([current.tab,filterDefs.map(d=>d[0]),pickerFilter]);
        if(pickerFilters.dataset.signature!==filterSig) {
          pickerFilters.dataset.signature=filterSig;
          pickerFilters.replaceChildren(...filterDefs.map(([id,text])=>{
            const chip=node("button",text,"filter-chip");chip.type="button";
            chip.setAttribute("aria-pressed",String(pickerFilter===id));
            chip.addEventListener("click",()=>{pickerFilter=id;pickerFilters.dataset.signature="";renderPicker();});
            return chip;
          }));
        }
      }
    }
    if(quickActionsBar) {
      const quickIds=["turn-action::dash","turn-action::disengage","turn-action::dodge"];
      const quickEntries=current.tab==="actions"?quickIds.map(k=>inTab.find(e=>e.key===k)).filter(Boolean):[];
      quickActionsBar.hidden=!quickEntries.length;
      if(quickEntries.length) {
        const qSig=JSON.stringify([quickEntries.map(e=>e.key),current.key,busy]);
        if(quickActionsBar.dataset.signature!==qSig) {
          quickActionsBar.dataset.signature=qSig;
          quickActionsBar.replaceChildren(...quickEntries.map(entry=>{
            const btn=node("button",entry.label);btn.type="button";
            btn.setAttribute("aria-pressed",String(entry.key===current.key));
            btn.disabled=busy;
            btn.addEventListener("click",()=>chooseEntry(entry));
            return btn;
          }));
        }
      }
    }
    if(pickerList) {
      pickerList.hidden=!asList;
      pickerList.setAttribute("aria-label",current.tab==="features"?"Capacità":"Magia");
      for(const row of pickerList.querySelectorAll(".picker-row")){row.setAttribute("aria-pressed",String(row.dataset.pickerKey===current.key));row.disabled=busy;}
      filterPicker();
    }
  }
  // The list's rows that match the search (by name, accents and case aside) and active quick filter; without a search or
  // filter, the folded group's rows stay hidden. A header whose rows are all filtered out hides too.
  let pickerQuery="",pickerQueryTab="",pickerFilter="all",otherOpen=false;
  const searchKey=text=>String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/gu,"").toLocaleLowerCase("it").trim();
  function filterPicker() {
    if(!pickerList) return;
    const query=pickerSearch && !pickerSearch.hidden?searchKey(pickerQuery):"";
    const filtering=!!query || pickerFilter!=="all";
    const shown=new Set();
    let lines=0;
    for(const row of pickerList.querySelectorAll(".picker-row")) {
      const matchesQuery=!query || searchKey(row.dataset.name).includes(query);
      const matchesFilter=pickerFilter==="all"
        || (pickerFilter==="avail" && row.dataset.exhausted!=="true" && row.dataset.group!=="other")
        || (pickerFilter==="react" && row.dataset.reactive==="true")
        || (pickerFilter==="conc" && row.dataset.concentration==="true");
      row.hidden=filtering?!(matchesQuery && matchesFilter):(row.dataset.group==="other" && pickerList.dataset.otherOpen!=="true");
      if(!row.hidden){shown.add(row.dataset.group);lines+=1;}
    }
    for(const header of pickerList.querySelectorAll(".picker-level")) {
      header.hidden=filtering && !shown.has(header.dataset.group);
      if(!header.hidden) lines+=1;
    }
    // Up to five lines the list is as tall as they are, and gives way to nothing. A search/filter keeps the list's height, not to jump.
    if(!filtering) pickerList.dataset.short=String(lines<=5);
  }
  pickerSearch?.addEventListener("input",()=>{pickerQuery=pickerSearch.value;filterPicker();});
  // Another cantrip or spell of the same action changes in place; another action loads it with a fresh draft
  // (the target stays), after a confirmation when this attack already holds decisions.
  // A spell the console does not resolve only shows its card: the attack in progress stays, untouched, behind it.
  async function chooseEntry(entry) {
    if(!entry || busy || invalidated || !presentation) return;
    if(counter && entry.mode!=="attack"){setStatus("Scegli un’arma per il Contrattacco.","warn");return;}
    if(entry.mode!=="attack"){
      if(damageCheck?.entryKey!==entry.key || damageCheck?.preview?.error) damageCheck=null;
      if(entry.key!==launchKey){detailExpanded=false;detailExpandedForKey="";}
      launchKey=entry.key;render();return;
    }
    detailExpanded=false;detailExpandedForKey="";
    if(form) form.dataset.detailExpanded="false";
    damageCheck=null;
    const previousLaunch=launchKey,fromLaunch=!!launchKey;
    launchKey="";
    if(draft && entry.actionId===actionId) {
      if(entry.spellId && entry.spellId!==draft.spellId) selectSpell(entry.spellId);else renderPicker();
      if(fromLaunch) render();
      return;
    }
    if(draft && draftLocked(draft) && !await confirmSwitch({title:"Scartare le modifiche?",subject:presentation.action?.label,action:"Scarta",danger:true})){launchKey=previousLaunch;render();return;}
    const previous=actionId;
    actionId=entry.actionId;requestedSpellId=entry.spellId;
    palmDraft={targetId:"",outcome:"",amount:"",id:newAttackId()};
    void perform(async operation=>{
      try {await refresh(operation);}
      catch(error) {if(lifecycle.isCurrent(operation)){actionId=previous;requestedSpellId="";}throw error;}
    });
  }
  // The caster at a glance in the cantrips and spells tabs: the concentration in progress, only when there is one (the
  // slots left sit in the spells' level headers).
  // A readied spell's hold says so (lot T6e of docs/STUDIO_AZIONI_DI_TURNO.md): «Raggio rovente (azione preparata)».
  const concentrationNames=()=>Object.entries(presentation?.item?.metadata?.[META_KEY]?.[`${ID}/concentration`] || {})
    .map(([key,entry])=>readiedHoldName(String(entry?.name || entry?.spellId || key).trim(),entry)).filter(Boolean);
  function renderMonster() {
    // Trasformazioni (docs/PIANO_TRASFORMAZIONI.md, lotto W3): a creature in a form attacks as the form, with its Multiattack
    // (or none); its own stays aside until the form ends.
    const shape=transformationFormOf(presentation?.item?.metadata?.[META_KEY]);
    const multiattack=(shape?shape.multiattack:animalStats(presentation?.item?.metadata?.[META_KEY])?"":sanitizeMonsterProfile(attackerCard()[MONSTER_PROFILE_FIELD])?.multiattack) || "";
    if(multiattackLine) {
      multiattackLine.hidden=!multiattack || currentEntry()?.tab!=="attacks";
      multiattackLine.textContent=multiattack?`Multiattacco: ${multiattack}`:"";
    }
    const note=launching()?"":resolved()?.note || "";
    if(monsterNote){monsterNote.hidden=!note;monsterNote.textContent=naturalAttack(resolved()?.id) || isBlade(resolved()?.id)?note:note?`Da risolvere al tavolo: ${note}`:"";}
    // Testo dello statblock: the attack as the monster's stat block writes it (the one kept in this browser, as the
    // Capacità tab reads it). Only its text changes: opened once, it stays open from an attack to the next.
    if(statblockTextBox) {
      const entry=currentEntry();
      const text=!launching() && entry?.tab==="attacks"?pcAttackMonsterActionText(monsterView,entry.label):"";
      statblockTextBox.hidden=!text;
      if(statblockTextBody.textContent!==text) statblockTextBody.textContent=text;
    }
  }
  function renderCaster() {
    if(!casterLine) return;
    const tab=currentEntry()?.tab;
    const names=tab==="spells"?concentrationNames():[];
    casterLine.hidden=!names.length;
    if(casterLine.hidden) return;
    const pill=node("span","","conc-pill");
    const hex=node("span","","conc-hex");hex.setAttribute?.("aria-hidden","true");
    pill.append(hex,node("span","Concentrazione: ","sr-only"),node("span",names.join(", ")));
    pill.title=`Concentrazione attiva: ${names.join(", ")}`;
    casterLine.replaceChildren(pill);
  }
  // A feature of the Capacità tab: the form the character sheet shows for it (pcAttackFeatureFormCore.js), run by the
  // console itself; its activation, target, uses left and whether it is active (presentation.featureState).
  const capitalized=text=>text?text.charAt(0).toUpperCase()+text.slice(1):"";
  // The values the GM entered, by feature: they survive a re-render (a live update, another entry and back).
  const draftsByActor=new Map();
  let featureValues=new Map(),initiativeRevision="";
  let damageCheck=null;
  function refreshDamageReview(entry,meta){
    if(getClassFeatureDefinition(entry.featureId)?.hpTrait?.kind!=="reduce") return;
    const key=JSON.stringify([sourceId,entry.key,meta.hp,meta.hpMax,meta.tempHp,currentTurnKey()]);
    if(damageCheck?.key===key) return;
    const actor=sourceId,featureId=entry.featureId;
    const check={key,entryKey:entry.key};
    const previous=damageCheck?.preview;
    damageCheck=check;
    if(!previous) featureValues.delete(featureId);
    const operation=lifecycle.capture();
    void (async()=>{
      try{
        const runtime=overrides.featureRuntime || await import("./classFeatureRuntime.js");
        check.preview=await runtime.previewSpeciesHpTrait({sourceId:actor,featureId});
      }catch{
        check.preview={error:"Cronologia non disponibile. Riapri la capacità."};
      }
      if(check===damageCheck && lifecycle.isCurrent(operation) && actor===sourceId &&
         currentEntry()?.key===entry.key && !invalidated){
        if(previous?.revision!==check.preview?.revision) featureValues.delete(featureId);
        renderLaunch();
      }
    })();
  }
  const transientDrafts=new WeakMap();
  let inspection=null, choiceReport=null, visibilityOverride="";
  const featureForm=entry=>pcAttackFeatureForm(getClassFeatureDefinition(entry.featureId),presentation?.featureState || {},
    {sourceId,inspection:featureValues.get(entry.featureId)?.effectPreview || inspection,values:featureValues.get(entry.featureId) || {},turnState:presentation?.turnState,
      damagePreview:damageCheck?.entryKey===entry.key?damageCheck.preview:null,
      item:presentation?.item,creatures:presentation?.targets,companionItems:presentation?.companionItems,twistSubjects:presentation?.twistSubjects,meta:presentation?.item?.metadata?.[META_KEY],selectedItems,
      grantSpell:featureValues.get(entry.featureId)?.grantSpell,card:presentation?.item?.metadata?.[META_KEY]?.initiativeCard,
      resources:presentation?.item?.metadata?.[META_KEY]?.classFeatureState?.resources,
      canCamouflage:canCamouflage(presentation?.item),characterBuild:presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.characterBuild || [],
      abilityModifiers:presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.abilityModifiers,
      quickActions:presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.quickActions || [],
      spellSlots:spellSlotStatus(presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.characterBuild,presentation?.item?.metadata?.[META_KEY]?.classFeatureState?.resources),
      reaction:{inCombat:Array.isArray(presentation?.turnState?.order) && presentation.turnState.order.some(Boolean),
        used:hasReactionUsed(presentation?.item?.metadata?.[META_KEY]?.conditions)}});
  // Purifying Touch: the creature the GM selected on the map (else the actor) and its active spells.
  function purifyTarget() {
    const item=selection.target || presentation?.item || null;
    const spells=(Array.isArray(item?.metadata?.[META_KEY]?.[`${ID}/spells`])?item.metadata[META_KEY][`${ID}/spells`]:[])
      .filter(spell=>spell?.castContext?.staticZoneOwner!==true && (spell?.instanceId || spell?.name));
    return {item,spells};
  }
  // A feature used with a reaction, in combat, by an actor that has already used its reaction this round: the runtime
  // spends nothing more, and the console asks first, as for a reaction spell (spellReactionCore.js).
  const reactionAlreadyUsed=definition=>isReactionClassFeature(definition)
    && (Array.isArray(presentation?.turnState?.order)?presentation.turnState.order.filter(Boolean).length>0:false)
    && hasReactionUsed(presentation?.item?.metadata?.[META_KEY]?.conditions);
  // A feature acting on the map selection (Lay on Hands, Unsettling Words…): who it reaches if Usa is clicked now, as
  // runFeature reads it (the selection, the actor left out unless the feature takes it), and the runtime's fallback on
  // the actor when nothing is selected. Purifying Touch names its target in its own field. Only shown, never sent.
  function featureTargetInfo(entry,form,definition) {
    if(entry.featureId===HANDS || !form.selectionTargets || form.call==="purifyClassFeatureSpell") return null;
    const fresh=item=>item.id===presentation?.item?.id?presentation.item:targetById(item.id) || item;
    const picked=selectedItems.filter(item=>form.includeSource || item.id!==sourceId).map(fresh);
    if(picked.length) {
      const single=picked.length===1?picked[0]:null;
      const singleMeta=single?.metadata?.[META_KEY] || {};
      const hpState=single?hpRatioState(singleMeta.hp,singleMeta.hpMax,singleMeta.tempHp):null;
      return {text:picked.map(item=>item.id===presentation?.item?.id?`${item.name || item.id} (sé)`:bossTargetLabel(item)).join(", "),warning:false,hpState};
    }
    const targeting=classFeatureTargeting(definition,presentation?.item?.metadata?.[META_KEY]?.initiativeCard?.characterBuild || []);
    return (form.kind==="choice"?!form.selfFallback:targeting.excludeSource)?{text:"seleziona sulla mappa",warning:true,hpState:null}
      :{text:`nessuna selezione: su ${presentation?.item?.name || "l'attore"}`,warning:false,hpState:null};
  }
  function featureCard(entry) {
    const form=featureForm(entry);
    const state=presentation?.featureState || {};
    const resources=(state.resources?.[entry.featureId] || []).map(row=>row.unlimited?`${row.name}: illimitati`
      :Number.isFinite(row.current) && Number.isFinite(row.maximum)?`${row.name} ${row.current}/${row.maximum}`:row.name);
    const active=state.active?.[entry.featureId] || [];
    const definition=getClassFeatureDefinition(entry.featureId);
    const targeting=definition?.targeting?.mode;
    const target=entry.featureId===PORTENT ? "" : form.targetLabel || (form.kind==="feature-spell"?(form.self?"Su di sé":""):
      form.weapon?"Sull’arma":
      form.auraMeters?`Aura ${form.auraMeters} m`:targeting==="aura"?"Aura":targeting==="single-target"?"Su un bersaglio":entry.mode==="activate"?"Su di sé":"");
    const remaining=active[0]?.remainingRounds;
    const firstPool=(state.resources?.[entry.featureId] || [])[0];
    const spent=!form.capstoneSlot && ["activate","toggle"].includes(form.kind) && !active.length && firstPool && !firstPool.unlimited && firstPool.current===0;
    // Lot T4a: an action of the Azioni tab granted by the feature, on the creature's own turn only, as Registra there.
    // Lot T4b: a movement without opportunity attacks, in combat; on the creature's own turn for an action or a bonus action.
    const disabledReason=form.disabledReason
      || (entry.featureId===PORTENT && portentSpent(presentation?.item?.metadata?.[META_KEY]?.classFeatureState,
        currentInitiativeTurnKey(presentation?.turnState)) && "Portento già usato in questo turno.")
      || (form.weapon && weaponTurnBlocker(presentation.item,presentation.turnState,entry.featureId))
      || (form.allowOutside ? "" : form.kind==="turn-action" || (form.kind==="no-opportunity" && form.ownTurn)
        ?pcTurnActionTurnBlocker({sourceItem:presentation?.item,turnState:presentation?.turnState})
        :form.kind==="no-opportunity" && !(presentation?.turnState?.order || []).filter(Boolean).length?"Solo in combattimento, con un ordine di iniziativa.":"");
    return {
      form,
      // Its cost is on its row: the card says it only when there is no row.
      tags:[...(entry.activation && !form.noReaction && !pickerNamesEntry?[[capitalized(entry.activation),""]]:[]),...(target?[[target,""]]:[]),
        ...(active.length?[[Number.isFinite(remaining)?`Attiva · ${remaining} r`:"Attiva",""]]:[]),...(entry.species?[["Specie",""]]:[])],
      detailText:form.kind==="feature-spell"?"":resources.join(" · "),
      notes:[...(form.note?[[form.note,""]]:[]),
        ...(choiceReport?.key===entry.key && (!choiceReport.instanceId || choiceReport.instanceId===form.activeId)
          ?[[choiceReport.text,""]]:[]),
        ...(form.kinds?.includes("spot") || entry.featureId==="ladro-indagatore-occhio-di-lince"
          ? [steadyEyeNote(presentation?.item,currentInitiativeTurnKey(presentation?.turnState))].filter(Boolean).map(note=>[note,""]) : []),
        ...(form.kinds?.includes("hide")?[sneakNote(presentation?.item,currentInitiativeTurnKey(presentation?.turnState))].filter(Boolean).map(note=>[note,""]):[]),
        ...(disabledReason?[[disabledReason,"warning"]]:[]),
        ...(spent && !disabledReason?[["Nessun uso rimasto.","warning"]]:[]),
        ...(!["reference","reaction"].includes(form.kind) && !form.disabledReason && !form.finishesTurn && !form.noReaction && reactionAlreadyUsed(definition)?[["Reazione già usata in questo round.","warning"]]:[])],
      blocked:!!disabledReason || spent,
      // Why Usa is off, beside it in the fixed row.
      blockReason:disabledReason || (spent?"Nessun uso rimasto.":""),
      target:featureTargetInfo(entry,form,definition),
    };
  }
  // The form's fields, in the card: a select, a number, the target's spell (Purifying Touch).
  // The catalog's spells, suggested in a spell field (Spell Thief), as the sheet's list: built once, on first use.
  let spellOptionsList=null;
  function spellOptions() {
    if(spellOptionsList || !documentRef.body) return spellOptionsList;
    spellOptionsList=node("datalist");spellOptionsList.id="pc-attack-spell-options";
    spellOptionsList.append(...getSpellCatalog().map(spell=>{const option=node("option");option.value=spell.catalogLabel || spell.displayName || spell.name || spell.id;return option;}));
    documentRef.body.append(spellOptionsList);
    return spellOptionsList;
  }
  function featureFields(entry,form,blocked=false) {
    const values=featureValues.get(entry.featureId) || {};
    featureValues.set(entry.featureId,values);
    if(form.kind==="choice") transientDrafts.set(values,{target:form.resetOnTarget || [],turn:form.resetOnTurn || []});
    const rows=[];
    // A field shown only for one value of another (a confirmation for a slot spent, for a stolen spell).
    const syncShown=()=>{for(const row of rows) if(row.__showWhen) row.hidden=values[row.__showWhen.field]!==row.__showWhen.value;};
    const fields=(form.fields || []).map(field=>{
      // Trasformazioni, lotto W2a: the form of Wild Shape, a block of its own (pcAttackTransformationField.js).
      if(field.type==="refresh") {
        const refresh=node("button",field.label,"mini-button");
        refresh.type="button";refresh.disabled=busy || launchBusy || invalidated;
        refresh.addEventListener("click",()=>{
          featureValues.set(entry.featureId,{follow:values.follow});
          void runFeature(entry);
        });
        return refresh;
      }
      if(field.type==="transformation-form") {
        const block=transformationFormField({documentRef,field,values,card:presentation?.item?.metadata?.[META_KEY]?.initiativeCard || {},
          item:presentation?.item || null,disabled:busy || launchBusy || invalidated || blocked,
          rerender:()=>{launchSignature="";renderLaunch();},setStatus,creatures:presentation?.targets || []});
        rows.push(block);
        return block;
      }
      const directFollow=field.id==="follow" && field.type!=="checkbox" && field.type!=="number" && field.type!=="spell-text" && field.type!=="target-spell"
        && (field.options || []).filter(o=>o.value).length>=1 && (field.options || []).filter(o=>o.value).length<=3;
      const row=node(directFollow?"div":"label","",field.type==="checkbox"?"feature-field feature-check":directFollow?"feature-field follow-direct":"feature-field");
      if(field.type!=="checkbox" && !directFollow) row.append(node("span",field.label,"feature-field-label"));
      let control;
      if(field.type==="checkbox") {
        control=node("input");control.type="checkbox";
        if(values[field.id]===undefined) values[field.id]=field.checked===true;
        control.checked=values[field.id]===true;
        control.addEventListener("change",()=>{values[field.id]=control.checked;if(form.kind==="choice") renderLaunch();});
        row.append(control,node("span",field.label,"feature-field-label"));
      } else if(field.type==="spell-text") {
        control=node("input","","field");control.type="text";control.autocomplete="off";control.spellcheck=false;
        control.placeholder="Nome dal catalogo";
        if(spellOptions()) control.setAttribute("list",spellOptionsList.id);
        if(values[field.id]===undefined) values[field.id]="";
        control.value=values[field.id];
        control.addEventListener("input",()=>{values[field.id]=control.value;});
      } else if(field.type==="number") {
        control=node("input","","amount");control.type="number";control.step="1";
        if(Number.isFinite(field.min)) control.min=String(field.min);
        if(Number.isFinite(field.max)) control.max=String(field.max);
        if(values[field.id]===undefined) values[field.id]=field.value ?? "";
        control.value=values[field.id];
        control.addEventListener("input",()=>{values[field.id]=control.value.trim();if(field.required || field.live) renderLaunch();});
      } else if(field.type==="target-spell") {
        const {item,spells}=purifyTarget();
        control=node("select","","inline-select");
        control.replaceChildren(...(spells.length?spells.map(spell=>{const option=node("option",spell.name || spell.instanceId);option.value=spell.instanceId || spell.name;return option;})
          :[node("option",`${item?.name || "Il bersaglio"}: nessun incantesimo attivo`)]));
        control.disabled=!spells.length;
        const chosen=spells.find(spell=>(spell.instanceId || spell.name)===values.spellKey) || spells[0];
        values.spellKey=chosen?(chosen.instanceId || chosen.name):"";
        control.value=values.spellKey;
        control.addEventListener("change",()=>{values.spellKey=control.value;});
        row.append(node("span",`Bersaglio: ${item?.name || "—"} (selezionalo sulla mappa)`,"feature-field-hint"));
      } else {
        control=node("select","",directFollow?"inline-select visually-hidden-select":"inline-select");
        if(directFollow) control.setAttribute("aria-label",field.label || "Effetto in corso");
        control.replaceChildren(...(field.options || []).map(option=>{const element=node("option",option.label);element.value=option.value;return element;}));
        if(!(field.options || []).some(option=>option.value===values[field.id])) values[field.id]=field.options?.[0]?.value ?? "";
        control.value=values[field.id];
        const applyChoice=nextValue=>{
          if(values[field.id]===nextValue) return;
          values[field.id]=nextValue;
          for(const reset of field.reset || []) {delete values[reset];launchSignature="";}
          if(field.id==="grantSpell"){launchSignature="";renderLaunch();}
          else if(field.required || field.live) renderLaunch();
          else syncShown();
        };
        control.addEventListener("change",()=>applyChoice(control.value));
        if(directFollow) {
          const group=node("div","","segmented mini follow-actions");
          group.setAttribute("role","group");group.setAttribute("aria-label",field.label || "Effetto in corso");
          for(const option of (field.options || []).filter(o=>o.value)) {
            const btn=node("button",option.label);btn.type="button";
            btn.setAttribute("aria-pressed",String(values[field.id]===option.value));
            btn.disabled=busy || launchBusy || invalidated;
            btn.addEventListener("click",()=>{control.value=option.value;applyChoice(option.value);});
            group.append(btn);
          }
          row.append(group);
        }
      }
      control.disabled=control.disabled || busy || launchBusy || invalidated || (blocked && field.id!=="grantSpell" && form.kind!=="choice");
      // The number already there (Lay on Hands' 1) is replaced by typing.
      if(field.type==="number") {
        control.addEventListener("focus",()=>{control.select?.();});
        row.append(wrapAmountStepper(control,documentRef));
      } else if(field.type!=="checkbox") row.append(control);
      if(field.showWhen) row.__showWhen=field.showWhen;
      rows.push(row);
      return row;
    });
    syncShown();
    return fields;
  }
  // The character sheet, for the features whose controls only it hosts.
  async function openBeast(entry,form) {
    if (busy || launchBusy || invalidated) return;
    const actor=sourceId,operation=lifecycle.capture();
    try {
      const items=await api.scene.items.getItems([actor,form.beastId]);
      const owner=items.find(i=>i.id===actor),pet=items.find(i=>i.id===form.beastId);
      const meta=owner?.metadata?.[META_KEY];
      const bond=activeClassFeatureInstances(meta?.classFeatureState,presentation?.turnState?.round)
        .find(i=>i.instanceId===form.activeId && i.featureId===entry.featureId);
      if (await api.player.getRole()!=="GM" || !lifecycle.isCurrent(operation) || invalidated ||
          actor!==sourceId || entry.key!==currentEntry()?.key || launchBusy || busy) return;
      if (!bond || !companionLinkValid(owner,pet,bond) || !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===entry.featureId))
        throw new Error("Legame cambiato.");
      await openCompanionConsole(pet.id);
    } catch (error) {if (actor===sourceId) setStatus(error.message,"error");}
  }
  async function openCharacterSheet(featureId) {
    if(launchBusy || busy || invalidated) return;
    const actor=sourceId, operation=lifecycle.capture(), key=currentEntry()?.key;
    const current=()=>lifecycle.isCurrent(operation) && actor===sourceId && currentEntry()?.key===key && !invalidated;
    launchBusy=true;
    try {
      let id=sheetId;
      if(featureId) {
        const [item]=await api.scene.items.getItems([actor]);
        const card=item?.metadata?.[META_KEY]?.initiativeCard;
        if(!card || !getEnabledClassFeatures(card).some(f=>f.id===featureId)) throw new Error("Capacità non più disponibile.");
        if(await api.player.getRole()!=="GM") throw new Error("Solo il GM può aprire la scheda.");
        if(!current()) return;
        id=await featureSheetDestination(api,actor,featureId,current);
      }
      if(!id || !current()) return;
      const featureQuery=featureId?"&feature="+encodeURIComponent(featureId):"";
      const url="/initiative-card-modal.html?source="+encodeURIComponent(actor)+featureQuery+(id===sheetId?"":"&parallel=1");
      await openTrackedPopover({id,url,
        width:440,height:560,anchorReference:"POSITION",anchorPosition:{left:80+PC_ATTACK_WIDTH+12,top:60},
        anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"},disableClickAway:true,
        marginThreshold:12,hidePaper:true});
    } catch(error) {
      if(current()) setStatus(String(error?.message || error),"error");
    } finally {
      launchBusy=false;
      if(!invalidated && lifecycle.isCurrent(operation)){launchSignature="";renderLaunch();}
    }
  }
  // Wild Magic Surge's d100 engine, beside the console.
  function openWildMagicSurge() {
    void openTrackedPopover({id:`${ID}/wild-magic-surge`,url:`/wild-magic-surge.html?source=${encodeURIComponent(sourceId)}`,
      width:420,height:WILD_MAGIC_SURGE_POPOVER_HEIGHT,anchorReference:"POSITION",anchorPosition:{left:80+PC_ATTACK_WIDTH+12,top:60},
      anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"},disableClickAway:true,
      marginThreshold:12,hidePaper:true}).catch(error=>setStatus(String(error?.message || error),"error"));
  }
  // Usa / Attiva / Disattiva / Termina: the runtime call the sheet makes, with the targets selected on the map.
  // Bind the confirmation to the actor, turn and targets shown when the GM pressed the button.
  async function chooseFeatureCell(actor,cell,current) {
    if(drawing || !current()) return null;
    const requestId=createSpellAreaPlacementRequestId();
    drawing=requestId;renderMinimized();
    setStatus(cell.prompt || "Scegli una casella libera e visibile entro "+cell.meters+" m. Esc annulla.");
    const height=await foldConsole(true);
    try {
      if(!current() || drawing!==requestId) return null;
      const picked=await placeArea({ruleId:cell.ruleId,casterId:actor,requestId,
        context:cell.area?{phase:"pc-attack"}:{phase:"pc-attack",pointSelection:true,autoConfirmPoint:true,directPointSelection:true}});
      if(!current() || drawing!==requestId) return null;
      const point=picked?.status==="confirmed"?(cell.area?picked.preview:spellTeleportDestinationPosition(picked.preview)):null;
      if(!point) setStatus(picked?.error || "Scelta annullata.","warn");
      return point;
    } finally {
      if(drawing===requestId) {drawing="";renderMinimized();await foldConsole(false,height);}
    }
  }

  async function runChoice(entry,definition,form) {
    const actor=sourceId, operation=lifecycle.capture(), turn=currentInitiativeTurnKey(presentation.turnState);
    const current=()=>lifecycle.isCurrent(operation) && actor===sourceId && currentEntry()?.key===entry.key && !invalidated;
    const values={...featureValues.get(entry.featureId)};
    const filter=ids=>[...new Set((ids || []).filter(id=>form.includeSource || id!==actor))].sort();
    const shown=filter(selectedItems.map(item=>item.id));
    const readTargets=async()=>{
      if(!form.selectionTargets) return [];
      const ids=filter(await api.player.getSelection());
      if(JSON.stringify(ids)!==JSON.stringify(shown)) throw new Error("Selezione cambiata. Controlla i bersagli.");
      return ids;
    };
    launchBusy=true;launchSignature="";renderLaunch();
    try {
      const runtime=overrides.featureRuntime || await import("./classFeatureRuntime.js");
      const [item]=await api.scene.items.getItems([actor]);
      const card=item?.metadata?.[META_KEY]?.initiativeCard;
      if(!card || !getEnabledClassFeatures(card).some(f=>f.id===entry.featureId)) throw new Error("Capacità non più disponibile.");
      const targetIds=await readTargets();
      if(!current()) return;
      const request=pcAttackFeatureRequest(definition,form,values,{sourceId:actor,targetIds});
      if(request.error) throw new Error(request.error);
      const scan=["feralReport","primevalReport","divineSenseReport","magicSchoolsNearby"].includes(request.fn);
      if(form.activeId || request.fn==="recallCompanion" || scan || request.portalIds || request.preview || request.fn==="resolveEtherealReturn") {
        if(await api.player.getRole()!=="GM") throw new Error("Comando riservato al GM.");
        const live=(await api.scene.getMetadata())[STATE_KEY] || {};
        if(!current()) return;
        if(currentInitiativeTurnKey(live)!==turn) throw new Error("Turno cambiato. Ricontrolla la capacità.");
        if(form.activeId && !activeClassFeatureInstances(item.metadata[META_KEY].classFeatureState,live.round)
          .some(i=>i.featureId===(form.activeFeatureId || entry.featureId) && i.instanceId===form.activeId && i.sourceId===actor))
          throw new Error("Effetto terminato o sostituito.");
        if(request.preview) {
          const preview=await runtime[request.fn](...request.args);
          if(await api.player.getRole()!=="GM" || !current() || turn!==currentInitiativeTurnKey(presentation.turnState)) return;
          featureValues.set(entry.featureId,{follow:values.follow,effectPreview:{...preview,id:preview.id || form.activeId}});return;
        }
      }
      if(request.params?.cavalcade) request.params.sceneEpoch=operation.epoch;
      if(request.fn==="changeTrinket") Object.assign(request.args[1],{expectedTurn:turn,sceneEpoch:operation.epoch});
      if(request.fn==="resolvePactIntervention") Object.assign(request.params,{expectedTurn:turn,sceneEpoch:operation.epoch});
      if(request.cell) {
        const position=await chooseFeatureCell(actor,request.cell,current);
        if(!position || !current()) return;
        const [latest]=await api.scene.items.getItems([actor]);
        await readTargets();
        if(!current()) return;
        if(!latest || JSON.stringify(latest.metadata?.[META_KEY]?.initiativeCard)!==JSON.stringify(card)
          || JSON.stringify(latest.position)!==JSON.stringify(item.position))
          throw new Error("Personaggio cambiato. Scegli di nuovo la destinazione.");
        if (request.prepare) {
          const targets=await api.scene.items.getItems([actor,...position.targetIds]);
          if (!current() || turn!==currentInitiativeTurnKey(presentation.turnState)) return;
          featureValues.set(entry.featureId,request.prepare(position,targets));
          setStatus("");
          return;
        }
        Object.assign(request.params,{position,sceneEpoch:operation.epoch,expectedTurn:turn});
      }
      if(request.whispers) {
        const state=item.metadata[META_KEY].classFeatureState;
        const link=activeClassFeatureInstances(state,presentation.turnState?.round).find(i=>
          i.instanceId===request.whispers && i.sourceId===actor && i.featureId===entry.featureId);
        if(!link) throw new Error("Collegamento terminato.");
        const [items,grid]=await Promise.all([api.scene.items.getItems([actor,...link.targetIds]),readReactionGrid(api)]);
        if(!current()) return;
        const text=whisperPartners(link,items,reactionDistanceFunction(grid)).join(" · ");
        choiceReport={key:entry.key,text};setStatus(text,"ok");return;
      }
      if(request.params?.visibleTarget && hasCapability("spatialQueries")) {
        const id=targetIds[0];
        if(spatial.canSee(actor,id)?.sees==="no" && visibilityOverride!==id) {
          visibilityOverride=id;
          throw new Error("La mappa non indica visibilità. Conferma di nuovo solo se il Ranger vede la creatura.");
        }
        visibilityOverride="";
      }
      if(request.needsVines && request.params.vineSave==="passed" && definition.quickActionEligible!==false)
        throw new Error("Questa versione del Paladino non gestisce ancora il TS superato.");
      if(request.fn==="inspectAbjuration" || request.inspection) {
        if(!runtime.inspectAbjuration) throw new Error("Verifica non disponibile in questa versione del Paladino.");
        const check=await runtime.inspectAbjuration(item,card,targetIds);
        await readTargets();
        if(!current()) return;
        if(!request.inspection || check.id!==request.inspection.id || check.immune!==request.inspection.immune) {
          inspection=check;featureValues.delete(entry.featureId);
          setStatus(check.label);return;
        }
      }
      if(turn!==currentInitiativeTurnKey(presentation.turnState)) throw new Error("Turno cambiato. Ricontrolla la capacità.");
      if(request.params?.expectedHitDice!==undefined) {
        await readTargets();
        if(!current()) return;
        request.params.sceneEpoch=operation.epoch;
      }
      if(request.fn==="primevalReport") request.args.push(form.activeId);
      const result=request.portalIds
        ?await detectPortal(actor,api,async params=>{
          if(!current() || turn!==currentInitiativeTurnKey(presentation.turnState)) throw new Error("Turno o personaggio cambiato.");
          return runtime.activateClassFeature(params);
        },request.portalIds)
        :await (request.args?runtime[request.fn](...request.args):runtime[request.fn](request.params));
      if(!current()) return;
      if(scan || request.portalIds) {
        const [latest]=await api.scene.items.getItems([actor]);
        const live=(await api.scene.getMetadata())[STATE_KEY] || {};
        const gm=await api.player.getRole()==="GM";
        if(!current() || !gm || currentInitiativeTurnKey(live)!==turn) return;
        const meta=latest?.metadata?.[META_KEY];
        if(!meta?.initiativeCard || !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===entry.featureId)
          || (form.activeId && !activeClassFeatureInstances(meta.classFeatureState,live.round)
            .some(i=>i.instanceId===form.activeId && i.featureId===entry.featureId))) return;
      }
      if(form.selectionTargets && JSON.stringify(filter(selectedItems.map(i=>i.id)))!==JSON.stringify(shown)) return;
      inspection=null;
      if(!scan) featureValues.delete(entry.featureId);
      const report=featureReport(request.fn,result,entry.featureId);
      choiceReport=report?{key:entry.key,text:report,targeted:form.selectionTargets,instanceId:scan?form.activeId:null}:null;
      setStatus(scan && request.fn!=="primevalReport"?"Ricerca completata.":report || request.done || definition.name+" · confermato.","ok");
      rememberEntry(entry.key);
    } catch(error) {
      if(current() && form.returnPending) featureValues.delete(entry.featureId);
      if(current() && !error?.cancelled) setStatus(String(error?.message || error),"error");
    } finally {
      if(definition.hpTrait?.kind==="reduce" && current() && damageCheck) damageCheck.key="";
      launchBusy=false;launchSignature="";if(!invalidated) renderLaunch();
    }
  }

  async function runFeature(entry) {
    if(launchBusy || busy || invalidated || entry?.mode!=="activate") return;
    const definition=getClassFeatureDefinition(entry.featureId);
    const card=featureCard(entry),form=card.form;
    if(form.kind==="sheet"){
      setStatus(form.configureFeatureId?form.note:`${entry.label}: usala dalla scheda personaggio.`);
      return openCharacterSheet(form.configureFeatureId);
    }
    if(form.kind==="wild-magic"){openWildMagicSurge();setStatus(`${entry.label}: scrivi il d100 nel popup.`);return;}
    if(card.blocked) return;
    if(form.kind==="choice" || form.totem || form.cube) return runChoice(entry,definition,form);
    const values={...(featureValues.get(entry.featureId) || {})};
    let targetIds;
    if(form.call==="purifyClassFeatureSpell") {
      const {item,spells}=purifyTarget();
      const spell=spells.find(entry2=>(entry2.instanceId || entry2.name)===values.spellKey) || spells[0];
      values.spell=spell?{instanceId:spell.instanceId || "",name:spell.name || ""}:null;
      targetIds=item?.id?[item.id]:undefined;
    } else if(form.selectionTargets) {
      targetIds=await Promise.resolve(api.player?.getSelection?.())
        .then(ids=>(Array.isArray(ids)?ids:[]).filter(id=>form.includeSource || id!==sourceId)).catch(()=>[]);
    }
    const request=pcAttackFeatureRequest(definition,form,values,{sourceId,targetIds});
    if(request.error){setStatus(request.error,"error");return;}
    if(request.featureSpell) return launchSpell({...entry,mode:"launch",featureSpell:request.featureSpell});
    // Lot T4a: a feature that grants an action of the Azioni tab does it with that tab's command.
    if(request.turnAction) return runTurnActionVia(entry,request.turnAction);
    // Lot T4b: a movement without opportunity attacks, the console's command too.
    if(request.noOpportunity) return runTurnActionVia(entry,request.noOpportunity,"executePcNoOpportunity");
    const name=definition?.name || entry.label;
    const usedReaction=request.fn!=="deactivateClassFeature" && reactionAlreadyUsed(definition);
    if(usedReaction && !await confirmSwitch({title:"Reazione già usata",subject:name,action:"Usa comunque"},targetIds,form.selectionTargets)) {
      setStatus(`${name}: annullata, reazione già usata.`,"warn");return;
    }
    if (usedReaction && definition?.id==="stregone-magia-selvaggia-piegare-la-fortuna" && request.fn==="activateClassFeature")
      request.params.mode="confirmed-reaction";
    launchBusy=true;launchSignature="";renderLaunch();
    try {
      const runtime=overrides.featureRuntime || await import("./classFeatureRuntime.js");
      const result=await (request.args?runtime[request.fn](...request.args):runtime[request.fn](request.params));
      if(form.weapon && sourceId===request.params.sourceId) featureValues.delete(entry.featureId);
      // "Capacità" agrees with every verb, whatever the feature's gender (il Tocco, l'Aura).
      const done=result?.eyeReport || (result?.checkResult!=null?name+" · totale "+result.checkResult:request.done?request.done:request.fn==="deactivateClassFeature"?`Capacità ${form.kind==="toggle"?"disattivata":"terminata"}: ${name}.`
        :definition?.trackingMode==="instant" || form.label==="Usa"?`Capacità usata: ${name}.` :`Capacità attivata: ${name}.`);
      setStatus(result?.reaction?.spent && form.kind!=="reaction"?`${done} Reazione segnata.`:done,"ok");
      rememberEntry(entry.key);
    } catch(error) {
      if(!error?.cancelled) setStatus(String(error?.message || error || "Capacità non applicata."),"error");
    } finally {launchBusy=false;launchSignature="";renderLaunch();}
  }
  // The feature's text (the character sheet's), loaded once on the first feature shown; a species trait carries its own.
  function featureDetailsNodes(entry) {
    if(!classFeatureDescriptionsLoaded()) {
      void loadClassFeatureDescriptions().then(()=>{launchSignature="";if(launching())renderLaunch();}).catch(()=>{});
    }
    const feature=getClassFeatureDefinition(entry.featureId);
    const text=classFeatureDescription(feature);
    const missing=classFeatureMissingText(feature);
    return [text?rulesTextBlock(text,{document:documentRef,className:"spell-rules",paragraphClass:"spell-text"}):node("p",missing?privateTextMissingNote(missing):classFeatureDescriptionsLoaded()?"Testo non disponibile.":"Caricamento del testo…","launch-details")];
  }
  // The spell's details under an accordion ("Dettagli"): in the Magia card the quick meta strip already shows casting
  // time, range, duration and short components, so only material components + rules text appear inside Dettagli.
  function spellDetailsNodes(spellId,{omitMetaLine=false}={}) {
    if(spellId && !spellbookSpellReferenceLoaded()) {
      // The Italian reference loads once, on the first spell shown.
      void loadSpellbookSpellReference().then(()=>{launchSignature="";if(launching())renderLaunch();else renderSpellDetails();}).catch(()=>{});
    }
    const details=spellId?spellbookSpellDetails(spellId):null;
    const nodes=[];
    if(omitMetaLine) {
      const {material}=parseSpellComponents(details?.components);
      if(material) {
        const box=node("p","","spell-materials");
        box.append(node("strong","Materiali: "),`${material.replace(/\.$/u,"")}.`);
        nodes.push(box);
      }
    } else {
      const line=details?[details.castingTime,details.range,details.components,details.duration].filter(Boolean).join(" · "):"";
      if(line) nodes.push(node("p",line,"launch-details"));
    }
    if(details?.description) nodes.push(rulesTextBlock(details.description,{document:documentRef,className:"spell-rules",paragraphClass:"spell-text"}));
    if(details?.missingText) nodes.push(node("p",privateTextMissingNote(details.missingText),"launch-details"));
    // The reference's text may already open with the same words (reference-modal.js strips them too).
    if(details?.higherLevels) nodes.push(node("p",`Ai livelli superiori. ${details.higherLevels.replace(/^Ai livelli superiori\.\s*/i,"")}`,"spell-text"));
    if(spellId && !details) nodes.push(node("p",spellbookSpellReferenceLoaded()?"Testo non disponibile.":"Caricamento del testo…","launch-details"));
    return nodes;
  }
  function detailsAccordion(children,{expandOnOpen=false,keepExpanded=false}={}) {
    const box=node("details","","spell-details");box.open=detailsOpen;
    box.addEventListener("toggle",()=>{
      // Ignore Chromium's async initial toggle on a newly created open <details> or detached elements.
      if(box.isConnected===false) return;
      if(!!box.open===!!detailsOpen) return;
      detailsOpen=!!box.open;
      if(expandOnOpen) {
        if(box.open) detailExpanded=true;
        else if(!keepExpanded) detailExpanded=false;
        if(form) form.dataset.detailExpanded=String(!!detailExpanded);
        launchSignature="";renderLaunch();
      }
    });
    box.append(node("summary","Dettagli"),...children);
    return box;
  }
  // The attack form's own accordion: the cantrip or spell the attack records.
  function renderSpellDetails() {
    if(!spellDetailsBox || !spellDetailsBody) return;
    const spellId=!launching() && draft?.spellId && (getPcAttackCantrip(draft.spellId) || getPcAttackSpell(draft.spellId))?draft.spellId:"";
    spellDetailsBox.hidden=!spellId;
    if(!spellId){spellDetailsSignature="";return;}
    const nodes=spellDetailsNodes(spellId);
    const signature=JSON.stringify([spellId,nodes.length,spellbookSpellReferenceLoaded()]);
    if(signature===spellDetailsSignature) return;
    spellDetailsSignature=signature;
    spellDetailsBox.open=detailsOpen;
    spellDetailsBody.replaceChildren(...nodes);
  }
  // A segmented choice (the contest's outcome, the Shove's effect): its pressed state, off while saving.
  function choiceButton(label,pressed,onClick,data={}) {
    const button=node("button",label);button.type="button";
    for(const [key,value] of Object.entries(data)) button.dataset[key]=value;
    button.setAttribute("aria-pressed",String(pressed));button.disabled=busy || invalidated;
    button.addEventListener("click",onClick);
    return button;
  }
  // Grapple or Shove: the target (the attack's, else the creature selected on the map), the Shove's effect, the outcome
  // of the contest rolled at the table; Registra in the fixed row. Never the reaction (not an opportunity attack).
  function renderManeuver(entry) {
    if(!maneuverBox) return;
    maneuverBox.hidden=false;
    const kind=entry.maneuver;
    if(maneuverDraft.kind!==kind) maneuverDraft={...maneuverDraft,kind,outcome:"",effect:"",id:newAttackId()};
    if(maneuverDraft.targetId && !targetById(maneuverDraft.targetId)) maneuverDraft.targetId="";
    if(!maneuverDraft.targetId) maneuverDraft.targetId=(draft?.targetId && targetById(draft.targetId)?draft.targetId:"")
      || (selection.status==="single" && targetById(selection.target?.id)?selection.target.id:"");
    renderActorTitle();
    // On the button when the menu names it; the note below says what kind of attack it is.
    $("pc-attack-subtitle").textContent=pickerNamesRange?"":`${pickerNamesEntry?"":`${entry.label} · `}Attacco speciale in mischia`;
    // Rebuilt only when what it shows changes: a live update never eats a click in flight or closes the open select.
    const strength=[presentation.item,targetById(maneuverDraft.targetId)].map(item=>{
      const note=[athleticsNote(item?.metadata?.[META_KEY]?.initiativeCard),elegantCheck(item,presentation.turnState)
        && "Manovra Elegante · vantaggio alla prossima prova di Atletica o Acrobazia"].filter(Boolean).join(" · ");
      return note && (item.name || item.id)+" · "+note;
    }).filter(Boolean).join(". ");
    const signature=JSON.stringify([kind,strength,presentation.targets.map(item=>[item.id,bossTargetLabel(item)]),maneuverDraft.targetId,maneuverDraft.outcome,
      maneuverDraft.effect,selection.status,busy,invalidated]);
    if(signature!==maneuverSignature) {
      maneuverSignature=signature;
      const options=[node("option","—")];options[0].value="";
      for(const item of presentation.targets){const option=node("option",bossTargetLabel(item));option.value=item.id;options.push(option);}
      maneuverTarget.replaceChildren(...options);
      maneuverTarget.value=maneuverDraft.targetId || "";
      maneuverTarget.disabled=busy || invalidated;
      const message=maneuverDraft.targetId || selection.status==="none"?"":pcAttackSelectionHint(selection.status);
      maneuverHint.textContent=message;maneuverHint.hidden=!message;
      maneuverEffects.hidden=kind!=="shove";
      maneuverEffects.replaceChildren(...(kind==="shove"?PC_SHOVE_EFFECTS.map(effect=>choiceButton(PC_SHOVE_EFFECT_LABELS[effect],maneuverDraft.effect===effect,
        ()=>{maneuverDraft.effect=effect;renderManeuver(entry);},{effect})):[]));
      maneuverContest.textContent=[PC_MANEUVER_CONTEST,strength].filter(Boolean).join(". ");
      if(maneuverVs) {
        const targetItem=targetById(maneuverDraft.targetId);
        const actorNote=athleticsNote(presentation.item?.metadata?.[META_KEY]?.initiativeCard);
        const targetNoteText=athleticsNote(targetItem?.metadata?.[META_KEY]?.initiativeCard);
        const vs=maneuverVsSides(presentation.item?.name || presentation.item?.id,targetItem?.name || "Bersaglio",actorNote,targetNoteText);
        const left=node("div","","maneuver-side");
        left.append(node("span",vs.actorName,"maneuver-side-name"),node("span",vs.actorStat,"maneuver-side-stat"));
        const right=node("div","","maneuver-side right");
        right.append(node("span",vs.targetName,"maneuver-side-name"),node("span",vs.targetStat,"maneuver-side-stat"));
        maneuverVs.replaceChildren(left,node("span","VS","maneuver-vs-badge"),right);
        maneuverVs.hidden=false;
      }
      maneuverOutcomes.replaceChildren(...PC_MANEUVER_OUTCOMES.map(outcome=>choiceButton(PC_MANEUVER_OUTCOME_LABELS[outcome],maneuverDraft.outcome===outcome,
        ()=>{maneuverDraft.outcome=outcome;renderManeuver(entry);},{outcome})));
      maneuverNote.textContent=PC_MANEUVER_NOTES[kind] || "";
    }
    renderTargetMenu(maneuverControl,maneuverButton,maneuverMenu,maneuverDraft.targetId,busy || invalidated,id=>{maneuverTarget.value=id;chooseManeuverTarget();});
    const target=targetById(maneuverDraft.targetId);
    const blocker=pcManeuverBlocker({kind,sourceItem:presentation.item,targetItem:target,outcome:maneuverDraft.outcome,effect:maneuverDraft.effect});
    if(applyRow) applyRow.hidden=false;
    apply.hidden=true;
    if(launchButton) {
      launchButton.hidden=false;
      launchButton.textContent=committing?"Registro…":"Registra";
      launchButton.disabled=busy || invalidated || !!blocker;
    }
    total.replaceChildren();total.dataset.kind="";
    const name=target?.name || "il bersaglio";
    total.textContent=blocker || (maneuverDraft.outcome!=="success"?`${entry.label} fallita: nessun effetto.`
      :kind==="grapple"?`${name} sarà Afferrato.`:maneuverDraft.effect==="prone"?`${name} sarà Prono.`:`Sposta ${name} di 1,5 m sulla mappa.`);
    total.title=total.textContent;
  }
  async function registerManeuver(entry) {
    const target=targetById(maneuverDraft.targetId);
    return perform(async operation=>{
      const blocker=pcManeuverBlocker({kind:entry.maneuver,sourceItem:presentation.item,targetItem:target,outcome:maneuverDraft.outcome,effect:maneuverDraft.effect});
      if(blocker) throw new Error(blocker);
      try {
        const result=await runtime.executePcManeuver({sourceId,kind:entry.maneuver,targetId:target.id,outcome:maneuverDraft.outcome,
          ...(entry.maneuver==="shove"?{effect:maneuverDraft.effect}:{}),attackInstanceId:maneuverDraft.id,sceneIdentity:presentation.sceneIdentity});
        if(!lifecycle.isCurrent(operation)) return;
        showUndo(result);
        setStatus([maneuverSummary(result),...(result.manualText?[result.manualText]:[]),...(result.warnings || [])].join("\n"),"ok");
        markPendingReady();
        // Ready for the next attack of the action: same target, a new identity.
        maneuverDraft={...maneuverDraft,outcome:"",effect:"",id:newAttackId()};
        await refresh(operation);
      } catch(error) {
        // A definitive rejection needs a new identity; an uncertain acknowledgement keeps it for the retry.
        if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true) maneuverDraft.id=newAttackId();
        throw error;
      }
    },{commit:true});
  }
  // The grapples of the actor: the creatures it holds (let go, or record their escape) and the ones holding it (its escape).
  function renderGrapple() {
    if(!grappleBox) return;
    const holds=presentation?pcGrappleHolds(presentation.targets,sourceId):[];
    const on=presentation?pcGrapplesOn(presentation.item,presentation.targets):[];
    grappleBox.hidden=!holds.length && !on.length;
    if(grappleBox.hidden){grappleSignature="";return;}
    // Squat Nimbleness (lot F2-1): the advantage on the actor's own escape, in its row and its tooltip.
    const squat=on.length?pcAttackGrappleEscapeAdvantage(attackerCard()):"";
    const strength=[presentation.item,...holds.map(h=>targetById(h.targetId))].map(item=>{
      const note=[athleticsNote(item?.metadata?.[META_KEY]?.initiativeCard),elegantCheck(item,presentation.turnState)
        && "Manovra Elegante · vantaggio alla prossima prova di Atletica o Acrobazia"].filter(Boolean).join(" · ");
      return note && (item.name || item.id)+" · "+note;
    }).filter(Boolean).join(". ");
    const heldBonus=holds.map(h=>preySaveNote(targetById(h.targetId),sourceId));
    const escapeBonus=on.map(g=>preySaveNote(presentation.item,g.grapplerId));
    const signature=JSON.stringify([holds,on,busy,invalidated,squat,strength,heldBonus,escapeBonus]);
    if(signature===grappleSignature) return;
    grappleSignature=signature;
    const actor=actorName();
    // A short name beside the buttons; the whole sentence in its tooltip.
    const row=(text,title,buttons)=>{
      const line=node("div","","grapple-row");line.append(node("span",text,"grapple-name"));
      line.title=title;line.append(...buttons);
      return line;
    };
    const button=(label,title,onClick)=>{const element=node("button",label,"mini-button");element.type="button";element.title=title;
      element.disabled=busy || invalidated;element.addEventListener("click",onClick);return element;};
    const escapeTitle=(who,dc)=>dc?`${who} supera il TS per sfuggire (CD ${dc})`:`${who} vince la prova contrapposta (Atletica o Acrobazia contro Atletica)`;
    grappleBox.replaceChildren(node("span","Presa","caption"),...(strength?[node("span",strength,"caption")]:[]),
      // Grappler (lot F8-2): «Immobilizza», the new grapple check's success, until the creature is pinned.
      ...holds.map((hold,i)=>row(`Tiene ${hold.name}${heldBonus[i]?" · "+heldBonus[i]:""}`,`${hold.name}: Afferrato da ${actor}`,[
        ...(pcGrapplePinOffered(presentation.item,presentation.targets.find(item=>item.id===hold.targetId),hold.instanceId)
          ?[button("Immobilizza",`${actor} immobilizza ${hold.name} (Lottatore). ${PC_GRAPPLE_PIN_NOTE}`,()=>void pinGrapple(hold.targetId,hold.instanceId))]:[]),
        button("Lascia andare",`${actor} lascia andare ${hold.name} (nessuna azione)`,()=>void endGrapple(hold.targetId,hold.instanceId,"release")),
        button("Sfugge",escapeTitle(hold.name),()=>void endGrapple(hold.targetId,hold.instanceId,"escaped")),
        button("Non sfugge",`${hold.name} tenta di sfuggire e resta Afferrato`,()=>void endGrapple(hold.targetId,hold.instanceId,"escape-failed"))])),
      ...on.map((grab,i)=>row(`Afferrato${grab.name?` da ${grab.name}`:""}${grab.escapeDC?` (CD ${grab.escapeDC})`:""}${squat?" · vantaggio":""}${escapeBonus[i]?" · "+escapeBonus[i]:""}`,
        `${actor}: Afferrato${grab.name?` da ${grab.name}`:""}${grab.escapeDC?` (CD ${grab.escapeDC} per sfuggire)`:""}${squat?`, con vantaggio (${squat})`:""}`,[
        button("Sfugge",`${escapeTitle(actor,grab.escapeDC)}${squat?` con vantaggio (${squat})`:""}`,()=>void endGrapple(sourceId,grab.instanceId,"escaped")),
        button("Non sfugge",`${actor} tenta di sfuggire e resta Afferrato`,()=>void endGrapple(sourceId,grab.instanceId,"escape-failed"))])));
  }
  function pinGrapple(grappledId,instanceId) {
    return perform(async operation=>{
      const result=await runtime.pinPcGrapple({sourceId,grappledId,instanceId,attackInstanceId:newAttackId(),sceneIdentity:presentation.sceneIdentity});
      if(!lifecycle.isCurrent(operation)) return;
      showUndo(result);
      setStatus([maneuverSummary(result),...(result.warnings || [])].join("\n"),"ok");
      markPendingReady();
      await refresh(operation);
    });
  }
  function endGrapple(grappledId,instanceId,outcome) {
    return perform(async operation=>{
      const result=await runtime.endPcGrapple({sourceId,grappledId,instanceId,outcome,attackInstanceId:newAttackId(),sceneIdentity:presentation.sceneIdentity});
      if(!lifecycle.isCurrent(operation)) return;
      showUndo(result);
      setStatus([maneuverSummary(result),...(result.warnings || [])].join("\n"),"ok");
      markPendingReady();
      await refresh(operation);
    });
  }
  // The card of an entry the console does not resolve. The warnings stay in view, the details sit in the accordion,
  // and Lancia (a spell) or Usa (a ⚡ quick action) waits in the fixed row at the bottom, always visible.
  const isComplexLaunchForm=(entry,formObj)=>{
    if(!entry || !["spells","features"].includes(entry.tab)) return false;
    const fields=formObj?.fields || [];
    if(fields.some(f=>f.type==="transformation-form")) return true;
    return fields.filter(f=>f.type!=="refresh").length>=2;
  };
  const launchHead=(entry,words=[],{showExpand=false,pill=false,spellBadges=[],rightCost="",closeDetailsOnCollapse=false}={})=>{
    const head=node("div","","launch-head");
    const full=plainLabel(entry.label);
    const sep=entry?.featureId?full.indexOf(": "):-1;
    const hasFamily=sep>0 && sep<full.length-2;
    if(hasFamily) head.append(node("span",full.slice(0,sep).trim(),"launch-overline"));
    head.append(node("strong",hasFamily?full.slice(sep+2).trim():full,"launch-title"));
    if(spellBadges.length) {
      for(const badge of spellBadges) {
        const tag=node("span",badge.text,"launch-tag-pill");
        if(badge.kind) tag.dataset.kind=badge.kind;
        if(badge.title) tag.title=badge.title;
        head.append(tag);
      }
    } else if(words.length) head.append(node("span",words.join(" · "),pill?"launch-status-pill":"launch-words"));
    if(showExpand) {
      const btn=node("button",detailExpanded?"← Elenco":"Espandi","launch-expand-btn");btn.type="button";
      btn.title=detailExpanded?"Torna all'elenco completo":"Espandi la scheda a tutta altezza";
      btn.addEventListener("click",()=>{
        if(detailExpanded && closeDetailsOnCollapse) detailsOpen=false;
        detailExpanded=!detailExpanded;launchSignature="";renderLaunch();
      });
      head.append(btn);
    } else if(rightCost) {
      const right=node("span","","launch-cost-right");
      right.append(costTag(rightCost));
      head.append(right);
    }
    return head;
  };
  // The slot «Lancia» spends, chosen when the character has slots of more than one level for the spell (a Ranger with only
  // 1st-level spells casts them with the 2nd-level slots here): the GM's choice, else the first level with a slot left.
  let launchSlot={key:"",level:null};
  function launchSlotChoices(entry) {
    if(entry?.mode!=="launch" || !entry.level || entry.recharge) return [];
    const meta=presentation?.item?.metadata?.[META_KEY] || {};
    const choices=spellLaunchSlotChoices({card:meta.initiativeCard,spellId:entry.spellId,characterBuild:meta.initiativeCard?.characterBuild,resources:effectiveSlotResources(meta),spellLevel:entry.level});
    return choices.length>1?choices:[];
  }
  function launchSlotLevel(entry) {
    const choices=launchSlotChoices(entry),key=`${sourceId}:${entry?.key || ""}`;
    const chosen=launchSlot.key===key?choices.find(choice=>choice.level===launchSlot.level):null;
    return (chosen || choices.find(choice=>choice.benefit || choice.current>0) || choices[0])?.level ?? null;
  }
  function launchSlotRow(entry) {
    const choices=launchSlotChoices(entry);
    const currentLevel=String(launchSlotLevel(entry));
    const currentChoice=choices.find(c=>String(c.level)===currentLevel);
    const row=node("div","","form-row slot-select-row");
    const select=node("select","","target-select");
    select.setAttribute("aria-label","Slot del lancio");
    select.replaceChildren(...choices.map(choice=>{const option=node("option",choice.label);option.value=String(choice.level);return option;}));
    select.value=currentLevel;select.disabled=busy || launchBusy || invalidated;
    if(currentChoice && !currentChoice.benefit && currentChoice.current===0) select.dataset.empty="true";
    select.addEventListener("change",()=>{
      launchSlot={key:`${sourceId}:${entry.key}`,level:Number(select.value)};
      launchSignature="";renderLaunch();
    });
    row.append(node("span","Slot","form-label"),select);
    return row;
  }
  function renderLaunch() {
    if(!launchBox) return;
    if(turnPill) turnPill.hidden=true;
    hoverTip.hide();
    // The fixed row is shared with the attacks: their defenses do not follow here.
    defensesBox.replaceChildren();
    if(attackView) attackView.hidden=true;
    // Help's and Hide's controls: only theirs (renderTurnAction shows them).
    if(turnActionBox) turnActionBox.hidden=true;
    // Grapple and Shove have a card of their own.
    if(currentEntry()?.mode==="maneuver"){launchBox.hidden=true;launchSignature="";renderManeuver(currentEntry());return;}
    if(maneuverBox) maneuverBox.hidden=true;
    launchBox.hidden=false;
    const entry=currentEntry();
    if(entry?.mode==="monster"){renderMonsterTrait(entry);return;}
    if(entry?.mode==="turn-action"){renderTurnAction(entry);return;}
    const level=entry?.level;
    const isFeature=entry?.mode==="activate" || entry?.mode==="reference";
    const inListTab=!!entry && ["spells","features"].includes(entry.tab);
    renderActorTitle();
    // The picker's row names it and its group says what it is; otherwise this line does.
    $("pc-attack-subtitle").textContent=!entry || pickerNamesEntry?"":[plainLabel(entry.label),
      ...(isFeature?[entry.species?"Tratto di specie":"Capacità di classe"]:[level===0?"Trucchetto":`Incantesimo di ${level}° livello`])].filter(Boolean).join(" · ");
    const others=concentrationNames().filter(name=>name.toLocaleLowerCase("it")!==String(entry?.label || "").toLocaleLowerCase("it"));
    const meta=presentation?.item?.metadata?.[META_KEY] || {};
    const liveResources=effectiveSlotResources(meta);
    // No slots on the sheet (a monster without a class): the table counts them, there is nothing to warn about.
    const slotRows=spellSlotStatus(meta.initiativeCard?.characterBuild,liveResources);
    // A monster's innate spell with a recharge (the Vine Blight's Entangle): no slot, its recharge spent with the cast.
    const rechargeAction=entry?.recharge?(Array.isArray(meta.initiativeCard?.quickActions)?meta.initiativeCard.quickActions:[]).find(action=>action?.id===entry.actionId):null;
    const recharge=rechargeAction?quickActionRechargeState(rechargeAction,liveResources):null;
    const rechargeLabel=recharge?`Ricarica ${recharge.recharge===6?"6":`${recharge.recharge}–6`}`:"";
    const freeSlot=!!recharge || !level || !slotRows.length || slotRows.some(row=>row.level>=level && row.current>0)
      || !!wizardCastBenefit(meta.initiativeCard,entry?.spellId,level,liveResources);
    if(isFeature) refreshDamageReview(entry,meta);
    const feature=isFeature?featureCard(entry):null;
    const complexForm=isFeature && isComplexLaunchForm(entry,feature?.form);
    if(inListTab && entry.key!==detailExpandedForKey) {
      detailExpandedForKey=entry.key;
      detailExpanded=complexForm;
    } else if(!inListTab) {
      detailExpanded=false;detailExpandedForKey="";
    }
    if(form) form.dataset.detailExpanded=String(!!detailExpanded && inListTab);
    const notes=!entry?[["Nessun attacco, incantesimo o capacità da mostrare per questo attore.",""]]
      :isFeature?feature.notes
      :entry.mode==="weapon"?[["Si lancia con un attacco con arma da mischia: scegli l'arma nella scheda Attacchi e attivalo fra gli extra al colpo.",""]]
      :entry.mode==="manual"?[["Non automatizzato: risolvilo al tavolo.",""]]
      :[...(entry.concentration && others.length?[[`Lanciandolo termina la concentrazione su ${others.join(", ")}.`,"warning"]]:[]),
        // 27/11: a spell of level 1+ cast with a bonus action this turn (Speed of the Adder): only a cantrip of 1 action now.
        ...(level>0 && actionSpellAsBonusTurn.get(sourceId)===currentTurnKey()?[["Ha già lanciato un incantesimo come azione bonus in questo turno: ora solo un trucchetto da 1 azione.","warning"]]:[]),
        ...(recharge?[recharge.ready?[`${rechargeLabel}: senza slot, il lancio spende la ricarica.`,""]
          :[`${rechargeLabel} · usata: lancialo di nuovo quando il d6 al tavolo la ricarica.`,"warning"]]:[]),
        ...(!freeSlot?[[`Nessuno slot libero dal ${level}° livello in su.`,"warning"]]:[]),
        ...(entry.recordOnly?[["Il plugin registra il lancio e lo slot: gli effetti si risolvono al tavolo.",""]]:[])];
    const canLaunch=entry?.mode==="launch" || (entry?.mode==="activate" && !["manual","reference"].includes(feature?.form.kind));
    // The fixed row: what it costs at a glance, and the button.
    const details=entry?.spellId?spellbookSpellDetails(entry.spellId):null;
    if(applyRow) applyRow.hidden=!canLaunch;
    apply.hidden=true;
    if(launchButton) {
      launchButton.hidden=!canLaunch;
      const missing=isFeature && missingFeatureChoice(feature.form,featureValues.get(entry.featureId));
      const isDirectFollowUnpicked=isFeature && missing && (feature.form.fields || []).some(f=>f.id==="follow" && (f.options || []).filter(o=>o.value).length<=3);
      const rawLabel=isFeature?(isDirectFollowUnpicked && feature.form.label==="Scegli"?"Conferma":(feature.form.label || "Usa")):"Lancia";
      launchButton.textContent=isFeature?`${rawLabel}${launchBusy?"…":""}`:(launchBusy?"Lancio…":"Lancia");
      launchButton.disabled=launchBusy || busy || invalidated || !!feature?.blocked || !!missing;
    }
    // The fixed row: cost/slot at a glance for spells (TIP-D5), or blocker/prompt for features (TIP-D6/TIP-12).
    const spellCheckLabel=!isFeature && entry?.spellId?pcAttackSpellCheckLabel(entry.spellId,meta.initiativeCard):"";
    if(canLaunch) {
      const cost=!isFeature && details?castingTimeLabel(entry.spellId):"";
      total.replaceChildren();
      const missing=isFeature && missingFeatureChoice(feature.form,featureValues.get(entry.featureId));
      const isDirectFollowUnpicked=isFeature && missing && (feature.form.fields || []).some(f=>f.id==="follow" && (f.options || []).filter(o=>o.value).length<=3);
      // A blocked feature says why beside its button (amber for rule/exhausted blockers, neutral for choice prompts).
      total.dataset.kind=isFeature && feature.blocked && feature.blockReason?"warning":"";
      if(isFeature) {
        total.textContent=feature.blocked && feature.blockReason?feature.blockReason
          :isDirectFollowUnpicked?"Scegli Rinnova o Termina"
          :pickerNamesEntry?"":feature.detailText;
      } else if(!details) total.textContent="";
      else {
        const chosenLv=launchSlotLevel(entry);
        const slotInfo=chosenLv?launchSlotChoices(entry).find(c=>c.level===chosenLv)
          :level>0?slotRows.find(r=>r.level===level && r.current>0) || slotRows.find(r=>r.level>=level && r.current>0) || slotRows.find(r=>r.level===level):null;
        if(level===0) {
          total.append(node("span","Trucchetto","total-primary"));
          if(cost) total.append(node("span",capitalized(cost),"total-secondary"));
        } else if(slotInfo) {
          if(slotInfo.benefit) {
            total.append(node("span",slotInfo.benefit.label,"total-primary"));
            total.append(node("span",["Senza slot",cost?capitalized(cost):""].filter(Boolean).join(" · "),"total-secondary"));
          } else if(Number.isFinite(slotInfo.current) && slotInfo.current>0) {
            const primary=node("span",slotInfo.pact?`Spende 1 slot Patto ${slotInfo.level}°`:`Spende 1 slot di ${slotInfo.level}°`,"total-primary");
            total.append(primary);
            const secParts=[`Resteranno ${slotInfo.current-1}/${slotInfo.maximum}`,cost?capitalized(cost):""].filter(Boolean);
            total.append(node("span",secParts.join(" · "),"total-secondary"));
          } else {
            const primary=node("span",slotInfo.pact?`Slot Patto ${slotInfo.level}° esauriti`:`Slot ${slotInfo.level}° esauriti`,"total-primary");
            primary.dataset.warn="true";
            total.append(primary);
            const hint=detailExpanded?`${slotInfo.current}/${slotInfo.maximum} disponibili`:"clicca un castone per ripristinare";
            const secParts=[cost?capitalized(cost):"",hint].filter(Boolean);
            total.append(node("span",secParts.join(" · "),"total-secondary"));
          }
        } else if(cost) {
          total.append(costTag(cost));
        }
      }
      total.title=isFeature?feature.detailText:details?[details.castingTime,details.range,spellCheckLabel].filter(Boolean).join(" · "):"";
    }
    const tags=isFeature?feature.tags:[];
    const durRaw=String(details?.duration || "").trim();
    const durHasConc=/^concentrazione\b/iu.test(durRaw);
    const durShort=durRaw.replace(/^concentrazione,\s*/iu,"").replace(/^fino a\s+/iu,"");
    const isSpellConc=!isFeature && (!!entry?.concentration || durHasConc);
    const spellBadges=!isFeature?[
      ...(entry?.ritual?[{text:"Rituale",kind:"ritual",title:"Può essere lanciato come rituale"}]:[]),
      ...(isSpellConc?[{text:"Concentrazione",kind:"conc",title:"Richiede concentrazione"}]:[]),
    ]:[];
    const spellCost=!isFeature && details?castingTimeLabel(entry?.spellId):"";
    const {short:compShort}=parseSpellComponents(details?.components);
    const body=isFeature?featureDetailsNodes(entry):entry?.spellId?spellDetailsNodes(entry.spellId,{omitMetaLine:true}):[];
    const spellMetaParts=!isFeature && details?[
      ...(detailExpanded && spellCost?[{text:capitalized(spellCost),strong:true}]:[]),
      ...(details.range?[{text:details.range,strong:true}]:[]),
      ...(durShort && durShort!=="Istantanea"?[{text:durShort,strong:true}]:[]),
      ...(compShort?[{text:compShort,strong:false}]:[]),
      ...(spellCheckLabel?[{text:spellCheckLabel,strong:true}]:[]),
    ]:[];
    // A feature's form follows its state and, for Purifying Touch, the creature selected and its spells.
    const formSignature=isFeature?[feature.form.kind,feature.form.label,feature.form.beastId,feature.form.showAttacks,(feature.form.fields || []).map(field=>[field.id,field.label,field.min,field.max,field.required || field.id==="grantSpell" || field.id==="weaponId"?field.options:field.options?.length]),
      (feature.form.fields || []).some(field=>field.type==="target-spell")?(()=>{const {item,spells}=purifyTarget();return [item?.id,spells.map(spell=>spell.instanceId || spell.name)];})():null]:null;
    const slotChoices=launchSlotChoices(entry);
    const signature=JSON.stringify([entry?.key,slotChoices.map(choice=>[choice.level,choice.label,choice.current]),launchSlotLevel(entry),notes,isFeature?[tags,feature.detailText,!!feature.target]:null,formSignature,body.length,launchBusy,busy,
      detailExpanded,detailsOpen,complexForm,spellbookSpellReferenceLoaded(),classFeatureDescriptionsLoaded()]);
    // Who the feature reaches follows the map selection in place: the card (and a field being typed in) is not rebuilt.
    const syncTarget=()=>{
      const line=launchBox.querySelector("[data-feature-target]");
      if(!line || !feature?.target) return;
      line.dataset.warning=String(feature.target.warning);
      line.className=feature.target.hpState || feature.target.warning?"feature-target feature-target-box":"feature-target";
      const bar=createTargetHpBar(feature.target.hpState,documentRef);
      line.replaceChildren(node("span","Su","caption"),node("span",capitalized(feature.target.text),"feature-target-text"),...(bar?[bar]:[]));
    };
    if(signature===launchSignature){syncTarget();return;}
    launchSignature=signature;
    const children=[];
    // The card's title: the entry on screen, with semantic pills and casting time (or ← Elenco when expanded).
    if(entry) children.push(launchHead(entry,tags.map(([text])=>text),{
      showExpand:inListTab && (detailExpanded || complexForm),
      pill:isFeature && tags.length>0,
      spellBadges,
      rightCost:!isFeature && !detailExpanded?spellCost:"",
      closeDetailsOnCollapse:!complexForm,
    }));
    if(spellMetaParts.length) {
      const strip=node("p","","launch-meta-strip");
      spellMetaParts.forEach((part,idx)=>{
        if(idx) strip.append(node("span","·","launch-meta-sep"));
        strip.append(node("span",part.text,part.strong?"launch-meta-val":""));
      });
      children.push(strip);
    }
    if(isFeature && feature.target){const line=node("p","","feature-target");line.dataset.featureTarget="1";children.push(line);}
    // The uses left sit in the fixed row when the feature has a button; the reason it is off too.
    if(isFeature && feature.detailText && !canLaunch && !pickerNamesEntry) children.push(node("p",feature.detailText,"launch-details"));
    if(isFeature && feature.form.fields?.length) children.push(...featureFields(entry,feature.form,feature.blocked));
    if(isFeature && feature.form.showAttacks) {
      const open=node("button","Console della bestia","small");
      open.type="button";open.disabled=launchBusy || busy || invalidated;
      open.addEventListener("click",()=>openBeast(entry,feature.form));
      children.push(open);
    }
    if(isFeature && feature.form.kind!=="sheet" && feature.form.configureFeatureId) {
      const sheet=node("button","Configura in scheda","small");
      sheet.type="button";sheet.disabled=launchBusy || busy || invalidated;
      sheet.addEventListener("click",()=>openCharacterSheet(feature.form.configureFeatureId));
      children.push(sheet);
    }
    if(slotChoices.length) children.push(launchSlotRow(entry));
    const shownNotes=isFeature && canLaunch && feature.blocked?notes.filter(([text])=>text!==feature.blockReason):notes;
    children.push(...shownNotes.map(([text,kind])=>node("p",text,`launch-note${kind?" "+kind:""}`)));
    if(!entry) {
      const sheet=node("button","Apri la scheda","small");sheet.type="button";
      sheet.addEventListener("click",()=>openCharacterSheet());
      children.push(sheet);
    }
    if(body.length) children.push(detailsAccordion(body,{expandOnOpen:inListTab,keepExpanded:complexForm}));
    // Never an empty card.
    if(!children.length) children.push(node("p","Nessun dettaglio da mostrare.","launch-details"));
    launchBox.replaceChildren(...children);
    syncTarget();
  }
  // A monster's trait, reaction or legendary action (fase 4, lotto 5): its text to read, no button (decision D9).
  // G28 (docs/PIANO_TRASFORMAZIONI.md): «Cambia forma» while Shapechange or Animal Shapes lasts: the «Forma» field of
  // Wild Shape with the spell's limits, the quick forms of whoever casts it, and one command (transformationChangeRuntime.js).
  const formChangeValues=new Map();
  // The fixed row's button for a monster's entry (27/11): its label, whether it can run, and what it runs; null hides it.
  function setFixedMonsterAction(label,enabled,action) {
    fixedMonsterAction=action || null;
    if(applyRow) applyRow.hidden=!action;
    apply.hidden=true;
    if(total){total.replaceChildren();total.textContent="";total.title="";total.dataset.kind="";}
    if(!launchButton) return;
    launchButton.hidden=!action;
    launchButton.textContent=label || "";
    launchButton.disabled=!action || !enabled;
  }
  function renderFormChange(entry) {
    const change=entry.change || {};
    const values=formChangeValues.get(sourceId) || {};
    formChangeValues.set(sourceId,values);
    setFixedMonsterAction(launchBusy?"Cambio…":"Cambia forma",!busy && !launchBusy && !invalidated && !!values.form,()=>runFormChange(values));
    const signature=JSON.stringify(["form-change",entry.key,entry.text,launchBusy,busy,invalidated,values.form?.name || ""]);
    if(signature===launchSignature) return;
    launchSignature=signature;
    const caster=change.kind==="animal-shapes"?(presentation?.targets || []).find(item=>item.id===change.casterId) || null:presentation?.item || null;
    const field=transformationFormField({documentRef,values,card:caster?.metadata?.[META_KEY]?.initiativeCard || {},item:caster,
      field:{id:"form",type:"transformation-form",label:"Forma nuova",kind:change.kind,context:change.context || null},
      disabled:busy || launchBusy || invalidated,rerender:()=>{launchSignature="";renderLaunch();},setStatus,
      creatures:presentation?.targets || []});
    launchBox.replaceChildren(launchHead(entry,[capitalized(entry.activation)]),node("p",entry.text,"spell-text"),field);
  }
  async function runFormChange(values) {
    if(launchBusy || busy || invalidated || !values.form) return;
    launchBusy=true;launchSignature="";renderLaunch();
    try {
      const runtime=overrides.formChangeRuntime || await import("./transformationChangeRuntime.js");
      const result=await runtime.changeTransformationForm({sourceId,form:values.form,portrait:values.formPortrait || null});
      values.form=null;values.formPortrait=null;values.formStatblockOpen=false;
      setStatus(`Registrato: ${result.label}.`,"ok");
    } catch(error) {setStatus(String(error?.message || error || "Forma non cambiata."),"error");}
    finally {launchBusy=false;launchSignature="";renderLaunch();}
  }
  // 27/11 (Strahd Reloaded, the Wizard of Wines): a monster's entry that does something on the map, from its own text
  // (pcAttackMonsterTraitsCore.js, monsterUse): a reaction that casts a spell on it (Gift of the Gulthias), a reaction that
  // gives it a form keeping its HP (Guardian of the Gulthias: the «Forma» field of Wild Shape, its quick form saved once),
  // a bonus action that casts a spell of 1 action of its book (Speed of the Adder), launched as the 🪄 menu does.
  const monsterUseLabel=entry=>plainLabel(entry.label).replace(/\s*\([^()]*\)\s*$/u,"");
  function actionSpellChoices() {
    const card=theftProfile(attackerCard(),presentation?.item,presentation?.turnState?.round);
    return spellbookGroupsForProfile(card).flatMap(group=>group.spells || []).filter(spell=>spell.prepared!==false && spell.id)
      // Its casting time once the reference has loaded: 1 action only; before, every spell of the book.
      .filter(spell=>!spellbookSpellReferenceLoaded() || castingTimeLabel(spell.id)==="azione")
      .map(spell=>({id:spell.id,label:spell.label || getSpellDefinition(spell.id)?.displayName || spell.id,level:spell.level ?? 0}));
  }
  function renderMonsterUse(entry) {
    const use=entry.monsterUse;
    const values=monsterFormValues.get(sourceId) || {};
    monsterFormValues.set(sourceId,values);
    const spell=use.kind==="cast"?getSpellDefinition(use.spellName):null;
    const choices=use.kind==="action-spell"?actionSpellChoices():[];
    if(use.kind==="form" && !values.form) values.form=transformationFormNamed(attackerCard(),use.formName);
    const chosen=choices.some(choice=>choice.id===monsterUseChoice.get(sourceId))?monsterUseChoice.get(sourceId):choices[0]?.id || "";
    const free=!busy && !launchBusy && !invalidated;
    // The action on the fixed row's button, as every other entry of the console (27/11): its cost beside it. Indomitable
    // has one outcome per effect instead, in its rows.
    if(use.kind==="cast") setFixedMonsterAction(launchBusy?"Lancio…":"Lancia",free && !!spell,()=>runMonsterUse(entry,()=>import("./monsterReactionRuntime.js")
      .then(runtime=>runtime.castMonsterReactionSpell({casterId:sourceId,spellId:spell.id,slotLevel:use.slotLevel,free:!use.slotLevel,
        noConcentration:use.noConcentration,label:monsterUseLabel(entry)}))));
    else if(use.kind==="form") setFixedMonsterAction(launchBusy?"Cambio…":"Assumi la forma",free && !!values.form,()=>runMonsterUse(entry,()=>import("./monsterReactionRuntime.js")
      .then(runtime=>runtime.assumeMonsterForm({sourceId,form:values.form,formName:use.formName,minutes:use.minutes,label:monsterUseLabel(entry),
        portrait:values.formPortrait || null}))));
    else if(use.kind==="action-spell") setFixedMonsterAction(launchBusy?"Lancio…":"Lancia",free && !!chosen,
      ()=>runActionSpellAsBonus(entry,choices.find(choice=>choice.id===(monsterUseChoice.get(sourceId) || chosen))));
    else setFixedMonsterAction("",false,null);
    if(total && use.kind!=="repeat-save" && !pickerNamesEntry) total.append(costTag(use.kind==="action-spell"?"azione bonus":"reazione"));
    const repeatable=use.kind==="repeat-save"?repeatableSaveEffects(presentation?.item || null,presentation?.targets || []).map(effect=>[effect.instanceId,effect.dc]):null;
    const signature=JSON.stringify(["monster-use",entry.key,entry.text,launchBusy,busy,invalidated,choices.map(choice=>choice.id),repeatable,
      spellbookSpellReferenceLoaded(),use.kind==="form"?[values.form?.name || "",values.formPanel || "",values.formBusy || false]:null]);
    if(signature===launchSignature) return;
    launchSignature=signature;
    const children=[launchHead(entry,entry.activation && !pickerNamesEntry?[capitalized(entry.activation)]:[]),node("p",entry.text || "","spell-text")];
    if(use.kind==="cast") {
      if(!spell) children.push(node("p",`${use.spellName}: incantesimo che il plugin non conosce.`,"launch-note warning"));
      else children.push(node("p",`${spell.displayName || spell.name} su ${actorName()}${use.noConcentration?", senza concentrazione":""}${use.slotLevel?`, con uno slot di ${use.slotLevel}°`:", senza slot"}; spende la reazione.`,"launch-details"));
    } else if(use.kind==="repeat-save") {
      // Indomitable: the effects on it whose save can be repeated, each with the outcome the GM reads at the table.
      const effects=repeatableSaveEffects(presentation?.item || null,[...(presentation?.targets || []),...(presentation?.item?[presentation.item]:[])]);
      if(!effects.length) children.push(node("p",`Nessun effetto su ${actorName()} con un tiro salvezza da ripetere.`,"launch-details"));
      for(const effect of effects) {
        const row=node("div","","attack-reaction");
        row.append(node("p",`${effect.label} · TS ${effect.abilityLabel}${effect.dc?` CD ${effect.dc}`:""}`,"attack-reaction-note"));
        for(const [outcome,text] of [["passed","Superato"],["failed","Fallito"]]) {
          const button=node("button",text,"mini-button");
          button.type="button";
          button.disabled=!free;
          button.addEventListener("click",()=>void runMonsterUse(entry,()=>import("./monsterReactionRuntime.js").then(runtime=>runtime.repeatMonsterSave({
            sourceId,instanceId:effect.instanceId,outcome,label:monsterUseLabel(entry)}))));
          row.append(button);
        }
        children.push(row);
      }
      if(effects.length) children.push(node("p","Spende la reazione; con Superato l'effetto finisce.","launch-details"));
    } else if(use.kind==="form") {
      children.push(transformationFormField({documentRef,values,card:attackerCard(),item:presentation?.item || null,
        field:{id:"form",type:"transformation-form",label:"Forma",kind:"monster-form",context:{kind:"monster-form"}},
        disabled:!free,rerender:()=>{launchSignature="";renderLaunch();},setStatus,creatures:presentation?.targets || []}));
      children.push(node("p",`Per ${use.minutes} ${use.minutes===1?"minuto":"minuti"}: tiene i suoi PF e i suoi incantesimi; CA, velocità, difese e attacchi sono della forma. Spende la reazione.`,"launch-details"));
    } else {
      if(!spellbookSpellReferenceLoaded()) void loadSpellbookSpellReference().then(()=>{if(currentEntry()?.key===entry.key){launchSignature="";renderLaunch();}}).catch(()=>{});
      const select=node("select","","inline-select");
      select.setAttribute("aria-label","Incantesimo");
      select.replaceChildren(...choices.map(choice=>{const option=node("option",`${choice.label}${choice.level?` · ${choice.level}°`:" · trucchetto"}`);option.value=choice.id;return option;}));
      select.value=chosen;
      select.disabled=!free || !choices.length;
      select.addEventListener("change",()=>{monsterUseChoice.set(sourceId,select.value);launchSignature="";renderLaunch();});
      if(choices.length) children.push(select);
      else children.push(node("p","Nessun incantesimo da 1 azione nel suo libro.","launch-details"));
    }
    launchBox.replaceChildren(...children);
  }
  async function runMonsterUse(entry,call) {
    if(launchBusy || busy || invalidated) return;
    launchBusy=true;launchSignature="";renderLaunch();
    try {
      const result=await call();
      setStatus(result.message,result.ok?"ok":"warn");
      if(result.ok){const values=monsterFormValues.get(sourceId);if(values){values.form=null;values.formPortrait=null;}}
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {launchBusy=false;launchSignature="";renderLaunch();scheduleRefresh();}
  }
  async function runActionSpellAsBonus(entry,choice) {
    if(!choice || launchBusy || busy || invalidated) return;
    if(typeof api.broadcast?.onMessage!=="function"){setStatus("Lancio non disponibile.","error");return;}
    launchBusy=true;launchSignature="";renderLaunch();
    try {
      const result=await launchThroughTracker({actionId:spellbookQuickActionId(choice.id),label:choice.label});
      const ok=!!result?.ok && ["review","executed"].includes(result.mode);
      if(ok && choice.level>0) actionSpellAsBonusTurn.set(sourceId,currentTurnKey());
      setStatus(ok?`${launchSummary({label:choice.label},result)} ${monsterUseLabel(entry)}: azione bonus.${choice.level>0?" In questo turno altri incantesimi solo trucchetti da 1 azione.":""}`
        :launchSummary({label:choice.label},result),ok?"ok":!result?"warn":"error");
    } finally {launchBusy=false;launchSignature="";renderLaunch();}
  }
  function renderMonsterTrait(entry) {
    renderActorTitle();
    const kind={"monster-trait":"Tratto","monster-reaction":"Reazione","monster-legendary":"Azione leggendaria","monster-bonus":"Azione bonus",
      "form-trait":"Tratto della forma","form-action":"Azione della forma","form-reaction":"Reazione della forma","form-statblock":"Forma"}[entry.group] || "";
    $("pc-attack-subtitle").textContent=pickerNamesEntry?"":[plainLabel(entry.label),kind].filter(Boolean).join(" · ");
    if(applyRow) applyRow.hidden=true;
    apply.hidden=true;
    if(launchButton) launchButton.hidden=true;
    fixedMonsterAction=null;
    if(entry.group==="form-change") {renderFormChange(entry);return;}
    if(entry.monsterUse) {renderMonsterUse(entry);return;}
    const signature=JSON.stringify(["monster",entry.key,entry.label,entry.text]);
    if(signature===launchSignature) return;
    launchSignature=signature;
    const children=[launchHead(entry,entry.activation && entry.group!=="monster-legendary" && !pickerNamesEntry?[capitalized(entry.activation)]:[])];
    children.push(node("p",entry.text || "Testo non disponibile.","spell-text"));
    if(entry.group==="monster-legendary") children.push(node("p","Le azioni leggendarie si segnano sui diamanti del tracker.","launch-details"));
    launchBox.replaceChildren(...children);
  }
  // Dash, Disengage, Dodge, Help or Hide (Azioni tab): what it does, why it is off (not the creature's turn, already
  // taken, Help without its creature), and Registra in the fixed row. Help asks what it is for (an ally's check, an attack
  // against an enemy) and whom: the creature selected on the map until the GM picks one in its menu, the mode from that
  // creature's side until the GM presses one; Hide takes the Stealth total, if given. Their controls are the page's own
  // (pc-attack.html), never rebuilt: a live update keeps the caret in the field and the open menu.
  let turnActionId=newAttackId();
  const emptyTurnActionDraft=(kind="")=>({kind,mode:"",modePicked:false,targetId:"",picked:false,stealth:"",fortitude:"",readyMode:"action",readySpellId:"",readySlot:""});
  let turnActionDraft=emptyTurnActionDraft();
  const sideOfItem=item=>{const attitude=String(item?.metadata?.[META_KEY]?.attitude || "").toLocaleLowerCase("it");
    return attitude==="enemy"?"enemy":attitude==="pc" || attitude==="ally"?"friendly":"neutral";};
  const rerenderTurnAction=()=>{const entry=currentEntry();if(launching() && entry?.mode==="turn-action")renderTurnAction(entry);};
  helpModes?.replaceChildren(...PC_HELP_MODES.map(mode=>choiceButton(PC_HELP_MODE_LABELS[mode],false,
    ()=>{turnActionDraft={...turnActionDraft,mode,modePicked:true};rerenderTurnAction();},{helpMode:mode})));
  // Stabilizzare: the outcome goes in the draft's mode, as Help's.
  stabilizeOutcomes?.replaceChildren(...PC_STABILIZE_OUTCOMES.map(outcome=>choiceButton(PC_STABILIZE_OUTCOME_LABELS[outcome],false,
    ()=>{turnActionDraft={...turnActionDraft,mode:outcome,modePicked:true};rerenderTurnAction();},{stabilizeOutcome:outcome})));
  const cloakRow=$("pc-attack-camouflage-row"),cloak=$("pc-attack-camouflage");
  if (cloakRow) cloakRow.querySelector("span").textContent=camouflageLabel;
  cloak?.addEventListener("change",()=>{turnActionDraft.camouflage=cloak.checked;rerenderTurnAction();});
  hideStealth?.addEventListener("input",()=>{turnActionDraft.stealth=String(hideStealth.value ?? "").trim();rerenderTurnAction();});
  fortitudeInput?.addEventListener("input",()=>{turnActionDraft.fortitude=String(fortitudeInput.value ?? "").trim();rerenderTurnAction();});
  // Ready (lot T6b, decision P1): an action, the pill of T3; or a spell of the book, held here in one click (after lot T6e):
  // its slot in the row below, its concentration confirmed, Counterspell asked in the reaction box (decisions P2–P4, P9).
  readyModes?.replaceChildren(...[["action","Un'azione"],["spell","Un incantesimo"]].map(([mode,label])=>choiceButton(label,false,
    ()=>{turnActionDraft={...turnActionDraft,readyMode:mode};rerenderTurnAction();},{readyMode:mode})));
  readySpell?.addEventListener("change",()=>{turnActionDraft.readySpellId=String(readySpell.value || "");turnActionDraft.readySlot="";delete turnActionDraft.overchannel;rerenderTurnAction();});
  readySlot?.addEventListener("change",()=>{turnActionDraft.readySlot=String(readySlot.value || "");delete turnActionDraft.overchannel;rerenderTurnAction();});
  // The spells of the actor's book the Ready action can hold (cast with 1 action), cantrips first, by level and name.
  function readiableSpells() {
    const seen=new Set();
    return (presentation?.picker || []).flatMap(entry=>{
      const spellId=String(entry?.spellId || "");
      if(!spellId || seen.has(spellId)) return [];
      seen.add(spellId);
      const spell=getSpellDefinition(spellId);
      return spell && spellCanBeReadied(spell)?[{spellId,label:String(spell.displayName || entry.label || spellId),level:Math.max(0,Number(spell.level) || 0)}]:[];
    }).sort((a,b)=>a.level-b.level || a.label.localeCompare(b.label,"it"));
  }
  const readySpellLabel=row=>`${row.label} · ${row.level?`${row.level}°`:"trucchetto"}`;
  // The slots a readied spell can be held with (P2: its level, nothing else): the actor's, else the levels from the spell's.
  function readySlotChoices(row) {
    if(!row?.level) return [];
    const meta=presentation?.item?.metadata?.[META_KEY] || {};
    const choices=spellSlotChoices({card:meta.initiativeCard,spellId:row.spellId,characterBuild:meta.initiativeCard?.characterBuild,resources:meta.classFeatureState?.resources || {},spellLevel:row.level});
    return choices.length
      ?choices.map(choice=>({value:choice.pact?"pact":String(choice.level),label:choice.benefit?choice.label:`Slot ${choice.label}`,benefit:choice.benefit,level:choice.level,pact:!!choice.pact,current:choice.current}))
      :[row.level,...[1,2,3,4,5,6,7,8,9].filter(level=>level>row.level)].map(level=>({value:String(level),label:`Slot di ${level}°`,level,pact:false,current:1}));
  }
  // The slot chosen, else the first with a slot left, else the first.
  function readySlotChoice(row) {
    const choices=readySlotChoices(row);
    const chosen=choices.find(choice=>choice.value===turnActionDraft.readySlot) || choices.find(choice=>choice.benefit || choice.current>0) || choices[0];
    return chosen?{value:chosen.value,slotLevel:chosen.level,...(chosen.benefit?{benefit:chosen.benefit}:{}),...(chosen.pact?{pact:true}:{})}:{};
  }
  function turnActionRequest(entry) {
    const kind=entry.turnAction;
    return {kind,...(kind==="help" || kind==="stabilize"?{targetId:turnActionDraft.targetId,mode:turnActionDraft.mode}:{}),
      ...(kind==="hide" && turnActionDraft.camouflage?{camouflage:true}:{}),
      ...(kind==="hide" && turnActionDraft.stealth!==""?{stealth:Number(turnActionDraft.stealth)}:{}),
      ...(kind==="dodge" && turnActionDraft.fortitude!==""?{fortitude:turnActionDraft.fortitude}:{})};
  }
  function turnActionBlocker(entry) {
    const request=turnActionRequest(entry);
    const blocker=pcTurnActionBlocker({kind:entry.turnAction,sourceItem:presentation?.item,turnState:presentation?.turnState,
      targetItem:request.targetId?targetById(request.targetId):null,mode:request.mode || "",stealth:entry.turnAction==="hide"?turnActionDraft.stealth:null,
      camouflage:request.camouflage,fortitude:entry.turnAction==="dodge"?turnActionDraft.fortitude:null});
    if(blocker || entry.turnAction!=="ready" || turnActionDraft.readyMode!=="spell") return blocker;
    // A spell: one of the book's the Ready action can hold.
    if(!readiableSpells().length) return "Nessun incantesimo da 1 azione nel grimorio.";
    return readiableSpells().some(row=>row.spellId===turnActionDraft.readySpellId)?"":"Scegli l'incantesimo da preparare.";
  }
  function renderTurnAction(entry) {
    const kind=entry.turnAction;
    if(turnActionDraft.kind!==kind){turnActionDraft=emptyTurnActionDraft(kind);if(hideStealth)hideStealth.value="";if(fortitudeInput)fortitudeInput.value="";}
    if(kind==="help" || kind==="stabilize") {
      if(turnActionDraft.targetId && !targetById(turnActionDraft.targetId)) turnActionDraft={...turnActionDraft,targetId:"",picked:false};
      if(!turnActionDraft.picked) turnActionDraft.targetId=selection.status==="single" && targetById(selection.target?.id)?selection.target.id:"";
    }
    if(kind==="help") {
      // Its own side's creature: a check; the other side's: an attack. A neutral one, or a neutral helper: the GM says.
      if(!turnActionDraft.modePicked) {
        const actorSide=sideOfItem(presentation?.item),targetSide=sideOfItem(targetById(turnActionDraft.targetId));
        turnActionDraft.mode=!turnActionDraft.targetId || actorSide==="neutral" || targetSide==="neutral"?"":targetSide===actorSide?"check":"attack";
      }
    }
    const target=kind==="help" || kind==="stabilize"?targetById(turnActionDraft.targetId):null;
    renderActorTitle();
    $("pc-attack-subtitle").textContent=pickerNamesEntry?"":`${plainLabel(entry.label)} · Azione`;
    const request=turnActionRequest(entry);
    const blocker=turnActionBlocker(entry);
    const readySpellMode=kind==="ready" && turnActionDraft.readyMode==="spell";
    const readyChosen=readySpellMode?readiableSpells().find(row=>row.spellId===turnActionDraft.readySpellId):null;
    if(applyRow) applyRow.hidden=false;
    apply.hidden=true;
    if(launchButton) {
      launchButton.hidden=false;
      // A spell is held here, in one click (after lot T6e).
      launchButton.textContent=kind==="wildfire"?"Scegli destinazioni":readySpellMode?(committing?"Preparo…":"Prepara"):committing?"Registro…":"Registra";
      launchButton.disabled=busy || invalidated || launchBusy || !!blocker;
    }
    const readyCost=readyChosen?(readyChosen.level?readySlotChoice(readyChosen).benefit?.label || `slot di ${readySlotChoice(readyChosen).slotLevel ?? readyChosen.level}°${readySlotChoice(readyChosen).pact?" del Patto":""}`:"nessuno slot"):"";
    total.replaceChildren();
    const isRuleBlocker=!!blocker && /turno|già usata|già registrat|nessun incantesimo/iu.test(blocker);
    total.dataset.kind=isRuleBlocker?"warning":"";
    const targetName=target?.name || "La creatura";
    total.textContent=blocker || {dash:"Uno scatto in più nel riquadro Movimento.",
      disengage:"Disimpegno fino alla fine del turno: niente avvisi di attacco di opportunità.",
      dodge:(()=>{const cure=pcDwarvenFortitudePlan(presentation?.item,turnActionDraft.fortitude);
        return `Schivata fino all'inizio del suo prossimo turno.${cure?.change?` Tempra Nanica: ${cure.roll} ${cure.con<0?"−":"+"} ${Math.abs(cure.con)} = ${cure.amount} PF, ${cure.change.hp} → ${cure.change.afterHP}.`:""}`;})(),
      help:turnActionDraft.mode==="attack"?`${targetName}: il primo attacco di un alleato contro di lui ha vantaggio.`:`${targetName}: vantaggio alla prossima prova del compito.`,
      hide:request.stealth!==undefined?`Nascosto, Furtività ${request.stealth+(request.camouflage && !revisedHide(presentation?.item)?10:0)}${request.camouflage?(revisedHide(presentation?.item)?" · Percezione −10":" (+10 incluso)"):""}.`:"Nascosto, senza il totale di Furtività.",
      stabilize:turnActionDraft.mode==="fail"?`${targetName}: la prova di Medicina è fallita, continua a tirare contro la morte.`
        :`${targetName}: stabile, smette di tirare contro la morte.`,
      ready:readyChosen?`${readyChosen.label} (${readyCost}): si tiene con la concentrazione fino all'inizio del suo prossimo turno e si rilascia con la reazione.`
        :"Azione preparata fino all'inizio del suo prossimo turno."}[kind] || "";
    total.title=total.textContent;
    // Help's creature and mode, Hide's Stealth, Ready's mode and spell: above the card, their state from the draft.
    const fortitudeOffered=kind==="dodge" && pcDwarvenFortitudeOffered(presentation?.item);
    if(turnActionBox) turnActionBox.hidden=!["help","hide","ready","stabilize"].includes(kind) && !fortitudeOffered;
    if(fortitudeRow) fortitudeRow.hidden=!fortitudeOffered;
    if(fortitudeInput) fortitudeInput.disabled=busy || invalidated || launchBusy;
    if(helpModeRow) helpModeRow.hidden=kind!=="help";
    if(helpTargetRow) helpTargetRow.hidden=kind!=="help" && kind!=="stabilize";
    if(stabilizeRow) stabilizeRow.hidden=kind!=="stabilize";
    if(hideRow) hideRow.hidden=kind!=="hide";
    if(cloakRow && cloak) {
      cloakRow.querySelector("span").textContent=revisedHide(presentation?.item)?revisedLabel:camouflageLabel;
      cloakRow.hidden=kind!=="hide" || !canCamouflage(presentation?.item);
      cloak.checked=!!turnActionDraft.camouflage;
      cloak.disabled=busy || invalidated;
    }
    if(readyModeRow) readyModeRow.hidden=kind!=="ready";
    if(readySpellRow) readySpellRow.hidden=!readySpellMode;
    if(kind==="ready") {
      for(const button of readyModes?.querySelectorAll("button") || []) {
        button.setAttribute("aria-pressed",String(button.dataset.readyMode===turnActionDraft.readyMode));button.disabled=busy || invalidated || launchBusy;
      }
      if(readySpell) {
        // Rebuilt only when the book's list changes: an open select keeps its place.
        const rows=readiableSpells(),signature=JSON.stringify(rows);
        if(readySpell.dataset.signature!==signature) {
          readySpell.dataset.signature=signature;
          const empty=node("option","—");empty.value="";
          readySpell.replaceChildren(empty,...rows.map(row=>{const option=node("option",readySpellLabel(row));option.value=row.spellId;return option;}));
        }
        readySpell.value=turnActionDraft.readySpellId || "";readySpell.disabled=busy || invalidated || launchBusy;
      }
      // The slot of a leveled spell (P2), rebuilt only when its choices change.
      if(readySlotRow) readySlotRow.hidden=!readySpellMode || !readyChosen?.level;
      if(readySlot && readySpellMode && readyChosen?.level) {
        const choices=readySlotChoices(readyChosen),signature=JSON.stringify(choices.map(choice=>[choice.value,choice.label]));
        if(readySlot.dataset.signature!==signature) {
          readySlot.dataset.signature=signature;
          readySlot.replaceChildren(...choices.map(choice=>{const option=node("option",choice.label);option.value=choice.value;return option;}));
        }
        readySlot.value=readySlotChoice(readyChosen).value || "";readySlot.disabled=busy || invalidated;
      }
      const offer=readyChosen?.level && pcAttackOverchannel(presentation.item,readyChosen.spellId,readySlotChoice(readyChosen).slotLevel);
      readySlotRow?.querySelector('[data-ready-boost="true"]')?.remove();
      if (!offer) delete turnActionDraft.overchannel;
      else if (readySlotRow) {
        const label=node("label","","option-check"), box=node("input");
        label.dataset.readyBoost="true";label.title="Saturazione Magica";
        box.type="checkbox";box.dataset.overchannel="true";box.disabled=busy || invalidated || launchBusy;
        const chosen=turnActionDraft.overchannel;
        if (chosen && ["uses","id","level","uncertain","casterId"].some(k=>chosen[k]!==offer[k])) delete turnActionDraft.overchannel;
        box.checked=!!turnActionDraft.overchannel;
        box.addEventListener("change",()=>{
          if (box.checked) turnActionDraft.overchannel=offer;
          else delete turnActionDraft.overchannel;
        });
        label.append(box,node("span",(offer.uncertain?"Massimizza se da Mago":"Massimizza")+
          (offer.dice?" · "+offer.dice+"d12 necrotici su di te":"")));
        readySlotRow.append(label);
      }
      // Counterspell may answer the spell readied (P9): the reaction box, before Prepara.
      reactionPrompt.update(reactionPromptContext());
    }
    if(kind==="help") {
      for(const button of helpModes?.querySelectorAll("button") || []) {
        button.setAttribute("aria-pressed",String(button.dataset.helpMode===turnActionDraft.mode));button.disabled=busy || invalidated;
      }
      if(helpCaption) helpCaption.textContent=turnActionDraft.mode==="attack"?"Nemico":turnActionDraft.mode==="check"?"Alleato":"Creatura";
      renderTargetMenu(helpControl,helpButton,helpMenu,turnActionDraft.targetId,busy || invalidated,
        id=>{turnActionDraft={...turnActionDraft,targetId:id,picked:!!id};rerenderTurnAction();});
    }
    if(kind==="stabilize") {
      for(const button of stabilizeOutcomes?.querySelectorAll("button") || []) {
        button.setAttribute("aria-pressed",String(button.dataset.stabilizeOutcome===turnActionDraft.mode));button.disabled=busy || invalidated;
      }
      if(helpCaption) helpCaption.textContent="Creatura";
      renderTargetMenu(helpControl,helpButton,helpMenu,turnActionDraft.targetId,busy || invalidated,
        id=>{turnActionDraft={...turnActionDraft,targetId:id,picked:!!id};rerenderTurnAction();});
    }
    if(kind==="hide" && hideStealth) hideStealth.disabled=busy || invalidated;
    // A readied spell is released, not triggered: its own note (after lot T6e).
    const readySpellNote=kind==="ready" && turnActionDraft.readyMode==="spell";
    const stealthNote=kind==="hide"?sneakNote(presentation?.item,currentInitiativeTurnKey(presentation?.turnState)):"";
    const signature=JSON.stringify(["turn-action",entry.key,readySpellNote,stealthNote,pickerNamesEntry]);
    if(signature===launchSignature) return;
    launchSignature=signature;
    const actionHead=pickerNamesEntry
      ?(()=>{const h=node("div","","section-head");h.append(node("span","Effetto","caption"),costTag("azione"));return h;})()
      :launchHead(entry,["Azione"]);
    launchBox.replaceChildren(actionHead,
      node("p",readySpellNote?PC_READY_SPELL_NOTE:PC_TURN_ACTION_NOTES[kind] || "","launch-details"),
      ...(stealthNote?[node("p",stealthNote,"launch-details")]:[]));
  }
  // A spell readied from the Azioni tab (lot T6b): the tracker opens the spell panel on its hold, as Lancia opens a cast.
  // A spell readied from the Azioni tab (lot T6b, held here since lot T6e): one command, one Undo, without the spell panel.
  // Another concentration ends with the hold, so the GM confirms first (P4), as the panel asks; with no slot left, the GM
  // decides whether to prepare it anyway (the console's question for an attack spell).
  async function prepareReadiedSpell(entry) {
    const row=readiableSpells().find(spell=>spell.spellId===turnActionDraft.readySpellId);
    if(!row || launchBusy || busy || invalidated || turnActionBlocker(entry)) return;
    const names=concentrationNames();
    if(names.length && !await confirmSwitch({title:"Sostituire la concentrazione?",subject:names.join(", ")+" → "+row.label,action:"Prepara"})) {
      setStatus(`Preparazione annullata: la concentrazione resta su ${names.join(", ")}.`,"warn");
      return;
    }
    const slot=readySlotChoice(row),boost=turnActionDraft.overchannel;
    const meta=presentation?.item?.metadata?.[META_KEY] || {};
    const cost=planSpellCastCost({card:meta.initiativeCard,spellId:row.spellId,sourceId,characterBuild:meta.initiativeCard?.characterBuild,abilityModifiers:meta.initiativeCard?.abilityModifiers || null,
      resources:meta.classFeatureState?.resources || {},spellLevel:row.level,slotLevel:slot.slotLevel ?? null,source:slot.pact?"pact":"",phase:"prepare"});
    if(cost.exhausted && !await confirmSwitch({title:cost.message,subject:row.label,action:"Prepara senza slot"})) {
      setStatus("Preparazione annullata: nessuno slot disponibile.","warn");
      return;
    }
    const paid=await resolveDivination(meta,getSpellDefinition(row.spellId),cost,question=>confirmSwitch({...question,subject:row.label}));
    if (!paid) return;
    const ward=await resolveWard(presentation.item,getSpellDefinition(row.spellId),paid.slotLevel ?? slot.slotLevel,
      question=>confirmSwitch({...question,subject:row.label}));
    if (!ward) return;
    return perform(async operation=>{
      try {
        let overchannel=boost;
        if (boost?.dice) {
          const roll=await confirmSwitch({title:"Saturazione Magica",action:"Prepara",
            field:{integer:true,min:boost.dice,max:boost.dice*12,label:"Danni necrotici · "+boost.dice+"d12"}});
          if (roll==null || !lifecycle.isCurrent(operation)) return;
          overchannel={...boost,roll};
        }
        const result=await runtime.executePcReadiedSpell({sourceId,spellId:row.spellId,slotLevel:slot.slotLevel ?? null,pact:slot.pact===true,
          ...(overchannel?{overchannel}:{}),
          ...(paid.recovery?{recoverSlot:paid.recovery.pool.id}:{}),
          ...(ward.choice!==undefined?{wardChoice:ward.choice}:{}),
          castWithoutSlot:cost.exhausted===true,attackInstanceId:turnActionId,sceneIdentity:presentation.sceneIdentity});
        if(!lifecycle.isCurrent(operation)) return;
        showUndo(result);
        setStatus([`Incantesimo preparato: ${result.hold?.name || row.label}${result.hold?.slotLevel?` (${result.hold.slotLevel}°)`:""}. Si rilascia con la reazione${result.spent?` · speso: ${result.spent}`:""}.`,
          ...(result.warnings || [])].join("\n"),"ok");
        markPendingReady();
        turnActionId=newAttackId();
        turnActionDraft=emptyTurnActionDraft("ready");
        await refresh(operation);
      } catch(error) {
        // A definitive rejection needs a new identity; an uncertain acknowledgement keeps it for the retry.
        if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true) turnActionId=newAttackId();
        throw error;
      }
    },{commit:true});
  }
  // Lot T4a of docs/STUDIO_AZIONI_DI_TURNO.md: Dash, Disengage, Hide or Help granted by a feature (Azione Scaltra, Passo
  // del Vento…), from its card in Capacità: the Azioni tab's command, the feature's cost and name in it, one Undo.
  // Lot T4b: the same for a movement without opportunity attacks (method "executePcNoOpportunity").
  async function runTurnActionVia(entry,request,method="executePcTurnAction") {
    return perform(async operation=>{
      try {
        const result=await runtime[method]({sourceId,...request,attackInstanceId:turnActionId,sceneIdentity:presentation.sceneIdentity});
        if(!lifecycle.isCurrent(operation)) return;
        showUndo(result);
        setStatus([turnActionSummary(result,actorName()),...(result.warnings || [])].join("\n"),"ok");
        turnActionId=newAttackId();
        if([MANTLE,BALM].includes(entry.featureId)) featureValues.delete(entry.featureId);
        rememberEntry(entry.key);
        await refresh(operation);
      } catch(error) {
        // A definitive rejection needs a new identity; an uncertain acknowledgement keeps it for the retry.
        if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true) turnActionId=newAttackId();
        throw error;
      }
    },{commit:true});
  }
  async function registerTurnAction(entry) {
    if(entry.turnAction==="wildfire") return perform(async operation=>{
      const actor=sourceId,expectedTurn=currentInitiativeTurnKey(presentation.turnState);
      const current=()=>lifecycle.isCurrent(operation) && actor===sourceId && currentEntry()?.key===entry.key && !invalidated;
      const {teleportWildfire}=await import("./druidWildfireTravel.js");
      const result=await teleportWildfire({sourceId:actor,expectedTurn,current,
        choose:(id,cell)=>chooseFeatureCell(id,cell,current)});
      if(!current())return;
      showUndo(result);
      setStatus("Teletrasporto Infuocato registrato.","ok");
      markPendingReady();
      turnActionId=newAttackId();
      await refresh(operation);
    },{commit:true});
    if(entry.turnAction==="ready" && turnActionDraft.readyMode==="spell") return prepareReadiedSpell(entry);
    return perform(async operation=>{
      const request=turnActionRequest(entry);
      const blocker=turnActionBlocker(entry);
      if(blocker) throw new Error(blocker);
      try {
        const result=await runtime.executePcTurnAction({sourceId,...request,attackInstanceId:turnActionId,
          sceneIdentity:presentation.sceneIdentity});
        if(!lifecycle.isCurrent(operation)) return;
        showUndo(result);
        setStatus([turnActionSummary(result,actorName()),...(result.warnings || [])].join("\n"),"ok");
        markPendingReady();
        turnActionId=newAttackId();
        // Registered: the next Help starts from the map again, the next Hide from an empty total.
        turnActionDraft=emptyTurnActionDraft(entry.turnAction);if(hideStealth)hideStealth.value="";
        await refresh(operation);
      } catch(error) {
        // A definitive rejection needs a new identity; an uncertain acknowledgement keeps it for the retry.
        if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true) turnActionId=newAttackId();
        throw error;
      }
    },{commit:true});
  }
  // Lancia: the tracker casts the spell as the 🪄 menu does (the spell panel, or the cast at once when nothing is asked).
  function askTrackerToLaunch(entry,{requestId=newLaunchId(),ackTimeoutMs=overrides.launchAckTimeoutMs ?? LAUNCH_ACK_TIMEOUT_MS}={}) {
    return new Promise(resolve=>{

      let off=()=>{},timer=null;
      const finish=value=>{clearTimeout(timer);off();resolve(value);};
      const wait=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(null),ackTimeoutMs);};
      off=api.broadcast.onMessage(PC_ATTACK_SPELL_LAUNCH_CHANNEL,event=>{
        const data=event?.data;
        if(data?.requestId!==requestId) return;
        // Accepted: the cast may take its time (a panel to open, a command to commit).
        if(data.type==="launch-accepted") clearTimeout(timer);
        else if(data.type==="launch-result") finish(data);
      }) || (()=>{});
      wait();
      Promise.resolve().then(()=>entry.featureSpell
        ? api.broadcast.sendMessage(PC_ATTACK_SPELL_LAUNCH_CHANNEL,
          {type:"launch",requestId,sourceId,featureSpell:entry.featureSpell},{destination:"LOCAL"})
        : api.broadcast.sendMessage(PC_ATTACK_SPELL_LAUNCH_CHANNEL,
          {type:"launch",requestId,sourceId,actionId:entry.actionId,...(launchSlotLevel(entry)?{slotLevel:launchSlotLevel(entry)}:{})},{destination:"LOCAL"})).catch(()=>finish(null));
    });
  }
  // The tracker hosts the 🪄 routing: no answer, it is closed. Open it and ask again while it loads; a request it never
  // received is lost, never run twice.
  async function launchThroughTracker(entry) {
    const actor=sourceId, options=entry.featureSpell?{requestId:newLaunchId()}:{};
    let result=await askTrackerToLaunch(entry,options);
    if(actor!==sourceId || invalidated) return null;
    if(!result) {
      setStatus(`Apro il tracker per lanciare ${entry.label}…`);
      if(await openTracker().then(()=>true,()=>false)) {
        for(let attempt=0;attempt<TRACKER_OPEN_ATTEMPTS && !result && !invalidated && actor===sourceId;attempt+=1)
          result=await askTrackerToLaunch(entry,options);
      }
    }
    return result;
  }
  // What the tracker did with the spell, in the status bar.
  function launchSummary(entry,result) {
    if(!result) return `Il tracker non risponde: lancia ${entry.label} dal suo menu 🪄.`;
    if(!result.ok) return String(result.message || `${entry.label}: lancio non riuscito.`);
    return result.mode==="review"?(result.message?String(result.message):`${entry.label}: pannello incantesimi aperto.`)
      :result.mode==="executed"?`${entry.label}: lancio registrato.`
      :String(result.message || `${entry.label}: lancio non valido.`);
  }
  async function launchSpell(entry) {
    if(launchBusy || busy || invalidated || entry?.mode!=="launch") return;
    if(typeof api.broadcast?.onMessage!=="function"){setStatus("Lancio non disponibile.","error");return;}
    launchBusy=true;renderLaunch();
    try {
      const actor=sourceId, result=await launchThroughTracker(entry);
      if(invalidated || actor!==sourceId) return;
      setStatus(launchSummary(entry,result),!result?"warn":result.ok && ["review","executed"].includes(result.mode)?"ok":"error");
      if(result?.ok) rememberEntry(entry.key);
    } finally {
      // The cast may have reached the console first (Vampiric Touch: from Lancia to its touch): the form it shows stays.
      launchBusy=false;
      if(launching()) renderLaunch();else render();
    }
  }
  // The title is who acts (D3 of the console's audit); what it does is in the picker, its details in the line under it.
  const actorName=()=>presentation?.item?.name || presentation?.item?.id || "Attacco";
  function renderActorTitle(){
    const title=$("pc-attack-title");
    title.textContent=actorName();
    title.title=title.textContent;
  }
  const plainLabel=text=>String(text || "").replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]+/gu,"").replace(/\s{2,}/g," ").replace(/:\s+/g,": ").trim();
  // Beside the actor's name, when it acts on another's turn: its own turn is the normal case, and needs no word.
  const turnBadge=$("pc-attack-turn");
  const updateCompanion=dedicated?companionPanel($("companion-controls"),documentRef,
    work=>perform(async operation=>{
      const message=await work();
      if (!lifecycle.isCurrent(operation)) return;
      await refresh(operation);
      if (lifecycle.isCurrent(operation)) setStatus(message,"ok");
    }),()=>api.player.getSelection()):null;

  function renderTurnBadge() {
    updateCompanion?.(presentation,busy || launchBusy || invalidated);
    if(!turnBadge) return;
    const order=Array.isArray(presentation?.turnState?.order)?presentation.turnState.order.filter(Boolean):[];
    turnBadge.hidden=!presentation || !order.length || samuraiExtraTurn(presentation.item,presentation.turnState) || !isOffTurn(presentation.turnState,sourceId);
    if(!turnBadge.hidden) {
      const owner=companionOf(presentation.item?.metadata?.[META_KEY])?.sourceId;
      turnBadge.textContent=owner && !isOffTurn(presentation.turnState,owner)?"Turno del Ranger":"Fuori turno";
    }
  }
  // An area in the line under the picker: where its creatures are, its save, what a success and a failure do, once. How to
  // draw it is the tooltip of Disegna, its dice are in the damage's row.
  function areaFacts(attack) {
    const area=attack?.area;
    if(!area) return [];
    const card=attackerCard(),save=pcAttackSaveLabel(attack,card);
    if(attack.monster) return pcAttackMonsterAreaNote(attack,card).split(" · ");
    // A breath weapon: its cone or line; Dragon Fear's roar, the creatures it chooses within 9 m. Acid Spit: its one
    // creature, nothing on a success. The metallic breath: its condition on a failure, no damage.
    if(attack.breath) {
      const onFail=attack.breath.onFail;
      if(attack.breath.featureId===DAWN) return ["Nemici entro 9 m",save,"metà se superato","escludi la copertura totale"];
      if(attack.breath.featureId===BURST) return ["Sfera di raggio 6 m entro 45 m",save,"niente se superato","escludi chi ha copertura totale opaca"];
      return [area.shape==="target"?"Un bersaglio entro 9 m":area.shape==="line"?"Linea di 9 m":area.shape==="sphere"?`Entro 9 m da ${presentation.item?.name || "l'attaccante"}, solo quelle che scegli`:"Cono di 4,5 m",save,
        onFail?`chi fallisce è ${onFail.condition.toLowerCase()}${onFail.when?` ${onFail.when}`:""}`:attack.breath.half===false?"niente se superato":"metà se superato",
        ...(onFail?.note?[onFail.note]:[])];
    }
    return [area.manual?"Linea di 9 m":`Entro 1,5 m da ${presentation.item?.name || "l'attaccante"}${area.chosen?", solo quelle che scegli":", alleati compresi"}`,save];
  }
  function renderHeader() {
    renderMonk();
    const action=presentation?.action,attack=resolved();
    renderActorTitle();
    // The line under the picker: never what it already says, the entry's name, its tab, its level. When it says none of
    // them, the cantrip or spell chosen, not the action that records it; nothing else, the rest is above the damage.
    const named=attack?.cantrip?.name || attack?.spell?.name || "";
    // A saving throw cantrip names its save (and the actor's DC) instead of a range.
    const saveLabel=pcAttackSaveLabel(attack,presentation?.item?.metadata?.[META_KEY]?.initiativeCard);
    const area=areaFacts(attack);
    // A short part keeps its words together: the line wraps between parts, never in «TS Destrezza (CD 14)» or «Ricarica 5–6»,
    // and the dot stays at the end of the line, never at the start of the next.
    const line=parts=>presentation?parts.filter(Boolean).map(part=>part.length<=30?part.replace(/ /gu,"\u00a0"):part).join("\u00a0· "):"";
    const subtitleEl=$("pc-attack-subtitle");
    const weaponRollBonus=!attack?.cantrip && !attack?.spell && !attack?.area && !saveLabel && pcAttackOutcomesFor(attack).includes("miss")
      ? pcAttackRollBonus(attack,presentation?.item?.metadata?.[META_KEY]?.initiativeCard) : null;
    const isSingleWeaponStrip=!pickerNamesEntry && !attack?.cantrip && !attack?.spell && !attack?.area && !!action;
    if(isSingleWeaponStrip) {
      subtitleEl.dataset.weaponStrip="true";
      const badge=createAttackBadge(attackKindOf(currentEntry(),attack),documentRef);
      const stripBody=node("span","","weapon-strip-body");
      const meta=node("span","","weapon-strip-meta");
      const rangeWord=RANGE_LABELS[attack?.range] || "";
      if(rangeWord) meta.append(node("span",rangeWord));
      if(Number.isInteger(weaponRollBonus)) {
        if(rangeWord) meta.append(node("span","·"));
        meta.append(node("span",`${weaponRollBonus>=0?"+":"−"}${Math.abs(weaponRollBonus)} al tiro`,"weapon-strip-bonus"));
      }
      stripBody.append(node("span",plainLabel(action.label),"weapon-strip-name"),...(meta.children.length?[meta]:[]));
      subtitleEl.replaceChildren(badge,stripBody);
    } else {
      delete subtitleEl.dataset.weaponStrip;
      subtitleEl.textContent=pickerNamesEntry?"":line([named || action?.label,...(attack?.cantrip?["Trucchetto"]:[]),...(attack?.spell?[`Incantesimo di ${attack.spell.level}° livello`]:[])]);
    }
    const hideWeaponBonusTag=isSingleWeaponStrip || pickerNamesBonus;
    // What the roll needs, right above the damage it leads to (omitting range/bonus already shown in the weapon strip or selector).
    if(attackFacts) attackFacts.textContent=line([...(area.length?area:[saveLabel || (attack?.spell?.delivery==="auto"?"Senza tiro per colpire":(pickerNamesRange || isSingleWeaponStrip)?"":RANGE_LABELS[attack?.range]) || ""]),
      ...(attack && pcAttackOutcomesFor(attack).includes("miss") && !attackAdvantageBlock(targetById(draft?.targetId)) && aimReady(presentation?.item,currentInitiativeTurnKey(presentation?.turnState))
        ? ["Vantaggio · Mira Stabile"] : []),
      ...(attack?.range==="melee" && !saveLabel && !attack?.area && !attackAdvantageBlock(targetById(draft?.targetId)) &&
        presentation?.item?.metadata?.[META_KEY]?.conditions?.instances?.some(c=>c.active!==false && c.effectId===SHADOW_STEP)
          ? ["Vantaggio · Passo dell’Ombra"] : []),
      ...(hideWeaponBonusTag?[]:pcAttackSpellBonusTags(attack,presentation?.item?.metadata?.[META_KEY]?.initiativeCard)),
      ...(hideWeaponBonusTag?[]:pcAttackWeaponBonusTags(attack,presentation?.item?.metadata?.[META_KEY]?.initiativeCard)),
      // A monster's attack: its bonus, reach or range, recharge and uses, as its stat block prints them; the uses left and a
      // recharge already used from the actor's resources.
      ...pcAttackMonsterTags(attack,presentation?.item?.metadata?.[META_KEY]?.classFeatureState?.resources || {}).filter(tag=>!(hideWeaponBonusTag && /^[+−-]\d+\s+al tiro$/u.test(tag)))]);
    // A cantrip or a mode changed here can turn an attack roll into a save: the line under the target follows.
    renderTargetFacts();
  }
  // Mirror Image on the target of an attack roll (lotto C): the d20 to aim at a duplicate; a hit on one destroys it
  // with the spell's own action, and the attack is not recorded on the caster.
  function renderMirrorImage() {
    if(!mirrorBox) return;
    const roll=!!draft && !isArea() && pcAttackOutcomesFor(resolved()).includes("hit");
    const state=roll && draft.targetId?mirrorImageState(targetById(draft.targetId)):null;
    mirrorBox.hidden=!state;
    if(!state) return;
    mirrorNote.textContent=mirrorImageShortNotice(state);
    mirrorNote.title=mirrorImageNotice(state);
    mirrorHit.disabled=busy || mirrorBusy;
    mirrorHit.dataset.instanceId=state.instanceId;
  }
  mirrorHit?.addEventListener("click",async()=>{
    const instanceId=mirrorHit.dataset.instanceId || "";
    if(!instanceId || mirrorBusy) return;
    mirrorBusy=true;renderMirrorImage();
    const operation=lifecycle.capture();
    try {
      const {runSpellInstanceAction}=await import("./spellInstanceActionRunner.js");
      const result=await runSpellInstanceAction({instanceId,actionId:MIRROR_IMAGE_DESTROY_ACTION_ID,operation,isCurrent:()=>lifecycle.isCurrent(operation)});
      if(!lifecycle.isCurrent(operation)) return;
      if(result.status==="executed") setStatus("Duplicato distrutto: il caster non subisce l'attacco. Annulla dalla Cronologia.","ok");
      else setStatus(String(result.errors?.[0]?.message || "Duplicato non registrato."),"error");
    } catch(error) {
      if(lifecycle.isCurrent(operation)) setStatus(String(error?.message || error),"error");
    } finally {
      mirrorBusy=false;
      scheduleRefresh();
    }
  });
  // CAP-REACTION: the target's Sanctuary, the retaliation of its shield on a hit, the reactions it can still cast.
  function renderTargetReactions() {
    reactionPrompt.update(reactionPromptContext());
    if(!reactionsBox) return;
    const attack=typedAttack(),target=!isArea() && draft?.targetId?targetById(draft.targetId):null;
    renderAttackReactions(reactionsBox,{
      target,attacker:presentation?.item || null,turnState:presentation?.turnState,majestyInPreview:true,items:[...(presentation?.targets || []),...(presentation?.item?[presentation.item]:[])],
      attack:{roll:pcAttackOutcomesFor(resolved()).includes("hit"),melee:resolved()?.range==="melee",outcome:draft?.outcome || "",
        damageTypes:(attack?.components || []).map(component=>component.type)},
    },{busy:busy || reactionsBusy,retaliate:retaliateOnAttacker,cast:castTargetReaction,majesty:resolveMajesty,natureSanctuary:resolveNatureSanctuary,compact:true});
  }
  async function resolveNatureSanctuary(row,success) {
    if(reactionsBusy || busy || row.attackerId!==presentation?.item?.id || row.targetId!==draft?.targetId) return;
    if (!success) {
      outcomes.querySelector('[data-outcome="miss"]')?.click();
      setStatus("TS fallito. Cambia bersaglio o registra il mancato.");
      return;
    }
    reactionsBusy=true;renderTargetReactions();
    try {
      const {recordNatureSanctuary}=await import("./attackReactionsRuntime.js");
      setStatus(await recordNatureSanctuary(row),"ok");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  async function resolveMajesty(row,success) {
    if(reactionsBusy || busy || row.attackerId!==presentation?.item?.id || row.bardId!==draft?.targetId) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const {recordMajestySave}=await import("./attackReactionsRuntime.js");
      const message=await recordMajestySave(row,success);
      setStatus(success?message:"");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  async function retaliateOnAttacker(row,amount) {
    if(reactionsBusy || !presentation?.item) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const {applyRetaliationDamage}=await import("./attackReactionsRuntime.js");
      const result=await applyRetaliationDamage({attackerId:presentation.item.id,amount,type:row.type,label:row.label});
      setStatus(result.message,result.ok?"ok":"error");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  // Avvisi di reazione (lot R1): the draft's events as the reactions under the target read them (one target, an outcome that
  // allows a reaction); a hit is also a damage. The prompt shows the reactions of the lots wired, and writes nothing.
  // The spell readied from the Azioni tab is cast now (decision P9 of docs/STUDIO_AZIONI_DI_TURNO.md): Counterspell may
  // answer it, in the reaction box, before Prepara.
  function readyHoldPromptEvent() {
    const entry=currentEntry();
    if(!presentation || entry?.mode!=="turn-action" || entry.turnAction!=="ready" || turnActionDraft.readyMode!=="spell") return null;
    const row=readiableSpells().find(spell=>spell.spellId===turnActionDraft.readySpellId);
    if(!row) return null;
    return [{trigger:"spell-cast",casterId:presentation.item?.id || sourceId,spellId:row.spellId,spellName:row.label,
      spellLevel:readySlotChoice(row).slotLevel ?? row.level,spellTargetIds:[]}];
  }
  function reactionPromptEvent() {
    const hold=readyHoldPromptEvent();
    if(hold) return hold;
    // Lot R3b-4: an area attack, the creatures with a save outcome (a save, no attack roll).
    if(presentation && draft && !launching() && isArea()) {
      const targetIds=areaMembers().filter(member=>!member.sculpted && ["failed","passed"].includes(member.outcome)).map(member=>member.item.id);
      if(!targetIds.length) return null;
      const attack=resolved();
      return [{trigger:"damage",attackerId:presentation.item?.id || sourceId,targetIds,range:attack?.range==="melee"?"melee":attack?.range==="ranged"?"ranged":"",
        attackRoll:false,critical:false,damageTypes:(attack?.components || []).map(component=>component.type)}];
    }
    if(!presentation || !draft || launching() || isArea() || !draft.targetId) return null;
    const outcome=draft.outcome,hit=outcome==="hit" || outcome==="critical";
    if(!outcome) {
      if (!resolved() || !pcAttackOutcomesFor(resolved()).includes("miss")) return null;
      const original=resolved();
      return [{trigger:"targeted",attackerId:presentation?.item?.id || sourceId,targetIds:[draft.targetId],attackRoll:true,
        range:original.range,reachFeet:original.reachFeet,rangeFeet:original.rangeFeet}];
    }
    if(!hit && outcome!=="failed" && outcome!=="passed" && outcome!=="miss") return null;
    const attack=resolved(),range=attack?.range==="melee"?"melee":attack?.range==="ranged"?"ranged":"";
    const base={attackerId:presentation.item?.id || sourceId,targetIds:[draft.targetId],range,reachFeet:attack?.reachFeet,weaponAttack:rangedWeapon(attack),attackRoll:pcAttackOutcomesFor(attack).includes("miss"),
      ...(draft.naturalHit?.id===draft.targetId && draft.naturalHit.actionId===actionId?{attackTotal:draft.naturalHit.total}:{}),
      ignoreCover:ignoresAttackCover(attack,presentation.item),
      critical:outcome==="critical",damageTypes:(typedAttack()?.components || []).map(component=>component.type)};
    // Lot R3c: a miss allows the reactions after it (Riposte), shown once Registra is applied.
    if(outcome==="miss") return [{...base,trigger:"miss"}];
    return [...(hit?[{...base,trigger:"hit"}]:[]),{...base,trigger:"damage"}];
  }
  function reactionPromptContext() {
    return {event:reactionPromptEvent(),
      followKey:JSON.stringify([sourceId,currentInitiativeTurnKey(presentation?.turnState),draft?.attackInstanceId,draft?.targetId,currentEntry()?.key,
        presentation?.item?.metadata?.[META_KEY]?.pcAttackState?.lastAttack?.attackInstanceId]),
      items:[...(presentation?.targets || []),...(presentation?.item?[presentation.item]:[])],
      state:presentation?.turnState || null,draftKey:draft?.attackInstanceId || "",distance:reactionDistance,
      skip:(draft?.damageReactions || []).map(row=>row.key),monsterReactions:reactionMonsters};
  }
  function showAttackEvents(context,result) {
    const {items,state,followKey}=reactionPromptContext();
    const expectedTurn=currentInitiativeTurnKey(context.state);
    if(expectedTurn!==currentInitiativeTurnKey(state)) return;
    const rows=result.rows || (result.hpChange?[{id:result.target?.id,...result.hpChange}]:[]);
    const confirmedDamage=rows.filter(row=>row.before>0 && row.after===0).map(row=>row.id);
    const event=context.event?.map(entry=>result.duplicate?entry:{...entry,confirmedDamage,attackInstanceId:result.attackInstanceId,expectedTurn});
    reactionPrompt.showAfter({...context,event,items,state,followKey});
  }
  async function useReactionPrompt(candidate) {
    if(candidate.flow==="pact" || candidate.flow==="trinket") {
      const operation=lifecycle.capture(),expectedTurn=candidate.expectedTurn;
      try {
        const runtime=overrides.featureRuntime || await import("./classFeatureRuntime.js");
        if(!lifecycle.isCurrent(operation)) return;
        if(candidate.flow==="trinket") await runtime.changeTrinket(candidate.reactorId,{
          action:"capture",targetId:candidate.protectedId,attackerId:candidate.attackerId,attackInstanceId:candidate.attackInstanceId,sceneEpoch:operation.epoch,expectedTurn});
        else await runtime.resolvePactIntervention({sourceId:candidate.reactorId,featureId:candidate.featureId,
          targetId:candidate.targetIds[0],linkedId:candidate.protectedId,meters:candidate.meters,
          attackerId:candidate.attackerId,attackInstanceId:candidate.attackInstanceId,sceneEpoch:operation.epoch,expectedTurn});
        if(lifecycle.isCurrent(operation)) {setStatus(candidate.label+" · confermato.","ok");scheduleRefresh();}
      } catch(error) {
        if(lifecycle.isCurrent(operation)) setStatus(error.message,"error");
        throw error;
      }
      return;
    }
    if(candidate.flow==="counterspell") return useHoldCounterspell(candidate);
    if(candidate.flow==="modifier") return addDamageReaction(candidate);
    if(candidate.flow==="activate-feature") return activateReactionFeature(candidate);
    if(candidate.flow==="off-turn-attack") return useReactionPromptAttack(candidate);
    if(candidate.flow==="use-feature" || (candidate.flow==="note" && candidate.featureId)) return useReactionPromptFeature(candidate);
    if(candidate.flow==="monster-cast" || candidate.flow==="monster-form") return useMonsterReaction(candidate);
    await castTargetReaction({spellId:candidate.spellId,direct:candidate.flow==="cast-spell",variant:candidate.variant || "",
      targetIds:candidate.targetIds || [],casterId:candidate.reactorId});
  }
  // Counterspell against the spell readied here (P9): its popup, as the spell panel opens it, which casts it with the
  // reactor's slot and reaction. The hold waits for the GM: countered, nothing is prepared; otherwise Prepara.
  async function useHoldCounterspell(candidate) {
    const row=readiableSpells().find(spell=>spell.spellId===turnActionDraft.readySpellId);
    if(!row) return;
    const {openCounterspellPopover}=await import("./counterspellLauncher.js");
    await openCounterspellPopover({sourceId:candidate.reactorId,targetId:presentation?.item?.id || sourceId,spellId:row.spellId,
      spellLevel:readySlotChoice(row).slotLevel ?? row.level,requestId:`counterspell:${newAttackId()}`});
    reactionPrompt.dismiss();
    setStatus(`Controincantesimo di ${candidate.reactorName}: se annulla ${row.label}, non preparare niente; altrimenti premi Prepara.`,"warn");
  }
  // Lot R3b: a damage reaction becomes a line on the draft; nothing is written until Registra.
  function addDamageReaction(candidate) {
    if(!draft) return;
    draft.damageReactions=Array.isArray(draft.damageReactions)?draft.damageReactions:[];
    if(!draft.damageReactions.some(row=>row.key===candidate.key)) draft.damageReactions.push({key:candidate.key,reactionId:candidate.reactionId,
      reactorId:candidate.reactorId,reactorName:candidate.reactorName,featureId:candidate.featureId,label:candidate.label,
      ...bastionFields(candidate),
      targetId:candidate.protectedId || draft.targetId,protectedName:candidate.protectedName || "",amount:candidate.reactionId==="projected-ward"?candidate.amount:"",slotLevel:""});
    damageReactionsSignature="";renderState();
    const row=draft.damageReactions.find(entry=>entry.key===candidate.key);
    if (!candidate.wardId && (!damageReactionsBox || damageReactionMissing(row))) {
      setStatus(`${candidate.label} di ${candidate.reactorName}: ${damageReactionMissing(row)?"scrivi la riduzione sotto il danno; ":""}Registra spende la reazione.`,"ok");
    }
    damageReactionsBox?.querySelector?.("input,select")?.focus?.();
  }
  // Lot R3b, Tomb of Levistus (decision E6): the feature's own activation, before Registra (its temporary hit points and
  // vulnerability); the console reads the target again.
  async function activateReactionFeature(candidate) {
    if(reactionsBusy) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const {activateClassFeature}=await import("./classFeatureRuntime.js");
      const rollReaction=["war-blessing","cosmic-omen","bend-luck"].includes(candidate.reactionId);
      if (rollReaction && (!draft || draft.outcome || draft.targetId!==candidate.protectedId || sourceId!==candidate.targetIds[0]))
        throw new Error("Attacco cambiato o esito già noto.");
      await activateClassFeature({sourceId:candidate.reactorId,featureId:candidate.featureId,
        ...(rollReaction?{mode:"attack-roll",targetIds:[sourceId]}:{})});
      setStatus(`${candidate.reactorName} · ${candidate.label}: attivata. ${candidate.rule}`,"ok");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  // Lot R3c: an attack with the reaction (Riposte, Retaliation, Giant Killer): the attacker selected on the map, the
  // console passes to the reacting creature off turn, as "⇄ Agisci con" does; the attack registered spends the reaction.
  async function useReactionPromptAttack(candidate) {
    if(busy || launchBusy) return;
    const attackerId=(candidate.targetIds || [])[0];
    if(attackerId) await Promise.resolve(api.player?.select?.([attackerId],true)).catch(()=>{});
    switchActor(candidate.reactorId,candidate.reactorName,{offTurn:true,vengeance:candidate.reactionId==="soul-vengeance"?attackerId:"",giantKiller:candidate.reactionId==="giant-killer"?attackerId:"",retaliation:candidate.reactionId==="berserker-retaliation"?attackerId:""});
  }
  // Lot R3a: a class feature that changes the outcome (a bonus to the AC, a critical made a hit, the attacker's reroll):
  // its use and the reaction through the existing flows (reactionFeatureRuntime.js); the GM changes the outcome, except
  // Sentinel at Death's Door, which makes the critical a hit here.
  // 27/11 (the Wizard of Wines): a monster's reaction that casts a spell on it or gives it a form, from the prompt. The GM
  // then checks the roll against its new AC, as with Shield.
  async function useMonsterReaction(candidate) {
    if(reactionsBusy) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const runtime=await import("./monsterReactionRuntime.js");
      const label=String(candidate.label || "").replace(/\s*\([^()]*\)\s*$/u,"");
      const result=candidate.flow==="monster-cast"
        ?await runtime.castMonsterReactionSpell({casterId:candidate.reactorId,spellId:candidate.spellId,slotLevel:candidate.slotLevel || 0,
          noConcentration:candidate.noConcentration===true,free:candidate.free===true,label})
        :await runtime.assumeMonsterForm({sourceId:candidate.reactorId,formName:candidate.formName,minutes:candidate.minutes || 1,label});
      setStatus(result.ok && candidate.timing==="before" && !result.panel?`${result.message} Se il tiro non arriva alla CA nuova, segna Mancato.`:result.message,result.ok?"ok":"warn");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  async function useReactionPromptFeature(candidate) {
    if(reactionsBusy) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const {useReactionFeature,useRedirect}=await import("./reactionFeatureRuntime.js");
      const cloud=candidate.reactionId==="cloud-rune";
      const charm=candidate.reactionId==="instinctive-charm";
      const misdirect=charm || candidate.reactionId==="misdirection";
      const tide=candidate.reactionId==="stand-against-the-tide";
      if(cloud || misdirect || tide || candidate.reactionId==="redirect-attack") {
        const from=cloud?candidate.protectedId:candidate.reactorId, outcome=draft?.outcome;
        if(!draft || (misdirect?!!outcome:cloud?!["hit","critical"].includes(outcome):outcome!=="miss") || draft.targetId!==from || (!(charm && candidate.charmSave==="passed") && !targetById(candidate.redirectId)))return;
        const current=draft;
        const result=await useRedirect(candidate,api);
        if(!result.ok){setStatus(result.message,"error");return;}
        if(current!==draft || draft.targetId!==from || draft.outcome!==outcome){
          setStatus("Reazione spesa, attacco cambiato. Controlla la cronologia.","warn");return;
        }
        if (charm && candidate.charmSave==="passed") {
          setStatus("TS superato. Attaccante immune fino al riposo lungo del Mago.","ok");return;
        }
        // Keep the choice while the reaction write refreshes the map's still-selected original target.
        draft.targetId=candidate.redirectId;
        draft.redirected=true;
        result.confirmRedirect?.(draft.targetId);
        if (tide) {
          delete draft.focus;delete draft.missedTotal;delete draft.duelist;delete draft.stroke;
          delete draft.foeSlayer;delete draft.missVisual;
          if(natural)natural.value="";
        }
        const normal=cloud && outcome==="critical" && fungalCriticalGuard(targetById(draft.targetId));
        draft.outcome=misdirect || tide?"":cloud?(outcome==="critical"?"critical":""):"hit";
        if(normal) draft.outcome="hit";
        draft.ignored=[];draft.reapplied=[];
        draft.damageReactions=[];
        if(draft.focus)draft.focus.target=draft.targetId;
        if(draft.duelist)draft.duelist.targetId=draft.targetId;
        renderOutcomes();renderDamage();renderLive();renderMirrorImage();
        if (tide) {
          setStatus("Opporsi alla Marea · reazione spesa. Ripeti il tiro contro il nuovo bersaglio.","ok");return;
        }
        if (misdirect) {
          setStatus(charm?"Fascino Istintivo · risolvi l’attacco sul nuovo bersaglio.":"Fuorviare · reazione spesa. Risolvi il tiro contro la creatura che dava copertura.","ok");return;
        }
        if (cloud) {
          setStatus(normal ? FUNGAL_HIT : "Runa delle Nuvole · usa lo stesso tiro contro la CA del nuovo bersaglio.","ok");return;
        }
        setStatus("Deviazione · spesi 1 ki e reazione. Registra il colpo sul nuovo bersaglio.","ok");return;
      }
      if (["warding-flare","hawk-spirit"].includes(candidate.reactionId) && (!draft || draft.targetId!==candidate.protectedId || draft.outcome || sourceId!==candidate.targetIds[0]))
        throw new Error("Bersaglio cambiato o esito già noto.");
      if (candidate.reactionId==="shadowy-dodge" && (!draft || draft.targetId!==candidate.reactorId || draft.outcome))
        throw new Error("Bersaglio cambiato o esito già noto.");
      const double=candidate.reactionId==="illusory-self";
      if (double && (!draft || draft.targetId!==candidate.reactorId || draft.outcome))
        throw new Error("Bersaglio cambiato o esito già noto.");
      const pendingAttack=draft;
      const sentinel=candidate.reactionId==="sentinel-at-deaths-door";
      if (sentinel && (draft?.targetId!==candidate.protectedId || draft?.outcome!=="critical"))
        throw new Error("Critico o bersaglio cambiato.");
      const defense=candidate.reactionId==="glorious-defense";
      if (defense && (draft?.targetId!==candidate.protectedId || draft?.outcome!=="hit"))
        throw new Error("Il bersaglio o l’esito di Difesa Gloriosa è cambiato.");
      const result=await useReactionFeature({sourceId:candidate.reactorId,featureId:candidate.featureId,
        ...(double?{expectedTurn:candidate.expectedTurn}:{}),
        monster:candidate.source==="monster",label:candidate.label,visualTargetIds:reactionVisualTargetIds(candidate,sourceId),
        ...(defense?{glory:{protectedId:candidate.protectedId,attackerId:sourceId,total:candidate.attackTotal ?? null,
          ignoreCover:candidate.ignoreCover===true}}:{}),
        tailRoll:candidate.tailRoll,tailTotal:draft?.outcome==="critical"?null:candidate.tailTotal,
        wrath:candidate.wrath,protectedId:candidate.protectedId,
        stormChoice:candidate.stormChoice,stormSave:candidate.stormSave,
        violentDamage:candidate.violentDamage,violentSave:candidate.violentSave});
      if(!result.ok){setStatus(result.message,"error");return;}
      if (double) {
        if (draft!==pendingAttack || draft.targetId!==candidate.reactorId || draft.outcome) {
          setStatus("Sosia usato. L’attacco è cambiato, verifica l’esito.","error");return;
        }
        draft.outcome="miss";
        renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
        setStatus("Il colpo manca il Mago. Il sosia scompare.","ok");return;
      }
      if (sentinel && (draft!==pendingAttack || draft?.targetId!==candidate.protectedId || draft?.outcome!=="critical")) {
        setStatus("Reazione spesa. Verifica il critico sul bersaglio originario.","error");
        return;
      }
      if (defense && (draft!==pendingAttack || draft?.targetId!==candidate.protectedId || draft?.outcome!=="hit")) {
        setStatus(result.message+" · Bersaglio o esito cambiato. Verifica al tavolo.","warn");return;
      }
      if (defense) draft.gloryCounter=result.counter;
      if (candidate.tailRoll && (draft!==pendingAttack || draft?.targetId!==candidate.reactorId)) {
        setStatus(result.message+" · Bersaglio cambiato, verifica l’esito.","warn");return;
      }
      if(draft) draft.missVisual=reactionMissVisual(candidate) || draft.missVisual;
      if (result.missed && draft?.outcome==="hit") {
        draft.outcome="miss";
        renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();
      }
      const downgrade=reactionTriggerEntry(candidate.reactionId)?.effect?.kind==="downgrade-critical" && draft?.outcome==="critical";
      if(downgrade){if(draft.assassin)draft.assassin.negated=true;draft.outcome="hit";renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();}
      // After the damage or the miss (lot R3c): the rule, its dice and save are rolled at the table.
      if (defense) {setStatus(candidate.reactorName+" · "+result.message,"ok");return;}
      const said=candidate.wrath || candidate.tailRoll || candidate.stormChoice || candidate.violentSave?result.message:downgrade?"Il critico diventa Colpito.":candidate.timing==="after"?candidate.rule:`${reactionPromptEffectText(candidate,reactionPromptContext().items)}.`;
      setStatus(`${candidate.reactorName} · ${candidate.label}: reazione segnata. ${said}`,"ok");
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  async function castTargetReaction(offer) {
    const targetId=offer.casterId || draft?.targetId;
    if(reactionsBusy || !targetId) return;
    reactionsBusy=true;renderTargetReactions();
    try {
      const {castReactionSpell,openReactionSpellPanel}=await import("./attackReactionsRuntime.js");
      if(offer.direct) {
        const result=await castReactionSpell({spellId:offer.spellId,casterId:targetId});
        setStatus(result.ok?"Scudo lanciato: +5 CA. Se il tiro non arriva alla CA + 5, segna Mancato.":result.message,result.ok?"ok":"warn");
      } else await openReactionSpellPanel({spellId:offer.spellId,casterId:targetId,targetIds:offer.targetIds || [],variant:offer.variant || ""});
    } catch(error) {setStatus(String(error?.message || error),"error");}
    finally {reactionsBusy=false;renderTargetReactions();scheduleRefresh();}
  }
  // A target's menu: the creature on its button, one row each with its hit points on the right. The select behind it stays
  // the one place the choice is read from. Built again only when something in it changes: a live update leaves it open.
  function renderTargetMenu(control,button,menu,value,disabled,choose) {
    if(!button || !menu) return;
    // Each creature's AC beside its hit points (a form's while it lasts), so the menu compares the targets.
    const choices=[{id:"",name:"—",hp:"",buttonHp:"",hpState:null,title:""},...presentation.targets.map(item=>{
      const parts=bossTargetParts(item);
      const meta=item?.metadata?.[META_KEY] || {};
      const ac=transformationArmorClassView(meta.initiativeCard || {},meta).armorClass;
      const hpState=hpRatioState(meta.hp,meta.hpMax,meta.tempHp);
      // The open menu compares the targets' AC; the closed button shows only the hit points (30/11) with color and thin bottom HP bar.
      return {id:item.id,...parts,hp:[Number.isFinite(ac)?`CA ${ac}`:"",parts.hp].filter(Boolean).join(" · "),buttonHp:parts.hp,hpState,title:bossTargetLabel(item)};
    })];
    const signature=JSON.stringify(choices);
    if(menu.dataset.signature!==signature) {
      const focused=control.isOpen()?documentRef.activeElement?.dataset?.targetId:undefined;
      menu.dataset.signature=signature;
      menu.replaceChildren(...choices.map(choice=>{
        const row=node("button","","picker-row");row.type="button";row.dataset.targetId=choice.id;row.title=choice.title;
        const hpEl=choice.hp?node("span",choice.hp,"picker-row-hp"):null;
        if(hpEl && choice.hpState) hpEl.dataset.tone=choice.hpState.tone;
        row.append(node("span",choice.name,"picker-row-name"),...(hpEl?[hpEl]:[]));
        row.addEventListener("click",()=>{control.setOpen(false,{focus:true});choose(choice.id);});
        return row;
      }));
      if(focused!==undefined) menu.querySelector(`[data-target-id="${focused}"]`)?.focus?.();
    }
    const chosen=choices.find(choice=>choice.id===(value || "")) || choices[0];
    // A click in flight on the button keeps what it pressed: its content changes only when the choice does.
    if(button.dataset.signature!==JSON.stringify(chosen)) {
      button.dataset.signature=JSON.stringify(chosen);
      const buttonHp=chosen.buttonHp ?? chosen.hp;
      const hpEl=buttonHp?node("span",buttonHp,"picker-row-hp"):null;
      if(hpEl && chosen.hpState) hpEl.dataset.tone=chosen.hpState.tone;
      const bar=createTargetHpBar(chosen.hpState,documentRef);
      button.replaceChildren(node("span",chosen.name,"picker-row-name"),...(hpEl?[hpEl]:[]),node("span","","picker-dropdown-caret"),...(bar?[bar]:[]));
      button.title=chosen.title;
    }
    button.disabled=disabled;
    if(disabled) control.setOpen(false);
    for(const row of menu.querySelectorAll("button")){row.setAttribute("aria-pressed",String(row.dataset.targetId===chosen.id));row.disabled=disabled;}
  }
  function renderTarget() {
    // An area attack replaces the target with the creatures of its area, under its damage (pc-attack.html).
    const area=isArea();
    if(attackView) attackView.dataset.area=String(area);
    if(targetCaption) targetCaption.hidden=area;
    targetSelect.hidden=area || !!targetDropdown;
    if(targetDropdown) targetDropdown.hidden=area;
    if(area) {
      targetControl.setOpen(false);
      lastTargetNotes=[];
      if(t4Pill) renderT4Pill(t4Pill,null,hoverTip,documentRef);
      if(targetCard) targetCard.dataset.t4="false";
    }
    renderArea();
    renderMirrorImage();
    renderTargetReactions();
    if(area){hint.hidden=true;return;}
    const options=[node("option","—")];options[0].value="";
    for(const item of presentation.targets){const option=node("option",bossTargetLabel(item));option.value=item.id;options.push(option);}
    targetSelect.replaceChildren(...options);
    targetSelect.value=draft.targetId || "";
    targetSelect.disabled=busy;
    renderTargetMenu(targetControl,targetButton,targetMenu,draft.targetId,busy,id=>{targetSelect.value=id;chooseTarget();});
    // Nothing selected is the normal start: the fixed row asks for the target. A hint only says what is wrong with the selection.
    const message=draft.targetId || selection.status==="none"?"":pcAttackSelectionHint(selection.status);
    hint.textContent=message;hint.hidden=!message;
    // What the target's state means for this attack (a creature in Dodge, cover): kept in DOM for tests/a11y and delegated to T4 hover.
    const map=draft.targetId && presentation.item?.id && hasCapability("spatialQueries")
      ?{cover:spatial.cover(presentation.item.id,draft.targetId).grade,...spatial.canSee(presentation.item.id,draft.targetId),
        ...(deepFeature(attackerCard(),SCOUT) || gloomFeature(attackerCard(),UMBRAL)?{reverse:spatial.canSee(draft.targetId,presentation.item.id)}:{})}:null;
    const notes=pcAttackTargetNotes({distance:reactionDistance,attack:resolved(),targetItem:targetById(draft.targetId),sourceItem:presentation.item,
      items:[presentation.item,...presentation.targets],map,turnState:presentation.turnState});
    lastTargetNotes=notes;
    if(targetNote) {
      targetNote.textContent=notes.join(" ");targetNote.hidden=!notes.length;
    }
    renderTargetFacts();
  }
  // The «Statblock» tab: a plain copy of the stat block at the bottom of the monster's sheet (pcAttackStatblockCore.js), drawn
  // as the sheet draws it. The form's other parts are hidden by the CSS while it shows (data-statblock on the form).
  function renderStatblock() {
    if(!statblockBox) return;
    const shown=statblockShown && pcAttackHasStatblock(presentation?.item);
    if(form) form.dataset.statblock=String(shown);
    statblockBox.hidden=!shown;
    if(shown){if(turnPill)turnPill.hidden=true;hoverTip.hide();}
    if(!shown) return;
    const lines=pcAttackStatblockLines(monsterView);
    const skills=companionChecks(monsterView,presentation?.item?.metadata?.[META_KEY]);
    if (skills && lines) lines.unshift({kind:"line",label:"Compagno del Ranger · abilità",text:skills});
    const signature=JSON.stringify([presentation?.item?.id || "",lines]);
    if(statblockBox.dataset.signature===signature) return;
    statblockBox.dataset.signature=signature;
    // docs/STUDIO_POPOUT_STATBLOCK.md (D1): the same stat block in a popout of its own, left on the screen.
    const popoutItemId=presentation?.item?.id || "";
    // Only the icon (01/12): the tooltip says what it does.
    const popout=node("button","","statblock-popout-button");
    const popoutIcon=node("img");
    popoutIcon.src=`${import.meta.env?.BASE_URL || "/"}statblock-popout.svg`;popoutIcon.alt="";
    popout.append(popoutIcon);
    popout.type="button";
    popout.title="Statblock a parte: un riquadro da tenere a schermo (si riduce a una pillola)";
    popout.setAttribute("aria-label","Statblock a parte");
    popout.addEventListener("click",()=>{void import("./statblockPopout.js").then(module=>module.openStatblockPopout(popoutItemId))
      .catch(error=>setStatus(String(error?.message || error),"error"));});
    statblockBox.replaceChildren(popout,...(!lines
      ?[node("p",`${platformWords.textMissing}: reimporta il mostro (o aggiungi il suo libro all'archivio).`,"statblock-text-missing")]
      :lines.map(line=>{
        if(line.kind==="title") return node("h4",line.text,"statblock-text-title");
        // The six abilities in a table, as in the books (30/11): the names over the score and modifier.
        if(line.kind==="abilities") {
          const table=node("table","","statblock-abilities");
          const head=node("tr"),body=node("tr");
          for(const row of line.scores){head.append(node("th",row.ability));body.append(node("td",`${row.score} (${row.modifier})`));}
          table.append(head,body);
          return table;
        }
        const paragraph=node("p","",line.kind==="entry"?"statblock-text-entry":"statblock-text-line");
        if(line.label) paragraph.append(node("b",line.kind==="entry"?`${line.label}. `:`${line.label} `));
        paragraph.append(documentRef.createTextNode(line.text));
        return paragraph;
      })));
  }
  const natural=$("natural-roll");
  const extraDie=$("bolster-roll");
  let dieDraft=null,applyingNatural=null;
  const hasBolster=()=>bolstered(presentation?.item?.metadata?.[META_KEY]?.conditions?.instances);
  const optionalDie=()=>hasBolster() ? extraDie?.value : "";
  extraDie?.addEventListener("input",()=>renderTargetFacts());
  const criticalRange=()=>weaponCritical(presentation?.item,resolved(),targetById(draft?.targetId));
  $("natural-apply")?.addEventListener("click",()=>{
    if (!draft || busy || invalidated || !draft.targetId) return;
    if (hasBolster() && !extraDie.checkValidity()) {
      $("natural-note").textContent="Inserisci 1, 2 o 3 oppure lascia vuoto il d3.";
      return;
    }
    const outcome=naturalOutcome(Number(natural.value),{attackerId:sourceId,targetItem:targetById(draft.targetId),
      attackBonus:bolsteredTotal(pcAttackRollBonus(resolved(),attackerCard()),optionalDie()),critical:criticalRange(),ignoreCover:ignoresAttackCover(resolved(),presentation.item)});
    if (!outcome) {
      $("natural-note").textContent=natural.valueAsNumber>=1 && natural.valueAsNumber<=20
        ? "Verifica CA e bonus e scegli l’esito." : "Indica un d20 da 1 a 20.";
      return;
    }
    const hit=outcome==="hit"?{id:draft.targetId,actionId,total:Number(natural.value)+bolsteredTotal(pcAttackRollBonus(resolved(),attackerCard()),optionalDie())}:null;
    applyingNatural=hit;
    try {outcomes.querySelector('[data-outcome="'+outcome+'"]')?.click();}
    finally {applyingNatural=null;}
    natural.value="";
    if (extraDie) extraDie.value="";
    $("natural-note").textContent="";
    renderTargetFacts();
  });
  function renderTargetFacts() {
    if(!targetFacts) return;
    if(natural) {
      const shown=presentation && draft?.targetId && !isArea() && pcAttackOutcomesFor(resolved()).includes("miss") && (criticalRange()<20 || hasBolster());
      $("expanded-critical").hidden=!shown;
      $("bolster-roll-label").hidden=!shown || !hasBolster();
      if (dieDraft!==draft || !shown || !hasBolster() || natural.dataset.target!==draft.targetId) extraDie.value="";
      dieDraft=draft;
      if (shown) $("critical-range").textContent=criticalRange()<20 ? "Critico "+criticalRange()+"–20" : "Critico 20";
      if (!shown || natural.dataset.target!==draft.targetId) {
        natural.value="";
        natural.dataset.target=draft?.targetId || "";
        $("natural-note").textContent="";
      }
    }
    if(!presentation || !draft?.targetId){
      targetFacts.hidden=true;
      if(t4Pill) renderT4Pill(t4Pill,null,hoverTip,documentRef);
      if(targetCard) targetCard.dataset.t4="false";
      return;
    }
    const attack=resolved(),attackerCard=presentation?.item?.metadata?.[META_KEY]?.initiativeCard || {};
    const ability=pcAttackSave(attack);
    const rollsToHit=pcAttackOutcomesFor(attack).includes("miss");
    const attackBonus=bolsteredTotal(pcAttackRollBonus(attack,attackerCard),optionalDie());
    const save=ability?{ability,dc:pcAttackSaveDC(attack,attackerCard)}:null;
    const ignoreCover=ignoresAttackCover(attack,presentation.item);
    const targetItem=targetById(draft.targetId);
    const facts=isArea() || !draft?.targetId?null:pcAttackTargetFacts({attackerId:sourceId,targetItem,
      critical:criticalRange(),ignoreCover,rollsToHit,attackBonus,save});
    targetFacts.hidden=!facts;
    if(!facts) {
      if(t4Pill) renderT4Pill(t4Pill,null,hoverTip,documentRef);
      if(targetCard) targetCard.dataset.t4="false";
      return;
    }
    // Compact single-line target facts (kept in DOM for tests/a11y; hidden visually when T4 pill is active).
    const first=node("span","","target-facts-line");
    first.append(node("span",facts.main,"target-fact"),...(facts.need?[documentRef.createTextNode(" · "),node("span",facts.need,"target-fact need")]:[]));
    targetFacts.replaceChildren(first,...(facts.influence?[node("span",`(${facts.influence})`,"target-facts-line target-fact influence")]:[]));
    const pending=draft,id=draft.targetId;
    const hasCounterBtn=ability && !draft.outcome && counterTarget(targetItem)===sourceId;
    if (hasCounterBtn) {
      targetFacts.append(counterButton(documentRef,id,sourceId,
        ()=>pending===draft && draft.targetId===id && !draft.outcome && !invalidated && !busy,
        ()=>outcomes.querySelector('[data-outcome="passed"]')?.click()));
    }
    const extraAttackNotes=[];
    if(rollsToHit && !attackAdvantageBlock(targetItem) && aimReady(presentation?.item,currentInitiativeTurnKey(presentation?.turnState)))
      extraAttackNotes.push("Vantaggio · Mira Stabile");
    if(attack?.range==="melee" && !ability && !attack?.area && !attackAdvantageBlock(targetItem)
      && presentation?.item?.metadata?.[META_KEY]?.conditions?.instances?.some(c=>c.active!==false && c.effectId===SHADOW_STEP))
      extraAttackNotes.push("Vantaggio · Passo dell’Ombra");
    const markNote=!ability && rollsToHit
      && markDisadvantage(presentation.item,targetItem,presentation.targets || [],reactionDistance);
    if(!ability && rollsToHit)
      for(const note of totemAttackNotes(presentation.item,targetItem,attack.range,presentation.targets,{includeElusive:false})) {
        extraAttackNotes.push(note);
        targetFacts.append(node("span",note,"target-facts-line target-fact influence"));
      }
    const spirit=!attackAdvantageBlock(targetItem) && spiritAdvantage(presentation.item,attack,draft.monkMode);
    if(spirit){extraAttackNotes.push(spirit);targetFacts.append(node("span",spirit,"target-facts-line target-fact influence"));}
    if(presentation.packAdvantage && attack.id==="shadow-hound-bite") {
      extraAttackNotes.push("Vantaggio · Tattiche di Branco");
      targetFacts.append(node("span","Vantaggio · Tattiche di Branco","target-facts-line target-fact influence"));
    }
    if(markNote){extraAttackNotes.push(markNote);targetFacts.append(node("span",markNote,"target-facts-line target-fact influence"));}
    if (ability && (attack.cantrip || (attack.spell && !attack.spell.fromActiveSpell))
      && eldritchMarks(targetItem).some(i=>i.sourceId===presentation.item.id)) {
      extraAttackNotes.push(STRIKE_NOTE);
      targetFacts.append(node("span",STRIKE_NOTE,"target-facts-line target-fact influence"));
    }
    if (ability && (attack.cantrip || attack.spell) && majestySources(targetItem).includes(presentation.item.id)) {
      extraAttackNotes.push(MAJESTY_NOTE);
      targetFacts.append(node("span",MAJESTY_NOTE,"target-facts-line target-fact influence"));
    }
    targetFacts.title=facts.title;
    if(t4Pill) {
      const model=hasCounterBtn?null:targetT4Model({targetItem,facts,targetNotes:lastTargetNotes,extraAttackNotes,
        rollsToHit,attackBonus,critical:criticalRange(),save,ignoreCover,attackerId:sourceId});
      renderT4Pill(t4Pill,model,hoverTip,documentRef);
      if(targetCard) targetCard.dataset.t4=String(Boolean(model));
      if(targetNote) targetNote.dataset.inHover=String(Boolean(model) && !(model?.blockingNotes?.length));
    }
  }
  // The focus follows the GM's own click to what is typed next, never a live update: after an outcome that deals
  // damage, the first damage field still empty; after ticking an extra, its amount.
  function focusDamage() {
    if(!draft || !["hit","critical","failed","passed"].includes(draft.outcome)) return;
    [...damage.querySelectorAll("input")].find(input=>!input.disabled && !input.hidden && input.value==="")?.focus?.();
  }
  // box: the riders' or activations' list; kind: "rider" or "activation" (their data-*-id and data-*-field).
  function focusAmount(box,kind,id) {
    const amount=box.querySelector(`[data-${kind}-id="${id}"]`)?.querySelector(`[data-${kind}-field="amount"]`);
    if(amount && !amount.hidden && !amount.disabled) amount.focus?.();
  }
  // One outcome is no choice (Magic Missile hits without a roll): the console presses it and shows no button, the line above
  // the damage says why, and the GM goes on to the damage.
  function pressOnlyOutcome() {
    const options=isArea()?[]:pcAttackOutcomesFor(resolved());
    const only=options.length===1;
    if(only){focusOnlyOutcome||=!draft.onlyOutcome;draft.outcome=options[0];}
    else if(draft.onlyOutcome) draft.outcome="";
    draft.onlyOutcome=only;
  }
  function renderOutcomes() {
    renderMode();
    pressOnlyOutcome();
    // An area attack has a save for each creature, a spell without a roll nothing to choose: no outcomes to show.
    outcomes.hidden=isArea() || draft.onlyOutcome;
    if(outcomeBlock) outcomeBlock.hidden=outcomes.hidden;
    outcomes.replaceChildren(...pcAttackOutcomesFor(resolved()).map(outcome=>{
      const button=node("button",outcomeButtonLabel(outcome));button.type="button";button.dataset.outcome=outcome;
      button.setAttribute("aria-pressed",String(draft.outcome===outcome));button.disabled=busy;
      button.addEventListener("click",()=>{
        draft.naturalHit=applyingNatural;
        if(outcome!==draft.outcome) delete draft.assassin;
        if(outcome==="critical") delete draft.focus;
        if(outcome!=="hit" && !draft.assassin) delete draft.stroke;
        const normal=outcome==="critical" && fungalCriticalGuard(targetById(draft.targetId));
        draft.outcome=normal?"hit":outcome;
        renderOutcomes();renderDamage();updateWoven();updateRiders();updateActivations();renderState();focusDamage();
        if (normal) setStatus(FUNGAL_HIT,"ok");
      });
      return button;
    }));
  }
  function renderDamage() {
    const attack=typedAttack();
    // A spell with several types (Chromatic Orb): until one is picked, its damage has no type to name.
    const untyped=!!attack?.spell?.types && !attack.spell.types.includes(draft.spell.damageType);
    damage.replaceChildren(...(attack?.components || []).map((component,index)=>{
      const body=node("div","","component-body");
      const typeName=component.id==="charge"?"Carica · "+typeLabel(component.type):untyped?"Danno":typeLabel(component.type);
      // A cantrip's dice follow the character level; a weapon shows the formula written in its quick action.
      const meta=node("div","","component-meta");meta.dataset.damageMeta=component.id;
      body.append(node("span",typeName,"component-title"),meta,...(index===0 && pcAttackMagicToggleable(presentation?.action)?[magicTools()]:[]));
      const input=amountInput(draft.amounts[component.id] ?? "",untyped?"Danni":`Danni ${damageTypeLabel(component.type)}`);input.dataset.damageInput=component.id;
      // No damage to enter on a miss or a passed save (half on a passed save with Potent Cantrip).
      input.disabled=busy || !!draft.outcome && pcAttackDamageFactor(attack,draft.outcome,attackerCard())==="zero";
      input.addEventListener("input",()=>{draft.amounts[component.id]=input.value.trim();renderState();});
      if (index===0) {
        const [curse]=wrathOnHit(presentation.item,targetById(draft.targetId),draft.outcome);
        if (draft.orderRoll?.id!==curse?.id) draft.orderRoll=null;
        if (curse) {
          const label=draft.outcome==="critical" ? "Ira dell’Ordine · 4d8 psichici" : "Ira dell’Ordine · 2d8 psichici";
          const roll=amountInput(draft.orderRoll?.amount || "",label);
          roll.min=draft.outcome==="critical"?"4":"2";
          roll.max=draft.outcome==="critical"?"32":"16";
          roll.disabled=busy || invalidated;
          roll.addEventListener("input",()=>{draft.orderRoll={id:curse.id,amount:Number(roll.value)};renderState();});
          body.append(node("span",label,"component-meta"),roll);
        }
      }
      const command=index===0 && commandStrike(presentation?.item,presentation?.turnState);
      if (command && ["hit","critical"].includes(draft.outcome)) {
        const count=draft.outcome==="critical"?2:1;
        const label="Colpo del Comandante · "+count+"d"+command.sides;
        const roll=amountInput(draft.commandRoll || "",label);
        roll.min=String(count);
        roll.max=String(count*command.sides);
        roll.disabled=busy || invalidated;
        roll.addEventListener("input",()=>{draft.commandRoll=roll.value;renderState();});
        body.append(node("span",label,"component-meta"),roll);
      }
      const thrallBonus=index===0 && thrallDamage(presentation.item,attack);
      if (thrallBonus) body.append(node("div","Servitori Non Morti · +"+thrallBonus+" ai danni. Inserisci il danno senza questo bonus.","component-meta"));
      const revisedBonus=index===0 && revisedWeaponBonus(presentation.item,targetById(draft.targetId),attack);
      if (revisedBonus) body.append(node("div","Nemico Prescelto UA · +"+revisedBonus+" ai danni. Inserisci il danno senza questo bonus.","component-meta"));
      if (index===0 && attack.companionBonus) {
        const primal=companionOf(presentation?.item?.metadata?.[META_KEY])?.mechanics?.companion?.form;
        body.append(node("div",attack.uaDelta!==undefined?"Compagno UA · correzione al tiro "+attack.uaDelta+", +"+attack.companionBonus+" ai danni. Inserisci il danno senza questo bonus.":primal?"Compagno Primordiale · +"+attack.companionBonus+" ai danni. Inserisci il danno senza questo bonus.":
          "Compagno del Ranger · +"+attack.companionBonus+" al tiro e ai danni. Inserisci il danno senza questo bonus.","component-meta"));
      }
      if (index===0 && attack.fightingStyle) {
        const style=fightingStyleDamage(attackerCard(),attack);
        if (style.note) body.append(node("div",style.note+(style.great?"":" ai danni · inserisci il totale senza questo modificatore."),"component-meta"));
        const critical=draft.outcome==="critical";
        if (style.great && (critical || draft.outcome==="hit") && greatWeaponDice(component.formula,critical)) {
          const roll=node("button","Tira con Armi Possenti","mini-button");
          const detail=node("div","","component-meta");
          roll.type="button";
          roll.addEventListener("click",()=>{
            if (busy || invalidated || input.disabled) return;
            const result=rollGreatWeapon(component.formula,critical);
            detail.textContent=result.original.map((n,i)=>n<=2?n+"→"+result.final[i]:n).join(", ")+" · totale "+result.total;
            input.value=String(result.total);
            draft.amounts[component.id]=input.value;
            renderState();
          });
          input.addEventListener("input",()=>{detail.textContent="";});
          body.append(roll,detail);
        }
      }
      return componentRow(null,body,input);
    }),...(attack?.mode?[modeRow(attack)]:[]));
    const spores=symbioticHit(presentation.item,attack,draft.outcome,presentation.turnState?.round);
    if (!spores || draft.symbioticRoll?.id!==spores.id || draft.symbioticRoll?.count!==spores.count)
      draft.symbioticRoll=null;
    if (spores) {
      const label=`Entità Simbiotica · ${spores.count}d6 necrotici`;
      const roll=amountInput(draft.symbioticRoll?.amount || "",label);
      roll.min=String(spores.count);
      roll.max=String(6*spores.count);
      roll.disabled=busy || invalidated;
      roll.addEventListener("input",()=>{draft.symbioticRoll={...spores,amount:Number(roll.value)};renderState();});
      const body=node("div","","component-body");
      body.append(node("span","Entità Simbiotica","component-title"),node("span",spores.count+"d6 necrotici","component-meta"));
      damage.append(componentRow(null,body,roll));
    }
    updateDamageMeta();
    updateMagicToggle();
  }
  // ✦ Magica (lotto M5): on a weapon attack, after the dice of its first damage row; pressed, the card remembers it for the
  // next attacks. Off, the feature that may make this one magical says so beside it. Patched in place by updateMagicToggle.
  function magicTools() {
    const box=node("span","","magic-tools");box.dataset.magicTools="1";
    const button=node("button","✦ Magica","magic-toggle");button.type="button";button.dataset.magicToggle="1";
    button.addEventListener("click",()=>void toggleMagical());
    const hint=node("span","","magic-hint");hint.dataset.magicHint="1";hint.hidden=true;
    box.append(button,hint);
    return box;
  }
  function updateMagicToggle() {
    const button=damage?.querySelector?.('[data-magic-toggle="1"]'),hint=damage?.querySelector?.('[data-magic-hint="1"]');
    if(!button) return;
    const pact=pcAttackPactWeapon(presentation?.action,attackerCard());
    const ki=pcAttackKiWeapon(presentation?.action,attackerCard());
    const arrow=pcAttackMagicArrow(presentation?.action,attackerCard());
    const summoned=shepherdWeapon(presentation?.action,presentation?.item);
    const companion=resolved()?.companionMagic;
    const sacred=consecration();
    const on=!!forged() || !!sacred || summoned || companion || pact || ki || arrow || presentation?.action?.magical===true;
    button.setAttribute("aria-pressed",String(on));
    if (presentation?.action?.wildInfusion) {
      button.disabled=true;
      button.title="Arma Infusa · forza fino al termine dell’Ira.";
      if (hint) {
        hint.textContent="Arma Infusa · leggera, lancio 6/18 m. Torna in mano a fine turno.";
        hint.hidden=false;
      }
      return;
    }
    if (forged()) {
      button.disabled=true;
      button.title="Benedizione della Forgia · arma magica, +1 al tiro per colpire e ai danni."+
        (sacred?" Arma Consacrata · "+(sacred.bonus===null?"aggiungi Carisma al tavolo.":"+"+sacred.bonus+" al tiro per colpire."):"");
      if (hint) { hint.textContent=button.title; hint.hidden=false; }
      return;
    }
    if (sacred) {
      button.disabled=true;
      button.title="Arma Consacrata · magica. "+(sacred.bonus===null
        ?"Carisma assente. Aggiungi al tavolo il modificatore, minimo +1."
        :"+"+sacred.bonus+" al tiro per colpire.");
      if (hint) { hint.textContent=button.title; hint.hidden=false; }
      return;
    }
    if (summoned) {
      button.disabled=true;
      button.title="Evocatore Possente · arma naturale magica.";
      if (hint) { hint.textContent=button.title; hint.hidden=false; }
      return;
    }
    button.disabled=busy || invalidated || companion || pact || ki || arrow || isMissileReturn(presentation?.action?.id);
    button.title=companion?"Addestramento Straordinario · attacchi magici.":arrow?"Freccia Magica · modifica l’arco nella scheda.":ki?(presentation?.action?.kenseiWeapon?"Tutt’Uno con la Lama · arma da kensei magica.":"Colpi Ki Potenziati · colpo senz’armi magico."):pact?"Arma del patto · modifica il legame nella scheda.":on?"Arma magica: supera le difese ai danni non magici. La scheda lo ricorda; clic per toglierlo."
      :"Arma magica? Clic per segnarla: la scheda lo ricorda per i prossimi attacchi.";
    const text=companion || ki || arrow?button.title:pact?pcAttackPactHint(presentation.action,attackerCard(),!!(draft && chosenWeaponCantrip(draft))
      || !!(presentation.turnState?.order?.length && isOffTurn(presentation.turnState,sourceId))):on?"":pcAttackMagicHint(presentation?.action,attackerCard());
    if(hint){hint.textContent=text;hint.hidden=!text;}
  }
  // The card is written at once (a partial save, as the sheet's): the attack in progress keeps its decisions, and every
  // defense the weapon now gets through starts struck through.
  async function toggleMagical() {
    const action=presentation?.action;
    if(!action || forged() || consecration() || pcAttackKiWeapon(action,attackerCard()) || pcAttackPactWeapon(action,attackerCard()) || !pcAttackMagicToggleable(action)) return;
    const magical=action.magical!==true;
    await perform(async operation=>{
      await runtime.setPcAttackActionMagical({sourceId,actionId:action.id,magical});
      if(!lifecycle.isCurrent(operation)) return;
      if(draft) draft.reapplied=[];
      setStatus(magical?`${action.label}: arma magica, la scheda lo ricorda.`:`${action.label}: arma non magica.`,"ok");
      await refresh(operation);
    });
  }
  // The arrow's extra die (Seeking, Piercing): a row of its own under the weapon's.
  function modeRow(attack) {
    const option=modeOptions().find(entry=>entry.id===attack.mode.id);
    const body=node("div","","component-body");
    const meta=node("div","","component-meta");
    meta.textContent=[option?.dice || "",damageTypeLabel(attack.mode.type)].filter(Boolean).join(" ");
    body.append(node("span",attack.mode.label,"component-title"),meta);
    const input=amountInput(draft.modeAmount ?? "",`Danni di ${attack.mode.label}`);input.dataset.modeAmount="1";
    input.disabled=busy;
    input.addEventListener("input",()=>{draft.modeAmount=input.value.trim();renderState();});
    return componentRow(null,body,input);
  }
  // The dice line of each damage row, patched in place: Toll the Dead changes die with the target's hit points.
  function updateDamageMeta() {
    const attack=resolved();
    const spellView=attack?.spell?preview().spell:null;
    for(const component of attack?.components || []) {
      const meta=damage.querySelector(`[data-damage-meta="${component.id}"]`);
      if(!meta) continue;
      // A cantrip's dice follow the character level; a weapon shows the formula written in its quick action.
      const formula=(attack.cantrip?pcAttackCantripDiceFor(attack,presentation.item.metadata?.[META_KEY]?.initiativeCard,targetById(draft.targetId))
        :attack.spell?spellView?.dice || pcAttackSpellDice(getPcAttackSpell(attack.spell.spellId),draft.spell?.slotLevel):component.formula) || "";
      const extra=draft.outcome==="critical"?brutalDice(attackerCard(),attack,component):0;
      const dice=draft.outcome==="critical"?pcAttackCriticalDice(formula,extra):formula;
      const note=extra ? " · Critico Brutale "+(/\d+d\d+/iu.test(formula)?"incluso":"+"+extra+" dadi dell’arma") : "";
      meta.textContent=(formula && draft.outcome==="critical" ? formula+" · critico "+dice : formula)+note;
      const input=damage.querySelector(`[data-damage-input="${component.id}"]`);
      if(input) input.placeholder=amountHint(dice);
      if(input && attack.spell && component.id==="c1") {
        const maximum=draft.outcome!=="miss" && spellView?.maximum;
        input.readOnly=!!maximum;
        input.value=maximum ? String(maximum) : (draft.amounts[component.id] ?? "");
      }
      meta.hidden=!formula && !note;
    }
  }
  // Off turn (another creature's turn, the Lair's, an Epic Action's) an attack is taken with the reaction: a checkbox
  // above Registra, on by default; with the reaction already used, a warning instead (the attack marks nothing).
  function attackReaction() {
    if (counter?.glory || beamProgress()?.continuing) return null;
    if(["ua-coordinated","retaliation","giant-killer","soul-vengeance","slayer-counter","companion"].includes(draft?.monkMode)) return null;
    if(isMissileReturn(presentation?.action?.id) || samuraiExtraTurn(presentation?.item,presentation?.turnState)) return null;
    if(!presentation || !draft || launching() || isArea() || !isOffTurn(presentation.turnState,sourceId)) return null;
    const conditions=presentation.item?.metadata?.[META_KEY]?.conditions;
    const instances={instances:Array.isArray(conditions)?conditions:conditions?.instances || []};
    // A readied action (lot T3): the attack registered with the reaction makes it go off.
    return {blocked:reactionBlocked(instances),used:hasReactionUsed(instances) || reactionBlocked(instances),readied:hasReadiedAction(instances)};
  }
  function renderReaction() {
    if(!reactionRow) return;
    if(presentation?.turnState?.order?.length && !isOffTurn(presentation.turnState,sourceId)) ownTurnSeen=true;
    const reaction=attackReaction();
    if(reaction && ownTurnSeen){ownTurnSeen=false;useReaction=false;reactionSignature="";}
    // Just spent by the attack registered here: the status line says so, the warning waits for the next attack's outcome.
    if(!reaction?.used) reactionSpentBy="";
    const quiet=!!reaction?.used && reactionSpentBy===sourceId && (!draft?.outcome || !!draft.onlyOutcome);
    reactionRow.hidden=!reaction || quiet;
    if(!reaction || quiet){if(draft) {delete draft.vigilant; delete draft.avenger;}reactionSignature="";return;}
    const special=vigilantAvailable(presentation.item,presentation.turnState,resolved());
    if (!special) delete draft.vigilant;
    const escape=!reaction.readied && escapeHorde(targetById(draft.targetId));
    const weapon=resolved();
    const avenger=useReaction && !reaction.used && !reaction.readied && !draft.vigilant && weapon?.range==="melee"
      && !weapon.cantrip && !weapon.spell && !weapon.spellAttack && ["hit","critical"].includes(draft.outcome)
      && getEnabledClassFeatures(attackerCard()).some(f=>f.id===AVENGER);
    if (!avenger) delete draft.avenger;
    const signature=JSON.stringify([reaction.used,reaction.blocked,reaction.readied,useReaction,special,!!draft.vigilant,escape,busy,avenger]);
    if(signature===reactionSignature) return;
    reactionSignature=signature;
    const extra=[];
    if(special) {
      const label=node("label","","reaction-toggle"),box=node("input");
      box.type="checkbox";box.checked=!!draft.vigilant;box.disabled=busy || invalidated;
      box.addEventListener("change",()=>{draft.vigilant=box.checked;reactionSignature="";renderReaction();});
      label.append(box,node("span","Difensore Vigile · opportunità con reazione speciale"));
      extra.push(label);
    }
    if(reaction.used){
      reactionRow.replaceChildren(node("span",reaction.blocked?"Niente reazioni in questo turno.":special?"Reazione ordinaria già usata.":"Reazione già usata in questo round: l'attacco non la segna.","reaction-warning"),...extra);
      return;
    }
    const label=node("label","","reaction-toggle");
    const box=node("input");box.type="checkbox";box.checked=useReaction && !draft.vigilant;box.disabled=busy || invalidated || !!draft.vigilant;
    box.addEventListener("change",()=>{useReaction=box.checked;reactionSignature="";renderReaction();});
    if (avenger) {
      const move=node("label","","reaction-toggle"),check=node("input");
      check.type="checkbox"; check.checked=!!draft.avenger; check.disabled=busy || invalidated;
      check.addEventListener("change",()=>{draft.avenger=check.checked;});
      move.append(check,node("span","Vendicatore Implacabile · muoviti ora fino a metà velocità senza provocare AdO"));
      extra.push(move);
    }
    label.append(box,node("span",reaction.readied?"Usa la reazione (azione preparata)":"Usa la reazione (attacco di opportunità)"));
    if (escape) extra.push(node("span","Sfuggire all’Orda · svantaggio se attacco di opportunità.","damage-reaction-effect"));
    reactionRow.replaceChildren(label,...extra);
  }
  const damageReactionsBox=$("pc-attack-damage-reactions");
  let damageReactionsSignature="";
  function renderDamageReactions() {
    if(!damageReactionsBox) return;
    const rows=activeDamageReactions();
    const offers=bastionOffers(draft && isArea() ? areaMembers().filter(m=>!m.sculpted && ["failed","passed"].includes(m.outcome)).map(m=>m.item)
      : draft?.outcome && draft.outcome!=="miss" ? [targetById(draft.targetId)] : [],rows);
    damageReactionsBox.hidden=!offers.length && !rows.length;
    const signature=JSON.stringify([rows.map(row=>row.key),offers,busy]);
    // Rebuilt only when the lines change: an amount being typed keeps its caret.
    if(signature===damageReactionsSignature) return;
    damageReactionsSignature=signature;
    const lines=rows.map(row=>{
      const entry=reactionTriggerEntry(row.reactionId),effect=entry?.effect || {};
      const line=node("div","","damage-reaction");
      // On another creature (an ally, or a creature of an area): whose damage it changes.
      const on=isDamageRollReaction(row)?" al tiro":row.protectedName && row.protectedName!==row.reactorName?` su ${row.protectedName}`:"";
      const label=node("span",`${row.label} di ${row.reactorName}${on}`,"damage-reaction-label");label.title=entry?.rule || "";
      line.append(label);
      if (row.wardId) bastionInputs(node,line,row,busy,renderState);
      else if(row.reactionId==="projected-ward") line.append(node("span","Fino a "+row.amount+" PF","damage-reaction-effect"));
      else if(effect.kind==="halve") line.append(node("span","danno dimezzato","damage-reaction-effect"));
      else if (effect.acBonusDice) wardingInputs(node,line,row,targetById(row.targetId),busy,()=>{
        if (!line.isConnected) return;
        remove.click();
        outcomes.querySelector('[data-outcome="miss"]')?.click();
        setStatus("Manovra Protettrice spesa. Registra il mancato.","ok");
      },sourceId);
      else if (effect.kind==="transfer") line.append(node("span",row.reactionId==="protective-bond"?"Teletrasporto entro 1,5 m · danni a "+row.reactorName:"danno al Paladino senza altre riduzioni","damage-reaction-effect"));
      else if (effect.kind==="resistance") line.append(node("span","resistenza a questo danno","damage-reaction-effect"));
      else if(Number.isInteger(effect.perSlotLevel)) {
        songDefenseInput(node,line,row,targetById(row.reactorId),busy,effect.perSlotLevel,renderState);
      } else if(row.reactionId==="deflect-missiles" || row.reactionId==="deflect-energy" || row.reactionId==="interception" || row.reactionId==="protective-field" || row.reactionId==="spirit-shield") {
        deflectInputs(node,line,row,targetById(row.reactorId),busy,renderState);
      } else {
        const input=node("input");input.type="number";input.min="0";input.inputMode="numeric";input.value=row.amount;input.disabled=busy;
        input.placeholder=String(entry?.short || "").replace(/^−\s*/u,"");input.setAttribute("aria-label",`Riduzione di ${row.label}`);
        input.addEventListener("input",()=>{row.amount=input.value.trim();renderState();});
        line.append(node("span","−","damage-reaction-effect"),input);
      }
      const remove=setIconContent(node("button","","damage-reaction-remove"),"close.svg");remove.type="button";remove.disabled=busy;
      remove.title=row.wardId?"Annulla riduzione":"Togli la reazione: niente viene speso";remove.setAttribute("aria-label",remove.title);
      remove.addEventListener("click",()=>{draft.damageReactions=(draft.damageReactions || []).filter(other=>other.key!==row.key);damageReactionsSignature="";renderState();});
      line.append(remove);
      return line;
    });
    const caption=rows.some(row=>row.wardId) ? "Riduzioni al danno" : "Reazioni al danno";
    const head=node("div","","damage-reactions-head");
    head.append(node("span",caption,"damage-reactions-title"),node("span",lines.length?"spese con Registra":"disponibili","damage-reactions-sub"));
    damageReactionsBox.replaceChildren(...(lines.length || offers.length?[head]:[]),...lines,
      ...bastionButtons(node,offers,busy,addDamageReaction));
  }
  function renderState() {
    if (status.textContent===FUNGAL_HIT && (draft?.outcome!=="hit" || !fungalCriticalGuard(targetById(draft.targetId))))
      setStatus("");
    renderCharge();
    renderFoe();
    renderSlayer();
    renderAssassin();
    renderAim();
    renderKensei();
    if(modifiersBox) {
      const missRecovery=draft?.outcome==="miss" && ((!aimBox?.hidden) || (!duelist?.parentElement?.hidden) || (!stroke?.parentElement?.hidden) || (legend && !legend.parentElement.hidden));
      modifiersBox.dataset.priority=missRecovery?"top":"";
    }
    if(damageHead) damageHead.hidden=isArea() || !(typedAttack()?.components?.length);
    // As after a click on the outcome, once the fields can take it; only inside a panel already in use: opening on its own,
    // the console must not take the keyboard away from the map.
    if(focusOnlyOutcome && !busy){focusOnlyOutcome=false;if(documentRef.hasFocus?.())focusDamage();}
    renderReaction();
    renderTargetReactions();
    renderDamageReactions();
    // The hit effect follows the outcome, which a click changes without a full render (fase 5, lotto 4).
    renderHitEffect();
    // ✦ Magica follows the card and the busy state, without rebuilding the damage rows (lotto M5).
    updateMagicToggle();
    if(isArea()) return renderAreaState();
    // On a miss the section stays only for the activations used on the roll (a bonus to hit); the extras need a hit,
    // or a passed save that still halves an arrow's damage.
    const damaging=hits(draft.outcome) || (!!resolved()?.saveHalf && draft.outcome==="passed");
    const rollOptions=draft.outcome==="miss" ? activationOptions().filter(option=>option.preRoll) : [];
    const preRollOnMiss=rollOptions.length>0 || (!draft.outcome && activationOptions().some(option=>option.id.endsWith("-fauci-fameliche")));
    const rollCaption=rollOptions.some(option=>option.rollBonus) ? "Tiro per colpire" : "Prima del tiro";
    if(draft.woven?.spellId) renderMonk();
    const countBlade=missedBlade();
    extrasSection.hidden=!damaging && !preRollOnMiss && !countBlade;
    if(!damaging) {
      if(countBlade) updateWoven();
      else if(wovenBox) wovenBox.hidden=true;
      ridersBox.hidden=true;
    }
    extrasBox.hidden=!damaging;addExtra.hidden=!damaging;
    // Activations follow the outcome and the riders chosen (Wrath of the Order, Wails from the Grave).
    updateActivations();
    // The title only over something to title: alone, «+ Danno extra» stays on the damage row (pc-attack.html).
    if(extrasCaption){
      if(!extrasCaptionFused) extrasCaption.textContent=preRollOnMiss?rollCaption:resolved()?.cantrip?.save?"Extra al danno":"Extra al colpo";
      extrasCaption.hidden=(countBlade && !preRollOnMiss) || !preRollOnMiss && !draft.extras.length && !riderOptions().length && !wovenOptions().length && !activationOptions().length;
    }
    const view=preview();
    // In the fixed row, under the total it explains: each defense with what it did to the damage typed. A monster's save on
    // the hit counts in the total and cannot be ignored here: its defense is only said.
    // A magic weapon's (lotto M5): struck through with the reason, a click applies it again to this hit only.
    const magicOffered=pcAttackMagicToggleable(presentation?.action);
    defensesBox.replaceChildren(...view.defenses.map(row=>{
      const chip=node("button",pcAttackDefenseText({...row,...(view.defenseCounts || []).find(entry=>entry.type===row.type),short:true}),"defense-chip");chip.type="button";
      chip.setAttribute("aria-pressed",String(!row.ignored));
      // A feat's (lot F7-2: Elemental Adept, Poisoner): struck through with its name, a click applies it again to this hit.
      // Heavy Armor Master on the target (lot F7-3): its −3 on this nonmagical weapon; a click takes it off for this attack.
      chip.title=row.type===HEAVY_ARMOR_DEFENSE?(row.ignored?"Maestro delle Armature Pesanti tolto da questo attacco: clic per rimetterlo"
        :"Maestro delle Armature Pesanti: −3 ai danni contundenti, perforanti e taglienti di un'arma non magica. Clic per toglierlo da questo attacco (armatura non indossata, arma magica)")
        :row.bypass?(row.ignored?`Superata da ${row.bypass}: clic per applicarla a questo colpo`:`Applicata a questo colpo nonostante ${row.bypass}: clic per toglierla`)
        :row.magic?(row.ignored?"Superata dall'arma magica: clic per applicarla a questo colpo":"Applicata a questo colpo nonostante l'arma magica: clic per toglierla")
        :row.ignored?"Difesa ignorata: clic per applicarla"
        :row.nonmagical?`Vale solo contro danni ${row.nonmagical}: ${magicOffered?"per un'arma magica accendi ✦ Magica; ":""}con un'arma che la supera, clic per ignorarla in questo attacco`
        :"Clic per ignorarla in questo attacco";
      chip.disabled=busy;
      chip.addEventListener("click",()=>{
        if(row.magic || row.bypass) {
          draft.reapplied=row.ignored?[...new Set([...(draft.reapplied || []),row.type])]:(draft.reapplied || []).filter(type=>type!==row.type);
          if(row.ignored) draft.ignored=draft.ignored.filter(type=>type!==row.type);
        } else draft.ignored=row.ignored?draft.ignored.filter(type=>type!==row.type):[...draft.ignored,row.type];
        renderState();
      });
      return chip;
    }),...(view.hitEffectCounts || []).map(row=>node("small",damageDefenseCount(row),"defense-note")));
    total.replaceChildren();total.title=view.ready?"":view.blocker;total.dataset.kind="";
    if(view.ready) {
      const targetItem=targetById(draft.targetId);
      const targetName=targetItem?.name || "";
      if(draft.outcome==="miss" || !view.hp) {
        if(targetName) total.append(node("span",targetName,"total-target"),node("span"," · "));
        total.append(node("strong",String(draft.outcome==="miss"?0:view.total)),node("span"," danni"));
      } else {
        const row=node("span","","total-hp-row");
        if(targetName) row.append(node("span",targetName,"total-target"),node("span"," · ","sr-only"));
        const strong=node("strong",String(view.total),"total-dmg");
        if(view.total>0) strong.dataset.neg="true";
        row.append(strong,node("span"," danni · PF ","sr-only"));
        const hpMax=targetItem?.metadata?.[META_KEY]?.hpMax;
        const deltaBar=createDeltaHpBar(hpDeltaBarState(view.hp.before,view.hp.after,hpMax),documentRef);
        if(deltaBar) row.append(deltaBar);
        row.append(node("span",`${view.hp.before} → ${view.hp.after}${view.hp.formReturn?` · ${view.hp.formReturn.text}`:""}`,"total-hp-delta"));
        total.append(row);
      }
      if(view.wardAbsorbed) total.append(node("span"," · Interdizione −"+view.wardAbsorbed));
      if(view.weakened) total.append(node("span"," · Freccia Indebolente, danni dimezzati"));
      const secondaryCounts=(view.secondary?.defenseCounts || []).map(row=>damageDefenseCount(row)).join(", ");
      if(view.secondary?.hp) total.append(node("span",` · seconda: ${view.secondary.total}${secondaryCounts?` (${secondaryCounts})`:""}`));
      if(view.secondary?.wardAbsorbed) total.append(node("span"," · Interdizione −"+view.secondary.wardAbsorbed));
      if(view.naturalHeal) total.append(node("span"," · Morso +"+view.naturalHeal+" PF"));
      if(view.spell?.casterHeal) total.append(node("span",` · caster PF ${view.spell.casterHeal.before} → ${view.spell.casterHeal.after}`));
    } else total.textContent=view.blocker;
    apply.disabled=busy || invalidated || !view.ready;
  }
  // An area attack: the extras of the roll (casters' riders, components added on the fly), the creatures' total.
  function renderAreaState() {
    extrasSection.hidden=false;
    if(wovenBox) wovenBox.hidden=true;
    if(activationsBox) activationsBox.hidden=true;
    if(activationsCaption) activationsCaption.hidden=true;
    extrasBox.hidden=false;addExtra.hidden=false;
    // The title only over something to title: the casters' riders, a component added. Its button stays: damage the stat
    // block's text did not give the console can still be added by hand.
    const attack=resolved();
    const bare=!attack?.components?.length && !draft.extras.length;
    if(extrasCaption){extrasCaption.textContent="Extra al danno";extrasCaption.hidden=!draft.extras.length && !riderOptions().length;}
    defensesBox.replaceChildren();
    const recipient=ridersBox.querySelector('[data-rider-field="recipient"]');
    if (recipient) {
      const bonus=draft.riders[BLESSED_STRIKES];
      const choices=areaMembers().filter(m=>m.outcome==="failed");
      if (!choices.some(m=>m.item.id===bonus.targetId)) bonus.targetId=choices.length===1 ? choices[0].item.id : "";
      recipient.hidden=!bonus.on || choices.length<2;
      if (!recipient.hidden) {
        const prompt=node("option","Scegli una creatura");
        prompt.value="";
        recipient.replaceChildren(prompt,...choices.map(({item})=>{
          const option=node("option",item.name || item.id);
          option.value=item.id;
          return option;
        }));
        recipient.value=bonus.targetId;
        recipient.disabled=busy;
      }
    }
    const view=areaPreview();
    const condition=attack?.monster?.onFail?.condition || "";
    // The total says only the sum: each creature's row says what it takes; under it, its advantage on a Dexterity save in
    // Dodge (lot T5), what its defenses did, its Evasion and what it is immune to, only when there is something to say.
    for(const item of presentation?.targets || []) {
      const row=areaList.querySelector(`[data-area-id="${item.id}"]`);
      if(!row) continue;
      const damage=pcAttackAreaRowDamage(view.rows.find(entry=>entry.id===item.id));
      row.querySelector('[data-area-field="amount"]').textContent=damage?.amount || "";
      // Shield Master (lot F8-1): on a Dexterity save of a damage, no damage with its reaction if it succeeds.
      const hint=[pcAttackSave(attack) && bondHint(item,[presentation.item,...presentation.targets],reactionDistance),
        pcAttackSave(attack) && (attack.cantrip || attack.spell) && abjurerSave(item.metadata?.[META_KEY]?.initiativeCard) && SPELL_SAVE_NOTE,
        pcAttackSave(attack) && elderMagicNote(item,presentation.item,attack.spell?.spellId || attack.cantrip?.spellId),
        pcAttackSave(attack) && (attack.cantrip || attack.spell) && coronaNote(inCorona(item?.metadata?.[META_KEY]),attack.components.map(c=>c.type)),
        (attack.cantrip || attack.spell) && nimbusSaveNote(item,presentation.item),pcAttackSave(attack) && greaterSaveNote(item,presentation.item),pcAttackSave(attack) && preySaveNote(item,sourceId),classSaveNote(item,pcAttackSave(attack),[presentation.item,...presentation.targets]),fearHint(item,attack.monster?.onFail)].filter(Boolean).join(" · ");
      const notes=[...(hint?[hint]:[]),...(dodgeSaveAdvantage(item,pcAttackSave(attack))?[DODGE_SAVE_NOTE]:[]),
        ...((attack.cantrip || attack.spell) && ambushSources(item).includes(presentation.item.id)?[AMBUSH_NOTE]:[]),
        ...((attack.cantrip || attack.spell) && majestySources(item).includes(presentation.item.id)?[MAJESTY_NOTE]:[]),
        ...(attack.cantrip && eldritchMarks(item).some(i=>i.sourceId===presentation.item.id)?[STRIKE_NOTE]:[]),
        ...(attack.components.length && shieldMasterDexSave(item,pcAttackSave(attack))?[SHIELD_MASTER_SAVE_NOTE]:[]),...(pcAttackTargetEvasion(attack,item)?["Elusione"]:[]),
        ...(condition && pcAttackTargetConditionImmune(item,condition,presentation?.item)?[`immune a ${condition.toLowerCase()}`]:[]),
        ...(pcAttackTargetActionImmune(item,attack,sourceId)?[`immune a ${attack.label}`]:[]),...(damage?.reason?[damage.reason]:[])];
      const line=row.querySelector('[data-area-field="damage"]');
      line.hidden=!notes.length;
      line.textContent=notes.join(" · ");
    }
    total.replaceChildren();total.title=view.ready?"":view.blocker;total.dataset.kind="";
    // An area without damage (the metallic breath): the creatures it reaches.
    if(view.ready && bare) total.append(node("strong",String(view.rows.length)),node("span",` ${view.rows.length===1?"creatura":"creature"} · nessun danno`));
    else if(view.ready) total.append(node("strong",String(view.total)),node("span",` danni · ${view.rows.length} ${view.rows.length===1?"creatura":"creature"}`));
    else total.textContent=view.blocker;
    apply.disabled=busy || invalidated || !view.ready;
  }
  function render() {
    // Saving or loading: the console says so to assistive technology, Registra in words.
    documentRef.querySelector?.(".glass-shell")?.setAttribute?.("aria-busy",String(busy || launchBusy));
    apply.textContent=committing?"Registro…":"Registra";
    renderFollow();renderUseSelected();renderReaction();renderTurnBadge();reactionPrompt.update(reactionPromptContext());
    if(!presentation || (!draft && !launchBox)){form.hidden=true;if(applyRow)applyRow.hidden=true;return;}
    form.hidden=false;
    // A spell that left the book (or a launch view on an entry gone) falls back to the attack, or the first spell.
    if(launchKey && !(presentation.picker || []).some(entry=>entry.key===launchKey)) launchKey="";
    if(!draft && !launchKey) launchKey=pcAttackPickerDefault(presentation.picker,{})?.key || "";
    renderPicker();renderCaster();renderMonster();renderGrapple();
    if(launching()){renderReaction();renderLaunch();return;}
    if(attackView) attackView.hidden=false;
    if(form) form.dataset.detailExpanded="false";
    if(maneuverBox) maneuverBox.hidden=true;
    if(turnActionBox) turnActionBox.hidden=true;
    if(launchBox){launchBox.hidden=true;launchSignature="";}
    if(launchButton) launchButton.hidden=true;
    apply.hidden=false;
    if(applyRow)applyRow.hidden=false;renderHeader();renderTarget();renderPalm();renderOutcomes();renderCantrip();renderDamage();renderWoven();renderRiders();renderActivations();renderExtras();renderState();
    if(palmBox && isArea()) palmBox.hidden=true;
  }
  // Selection and scene updates never rebuild the outcome buttons or the amount fields: a click in
  // flight or the caret in a field survives them.
  function renderLive() {
    renderFollow();renderUseSelected();renderReaction();renderTurnBadge();reactionPrompt.update(reactionPromptContext());
    if(!presentation || (!draft && !launchBox)){form.hidden=true;if(applyRow)applyRow.hidden=true;return;}
    renderPicker();renderCaster();renderMonster();renderGrapple();
    if(launching()){renderLaunch();return;}
    // The header too: a monster's recharge and uses come from the actor's resources, which an Undo puts back (lot L20).
    renderHeader();
    renderTarget();
    if(getPcAttackCantrip(draft?.spellId)?.scaling==="beams") renderCantripNote();
    renderPalm();updateDamageMeta();updateWoven();updateRiders();updateActivations();renderState();
  }
  // What a monster's weapon attack adds on a hit (fase 5, lotto 4): the target's second save (its bonus beside it, the
  // dice the table's), that save's damage, the conditions it gives and how long they last; a grapple, prone, a push.
  // Built under the monster's note; rebuilt only when the attack, its outcome or the target change.
  let hitBox=null,hitSignature="";
  function renderHitEffect() {
    const attack=resolved(),onHit=attack?.onHit;
    const shown=!!onHit && !!draft && ["hit","critical"].includes(draft.outcome) && !launching();
    if(!hitBox) {
      // Under the attack's damage rows and what was added to them.
      if(!shown || !damage?.parentNode) return;
      hitBox=node("div","","hit-effect");
      // The card is ordered by section: the damage rows are 1, the extras 2, the notes 3 and after.
      if(hitBox.style) hitBox.style.order="3";
      if(typeof damage.parentNode.insertBefore==="function") damage.parentNode.insertBefore(hitBox,damage.nextSibling || null);
      else damage.parentNode.appendChild(hitBox);
    }
    hitBox.hidden=!shown;
    if(!shown){hitSignature="";return;}
    const hit=draft.hitEffect ||= {saveOutcome:"",amounts:{}};
    const target=targetById(draft.targetId);
    const signature=JSON.stringify([attack.id,draft.outcome,draft.targetId,counterTarget(target),draft.attackInstanceId]);
    if(signature!==hitSignature) {
      hitSignature=signature;
      const children=[node("span","Effetto del colpo","caption")];
      const save=onHit.save;
      if(save) {
        const bonus=pcAttackTargetSaveBonus(target,save.ability);
        const hint=[greaterSaveNote(target,presentation.item),preySaveNote(target,sourceId),classSaveNote(target,save.ability,[presentation.item,...presentation.targets]),fearHint(target,save.onFail)].filter(Boolean).join(" · ");
        if(hint) children.push(node("p",hint,"launch-details"));
        children.push(node("p",`${hitSaveLabel({save:save.ability,saveDC:save.dc})}${bonus!==null?` · ${target?.name || "bersaglio"} TS ${bonus>=0?"+":""}${bonus}`:""}`,"launch-details"));
        const outcomes=node("div","","segmented mini");outcomes.setAttribute("role","group");outcomes.setAttribute("aria-label","Tiro salvezza al colpo");
        for(const outcome of ["failed","passed"]) {
          const button=node("button",outcomeButtonLabel(outcome));button.type="button";button.dataset.hitOutcome=outcome;
          button.addEventListener("click",()=>{hit.saveOutcome=outcome;renderHitEffect();renderState();});
          outcomes.append(button);
        }
        if (counterTarget(target)===sourceId && !hit.saveOutcome) {
          const pending=draft;
          children.push(counterButton(documentRef,target.id,sourceId,
            ()=>pending===draft && !busy && !invalidated && draft.targetId===target.id && draft.hitEffect===hit &&
              hits(draft.outcome) && !hit.saveOutcome,
            ()=>{hit.saveOutcome="passed";renderHitEffect();renderState();}));
        }
        children.push(outcomes);
        // Its damage: a row like the attack's own (name over the dice, the total rolled at the table on the right).
        for(const [index,entry] of (save.damage || []).entries()) {
          const id=`h${index+1}`,body=node("div","","component-body");
          body.append(node("span",typeLabel(entry.type),"component-title"),
            node("div",`${entry.formula || ""}${save.half?" · metà se superato":" · niente se superato"}`,"component-meta"));
          const input=amountInput(hit.amounts[id] ?? "",`Danni ${damageTypeLabel(entry.type)} del tiro salvezza al colpo`);input.dataset.hitAmount=id;
          input.placeholder=entry.formula || "";
          input.addEventListener("input",()=>{hit.amounts[id]=input.value.trim();renderState();});
          children.push(componentRow(null,body,input));
        }
        if(save.onFail) children.push(node("p",`Chi fallisce è ${pcAttackMonsterFailureText(save.onFail)}.`,"launch-details"));
      }
      if(onHit.grapple) children.push(node("p",`Afferrato (fuga CD ${onHit.grapple.escapeDC})${onHit.grapple.restrained?" e trattenuto finché dura la presa":""}.`,"launch-details"));
      if(onHit.prone) children.push(node("p","Prono.","launch-details"));
      if(onHit.apply) children.push(node("p",`${pcAttackMonsterFailureText(onHit.apply).replace(/^./,letter=>letter.toUpperCase())}.`,"launch-details"));
      if(onHit.pushFeet) children.push(node("p",`Spinto di ${pcAttackFeetLabel(onHit.pushFeet)}: sposta il token a mano.`,"launch-details"));
      hitBox.replaceChildren(...children);
    }
    for(const button of hitBox.querySelectorAll("[data-hit-outcome]")) {
      button.setAttribute("aria-pressed",String(hit.saveOutcome===button.dataset.hitOutcome));button.disabled=busy;
    }
    for(const input of hitBox.querySelectorAll("[data-hit-amount]")) input.disabled=busy || (hit.saveOutcome==="passed" && !onHit.save?.half);
  }

  // commit: the work registers the attack (Registra reads "Registro…" meanwhile).
  async function perform(work,{commit=false}={}) {
    if(busy || invalidated || !lifecycle.isReady()) return;
    const operation=lifecycle.capture();
    busy=true;committing=commit;render();
    try {await work(operation);}
    catch(error) {
      if(lifecycle.isCurrent(operation)) {
        // A definitive rejection needs a new attack identity; an uncertain ACK keeps it for the retry.
        if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true && draft) draft.attackInstanceId=newAttackId();
        setStatus(String(error?.message || error),"error");
      }
    }
    finally {
      busy=false;committing=false;render();
      const follow=pendingFollow;
      if(follow?.afterLoad) followTurn(follow.sourceId,follow.name);
    }
  }
  async function refresh(operation) {
    loadReactionMonsters();
    const asked=actionId,askedSource=sourceId;
    const loaded=await runtime.getPcAttackPresentation(askedSource,asked);
    const owner=dedicated && companionOf(loaded.item?.metadata?.[META_KEY])?.sourceId;
    if (owner) [loaded.companionOwner]=await api.scene.items.getItems([owner]);
    const traits=await monsterTraitEntries(loaded?.item);
    // A load for an action the picker has already left, or for the actor before the turn moved on, is stale.
    if(!lifecycle.isCurrent(operation) || asked!==actionId || askedSource!==sourceId) return;
    monsterView=traits.view || null;
    // A monster's traits join the Capacità tab; Grapple and Shove: every creature can try them (never counted as
    // something to show by pcAttackPickerEntries).
    const orders=[];
    for (const entry of loaded.picker || []) {
      if (!companionFeature(entry.featureId)) continue;
      const link=view=>view?.featureState?.active?.[entry.featureId]?.[0];
      const identity=view=>[link(view)?.instanceId,link(view)?.targetIds?.[0],view?.item?.metadata?.[META_KEY]?.rangerCompanion?.key];
      if (presentation && JSON.stringify(identity(loaded))!==JSON.stringify(identity(presentation))) {
        featureValues.delete(entry.featureId);
        launchSignature="";
      }
      if (link(loaded)) orders.push({...entry,key:"order::"+entry.featureId,tab:"actions",label:"Ordini al compagno"});
    }
    if (loaded.item?.metadata?.[META_KEY]?.shadowHound) {
      loaded.picker=(loaded.picker || []).filter(e=>e.tab==="attacks" && e.actionId==="shadow-hound-bite");
    } else if (fungalZombie(loaded.item?.metadata?.[META_KEY])) {
      const slam=firstFormAttackId(loaded.item);
      loaded.picker=(loaded.picker || []).filter(e=>e.tab==="attacks" && e.actionId===slam);
    } else loaded.picker=[...(loaded.picker || []),...traits,...pcAttackTurnActionEntries(loaded.item),...orders,...pcAttackManeuverEntries()];
    // Without an action asked for, the runtime picked one (the last attack, else the first weapon).
    const switched=!!presentation && loaded.actionId!==undefined && loaded.actionId!==presentation.actionId;
    const beforeHp=presentation?.item?.metadata?.[META_KEY],afterHp=loaded.item?.metadata?.[META_KEY];
    const revision=afterHp?.pcAttackState?.initiativeRecovery?.revision || "";
    if(initiativeRevision!==revision) {
      initiativeRevision=revision;
      for(const id of featureValues.keys()) if(initiativeFeature(id)) featureValues.delete(id);
      launchSignature="";
    }
    if(beforeHp?.hp!==afterHp?.hp || beforeHp?.tempHp!==afterHp?.tempHp) featureValues.delete(LAST_STAND);
    if(beforeHp?.hp!==afterHp?.hp || beforeHp?.rageSaveDC!==afterHp?.rageSaveDC){
      featureValues.delete("barbaro-ira-implacabile");
      launchSignature="";
    }
    if(loaded.actionId) actionId=loaded.actionId;
    // An actor without attacks: only its spells, no attack form.
    if(currentInitiativeTurnKey(presentation?.turnState)!==currentInitiativeTurnKey(loaded.turnState)) {
      for(const values of featureValues.values()) for(const key of transientDrafts.get(values)?.turn || []) {
        delete values[key];launchSignature="";
      }
    }
    if(!loaded.action){presentation=loaded;draft=null;requestedSpellId="";render();return;}
    // A changed definition (components edited in the card) starts a new attack; ✦ Magica alone keeps it (lotto M5).
    const definition=action=>{const {magical:_magical,...rest}=action || {};return JSON.stringify(rest);};
    const sameAction=!!presentation?.action && definition(loaded.action)===definition(presentation.action);
    presentation=loaded;
    const fresh=!draft || !sameAction || switched;
    const wanted=requestedSpellId || loaded.spellId || "";
    const requested=fresh && [...pcAttackCantripIds(loaded.action),...pcAttackSpellIds(loaded.action)].includes(wanted)?wanted:"";
    requestedSpellId="";
    // Another action (the picker) starts without the previous one's arrow.
    if(fresh) draft=emptyDraft(loaded.action,counter?.targetId || draft?.targetId || null,requested || defaultCantripId(loaded.action,loaded.item,loaded.picker),switched?"":draft?.attackMode || "");
    if(draft.targetId && !targetById(draft.targetId)) {draft.targetId=null;delete draft.redirected;}
    // Vampiric Touch, just cast: its row turns from Lancia into an attack, and the console goes on with it, unless the attack
    // behind holds decisions. An entry gone for any other reason falls back in render().
    const launchGone=!!launchKey && !loaded.picker.some(entry=>entry.key===launchKey);
    const launched=launchGone?launchKey.slice(launchKey.indexOf("::")+2):"";
    const touch=launched?loaded.picker.find(entry=>entry.mode==="attack" && entry.spellId===launched):null;
    if(touch && !busy && !draftLocked(draft)){chooseEntry(touch);return;}
    if(fresh || form.hidden || launchGone) render();else renderLive();
  }
  function scheduleRefresh() {
    if(refreshTimer || invalidated) return;
    refreshTimer=schedule(()=>{refreshTimer=null;if(busy){scheduleRefresh();return;}
      const operation=lifecycle.capture();
      void refresh(operation).catch(error=>{if(lifecycle.isCurrent(operation))setStatus(String(error?.message || error),"error");});},120);
  }
  function computeLiveSignature(items) {
    const source=items.find(item=>item.id===sourceId)?.metadata?.[META_KEY] || {};
    // The attacker's card, active features, pills and turn uses decide which riders apply; the targets'
    // HP, defenses and pills (Preda dell'Uccisore, Maledizione) too.
    return JSON.stringify([source.initiativeCard ?? null,source.classFeatureState ?? null,source.conditions ?? null,source.pcAttackState ?? null,
      source.shadowHound ? items.filter(i=>i.layer==="CHARACTER" && !i.attachedTo).map(i=>{
        const m=i.metadata?.[META_KEY];
        return [i.id,i.position,m?.attitude,m?.hp,m?.elevation,m?.conditions];
      }) : null,
      source.rangerCompanion,source.rangerCompanion?.key?companionSceneItems(items,source).filter(i=>i.id!==sourceId)
        .map(i=>[i.id,i.name,i.layer,i.attachedTo,i.metadata?.[META_KEY]]):null,
      dedicated?[source.speedCheckMovement?.activeMode,
        items.find(i=>i.id===companionOf(source)?.sourceId)?.metadata?.[META_KEY]]:null,
      source.phantomTrinkets,source.speedCheckMovement?.turnKey,source.speedCheckMovement?.totalMeters,
      source.hp ?? null,source.tempHp,source.hpMax,source.rageSaveDC,source.deathSaves,source[`${ID}/concentration`] ?? null,
      companionOf(source)?.mechanics?.companion?.form==="land"?
        [source.speedCheckMovement?.landRun,items.find(i=>i.id===sourceId)?.position,items.find(i=>i.id===draft?.targetId)?.position]:null,
      source.initiativeCard?.characterBuild?.some(c=>c?.subclassId==="ladro-furfante" && c.level>=9)
        ? [source.speedCheckMovement?.turnKey,source.speedCheckMovement?.totalMeters,source.speedCheckMovement?.activeMode] : null,
      bossActionTargets(items,sourceId).map(item=>[item.id,item.name,item.metadata?.[META_KEY]?.hp,item.metadata?.[META_KEY]?.hpMax,
        // Its temporary hit points and their source (Armor of Agathys' retaliation, CAP-TEMP).
        item.metadata?.[META_KEY]?.tempHp ?? null,item.metadata?.[META_KEY]?.tempHpSource ?? null,
        item.metadata?.[META_KEY]?.initiativeCard?.damageDefenses ?? null,item.metadata?.[META_KEY]?.conditions ?? null,
        // Its active spells' counters (Mirror Image): the notices under the target (CAP-REACTION).
        (Array.isArray(item.metadata?.[META_KEY]?.[ID+"/spells"])?item.metadata[META_KEY][ID+"/spells"]:[])
          .map(spell=>[spell?.spellId || "",spell?.castContext?.uses?.remaining ?? null])])]);
  }
  async function readSelection(ids) {
    if(invalidated || !lifecycle.isReady() || !presentation) return;
    const operation=lifecycle.capture(),sequence=++selectionSequence;
    try {
      const selected=Array.isArray(ids)?ids:await api.player.getSelection();
      const list=Array.isArray(selected)?selected.filter(id=>typeof id==="string"):[];
      const items=list.length?await api.scene.items.getItems(list):[];
      if(!lifecycle.isCurrent(operation) || sequence!==selectionSequence || invalidated) return;
      const previousTarget=selection.target?.id;
      selection=bossSelectionTarget(items,sourceId);
      const selectedBefore=selectedItems.map(i=>i.id);
      selectedItems=(Array.isArray(items)?items:[]).filter(item=>item?.id);
      if(selectedItems.length!==selectedBefore.length || selectedItems.some(i=>!selectedBefore.includes(i.id))) {
        visibilityOverride="";
        featureValues.delete(MANTLE);
        featureValues.delete(BALM);
        if(choiceReport?.targeted) {
          if(status.textContent===choiceReport.text) setStatus("");
          choiceReport=null;
        }
        for(const values of featureValues.values()) for(const key of transientDrafts.get(values)?.target || []) {
          delete values[key];
          launchSignature="";
        }
      }
      if(inspection) {
        const ids=selectedItems.filter(i=>i.id!==sourceId);
        if(ids.length!==1 || ids[0].id!==inspection.id) inspection=null;
      }
      // Only a new map target overrides a manual choice. Pointer re-entry reads the same selection again.
      const id=selection.target?.id;
      if(!busy && id && id!==previousTarget && targetById(id)) {
        if(launching() && currentEntry()?.mode==="maneuver") maneuverDraft.targetId=id;
        if(draft && !counter && !draft.redirected && !isArea() && (!launching() || !draftLocked(draft)) && id!==draft.targetId) {
          setAttackTarget(id);
        }
      }
      if(draft && !busy) {
        renderLive();
      } else if(launching()) renderLaunch();
      renderUseSelected();
    } catch {}
  }
  function mountLiveUpdates() {
    const add=unsubscribe=>{if(typeof unsubscribe==="function")unsubscribers.push(unsubscribe);};
    if(typeof api.player?.onChange==="function")add(api.player.onChange(player=>{
      if(player?.role && player.role!=="GM") {
        invalidated=true;presentation=null;draft=null;
        featureValues.clear();draftsByActor.clear();inspection=null;choiceReport=null;
        launchBox?.replaceChildren();unmountLiveUpdates();render();showUndo(null);
        setStatus("Console riservata al GM.","error");return;
      }
      if(Array.isArray(player?.selection)) void readSelection(player.selection);
    }));
    if(typeof api.scene?.items?.onChange==="function")add(api.scene.items.onChange(items=>{
      const signature=computeLiveSignature(Array.isArray(items)?items:[]);
      if(signature!==liveSignature){liveSignature=signature;scheduleRefresh();}}));
    // A new turn changes what "once per turn" allows: re-read the turn with the presentation.
    let turn=JSON.stringify([presentation?.turnState?.round ?? null,presentation?.turnState?.current ?? null,presentation?.turnState?.order ?? null]);
    if(typeof api.scene?.onMetadataChange==="function")add(api.scene.onMetadataChange(metadata=>{
      const state=metadata?.[STATE_KEY],next=JSON.stringify([state?.round ?? null,state?.current ?? null,state?.order ?? null]);
      if(next!==turn){turn=next;scheduleRefresh();}}));
    documentRef.body?.addEventListener?.("pointerenter",()=>{void readSelection();});
  }
  function unmountLiveUpdates() {unsubscribers.splice(0).forEach(unsubscribe=>{try{unsubscribe();}catch{}});}
  function destroy() {
    hoverTip.hide();
    unmountLiveUpdates();
    for(const off of menuRegistrations.splice(0))off();
    reactionPrompt.destroy();
    try{offPing?.();}catch{}
    try{offAutoOpen?.();}catch{}
    offPing=null;offAutoOpen=null;
    if(refreshTimer){clearTimeout(refreshTimer);refreshTimer=null;}
    lifecycle.dispose();
  }

  function setAttackTarget(id) {
    delete draft.redirected;
    delete draft.missedTotal;
    draft.targetId=id;
    draft.ignored=[];
    draft.reapplied=[];
  }
  function chooseTarget() {setAttackTarget(targetSelect.value || null);renderLive();renderMirrorImage();}
  targetSelect.addEventListener("change",chooseTarget);
  // Another cantrip: other damage (fresh amount), range and notes; the target, outcome and extras stay.
  function selectSpell(spellId) {
    draft.spellId=spellId;
    draft.monkMode="";
    draft.spell={castId:newCastId(),slotLevel:null,pact:false,damageType:"",doubles:false,fresh:false};
    // Another area (or none): the creatures are proposed again.
    draft.area={members:{},proposalKey:""};
    draft.amounts=Object.fromEntries((resolved()?.components || []).map(component=>[component.id,""]));
    // From an attack roll to a saving throw (or back): the outcome chosen before no longer exists.
    if(!pcAttackOutcomesFor(resolved()).includes(draft.outcome)) draft.outcome="";
    renderPicker();renderHeader();renderTarget();renderCantrip();renderOutcomes();renderDamage();renderRiders();updateActivations();renderState();
  }
  cantripSelect.addEventListener("change",()=>selectSpell(cantripSelect.value));
  pickerSelect?.addEventListener("change",()=>chooseEntry((presentation?.picker || []).find(entry=>entry.key===pickerSelect.value)));
  // The arrow that replaces the attack roll: the outcome kind changes (saves), and Piercing turns the target into an area.
  modeSelect?.addEventListener("change",()=>{
    draft.attackMode=modeSelect.value;draft.modeAmount="";draft.outcome="";draft.area={members:{},proposalKey:""};
    render();
  });
  const setAllOutcomes=outcome=>{
    // A creature already marked Immune stays so: the buttons are for the saves rolled.
    for(const member of Object.values(draft.area.members)) if(member.on && !member.sculpted && member.outcome!=="immune") member.outcome=outcome;
    renderArea();renderState();
  };
  areaAllFailed?.addEventListener("click",()=>setAllOutcomes("failed"));
  areaAllPassed?.addEventListener("click",()=>setAllOutcomes("passed"));
  areaPropose?.addEventListener("click",()=>{draft.area.proposalKey="";renderArea();});
  areaDraw?.addEventListener("click",()=>void drawBreathArea());
  // The console folds to its header while the GM draws on the map, then gets its height back.
  // Riduci (−): the console folds to its header, as while drawing, and unfolds (+) to the height it had. A new actor
  // (the turn moved on, an off-turn action) unfolds it.
  const minimizeButton=$("pc-attack-minimize");
  let minimizedHeight=0;
  function renderMinimized() {
    documentRef.body?.setAttribute?.("data-minimized",String(!!minimizedHeight));
    if(!minimizeButton) return;
    setIconContent(minimizeButton, minimizedHeight?"plus.svg":"minus.svg");
    minimizeButton.title=minimizedHeight?"Espandi":"Riduci";
    minimizeButton.setAttribute("aria-label",minimizeButton.title);
    minimizeButton.setAttribute("aria-expanded",String(!minimizedHeight));
    minimizeButton.disabled=!!drawing;
  }
  async function setMinimized(on) {
    if(drawing || on===!!minimizedHeight) return;
    if(on){minimizedHeight=await foldConsole(true) || PC_ATTACK_HEIGHT;}
    else {const height=minimizedHeight;minimizedHeight=0;await foldConsole(false,height);}
    renderMinimized();
  }
  minimizeButton?.addEventListener("click",()=>{void setMinimized(!minimizedHeight);});
  renderMinimized();
  async function foldConsole(fold,restore=0) {
    try {
      if(fold) {
        const height=Number(await api.popover?.getHeight?.(popoverId)) || PC_ATTACK_HEIGHT;
        const header=documentRef.querySelector?.(".header");
        await api.popover?.setHeight?.(popoverId,Math.ceil((header?.offsetHeight || 44)+2));
        return height;
      }
      if(restore) await api.popover?.setHeight?.(popoverId,restore);
    } catch {}
    return 0;
  }
  // Steel Wind Strike (CAP-TELEPORT, lotto T3): one click on the cell the caster reaches, then the move. Never refused:
  // a cell not within 5 feet of a creature attacked gets a warning (decision D3).
  async function teleportAfterSpell(open) {
    if(!open?.teleportPending || drawing || busy) return;
    const spellName=getPcAttackSpell(open.spellId)?.name || "Incantesimo";
    const requestId=createSpellAreaPlacementRequestId();
    drawing=requestId;renderMinimized();
    setStatus("Clicca sulla mappa la casella d'arrivo, entro 1,5 m da una delle creature attaccate. Esc annulla.");
    const height=await foldConsole(true);
    let picked;
    try {picked=await placeArea({ruleId:"xanathar-colpo-del-vento-dacciaio:teleport",casterId:sourceId,requestId,
      context:{phase:"pc-attack",pointSelection:true,autoConfirmPoint:true,directPointSelection:true,snapToItemCenter:true}});}
    catch(error) {picked={status:"error",error:String(error?.message || error)};}
    await foldConsole(false,height);
    if(drawing!==requestId) return;
    drawing="";renderMinimized();
    const position=picked?.status==="confirmed"?spellTeleportDestinationPosition(picked.preview):null;
    if(!position) {
      setStatus(picked?.status==="cancelled"?"Teletrasporto annullato.":`Destinazione non scelta${picked?.error?`: ${picked.error}`:""}.`,"warn");
      renderState();return;
    }
    await perform(async operation=>{
      const result=await runtime.executePcAttackSpellTeleport({sourceId,castId:open.castId,position,sceneIdentity:presentation.sceneIdentity});
      if(!lifecycle.isCurrent(operation)) return;
      showUndo(result);
      setStatus([`${spellName}: teletrasporto registrato.`,
        ...(result.teleport?.nextToTarget===false?["La casella non è entro 1,5 m da una creatura attaccata: verifica sulla mappa."]:[])].join("\n"),
        result.teleport?.nextToTarget===false?"warn":"ok");
      await refresh(operation);
      render();
    },{commit:true});
  }
  // The breath's cone or line on the map, from the attacker's token: the creatures inside are ticked (never the
  // attacker); the GM still marks each save and may tick or untick by hand. Esc in the tool cancels.
  async function drawBreathArea() {
    const attack=resolved();
    const ruleId=areaRuleId(attack);
    if(!ruleId || drawing || busy || !draft) return;
    const requestId=createSpellAreaPlacementRequestId(),active=draft;
    const shape={line:"la linea",cone:"il cono",cube:"il cubo",cylinder:"il cilindro"}[attack.area.shape] || "la sfera";
    const where=attack.area.shape==="sphere" && attack.area.origin!=="self"?"sul punto scelto":`dal token di ${presentation.item?.name || "l'attaccante"}`;
    drawing=requestId;renderArea();renderMinimized();
    setStatus(`Disegna ${shape} ${where}, poi conferma la sagoma. Esc annulla.`);
    const height=await foldConsole(true);
    let result;
    try {result=await placeArea({ruleId,casterId:sourceId,requestId,context:{phase:"pc-attack",actionId}});}
    catch(error) {result={status:"error",error:String(error?.message || error)};}
    await foldConsole(false,height);
    if(drawing!==requestId) return;
    drawing="";renderMinimized();
    if(draft!==active){void cancelArea(requestId).catch(()=>{});renderArea();return;}
    if(result?.status==="confirmed" && result.preview) {
      if (attack.breath?.featureId===BURST) draft.area.sunCenter=result.preview.start;
      const ids=new Set((Array.isArray(result.preview.targetIds)?result.preview.targetIds:[]).map(id=>String(id || "")).filter(id=>id && id!==sourceId));
      for(const item of presentation.targets) {
        const member=draft.area.members[item.id] ||= {on:false,outcome:""};
        member.on=ids.has(item.id);if(!member.on)delete member.sculpted;
      }
      const listed=presentation.targets.filter(item=>ids.has(item.id)).length,untracked=ids.size-listed;
      setStatus(`${{line:"Sulla linea",cone:"Nel cono",cube:"Nel cubo",cylinder:"Nel cilindro"}[attack.area.shape] || "Nella sfera"}: ${listed} ${listed===1?"creatura":"creature"}`
        +`${untracked>0?` (${untracked} senza PF tracciati, escluse)`:""}. Segna i tiri salvezza.`,"ok");
    } else setStatus(result?.status==="cancelled"?"Disegno annullato.":`Disegno non riuscito${result?.error?`: ${result.error}`:""}.`,result?.status==="cancelled"?"warn":"error");
    renderArea();renderState();
  }
  addExtra.addEventListener("click",()=>{
    if(!draft || draft.extras.length>=MAX_PC_ATTACK_EXTRAS) return;
    draft.extras.push({type:"",amount:"",label:""});
    renderExtras();renderState();
    extrasBox.querySelector(`[data-extra-index="${draft.extras.length-1}"] select`)?.focus?.();
  });
  apply.addEventListener("click",()=>perform(async operation=>{
    if (counter?.glory && (counter.sourceId!==sourceId || counter.targetId!==draft?.targetId || isArea() ||
        counter.turn!==currentInitiativeTurnKey(presentation?.turnState)))
      throw new Error("Scegli un’arma e l’attaccante di Difesa Gloriosa nello stesso turno.");
    if(counter && !counter.glory && (counter.sourceId!==sourceId || counter.targetId!==draft?.targetId || isArea() ||
        draft?.monkMode!=="slayer-counter" || counter.turn!==currentInitiativeTurnKey(presentation?.turnState)))
      throw new Error("Scegli un’arma e la preda che ha imposto il TS nello stesso turno.");
    if(isArea()) {
      const view=areaPreview();
      if(!view.ready) throw new Error(view.blocker);
      const attack=resolved();
      // Lot R3b-4: the reactions of the area's creatures; a reduction without its amount is not registered.
      const areaReactions=activeDamageReactions();
      const missingAreaReaction=areaReactions.find(damageReactionMissing);
      if(missingAreaReaction) throw new Error(`Scrivi ${Number.isInteger(reactionTriggerEntry(missingAreaReaction.reactionId)?.effect?.perSlotLevel)?"lo slot":"la riduzione"} di ${missingAreaReaction.label} (${missingAreaReaction.reactorName}), o toglila.`);
      const areaPromptContext=reactionPromptContext();
      reactionPrompt.dismiss();
      const result=await runtime.executePcAttackArea({sourceId,actionId,monkMode:draft.monkMode,expectedAction:presentation.action,
        ...(attack.breath?.featureId===BURST && draft.area.sunCenter ? {areaCenter:draft.area.sunCenter} : {}),
        ...(areaReactions.length?{damageReactions:areaReactions.map(damageReactionRequest)}:{}),
        ...(draft.spellId?{spellId:draft.spellId}:{}),...(draft.attackMode?{attackMode:draft.attackMode,modeAmount:Number(draft.modeAmount)}:{}),
        members:areaMembers().map(member=>({targetId:member.item.id,outcome:member.outcome,...(member.sculpted?{sculpted:true}:{})})),
        componentAmounts:Object.fromEntries(Object.entries(draft.amounts).map(([id,value])=>[id,Number(value)])),
        riders:areaRiders().map(rider=>({...rider,amount:Number(rider.amount)})),
        extras:(draft.extras || []).map(extra=>({type:extra.type,amount:Number(extra.amount),label:String(extra.label || "").trim()})),
        expectedDefenses:Object.fromEntries(view.rows.map(row=>[row.id,row.profileDefenses])),
        attackInstanceId:draft.attackInstanceId,sceneIdentity:presentation.sceneIdentity});
      if(!lifecycle.isCurrent(operation)) return;
      showUndo(result);
      setStatus([areaSummary(result,attack.cantrip?.name || attack.breath?.name || attack.monster?.name || attack.mode?.label),...(result.warnings || [])].join("\n"),"ok");
      rememberEntry(currentEntry()?.key);
      markPendingReady();
      draft=emptyDraft(presentation.action,null,draft.spellId,draft.attackMode);
      await refresh(operation);
      render();
      // The reactions after the damage (Hellish Rebuke), on the creatures read again.
      if(lifecycle.isCurrent(operation)) showAttackEvents(areaPromptContext,result);
      return;
    }
    const view=preview();
    if(!view.ready) throw new Error(view.blocker);
    // Avvisi di reazione: Registra with the prompt open counts as Ignora (decision D2); the event, for the notice after it.
    const promptContext=reactionPromptContext();
    reactionPrompt.dismiss();
    // Freeze every decision before the commit: later selection changes cannot alter this request.
    const hitEffect=resolved()?.onHit && ["hit","critical"].includes(draft.outcome) && draft.hitEffect
      ?{saveOutcome:draft.hitEffect.saveOutcome,amounts:Object.fromEntries(Object.entries(draft.hitEffect.amounts).filter(([,value])=>value!=="").map(([id,value])=>[id,Number(value)]))}:null;
    const request={sourceId,actionId,targetId:draft.targetId,outcome:draft.outcome,
      ...(draft.monkMode==="slayer-counter"?{counterTurnKey:counter?.turn || currentInitiativeTurnKey(presentation?.turnState)}:{}),
      ...kenseiRequest(),...(draft.primalCharge?{primalCharge:draft.primalCharge}:{}),...(draft.favoredFoe?{favoredFoe:draft.favoredFoe}:{}),...(draft.foeSlayer?{foeSlayer:draft.foeSlayer}:{}),...(draft.assassin?{assassin:draft.assassin}:{}),...(draft.stroke?{stroke:draft.stroke}:{}),...(draft.duelist?{duelist:draft.duelist}:{}),...(draft.drunkLuck?{drunkLuck:true}:{}),...(draft.focus?{focus:draft.focus}:{}),...(draft.monkMode?{monkMode:draft.monkMode}:{}),...(draft.monkAbility?{monkAbility:draft.monkAbility}:{}),...(hitEffect?{hitEffect}:{}),
      componentAmounts:draft.outcome==="miss"?{}:Object.fromEntries(Object.entries(draft.amounts).map(([id,value])=>[id,Number(value)])),
      ignoredDefenses:[...draft.ignored],reappliedDefenses:[...(draft.reapplied || [])],expectedDefenses:view.profileDefenses,expectedAction:presentation.action,
      riders:chosenRiders(draft).map(rider=>({...rider,amount:Number(rider.amount)})),
      extras:chosenExtras(draft).map(extra=>({...extra,amount:Number(extra.amount),label:String(extra.label || "").trim()})),
      activations:chosenActivations(draft).map(activation=>({...activation,...(activation.amount!==undefined?{amount:Number(activation.amount)}:{}),
        ...(activation.tempHp?{tempHp:activation.tempHp.map(entry=>({targetId:entry.targetId,amount:Number(entry.amount)}))}:{})})),
      ...(draft.spellId?{spellId:draft.spellId}:{}),...(chosenSpellCast()?{spellCast:chosenSpellCast()}:{}),
      ...(wovenCast()?{weaponCantrip:(({spellId,amount,secondary})=>({spellId,...(amount!=null && amount!==""?{amount:Number(amount)}:{}),
        ...(secondary?{secondary:{targetId:secondary.targetId,amount:Number(secondary.amount)}}:{})}))(wovenCast())}:{}),
      ...(view.secondary?{expectedSecondaryDefenses:view.secondary.profileDefenses}:{}),
      ...(draft.attackMode?{attackMode:draft.attackMode,...(draft.modeAmount!==""?{modeAmount:Number(draft.modeAmount)}:{})}:{}),
      ...(chosenActivations(draft).some(activation=>activation.burstTargetIds?.length)?{expectedBurstDefenses:Object.fromEntries(
        chosenActivations(draft).flatMap(activation=>activation.burstTargetIds || []).map(id=>[id,damageDefensesForItem(creatureById(id),META_KEY)]))}:{}),
      ...(draft.avenger?{avenger:true}:{}),
      ...(draft.vigilant?{vigilant:true}:useReaction && attackReaction()?.used===false?{useReaction:true}:{}),
      ...(activeDamageReactions().length?{damageReactions:activeDamageReactions().map(damageReactionRequest)}:{}),
      ...(counter?.glory?{gloryCounter:counter}:{}),
      attackInstanceId:counter?.glory?counter.requestId:draft.attackInstanceId,sceneIdentity:presentation.sceneIdentity};
    // Lot R3b: a reduction without its amount (or Canzone di Difesa without its slot) is not registered.
    const missingReaction=activeDamageReactions().find(damageReactionMissing);
    if(missingReaction) throw new Error(`Scrivi ${Number.isInteger(reactionTriggerEntry(missingReaction.reactionId)?.effect?.perSlotLevel)?"lo slot":"la riduzione"} di ${missingReaction.label} (${missingReaction.reactorName}), o toglila.`);
    // A smite without a slot left: the GM decides before the commit.
    const exhausted=pcAttackSmiteSlotPlans(presentation.item,request.riders).filter(entry=>entry.plan.exhausted);
    // The first registration of a leveled spell spends its slot: the same question when none is left.
    const spellAttack=resolved()?.spell;
    const spellSlot=spellAttack && view.spell ? pcAttackSpellSlotPlan(presentation.item,{...view.spell,spellId:draft.spellId,level:spellAttack.level,...(draft.spell.pact?{pact:true}:{})}) : null;
    if(spellSlot?.exhausted) exhausted.push({name:spellAttack.name,plan:spellSlot});
    if(exhausted.length) {
      const message=exhausted.map(entry=>`${entry.name}: ${entry.plan.message}`).join("\n");
      const targets=[request.targetId,request.weaponCantrip?.secondary?.targetId,
        ...request.activations.flatMap(row=>(row.tempHp || []).map(entry=>entry.targetId))];
      if(!await confirmSwitch({title:"Slot esauriti",subject:message,action:"Registra senza slot"},targets)
        || !lifecycle.isCurrent(operation)) {
        setStatus("Attacco non registrato: nessuno slot disponibile.","warn");
        return;
      }
      request.castWithoutSlot=true;
    }
    const boost=request.spellCast?.overchannel;
    if(boost?.dice) {
      const roll=await confirmSwitch({title:"Saturazione Magica",action:"Applica",
        field:{integer:true,min:boost.dice,max:boost.dice*12,label:"Danni necrotici · "+boost.dice+"d12"}},[request.targetId]);
      if(roll==null || !lifecycle.isCurrent(operation)) return;
      request.spellCast.overchannel={...boost,roll};
    }
    if (request.monkMode?.startsWith("volley")) {
      const prior=presentation.item?.metadata?.[META_KEY]?.pcAttackState?.monkTurn;
      const center=prior?.turnKey===currentInitiativeTurnKey(presentation.turnState) && prior[multiKey(request.monkMode)]?.center;
      if (center) request.volleyCenter=center;
      else {
        const requestId=createSpellAreaPlacementRequestId();
        drawing=requestId;renderMinimized();
        setStatus("Raffica · scegli il centro del cerchio di 3 m. Esc annulla l’attacco.");
        const height=await foldConsole(true);
        try {
          const picked=await placeArea({ruleId:"boss-action-area:circle:10ft",casterId:sourceId,requestId,context:{phase:"pc-attack"}});
          if (!lifecycle.isCurrent(operation) || drawing!==requestId) return;
          const point=picked?.status==="confirmed" && picked.preview?.start;
          if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) {
            setStatus(picked?.error || "Raffica annullata. Attacco non registrato.","warn");
            return;
          }
          request.volleyCenter={x:point.x,y:point.y};
        } finally {
          if (drawing===requestId) {drawing="";renderMinimized();await foldConsole(false,height);}
        }
      }
    }
    const thrust=request.activations?.find(a=>a.id===STRIKE && a.choice==="push" && a.saveOutcome==="failed");
    if (thrust && !request.activations.some(a=>a.pushMeters)) {
      const requestId=createSpellAreaPlacementRequestId();
      drawing=requestId;renderMinimized();
      setStatus("Spinta Telecinetica · scegli la destinazione entro 3 m. Esc annulla l’attacco.");
      const height=await foldConsole(true);
      try {
        const picked=await placeArea({ruleId:speciesTeleportRuleId({speciesTeleport:{rangeFeet:10}}),
          casterId:request.targetId,requestId,context:{phase:"pc-attack",pointSelection:true,autoConfirmPoint:true,directPointSelection:true}});
        if (!lifecycle.isCurrent(operation) || drawing!==requestId) return;
        thrust.position=picked?.status==="confirmed"?spellTeleportDestinationPosition(picked.preview):null;
        if (!thrust.position) {
          setStatus(picked?.error || "Spinta annullata. Attacco non registrato.","warn");
          return;
        }
      } finally {
        if (drawing===requestId) {drawing="";renderMinimized();await foldConsole(false,height);}
      }
    }
    const missVisual=draft.missVisual,gloryCounter=draft.gloryCounter;
    const result=await runtime.executePcAttack(request);
    if(!lifecycle.isCurrent(operation)) return;
    if(counter?.glory) {closeConsole(false);return;}
    if(result.secondPush && !result.duplicate) {
      let note;
      try {
        const point=await chooseFeatureCell(request.targetId,{ruleId:speciesTeleportRuleId({speciesTeleport:{rangeFeet:10}}),meters:3,
          prompt:"Adepto Telecinetico · seconda spinta entro 3 m. Esc conserva il colpo e la prima spinta."},()=>lifecycle.isCurrent(operation));
        if(!lifecycle.isCurrent(operation)) return;
        await runtime.completePcPush({sourceId:request.sourceId,attackInstanceId:request.attackInstanceId,position:point});
        note=point?"Seconda spinta registrata.":"Seconda spinta annullata.";
      } catch(error) { note="Colpo registrato. "+error.message; }
      if(!lifecycle.isCurrent(operation)) return;
      result.followUps=[...(result.followUps || []),note];
    }
    if(counter && result.counterSave) {
      await api.broadcast.sendMessage(COUNTER_CHANNEL,{...counter,result:result.counterSave},{destination:"LOCAL"});
      closeConsole(false);
      return;
    }
    if(result.duplicate!==true) showMissVisual(missVisual,{outcome:request.outcome,targetId:request.targetId,attackerId:sourceId,eventId:request.attackInstanceId});
    showUndo(result);
    if(result.reaction?.spent) reactionSpentBy=sourceId;
    setStatus([resultSummary(result),...(result.counterSave?[result.counterSave==="passed"?"Contrattacco · TS superato automaticamente.":"Contrattacco mancato · effettua il TS."]:[]),...(result.spell?[spellResultSummary(result.spell)]:[]),
      // A readied spell released (lot T6d): its hold ends with the attack, its slot spent at the hold.
      ...(result.readiedRelease?[`Incantesimo preparato rilasciato: ${result.readiedRelease.name || "la presa"}.`]:[]),
      ...(result.reaction?.spent || result.reaction?.readied
      ?[result.reaction.readied?(result.reaction.spent?"Reazione segnata: azione preparata innescata.":"Azione preparata innescata."):"Reazione segnata."]:[]),
      ...(result.followUps || []),...(result.warnings || [])].join("\n"),"ok");
    offerGloryCounter(status,gloryCounter,{attackerId:sourceId,targetId:request.targetId,
      outcome:request.outcome,duplicate:result.duplicate},documentRef,async claim=>(await import("./pcAttackLauncher.js")).openCounterAttack(claim));
    if (result.forcedAttack) {
      const victim=result.forcedAttack;
      const button=node("button","Attacca con "+(victim.name || "il bersaglio")+" · mischia","mini-button");
      button.type="button";
      button.addEventListener("click",()=>switchActor(victim.id,victim.name,{offTurn:true}));
      status.append(button);
    }
    rememberEntry(currentEntry()?.key);
    markPendingReady();
    // Ready for the next attack (Extra Attack, two weapons, another beam): same target, a new identity.
    draft=emptyDraft(presentation.action,draft.targetId,draft.spellId,draft.attackMode);
    await refresh(operation);
    render();
    // The reactions after the damage (Hellish Rebuke), on the creatures read again.
    if(lifecycle.isCurrent(operation)) showAttackEvents({...promptContext,violentDamage:result.attackDamage},result);
  },{commit:true}));
  function chooseManeuverTarget() {maneuverDraft.targetId=maneuverTarget.value;const entry=currentEntry();if(entry?.mode==="maneuver")renderManeuver(entry);}
  maneuverTarget?.addEventListener("change",chooseManeuverTarget);
  palmAmount?.addEventListener("input",()=>{palmDraft.amount=palmAmount.value.trim();renderPalm();});
  palmApply?.addEventListener("click",()=>perform(async operation=>{
    const target=targetById(palmDraft.targetId);
    if(!target || !palmDraft.outcome) return;
    let result;
    try {
      result=await runtime.endQuiveringPalm({sourceId,targetId:target.id,outcome:palmDraft.outcome,
        ...(palmDraft.outcome==="passed"?{amount:Number(palmDraft.amount),expectedDefenses:damageDefensesForItem(target,META_KEY)}:{}),
        attackInstanceId:palmDraft.id,sceneIdentity:presentation.sceneIdentity});
    } catch(error) {
      // A definitive rejection needs a new identity (the next click plans again); an uncertain acknowledgement keeps it.
      if(["conflict","rejected"].includes(error?.status) && error.result?.committed!==true) palmDraft.id=newAttackId();
      throw error;
    }
    if(!lifecycle.isCurrent(operation)) return;
    showUndo(result);
    setStatus([quiveringPalmSummary(result),...(result.warnings || [])].join("\n"),"ok");
    markPendingReady();
    palmDraft={targetId:"",outcome:"",amount:"",id:newAttackId()};
    await refresh(operation);
  }));
  undoButton.addEventListener("click",()=>{
    if(!lastUndo) return;
    const entry=lastUndo;
    return perform(async operation=>{
      const outcome=await undoEntry(entry.historyEntryId,{epoch:operation.epoch});
      if(!lifecycle.isCurrent(operation)) return;
      if(outcome?.ok) reactionPrompt.showAfter({});
      showUndo(null);setStatus(outcome?.ok?entry.undoneText || "Ultimo attacco annullato.":outcome?.message || "Annullamento non applicato.",outcome?.ok?"ok":"error");
      await refresh(operation);
    });
  });
  function restoreLastEntry() {
    if(!restoreLastAsked || invalidated || busy || !presentation) return;
    restoreLastAsked=false;
    const key=rememberedEntry(),entry=(presentation.picker || []).find(item=>item.key===key);
    if(entry && entry.key!==currentEntry()?.key) chooseEntry(entry);
  }
  function closeConsole(cancelled=true) {
    if (counter && cancelled) void api.broadcast.sendMessage(COUNTER_CHANNEL,{...counter,result:"cancel"},{destination:"LOCAL"}).catch(()=>{});
    destroy();void api.popover.close(popoverId);
  }
  // A registration while a turn change waits: the bar offers the move in evidence (another attack still can be made).
  function markPendingReady() {
    if(!pendingFollow) return;
    pendingReady=true;renderFollow();
  }
  // A new actor in place: a fresh attack (no target, no undo of the previous actor's entry: History keeps it).
  function switchActor(next,name="",{offTurn=false,retaliation="",giantKiller="",vengeance=""}={}) {
    if (dedicated) {
      if (next!==sourceId) void openPcAttackConsoleForActor(next,retaliation,giantKiller,vengeance);
      return;
    }
    swornTarget=vengeance;
    giantTarget=giantKiller;
    retaliationTarget=retaliation;
    void setMinimized(false);
    pendingFollow=null;pendingReady=false;renderFollow();
    inspection=null;
    choiceReport=null;visibilityOverride="";
    // Never restore a previous actor’s confirmed targets or damage rolls.
    for(const id of featureValues.keys()) {
      if(transientDrafts.has(featureValues.get(id))) featureValues.delete(id);
    }
    draftsByActor.set(sourceId,featureValues);
    featureValues=draftsByActor.get(next) || new Map();
    damageCheck=null;
    spellSlotPending.clear();
    sourceId=next;actionId="";requestedSpellId="";launchKey="";launchSignature="";detailExpanded=false;detailExpandedForKey="";
    if(form) form.dataset.detailExpanded="false";
    presentation=null;draft=null;liveSignature="";useReaction=true;reactionSignature="";ownTurnSeen=false;reactionSpentBy="";
    palmDraft={targetId:"",outcome:"",amount:"",id:newAttackId()};
    maneuverDraft={kind:"",targetId:"",outcome:"",effect:"",id:newAttackId()};grappleSignature="";maneuverSignature="";
    turnActionDraft=emptyTurnActionDraft();if(hideStealth)hideStealth.value="";
    selection={status:"none",target:null,candidates:[]};selectedItems=[];
    showUndo(null);setStatus(name?offTurn?`Fuori turno: ${name}.`:`Turno di ${name}.`:"");
    render();
    restoreLastAsked=true;
    void perform(async operation=>{await refresh(operation);}).then(()=>readSelection()).then(()=>restoreLastEntry());
  }
  // The turn moved on (next: "" for a turn with nothing to show). A clean console moves or closes by itself; one holding
  // decisions (an outcome, an amount, an extra, a cast in flight) waits for the GM.
  function followTurn(next,name="") {
    if(invalidated) return;
    if(next===sourceId){pendingFollow=null;pendingReady=false;renderFollow();renderUseSelected();return;}
    const held=!!(palmDraft.outcome || maneuverDraft.outcome || (draft && draftLocked(draft)));
    // afterLoad: only a load was running (no decision, no registration): the console follows once it ends.
    if(busy || launchBusy || held){pendingFollow={sourceId:next,name,...(busy && !committing && !launchBusy && !held?{afterLoad:true}:{})};pendingReady=false;renderFollow();renderUseSelected();return;}
    if(!next){closeConsole();return;}
    switchActor(next,name);
  }
  // A creature the console can show: something in its picker (an attack, a spell, a feature).
  // A spell's action counts too (CAP-ORIGIN: Dragon's Breath on a creature with nothing else).
  const hasEntries=item=>!!item && pcAttackPickerEntries(item.metadata?.[META_KEY]?.initiativeCard || {},
    {grantedActions:spellGrantedActionsForItem(item)}).length>0;
  const leaveDraft=()=>!((draft && draftLocked(draft)) || palmDraft.outcome || maneuverDraft.outcome)
    || confirmSwitch({title:"Scartare le modifiche?",subject:presentation?.action?.label || "Attacco",action:"Scarta",danger:true});
  // The actor in the turn (presentation.turnState): never the Lair or an Epic Action slot; a Paragon's extra turn is its
  // creature's. Only a creature the console can show.
  function turnActor() {
    const state=presentation?.turnState;
    const order=Array.isArray(state?.order)?state.order.filter(id=>typeof id==="string" && id):[];
    if(!order.length) return null;
    const actorId=order[Math.max(0,Math.min(order.length-1,Math.floor(Number(state.current) || 0)))];
    if(isLairId(actorId) || isEpicActionId(actorId)) return null;
    const id=splitParagonId(actorId).baseId;
    const item=id===presentation.item?.id?presentation.item:(presentation.targets || []).find(target=>target.id===id);
    return item && hasEntries(item)?{id,name:String(item.name || "")}:null;
  }
  function renderFollow() {
    if(!followBar) return;
    if(dedicated){followBar.hidden=true;return;}
    const away=!pendingFollow && presentation?(()=>{const actor=turnActor();return actor && actor.id!==sourceId?actor:null;})():null;
    followBar.hidden=!pendingFollow && !away;
    if(followBar.hidden){followBar.replaceChildren();followSignature="";return;}
    // Off turn: one click back to the turn's actor (rebuilt only when it changes: a live update keeps the button).
    if(!pendingFollow) {
      const signature=JSON.stringify(["away",away.id,away.name,busy,launchBusy]);
      if(signature===followSignature) return;
      followSignature=signature;
      const back=node("button",away.name?`⇄ Torna a ${away.name}`:"⇄ Torna al turno","small");back.type="button";
      back.title=`Fuori turno${away.name?`: è il turno di ${away.name}`:""}`;
      back.disabled=busy || launchBusy;
      back.addEventListener("click",async()=>{if(!busy && !launchBusy && await leaveDraft())switchActor(away.id,away.name);});
      followBar.dataset.kind="off";
      followBar.classList?.remove?.("ready");
      followBar.replaceChildren(back);
      return;
    }
    const {sourceId:next,name}=pendingFollow;
    const pendingSignature=JSON.stringify(["pending",next,name,pendingReady]);
    if(pendingSignature===followSignature) return;
    followSignature=pendingSignature;
    const button=node("button",next?(name?`Passa a ${name}`:"Passa al nuovo turno"):"Chiudi",pendingReady?"apply primary follow-ready":"small");button.type="button";
    button.addEventListener("click",async()=>{
      const target=pendingFollow;
      if(!target || busy || launchBusy) return;
      if(!await leaveDraft() || pendingFollow?.sourceId!==target.sourceId) return;
      if(!target.sourceId){closeConsole();return;}
      switchActor(target.sourceId,target.name);
    });
    // The turn moved on (amber), or the attack is registered and the move is the main action (blue).
    followBar.dataset.kind=pendingReady?"ready":"moved";
    followBar.classList?.toggle?.("ready",pendingReady);
    followBar.replaceChildren(node("span",pendingReady?`Registrato. ${name?`È il turno di ${name}.`:"È cambiato il turno."}`:name?`È il turno di ${name}.`:"È cambiato il turno."),button);
  }
  function renderUseSelected() {
    if(!useSelectedButton) return;
    const target=selection.status==="single"?selection.target:null;
    // One button for one destination: not when the bar's own already leads to the creature selected.
    const show=!dedicated && !!presentation && !!target && target.id!==sourceId && hasEntries(target)
      && (pendingFollow?pendingFollow.sourceId:turnActor()?.id)!==target.id;
    useSelectedButton.hidden=!show;
    if(useSelectedRow) useSelectedRow.hidden=!show;
    if(!show) return;
    const name=String(target.name || "il token selezionato");
    useSelectedButton.textContent="⇄";
    useSelectedButton.title=`Passa a ${name} (selezionato sulla mappa): un'azione fuori turno`;
    useSelectedButton.setAttribute("aria-label",`Agisci con ${name}`);
    useSelectedButton.disabled=busy || launchBusy;
  }
  useSelectedButton?.addEventListener("click",async()=>{
    const target=selection.status==="single"?selection.target:null;
    if(!target || target.id===sourceId || busy || launchBusy || !await leaveDraft() || target.id!==selection.target?.id) return;
    switchActor(target.id,String(target.name || ""),{offTurn:true});
  });
  const requestClose=async()=>{
    if(!busy && !launchBusy && await leaveDraft()) closeConsole();
  };
  $("pc-attack-close").addEventListener("click",requestClose);
  documentRef.addEventListener?.("keydown",event=>{
    // Esc closes an open dropdown, the more menu, or a reaction prompt before asking to close the console.
    const openMenu=[pickerControl,targetControl,maneuverControl,helpControl].find(control=>control.isOpen());
    if(event.key==="Escape" && openMenu){openMenu.setOpen(false,{focus:true});return;}
    if(event.key==="Escape" && moreOpen()){setMoreOpen(false,{focus:true});return;}
    const promptBox=$("pc-attack-reaction-prompt");
    if(event.key==="Escape" && promptBox && !promptBox.hidden){reactionPrompt.dismiss();return;}
    if(event.key==="Escape" && detailExpanded){detailExpanded=false;detailsOpen=false;launchSignature="";renderLaunch();return;}
    if(event.key==="Escape") return requestClose();
    // Enter in a typed field (an amount, a feature's number) registers the attack, or runs the spell or feature, once
    // its summary is ready: the button it would press is enabled. Not in a field with suggestions (Spell Thief).
    const field=event.target;
    if(event.key!=="Enter" || event.isComposing || busy || launchBusy || field?.tagName!=="INPUT" || ["checkbox","radio"].includes(field.type) || field.getAttribute?.("list")) return;
    const button=launching()?launchButton:apply;
    if(!button || button.hidden) return;
    if(button.disabled) {
      const boxes=launching()?[launchBox]:[damage,wovenBox,ridersBox,activationsBox,extrasBox];
      const amounts=boxes.filter(Boolean).flatMap(box=>[...box.querySelectorAll(".amount")]).filter(input=>!input.hidden && !input.disabled && input.offsetParent!==null);
      const next=amounts.slice(amounts.indexOf(field)+1).find(input=>input.value==="") || amounts.find(input=>input!==field && input.value==="");
      if(next){event.preventDefault?.();next.focus?.();}
      return;
    }
    event.preventDefault?.();
    button.click();
  });
  // The turn controller (pcAttackTurnController.js) asks whether a console is open: an open one is never reloaded.
  if(!counter && !dedicated && typeof api.broadcast?.onMessage==="function") offPing=api.broadcast.onMessage(PC_ATTACK_CONSOLE_CHANNEL,event=>{
    if(event?.data?.type==="follow"){followTurn(String(event.data.sourceId || ""),String(event.data.name || ""));return;}
    // An entry asked from elsewhere (openPcAttackConsoleOnEntry: the sheet's Wild Shape): another actor follows as a turn
    // does, and its remembered entry is that one; the same actor moves to it, unless the GM is in the middle of something.
    if(event?.data?.type==="entry"){
      const next=String(event.data.sourceId || ""),key=String(event.data.key || "");
      if(next && next!==sourceId){followTurn(next);return;}
      const entry=(presentation?.picker || []).find(item=>item.key===key);
      if(entry && entry.key!==currentEntry()?.key && !busy && !launchBusy && !invalidated && !(draft && draftLocked(draft))) chooseEntry(entry);
      return;
    }
    if(event?.data?.type!=="ping") return;
    void Promise.resolve().then(()=>api.broadcast.sendMessage(PC_ATTACK_CONSOLE_CHANNEL,{type:"pong",sourceId,actionId},{destination:"LOCAL"})).catch(()=>{});
  });
  // The turn auto-open: local options of this browser, switched here or in the options panel (pcAttackAutoOpenOption.js),
  // one for characters and allies (PG), one for monsters and bosses (Mostri, following PG until touched).
  const offAutoOpens=[];
  const bindAutoOpen=(box,override,monsters,who)=>{
    if(!box || dedicated) return;
    const option=override?Promise.resolve(override)
      :import("./pcAttackAutoOpenOption.js").then(module=>module.createPcAttackAutoOpenOption(undefined,{monsters}));
    void option.then(async value=>{
      const off=await value.subscribe(on=>{box.checked=on;if(autoOpenRow)autoOpenRow.hidden=false;});
      offAutoOpens.push(()=>{off?.();value.stop?.();});
      box.addEventListener("change",()=>{
        const on=box.checked;
        void Promise.resolve().then(()=>value.set(on)).then(()=>setStatus(on
          ?`La console si aprirà da sola a ogni turno di ${who} con attacchi.`
          :`La console non si aprirà più da sola al turno di ${who}.`,"ok")).catch(error=>setStatus(String(error?.message || error),"error"));
      });
    }).catch(error=>console.warn("[pc-attack] auto-open option:",error?.message || error));
  };
  bindAutoOpen(autoOpenBox,overrides.autoOpenOption,false,"un personaggio o alleato");
  bindAutoOpen(autoOpenMonstersBox,overrides.autoOpenMonstersOption,true,"un mostro");
  offAutoOpen=()=>{for(const off of offAutoOpens.splice(0)) off();};
  const unsubscribe=lifecycle.subscribe(event=>{
    if(event.phase==="unavailable"){
      invalidated=true;presentation=null;draft=null;unmountLiveUpdates();render();showUndo(null);
      setStatus("Scena cambiata: chiudi e riapri l'attacco.","error");
    }
  });
  showUndo(null);
  const ready=lifecycle.mount().then(()=>perform(async operation=>{
    if(await api.player.getRole()!=="GM"){invalidated=true;throw new Error("Solo il GM può registrare un attacco.");}
    await refresh(operation);
    mountLiveUpdates();
  })).then(()=>readSelection()).then(()=>restoreLastEntry());
  globalThis.addEventListener?.("beforeunload",()=>{unsubscribe();destroy();},{once:true});
  return {ready,getPresentation:()=>presentation,getDraft:()=>draft,destroy:()=>{unsubscribe();destroy();}};
}
if(typeof document!=="undefined") OBR.onReady(()=>bootPcAttack(document));

function athleticsNote(card) {
  const skill=primalSkills(card).find(s=>s.id===KNOWLEDGE+"-atletica");
  return [skill?.label,strengthCheckNote(card)].filter(Boolean).join(" · ");
}
