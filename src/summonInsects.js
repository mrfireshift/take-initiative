import {ID} from "./constants.js";
import {placementFloor} from "./classPlacementFloor.js";

const key=ID+"/meta";
const meta=t=>t?.metadata?.[key];
const fields=["name","image","grid","scale","layer","text"];
export function insectSources(items,casterId,ids,limit){
  if(!ids?.length || ids.length>limit || new Set(ids).size!==ids.length)
    throw Error("Seleziona da 1 a "+limit+" insetti della stessa specie.");
  const floor=placementFloor(casterId);
  return ids.map(id=>{
    const t=items.find(i=>i.id===id),m=meta(t);
    if(!t || id===casterId || t.type!=="IMAGE" || !["PROP","CHARACTER"].includes(t.layer) || t.attachedTo ||
        !t.position || t.visible===false || m?.attitude==="pc" || m?.assignedPlayer || m?.spellPack || m?.spellSpirit ||
        m?.hp===0 || m?.summonBonds || placementFloor(id)!==floor)
      throw Error("Seleziona insetti visibili e liberi sul piano dell’incantatore.");
    return t;
  });
}

// Preserve the map identity, attachments, unrelated metadata and later movement.
// Only the appearance and the creature's own fields belong to the temporary form.
export function insectForm(original,giant){
  const before=structuredClone(original),after=structuredClone(original);
  const old={};
  for(const k of fields)if(giant[k]!==undefined && before[k]!==undefined){
    old[k]=before[k];after[k]=giant[k];
  }
  after.metadata??={};
  const data=meta(giant);
  data.spellPack.insect={old,meta:meta(original)??null};
  after.metadata[key]={...meta(original),...data,conditions:{version:2,instances:[]},
    tempHp:0,[ID+"/spells"]:[],[ID+"/concentration"]:{}};
  return {before,after};
}
export function originalForm(item){
  const {old,meta:prior}=meta(item).spellPack.insect;
  const after={...structuredClone(item),...structuredClone(old)};
  if(prior===null)delete after.metadata[key];else after.metadata[key]=structuredClone(prior);
  return {before:item,after};
}
