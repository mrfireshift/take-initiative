import { totalCharacterLevel } from "./abilityModifiersCore.js";
import { toll } from "./catalogueBellFacts.js";
import { getPcAttackCantrip, pcAttackWeaponCantripDice } from "./pcAttackCantripCatalog.js";
import { createField, createSelect } from "./spellUnifiedPanelDom.js";

export const thunderBlade = "tasha-lama-roboante";
const splash = "acid-splash", lure = "tasha-lenza-elettrizzante";

// martial-family/008-r1 · boom_still. La guaina dura fino al promemoria,
// ma il tuono al contatto esiste soltanto se l'arma porta dadi aggiuntivi.
// La console offre il dato del colpo concreto. Nel pannello lo ricaviamo
// dalla stessa tabella e dal livello complessivo della scheda.
export function bladeContact(woven,card) {
  if (woven?.spellId === thunderBlade) return !!woven.dice;
  const level=totalCharacterLevel(card?.characterBuild);
  return !!level && !!pcAttackWeaponCantripDice(getPcAttackCantrip(thunderBlade),level)?.hit;
}

const save = value => ["failed","passed","immune"].includes(value) ? value : "";
const eligible = (spellId,casterId,ids) => !!casterId && Array.isArray(ids) && ids.length > 0
  && ids.every(Boolean) && new Set(ids).size === ids.length
  && (spellId === splash || spellId === toll ? ids.length<=2 : spellId === lure && ids.length===1 && ids[0]!==casterId);
const same = (ids,other) => Array.isArray(other) && other.length===ids.length && ids.every((id,i)=>id===other[i]);

// Nessun dato di gioco nasce da questi controlli. Un esito nativo, quando
// presente, ha precedenza sul selettore dell'illustrazione. Anche una
// scarica richiede una conferma distinta dal solo fallimento del tiro.
export function recordedCantrip(spellId,casterId,ids,choice,automatic) {
  if (!eligible(spellId,casterId,ids)) return;
  const current=choice?.spellId===spellId && choice.casterId===casterId && same(ids,choice.ids);
  const outcomes=[],damaged=[];
  for (const id of ids) {
    const actual=save(automatic?.[id]);
    const pick=current && choice.picks?.[id];
    const hit=spellId===lure && !actual && pick==="damage";
    const outcome=actual || (hit ? "failed" : save(pick));
    if (outcome) outcomes.push([id,outcome]);
    if (hit) damaged.push(id);
  }
  return { outcomes:Object.fromEntries(outcomes),damaged, ...(spellId===toll ? { recorded:true } : {}) };
}

function selection({contract,session}) {
  const spellId=contract?.spell?.id, casterId=session?.casterId, ids=session?.targetIds;
  if (!contract?.execution?.recordOnly || (session?.phase && session.phase!=="cast")
    || !eligible(spellId,casterId,ids)) return;
  return {spellId,casterId,ids:[...ids]};
}

export function cantripPanel(documentRef,root) {
  let selected="";
  const picks=new Map();
  const reset=()=>{selected="";picks.clear()};
  function render(state) {
    const current=selection(state);
    const key=JSON.stringify(current);
    if (selected!==key) reset();
    if (!current) return;
    const pulling=current.spellId===lure;
    const controls=[];
    for (const [i,id] of current.ids.entries()) {
      if (save(state.session.outcomes?.[id])) { picks.delete(id);continue; }
      const code="cantrip-visual-save-"+i;
      const name=state.model?.targets?.candidates?.find(t=>t.key===id)?.label || "Bersaglio "+(i+1);
      const ability=pulling ? "Forza" : current.spellId===toll ? "Saggezza" : "Destrezza";
      const control=createSelect(documentRef,{id:code,value:picks.get(id) || "",disabled:!!state.committing,
        attributes:{"data-cantrip-save":id},
        options:[
          {value:"",label:"Nessun esito indicato"},
          {value:"passed",label:pulling?"TS superato · sgancio":"TS superato"},
          {value:"failed",label:pulling?"TS fallito · trazione":"TS fallito"},
          ...(pulling?[{value:"damage",label:"TS fallito e danno confermato · trazione e scarica"}]:[]),
        ]});
      control.addEventListener("change",()=>{
        if (state.committing || key!==JSON.stringify(selection(state)) || save(state.session.outcomes?.[id])) return;
        selected=key;
        if (control.value) picks.set(id,control.value);
        else picks.delete(id);
      });
      controls.push(createField(documentRef,{id:code,control,label:name+" · TS "+ability+" · solo VFX",
        hint:!i?"Facoltativo. Riporta l’esito risolto al tavolo. Nessun cambio a PF o posizione.":""}));
    }
    if (controls.length)root.querySelector(".unified-target-filters")?.after(...controls);
  }
  function consume(state) {
    const pick=selection(state);
    const value=pick && selected===JSON.stringify(pick) && picks.size ? {...pick,picks:Object.fromEntries(picks)} : null;
    reset();
    return value;
  }
  return {render,reset,consume};
}
