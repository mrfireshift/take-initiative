import { linkedPulse, stormBolt } from "./catalogueStormFollow.js";
import { ID } from "./constants.js";
import { struckTargets } from "./consoleImpactCore.js";
import { catalogueFacts } from "./catalogueFacts.js";
import { terrainReminder } from "./catalogueTerrainFacts.js";
import { isRevZone } from "./revZonesData.js";
import { revZonesReminder } from "./revZonesFacts.js";
import { marshReminder } from "./catalogueMarshFacts.js";
import { silkReminder } from "./catalogueSilkFacts.js";

const metadata = item => item?.metadata?.[ID + "/meta"] || {};
// Area resolutions can keep the choice only on the linked condition, not on the spell.
export function visualChoice(item, spell) {
  const ctx = spell?.castContext;
  const choice = ctx?.choice || ctx?.choiceValue;
  if (choice || !spell?.instanceId || !["bestow-curse", "calm-emotions", "blindness-deafness"].includes(spell.spellId)) return choice || "";
  const conditions = metadata(item).conditions?.instances;
  if (!Array.isArray(conditions)) return "";
  const state = conditions.find(c => c.active !== false && c.parentEffectId === spell.instanceId && c.spellId === spell.spellId);
  if (state?.effectId === "curse-wasted-action") return "wasted-action";
  if (state?.effectId === "curse-extra-necrotic-damage") return "extra-necrotic-damage";
  if (state?.effectId === "calm-emotions-indifference") return "indifference";
  return state?.condition === "Assordato" ? "assordato" : "";
}
function active(item, spellId) {
  const effects = metadata(item)[ID + "/spells"];
  return Array.isArray(effects) && effects.find(s => s?.spellId === spellId && s.instanceId && s.casterId);
}

function cue(effect, targetId, when, key) {
  return {
    spellId: effect.spellId, casterId: effect.casterId, targetIds: [targetId],
    eventId: [effect.instanceId, when, key].join(":"), facts: { cue: when }, persistent: false,
  };
}

// Lightning Arrow ends with its burst, and its window with it: the coordinator shows it, on the arrow's own target.
const ARROW = "lightning-arrow-area";
function committedArrow({ casterId, spellId, instanceId, targetIds, outcomes, directHit, causality }) {
  const shown = elementAction({ actionId: ARROW, instanceId, targetIds, outcomes: outcomes?.byTarget || outcomes, directHit });
  return shown && casterId && instanceId
    ? { ...shown, spellId, casterId, persistent: false, eventId: `${instanceId}:arrow`, impactIds: struckTargets(causality?.targets) }
    : undefined;
}

// Martial 008-r1, thunder_miss. The weapon missed before any smite
// resolution. Both the preparation and its concentration remain untouched.
export function thunderMiss(item, targetId, attack, attackId, action) {
  if (!item?.id || !targetId || targetId === item.id || !attackId ||
    attack?.outcome !== "miss" || attack.source !== "weapon" || attack.range !== "melee" ||
    !action?.id || action.source || action.spellAttack || action.spell || action.cantrip || action.breath ||
    action.save || action.area || action.monkWeapon === "unarmed" || /^unarmed-style-/.test(action.id)) return;
  const spellId = "phb2014-punizione-tonante";
  const meta = metadata(item);
  const preparation = active(item, spellId);
  if (!preparation || preparation.casterId !== item.id || preparation.active === false ||
    preparation.castContext?.phase !== "prepare") return;
  const current = Object.values(meta[ID + "/concentration"] || {}).some(entry =>
    entry?.spellId === spellId && entry.instanceId === preparation.instanceId &&
    entry.active !== false && entry.targets?.includes(item.id));
  if (!current) return;
  return { spellId, casterId: item.id, targetIds: [targetId], lifecycleId: preparation.instanceId,
    eventId: attackId + ":thunder-miss", persistent: false,
    facts: { cue: "miss", range: "melee", outcomes: { [targetId]: "miss" } } };
}

// The resolving popover can disappear as soon as the caster loses the preparation.
// Only its coordinator has both the confirmed hit and the persistent victim state.
export function committedStrike(history, changes = [], mutation = {}) {
  if (history?.actionId === ARROW) return committedArrow(history);
  const c = history?.causality;
  const spellId = c?.cause?.spellId;
  if (c?.phase !== "resolve" || !["phb2014-punizione-incandescente","phb2014-punizione-collerica",
    "phb2014-punizione-tonante","branding-smite"].includes(spellId) || !["hit","critical"].includes(c.action?.attackOutcome)) return;
  const casterId = c.actor?.id, lifecycleId = c.cause.instanceId;
  const victim = c.targets?.find(t => t.id && t.id !== casterId);
  const id = victim?.id;
  if (!casterId || !id || !lifecycleId) return;
  const active = changes.some(ch => ch.id === id && ch.after?.spells?.some?.(s => s.instanceId === lifecycleId && s.spellId === spellId));
  // The committed target keeps the Strength save independently of the weapon hit.
  const thunder = spellId === "phb2014-punizione-tonante";
  const save = thunder ? victim.outcome : history.fearSave;
  const manualPush = thunder && save === "failed" && ![
    mutation.commitResult?.sideEffectChanges, mutation.sideEffectsPending, mutation.sideEffects,
  ].some(list => Array.isArray(list) && list.some(move =>
    ["token:teleport", "token-position"].includes(move?.type) && (move.targetId || move.id) === id));
  return { spellId, casterId, targetIds: [id], eventId: lifecycleId + ":strike", lifecycleId, persistent: active,
    facts: { cue: "hit", range: spellId === "branding-smite" ? history.weaponRange || "ranged" : "melee",
      outcomes: { [id]: save }, fear: active && history.fearSave === "failed",
      ...(manualPush ? { manualPush: id } : {}) } };
}

// Read the state after the tick. A prepared strike is not a restrained creature.
export function turnVisuals(boundaries, items) {
  const events = new Map();
  for (const { phase, actorId, turnKey } of boundaries || []) {
    if (phase !== "start" || !turnKey || !actorId) continue;
    const target = items.find(t => t.id === actorId);
    const snare = active(target, "phb2014-colpo-intrappolante");
    if (snare && snare.casterId !== actorId && snare.castContext?.phase !== "prepare") {
      const event = cue(snare, actorId, "turn", turnKey);
      events.set(event.eventId, event);
    }
    // Storm of Vengeance, on its caster's turns: the hail of its fourth round, the wind and snow from the fifth.
    const storm = Object.values(metadata(target)[ID + "/concentration"] || {}).find(entry => entry?.spellId === "storm-of-vengeance" && entry.instanceId);
    const cast = Number(storm?.appliedAt?.round) || parseInt(storm?.appliedAt?.turnKey, 10);
    const when = { 3: "hail", 4: "gale" }[parseInt(turnKey, 10) - cast];
    if (when) {
      const eventId = `${storm.instanceId}:${when}`;
      events.set(eventId, { spellId: storm.spellId, casterId: actorId, targetIds: [], eventId, lifecycleId: storm.instanceId,
        facts: { cue: when, zoneOf: storm.instanceId } });
    }
  }
  return [...events.values()];
}

export function reminderVisual(notice, plan, items, mutation) {
  const activation = notice?.resolution?.activation;
  const linked = notice?.resolution?.effect;
  const spellId = notice?.spellId || activation?.spellId || linked?.spellId;
  if (!plan?.activationId || !plan.targetId) return;
  if (spellId === "black-tentacles") return marshReminder(notice,plan,items,mutation);
  if (spellId === "web" || spellId === "phb2014-nube-di-pugnali") return silkReminder(notice,plan,items,mutation);
  if (spellId === "xanathar-diavoletto-di-polvere" || spellId === "gust-of-wind") return terrainReminder(notice,plan,mutation);
  if (isRevZone(spellId)) return revZonesReminder(notice,plan,items,mutation);
  if (spellId === "wall-of-thorns" && activation?.instanceId && activation.casterId
    && activation.triggerId === "wall-of-thorns-save-on-entry" && ["passed","failed"].includes(plan.outcome)
    && mutation?.status === "applied" && !mutation.duplicate
    && (!activation.targetIds?.length || activation.targetIds.includes(plan.targetId)))
    return cue({ ...activation, spellId },plan.targetId,"step",plan.activationId);
  if (spellId === "moonbeam" && activation?.instanceId && activation.casterId
    && ["moonbeam-save-on-entry","moonbeam-save-on-turn-start"].includes(activation.triggerId)
    && ["failed","passed"].includes(plan.outcome)) return cue({ ...activation, spellId }, plan.targetId, "pulse", plan.activationId);
  // The acid burns again, or the thunder bursts as the creature moves.
  // The reminder of a pill names the pill alone: its spell is on the creature.
  const pills = metadata(items.find(t => t.id === plan.targetId)).conditions;
  const burning = spellId || (Array.isArray(pills?.instances) ? pills.instances : []).find(c => c.id && c.id === linked?.instanceId)?.spellId;
  if (burning === "weird") {
    const current = active(items.find(t => t.id === plan.targetId), burning);
    if (!current || (linked?.parentEffectId && linked.parentEffectId !== current.instanceId)
      || plan.outcome !== "failed" || !(plan.damage?.amount > 0) || notice.timing !== "turn-end") return;
    const facts = catalogueFacts({ ...current, targetIds:[plan.targetId], outcomes:{[plan.targetId]:"failed"} }, mutation);
    if (facts.damaged.includes(plan.targetId)) return { ...cue(current, plan.targetId, "fear", plan.activationId),
      facts: { ...facts, cue: "fear" } };
    return;
  }
  const again = burning === "tasha-lama-roboante" ? "boom" : "etch";
  if (plan.damage?.amount > 0 && ["acid-arrow","xanathar-sfera-al-vetriolo","tasha-miscela-caustica-di-tasha","tasha-lama-roboante"].includes(burning))
    return cue({ spellId: burning, casterId: String(plan.sourceId || activation?.casterId || "") || plan.targetId, instanceId: plan.activationId }, plan.targetId, again, plan.targetId);
  // The fire of a zone, on whoever it burns at the edge of a turn.
  if (["flaming-sphere","wall-of-fire"].includes(spellId) && activation?.instanceId && activation.casterId && plan.damage?.amount > 0)
    return cue({ ...activation, spellId }, plan.targetId, "burn", plan.activationId);
  // Searing Smite's pill names no spell either, and asks only as a turn starts: its spell is on the creature that burns.
  const ablaze = !spellId && (Array.isArray(pills?.instances) ? pills.instances : [])
    .some(c => c.id && c.id === linked?.instanceId && c.effectId === "searing-smite-burning");
  const held = ablaze ? "phb2014-punizione-incandescente" : spellId;
  if (["bestow-curse","phb2014-punizione-incandescente"].includes(held)
    && (ablaze || notice.timing === "turn-start") && plan.outcome === "failed") {
    const current = active(items.find(t => t.id === plan.targetId), held);
    if (!current || (linked?.parentEffectId && current.instanceId !== linked.parentEffectId)) return;
    if (held === "bestow-curse") {
      const mode = visualChoice(items.find(t => t.id === plan.targetId), current);
      if (mode === "wasted-action") return { ...cue(current, plan.targetId, "stifle", plan.activationId), placementChoice: mode };
    } else if (current.castContext?.phase !== "prepare" && plan.targetId !== current.casterId) {
      return cue(current, plan.targetId, "flare", plan.activationId);
    }
    return;
  }
  const maintained = spellId === "phb2014-corona-di-follia" && notice?.timing === "turn-start"
    && notice.resolution?.mode === "choice" && plan.outcome === "passed";
  if (!maintained && !(spellId === "phantasmal-killer" && plan.outcome === "failed")
      && !(spellId === "phb2014-allucinazione-di-forza" && plan.damage?.amount > 0)) return;
  const effect = active(items.find(t => t.id === plan.targetId), spellId);
  const parent = linked?.parentEffectId || activation?.instanceId;
  if (!effect || (parent && effect.instanceId !== parent)) return;
  return cue(effect, plan.targetId, "turn", plan.activationId);
}

// Twilight Sanctuary: a creature took its temporary hit points, or dropped the condition. Ignored, or with nothing gained,
// it shows nothing. A feature's event, not a spell's: the aura carries its feature as spellId.
export function sanctuaryVisual(notice, plan) {
  const activation = notice?.resolution?.activation;
  const featureId = String(notice?.spellId || activation?.spellId || "");
  const casterId = String(activation?.casterId || plan?.sourceId || "");
  if (!featureId.startsWith("chierico-dominio-del-crepuscolo-incanalare-divinita-santuario-") || !casterId || !plan?.activationId || !plan.targetId) return;
  const gained = plan.outcome === "apply" && (!plan.hpChange || plan.hpChange.afterTempHp > plan.hpChange.beforeTempHp);
  if (!gained && !plan.removedCondition) return;
  const eventId = `${plan.activationId}:gift`;
  return { featureId, casterId, targetIds: [plan.targetId], eventId, lifecycleId: eventId, facts: { cue: "gift" }, persistent: false };
}

// A start-of-turn notice is informational. A response requires the recipients
// of the radiant damage of that exact activation, never all creatures in the light.
export function nimbusVisuals(notices, damageByActivation = {}) {
  return (Array.isArray(notices) ? notices : []).flatMap((notice) => {
    if (notice?.spellId !== "paladino-giuramento-di-devozione-nube-sacra" || notice.timing !== "turn-start" || !notice.casterId || !notice.activationId) return [];
    const eventId = `${notice.activationId}:turn`;
    const targetIds = notice.targets.map(t => t.id).filter(id => damageByActivation[notice.activationId]?.includes(id));
    if (!targetIds.length) return [];
    return [{ featureId: notice.spellId, casterId: notice.casterId, targetIds, eventId, lifecycleId: eventId,
      facts: { cue: "turn", damaged: targetIds }, persistent: false }];
  });
}

// The popup projects only a subset of the original notice. The persisted
// start-of-turn trigger, confirmed plan and committed HP delta must agree.
export function committedNimbus(notice, plan, mutation) {
  const turn = notice?.resolution?.activation;
  if (turn?.triggerId !== "nube-sacra-danni-inizio-turno" || !turn.instanceId
      || turn.activationId !== plan?.activationId || turn.activationId !== notice.activationId
      || turn.casterId !== plan.sourceId || (notice.casterId && notice.casterId !== turn.casterId)
      || (notice.spellId && notice.spellId !== turn.spellId)
      || plan.outcome !== "confirmed" || !plan.targetId || !(plan.damage?.amount > 0)
      || mutation?.committed === false || !Array.isArray(notice.targets)) return;
  const { spellId, casterId, instanceId } = turn;
  const { damaged } = catalogueFacts({ spellId, casterId, instanceId, targetIds:[plan.targetId] }, mutation);
  const [strike] = nimbusVisuals([{ ...notice, spellId, casterId, timing: notice.timing || "turn-start" }],
    { [turn.activationId]:damaged });
  if (!strike) return;
  // A new confirmation after Undo is a new committed command, not a duplicate.
  const eventId = mutation.commandId ? mutation.commandId + ":turn" : strike.eventId;
  return { ...strike, eventId, lifecycleId:eventId, impactIds:strike.targetIds };
}

export function auraVisual(source, target, attack, attackId) {
  if (!source?.id || !attackId || attack?.range !== "melee" || !["hit","critical"].includes(attack.outcome)) return;
  const aura = active(target, "holy-aura");
  const m = metadata(source);
  const type = String(m.creatureType || m.creatureTypeName || m.creatureTypeLabel || "");
  if (aura && /^(?:undead|fiend|non[ -]?morto|immondo)\b/i.test(type.trim())) return cue(aura, source.id, "hit", attackId);
}

// What an active action of an ice, lightning, acid or fire spell shows: the event's own part, or null.
export function elementAction({ actionId, instanceId, placement, targetIds = [], attacks = [], attackOutcome = "", directHit = null, outcomes = {} }) {
  const facts = (cue, more = {}) => ({ facts: { cue, outcomes: outcomes || {}, ...more } });
  if (actionId === "call-lightning-strike" && placement?.start) return { targetIds, ...facts("strike", { strike: placement.start, cloudOf: instanceId }) };
  if (actionId === "ice-investiture-cone" && placement?.end) return { targetIds, preview: placement, ...facts("cone") };
  if (actionId === "wind-investiture-gust" && placement?.start) return { targetIds, preview: placement, ...facts("gust") };
  if (actionId === "stone-investiture-quake") return { targetIds, ...facts("quake") };
  if (actionId === "flame-investiture-line" && placement?.end) return { targetIds, preview: placement, ...facts("line") };
  // One of Melf's meteors leaves its place around the caster: the instance says which are still there.
  if (actionId === "melf-meteor" && placement?.start) return { targetIds, preview: placement, ...facts("meteor", { of: instanceId }) };
  if (actionId === "heat-metal-repeat") return targetIds.length ? { targetIds: targetIds.slice(0, 1), ...facts("pulse", { outcomes: {} }) } : null;
  if (actionId === "witch-bolt-repeat") return linkedPulse(targetIds);
  if (actionId === "storm-sphere-lightning") {
    const id = attacks[0]?.targetId || targetIds[0], outcome = attacks[0]?.attackOutcome || attackOutcome;
    return stormBolt(instanceId, id, outcome);
  }
  // The arrow's own target first: the burst opens on it, hit or missed.
  if (actionId === ARROW && directHit?.targetId) return { targetIds: [directHit.targetId, ...targetIds.filter((id) => id !== directHit.targetId)],
    ...(placement ? { preview: placement } : {}), ...facts("arrow") };
  return null;
}

// Armor of Agathys: whoever strikes its wearer in melee takes the cold, while the spell lasts.
export function agathysVisual(attackerId, target, range, outcome, attackId) {
  if (!attackerId || !target?.id || target.id === attackerId || !attackId || range !== "melee" || !["hit","critical"].includes(outcome)) return null;
  const armour = active(target, "phb2014-armatura-di-agathys");
  return armour ? { ...cue(armour, attackerId, "recoil", attackId), casterId: target.id } : null;
}

// Fire Shield: it strikes back at whoever hits its bearer in melee, with the fire or the cold chosen at the cast.
export function fireShieldVisual(attackerId, target, range, outcome, attackId) {
  if (!attackerId || !target?.id || target.id === attackerId || !attackId || range !== "melee" || !["hit","critical"].includes(outcome)) return null;
  const shield = active(target, "fire-shield");
  return shield ? { ...cue(shield, attackerId, "lash", attackId), casterId: target.id, placementChoice: visualChoice(target, shield) } : null;
}

// Wild Surge's Retribution: whoever hits the Barbarian with an attack roll takes its force, while the result lasts. The
// result is the Surge's active choice, or the feature activated on its own.
const SURGE = "barbaro-cammino-della-magia-selvaggia-impeto-selvaggio";
export function retributionVisual(attackerId, target, outcome, attackId) {
  if (!attackerId || !target?.id || target.id === attackerId || !attackId || !["hit", "critical"].includes(outcome)) return null;
  const instances = metadata(target).classFeatureState?.instances;
  if (!Array.isArray(instances) || !instances.some((entry) => (entry?.featureId === SURGE && entry.choiceId === "5") || entry?.featureId === `${SURGE}-risultato-5`)) return null;
  const eventId = `${attackId}:retribution:${target.id}`;
  return { featureId: `${SURGE}-risultato-5`, casterId: target.id, targetIds: [attackerId], eventId, lifecycleId: eventId, facts: { cue: "hit" }, persistent: false };
}

// Planar Warrior: the Ranger's next weapon hit on the creature marked is the one that goes through the planes. spends: the
// use whose loops the blow takes away; already spent (the mark on the character), nothing more until the next one.
const PLANAR = "ranger-viandante-dell-orizzonte-combattente-planare";
export function planarVisual(attacker, target, attack, outcome, spent = "") {
  if (!attacker?.id || !target?.id || attack?.source !== "weapon" || !["hit", "critical"].includes(outcome)) return null;
  const instances = metadata(attacker).classFeatureState?.instances;
  const use = (Array.isArray(instances) ? instances : []).find((entry) => entry?.featureId === PLANAR && entry.instanceId && entry.instanceId !== spent && entry.targetIds?.includes(target.id));
  return use ? { featureId: PLANAR, onId: target.id, self: false, cue: "hit", spends: use.instanceId } : null;
}

// The table decides these outcomes. A manual cue never spends resources or changes an effect.
const choices = new Map([
  ["phb2014-allucinazione-di-forza", ["Danno dell’illusione", "turn"]],
  ["phb2014-corona-di-follia", ["Ordine impartito", "turn"]],
  ["phantasmal-killer", ["TS di fine turno fallito", "turn"]],
  ["dispel-evil-and-good", ["Liberazione", "release", true]],
  ["holy-aura", ["Contraccolpo sul nemico", "hit", true]],
]);
export function manualVisuals(caster) {
  return [...attachedChoices(caster), ...concentrationChoices(caster)];
}
function concentrationChoices(caster) {
  return Object.values(metadata(caster)[ID + "/concentration"] || {}).flatMap(effect => {
    if (effect?.spellId === "faerie-fire" && effect.instanceId) {
      return [{ ...effect, casterId: caster.id, label: "Delinea oggetto interessato", when: "outline", select: true }];
    }
    const choice = choices.get(effect?.spellId);
    if (!choice || !effect.instanceId || !effect.targets?.length) return [];
    const [label, when, select = false] = choice;
    return [{ ...effect, casterId: caster.id, label, when, select }];
  });
}

// Visual attestations for outcomes the game leaves to the GM. Re-read the active
// spell on the protected/affected subject when the button is pressed.
function attachedChoices(subject) {
  const meta = metadata(subject);
  const attached = meta[ID + "/spells"];
  if (!Array.isArray(attached)) return [];
  return attached.flatMap(effect => {
    if (!effect?.instanceId || !effect.casterId) return [];
    const spell = effect.spellId, mode = visualChoice(subject, effect);
    const action = (when, label, select = false) => ({ ...effect, when, label, select,
      attached: subject.id, targets: [subject.id], placementChoice: mode });
    if (spell === "bane") return [action("roll", "Tiro con penalità di Anatema")];
    if (spell === "sanctuary") return [action("avert", "TS fallito · attacco deviato", true)];
    if (spell === "bestow-curse" && mode === "extra-necrotic-damage") return [action("thorn", "Danno necrotico del lanciatore")];
    // Both attacks are rolled at the table.
    if (spell === "flame-blade") return [action("hit", "Colpo con la lama infuocata", true)];
    if (spell === "xanathar-frecce-infuocate") return [action("hit", "Colpo con una freccia infuocata", true)];
    if (spell === "magic-weapon") return [action("hit", "Colpo in mischia con l’arma incantata", true)];
    if (spell === "xanathar-colpo-dello-zefiro" && meta.conditions?.instances?.some(c =>
      c.effectId === "zephyr-strike-speed" && c.active !== false)) return [
      action("hit", "Zefiro · colpo in mischia", true), action("miss", "Zefiro · mancato in mischia", true)];
    return [];
  });
}

export function confirmedVisual(caster, instanceId, target, key, when = "") {
  const choice = manualVisuals(caster).find(s => s.instanceId === instanceId && (!when || when === s.when));
  if (choice?.spellId === "faerie-fire" && target?.id && target.type === "IMAGE" && target.layer === "PROP" && target.visible !== false) {
    return { spellId: choice.spellId, casterId: caster.id, targetIds: [target.id],
      eventId: [instanceId,"outline",target.id].join(":"), lifecycleId: instanceId };
  }
  if (!choice || !target?.id || target.type !== "IMAGE" || target.layer !== "CHARACTER") return;
  if (!choice.select && active(target, choice.spellId)?.instanceId !== instanceId) return;
  if (choice.attached) {
    if (choice.select && target.id === caster.id) return;
    const event = cue(choice, choice.when === "avert" ? caster.id : target.id, choice.when, key);
    event.placementChoice = choice.placementChoice;
    if (choice.when === "avert") {
      event.casterId = target.id;
      if (target.position && caster.position) event.facts.rotation = Math.atan2(target.position.y - caster.position.y,
        target.position.x - caster.position.x) * 180 / Math.PI;
    } else if (choice.select) {
      event.casterId = caster.id;
      event.facts.range = "melee";
    }
    return event;
  }
  return cue(choice, target.id, choice.when, key);
}
