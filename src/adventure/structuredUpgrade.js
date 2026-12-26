import { parseAdventure } from "./import.js";

// The first reader omitted nested passages. It persisted paragraph numbers,
// sometimes on a *different* section's card. Only the parser knows each old
// ordinal, even when two paragraphs have identical text. Rebase once in the
// in-memory draft, saved with the next ordinary versioned notebook write.
export function readStructured(text,edition,state) {
  if (edition.structure===2) return parseAdventure(text,"json");
  const positions=[];
  const rows=parseAdventure(text,"json",{positions});
  // A wrapper before the first heading could introduce a new outline row.
  // Never guess which of the existing UUIDs it would own.
  if (rows.length!==edition.ids.length) return parseAdventure(text,"json",{legacy:true});

  const lookup=new Map(edition.ids.map((id,i)=>[id,positions[i]]));
  const move=(id,index)=>{
    const next=lookup.get(id)?.[index];
    if (!Number.isInteger(next)) throw Error("Rimando a un brano mancante nell’edizione precedente.");
    return next;
  };
  const digest=edition.digest;
  for (const [id,card] of Object.entries(state.cards)) {
    if (card.readings && lookup.has(id)) {
      card.readings=Object.fromEntries(Object.entries(card.readings).map(([key,value])=>{
        if (!key.startsWith(digest+":")) return [key,value];
        return [digest+":"+move(id,Number(key.slice(digest.length+1))),value];
      }));
    }
    for (const ref of [...card.marks??[],...card.inserts??[]]) {
      if (ref.digest===digest) ref.index=move(ref.id,ref.index);
    }
    for (const ref of card.inserts??[]) {
      if (ref.edition===digest && ref.after!==-1) ref.after=move(ref.story,ref.after);
    }
    const plan=card.plan;
    if (plan?.digest===digest && plan.index!==-1) plan.index=move(plan.source,plan.index);
  }
  for (const ref of state.translation?.entries??[]) {
    if (ref.digest===digest && ref.index!==-1) ref.index=move(ref.id,ref.index);
  }
  edition.structure=2;
  return rows;
}
