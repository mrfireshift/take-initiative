import { wildSavePreview, resolveWildSave } from "./classFeatureRuntime.js";

function node(tag,text="") {
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
}

export function wildSaveControl(sourceId,instance,button) {
  const root=node("details"),box=node("div");
  box.className="class-feature-active-copy";
  const bolt=instance.choiceId==="8";
  root.append(node("summary",bolt?"Risolvi Dardo di Luce":"Risolvi Viti Oscure"),box);
  root.addEventListener("toggle",async()=>{
    if (!root.open) return;
    box.replaceChildren(node("small","Verifico le distanze…"));
    try {
      const request={sourceId,instanceId:instance.instanceId};
      const {initial,dc,targets,turnKey}=await wildSavePreview(request);
      const die=bolt?6:12;
      const title="TS Costituzione · CD "+(dc??"da verificare");
      box.replaceChildren(node("strong",title),node("small",bolt?
        "Scegli una sola creatura visibile entro 9 m. Se fallisce è anche Accecata.":
        "Entro 9 m indica l’esito solo per le creature visibili scelte. I PF temporanei sono già conteggiati."));
      const saves=targets.map(({id,name})=>{
        const label=node("label",name+" ");
        const select=node("select");
        select.setAttribute("aria-label","TS di "+name);
        select.add(new Option("Escludi",""));
        select.add(new Option("Fallito","failed"));
        select.add(new Option("Superato","passed"));
        label.append(select);
        box.append(label);
        return {id,select};
      });
      const roll=node("input");
      roll.type="number";
      roll.min="1";
      roll.max=String(die);
      roll.placeholder=bolt?"1d6 radianti":"1d12 necrotici";
      roll.setAttribute("aria-label",roll.placeholder);
      box.append(roll,button(initial?"Applica impeto":"Usa azione bonus",title,()=>resolveWildSave({
        ...request,initial,turnKey,roll:Number(roll.value),
        saves:saves.filter(s=>s.select.value).map(s=>({id:s.id,save:s.select.value})),
      }),"Impeto Selvaggio risolto.",bolt && !saves.length));
    } catch (error) { box.replaceChildren(node("small",error.message)); }
  });
  return root;
}
