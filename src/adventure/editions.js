import { fragments,fold } from "./import.js";

export const identity = row => row.native ? "id:" + row.native : "path:" + JSON.stringify([...row.trail,row.title].map(fold));

export function occurrences(rows) {
  const result = new Map();
  for (const row of rows) {
    const key = identity(row);
    result.set(key, result.has(key) ? null : row);
  }
  return result;
}

const content=({line,...block})=>block;

// Identity says where the notes belong. Carrying a decision needs more:
// a unique ID, the same context and source, the same ordered interpretation
// and explicit consent. Line numbers may shift after an unrelated insertion.
const meaning=row=>JSON.stringify([row.trail,row.title,row.depth,row.code,row.native,
  row.blocks.map(content)]);

export function compareEditions(before,after) {
  const prior=new Map(before.rows.map((r,i)=>[r.id,i]));
  const same=new Set(),changed=[],added=[];
  const was=occurrences(before.rows),now=occurrences(after.rows);
  const readable=before.format===after.format && after.format!=="pdf";
  const old=readable && fragments(before.text,before.format);
  const next=readable && fragments(after.text,after.format);
  for (const [j,b] of after.rows.entries()) {
    const i=prior.get(b.id);
    if (i==null) {added.push(b);continue;}
    const a=before.rows[i];
    prior.delete(b.id);
    const key=identity(b);
    if (readable && was.get(key)===a && now.get(key)===b && meaning(a)===meaning(b)) {
      const raw=old(a,before.rows[i+1]);
      if (raw!=null && raw===next(b,after.rows[j+1])) {
        same.add(b.id);
        continue;
      }
    }
    changed.push({a,b});
  }
  return {same,changed,added,removed:[...prior.values()].map(i=>before.rows[i])};
}

// Rebuild the approval chain from verified originals at load/restore, never
// from a list of IDs supplied in a backup. A changed intermediate edition
// breaks the chain even if a later author restores the same sentence.
export function priorEditions(book,parsed,sources) {
  const prior=new Map();
  const byDigest=new Map(book.editions.map(v=>[v.digest,v]));
  const image=v=>({format:v.format,text:sources[v.digest],
    rows:parsed.get(v.digest).map((row,i)=>({...row,id:v.ids[i]}))});
  let current=byDigest.get(book.head);
  const seen=new Set();
  while (current?.carry && !seen.has(current.digest)) {
    seen.add(current.digest);
    const previous=byDigest.get(current.parent);
    if (!previous) break;
    const {same}=compareEditions(image(previous),image(current));
    for (const id of same) {
      const list=prior.get(id)??[];
      if ((list.at(-1)??book.head)!==current.digest) continue;
      list.push(previous.digest);
      prior.set(id,list);
    }
    current=previous;
  }
  return prior;
}

export const accepts=(row,digest)=>typeof row==="string" ? row===digest :
  !!row && !row.old && (row.digest===digest || !!row.prior?.includes(digest));

// An adapted paragraph remains editable independently per edition. Copy
// only the user's overrides at confirmation. Source blocks stay immutable.
export function carryEdits(state,catalog,parent) {
  for (const row of catalog.current) {
    const notes=state.cards[row.id]?.readings;
    if (!notes || row.prior?.[0]!==parent) continue;
    for (const [key,value] of Object.entries(notes)) if (key.startsWith(parent+":")) {
      notes[row.digest+key.slice(parent.length)]=structuredClone(value);
    }
  }
}

// Describe the differing span, rather than reporting a replacement when
// the old paragraph has only moved. The UI shows its first paragraph.
export function firstChange(before,after) {
  const match=(a,b)=>a.text===b.text && a.kind===b.kind;
  let index=0,tail=0;
  const n=Math.min(before.length,after.length);
  while (index<n && match(before[index],after[index])) index++;
  while (index+tail<n && match(before.at(-1-tail),after.at(-1-tail))) tail++;
  return {index,removed:before.length-index-tail,added:after.length-index-tail};
}

export function reviewBlock(ws,row,digest,position) {
  const edition=row.book.editions.find(e=>e.digest===digest);
  const old=ws.parsed.get(digest)?.[edition?.ids.indexOf(row.id)]?.blocks[position];
  const matches=[];
  if (old && !row.old && row.book.enabled && edition.format!=="pdf" &&
      row.book.editions.find(v=>v.digest===row.digest)?.format===edition.format) {
    const key=JSON.stringify(content(old));
    for (const [i,b] of row.blocks.entries()) if (b.kind===old.kind && b.text===old.text && JSON.stringify(content(b))===key)
      matches.push(i);
  }
  return {old,index:matches.length===1?matches[0]:-1};
}
