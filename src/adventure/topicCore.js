// A named lookup, not a second copy of the book. Each occurrence keeps its
// own source and block, including distinct accounts in the same chapter.
import {fold} from "./import.js";
import {annotations,passages} from "./reading.js";

export const topicKinds={person:"Personaggio",lore:"Lore",event:"Evento"};
const short=value=>typeof value==="string" && value.trim() && value.length<=100;
export function validTopics(topics,owned) {
  if (topics==null) return true;
  return Array.isArray(topics) && topics.length<=500 && topics.every(t=>t &&
    typeof t.kind==="string" && Object.hasOwn(topicKinds,t.kind) && short(t.name) &&
    typeof t.note==="string" && t.note.length<=30000 &&
    Array.isArray(t.aliases) && t.aliases.length<=12 && t.aliases.every(short) &&
    Array.isArray(t.links) && t.links.length<=1000 && new Set(t.links).size===t.links.length &&
    t.links.every(id=>owned.has(id)));
}

export function termsOf(topic) {
  return [...new Set([topic.name,...topic.aliases].map(fold).filter(Boolean))].sort((a,b)=>b.length-a.length);
}

const word=c=>/[\p{Letter}\p{Number}]/u.test(c??"");
function match(text,terms) {
  const clean=fold(text);
  let first;
  for (const term of terms) {
    if (!clean.includes(term)) continue;
    for (const hit of passages(text,term,1000)) {
      if ((word(term[0])&&word(text[hit.start-1])) || (word(term.at(-1))&&word(text[hit.end]))) continue;
      if (!first || hit.start<first.start) first={...hit,term};
      break;
    }
  }
  return first;
}

const eligible=(row,terms)=>terms.some(term=>row.label.includes(term) || row.body.includes(term));
export function mentions(ws,row,topic) {
  if (row.old || !row.book.enabled) return false;
  if (topic.links.includes(row.id)) return true;
  const terms=termsOf(topic);
  return !!((eligible(row,terms) && (match(row.title,terms) || row.blocks.some(b=>match(b.text,terms)))) ||
    annotations(ws,row).some(text=>match(text,terms)));
}

// Show a single short quotation from each matching block, not one row for every
// repeat of a name. The reader can jump to the exact passage and back.
export function occurrencesOf(ws,topic) {
  const terms=termsOf(topic), found=[];
  for (const row of ws.current) {
    if (!row.book.enabled) continue;
    const linked=topic.links.includes(row.id);
    const add=(text,index,kind,force=false)=>{
      const hit=match(text,terms);
      if (!hit && !force) return;
      const start=Math.max(0,(hit?.start??0)-55);
      const end=Math.min(text.length,Math.max(start+160,(hit?.end??0)+55));
      const prefix=start?"…":"";
      found.push({row,index,kind,linked,term:hit?.term??"",
        highlight:hit && [hit.start-start+prefix.length,hit.end-start+prefix.length],
        excerpt:prefix+text.slice(start,end)+(end<text.length?"…":"")});
    };
    if (linked || eligible(row,terms)) {
      add(row.title,-1,"title",linked);
      row.blocks.forEach((b,index)=>add(b.text,index,b.kind));
    }
    for (const note of annotations(ws,row)) add(note,-1,"note");
  }
  const score=hit=>(hit.linked?10:0)+({profile:5,lore:4,title:3,note:2,stats:1}[hit.kind]??0);
  return found.sort((a,b)=>score(b)-score(a));
}

export function authoredTopics(ws) {
  const list=[];
  for(const row of ws.current) if(row.book.enabled) row.blocks.forEach((b,index)=>{
    if (!["profile","lore"].includes(b.kind)) return;
    list.push({row,index,kind:b.kind,name:b.text.split("\n")[0].slice(0,100)});
  });
  return list;
}
