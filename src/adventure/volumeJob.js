// Local browser Translator. The durable cursor is the set of occupied cells in
// a volume bound to its exact source and layout. Never serialize a job, a
// credential, an overlay or the user's note into a translation document.
import { inPrintOrder, includesBook } from "./shelves.js";
import { LANGUAGE_FILE, keepsValues, layoutHash, planVolumes, volumeFor } from "./languageVolumes.js";
import { checkSettings, readableText } from "./translationRecords.js";
import { protect, translate } from "./translationCore.js";
import { diceColumn } from "./italianRules.js";

const unsafe=()=>Error("Traduzione da verificare. Resta il testo originale.");
const sourceBooks=(ws,key)=>inPrintOrder(ws.state.books.filter(b=>b.enabled && includesBook(b,key)));

export function volumeCoverage(ws,prefs,key="") {
  let total=0,ready=0,books=0;
  for(const book of sourceBooks(ws,key)) {
    const saved=volumeFor(ws,book.head,prefs);
    const rows=ws.parsed.get(book.head);
    books++;
    for(const [i,row] of rows.entries()){
      total+=1+row.blocks.length;
      ready+=saved?.rows[i].filter(text=>text!=null).length??0;
    }
  }
  return {total,ready,books};
}

async function part(s,prefs,terms,model,signal,table) {
  signal?.throwIfAborted();
  const raw=s.trim();
  if(!raw || !/\p{L}/u.test(raw) || /^!.*\.(?:png|webp|gif|jpe?g|svg)$/i.test(raw))return s;
  if(table && prefs.from==="en" && prefs.to==="it"){
    const label=diceColumn(raw,terms);
    if(label)return s.replace(raw,()=>label);
  }
  const prefix=raw.match(/^[A-Z][.)]\s+/)?.[0]??"";
  const mask=protect(raw.slice(prefix.length),terms,{},prefs,true);
  // A code, dice expression or a glossary entry needs no model round trip.
  const text=prefix+(/\p{L}/u.test(mask.input.replace(/⟦T\d+⟧/g,""))?
    await translate(mask,model,signal):mask.restore(mask.input));
  if(!readableText(text) || /[|\r\n]/.test(text) || !keepsValues(raw,text))throw unsafe();
  return s.replace(raw,()=>text);
}

export async function translateUnit(original,prefs,terms,model,signal) {
  if(!readableText(original))throw unsafe();
  const pieces=original.split(/([|\n])/);
  // Keep the literal table layout, punctuation and empty cells. A single
  // unsafe cell leaves the entire original block intact for a retry.
  const table=original.includes("|");
  for(let i=0;i<pieces.length;i+=2)pieces[i]=await part(pieces[i],prefs,terms,model,signal,table);
  const text=pieces.join("");
  if(!readableText(text) || !keepsValues(original,text))throw unsafe();
  return text;
}

function checkSource(ws,book) {
  const active=ws.state.books.find(b=>b.id===book.id);
  if(!active?.enabled || active.head!==book.head)throw Error("La fonte è cambiata. Riprendi dalle edizioni attive.");
}

// The browser sometimes treats a protected area code as the first word of
// a sentence. Match case only on the following word in an Italian heading.
function headingCase(original,value,terms) {
  const prefix=original.match(/^(?:[A-Z]{0,4}\d{1,4}[A-Za-z]?|[A-Z])[.):]\s+(?=\p{Lu})/u)?.[0];
  if(!prefix || value.length>=600 || !value.startsWith(prefix))return value;
  const label=value.slice(prefix.length);
  if(!/^\p{Ll}/u.test(label) || terms.some(t=>label.startsWith(t.value||t.label)))return value;
  return prefix+label.replace(/^\p{Ll}/u,c=>c.toLocaleUpperCase("it"));
}

export async function prepareVolumes(ws,settings,key,model,{signal,onProgress=()=>{},checkpoint=64}={}) {
  const prefs={...settings,scope:"all"};
  const terms=checkSettings(prefs);
  for(const t of ws.state.topics??[])if(t.kind==="person"){
    for(const label of [t.name,...t.aliases??[]])terms.push({label});
  }
  const books=sourceBooks(ws,key);
  if(!books.length)throw Error("Seleziona almeno una fonte attiva.");
  const progress={...volumeCoverage(ws,prefs,key),failed:0,paused:false};
  const notify=(book,saving=false)=>onProgress({...progress,name:book.name,saving});
  const memory=new Map();
  for(const book of books) {
    if(signal?.aborted)break;
    checkSource(ws,book);
    const digest=book.head;
    const source=ws.parsed.get(digest);
    const saved=volumeFor(ws,digest,prefs);
    const rows=source.map(row=>Array(row.blocks.length+1).fill(null));
    const volume={digest,layout:layoutHash(source),rows,
      method:saved?.method??"Traduzione automatica del browser"};
    const pack={type:LANGUAGE_FILE,version:1,from:prefs.from,to:prefs.to,volumes:[volume]};
    let changed=0,last=Date.now();
    async function flush(){
      if(!changed)return;
      notify(book,true);
      // A pending GM save has priority. The final plan also verifies the
      // revision, original digest and any concurrent volume import.
      while(ws.saving)await new Promise(resolve=>setTimeout(resolve,30));
      checkSource(ws,book);
      const plan=planVolumes(ws,pack);
      const writing=plan.apply({preserveView:true});
      ws.volumeSave=writing;
      try{await writing;}
      finally{if(ws.volumeSave===writing)delete ws.volumeSave;}
      for(const row of rows)row.fill(null);
      changed=0;last=Date.now();
    }
    notify(book);
    sections:for(const [i,row] of source.entries()){
      const units=[row.title,...row.blocks.map(b=>b.text)];
      for(const [j,text] of units.entries()){
        if(signal?.aborted)break sections;
        if(saved?.rows[i][j]!=null)continue;
        checkSource(ws,book);
        try{
          const value=memory.get(text)??await translateUnit(text,prefs,terms,model,signal);
          if(signal?.aborted)break sections;
          if(!j && (value.length>600 || /[\u0000-\u001f]/.test(value) || !keepsValues(text,value,true)))throw unsafe();
          if(text.length<240 && memory.size<5000)memory.set(text,value);
          rows[i][j]=prefs.to==="it" && (!j || row.blocks[j-1].kind==="heading")?headingCase(text,value,terms):value;
          changed++;progress.ready++;
        }catch(error){
          if(signal?.aborted)break sections;
          if(error?.name==="InvalidStateError" || error?.name==="NotAllowedError"){
            await flush();
            throw Error("Il traduttore locale si è fermato. Riprendi per elaborare i brani rimasti.");
          }
          progress.failed++;
        }
        notify(book);
        if(changed>=checkpoint || Date.now()-last>=30000)await flush();
      }
    }
    await flush();
  }
  progress.paused=!!signal?.aborted;
  return progress;
}
