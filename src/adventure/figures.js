import { el, button, row, hint, select, dialog, dismiss, status, run } from "./ui.js";
import { attached, rasterName, figureList, matchFigures, saveFigures } from "./figureStore.js";
import { makePreview } from "./raster.js";
import { contentDigest } from "./workspace.js";
import { works } from "./shelves.js";

function photo(item) {
  const img=el("img");
  img.alt=item.name;
  if(item.width){img.width=item.width;img.height=item.height;}
  img.loading="lazy";
  img.decoding="async";
  img.src=item.url;
  return img;
}

function view(item) {
  const frame=el("div","figure-scroll");
  const zoom=button("",()=>{
    const large=zoom.classList.toggle("native");
    zoom.title=large?"Adatta alla finestra":"Ingrandisci";
    zoom.setAttribute("aria-label",zoom.title);
    if(!large)frame.scrollTo(0,0);
  },"figure-zoom","","Ingrandisci");
  zoom.append(photo(item));
  frame.append(zoom);
  dialog(item.name,frame,hint("Anteprima privata · "+item.width+" × "+item.height+
    " · Originale SHA-256 "+item.original.slice(0,12)+"…")).className="figure-view";
}

export function illustrated(ws,section,block,text,fragment) {
  const pictures=new Map();
  for(const {title} of block.links??[]){
    if(!rasterName(title))continue;
    const item=attached(ws,section,title);
    if(item)pictures.set("!"+title,item);
  }
  if(!pictures.size)return;
  const container=el("div","table-text illustrated");
  const shown=new Set();
  function insert(item){
    const open=button("",()=>view(item),"figure-preview","","Ingrandisci · "+item.name);
    open.append(photo(item));
    container.append(open);
    shown.add(item);
  }
  let lines=[];
  function flush() {
    const value=lines.join("\n").trim();
    if(value)container.append(fragment(value));
    lines=[];
  }
  for(const line of text.split("\n")){
    const item=pictures.get(line.trim());
    if(!item)lines.push(line);
    else {flush();insert(item);}
  }
  flush();
  for(const item of pictures.values())if(!shown.has(item))insert(item);
  return container;
}

export function figureDialog(app,files=[]) {
  const {ws}=app;
  const choices=[["","Tutte le fonti attive"]];
  for(const group of works(ws.state.books.filter(b=>b.enabled))){
    const available=group.books.filter(b=>figureList(ws,b.id).size);
    if(available.length>1)choices.push([group.key,group.name+" · Tutta l’opera"]);
    for(const book of available)choices.push([book.id,app.translations.bookName(book)]);
  }
  const scope=select("Destinazione delle figure",choices,"",preview);
  const input=el("input");
  input.type="file";input.multiple=true;input.hidden=true;
  input.accept=".png,.jpg,.jpeg,.webp";
  input.onchange=run(()=>{files=Array.from(input.files);input.value="";preview();});
  const pick=button("Scegli figure",()=>input.click(),"","add");
  const replace=el("input"),shared=el("input");
  replace.type=shared.type="checkbox";
  replace.onchange=shared.onchange=preview;
  const existing=el("label","row",replace,"Sostituisci le anteprime esistenti");
  const repeated=el("label","row",shared,"Usa lo stesso file nei volumi dell’opera che lo citano");
  const info=hint(""),list=el("div","figure-files");
  const go=button("",prepare,"primary");
  const modal=dialog("Collega figure",hint("Scegli le immagini citate nei documenti. Il nome deve coincidere, incluse le maiuscole. Salvo solo anteprime private nella copia del GM."),
    input,scope,row(pick,info),repeated,existing,list,row(go,button("Annulla",dismiss)),
    hint("PNG, JPEG e WebP statici · fino a 32 MiB e 32 megapixel per immagine."));
  modal.className="figure-dialog";

  function plan(){return matchFigures(ws,files,scope.value,replace.checked,shared.checked);}
  function preview() {
    const {matches,skipped,existing:count,repeated:n}=plan();
    const names=figureList(ws,scope.value);
    const connected=[...names].filter(([name,books])=>books.every(b=>attached(ws,{digest:b.head},name)));
    existing.hidden=!count&&!replace.checked;
    repeated.hidden=!n&&!shared.checked;
    list.replaceChildren();
    info.textContent=files.length?files.length+" file · "+skipped.length+" esclusi · "+count+" già collegati":
      connected.length+" / "+names.size+" nomi collegati";
    for(const item of matches)list.append(el("small","",item.name+(item.digests.length>1?" · "+item.digests.length+" volumi":"")));
    if(!files.length)for(const [name,books] of names)
      if(!books.every(b=>attached(ws,{digest:b.head},name)))list.append(el("small","",name));
    if(skipped.length)list.prepend(el("details","alert",el("summary","","Nomi assenti, duplicati o in più opere · "+skipped.length),
      ...skipped.map(name=>el("small","",name))));
    go.disabled=!matches.length;
    go.textContent=matches.length===1?"Prepara 1 figura":"Prepara "+matches.length+" figure";
  }
  preview();

  async function prepare(){
    const {matches}=plan();
    const bar=el("progress"),message=hint("");
    let stop=false;
    const cancel=button("Annulla",()=>{stop=true;dismiss();});
    dialog("Preparo le anteprime",message,bar,cancel);
    modal.oncancel=()=>{stop=true;};
    const items=[],failed=[];
    let bytes=0;
    bar.max=matches.length;
    for(const {file,name,digests} of matches){
      if(stop)return;
      message.textContent=(items.length+failed.length+1)+" / "+matches.length+" · "+name;
      try{
        const preview=await makePreview(file,contentDigest);
        bytes+=preview.url.length*digests.length;
        items.push({name,digests,...preview});
      }catch{failed.push(name);}
      if(stop)return;
      if(bytes>80*1024*1024){dismiss();throw Error("Anteprime troppo grandi. Scegli meno file.");}
      bar.value=items.length+failed.length;
    }
    const save=button("Collega · "+items.length,async()=>{
      save.disabled=cancel.disabled=true;
      modal.oncancel=e=>e.preventDefault();
      try{
        await saveFigures(ws,items);
        dismiss();app.refresh();
        status("Figure collegate · "+items.length);
      }finally{save.disabled=cancel.disabled=false;modal.oncancel=null;}
    },"primary","check");
    save.disabled=!items.length;
    dialog("Conferma figure",hint(items.length+" anteprime · "+(bytes/1048576).toLocaleString("it",{maximumFractionDigits:2})+" MiB"),
      failed.length?el("details","alert",el("summary","","File illeggibili o fuori limite · "+failed.length),
        ...failed.map(name=>el("p","",name))):null,
      el("div","figure-samples",...items.map(item=>el("div","",photo(item),el("small","",item.name)))),
      row(save,cancel)).className="figure-dialog";
  }
}
