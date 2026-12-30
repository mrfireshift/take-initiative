import {ID} from "./constants.js";
import {speciesTargetHitDice} from "./speciesHpTraitCore.js";

const meta=t=>t?.metadata?.[ID+"/meta"];
const effectId="homunculus-hit-dice";
const pills=t=>meta(t)?.conditions?.instances || meta(t)?.conditions || [];
const active=(t,id)=>pills(t).find(c=>c.effectId===effectId && c.sourceId===id && c.active!==false);
export const dead=t=>pills(t).some(c=>c.condition==="Morto" && c.active!==false);
export function creationCost(source,roll){
  const m=meta(source);
  if(!Number.isInteger(roll) || roll<2 || roll>8 || !Number.isFinite(m?.hp) || !(m.hpMax>0))
    throw Error("Indica il risultato dei 2d4 e controlla i PF del creatore.");
  const temp=Math.max(0,Number(m.tempHp)||0);
  return {type:"hp:set",updates:[{itemId:source.id,hp:Math.max(0,m.hp-Math.max(0,roll-temp)),hpMax:m.hpMax,
    ...(temp?{tempHp:Math.max(0,temp-roll)}:{}),expectedHP:{present:true,value:m.hp},
    expectedHPMax:{present:true,value:m.hpMax},hpIntent:{mode:"damage",amount:roll}}]};
}

export function homunculusGift(source,pet,count,total){
  const m=meta(source),h=meta(pet);
  const limit=Math.floor(speciesTargetHitDice(m)/2);
  if(!h?.spellPack || h.spellPack.bond!=="homunculus" || m?.summonBonds?.homunculus?.actorProfileId!==h.actorProfileId ||
    !(m.hp>0 && h.hp>0) || dead(source) || dead(pet) || active(source,source.id) || active(pet,source.id) ||
    !Number.isSafeInteger(count) || count<1 || count>limit || !Number.isSafeInteger(total) || total<1 || total>=m.hpMax)
    throw Error("Verifica il legame, i Dadi Vita e i PF massimi. Al creatore deve restare almeno 1 PF massimo.");
  return [source,pet].map(t=>({type:"condition:add",targetIds:[t.id],conditionName:"Legame dell’omuncolo",
    options:{effectId,sourceId:source.id,sourceName:source.name,type:"spell",expiry:{mode:"manual"},
      effectDetail:count+" DV · fino al prossimo riposo lungo del creatore",
      mechanics:{maxHp:{amount:t===source?-total:total,raisesCurrent:t===pet,stack:effectId,...(t===source?{restEnds:"long"}:{})}}}}));
}

export function endGift(items,casterId){
  const removals=[];
  for(const t of items){
    const c=active(t,casterId);
    if(c)removals.push({itemId:t.id,instanceId:c.id});
  }
  return removals.length?[{type:"condition:remove-instances",removals}]:[];
}

// Both HP writers pass through the same plan. A PC can fall unconscious without dying.
export function homunculusEnd(items,plan,hpPatches){
  const operations=[];
  for(const pet of items){
    const m=meta(pet);
    if(m?.spellPack?.bond!=="homunculus" || !(m.hp>0))continue;
    const source=items.find(t=>meta(t)?.summonBonds?.homunculus?.actorProfileId===m.actorProfileId);
    if(!source)continue;
    const died=t=>plan.changes.find(c=>c.id===t.id)?.after?.conditions?.some(c=>c.condition==="Morto" && c.active!==false);
    const zero=t=>hpPatches.some(p=>p.id===t.id && p.fields.hp?.value===0 && p.fields.hp.mode!=="assert");
    const loss=died(source) || (zero(source) && meta(source).attitude!=="pc" && meta(source).attitude!=="ally");
    if(loss || died(pet) || zero(pet)){
      if(loss && !died(pet))operations.push({type:"condition:add",targetIds:[pet.id],conditionName:"Morto",
        options:{sourceId:source.id,type:"automatic",effectId:"homunculus-death",expiry:{mode:"manual"}}});
      operations.push(...endGift(items,source.id));
    }
  }
  return operations;
}
