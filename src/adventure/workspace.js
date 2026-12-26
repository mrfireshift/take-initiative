// The notebook owns decisions, never the active encounter or the map. Originals have
// immutable, content-addressed keys. Derived text, search and backlinks are rebuilt.
import { parseAdventure, fold, codesIn } from "./import.js";
import { readStructured } from "./structuredUpgrade.js";
import { readMarkdown } from "./markdownUpgrade.js";
import { includesBook, inPrintOrder, workKey } from "./shelves.js";
import { validShelf, languageKeys, readVolumes } from "./languageVolumes.js";
import { identity, occurrences, priorEditions, carryEdits, accepts } from "./editions.js";
import { references } from "./references.js";
import { figureKeys, readFigures } from "./figureStore.js";
import { validTopics } from "./topicCore.js";
import { validTranslation } from "./translationRecords.js";
import { layouts } from "./pdfLayout.js";
import { makePdf, checkPdf, decode } from "./binary.js";
import { annotations, includesTerm, availableReadings, priorReadings, joinedReadings } from "./reading.js";
import { validatePlan } from "./encounterCore.js";
import { validAlternatives, validSlots } from "./arrivals.js";
import { sourceHash } from "../sourceHash.js";

const bytesHex = bytes => [...bytes].map(byte=>byte.toString(16).padStart(2,"0")).join("");
// A VTT on the local network may not be a secure browser context. Reuse
// the sheet's exact SHA-256 and the ubiquitous getRandomValues in that case.
function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b=crypto.getRandomValues(new Uint8Array(16));
  b[6]=(b[6]&15)|64;
  b[8]=(b[8]&63)|128;
  const s=bytesHex(b);
  return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join("-");
}
const empty = () => ({schema:1, books:[], cards:{}, last:"", party:4});
const hash = async text => crypto.subtle ? bytesHex(new Uint8Array(await crypto.subtle.digest("SHA-256",
  text instanceof Uint8Array?text:new TextEncoder().encode(text)))) : sourceHash(text);
export { hash as contentDigest };
const serializedSize=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const sizeOf=values=>Object.values(values).reduce((sum,value)=>sum+serializedSize(value)+128,0);
export const MAX_BACKUP=88*1024*1024;
const uuid = value => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const hex = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const valid = ok => { if (!ok) throw Error("Taccuino non valido o incompleto."); };

export async function prepareSource(filename, text, options={}) {
  const format = filename.split(".").at(-1).toLowerCase();
  const result=format==="pdf" ? await makePdf(text,options) : {text,rows:parseAdventure(text,format)};
  return {filename,name:filename.replace(/\.[^.]+$/,"").slice(0,100),format,...result,digest:await hash(text)};
}

export function assignIds(before, after) {
  const was = occurrences(before), now = occurrences(after);
  return after.map(row => {
    const key = identity(row);
    return now.get(key) && was.get(key)?.id || uid();
  });
}

export function bookRows(ws, book, digest = book.head) {
  const version = book.editions.find(e => e.digest === digest);
  if (!version) throw Error("Edizione non disponibile.");
  const parts = ws.parsed.get(digest);
  valid(parts?.length === version.ids.length);
  return parts.map((row,i) => ({...row, book, digest, id:version.ids[i], index:i, old:digest !== book.head}));
}

function index(state, parsed, sources) {
  const rows = new Map(), current = [], targets = new Map(), codes = new Map();
  // Old, unmatched sections stay reachable from annotations and explicit history.
  for (const book of inPrintOrder(state.books)) {
    for (const edition of book.editions) {
      if (edition.digest === book.head) continue;
      for (const row of bookRows({parsed}, book, edition.digest)) rows.set(row.id, row);
    }
    const prior=priorEditions(book,parsed,sources);
    const parents=[];
    for (const row of bookRows({parsed}, book)) {
      parents.length=row.trail.length;
      row.parents=parents.slice();
      parents.push(row.id);
      if (prior.has(row.id)) row.prior=prior.get(row.id);
      rows.set(row.id, row);
      row.body = fold(row.blocks.map(b=>b.text).join("\n"));
      row.label = fold(row.title);
      row.mentions = new Set(codesIn(row.body));
      row.direct = new Set(row.blocks.filter(b=>b.kind==="reference").flatMap(b=>codesIn(b.text)));
      if (row.code) {
        const key = book.id + "/" + row.code;
        codes.set(key, codes.has(key) ? null : row);
      }
      for (const id of [row.native, ...row.blocks.map(b=>b.native)].filter(Boolean)) {
        const key = book.id + "/" + id;
        targets.set(key, targets.has(key) ? null : row);
      }
      current.push(row);
    }
  }
  return {rows, current, targets, codes, parsed, references:references(current)};
}

const searchCache=new WeakMap();
function translatedTerms(entries) {
  if(!entries)return;
  if(!searchCache.has(entries)){
    const title=entries.find(e=>e.index===-1)?.text;
    searchCache.set(entries,{label:title?fold(title):"",body:fold(entries.map(e=>e.text).join("\n"))});
  }
  return searchCache.get(entries);
}

export function search(ws, query, source = "", kind = "", translations) {
  const term = fold(query);
  const words = term.split(/\s+/).slice(0,12);
  const hits = [];
  for (const row of ws.current) {
    if (!row.book.enabled || !includesBook(row.book,source)) continue;
    if (kind==="read" && !availableReadings(ws,row).length) continue;
    if (kind==="combat" && !ws.state.cards[row.id]?.plan && !row.blocks.some(b=>b.kind==="combat" || b.creatures?.length)) continue;
    if (kind && kind!=="read" && kind!=="combat" && !row.blocks.some(b => b.kind === kind)) continue;
    if (!term) {hits.push({row,rank:0});continue;}
    const notes = fold(annotations(ws,row).join(" "));
    const translated=translatedTerms(translations?.get(row.id));
    if (!words.every(w => includesTerm(row.label,w) || includesTerm(row.body,w) || includesTerm(notes,w) ||
      translated && includesTerm(translated.body,w))) continue;
    const rank = row.label===term || translated?.label===term || row.code===term.toUpperCase() ? 5 :
      row.label.startsWith(term) || translated?.label.startsWith(term) ? 4 :
      row.label.includes(term) || translated?.label.includes(term) ? 3 : notes.includes(term) ? 2 :
      row.body.includes(term) || translated?.body.includes(term) ? 1 : 0;
    hits.push({row,rank});
  }
  return hits.sort((a,b)=>b.rank-a.rank).map(h=>h.row);
}

// Bound a heading by the next sibling/ancestor. Titles may be repeated in
// different parts of a book, so a path of names is not a unique identifier.
export function childrenOf(ws,row) {
  if(row.old || !row.book.enabled)return [];
  const ids=row.book.editions.find(v=>v.digest===row.digest)?.ids??[];
  const children=[];
  for(let n=row.index+1;n<ids.length;n++){
    const child=ws.rows.get(ids[n]);
    if(!child || child.trail.length<=row.trail.length)break;
    if(child.trail.length===row.trail.length+1)children.push(child);
  }
  return children;
}

// Both directions belong to one explicit link. Removing it also cancels a
// choice based on the link but never the other page's independent notes.
export function linkSections(state,base,other,enabled) {
  for (const [a,b] of [[base,other],[other,base]]) {
    const card=state.cards[a.id]??={};
    card.links=(card.links??[]).filter(id=>id!==b.id);
    card.skipped=(card.skipped??[]).filter(id=>id!==b.id);
    if (enabled) card.links.push(b.id);
    else {
      card.skipped.push(b.id);
      for (const field of ["story","combat"]) if (card[field]?.id===b.id) delete card[field];
    }
  }
}

export function candidates(ws, base) {
  const results = [];
  const own = ws.state.cards[base.id] ?? {};
  for (const row of ws.current) {
    if (!row.book.enabled || row.id === base.id) continue;
    const back = ws.state.cards[row.id]?.links?.includes(base.id);
    const linked = own.links?.includes(row.id) || back;
    const twin = base.code && base.code === row.code;
    const direct = row.direct.has(base.code) || base.direct?.has(row.code);
    const mention = row.mentions.has(base.code) || base.mentions?.has(row.code);
    const title = row.label === base.label && !/^(?:introduction|introduzione|overview|sommario|summary|treasure|tesoro)$/.test(row.label) &&
      (ws.references.titles.get(row.label)?.length??0)<5;
    if (!linked && (workKey(row.book)===workKey(base.book) || !(twin || direct || mention || title) || own.skipped?.includes(row.id))) continue;
    const reason = linked ? "Collegamento GM" : direct ? "Riferimento diretto" : twin ? "Stesso codice" : title ? "Titolo uguale" : "Citazione nel testo";
    results.push({row, linked:!!linked, reason, rank:linked ? 5 : direct ? 4 : twin ? 3 : title ? 2 : 1});
  }
  return results.sort((a,b)=>b.rank-a.rank);
}

// References include both premises. A new edition never silently changes a GM decision.
export function choose(card, field, base, other) {
  if (!other) { delete card[field]; return; }
  card[field] = {id:other.id, base:base.digest, digest:other.digest};
}
export function decision(ws, base, field) {
  const selection = ws.state.cards[base.id]?.[field];
  if (!selection) return {status:"base", row:base};
  const row = ws.rows.get(selection.id);
  if (!row?.book.enabled) return {status:"suspended", row:base};
  if (!accepts(base,selection.base) || !accepts(row,selection.digest)) return {status:"review", row:base};
  return {status:"chosen", row};
}

// Count only what the voice view can actually show. A suspended decision or
// pending revision must be visited before a one-click reading is offered.
export function readyReadings(ws,base) {
  if (base.old || !base.book.enabled) return 0;
  const {row,status}=decision(ws,base,"story");
  if (status==="review" || status==="suspended" || priorReadings(ws,row)?.pending) return 0;
  return availableReadings(ws,row).length + joinedReadings(ws,base,row).filter(j=>j.active).length +
    Number(!!ws.state.cards[base.id]?.personal?.trim());
}

// A subsection belongs to the nearest visible stop, never to a sibling
// with the same title. Keep this navigation hint out of the stored itinerary.
export function agendaStop(ws,section,entries) {
  if (!section || !entries.length) return;
  const listed=new Map(entries.map(r=>[r.id,r]));
  if (listed.has(section.id)) return listed.get(section.id);
  if (section.old || !section.book.enabled || !section.trail.length) return;
  const ids=section.book.editions.find(v=>v.digest===section.digest)?.ids;
  let depth=section.trail.length;
  for (let i=section.index-1;i>=0 && depth;i--) {
    const parent=ws.rows.get(ids?.[i]);
    if (!parent || parent.digest!==section.digest) return;
    if (parent.trail.length>=depth) continue;
    if (listed.has(parent.id)) return listed.get(parent.id);
    depth=parent.trail.length;
  }
}

function validate(state,parsed) {
  if (state?.schema !== 1) throw Error("Versione del taccuino non supportata. Aggiorna Take Initiative.");
  valid(Array.isArray(state.books) && state.books.length <= 100 && state.cards && typeof state.cards === "object" && !Array.isArray(state.cards));
  const owned = new Map(), digests = new Set(), books = new Set(), versions=new Map();
  valid(Number.isInteger(state.party) && state.party>=1 && state.party<=20);
  for (const book of state.books) {
    valid(uuid(book.id) && !books.has(book.id) && typeof book.name === "string" && book.name.length<=100 && typeof book.enabled === "boolean");
    valid(validShelf(book.shelf));
    books.add(book.id);
    valid(Array.isArray(book.editions) && book.editions.some(v=>v.digest === book.head));
    const earlier=new Map();
    for (const v of book.editions) {
      valid(hex(v.digest) && !digests.has(v.digest) && typeof v.filename === "string" && v.filename.length<=512 &&
        !/[\x00-\x1f\\/:\u202a-\u202e\u2066-\u2069]/u.test(v.filename) &&
        ["md","markdown","txt","json","pdf"].includes(v.format) && v.filename.toLowerCase().endsWith("."+v.format) && Number.isFinite(v.at));
      if (v.format==="pdf") valid(layouts.includes(v.layout) && hex(v.cache));
      valid(v.structure==null || v.format!=="pdf" && v.structure===2);
      valid(v.parent==null || earlier.has(v.parent));
      valid(v.carry==null || v.carry===true && v.format!=="pdf" && earlier.get(v.parent)===v.format);
      earlier.set(v.digest,v.format);
      digests.add(v.digest);
      valid(Array.isArray(v.ids) && v.ids.length && v.ids.length <= 10000 && new Set(v.ids).size === v.ids.length);
      versions.set(v.digest,new Map(v.ids.map((id,i)=>[id,i])));
      for (const id of v.ids) {
        valid(uuid(id) && (!owned.has(id) || owned.get(id) === book.id));
        owned.set(id, book.id);
      }
    }
  }
  const part=(digest,id)=>versions.get(digest)?.get(id);
  const block=(digest,id,index)=>Number.isInteger(index) && index>=0 && part(digest,id)!=null &&
    (!parsed || !!parsed.get(digest)?.[part(digest,id)]?.blocks[index]);
  valid(state.last==="" || owned.has(state.last));
  valid(state.agenda==null || typeof state.agenda==="boolean");
  valid(validTopics(state.topics,owned));
  valid(validTranslation(state.translation,block,(digest,id)=>part(digest,id)!=null));
  valid(validAlternatives(state.alternatives,owned));
  valid(state.order==null || Array.isArray(state.order) && new Set(state.order).size===state.order.length &&
    state.order.every(id=>owned.has(id) && state.cards[id]?.star));
  for (const [id,card] of Object.entries(state.cards)) {
    valid(owned.has(id) && card && typeof card === "object" && !Array.isArray(card));
    valid(card.star==null || typeof card.star==="boolean");
    for (const field of ["note","fact","personal"]) valid(card[field] == null || typeof card[field] === "string" && card[field].length<=30000);
    for (const field of ["links","skipped"]) valid(card[field] == null || Array.isArray(card[field]) && card[field].every(key=>owned.has(key)));
    for (const field of ["story","combat"]) {
      const c = card[field];
      valid(!c || part(c.base,id)!=null && part(c.digest,c.id)!=null);
    }
    const place=p=>p && typeof p.scene==="string" && p.scene.length>0 && typeof p.floor==="string";
    valid(card.locations==null || Array.isArray(card.locations) && card.locations.length<=1000 && card.locations.every(p => place(p) &&
      [p.name,p.level].every(s=>s==null||typeof s==="string") && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      (p.review==null || typeof p.review==="boolean")));
    valid(card.readings==null || typeof card.readings==="object" && !Array.isArray(card.readings));
    valid(card.readingChecks==null || Array.isArray(card.readingChecks) &&
      new Set(card.readingChecks).size===card.readingChecks.length &&
      card.readingChecks.every(digest=>part(digest,id)!=null));
    for (const [key,value] of Object.entries(card.readings??{})) {
      const [digest,i]=key.split(":");
      valid(key===digest+":"+Number(i) && block(digest,id,Number(i)) && value &&
        (value.skip===true && value.text==null || !value.skip && typeof value.text==="string" && !!value.text.trim() && value.text.length<=30000));
    }
    valid(card.inserts==null || Array.isArray(card.inserts) && card.inserts.length<=200 && card.inserts.every(join=>join &&
      part(join.base,id)!=null && part(join.edition,join.story)!=null && join.id!==join.story &&
      (join.after===-1 || block(join.edition,join.story,join.after)) && block(join.digest,join.id,join.index) &&
      (!parsed || parsed.get(join.digest)[part(join.digest,join.id)].blocks[join.index].kind==="read") &&
      typeof join.cue==="string" && join.cue.length<=600));
    valid(card.marks==null || Array.isArray(card.marks) && card.marks.length<=200 && card.marks.every(mark=>mark &&
      part(mark.base,id)!=null && block(mark.digest,mark.id,mark.index) &&
      typeof mark.label==="string" && mark.label.trim() && mark.label.length<=100));
    const plan=card.plan;
    if (plan!=null) valid(validatePlan(plan) && part(plan.base,id)!=null && part(plan.digest,plan.source)!=null &&
      (plan.index===-1 || block(plan.digest,plan.source,plan.index)));
    valid(card.receipts==null || Array.isArray(card.receipts) && card.receipts.every(p => place(p) && validSlots(p) &&
      typeof p.reserve==="boolean" && Array.isArray(p.ids) && p.ids.length>0 && p.ids.length<=64 &&
      p.ids.every(token=>typeof token==="string" && token.length>0 && token.length<=200)));
  }
  languageKeys(state,digests);
  figureKeys(state,digests);
  return digests;
}

async function unpack(state, sources, restoring=false) {
  const wanted = validate(state);
  valid(sources && Object.keys(sources).length === wanted.size);
  const parsed = new Map();
  for (const book of state.books) for (const v of book.editions) {
    const text = sources[v.digest];
    if (v.format==="pdf") {
      const pdf=await checkPdf(text,v,hash,restoring);
      if (restoring) sources[v.digest]=pdf.text;
      parsed.set(v.digest,pdf.rows);
      continue;
    }
    if (typeof text !== "string" || await hash(text) !== v.digest) throw Error("Verifica di integrità della fonte fallita.");
    parsed.set(v.digest, v.format==="json"?readStructured(text,v,state):readMarkdown(text,v,state));
  }
  validate(state,parsed);
  return {...index(state, parsed, sources),languages:readVolumes(state,sources,parsed),figures:readFigures(state,sources,parsed)};
}

export async function restoreNotebook(ws, copy) {
  if (ws.state.books.length) throw Error("Ripristino solo in un taccuino vuoto.");
  const before=ws.state;
  valid(copy?.type === "ti-notebook");
  const state=structuredClone(copy.state);
  const sources={...copy.sources};
  const next = await unpack(state,sources,true);
  if (ws.state!==before) throw Error("Taccuino cambiato durante il ripristino. Riapri Avventura.");
  if (!ws.owns(copy)) {
    // Two unrelated tables can both have a "main" scene. No token ID from
    // a foreign game is usable and each map point needs an explicit check.
    for (const card of Object.values(state.cards)) {
      delete card.receipts;
      for (const p of card.locations??[]) p.review=true;
    }
  }
  return ws.commit(state,sources,next);
}

export async function openNotebook(store,campaign="") {
  const scope=campaign ? await hash(campaign) : "";
  let {rev, entries} = await store.readVersioned();
  const data = new Map(entries);
  const state = data.has("notebook") ? structuredClone(data.get("notebook")) : empty();
  data.delete("notebook");
  const sources = Object.fromEntries(data);
  let bytes=sizeOf(sources);
  const ws = {
    state, ...await unpack(state, sources),
    owns(copy) { return !!scope && copy?.scope===scope; },
    export() { return {type:"ti-notebook",scope,state:structuredClone(ws.state),
      sources:Object.fromEntries(Object.entries(sources).map(([key,value])=>[key,typeof value==="string"?value:value.data]))}; },
    original(digest) {
      const content=sources[digest];
      return typeof content==="string"?content:decode(content.data);
    },
    async commit(next, add, catalog) {
      validate(next,catalog?.parsed??ws.parsed);
      if (ws.saving) throw Error("Salvataggio in corso. Riprova tra un istante.");
      ws.saving = true;
      try {
        const changes = Object.entries(add).map(([key,value])=>({key,value}));
        const replaced=Object.keys(add).filter(k=>Object.hasOwn(sources,k));
        const added=sizeOf(add)-sizeOf(Object.fromEntries(replaced.map(k=>[k,sources[k]])));
        const notebookBytes=serializedSize(next);
        if (notebookBytes>8*1024*1024) throw Error("Taccuino troppo grande. Esporta la copia privata e riduci le note.");
        if (added && bytes+added>MAX_BACKUP-9*1024*1024) throw Error("Limite delle fonti raggiunto. Usa documenti più brevi o un’altra campagna.");
        changes.push({key:"notebook",value:next});
        const result = await store.compareWrite(rev,changes);
        if (result.status !== "ok") throw Error("Taccuino cambiato altrove. Copia eventuali appunti e riapri Avventura.");
        rev = result.rev;
        bytes+=added;
        ws.state = next;
        Object.assign(sources, add);
        Object.assign(ws, catalog);
      } finally { ws.saving = false; }
    },
    async edit(change) {
      if(ws.volumeSave)await ws.volumeSave.catch(()=>{});
      const next = structuredClone(ws.state);
      change(next);
      const catalog = JSON.stringify(next.books) === JSON.stringify(ws.state.books) ? null : index(next, ws.parsed, sources);
      await ws.commit(next,{},catalog);
    },
    async commitVolumes(next,add,languages) {
      const catalog=JSON.stringify(next.books)===JSON.stringify(ws.state.books)?{}:index(next,ws.parsed,sources);
      await ws.commit(next,add,{...catalog,languages});
    },
    async install(source, target = "", carry = false) {
      const [book]=await ws.installAll([source],target,carry);
      return book;
    },
    async installAll(documents,target="",carry=false) {
      if(ws.volumeSave)await ws.volumeSave.catch(()=>{});
      valid(Array.isArray(documents) && documents.length>0 && (!target || documents.length===1));
      valid(!carry || !!target);
      const next = structuredClone(ws.state);
      const parsed=new Map(ws.parsed),add=Object.create(null);
      const saved=documents.map(source=>{
        const {filename,format,digest}=source;
        if (parsed.has(digest)) throw Error("Questa edizione è già presente.");
        let book=next.books.find(b=>b.id===target);
        if (!book) {
          valid(!target);
          book={id:uid(),name:source.name,enabled:true,editions:[]};
          next.books.push(book);
        }
        const before=book.head ? bookRows(ws,book) : [];
        const ids=assignIds(before,source.rows);
        const layout=format==="pdf"?{layout:source.layout,cache:source.cache}:{structure:2};
        const lineage=book.head?{parent:book.head,...(carry?{carry:true}:{})}:{};
        book.editions.push({filename,format,digest,ids,at:Date.now(),...layout,...lineage});
        book.head=digest;
        book.enabled=true;
        parsed.set(digest,source.rows);
        add[digest]=source.text;
        return book;
      });
      next.last=saved[0].editions.at(-1).ids[0];
      const catalog=index(next,parsed,{...sources,...add});
      if (carry) carryEdits(next,catalog,saved[0].editions.at(-1).parent);
      await ws.commit(next,add,catalog);
      return saved;
    },
  };
  return ws;
}
