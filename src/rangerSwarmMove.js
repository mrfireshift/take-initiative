import { ID } from "./constants.js";
import { BITES, MIGHTY, PUSH_SWARM, STEP_SWARM, SWARM } from "./rangerSwarm.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classFeatureTargetWithinRange } from "./classFeatureCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { initiativeTurnCreatureId, reactionConditionOptions } from "./reactionTrackerCore.js";
import { measureItems } from "./distance3d.js";
import { pcAttackTargetConditionImmune } from "./pcAttackCore.js";

export function swarmMove({source,target,featureId,point,turn,items,dpi,scale,eventId,prone}) {
  const meta=source.metadata[ID+"/meta"];
  const active=getEnabledClassFeatures(meta.initiativeCard || {}).map(f=>f.id);
  if (!active.includes(SWARM) || !active.includes(featureId)) throw new Error("Verifica Sciame Riunito in scheda.");
  const push=featureId===PUSH_SWARM;
  if (push && (!target || target.layer!=="CHARACTER" || target.id===source.id)) throw new Error("Seleziona la creatura colpita.");
  if (!push && target) throw new Error("Muovi solo il Ranger.");
  if (prone && (!active.includes(MIGHTY) || !push || !point)) throw new Error("Prono richiede Sciame Possente e il TS fallito.");
  const {turnKey,state}=turn;
  if (turnKey && initiativeTurnCreatureId(state)!==source.id) throw new Error("Sciame Riunito si usa solo nel proprio turno.");
  const uses=(meta.pcAttackState?.riderUses || []).filter(u=>u.turnKey===turnKey);
  if (turnKey && uses.some(u=>u.riderId===BITES)) throw new Error("Sciame Riunito già usato in questo turno.");
  if (point) {
    const moved=push?target:source;
    const distance=push?4.5:1.5;
    const cells=spellAreaGridCells({value:distance,unit:"m"},scale.parsed);
    if (!moved.position || !classFeatureTargetWithinRange({position:moved.position,size:1},{position:point,size:1},cells,dpi))
      throw new Error("Movimento orizzontale fino a "+distance.toLocaleString("it")+" m.");
    if (items.some(i=>i.id!==moved.id && i.position && i.layer==="CHARACTER" && !i.attachedTo &&
      measureItems({...moved,position:point},i,{dpi,multiplier:1}).spatial<0.9)) throw new Error("La destinazione è occupata.");
  }
  const operations=[];
  const {appliedAt}=reactionConditionOptions(state);
  const base={type:"automatic",sourceId:source.id,sourceName:source.name,effectId:featureId,manualRemoval:true,appliedAt};
  if (prone && !pcAttackTargetConditionImmune(target,"Prono")) operations.push({type:"condition:add",
    targetIds:[target.id],conditionName:"Prono",instanceIds:{[target.id]:eventId+"-prone"},
    options:{...base,expiry:{mode:"manual"}}});
  if (featureId===STEP_SWARM && active.includes(MIGHTY)) operations.push({type:"condition:add",
    targetIds:[source.id],conditionName:"Sciame Possente",instanceIds:{[source.id]:eventId+"-cover"},
    options:{...base,expiry:{mode:"turn-start",actor:"source",actorId:source.id,remaining:1,anchor:"next-turn"},
      effectDetail:"Mezza copertura fino all’inizio del prossimo turno. +2 a CA e TS Destrezza.",
      mechanics:{armorClass:{bonus:2},cover:"half"}}});
  return {operations,next:turnKey?{...meta.pcAttackState,version:1,riderUses:[...uses,{riderId:BITES,turnKey}]}:null};
}
