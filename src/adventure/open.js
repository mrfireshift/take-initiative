import OBR from "@owlbear-rodeo/sdk";
import { windowFit, windowState, raiseWindow } from "#platform";
import { ID } from "../constants.js";
import { openTrackedPopover } from "../popoverDragHost.js";

export const ADVENTURE_ID = ID + "/adventure";
export async function openAdventure() {
  if (await OBR.player.getRole() !== "GM") return;
  if (windowState(ADVENTURE_ID) && raiseWindow(ADVENTURE_ID)) return;
  const [w,h] = await Promise.all([OBR.viewport.getWidth(),OBR.viewport.getHeight()]);
  const width = Math.min(880, Math.max(360, Math.floor(w * .54)), w-24);
  await openTrackedPopover({
    id:ADVENTURE_ID, url:"/adventure.html", width,
    height:Math.max(300,Math.min(900,h-134)), ...windowFit("adventure"),
    anchorReference:"POSITION", anchorPosition:{left:Math.max(12,w-width-64),top:54},
    anchorOrigin:{horizontal:"LEFT",vertical:"TOP"}, transformOrigin:{horizontal:"LEFT",vertical:"TOP"},
    disableClickAway:true, marginThreshold:12, hidePaper:true,
  });
}

export async function mountAdventure() {
  if (await OBR.player.getRole() !== "GM") return;
  const id = ADVENTURE_ID + "-tool";
  await OBR.tool.remove(id).catch(()=>{});
  await OBR.tool.create({
    id, shortcut:"Alt+J",
    icons:[{icon:"/adventure.svg",label:"Avventura · Alt+J",filter:{roles:["GM"]}}],
    onClick:()=>{ void openAdventure().catch(()=>OBR.notification.show("Avventura non disponibile.", "WARNING")); return false; },
  });
}
