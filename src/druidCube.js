import { ID } from "./constants.js";
import { cubeStay, SPREAD } from "./druidOptions.js";
import { activeClassFeatureInstances } from "./classFeatureCore.js";
import { getEnabledClassFeatures } from "./classFeatureCatalog.js";
import { haloDice } from "./druidHalo.js";
import { symbiosisOf } from "./druidSporeAttack.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { gridFootprintSize, normalizeElevation } from "./distance3dCore.js";
import { sceneFloorBase } from "./floorHeightCore.js";

const key=ID+"/meta";
function touches(cube,target,path) {
  const {dpi,height,elevation}=cube;
  if (!(dpi>0 && height>0) || !target.position) return false;
  const z=normalizeElevation(sceneFloorBase(target.id)+normalizeElevation(target.metadata?.[key]?.elevation));
  if (z<elevation || z>=elevation+height) return false;
  const size=gridFootprintSize(target,dpi);
  const x=(cube.side+size.width)/2,y=(cube.side+size.height)/2;
  const inside=p=>Math.abs(p.x-cube.point.x)<x && Math.abs(p.y-cube.point.y)<y;
  if (!path) return inside(target.position);
  // A single drag can cross the whole cube. Touching a boundary alone is not entering.
  for (let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i];
    if (!a || !b || inside(a)) continue;
    let lo=0,hi=1;
    for (const [axis,radius] of [["x",x],["y",y]]) {
      const delta=b[axis]-a[axis],offset=cube.point[axis]-a[axis];
      if (delta===0) {
        if (Math.abs(offset)>=radius) hi=0;
        continue;
      }
      const left=(offset-radius)/delta,right=(offset+radius)/delta;
      lo=Math.max(lo,Math.min(left,right));
      hi=Math.min(hi,Math.max(left,right));
    }
    if (hi>lo) return true;
  }
  return false;
}

export function cubeTriggers(items,state,target,path) {
  const turn=currentInitiativeTurnKey(state);
  if (!turn || target?.layer!=="CHARACTER" || target.attachedTo || !target.metadata?.[key] ||
      (!path && state.order[state.current]!==target.id)) return [];
  const found=[];
  for (const actor of items) {
    const meta=actor.metadata?.[key],cube=cubeStay(meta?.conditions);
    if (!cube || !touches(cube,target,path)) continue;
    const entity=symbiosisOf(actor,state.round);
    if (!entity || !getEnabledClassFeatures(meta.initiativeCard).some(f=>f.id===SPREAD) ||
        !activeClassFeatureInstances(meta.classFeatureState,state.round).some(i=>i.instanceId===cube.parentId &&
          i.featureId===SPREAD && i.parentInstanceId===entity.instanceId)) continue;
    const pills=meta.conditions.instances ?? meta.conditions;
    const hits=pills.find(c=>c.id===meta.tempHpSource)?.mechanics?.sporeHits;
    if (hits?.turn===turn && hits.ids.includes(target.id)) continue;
    const halo=haloDice(actor,state.round);
    if (halo) found.push({sourceId:actor.id,targetId:target.id,expectedCube:cube.parentId,expectedTurn:turn,halo});
  }
  return found;
}
