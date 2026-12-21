import { ID } from "./constants.js";
import { WILD_SURGE } from "./barbarianWild.js";
import { buildFootprintEmanationArea, gridFootprintCells } from "./aoeGeometryCore.js";
import { spellAreaGridCells } from "./spellAreaPlacementCore.js";

const key=ID+"/meta";
function side(item) {
  const attitude=item?.metadata?.[key]?.attitude;
  return attitude==="pc" || attitude==="ally" ? "friendly" : attitude==="enemy" ? "enemy" : "";
}

export function wildTerrainSources(items) {
  const list=[];
  for (const source of items) {
    const active=source.metadata?.[key]?.classFeatureState?.instances;
    if (!Array.isArray(active)) continue;
    const aura=active.find(i=>i?.featureId===WILD_SURGE && i.choiceId==="7");
    if (aura && active.some(i=>i?.featureId==="barbaro-ira" && aura.parentInstanceId===i.instanceId))
      list.push({source,aura});
  }
  return list;
}

export function wildTerrainAreas({items,target,movementImmunities=[],activeMode="walk",boundsById,dpi,scale,gridOrigins=new Map()}) {
  if (!side(target) || activeMode!=="walk" || movementImmunities.includes("difficult-terrain")) return [];
  return wildTerrainSources(items).flatMap(({source,aura})=>{
    if (!side(source) || side(source)===side(target)) return [];
    const bounds=boundsById.get(source.id);
    if (!bounds?.min || !bounds?.max) return [];
    const center={x:(bounds.min.x+bounds.max.x)/2,y:(bounds.min.y+bounds.max.y)/2};
    const cells=spellAreaGridCells({value:4.5,unit:"m"},scale);
    const area=buildFootprintEmanationArea(center,gridFootprintCells(bounds,dpi),cells,dpi,gridOrigins.get(source.id) || center);
    return [{id:aura.instanceId,sourceId:source.id,costMultiplier:2,label:"Rampicanti · terreno difficile",area}];
  });
}
