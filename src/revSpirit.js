import { phase, spell } from "./cataloguePhases.js";

export const DRAGON = "xanathar-drago-illusorio";
export const MIRROR = "mirror-image";
export const SHADOW = "tasha-evoca-bestia-dombra";
const breaths = { fuoco:"fire", freddo:"cold", fulmine:"lightning", acido:"acid", veleno:"poison", necrotici:"necrotic" };
const rev = (clip, anchor, at, rule, options={}) => phase("rev-"+clip,anchor,at,rule,options);

// Shadow 016 A is a linked CHARACTER, unlike the dragon (a PROP owned by
// the spell). No visual for despair or fear until those forms are approved.
export const shadowScore = spell(SHADOW,"Evoca Bestia d'Ombra",3,[
  rev("birth-A","t",0,"arrival",{cue:"arrival"}),
  rev("claw-A","t",0,"attack",{cue:"attack"}),
  rev("howl-A","t",0,"howl",{cue:"howl",below:true}),
  rev("depart-A","t",0,"departure",{cue:"departure",below:true,phase:"end"}),
],{ rev:"Spirit",summon:true,concentration:true,forms:[{id:"fury",name:"Furia"}],footprint:1 });

export const revSpiritScores = [
  shadowScore,
  spell(MIRROR,"Immagine speculare",2,[
    rev("old-split-A","c",0,"split",{opacity:.39}),
    rev("old-silver-A","copy",4,"copy",{opacity:.63,fade:14}),
    rev("old-break-A","copy",0,"loss"),
  ],{ rev:"Spirit",selfOnly:true,variant:"R",casterOnly:true }),
  spell(DRAGON,"Drago Illusorio",8,[
    rev("old-veil-C","piece",0,"veil",{below:true}),
    rev("drake-C","piece",12,"body",{fade:22}),
    ...Object.values(breaths).map(type=>rev("old-"+type+"-A","cone",0,type,{cue:"breath"})),
    rev("old-unweave-C","piece",0,"depart",{phase:"end"}),
  ],{ rev:"Spirit",concentration:true,variant:"R",pointOnly:true }),
];

export function revSpiritSample(id,target) {
  return id === SHADOW ? { previewSpirit:true, cue:"arrival", summon:{ id:target?.id, form:"fury" } }
    : {previewSpirit:true};
}

const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const cellAt = (dpi,grid) => grid?.multiplier > 0 ? dpi*(/^m/i.test(grid.unit)?1.5:5)/grid.multiplier : dpi;

export function spiritLayer(score,effects,rule,center,unit,extra={}) {
  const part=score.phases.find(p=>p.rule===rule);
  if (!part || !valid(center) || !(unit>0)) return null;
  const persistent=part.phase==="loop";
  return {effectId:part.id,effect:effects[part.id],kind:"circle",radius:unit/2,center,scale:1,
    delay:part.at*1000/30,persistent,oneShot:!persistent,anchor:"area",attachedTo:"",
    layer:part.below?"DRAWING":"ATTACHMENT",...(part.opacity!=null?{opacity:part.opacity}:{}),...extra};
}

// The action has already validated its origin at the edge of the dragon.
// The movie's 120 px inset (3 squares) is part of the compiled anchor.
export function dragonBreath(payload,placement,mutation,commandId) {
  if (payload?.spellId!==DRAGON || payload.actionId!=="illusory-dragon-breath"
    || !payload.zoneItemId || !payload.instanceId || !payload.casterId || mutation?.status!=="applied"
    || mutation.stale || mutation.duplicate || !valid(placement?.start) || !valid(placement?.end)) return;
  const type=breaths[payload.action?.damage?.type] || payload.castContext?.choice;
  if (!Object.values(breaths).includes(type)) return;
  const key=commandId || mutation.commandId;
  if (!key) return;
  return {spellId:DRAGON,casterId:payload.casterId,targetIds:[payload.zoneItemId],zoneId:payload.zoneItemId,
    preview:placement,persistent:false,eventId:key,placementChoice:type,facts:{cue:"breath"}};
}

export function revSpiritLayers(input) {
  const {score,effects,dpi,gridScale,source,diameter,casterId,mode,targets,preview,choice,facts={}}=input;
  const unit=cellAt(dpi,gridScale), token=targets?.[0];
  const layer=(...args)=>spiritLayer(score,effects,...args);
  if (score.id===SHADOW) {
    const {summon,cue,outcomes}=facts;
    if (facts.restoring || !token?.id || !casterId || !valid(token.center)
      || !summon?.id || summon.form!=="fury" || targets.length!==1
      || (mode==="end")!==(cue==="departure")) return [];
    if (cue==="arrival" || cue==="departure") {
      if (summon.id!==token.id || casterId===token.id) return [];
    } else if (cue==="attack") {
      if (casterId!==summon.id || token.id===casterId || !["hit","critical"].includes(outcomes?.[token.id])) return [];
    } else if (cue==="howl") {
      if (casterId!==summon.id || token.id!==summon.id) return [];
    } else return [];
    return [layer(cue,token.center,unit,{targetId:token.id})].filter(Boolean);
  }
  if (score.id===DRAGON && facts.cue==="depart" && mode==="end" && valid(preview?.start))
    return [layer("depart",preview.start,unit)];
  if (score.id===DRAGON && facts.cue==="breath" && mode==="start" && !facts.restoring) {
    if (!Object.values(breaths).includes(choice) || !valid(preview?.start) || !valid(preview?.end)) return [];
    const {start,end}=preview;
    const dx=end.x-start.x,dy=end.y-start.y;
    if (Math.hypot(dx,dy)<1) return [];
    return [layer(choice,start,unit,{rotation:Math.atan2(dy,dx)*180/Math.PI})];
  }
  // Real copies and bodies come only from the live spell or the created
  // board piece, never from a cast packet or a target of the fear save.
  if (!facts.previewSpirit) return [];
  if (score.id===DRAGON) {
    const center=token?.center || source;
    return (mode==="end" ? ["depart"] : ["veil","body"]).map(rule=>layer(rule,center,unit)).filter(Boolean);
  }
  if (score.id!==MIRROR || !valid(source) || mode==="end") return [];
  const size=diameter || unit;
  return [layer("split",source,size),...[1,2,3].map(copy=>layer("copy",source,size,{
    orbit:{degrees:(copy-1)*120-130,speed:360*30/125,radius:.843*size},offsetMs:copy*500,
  }))];
}
