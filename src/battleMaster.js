import { ID } from "./constants.js";
import { abilityModifier, totalCharacterLevel } from "./abilityModifiersCore.js";
import { getClassFeatureResourcePool, getEnabledClassFeatures, classFeatureResourceStatus } from "./classFeatureCatalog.js";
import { resolveClassFeatureResourceDie } from "./classFeatureCore.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { planReactionSpend, reactionConditionOptions } from "./reactionTrackerCore.js";

const MASTER="guerriero-maestro-di-battaglia-";
export const MANEUVER=MASTER+"manovre";
export const RALLY=MANEUVER+"-incoraggiamento";
export const EVADE=MANEUVER+"-scarto-elusivo";
export const COMMAND=MANEUVER+"-colpo-del-comandante";
export const SUPERIORITY="guerriero-dadi-superiorita";
export const RELENTLESS=MASTER+"implacabile";
export const KNOW=MASTER+"conosci-il-tuo-nemico";
const metaOf=item=>item?.metadata?.[ID+"/meta"] || {};

export function relentlessOperation(item) {
  const {initiativeCard:card,classFeatureState}=metaOf(item);
  if (!card || !getEnabledClassFeatures(card).some(f=>f.id===RELENTLESS)) return null;
  const feature={resourceCosts:[{poolId:SUPERIORITY,amount:1}]};
  if (classFeatureResourceStatus(feature,card,classFeatureState).entries[0]?.current!==0) return null;
  return {type:"class-feature:adjust-resource",sourceId:item.id,operationId:RELENTLESS+"-"+item.id,
    pool:getClassFeatureResourcePool(SUPERIORITY),characterBuild:card.characterBuild,adjustment:{delta:1},requireEmpty:true};
}

export const comparisons={hp:"PF",ac:"CA",str:"For",dex:"Des",con:"Cos",level:"Livelli di classe",fighter:"Livelli da Guerriero"};
function valueOf(meta,key) {
  const card=meta.initiativeCard || {};
  if (key==="hp") return meta.hp;
  if (key==="ac") return card.armorClass;
  if (["level","fighter"].includes(key)) {
    if (!card.characterBuild?.length) return null;
    return key==="level" ? totalCharacterLevel(card.characterBuild) : card.characterBuild.find(c=>c.classId==="guerriero")?.level || 0;
  }
  return abilityModifier(card.abilityModifiers,key);
}

export function compareEnemy(source,target,keys) {
  if (keys.length!==2 || keys[0]===keys[1] || !keys.every(key=>Object.hasOwn(comparisons,key)))
    throw new Error("Scegli due aspetti diversi.");
  return keys.map(key=>{
    const a=valueOf(source,key), b=valueOf(target,key);
    const plural=["level","fighter","hp"].includes(key);
    // Equal modifiers are not proof of equal scores.
    const result=!Number.isFinite(a) || !Number.isFinite(b) || (a===b && ["str","dex","con"].includes(key))
      ? "da verificare" : a===b ? "pari" : (b>a?"superior":"inferior")+(plural?"i":"e");
    return comparisons[key]+" "+result;
  });
}

export function maneuverForm(feature,build) {
  const id=feature.sourceFeatureId || feature.id;
  if (![COMMAND,EVADE,RALLY].includes(id)) return null;
  const pool=feature.resourceCosts[0].poolId;
  const die=pool===SUPERIORITY ? resolveClassFeatureResourceDie(getClassFeatureResourcePool(pool),build) : "d6";
  const sides=Number(die?.slice(1)) || 8;
  const note=id===COMMAND ? "Seleziona un alleato che ti vede o sente e accetta di attaccare subito con la reazione. Rinunci a un attacco e usi l’azione bonus."
    : id===EVADE ? "Aggiungi alla CA finché ti muovi. Togli l’effetto quando ti fermi."
    : "Seleziona un alleato che ti vede o sente. Si somma Carisma ai PF temporanei.";
  return {id,sides,note,selectionTargets:id!==EVADE,fields:id===COMMAND?[]:
    [{id:"value",type:"number",label:"Dado di superiorità · 1d"+sides,min:1,max:sides,value:""}]};
}

export function maneuverTargeting(feature) {
  if (![RALLY,COMMAND].includes(feature.sourceFeatureId || feature.id)) return feature;
  return {...feature,targetMode:"single-target",targeting:{mode:"single-target",maxTargets:1,excludeSource:true}};
}

const commandMark="command-strike-";
export function maneuverPlan(feature,card,value,source,target,turn) {
  const form=maneuverForm(feature,card.characterBuild);
  if (!form) return {};
  const {sides,id}=form;
  const roll=Number(value);
  if (id!==COMMAND && (!Number.isInteger(roll) || roll<1 || roll>sides)) throw new Error("Indica il risultato di 1d"+sides+".");
  if (id===RALLY) {
    const cha=abilityModifier(card.abilityModifiers,"cha");
    if (cha===null) throw new Error("Inserisci il modificatore di Carisma.");
    return {temp:[{targetId:target.id,amount:Math.max(0,roll+cha)}]};
  }
  const options={type:"automatic",manualRemoval:true,sourceId:source.id,
    appliedAt:reactionConditionOptions(turn).appliedAt,expiry:{mode:"turn-end",actor:"source",remaining:1}};
  if (id===EVADE) return {operations:[{type:"condition:add",targetIds:[source.id],conditionName:"Scarto Elusivo",
    options:{...options,effectId:EVADE,summaryParts:[{id:"armor-class",label:"CA +"+roll}],effectDetail:"Termina quando ti fermi."}}]};
  if (!turn?.order?.length) throw new Error("Colpo del Comandante richiede un turno attivo.");
  const reaction=planReactionSpend({casterId:target.id,casterName:target.name,conditions:metaOf(target).conditions,initiativeState:turn});
  if (reaction.alreadyUsed) throw new Error(reaction.message);
  return {operations:[...reaction.operations,{type:"condition:add",targetIds:[target.id],conditionName:"Colpo del Comandante",
    options:{...options,effectId:commandMark+sides,effectDetail:"Attacca subito con arma. Aggiungi 1d"+sides+" ai danni."}}]};
}

export function commandStrike(item,turn) {
  const key=currentInitiativeTurnKey(turn);
  const conditions=metaOf(item).conditions;
  const active=Array.isArray(conditions)?conditions:conditions?.instances;
  const pill=key && Array.isArray(active) && active.find(c=>c.active!==false && c.appliedAt?.turnKey===key && c.effectId?.startsWith(commandMark));
  if (!pill) return null;
  return {sides:Number(pill.effectId.slice(commandMark.length)),instanceId:pill.id};
}

export function adjustedRoll(total,formula,roll) {
  if (!/^-?\d{1,3}$/.test(String(total))) return null;
  const die=/^\+1d(6|8|10|12)$/.exec(formula);
  if (!die && !/^[+-]\d+$/.test(formula)) return null;
  const bonus=die?Number(roll):Number(formula);
  if (die && (!Number.isInteger(bonus) || bonus<1 || bonus>Number(die[1]))) return null;
  return Number(total)+bonus;
}

export const pushingAttack=id=>id===MANEUVER+"-attacco-con-spinta" || id==="talento-adepto-marziale-attacco-con-spinta";

export function maneuverBlocker(activation,item,turn,mode) {
  if (activation.group!=="manovra" || !turn) return "";
  const meta=metaOf(item);
  if (activation.requires?.reaction) {
    const plan=planReactionSpend({casterId:item.id,casterName:item.name,conditions:meta.conditions,initiativeState:turn});
    if (plan.alreadyUsed) return plan.message;
  }
  if (!activation.bonus) return "";
  const state=meta.pcAttackState?.monkTurn;
  if (state?.turnKey===currentInitiativeTurnKey(turn) && state?.bonus || mode && !["attack","surge"].includes(mode))
    return "Azione bonus già usata.";
  if (activation.bonus==="toss" && mode) return "Lancio Rapido richiede un attacco isolato come azione bonus.";
  return "";
}

export function commandDamage(item,turn,attack,outcome,roll) {
  const strike=commandStrike(item,turn);
  if (!strike) return roll!=null ? {reason:"Colpo del Comandante non più disponibile."} : {};
  if (attack.source || attack.save || attack.mode) return {reason:"Colpo del Comandante richiede un attacco con arma."};
  if (outcome==="miss") return {...strike,added:0};
  const count=outcome==="critical" ? 2 : 1;
  if (!Number.isInteger(roll) || roll<count || roll>strike.sides*count)
    return {reason:"Colpo del Comandante · indica "+count+"d"+strike.sides+"."};
  return {...strike,added:roll};
}
