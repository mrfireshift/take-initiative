import { fold } from "./import.js";

// Receipts identify pieces, not their current position. Read floor assignments
// again on every click, including when a group has split since deployment.
export function receiptLocations(receipt,live,at,levels) {
  if (!at || receipt.scene!==at.scene) return [];
  const wanted=new Set(receipt.ids);
  const present=live.filter(token=>wanted.has(token.id));
  if (!levels) return present.length?[{floor:at.floor,label:at.level,items:present}]:[];
  return levels.floors.map(({id,name})=>({
    floor:id,label:name,items:present.filter(i=>(levels.items[i.id]??levels.ground)===id),
  })).filter(group=>group.items.length).sort((a,b)=>Number(b.floor===at.floor)-Number(a.floor===at.floor));
}

export function otherLevels(card,at) {
  if (!at?.floor) return [];
  const here=card?.locations?.filter(p=>!p.review && p.scene===at.scene)??[];
  return here.some(p=>p.floor===at.floor) ? [] : [...new Set(here.map(p=>p.level).filter(Boolean))];
}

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
