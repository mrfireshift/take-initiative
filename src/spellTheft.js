import { abilitySaveDC } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { spellSlotMaximums } from "./spellSlotCore.js";

export const SPELL_THIEF="ladro-mistificatore-arcano-ladro-di-incantesimi";
export function theftLimit(profile) {
  const {slots,pact}=spellSlotMaximums(profile?.characterBuild);
  return Math.max(pact?.level || 0,...Object.keys(slots).map(Number));
}

export function theftDC(profile) {
  return abilitySaveDC(profile,"int") ?? (Number(profile?.spellSaveDC) || null);
}

export function theftNote(profile) {
  const dc=theftDC(profile),limit=theftLimit(profile);
  return "Seleziona il lanciatore. TS con la sua caratteristica da incantatore" + (dc ? " a CD "+dc : "") +
    ". Se fallisce, il Ladro evita l’effetto" + (limit ? " e ruba la magia dal 1° al "+limit+"° livello." : ".");
}

export function theftMode(profile,level,castLevel) {
  return level>0 && Math.max(level,Number(castLevel)||0)<=theftLimit(profile) ? "steal" : "deny";
}

// The transaction lane also handles ordinary targeted spells like Hold Person.
export function theftEndsCast(execution,targets,thiefId) {
  return targets?.length===1 && targets[0]===thiefId && !execution?.hasZones && !execution?.hasTokens;
}

// Only the live views use these grants. Neither a saved character nor its book gains a spell.
const grants=Symbol("Ladro di Incantesimi");
export function theftProfile(profile,item,round=null) {
  const state=item?.metadata?.[ID+"/meta"]?.classFeatureState;
  if (!state?.instances?.some(instance=>instance?.featureId===SPELL_THIEF)) return profile;
  const spells=activeClassFeatureInstances(state,round)
    .filter(instance=>instance.featureId===SPELL_THIEF && instance.choiceId)
    .map(instance=>({spellId:instance.choiceId,source:"Ladro di Incantesimi · 8 ore"}));
  return spells.length ? {...profile,[grants]:spells} : profile;
}

export const theftGrants=profile=>profile?.[grants] || [];

export function theftCastingBlock(meta,spellId,resuming="") {
  const effects=meta?.conditions?.instances;
  return spellId && Array.isArray(effects) && effects.some(effect=>effect?.effectId===SPELL_THIEF &&
    (!resuming || effect.parentEffectId!==resuming) && effect.choiceId===spellId && effect.active!==false && effect.expiry?.remaining!==0)
    ? "Ladro di Incantesimi · magia sottratta per 8 ore." : "";
}
