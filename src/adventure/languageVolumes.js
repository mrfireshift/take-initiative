// Read-only translated editions. The notebook keeps a short list of references.
// Neither the original documents nor editorial notes are repeated on every save.
import { sourceHash } from "../sourceHash.js";
import { checkSettings, preferences, readableText } from "./translationRecords.js";

export const LANGUAGE_FILE="ti-adventure-texts";
export const LANGUAGE_LIMIT=24*1024*1024;
const hex=s=>typeof s==="string" && /^[a-f0-9]{64}$/.test(s);
const short=(s,max=100)=>typeof s==="string" && !!s.trim() && s.length<=max && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(s);
const ensure=(value,message="Raccolta di traduzioni incompleta o non valida.")=>{if(!value)throw Error(message);};
const keyOf=(digest,from,to)=>"language/"+from+"/"+to+"/"+digest;
const keyOfRef=ref=>keyOf(ref.digest,ref.from,ref.to);
const originals=rows=>rows.map(r=>[r.title,...r.blocks.map(b=>b.text)]);
const layoutCache=new WeakMap();
const labelCache=new WeakMap();

// Translated link text is a hint for placement within a sentence. Only the
// original document can supply the destination (including a creature ID).
function sourceLabels(rows) {
  const found=new Set();
  for (const r of rows)for (const b of r.blocks){
    for (const l of [...b.creatures??[],...b.refs??[],...b.links??[]]){
      if(short(l.label,500) && found.size<10000)found.add(l.label);
    }
  }
  // Keep the first 10,000 labels of old editions admissible in the
  // same order, even if a document now exposes extra spell actions.
  for(const r of rows)for(const b of r.blocks)for(const l of b.spells??[]){
    if(short(l.label,500) && found.size<10000)found.add(l.label);
  }
  return found;
}

export function volumeLabel(volume,label) {
  if(!volume?.labels)return;
  if(!labelCache.has(volume))labelCache.set(volume,new Map(volume.labels));
  return labelCache.get(volume).get(label);
}

// The byte digest binds a volume to its exact source. The second digest also
// covers the parser's section order and paragraph boundaries, including PDFs.
export function layoutHash(rows) {
  if(!layoutCache.has(rows))layoutCache.set(rows,sourceHash(JSON.stringify(originals(rows))));
  return layoutCache.get(rows);
}

export function validShelf(v) {
  return v==null || (short(v.work) && (v.part==null || short(v.part)) && (v.unit==null || v.unit==="volume") &&
    Number.isInteger(v.order) && v.order>=0 && v.order<=100000 && (v.note==null || short(v.note,400)));
}
function shelfOf(v) {
  return {work:v.work,order:v.order,...(v.part?{part:v.part}:{}),...(v.note?{note:v.note}:{}),...(v.unit?{unit:v.unit}:{})};
}

function settings(pair,prefs=preferences) {
  const options={...prefs,from:pair.from,to:pair.to,scope:"all"};
  checkSettings(options);
  return options;
}

export function languageKeys(state,digests) {
  if(state.volumes==null)return;
  ensure(Array.isArray(state.volumes) && state.volumes.length<=800);
  for(const ref of state.volumes){
    ensure(ref && hex(ref.digest) && digests.has(ref.digest) && hex(ref.stamp));
    settings(ref);
    const key=keyOfRef(ref);
    ensure(!digests.has(key));
    digests.add(key);
  }
}

// Compare each table cell, including empty cells, separately. A swapped
// count or a lost plus sign invalidates the file before anything is written.
const mechanics=/(?:^|(?<![\p{L}\d_]))(?:[+\-−]?(?:\d+)?[dD]\d+|[A-Za-z]{1,4}\d{1,4}[A-Za-z]?\d*)(?![\p{L}\d_])|[+\-−]?\d+/gu;
function tokens(s) {
  const signed=s.replace(/([+\-−])[ \t\u00a0\u2000-\u200a\u202f]+(?=\d)/g,"$1");
  return (signed.match(mechanics)??[]).map(t=>t.replace("−","-").replace(/^DC(?=\d)/,"").replace(/^CD(?=\d)/,"")).join(" ");
}
const headingCode=/^\s*([A-Z](?:[A-Z]{0,3}\d{1,4}[A-Za-z]?\d*)?)[.)](?:\s|$)/;
export function keepsValues(before,after,heading=false) {
  if(before===after)return true;
  const code=heading && headingCode.exec(before)?.[1];
  if(code && headingCode.exec(after)?.[1]!==code)return false;
  if(tokens(before)!==tokens(after))return false;
  if(!before.includes("|") && !after.includes("|"))return true;
  const cells=s=>s.split("\n").filter(l=>l.includes("|")).map(l=>l.split("|").map(c=>c.trim()?tokens(c):null));
  return JSON.stringify(cells(before))===JSON.stringify(cells(after));
}

function checkRows(parsed,v) {
  ensure(parsed && v.layout===layoutHash(parsed),"La struttura del documento è cambiata. Esporta di nuovo i testi da tradurre.");
  ensure(Array.isArray(v.rows) && parsed.length===v.rows.length);
  ensure(v.name==null || short(v.name));
  ensure(v.method==null || short(v.method,160));
  if(v.labels!=null){
    const labels=sourceLabels(parsed);
    ensure(Array.isArray(v.labels) && v.labels.length<=labels.size);
    for(const entry of v.labels){
      ensure(Array.isArray(entry) && entry.length===2 && labels.delete(entry[0]) &&
        (entry[1]===null || (short(entry[1],600) && keepsValues(entry[0],entry[1]))),
        "Controlla le etichette dei rimandi e i codici di destinazione.");
    }
  }
  let total=0,ready=0;
  for(const [i,row] of parsed.entries()){
    const translated=v.rows[i];
    ensure(Array.isArray(translated) && translated.length===1+row.blocks.length);
    for(const [j,value] of translated.entries()){
      total++;
      if(value===null)continue;
      const original=j?row.blocks[j-1].text:row.title;
      ensure(readableText(value) && (j || short(value,600)) && keepsValues(original,value,!j),
        "Controlla testo, codici, numeri e colonne nella sezione "+(i+1)+(j?", brano "+j: ", titolo")+".");
      ready++;
    }
  }
  return {total,ready};
}

export function readVolumes(state,sources,parsed) {
  const loaded=new Map();
  for(const ref of state.volumes??[]){
    const key=keyOfRef(ref),raw=sources[key];
    ensure(typeof raw==="string" && sourceHash(raw)===ref.stamp,"Verifica di integrità della traduzione fallita.");
    const v=JSON.parse(raw);
    ensure(v?.digest===ref.digest && v.from===ref.from && v.to===ref.to);
    checkRows(parsed.get(v.digest),v);
    loaded.set(key,v);
  }
  return loaded;
}

export function volumeFor(ws,digest,prefs) {
  if(!prefs)return;
  return ws.languages?.get(keyOf(digest,prefs.from,prefs.to));
}
export function hasVolumes(ws,prefs) {
  return ws.state.books.some(b=>b.enabled && volumeFor(ws,b.head,prefs));
}
export function volumeText(ws,section,index,prefs) {
  if(!section || section.old || !section.book.enabled || section.digest!==section.book.head ||
    !prefs || (prefs.scope!=="all" && section.blocks[index]?.kind!=="read"))return;
  return volumeFor(ws,section.digest,prefs)?.rows[section.index]?.[index+1]??undefined;
}

export function volumeFile(ws,prefs,source=false) {
  settings(prefs);
  const volumes=[];
  for(const book of ws.state.books){
    if(!book.enabled)continue;
    const digest=book.head,parsed=ws.parsed.get(digest),v=volumeFor(ws,digest,prefs);
    if(!source && !v)continue;
    const filename=book.editions.find(e=>e.digest===digest).filename;
    const data=source?{rows:originals(parsed),labels:Array.from(sourceLabels(parsed),label=>[label,null])}:
      {name:v.name,method:v.method,rows:structuredClone(v.rows),...(v.labels?{labels:structuredClone(v.labels)}:{}),
        ...(book.shelf?{shelf:shelfOf(book.shelf)}:{})};
    volumes.push({digest,filename,layout:layoutHash(parsed),...data});
  }
  ensure(volumes.length,source?"Attiva almeno una fonte.":"Nessun volume salvato per questa coppia di lingue.");
  return {type:source?"ti-adventure-source":LANGUAGE_FILE,version:1,from:prefs.from,to:prefs.to,volumes};
}

export function planVolumes(ws,file) {
  ensure(file?.type===LANGUAGE_FILE && file.version===1 && Array.isArray(file.volumes) &&
    file.volumes.length>0 && file.volumes.length<=100,"Attesa una raccolta di testi tradotti per Avventura.");
  const prefs=settings(file,ws.state.translation?.prefs);
  const {from,to}=prefs;
  const books=new Map(ws.state.books.filter(b=>b.enabled).map(b=>[b.head,b]));
  const seen=new Set(),pending=[];
  let ready=0,total=0,changed=0,added=0,shelves=0,skipped=0;
  for(const doc of file.volumes){
    ensure(doc && hex(doc.digest) && !seen.has(doc.digest) && validShelf(doc.shelf));
    const {digest,layout,name,method}=doc;
    seen.add(digest);
    const book=books.get(digest);
    if(!book){skipped++;continue;}
    const result=checkRows(ws.parsed.get(digest),doc);
    const previous=volumeFor(ws,digest,prefs);
    const rows=doc.rows.map((row,i)=>row.map((text,j)=>{
      const old=previous?.rows[i][j];
      if(text===null)return old??null;
      if(old==null)added++;
      else if(old!==text)changed++;
      return text;
    }));
    const shelf=doc.shelf?shelfOf(doc.shelf):undefined;
    if(shelf && JSON.stringify(shelf)!==JSON.stringify(book.shelf))shelves++;
    const volume={from,to,digest,layout,name:name??previous?.name,method:method??previous?.method,rows};
    const labels=new Map(previous?.labels);
    for(const [key,value] of doc.labels??[])if(value!==null){
      if(labels.has(key) && labels.get(key)!==value)changed++;
      labels.set(key,value);
    }
    if(labels.size)volume.labels=[...labels];
    pending.push({shelf,volume,book:book.id,ready:result.ready,total:result.total});
    ready+=result.ready;total+=result.total;
  }
  ensure(ready,"Nessun testo corrisponde alle edizioni attive. Importa o attiva prima le fonti originali.");
  const before=ws.state;
  async function apply({replace=false,organize=false,preserveView=false}={}) {
    ensure(ws.state===before,"Il taccuino è cambiato. Riapri il file.");
    ensure(!changed || replace,"Conferma la sostituzione delle traduzioni precedenti.");
    const next=structuredClone(before),add=Object.create(null),languages=new Map(ws.languages);
    if(!preserveView || !next.translation)next.translation={prefs,entries:next.translation?.entries??[]};
    const refs=new Map((next.volumes??[]).map(r=>[keyOfRef(r),r]));
    for(const {volume,shelf,book} of pending){
      const key=keyOfRef(volume),raw=JSON.stringify(volume),stamp=sourceHash(raw);
      if(refs.get(key)?.stamp!==stamp){
        ensure(new TextEncoder().encode(raw).length<=LANGUAGE_LIMIT,"Volume tradotto oltre il limite di 24 MiB.");
        refs.set(key,{from,to,digest:volume.digest,stamp});
        add[key]=raw;
        languages.set(key,volume);
      }
      if(organize && shelf)next.books.find(b=>b.id===book).shelf=shelf;
    }
    next.volumes=[...refs.values()];
    return ws.commitVolumes(next,add,languages);
  }
  return {prefs,ready,total,added,changed,shelves,skipped,apply,
    list:pending.map(({book,ready,total,volume,shelf})=>({id:book,title:volume.name??books.get(volume.digest).name,
      ready,total,shelf,method:volume.method}))};
}
