import { surgeSize } from "./wildMagicSize.js";
import { ID } from "./constants.js";
import { resolveSharedHpGroup } from "./sharedHpCore.js";
import { activeTransformation, creatureTypeOf, transformationPillParts } from "./transformationFormsCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { INFEST } from "./druidOptions.js";

export function infestationCheck(target) {
  const meta=target?.metadata?.[ID+"/meta"];
  if (!meta || target.layer!=="CHARACTER" || target.attachedTo) throw new Error("Seleziona la creatura appena morta.");
  const list=meta.conditions?.instances ?? meta.conditions ?? [];
  if (list.some(c=>c.effectId===INFEST && c.active!==false)) throw new Error("Creatura già animata.");
  const dead=hasEffectiveCondition(list,"Morto");
  if (meta.hp>0 || !dead && meta.hp!==0) throw new Error("Seleziona una creatura appena morta.");
  const monster=meta.initiativeCard?.monster;
  const form=activeTransformation(meta)?.form;
  const raw=form?.type || meta.creatureType || meta.creatureTypeName || meta.creatureTypeLabel || monster?.type;
  const {type,swarm}=creatureTypeOf(raw?.type?.choose ? "" : raw);
  if (swarm || type && !["beast","humanoid"].includes(type)) throw new Error("Serve una bestia o un umanoide.");
  // A token's footprint alone does not establish a rules size.
  const size=surgeSize(meta,String(form?.size || monster?.tokenSize || "").toLowerCase());
  if (["tiny","large","huge","gargantuan"].includes(size)) throw new Error("Serve una creatura di taglia Piccola o Media.");
  const missing=[];
  if (!dead) missing.push("appena morta");
  if (!type) missing.push("bestia o umanoide");
  if (!["small","medium"].includes(size)) missing.push("taglia Piccola o Media");
  return {confirm:missing.length>0,subject:[target.name,...missing].filter(Boolean).join(" · ")};
}

// The original HP remain in the transformation stash. Shared or boss HP must stay with their controller.
export function animateCorpse(pill,target,scene) {
  const meta=target.metadata[ID+"/meta"];
  const group=resolveSharedHpGroup(scene,target.id);
  if (!pill || meta.hp!==0 || !(meta.hpMax>0) || meta.initiativeCard?.bossActionBinding || activeTransformation(meta) ||
      group.source?.id!==target.id || group.memberIds.length!==1) {
    if (pill) pill.effectDetail="Gestisci lo zombi al tavolo con 1 PF. La pedina conserva i PF originali.";
    return;
  }
  const form={
    name:"Zombi",type:"undead",size:"medium",cr:"1/4",armorClass:8,
    hitPoints:{average:22,formula:"3d8+9"},speeds:{walk:6},
    abilities:{str:13,dex:6,con:16,int:3,wis:6,cha:5},savingThrows:{wis:0},
    damageDefenses:{immunities:["poison"]},conditionImmunities:["Avvelenato"],passivePerception:8,
    notes:"Scurovisione 18 m. A 0 PF, salvo critico o danni radiosi, TS Costituzione CD 5 + danni subiti per restare a 1 PF.",
    actions:[{id:"slam",label:"Schianto",kind:"attack",range:"melee",attackBonus:3,
      components:[{id:"slam",type:"bludgeoning",formula:"1d6+1"}]}]
  };
  const {mechanics}=transformationPillParts({form,label:"Zombi Fungino",
    template:{kind:"monster-form",keepsMind:false,keepsFeatures:false,canCast:false}});
  pill.mechanics={...pill.mechanics,...mechanics,conditionImmunities:form.conditionImmunities};
  pill.effectDetail=form.notes;
}
