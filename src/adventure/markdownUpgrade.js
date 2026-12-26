import { parseAdventure } from "./import.js";

function sameSlot(a,b) {
  const clean=({text,kind,...rest})=>JSON.stringify(rest);
  if(!a || !b || clean(a)!==clean(b))return false;
  if(a.kind===b.kind && a.text===b.text)return true;
  if(a.kind==="story" && b.kind==="figure" && a.text===b.text)return true;
  return a.kind==="stats" && b.kind==="stats" && a.text.replace(/[\s|]/g,"")===b.text.replace(/[\s|]/g,"");
}

// Reparse the SAME bytes. An image caption and a better aligned table must
// not look like editorial rewrites when a subsequent edition is compared.
// Never remap ordinals here. Any structural change keeps the legacy layout.
export function readMarkdown(text,edition,state) {
  if(edition.structure===2)return parseAdventure(text,edition.format);
  const old=parseAdventure(text,edition.format,{legacy:true});
  let rows;
  try {rows=parseAdventure(text,edition.format);}
  catch{return old;}
  if(rows.length!==old.length || state.volumes?.some(v=>v.digest===edition.digest))return old;
  const targets=new Set(state.translation?.entries.filter(v=>v.digest===edition.digest).map(v=>v.id+":"+v.index));
  for(const [i,r] of rows.entries()){
    const prior=old[i],id=edition.ids[i];
    if(r.line!==prior.line || r.title!==prior.title || r.depth!==prior.depth || r.blocks.length!==prior.blocks.length)return old;
    for(const [n,b] of r.blocks.entries()){
      const a=prior.blocks[n];
      if(!sameSlot(a,b))return old;
      if((a.kind!==b.kind || a.text!==b.text) &&
        (targets.has(id+":"+n) || state.cards[id]?.readings?.[edition.digest+":"+n]))return old;
    }
  }
  edition.structure=2;
  return rows;
}
