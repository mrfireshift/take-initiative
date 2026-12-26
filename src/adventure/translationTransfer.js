// A file of translations is optional and private. Use a digest + section
// ordinal + block + input hash, so a separate import of the very same book
// can use it without inheriting section UUIDs, notes, choices or map points.
import { segment,canTranslate } from "./translationCore.js";
import { reading } from "./reading.js";
import { validTranslation, savedFor, translationKey, checkSettings } from "./translationRecords.js";
import { accepts } from "./editions.js";
import { volumeFor } from "./languageVolumes.js";

const type="ti-private-translations";
const active=(r,options)=>options.from===r.source && options.to===r.target;
const prefsOf=p=>({from:p.from,to:p.to,glossary:p.glossary,personal:p.personal,scope:p.scope});

function exact(ws,section,r,prefs) {
  if(!section?.book.enabled || section.old || !accepts(section,r.digest) || !active(r,prefs))return;
  const block=section.blocks[r.index];
  const own=r.own?reading(ws,section,r.index)?.text:undefined;
  if(r.own?own==null:r.edited ? !block && r.index!==-1 : !canTranslate(block,"all"))return;
  try{
    const item=segment(section,r.index,prefs,ws.state.topics,own);
    if(item.ref.input===r.input && (r.edited || item.ref.terms===r.terms))return item;
  }catch{return;}
}

// Only matching editions enter the index. An obsolete translation cannot
// cause a search hit for a changed paragraph. Index per section to avoid a
// full scan of every entry for every search result.
export function translationIndex(ws,prefs) {
  const saved=ws.state.translation;
  const entries=new Map(),index=new Map();
  for(const entry of saved?.entries??[]){
    if(!active(entry,prefs))continue;
    if(!entries.has(entry.id))entries.set(entry.id,[]);
    entries.get(entry.id).push(entry);
  }
  for(const [id,rows] of entries){
    const section=ws.rows.get(id);
    const found=new Map();
    for(const entry of rows){
      const item=exact(ws,section,entry,prefs);
      if(!item)continue;
      const best=savedFor({entries:rows},item);
      if(best!==entry)continue;
      found.set(translationKey(item.ref),{...best,digest:section.digest});
    }
    if(found.size)index.set(id,[...found.values()]);
  }
  return index;
}

export function translatedSearch(ws,prefs) {
  const out=new Map();
  const saved=translationIndex(ws,prefs);
  for(const section of ws.current){
    if(!section.book.enabled)continue;
    const parallel=volumeFor(ws,section.digest,prefs)?.rows[section.index];
    const personal=[],visible=new Map();
    for(const entry of saved.get(section.id)??[]){
      if(entry.own){if(prefs.personal)personal.push(entry);}
      else if(prefs.scope==="all" || section.blocks[entry.index]?.kind==="read")visible.set(entry.index,entry);
    }
    if(parallel)for(const [n,text] of parallel.entries()){
      const index=n-1;
      if(!text || visible.get(index)?.edited || (prefs.scope!=="all" && section.blocks[index]?.kind!=="read"))continue;
      visible.set(index,{index,text,target:prefs.to,volume:true});
    }
    if(visible.size || personal.length)out.set(section.id,[...visible.values(),...personal]);
  }
  return out;
}

export function exportTranslations(ws) {
  const prefs=ws.state.translation?.prefs;
  if(!prefs)throw Error("Salva prima una traduzione.");
  const entries=[];
  for(const [id,rows] of translationIndex(ws,prefs)){
    const ordinal=String(ws.rows.get(id).index);
    for(const r of rows){
      const {edited,text,digest,index,source,target,own,input,terms,engine}=r;
      entries.push({id:ordinal,edited,text,digest,index,source,target,own,input,terms,engine,...(index===-1?{heading:true}:{})});
    }
  }
  if(!entries.length)throw Error("Nessuna traduzione compatibile con le edizioni attive.");
  return {type,schema:1,prefs:prefsOf(prefs),entries};
}

export function planTranslations(ws,file) {
  const ordinal=(_,id)=>/^(0|[1-9]\d{0,3})$/.test(id);
  if(file?.type!==type || file.schema!==1 ||
      !validTranslation(file,(d,id,i)=>ordinal(d,id) && Number.isSafeInteger(i) && i>=0,ordinal)){
    throw Error("File di traduzioni non valido. Usa il file privato esportato da Traduci.");
  }
  const state=ws.state.translation;
  const prefs=prefsOf(file.prefs);
  if(state?.prefs.glossary)prefs.glossary=state.prefs.glossary;
  checkSettings(prefs);
  const versions=new Map(ws.state.books.filter(b=>b.enabled).map(b=>[b.head,b.editions.find(v=>v.digest===b.head)]));
  const entries=[],upgrades=[];
  let existing=0,skipped=0;
  for(const r of file.entries){
    const id=versions.get(r.digest)?.ids[Number(r.id)];
    const section=ws.rows.get(id);
    const item=section?.digest===r.digest && exact(ws,section,r,prefs);
    if(!item){skipped++;continue;}
    const current=savedFor(state,item);
    const record={...item.ref,edited:r.edited,text:r.text,loaded:true};
    if(current?.edited || current?.text===record.text)existing++;
    else if(current && r.edited)upgrades.push(record);
    else if(current)existing++;
    else entries.push(record);
  }
  return {prefs,entries,upgrades,skipped,existing};
}
