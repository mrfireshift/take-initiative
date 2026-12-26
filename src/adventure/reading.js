// A reading is a GM overlay on a single paragraph in one edition. The book,
// the comparison columns and the stored original always keep the printed text.
import { fold, roomCode } from "./import.js";
import { punctuation } from "./navigation.js";
import { accepts } from "./editions.js";

export const versionKey = (row,index) => row.digest+":"+index;
export const adaptable=kind=>["read","quote","story","list"].includes(kind);

// Bound the changed span between two common ends. Only compare the two
// published paragraphs, never the GM's rendition against the new book.
export function readingChange(before,after) {
  if (before===after) return null;
  const n=Math.min(before.length,after.length);
  let start=0,tail=0;
  while (start<n && before[start]===after[start]) start++;
  if (start>0 && /[\ud800-\udbff]/.test(before[start-1])) start--;
  while (tail+start<n && before.at(-1-tail)===after.at(-1-tail)) tail++;
  if (tail && /[\udc00-\udfff]/.test(before.at(-tail))) tail--;
  return {start,end:after.length-tail,removed:before.slice(start,before.length-tail)};
}
export const reading = (ws,row,index) => ws.state.cards[row.id]?.readings?.[versionKey(row,index)];

// Follow only the active edition's lineage, never a sibling branch. Earlier
// overrides (including a deliberate omission) have no authority over a new
// paragraph until the GM reviews them. An unrelated, approved reimport must
// neither resurrect a resolved warning nor bury a pending one.
export function priorReadings(ws,row) {
  const card=ws.state.cards[row.id];
  if (!card?.readings || row.old || row.book.editions.length<2) return null;
  const editions=new Map(row.book.editions.map(v=>[v.digest,v]));
  const pending=!card.readingChecks?.includes(row.digest);
  let version=editions.get(row.digest);
  while (version?.parent) {
    version=editions.get(version.parent);
    if (!version?.ids.includes(row.id)) break;
    const digest=version.digest;
    if (!accepts(row,digest)) {
      const entries=Object.entries(card.readings).filter(([key])=>key.startsWith(digest+":"))
        .map(([key,value])=>({index:Number(key.split(":")[1]),value})).sort((a,b)=>a.index-b.index);
      if (entries.length) return {digest,entries,pending,target:row.digest};
    }
    if (card.readingChecks?.includes(digest)) break;
  }
  return null;
}

export function confirmReadings(card,row,previous,targets) {
  if (row.old || previous.target!==row.digest || targets.length!==previous.entries.length)
    throw Error("Verifica l’edizione della lettura.");
  const used=new Set();
  for (const [pos,index] of targets.entries()) {
    if (index===-1) continue; // consciously keep the current edition
    const block=row.blocks[index], {value}=previous.entries[pos];
    if (!Number.isInteger(index) || !block || (value.skip && block.kind!=="read") ||
      !adaptable(block.kind)) throw Error("Scegli un passaggio adatto.");
    if (used.has(index)) throw Error("Hai scelto due volte lo stesso passaggio.");
    if (card.readings?.[versionKey(row,index)]) throw Error("Il passaggio è già stato modificato nella nuova versione.");
    used.add(index);
  }
  for (const [pos,index] of targets.entries()) {
    const {value}=previous.entries[pos];
    if (index!==-1) updateReading(card,row,index,value.skip?null:value.text);
  }
  const done=card.readingChecks??=[];
  if (!done.includes(row.digest)) done.push(row.digest);
}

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
  if(/['’‘ʼ]/.test(word)){
    word=punctuation(word);
    text=punctuation(text);
  }
  if (!text.includes(word)) return false;
  if (!exactCode(word)) return true;
  return passages(text,word,1).length>0;
}

// Literal search, including matches next to punctuation. The user or a source
// cannot supply an expression. In particular A1 must not link to A13 or A1a.
export function passages(text,query,limit=60) {
  const term=punctuation(fold(query));
  if (!term || !text) return [];
  const whole=exactCode(term);
  const normalized=punctuation(text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase());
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

export function excerpt(ws,row,query,translations,displayed=row.title) {
  const terms=fold(query).split(/\s+/).slice(0,12);
  const missing=terms.filter(t=>t && !includesTerm(fold(displayed),t));
  const relevant=text=>missing.some(t=>includesTerm(fold(text),t));
  const extra=(translations?.get(row.id)??[]).filter(r=>r.index!==-1 || relevant(r.text)).map(r=>r.target.toUpperCase()+" · "+r.text);
  if(relevant(row.title))extra.push(row.title);
  for (const str of [...annotations(ws,row),...extra,...row.blocks.map(b=>b.text)]) {
    if (!terms[0]) return str.slice(0,110);
    const word=terms.find(t=>includesTerm(fold(str),t));
    if (!word) continue;
    const start=Math.max(0,(passages(str,word,1)[0]?.start ?? 0)-26);
    return (start?"…":"")+str.slice(start,start+115)+(str.length>start+115?"…":"");
  }
  return "";
}
