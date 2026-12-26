import { fold } from "./import.js";
import { accepts } from "./editions.js";
import { annotations, includesTerm } from "./reading.js";

// Stable relative order across books. Hiding a book must not change its position.
function ordered(state) {
  const saved=Object.keys(state.cards).filter(id=>state.cards[id].star);
  const known=new Set(saved);
  return [...new Set([...(state.order??[]).filter(id=>known.has(id)),...saved])];
}

export function setStar(state,id,enabled) {
  if (enabled) (state.cards[id]??={}).star=true;
  else if (state.cards[id]) {
    const card=state.cards[id];
    delete card.star;
    // Do not turn a removed bookmark into a phantom annotation on reimport.
    if (!Object.keys(card).length) delete state.cards[id];
  }
  state.order=ordered(state);
}

export function moveStar(state,id,other) {
  const order=ordered(state);
  const a=order.indexOf(id),b=order.indexOf(other);
  if (a<0 || b<0 || a===b) return;
  [order[a],order[b]]=[order[b],order[a]];
  state.order=order;
}

// Inserting relative to a visible neighbour also works when other books are
// temporarily disabled. Hidden entries retain their own relative order.
export function placeStar(state,id,other,after=false) {
  const order=ordered(state);
  if (id===other || !order.includes(id) || !order.includes(other)) return;
  order.splice(order.indexOf(id),1);
  order.splice(order.indexOf(other)+Number(after),0,id);
  state.order=order;
}

export function itinerary(ws) {
  const ids=new Set(ordered(ws.state));
  const detached=[...ws.rows.values()].filter(r=>r.old && ws.state.cards[r.id] && !ids.has(r.id));
  return [...[...ids].map(id=>ws.rows.get(id)),...detached].filter(r=>r?.book.enabled);
}

export function agendaMatches(ws,query,translations,story) {
  const saved=itinerary(ws), term=fold(query);
  if (!term) return saved;
  const words=term.split(/\s+/).slice(0,12);
  const hits=saved.filter(r=>{
    const id=translations && story?.(r.id);
    const extra=[...(translations?.get(r.id)??[]),...(id && id!==r.id?translations.get(id)??[]:[])];
    const text=fold([r.title,r.body,...annotations(ws,r),...extra.map(v=>v.text)].join(" "));
    return words.every(w=>includesTerm(text,w));
  });
  // Preserve the GM's order except when a room is explicitly requested.
  return hits.sort((a,b)=>Number(b.code===term.toUpperCase())-Number(a.code===term.toUpperCase()));
}

// Unlike a reading this is never part of the spoken text. Its destination
// remains a specific paragraph in a specific edition, not copied prose.
export function markPassage(card,base,source,index,label) {
  if (base.old || source.old || !Number.isInteger(index) || !source.blocks[index] ||
    typeof label!=="string" || !label.trim() || label.length>100) throw Error("Controlla il paragrafo e il nome del richiamo.");
  const list=card.marks??=[];
  const old=list.findIndex(m=>m.id===source.id && accepts(source,m.digest) && m.index===index);
  const item={base:base.digest,id:source.id,digest:source.digest,index,label:label.trim()};
  if (old===-1) list.push(item);
  else list[old]=item;
}

export function highlights(ws,base) {
  return (ws.state.cards[base.id]?.marks??[]).map((mark,number)=>{
    const source=ws.rows.get(mark.id);
    const active=!!source?.book.enabled && !source.old && !base.old &&
      accepts(base,mark.base) && accepts(source,mark.digest) && !!source.blocks[mark.index];
    return {...mark,number,active,source};
  });
}
