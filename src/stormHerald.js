import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";
import { absorbWard } from "./wizardWardDamage.js";
import { componentDamageAfterDefense, damageDefenseFor, damageDefensesForItem, evasionForItem, evasionFactor } from "./damageDefensesCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { calculateQuickHPChange } from "./quickHpCore.js";
import { ID } from "./constants.js";

export const HERALD="barbaro-cammino-dell-araldo-della-tempesta";
export const STORM_AURA=HERALD+"-aura-tempestosa";
export const PULSE=STORM_AURA+"-pulse";
const key=ID+"/meta";

export function stormStats(card,choice) {
  const level=card?.characterBuild?.find(c=>c.classId==="barbaro")?.level;
  if (!(level>=3) || !["deserto","mare","tundra"].includes(choice)) throw new Error("Verifica l’ambiente dell’Aura Tempestosa.");
  const con=abilityModifier(card.abilityModifiers,"con");
  return {choice,level,amount:2+Math.floor(level/5),dice:Math.max(1,Math.floor(level/5)),
    dc:con===null ? null : 8+proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))+con};
}

export function stormPulseChanges({choice,amount,dice},targets,{roll,save}) {
  const sea=choice==="mare",temp=choice==="tundra";
  if (sea) {
    if (targets.length!==1) throw new Error("Scegli una creatura visibile nel Mare.");
    if (!Number.isInteger(roll) || roll<dice || roll>6*dice) throw new Error("Inserisci il totale di "+dice+"d6.");
    if (!["failed","passed"].includes(save)) throw new Error("Indica l’esito del TS Destrezza.");
  }
  return targets.map(item=>{
    const meta=item.metadata?.[key];
    if (!Number.isFinite(meta?.hp) || !(meta.hpMax>0)) throw new Error("Verifica i PF di "+(item.name || item.id)+".");
    const mode=temp?"temp":"damage";
    const type=sea?"lightning":"fire";
    const factor=sea && save==="passed"?"half":"full";
    const afterSave=sea && evasionForItem(item,key)?evasionFactor(factor):factor;
    const incoming=temp || afterSave==="zero" ? 0 : componentDamageAfterDefense(sea?roll:amount,afterSave,null);
    const ward=absorbWard(item,incoming);
    const value=temp?amount:componentDamageAfterDefense(ward?.remaining ?? incoming,
      "full",damageDefenseFor(damageDefensesForItem(item,key),type));
    const change=calculateQuickHPChange({value,mode,hp:meta.hp,hpMax:meta.hpMax,tempHp:meta.tempHp,
      deathSaveDamage:!temp && takesDeathSaveDamage(meta)});
    return {item,mode,change,...(ward?{ward}:{})};
  });
}

export const STORM_SOUL=HERALD+"-anima-tempestosa";

export function stormEnvironment(enabled) {
  const choices=["deserto","mare","tundra"].filter(choice=>enabled.some(f=>f.id===STORM_AURA+"-"+choice));
  return choices.length===1 ? choices[0] : "";
}

export const stormSoulNotes={
  deserto:"Resistenza al fuoco e protezione dal caldo estremo. Tocca un oggetto infiammabile che altri non indossano né trasportano.",
  mare:"Resistenza al fulmine, respirazione sott’acqua e velocità di nuotare 9 m.",
  tundra:"Resistenza al freddo e protezione dal freddo estremo. Tocca un cubo d’acqua di 1,5 m senza creature. Il ghiaccio dura 10 round.",
};

export const STORM_FURY=HERALD+"-tempesta-furibonda";

export function stormFuryRule(card,choice) {
  const {level,dc}=stormStats(card,choice);
  const check="TS "+(choice==="deserto"?"Des":"For")+" CD "+(dc??"da verificare");
  if (choice==="deserto") return {check,trigger:"Quando ti colpiscono",effect:Math.floor(level/2)+" fuoco"};
  if (choice==="mare") return {check,trigger:"Quando colpisci",effect:"Prono"};
  return {check,trigger:"Quando attivi l’aura",effect:"Velocità 0 fino al tuo prossimo turno"};
}
