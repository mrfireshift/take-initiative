import { proficiencyBonusForLevel, totalCharacterLevel } from "./abilityModifiersCore.js";

export const TRINKETS="ladro-fantasma-pegni-dei-defunti";
export const COMPANION="ladro-fantasma-compagno-della-morte";

export function trinketLimit(card) {
  return proficiencyBonusForLevel(totalCharacterLevel(card.characterBuild));
}

export function soulTrinkets(meta) {
  return Array.isArray(meta?.phantomTrinkets)
    ? meta.phantomTrinkets.filter(t=>t?.id && typeof t.spirit==="string") : [];
}

export function carryingTrinket(meta) {
  const card=meta?.initiativeCard;
  if (!card?.characterBuild?.some?.(c=>c.classId==="ladro" && c.subclassId==="ladro-fantasma" && c.level>=9)) return false;
  if (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes(TRINKETS)) return false;
  return soulTrinkets(meta).some(t=>t.carried===true);
}

export function updateTrinkets(meta,card,{action,id,spirit}) {
  const tokens=soulTrinkets(meta);
  if (action==="capture") {
    if (tokens.length>=trinketLimit(card)) throw new Error("Hai raggiunto il limite di pegni.");
    if (!spirit?.trim()) throw new Error("Seleziona il defunto o indica il nome dello spirito.");
    return [...tokens,{id,spirit:spirit.trim().slice(0,80),carried:true}];
  }
  const current=tokens.find(t=>t.id===id);
  if (!current) throw new Error("Pegno non più disponibile.");
  if (action==="ask") return tokens.filter(t=>t.id!==id);
  if (action!=="carry" && action!=="leave") throw new Error("Scegli come usare il pegno.");
  return tokens.map(t=>t.id===id?{...t,carried:action==="carry"}:t);
}

export const WAILS="ladro-fantasma-lamenti-dalla-tomba";

export function wailsOption(option,request) {
  if (option?.id!==WAILS || !request.alsoFirst || !option.companion) return option;
  return {...option,damage:true,secondary:{...option.secondary,targetDamage:true}};
}

export function wailsError(option,request) {
  if (option?.id!==WAILS) return "";
  if (request.alsoFirst && !option.companion) return "Serve Compagno della Morte.";
  if (request.trinketId && !option.trinkets.some(t=>t.id===request.trinketId)) return "Il pegno scelto non è con te.";
  if (!request.trinketId && option.resources.some(r=>!r.unlimited && r.current!==null && r.current<r.amount))
    return "Nessun uso rimasto. Scegli un pegno da distruggere.";
  const count=Number(/^(\d+)d6$/.exec(option.dice)?.[1]),amount=Number(request.amount);
  return count && (!Number.isInteger(amount) || amount<count || amount>count*6)
    ? "Lamenti dalla Tomba · indica il tiro di "+option.dice+"." : "";
}

export function wailsInRange(first,second,distance) {
  if (!first || !second || !distance) return false;
  const meters=distance(first,second);
  return Number.isFinite(meters) && meters<=9;
}

export const GHOST_WALK="ladro-fantasma-cammino-fantasma";
export const ghostPool={id:GHOST_WALK+"-usi",name:"Cammino Fantasma",classId:"ladro",
  capacity:{type:"fixed",value:1},refresh:[{event:"riposo_lungo",amount:"massimo"}]};
export const GHOST_NOTE="Cammino Fantasma · svantaggio agli attacchi contro il Ladro.";

export function ghostWalking(meta) {
  const pills=meta?.conditions?.instances ?? meta?.conditions;
  return Array.isArray(pills) && pills.some(pill=>pill?.effectId===GHOST_WALK && pill.active!==false);
}

export function ghostPayment(meta,state,id) {
  if (!id) return null;
  if (state?.resources?.[ghostPool.id]?.current!==0) throw new Error("Hai ancora l’uso di Cammino Fantasma.");
  const tokens=soulTrinkets(meta);
  if (!tokens.some(t=>t.id===id)) throw new Error("Il pegno non è più disponibile.");
  return tokens.filter(t=>t.id!==id);
}
