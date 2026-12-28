import { ID } from "./constants.js";
import { totalCharacterLevel } from "./abilityModifiersCore.js";
import { castSaveAvailable } from "./metamagicSaves.js";
import { scaledCantripFormula, spellCastDamageParts, spellSaveDamageFormula } from "./spellCastResolutionRules.js";

export const SURGE_SAVE = "buff:wild-magic-21-22:save";
export const SURGE_MAX = "buff:wild-magic-33-34:max";

// Only a fresh casting can spend either effect. A miss or successful save
// does not give the cast back. The two effects can belong to different casts.
export function surgeRolls(caster,contract,session) {
  const meta = caster?.metadata?.[ID+"/meta"];
  const list = meta?.conditions?.instances ?? meta?.conditions;
  const id = contract?.spell?.id;
  if (!id || !Array.isArray(list) || session?.activeActionId || session?.triggerRuntime || session?.readiedRelease ||
      session?.monsterActionContext || (session?.phase === "resolve" && session.activeConcentration?.instanceId)) return null;
  const presentation = contract.presentation;
  const inputs = presentation?.inputs;
  let save = false, max = false;
  const removals = [];
  for (const effect of list) {
    if (!effect?.id || effect.active === false) continue;
    if (effect.effectId === SURGE_SAVE && castSaveAvailable(presentation)) save = true;
    else if (effect.effectId === SURGE_MAX && (inputs?.damage?.visible || inputs?.primaryDamage?.visible ||
      id === "magic-missile" || id === "prismatic-spray")) max = true;
    else continue;
    removals.push({itemId:caster.id,instanceId:effect.id});
  }
  if (!removals.length) return null;
  const level = totalCharacterLevel(meta.initiativeCard?.characterBuild || []);
  return { id, level, save, max, operation:{type:"condition:remove-instances",removals} };
}

// A number the GM entered stays theirs. Recalculate only the proposed total
// after a change of slot, target or critical hit. Leave unknown dice to the table.
export function maximum(formula,critical) {
  const terms = String(formula || "").replace(/\s/g,"").split("+");
  let value = 0;
  for (const term of terms) {
    const dice = /^(\d+)d(\d+)$/i.exec(term);
    if (dice) value += Number(dice[1]) * Number(dice[2]) * (critical ? 2 : 1);
    else if (/^\d+$/.test(term)) value += Number(term);
    else return null;
  }
  return value;
}

export function surgeDamageDefaults(rolls,session,previous={}) {
  const hpValues = {...session.hpValues};
  const defaults = {};
  for (const [field,amount] of Object.entries(previous)) {
    if (hpValues[field] === amount) hpValues[field] = null;
  }
  if (!rolls?.max || session.phase === "prepare" || session.twinAttacks) return {hpValues,defaults};
  const {id,level} = rolls;
  const parts = spellCastDamageParts(id,{slotLevel:session.slotLevel,choiceValue:session.variant});
  const die = scaledCantripFormula(id,level) || spellSaveDamageFormula(id,"failed",session.slotLevel,session.variant);
  for (const part of parts.length ? parts : [{field:"damage",dice:die}]) {
    const value = maximum(part.dice,session.attackOutcome === "critical");
    if (value !== null && hpValues[part.field] == null) defaults[part.field] = hpValues[part.field] = value;
  }
  return {hpValues,defaults};
}
