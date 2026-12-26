import { reviewBlock } from "./editions.js";
import { reading, confirmReadings, adaptable, readingChange, contextBefore } from "./reading.js";
import { el, row, hint, button, select, dialog, guardDraft, dismiss, status } from "./ui.js";

// Review only one prior passage at a time. Never preselect a destination,
// even for a uniquely matching paragraph: its context may have changed.
export function reviewReadings(app,base,section,previous) {
  const {entries,digest}=previous;
  const {ws}=app;
  const number=section.book.editions.findIndex(v=>v.digest===digest)+1;
  const targets=entries.map(()=>-1);
  let page=0;
  const usable=(block,index,value)=>adaptable(block.kind) &&
    (!value.skip || block.kind==="read") && !reading(ws,section,index);
  const show=()=>{
    const {index,value}=entries[page];
    const prior=reviewBlock(ws,section,digest,index);
    const exact=prior.index;
    const free=i=>targets.every((target,j)=>j===page || target!==i);
    const options=[["-1","Mantieni la lettura attuale"]];
    for (const [i,block] of section.blocks.entries()) {
      if (!usable(block,i,value) || !free(i)) continue;
      options.push([String(i),(i+1)+(i===exact?" · Stesso testo":"")+" · "+block.text.slice(0,85)]);
    }
    const label=value.skip?"Riquadro escluso":"Testo personale";
    const detail=el("div","past-copy",el("small","origin",label+" · Edizione "+number),
      el("div","prose",value.text??prior.old.text),
      value.text && el("details","",el("summary","","Originale di allora"),el("div","prose",prior.old.text)));
    const current=el("div","past-copy");
    const render=()=>{
      const i=targets[page];
      current.hidden=i<0;
      current.replaceChildren();
      if (i<0) return;
      const text=section.blocks[i].text;
      const delta=readingChange(prior.old.text,text);
      const instruction=(value.skip?"Escludi ora":"Sostituisci per la lettura")+" · Paragrafo "+(i+1);
      current.append(el("small","origin",instruction));
      if (!delta) {
        const cue=contextBefore(section,i);
        current.append(hint("Testo invariato rispetto all’originale precedente. Controlla il contesto."));
        if (cue) current.append(el("div","prose","Prima · "+cue.text));
        if (!value.skip) current.append(el("div","prose",text));
        return;
      }
      const {start,end,removed}=delta;
      const mark=el("mark","",text.slice(start,end)||"[…]");
      mark.title=end===start?"Passaggio rimosso":"Differenza rispetto all’edizione precedente";
      const excerpt=el("div","prose",text.slice(0,start),mark,text.slice(end));
      current.append(excerpt);
      if (removed) current.append(el("details","",el("summary","","Prima della modifica"),el("div","prose",removed)));
      // Bring even a late change into view, without moving the reader behind
      // this dialog or navigating the campaign.
      current.scrollTop=0;
      current.scrollTop=mark.getBoundingClientRect().top-current.getBoundingClientRect().top-current.clientHeight/3;
    };
    const field=select("Passaggio nella nuova edizione",options,String(targets[page]),v=>{
      targets[page]=Number(v);
      render();
    });
    const suggestion=exact>=0 && options.some(([key])=>Number(key)===exact) &&
      button("Stesso testo · § "+(exact+1),()=>{
        field.value=String(exact);targets[page]=exact;render();
      },"","link","Seleziona il paragrafo identico. Verifica il contesto prima di confermare.");
    const confirm=button("Conferma lettura",async()=>{
      confirm.disabled=true;
      try {
        await app.edit(base.id,(_,d)=>confirmReadings(d.cards[section.id],section,previous,targets));
        dismiss();
        status("Lettura verificata · Adattamenti recuperati "+targets.filter(n=>n>=0).length);
      } finally {confirm.disabled=false;}
    },"primary","check");
    const modal=dialog("Rivedi lettura · "+(section.code||section.title),
      row(el("strong","grow",section.book.name),el("small","",(page+1)+" di "+entries.length)),
      detail,
      hint("Scegli dove riusare l’adattamento o mantieni la lettura attuale. I passaggi già modificati sono esclusi."),
      el("label","field","Nuova edizione",field),current,
      row(suggestion,page>0 && button("Indietro",()=>{page--;show();},"","prev"),
        page+1<entries.length?button("Avanti",()=>{page++;show();},"primary","next"):confirm));
    modal.className="review-reading";
    render();
    guardDraft(modal,()=>targets.some(n=>n>=0));
  };
  show();
}
