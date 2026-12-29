import { ID } from "./constants.js";
import { abilityModifier, spellcastingModifierFromProfile } from "./abilityModifiersCore.js";

export const ELEMENT = "phb2014-arma-elementale";
export const HOLY = "xanathar-arma-sacra";
export const BLADE = "xanathar-lama-dombra";
export const BLIND = "phb2014-punizione-accecante";
export const HAIL = "phb2014-raffica-di-spine";
export const WOOD = "shillelagh";
export const MOIL = "xanathar-ombra-di-moil";
const types = Object.freeze({ fuoco:"fire", fire:"fire", acido:"acid", acid:"acid", freddo:"cold", cold:"cold",
  fulmine:"volt", lightning:"volt", volt:"volt", tuono:"sound", thunder:"sound", sound:"sound" });
const list = x => Array.isArray(x) ? x : Array.isArray(x?.instances) ? x.instances : [];
const meta = item => item?.metadata?.[ID+"/meta"] || {};
export function armElement(value) {
  const name = String(value || "").trim().toLowerCase().replace(/^elemental-weapon-/,"");
  return Object.hasOwn(types,name) ? types[name] : "";
}
export function armChoice(record, conditions) {
  const ctx=record?.castContext;
  return armElement(ctx?.choiceValue) || armElement(ctx?.choice) || armElement(record?.choice) ||
    armElement(list(conditions).find(c=>record?.instanceId && c.parentEffectId===record.instanceId &&
      c.active!==false && armElement(c.effectId))?.effectId);
}

// The spell grants a temporary weapon, not an automatic bonus on any other weapon.
export function armActions(item, record, id) {
  if (!id || !item?.id || !record?.instanceId || record.active===false ||
      record.casterId && record.casterId!==item.id || ![WOOD,BLADE].includes(record.spellId)) return [];
  const card=meta(item).initiativeCard;
  const wood=record.spellId===WOOD;
  const mods=["str","dex"].map(k=>abilityModifier(card?.abilityModifiers,k)).filter(Number.isFinite);
  const bonus=wood ? spellcastingModifierFromProfile(card) : mods.length ? Math.max(...mods) : null;
  const slot=Number(record.castContext?.slotLevel ?? record.slotLevel) || 2;
  const dice=wood ? "1d8" : Math.max(2,Math.min(5,Math.floor((slot+3)/2)))+"d8";
  const formula=dice+(bonus ? (bonus>0?"+":"")+bonus : "");
  const action={id,label:wood?"Randello incantato":"Lama d’Ombra",kind:"attack",targetMode:"selection",range:"melee",
    magical:true,components:[{type:wood?"bludgeoning":"psychic",formula}]};
  return wood ? [action] : [action,{...action,id:id+":throw",range:"ranged",label:"Lama d’Ombra · lancio (6/18 m)"}];
}

export function armStrikes(item, targetId, actionId, outcome, riders, attackId) {
  if (!item?.id || !targetId || !attackId || !["hit","critical","miss"].includes(outcome)) return [];
  const hit=outcome!=="miss",result=[];
  const spells=list(meta(item)[ID+"/spells"]).filter(s=>s.instanceId && s.active!==false);
  for (const record of spells) {
    const {spellId,instanceId}=record;
    const grant="spell-grant:"+instanceId;
    const thrown=actionId===grant+":throw";
    const riderKey=spellId===ELEMENT ? "incantesimo-arma-elementale" : "incantesimo-arma-sacra";
    const rider=list(riders).find(r=>(r.featureId||r.id)===riderKey);
    if (spellId===WOOD || spellId===BLADE) {
      if ((actionId!==grant && !(spellId===BLADE && thrown)) || (!hit && spellId===WOOD)) continue;
    } else if (![ELEMENT,HOLY].includes(spellId) || !hit || !rider) continue;
    const color=spellId===ELEMENT ? (armChoice(record,meta(item).conditions) || armElement(rider.damageType) || armElement(rider.type)) : "";
    if (spellId===ELEMENT && !color || result.some(e=>e.spellId===spellId)) continue;
    result.push({ spellId, casterId:item.id, targetIds:[targetId], eventId:attackId+":"+spellId,
      lifecycleId:instanceId, persistent:false, placementChoice:color,
      facts:{cue:thrown?"throw":"hit",outcomes:{[targetId]:outcome}} });
  }
  return result;
}

export function holyVeils(conditions, id) {
  return list(conditions).filter(c=>c.id && c.effectId==="holy-weapon-blinded" && c.active!==false)
    .map(c=>({spellId:HOLY,lifecycleId:"holy-veil:"+c.id,casterId:c.sourceId || id,targetIds:[id],facts:{cue:"veil"}}));
}

// Resolve hits from the coordinator. The source popover can close with the preparation.
export function canRetaliate(defender,conditionId,distance) {
  return !!conditionId && Number.isFinite(distance) && distance>=0 && distance<=3 &&
    list(meta(defender).conditions).some(p=>p.active!==false && p.id===conditionId && p.effectId==="shadow-of-moil");
}

export function revArmsCommitted(history, changes = []) {
  const c=history?.causality, events=[];
  const ret=history?.retaliation?.moil;
  if (ret?.commandId && ret.attackerId && ret.defenderId && history.retaliation.damage>0)
    events.push({spellId:MOIL,casterId:ret.defenderId,targetIds:[ret.attackerId],
      eventId:ret.commandId+":lash",persistent:false,facts:{cue:"hit"}});
  if (c?.phase==="resolve" && c.cause?.spellId===BLIND && ["hit","critical"].includes(c.action?.attackOutcome)) {
    const casterId=c.actor?.id,lifecycleId=c.cause.instanceId;
    const victim=c.targets?.find(t=>t.id && t.id!==casterId);
    if (casterId && lifecycleId && victim) {
      const after=changes.find(ch=>ch.id===victim.id)?.after;
      const blind=list(after?.spells).some(s=>s.active!==false && s.spellId===BLIND && s.instanceId===lifecycleId);
      events.push({ spellId:BLIND,casterId,lifecycleId,targetIds:[victim.id],eventId:lifecycleId+":strike",
        persistent:blind,facts:{cue:"hit",blind,outcomes:{[victim.id]:victim.outcome}} });
    }
  }
  const {spellId,actionId,instanceId,casterId,targetIds=[]}=history || {};
  if (!instanceId || !casterId) return events;
  const holy=spellId===HOLY && actionId==="holy-weapon-dismiss";
  if (!holy && !(spellId===HAIL && actionId==="hail-of-thorns-area")) return events;
  const outcomes=history.outcomes?.byTarget || history.outcomes || {};
  const root=history.armOrigin;
  events.push({spellId,casterId,targetIds,eventId:instanceId+":burst",persistent:false,facts:{cue:"burst",root,outcomes}});
  if (holy) for (const change of changes) {
    if (!targetIds.includes(change.id)) continue;
    const before=holyVeils(change.before?.conditions,change.id);
    for (const veil of holyVeils(change.after?.conditions,change.id)) {
      if (before.some(v=>v.lifecycleId===veil.lifecycleId)) continue;
      events.push({...veil,eventId:veil.lifecycleId,facts:{cue:"veil",opening:true}});
    }
  }
  return events;
}
