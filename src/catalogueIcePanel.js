import { createField,createSelect } from "./spellUnifiedPanelDom.js";

// One mechanical template for the two approved skins. Scope the choice to
// this placement so another cast or a change of shape cannot inherit it.
function placementKey({ contract,session }) {
  const spot = session?.placement;
  if (contract?.spell?.id !== "wall-of-ice" || !session?.casterId || !spot?.confirmed
    || spot.preview?.type !== "circle" || session.triggerRuntime) return "";
  return JSON.stringify([session.casterId,spot.requestId,spot.preview.start,spot.preview.end]);
}

export function iceWallPanel(documentRef,root) {
  let globe = "";
  const reset = () => { globe = ""; };
  function render(state) {
    const key = placementKey(state);
    if (globe !== key) reset();
    if (!key) return;
    const id = "ice-visual-form";
    const control = createSelect(documentRef,{ id,value:globe ? "globe" : "dome",disabled:!!state.committing,
      options:[{ value:"dome",label:"Cupola" },{ value:"globe",label:"Sfera" }] });
    control.addEventListener("change",() => {
      if (!state.committing && key === placementKey(state)) globe = control.value === "globe" ? key : "";
    });
    const field = createField(documentRef,{ id,control,label:"Aspetto del muro di ghiaccio",
      hint:"La forma visiva mantiene la stessa area di gioco." });
    const anchor = root.querySelector(".unified-placement-card") || root.querySelector(".unified-target-filters");
    anchor?.after(field);
  }
  function consume(state) {
    const form = globe && globe === placementKey(state) ? "globe" : "dome";
    reset();
    return form;
  }
  return { render,consume,reset };
}
