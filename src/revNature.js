import { phase, spell } from "./cataloguePhases.js";
import { smooth } from "./catalogueThornGuide.js";

export const nature = Object.freeze({
  spike:"spike-growth", plant:"plant-growth", vine:"phb2014-rampicante-afferrante",
  guardian:"xanathar-guardiano-della-natura", wrath:"xanathar-collera-della-natura",
});
const { spike, plant, vine, guardian, wrath } = nature;
const roots = { rev:"Nature", concentration:true, pointOnly:true, yields:true };
const held = { phase:"loop", hold:true, fadeOut:10 };
const extent = (key,rule,at=0) => phase("rev-"+key+"-A","zone",at,rule,held);
const limb = (key,rule) => {
  const part=phase("rev-"+key+"-A","zone",0,rule);
  return { ...part,anchorX:part.width/2 };
};

export const revNatureScores = [
  spell(spike,"Crescita di spine",2,[
    extent("scrub","scrub"),
    { ...extent("spines","spines",29), casterOnly:true },
    phase("rev-step-A","t",0,"step",{ cue:"step" }),
  ],roots),
  spell(plant,"Crescita vegetale",3,[extent("thicket","thicket")],{ ...roots,concentration:false }),
  spell(vine,"Rampicante Afferrante",4,[
    extent("stock","stock"),limb("tendril","pull"),limb("glance","glance"),
  ],roots),
  spell(guardian,"Guardiano della Natura",4,[
    phase("rev-beast-B","c",0,"primal-beast",held),
    phase("rev-crown-A","c",0,"great-tree",held),
    phase("rev-roots-A","c",16,"roots",held),
  ],{ rev:"Nature",selfOnly:true,concentration:true,confirmSpell:true,variant:"B+A",yields:true }),
  spell(wrath,"Collera della Natura",5,[
    extent("scrub","brush"),
    phase("rev-oak-A","zone",0,"tree",{ fadeOut:10 }),
    limb("bough","branch"),phase("rev-shale-A","ray",0,"rock"),
    phase("rev-snare-A","t",0,"snare",held),
  ],roots),
];

export function revNatureSample(id) {
  if (id===guardian) return { active:true, form:"primal-beast" };
  if (id===wrath) return { cue:"tree", demo:true };
  return { active:true };
}

// nature-family/007-r1/src/cord.py. The tendril feeds through its base
// without stretching leaves. Frame 14 grips, frames 18–35 draw the actor.
// With no portrait animation, keep the same contact until the release.
function vineLength(f,hit,distance,draw) {
  return (distance-draw*smooth(18,35,f))*smooth(0,14,f)*(1-smooth(hit?36:22,hit?46:44,f));
}
export function vineReel(hit,distance,draw) {
  const reach=hit?5:Math.sqrt(20);
  function frames(pull) {
    return Array.from({length:hit?47:45},(_,f)=>{
      const need=vineLength(f,hit,distance,pull);
      const available=i=>vineLength(i,hit,reach,hit?4:0);
      let i=f;
      while(i>14 && available(i)<need-1e-8)i--;
      return [i,Math.max(0,available(i)-need)/8];
    });
  }
  return { lead:1/8,frames:frames(0),...(draw>0?{moving:frames(draw)}:{}) };
}

const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const ms = f => f*1000/30;
export function revNatureLayers({ score, effects, mode, source, casterId, targets=[], dpi, gridScale,
    zoneId, placement, choice, facts={} }) {
  if (mode==="end" || !casterId || !(dpi>0)) return [];
  const scale=Number(gridScale?.multiplier);
  const cell=scale>0 ? dpi*(/^m/i.test(gridScale.unit)?1.5:5)/scale : dpi;
  const { cue="",restoring=false }=facts;
  const layers=[];
  for(const p of score.phases) {
    const persistent=p.phase==="loop";
    if(restoring && !persistent)continue;
    const common={effectId:p.id,effect:effects[p.id],persistent,delay:ms(restoring?0:p.at),
      ...(persistent?{fadeOutMs:ms(10)}:{oneShot:true}),...(p.hold?{hold:true,natureEntry:!!cue,...(restoring?{restored:true}:{})}:{})};
    function circle(center,anchor,attachedTo,extra={}) {
      if(valid(center)) layers.push({ ...common,kind:"circle",center,radius:cell/2,anchor,attachedTo,
        layer:"DRAWING",scale:1,...extra });
    }
    const root=(extra={})=>circle(placement,"area","zone",extra);
    if(score.id===guardian){
      const form=facts.form || choice;
      if(!cue && p.rule===form)
        circle(source,"caster","caster",{layer:form==="great-tree"?"DRAWING":"ATTACHMENT"});
      if(form==="great-tree" && p.rule==="roots" && !facts.airborne && (!cue || cue==="roots"))
        circle(source,"caster","caster");
      continue;
    }
    if(!zoneId || !valid(placement))continue;
    if(score.id===plant && !cue)root();
    if(score.id===spike) {
      if(p.rule==="scrub" && !cue)root();
      if(p.rule==="spines" && !cue)root({privateCaster:true,opacity:.78});
      if(p.rule==="spines" && cue==="revealed" && targets[0]?.id)
        root({privateTarget:true,discoveredSpikes:true,targetId:targets[0].id,opacity:.78,delay:0});
      if(p.rule==="step" && cue==="step")
        for (const t of targets) if(t.id)circle(t.center,"target","",{ targetId:t.id,layer:"ATTACHMENT" });
    }
    if(score.id===vine && p.rule==="stock" && !cue)root({layer:"ATTACHMENT"});
    if(score.id===wrath && cue==="tree") {
      const tree=facts.tree || (facts.demo && placement);
      if(p.rule==="brush") circle(tree,"area","zone",{radius:.59*cell/2,opacity:.38});
      if(p.rule==="tree") circle(tree,"area","zone");
    }
    if(p.rule==="snare" && cue==="snare") {
      for(const t of targets)if(t?.id && facts.applied?.includes(t.id))
        circle(t.center,"target","target",{targetId:t.id,layer:"ATTACHMENT"});
    }
    if(!["rock","branch","pull","glance"].includes(p.rule)||cue!==p.rule)continue;
    const t=targets[0],base=score.id===vine?placement:facts.origin;
    if(!t?.id || !valid(t.center) || !valid(base)) continue;
    const dx=t.center.x-base.x,dy=t.center.y-base.y,d=Math.hypot(dx,dy);
    if(d<1)continue;
    if(cue==="rock"){
      layers.push({...common,kind:"target",source:base,destination:t.center,targetId:t.id,attachedTo:"",
        layer:"ATTACHMENT",scaleY:cell/dpi});
      continue;
    }
    const hit=cue==="pull";
    const limb=cue==="branch";
    if(!limb && facts.outcomes?.[t.id] !== (hit?"failed":"passed")) continue;
    const unit=limb ? d/2 : Math.max(cell,d/(hit?5:Math.sqrt(20)));
    const draw=hit?Math.max(0,Math.min(4*cell,d-(cell+(t.diameter || cell))/2)):0;
    const k=(limb?1:3)*unit/d;
    circle({x:base.x+k*dx,y:base.y+k*dy},"area","",{
      radius:unit/2,layer:"ATTACHMENT",targetId:t.id,rotation:Math.atan2(dy,dx)*180/Math.PI,quiet:!hit && !limb,
      ...(!limb?{reel:vineReel(hit,d/unit,draw/unit)}:{}),
      ...(draw?{vinePull:{from:t.center,to:base,draw}}:{}),
    });
  }
  return layers;
}
