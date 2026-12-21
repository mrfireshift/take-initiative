import { stormPulsePreview, resolveStormPulse } from "./classFeatureRuntime.js";

function node(tag,text="") {
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}

// Read nearby tokens only on demand. A wall on the projected map is for the table to judge.
export function stormPulseControl(sourceId,instance,button) {
  const root=node("details"),box=node("div");
  box.className="class-feature-active-copy";
  root.append(node("summary","Risolvi aura · ingresso o bonus"),box);
  root.addEventListener("toggle",async()=>{
    if (!root.open) return;
    box.replaceChildren(node("small","Verifico le distanze…"));
    try {
      const request={sourceId,instanceId:instance.instanceId};
      const {initial,choice,targets,dice,dc,amount,turnKey}=await stormPulsePreview(request);
      const sea=choice==="mare",desert=choice==="deserto";
      const effect=sea?dice+"d6 fulmine · TS Des CD "+(dc??"da verificare")+" per dimezzare":
        desert?amount+" fuoco a tutti gli altri":amount+" PF temporanei a scelta";
      box.replaceChildren(node("strong",effect),node("small",desert?
        "Escludi solo chi è in copertura totale. Sono inclusi anche gli alleati.":
        sea?"Scegli una creatura visibile entro 3 m.":"Scegli le creature entro 3 m senza copertura totale."));
      const entries=targets.map(({id,name})=>{
        const label=node("label"),input=node("input");
        input.type=sea?"radio":"checkbox";
        input.name="storm-"+request.instanceId;
        input.checked=desert;
        input.style.width="auto";
        label.append(input,document.createTextNode(" "+name));
        box.append(label);
        return {id,input};
      });
      if (!entries.length) box.append(node("small","Nessun bersaglio entro 3 m."));
      let roll,save;
      if (sea) {
        roll=node("input");
        roll.type="number";
        roll.min=dice;
        roll.max=6*dice;
        roll.placeholder="Totale "+dice+"d6";
        roll.setAttribute("aria-label",roll.placeholder);
        save=node("select");
        save.setAttribute("aria-label","TS Destrezza");
        save.add(new Option("TS Destrezza…",""));
        save.add(new Option("Fallito","failed"));
        save.add(new Option("Superato","passed"));
        box.append(roll,save);
      }
      box.append(button(initial?"Applica all’ingresso":"Usa azione bonus",effect,()=>resolveStormPulse({
        ...request,initial,turnKey,targetIds:entries.filter(e=>e.input.checked).map(e=>e.id),
        roll:Number(roll?.value),save:save?.value,
      }),"Aura Tempestosa risolta.",sea && !entries.length));
    } catch (error) {
      box.replaceChildren(node("small",error.message));
    }
  });
  return root;
}
