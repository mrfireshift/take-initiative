import { ID } from "./constants.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { abilityModifier, proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const BEAST="barbaro-cammino-della-bestia";
export const FORM=BEAST+"-forma-della-bestia";
export const SOUL=BEAST+"-anima-bestiale";
export const BITE=FORM+"-morso", CLAWS=FORM+"-artigli", TAIL=FORM+"-coda";
export const naturalAttack=id=>id===BITE || id===CLAWS || id===TAIL;

export function beastChoice(meta,round) {
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="barbaro" && c.subclassId===BEAST && c.level>=3)
      || (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(FORM))) return "";
  const active=activeClassFeatureInstances(meta.classFeatureState,round);
  const rage=active.find(i=>i.featureId==="barbaro-ira");
  return rage && active.find(i=>i.featureId===FORM && i.parentInstanceId===rage.instanceId)?.choiceId || "";
}

const weapons={
  morso:["Morso","1d8","piercing","Sotto metà PF recuperi la competenza in PF quando infliggi danni, una volta nel tuo turno."],
  artigli:["Artigli","1d6","slashing","Serve una mano libera. Registra il primo artiglio come Attacco per sbloccare quello aggiuntivo."],
  coda:["Coda","1d8","piercing","Portata 3 m. Reazione contro un colpo da un attaccante visibile entro 3 m."],
};

export function beastAttack(item,round) {
  const meta=item?.metadata?.[ID+"/meta"];
  const choice=beastChoice(meta,round);
  if (!Object.hasOwn(weapons,choice)) return null;
  const card=meta.initiativeCard;
  const [label,die,type,note]=weapons[choice];
  const str=abilityModifier(card.abilityModifiers,"str");
  const magical=card.characterBuild.some(c=>c.classId==="barbaro" && c.level>=6)
    && (!card.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(SOUL));
  return {id:FORM+"-"+choice,kind:"attack",targetMode:"selection",label,range:"melee",weaponAbility:"str",
    reachFeet:choice==="coda"?10:5,magical,note:note+(str===null?" Aggiungi Forza al tavolo.":""),
    ...(str===null?{}:{attackBonus:str+proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild))}),
    components:[{id:"c1",type,formula:die+(str?(str>0?"+":"")+str:"")}]};
}

export function biteHealing(attack,item,turn,damage) {
  if (attack?.id!==BITE || !turn?.turnKey || turn.actorId!==item?.id || !(damage>0)) return 0;
  const meta=item.metadata[ID+"/meta"];
  if (!Number.isFinite(meta.hp) || !Number.isFinite(meta.hpMax) || 2*meta.hp>=meta.hpMax
      || meta.pcAttackState?.riderUses?.some(r=>r.turnKey===turn.turnKey && r.riderId===BITE)) return 0;
  return proficiencyBonusForLevel(totalCharacterLevel(meta.initiativeCard?.characterBuild));
}

export const ADAPTATIONS={
  swim:["Nuoto","Nuota alla velocità di cammino e respira sott’acqua."],
  climb:["Scalata","Scala alla velocità di cammino, anche su soffitti o superfici difficili senza prova."],
  jump:["Salto","Una volta per turno estendi il salto di 30 cm per punto della prova di Atletica."],
};
export const jumpId=SOUL+"-salto";
export const soulName=mode=>"Anima Bestiale · "+ADAPTATIONS[mode][0];
export function soulRest(item) {
  const conditions=item?.metadata?.[ID+"/meta"]?.conditions;
  const instances=conditions?.instances ?? conditions;
  const removals=(Array.isArray(instances)?instances:[]).filter(c=>c?.effectId===SOUL || c?.effectId===jumpId)
    .map(c=>({itemId:item.id,instanceId:c.id}));
  return removals.length?[{type:"condition:remove-instances",removals}]:[];
}

export { HUNT, huntRollError } from "./beastOptions.js";
