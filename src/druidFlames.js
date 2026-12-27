import { surgeSize } from "./wildMagicSize.js";
import { ID } from "./constants.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { normalizeMonsterSize, MONSTER_TOKEN_SIZES } from "./tokenSizeCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { reactionDistanceFunction } from "./reactionSceneContext.js";
import { CAUTERIZING_FLAMES, enhancedBondSpirit } from "./druidOptions.js";

const key=ID+"/meta";
const meta=item=>item?.metadata?.[key];
const creature=item=>item?.layer==="CHARACTER" && !item.attachedTo &&
  Number.isFinite(item.position?.x) && Number.isFinite(item.position?.y);

export function inFlameRange(source,items,target,grid) {
  const distance=reactionDistanceFunction(grid);
  return [source,enhancedBondSpirit(source,items,key)].some(origin=>{
    if (!creature(origin) || !target?.position) return false;
    const meters=distance(origin,target);
    return Number.isFinite(meters) && meters<=9;
  });
}

// The token's footprint is not proof of size. Unknown deaths can be marked by the GM.
export function flamesAtDeath(items,fallen,grid,round,newId) {
  const victims=[];
  for (const id of fallen) {
    const target=items.find(i=>i.id===id);
    if (!creature(target)) continue;
    const data=meta(target);
    const size=surgeSize(data,normalizeMonsterSize(activeTransformation(data)?.form?.size ||
      data?.initiativeCard?.monster?.tokenSize));
    if (size && size!=="tiny") victims.push({target,cells:MONSTER_TOKEN_SIZES[size].cells});
  }
  if (!victims.length) return [];
  const patches=[];
  for (const source of items) {
    const card=meta(source)?.initiativeCard;
    if (!creature(source) || !card?.characterBuild?.some(c=>c.classId==="druido" && c.level>=10 &&
        c.subclassId==="druido-circolo-della-fiamma") ||
        !getEnabledClassFeatures(card).some(f=>f.id===CAUTERIZING_FLAMES)) continue;
    const flames=[];
    for (const {target,cells} of victims) {
      if (target.id===source.id || !inFlameRange(source,items,target,grid)) continue;
      flames.push({instanceId:newId("flame"),featureId:CAUTERIZING_FLAMES,point:{...target.position},
        cells,startedRound:round,remaining:10});
    }
    if (flames.length) patches.push({id:source.id,flames});
  }
  return patches;
}
