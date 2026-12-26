import { reading, updateReading, contextBefore, insertReading } from "./reading.js";
import { segment } from "./translationCore.js";
import { mergeTranslations, readableText } from "./translationRecords.js";
import { el, button, row, hint, status, dialog, dismiss, select } from "./ui.js";

export function includeDialog(app,base,story,source,index,existing) {
  const {title,bookName,text}=app.translations;
  const options=[["-1","Prima del testo"]];
  for (const [i,b] of story.blocks.entries()) {
    const edit=reading(app.ws,story,i);
    if (edit?.skip || (!edit && b.kind!=="read")) continue;
    options.push([String(i),"Dopo "+options.length+" · "+text(story,i,edit?.text).slice(0,55)]);
  }
  if (story.blocks.length && options.at(-1)[0]!==String(story.blocks.length-1)) {
    options.push([String(story.blocks.length-1),"In fondo alla sezione"]);
  }
  const position=select("Posizione di lettura",options,String(existing?.after??options[1]?.[0]??-1),()=>{});
  const cue=el("input");
  cue.maxLength=600;
  cue.value=existing?.cue??"";
  cue.placeholder="Es. Solo dall’ingresso nord";
  const before=contextBefore(source,index);
  const save=async()=>{
    await app.edit(base.id,c=>insertReading(c,base,story,Number(position.value),source,index,cue.value.trim()));
    dismiss();
    status("Brano collegato · "+(base.code||title(base)));
  };
  dialog("Aggiungi alla lettura",el("small","origin",bookName(source.book)+" · "+title(source)),
    el("div","sample",text(source,index).slice(0,220)),
    el("label","field","Posizione in "+title(story),position),
    el("label","field","Condizione · Solo GM",cue),
    before && hint("Se lasci il campo vuoto, vedrai l’indicazione precedente della fonte."),
    row(button("Salva collegamento",save,"primary","link"),
      existing && button("Rimuovi",async()=>{await app.edit(base.id,c=>c.inserts.splice(existing.number,1));dismiss();})));
}

export function customize(app,section,index,translated) {
  const block=section.blocks[index];
  const edit=reading(app.ws,section,index);
  const source=edit?.text??block.text;
  const prefs=app.ws.state.translation?.prefs;
  const bilingual=translated!=null && prefs?.personal;
  const field=el("textarea");
  field.rows=8;
  field.maxLength=30000;
  field.value=translated??source;
  if(translated!=null)field.lang=prefs.to;
  const original=el("details","",el("summary","","Originale · "+section.book.name),
    el("div","prose",block.text));
  const save=async value=>{
    await app.edit(section.id,(c,d)=>{
      if(!bilingual || value==null)return updateReading(c,section,index,value);
      if(!readableText(value))throw Error("Inserisci una lettura valida, senza segnaposto.");
      // Editing the target wording keeps the GM's source and the printed
      // translation intact. Skip and restore still apply to the whole reading.
      const {ref}=segment(section,index,prefs,d.topics,source);
      updateReading(c,section,index,source);
      mergeTranslations(app.ws,d.translation,[{...ref,edited:true,text:value}]);
    });
    dismiss();
    status(value===undefined?"Originale ripristinato":value===null?"Escluso dalla lettura":"Lettura salvata");
  };
  const submit=button("Usa per la lettura",()=>save(field.value),"primary","check");
  const modal=dialog("La mia lettura · "+(section.code||app.translations.title(section)),
    original,
    el("label","field",bilingual?"Versione personale · "+prefs.to.toUpperCase():"Versione personale",field),
    bilingual?hint("Il testo in "+prefs.from.toUpperCase()+" resta invariato. Salta e Ripristina valgono per entrambe le lingue."):
      translated!=null && hint("Questa lettura personale sarà visibile in entrambe le lingue."),
    row(submit,block.kind==="read" && !edit?.skip && button("Salta riquadro",()=>save(null)),
      edit && button("Ripristina",()=>save(undefined))),
    hint("Solo per questa edizione. Il confronto mostra sempre l’originale. Ctrl+Invio per salvare."));
  modal.onkeydown=e=>{
    if ((e.ctrlKey || e.metaKey) && e.key==="Enter") { e.preventDefault();submit.click(); }
  };
  field.focus();
}
