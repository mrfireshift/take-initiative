import { classFeatureSpellSlotCreationCost } from "./classFeatureCore.js";

// Keep both sources when Pact Magic and a regular slot share a level.
export function sorcerySlotOptions(feature,level,remaining,slots) {
  const available=Math.min(level,remaining ?? level);
  const choices=[];
  for (let slotLevel=1;slotLevel<=5;slotLevel++){
    const cost=classFeatureSpellSlotCreationCost(feature,slotLevel);
    if (cost && cost<=available) choices.push({value:"create:"+slotLevel,
      label:"Crea "+slotLevel+"° · "+cost+" punti",slotLevel,create:true});
  }
  if (remaining!=null && available>=level) return choices;
  const rows=slots ?? Array.from({length:9},(_,i)=>({level:i+1,current:1}));
  for (const {level:slotLevel,current,pact} of rows){
    if (!(current>0)) continue;
    const gain=remaining==null ? slotLevel : Math.min(slotLevel,level-available);
    choices.push({value:(pact?"convert-pact:":"convert:")+slotLevel,
      label:(pact?"Patto ":"Slot ")+slotLevel+"° → +"+gain+(gain===1?" punto":" punti"),slotLevel,slotPact:!!pact});
  }
  return choices;
}
