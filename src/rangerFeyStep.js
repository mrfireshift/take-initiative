import { gridGeometryFromBounds } from "./distance3dCore.js";
import { floors } from "#platform";
import { sameFloor } from "./classPlacementFloor.js";
import { spellTeleportGeometriesAdjacent } from "./spellTeleportCore.js";

const directions={n:[0,-1],ne:[1,-1],e:[1,0],se:[1,1],s:[0,1],sw:[-1,1],w:[-1,0],nw:[-1,-1]};

// Pick a free square adjoining the caster, including for creatures wider than one square.
// The host moves the item's anchor, which may differ from the centre of its bounds.
export async function feyStepArrival({caster,passenger,destination,side,dpi,items,getItemBounds}) {
  if (!Object.hasOwn(directions,side) || !destination || !(dpi>0) || !Number.isFinite(dpi))
    return {error:"Scegli una casella accanto al Ranger."};
  async function footprint(item) {
    let bounds;
    try { bounds=await getItemBounds([item.id]); } catch { /* The host may lack bounds. */ }
    if (bounds?.min && bounds?.max) return gridGeometryFromBounds(bounds,dpi);
    return {position:item.position,size:{width:dpi,height:dpi}};
  }
  const [a,b]=await Promise.all([footprint(caster),footprint(passenger)]);
  const snapshot=floors();
  if (!sameFloor(snapshot,caster.id,passenger.id) || spellTeleportGeometriesAdjacent(a,b,dpi)!==true)
    return {error:"Il passeggero deve trovarsi entro 1,5 m dal Ranger."};
  const [dx,dy]=directions[side];
  const center={x:destination.x+a.position.x-caster.position.x,y:destination.y+a.position.y-caster.position.y};
  const arrival={x:center.x+dx*(a.size.width+b.size.width)/2,y:center.y+dy*(a.size.height+b.size.height)/2};
  const overlaps=(pos,size,other)=>Math.abs(pos.x-other.position.x)<(size.width+other.size.width)/2-0.01 &&
    Math.abs(pos.y-other.position.y)<(size.height+other.size.height)/2-0.01;
  const others=items.filter(i=>i.layer==="CHARACTER" && i.position && !i.attachedTo &&
    i.id!==caster.id && i.id!==passenger.id && sameFloor(snapshot,caster.id,i.id));
  for (const other of await Promise.all(others.map(footprint))) {
    if (overlaps(center,a.size,other) || overlaps(arrival,b.size,other))
      return {error:"Spazio occupato. Cambia la destinazione del Ranger o il lato di arrivo del passeggero."};
  }
  return {position:{x:arrival.x+passenger.position.x-b.position.x,y:arrival.y+passenger.position.y-b.position.y}};
}
