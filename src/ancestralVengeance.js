import { priorWardBalances } from "./reactionHpCore.js";
import { wardedBondParts, retaliationDamage, retaliationWardText } from "./wizardWardDamage.js";
import { bondDamage } from "./damageReactionCore.js";
import { abilityModifier } from "./abilityModifiersCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { EMISSARY } from "./paladinRedemption.js";
import { emissaryReturn } from "./emissaryDamage.js";
import { REBUKE } from "./paladinConquest.js";
import { randomDieValue } from "./diceCore.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { WILD_SURGE } from "./barbarianWild.js";
import { ID } from "./constants.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { calculateQuickHPChange } from "./quickHpCore.js";
import { takesDeathSaveDamage } from "./deathSaveCore.js";
import { bossMetadataSnapshot } from "./bossActionExecutionCore.js";
import { damageDefenseFor, damageDefensesForItem } from "./damageDefensesCore.js";

const key=ID+"/meta";
const feature="barbaro-cammino-del-guardiano-ancestrale-antenati-vendicativi";

// Every return on an attack sees the previous balance. Keep a single guarded
// adjustment, even when the last return is entirely absorbed.
function withAttackWard(plan,item,resolve) {
  const wards=priorWardBalances(plan.operations,new Map([[item.id,item]]));
  const prior=wards.get(item.id);
  const value=resolve(wards);
  const next=wards.get(item.id);
  if (next && next!==prior) {
    if (prior) {
      const index=plan.operations.indexOf(prior.operation);
      plan.operations[index]={...prior.operation,adjustment:{...prior.operation.adjustment,current:next.after}};
    } else plan.operations.push(next.operation);
    plan.options.targetIds=[...new Set([...plan.options.targetIds,item.id])];
  }
  return value;
}

function returnDamage(plan,attacker,known,amount,type) {
  const defense=damageDefenseFor(damageDefensesForItem(attacker,key),type);
  return withAttackWard(plan,attacker,wards=>retaliationDamage(known?wards:null,attacker,amount,defense));
}

// Use the reduction recorded by the damage resolver, never the uncapped dice entered in the form.
export function appendVengeance(plan,attacker,reactors,attack) {
  const payload=plan.options.history.payload;
  const meta=attacker.metadata?.[key];
  const known=Number.isFinite(meta?.hp) && meta.hpMax>0;
  let amount=0,sourceId;
  for (const row of payload.damageReactions || []) {
    if (row.reactionId!=="spirit-shield") continue;
    row.vengeance=false;
    const card=reactors.find(i=>i.id===row.reactorId)?.metadata?.[key]?.initiativeCard;
    if (!attack || !row.amount || !card || !getEnabledClassFeatures(card).some(f=>f.id===feature)) continue;
    const returned=returnDamage(plan,attacker,known,row.amount,"force");
    const {damage}=returned;
    row.vengeance={targetId:attacker.id,...returned,manual:!known};
    row.text+=" · Antenati Vendicativi · "+damage+(damage===1?" danno da forza a ":" danni da forza a ")+(attacker.name || attacker.id)+(known?retaliationWardText(returned):" (PF al tavolo)");
    sourceId=row.reactorId;
    amount+=damage;
  }
  if (plan.causality?.damageReactions) plan.causality.damageReactions=structuredClone(payload.damageReactions);
  if (payload.causality?.damageReactions) payload.causality.damageReactions=structuredClone(payload.damageReactions);
  if (!amount || !known) return;

  appendForceDamage(plan,attacker,amount,sourceId,"vengeance");
}

export function appendWildRetribution(plan,attacker,hits,round,rollDie=randomDieValue) {
  const meta=attacker.metadata?.[key];
  const known=Number.isFinite(meta?.hp) && meta.hpMax>0;
  const rows=[];
  for (const {item,outcome} of hits) {
    if (!item || item.id===attacker.id || !["hit","critical"].includes(outcome)) continue;
    const state=item.metadata?.[key]?.classFeatureState;
    if (!state?.instances?.length) continue;
    const active=activeClassFeatureInstances(state,round);
    if (!active.some(i=>i.featureId===WILD_SURGE && i.choiceId==="5"
      && active.some(p=>p.featureId==="barbaro-ira" && p.instanceId===i.parentInstanceId))) continue;
    const roll=rollDie(6);
    const returned=returnDamage(plan,attacker,known,roll,"force");
    const {damage}=returned;
    rows.push({id:attacker.id,sourceId:item.id,roll,...returned,manual:!known,
      text:"Ritorsione della Forza · "+(item.name || item.id)+" · 1d6 ("+roll+") · "+damage+(damage===1?" danno da forza a ":" danni da forza a ")+
        (attacker.name || attacker.id)+(known?retaliationWardText(returned):" (PF al tavolo)")});
  }
  if (!rows.length) return;
  plan.options.history.payload.wildRetribution=rows;
  const amount=rows.reduce((n,r)=>n+r.damage,0);
  if (known && amount) appendForceDamage(plan,attacker,amount,rows[0].sourceId,"wild-retribution");
}

// Both attack consoles use the same hit outcome, before damage can incapacitate the target.
export function appendHitRetaliations(plan,attacker,hits,round) {
  appendWildRetribution(plan,attacker,hits,round);
  const meta=attacker.metadata?.[key];
  const known=Number.isFinite(meta?.hp) && meta.hpMax>0;
  const rows=[];
  for (const {item,outcome} of hits) {
    if (!item || item.id===attacker.id || !["hit","critical"].includes(outcome)) continue;
    const target=item.metadata?.[key];
    const card=target?.initiativeCard;
    const received=(plan.changes?.find(row=>row.targetId===item.id)?.change ?? plan.change)?.requested;
    const returned=withAttackWard(plan,attacker,wards=>emissaryReturn(item,attacker,outcome,received,wards));
    if (returned) rows.push(returned);
    if (!card?.characterBuild?.some(c=>c?.subclassId==="paladino-giuramento-di-conquista" && c.level>=15)
      || !getEnabledClassFeatures(card).some(f=>f.id===REBUKE)
      || hasEffectiveCondition(target.conditions?.instances ?? target.conditions,"Incapacitato")) continue;
    const cha=abilityModifier(card.abilityModifiers,"cha");
    const rebuke=cha===null ? {damage:null} : returnDamage(plan,attacker,known,Math.max(1,cha),"psychic");
    const {damage}=rebuke;
    const value=damage===null ? "modificatore di Carisma, minimo 1" : damage;
    rows.push({id:attacker.id,sourceId:item.id,featureId:REBUKE,...rebuke,manual:!known || damage===null,
      text:"Intimorire Sprezzante · "+(item.name || item.id)+" · "+value+(damage===1?" danno psichico a ":" danni psichici a ")+
        (attacker.name || attacker.id)+(known && damage!==null?retaliationWardText(rebuke):" (PF al tavolo)")});
  }
  if (!rows.length) return;
  plan.options.history.payload.hitRetaliations=rows;
  const amount=rows.reduce((n,r)=>n+(r.damage ?? 0),0);
  if (known && amount) appendForceDamage(plan,attacker,amount,rows[0].sourceId,rows.every(r=>r.featureId===EMISSARY)?"emissary":"scornful-rebuke");
}

export function appendGuardianDamage(plan,paladin,bond=null) {
  const record=plan.options.history.payload.damageReactions.find(r=>r.reactionId===(bond?"protective-bond":"aura-of-guardian") && r.reactorId===paladin.id);
  if (!record?.amount) throw new Error("Nessun danno da trasferire al Guardiano.");
  const meta=paladin.metadata?.[key];
  if (!Number.isFinite(meta?.hp) || !(meta.hpMax>0)) throw new Error("Verifica i PF del Guardiano.");
  let amount=record.amount;
  if (bond) {
    amount=withAttackWard(plan,paladin,wards=>
      bondDamage(record,paladin,key,bond,false,wardedBondParts(record,paladin,wards)));
  }
  if (amount>0) appendForceDamage(plan,paladin,amount,plan.options.sourceId,"guardian:"+paladin.id,true);
}

// The amount already includes defenses for the damage type of the individual feature.
function appendForceDamage(plan,attacker,amount,sourceId,suffix,guardian=false) {
  const meta=attacker.metadata[key];
  // A draining attack may already have a healing intent. Keep both in order on one HP write.
  const op=plan.operations.find(x=>x.type==="hp:set");
  const prior=op?.updates.find(x=>x.itemId===attacker.id);
  const change=calculateQuickHPChange({value:amount,hp:prior?.hp??meta.hp,hpMax:prior?.hpMax??meta.hpMax,
    tempHp:prior?.tempHp??meta.tempHp,deathSaveDamage:takesDeathSaveDamage(meta)});
  if (!change.changed) return;
  const damageIntent={mode:"damage",amount,eventId:plan.options.commandId+":"+suffix};
  if (prior) {
    prior.hpIntents=[...(prior.hpIntents || [prior.hpIntent]),damageIntent];
    delete prior.hpIntent;
    prior.hp=change.afterHP;
    prior.tempHp=change.afterTempHp;
  } else {
    const update={itemId:attacker.id,hp:change.afterHP,hpMax:change.hpMax,tempHp:change.afterTempHp,hpIntent:damageIntent,
      expectedHP:bossMetadataSnapshot(meta,"hp"),expectedHPMax:bossMetadataSnapshot(meta,"hpMax")};
    if (op) op.updates.push(update);
    else plan.operations.unshift({type:"hp:set",updates:[update]});
  }
  plan.options.targetIds=[...new Set([...plan.options.targetIds,attacker.id])];
  if (guardian) (plan.guardianChanges ??= []).push({item:attacker,change,sourceId});
  else plan.vengeance={item:attacker,change,sourceId};
}

export function hitRetaliationVisuals(plan,attackId) {
  return (plan.options.history?.payload?.hitRetaliations || []).map(({featureId,sourceId,id})=>{
    const eventId=attackId+":"+featureId+":"+sourceId;
    return {featureId,casterId:sourceId,targetIds:[id],eventId,lifecycleId:eventId,persistent:false};
  });
}
