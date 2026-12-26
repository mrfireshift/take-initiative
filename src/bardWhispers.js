import { classSpellDC } from "./abilityModifiersCore.js";
import { ID } from "./constants.js";
import { initiativeTurnCreatureId } from "./reactionTrackerCore.js";

export const WHISPERS_COLLEGE="bardo-collegio-dei-sussurri";
export const WHISPER_BLADES=WHISPERS_COLLEGE+"-lame-psichiche";

export const WHISPER_MANTLE=WHISPERS_COLLEGE+"-manto-di-sussurri";
export const shadowPool={id:WHISPER_MANTLE+"-usi",name:"Cattura dell’ombra",capacity:{type:"fixed",value:1,class_id:"bardo"},
  maximumByClassLevel:{"6":1},refresh:[{event:"riposo_breve",amount:"massimo"},{event:"riposo_lungo",amount:"massimo"}]};
export const shadowCount=item=>{
  const n=item?.metadata?.[ID+"/meta"]?.whisperShadows;
  return Number.isSafeInteger(n) && n>0 ? n : 0;
};
export const TERROR=WHISPERS_COLLEGE+"-parole-di-terrore";
export const SHADOW_LORE=WHISPERS_COLLEGE+"-conoscenze-dell-ombra";

export function whisperNote(id,card) {
  const dc=classSpellDC(card,"cha");
  return (id===TERROR ? "Dopo un minuto di conversazione a tu per tu con un umanoide." :
    "Una creatura entro 9 m. Successo automatico se non ti sente o non avete una lingua in comune.")+
    " TS Saggezza"+(dc?" CD "+dc:"")+".";
}

export function whisperEnds(target,attacker,{attackRoll=false,damaged=false,allied=()=>false}={}) {
  const value=target?.metadata?.[ID+"/meta"]?.conditions;
  const list=Array.isArray(value)?value:value?.instances || [];
  return list.filter(c=>c.id && c.active!==false &&
    ((c.effectId===TERROR && attackRoll) || (c.effectId===SHADOW_LORE && (attackRoll || damaged) &&
      (c.sourceId===attacker?.id || allied(c.sourceId))))).map(c=>({
    itemId:target.id,instanceId:c.id,featureId:c.effectId,reason:"Il bersaglio è stato attaccato o danneggiato.",
  }));
}

export function whisperFeature(feature) {
  if (feature.id===WHISPER_MANTLE) {
    const detail="Per 1 ora assumi le sembianze dell’umanoide e accedi ai suoi ricordi comuni. Inganno +5 contro Intuizione. Puoi terminare con un’azione bonus.";
    return {...feature,trackedResourcePoolIds:[shadowPool.id],effectPlan:{...feature.effectPlan,detail},
      description:"Cattura con la reazione l’ombra di un umanoide che muore entro 9 m. La conservi fino all’uso o al riposo lungo. "+detail};
  }
  if (feature.id===TERROR) return {...feature,activation:{primary:"1 minuto"},
    description:"Per 1 ora teme te o una creatura che scegli. La paura finisce se viene attaccato o danneggiato o se vede accadere lo stesso a un alleato.",
    effectPlan:{...feature.effectPlan,mechanics:{...feature.effectPlan.mechanics,endsOnDamage:true}}};
  if (feature.id===SHADOW_LORE) return {...feature,
    description:"Per 8 ore ti crede al corrente di un suo segreto. È affascinato e ti obbedisce senza rischiare la vita. L’effetto termina se tu o un tuo alleato lo attaccate o gli infliggete danni.",
    effectPlan:{...feature.effectPlan,detail:"Affascinato per 8 ore. L’effetto termina se il bardo o un suo alleato lo attacca o gli infligge danni.",
      mechanics:{...feature.effectPlan.mechanics,endsOnDamage:false}},
    duration:{...feature.duration,endConditions:["attaccato o danneggiato dal Bardo o dai suoi alleati"]}};
  if (feature.id===WHISPER_BLADES) return {...feature,description:"Una volta per round nel tuo turno, quando colpisci con un’arma, spendi un’Ispirazione per danni psichici extra. In Attacchi usa il dado sul colpo o registra solo la spesa se hai risolto i danni al tavolo."};
  return feature;
}

export function whisperBladeBlock(item,state,attack=null) {
  if (state?.order?.length) {
    if (initiativeTurnCreatureId(state)!==item.id) return "Lame Psichiche solo nel tuo turno.";
    const last=item.metadata?.[ID+"/meta"]?.pcAttackState?.whisperBladesRound;
    if (last===Math.max(1,Math.floor(Number(state.round)||1))) return "Lame Psichiche già usate in questo round.";
  }
  if (attack && (attack.monkWeapon==="unarmed" || attack.spellAttack || attack.breath || attack.source))
    return "Lame Psichiche richiede un colpo con arma.";
  return "";
}
