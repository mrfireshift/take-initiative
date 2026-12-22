import { psiDie } from "./psiWarrior.js";

const subclass="ladro-lama-spirituale";
export const SOUL_POWER=subclass+"-potere-psionico";
export const SOUL_DICE=SOUL_POWER+"-usi";
export const SOUL_RECOVER=SOUL_POWER+"-recupero";
export const KNACK=SOUL_POWER+"-abilita-psicorinforzata";
export const soulRecoveryPool={
  id:SOUL_RECOVER,name:"Recupero psionico del Ladro",classId:"ladro",
  capacity:{type:"fixed",value:1,class_id:"ladro"},
  refresh:["riposo_breve","riposo_lungo"].map(event=>({event,amount:"massimo"})),
};

export function soulDie(card) {
  const level=card?.characterBuild?.find(c=>c.classId==="ladro" && c.subclassId===subclass)?.level;
  return level>=3?psiDie(level):0;
}

export function psiBoost(card,check) {
  if (check?.proficient===false) throw new Error("La prova richiede competenza.");
  const size=soulDie(card);
  const number=v=>v==null || String(v).trim()==="" ? NaN : Number(v);
  const total=number(check?.total),dc=number(check?.dc),roll=number(check?.roll);
  if (!Number.isInteger(total) || !Number.isInteger(dc) || total>=dc)
    throw new Error("Indica il totale della prova fallita e la difficoltà da raggiungere.");
  if (!Number.isInteger(roll) || roll<1 || roll>size)
    throw new Error("Inserisci il dado psionico del Ladro, da 1 a "+size+".");
  return {total:total+roll,success:total+roll>=dc};
}

export const PSYCHIC_WHISPERS=SOUL_POWER+"-sussurri-psichici";
export const VEIL=subclass+"-velo-psichico";

export function soulPowerUse(feature,card,state,value,maxTargets) {
  const repeat=state?.resources?.[feature.id+"-usi"]?.current===0;
  const cost=repeat?{resourceCosts:[{poolId:SOUL_DICE,amount:1}]}:{};
  if (feature.id===VEIL) return {...feature,...cost};
  const hours=Number(value);
  if (!Number.isInteger(hours) || hours<1 || hours>soulDie(card))
    throw new Error("Indica il dado di Energia Psionica per la durata dei Sussurri.");
  if (state?.resources?.[SOUL_DICE]?.current===0) throw new Error("Serve un dado psionico disponibile.");
  return {...feature,...cost,targeting:{...feature.targeting,maxTargets},
    duration:{rounds:600*hours},effectPlan:{...feature.effectPlan,
      detail:hours+" h · telepatia con la Lama Spirituale entro 1,5 km. Serve una lingua, anche diversa. Puoi terminare il collegamento in qualsiasi momento."}};
}

export function whisperPartners(instance,items,distance) {
  const source=items.find(i=>i.id===instance.sourceId);
  return instance.targetIds.map(id=>{
    const target=items.find(i=>i.id===id);
    const meters=source?.position && target?.position ? distance(source,target) : null;
    const label=Number.isFinite(meters)?meters<=1500?"in portata":"oltre 1,5 km":"distanza da verificare";
    return (target?.name || "Creatura")+" · "+label;
  });
}

export const BLADES=subclass+"-lame-psichiche";
export const bladeId=(range,bonus=false)=>BLADES+(bonus?"-bonus-":"-")+range;
export function isBlade(id) {
  return [bladeId("melee"),bladeId("ranged"),bladeId("melee",true),bladeId("ranged",true)].includes(id);
}
export const isSecondBlade=id=>isBlade(id) && id.includes("-bonus-");

export const GUIDED=subclass+"-lame-dell-anima-colpi-guidati";
export const REND=subclass+"-squarciare-la-mente";
export const rendCost=(id,state)=>id===REND && state?.resources?.[REND+"-usi"]?.current===0
  ? [{poolId:SOUL_DICE,amount:3}] : null;

export function soulAttackCost(state,aim,outcome,activations) {
  const guided=aim.bladeRoll && outcome==="hit";
  const repeat=activations.some(a=>a?.id===REND) && rendCost(REND,state);
  const cost=(guided?1:0)+(repeat?3:0);
  const remaining=state?.resources?.[SOUL_DICE]?.current;
  return remaining!=null && cost>remaining?"Dadi psionici insufficienti · servono "+cost+" dadi.":"";
}

export const PSI_TELEPORT=subclass+"-lame-dell-anima-teletrasporto-psichico";
export function psychicDestination(card,value) {
  const die=Number(value);
  if (!Number.isInteger(die) || die<1 || die>soulDie(card)) throw new Error("Indica il dado di Energia Psionica del Ladro.");
  return {rangeFeet:10*die};
}
