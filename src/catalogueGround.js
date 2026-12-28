// The last frame survives an instantaneous cast. The reference stays on the
// caster, without an extra creature, template, condition, timer or collision.
import { frostId } from "./catalogueFrost.js";
import { ID } from "./constants.js";

export const GROUND = "vfxGround";
const earth = "xanathar-eruzione-terrestre", stone = "xanathar-trasmutare-roccia";
const allowed = (id, variant) => id === earth || (id === stone && variant === "mud-to-rock")
  || (id === frostId && variant === "water");
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y) ? { x:p.x, y:p.y } : null;
const field = item => item?.metadata?.[ID + "/meta"]?.[GROUND];
const list = item => Array.isArray(field(item)) ? field(item) : [];
const identity = row => typeof row?.id === "string" && row.id.length > 0 && row.id.length <= 256;
const approved = row => identity(row) && allowed(row.spellId,row.choice) && point(row.start) && point(row.end);
const cells = row => row.spellId === earth ? 4 : 8;
const stencil = row => Array.isArray(row.cleared)
  ? [...new Set(row.cleared.filter(i => Number.isInteger(i) && i>=0 && i < cells(row)**2))].sort((a,b)=>a-b) : [];

function patch(item, value) {
  const prior = field(item);
  const expected = prior === undefined ? { present:false } : { present:true, value:prior };
  return { id:item.id, fields:{ [GROUND]:value.length ? {mode:"set",expected,value} : {mode:"delete",expected} } };
}

export function groundPatch(caster, context, choice = "") {
  const { spellId, lifecycleId:id, preview, zoneId } = context || {};
  if (!caster?.id || context?.casterId !== caster.id || zoneId || !allowed(spellId,choice)) return;
  const start = point(preview?.start), end = point(preview?.end) || start;
  const row = { id, spellId, choice, start, end, type:["square","rectangle"].includes(preview?.type) ? preview.type : "circle" };
  if (spellId === frostId) {
    if (!context.facts?.lake || typeof id !== "string" || !id.startsWith("frost:lake:")) return;
    row.frozenAt=context.facts.round;
  }
  if (!approved(row) || list(caster).some(old=>old?.id === id)) return;
  return patch(caster,[...list(caster),row]);
}

export function groundRemains(item,currentRound) {
  return list(item).filter(approved).filter(row => row.spellId !== frostId || !row.frozenAt
    || currentRound === undefined || (currentRound >= row.frozenAt && currentRound < row.frozenAt+10)).map(row => ({
    lifecycleId:row.id, casterId:item.id, spellId:row.spellId, targetIds:[],
    preview:{type:row.type,start:point(row.start),end:point(row.end)},placementChoice:row.choice,
    facts:{restoring:true,clearedCells:stencil(row),...(row.spellId === frostId ? {lake:true,frozenAt:row.frozenAt} : {})},
  }));
}

export function eraseGround(item, id, index) {
  const row = list(item).find(x=>x?.id===id);
  if (!approved(row) || (row.spellId === frostId && index !== undefined)) return;
  const indices = stencil(row), n = cells(row);
  if (index !== undefined && (!Number.isInteger(index) || index<0 || index>=n*n || indices.includes(index))) return;
  const keep = index !== undefined && indices.length+1<n*n;
  return patch(item, list(item).flatMap(x=>x!==row ? [x] :
    keep ? [{...row,cleared:[...indices,index]}] : []));
}

export function groundMask(id, indices) {
  if (!indices?.length || ![earth,stone].includes(id)) return;
  const row = { spellId:id,cleared:indices }, side = cells(row);
  const holes = stencil(row);
  if (holes.length) return { side, span:side===4 ? 7 : 10, holes };
}

export function groundSignature(items, owner, id) {
  const item = items.find(t=>t.id===owner);
  const row = list(item).find(x=>x?.id===id);
  return approved(row) ? stencil(row).join(",") : null;
}
