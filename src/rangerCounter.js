import { ID } from "./constants.js";
import { currentInitiativeTurnKey } from "./turnBoundaryCore.js";
import { hasReactionUsed, reactionBlocked } from "./reactionTrackerCore.js";
import { COUNTER, defendedPrey } from "./rangerSlayerDefense.js";

export const COUNTER_CHANNEL=ID+"/slayer-counter";
export function counterTarget(item) {
  const target=defendedPrey(item,COUNTER);
  if (!target) return "";
  const conditions=item.metadata[ID+"/meta"].conditions;
  const list=Array.isArray(conditions)?{instances:conditions}:conditions;
  return hasReactionUsed(list) || reactionBlocked(list) ? "" : target;
}

// Never infer which save a weapon hit belongs to from the latest attack in the history.
export async function startCounter({api,open,sourceId,targetId,current,pass}) {
  const key=async()=>currentInitiativeTurnKey((await api.scene.getMetadata())[ID+"/state"]);
  const turn=await key();
  if (!turn || !current() || await api.player.getRole()!=="GM") throw new Error("Serve un TS in corso in iniziativa.");
  const requestId=globalThis.crypto?.randomUUID?.() || `counter-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let active=true,timer;
  const stop=()=>{if(active){active=false;clearTimeout(timer);off();}};
  const off=api.broadcast.onMessage(COUNTER_CHANNEL,async({data})=>{
    if (!active || data?.requestId!==requestId || data.sourceId!==sourceId || data.targetId!==targetId) return;
    stop();
    if (data.result==="passed" && await key()===turn && current()) pass();
  });
  timer=setTimeout(stop,600000);
  try {await open({sourceId,targetId,requestId,turn});}
  catch(error) {stop();throw error;}
}

export function counterButton(documentRef,sourceId,targetId,current,pass) {
  const button=documentRef.createElement("button");
  button.type="button";
  button.className="mini-button";
  button.textContent="Contrattacco";
  button.title="Prima del TS, attacca la preda con la tua reazione. Un colpo a segno supera il TS.";
  button.addEventListener("click",async event=>{
    event.stopPropagation();
    button.disabled=true;
    try {
      const {default:api}=await import("@owlbear-rodeo/sdk");
      const {openCounterAttack:open}=await import("./pcAttackLauncher.js");
      await startCounter({api,open,sourceId,targetId,current,pass});
    } catch (error) {
      button.textContent=error.message || "Contrattacco non disponibile";
    } finally {button.disabled=false;}
  });
  return button;
}
