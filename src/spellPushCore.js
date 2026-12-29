import { tokenCells } from "./tokenCellsCore.js";
import { ID } from "./constants.js";

export const PUSH_FIELD = "pendingSpellPushes";
export const PUSH_CHANNEL = ID + "/spell-push";
const metaKey = ID + "/meta";
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const delta = (a,b) => ({x:b.x-a.x,y:b.y-a.y});
const directions = [
  ["nw",-1,-1,"↖","Nord-ovest"], ["n",0,-1,"↑","Nord"], ["ne",1,-1,"↗","Nord-est"],
  ["w",-1,0,"←","Ovest"], ["e",1,0,"→","Est"],
  ["sw",-1,1,"↙","Sud-ovest"], ["s",0,1,"↓","Sud"], ["se",1,1,"↘","Sud-est"],
];

function requests(item) {
  const values = item.metadata?.[metaKey]?.[PUSH_FIELD];
  return Array.isArray(values) ? values.filter(p => p?.target === item.id && p.event && p.remaining > 0) : [];
}

// Distances in metres. Only the owner of the actual save/hit/contest queues a movement.
const rules = {
  thunderwave: ["Onda tonante",3,"away"],
  "gust-of-wind": ["Folata di vento",4.5,"line"],
  "xanathar-diavoletto-di-polvere": ["Diavoletto di polvere",3,"away"],
  "xanathar-maelstrom": ["Maelstrom",3,"center"],
  "xanathar-folata": ["Folata",1.5,"away",true,1],
  "xanathar-infestazione": ["Infestazione",1.5,"cardinal"],
  "xanathar-investitura-del-vento": ["Investitura del vento",3,"away",true,2],
  "phb2014-frusta-di-spine": ["Frusta di spine",3,"closer",true,2],
  "phb2014-punizione-tonante": ["Punizione tonante",3,"away",false,2],
  "phb2014-rampicante-afferrante": ["Rampicante afferrante",6,"pull"],
  "tasha-lenza-elettrizzante": ["Lenza elettrizzante",3,"pull",true],
  "arcane-hand": ["Mano possente",0,"free",true],
  telekinesis: ["Telecinesi",9,"free",true,3],
};
const saves = {
  "gust-of-wind":"gust-of-wind-save-on-turn-start",
  "xanathar-diavoletto-di-polvere":"dust-devil-save-on-turn-end",
  "xanathar-maelstrom":"maelstrom-save-on-turn-start",
};
const actions = {
  "phb2014-rampicante-afferrante":"grasping-vine-lash",
  "xanathar-investitura-del-vento":"wind-investiture-gust",
  "arcane-hand":"arcane-hand-forceful",
  telekinesis:"contest",
};

export function appendPush(patches,{item,spellId,event,origin,axis,title,distance,mode,optional,maxCells,
  index=0,total=1,now=Date.now(),direction,decision}) {
  const [name,limit,kind,upTo=false,size]=rules[spellId] || [];
  const remaining=distance ?? limit;
  if (!event || !point(item?.position) || !(remaining>0 && Number.isFinite(remaining))
    || tokenCells(item)>(maxCells ?? size ?? Infinity)) return;
  const id=item.id;
  const patch=patches.find(p=>p.id===id && p.fields?.[PUSH_FIELD]);
  const old=patch?.fields[PUSH_FIELD].value || requests(item);
  if (old.some(p=>p.event===event)) return;
  const meta=item.metadata?.[metaKey] || {};
  const expected=Object.hasOwn(meta,PUSH_FIELD) ? {present:true,value:meta[PUSH_FIELD]} : {present:false};
  const push={spellId,title:title || name,mode:mode || kind,optional:optional ?? upTo,event,target:id,index,total,
    ...(decision ? {decision} : {}),at:now,initial:remaining,remaining,diagonals:0,position:{...item.position},
    axis:axis ?? (point(origin) ? delta(origin,item.position) : null),...(direction ? {direction} : {})};
  if (patch) patch.fields[PUSH_FIELD].value.push(push);
  else patches.push({id,fields:{[PUSH_FIELD]:{expected,value:[...old,push]}}});
}

// A zone's position is a translation from basePosition. A square is described
// by opposite corners, while a circle starts at its centre.
export function pushOrigin(root,preview=null) {
  const shape=root?.metadata?.[ID+"/aoeArea"];
  const area=preview || shape || root?.metadata?.[ID+"/spellStaticZone"]?.geometry;
  if (!area) return root?.position;
  const {start,end}=area;
  const center=point(area.center) ? area.center
    : (preview || area.type==="square") && point(start) && point(end)
      ? {x:(start.x+end.x)/2,y:(start.y+end.y)/2} : start;
  if (!point(center)) return root?.position;
  if (!shape || !point(root?.position)) return center;
  const base=point(shape.basePosition) ? shape.basePosition : {x:0,y:0};
  return {x:center.x+root.position.x-base.x,y:center.y+root.position.y-base.y};
}

export function pushPatches({spellId,caster,failedIds,items,eventId,trigger,roots=[],now=Date.now(),
  actionId,origin,distance,directionsById={}}) {
  if (!Object.hasOwn(rules,spellId) || saves[spellId]!==trigger?.triggerId || actions[spellId]!==actionId
    || (!!trigger !== !!saves[spellId])) return [];
  const event=trigger?.activationId || trigger?.id || eventId;
  const root=trigger && roots.find(item => item.id === trigger.zoneItemId ||
    (!trigger.zoneItemId && item.metadata?.[ID+"/spellStaticZone"]?.instanceId === trigger.instanceId));
  const area=root?.metadata?.[ID+"/aoeArea"] || root?.metadata?.[ID+"/spellStaticZone"]?.geometry;
  const wind=spellId==="gust-of-wind";
  const axis=wind && point(area?.start) && point(area?.end) ? delta(area.start,area.end) : null;
  const source=trigger ? wind ? null : pushOrigin(root)
    : actionId ? origin : caster?.position;
  const ids=[...new Set(failedIds)].filter(id=>id && (id!==caster?.id || !!trigger || !!actionId));
  const patches=[];
  ids.forEach((id,index)=>appendPush(patches,{item:items.find(i=>i.id===id),spellId,event,origin:source,
    axis,distance,index,total:ids.length,now,direction:directionsById[id]}));
  return patches;
}

export function pushQueue(items) {
  return items.flatMap(item => {
    const [push] = requests(item);
    return push ? [{item,push}] : [];
  }).sort((a,b)=>a.push.at-b.push.at || a.push.index-b.push.index);
}

export const pushTitle = push => push.title || rules[push.spellId]?.[0] || "Movimento forzato";
const modeOf = push => push.mode || rules[push.spellId]?.[2];
const lineMode = push => ["straight","pull"].includes(modeOf(push));
const relative = push => ["away","closer","center","pull","straight"].includes(modeOf(push));
export const pushHint = push => ({
  pull:"Verso l’origine · linea retta",closer:"Verso l’origine",center:"Verso il centro",
  straight:"Spinta · linea retta",cardinal:push.direction?"Direzione del d4":"Scegli in base al d4",
  free:"Qualsiasi direzione",
})[modeOf(push)] || "";
export const meters = n => Number(n.toFixed(3)).toLocaleString("it-IT")+" m";
export const samePlace = (a,b) => point(a) && point(b) && Math.hypot(a.x-b.x,a.y-b.y)<0.001;

function stepCost(grid,diagonal,previous) {
  const factor = /^(ft|feet|foot|piedi|piede)\.?$/i.test(grid.unit) ? 0.3
    : /^(m|metri|meters?)\.?$/i.test(grid.unit) ? 1 : 0;
  if (grid.type !== "SQUARE" || !(grid.dpi>0) || !(grid.multiplier>0) || !factor) return Infinity;
  const cells = !diagonal ? 1 : grid.measurement === "EUCLIDEAN" ? Math.SQRT2
    : grid.measurement === "MANHATTAN" ? 2 : grid.measurement === "ALTERNATING" ? 1+previous%2 : 1;
  return grid.multiplier*factor*cells;
}

export function pushChoices({item,push},grid,free=false) {
  const mode=modeOf(push);
  const inward=["pull","closer","center"].includes(mode);
  const line=["line","pull","straight"].includes(mode);
  const axis=inward && push.axis ? {x:-push.axis.x,y:-push.axis.y} : push.axis;
  const length = point(axis) ? Math.hypot(axis.x,axis.y) : 0;
  // Rasterise the original line from the initial square, so oblique winds don't drift.
  const extent = length && Math.max(Math.abs(axis.x),Math.abs(axis.y));
  const n = (push.steps || 0)+1;
  const next = v => Math.round(v*n/extent)-Math.round(v*(n-1)/extent);
  const choices = directions.map(([icon,x,y,glyph,title])=>{
    const diagonal = !!(x*y);
    const cost = stepCost(grid,diagonal,push.diagonals);
    const score = length ? (axis.x*x+axis.y*y)/Math.hypot(x,y) : 0;
    const distance=length && Math.max(Math.abs(axis.x-x*grid.dpi),Math.abs(axis.y-y*grid.dpi));
    const valid=mode==="free" ? true : mode==="cardinal" ? !diagonal && (!push.direction || push.direction===icon)
      : length && (line ? x===next(axis.x) && y===next(axis.y)
        && (!inward || (push.steps||0)*grid.dpi+grid.dpi<extent)
      : inward ? distance<extent && (mode==="center" || distance>0)
      : score>0 && Math.max(Math.abs(axis.x+x*grid.dpi),Math.abs(axis.y+y*grid.dpi))>extent);
    const disabled = !!push.decision || !samePlace(push.position,item.position) || cost>push.remaining+1e-8 || (!valid&&!free);
    return {icon,x,y,glyph,title,disabled,cost,score:valid && mode!=="free" && (mode!=="cardinal" || push.direction) ? score : -Infinity};
  });
  const best = choices.filter(c=>!c.disabled && Number.isFinite(c.score)).sort((a,b)=>b.score-a.score)[0];
  return choices.map(c=>({...c,suggested:c===best}));
}

export function pushTransition(row,action,grid,free=false) {
  const {item,push} = row;
  let position = item.position;
  const queue = requests(item).slice(1);
  if (push.decision && action!=="stop") {
    if (action!=="accept" || !samePlace(push.position,item.position)) throw new Error("Conferma non disponibile.");
    const {decision,...accepted}=push;
    if (decision.exclusive) {
      for (let i=queue.length-1;i>=0;i--)
        if (queue[i].decision?.exclusive===decision.exclusive) queue.splice(i,1);
    }
    queue.unshift(accepted);
  } else if (action !== "stop" && action !== "manual") {
    const step = pushChoices(row,grid,free).find(c=>c.icon===action && !c.disabled);
    if (!step) throw new Error("Passo non più disponibile.");
    const dx=step.x*grid.dpi, dy=step.y*grid.dpi;
    position = {x:position.x+dx,y:position.y+dy};
    const remaining=push.remaining-step.cost;
    if (remaining>1e-8) queue.unshift({...push,remaining,position,last:action,steps:(push.steps||0)+1,
      diagonals:push.diagonals+Number(!!(dx*dy)),
      axis:!lineMode(push) && relative(push) && push.axis ? {x:push.axis.x+dx,y:push.axis.y+dy} : push.axis});
    // Two effects can be waiting on one token. Carry the starting square forward.
    for (let i=remaining>1e-8 ? 1 : 0; i<queue.length; i++) {
      const other=queue[i];
      if (samePlace(other.position,item.position)) queue[i]={...other,position,
        axis:relative(other) && other.axis ? {x:other.axis.x+dx,y:other.axis.y+dy} : other.axis};
    }
  }
  const meta = {...item.metadata[metaKey]};
  if (queue.length) meta[PUSH_FIELD]=queue;
  else delete meta[PUSH_FIELD];
  return {...item,position,metadata:{...item.metadata,[metaKey]:meta}};
}
