import { componentDamageAfterDefense } from "./damageDefensesCore.js";
import { halveByType } from "./damageReactionCore.js";
import { wardAdjustment, wardState } from "./wizardWard.js";
import { calculateQuickHPChange, QUICK_HP_FACTORS, QUICK_HP_MODES, scaledQuickHPAmount } from "./quickHpCore.js";

// Input is the damage after the save, before the protected creature's own defenses.
export function absorbWard(item,amount) {
  if (!(amount>0)) return null;
  const ward=wardState(item);
  if (!(ward?.current>0)) return null;
  const absorbed=Math.min(ward.current,amount);
  const after=ward.current-absorbed;
  return {before:ward.current,after,absorbed,remaining:amount-absorbed,
    operation:wardAdjustment(item,ward,after,"absorb")};
}

// One ledger per preview or command. Rider damage and a save on the same hit
// share a balance. Components use the order shown in the console.
export function wardedDamage(wards,item,components,inputs,factor,reacted,reserved=0) {
  if (!wards || !item || factor==="zero" || reacted?.records?.some(r=>r.reactionId==="protective-bond")) return reacted;
  const previous=wards.get(item.id);
  const ward=previous?.ward ?? wardState(item);
  const before=previous?.after ?? ward?.current;
  if (!(before>reserved)) return reacted;
  const parts=reacted?.active ? {...reacted.inputs} : factor==="half" ? halveByType(components,inputs) : {...inputs};
  let after=before;
  for (const {id} of components) {
    const value=Number(parts[id]);
    if (!Number.isFinite(value) || value<=0) continue;
    const take=Math.min(after-reserved,value);
    parts[id]=value-take;
    after-=take;
    if (after===reserved) break;
  }
  if (after===before) return reacted;
  const absorbed=ward.current-after;
  wards.set(item.id,{ward,after,absorbed,inputs:previous?.inputs ?? parts,
    operation:wardAdjustment(item,ward,after,"absorb")});
  return {active:true,inputs:parts,factor:"full",resistanceTypes:reacted?.resistanceTypes || [],records:reacted?.records || []};
}

// The resolution already knows the outcome (including Evasion or a missed bolt).
// Spend on the scaled roll, then apply the creature's defense only to the excess.
export function wardedSpellHit(wards,item,damage,defense) {
  if (!damage?.valid || !item || !(damage.factor>0)) return damage;
  const incoming=Math.floor(damage.roll*damage.factor);
  if (!(incoming>0)) return damage;
  const result=wardedDamage(wards,item,[{id:"spell"}],{spell:incoming},"full",null);
  if (!result) return damage;
  return {...damage,amount:componentDamageAfterDefense(result.inputs.spell,"full",defense)};
}

// A retaliation is separate from the hit that triggered it. The recipient may
// already have spent part of this ward on an earlier retaliation.
export function retaliationDamage(wards,item,amount,defense) {
  const part=wardedDamage(wards,item,[{id:"return"}],{return:amount},"full",null);
  const remaining=part?.inputs.return ?? amount;
  return {damage:componentDamageAfterDefense(remaining,"full",defense),
    ...(remaining<amount ? {wardAbsorbed:amount-remaining} : {})};
}

export const wardAbsorptionText=ward=>ward?.absorbed ? " · Interdizione −"+ward.absorbed : "";
export const retaliationWardText=row=>wardAbsorptionText({absorbed:row?.wardAbsorbed});

// The recipient of Protective Bond takes the original components. The caller
// applies its own defenses (including Expansive Bond) to the remainder.
export function wardedBondParts(record,protector,wards) {
  const parts=record?.parts;
  if (!parts) return parts;
  const components=Object.keys(parts).map(id=>({id}));
  const adjusted=wardedDamage(wards,protector,components,parts,"full",null);
  if (!adjusted) return parts;
  const absorbed=components.reduce((sum,{id})=>sum+parts[id]-adjusted.inputs[id],0);
  record.wardAbsorbed=absorbed;
  return adjusted.inputs;
}

export const wardOperations=wards=>Array.from(wards.values(),entry=>entry.operation);
export const wardRecords=wards=>Array.from(wards,([id,entry])=>({
  id,amount:entry.absorbed,reactionId:"arcane-ward",reactorId:id,
  text:"Interdizione Arcana · "+entry.ward.current+" → "+entry.after+" PF",
}));

// The Effects console's manual multiplier or save determines the incoming amount.
// Only excess counts as damage for concentration, Warding Bond and death saves.
export function quickWardChange(item,options) {
  const ward=options.mode===QUICK_HP_MODES.DAMAGE && absorbWard(item,scaledQuickHPAmount(options.value,options.factor));
  if (!ward) return calculateQuickHPChange(options);
  const change=calculateQuickHPChange({...options,value:ward.remaining,factor:QUICK_HP_FACTORS.FULL});
  return {...change,changed:true,ward};
}
