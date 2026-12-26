// A reading is a GM overlay on a single paragraph in one edition. The book,
// the comparison columns and the stored original always keep the printed text.
import { fold, roomCode } from "./import.js";
import { accepts } from "./editions.js";

export const versionKey = (row,index) => row.digest+":"+index;
export const reading = (ws,row,index) => ws.state.cards[row.id]?.readings?.[versionKey(row,index)];

// A bridge is anchored on both editions and one exact published block. A
// change of story, a suspended book or a reimport parks it for manual review.
export function insertReading(card,base,story,after,source,index,cue) {
  if (source.id===story.id || source.old || story.old || source.blocks[index]?.kind!=="read" ||
      !Number.isInteger(after) || after<-1 || after>=story.blocks.length || typeof cue!=="string" || cue.length>600) {
    throw Error("Controlla i due passaggi da collegare.");
  }
  const joins=card.inserts??=[];
  const old=joins.findIndex(b=>b.story===story.id && b.id===source.id && b.index===index);
  const join={base:base.digest,story:story.id,edition:story.digest,after,id:source.id,digest:source.digest,index,cue};
  if (old===-1) joins.push(join);
  else joins[old]=join;
}

export function joinedReadings(ws,base,story) {
  return (ws.state.cards[base.id]?.inserts??[]).map((join,number)=>{
    const source=ws.rows.get(join.id);
    const active=!!source?.book.enabled && !source.old && !story.old && !base.old &&
      accepts(base,join.base) && join.story===story.id && accepts(story,join.edition) && accepts(source,join.digest) &&
      source.blocks[join.index]?.kind==="read";
    return {...join,source,active,number};
  });
}

export function updateReading(card,row,index,replacement) {
  if (!Number.isInteger(index) || !row.blocks[index]) throw Error("Paragrafo non disponibile.");
  const key=versionKey(row,index);
  if (replacement===undefined) {
    if (card.readings) delete card.readings[key];
    return;
  }
  if (replacement!==null && (typeof replacement!=="string" || !replacement.trim() || replacement.length>30000)) {
    throw Error("Scrivi un testo di lettura tra 1 e 30.000 caratteri.");
  }
  (card.readings??={})[key]=replacement===null?{skip:true}:{text:replacement};
}

export function availableReadings(ws,row) {
  return row.blocks.filter((block,i)=>{
    const choice=reading(ws,row,i);
    return choice ? !choice.skip : block.kind==="read";
  });
}

// Keep the instruction for conditional text visible to the GM. Never present
// the prose introducing a quotation as part of the text to be spoken.
export function contextBefore(row,index) {
  const prior=row.blocks[index-1];
  return prior && ["story","heading","reference","secret","aside","combat"].includes(prior.kind) ? prior : null;
}

export function annotations(ws,row) {
  const card=ws.state.cards[row.id];
  if (!card) return [];
  const texts=[card.note,card.fact,card.personal,...(card.inserts??[]).filter(join=>accepts(row,join.base)).map(join=>join.cue)];
  for (const mark of card.marks??[]) texts.push(mark.label);
  for (const [key,value] of Object.entries(card.readings ?? {})) {
    if (key.startsWith(row.digest+":")) texts.push(value.text);
  }
  return texts.filter(Boolean);
}

export function indexRange(active,total) {
  const start=Math.max(0,Math.min(active-25,total-80));
  return {start,end:Math.min(start+80,total)};
}

export const exactCode=word=>!!word && roomCode(word)===word.toUpperCase();

export function includesTerm(text,word) {
  if (!text.includes(word)) return false;
  if (!exactCode(word)) return true;
  return passages(text,word,1).length>0;
}

// Literal search, including matches next to punctuation. The user or a source
// cannot supply an expression. In particular A1 must not link to A13 or A1a.
export function passages(text,query,limit=60) {
  const term=fold(query);
  if (!term || !text) return [];
  const whole=exactCode(term);
  const normalized=text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const result=[];
  let at=0;
  while (result.length<limit) {
    const index=normalized.indexOf(term,at);
    if (index<0) break;
    at=index+term.length;
    if (whole && /[\p{L}\d_]/u.test((normalized[index-1]??"")+(normalized[at]??""))) continue;
    result.push({start:index,end:at});
  }
  // Recover source offsets for text with separately encoded combining marks.
  if (result.length && normalized.length!==text.length) {
    let source=0, plain=0;
    for (const hit of result) {
      for (const edge of ["start","end"]) {
        while(source<text.length && plain<hit[edge]) {
          const char=String.fromCodePoint(text.codePointAt(source));
          plain+=char.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().length;
          source+=char.length;
        }
        while (/\p{M}/u.test(text[source]??"")) source++;
        hit[edge]=source;
      }
    }
  }
  return result;
}

export function excerpt(ws,row,query) {
  const terms=fold(query).split(/\s+/).slice(0,12);
  for (const str of [...annotations(ws,row),...row.blocks.map(b=>b.text)]) {
    if (!terms[0]) return str.slice(0,110);
    const word=terms.find(t=>includesTerm(fold(str),t));
    if (!word) continue;
    const start=Math.max(0,(passages(str,word,1)[0]?.start ?? 0)-26);
    return (start?"…":"")+str.slice(start,start+115)+(str.length>start+115?"…":"");
  }
  return "";
}
