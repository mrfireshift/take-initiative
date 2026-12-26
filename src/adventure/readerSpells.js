// Read-only lookup. Caller imports this file on demand, so the spell catalog
// and private reference packs do not become part of the reader's startup.
import { getSpellCatalog, getSpellDefinition } from "../spells-srd.js";
import { loadSpellbookSpellReference, spellbookSpellDetails } from "../spellbookCatalog.js";
import { fold } from "./import.js";
import { button, dialog, dismiss, el, hint, row, status } from "./ui.js";

const key=raw=>fold(raw).replace(/[’‘ʼ]/g,"'").replace(/\s+/g," ").trim();
const title=s=>s.catalogLabel || s.displayName || s.name;
const source=s=>s.sourceTitle || s.source || "SRD 5.1";
const level=s=>s.level===0?"Trucchetto":s.level+"° livello";
let spells;
function index(){
  return spells??=getSpellCatalog().map(entry=>({
    entry, names:new Set([entry.name,entry.displayName,entry.catalogLabel,...entry.aliases].filter(Boolean).map(key)),
  })).sort((a,b)=>title(a.entry).localeCompare(title(b.entry),"it"));
}

// Multiple named editions must never silently select the first homonym.
// A source code in the document is provenance, not a catalog identifier.
export function spellMatches(raw) {
  const name=key(raw);
  if(!name || name.length>140)return {exact:[],more:[]};
  const exact=[],more=[];
  for(const {entry,names} of index()){
    if(names.has(name))exact.push(entry);
    else if([...names].some(n=>n.includes(name)))more.push(entry);
  }
  // The canonical catalog also owns the English aliases of some books.
  const alias=exact.length?null:getSpellDefinition(name);
  if(!exact.length && alias){
    exact.push(alias);
    const i=more.findIndex(s=>s.id===alias.id);
    if(i>=0)more.splice(i,1);
  }
  return {exact,more};
}

// A translated label or a title without the inventor's name can suggest
// a catalog entry. Neither can prove which edition the author intended.
export function spellSuggestions(name,local) {
  const {exact,more}=spellMatches(name);
  if(exact.length)return {exact,more};
  const short=key(name).replace(/^[\p{L}\p{M}\-]+'s /u,"");
  const candidates=new Map(more.map(s=>[s.id,s]));
  for(const other of [local,short]){
    if(!other || key(other)===key(name))continue;
    const alt=spellMatches(other);
    for(const entry of alt.exact.length?alt.exact:alt.more)candidates.set(entry.id,entry);
  }
  return {exact,more:[...candidates.values()]};
}

export async function inspectSpell(app,base,ref) {
  const canOpen=()=>app.current?.id===base.id && !document.getElementById("modal").open;
  if(!canOpen())return;
  status("Apro il compendio…");
  try {await loadSpellbookSpellReference();}
  finally {if(!document.getElementById("modal").open)status("");}
  if(!canOpen())return;
  const from=[ref.name,ref.book].filter(Boolean).join(" · ");
  const find=button("Cerca nelle fonti",()=>{dismiss();app.find(ref.name);},"","search","Cerca nelle fonti · "+ref.name);
  function show(entry){
    const details=spellbookSpellDetails(entry.id);
    const caption=[level(entry),details?.school,source(entry)].filter(Boolean).join(" · ");
    const body=el("div","spell-body");
    const fields=el("dl","spell-fields");
    for(const [name,value] of [
      ["Lancio",details?.castingTime],["Gittata",details?.range],
      ["Componenti",details?.components],["Durata",details?.duration],
    ]){
      if(value)fields.append(el("dt","",name),el("dd","",value));
    }
    if(fields.childElementCount)body.append(fields);
    if(details?.description)body.append(el("div","prose",details.description));
    else body.append(hint(details?.missingText?"Per il testo completo serve la raccolta privata del manuale in questo browser.":
      "Testo della regola non disponibile nel compendio locale."));
    if(details?.higherLevels)body.append(el("h3","","Ai livelli superiori"),el("div","prose",details.higherLevels));
    const modal=dialog(title(entry),
      el("small","origin",caption),
      row(el("small","grow","Dal testo · "+from),
        button("Altri incantesimi",()=>choose(""),"","book"),find),body);
    modal.className="spell-reference";
  }
  function choose(initial){
    const input=el("input");
    input.type="search";
    input.value=initial;
    input.placeholder="Nome italiano o inglese";
    input.setAttribute("aria-label","Cerca un incantesimo nel compendio");
    const list=el("div","spell-options");
    let unique;
    const update=()=>{
      const name=input.value.trim();
      const {exact,more}=name?spellSuggestions(name,name===ref.name?ref.local:null):{exact:[],more:index().map(x=>x.entry)};
      unique=exact.length===1?exact[0]:null;
      const matches=[...exact,...more];
      list.replaceChildren();
      if(name && !exact.length)list.append(hint(matches.length?
        "Nessuna corrispondenza esatta. Controlla le alternative nel compendio.":
        "Nessuna corrispondenza. Puoi cambiare il nome o cercare nelle fonti."));
      for(const entry of matches.slice(0,40)){
        const b=button("",()=>show(entry),"jump");
        b.append(el("strong","grow",title(entry)),el("small","",level(entry)+" · "+source(entry)));
        list.append(b);
      }
      if(matches.length>40)list.append(hint("Primi 40 di "+matches.length+". Restringi la ricerca per vedere gli altri."));
      list.scrollTop=0;
    };
    input.oninput=update;
    input.onkeydown=e=>{
      if(e.key==="Enter" && !e.isComposing && unique){
        e.preventDefault();
        show(unique);
      }
    };
    update();
    const modal=dialog("Incantesimi",row(el("small","grow","Dal testo · "+from),find),input,list);
    modal.className="spell-reference";
    input.focus();input.select();
  }
  const {exact}=spellMatches(ref.name);
  if(exact.length===1 && !ref.book)show(exact[0]);
  else choose(ref.name);
}
