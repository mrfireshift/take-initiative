import { ID } from "./constants.js";

export const absorbId="xanathar-assorbire-elementi";
const aliases=new Map([["acido","acid"],["freddo","cold"],["fulmine","lightning"],["fuoco","fire"],["tuono","thunder"]]);
export function absorbedType(value) {
  const name=String(value || "").trim().toLowerCase().replace(/^assorbi:\s*|^next-melee-hit-|^resistance-/,"");
  return aliases.get(name) || (["acid","cold","lightning","fire","thunder"].includes(name) ? name : "");
}

// The resistance expires before the charge. The linked melee buff still
// identifies this cast when a reaction didn't persist a choice string.
export function absorbedCharge(item,spell) {
  const meta=item?.metadata?.[ID+"/meta"];
  const ctx=spell?.castContext;
  const selected=absorbedType(ctx?.choiceValue) || absorbedType(ctx?.choice) || absorbedType(spell?.choice);
  if (selected) return selected;
  const conditions=meta?.conditions;
  const list=Array.isArray(conditions) ? conditions : conditions?.instances;
  if (!spell?.instanceId || !Array.isArray(list)) return "";
  const typed=list.find(p=>p?.active!==false && p.parentEffectId===spell.instanceId &&
    (!p.spellId || p.spellId===absorbId) && /^(next-melee-hit|resistance)-/.test(p.effectId));
  return absorbedType(typed?.effectId);
}

// The attack coordinator consumes the charge. Use the pre-commit caster
// and the committed rider, never the incoming weapon's base damage type.
export function absorbedRelease(item,rider) {
  const list=item?.metadata?.[ID+"/meta"]?.[ID+"/spells"];
  const charges=Array.isArray(list) ? list.filter(s=>s?.active!==false && s.spellId===absorbId) : [];
  const spell=charges.find(s=>s.instanceId===rider?.instanceId) || (charges.length===1 ? charges[0] : null);
  return absorbedCharge(item,spell) || absorbedType(rider?.damageType) || absorbedType(rider?.type);
}

// Protection 014 B, with only fire revised by Psychic 015 B.
// The old fire effect IDs stay stable for in-flight casts.
export const absorbPhases=["fire","acid","cold","lightning","thunder"].flatMap((element,index)=>{
  const fire=element==="fire";
  const phase=(type,n,anchor,side,dpi,frames,extra)=>({
    id:"ti-"+absorbId+"-"+(index*3+n),clip:"p-"+type+"-"+element+"-B",element,
    phase:["cast","loop","impact"][n],anchor,side,dpi,frames,...extra,
  });
  return [
    phase("intake",0,"c",fire?864:432,fire?288:144,31,{accent:5}),
    phase("charge",1,"c",fire?760:336,fire?304:168,64,{at:5,fade:7}),
    phase("release",2,"t",fire?896:432,fire?256:144,32,{accent:5,at:0,fade:0,when:"hit"}),
  ];
});
