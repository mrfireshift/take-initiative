import { randomDieValue } from "./diceCore.js";
import { controlledError } from "./barbarianWild.js";
import { wildSavePreview, resolveWildSave, resolveWildSpirit } from "./classFeatureRuntime.js";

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

export function wildSpiritControl(sourceId,spirit,button) {
  const box=node("div");
  box.className="class-feature-active-copy";
  box.append(node("strong","Spirito Esplosivo · TS Destrezza CD "+(spirit.dc??"da verificare")),
    node("small","Entro 1,5 m allo scoppio, inclusi gli alleati. Escludi chi era in copertura totale o non è più in scena."));
  const entries=spirit.targets.map(({id,name})=>{
    const label=node("label",name+" ");
    const select=node("select");
    select.setAttribute("aria-label","TS di "+name);
    select.add(new Option("TS Destrezza…",""));
    select.add(new Option("Fallito","failed"));
    select.add(new Option("Superato","passed"));
    select.add(new Option("Escludi","excluded"));
    label.append(select);
    box.append(label);
    return {id,select};
  });
  const roll=node("input");
  roll.type="number";
  roll.min="1";
  roll.max="6";
  roll.placeholder="1d6 da forza";
  roll.setAttribute("aria-label",roll.placeholder);
  if (entries.length) box.append(roll);
  box.append(button(entries.length?"Applica scoppio":"Chiudi · nessuna creatura","Applica a chi fallisce il TS",
    ()=>resolveWildSpirit({sourceId,instanceId:spirit.instanceId,roll:Number(roll.value),
      saves:entries.map(s=>({id:s.id,save:s.select.value}))}),"Scoppio risolto."));
  return box;
}

export function wildDiceControl(select) {
  const root=node("div"),note=node("small");
  root.className="class-feature-controls";
  const dice=[1,2].map(n=>{
    const input=node("input");
    input.type="number";
    input.min="1";
    input.max="8";
    input.placeholder="d8";
    input.setAttribute("aria-label","Impeto Controllato · d8 "+n);
    input.style.width="4em";
    return input;
  });
  const values=()=>dice.map(d=>d.value);
  const update=()=>{
    for (const option of select.options)
      option.disabled=!!option.value && !!controlledError(option.value,values(),true);
    if (select.selectedOptions[0]?.disabled) select.value="";
    const [a,b]=values();
    note.textContent=!a && !b ? "Facoltativo · puoi anche scegliere l’esito tirato al tavolo."
      : controlledError(a,values(),true) || (a===b ? "Doppio · scegli qualsiasi esito." : "Scegli "+a+" oppure "+b+".");
  };
  const button=node("button","Tira 2d8");
  button.type="button";
  button.addEventListener("click",()=>{
    select.value="";
    for (const die of dice) die.value=String(randomDieValue(8));
    update();
  });
  for (const die of dice) die.addEventListener("input",update);
  root.append(...dice,button,note);
  update();
  return {root,values};
}
