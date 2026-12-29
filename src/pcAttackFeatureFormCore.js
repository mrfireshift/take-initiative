import { powerSurgeOffer } from "./wizardWarMagic.js";
import { POWER_SURGE, DEFLECTING_SHROUD, shroudTrigger, ARCANE_RECOVERY, ILLUSORY_SELF, TRANSMUTER_STONE, MASTER_TRANSMUTER, stoneBlocker, transmutations } from "./wizardOptions.js";
import { COMBAT_SHAPE, NATURAL_RECOVERY, wildForm } from "./druidOptions.js";
import { BALM } from "./clericOptions.js";
import { balmForm, balmRequest } from "./clericBalm.js";
import { MANTLE } from "./bardSongs.js";
import { mantleForm } from "./bardMantle.js";
import { pcAttackFeatureSpellForm } from "./pcAttackFeatureSpellCore.js";
import { STILLNESS, TOUCH } from "./monkOptions.js";
import { powerClass } from "./pcAttackPowerChoices.js";
import { companionChoices } from "./pcAttackCompanionChoices.js";
import { companionFeature } from "./rangerCompanionLink.js";
import { featureChoices } from "./pcAttackFeatureChoices.js";
import { TRINKETS } from "./phantom.js";
import { CUTTING, PEERLESS } from "./bardLore.js";
import { classActionTurn, monkBonusPlan } from "./monkTurn.js";
import { sorcerySlotOptions } from "./sorcererFont.js";
import { astralState } from "./monkAstral.js";
import { WHISPER_BLADES, whisperBladeBlock } from "./bardWhispers.js";
import { hawkSpirit } from "./druidSpiritAura.js";
import { faithfulTrigger } from "./druidFaithful.js";
import { unearthlyRecovery, empoweredHealing } from "./sorcererDivine.js";
import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { cavalcadeForm } from "./clockworkCavalcade.js";
import { CAVALCADE, TRANCE, tranceOffer, BASTION, bastionOptions, BALANCE, IMPLOSION, implosionOffer, REVELATION, revelationBenefits, TELEPATHIC_SPEECH, WIND_SOUL, STORM_HEART, stormHeartNote, TEMPEST_FLIGHT, UMBRAL_FORM, BEND_LUCK, EMPOWERED_HEALING, FAVORED, UNEARTHLY_RECOVERY, DRAGON_WINGS, DIVINE_WINGS } from "./sorcererOptions.js";
import { bendLuckBlocker } from "./reactionCandidatesCore.js";
import { INFEST, FAITHFUL_SUMMONS, HAWK_SPIRIT, SPIRIT_TOTEM, SPREAD } from "./druidOptions.js";
import { COUNTERCHARM, UNBREAKABLE } from "./bardSongs.js";
import { UNSETTLING } from "./bardOptions.js";
import { INSPIRATION, unsettlingBlocker, inspirationBlocker, countercharmBlocker } from "./bardInspiration.js";
import { initiativeFeature } from "./pcAttackInitiativeCore.js";
import { eventChoices, pactField } from "./pcAttackEventChoices.js";
import { hpChoices } from "./pcAttackHpChoices.js";
import { choiceRequest, missingChoice, choiceForm, selectChoice } from "./pcAttackChoiceFields.js";
import { weaponForm } from "./pcAttackFeatureWeaponCore.js";
import { ANIMAL } from "./revisedBond.js";
import { camouflageLabel, revisedLabel } from "./rangerCamouflage.js";
import { HYPNOTIC_GAZE } from "./wizardEnchantment.js";
import { UNSTABLE, CONTROLLED, controlledError, WILD_SURGE, BOLSTER, bolsterChoice, bolsterOptions } from "./barbarianWild.js";
import { FERAL } from "./rangerSenses.js";
import { activeChoices } from "./pcAttackActiveChoices.js";
import { PRESENCE, presenceNote } from "./berserker.js";
import { BOND, bondedWeapons, UNARMED_STYLE } from "./classProgression.js";
import { PRIMAL_CHAMPION } from "./characterDerivedStatsCore.js";
import { SOUL } from "./beastForm.js";
import { STORM_SOUL } from "./stormHerald.js";
import { MANIPULATOR } from "./rogueOptions.js";
import { KNOW, maneuverForm } from "./battleMaster.js";
import { PANACHE, panacheContest } from "./roguePanache.js";
import { STUDY, studyContest } from "./rogueInquisitive.js";
import { theftNote } from "./spellTheft.js";
import { SECOND_WIND } from "./classProgression.js";
import { SENTINEL } from "./paladinAncients.js";
import { SACRED_WEAPON } from "./sacredWeapon.js";
import { QUICK_HEAL, PARRY, SHARPEN } from "./monkOptions.js";
import { CLASS_FEATURE_BY_ID, CLASS_FEATURE_RESOURCE_POOL_BY_ID } from "./classFeatureCatalog.js";
import {
  activeClassFeatureInstances,
  characterClassLevel,
  classFeatureAutoActivateParentFeatureId,
  classFeatureChoiceOptions,
  classFeatureDurationParentFeatureId,
  classFeatureIsReferenceOnly,
  classFeatureRemainingRounds,
  classFeatureRequiredActiveFeatureId,
  classFeatureRequiresActivationChoice,
  classFeatureResourceEntries,
  classFeatureRuntimeSupport,
  classFeatureTargeting,
  classFeatureTemporaryHpDie,
  classFeatureTwinnedSpellCost,
  resolveClassFeatureResourceDie,
} from "./classFeatureCore.js";
import { activationVisualHint, featureVisualElements, featureVisualHint, isManualFeatureVisual } from "./featureScores.js";
import { damageTypeLabel } from "./damageDefensesCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { oathCapstone, fifthSlot } from "./paladinCapstone.js";
import { VIGILANT, WATCHERS_WILL, willSelection } from "./paladinWatchers.js";
import { GLORIOUS } from "./paladinGlory.js";
import { GRAVE_SENTINEL, WARDING_FLARE, TEMPEST_WRATH } from "./clericOptions.js";
import { scribeLabel, scribeAction, MANIFEST_MIND, mindPool } from "./wizardScribe.js";
import { isOffTurn, isReactionClassFeature } from "./reactionTrackerCore.js";
import { transformationTemplateOf } from "./transformationFormsCore.js";
import { PC_TURN_ACTION_VIAS, pcNoOpportunitySpec, pcTurnActionViaKinds, pcTurnActionViaNote } from "./pcAttackTurnActionViaCore.js";
import { PC_HELP_MODES, PC_HELP_MODE_LABELS, pcTurnActionLabel } from "./pcAttackTurnActionCore.js";

// A class feature or species trait in the attack console's Capacità tab: what the GM fills in and which runtime call it
// makes, the same inputs the character sheet asks (initiative-card-modal.js, renderClassFeatures). The console runs the
// call itself (classFeatureRuntime.js), as the sheet does. A "choice" form validates its required fields
// and builds a specific command with the current source, targets and selections (pcAttackFeatureChoices.js).
// kind: "activate" (Attiva / Usa), "toggle" (an aura: Attiva / Disattiva), "end" (active: Termina), "spend" (a cost the
// console does not automate: Spendi, the effect resolved at the table), "sheet" (its own controls live only in the
// sheet: Apri nella scheda), "reaction" (used with a reaction and nothing to spend: Usa reazione marks only the
// reaction), "visual" (nothing to run or spend, only its clips: Mostra animazione), "reference" (to read), "manual" (not
// automated yet, nothing to spend).
// Field types: "select", "number", "checkbox", "spell-text" (a catalog spell), "target-spell" (the target's active
// spell), "transformation-form" (the form of Wild Shape: the card's quick forms or «Altra forma…», with its kind);
// showWhen: { field, value } shows a field only for that value of another one.

// The sheet's ids (initiative-card-modal.js).
const BARDIC_INSPIRATION_ADAPTER = "bardic-inspiration";
const BARDIC_INSPIRATION_POOL_ID = "bardo-ispirazione-bardica-usi";
const TWINNED_SPELL_FEATURE_ID = "stregone-metamagia-incantesimo-raddoppiato";
const SORCERY_POINTS_POOL_ID = "stregone-punti-stregoneria";
// Twinned Spell, the sorcerer's or a feat's (lot F9-2 of docs/STUDIO_TALENTI.md: Metamagic Adept's card, spending the
// feat's points): the pool its cost names.
const isTwinnedSpell = (feature) => feature?.id === TWINNED_SPELL_FEATURE_ID || feature?.sourceFeatureId === TWINNED_SPELL_FEATURE_ID;
const twinnedSpellPoolId = (feature) => feature?.resourceCosts?.find((cost) => cost?.poolId)?.poolId || SORCERY_POINTS_POOL_ID;

// The adapters whose controls the console does not repeat: the character sheet hosts them (the Channel Divinity
// turns, Night Eyes). Wild Magic Surge has its own d100 popup (wild-magic-surge.html), opened by Tira l'Impulso.
export const PC_ATTACK_SHEET_ADAPTERS = Object.freeze(new Set([
  "turn-undead", "turn-creatures", "wild-magic-surge",
]));

// The cost the console spends by hand: the first of a feature's costs whose pool the catalog knows.
const spendCost = (feature) => (Array.isArray(feature?.resourceCosts) ? feature.resourceCosts : [])
  .find((cost) => cost?.poolId && CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(cost.poolId)) || null;

// Rest commands restore the selected slots and spend the use together.
const restRecovery = feature => feature?.id===ARCANE_RECOVERY || feature?.id===NATURAL_RECOVERY;

// A feature the console cannot automate but whose resource it can spend (reference only, or not automated yet).
export function pcAttackFeatureSpendable(feature) {
  return !!feature && !restRecovery(feature) && ![GRAVE_SENTINEL,WARDING_FLARE,TEMPEST_WRATH].includes(feature.id) && !pcAttackFeatureUsable(feature) && !!spendCost(feature);
}

// Spendi: the pool's uses or points, by hand (adjustClassFeatureResource, as the sheet's − button): a fixed cost, or
// the amount for a variable one. The effect is the table's.
function spendForm(feature, state) {
  const cost = spendCost(feature);
  const pool = CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(cost.poolId);
  const row = (state.resources?.[feature.id] || []).find((entry) => entry.poolId === cost.poolId) || null;
  const remaining = row && !row.unlimited && Number.isFinite(row.current) ? row.current : null;
  const variable = cost.variable === true;
  const amount = variable ? 1 : Math.max(1, Math.floor(Number(cost.amount) || 1));
  const name = String(pool?.name || cost.poolId);
  return {
    kind: "spend", label: variable ? "Spendi" : `Spendi ${amount}`, call: "spend", poolId: cost.poolId, amount, variable, remaining, poolName: name,
    fields: variable ? [{ id: "amount", type: "number", label: `${name} da spendere`, min: 1, ...(remaining !== null ? { max: remaining } : {}), value: "1" }] : [],
    note: ["Effetto da risolvere al tavolo: la console scala solo la risorsa.", featureVisualHint(feature.id)].filter(Boolean).join(" "),
    disabledReason: remaining !== null && remaining < amount ? `Non basta: ${name} ${remaining}.` : "",
  };
}

// A feature used with a reaction that the console neither runs nor spends for (Uncanny Dodge, Deflect Missiles, a
// Fighting Style's Protection): Usa reazione marks the actor's reaction, the effect is the table's.
export function pcAttackFeatureReactable(feature) {
  return !!feature && isReactionClassFeature(feature) && !pcAttackFeatureUsable(feature) && !pcAttackFeatureSpendable(feature);
}

// The damage type, only where a feature's clips tell it apart (Wrath of the Storm, Heart of the Storm).
const elementFields = (feature) => {
  const elements = featureVisualElements(feature.id);
  return elements.length ? [{ id: "element", type: "select", label: "Danno", options: elements.map((value) => ({ value, label: damageTypeLabel(value) })) }] : [];
};
// reaction: { inCombat, used } of the actor (the console reads them from the turn and the actor's conditions).
function reactionForm(feature, reaction = {}) {
  return {
    kind: "reaction", label: "Usa reazione", call: "reaction",
    fields: elementFields(feature),
    note: [feature.id===GRAVE_SENTINEL?"Spendi reazione e un uso per annullare il critico.":feature.id===WARDING_FLARE?"Spendi reazione e un uso prima dell’esito.":feature.id===TEMPEST_WRATH?"Danni al tavolo. Spendi reazione e un uso.":"Effetto da risolvere al tavolo: la console segna solo la reazione.", featureVisualHint(feature.id)].filter(Boolean).join(" "),
    disabledReason: reaction.inCombat !== true ? "Fuori dal combattimento: nessuna reazione da segnare."
      : reaction.used === true ? "Reazione già usata in questo round." : "",
  };
}

const adapterOf = (feature) => String(feature?.runtimeSupport?.adapter || "").trim();

// Whether the console's Capacità tab lists it among the usable ones: the sheet's rule (not reference only, automated);
// a feature that grants an action of the Azioni tab too (lot T4a), which the console does itself.
export function pcAttackFeatureUsable(feature) {
  if (feature?.id==="talento-telecinesi-spinta") return true;
  if (restRecovery(feature)) return false;
  // Linking needs the sheet editor, and camouflage is a choice inside Hide.
  if (["harness","emissary","protective-spirit","hit-retaliation","guardian","sorcerous-restoration"].includes(adapterOf(feature))) return false;
  if (feature?.id===ANIMAL || feature?.id==="ranger-revised-nascondersi-in-piena-vista") return false;
  if(companionFeature(feature?.id) || sheetFeatures.has(feature?.id)) return true;
  if(feature?.id===FERAL || feature?.id===TRINKETS || initiativeFeature(feature?.id) || pactField(feature?.id)) return true;
  if(feature?.id===TEMPEST_FLIGHT || feature?.id===STILLNESS || powerClass(feature?.id)) return true;
  if(feature?.id===TOUCH) return false;
  if (pcTurnActionViaKinds(feature?.id).length) return true;
  // Lot T4b: a feature that lets a creature move without opportunity attacks (Swiftstride keeps its own rule: the sheet).
  if (pcNoOpportunitySpec(feature?.id) && !pcNoOpportunitySpec(feature?.id).whileActive) return true;
  return !classFeatureIsReferenceOnly(feature) && classFeatureRuntimeSupport(feature).ready;
}

// Lot T4b of docs/STUDIO_AZIONI_DI_TURNO.md (decision A2): a feature that lets a creature move without provoking
// opportunity attacks puts «Movimento: no AdO» from its card, on the character or on the creatures selected on the map
// (Mantle of Inspiration), its cost and reaction in the same command (pcAttackTurnActionViaCore.js). Swiftstride's card
// offers it only while shifted; otherwise its card stays the sheet's.
function noOpportunityForm(feature, spec, state) {
  const pool = (Array.isArray(state.resources?.[feature.id]) ? state.resources[feature.id] : [])[0] || null;
  const amount = Math.max(1, Math.floor(Number(feature.resourceCosts?.[0]?.amount) || 1));
  const spent = !spec.whileActive && pool && !pool.unlimited && Number.isFinite(pool.current) && pool.current < amount;
  const who = spec.subject === "selection" ? "Le creature selezionate sulla mappa si muovono" : "Si muove";
  return {
    kind: "no-opportunity", label: "Usa", call: "no-opportunity", fields: [], selectionTargets: spec.subject === "selection",
    includeSource: spec.subject === "selection", ownTurn: !!spec.ownTurn, reaction: !!spec.reaction,
    note: [`${who} senza provocare attacchi di opportunità fino alla fine del turno${!spec.whileActive && pool && !pool.unlimited ? ` (${pool.name} −${amount})` : ""}${
      spec.reaction ? ", con la reazione" : ""}.`, spec.note, featureVisualHint(feature.id)].filter(Boolean).join(" "),
    disabledReason: spent ? `Nessun uso rimasto (${pool.name}).` : "",
  };
}

// Lot T4a of docs/STUDIO_AZIONI_DI_TURNO.md (decision A1): a feature that grants Dash, Disengage, Hide or Help as a bonus
// action does it from its card, through the Azioni tab's command, its cost in it (pcAttackTurnActionViaCore.js). The
// action to choose when it grants more than one; Hide's Stealth total, optional; Help's mode, the creature selected on the
// map. Off while its pool is spent, or for the Eagle totem spirit without Rage.
function turnActionViaForm(feature, kinds, state, canCamouflage, revised) {
  const pool = (Array.isArray(state.resources?.[feature.id]) ? state.resources[feature.id] : [])[0] || null;
  const amount = Math.max(1, Math.floor(Number(feature.resourceCosts?.[0]?.amount) || 1));
  const spent = pool && !pool.unlimited && Number.isFinite(pool.current) && pool.current < amount;
  const inactive = PC_TURN_ACTION_VIAS[feature.id]?.whileActive && !(state.activeFeatureIds || []).includes(feature.id);
  const labels = kinds.map((kind) => pcTurnActionLabel(kind));
  const listed = labels.length > 1 ? `${labels.slice(0, -1).join(", ")} o ${labels.at(-1)}` : labels[0];
  return {
    kind: "turn-action", label: "Usa", call: "turn-action", kinds: [...kinds], selectionTargets: kinds.includes("help") || kinds.includes("stabilize"),
    fields: [
      ...(kinds.length > 1 ? [{ id: "action", type: "select", label: "Azione",
        options: kinds.map((kind) => ({ value: kind, label: pcTurnActionLabel(kind) })) }] : []),
      ...(kinds.includes("hide") ? [{ id: "stealth", type: "number", label: "Furtività (facoltativa)", min: 0, max: 60, value: "",
        ...(kinds.length > 1 ? { showWhen: { field: "action", value: "hide" } } : {}) }] : []),
      ...(canCamouflage && kinds.includes("hide") ? [{id:"camouflage",type:"checkbox",label:revised ? revisedLabel : camouflageLabel,
        ...(kinds.length > 1 ? {showWhen:{field:"action",value:"hide"}} : {})}] : []),
      ...(kinds.includes("help") ? [{ id: "mode", type: "select", label: "Aiuta in",
        options: PC_HELP_MODES.map((mode) => ({ value: mode, label: PC_HELP_MODE_LABELS[mode] })) }] : []),
    ],
    note: [kinds.includes("stabilize") || kinds.includes("spot") || kinds.includes("handControl") ? "Scegli un’azione bonus." : `${listed} della scheda Azioni, come azione bonus${pool && !pool.unlimited ? ` (${pool.name} −${amount})` : ""}.`,
      kinds.includes("help") ? "Seleziona sulla mappa l'alleato da aiutare o il nemico." : "", pcTurnActionViaNote(feature.id)]
      .filter(Boolean).join(" "),
    disabledReason: inactive ? `Solo in Ira: ${feature.name} arriva con l'Ira.` : spent ? `Nessun uso rimasto (${pool.name}).` : "",
  };
}

// The state of the actor's features the console needs, as the sheet reads it: each feature's active instances, its
// resource pools (current and maximum) and the enabled ids (for the choices and the requirements).
export function pcAttackFeatureState(profile, stateValue, features, currentRound = null) {
  const active = activeClassFeatureInstances(stateValue, currentRound);
  const list = Array.isArray(features) ? features : [];
  return {
    enabledIds: list.map((feature) => feature.id),
    active: Object.fromEntries(list.map((feature) => [feature.id, active
      .filter((instance) => instance.featureId === feature.id)
      .map((instance) => ({ instanceId: instance.instanceId, remainingRounds: classFeatureRemainingRounds(instance, currentRound),
        ...(companionFeature(instance.featureId)?{sourceId:instance.sourceId}:{}),
        ...(instance.featureId===HYPNOTIC_GAZE?{startedTurnKey:instance.startedTurnKey}:{}),
        ...(instance.featureId===WILD_SURGE?{startedTurnKey:instance.startedTurnKey,wildResolved:instance.wildResolved,wildWeaponId:instance.wildWeaponId}:{}),
        ...(instance.choiceId?{choiceId:instance.choiceId}:{}),
        ...(instance.targetIds?.length?{targetIds:instance.targetIds}:{}) }))])
      .filter(([, instances]) => instances.length)),
    activeFeatureIds: [...new Set(active.map((instance) => instance.featureId))],
    resources: Object.fromEntries(list.map((feature) => [feature.id, classFeatureResourceEntries(stateValue, [feature],
      CLASS_FEATURE_RESOURCE_POOL_BY_ID, profile?.characterBuild, profile?.abilityModifiers)
      .map((entry) => ({ poolId: entry.pool.id, name: entry.pool.name || entry.pool.id, current: entry.current ?? null,
        maximum: entry.maximum ?? null, unlimited: entry.unlimited === true }))])),
  };
}

// The sheet's rule itself (classFeatureRequiresActivationChoice), with the catalog's features for the parent of a
// duration: classFeatureCore.js cannot import them, since the catalog imports it.
function requiresChoice(feature, enabledIds) {
  return classFeatureRequiresActivationChoice(feature, enabledIds, CLASS_FEATURE_BY_ID);
}

const wildDieFields=()=>[1,2].map(n=>({id:"wildDie"+n,type:"number",label:"Impeto Controllato · d8 "+n+" (facoltativo)",
  min:1,max:8,value:""}));
const choiceField = (feature, enabledIds, { id = "choice", label = "" } = {}) => {
  if (!requiresChoice(feature, enabledIds)) return null;
  const options = classFeatureChoiceOptions(feature);
  if (!options.length) return null;
  // A rolled outcome (Wild Surge's d8, rolled each time Rage starts) starts empty, as in the sheet: no outcome by default.
  const rolled = feature.choiceMode === "roll";
  return { id, type: "select", label: label || "Variante",
    options: [...(rolled ? [{ value: "", label: "Esito tirato…" }] : []), ...options.map(({ id: value, label: text }) => ({ value, label: text }))],
    ...(rolled ? { rolled: true } : {}) };
};

// The form of one feature. state: pcAttackFeatureState's. characterBuild: for the targeting (the aura's radius).
// The sorcerer's point maximum and the slot's cost set the limit.

// spellSlots: the actor's slots (spellSlotStatus's rows), for Font of Magic's conversions; without them every level is
// offered, as before.
const sheetFeatures=new Map([
  [VIGILANT,["Apri in scheda","Seleziona chi ha imposto il TS e indica il risultato dei 2d8."]],
  [KNOW,["Confronta in scheda","Dopo un minuto di osservazione confronta due aspetti della creatura selezionata."]],
  [MANIPULATOR,["Confronta in scheda","Dopo un minuto di osservazione confronta due aspetti mentali."]],
  [SOUL,["Apri in scheda","Scegli l’adattamento dopo il riposo o estendi il salto con il totale di Atletica."]],
  [STORM_SOUL,["Apri in scheda","Verifica l’ambiente scelto per l’aura e le interazioni disponibili."]],
  [PRIMAL_CHAMPION,["Apri in scheda","Controlla la progressione e conferma in scheda eventuali modifiche ai PF massimi."]],
  [BOND,["Configura in scheda","Segna fino a due armi vincolate in Modifica → Attacchi."]]
]);

function sheetFeature(feature,options) {
  const link=sheetFeatures.get(feature.id);
  if(!link || (feature.id===BOND && bondedWeapons(options.quickActions ?? options.card?.quickActions ?? []).length)) return null;
  return {kind:"sheet",configureFeatureId:feature.id,label:link[0],note:link[1],fields:[]};
}

export function pcAttackFeatureForm(feature, state = {}, options = {}) {
  if (restRecovery(feature)) return { kind:"reference", fields:[], label:"" };
  if (feature?.id===TRANSMUTER_STONE && stoneBlocker(options.item?.metadata?.[ID+"/meta"],options.sourceId,false))
    return {kind:"manual",fields:[],label:"",note:stoneBlocker(options.item.metadata[ID+"/meta"],options.sourceId,false)};
  if (feature?.id===MASTER_TRANSMUTER) {
    const source=options.item;
    let blocked=stoneBlocker(source?.metadata?.[ID+"/meta"],source?.id);
    if (!blocked) {
      try { classActionTurn(source,options.turnState,feature.id); } catch(error) { blocked=error.message; }
      if (astralState(source).blocked) blocked="Sei incapacitato.";
    }
    const selected=transmutations.find(o=>o.id===options.values?.choice);
    const expectedTurn=currentInitiativeTurnKey(options.turnState);
    return choiceForm("Consuma pietra",[selectChoice("choice","Beneficio",transmutations.map(o=>[o.id,o.label]))],
      selected?.note || feature.description,({choice},actor,ids)=>choice!=="object" && ids.length!==1 ?
        {error:"Scegli una sola creatura a contatto."} : {fn:"activateClassFeature",
          params:{sourceId:actor,featureId:feature.id,choiceId:choice,targetIds:choice==="object"?[]:ids,expectedTurn}},
      {selectionTargets:!!selected && selected.id!=="object",includeSource:true,ownTurn:true,disabledReason:blocked});
  }
  if (feature?.id===CAVALCADE) {
    let blocked="";
    if (options.item) {
      try { classActionTurn(options.item,options.turnState,CAVALCADE); }
      catch (error) { blocked=error.message; }
      if (astralState(options.item).blocked) blocked="Sei incapacitato.";
    }
    return cavalcadeForm(options,blocked);
  }
  if (feature?.id===TRANCE) {
    const form=baseFeatureForm(feature,state,options);
    if (form.instanceId) return form;
    const offer=tranceOffer(options.item?.metadata?.[ID+"/meta"]);
    return {kind:"choice",label:"Entra in trance",fields:[],ownTurn:true,
      note:"Azione bonus · 1 minuto · "+offer.label,
      disabledReason:!offer.available ? "Punti stregoneria insufficienti." :
        options.item && astralState(options.item).blocked ? "Sei incapacitato." :
        options.item && monkBonusPlan(options.item,options.turnState,feature.id)?.reason || "",
      request:(_,sourceId)=>({fn:"activateClassFeature",params:{sourceId,featureId:TRANCE,requireInactive:true,
        resourceValues:{expectedPoints:offer.points}}})};
  }
  if (feature?.id===BASTION) {
    const points=state.resources?.[feature.id]?.[0]?.current;
    const choices=bastionOptions(points);
    let reason=choices.length ? "" : "Punti stregoneria insufficienti.";
    if (options.item) {
      try { classActionTurn(options.item,options.turnState,BASTION); }
      catch (error) {reason=error.message;}
      if (astralState(options.item).blocked) reason="Sei incapacitato.";
    }
    return {kind:"choice",selectionTargets:true,includeSource:true,selfFallback:true,ownTurn:true,label:"Proteggi",targetLabel:"Entro 9 m",
      fields:[{id:"amount",type:"select",label:"Protezione",options:choices}],
      note:"Seleziona sulla mappa una creatura che vedi per proteggerla al tuo posto.",
      disabledReason:reason,request:(values,sourceId,targetIds)=>choices.some(o=>o.value===String(values.amount))
        ? {fn:"activateClassFeature",params:{sourceId,featureId:BASTION,value:Number(values.amount),targetIds}}
        : {error:"Scegli quanti dadi assegnare."}};
  }
  if (feature?.id===IMPLOSION) {
    const offer=implosionOffer(options.item?.metadata?.[ID+"/meta"]);
    let reason=offer.available?"":"Punti stregoneria insufficienti.";
    if (options.item) {
      try { classActionTurn(options.item,options.turnState,IMPLOSION); }
      catch (error) {reason=error.message;}
      if (astralState(options.item).blocked) reason="Sei incapacitato.";
    }
    return {kind:"choice",label:"Teletrasportati",fields:[],ownTurn:true,disabledReason:reason,
      note:"Azione · "+offer.label+" · destinazione visibile entro 36 m.",
      expectedPoints:offer.points,expectedTurn:currentInitiativeTurnKey(options.turnState)};
  }
  if (feature?.id===REVELATION) {
    const form=baseFeatureForm(feature,state,options);
    if (form.instanceId) return form;
    const points=state.resources?.[feature.id]?.[0]?.current;
    return {kind:"choice",label:"Trasformati",fields:revelationBenefits.map(({id,label})=>({id,label,type:"checkbox"})),
      note:"Azione bonus · 10 minuti · 1 punto per beneficio"+(Number.isFinite(points)?" · "+points+" disponibili":""),
      disabledReason:options.item && astralState(options.item).blocked ? "Sei incapacitato." :
        options.item && monkBonusPlan(options.item,options.turnState,feature.id)?.reason || form.disabledReason || "",
      request:(values,sourceId)=>{
        const ids=revelationBenefits.filter(b=>values[b.id]===true).map(b=>b.id);
        if (!ids.length || ids.length>points) return {error:ids.length?"Punti insufficienti.":"Scegli almeno un beneficio."};
        return {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,choiceId:ids.join("+")}};
      }};
  }
  if (feature?.id===TELEPATHIC_SPEECH) return {
    kind:"choice",selectionTargets:true,label:"Collega",fields:[],targetLabel:"Entro 9 m",note:feature.description,
    disabledReason:options.item && astralState(options.item).blocked ? "Sei incapacitato." :
      options.item && monkBonusPlan(options.item,options.turnState,feature.id)?.reason || "",
    request:(_,sourceId,targetIds)=>targetIds.length===1 ? {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,targetIds}} :
      {error:"Seleziona un interlocutore."}};
  if (feature?.id===WIND_SOUL) {
    const form=baseFeatureForm(feature,state,options);
    if (form.instanceId) return form;
    let reason=form.disabledReason || "";
    if (options.item) {
      try { classActionTurn(options.item,options.turnState,feature.id); }
      catch (error) { reason=error.message; }
      if (astralState(options.item).blocked) reason="Sei incapacitato.";
    }
    return {...form,kind:"choice",selectionTargets:true,label:"Condividi volo",targetLabel:"Entro 9 m",
      note:feature.description,disabledReason:reason,
      request:(_,sourceId,targetIds)=>targetIds.length ? {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,targetIds}} :
        {error:"Seleziona le creature entro 9 m."}};
  }
  if (scribeLabel(feature?.id)) {
    const item=options.item,turn=options.turnState,meta=item?.metadata?.[ID+"/meta"] || options.meta;
    const action=scribeAction(feature.id,meta?.classFeatureState,options.card || meta?.initiativeCard || {},{
      bonusBlocked:!!item && !!monkBonusPlan(item,turn,MANIFEST_MIND)?.reason,offTurn:isOffTurn(turn,item?.id),
      reactionBlocked:options.reaction?.used || options.reaction?.blocked,incapacitated:!!item && astralState(item).blocked});
    if (!action) return {kind:"reference",fields:[],label:""};
    const {choices,label,mode}=action;
    const fields=choices.length && choices[0].poolId!==mindPool.id
      ? [{id:"mindPayment",type:"select",label:"Slot",options:choices.map(o=>({value:o.poolId,label:o.label}))}] : [];
    return {kind:"choice",label,fields,note:feature.description,
      request:(values,sourceId)=>({fn:"activateClassFeature",params:{sourceId,featureId:feature.id,mode,
        ...(choices.length?{mindPayment:values.mindPayment || choices[0].poolId}:{})}})};
  }
  if (feature?.id===POWER_SURGE) {
    const expectedTurn=currentInitiativeTurnKey(options.turnState);
    const offer=powerSurgeOffer(options.item?.metadata?.[ID+"/meta"],expectedTurn);
    if (!offer) return {kind:"reference",fields:[],label:""};
    return {kind:"choice",label:"Usa impulso",selectionTargets:true,includeSource:true,targetLabel:"Bersaglio danneggiato",fields:[],
      note:"Incantesimo da Mago · +"+offer.damage+" danni da forza · "+(offer.current===1?"1 impulso disponibile":offer.current+" impulsi disponibili"),
      request:(_,sourceId,targetIds)=>targetIds.length===1 ?
        {fn:"spendPowerSurge",params:{sourceId,targetIds,expectedTurn},done:"Impulso di Potere risolto."} :
        {error:"Scegli un solo bersaglio danneggiato dall’incantesimo."}};
  }
  if (feature?.id===DEFLECTING_SHROUD) {
    const expectedTrigger=shroudTrigger(options.item?.metadata?.[ID+"/meta"],currentInitiativeTurnKey(options.turnState));
    if (!expectedTrigger) return {kind:"reference",fields:[],label:""};
    return {kind:"choice",label:"Applica danni",selectionTargets:true,targetLabel:"Entro 18 m",fields:[],
      note:feature.description,request:(_,sourceId,targetIds)=>targetIds.length && targetIds.length<=3 ?
        {fn:"resolveDeflectingShroud",params:{sourceId,targetIds,expectedTrigger},done:"Sudario di Deviazione risolto."} :
        {error:"Seleziona da una a tre creature entro 18 m."}};
  }
  if (feature?.id===STORM_HEART) return {kind:"choice",label:"Applica danni",selectionTargets:true,targetLabel:"Entro 3 m",
    fields:elementFields(feature),note:stormHeartNote(options.card),
    disabledReason:options.item && astralState(options.item).blocked ? "Sei incapacitato." : "",
    request:(values,sourceId,targetIds)=>targetIds.length?
      {fn:"resolveStormHeart",params:{sourceId,targetIds,element:values.element || "lightning"},done:"Cuore della Tempesta risolto."}:
      {error:"Seleziona le creature visibili entro 3 m."}};
  if (feature?.id===TEMPEST_FLIGHT) return {kind:"choice",label:"Vola",fields:[],ownTurn:true,
    note:feature.description,
    disabledReason:options.item && astralState(options.item).blocked ? "Sei incapacitato." :
      options.item && monkBonusPlan(options.item,options.turnState,feature.id)?.reason || ""};
  const choice=feature && (sheetFeature(feature,options) || companionChoices(feature.id,state,options) || activeChoices(feature,state,options) || eventChoices(feature,state,options) || hpChoices(feature,state,options) || featureChoices(feature,state,options));
  if(choice) return choice;
  const spell = pcAttackFeatureSpellForm(feature, options);
  if (feature?.id===FAITHFUL_SUMMONS && options.item && !faithfulTrigger(options.item))
    return {...baseFeatureForm(feature,state,options),disabledReason:"Servono 0 PF o incapacità involontaria."};
  if (feature?.id===HAWK_SPIRIT && options.item && !hawkSpirit(options.item))
    return {...reactionForm(feature,options.reaction),disabledReason:"Serve lo Spirito Falco attivo."};
  if (feature?.id===BALANCE) {
    const uses=state.resources?.[feature.id]?.[0]?.current;
    const blocker=options.item && bendLuckBlocker(options.item);
    return {kind:"activate",label:"Normalizza tiro",fields:[],call:"activateClassFeature",
      selectionTargets:true,targetLabel:"Chi tira · 18 m",
      disabledReason:blocker || (options.reaction?.used || options.reaction?.blocked ? "Reazione non disponibile." :
        uses===0 ? "Nessun uso rimasto." : ""),
      note:"Prima del tiro con vantaggio o svantaggio. Senza selezione agisci sul tuo d20."};
  }
  if (feature?.id===BEND_LUCK) {
    const points=state.resources?.[feature.id]?.[0]?.current;
    const blocker=options.item && bendLuckBlocker(options.item,options.reaction?.inCombat===true);
    return {kind:"activate",label:"Reazione · 2 punti",fields:[],call:"activateClassFeature",
      disabledReason:blocker || ((options.reaction?.used && !options.reaction?.inCombat) || options.reaction?.blocked ? "Reazione non disponibile." :
        points<2 ? "Servono 2 punti stregoneria." : ""),
      note:"Dopo il tiro di un’altra creatura visibile, applica ±1d4 prima dell’esito."};
  }
  if (feature?.id===UNSETTLING && options.item) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,disabledReason:unsettlingBlocker(options.item,options.turnState) || form.disabledReason || ""};
  }
  if (feature?.id===ILLUSORY_SELF) {
    const form=spendForm(feature,state);
    return {...form,label:"Interponi il sosia",note:"L’attacco ti manca.",
      disabledReason:form.disabledReason || (options.reaction?.blocked || options.reaction?.used?"Reazione non disponibile.":"")};
  }
  if (feature?.id===WHISPER_BLADES && options.item) {
    const form=spendForm(feature,state);
    return {...form,disabledReason:whisperBladeBlock(options.item,options.turnState) || form.disabledReason || "",
      note:"Solo per un colpo con arma già risolto al tavolo."};
  }
  if (feature?.id===COMBAT_SHAPE && options.item) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,disabledReason:form.disabledReason || (astralState(options.item).blocked ? "Sei incapacitato." :
      monkBonusPlan(options.item,options.turnState,COMBAT_SHAPE)?.reason || "")};
  }
  if (feature?.id===BALM && options.item) return balmForm(baseFeatureForm(feature,state,options),options);
  if (feature?.id===MANTLE && options.item) return mantleForm(baseFeatureForm(feature,state,options),options);
  if (feature?.id===FAVORED) return {...baseFeatureForm(feature,state,options),label:"Aggiungi 2d4"};
  if (feature?.id===EMPOWERED_HEALING && options.item) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,label:"Spendi 1 punto",disabledReason:empoweredHealing(options.item,options.turnState).reason || form.disabledReason || ""};
  }
  if (feature?.id===UNEARTHLY_RECOVERY && options.item) {
    const form=baseFeatureForm(feature,state,options);
    const {amount,reason}=unearthlyRecovery(options.item,options.turnState);
    return {...form,label:amount?"Recupera "+amount+" PF · bonus":form.label,
      disabledReason:reason || form.disabledReason || ""};
  }
  if ([UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS].includes(feature?.id) && options.item) {
    const form=baseFeatureForm(feature,state,options);
    const shadow=feature.id===UMBRAL_FORM;
    return {...form,label:shadow ? (form.instanceId?"Torna alla forma normale":"Trasformati") : (form.instanceId?"Ripiega le ali":"Spiega le ali"),
      disabledReason:astralState(options.item).blocked ? "Sei incapacitato." :
        monkBonusPlan(options.item,options.turnState,feature.id)?.reason || form.disabledReason || ""};
  }
  if (feature?.id===SPREAD && options.item) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,cube:true,label:form.instanceId?"Congeda · bonus":"Scegli il cubo",note:"Prima casella entro 9 m.",
      disabledReason:astralState(options.item).blocked ? "Sei incapacitato." :
        monkBonusPlan(options.item,options.turnState,SPREAD)?.reason || form.disabledReason || ""};
  }
  if (options.item && (feature?.id==="stregone-fonte-di-magia" ||
      ([UNBREAKABLE,SPIRIT_TOTEM].includes(feature?.id) && !state.active?.[feature.id]?.length))) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,disabledReason:astralState(options.item).blocked ? "Sei incapacitato." :
      monkBonusPlan(options.item,options.turnState,feature.id)?.reason || form.disabledReason || ""};
  }
  if (feature?.id===COUNTERCHARM && options.item && !state.active?.[feature.id]?.length) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,disabledReason:countercharmBlocker(options.item,options.turnState) || form.disabledReason || ""};
  }
  if (feature?.id===INSPIRATION && options.item) {
    const form=baseFeatureForm(feature,state,options);
    return {...form,disabledReason:inspirationBlocker(options.item,options.turnState) || form.disabledReason || ""};
  }
  if (!spell) return baseFeatureForm(feature, state, options);
  if (spell.kind !== "effect") return spell;
  // Empty Body keeps the existing activation and end commands alongside Astral Projection.
  const effect = baseFeatureForm(feature, state, options);
  return {...effect, fields:[...spell.fields, ...effect.fields]};
}

// Parry is picked during the unarmed strike.
export function pcAttackWeaponHint(feature, quickActions) {
  if (adapterOf(feature)==="stormborn") return "Attiva il volo all’aperto dalla scheda.";
  if (adapterOf(feature)==="war-priest") return "In Attacchi scegli Sacerdote di Guerra dopo l’azione Attacco.";
  if (feature.id===PARRY) return "Scegli l’arma in Attacchi durante il colpo senz’armi.";
  return "";
}

export function missingFeatureChoice(form, values = {}) {
  return missingChoice(form,values);
}

function baseFeatureForm(feature, state, { canCamouflage=false, characterBuild = [], abilityModifiers, card, quickActions = card?.quickActions || [], reaction = {}, spellSlots }) {
  if (!feature) return { kind: "reference", fields: [], label: "" };
  if (adapterOf(feature)==="inspiring-smite") return {kind:"activate",label:"Registra uso al tavolo",call:"activateClassFeature",
    fields:[],note:"Dopo i danni di Punizione Divina. Spendi l’azione bonus e un uso di Incanalare Divinità."};
  if (feature.id===UNSTABLE) {
    const current=state.active?.[WILD_SURGE]?.[0];
    const enabled=state.enabledIds || [];
    const choices=choiceField(CLASS_FEATURE_BY_ID.get(WILD_SURGE),enabled);
    return {kind:"activate",label:"Sostituisci · reazione",call:"useClassFeatureReaction",instanceId:current?.instanceId,
      disabledReason:!current?"Richiede un Impeto in Ira.":reaction.used?"Reazione già usata.":"",
      fields:[{id:"trigger",type:"select",label:"Innesco",options:[{value:"",label:"Conferma…"},
        {value:"damage",label:"Danno subito"},{value:"failed",label:"TS fallito"}]},choices,
        ...(enabled.includes(CONTROLLED)?wildDieFields():[]),
        {id:"wildTemp",type:"number",label:"1d12 PF temporanei",min:1,max:12,value:"",showWhen:{field:"choice",value:"1"}}]};
  }
  if (feature.id===BOLSTER) return {kind:"activate",label:"Conferisci",call:"activateClassFeature",
    selectionTargets:true,includeSource:true,note:"Una creatura a contatto. Senza selezione scegli te stesso.",
    fields:[{id:"benefit",type:"select",label:"Beneficio",options:bolsterOptions},
      {id:"value",type:"number",min:1,max:3,label:"1d3 · solo recupero slot",value:""}]};
  if (feature.id===PRESENCE) {

    return {kind:"activate",label:"Usa",call:"activateClassFeature",selectionTargets:true,
      note:presenceNote({characterBuild,abilityModifiers}),fields:[{id:"presenceSave",type:"select",label:"TS Saggezza",
        options:[{value:"",label:"Esito…"},{value:"failed",label:"Fallito"},{value:"passed",label:"Superato"}]}]};
  }
  const hint = pcAttackWeaponHint(feature,quickActions);
  if (hint) return {kind:"reference",fields:[],label:"",note:hint};
  if (feature.id===BOND) {
    const options=bondedWeapons(quickActions).map(a=>({value:a.id,label:a.label}));
    return {kind:"activate",label:"Richiama",configureFeatureId:BOND,call:"activateClassFeature",note:"Azione bonus · arma sullo stesso piano.",
      fields:[{id:"weaponId",type:"select",label:"Arma vincolata",options}]};
  }
  if ((feature.sourceFeatureId || feature.id)===UNARMED_STYLE) return {kind:"activate",label:"Danno della presa",
    call:"unarmedGrapple",selectionTargets:true,note:"A inizio turno seleziona una creatura che tieni afferrata.",
    fields:[{id:"value",type:"number",label:"Contundenti · 1d4",min:1,max:4,value:""}]};
  const maneuver=maneuverForm(feature,characterBuild);
  if (maneuver) return {...maneuver,kind:"activate",label:"Usa",call:"activateClassFeature",maneuver:true};
  if (feature.id===SECOND_WIND || feature.id===QUICK_HEAL) {
    const level = characterClassLevel(characterBuild,"monaco");
    const sides = feature.id===SECOND_WIND || level>=17 ? 10 : level>=11 ? 8 : level>=5 ? 6 : 4;
    return {kind:"activate",label:"Cura",call:"activateClassFeature",
      fields:[{id:"value",type:"number",label:"Risultato di 1d"+sides,min:1,max:sides,value:""}],
      note:feature.id===SECOND_WIND?"Si aggiunge il livello da Guerriero.":"Si aggiunge il bonus di competenza."};
  }
  if (feature.id===SACRED_WEAPON || feature.id===SHARPEN) return weaponForm(feature,state,card,quickActions);
  const viaKinds = pcTurnActionViaKinds(feature.id);
  if (viaKinds.length) return turnActionViaForm(feature, viaKinds, state, canCamouflage, characterBuild.some(c=>c.classId==="ranger-revised"));
  const noOpportunity = pcNoOpportunitySpec(feature.id);
  if (noOpportunity && (!noOpportunity.whileActive || (state.activeFeatureIds || []).includes(feature.id))) {
    const move=noOpportunityForm(feature,noOpportunity,state);
    if(noOpportunity.whileActive && noOpportunity.reaction && reaction.inCombat && reaction.used)
      move.disabledReason="Reazione già usata in questo round.";
    return move;
  }
  const runtime = classFeatureRuntimeSupport(feature);
  if (pcAttackFeatureSpendable(feature)) {
    const form=spendForm(feature,state);
    if (feature.id===PEERLESS) form.note="Dopo il d20 di una tua prova, prima dell’esito, aggiungi il dado di Ispirazione.";
    if (feature.id===CUTTING) {
      form.note="Reazione · sottrai il dado prima dell’esito. Chi tira deve essere visibile entro 18 m, sentirti e non essere immune al fascino. "+featureVisualHint(feature.id);
      form.selectionTargets=true;
      if (reaction.used || reaction.blocked) form.disabledReason="Reazione non disponibile.";
    }
    return form;
  }
  if (pcAttackFeatureReactable(feature)) return reactionForm(feature, reaction);
  // Clips of a feature nothing in the game starts: shown by hand, after the table has settled it.
  if (isManualFeatureVisual(feature.id)) {
    return { kind: "visual", label: "Mostra animazione", call: "visual", fields: elementFields(feature),
      note: ["Solo animazione: non cambia nulla.", featureVisualHint(feature.id)].filter(Boolean).join(" ") };
  }
  if (classFeatureIsReferenceOnly(feature)) return { kind: "reference", fields: [], label: "" };
  if (!runtime.ready) return { kind: "manual", fields: [], label: "", note: "Non automatizzata: risolvila al tavolo." };
  const adapter = adapterOf(feature);
  const enabledIds = Array.isArray(state.enabledIds) ? state.enabledIds : [];
  const active = Array.isArray(state.active?.[feature.id]) ? state.active[feature.id] : [];
  const resources = Array.isArray(state.resources?.[feature.id]) ? state.resources[feature.id] : [];
  const firstPool = resources[0] || null;
  const remaining = firstPool && !firstPool.unlimited && Number.isFinite(firstPool.current) ? firstPool.current : null;
  const targeting = classFeatureTargeting(feature, characterBuild);
  const selectionTargets = targeting.mode === "single-target";

  if (oathCapstone(feature.id) && !active.length) {
    const slot=remaining===0?fifthSlot(spellSlots):null;
    return {kind:"activate",fields:[],label:slot?"Attiva · slot 5°":"Attiva",call:"activateClassFeature",
      ...(slot?{capstoneSlot:5}:{}),
      disabledReason:remaining===0 && !slot?"Uso giornaliero e slot di 5° esauriti.":""};
  }
  if (feature.id===GLORIOUS) return {kind:"activate",label:"Registra uso al tavolo",fields:[],call:"activateClassFeature",
    disabledReason:reaction.used || reaction.blocked?"Reazione non disponibile.":remaining===0?"Nessun uso rimasto.":"",
    note:"Spendi la reazione e un uso di Difesa Gloriosa."};
  if (adapter === "wild-magic-surge") {
    return { kind: "wild-magic", fields: [], label: "Tira l'Impulso", note: "Scrivi il d100: il motore applica l'esito dove può." };
  }
  if (feature.id===SENTINEL) return {kind:"activate",label:"Resta a 1 PF",fields:[],
    disabledReason:remaining===0?"Nessun uso rimasto.":"",note:"Quando scendi a 0 PF senza morire sul colpo."};
  // Controls of their own, in the sheet only.
  if (PC_ATTACK_SHEET_ADAPTERS.has(adapter) || feature.innateSpell || feature.hpTrait) {
    return { kind: "sheet", fields: [], label: "Apri nella scheda", note: "Si usa dalla scheda personaggio, con i suoi controlli." };
  }
  if (adapter === "lay-on-hands") {
    return {
      kind: "activate", label: "Usa", call: "applyLayOnHands", selectionTargets: true,
      fields: [
        { id: "mode", type: "select", label: "Modo", options: [{ value: "heal", label: "Cura (punti)" }, { value: "disease-poison", label: "Malattie o veleni (5 punti l'uno)" }] },
        { id: "value", type: "number", label: "Punti o malattie", min: 1, ...(remaining !== null ? { max: remaining } : {}), value: remaining === 0 ? "" : "1" },
      ],
      disabledReason: remaining === 0 ? "Nessun punto rimasto." : "",
    };
  }
  if (adapter === "purifying-touch") {
    return { kind: "activate", label: "Usa", call: "purifyClassFeatureSpell", selectionTargets: true,
      fields: [{ id: "spell", type: "target-spell", label: "Incantesimo da terminare" }],
      disabledReason: remaining === 0 ? "Nessun uso rimasto." : "" };
  }
  // Font of Magic: create a spell slot with points, or turn a slot into points.
  // Only what the sorcerer can do now: a slot its level allows and its points pay for; a slot it has left to convert.
  if (adapter === "sorcery-source") {
    const sorcererLevel = Array.isArray(characterBuild) && characterBuild.length ? characterClassLevel(characterBuild, "stregone") : Infinity;
    const options=sorcerySlotOptions(feature,sorcererLevel,remaining,spellSlots);
    return { kind: "activate", label: "Conferma", call: "sorcerySource", fields: options.length ? [{ id: "operation", type: "select", label: "Operazione", options }] : [],
      note: "Gli slot creati restano finché li spendi o fino al riposo lungo.",
      disabledReason: options.length ? "" : "Nessuna operazione possibile: punti e slot esauriti." };
  }
  // Trasformazioni, lotto W6: Combat Wild Shape's healing, in a form: a slot left, and its 1d8 per level rolled at the table.
  if (adapter === "wild-shape-slot-heal") {
    const required = classFeatureRequiredActiveFeatureId(feature);
    const inForm=(state.activeFeatureIds || []).some(wildForm);
    const slots=Array.isArray(spellSlots) ? spellSlots.filter(s=>s.current>0)
      : Array.from({length:9},(_,i)=>({level:i+1}));
    const options=slots.map(({level,pact})=>({value:(pact?"pact-":"")+level,
      label:(pact?"Slot del Patto di ":"Slot di ")+level+"° · "+level+"d8"}));
    return { kind: "activate", label: "Cura", call: "activateClassFeature",
      fields: options.length ? [
        { id: "slotLevel", type: "select", label: "Slot", options },
        { id: "value", type: "number", label: "PF recuperati (tirati al tavolo)", min: 1, max: Math.max(...slots.map(s=>s.level))*8, value: "" },
      ] : [],
      note: "Azione bonus in forma, 1d8 per livello dello slot sui PF della forma.",
      disabledReason: !inForm ? `Richiede prima ${CLASS_FEATURE_BY_ID.get(required)?.name || "la Forma Selvatica"}.`
        : options.length ? "" : "Nessuno slot rimasto." };
  }
  // Both the group and individual short rest already restore the points.
  if (adapter === "sorcerous-restoration") return { kind: "reference", fields: [], label: "" };
  // Unsettling Words: the Bardic Inspiration die rolled at the table, on the creature selected.
  if (adapter === "unsettling-words") {
    const die = resolveClassFeatureResourceDie(CLASS_FEATURE_RESOURCE_POOL_BY_ID.get(BARDIC_INSPIRATION_POOL_ID), characterBuild);
    const faces = Number(String(die || "").match(/d(\d+)/iu)?.[1]);
    const known = Number.isInteger(faces) && faces > 0;
    return { kind: "activate", label: "Usa", call: "activateClassFeature", selectionTargets: true,
      fields: [{ id: "value", type: "number", label: `Risultato del dado${die ? ` (${die})` : ""}`, min: 1, ...(known ? { max: faces } : {}), value: "" }],
      note: "Seleziona una creatura che vedi entro 18 m e inserisci il risultato del dado.",
      disabledReason: remaining === 0 ? "Nessuna Ispirazione Bardica rimasta." : !known ? "Dado di Ispirazione Bardica non disponibile." : "" };
  }
  if (feature.id===PANACHE) return {kind:"activate",label:"Confronta",call:"activateClassFeature",selectionTargets:true,
    fields:[{id:"persuasion",type:"number",label:"Persuasione · totale",min:-99,max:999,value:""},
      {id:"insight",type:"number",label:"Intuizione avversaria · totale",min:-99,max:999,value:""},
      {id:"attitude",type:"select",label:"Atteggiamento",options:[{value:"auto",label:"Dal token"},
        ...feature.choiceOptions.map(c=>({value:c.id,label:c.label}))]}],
    note:"Conferma che possa sentirti e conosca una lingua in comune. La parità consuma l’azione."};
  if (feature.id===STUDY) return {kind:"activate",label:"Confronta",call:"activateClassFeature",selectionTargets:true,
    fields:[{id:"insight",type:"number",label:"Intuizione · totale",min:-99,max:999,value:""},
      {id:"deception",type:"number",label:"Inganno avversario · totale",min:-99,max:999,value:""}],
    note:"Scegli una creatura visibile. Solo un successo sostituisce il bersaglio studiato."};
  // Spell Thief: the spell, denied or stolen, on the caster selected; trigger, DC and save confirmed at the table.
  if (adapter === "spell-thief") {
    return { kind: "activate", label: "Usa", call: "activateClassFeature", selectionTargets: true,
      fields: [
        { id: "spell", type: "spell-text", label: "Incantesimo" },
        { id: "spellMode", type: "select", label: "Risoluzione", options: [{ value: "deny", label: "Solo effetto negato" }, { value: "steal", label: "Incantesimo rubato per 8 ore" }] },
        { id: "spellLevelConfirmed", type: "checkbox", label: "Confermo che il Ladro può lanciare questo livello", showWhen: { field: "spellMode", value: "steal" } },
      ],
      note: theftNote({characterBuild,abilityModifiers}),
      disabledReason: remaining === 0 ? "Nessun uso rimasto." : "" };
  }
  if (adapter === "resource-only" && isTwinnedSpell(feature)) {
    return { kind: "activate", label: "Usa", call: "activateClassFeature", twinned: true,
      fields: [{ id: "spellLevel", type: "number", label: "Livello dell'incantesimo (0–9)", min: 0, max: 9, value: "0" }] };
  }
  // The generic path: the variant to choose, the automatic outcomes of the features it activates, an aura that toggles.
  const aura = targeting.mode === "aura" && feature.trackingMode !== "instant";
  const repeatable = adapter === BARDIC_INSPIRATION_ADAPTER || feature.id===INFEST || feature.id===TRANSMUTER_STONE;
  if (active.length && aura) {
    return { kind: "toggle", label: "Disattiva", fields: [], instanceId: active[0].instanceId, auraMeters: targeting.rangeMeters ?? null };
  }
  if (active.length && !repeatable) {
    return { kind: "end", label: feature.id==="barbaro-ira" ? "Fine Ira · bonus" : wildForm(feature.id) ? "Ritorna · bonus" : "Termina", fields: [], instanceId: active[0].instanceId };
  }
  const required = [...new Set([
    ...(classFeatureAutoActivateParentFeatureId(feature) ? [] : [classFeatureDurationParentFeatureId(feature)]),
    classFeatureRequiredActiveFeatureId(feature),
  ].filter(Boolean))];
  const missing = required.find((id) => !(state.activeFeatureIds || []).includes(id)) || "";
  const fields = [choiceField(feature, enabledIds)].filter(Boolean);
  if (feature.id===TRANSMUTER_STONE && fields.length) {
    fields[0].label="Beneficio";
    if (active[0]?.choiceId) fields[0].value=active[0].choiceId;
  }
  if (feature.id===WILD_SURGE) fields.push({id:"wildTemp",type:"number",label:"1d12 PF temporanei",min:1,max:12,
    value:"",showWhen:{field:"choice",value:"1"}});
  if (enabledIds.includes(CONTROLLED) && (feature.id===WILD_SURGE
    || (feature.id==="barbaro-ira" && enabledIds.includes(WILD_SURGE))))
    fields.push(...wildDieFields());
  // Trasformazioni, lotto W2a (docs/PIANO_TRASFORMAZIONI.md): the form to take, for a pill that carries one.
  const transformation = transformationTemplateOf(feature);
  if (transformation) fields.push({ id: "form", type: "transformation-form", label: "Forma", kind: transformation.kind });
  for (const childId of Array.isArray(feature.autoActivateFeatureIds) ? feature.autoActivateFeatureIds : []) {
    if (!enabledIds.includes(childId)) continue;
    const child = CLASS_FEATURE_BY_ID.get(childId);
    const field = child ? choiceField(child, enabledIds, { id: `auto:${childId}`, label: `Esito automatico: ${child.name}` }) : null;
    if (field) fields.push(field);
    // CAP-TEMP: an automatic choice whose temporary hit points take a die (Wild Surge's Shadowy Tendrils): its roll,
    // shown only for that choice.
    for (const option of field ? classFeatureChoiceOptions(child) : []) {
      const die = classFeatureTemporaryHpDie(child, option.id);
      if (!die) continue;
      fields.push({ id: `autoValue:${childId}:${option.id}`, type: "number", label: `${option.label}: ${die} di PF temporanei`,
        min: 1, max: Number(die.slice(2)), value: "", showWhen: { field: `auto:${childId}`, value: option.id } });
    }
  }
  return {
    kind: aura ? "toggle" : "activate",
    label: aura ? "Attiva" : feature.trackingMode === "instant" ? "Usa" : "Attiva",
    call: "activateClassFeature", fields, selectionTargets,
    ...(feature.id===TRANSMUTER_STONE?{label:active.length?"Aggiorna pietra":"Assegna pietra",includeSource:true}:{}),
    ...(feature.id===SPIRIT_TOTEM?{totem:true,selectionTargets:true,includeSource:true}:{}),
    ...(aura ? { auraMeters: targeting.rangeMeters ?? null } : {}),
    ...(feature.id===WATCHERS_WILL ? {note:willSelection}
      : activationVisualHint(feature, enabledIds) ? { note: activationVisualHint(feature, enabledIds) } : {}),
    disabledReason: missing ? `Richiede prima ${CLASS_FEATURE_BY_ID.get(missing)?.name || "la capacità collegata"}.` : "",
  };
}

// The runtime call for a form and the values the GM entered: { fn, params } for classFeatureRuntime.js, or an error
// message. targetIds: the map selection (when the feature takes one); spell: the target's spell chosen.
export function pcAttackFeatureRequest(feature, form, values = {}, { sourceId = "", targetIds } = {}) {
  if (!feature || !form || ["reference","manual","sheet"].includes(form.kind)) return { error: "Capacità non disponibile." };
  if (feature.id===IMPLOSION) return form.disabledReason ? {error:form.disabledReason} : {fn:"placeClassFeatureVisual",
    cell:{ruleId:"boss-action-area:teleport:120ft",meters:36,prompt:"Scegli una casella libera visibile entro 36 m."},
    params:{sourceId,featureId:feature.id,expectedPoints:form.expectedPoints,expectedTurn:form.expectedTurn},done:"Implosione risolta."};
  if (feature.id===TEMPEST_FLIGHT) return {fn:"placeClassFeatureVisual",
    cell:{ruleId:"boss-action-area:teleport:10ft",meters:3,prompt:"Scegli una casella libera entro 3 m."},
    params:{sourceId,featureId:feature.id},done:"Volo completato."};
  if (form.kind==="choice") return choiceRequest(form,values,sourceId,targetIds);
  if (form.kind==="activate" && (feature.id===SHARPEN || feature.id===SACRED_WEAPON)) {
    if (form.disabledReason) return {error:form.disabledReason};
    const missing = missingFeatureChoice(form,values);
    if (missing) return {error:missing.id==="value"?"Scegli quanti ki spendere.":"Scegli un’arma disponibile."};
    const weapon = feature.id===SHARPEN ? {weaponId:values.weaponId,value:Number(values.value)} : {choiceId:values.choiceId};
    return {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,requireInactive:true,...weapon}};
  }
  if (form.kind === "feature-spell") return form.disabledReason ? {error:form.disabledReason}
    : {featureSpell:{featureId:feature.id, spellId:form.spellId}};
  if (oathCapstone(feature.id) && form.capstoneSlot===5) return {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,slotLevel:5}};
  if (feature.id===UNSTABLE) {
    if (!values.trigger || !values.choice) return {error:"Indica l’innesco e il nuovo esito."};
    const wildDice=values.wildDie1 || values.wildDie2 ? [values.wildDie1,values.wildDie2] : null;
    const error=controlledError(values.choice,wildDice,form.fields.some(f=>f.id==="wildDie1"));
    if (error) return {error};
    return {fn:form.call,params:{sourceId,featureId:UNSTABLE,instanceId:form.instanceId,trigger:values.trigger,
      choiceId:values.choice,value:values.wildTemp,wildDice},done:"Impeto sostituito."};
  }
  if (feature.id===BOLSTER) {
    const ids=(targetIds || []).filter(id=>id!==sourceId);
    if (ids.length>1) return {error:"Scegli una sola creatura."};
    try {
      return {fn:form.call,params:{sourceId,featureId:BOLSTER,targetIds:ids.length?ids:[sourceId],
        ...bolsterChoice(values.benefit || "bonus-d20",values.value)}};
    } catch (error) { return {error:error.message}; }
  }
  if (feature.id===PRESENCE) {
    const params={sourceId,featureId:PRESENCE};

    const ids=(targetIds || []).filter(id=>id!==sourceId);
    if (ids.length!==1) return {error:"Scegli una creatura."};
    if (!["failed","passed"].includes(values.presenceSave)) return {error:"Indica l’esito del TS Saggezza."};
    return {fn:form.call,params:{...params,targetIds:ids,presenceSave:values.presenceSave},
      done:values.presenceSave==="failed" ? "Bersaglio spaventato." : "Bersaglio immune per 24 ore."};
  }
  if (feature.id===BOND) {
    const weaponId=values.weaponId || form.fields[0]?.options[0]?.value;
    if (!weaponId) return {error:"Scegli un’arma vincolata."};
    return {fn:"activateClassFeature",params:{sourceId,featureId:BOND,weaponId}};
  }
  if (form.call==="unarmedGrapple") {
    const ids=(targetIds || []).filter(id=>id!==sourceId);
    if (ids.length!==1) return {error:"Scegli una creatura afferrata."};
    return {fn:form.call,params:{sourceId,targetIds:ids,value:Number(values.value)},done:"Presa applicata."};
  }
  if (form.maneuver) {
    const value=Number(values.value);
    const ids=(targetIds || []).filter(id=>id!==sourceId);
    if (form.selectionTargets && ids.length!==1) return {error:"Scegli un solo alleato."};
    if (form.fields.length && (!Number.isInteger(value) || value<1 || value>form.sides)) return {error:"Indica il risultato del dado."};
    if (form.check && !/^-?\d{1,3}$/.test(String(values.checkTotal))) return {error:"Inserisci il totale prima del dado."};
    return {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,targetIds:ids,...(form.fields.length?{value}:{}),
      ...(form.swap?{armorRecipient:values.armorRecipient || "self"}:{}),...(form.check?{checkTotal:values.checkTotal}:{})}};
  }
  if (feature.id===SECOND_WIND || feature.id===QUICK_HEAL) {
    const value = Number(values.value);
    if (!Number.isInteger(value) || value<1 || value>form.fields[0].max) return {error:"Indica il risultato del dado."};
    return {fn:"activateClassFeature",params:{sourceId,featureId:feature.id,value}};
  }
  // Lot T4a: the Azioni tab's command, run by the console (pc-attack.js), with the feature that grants the action.
  if (form.call === "turn-action") {
    const kinds = Array.isArray(form.kinds) ? form.kinds : [];
    const kind = kinds.length > 1 ? String(values.action || kinds[0]) : kinds[0];
    if (!kinds.includes(kind)) return { error: "Scegli l'azione." };
    if (kind === "stabilize") {
      const ids=(Array.isArray(targetIds)?targetIds:[]).filter(id=>id && id!==sourceId);
      if (ids.length!==1) return {error:"Seleziona solo la creatura morente."};
      return {turnAction:{kind,via:feature.id,targetId:ids[0],mode:"kit"}};
    }
    if (kind === "help") {
      const ids = (Array.isArray(targetIds) ? targetIds : []).filter((id) => id && id !== sourceId);
      if (ids.length !== 1) return { error: "Seleziona sulla mappa una sola creatura: l'alleato da aiutare, o il nemico." };
      return { turnAction: { kind, via: feature.id, targetId: ids[0], mode: PC_HELP_MODES.includes(values.mode) ? values.mode : PC_HELP_MODES[0] } };
    }
    const stealth = kind === "hide" ? String(values.stealth ?? "").trim() : "";
    const camouflage=kind==="hide" && values.camouflage===true;
    if (camouflage && !stealth) return {error:"Inserisci il totale di Furtività senza modifiche."};
    return { turnAction: { kind, via: feature.id, ...(camouflage?{camouflage}:{}), ...(stealth !== "" ? { stealth: Number(stealth) } : {}) } };
  }
  // Lot T4b: the console's command for a movement without opportunity attacks; the Mantle's creatures from the map.
  if (form.call === "no-opportunity") {
    const ids = [...new Set((Array.isArray(targetIds) ? targetIds : []).filter(Boolean))];
    if (feature.id===BALM && form.selection) return balmRequest(form,ids.filter(id=>id!==sourceId),values);
    if (form.selectionTargets && !ids.length) return { error: "Seleziona sulla mappa le creature a cui dare PF temporanei." };
    if (feature.id===MANTLE && form.selection) {
      if (form.selection.length!==ids.length || ids.some(id=>!form.selection.includes(id))) return {error:"Selezione cambiata. Verifica i destinatari."};
      const movingIds=ids.filter(id=>values["move:"+id]===true && form.fields.some(field=>field.id==="move:"+id));
      return {noOpportunity:{via:feature.id,targetIds:ids,movingIds}};
    }
    return { noOpportunity: { via: feature.id, targetIds: form.selectionTargets ? ids : [] } };
  }
  if (form.call === "reaction") {
    return { fn: "useClassFeatureReaction", params: { sourceId, featureId: feature.id, ...(values.element ? { element: values.element } : {}) },
      done: `Reazione segnata: ${feature.name}.` };
  }
  if (form.call === "visual") {
    return { fn: "showClassFeatureVisual", params: { sourceId, featureId: feature.id, ...(values.element ? { element: values.element } : {}) }, done: `Animazione mostrata: ${feature.name}.` };
  }
  if (form.call === "spend") {
    const amount = form.variable ? Number(values.amount) : form.amount;
    if (!Number.isInteger(amount) || amount < 1) return { error: `Inserisci quanti ${form.poolName} spendere.` };
    if (form.remaining !== null && form.remaining !== undefined && amount > form.remaining) return { error: `Non basta: ${form.poolName} ${form.remaining}.` };
    const selected=feature.id===CUTTING && targetIds?.length;
    if (selected && targetIds.length!==1) return {error:"Seleziona solo chi tira."};
    return { fn: "adjustClassFeatureResource", args: [sourceId, form.poolId, { delta: -amount }, { featureId: feature.id,...(selected?{visualTargetIds:targetIds}:{}) }], done: `Risorsa spesa: ${form.poolName} −${amount} (${feature.name}).` };
  }
  if (form.call === "sorcerySource") {
    const choice=form.fields[0]?.options?.find(option=>option.value===values.operation);
    if (!choice) return { error: "Scegli l'operazione." };
    const {slotLevel,create,slotPact}=choice;
    return { fn: create ? "createClassFeatureSpellSlot" : "convertClassFeatureSpellSlot",
      params: { sourceId, featureId: feature.id, slotLevel,...(create?{}:{slotPact}) },
      done: create ? `Slot di ${slotLevel}° creato.` : `Slot di ${slotLevel}° convertito in punti.` };
  }
  if ((form.kind === "toggle" && form.instanceId) || form.kind === "end") {
    return { fn: "deactivateClassFeature", args: [sourceId, form.instanceId, ...(feature.id==="barbaro-ira" || feature.id===SPREAD || [UMBRAL_FORM,DRAGON_WINGS,DIVINE_WINGS].includes(feature.id) || wildForm(feature.id) ? [{voluntary:true}] : [])] };
  }
  if (feature.id===SPREAD) return {fn:"activateClassFeature",
    cell:{ruleId:"boss-action-area:teleport:30ft",meters:9,prompt:"Scegli la prima casella del cubo entro 9 m."},
    params:{sourceId,featureId:SPREAD,expectedCube:""}};
  if (feature.id===SPIRIT_TOTEM) {
    if (!["orso","falco","unicorno"].includes(values.choice)) return {error:"Scegli lo spirito."};
    return {fn:"activateClassFeature",cell:{ruleId:"boss-action-area:teleport:60ft",meters:18,prompt:"Scegli il punto visibile dello spirito entro 18 m."},
      params:{sourceId,featureId:feature.id,choiceId:values.choice,targetIds:values.choice==="orso"?targetIds || []:[]}};
  }
  const targets = form.selectionTargets && Array.isArray(targetIds) && (targetIds.length || feature.id===WATCHERS_WILL) ? { targetIds } : {};
  if (form.call === "applyLayOnHands") {
    const mode = values.mode === "disease-poison" ? "disease-poison" : "heal";
    return { fn: "applyLayOnHands", params: { sourceId, featureId: feature.id, ...targets, mode,
      ...(mode === "heal" ? { value: values.value } : { conditionCount: values.value }) } };
  }
  if (form.call === "purifyClassFeatureSpell") {
    if (!values.spell?.instanceId && !values.spell?.name) return { error: "Il bersaglio non ha incantesimi attivi da terminare." };
    return { fn: "purifyClassFeatureSpell", params: { sourceId, featureId: feature.id, ...targets,
      spellInstanceId: values.spell.instanceId || "", spellName: values.spell.name || "" } };
  }
  if (form.twinned) {
    const cost = classFeatureTwinnedSpellCost(values.spellLevel);
    if (cost === null) return { error: "Inserisci un livello di incantesimo tra 0 e 9." };
    return { fn: "activateClassFeature", params: { sourceId, featureId: feature.id, resourceValues: { [twinnedSpellPoolId(feature)]: cost } } };
  }
  const adapter = adapterOf(feature);
  if (adapter === "wild-shape-slot-heal") {
    const options=form.fields?.[0]?.options || [];
    const key=String(values.slotLevel || options[0]?.value || "");
    if (!options.some(o=>o.value===key)) return {error:"Scegli lo slot."};
    const slotLevel=Number(key.replace(/^pact-/,""));
    if (!String(values.value ?? "").trim()) return { error: `Inserisci il risultato dei ${slotLevel}d8.` };
    return { fn: "activateClassFeature", params: { sourceId, featureId: feature.id, slotLevel,
      ...(key.startsWith("pact-")?{slotPact:true}:{}),value:Number(values.value) } };
  }
  if (adapter === "unsettling-words") {
    if (!String(values.value ?? "").trim()) return { error: "Inserisci il risultato del dado." };
    return { fn: "activateClassFeature", params: { sourceId, featureId: feature.id, ...targets, value: values.value } };
  }
  if (feature.id===PANACHE) {
    try {
      const contest=panacheContest(values);
      return {fn:form.call,params:{sourceId,featureId:PANACHE,...targets,contest,choiceId:values.attitude || "auto"},
        done:contest.persuasion>contest.insight?"Prova superata · Spavalderia dura fino a 1 minuto salvo immunità.":"Prova fallita · azione spesa."};
    } catch (error) {return {error:error.message};}
  }
  if (feature.id===STUDY) {
    try {
      const contest=studyContest(values);
      return {fn:form.call,params:{sourceId,featureId:STUDY,...targets,contest},
        done:contest.insight>contest.deception?"Bersaglio studiato · 1 minuto.":"Prova fallita. Resta il bersaglio precedente, se presente."};
    } catch (error) {return {error:error.message};}
  }
  if (adapter === "spell-thief") {
    const spell = getSpellDefinition(String(values.spell || "").trim());
    if (!spell) return { error: "Scegli un incantesimo dal catalogo." };
    const spellMode = values.spellMode === "steal" ? "steal" : "deny";
    return { fn: "activateClassFeature", params: { sourceId, featureId: feature.id, ...targets, spellId: spell.id, spellMode,
      spellLevelConfirmed: spellMode === "steal" && values.spellLevelConfirmed === true } };
  }
  // A rolled outcome left empty (Wild Surge's d8): the roll comes first.
  const unrolled = (Array.isArray(form.fields) ? form.fields : []).find((field) => field.rolled && !String(values[field.id] ?? "").trim());
  if (unrolled) return { error: `Indica l'esito tirato (${unrolled.label}).` };
  const autoChoiceIds = Object.fromEntries(Object.entries(values)
    .filter(([key, value]) => key.startsWith("auto:") && value).map(([key, value]) => [key.slice(5), value]));
  const wildDice=values.wildDie1 || values.wildDie2 ? [values.wildDie1,values.wildDie2] : null;
  const error=controlledError(autoChoiceIds[WILD_SURGE] || values.choice,wildDice,form.fields?.some(f=>f.id==="wildDie1"));
  if (error) return {error};
  // The die of the automatic choice taken, when it asks one (its field shows only for that choice).
  const autoChoiceValues = {};
  for (const [childId, choiceId] of Object.entries(autoChoiceIds)) {
    const child = CLASS_FEATURE_BY_ID.get(childId);
    const die = classFeatureTemporaryHpDie(child, choiceId);
    if (!die) continue;
    const roll = Number(String(values[`autoValue:${childId}:${choiceId}`] ?? "").trim());
    if (!Number.isInteger(roll) || roll < 1 || roll > Number(die.slice(2))) {
      return { error: `Inserisci il ${die} tirato per i PF temporanei (1–${die.slice(2)}).` };
    }
    autoChoiceValues[childId] = roll;
  }
  // The form of a transformation (lotto W2a): required in the console; the runtime checks it against the limits.
  const formField = (Array.isArray(form.fields) ? form.fields : []).some((field) => field.type === "transformation-form");
  if (formField && !(values.form && typeof values.form === "object")) {
    return { error: "Scegli la forma: una delle forme rapide, o «Altra forma…»." };
  }
  return { fn: "activateClassFeature", params: { sourceId, featureId: feature.id, ...targets,
    ...(values.choice ? { choiceId: values.choice } : {}), ...(Object.keys(autoChoiceIds).length ? { autoChoiceIds } : {}),
    ...(wildDice?{wildDice}:{}),
    ...(feature.id===WILD_SURGE && values.choice==="1" ? {value:values.wildTemp}:{}),
    ...(Object.keys(autoChoiceValues).length ? { autoChoiceValues } : {}),
    ...(formField ? { transformationForm: values.form } : {}),
    // 16/11/2026: the form's portrait on the token, when its box is ticked (pcAttackTransformationField.js).
    ...(formField && values.formPortrait && typeof values.formPortrait === "object" ? { transformationPortrait: values.formPortrait } : {}) } };
}
