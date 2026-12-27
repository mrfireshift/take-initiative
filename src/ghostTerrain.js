import { ID } from "./constants.js";
import { gridFootprintSize } from "./distance3dCore.js";
import { inUmbralForm } from "./sorcererOptions.js";
import { ghostWalking } from "./phantom.js";

// The same occupied squares as the ruler. Keep the table in charge of scenery painted on the map.
function obstacles(items,target,dpi,heightOf) {
  if (!target?.position || !(dpi>0)) return [];
  const height=heightOf(target);
  return items.filter(other=>other?.position && other.id!==target.id && !other.attachedTo &&
    ["CHARACTER","PROP"].includes(other.layer) && heightOf(other)===height).map(other=>{
    const {width,height}=gridFootprintSize(other,dpi);
    return {x:other.position.x-width/2,y:other.position.y-height/2,width,height};
  });
}

export function endsInside(items,target,dpi,heightOf,objectsOnly=false) {
  if (objectsOnly) items=items.filter(item=>item?.layer==="PROP");
  const size=gridFootprintSize(target,dpi);
  return obstacles(items,target,dpi,heightOf).some(cell=>
    Math.abs(target.position.x-cell.x-cell.width/2)<(cell.width+size.width)/2-0.1*dpi &&
    Math.abs(target.position.y-cell.y-cell.height/2)<(cell.height+size.height)/2-0.1*dpi);
}

export function usesGhostTerrain(meta) {
  return !!meta?.shadowHound?.instanceId || inUmbralForm(meta) || ghostWalking(meta);
}

export function ghostTerrain(items,target,dpi,heightOf) {
  const meta=target?.metadata?.[ID+"/meta"];
  const hound=meta?.shadowHound?.instanceId;
  if (!usesGhostTerrain(meta)) return [];
  const cells=obstacles(items,target,dpi,heightOf);
  if (!cells.length) return [];
  return [{id:"ghost-walk:"+target.id,sourceId:target.id,costMultiplier:2,
    label:hound?"Segugio · terreno difficile":inUmbralForm(meta)?"Forma d’Ombra · terreno difficile":"Cammino Fantasma · terreno difficile",area:{cells}}];
}
