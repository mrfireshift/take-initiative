import { BASTION } from "./sorcererOptions.js";

// The ward belongs to its recipient. It uses the damage preview, never a reaction.
export const bastionReduction={id:"bastion-law",label:"Bastione della Legge",lot:"R3b",effect:{kind:"reduce"}};

export function bastionWard(meta) {
  const conditions=meta?.conditions?.instances || meta?.conditions;
  if (!Array.isArray(conditions)) return null;
  const ward=conditions.find(c=>c?.active!==false && c?.effectId===BASTION && c.id && c.mechanics?.bastionDice>0);
  const available=ward?.mechanics?.bastionDice;
  return Number.isInteger(available) && available<=5 ? {wardId:ward.id,available,wardSource:ward.sourceId,wardParent:ward.parentEffectId} : null;
}

export function validBastionRoll(row) {
  const total=Number(row.amount),dice=row.dice;
  return Number.isInteger(dice) && dice>=1 && dice<=row.available && Number.isInteger(total) && total>=dice && total<=8*dice;
}

export function bastionSpend(meta,id,row,rows,records) {
  const ward=bastionWard(meta);
  if (!ward || !id || row.targetId!==id || row.reactorId!==id || row.featureId!==BASTION ||
      (records && !records.some(r=>r.reactionId===bastionReduction.id && r.id===id && r.reactorId===id && r.amount>0)) ||
      (row.wardSource && row.wardSource!==ward.wardSource) || (row.wardParent && row.wardParent!==ward.wardParent) ||
      row.wardId!==ward.wardId || row.available!==ward.available || !validBastionRoll(row) ||
      rows.filter(r=>r.reactionId===bastionReduction.id && r.targetId===id).length>1)
    return {ok:false,operations:[],message:"Ricontrolla il Bastione, i dadi disponibili e il totale tirato."};
  return {ok:true,operations:[{type:"condition:spend-bastion",targetIds:[id],...ward,dice:row.dice}],message:""};
}

export function spendBastionDice(state,operation) {
  const {wardId,available,dice}=operation;
  const ward=state?.conditions.find(c=>c.id===wardId && c.active!==false && c.effectId===BASTION);
  if (!ward || !Number.isInteger(available) || available!==ward.mechanics?.bastionDice ||
      !Number.isInteger(dice) || dice<1 || dice>available)
    return {operationConflict:{reason:"bastion-stale",itemId:operation.targetIds[0],instanceId:wardId}};
  if (dice===available) state.conditions=state.conditions.filter(c=>c!==ward);
  else state.conditions=state.conditions.map(c=>c!==ward ? c : {...c,effectDetail:(available-dice)+"d8",
    mechanics:{...c.mechanics,bastionDice:available-dice}});
}
