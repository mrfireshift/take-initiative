// Stored alongside the GM's annotations, never in the published documents.
// Each language pair has independent, exact inputs for print and GM wording.
import { fold } from "./import.js";
import { accepts } from "./editions.js";

export const preferences=Object.freeze({from:"en",to:"it",scope:"read",personal:false,glossary:""});
export const languages=Object.freeze([
  ["it","Italiano"],["en","Inglese"],["fr","Francese"],["de","Tedesco"],["es","Spagnolo"],
  ["pt","Portoghese"],["nl","Olandese"],["pl","Polacco"],["ja","Giapponese"],["zh","Cinese"],
  ["ru","Russo"],["uk","Ucraino"],["cs","Ceco"],["sv","Svedese"],["ko","Coreano"],
]);
const pair=(a,b)=>a!==b && [a,b].every(lang=>languages.some(([key])=>key===lang));
const hex=value=>typeof value==="string" && /^[a-f0-9]{64}$/.test(value);
export const readableText=text=>typeof text==="string" && text.length<=30000 && !!text.trim() &&
  !/[\u0000\u202a-\u202e\u2066-\u2069⟦⟧]/u.test(text);

export function glossary(raw) {
  if(typeof raw!=="string" || raw.length>8000)throw Error("Usa un glossario entro 8.000 caratteri.");
  const found=new Set(),terms=[];
  for(const entry of raw.split(/\r?\n/)){
    if(!entry.trim())continue;
    const [label,value,...other]=entry.split("=").map(t=>t.trim());
    if(other.length || [label,value??label].some(t=>!readableText(t) || t.length>100 || /\d|[<>]/u.test(t))){
      throw Error("Indica un nome o una coppia per riga. Evita numeri e codici, già protetti.");
    }
    const key=fold(label);
    if(!key || found.has(key))throw Error("Controlla i termini vuoti o ripetuti nel glossario.");
    if(found.size>=120)throw Error("Puoi indicare fino a 120 termini.");
    found.add(key);
    terms.push({label,value});
  }
  return terms;
}

export function checkSettings(prefs) {
  if(!prefs || !pair(prefs.from,prefs.to))throw Error("Scegli due lingue diverse.");
  if(!["read","all"].includes(prefs.scope) || typeof prefs.personal!=="boolean")throw Error("Verifica le impostazioni di lettura.");
  return glossary(prefs.glossary);
}

export const translationKey=r=>[r.digest,r.id,r.index,r.own,r.input,r.source,r.target].join("/");

export function validTranslation(state,block,title=()=>false) {
  if(state==null)return true;
  try {checkSettings(state.prefs);} catch {return false;}
  const keys=new Set();
  return (state.hidden==null || typeof state.hidden==="boolean") &&
    Array.isArray(state.entries) && state.entries.length<=10000 && state.entries.every(r=>{
    if(!r || r.engine!=="browser-1" || !pair(r.source,r.target) || !hex(r.input) || !hex(r.terms) ||
      !hex(r.digest) || typeof r.id!=="string" ||
      !(r.index===-1 ? r.heading===true && r.edited && !r.own && title(r.digest,r.id) && r.text?.length<=600 && !/[\n\r]/.test(r.text) :
        r.heading==null && block(r.digest,r.id,r.index)) ||
      typeof r.own!=="boolean" || typeof r.edited!=="boolean" || (r.loaded!=null && r.loaded!==true) || !readableText(r.text))return false;
    const key=translationKey(r);
    if(keys.has(key))return false;
    keys.add(key);
    return true;
  });
}

// Never reattach by text alone. The approval chain is rebuilt from the actual
// editions by the notebook. A changed paragraph needs its own review.
export function savedFor(state,item) {
  if(!state)return;
  const {section,ref}=item;
  let best;
  for(const saved of state.entries){
    if(saved.id!==ref.id || saved.index!==ref.index || saved.own!==ref.own || saved.input!==ref.input ||
      saved.source!==ref.source || saved.target!==ref.target || !accepts(section,saved.digest))continue;
    if(saved.digest===ref.digest && saved.edited)return saved;
    if(saved.edited || (!best?.edited && saved.terms===ref.terms && (!best || saved.digest===ref.digest)))best=saved;
  }
  return best;
}

// A reading and its target-language wording can be one notebook edit.
export function mergeTranslations(ws,state,list) {
  const byKey=new Map(state.entries.map((r,i)=>[translationKey(r),i]));
  for(const entry of list){
    const section=ws.rows.get(entry.id);
    if(!section?.book.enabled || section.old || section.digest!==entry.digest)throw Error("La fonte è cambiata. Riapri la sezione.");
    if(!entry.edited && savedFor(state,{section,ref:entry})?.edited)continue;
    const key=translationKey(entry),i=byKey.get(key);
    if(i!=null)state.entries[i]={...entry};
    else {byKey.set(key,state.entries.length);state.entries.push({...entry});}
  }
  if(state.entries.length>10000)throw Error("Hai raggiunto il limite di traduzioni. Conserva solo le letture utili.");
}

export function saveTranslations(ws,prefs,list,hidden=false) {
  checkSettings(prefs);
  return ws.edit(d=>{
    const state=d.translation??={entries:[]};
    if(hidden)state.hidden=true;
    else delete state.hidden;
    state.prefs={...prefs};
    mergeTranslations(ws,state,list);
  });
}
