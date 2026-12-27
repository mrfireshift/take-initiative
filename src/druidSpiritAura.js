import { ID } from "./constants.js";
import { sceneFloorBase } from "./floorHeightCore.js";
import { normalizeElevation, gridRangeDistance, gridFootprintSize, spatialDistance } from "./distance3dCore.js";
import { spiritStay } from "./druidOptions.js";

const META=ID+"/meta";
export function inSpiritAura(spirit,target) {
  const {dpi,multiplier,radius,elevation}=spirit?.geometry ?? {};
  if (!spirit?.point || !target?.position || !(dpi>0) || !(multiplier>0) || !(radius>0)) return false;
  const planar=gridRangeDistance(spirit.point,target.position,dpi,multiplier,{},gridFootprintSize(target,dpi));
  return spatialDistance(planar.distance,elevation,normalizeElevation(sceneFloorBase(target.id)+normalizeElevation(target.metadata?.[META]?.elevation))).spatial<=radius+1e-6;
}

export function hawkSpirit(source) {
  const spirit=spiritStay(source?.metadata?.[META]?.conditions);
  return spirit?.element==="falco" ? spirit : null;
}

function allySide(attitude) {
  return ["pc","ally"].includes(attitude)?"friendly":attitude==="enemy"?"enemy":"";
}

// The bonus belongs to the creatures inside at the time of the save, independently of the initial temporary HP.
export function bearAdvantage(target,items) {
  if (!target || !items) return false;
  const side=allySide(target.metadata?.[META]?.attitude);
  for (const actor of items) {
    const meta=actor?.metadata?.[META];
    if (!meta || actor.id!==target.id && (!side || side!==allySide(meta.attitude))) continue;
    const spirit=spiritStay(meta.conditions);
    if (spirit?.element==="orso" && inSpiritAura(spirit,target)) return true;
  }
  return false;
}
