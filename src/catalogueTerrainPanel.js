import { createField,createSelect } from "./spellUnifiedPanelDom.js";
import { terrain } from "./catalogueTerrain.js";

const key = ({ contract,session }) => contract?.spell?.id === terrain.gust && contract.execution?.recordOnly
  && session?.casterId && session.targetIds?.length === 1 && session.targetIds[0] && session.casterId !== session.targetIds[0]
  ? JSON.stringify([session.casterId,session.targetIds[0]]) : "";

// The panel records Gust but does not roll its save. A visual choice is
// consumed by one cast, outside the session's targets, damage and outcomes.
export function gustPanel(documentRef, root) {
  let selected = "", outcome = "";
  const reset = () => { selected = ""; outcome = ""; };
  function render(state) {
    const current = key(state);
    if (selected !== current) reset();
    if (!current) return;
    const id = "gust-visual-save";
    const control = createSelect(documentRef,{ id,value:outcome,disabled:!!state.committing,
      options:[
        { value:"",label:"Nessun esito indicato" },
        { value:"passed",label:"TS Forza superato · soffio" },
        { value:"failed",label:"TS Forza fallito · spinta" },
      ] });
    control.addEventListener("change",() => {
      if (state.committing || key(state) !== current) return;
      selected = current;
      outcome = control.value;
    });
    const field = createField(documentRef,{ id,control,label:"Folata sulla creatura · solo effetto visivo",
      hint:"Facoltativo. Indica l’esito risolto al tavolo. La pedina resta nella sua casella." });
    root.querySelector(".unified-target-filters")?.after(field);
  }
  function consume(state) {
    const pick = selected && selected === key(state) && ["failed","passed"].includes(outcome)
      ? { casterId:state.session.casterId,targetId:state.session.targetIds[0],outcome } : null;
    reset();
    return pick;
  }
  return { render,consume,reset };
}
