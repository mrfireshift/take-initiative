import { revisedCreatureType } from "./rangerRevised.js";
import { revisedTraining } from "./rangerTraining.js";
import { CREATURE_TYPES } from "./transformationFormsCore.js";

export const UA_AWARE="ranger-revised-consapevolezza-primordiale";
const mile=1609.344;
export function awarenessResult(card,features,source,items,distance,mode,confirmed,selected=[]) {
  if (!features.some(f=>f.id===UA_AWARE) || !confirmed) throw new Error("Conferma i requisiti della modalità UA.");
  const tokens=items.filter(t=>t.id!==source.id && t.layer==="CHARACTER" && !t.attachedTo);
  if (mode==="beast") {
    const targets=tokens.filter(t=>selected.includes(t.id));
    if (targets.length!==1 || revisedCreatureType(targets[0])!=="beast") throw new Error("Seleziona una sola bestia.");
    return "Azione · comunichi idee semplici con suoni e gesti. Il GM indica umore, intenzioni, magie, necessità immediate e come evitare un attacco.";
  }
  if (mode!=="sense") throw new Error("Modalità UA non valida.");
  const data=revisedTraining(card,features);
  if (!data?.enemies.length) throw new Error("Scegli i nemici prescelti sulla scheda.");
  // A map cannot decide which groups travel together. The GM can select a group
  // for a separate count. Never send names, positions or ids to the players.
  const groups=new Map();
  for (const item of tokens) {
    if (!item.position || (selected.length && !selected.includes(item.id))) continue;
    const type=revisedCreatureType(item);
    if (!data.enemies.some(e=>e.type===type)) continue;
    const meters=distance(source,item);
    if (!Number.isFinite(meters) || meters<0 || meters>5*mile) continue;
    const dx=item.position.x-source.position.x,dy=item.position.y-source.position.y;
    const bearing=dx || dy ? ["E","SE","S","SO","O","NO","N","NE"][(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8]:"qui";
    const key=CREATURE_TYPES[type]+" · "+bearing+" · "+(meters/mile).toLocaleString("it",{maximumFractionDigits:2})+" mi";
    groups.set(key,(groups.get(key)||0)+1);
  }
  return [...groups].map(([label,count])=>count+" × "+label).join(" | ") || "Nessun riscontro sulla mappa. Verifica gli altri gruppi col GM.";
}

export function awarenessPanel(sourceId,report) {
  const panel=document.createElement("details"),title=document.createElement("summary"),result=document.createElement("p");
  title.textContent="Consapevolezza Primordiale UA · solo GM, senza slot";
  panel.append(title);
  for (const [mode,name] of [["beast","Azione · bestia selezionata, non attaccata da te negli ultimi 10 minuti"],
    ["sense","Confermo 1 minuto di concentrazione ininterrotta · entro 5 miglia"]]) {
    const button=document.createElement("button");
    button.type="button"; button.textContent=name;
    button.onclick=async()=>{
      button.disabled=true;
      try { result.textContent=await report(sourceId,mode,true); }
      catch(error){ result.textContent=error.message; }
      finally {button.disabled=false;}
    };
    panel.append(button);
  }
  const note=document.createElement("small");
  note.textContent="Ricerca su tutta la mappa, oppure seleziona un gruppo. Conteggi per tipo, direzione e distanza approssimata. Nord in alto. Integra i gruppi fuori scena.";
  panel.append(note,result);
  return panel;
}
