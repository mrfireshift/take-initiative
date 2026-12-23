import { ID } from "./constants.js";
import { ALACRITY, alacritySpeed } from "./paladinGlory.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";

const meta=item=>item?.metadata?.[ID+"/meta"];
const side=attitude=>["pc","ally"].includes(attitude)?"party":attitude==="enemy"?"enemy":"";
const enabled=card=>card?.characterBuild?.some(c=>c?.subclassId==="paladino-giuramento-di-gloria" && c.level>=7)
  && getEnabledClassFeatures(card).some(f=>f.id===ALACRITY);

// Only the last open turn in a batch can still benefit. Do not follow the circle after that instant.
export async function alacrityAtStart(items,tick,grid) {
  const start=tick.boundaries.at(-1);
  if (start?.phase!=="start" || !start.turnKey || !tick.targetIds.includes(start.actorId)) return null;
  const target=items.find(i=>i.id===start.actorId);
  const own=meta(target);
  const team=side(own?.attitude);
  if (!team || !target.position || enabled(own.initiativeCard)) return null;
  const eligible=items.filter(item=>{
    if (item.id===target.id || item.layer!=="CHARACTER" || item.attachedTo || !item.position) return false;
    const source=meta(item);
    if (!source?.classFeatureState?.instances?.length || side(source.attitude)!==team || source.hp===0 ||
      !activeClassFeatureInstances(source.classFeatureState).some(a=>a.featureId===ALACRITY)) return false;
    return enabled(source.initiativeCard) && !hasEffectiveCondition(source.conditions?.instances ?? source.conditions,"Incapacitato");
  });
  if (!eligible.length || !grid?.getDpi || !grid.getScale) return null;
  const [dpi,scale]=await Promise.all([grid.getDpi(),grid.getScale()]).catch(()=>[]);
  if (!(dpi>0 && scale?.parsed?.multiplier>0)) return null;
  const distance=reactionDistanceFunction({dpi,scale});
  const source=eligible.find(item=>{
    const level=meta(item).initiativeCard.characterBuild.find(c=>c.classId==="paladino").level;
    return (distance(item,target) ?? Infinity)<=(level>=18?3:1.5);
  });
  if (!source) return null;
  return {type:"condition:add",targetIds:[target.id],conditionName:"Aura di Alacrità",
    instanceIds:{[target.id]:"alacrity:"+start.turnKey},options:{type:"automatic",manualRemoval:true,
      effectId:ALACRITY,sourceId:source.id,sourceName:source.name,mechanics:{movement:alacritySpeed},
      effectDetail:"Velocità a piedi +3 m fino alla fine del turno.",
      expiry:{mode:"turn-end",actor:"target",actorId:target.id,remaining:1}}};
}
