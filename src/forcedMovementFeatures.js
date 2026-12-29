import { ID } from "./constants.js";
import { appendPush, samePlace } from "./spellPushCore.js";
import { initiativeTurnMarkOrdinal } from "./turnBoundaryCore.js";
import { tokenCells } from "./tokenCellsCore.js";

const key=ID+"/meta";
export const TRAIT_FIELD="forcedMovementTraits";
export const pushTraits={
  gem:"Dono del drago di gemme",
  shield:"Scudo respingente",
  guardian:"Armatura perfetta · Guardiano",
  gravity:"Pozzo gravitazionale",
  cannon:"Balista di forza · token del cannone",
};
export const hasTrait=(item,id)=>item?.metadata?.[key]?.[TRAIT_FIELD]?.[id]===true;
const within=(distance,max)=>Number.isFinite(distance) && distance<=max;
const strength=(actor,cost)=>({prompt:cost+" · "+(actor.name || "TS Forza"),accept:"TS Forza fallito"});

// The matching attack/transaction supplies the actual outcomes. Merely owning a
// feature must never move a target or spend the user's reaction.
export function offerMovement(patches,{source,item,event,hit=false,melee=false,spell=false,failed=false,
  damaged=false,horns=false,distance=null,cannon=false}) {
  if (!event || !source?.position || !item?.position || source.id===item.id) return;
  function add(id,target,actor,meters,mode,decision,title=pushTraits[id],optional=true) {
    if (["shield","gem"].includes(id)) decision.exclusive=event+":"+actor.id;
    appendPush(patches,{item:target,origin:actor.position,spellId:id,event:event+":"+id+":"+actor.id,
      title,distance:meters,mode,decision,optional});
  }
  if (spell && hasTrait(source,"gravity"))
    add("gravity",item,source,1.5,"free",hit || failed ? null : {prompt:"Solo se consenziente",accept:"Consenziente"});
  if (hit && cannon && hasTrait(source,"cannon"))
    add("cannon",item,source,1.5,"away",null,"Cannone mistico · Balista");
  if (hit && melee && horns && within(distance,1.5) && tokenCells(item)<=(tokenCells(source)||1)+1)
    add("horns",item,source,3,"away",strength(source,"Bonus dopo Attacco"),"Corna martellanti");
  if (hit && melee && hasTrait(item,"shield"))
    add("shield",source,item,4.5,"away",{prompt:"Reazione · "+item.name,accept:"Usa scudo"},undefined,false);
  if (damaged && hasTrait(item,"gem") && within(distance,3))
    add("gem",source,item,3,"away",strength(item,"Reazione"));
}

export function guardianOffers(patches,{items,item,event,distance}) {
  if (!item?.position || tokenCells(item)>3) return;
  for (const actor of items) {
    if (actor.id===item.id || !hasTrait(actor,"guardian") || !within(distance(actor,item),9)) continue;
    appendPush(patches,{item,event:event+":guardian:"+actor.id,spellId:"guardian",title:pushTraits.guardian,
      origin:actor.position,mode:"pull",distance:7.5,optional:true,decision:strength(actor,"Reazione")});
  }
}

export function whirlpoolMovement(patches,items,area,event) {
  const center=area?.origin;
  if (!center || !(area.radius>0)) return;
  const targets=items.filter(t=>t.layer==="CHARACTER" && !t.attachedTo && t.position &&
    Math.hypot(t.position.x-center.x,t.position.y-center.y)<=area.radius+1e-6);
  waterMovement(patches,{whirlpool:true,targets,center,event});
}

export function tsunamiMovement(patches,{area,zone,byId,ids,previous,runtime,order,actor,turn}) {
  if (zone.role!=="root" || zone.spellId!=="phb2014-tsunami" || !previous.initialized || !previous.turnMark
    || !actor || actor!==zone.casterId || !area.centerOrigin || !area.centerEnd
    || initiativeTurnMarkOrdinal(runtime.turnMark,order)<=initiativeTurnMarkOrdinal(previous.turnMark,order)) return;
  const center={x:(area.centerOrigin.x+area.centerEnd.x)/2,y:(area.centerOrigin.y+area.centerEnd.y)/2};
  waterMovement(patches,{targets:ids.map(id=>byId.get(id)),center,
    caster:byId.get(zone.casterId),event:zone.instanceId+":wave:"+turn});
}

function waterMovement(patches,{whirlpool=false,targets,center,caster,event}) {
  if (!center || !event) return;
  const direction=(caster?.position && {x:center.x-caster.position.x,y:center.y-caster.position.y});
  const affected=targets.filter(t=>t?.position && (!whirlpool || !samePlace(center,t.position)));
  affected.forEach((item,index)=>appendPush(patches,{item,event,index,total:affected.length,
    ...(whirlpool ? {spellId:"control-water",title:"Controllare acqua · Vortice",origin:center,mode:"center",distance:3,
      decision:{prompt:"Entro 7,5 m · indipendente dal TS",accept:"In acqua"}}
    : {spellId:"phb2014-tsunami",title:"Tsunami",mode:"line",axis:direction,distance:15})}));
}
