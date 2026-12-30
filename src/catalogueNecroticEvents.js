import { ID } from "./constants.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { awakening, awakeningAt, plantVisual, riseVisual } from "./catalogueNecrotic.js";

const stateKey = ID + "/state";
const emitter = async () => (await import("./embersMatchedVisualRenderer.js")).emitMatchedSpellVisual;
const seen = new Set();

async function live(api, row, cue) {
  const [role,items,data] = await Promise.all([
    api.player.getRole(),
    api.scene.items.getItems([cue.casterId,cue.targetId]),
    api.scene.getMetadata(),
  ]);
  if (role !== "GM") return;
  const state = data?.[stateKey];
  return awakeningAt(row,items,state) && {items,state};
}

export async function playRise(api,row,{ humanoid = false, current, sceneEpoch, emit } = {}) {
  const cue = awakening(row);
  if (!cue || cue.needsHumanoid !== humanoid || !current?.() || !isCurrentSceneEpoch(sceneEpoch)) return false;
  const key = JSON.stringify([api.room?.id,sceneEpoch,cue.eventId]);
  if (seen.has(key)) return false;
  const send = emit || await emitter();
  const ready = await live(api,row,cue);
  if (!ready || !current() || !isCurrentSceneEpoch(sceneEpoch) || seen.has(key)) return false;
  const event = riseVisual(row,ready.items,ready.state,humanoid);
  if (!event) return false;
  seen.add(key);
  let sent;
  try {
    sent = (await send({...event,sceneEpoch}))?.sent === true;
    return sent;
  } finally {
    if (!sent) seen.delete(key);
    if (seen.size>256) seen.delete(seen.values().next().value);
  }
}

// The GM's reminder owner calls this on an actual turn boundary only.
// Negative Energy Flood already has a verified death; the Finger still
// needs the table to confirm a humanoid. Never read history to infer one.
export function onFloodTurn(api,rows,sceneEpoch,current) {
  for (const row of rows) {
    if (awakening(row)?.needsHumanoid !== false) continue;
    void playRise(api,row,{sceneEpoch,current})
      .catch(error=>console.warn("[flusso] risveglio",error));
  }
}

export async function offerRise(api,line,row,current,resize) {
  const cue = awakening(row);
  if (!cue) return;
  const epoch = currentSceneEpoch();
  const valid = () => current() && line.isConnected && isCurrentSceneEpoch(epoch);
  if (!await live(api,row,cue) || !valid()) return;
  const doc = line.ownerDocument;
  const controls = doc.createElement("div");
  controls.className = "zone-resolution";
  const shelf = doc.createElement("span");
  shelf.className = "zone-resolution-outcomes";
  const button = doc.createElement("button");
  button.type = "button";
  button.dataset.rise = cue.targetId;
  button.textContent = "Confermo umanoide ucciso · mostra risveglio";
  button.title = "Solo effetto visivo sulla vittima. Il GM aggiunge lo zombi.";
  button.addEventListener("click", async event => {
    event.stopPropagation();
    if (button.disabled || !valid()) return;
    button.disabled = true;
    try {
      const shown = await playRise(api,row,{sceneEpoch:epoch,current:valid,humanoid:true});
      button.textContent = shown ? "Risveglio mostrato" : "Risveglio non disponibile";
    } catch (error) {
      console.warn("[dito] risveglio",error);
      button.textContent = "Riprova il risveglio";
      button.disabled = false;
    }
    if (valid()) resize();
  });
  if(cue.needsHumanoid)shelf.appendChild(button);
  const create=doc.createElement("button");
  create.type="button";
  create.textContent=cue.needsHumanoid?"Confermo umanoide ucciso · Crea zombi":"Crea zombi ostile";
  create.addEventListener("click",async ev=>{
    ev.stopPropagation();
    if(create.disabled || !valid())return;
    create.disabled=true;
    try {
      const {runEffectsMutation,requireAppliedEffectsMutation}=await import("./effectsMutations.js");
      if(!await live(api,row,cue) || !valid())throw Error("Risveglio scaduto.");
      requireAppliedEffectsMutation(await runEffectsMutation([{type:"condition:remove-instances",
        removals:[{itemId:cue.targetId,instanceId:cue.instanceId}]}],{kind:"spell",label:"Risveglio dello zombi",
        targetIds:[cue.targetId],requireChanges:true,commandId:cue.eventId,
        sideEffects:[{type:"pack:rise",row,humanoid:cue.needsHumanoid}]}));
      create.textContent="Zombi creato";
      button.disabled=true;
    }catch(error){
      create.textContent=(error.message || "MM 2014 non disponibile")+" · Riprova";
      create.disabled=false;
    }
    if(valid())resize();
  });
  shelf.appendChild(create);
  controls.appendChild(shelf);
  line.appendChild(controls);
  resize();
}

export async function readPlant(api,casterId,eventId,expectedId) {
  const [role,selected] = await Promise.all([api.player.getRole(),api.player.getSelection()]);
  if (role !== "GM" || selected?.length !== 1 || (expectedId && expectedId !== selected[0])) return;
  const items = await api.scene.items.getItems([casterId,selected[0]]);
  const event = plantVisual({items,selected,casterId,confirmed:true,eventId});
  if (event) return {event,prop:items.find(t=>t.id===selected[0])};
}

// An explicit visual-only control. A prop cannot enter the creature damage
// workflow. Resolve the same selected object twice, before and after consent.
export async function offerPlant(api,root,state,capture,isCurrent) {
  const eligible = () => state.contract?.spell?.id === "blight" && (state.session?.phase || "cast") === "cast"
    && !state.committing && !state.loading && !state.session?.triggerRuntime && state.session?.casterId;
  const casterId = eligible(), anchor = casterId && root.querySelector(".unified-target-filters");
  if (!anchor) return;
  const op = capture("plant-visual");
  const valid = () => eligible() === casterId && anchor.isConnected && isCurrent(op);
  if (await api.player.getRole() !== "GM" || !valid()) return;
  const doc = root.ownerDocument;
  const button = doc.createElement("button");
  button.type = "button";
  button.dataset.plant = "pick";
  button.className = "unified-secondary-button";
  button.textContent = "Pianta ordinaria · verifica oggetto selezionato";
  button.title = "Seleziona un oggetto sulla mappa. Solo effetto visivo, senza tiro, danni o consumo dello slot.";
  const note = doc.createElement("div");
  note.className = "unified-field__hint";
  anchor.after(button,note);
  let expected = "";
  button.addEventListener("click",async ev=>{
    ev.stopPropagation();
    if (!valid() || button.disabled) return;
    button.disabled = true;
    try {
      const send = expected && await emitter();
      const found = await readPlant(api,casterId,op.operationId,expected);
      if (!valid()) return;
      if (!found) {
        expected = "";
        note.textContent = "Seleziona sulla mappa un solo oggetto privo di PF.";
        button.textContent = "Verifica l’oggetto selezionato";
        button.dataset.plant = "pick";
        button.disabled = false;
        return;
      }
      if (!expected) {
        expected = found.prop.id;
        button.textContent = "Confermo la pianta · mostra Inaridire";
        button.dataset.plant = "confirm";
        note.textContent = (found.prop.name || "Oggetto") + " · pianta ordinaria non magica entro 9 m. Solo VFX, senza costi, TS o danni.";
        button.disabled = false;
        return;
      }
      const result = await send({...found.event,sceneEpoch:currentSceneEpoch()});
      button.textContent = result?.sent ? "Disseccamento mostrato" : "Effetto non disponibile";
    } catch (error) {
      console.warn("[inaridire] pianta",error);
      note.textContent = "Oggetto non disponibile. Riprova.";
      button.disabled = false;
    }
  });
}
