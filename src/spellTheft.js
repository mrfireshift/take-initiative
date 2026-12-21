import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { spellSlotMaximums } from "./spellSlotCore.js";

export const SPELL_THIEF="ladro-mistificatore-arcano-ladro-di-incantesimi";
export function theftLimit(profile) {
  const {slots,pact}=spellSlotMaximums(profile?.characterBuild);
  return Math.max(pact?.level || 0,...Object.keys(slots).map(Number));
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

export function theftCastingBlock(meta,spellId) {
  const effects=meta?.conditions?.instances;
  return spellId && Array.isArray(effects) && effects.some(effect=>effect?.effectId===SPELL_THIEF &&
    effect.choiceId===spellId && effect.active!==false && effect.expiry?.remaining!==0)
    ? "Ladro di Incantesimi · magia sottratta per 8 ore." : "";
}
