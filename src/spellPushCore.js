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

// Written by the save's existing coordinator. Geometry belongs to that save, even if the
// caster moves, concentration ends or the line is rotated before the GM resolves a step.
export function pushPatches({spellId, caster, failedIds, items, eventId, trigger, roots=[], now=Date.now()}) {
  const wind = spellId === "gust-of-wind";
  if (wind ? trigger?.triggerId !== "gust-of-wind-save-on-turn-start" : spellId !== "thunderwave" || trigger) return [];
  const event = wind ? trigger.activationId || trigger.id || eventId : eventId;
  if (!event || !failedIds?.length) return [];
  const root = wind && roots.find(item => item.id === trigger.zoneItemId ||
    (!trigger.zoneItemId && item.metadata?.[ID+"/spellStaticZone"]?.instanceId === trigger.instanceId));
  const area = root?.metadata?.[ID+"/aoeArea"] || root?.metadata?.[ID+"/spellStaticZone"]?.geometry;
  const axis = point(area?.start) && point(area?.end) ? delta(area.start,area.end) : null;
  const ids = [...new Set(failedIds)].filter(id => id && id !== caster?.id);
  return ids.flatMap((id,index) => {
    const item = items.find(i=>i.id===id);
    if (!point(item?.position)) return [];
    const old = requests(item);
    if (old.some(p=>p.event===event)) return [];
    const meta = item.metadata?.[metaKey] || {};
    const expected = Object.hasOwn(meta,PUSH_FIELD) ? {present:true,value:meta[PUSH_FIELD]} : {present:false};
    const remaining = wind ? 4.5 : 3;
    const push = {spellId,event,target:id,index,total:ids.length,at:now,remaining,diagonals:0,
      position:{...item.position}, axis:wind ? axis : point(caster?.position) ? delta(caster.position,item.position) : null};
    return [{id,fields:{[PUSH_FIELD]:{expected,value:[...old,push]}}}];
  });
}

export function pushQueue(items) {
  return items.flatMap(item => {
    const [push] = requests(item);
    return push ? [{item,push}] : [];
  }).sort((a,b)=>a.push.at-b.push.at || a.push.index-b.push.index);
}

export const pushTitle = push => push.spellId === "thunderwave" ? "Onda tonante" : "Folata di vento";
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
  const axis = push.axis;
  const line = push.spellId === "gust-of-wind";
  const length = point(axis) ? Math.hypot(axis.x,axis.y) : 0;
  // Rasterise the original line from the initial square, so oblique winds don't drift.
  const extent = length && Math.max(Math.abs(axis.x),Math.abs(axis.y));
  const n = (push.steps || 0)+1;
  const next = v => Math.round(v*n/extent)-Math.round(v*(n-1)/extent);
  const choices = directions.map(([icon,x,y,glyph,title])=>{
    const diagonal = !!(x*y);
    const cost = stepCost(grid,diagonal,push.diagonals);
    const score = length ? (axis.x*x+axis.y*y)/Math.hypot(x,y) : 0;
    const valid = length && (line ? x===next(axis.x) && y===next(axis.y)
      : score>0 && Math.max(Math.abs(axis.x+x*grid.dpi),Math.abs(axis.y+y*grid.dpi))>extent);
    const disabled = !samePlace(push.position,item.position) || cost>push.remaining+1e-8 || (!valid&&!free);
    return {icon,x,y,glyph,title,disabled,cost,score:valid ? score : -Infinity};
  });
  const best = choices.filter(c=>!c.disabled && Number.isFinite(c.score)).sort((a,b)=>b.score-a.score)[0];
  return choices.map(c=>({...c,suggested:c===best}));
}

export function pushTransition(row,action,grid,free=false) {
  const {item,push} = row;
  let position = item.position;
  const queue = requests(item).slice(1);
  if (action !== "stop" && action !== "manual") {
    const step = pushChoices(row,grid,free).find(c=>c.icon===action && !c.disabled);
    if (!step) throw new Error("Passo non più disponibile.");
    const dx=step.x*grid.dpi, dy=step.y*grid.dpi;
    position = {x:position.x+dx,y:position.y+dy};
    const remaining=push.remaining-step.cost;
    if (remaining>1e-8) queue.unshift({...push,remaining,position,last:action,steps:(push.steps||0)+1,
      diagonals:push.diagonals+Number(!!(dx*dy)),
      axis:push.spellId==="thunderwave" && push.axis ? {x:push.axis.x+dx,y:push.axis.y+dy} : push.axis});
    // Two effects can be waiting on one token. Carry the starting square forward.
    for (let i=remaining>1e-8 ? 1 : 0; i<queue.length; i++) {
      const other=queue[i];
      if (samePlace(other.position,item.position)) queue[i]={...other,position,
        axis:other.spellId==="thunderwave" && other.axis ? {x:other.axis.x+dx,y:other.axis.y+dy} : other.axis};
    }
  }
  const meta = {...item.metadata[metaKey]};
  if (queue.length) meta[PUSH_FIELD]=queue;
  else delete meta[PUSH_FIELD];
  return {...item,position,metadata:{...item.metadata,[metaKey]:meta}};
}
