// An encounter may be printed beside several forms of the same creature.
// These are reading shortcuts. Only the original table drives the draft.
import { fold } from "./import.js";
import { workKey } from "./shelves.js";
import { statName } from "./readerStats.js";
import { variationButton } from "./valueVariants.js";
import { el,button,select,row,dialog,dismiss } from "./ui.js";

const key=name=>fold(name).replace(/[’‘ʼ]/g,"'").replace(/\s+/g," ").replace(/^the /,"");
const active=row=>!row.old && row.book.enabled;
export function encounterSheets(current,section,raw) {
  const name=key(raw);
  if(!name || !active(section))return [];
  const matches=[];
  for(const entry of current){
    if(!active(entry))continue;
    if(entry.cardFor?entry.cardFor.digest!==section.digest:workKey(entry.book)!==workKey(section.book))continue;
    for(const [index,b] of entry.blocks.entries()){
      const title=statName(b,b.text);
      if(!title)continue;
      const full=key(title);
      if(name!==full && !full.startsWith(name+", "))continue;
      const range=entry.id===section.id?0:entry.book.id===section.book.id?1:2;
      matches.push({row:entry,index,range,exact:full===name});
    }
  }
  return matches.sort((a,b)=>a.range-b.range || Number(b.exact)-Number(a.exact));
}

export function previewMember(app,base,section,index,name,label,origin,print) {
  const library=()=>app.creature(section,{name,label:name},index,base);
  const hits=encounterSheets(app.ws.current,section,name);
  if(!hits.length)return library();
  const local=h=>app.translations.text(h.row,h.index);
  const title=h=>statName(h.row.blocks[h.index],local(h)) || app.translations.title(h.row);
  let which=0,original=false;
  const detail=el("div","member-body");
  const source=el("small","origin");
  const toggle=button("Originale",()=>{original=!original;render();});
  const options=hits.map((h,n)=>[String(n),(n+1)+" · "+title(h)+" · "+origin(app,h.row)]);
  const pick=hits.length>1 && select("Scheda della fonte",options,"0",id=>{
    which=Number(id);original=false;render();
  });
  const locate=button("Vai al testo",()=>{
    dismiss();
    app.passage(hits[which]);
  },"","book");
  function render(){
    const h=hits[which],b=h.row.blocks[h.index];
    const value=local(h);
    toggle.hidden=value===b.text;
    toggle.textContent=original?"Traduzione":"Originale";
    source.textContent=origin(app,h.row)+" › "+app.translations.title(h.row);
    detail.replaceChildren(print(h.row,b,original?b.text:value));
    const differences=variationButton(app,h.row,h.index,origin,present);
    if(differences)detail.prepend(differences);
    detail.scrollTop=0;
  }
  render();
  function present(){
    const modal=dialog(label,
      row(hits.length>1 && el("small","grow",hits.length+" schede"),toggle,
        locate,button("Bestiario",()=>{dismiss();return library();},"","swords")),
      pick,source,detail);
    modal.className="member-sheet";
  }
  present();
}
