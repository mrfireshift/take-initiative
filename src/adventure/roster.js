import { fold } from "./import.js";

// Advisory only. A matching stat block or a translated name is not proof
// of identity. Never adopt, heal, remove or move the existing piece.
export function knownPieces(models,items) {
  const values=models.map(m=>({
    ref:fold(m.ref||""),
    labels:new Set([m.name,...m.names??[],m.ref?.split("|")[0],m.originRef?.split("|")[0]].filter(Boolean).map(fold)),
  }));
  const present=[];
  for (const item of items) {
    if (item.attitude && item.attitude!=="enemy") continue;
    const ref=fold(item.ref||""),name=fold(item.name||"");
    const exact=!!ref && values.some(m=>m.ref===ref);
    if (exact || values.some(m=>m.labels.has(name) || m.labels.has(ref.split("|")[0])))
      present.push({...item,exact});
  }
  return present;
}

// When the party size changes the table determines quantities and membership.
// Keep only decisions tied to a single unambiguous row of this same table.
export function reapplyTable(previous,next) {
  const same=(a,b)=>a.name===b.name && a.book===b.book;
  return next.map(row=>{
    const candidates=previous.filter(m=>same(m,row));
    if (candidates.length!==1 || next.filter(m=>same(m,row)).length!==1) return row;
    const old=candidates[0];
    return {...row,reserve:old.reserve,...(old.key?{key:old.key,stamp:old.stamp}:{}),...(old.size?{size:old.size}:{})};
  });
}
