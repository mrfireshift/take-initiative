import { ID } from "./constants.js";
import { animalLink, abilities, abilityNames, milestones, skills } from "./revisedBond.js";

function node(tag,text="") {
  const el=document.createElement(tag); el.textContent=text; return el;
}

export function animalEditor(owner,card,prior,api,button,save) {
  const box=node("details"),body=node("div");
  box.append(node("summary",prior?"Crescita e recupero UA":"Lega una bestia selezionata"),body);
  const level=card.characterBuild.find(c=>c.classId==="ranger-revised")?.level;
  function show(pill) {
    const data=pill?.mechanics?.uaBeast,config=data?.config || {};
    const fields=node("div");
    fields.className="expertise-grid";
    body.replaceChildren(node("small",pill?.effectDetail || "Scegli un token bestia approvato dal GM, anche per recuperare un vecchio compagno. Prima sciogli l’eventuale legame corrente."),fields);
    function field(label,value,options) {
      const row=node("label",label),el=node(options?"select":"input");
      el.setAttribute("aria-label",label);
      if (options) for (const [k,v] of options) el.add(new Option(v,k));
      el.value=value ?? ""; row.append(el); fields.append(row); return el;
    }
    const die=field("Dado vita",config.die || 8,[4,6,8,10,12,20].map(n=>[n,"d"+n]));
    const originalDice=field("DV di base",config.originalDice);
    const base=field("Competenza originale",config.base || 2);
    const attack=field("Attacchi della bestia",config.attackAbility || "str",[["str","Forza"],["dex","Destrezza"]]);
    const trained=[0,1].map(i=>field("Abilità "+(i+1),config.trained?.[i],[["","Scegli…"],...Object.keys(skills).map(k=>[k,k])]));
    const rolls=field("Tiri dei "+(level-3)+" DV extra senza Cos, separati da spazi. Vuoto per media arrotondata in alto",config.rolls?.join(" "));
    const scores=field("Punteggi originali For Des Cos Int Sag Car per gli aumenti",config.scores?.join(" "));
    const options=[["","In sospeso"],...abilities.map((a,i)=>[a,abilityNames[i]])];
    const asi=milestones.flatMap((l,i)=>[0,1].map(n=>{
      const el=field("Livello "+l+" · +1 ("+(n+1)+")",config.asi?.[i*2+n],options);
      el.parentElement.hidden=level<l; return el;
    }));
    const numbers=el=>el.value.trim()?el.value.trim().split(/[,\s]+/).map(Number):[];
    body.append(button(prior?"Aggiorna il legame":"Lega · 8 ore e 50 mo o ripristina un legame già acquisito","Per una bestia già acquisita conferma il rituale originale.",
      ()=>save({die:Number(die.value),base:Number(base.value),originalDice:Number(originalDice.value),attackAbility:attack.value,
        trained:trained.map(e=>e.value),rolls:numbers(rolls),scores:numbers(scores),asi:asi.map(e=>e.value)}),"Legame UA aggiornato."));
    if (prior) body.append(button("Confermo 8 ore e 25 mo · richiama in vita","Anche senza il corpo. Usa il token collegato.",
      async()=>{const {reviveAnimal}=await import("./rangerPrimalRevival.js");return reviveAnimal(owner.id,prior.instanceId,true);},"Compagno richiamato."));
  }
  if (!prior) show(null);
  else box.ontoggle=async()=>{
    if (!box.open || body.childElementCount) return;
    try {
      const [pet]=await api.scene.items.getItems(prior.targetIds);
      const pill=animalLink(pet?.metadata?.[ID+"/meta"]);
      if (pill?.parentEffectId!==prior.instanceId) throw new Error("Verifica il legame sulla mappa.");
      show(pill);
    } catch (e) {body.textContent=e.message;}
  };
  return box;
}
