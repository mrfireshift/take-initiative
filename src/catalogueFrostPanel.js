import { frostId } from "./catalogueFrost.js";

function selection({ contract,session }) {
  const spot = session?.placement;
  const phase = session?.phase || "cast";
  const of = phase==="resolve" ? session?.activeConcentration?.instanceId : "";
  const { x,y } = spot?.preview?.start || {};
  if (contract?.spell?.id!==frostId || !session?.casterId || !["cast","resolve"].includes(phase)
    || (phase==="resolve" && !of) || !spot?.confirmed || !Number.isFinite(x) || !Number.isFinite(y)
    || session?.triggerRuntime) return;
  return { casterId:session.casterId,phase,of,x,y,request:spot.requestId || "" };
}

// Il disegno della mappa non certifica la presenza dell'acqua. La scelta
// resta sul pannello, separata da danni, bersagli e regole, per una sola posa.
export function frostPanel(documentRef,root) {
  let selected="";
  const reset = () => { selected=""; };
  function render(state) {
    const pick=selection(state);
    const key=pick && JSON.stringify(pick);
    if (selected!==key) reset();
    if (!pick) return;
    const field=documentRef.createElement("label");
    const box=documentRef.createElement("input");
    box.type="checkbox";
    box.id="frost-visual-water";
    box.disabled=!!state.committing;
    box.checked=selected===key;
    box.onchange=() => {
      if (!state.committing && key===JSON.stringify(selection(state))) selected=box.checked ? key : "";
    };
    field.append(box," Al centro dell’impatto ci sono 9 × 9 m d’acqua · mostra la lastra per 10 round (solo VFX)");
    const anchor=root.querySelector(".unified-placement-card") || root.querySelector(".unified-target-filters");
    anchor?.after(field);
  }
  function consume(state) {
    const current=selection(state);
    const water=selected && selected===JSON.stringify(current) ? current : null;
    reset();
    return water;
  }
  return { render,consume,reset };
}
