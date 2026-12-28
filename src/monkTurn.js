import { UNSETTLING, ANIMATE_ITEM, dancingDodgeActive } from "./bardOptions.js";
import { ATHLETE, INSPIRING, LEGEND, MORTAL_BULWARK } from "./paladinGlory.js";
import { starArrow } from "./druidStars.js";
import { STARRY, STAR_ARROW, wildfireSource, wildfireDodging, fungalZombie, COMBAT_SHAPE, SPREAD, SPIRIT_TOTEM, HIDDEN_PATHS, SUMMER_BALM, WILD_SHAPE } from "./druidOptions.js";
import { NIGHT_STEPS, WAR_PRIEST, MOVE_COPY, NATURE_MASTER, CLERIC_HARNESS } from "./clericOptions.js";
import { HARNESS } from "./paladinOptions.js";
import { PEACE } from "./paladinRedemption.js";
import { invincibleConqueror } from "./paladinConquest.js";
import { ENMITY, SOUL, swornEnemy } from "./paladinVengeance.js";
import { animalTurn, coordinated, storm } from "./revisedAnimalTurn.js";
import { AIM } from "./rogueAim.js";
import { WOLF_TRIP, EAGLE_SPIRIT } from "./totemWarrior.js";
import { POWER, ADEPT, BULWARK, TELEKINETIC_MASTER } from "./psiWarrior.js";
import { GIANT, FROST, HILL, STORM } from "./runeKnight.js";
import { samuraiExtraTurn } from "./samuraiTurn.js";
import { markChoice } from "./cavalier.js";
import { RALLY, COMMAND } from "./battleMaster.js";
import { WHISPER_MANTLE } from "./bardWhispers.js";
import { FLOURISH } from "./bardSwords.js";
import { MANTLE, MAJESTY, UNBREAKABLE } from "./bardSongs.js";
import { BATTLE_MAGIC, knownBardSpell } from "./bardSpells.js";
import { spellCastWithOneAction } from "./spellCastPhaseCore.js";
import { RAPID, SPIRIT, CURVE, CHARGE, IMPROVED_MAGIC, WAR_MAGIC, BOND, SECOND_WIND, SURGE } from "./classProgression.js";
import { HAND, TRICK } from "./arcaneTrickster.js";
import { SOUL_POWER, SOUL_DICE, PSI_TELEPORT, GUIDED, soulDie, BLADES, bladeId, isBlade, isSecondBlade } from "./soulknife.js";
import { COUNTER, defendedPrey } from "./rangerSlayerDefense.js";
import { companionOf, PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { TIDE } from "./rangerSwarm.js";
import { NATURES_VEIL } from "./rangerOptions.js";
import { PLANAR, ETHEREAL, PREY, DISTANT, HORIZON, distantMode, distantProgress, distantAttack } from "./rangerHorizon.js";
import { SCOUT, deepAttack, deepFeature, DREAD, GLOOM, STALKER, dreadMode, gloomAttack } from "./rangerGloom.js";
import { hunterAttack, hunterModes } from "./rangerMultiattack.js";
import { hunterId, HUNTER, HORDE, hordeAttack, GIANT_KILLER, giantSize } from "./rangerHunter.js";
import { MANIFEST_MIND } from "./wizardScribe.js";
import { BLADESONG } from "./wizardOptions.js";
import { TRANCE, REVELATION, TELEPATHIC_SPEECH, TEMPEST_FLIGHT, UMBRAL_FORM, SHADOW_WALK, SHADOW_HOUND, DRAGON_WINGS, DIVINE_WINGS, UNEARTHLY_RECOVERY } from "./sorcererOptions.js";
import { GHOST_WALK } from "./phantom.js";
import { ELEGANT, DETAILS } from "./rogueOptions.js";
import { STUDY } from "./rogueInquisitive.js";
import { ID } from "./constants.js";
import { firstFormAttackId } from "./spellGrantedActionsCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { classFeatureConditionInstance, characterClassLevel } from "./classFeatureCore.js";
import { classFeatureResourceStatus, getClassFeatureDefinition, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { initiativeTurnCreatureId, reactionBlocked, hasReactionUsed } from "./reactionTrackerCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { targetArmorClassEffects, targetEffectiveArmorClass } from "./pcAttackTargetFactsCore.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { kenseiWeapon } from "./monkKensei.js";
import { astralState } from "./monkAstral.js";
import { CLAWS, FORM, BEAST } from "./beastForm.js";
import { ARMS, VISAGE, AWAKENED, ARC, SHIELD, BOLT, SHOT, SHARPEN, DRUNKEN, FRENZY, LUCK, SHADOW_STEP, DEDICATED, FUELED, QUICK_HEAL, FOCUS } from "./monkOptions.js";
import { monkSummary } from "./monkCore.js";

const META = ID + "/meta";
const SUDDEN="ladro-esploratore-colpo-improvviso";
export const suddenStrike=card=>!!card?.characterBuild?.some(c=>c.subclassId==="ladro-esploratore" && c.level>=17) && has(card,SUDDEN);
const RETALIATION="barbaro-cammino-del-berserker-ritorsione";
const BERSERKER_FRENZY="barbaro-cammino-del-berserker-frenesia";
const FLURRY = "monaco-ki-raffica-di-colpi";
import { ZEALOUS } from "./zealot.js";
import { WILD_REPEAT } from "./barbarianWild.js";
import { PULSE } from "./stormHerald.js";
const BONUS = new Map([[UNSETTLING,"unsettling"],["bardo-ispirazione-bardica","inspiration"],[MANTLE,"mantle"],[MAJESTY,"majesty"],[UNBREAKABLE,"presence"],[WHISPER_MANTLE+"-end","endShadow"],[ATHLETE,"athlete"],[INSPIRING,"inspiring"],[LEGEND,"legend"],[MORTAL_BULWARK,"mortalBulwark"],[HARNESS,"harness"],[NIGHT_STEPS,"nightSteps"],[MOVE_COPY,"moveCopy"],[NATURE_MASTER,"natureOrder"],[CLERIC_HARNESS,"harness"],[PEACE,"peace"],[ENMITY,"enmity"],[TIDE,"tide"],[NATURES_VEIL,"veil"],[PLANAR,"planar"],[ETHEREAL,"ethereal"],[PREY,"prey"],[GHOST_WALK,"ghost"],[ELEGANT,"elegant"],[DETAILS,"details"],[STUDY,"study"],[HAND,"mageHand"],[TRICK,"distract"],["ladro-furfante-mani-veloci","hands"],["ladro-azione-scaltra","cunning"],["ranger-svanire","vanish"],["ranger-revised-svanire","vanish"],["ranger-revised-passo-veloce","fleet"],["ladro-pianificatore-maestro-di-tattiche","tactics"],
  [AIM,"aim"],[ZEALOUS,"zealous"],[PULSE,"stormAura"],[WILD_REPEAT,"wildSurge"],[WOLF_TRIP,"wolf"],[EAGLE_SPIRIT,"eagle"],["barbaro-ira","rage"],[BULWARK,"bulwark"],[ADEPT,"leap"],[POWER,"recover"],[SOUL_POWER,"recover"],[PSI_TELEPORT,"psiTeleport"],[GIANT,"giant"],[FROST,"frost"],[HILL,"hill"],[STORM,"storm"],[SPIRIT,"spirit"],[BOND,"bond"],[SECOND_WIND,"windHeal"],[ARMS,"astral"],[VISAGE,"astral"],[AWAKENED,"astral"],[ARC,"arc"],[SHIELD,"light"],[SHOT,"shot"],[SHARPEN,"sharpen"],[SHADOW_STEP,"shadow"],[FLURRY,"flurry"],["monaco-ki-passo-del-vento","wind"],["monaco-ki-difesa-paziente","patient"]]);
BONUS.set(COMBAT_SHAPE,"moonHeal");
BONUS.set(SPIRIT_TOTEM,"spiritTotem");
BONUS.set(SPREAD,"spreadSpores");
BONUS.set(STARRY,"starry");
BONUS.set(HIDDEN_PATHS,"hiddenPaths");
BONUS.set(SUMMER_BALM,"summerBalm");
BONUS.set("stregone-fonte-di-magia","sorcery");
BONUS.set(MANIFEST_MIND,"manifestMind");
BONUS.set(BLADESONG,"bladesong");
BONUS.set(DRAGON_WINGS,"dragonWings");
BONUS.set(TRANCE,"trance");
BONUS.set(REVELATION,"revelation");
BONUS.set(TELEPATHIC_SPEECH,"telepathicSpeech");
BONUS.set(TEMPEST_FLIGHT,"tempestuousMagic");
BONUS.set(UMBRAL_FORM,"umbralForm");
BONUS.set(SHADOW_WALK,"shadowWalk");
BONUS.set(SHADOW_HOUND,"shadowHound");
BONUS.set(DIVINE_WINGS,"divineWings");
BONUS.set(UNEARTHLY_RECOVERY,"unearthlyRecovery");
BONUS.set(WILD_SHAPE+"-bonus","wildShape");
BONUS.set(WILD_SHAPE+"-end","endShape");
for(const species of ["lucertoloide","lucertoloide-multiverso"]) BONUS.set("specie-"+species+"-fauci-fameliche","jaws");
const has = (card,id) => getEnabledClassFeatures(card).some(f => f.id === id);
const martial = card => card.monkEquipment === "martial" && has(card,"monaco-arti-marziali");

export const monkWeaponAllowed = (attack,card) => kenseiWeapon(attack,card) || !!attack?.monkWeapon
  && (attack.monkWeapon !== "dedicated" || has(card,DEDICATED));

export function sunBolt(card) {
  if (!has(card,BOLT)) return null;
  const mod = abilityModifier(card.abilityModifiers,"dex");
  const die = monkSummary(card)?.die;
  if (mod === null || !die) return null;
  return {id:BOLT,kind:"attack",label:"Dardo del Sole Radioso",targetMode:"selection",range:"ranged",
    rangeFeet:{normal:30},magical:true,attackBonus:proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))+mod,
    components:[{id:"c1",type:"radiant",formula:die+(mod ? (mod>0?"+":"")+mod : "")}]};
}

export function quickHealing(profile,roll) {
  const die = monkSummary(profile)?.die;
  if (!Number.isInteger(roll) || roll < 1 || !die || roll > Number(die.slice(2))) throw new Error("Indica il risultato di "+die+".");
  return roll + proficiencyBonusForLevel(totalCharacterLevel(profile.characterBuild));
}

export function focusResult(item,target,focus) {
  const {initiativeCard:card,classFeatureState} = item?.metadata?.[META] || {};
  const {ki=0,total,bladeRoll=0} = focus || {};
  if (bladeRoll) {
    if (!card || !has(card,GUIDED)) return {reason:"Colpi Guidati non disponibile."};
    if (!Number.isInteger(bladeRoll) || bladeRoll<1 || bladeRoll>soulDie(card) || classFeatureState?.resources?.[SOUL_DICE]?.current===0)
      return {reason:"Verifica il dado di Energia Psionica del Ladro."};
  }
  if ((!bladeRoll || ki) && (!card || !has(card,FOCUS) || ![1,2,3].includes(ki) || ki > monkSummary(card,classFeatureState).current))
    return {reason:"Mira focalizzata richiede da 1 a 3 ki disponibili."};
  if (!target || !Number.isInteger(total) || Math.abs(total)>999) return {reason:"Indica il totale del tiro mancato."};
  const meta = target.metadata?.[META] || {};
  const armor = transformationArmorClassView(meta.initiativeCard || {},meta).armorClass;
  const effective = Number.isFinite(armor) ? targetEffectiveArmorClass(armor,targetArmorClassEffects(meta,false,item.id)) : null;
  const ac = effective && !effective.uncounted.length ? effective.armorClass : null;
  if (ac !== null && total >= ac) return {reason:"Il tiro raggiunge già la CA."};
  const corrected = total + 2*ki + bladeRoll;
  return {ki,total,corrected,ac,...(bladeRoll?{bladeRoll}:{}),outcome:ac === null ? "" : corrected >= ac ? "hit" : "miss"};
}

export function attackFocus(item,target,focus,outcome,rollsToHit,attack=null) {
  if (!focus) return {};
  if (focus.bladeRoll && !isBlade(attack?.id)) return {reason:"Colpi Guidati richiede una Lama Psichica."};
  if (!rollsToHit || !["hit","miss"].includes(outcome)) return {reason:"Serve un tiro per colpire mancato."};
  const result = focusResult(item,target,focus);
  if (result.outcome && result.outcome !== outcome) return {reason:focus.bladeRoll?"Verifica l’esito dopo Colpi Guidati.":"Verifica l’esito dopo Mira focalizzata."};
  return result;
}

export function canCountAttacks(card) {
  return !!card?.characterBuild?.some(c=>["monaco","guerriero","paladino"].includes(c.classId)) || monkAttackLimit(card)>1
    || has(card,WAR_PRIEST) || has(card,"ranger-revised-conclave-della-bestia-attacco-coordinato")
    || card?.characterBuild?.some(c=>c.classId==="bardo" && c.level>=3) && has(card,FLOURISH) || suddenStrike(card) || has(card,BLADES) || has(card,PRIMAL_BEAST)
    || deepFeature(card,SCOUT)
    || !!card?.characterBuild?.some(c=>c.subclassId===GLOOM) && (has(card,DREAD) || has(card,STALKER))
    || !!card?.characterBuild?.some(c=>c.subclassId===hunterId(card,HUNTER) && c.level>=3) && (has(card,hunterId(card,HORDE)) || has(card,hunterId(card,GIANT_KILLER)))
    || !!card?.characterBuild?.some(c=>c.subclassId===BEAST && c.level>=3) && has(card,FORM)
    || !!card?.characterBuild?.some(c=>c.subclassId==="barbaro-cammino-del-berserker" && c.level>=3) && (has(card,BERSERKER_FRENZY) || has(card,RETALIATION));
}

export function monkAttackLimit(card,item=null,attack=null,state={}) {
  if (invincibleConqueror(item)) return 3;
  if (attack?.id===ARMS && (!state.attacks || state.allAstral) && astralState(item).awake) return 3;
  const level = id => characterClassLevel(card.characterBuild,id);
  const fighter = level("guerriero");
  if (fighter >= 11) return fighter >= 20 ? 4 : 3;
  // UA 2016 grants Extra Attack through the conclave. The Beast's fifth-level
  // feature uses the companion's reaction, never a second attack by the ranger.
  return ["monaco","guerriero","barbaro","paladino","ranger"].some(id => level(id) >= 5)
    || getEnabledClassFeatures(card).some(f => f.id.endsWith("-attacco-extra")) ? 2 : 1;
}

// A per-roll alternative, never a rewrite of the action. Keep the larger weapon die, and
// leave special formulas and magic bonuses to the original/manual choice.
function bladeAbility(attack,card,ability) {
  const modifier=abilityModifier(card.abilityModifiers,ability);
  if (modifier===null) return attack;
  const die=isSecondBlade(attack.id)?"1d4":"1d6";
  const formula=die+(modifier?(modifier>0?"+":"")+modifier:"");
  return {...attack,weaponAbility:ability,attackBonus:modifier+proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild)),
    components:[{...attack.components[0],formula}]};
}

export function psychicBlades(item,turnState) {
  const {card,own,state}=turnInfo(item,turnState);
  if (!has(card,BLADES)) return [];
  const ability=(abilityModifier(card.abilityModifiers,"str")??-99)>(abilityModifier(card.abilityModifiers,"dex")??-99)?"str":"dex";
  const second=own && state.usedBlade && !state.bonus;
  return (second?[false,true]:[false]).flatMap(bonus=>["melee","ranged"].map(range=>
    bladeAbility({id:bladeId(range,bonus),kind:"attack",targetMode:"selection",range,magical:true,sneakWeapon:"finesse",
      label:(bonus?"Seconda Lama":"Lama Psichica")+(range==="melee"?" · mischia":" · lancio"),
      ...(range==="melee"?{reachFeet:5}:{rangeFeet:{normal:60}}),
      note:bonus?"Conferma l’altra mano libera.":"Serve una mano libera. La lama svanisce dopo il tiro.",
      components:[{id:"c1",type:"psychic",formula:bonus?"1d4":"1d6"}]},card,ability)));
}

export function monkStrike(attack, card, ability) {
  if (isBlade(attack?.id) && ["str","dex"].includes(ability)) return bladeAbility(attack,card,ability);
  if (!monkWeaponAllowed(attack,card) || !["str","dex"].includes(ability) || !martial(card)) return attack;
  const mod = abilityModifier(card.abilityModifiers,ability);
  const info = monkSummary(card);
  if (mod === null || !info) return attack;
  const [base,...other] = attack.components || [];
  if (!base) return attack;
  const original = /^1d(4|6|8|10|12)(?:\s*[+-]\s*\d+)?$/i.exec(base.formula || "");
  if (attack.monkWeapon !== "unarmed" && !original) return attack;
  const sides = Math.max(Number(info.die.slice(2)),Number(original?.[1] || 0));
  const formula = "1d" + sides + (mod ? (mod > 0 ? "+" : "") + mod : "");
  return {...attack, weaponAbility:ability, attackBonus:proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild)) + mod,
    components:[{...base,formula},...other]};
}

function turnInfo(item, turnState) {
  const meta = item?.metadata?.[META] || {};
  const card = meta.initiativeCard || {};
  const turnKey = currentInitiativeTurnKey(turnState);
  const own = !!turnKey && (initiativeTurnCreatureId(turnState) === item?.id || samuraiExtraTurn(item,turnState));
  const stored = meta.pcAttackState?.monkTurn;
  // Moving an existing object from ahead of the Bard shifts the index of the same turn.
  const shifted=own && (stored?.actionFeature===ANIMATE_ITEM || stored?.surgeFeature===ANIMATE_ITEM)
    && stored.turnKey?.split(":")[0]===turnKey.split(":")[0]
    && stored.turnKey.split(":").slice(2).join(":")===turnKey.split(":").slice(2).join(":");
  const state = stored?.turnKey === turnKey ? stored : shifted ? {...stored,turnKey} : {turnKey,attacks:0};
  return {meta,card,own,state};
}

const hasValor=card=>card?.characterBuild?.some(c=>c.classId==="bardo" && c.level>=14) && has(card,BATTLE_MAGIC);
const battleCastState=state=>!state.attacks && !state.actionFeature ? {...state,actionFeature:BATTLE_MAGIC}
  : state.surge && !state.surgeAttacks && !state.surgeFeature ? {...state,surgeFeature:BATTLE_MAGIC} : null;
export const battleCastRecorded=state=>state?.actionFeature===BATTLE_MAGIC || state?.surgeFeature===BATTLE_MAGIC;

export function warMagicTurn(item,turnState,spell) {
  if (!spell || !spellCastWithOneAction(spell)) return null;
  const {own,state,card}=turnInfo(item,turnState);
  if (!own || state.bonus) return null;
  if (hasValor(card) && knownBardSpell(card,spell.id)) {
    const next=battleCastState(state);
    if (next) return {...next,warSpell:spell.id,immediate:false};
  }
  if (!card?.characterBuild?.some(c=>c.classId==="guerriero")) return null;
  if (!has(card,IMPROVED_MAGIC) && !(spell.level===0 && has(card,WAR_MAGIC))) return null;
  return {...state,warSpell:spell.id,immediate:false};
}

const canUseDistant=card=>card?.characterBuild?.some(c=>c.subclassId===HORIZON && c.level>=11) && has(card,DISTANT);

export function distantStepTurn(item,turnState) {
  const {own,card,state}=turnInfo(item,turnState);
  if (!canUseDistant(card)) throw new Error("Colpo Distante non disponibile.");
  if (!turnState?.order?.length) return null;
  if (!own) throw new Error("Serve il turno del Ranger.");
  if (state.distantPending) throw new Error("Registra prima l’attacco di Colpo Distante.");
  const limit=monkAttackLimit(card,item);
  const open=(hits,used,progress)=>!used && ((hits || 0)<limit || (progress?.targets?.length>=2 && !progress.extra));
  if (!open(state.attacks,state.actionFeature,state.distant) &&
      !(state.surge && open(state.surgeAttacks,state.surgeFeature,state.distantSurge)))
    throw new Error("Non rimangono attacchi per Colpo Distante.");
  return {...state,distantPending:true};
}

export function arcaneChargeTurn(item,turnState) {
  const {own,card,state}=turnInfo(item,turnState);
  if (!has(card,CHARGE)) throw new Error("Carica Arcana non disponibile.");
  if (!turnState?.order?.length) return null;
  if (!own || !state.surge) throw new Error("Usa Azione Impetuosa in questo turno.");
  if (state.arcaneCharge) throw new Error("Carica Arcana già usata.");
  return {...state,arcaneCharge:true};
}

// A class action shares the two opportunities to use the Attack action. It grants no attacks itself.
export function classActionTurn(item,turnState,featureId) {
  if (!turnState?.order?.length) return null;
  const {own,state}=turnInfo(item,turnState);
  if (!own) throw new Error("Serve il turno del personaggio.");
  const slot=!state.attacks && !state.actionFeature ? "actionFeature"
    : state.surge && !state.surgeAttacks && !state.surgeFeature ? "surgeFeature" : "";
  if (!slot) throw new Error("Azione già usata.");
  return {...state,[slot]:featureId,immediate:false};
}

export function kiActionTurn(item,turnState) {
  const {own,state,card} = turnInfo(item,turnState);
  return own && has(card,FUELED) ? {...state,kiAction:true} : null;
}

function bonusBlocker(state, bonus) {
  if (state.bonus) return "Azione bonus già usata.";
  if (bonus === "flurry" || bonus === "arc") {
    if (!state.attacks && !state.surgeAttacks) return "Usa prima l’azione Attacco.";
    if (!state.immediate) return (bonus === "arc" ? "Onda" : "Raffica")+" solo subito dopo l’azione Attacco.";
  }
  return "";
}

// The sheet and the action console reserve the same bonus action. A Flurry paid
// here leaves two unarmed strikes available. Outside combat the GM keeps manual control.
export function wildfireOrderPlan(item,turnState,instanceId) {
  const {own,state}=turnInfo(item,turnState);
  if (!own || state.bonus || !instanceId) return null;
  return {...state,bonus:"wildfire",wildfireOrder:instanceId,immediate:false};
}

export function dancingOrderPlan(item,turnState) {
  const {own,state}=turnInfo(item,turnState);
  if (!own || (state.bonus && state.bonus!=="inspiration")) return null;
  return {included:state.bonus==="inspiration",next:{...state,bonus:"dance",immediate:false}};
}

export function monkBonusPlan(item, turnState, featureId) {
  if (featureId === QUICK_HEAL) {
    const next = kiActionTurn(item,turnState);
    return next ? {next:{...next,immediate:false}} : null;
  }
  if (featureId===SURGE && turnState?.order?.length) {
    const {state,own} = turnInfo(item,turnState);
    if (!own || state.surge) return {reason:"Azione Impetuosa solo una volta nel proprio turno."};
    return {next:{...state,surge:true,surgeAttacks:0}};
  }
  const id=getClassFeatureDefinition(featureId)?.sourceFeatureId || featureId;
  const bonus = id===COMMAND ? "command" : id===RALLY ? "rally" : BONUS.get(featureId);
  if (!bonus || !turnState?.order?.length) return null;
  const {state,own,card} = turnInfo(item,turnState);
  const reason = own ? bonusBlocker(state,bonus) : "Solo nel turno del personaggio.";
  if (bonus==="command" && !reason) {
    const limit=monkAttackLimit(card,item);
    const counter=!state.actionFeature && state.attacks<limit ? "attacks" : state.surge && !state.surgeFeature && state.surgeAttacks<limit ? "surgeAttacks" : "";
    if (!counter) return {reason:"Serve ancora un attacco da cedere."};
    return {next:{...state,[counter]:state[counter]+1,bonus,immediate:false}};
  }
  return {reason,next:{...state,bonus,immediate:false,flurryHits:0}};
}

export function flurryTechnique(item,instanceId) {
  const meta = item.metadata?.[META] || {};
  const card = meta.initiativeCard || {};
  if (!has(card,DRUNKEN)) return null;
  const active = Array.isArray(meta.conditions) ? meta.conditions : meta.conditions?.instances || [];
  if (active.some(c=>c.effectId===DRUNKEN && c.active!==false)) return null;
  return classFeatureConditionInstance(getClassFeatureDefinition(DRUNKEN),
    {sourceId:item.id,instanceId:instanceId+"-technique"},item.id,item.name,card.characterBuild);
}

export function luckAvailable(item) {
  const {initiativeCard:card,classFeatureState} = item?.metadata?.[META] || {};
  return !!card && has(card,LUCK) && monkSummary(card,classFeatureState).current>=2;
}

export function monkAttackPlan(item, turnState, attack, mode, outside = false, targetId = "", targetItem = null) {
  const {meta,card,own,state} = turnInfo(item,turnState);
  if (meta?.shadowHound) {
    if (targetId!==meta.shadowHound.targetId) return {reason:"Il Segugio può attaccare solo la sua preda."};
    if (mode || attack?.id!=="shadow-hound-bite") return {reason:"Il Segugio può usare solo Morso."};
    if (outside || !state.turnKey) return {};
    if (!own) return {reason:"Fuori turno il Segugio può compiere un attacco di opportunità."};
    if (state.attacks || state.actionFeature) return {reason:"Morso già usato in questo turno."};
    return {next:{...state,attacks:1}};
  }
  if (attack?.id===STAR_ARROW) {
    if (outside || mode || !starArrow(item,turnState)) return {reason:"Serve la Forma Siderale dell’Arciere."};
    if (!state.turnKey) return {};
    if (!own) return {reason:"Arciere richiede il turno del Druido."};
    if (state.bonus && state.bonus!=="starry") return {reason:"Azione bonus già usata."};
    return {next:{...state,bonus:"starArrow",immediate:false}};
  }
  if (fungalZombie(meta)) {
    if (mode || attack?.range!=="melee" || !attack.id || attack.id!==firstFormAttackId(item)) return {reason:"Lo zombi può usare solo Schianto."};
    if (!own) return {};
    if (state.attacks || state.actionFeature) return {reason:"Schianto già usato in questo turno."};
    return {next:{...state,attacks:1}};
  }
  if (own && !outside && wildfireDodging(meta)) return {reason:"Senza ordini lo spirito usa Schivata."};
  if (own && !outside && wildfireSource(meta) && attack?.id==="flame-seed") {
    if (state.attacks || state.actionFeature) return {reason:"Seme di Fiamma già usato in questo turno."};
    return {next:{...state,attacks:1}};
  }
  if (own && !outside && dancingDodgeActive(meta)) return {reason:"Senza ordini l’oggetto usa Schivata."};
  if (isBlade(attack?.id)) {
    if (!has(card,BLADES) || outside) return {reason:"Serve un attacco con Lama Psichica nel tuo turno."};
    if (!state.turnKey && !isSecondBlade(attack.id) && (!mode || mode==="attack")) return {label:"Lama Psichica · fuori iniziativa"};
    if (!own) return {reason:"Solo nel turno del personaggio."};
    if (isSecondBlade(attack.id)) {
      if (mode!=="blade" || !state.usedBlade || state.bonus) return {reason:"Servono la prima lama e il bonus disponibile."};
      return {label:"Seconda Lama · azione bonus",next:{...state,bonus:"blade",immediate:false}};
    }
    if (!["attack","surge","rapid","rapid-surge","rapid-extra"].includes(mode))
      return {reason:"Registra la Lama Psichica come azione Attacco."};
  } else if (mode==="blade") return {reason:"Serve la seconda Lama Psichica."};
  if (mode===coordinated || mode===storm) return animalTurn(item,turnState,state,attack,mode,targetId,outside);
  if (mode==="companion" || mode==="with-companion") {
    if (!state.turnKey || outside || attack?.source || attack?.save || attack?.spell || attack?.cantrip || attack?.spellAttack || attack?.mode)
      return {reason:"Serve un attacco con arma nel turno dell’ordine."};
    if (mode==="with-companion") {
      const order=state.rangerOrder;
      if (!own || !order?.weapon || order.used || !meta.classFeatureState?.instances?.some(i=>i.instanceId===order.instanceId))
        return {reason:"Non resta un attacco del Ranger insieme al compagno."};
      return {label:"Attacco insieme al compagno",next:{...state,rangerOrder:{...order,used:true}}};
    }
    const order=state.beastOrder;
    const bond=companionOf(meta);
    if (!order || order.kind!=="attack" || !bond || bond.parentEffectId!==order.instanceId ||
      initiativeTurnCreatureId(turnState)!==order.ownerId || order.ownerId!==bond.sourceId || state.attacks>=order.limit)
      return {reason:"Ordine di Attacco assente o attacchi già eseguiti."};
    return {label:"Ordine del Ranger · attacco "+(state.attacks+1)+"/"+order.limit,
      next:{...state,attacks:state.attacks+1}};
  }
  if (mode==="slayer-counter") {
    if (!state.turnKey || !targetItem || !targetId || targetId===item.id || targetId!==defendedPrey(item,COUNTER))
      return {reason:"Contrattacco dell’Uccisore richiede la preda attuale e il 15° livello da Ranger."};
    if (outside || !attack || attack.spellAttack || attack.source || attack.save || attack.spell || attack.cantrip || attack.mode)
      return {reason:"Contrattacco dell’Uccisore richiede un attacco con arma."};
    const conditions=Array.isArray(meta.conditions)?{instances:meta.conditions}:meta.conditions;
    if (reactionBlocked(conditions) || hasReactionUsed(conditions)) return {reason:"Reazione non disponibile."};
    return {label:"Contrattacco dell’Uccisore · reazione",...(own && state.immediate?{next:{...state,immediate:false}}:{})};
  }
  if (mode==="soul-vengeance") {
    if (!state.turnKey || !has(card,SOUL) || targetId===item.id || !swornEnemy(item,targetItem))
      return {reason:"Anima di Vendetta richiede il bersaglio del tuo Giuramento di Inimicizia."};
    if (outside || attack.range!=="melee" || attack.spellAttack || attack.source || attack.save || attack.spell || attack.cantrip || attack.mode)
      return {reason:"Anima di Vendetta richiede un attacco con arma in mischia."};
    const conditions=Array.isArray(meta.conditions)?{instances:meta.conditions}:meta.conditions;
    if (reactionBlocked(conditions) || hasReactionUsed(conditions)) return {reason:"Reazione non disponibile."};
    return {label:"Anima di Vendetta · reazione",...(own && state.immediate?{next:{...state,immediate:false}}:{})};
  }
  if (mode==="giant-killer") {
    if (!state.turnKey || !has(card,hunterId(card,GIANT_KILLER)) || !targetItem || targetId===item.id ||
        outside || attack.spellAttack || attack.source || attack.save || attack.spell || attack.cantrip || attack.mode)
      return {reason:"Uccisore di Giganti richiede un attacco con arma contro l’attaccante."};
    if (giantSize(targetItem)===false) return {reason:"L’attaccante deve essere Grande o di taglia superiore."};
    const conditions=Array.isArray(meta.conditions)?{instances:meta.conditions}:meta.conditions;
    if (reactionBlocked(conditions) || hasReactionUsed(conditions)) return {reason:"Reazione non disponibile."};
    return {label:"Uccisore di Giganti · reazione",...(own && state.immediate?{next:{...state,immediate:false}}:{})};
  }
  if (mode==="retaliation") {
    if (!state.turnKey || !has(card,RETALIATION) || !targetId || targetId===item.id)
      return {reason:"Ritorsione richiede in iniziativa la creatura che ti ha inflitto danni."};
    if (outside || attack?.range!=="melee" || attack.spellAttack || attack.source || attack.save || attack.spell || attack.cantrip || attack.mode)
      return {reason:"Ritorsione richiede un attacco con arma in mischia."};
    const conditions=Array.isArray(meta.conditions)?{instances:meta.conditions}:meta.conditions;
    if (reactionBlocked(conditions) || hasReactionUsed(conditions)) return {reason:"Reazione non disponibile."};
    return {label:"Ritorsione · reazione",...(own && state.immediate?{next:{...state,immediate:false}}:{})};
  }
  if (!mode) return state.attacks || state.bonus ? {next:{...state,immediate:false}} : {};
  if (!own) return {reason:"Solo nel turno del personaggio."};
  if (!outside && attack?.cantrip?.spellId && ["attack","surge"].includes(mode) && has(card,"mago-canto-della-lama-attacco-extra")) {
    const surge=mode==="surge",counter=surge?"surgeAttacks":"attacks",flag=surge?"impetuousCantrip":"bladeCantrip";
    if (surge && (!state.surge || !has(card,SURGE))) return {reason:"Usa prima Azione Impetuosa."};
    if (state[flag]) return {reason:"Hai già sostituito un attacco con un trucchetto."};
    const limit=monkAttackLimit(card,item),count=(state[counter]||0)+1;
    if (count>limit || (surge ? state.surgeFeature : state.actionFeature || ["flurry","arc"].includes(state.bonus)))
      return {reason:surge?"Azione Impetuosa conclusa.":"Azione Attacco conclusa."};
    return {label:surge?"Impetuosa · sostituisci":"Sostituisci con trucchetto",
      next:{...state,[counter]:count,[flag]:true,immediate:true}};
  }
  // A custom spell attack has no spell source. Radiant Sun Bolt explicitly uses the Attack action.
  if (outside || attack?.source || attack?.save || attack?.spell || attack?.cantrip || attack?.mode ||
      (attack?.spellAttack && attack.id!==BOLT && mode!=="ua-flurry"))
    return {reason:"Un incantesimo, una reazione o un attacco isolato non sono l’azione Attacco."};
  if (distantMode(mode)) {
    if (!canUseDistant(card)) return {reason:"Colpo Distante non disponibile."};
    return distantAttack(state,mode,targetId);
  }
  if (["ua-scout","ua-surge","ua-flurry"].includes(mode)) {
    if (attack.spellAttack && mode!=="ua-flurry") return {reason:"Serve l’azione Attacco."};
    return deepAttack(mode,state,turnState,meta);
  }
  if (dreadMode(mode) || mode==="stalker") {
    if (!card.characterBuild?.some(c=>c.subclassId===GLOOM) || attack.spellAttack || attack.id===BOLT || attack.breath)
      return {reason:"Serve un attacco con arma del Cacciatore delle Tenebre."};
    return gloomAttack(mode,state,turnState,meta,id=>has(card,id));
  }
  if (hunterModes.includes(mode)) return hunterAttack(mode,attack,state,targetId,id=>has(card,id),id=>hunterId(card,id));
  if (mode==="horde") {
    if (!has(card,hunterId(card,HORDE)) || [BOLT,ARMS].includes(attack.id)) return {reason:"Devastatore dell’Orda non disponibile."};
    return hordeAttack(attack,state,meta.pcAttackState?.lastAttack,targetId);
  }
  if (mode==="sudden") {
    if (!suddenStrike(card)) return {reason:"Colpo Improvviso non disponibile."};
    if (!state.attacks && !state.surgeAttacks) return {reason:"Usa prima l’azione Attacco."};
    if (state.bonus) return {reason:"Azione bonus già usata."};
    return {label:"Colpo Improvviso · azione bonus",next:{...state,bonus:mode,immediate:false}};
  }
  if (mode==="frenzy") {
    const pills=meta.conditions?.instances ?? meta.conditions;
    const frenzy=Array.isArray(pills) && pills.find(c=>c.active!==false && c.effectId===BERSERKER_FRENZY);
    if (!frenzy || !has(card,BERSERKER_FRENZY) || attack.range!=="melee" || attack.spellAttack ||
        !pills.some(c=>c.active!==false && c.effectId==="barbaro-ira")) return {reason:"Serve Frenesia e un attacco con arma in mischia."};
    if (frenzy.appliedAt?.turnKey===state.turnKey || (!frenzy.appliedAt?.turnKey && frenzy.appliedAt?.round===turnState.round))
      return {reason:"Frenesia dal prossimo turno."};
    if (state.bonus) return {reason:bonusBlocker(state,mode)};
    return {label:"Frenesia · azione bonus",next:{...state,bonus:mode,immediate:false}};
  }
  if (["rapid","rapid-surge","rapid-extra"].includes(mode)) {
    if (!targetId || attack.id===BOLT || attack.spellAttack || !has(card,RAPID))
      return {reason:"Colpo Rapido richiede un attacco con arma nel tuo turno."};
    if (mode==="rapid-extra") {
      if (state.rapidTarget!==targetId || state.rapidSpent) return {reason:"Manca l’attacco aggiuntivo contro questo bersaglio."};
      return {label:"Colpo Rapido · attacco aggiuntivo",next:{...state,rapidSpent:true,immediate:true}};
    }
    if (state.rapidTarget) return {reason:"Colpo Rapido già usato."};
    const base=monkAttackPlan(item,turnState,attack,mode==="rapid"?"attack":"surge",false,targetId,targetItem);
    return base.reason ? base : {label:base.label+" · Colpo Rapido, rinuncio al vantaggio",next:{...base.next,rapidTarget:targetId}};
  }
  if (mode==="mark" || mode==="mark-table") {
    if (state.bonus) return {reason:"Azione bonus già usata."};
    const plan=markChoice(item,targetItem,attack,turnState,mode);
    return plan.reason ? plan : {...plan,next:{...state,bonus:"mark",immediate:false}};
  }
  if (mode==="curve") {
    const last=meta.pcAttackState?.lastAttack;
    if (state.bonus) return {reason:"Azione bonus già usata."};
    if (!has(card,CURVE) || !last?.magicArrow || last.turnKey!==state.turnKey || last.outcome!=="miss" || last.quickActionId!==attack.id)
      return {reason:"Serve una freccia magica appena mancata con lo stesso arco."};
    if (last.targetId===targetId) return {reason:"Scegli un bersaglio diverso entro 18 m dal primo."};
    return {label:"Tiro Curvo · bonus entro 18 m dal primo bersaglio",next:{...state,bonus:"curve",immediate:false}};
  }
  if (mode==="telekinesis") {
    const concentration=Object.values(meta[ID+"/concentration"]||{}).some(c=>c?.spellId==="telekinesis"
      && c.castContext?.sourceFeatureId===TELEKINETIC_MASTER && c.castContext?.phase!=="prepare");
    if (!concentration || !has(card,TELEKINETIC_MASTER)) return {reason:"Serve la concentrazione su Telecinesi del Guerriero."};
    if (attack?.monkWeapon==="unarmed" || attack?.spellAttack || [ARMS,BOLT].includes(attack?.id)) return {reason:"Serve un’arma."};
    if (state.bonus) return {reason:"Azione bonus già usata."};
    return {label:"Telecinesi · attacco bonus",next:{...state,bonus:"telekinesis",immediate:false}};
  }
  if (mode==="priest") {
    if (!attack || attack.spellAttack || attack.breath || attack.id===BOLT || !has(card,WAR_PRIEST))
      return {reason:"Sacerdote di Guerra richiede un attacco con arma."};
    if (!state.attacks && !state.surgeAttacks) return {reason:"Serve prima l’azione Attacco."};
    if (state.bonus) return {reason:"Azione bonus già usata."};
    const uses=classFeatureResourceStatus(getClassFeatureDefinition(WAR_PRIEST),card,meta.classFeatureState).entries[0];
    if (!uses?.current) return {reason:uses?.current===0?"Sacerdote di Guerra esaurito.":"Verifica il modificatore di Saggezza."};
    return {label:"Sacerdote di Guerra · azione bonus",next:{...state,bonus:mode,immediate:false}};
  }
  if (mode==="war" || mode==="war-table") {
    const improved=has(card,IMPROVED_MAGIC);
    const valor=hasValor(card);
    if (valor && (mode==="war-table" || battleCastRecorded(state))) {
      if (attack?.spellAttack || attack?.monkWeapon==="unarmed" || [ARMS,BOLT].includes(attack?.id))
        return {reason:"Magia da Battaglia richiede un attacco con arma."};
      if (state.bonus) return {reason:"Azione bonus già usata."};
      if (mode==="war" && (!state.warSpell || !knownBardSpell(card,state.warSpell)))
        return {reason:"Verifica il lancio da Bardo."};
      if (mode==="war-table" && state.warSpell) return {reason:"Lancio già registrato."};
      const next=mode==="war" ? state : battleCastState(state);
      if (!next) return {reason:"Azione già usata."};
      const label=mode==="war" ? "Magia da Battaglia · attacco bonus" :
        "Magia da Battaglia · lancio al tavolo";
      return {label,next:{...next,bonus:"war",immediate:false}};
    }
    if ((!improved && !has(card,WAR_MAGIC)) || attack?.monkWeapon==="unarmed" || [ARMS,BOLT].includes(attack?.id))
      return {reason:"Magia da Guerra richiede un attacco con arma."};
    if (state.bonus) return {reason:"Azione bonus già usata."};
    if (mode==="war" && !state.warSpell) return {reason:"Manca il lancio in questo turno."};
    if (mode==="war-table" && state.warSpell) return {reason:"Lancio già registrato."};
    const label=mode==="war" ? "Magia da Guerra · attacco bonus" :
      "Magia da Guerra · confermo "+(improved?"incantesimo":"trucchetto")+" con l’azione al tavolo";
    return {label,next:{...state,bonus:"war",immediate:false}};
  }
  const monk = monkSummary(card,meta.classFeatureState);
  if (mode==="claws") {
    if (attack.id!==CLAWS || !state.usedClaw || state.extraClaw) return {reason:"Serve un attacco con Artigli nell’azione Attacco, una volta per turno."};
    return {label:"Artigli · colpo aggiuntivo",next:{...state,extraClaw:true,immediate:true}};
  }
  if (!monk && !["attack","surge"].includes(mode)) return {reason:"Manca il livello da Monaco."};
  if (!monk && !canCountAttacks(card)) return {reason:"Conteggio degli attacchi non disponibile."};
  if (mode==="surge") {
    if (!state.surge || !has(card,SURGE)) return {reason:"Usa prima Azione Impetuosa."};
    const limit = monkAttackLimit(card,item,attack,{attacks:state.surgeAttacks,allAstral:state.surgeAstral});
    const hits = state.surgeAttacks+1;
    if (state.surgeFeature || hits>limit) return {reason:"Azione Impetuosa conclusa."};
    return {label:"Attacco aggiuntivo "+hits+"/"+limit,next:{...state,...(canUseDistant(card)?distantProgress(state,targetId,true):{}),...(isBlade(attack.id)?{usedBlade:true}:{}),...(attack.id===CLAWS?{usedClaw:true}:{}),surgeAttacks:hits,
      surgeAstral:attack.id===ARMS && (hits===1 || !!state.surgeAstral),immediate:true,
      qualifies:!!state.qualifies || monkWeaponAllowed(attack,card),sunBolt:!!state.sunBolt || attack.id===BOLT}};
  }
  const bolt = attack.id === BOLT && has(card,BOLT);
  if (mode === "sun") {
    if (!bolt || !state.sunBolt) return {reason:"Serve un Dardo nell’azione Attacco."};
    const paid = state.bonus === "sun";
    if (state.bonus && !paid) return {reason:bonusBlocker(state,mode)};
    if (!paid && !monk.current) return {reason:"Ki esaurito."};
    const hits = (state.sunHits || 0)+1;
    if (hits>2) return {reason:"Dardi bonus conclusi."};
    return {label:"Dardo bonus "+hits+"/2"+(paid?"":" · 1 ki"),spend:!paid,
      next:{...state,bonus:mode,sunHits:hits,immediate:false}};
  }
  if (mode === "attack") {
    const limit = monkAttackLimit(card,item,attack,state);
    if (state.actionFeature || state.attacks >= limit || ["flurry","arc"].includes(state.bonus)) return {reason:"Azione Attacco conclusa."};
    return {label:"Attacco " + (state.attacks+1) + "/" + limit,
      next:{...state,...(canUseDistant(card)?distantProgress(state,targetId):{}),...(isBlade(attack.id)?{usedBlade:true}:{}),...(attack.id===CLAWS?{usedClaw:true}:{}),...(attack.id===ARMS || state.allAstral ? {allAstral:attack.id===ARMS && (!state.attacks || !!state.allAstral)} : {}),...(bolt?{sunBolt:true}:{}),attacks:state.attacks+1,immediate:true,qualifies:!!state.qualifies || monkWeaponAllowed(attack,card)}};
  }
  if (mode === "fueled") {
    if (state.bonus) return {reason:bonusBlocker(state,mode)};
    if (!state.kiAction || !has(card,FUELED) || !monkWeaponAllowed(attack,card)) return {reason:"Serve una spesa di ki nell’azione e un attacco idoneo."};
    return {label:"Attacco alimentato dal ki · bonus",next:{...state,bonus:mode,immediate:false}};
  }
  if (attack.monkWeapon !== "unarmed") return {reason:"Serve un colpo senz’armi."};
  if (mode === "bonus") {
    if (state.bonus) return {reason:bonusBlocker(state,mode)};
    if (!state.qualifies || !martial(card)) return {reason:"Serve Attacco con arma da monaco o senz’armi ed equipaggiamento idoneo."};
    return {label:"Arti Marziali · bonus gratuito",next:{...state,bonus:mode,immediate:false}};
  }
  if (mode !== "flurry" || !has(card,FLURRY)) return {reason:"Raffica non disponibile."};
  const paid = state.bonus === "flurry";
  const reason = paid ? "" : bonusBlocker(state,mode);
  if (reason) return {reason};
  const targets = state.flurryTargets || [];
  const frenzy = has(card,FRENZY) && targets.length === (state.flurryHits || 0) && targets.length === new Set(targets).size;
  const limit = frenzy ? 5 : 2;
  if (paid && state.flurryHits >= limit) return {reason:"Raffica conclusa."};
  if (state.flurryHits >= 2 && targetId && targets.includes(targetId)) return {reason:"Frenesia richiede bersagli diversi."};
  if (!paid && !monk.current) return {reason:"Ki esaurito."};
  const hits = (state.flurryHits || 0)+1;
  return {label:"Raffica " + hits + "/" + limit + (paid ? "" : " · 1 ki, termina Attacco"), spend:!paid,
    next:{...state,bonus:mode,immediate:false,flurryHits:hits,
      ...(frenzy && targetId ? {flurryTargets:[...targets,targetId]} : {})}};
}

export function spiritAdvantage(item,attack,mode) {
  if (!attack || attack.id===BOLT || attack.spellAttack || attack.spell || attack.cantrip || attack.save) return "";
  if (mode==="rapid" || mode==="rapid-surge") return "Colpo Rapido · vantaggio ceduto per questo tiro.";
  return item?.metadata?.[META]?.conditions?.instances?.some(c=>c.active!==false && c.effectId===SPIRIT)
    ? "Spirito Combattivo · vantaggio con arma." : "";
}

export function monkAttackChoices(item, turnState, attack, targetItem = null) {
  return [coordinated,storm,"companion","with-companion","attack","blade","claws","surge","rapid","rapid-surge","rapid-extra","bonus","flurry","fueled","sun","priest","war","war-table","telekinesis","curve","mark","mark-table",...hunterModes,"horde","ua-scout","ua-surge","ua-flurry","dread","dread-surge","stalker","distant","distant-surge","sudden","frenzy","giant-killer","soul-vengeance","slayer-counter","retaliation"].flatMap(id => {
    const plan = monkAttackPlan(item,turnState,attack,id,false,targetItem?.id,targetItem);
    return plan.reason ? [] : [{id,label:plan.label}];
  });
}
