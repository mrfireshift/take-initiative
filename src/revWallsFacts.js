import { ID } from "./constants.js";

export const light = "xanathar-muro-di-luce", stone = "wall-of-stone", hedge = "wall-of-thorns",
  pillars = "xanathar-ossa-della-terra", quake = "earthquake";
const shapes = new Map([[stone,["panel"]], [pillars,["pillar","rubble"]], [quake,["fissure"]]]);
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const at = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const length = ({ start:a,end:b }) => Math.hypot(a.x-b.x,a.y-b.y);

// The zone is shortened in place from either end. Its original visual preview
// can be longer than the gameplay area. Always use the current grid geometry.
export function revWallsLine(item,side) {
  const shape = item?.metadata?.[ID+"/aoeArea"];
  if (shape?.type !== "line" || !valid(shape.start) || !valid(shape.end) || !(length(shape)>0)) return null;
  const base = shape.basePosition || {x:0,y:0};
  const move = p => ({ x:p.x+(item.position?.x || 0)-base.x, y:p.y+(item.position?.y || 0)-base.y });
  const line = { type:"line", start:move(shape.start), end:move(shape.end), dpi:shape.dpi, widthAnchor:"edge" };
  if (!side) return line;
  // Reference origin at x=4.8 on a curtain from -6 to +6. Take the
  // ray from the segment consumed by this attack, before it disappears.
  const strip = wallAxis(line,shape.dpi);
  const fraction = Math.min(.5,1.2*shape.dpi/length(line));
  return at(strip.start,strip.end,side === "start" ? fraction : 1-fraction);
}

export function wallAxis(line,cell) {
  if (!valid(line?.start) || !valid(line.end) || !(length(line)>0)) return null;
  if (line.widthAnchor !== "edge") return {start:line.start,end:line.end};
  const {start:a,end:b} = line;
  const shift = p => ({x:p.x-(b.y-a.y)*cell/(2*length(line)),y:p.y+(b.x-a.x)*cell/(2*length(line))});
  return { start:shift(a), end:shift(b) };
}

// Keep the original decoder and loop while the wall loses two grid cells.
// Only a local IMAGE is transformed, never the committed area or actors.
export function resizeCurtain(local,entry,items,live) {
  const previous = entry.curtain;
  const line = revWallsLine(items.find(t=>t.id===entry.zoneId));
  if (!line) return;
  const next = wallAxis(line,previous.cell);
  if (!next || [next.start.x-previous.start.x,next.start.y-previous.start.y,
    next.end.x-previous.end.x,next.end.y-previous.end.y].every(x=>Math.abs(x)<.01)) return;
  const pose = { ...next,cell:previous.cell,unit:previous.unit };
  entry.curtain=pose;
  const start = performance.now();
  const active = () => live() && !entry.leaving && entry.curtain===pose;
  const draw = async () => {
    if (!active()) return;
    const t = Math.min(1,Math.max(0,(performance.now()-start)*.03 / 11));
    const u = t*t*(3-2*t);
    const a=at(previous.start,next.start,u), b=at(previous.end,next.end,u);
    try {
      await local.updateItems([entry.itemId],drafts=>{
        const item = drafts.find(t=>t.id===entry.itemId);
        if (!item || !active()) return;
        item.position=a;
        item.scale={...item.scale,x:Math.hypot(b.x-a.x,b.y-a.y)/pose.unit};
        item.rotation=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
      });
    } catch { return; }
    if (t<1 && active()) requestAnimationFrame(draw);
  };
  void draw();
}

export function revWallsBeam({payload,attackEntries=[],attackOutcome,ids=[],lightOrigin,commandId,sceneEpoch}) {
  const id = attackEntries[0]?.targetId || ids[0];
  const result = attackEntries[0]?.attackOutcome || attackOutcome;
  if (payload?.spellId!==light || !payload.casterId || !id || !commandId || !valid(lightOrigin) ||
    !["hit","miss","critical"].includes(result)) return null;
  return { spellId:light,casterId:payload.casterId,targetIds:[id],persistent:false,sceneEpoch,
    eventId:commandId+":beam", facts:{ cue:"beam", lightOrigin, hit:result!=="miss" } };
}

// Only a failed-save lift on this exact pillar may carry a portrait. A
// creature which walks onto a pillar later or leaves it never gets dragged.
function riders(items,zone) {
  const {start,end}=zone.geometry;
  const mid=at(start,end,.5);
  return items.filter(t=>{
    if (t?.layer!=="CHARACTER" || t.visible===false || !valid(t.position) ||
      Math.abs(t.position.x-mid.x)>Math.abs(start.x-end.x)*.5 ||
      Math.abs(t.position.y-mid.y)>Math.abs(start.y-end.y)*.5) return false;
    const state=t.metadata?.[ID+"/meta"]?.conditions;
    return (Array.isArray(state) ? state : Array.isArray(state?.instances) ? state.instances : []).some(c=>
      c?.effectId==="bones-of-the-earth-lifted" && c.active!==false &&
      c.parentEffectId===zone.parentInstanceId && (!c.sourceId || c.sourceId===zone.casterId));
  }).map(t=>t.id);
}

// A panel has a lifetime of its own. HP bars and the invisible spell
// container are not panels. The rubble is a *new* child of the same root.
function children(items,key) {
  const roots=new Map(), parts=[];
  for (const item of items) {
    const z=item?.metadata?.[key], kinds=shapes.get(z?.spellId);
    if (!kinds || !z.casterId || !item.id) continue;
    if (z.role==="root" && z.instanceId) roots.set(item.id,z);
    if (z.role==="subzone" && kinds.includes(z.childKind)) parts.push({item,z});
  }
  return parts.flatMap(({item,z})=>{
    const root=roots.get(z.parentZoneId), p=z.geometry;
    if (!root || root.spellId!==z.spellId || root.casterId!==z.casterId ||
      root.instanceId!==z.parentInstanceId || !valid(p?.start) || !valid(p.end)) return [];
    return [{ lifecycleId:"rev-wall:"+JSON.stringify([root.instanceId,item.id]),
      spellId:z.spellId, casterId:z.casterId, zoneId:item.id,
      preview:p,targetIds:z.childKind==="pillar" ? riders(items,z) : [],
      facts:{restoring:true,wallPart:z.childKind,wallIndex:z.childIndex} }];
  });
}

export function revWallsLifecycles(entries,items,key,enabled) {
  if (!key || !Array.isArray(items)) return entries;
  const main=entries.flatMap(row=>{
    if (row.spellId===stone || row.spellId===pillars) return [];
    if (![light,hedge,quake].includes(row.spellId)) return [row];
    if (!row.zoneId) return [];
    const current=row.spellId===light && revWallsLine(items.find(t=>t.id===row.zoneId));
    return [{...row,preview:current||row.preview,targetIds:[],facts:{restoring:true}}];
  });
  return [...main,...children(items,key).filter(row=>enabled(row.spellId))];
}

const index = rows => new Map(rows.filter(r=>r.facts?.wallPart).map(r=>[r.lifecycleId,JSON.stringify(r.targetIds)]));
export function revWallsObserver() {
  let epoch, known, seen;
  const fresh=new Set();
  function reset() { epoch=known=seen=null; fresh.clear(); }
  function observe(items,key,current,undo=false) {
    if (!Array.isArray(items)) return false;
    if (epoch!==current) { reset();epoch=current; }
    const next=index(children(items,key));
    let changed=false;
    for (const [id,targets] of next) {
      if (known?.get(id)!==targets) changed=true;
      if (undo) fresh.delete(id);
      else if (known && !known.has(id)) fresh.add(id);
    }
    for (const id of known?.keys() || []) if (!next.has(id)) { fresh.delete(id);changed=true; }
    known=next;
    return changed;
  }
  function reconcile(live,shown,current) {
    if (epoch!==current) { reset();epoch=current; }
    const next=index(live);
    const stale=[];
    for (const id of shown.keys()) if (id.startsWith("rev-wall:") &&
      (!next.has(id) || (seen?.has(id) && seen.get(id)!==next.get(id)))) {
      stale.push({id,quiet:true,refresh:true});
    }
    for (const row of live) if (fresh.delete(row.lifecycleId)) row.facts={...row.facts,restoring:false};
    known ||= next;
    seen=next;
    return stale;
  }
  return {reset,observe,reconcile};
}
