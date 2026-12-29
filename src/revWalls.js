import { phase, spell } from "./cataloguePhases.js";
import { light, stone, pillars, hedge, quake, wallAxis } from "./revWallsFacts.js";

const wall = (id,name,level,phases,options={}) =>
  spell(id,name,level,phases,{rev:"Walls",pointOnly:true,concentration:id!==pillars,...options});
const posed = {phase:"loop", hold:true};
function strip(name,cells,rule,extra={}) {
  const film=phase("rev-"+name,"link",0,rule,extra);
  return {...film,distance:cells*film.dpi};
}
const foot = (name,rule) => {
  const film=phase("rev-"+name,"area",0,rule,posed);
  return {...film,anchorX:film.width/2};
};

export const revWallsScores = [
  wall(light,"Muro di Luce",5,[
    strip("curtain-B",12,"curtain",{fade:12,at:1}),
    phase("rev-lance-B","ray",0,"lance",{cue:"beam"}),
    phase("rev-strike-B","t",6,"strike",{cue:"beam"}),
  ]),
  wall(stone,"Muro di pietra",5,[
    ...[0,1,2,3,4].map(i=>strip("ridge"+i+"-A",2,"ridge"+i,posed)),
    strip("gap-A",2,"gap",{cue:"gap"}),
  ]),
  wall(hedge,"Muro di spine",6,[
    strip("hedge-A",12,"hedge",posed),
    foot("torus-A","ring"),
    phase("rev-step-A","t",0,"step",{cue:"step"}),
  ]),
  wall(pillars,"Ossa della Terra",6,[
    foot("spire1-A","spire0"),foot("spire-A","spire1"),foot("spire2-A","spire2"),
    foot("talus-A","rubble"),
  ]),
  wall(quake,"Terremoto",8,[
    foot("fault-A","fault"),
    phase("rev-after-A","area",31,"dust",{fade:16}),
    strip("chasm-A",40,"fissure",posed),
  ]),
];

const ms = f=>f*1000/30;
const point = p=>Number.isFinite(p?.x) && Number.isFinite(p?.y);
const mid = (a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const axisLength = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function revWallsSample(id,target) {
  return { wallStudio:true, subject:target?.id || target };
}

export function revWallsLayers({ score,effects,mode,dpi,gridScale,source,targets=[],facts={},preview,zoneId }) {
  if (mode==="end") return [];
  const mult=Number(gridScale?.multiplier);
  const cell=mult>0 ? dpi*(/^m/i.test(gridScale.unit) ? 1.5 : 5)/mult : dpi;
  if (!(cell>0)) return [];
  const layers=[];
  const base=(rule,extra={})=>{
    const f=score.phases.find(p=>p.rule===rule);
    const persistent=f.phase==="loop";
    return {
      effectId:f.id,effect:effects[f.id],delay:facts.restoring ? 0 : ms(f.at),persistent,
      layer:"DRAWING",anchor:"wall",quiet:true,scale:1,
      attachedTo:persistent && zoneId ? "zone" : "",
      ...(persistent ? {fadeOutMs:ms(7)} : {oneShot:true}),
      ...(f.hold ? {hold:true,restored:!!facts.restoring} : {}),
      ...extra,
    };
  };
  const circle=(rule,center,size=cell,extra={})=>{
    if (point(center) && size>0) layers.push({...base(rule),kind:"circle",center,radius:size/2,...extra});
  };
  const line=(rule,axis,extra={})=>{
    if (point(axis?.start) && point(axis.end) && axisLength(axis.start,axis.end)>0)
      layers.push({...base(rule),kind:"target",source:axis.start,destination:axis.end,scaleY:cell/dpi,...extra});
  };

  if (facts.cue) {
    if (facts.restoring) return [];
    if (score.id===stone && facts.cue==="gap") {
      // A broken segment has already been removed. The committed former
      // endpoints are the source; do not attach the burst to a missing zone.
      const a=preview?.start, b=preview?.end;
      if (point(a) && point(b)) {
        const size=axisLength(a,b);
        const film=base("gap");
        const variant=film.effect.variants[0];
        const effect={...film.effect,variants:[{...variant,anchorX:variant.width/2}]};
        circle("gap",mid(a,b),size/2,{effect,rotation:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI});
      }
    }
    if (score.id===light && facts.cue==="beam") {
      const t=targets[0], a=facts.lightOrigin;
      if (!t?.id || !point(a) || !point(t.center) || typeof facts.hit!=="boolean") return [];
      const b=facts.hit ? t.center : { x:t.center.x+.6*cell,y:t.center.y };
      line("lance",{start:a,end:b},{anchor:"area",layer:"ATTACHMENT",targetId:t.id});
      if (facts.hit) circle("strike",t.center,cell,{targetId:t.id,anchor:"target",layer:"ATTACHMENT",offsetMs:ms(4),duration:ms(26)});
    }
    if (score.id===hedge && facts.cue==="step") for (const t of targets)
      if (t.id) circle("step",t.center,cell,{anchor:"target",targetId:t.id,layer:"ATTACHMENT"});
    return layers;
  }

  const part=facts.wallPart, i=Math.max(0,(Number(facts.wallIndex)||1)-1);
  // A segment cannot be inferred from the wall outline. The synthetic
  // studio example is the only path which does not require a live zone.
  if (facts.wallStudio) {
    const center=targets[0]?.center || source || {x:0,y:0};
    const along=n=>({x:center.x+cell*n,y:center.y});
    if (score.id===stone) {
      for (let j=0;j<5;j++) line("ridge"+j,{start:along(2*j-5),end:along(2*j-3)});
      return layers;
    }
    if (score.id===pillars) {
      for(let j=0;j<3;j++) circle("spire"+j,along(j*2-2));
      return layers;
    }
    preview=score.id===quake ? {type:"circle",start:center} : {type:"line",start:along(-6),end:along(6)};
  } else if (!zoneId) return [];
  const a=preview?.start,b=preview?.end;
  if (!point(a)) return [];
  if (score.id===stone && part==="panel" && point(b)) {
    const thin=axisLength(a,b)>3*cell;
    line("ridge"+(i%5),preview,{revWall:true,scaleY:cell/dpi*(thin ? .5 : 1)});
  } else if (score.id===pillars && part==="pillar" && point(b)) {
    circle("spire"+(i%3),mid(a,b),cell,{ revWall:true,mirror:i%6>=3,
      lift:targets.map(t=>t.id),delay:facts.restoring ? 0 : ms(1+i) });
  } else if (score.id===pillars && part==="rubble") {
    circle("rubble",a,cell,{revWall:true});
  } else if (score.id===quake && part==="fissure") {
    line("fissure",preview,{revWall:true});
  } else if (score.id===quake && preview.type==="circle") {
    circle("fault",a);
    circle("dust",a);
  } else if (score.id===hedge && preview.type==="line") {
    line("hedge",wallAxis(preview,cell));
  } else if (score.id===hedge && preview.type==="circle") {
    circle("ring",a,preview.radius>0 ? preview.radius/2 : cell);
  } else if (score.id===light && preview.type==="line") {
    const axis=wallAxis({...preview,widthAnchor:"edge"},cell);
    if (axis) line("curtain",axis,{curtain:{ ...axis,cell,unit:12*dpi }});
  }
  return layers;
}
