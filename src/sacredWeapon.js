import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";

export const SACRED_WEAPON="paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata";
export const TABLE_WEAPON="weapon:table";
const eligible=a=>a?.kind==="attack" && a.id && a.monkWeapon!=="unarmed" &&
  !a.spell && !a.cantrip && !a.source && !a.breath && !a.save && !a.area;

export function sacredWeaponOptions(card) {
  return (card?.quickActions || []).filter(eligible);
}

export function consecrate(feature,card,choiceId) {
  const weapons=sacredWeaponOptions(card);
  if (choiceId===TABLE_WEAPON || (!choiceId && !weapons.length)) return feature;
  const weapon=weapons.find(a=>a.id===choiceId);
  if (!weapon) throw new Error("Scegli un’arma ancora presente in scheda o indica quella usata al tavolo.");
  return {...feature,effectPlan:{...feature.effectPlan,detail:weapon.label+" · "+feature.effectPlan.detail}};
}

export function sacredWeaponBenefit(item,attack,round) {
  if (!eligible(attack)) return null;
  const meta=item?.metadata?.[ID+"/meta"];
  const active=activeClassFeatureInstances(meta?.classFeatureState,round)
    .find(i=>i.featureId===SACRED_WEAPON && i.choiceId===attack.id);
  if (!active || active.choiceId===TABLE_WEAPON || !sacredWeaponOptions(meta.initiativeCard).some(a=>a.id===attack.id)) return null;
  const cha=meta.initiativeCard?.abilityModifiers?.cha;
  return {bonus:Number.isFinite(cha)?Math.max(1,Math.trunc(cha)):null};
}
