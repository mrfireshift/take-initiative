import { ID } from "./constants.js";

const metadata = item => item?.metadata?.[ID + "/meta"] || {};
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
  const maintained = spellId === "phb2014-corona-di-follia" && notice?.timing === "turn-start"
    && notice.resolution?.mode === "choice" && plan.outcome === "passed";
  if (!maintained && !(spellId === "phantasmal-killer" && plan.outcome === "failed")
      && !(spellId === "phb2014-allucinazione-di-forza" && plan.damage?.amount > 0)) return;
  const effect = active(items.find(t => t.id === plan.targetId), spellId);
  const parent = linked?.parentEffectId || activation?.instanceId;
  if (!effect || (parent && effect.instanceId !== parent)) return;
  return cue(effect, plan.targetId, "turn", plan.activationId);
}

export function auraVisual(source, target, attack, attackId) {
  if (!source?.id || !attackId || attack?.range !== "melee" || !["hit","critical"].includes(attack.outcome)) return;
  const aura = active(target, "holy-aura");
  const m = metadata(source);
  const type = String(m.creatureType || m.creatureTypeName || m.creatureTypeLabel || "");
  if (aura && /^(?:undead|fiend|non[ -]?morto|immondo)\b/i.test(type.trim())) return cue(aura, source.id, "hit", attackId);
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
  return Object.values(metadata(caster)[ID + "/concentration"] || {}).flatMap(effect => {
    const choice = choices.get(effect?.spellId);
    if (!choice || !effect.instanceId || !effect.targets?.length) return [];
    const [label, when, select = false] = choice;
    return [{ ...effect, casterId: caster.id, label, when, select }];
  });
}

export function confirmedVisual(caster, instanceId, target, key) {
  const choice = manualVisuals(caster).find(s => s.instanceId === instanceId);
  if (!choice || !target?.id || target.type !== "IMAGE" || target.layer !== "CHARACTER") return;
  if (!choice.select && active(target, choice.spellId)?.instanceId !== instanceId) return;
  return cue(choice, target.id, choice.when, key);
}
