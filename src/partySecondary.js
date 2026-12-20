import { ID } from "./constants.js";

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

// The resolving popover can disappear as soon as the caster loses the preparation.
// Only its coordinator has both the confirmed hit and the persistent victim state.
export function committedStrike(history, changes = []) {
  const c = history?.causality;
  const spellId = c?.cause?.spellId;
  if (c?.phase !== "resolve" || !["phb2014-punizione-incandescente","phb2014-punizione-collerica",
    "phb2014-punizione-tonante","branding-smite"].includes(spellId) || !["hit","critical"].includes(c.action?.attackOutcome)) return;
  const casterId = c.actor?.id, lifecycleId = c.cause.instanceId;
  const id = c.targets?.find(t => t.id && t.id !== casterId)?.id;
  if (!casterId || !id || !lifecycleId) return;
  const active = changes.some(ch => ch.id === id && ch.after?.spells?.some?.(s => s.instanceId === lifecycleId && s.spellId === spellId));
  return { spellId, casterId, targetIds: [id], eventId: lifecycleId + ":strike", lifecycleId, persistent: active,
    facts: { cue: "hit", range: spellId === "branding-smite" ? history.weaponRange || "ranged" : "melee",
      outcomes: { [id]: history.fearSave }, fear: active && history.fearSave === "failed" } };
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
  }
  return [...events.values()];
}

export function reminderVisual(notice, plan, items) {
  const activation = notice?.resolution?.activation;
  const linked = notice?.resolution?.effect;
  const spellId = notice?.spellId || activation?.spellId || linked?.spellId;
  if (!plan?.activationId || !plan.targetId) return;
  if (spellId === "moonbeam" && activation?.instanceId && activation.casterId
    && ["moonbeam-save-on-entry","moonbeam-save-on-turn-start"].includes(activation.triggerId)
    && ["failed","passed"].includes(plan.outcome)) return cue({ ...activation, spellId }, plan.targetId, "pulse", plan.activationId);
  if (["bestow-curse","phb2014-punizione-incandescente"].includes(spellId)
    && notice.timing === "turn-start" && plan.outcome === "failed") {
    const current = active(items.find(t => t.id === plan.targetId), spellId);
    if (!current || (linked?.parentEffectId && current.instanceId !== linked.parentEffectId)) return;
    if (spellId === "bestow-curse") {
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

// Holy Nimbus: the reminder of its damage, as an enemy starts its turn in the light.
export function nimbusVisuals(notices) {
  return (Array.isArray(notices) ? notices : []).flatMap((notice) => {
    if (notice?.spellId !== "paladino-giuramento-di-devozione-nube-sacra" || notice.timing !== "turn-start" || !notice.casterId || !notice.activationId) return [];
    const eventId = `${notice.activationId}:turn`;
    return [{ featureId: notice.spellId, casterId: notice.casterId, targetIds: notice.targets.map((target) => target.id), eventId, lifecycleId: eventId,
      facts: { cue: "turn" }, persistent: false }];
  });
}

export function auraVisual(source, target, attack, attackId) {
  if (!source?.id || !attackId || attack?.range !== "melee" || !["hit","critical"].includes(attack.outcome)) return;
  const aura = active(target, "holy-aura");
  const m = metadata(source);
  const type = String(m.creatureType || m.creatureTypeName || m.creatureTypeLabel || "");
  if (aura && /^(?:undead|fiend|non[ -]?morto|immondo)\b/i.test(type.trim())) return cue(aura, source.id, "hit", attackId);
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
