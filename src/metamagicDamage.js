import { DAMAGE_TYPES, damageTypeLabel } from "./damageTypes.js";

export const TRANSMUTABLE_TYPES = Object.freeze(["acid", "cold", "fire", "lightning", "poison", "thunder"]);

export function castDamageType(type, transmutedType) {
  // A verified book substitution is scoped to one original type. Metamagic still accepts only its six elements.
  if (type && transmutedType?.bookFrom===type && DAMAGE_TYPES.some(t=>t.id===transmutedType.bookTo))
    return transmutedType.bookTo;
  return TRANSMUTABLE_TYPES.includes(type) && TRANSMUTABLE_TYPES.includes(transmutedType) ? transmutedType : type;
}

export function zoneRuleForTransmutation(rule, transmutedType) {
  const triggers = rule?.zonePolicy?.triggers;
  if (!TRANSMUTABLE_TYPES.includes(transmutedType) || !Array.isArray(triggers)) return rule;
  const type = damageTypeLabel(transmutedType);
  const updated = triggers.map(trigger => {
    const original = trigger.damage?.type;
    if (!original || !TRANSMUTABLE_TYPES.some(id => damageTypeLabel(id) === original)) return trigger;
    const describe = text => text.replace("danni da "+original, "danni da "+type);
    return {
      ...trigger,
      damage: {...trigger.damage, type},
      ...(trigger.resolutionData?.damage ? {resolutionData: {
        ...trigger.resolutionData, damage: {...trigger.resolutionData.damage, type},
      }} : {}),
      ...(trigger.label ? {label: describe(trigger.label)} : {}),
      ...(trigger.failureEffect ? {failureEffect: describe(trigger.failureEffect)} : {}),
    };
  });
  return {...rule, zonePolicy: {...rule.zonePolicy, triggers: updated}};
}

export function transmutedSpellEffect(rule, transmutedType) {
  if (!TRANSMUTABLE_TYPES.includes(transmutedType)) return rule;
  if (rule?.effectId === "vitriolic-sphere-delayed-acid") return transmutedAcidRule(rule, transmutedType);
  const id = rule?.effectId || rule?.id;
  const type = damageTypeLabel(transmutedType);
  if (id === "searing-smite-burning" && rule.saveReminder?.damage) {
    const reminder = rule.saveReminder;
    const describe = text => text?.replace("1d6 fuoco", "1d6 "+type);
    return {
      ...rule,
      ...(rule.condition ? {condition: describe(rule.condition), effectDetail: describe(rule.effectDetail)}
        : {label: describe(rule.label), detail: describe(rule.detail)}),
      saveReminder: {...reminder, damage:{...reminder.damage,type}, label:describe(reminder.label)},
      ...(rule.summaryParts ? {summaryParts:rule.summaryParts.map(part =>
        part.id==="searing-smite-fire-damage" ? {...part,label:describe(part.label)} : part)} : {}),
    };
  }
  if (["immolation-burning","caustic-acid"].includes(id) && rule?.saveReminder?.damage) {
    const burning = id === "immolation-burning";
    const text = burning
      ? `A fine turno ripete il TS Destrezza. Se fallisce subisce 4d6 danni da ${type}, se supera il tiro l’incantesimo termina.`
      : `Subisce danni da ${type} all’inizio di ogni suo turno, 2d4 più 2d4 per ogni slot oltre il 1°. Con un’azione una creatura può togliere la miscela da sé o da un’altra.`;
    const name = burning ? "4d6 "+type+" a fine turno" : "Miscela · "+type+" a inizio turno";
    const reminder = rule.saveReminder;
    return {
      ...rule,
      ...(rule.condition ? {condition:name, effectDetail:text} : {label:name, detail:text}),
      saveReminder: {...reminder, damage:{...reminder.damage,type}, label: burning
        ? `4d6 ${type} se fallisce. Se supera il tiro l’incantesimo termina.`
        : `Subisce danni da ${type} all’inizio di ogni proprio turno.`},
      ...(rule.summaryParts ? {summaryParts:rule.summaryParts.map(part =>
        part.id==="immolation-fire-damage" ? {...part,label:part.label.replace("fuoco",type)} : part)} : {}),
    };
  }
  if (id !== "witch-bolt-link") return rule;
  const updated = {...rule};
  for (const field of ["condition", "effectDetail", "label", "detail"]) {
    if (rule[field]) updated[field] = rule[field].replace("fulmine", type);
  }
  if (rule.summaryParts) updated.summaryParts = rule.summaryParts.map(part =>
    part.id === "witch-bolt-damage" ? {...part, label: "1d12 "+type} : part);
  return updated;
}

// Both the target's label and its turn-end reminder must follow the same damage as the cast.
function transmutedAcidRule(rule, transmutedType) {
  if (rule?.effectId !== "vitriolic-sphere-delayed-acid" || !rule.deferredEffect) return rule;
  const type = damageTypeLabel(castDamageType("acid", transmutedType));
  if (type === "acido") return rule;
  const deferred = rule.deferredEffect;
  const damage = { ...deferred.damage, type };
  return {
    ...rule,
    condition: `Danno ritardato: ${damage.dice} da ${type} a fine turno`,
    effectDetail: `Subisce ${damage.dice} danni da ${type} alla fine del prossimo turno.`,
    summaryParts: rule.summaryParts.map(part => ({...part, label: `${damage.dice} ${type}/fine turno`})),
    deferredEffect: {
      ...deferred,
      reminder: `${damage.dice} danni da ${type}`,
      damage,
      resolution: {...deferred.resolution, damage},
    },
  };
}
