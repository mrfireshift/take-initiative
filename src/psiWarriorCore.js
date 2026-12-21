import { ID } from "./constants.js";
import { ADEPT, DICE, LEAP, MOVING, THRUST, leapRange } from "./psiWarrior.js";
import { classFeatureResourceStatus, getClassFeatureResourcePool, getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { classFeatureTargetWithinRange } from "./classFeatureCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { initiativeTurnCreatureId, reactionConditionOptions } from "./reactionTrackerCore.js";
import { monkBonusPlan } from "./monkTurn.js";

export function psiCost(source,featureId,eventId) {
  const meta=source.metadata[ID+"/meta"];
  const card=meta.initiativeCard;
  const poolId=featureId+"-usi";
  const [free,paid]=classFeatureResourceStatus({resourceCosts:[{poolId},{poolId:DICE}]},card,meta.classFeatureState).entries;
  if (!free.ready && !paid.ready) throw new Error("Nessun uso gratuito o dado psionico disponibile.");
  return {type:"class-feature:adjust-resource",sourceId:source.id,operationId:eventId,
    pool:getClassFeatureResourcePool(free.ready?poolId:DICE),characterBuild:card.characterBuild,
    adjustment:{delta:-1},requireAvailable:true};
}

export function psiMove({source,id,turn,eventId,target,point,dpi,scale,bounds,manualSpeed}) {
  const card=source.metadata[ID+"/meta"].initiativeCard;
  const enabled=id===MOVING?MOVING:ADEPT;
  if (!getEnabledClassFeatures(card).some(f=>f.id===enabled)) throw new Error("Privilegio non disponibile.");
  if (turn?.order?.length && initiativeTurnCreatureId(turn)!==source.id) throw new Error("Solo nel turno del Guerriero.");
  const meters=id===LEAP?leapRange(card,manualSpeed):id===THRUST?3:9;
  if (!meters) throw new Error("Indica la velocità di camminare.");
  if (point) {
    if (id!==LEAP && (source.id===target?.id || !target || target.attachedTo ||
        !(target.layer==="CHARACTER" || id===MOVING && target.layer==="PROP" && !target.locked)))
      throw new Error("Seleziona un bersaglio valido diverso dal Guerriero.");
    if (id===MOVING) {
      const distance=reactionDistanceFunction({dpi,scale})(source,target);
      if (!Number.isFinite(distance) || distance>9) throw new Error("Scegli un bersaglio entro 9 m.");
      if (target.layer==="PROP" && Math.max(bounds?.width,bounds?.height)>2*dpi) throw new Error("Oggetto al massimo Grande.");
    }
    const cells=spellAreaGridCells({value:meters,unit:"m"},scale.parsed);
    if (!classFeatureTargetWithinRange({position:(target||source).position,size:1},{position:point,size:1},cells,dpi))
      throw new Error("Spostamento fino a "+meters+" m.");
  }
  if (id===THRUST) return {operations:[]};
  const bonus=id===LEAP?monkBonusPlan(source,turn,ADEPT):null;
  if (bonus?.reason) throw new Error(bonus.reason);
  const operations=[psiCost(source,id,eventId)];
  if (id===LEAP) operations.push({type:"condition:add",targetIds:[source.id],conditionName:"Balzo Psionico",
    instanceIds:{[source.id]:eventId+"-flight"},options:{type:"automatic",sourceId:source.id,sourceName:source.name,
      effectId:LEAP,manualRemoval:true,appliedAt:reactionConditionOptions(turn).appliedAt,
      expiry:{mode:"turn-end",actor:"source",actorId:source.id,remaining:1},
      effectDetail:"Volo "+meters+" m fino a fine turno.",mechanics:{movement:{modes:{fly:{grantMeters:meters}}}}}});
  return {operations,next:bonus?.next};
}
