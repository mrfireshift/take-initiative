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
export function mentions(ws,row,topic,translations) {
  if (row.old || !row.book.enabled) return false;
  if (topic.links.includes(row.id)) return true;
  const terms=termsOf(topic);
  return !!((eligible(row,terms) && (match(row.title,terms) || row.blocks.some(b=>match(b.text,terms)))) ||
    translations?.get(row.id)?.some(v=>!v.own && match(v.text,terms)) ||
    annotations(ws,row).some(text=>match(text,terms)));
}

// Show a single short quotation from each matching block, not one row for every
// repeat of a name. The reader can jump to the exact passage and back.
export function occurrencesOf(ws,topic,translations,showTranslation=true) {
  const terms=termsOf(topic), found=[];
  for (const row of ws.current) {
    if (!row.book.enabled) continue;
    const linked=topic.links.includes(row.id);
    const add=(text,index,kind,force=false)=>{
      const local=kind==="note"?undefined:translated?.get(index);
      const shown=showTranslation && local ? local : text;
      const visible=match(shown,terms);
      const hit=visible || (local && match(showTranslation?text:local,terms));
      if (!hit && !force) return;
      // The hit can belong only to the other language. Its offsets do not
      // identify the same words in the excerpt the GM is reading.
      const alternate=!visible && hit ? (showTranslation?"source":"translation") : undefined;
      text=shown;
      const start=Math.max(0,(visible?.start??0)-55);
      const end=Math.min(text.length,Math.max(start+160,(visible?.end??0)+55));
      const prefix=start?"…":"";
      found.push({row,index,kind,linked,term:hit?.term??"",alternate,
        highlight:visible && [visible.start-start+prefix.length,visible.end-start+prefix.length],
        excerpt:prefix+text.slice(start,end)+(end<text.length?"…":"")});
    };
    const entries=translations?.get(row.id);
    const translated=entries && new Map(entries.filter(v=>!v.own).map(v=>[v.index,v.text]));
    if (linked || eligible(row,terms) || entries?.some(v=>{const s=fold(v.text);return terms.some(t=>s.includes(t));})) {
      add(row.title,-1,"title",linked);
      row.blocks.forEach((b,index)=>add(b.text,index,b.kind));
    }
    for (const note of annotations(ws,row)) add(note,-1,"note");
  }
  const score=hit=>(hit.linked?10:0)+({profile:5,lore:4,title:3,note:2,stats:1}[hit.kind]??0);
  return found.sort((a,b)=>score(b)-score(a));
}

export function authoredTopics(ws,translations) {
  const list=[];
  for(const row of ws.current) if(row.book.enabled) row.blocks.forEach((b,index)=>{
    if (!["profile","lore"].includes(b.kind)) return;
    const text=translations?.get(row.id)?.find(v=>v.index===index && !v.own)?.text??b.text;
    list.push({row,index,kind:b.kind,name:text.split("\n")[0].slice(0,100)});
  });
  return list;
}
