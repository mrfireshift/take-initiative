import { sourceHash } from "../sourceHash.js";
import { rulePhrases } from "./italianRules.js";
import { decision, childrenOf } from "./workspace.js";
import { itinerary } from "./markers.js";
import { reading, priorReadings, joinedReadings, passages } from "./reading.js";
import { checkSettings, readableText, translationKey } from "./translationRecords.js";
export { glossary, savedFor, saveTranslations, preferences, translationKey } from "./translationRecords.js";

const prose=new Set(["read","quote","story","list","lore","profile","aside","secret","combat","reference"]);
export const canTranslate=(block,scope)=>!!block && (scope==="all"?prose.has(block.kind):block.kind==="read") &&
  !block.groups?.length && !/(^|\n)\s*\|/.test(block.text) && !!block.text.trim();

const options=prefs=>({sourceLanguage:prefs.from,targetLanguage:prefs.to});
export async function languageSupport(api,prefs) {
  if(!api?.availability || !api?.create)return "unavailable";
  try{return await api.availability(options(prefs));}catch{return "unavailable";}
}

// Call synchronously from the activation button. No network translator, remote
// fallback or page-wide translation, even when the browser denies the API.
export function createTranslator(api,prefs,signal,progress) {
  checkSettings(prefs);
  if(!api?.create)throw Error("Traduzione locale non disponibile in questa finestra.");
  return api.create({...options(prefs),signal,monitor:monitor=>{
    monitor.addEventListener("downloadprogress",event=>{
      if(!signal.aborted && Number.isFinite(event.loaded))progress(Math.min(100,Math.max(0,Math.round(event.loaded*100))));
    });
  }});
}

// Literal terms, not user regular expressions. Protect numbers and room IDs
// before finding the remaining words. Never accept missing or repeated markers.
const fixed=/(?<![\p{L}\d_])(?:[+-]?(?:\d+)?d\d+(?:[ \t]*[+\-−][ \t]*\d+)?|[a-z]{1,4}\d{1,4}[a-z]?)(?![\p{L}\d_])|[+\-−]?\d+(?:[.,:/]\d+)*/giu;
const marker=/⟦\s*T\s*(\d+)\s*⟧/giu;
const failure=()=>Error("Numeri o termini da verificare. Resta l’originale.");
const edge=c=>c && /[\p{L}\d_]/u.test(c);

// English prose often spells out distances. Translators may convert some
// of these to metric even in the middle of a passage. Keep the table's units
// together with the value (including the common hyphenated adjective form).
const small="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens="twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const numbers=new Map(small.map((name,i)=>[name,i]));
for(const [i,t] of tens.entries()){
  numbers.set(t,20+i*10);
  for(let n=1;n<10;n++)numbers.set(t+" "+small[n],20+i*10+n);
}
const units=[
  [["foot","feet","ft"],"piede","piedi"],[["inch","inches"],"pollice","pollici"],
  [["yard","yards"],"iarda","iarde"],[["mile","miles"],"miglio","miglia"],
  [["pound","pounds","lbs","lb"],"libbra","libbre"],
];
const numberPattern="(?:\\d+(?:[.,]\\d+)*|"+small.join("|")+"|(?:"+tens.join("|")+")(?:[ -](?:"+small.slice(1,10).join("|")+"))?)";
const distance=new RegExp("(?<![\\p{L}\\d_.,])("+numberPattern+")[\\t -]+("+units.flatMap(u=>u[0]).join("|")+")(?![\\p{L}\\d_])","giu");
const firstIt="zero un due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove".split(" ");
const tensIt="venti trenta quaranta cinquanta sessanta settanta ottanta novanta".split(" ");
function writtenIt(n,single) {
  if(n===1 && (single==="libbra" || single==="iarda"))return "una";
  if(n<20)return firstIt[n];
  const base=tensIt[Math.floor(n/10)-2],unit=n%10;
  return (unit===1 || unit===8?base.slice(0,-1):base)+(!unit?"":unit===1?"uno":unit===3?"tré":firstIt[unit]);
}
function measures(text,preserveWords) {
  const values=[];
  for(const match of text.matchAll(distance)){
    const [raw,n,unit]=match;
    const value=numbers.get(n.toLowerCase().replace("-"," "))??n;
    const [,single,plural]=units.find(u=>u[0].includes(unit.toLowerCase()));
    const end=match.index+raw.length;
    const adjective=/^-(?:wide|high|tall|long|deep|thick|square)\b/i.test(text.slice(end,end+8));
    const printed=preserveWords && typeof value==="number"?writtenIt(value,single):value;
    values.push({start:match.index,end:end+Number(adjective),space:adjective,value:printed+" "+(Number(value)===1?single:plural)});
  }
  return values;
}

export function protect(text,terms=[],block={},prefs,wholeVolume=false) {
  if(!readableText(text))throw Error("Brano troppo lungo o segnaposto già presenti nel testo.");
  const matches=prefs?.from==="en" && prefs.to==="it"?measures(text,wholeVolume):[];
  for(const m of text.matchAll(fixed)){
    matches.push({start:m.index,end:m.index+m[0].length,value:m[0]});
    if(matches.length>4000)throw failure();
  }
  const names=[...terms,...[...block.refs??[],...block.links??[],...block.creatures??[]].map(b=>({label:b.label}))];
  const customStart=matches.length;
  for(const {label,value} of names){
    if(!label || label.length>160 || /\d/.test(label))continue;
    const hits=passages(text,label,501);
    if(hits.length>500)throw failure();
    for(const {start,end} of hits){
      if((edge(text[start]) && edge(text[start-1])) || (edge(text[end-1]) && edge(text[end])))continue;
      matches.push({start,end,value:value??text.slice(start,end)});
      if(matches.length>4000)throw failure();
    }
  }
  if(prefs?.from==="en" && prefs.to==="it"){
    const rules=rulePhrases(text,matches.slice(customStart),wholeVolume);
    if(matches.length+rules.length>8000)throw failure();
    matches.push(...rules);
  }
  let offset=0,input="";
  const restore=[];
  for(const {start,end,value,space} of matches.sort((a,b)=>a.start-b.start||b.end-a.end)){
    if(start<offset)continue;
    input+=text.slice(offset,start)+"⟦T"+restore.length+"⟧"+(space?" ":"");
    restore.push(value);
    offset=end;
  }
  input+=text.slice(offset);
  return {input,terms:sourceHash(JSON.stringify([input,restore])),restore(result){
    if(typeof result!=="string" || result.length>60000 || !result.trim() || /[⟦⟧\d]/.test(result.replace(marker,"")))throw failure();
    const seen=new Set();
    const text=result.replace(marker,(_,n)=>{
      if(!Object.hasOwn(restore,n) || seen.has(n))throw failure();
      seen.add(n);
      return restore[n];
    });
    if(seen.size!==restore.length || !readableText(text))throw failure();
    return text;
  }};
}

export function segment(section,index,prefs,topics=[],personal) {
  const block=index===-1 && personal==null ? {text:section.title,kind:"heading"} : section.blocks[index];
  if(section.old || !block)throw Error("Sezione non disponibile.");
  const text=personal??block.text;
  const terms=checkSettings(prefs);
  for(const t of topics)if(t.kind==="person"){
    for(const label of [t.name,...t.aliases??[]])terms.push({label});
  }
  const mask=protect(text,terms,block,prefs);
  const ref={id:section.id,digest:section.digest,index,source:prefs.from,target:prefs.to,own:personal!=null,
    input:sourceHash(text),terms:mask.terms,engine:"browser-1",...(index===-1?{heading:true}:{})};
  return {ref,section,text,mask};
}

export async function translate(mask,model,signal) {
  let remaining=mask.input,result="";
  while(remaining){
    signal?.throwIfAborted();
    let end=remaining.length;
    if(end>1100){
      const first=remaining.slice(0,1100);
      end=Math.max(first.lastIndexOf(". "),first.lastIndexOf("! "),first.lastIndexOf("? "),first.lastIndexOf("\n"));
      if(end<460)end=first.lastIndexOf(" ");
      if(end<1)throw Error("Frase troppo lunga. Resta l’originale.");
      end++;
    }
    const source=remaining.slice(0,end);
    remaining=remaining.slice(end);
    const raw=source.trim();
    if(!raw){result+=source;continue;}
    const translated=await model.translate(raw,{signal});
    signal?.throwIfAborted();
    if(typeof translated!=="string" || !translated.trim())throw failure();
    result+=source.slice(0,source.indexOf(raw))+translated.trim()+source.slice(source.indexOf(raw)+raw.length);
  }
  return mask.restore(result);
}

// The itinerary batch is restricted to what the GM chose to read.
// It uses the same visibility gates as the speaker. Never collect notes or cues.
export function agendaSegments(ws,prefs,skipped=()=>{}) {
  checkSettings(prefs);
  const seen=new Set(),visited=new Set(),out=[];
  const add=(section,index,custom)=>{
    let item;
    try {item=segment(section,index,prefs,ws.state.topics,custom);}
    catch {skipped();return;}
    const key=translationKey(item.ref);
    if(!seen.has(key)){out.push(item);seen.add(key);}
    if(out.length>250)throw Error("Più di 250 brani. Riduci la scaletta o traduci mentre leggi.");
  };
  const visit=base=>{
    if(base.old || visited.has(base.id))return;
    visited.add(base.id);
    const {row:story,status}=decision(ws,base,"story");
    if(["suspended","review"].includes(status) || priorReadings(ws,story)?.pending)return;
    const joins=joinedReadings(ws,base,story).filter(j=>j.active);
    const after=i=>{for(const j of joins)if(j.after===i)add(j.source,j.index);};
    after(-1);
    story.blocks.forEach((b,index)=>{
      const edit=reading(ws,story,index);
      if(edit?.text && prefs.personal)add(story,index,edit.text);
      else if(!edit && canTranslate(b,"read"))add(story,index);
      after(index);
    });
    // A pure table of contents stands for its subsections. A page with
    // actual text never silently translates the entire rest of its chapter.
    if(!story.blocks.length)for(const child of childrenOf(ws,story))visit(child);
  };
  for(const base of itinerary(ws))if(ws.state.cards[base.id]?.star)visit(base);
  return out;
}
