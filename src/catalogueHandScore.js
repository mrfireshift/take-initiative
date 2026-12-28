import { phase, spell } from "./cataloguePhases.js";

// R7. One director per board piece. A missed grasp returns from frame 23,
// then holds frame zero until the idle pose at local frame 56.
const poses = ["invoca","vigile","volo","finisce","frantuma","pugno","scarto","urto","critico",
  "spingi","resiste","interponi","riparo","libera",
  ...["","2","3"].flatMap(n => ["afferra","presa","stritola","sfugge","lascia","fallita"].map(k=>k+n))];
export const handScore = spell("arcane-hand","Mano Arcana",5,poses.map(name=>{
  const hit = name==="urto" || name==="critico";
  const at = hit ? 14 : name==="vigile" ? 34 : name==="riparo" ? 29 : name.startsWith("presa") ? 35 : 0;
  return phase("hand-"+name+"-A",hit?"t":"piece",at,name);
}),{hand:true,pointOnly:true,concentration:true});
