import { ID } from "./constants.js";
import { activeTransformation, creatureTypeOf } from "./transformationFormsCore.js";
import { paladinSpellDC } from "./paladinTurning.js";

const oath="paladino-giuramento-di-vendetta-";
export const ANGEL=oath+"angelo-vendicatore";
export const SOUL=oath+"anima-di-vendetta";
export const AVENGER=oath+"vendicatore-implacabile";
export const ENMITY=oath+"incanalare-divinita-giuramento-di-inimicizia";
export const ABJURE=oath+"incanalare-divinita-abiurare-nemico";

export function abjureNote(profile,target) {
  const meta=target?.metadata?.[ID+"/meta"];
  const type=activeTransformation(meta)?.form.type ||
    creatureTypeOf(meta?.creatureType || meta?.creatureTypeName || meta?.creatureTypeLabel || meta?.initiativeCard?.monster?.type).type;
  const dc=paladinSpellDC(profile);
  return "TS Saggezza"+(dc?" CD "+dc:"")+
    (!type?" · verifica il tipo, immondi e non morti hanno svantaggio":type==="fiend" || type==="undead"?" · svantaggio":"");
}

export function swornEnemy(paladin,target) {
  const conditions=target?.metadata?.[ID+"/meta"]?.conditions;
  const list=conditions?.instances ?? conditions;
  return !!paladin?.id && Array.isArray(list) && list.some(c=>c?.active!==false && c?.effectId===ENMITY && c.sourceId===paladin.id);
}

export function angelSave(trigger) {
  return {...trigger,resolution:"manual-save",ability:"wis",
    failureCondition:{condition:"Spaventato",options:{
      type:"automatic",effectId:ANGEL+":fear",displayLabel:"Spaventato · Angelo Vendicatore",
      effectDetail:"Vantaggio agli attacchi contro la creatura finché è spaventata. I danni terminano la paura.",
      expiry:{mode:"rounds",remaining:10},parentEffectId:"",manualRemoval:true,mechanics:{endsOnDamage:true},
    }}};
}
