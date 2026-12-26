import { el,row,hint,button,dialog,dismiss,download,run,status } from "./ui.js";
import { exportTranslations,planTranslations } from "./translationTransfer.js";

export function transferOptions(ws,accept) {
  const file=el("input");
  file.hidden=true;file.type="file";file.accept=".json";file.id="translation-file";
  const send=button("Esporta traduzioni",()=>{
    const pack=exportTranslations(ws);
    download("traduzioni-private-"+pack.prefs.to+".json",JSON.stringify(pack));
  });
  const read=button("Aggiungi da file",()=>{file.value="";file.click();});
  file.onchange=run(async()=>{
    const source=file.files[0];
    if(!source)return;
    if(source.size>8*1024*1024)throw Error("File troppo grande. Usa una raccolta entro 8 MiB.");
    let pack;
    try{pack=JSON.parse((await source.text()).replace(/^\uFEFF/,""));}
    catch{throw Error("File di traduzioni non leggibile.");}
    if(!file.closest("dialog[open]"))return;
    previewTranslations(ws,accept,pack,source.name);
  });
  return el("details","lexicon transfer",el("summary","","File di traduzioni"),
    hint("Puoi anche trascinare il file su Avventura dopo aver chiuso questo pannello. Il file privato include le traduzioni salvate e il glossario del GM. Custodiscilo come le fonti."),
    row(file,read,ws.state.translation && send));
}

export function previewTranslations(ws,accept,pack,filename){
  const before=ws.state;
  const {entries,upgrades,skipped,existing,prefs}=planTranslations(ws,pack);
  const check=el("input");
  check.type="checkbox";
  const machine=entries.filter(r=>!r.edited),reviewed=entries.filter(r=>r.edited);
  const include=el("input");
  include.type="checkbox";
  include.checked=!reviewed.length && !upgrades.length;
  const list=()=>[...reviewed,...(include.checked?machine:[]),...(check.checked?upgrades:[])];
  const confirm=button("",async()=>{
    if(before!==ws.state)throw Error("Il taccuino è cambiato. Riapri il file.");
    const modal=confirm.closest("dialog");
    confirm.disabled=true;
    modal.oncancel=e=>e.preventDefault();
    try{
      const selected=list();
      await accept(prefs,selected);
      dismiss();status("Traduzioni aggiunte · "+selected.length);
    }finally{modal.oncancel=null;confirm.disabled=false;}
  },"primary","add");
  const count=()=>{
    confirm.textContent="Aggiungi · "+list().length;
    confirm.disabled=!list().length;
  };
  include.onchange=check.onchange=count;
  count();
  const pair=prefs.from.toUpperCase()+" → "+prefs.to.toUpperCase();
  const sample=reviewed[0]??upgrades[0]??machine[0];
  dialog("Aggiungi traduzioni · "+pair,
    el("small","origin",filename),
    hint("Solo per gli stessi testi nelle edizioni attive. Il taccuino conserva le tue correzioni, le note e i punti mappa."),
    el("strong","","Nuove · "+entries.length+" ("+reviewed.length+" riviste)   Già presenti · "+existing+"   Incompatibili · "+skipped),
    machine.length>0 && el("label","translation-own",include,"Includi "+machine.length+" traduzioni automatiche non riviste"),
    upgrades.length>0 && el("label","translation-own",check,"Sostituisci "+upgrades.length+" automatiche con le revisioni del file"),
    sample && el("details","lexicon",el("summary","","Anteprima · "+ws.rows.get(sample.id).title),el("div","sample",sample.text)),
    sample && hint("Verranno attivate le traduzioni salvate · "+pair+
      (prefs.personal?" · Anche per le tue letture adattate corrispondenti":"")+
      (prefs.glossary && !before.translation?.prefs.glossary?" · Include il glossario del file.":".")),
    row(confirm,button("Annulla",dismiss)));
}
