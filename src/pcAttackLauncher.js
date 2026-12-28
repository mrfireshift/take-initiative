import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { companionOf } from "./rangerCompanionLink.js";
import { animalStats } from "./revisedBond.js";
import { openTrackedPopover } from "./popoverDragHost.js";

export const PC_ATTACK_POPOVER_ID = `${ID}/pc-attack`;
export const PC_ATTACK_WIDTH = 400;
export const PC_ATTACK_HEIGHT = 560;
// The console answers a ping on this channel while it is open (pcAttackTurnController.js never reloads an open one).
export const PC_ATTACK_CONSOLE_CHANNEL = `${ID}/pc-attack-console`;
// The console asks the tracker to launch a spell of the book, as the 🪄 menu does (initiativeList.js answers).
export const PC_ATTACK_SPELL_LAUNCH_CHANNEL = `${ID}/pc-attack-spell-launch`;

// Compact floating console for one attack quick action; drag and stored position come from openTrackedPopover.
// spellId: the cantrip or leveled spell the console opens with (from the spellbook or the 🪄 menu).
export async function openPcAttackPopover(sourceId, actionId, spellId = "") {
  if(!sourceId || !actionId || String(sourceId).startsWith("__") || String(sourceId).includes("::")) return;
  if(await OBR.player.getRole()!=="GM") return;
  const query=new URLSearchParams({source:String(sourceId),action:String(actionId),...(spellId?{spell:String(spellId)}:{})});
  await openPcAttackQuery(query);
}

// The console for the actor's turn (pcAttackTurnController.js): no action, the console opens on the last attack.
export async function openPcAttackConsoleForActor(sourceId,retaliation="",giantKiller="",vengeance="") {
  if(!sourceId || String(sourceId).startsWith("__") || String(sourceId).includes("::")) return;
  if(await OBR.player.getRole()!=="GM") return;
  await openPcAttackQuery(new URLSearchParams({source:String(sourceId),...(retaliation?{retaliation:String(retaliation)}:{}),...(giantKiller?{giantKiller:String(giantKiller)}:{}),...(vengeance?{vengeance:String(vengeance)}:{})}));
}

// The console on one entry of its picker (its key, as pcAttackPickerEntries makes it: "feature::<id>"), asked from
// elsewhere: the character sheet's Wild Shape, whose form is chosen there (docs/PIANO_TRASFORMAZIONI.md). A console that
// opens reads the entry as the last one used with the actor; an open one, which Owlbear does not reload, moves to it.
export async function openPcAttackConsoleOnEntry(sourceId, entryKey) {
  if(!sourceId || !entryKey || String(sourceId).startsWith("__") || String(sourceId).includes("::")) return;
  if(await OBR.player.getRole()!=="GM") return;
  try{globalThis.localStorage?.setItem(`${ID}/pc-attack-last-entry/${sourceId}`,String(entryKey));}catch{}
  await openPcAttackQuery(new URLSearchParams({source:String(sourceId)}));
  await Promise.resolve(OBR.broadcast.sendMessage(PC_ATTACK_CONSOLE_CHANNEL,{type:"entry",sourceId:String(sourceId),key:String(entryKey)},
    {destination:"LOCAL"})).catch(()=>{});
}

export async function openCounterAttack({sourceId,targetId,requestId,turn,glory=false,actionId=""}) {
  await openPcAttackQuery(new URLSearchParams({source:sourceId,counter:targetId,requestId,turn,...(glory?{glory:"1",action:actionId}:{})}),
    PC_ATTACK_POPOVER_ID+"/"+requestId);
}

export function openActorAttacks(item,actionId="",spellId="") {
  const meta=item?.metadata?.[ID+"/meta"];
  if (companionOf(meta) || animalStats(meta)) return openCompanionConsole(item.id,actionId);
  return actionId?openPcAttackPopover(item.id,actionId,spellId):openPcAttackConsoleForActor(item?.id);
}

// A companion stays on its own token while the main console follows initiative.
export const companionPopoverId=sourceId=>PC_ATTACK_POPOVER_ID+"/companion/"+encodeURIComponent(sourceId);

export async function openCompanionConsole(sourceId,actionId="") {
  if(!sourceId || String(sourceId).startsWith("__") || String(sourceId).includes("::")) return;
  if(await OBR.player.getRole()!=="GM") return;
  const query=new URLSearchParams({source:sourceId,companion:"1",...(actionId?{action:actionId}:{})});
  await openPcAttackQuery(query,companionPopoverId(sourceId));
}

async function openPcAttackQuery(query,id=PC_ATTACK_POPOVER_ID) {
  await openTrackedPopover({id,url:`/pc-attack.html?${query}`,
    width:PC_ATTACK_WIDTH,height:PC_ATTACK_HEIGHT,anchorReference:"POSITION",anchorPosition:{left:query.has("companion")?80+PC_ATTACK_WIDTH+12:80,top:60},
    anchorOrigin:{horizontal:"LEFT",vertical:"TOP"},transformOrigin:{horizontal:"LEFT",vertical:"TOP"},disableClickAway:true,
    marginThreshold:12,hidePaper:true},query.has("companion")?{beside:PC_ATTACK_POPOVER_ID}:{});
}
