// Synthetic choices in the development Studio. The play path never fabricates
// a board piece, a save or a condition.
import { terrain,terrainSample } from "./catalogueTerrain.js";
import { buildMatchedVisualEvent } from "./embersMatchedVisualCore.js";

const { devil,gust,radiance,hand } = terrain;
const choices = {
  [terrain.jet]:[["","Scia di trascinamento"]],
  [devil]:[["","Colonna"],["cloud","Nube di detriti"]],
  [gust]:[["","TS fallito"],["saved","TS superato"]],
  [radiance]:[["","Campo"],["trace","Alone acquisito"]],
  [hand]:[["","Presa"],["clamp","Stritola"]],
};
export const terrainOptions = id => choices[id].map(([value,label])=>({ value,label }));

export function terrainRehearsal({ id,actors,selected,dpi,mode,option }) {
  const [caster,first] = actors;
  const target = actors.find(a => a.id !== caster.id && selected?.includes(a.id)) || first;
  if (!target?.center || mode === "end") return null;
  const facts = terrainSample(id,target.id);
  if (id === gust && option === "saved") facts.outcomes[target.id]="passed";
  if (id === devil && option === "cloud") facts.cue="cloud";
  if (id === radiance && option === "trace") {
    facts.cue="trace";
    facts.applied=[target.id];
  }
  if (id === hand && option === "clamp") facts.cue="clamp";
  if (id === terrain.jet) {
    const {x,y}=caster.center, dx=target.center.x-x, dy=target.center.y-y;
    const dist=Math.hypot(dx,dy);
    if (!dist) return null;
    const at = n=>({x:x+n*dpi*dx/dist,y:y+n*dpi*dy/dist});
    return buildMatchedVisualEvent({ spellId:id,casterId:caster.id,caster,sceneDpi:dpi,
      targets:[],targetIds:[],zoneId:"studio-zone",facts,lifecycleId:"studio",
      preview:{start:at(.5),end:at(12.5),dpi,type:"rectangle",widthSquares:2} });
  }
  const point = id === hand ? { x:target.center.x-dpi,y:target.center.y } : target.center;
  return buildMatchedVisualEvent({ spellId:id,casterId:caster.id,caster,sceneDpi:dpi,
    targets:[target],targetIds:[target.id],zoneId:"studio-zone",facts,lifecycleId:"studio",
    preview:{ start:point,end:point,dpi,type:"circle" } });
}
