import { phase, spell } from "./cataloguePhases.js";
import { thornReel } from "./catalogueThornGuide.js";

export const whip="phb2014-frusta-di-spine", brood="xanathar-infestazione";
export const spray="poison-spray", burst="tasha-turbine-di-spade";
const gas=phase("thorn-spray-A","ray",0,"spray");
// Il fotogramma misura quattro caselle, fra mano e fronte ne corrono due.
gas.distance=2*gas.dpi;
const single={thorn:true,attempts:true,excludeSelf:true};

export const thornScores=[
  spell(whip,"Frusta di Spine",0,[
    phase("thorn-whip-A","shaft",0,"hit"),
    phase("thorn-hook-A","t",10,"hit"),
    phase("thorn-whiff-A","shaft",0,"miss"),
  ],{...single,attempt:true}),
  spell(brood,"Infestazione",0,[phase("thorn-brood-A","t",0,"failed")],single),
  spell(spray,"Spruzzo Velenoso",0,[gas],{...single,attempt:true}),
  spell(burst,"Turbine di Spade",0,[phase("thorn-blades-B","c",0,"cast")],
    {thorn:true,selfOnly:true,attempts:true}),
];

const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const hit=value=>value==="hit"||value==="critical";
const contacts=new Map(thornScores.map(s=>[s.phases[0].id,s.id]));

// Soltanto per l'orologio della console, prima dell'invio. I destinatari
// del riscontro restano quelli del danno già risolto, filtrati da impactBatch.
// Né gli ID delle vittime del Turbine né un secondo accento dell'uncino
// devono entrare nella pellicola pubblica.
export function thornContact(layer,targetIds) {
  const spell=contacts.get(layer?.effectId);
  if(!spell || !Array.isArray(targetIds))return layer;
  const struck=spell===burst ? targetIds : targetIds.filter(id=>id===layer.targetId);
  return {...layer,struck};
}

const ball=(p,common,center,cell,anchor,extra={})=>({...common(p),kind:"circle",center,
  radius:cell/2,anchor,attachedTo:anchor==="area"?"":anchor,...extra});

// Ogni braccio dei Gemelli ha un suo soggetto e un suo esito.
// Solo righe del lancio corrente. Nessun ciclo o finale alla rimozione.
export function thornLayers({score,effects,mode,source,casterId,targets=[],dpi,gridScale,facts={}}) {
  if(mode==="end" || facts.cue || facts.restoring || !casterId || !valid(source))return [];
  const g=Number(gridScale?.multiplier);
  const cell=g>0?dpi*(/^m/i.test(gridScale.unit)?1.5:5)/g:dpi;
  if(!(cell>0))return [];
  const [main,hook,miss]=score.phases;
  const common=p=>({effectId:p.id,effect:effects[p.id],delay:p.at*1000/30,
    persistent:false,layer:"ATTACHMENT",scale:1});
  if(score.id===burst)return [ball(main,common,source,cell,"caster")];
  const layers=[];
  for(const {id,center} of targets.slice(0,2)){
    if(!id || id===casterId || !valid(center))continue;
    const outcome=facts.outcomes?.[id];
    const step=facts.thornSteps?.[id];
    if(score.id===brood){
      // Trucchetto Potente può confermare danni anche sul TS riuscito.
      // In quel caso si vedono i parassiti senza alcun passo.
      if(outcome!=="failed" && !(outcome==="passed"&&facts.damaged?.includes(id)))continue;
      const move=outcome==="failed" && ["north","east","south","west"].includes(step);
      layers.push(ball(main,common,center,cell,"target",{targetId:id,
        ...(move?{thornStep:step,thornCell:cell,followPortrait:id}:{})}));
      continue;
    }
    const dx=center.x-source.x,dy=center.y-source.y,d=Math.hypot(dx,dy);
    if(d<1)continue;
    if(score.id===spray){
      if(outcome==="immune")continue;
      layers.push({...common(main),kind:"target",source,destination:center,attachedTo:"",
        targetId:id,scaleY:cell/dpi});
      continue;
    }
    const missed=outcome==="miss";
    if(score.id!==whip || !(missed || hit(outcome)))continue;
    // Sei caselle diagonali possono essere più di sei larghezze di
    // griglia. Proiezione isotropa del riferimento solo oltre l'asse
    // disponibile, senza mai stirare in orizzontale né cambiare scala
    // nel corso dell'azione. La punta del mancato è già fuori asse.
    const unit=Math.max(cell,d/6);
    const angle=Math.atan2(dy,dx)-(missed?Math.atan(.18/6):0);
    const origin={x:source.x+3*unit*Math.cos(angle),y:source.y+3*unit*Math.sin(angle)};
    const pull=!missed && (step===1||step===2) && d>=cell*(step+1)-.01 ? step : 0;
    const reel=thornReel(Math.min(6,d/unit),missed,pull*cell/unit);
    layers.push(ball(missed?miss:main,common,origin,unit,"area",{targetId:id,
      rotation:angle*180/Math.PI,reel,...(pull?{thornStep:pull,thornCell:cell,thornAt:center}:{})}));
    if(!missed)layers.push(ball(hook,common,center,cell,"target",{targetId:id,
      ...(pull?{followPortrait:id}:{})}));
  }
  return layers;
}
