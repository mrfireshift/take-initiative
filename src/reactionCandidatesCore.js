// Reaction prompts, lot R0 (docs/STUDIO_AVVISI_REAZIONE.md): who can react to an event, with what and why, and the
// prompts' options. Pure: it reads the scene items and the initiative state it is given and writes nothing. The prompt
// (lot R1 on) shows the candidates; its Usa opens the flow of the catalog entry (reactionTriggerCatalog.js).
//
// What keeps a candidate out, before any option (section 5.1 of the study):
// - no combat (an empty initiative order) or a creature outside the order;
// - the reaction already used ("Reazione usata"), an incapacitated creature (Incapacitato, also from Stordito,
//   Paralizzato, Pietrificato, Privo di sensi) or one at 0 hit points;
// - the reaction's source missing: the spell not castable (creatureCastableSpellIds), the class feature not enabled on
//   the sheet, its resource empty, no slot of the spell's level left (a creature without slots in the plugin, a
//   monster, stays able: as counterspellSlotOptions);
// - a trigger that does not match: melee or ranged, an attack with a roll, a critical, the damage types, the distance
//   to the protected ally or to the caster (an unknown distance keeps a reaction on the reactor itself, and drops one
//   on somebody else), the pill a reaction asks (Rage, Bladesong).
// The options then drop the triggers and the creatures switched off and the reactions muted ("Non chiedere più").
import { haloDice, SPREAD } from "./druidHalo.js";
import { hawkSpirit, inSpiritAura } from "./druidSpiritAura.js";
import { cuttingBlocker } from "./bardLore.js";
import { projectableWard, wardRecipient } from "./projectedWard.js";
import { canSeeForDodge } from "./tokenSensesCore.js";
import { beastChoice, TAIL } from "./beastForm.js";
import { beyondDeath } from "./zealot.js";
import { astralState } from "./monkAstral.js";
import { ID } from "./constants.js";
import { escapeHorde } from "./rangerHunterDefense.js";
import { swornEnemy } from "./paladinVengeance.js";
import { giantSize } from "./rangerHunter.js";
import { hasRagingSurge } from "./barbarianWild.js";
import { rageCastingBlock } from "./barbarianRage.js";
import { spellCastingLimit } from "./spellCastingLimits.js";
import { vigilantAvailable } from "./cavalier.js";
import { hasReactionUsed, reactionBlocked } from "./reactionTrackerCore.js";
import { charmBlock, charmTargets, charmReach, charmSaveLabel } from "./wizardCharm.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { conditionKey, hasEffectiveCondition } from "./conditionRulesCore.js";
import { soulTrinkets, trinketLimit } from "./phantom.js";
import { warlockPact } from "./warlockPact.js";
import { signed } from "./warlockLinks.js";
import { ABSORB_ELEMENTS_CHOICES, creatureCastableSpellIds } from "./attackReactionsCore.js";
import { classFeatureResourceStatus, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { spellSlotChoices } from "./spellSlotSpendCore.js";
import { spellSlotStatus } from "./spellSlotCore.js";
import { songDefenseSlots } from "./wizardSongDefense.js";
import { quickActionUsesLeft, sanitizeQuickAction } from "./quickActionsCore.js";
import { playerMemoryKeyOfItem } from "./playerAssignmentMemoryCore.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { IMPROVED_FLARE } from "./clericOptions.js";
import { creatureConditionImmunities, damageTypeLabel } from "./damageDefensesCore.js";
import { REACTION_TRIGGER_CATALOG, REACTION_TRIGGER_OPTION, REACTION_TRIGGERS, reactionTriggerEntriesFor } from "./reactionTriggerCatalog.js";
import { isReactionPromptMuted, normalizeReactionPromptOptions } from "./reactionPromptOptionsCore.js";
import { getSpellDefinition } from "./spells-srd.js";
import { activeTransformation } from "./transformationFormsCore.js";

import { STORM_AURA, stormEnvironment, stormFuryRule } from "./stormHerald.js";
import { sharedBond } from "./clericPeace.js";
import { spiritDice } from "./ancestralGuardian.js";
import { EAGLE_SPIRIT } from "./totemWarrior.js";
const META_KEY = `${ID}/meta`;
const SPELLS_KEY = `${ID}/spells`;
const CLASS_FEATURE_STATE_FIELD = "classFeatureState";
const text = (value, limit = 160) => String(value ?? "").trim().slice(0, limit);
const baseId = (value) => text(value, 220).replace(/::p\d+$/u, "");

// The options (normalized in reactionPromptOptionsCore.js, light for the options panel), re-exported here.
export {
  REACTION_PROMPT_DEFAULTS, REACTION_PROMPT_MUTED_LIMIT, isReactionPromptMuted, normalizeReactionPromptOptions, withReactionPromptMuted,
} from "./reactionPromptOptionsCore.js";

// The key a muted reaction is kept under: the character's short key (playerAssignmentMemoryCore.js, the same across
// scenes), else the token id.
export function reactionActorKey(item) {
  return playerMemoryKeyOfItem(item) || (text(item?.id, 220) ? `i${text(item.id, 220)}` : "");
}

// ---------------------------------------------------------------------------------------------------------------
// The event.
// ---------------------------------------------------------------------------------------------------------------
const ids = (value) => Array.from(new Set((Array.isArray(value) ? value : []).map(baseId).filter(Boolean)));
const level = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const number = Math.floor(Number(value));
  return Number.isInteger(number) && number >= 0 && number <= 9 ? number : null;
};

/**
 * trigger: one of REACTION_TRIGGERS. Attacks (hit, damage, miss): attackerId, targetIds (an area has several),
 * range ("melee" | "ranged"), attackRoll, critical, damageTypes. A spell cast: casterId, spellId, spellName,
 * spellLevel, spellTargetIds. Movement: moverId and reactorIds (the creatures whose reach it left or entered, measured
 * by the caller).
 */
export function normalizeReactionEvent(event = {}) {
  const trigger = REACTION_TRIGGERS.includes(text(event?.trigger)) ? text(event.trigger) : "";
  const range = text(event?.range);
  return {
    trigger,
    attackerId: baseId(event?.attackerId),
    targetIds: ids(event?.targetIds),
    range: range === "melee" || range === "ranged" ? range : "",
    attackRoll: event?.attackRoll === true,
    ...(event?.advantage===true ? {advantage:true} : {}),
    ...(event?.weaponAttack === false || event?.spellId ? { weaponAttack: false } : {}),
    ...(Number.isInteger(event?.attackTotal)?{attackTotal:event.attackTotal}:{}),
    ...(event?.ignoreCover?{ignoreCover:true}:{}),
    critical: event?.critical === true,
    damageTypes: Array.from(new Set((Array.isArray(event?.damageTypes) ? event.damageTypes : []).map((type) => text(type, 40)).filter(Boolean))),
    casterId: baseId(event?.casterId),
    spellId: text(event?.spellId),
    spellName: text(event?.spellName, 120),
    spellLevel: level(event?.spellLevel),
    spellTargetIds: ids(event?.spellTargetIds),
    moverId: baseId(event?.moverId),
    ...(trigger==="move-enter" && event?.startTurn===true ? {startTurn:true} : {}),
    reactorIds: ids(event?.reactorIds),
  };
}

// The same event twice (an outcome picked again on the same draft) gives the same signature: the prompt does not come
// back (section 5.1, point 7). The caller adds its own draft key.
export function reactionEventSignature(event) {
  const value = normalizeReactionEvent(event);
  return JSON.stringify([value.trigger, value.attackerId, [...value.targetIds].sort(), value.range, value.attackRoll, value.weaponAttack, value.critical, ...(value.advantage?[true]:[]),
    [...value.damageTypes].sort(), value.casterId, value.spellId, value.spellLevel, [...value.spellTargetIds].sort(), value.moverId,
    [...value.reactorIds].sort()]);
}

// ---------------------------------------------------------------------------------------------------------------
// The creature.
// ---------------------------------------------------------------------------------------------------------------
const metaOf = (item) => item?.metadata?.[META_KEY] || {};

function conditionInstances(item) {
  const value = metaOf(item).conditions;
  const instances = Array.isArray(value) ? value : Array.isArray(value?.instances) ? value.instances : [];
  return instances.filter((instance) => instance && typeof instance === "object" && instance.active !== false);
}

function attitudeGroup(item) {
  const attitude = text(metaOf(item).attitude || "neutral").toLocaleLowerCase("it");
  if (attitude === "enemy") return "enemy";
  if (attitude === "pc" || attitude === "ally") return "friendly";
  return "neutral";
}

const isPlayerCharacter = (item) => text(metaOf(item).attitude).toLocaleLowerCase("it") === "pc";
const friendly = (a, b) => attitudeGroup(a) !== "neutral" && attitudeGroup(a) === attitudeGroup(b);
// Hostile: one on each side (an enemy against a character or an ally). The neutrals stay out, to keep the prompts few.
const hostile = (a, b) => new Set([attitudeGroup(a), attitudeGroup(b)]).size === 2
  && [attitudeGroup(a), attitudeGroup(b)].every((group) => group !== "neutral");

export function bendLuckBlocker(item,allowSpent=false) {
  if (!canReact(item,allowSpent)) return "Reazione non disponibile.";
  return canSeeForDodge(item) ? "" : "Devi poter vedere chi tira.";
}

export function creatureCanReact(item) {
  return canReact(item,false);
}

// Rage Beyond Death allows reactions at zero HP.
function canReact(item,allowSpent) {
  const meta = metaOf(item);
  if (!item?.id || !Object.keys(meta).length) return false;
  if ((!allowSpent && hasReactionUsed(meta.conditions)) || reactionBlocked(meta.conditions)) return false;
  if (hasEffectiveCondition(conditionInstances(item), "Incapacitato")) return false;
  if (Object.hasOwn(meta, "hp") && Number.isFinite(Number(meta.hp)) && Number(meta.hp) <= 0
    && !(beyondDeath(meta) && !hasEffectiveCondition(conditionInstances(item),"Morto"))) return false;
  return true;
}

function hasCondition(item, name, sourceId = "") {
  const wanted = conditionKey(name);
  return conditionInstances(item).some((instance) => conditionKey(instance) === wanted
    && (!sourceId || text(instance.sourceId, 220) === sourceId));
}

function hasActiveSpell(item, spellId) {
  const spells = Array.isArray(metaOf(item)[SPELLS_KEY]) ? metaOf(item)[SPELLS_KEY] : [];
  return spells.some((spell) => text(spell?.spellId) === spellId);
}

// A spell's cost left: a free or counted quick action with a use left, a slot of its level, or no slots at all in the
// plugin (a monster, an innate spell: the GM knows). Only a creature whose slots are all spent is kept out.
export function reactionSpellAvailable(item, spellId, slotLevel = 1) {
  const meta = metaOf(item);
  if (rageCastingBlock(meta) || spellCastingLimit(meta,spellId)) return false;
  const card = meta.initiativeCard || {};
  const resources = meta[CLASS_FEATURE_STATE_FIELD]?.resources || {};
  const actions = (Array.isArray(card.quickActions) ? card.quickActions : []).map((action) => sanitizeQuickAction(action))
    .filter((action) => action?.kind === "spell" && action.spellId === spellId);
  if (actions.some((action) => action.cost === "free")) return true;
  if (actions.some((action) => action.cost === "uses" && (quickActionUsesLeft(action, resources)?.current || 0) > 0)) return true;
  if (!spellSlotStatus(card.characterBuild, resources).length) return true;
  return spellSlotChoices({ card,spellId,characterBuild: card.characterBuild, resources, spellLevel: slotLevel }).some((choice) => choice.benefit || choice.current > 0);
}

// The sheet's enabled feature among the entry's ids, with its resource left; null when it has none of them.
import { beastHas, SUPERIOR_UA } from "./revisedBond.js";
function enabledReactionFeature(item, featureIds) {
  const meta = metaOf(item);
  const card = meta.initiativeCard || {};
  const wanted = new Set(featureIds || []);
  if (wanted.has(SUPERIOR_UA) && beastHas(meta,SUPERIOR_UA)) return {id:SUPERIOR_UA};
  for (const feature of getEnabledClassFeatures(card)) {
    if (feature.id===SUPERIOR_UA || !wanted.has(feature.id)) continue;
    const resources = classFeatureResourceStatus(feature, card, meta[CLASS_FEATURE_STATE_FIELD]);
    return resources.ready ? feature : null;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// The candidates.
// ---------------------------------------------------------------------------------------------------------------
const nameOf = (item, fallback = "Creatura") => text(item?.name, 80) || fallback;

function within(distance, a, b, meters) {
  if (!Number.isFinite(Number(meters))) return true;
  if (typeof distance !== "function" || !a || !b) return null;
  let measured = null;
  try { measured = distance(a, b); } catch { measured = null; }
  return Number.isFinite(Number(measured)) ? Number(measured) <= Number(meters) + 1e-6 : null;
}

function filtersMatch(entry, event) {
  const filters = entry.filters || {};
  if (entry.id==="shadowy-dodge" && event.advantage) return false;
  if (entry.id === "deflect-missiles" && event.weaponAttack === false) return false;
  if (filters.range && event.range !== filters.range) return false;
  if (filters.attackRoll && !event.attackRoll) return false;
  if (filters.critical && !event.critical) return false;
  if (Array.isArray(filters.damageTypes) && !event.damageTypes.some((type) => filters.damageTypes.includes(type))) return false;
  return true;
}

// One of the entry's features on the creature's sheet, whatever its resource (Sentinel, lot F6-2: the creature attacked
// with the feat too keeps the strike out).
function hasEnabledFeature(item, featureIds) {
  const wanted = new Set(featureIds || []);
  return getEnabledClassFeatures(metaOf(item).initiativeCard || {}).some((feature) => wanted.has(feature.id));
}

// The creatures of an attack the reactor protects with this entry (one candidate each).
function protectedTargets(entry, reactor, attacker, targets, distance) {
  if (entry.id==="hawk-spirit") {
    const spirit=hawkSpirit(reactor);
    return attacker && spirit ? targets.filter(t=>inSpiritAura(spirit,t)) : [];
  }
  if (entry.id==="warding-flare") {
    if (!attacker || !hostile(reactor,attacker) || !canSeeForDodge(reactor) ||
        within(distance,reactor,attacker,entry.attackerRangeMeters)!==true) return [];
    const meta=metaOf(attacker),card=meta.initiativeCard;
    const immunities=[card?.[MONSTER_PROFILE_FIELD]?.conditionImmunities,activeTransformation(meta)?.form?.conditionImmunities,
      creatureConditionImmunities(card)].flat();
    if (immunities.some(i=>/^accecato$|^blinded$/i.test(i))) return [];
    return targets.filter(t=>t===reactor || (friendly(reactor,t) && hasEnabledFeature(reactor,[IMPROVED_FLARE]))).slice(0,1);
  }
  if (entry.id==="wrath-of-the-storm" && (!canSeeForDodge(reactor) || !attacker)) return [];
  if (entry.id==="bend-luck") return attacker && attacker!==reactor && canSeeForDodge(reactor) ? targets : [];
  if (entry.id==="cosmic-omen") {
    if (!attacker || !canSeeForDodge(reactor)) return [];
    return reactor.id===attacker.id || within(distance,reactor,attacker,entry.attackerRangeMeters)===true
      ? targets : [];
  }
  if (entry.id==="war-blessing") {
    return attacker && friendly(reactor,attacker) && within(distance,reactor,attacker,entry.attackerRangeMeters)===true
      ? targets.slice(0,1) : [];
  }
  if (entry.id==="cutting-words") {
    if (!attacker || cuttingBlocker(reactor,attacker) ||
      within(distance,reactor,attacker,entry.attackerRangeMeters)!==true) return [];
    // The roll is reduced once, including when the Bard is its only target.
    return targets.slice(0,1);
  }
  if (entry.id==="stand-against-the-tide" && (!attacker || !hostile(reactor,attacker))) return [];
  if (entry.id==="soul-vengeance") {
    if (!swornEnemy(reactor,attacker)) return [];
    const weapons=metaOf(reactor).initiativeCard?.quickActions || [];
    const reach=Math.max(5,...weapons.filter(w=>w?.kind==="attack" && w.range==="melee").map(w=>Number(w.reachFeet)||5));
    return within(distance,reactor,attacker,reach*0.3)===false ? [] : targets.slice(0,1);
  }
  if (entry.id==="giant-killer" && giantSize(attacker)===false) return [];
  if (entry.targetsHitCreature) return !attacker || reactor.id === attacker.id ? [] : targets.filter(target =>
    target.id !== reactor.id && within(distance, reactor, target, entry.rangeMeters) === true);
  if (entry.attackerRangeMeters !== null && entry.protects !== "other") {
    if (within(distance, reactor, attacker, entry.attackerRangeMeters) === false) return [];
  }
  if (entry.id==="protective-bond") return targets.filter(t=>sharedBond(reactor,t,distance,true));
  if (entry.id==="aura-of-guardian") {
    const level=metaOf(reactor).initiativeCard?.characterBuild?.find(c=>c.classId==="paladino")?.level;
    return targets.filter(t=>t.id!==reactor.id && within(distance,reactor,t,level>=18?9:3)===true);
  }
  if (entry.id==="sentinel-at-deaths-door") return targets.filter(target=>target.id===reactor.id ||
    (friendly(reactor,target) && canSeeForDodge(reactor) && within(distance,reactor,target,9)===true));
  if (entry.id==="glorious-defense") return targets.filter(target=>target.id===reactor.id ||
    (canSeeForDodge(reactor) && within(distance,reactor,target,3)===true));
  if (entry.id==="projected-ward") return targets.filter(target=>wardRecipient(reactor,target,distance));
  if (entry.id==="spirit-shield") return targets.filter(target=>target.id!==reactor.id && within(distance,reactor,target,9)===true);
  if (["cloud-rune","runic-shield","protective-field"].includes(entry.id))
    return targets.filter(target=>target.id===reactor.id ? entry.id!=="runic-shield"
      : within(distance,reactor,target,entry.rangeMeters)===true);
  switch (entry.protects) {
    case "self":
      return targets.filter((target) => target.id === reactor.id);
    case "self-or-ally":
      return targets.filter((target) => target.id === reactor.id
        || (friendly(reactor, target) && within(distance, reactor, target, entry.rangeMeters) === true));
    case "ally":
      return targets.filter((target) => target.id !== reactor.id && friendly(reactor, target)
        && within(distance, reactor, target, entry.rangeMeters) === true);
    case "other":
      if (!attacker || (entry.id!=="rebuke-the-violent" && !hostile(reactor, attacker))
        || within(distance, reactor, attacker, entry.attackerRangeMeters) !== true) return [];
      return targets.filter((target) => target.id !== reactor.id
        && !(entry.unlessProtectedHasFeature && hasEnabledFeature(target, entry.featureIds))).slice(0, 1);
    default:
      return [];
  }
}

function why(event, { attacker, caster, mover, target }) {
  const attackerName = nameOf(attacker, "l'attaccante");
  const targetName = nameOf(target, "il bersaglio");
  const types = event.damageTypes.length ? ` (${event.damageTypes.map(damageTypeLabel).join(", ")})` : "";
  switch (event.trigger) {
    case "hit": return `${event.critical ? "Critico" : "Colpo"} di ${attackerName} su ${targetName}${event.range === "melee" ? ", in mischia" : event.range === "ranged" ? ", a distanza" : ""}.`;
    case "damage": return `Danno di ${attackerName} a ${targetName}${types}.`;
    case "targeted": return `${attackerName} prende di mira ${targetName}.`;
    case "miss": return `${attackerName} manca ${targetName}.`;
    case "teleport": return nameOf(caster,"Una creatura")+" tenta di teletrasportarsi.";
    case "spell-cast": {
      const spell = event.spellName || "un incantesimo";
      const spellLevel = event.spellLevel === null ? "" : event.spellLevel === 0 ? " (trucchetto)" : ` (${event.spellLevel}°)`;
      return `${nameOf(caster, "Una creatura")} lancia ${spell}${spellLevel}.`;
    }
    case "move-leave": return `${nameOf(mover)} esce dalla portata.`;
    case "move-enter": return event.startTurn ? `${nameOf(mover)} inizia il turno.` : `${nameOf(mover)} si avvicina.`;
    case "move-within": return `${nameOf(mover)} si muove entro la portata.`;
    case "move-brace":
    case "move-enter-reach": return `${nameOf(mover)} entra nella portata.`;
    case "turn-end-near": return `${nameOf(mover)} finisce il turno vicino.`;
    default: return "";
  }
}

const TIMING_ORDER = { before: 0, after: 1 };
const CATALOG_INDEX = new Map(REACTION_TRIGGER_CATALOG.map((entry, index) => [entry.id, index]));

/**
 * The reactions an event allows. context: items (the scene items), state (the initiative state: its order), options
 * (the prompts' options, normalized here), distance(a, b) (meters between two items, or null when unknown),
 * monsterReactions ({ item id: [reactions read from its stat block] }, monsterReactionParseCore.js, lot R4).
 * Returns { trigger, candidates }: each candidate { key, reactionId, label, source, timing, flow, lot, reactorId,
 * reactorName, actorKey, protectedId, protectedName, spellId, featureId, variant, targetIds, short, rule, why }.
 */
// The new target is within the attacker's reach, not the ranger’s.
export function tideChoices(items,reactorId,attackerId,distance,reachFeet) {
  const attacker=items.find(i=>i.id===attackerId);
  if (!attacker || typeof distance!=="function") return [];
  const reach=Number.isFinite(reachFeet) && reachFeet>0 ? reachFeet*0.3 : 1.5;
  return items.filter(target=>target.id && target.id!==reactorId && target.id!==attackerId
    && target.layer==="CHARACTER" && !target.attachedTo && within(distance,attacker,target,reach)===true);
}

export function redirectChoices(items,monkId,attackerId,distance,cloudFrom="") {
  if (typeof distance !== "function") return [];
  const monk = items.find(i=>i.id===monkId);
  if (!monk) return [];
  return items.filter(target=>{
    if (!target.id || target.id===attackerId || target.id===(cloudFrom || monkId)) return false;
    if (cloudFrom && target.id===monkId) return true;
    const meters = distance(monk,target);
    return Number.isFinite(meters) && meters>=0 && meters<=(cloudFrom?9:1.5)+1e-6;
  });
}

export function reactionCandidates(event, { items = [], state = null, options = undefined, distance = null, monsterReactions = null } = {}) {
  const value = normalizeReactionEvent(event);
  const result = { trigger: value.trigger, candidates: [] };
  const opts = normalizeReactionPromptOptions(options);
  const optionKey = REACTION_TRIGGER_OPTION[value.trigger];
  if (!opts.enabled || !optionKey || !opts.triggers[optionKey]) return result;
  const order = new Set((Array.isArray(state?.order) ? state.order : []).map(baseId).filter(Boolean));
  if (!order.size) return result;
  const byId = new Map((Array.isArray(items) ? items : []).filter((item) => item?.id).map((item) => [baseId(item.id), item]));
  const attacker = byId.get(value.attackerId) || null;
  const caster = byId.get(value.casterId) || null;
  const mover = byId.get(value.moverId) || null;
  const targets = value.targetIds.map((id) => byId.get(id)).filter(Boolean);
  const casting = value.trigger === "spell-cast" || value.trigger === "teleport";
  const origin = casting ? value.casterId : value.trigger.startsWith("move") || value.trigger === "turn-end-near"
    ? value.moverId : value.attackerId;
  // Movement (lot R5): its own switch already says so, and the usual case is a monster's Opportunity Attack on a
  // character: the other creatures react even with their switch off.
  const movement = value.trigger.startsWith("move") || value.trigger === "turn-end-near";
  const reactors = [...byId.values()].filter((item) => order.has(baseId(item.id)) && (baseId(item.id) !== origin || value.trigger==="damage" || value.trigger==="targeted" || value.trigger==="hit" || event.confirmedDamage?.length)
    && (isPlayerCharacter(item) ? opts.actors.pcs : opts.actors.npcs || movement) && (creatureCanReact(item) || movement && vigilantAvailable(item,state) || event.confirmedDamage?.length));

  for (const entry of reactionTriggerEntriesFor(value.trigger)) {
    if (event.groupAttack && !["hawk-spirit","cosmic-omen","bend-luck"].includes(entry.id)) continue;
    // Subtle Spell without material components hides the casting, not its effect on a target.
    if (value.trigger === "spell-cast" && event.unseenCast === true &&
        ["counterspell","magic-users-nemesis","mage-slayer"].includes(entry.id)) continue;
    if (entry.id === "counterspell" && value.spellLevel === 0 && !opts.counterspellCantrips) continue;
    if (["targeted", "hit", "damage", "miss"].includes(value.trigger) && !filtersMatch(entry, value)) continue;
    for (const reactor of reactors) {
      const isFury=entry.id==="raging-storm";
      if (baseId(reactor.id)===origin && entry.id!=="projected-ward" && !isFury && entry.id!=="hawk-spirit" && entry.id!=="cosmic-omen" && entry.flow!=="trinket") continue;
      if (!entry.opportunityAttack && entry.link!=="protected" && !creatureCanReact(reactor)) continue;
      if (entry.flow==="pact" && !event.attackInstanceId) continue;
      const actorKey = reactionActorKey(reactor);
      if (isReactionPromptMuted(opts, actorKey, entry.id)) continue;
      if (entry.id==="unstable-backlash" && !hasRagingSurge(metaOf(reactor))) continue;
      if (entry.id==="deflect-energy" && !astralState(reactor,state?.round).body) continue;
      if (entry.id==="glorious-defense" && value.critical) continue;
      if (entry.id==="uncanny-dodge" && !canSeeForDodge(reactor)) continue;
      const projection=entry.id==="projected-ward" ? projectableWard(reactor) : null;
      if (entry.id==="projected-ward" && !projection) continue;
      if (entry.id==="spirit-shield" && hasCondition(reactor,"Accecato")) continue;
      if (entry.id === "sun-shield" && hasCondition(reactor,"Scudo Solare spento")) continue;
      if (entry.requiresReactorCondition && !hasCondition(reactor, entry.requiresReactorCondition)) continue;
      if (entry.id==="song-of-defense" && !songDefenseSlots(reactor).length) continue;
      if (entry.requiresAttackerCondition && !(attacker && hasCondition(attacker, entry.requiresAttackerCondition, reactor.id))) continue;

      let protectedList = [null],storm=null;
      if (entry.flow==="trinket") {
        const meta=metaOf(reactor);
        if(!meta.initiativeCard || !event.attackInstanceId || !event.confirmedDamage?.length || hasCondition(reactor,"Accecato") ||
          soulTrinkets(meta).length>=trinketLimit(meta.initiativeCard)) continue;
        protectedList=targets.filter(t=>t!==reactor && metaOf(t).hp===0 && event.confirmedDamage.includes(t.id)
          && within(distance,reactor,t,9)===true);
      } else if (entry.link) {
        const card=metaOf(reactor).initiativeCard;
        if(!card?.spellbook?.pact?.links?.length) continue;
        const {data,limit}=warlockPact(card);
        if(entry.link==="wearer" && (!attacker || hasCondition(reactor,"Accecato") || within(distance,reactor,attacker,9)!==true)) continue;
        protectedList=targets.filter(t=>signed(data,entry.link,t.id,limit)
          && (entry.link!=="wearer" || t!==attacker)
          && (entry.link!=="protected" || (event.confirmedDamage?.includes(t.id) && metaOf(t).hp===0)));
      } else if (isFury) {
        const meta=metaOf(reactor);
        if (!value.attackRoll || !attacker || !meta.classFeatureState?.instances?.some(i=>i.featureId===STORM_AURA)) continue;
        const enabled=getEnabledClassFeatures(meta.initiativeCard || {});
        const choice=stormEnvironment(enabled);
        if (!meta.classFeatureState.instances.some(i=>i.featureId===STORM_AURA && i.choiceId===choice)) continue;
        const sea=choice==="mare";
        if ((!sea && choice!=="deserto") || sea!==(reactor===attacker)) continue;
        protectedList=targets.filter(t=>sea ? t!==reactor && within(distance,reactor,t,3)===true
          : t===reactor && within(distance,reactor,attacker,3)===true);
        if (!protectedList.length || !enabled.some(f=>entry.featureIds.includes(f.id))) continue;
        const {check,trigger,effect}=stormFuryRule(meta.initiativeCard,choice);
        storm={stormChoice:choice,short:check+" · "+effect,rule:trigger+". Conferma distanza e assenza di copertura totale."};
      } else if (["targeted", "hit", "damage", "miss"].includes(value.trigger)) {
        protectedList = protectedTargets(entry, reactor, attacker, targets, distance);
      } else if (casting) {
        if (entry.id==="magic-users-nemesis" && !canSeeForDodge(reactor)) continue;
        if (!caster || !hostile(reactor, caster)) continue;
        if (entry.casterRangeMeters && within(distance, reactor, caster, entry.casterRangeMeters) !== true) continue;
        if (entry.requiresSpellTarget && !value.spellTargetIds.includes(baseId(reactor.id))) continue;
      } else if (entry.id==="halo-of-spores") {
        if (!mover || !value.reactorIds.includes(baseId(reactor.id)) || !canSeeForDodge(reactor) ||
            conditionInstances(reactor).some(c=>c.active!==false && c.effectId===SPREAD)) continue;
      } else {
        if (!mover || !hostile(reactor, mover) || !value.reactorIds.includes(baseId(reactor.id))) continue;
      }
      if (!protectedList.length) continue;

      let featureId = "";
      if (entry.source === "spell") {
        if (!creatureCastableSpellIds(reactor).has(entry.spellId)) continue;
        if (entry.skipIfActiveSpell && hasActiveSpell(reactor, entry.spellId)) continue;
        if (!reactionSpellAvailable(reactor, entry.spellId, entry.slotLevel || 1)) continue;
      } else if (entry.source === "class-feature") {
        const feature = entry.id==="protective-bond" ? {id:entry.featureIds[0]} : entry.id==="beast-tail"
          ? (beastChoice(metaOf(reactor),state?.round)==="coda" && !hasCondition(reactor,"Accecato")
            && within(distance,reactor,attacker,3)===true ? {id:TAIL}:null)
          : enabledReactionFeature(reactor, entry.featureIds);
        if (!feature) continue;
        featureId = feature.id;
      }
      // Lot R4: a monster's reaction of this kind, read from its stat block; a Parry that says "melee" only in melee.
      let monsterReaction = null;
      if (entry.source === "monster") {
        const list = monsterReactions && typeof monsterReactions === "object" ? monsterReactions[baseId(reactor.id)] : null;
        monsterReaction = (Array.isArray(list) ? list : []).find((reaction) => reaction?.kind === entry.monsterKind) || null;
        if (!monsterReaction) continue;
        if (monsterReaction.melee && value.range !== "melee") continue;
      }
      // 27/11 (Gift of the Gulthias): the spell its reaction casts, which it must be able to cast now, with a slot of the
      // level the text asks; never while the spell already lasts on it.
      let monsterCast = null;
      // A text that names no slot ("In response to taking damage, Ludmilla casts misty step."): the reaction itself gives
      // the spell, with no slot and no book.
      if (monsterReaction?.kind === "cast-when-attacked" || monsterReaction?.kind === "cast-when-damaged") {
        const spell = getSpellDefinition(monsterReaction.spellName);
        if (!spell?.id || hasActiveSpell(reactor, spell.id)) continue;
        const free = !monsterReaction.slotLevel;
        if (!free && !creatureCastableSpellIds(reactor).has(spell.id)) continue;
        const slotLevel = free ? 0 : monsterReaction.slotLevel;
        if (slotLevel > 0 && !reactionSpellAvailable(reactor, spell.id, slotLevel)) continue;
        monsterCast = { spellId: spell.id, slotLevel, free, noConcentration: monsterReaction.noConcentration === true,
          spellName: spell.displayName || spell.name };
      }
      // 27/11 (Guardian of the Gulthias): only a form that keeps the creature's own hit points, never while it is in one.
      if (monsterReaction?.kind === "form-when-targeted" && (monsterReaction.keepsHp !== true || activeTransformation(metaOf(reactor)))) continue;

      let charm;
      if (entry.id==="instinctive-charm") {
        if (charmBlock(reactor,attacker,distance)) continue;
        const reach=charmReach(event);
        const redirectTargets=charmTargets(reactor,attacker,items,distance,reach);
        if (!redirectTargets.length) continue;
        charm={redirectTargets,attackerId:attacker.id,charmReach:reach,expectedTurn:currentInitiativeTurnKey(state),
          short:charmSaveLabel(metaOf(reactor).initiativeCard)+(reach==null?" · Verifica portata":"")};
      }
      const halo=entry.id==="halo-of-spores"?haloDice(reactor,state.round):null;
      const absorbed = entry.effect?.variantByType ? value.damageTypes.find((type) => ABSORB_ELEMENTS_CHOICES[type]) : "";
      const targetIds = entry.targetsAttacker ? (value.attackerId ? [value.attackerId] : [])
        : entry.targetsCaster ? (value.casterId ? [value.casterId] : [])
          : entry.targetsMover ? (value.moverId ? [value.moverId] : []) : [];
      if ((entry.targetsAttacker || entry.targetsCaster || entry.targetsMover) && !targetIds.some((id) => byId.has(id))) continue;
      for (const target of protectedList) {
        result.candidates.push({
          key: `${baseId(reactor.id)}::${entry.id}${target ? `::${target.id}` : ""}`,
          reactionId: entry.id,
          ...(entry.id==="glorious-defense"?{attackerId:attacker?.id,attackTotal:value.attackTotal,ignoreCover:value.ignoreCover}:{}),
          ...(["trinket","pact"].includes(entry.flow)?{attackInstanceId:event.attackInstanceId,attackerId:value.attackerId,expectedTurn:event.expectedTurn}:{}),
          label: monsterReaction && entry.effect?.kind === "other" ? monsterReaction.name : entry.label,
          source: entry.source,
          timing: entry.timing,
          flow: entry.flow,
          lot: entry.lot,
          reactorId: baseId(reactor.id),
          reactorName: nameOf(reactor),
          actorKey,
          protectedId: target ? target.id : "",
          protectedName: target ? nameOf(target) : "",
          spellId: monsterCast?.spellId || entry.spellId || "",
          ...(monsterCast ? { slotLevel: monsterCast.slotLevel, noConcentration: monsterCast.noConcentration, ...(monsterCast.free ? { free: true } : {}) } : {}),
          ...(monsterReaction?.kind === "form-when-targeted" ? { formName: monsterReaction.formName, minutes: monsterReaction.minutes } : {}),
          featureId,
          variant: absorbed ? ABSORB_ELEMENTS_CHOICES[absorbed] : "",
          targetIds: entry.targetsHitCreature ? [target.id] : targetIds,
          ...(halo?{halo}:{}),
          ...(projection ? {amount:projection.current} : {}),
          short: projection ? "Fino a "+projection.current+" PF" : halo ? "TS Cos"+(halo.dc?" CD "+halo.dc:"")+" · "+halo.dice+" necrotici"
            : entry.id==="spirit-shield" ? "− "+spiritDice(metaOf(reactor).initiativeCard)+"d6"
            : entry.opportunityAttack && escapeHorde(mover) ? entry.short+" · Svantaggio (Sfuggire all’Orda)"
            : entry.opportunityAttack && metaOf(mover).initiativeCard?.barbarianEquipment!=="heavy" &&
            conditionInstances(mover).some(c=>c.effectId===EAGLE_SPIRIT) ? entry.short+" · Svantaggio (Aquila)"
            : monsterReaction?.kind === "ac-bonus" ? `+${monsterReaction.amount} CA`
            : monsterCast ? `Lancia ${monsterCast.spellName}${monsterCast.slotLevel ? ` (slot di ${monsterCast.slotLevel}°)` : " (senza slot)"}`
              : monsterReaction?.kind === "form-when-targeted" ? `Forma: ${monsterReaction.formName}` : entry.short,
          rule: monsterReaction ? `${monsterReaction.name}: ${monsterReaction.text}` : entry.rule,
          ...(monsterReaction?.kind === "ac-bonus" ? { amount: monsterReaction.amount } : {}),
          ...charm,
          ...(entry.id==="illusory-self"?{expectedTurn:currentInitiativeTurnKey(state)}:{}),
          ...(storm ? {...storm,targetIds:storm.stormChoice==="mare"?[target.id]:targetIds} : {}),
          why: why(value, { attacker, caster, mover, target }),
        });
      }
    }
  }
  result.candidates.sort((a, b) => (TIMING_ORDER[a.timing] - TIMING_ORDER[b.timing])
    || a.reactorName.localeCompare(b.reactorName, "it")
    || (CATALOG_INDEX.get(a.reactionId) - CATALOG_INDEX.get(b.reactionId))
    || a.protectedName.localeCompare(b.protectedName, "it"));
  return result;
}

// "before" stops the console before Registra; "after" is a notice once the command is applied (section 3).
export function splitReactionCandidates(candidates) {
  const list = Array.isArray(candidates) ? candidates : [];
  return { before: list.filter((candidate) => candidate.timing === "before"), after: list.filter((candidate) => candidate.timing === "after") };
}
