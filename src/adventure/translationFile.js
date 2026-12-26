import { el,row,hint,button,dialog,dismiss,download,run,status } from "./ui.js";
import { exportTranslations,planTranslations } from "./translationTransfer.js";
import { LANGUAGE_FILE,LANGUAGE_LIMIT,planVolumes,volumeFile } from "./languageVolumes.js";

export function transferOptions(ws,accept,options) {
  const file=el("input");
  file.hidden=true;file.type="file";file.accept=".json";file.id="translation-file";
  const send=button("Esporta traduzioni",()=>{
    const pack=exportTranslations(ws);
    download("traduzioni-private-"+pack.prefs.to+".json",JSON.stringify(pack));
  });
  const read=button("Aggiungi da file",()=>{file.value="";file.click();});
  const exportText=source=>{
    const prefs=options();
    const content=JSON.stringify(volumeFile(ws,prefs,source));
    if(new TextEncoder().encode(content).length>LANGUAGE_LIMIT)throw Error("Oltre 24 MiB. Sospendi alcune fonti ed esporta in più gruppi.");
    download((source?"da-tradurre-":"volumi-privati-")+prefs.to+".json",content);
  };
  file.onchange=run(async()=>{
    const source=file.files[0];
    if(!source)return;
    if(source.size>LANGUAGE_LIMIT)throw Error("File troppo grande. Usa una raccolta entro 24 MiB.");
    let pack;
    try{pack=JSON.parse((await source.text()).replace(/^\uFEFF/,""));}
    catch{throw Error("File di traduzioni non leggibile.");}
    if(!file.closest("dialog[open]"))return;
    previewTranslations(ws,accept,pack,source.name);
  });
  return el("details","lexicon transfer",el("summary","","File di traduzioni"),
    hint("Importa anche trascinando il file su Avventura. Le correzioni del GM hanno precedenza sui volumi tradotti."),
    row(file,read,ws.state.translation?.entries.length>0 && send),
    row(button("Esporta testi da tradurre",()=>exportText(true),"","book"),
      ws.state.volumes?.length>0 && button("Esporta volumi tradotti",()=>exportText(false))),
    hint("I testi da tradurre comprendono titoli, paragrafi, tabelle e schede delle fonti attive. I volumi tradotti e le correzioni si esportano separatamente. Conserva questi file solo sul dispositivo del GM."));
}

export function previewTranslations(ws,accept,pack,filename){
  if(pack?.type===LANGUAGE_FILE)return previewVolumes(ws,accept,pack,filename);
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

function previewVolumes(ws,accept,pack,filename) {
  const {list,prefs,ready,total,added,changed,shelves,skipped,apply}=planVolumes(ws,pack);
  const pair=prefs.from.toUpperCase()+" → "+prefs.to.toUpperCase();
  const organize=el("input"),replace=el("input");
  organize.type=replace.type="checkbox";
  organize.checked=!!shelves;
  const submit=button("Attiva · "+list.length+" volumi",async()=>{
    const modal=submit.closest("dialog");
    submit.disabled=true;
    modal.oncancel=e=>e.preventDefault();
    try {
      await accept(prefs,[],()=>apply({organize:organize.checked,replace:replace.checked}));
      dismiss();
      status("Testi attivati · "+pair+" · "+ready+" / "+total);
    } finally {submit.disabled=false;modal.oncancel=null;}
  },"primary","check");
  submit.disabled=!!changed;
  replace.onchange=()=>{submit.disabled=!replace.checked;};
  const methods=[...new Set(list.map(v=>v.method).filter(Boolean))];
  dialog("Volumi tradotti · "+pair,
    el("small","origin",filename),el("strong","",ready+" / "+total+" titoli e brani · "+added+" nuovi"),
    methods.length>0 && hint("Provenienza indicata nel file · "+methods.join(" · ")),
    hint("Solo per le edizioni corrispondenti. Le correzioni, gli appunti del GM e gli originali restano invariati."),
    skipped>0 && el("p","alert",skipped+" volumi esclusi · Edizione assente o sospesa"),
    el("details","lexicon",el("summary","","Controlla i volumi · "+list.length),
      ...list.map(v=>row(el("span","grow",(v.shelf?.work?v.shelf.work+" · ":"")+v.title),v.ready+" / "+v.total))),
    shelves>0 && el("label","translation-own",organize,"Usa il raggruppamento e l’ordine del file per "+shelves+" volumi"),
    changed>0 && el("label","translation-own",replace,"Sostituisci "+changed+" traduzioni diverse della raccolta precedente"),
    row(submit,button("Annulla",dismiss)));
}
