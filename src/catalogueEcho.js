import { phase, spell } from "./cataloguePhases.js";
import { chill } from "./catalogueBellFacts.js";

// provini-jb2a, 28 December. T = F6. On a miss cut the reach before
// its accent. A hit can keep the hands only for a live healing block.
export const echoScores = [
  spell(chill,"Tocco Gelido",0,[
    phase("echo-reach-R","t",0,"reach"),
    phase("echo-clasp-R","t",57,"clasp",{fadeOut:14}),
  ],{ echo:true, attempts:true, attempt:true }),
  spell("phb2014-braccia-di-hadar","Braccia di Hadar",1,[
    phase("echo-hadar-R","c",0,"arms",{ below:true }),
  ],{ echo:true,pointOnly:true,selfOnly:true }),
];

const ms = f => f*1000/30;
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export function echoLayers({score,effects,mode,dpi,gridScale,source,casterId,targets=[],facts={}}) {
  if (mode==="end" || facts.cue || !casterId || !(dpi>0)) return [];
  const [first,clasp]=score.phases;
  const scale=Number(gridScale?.multiplier);
  const cell=scale>0 ? dpi*(/^m/i.test(gridScale.unit)?1.5:5)/scale : dpi;
  const make=(phase,center,id,radius)=>({
    effectId:phase.id,effect:effects[phase.id],kind:"circle",center,radius,scale:1,
    delay:ms(facts.restoring?0:phase.at),layer:phase.below?"DRAWING":"ATTACHMENT",
    anchor:id?"target":"caster",attachedTo:id?"target":"caster",...(id?{targetId:id}:{}),
    persistent:phase.phase==="loop",oneShot:phase.phase!=="loop",
  });
  // This is one emanation from the origin. Its size, timing and audience
  // are independent of who made the save or happened to be in the area.
  if (!clasp) return !facts.restoring && point(source) ? [make(first,source,"",cell/2)] : [];
  return targets.flatMap(({id,center,diameter})=>{
    if (!id || !point(center)) return [];
    const radius=(diameter || cell)/2;
    const result=facts.outcomes?.[id];
    const hit=result==="hit" || result==="critical";
    if (!facts.restoring && result==="miss")
      return [{...make(first,center,id,radius),cut:true,quiet:true,duration:ms(33),fadeOutMs:ms(12)}];
    const layers=[];
    if (!facts.restoring && hit) layers.push({...make(first,center,id,radius),struck:[id]});
    const beacon=facts.beacons?.[id];
    if (beacon && (hit || facts.restoring)) layers.push({
      ...make(clasp,center,id,radius),beacon,fadeOutMs:ms(clasp.fadeOut),
    });
    return layers;
  });
}
