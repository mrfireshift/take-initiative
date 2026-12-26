// The existing context command, shared with the GM's explicit post-placement
// action. Never edit scene order or the active turn here. The tracker handles
// both when it observes the canonical token changes.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { isSharedHpInitiativeExcluded } from "./sharedHpCore.js";
import { rememberFactionForIds } from "./factionRegistry.js";

const META_KEY = ID+"/meta";
const DEFAULT_INITIATIVE = 10;

export async function addInitiativeItems(ids,attitude,{isCurrent,verify}) {
  if (!ids?.length || !isCurrent()) return false;
  let applied=false;
  await OBR.scene.items.updateItems(ids, items=>{
    if (!isCurrent()) return;
    // A caller which requires a complete group checks every item before the
    // first write. The context menu retains its per-item exclusion behaviour.
    if (verify) verify(items,isSharedHpInitiativeExcluded);
    applied=true;
    for (const it of items) {
      if (isSharedHpInitiativeExcluded(it)) continue;
      it.metadata = it.metadata || {};
      const prev = it.metadata[META_KEY] || {};
      it.metadata[META_KEY] = {
        ...prev,
        initiative:prev.initiative ?? DEFAULT_INITIATIVE,
        attitude,
        inInitiative:true,
      };
    }
  });
  if (!isCurrent() || verify && !applied) return false;
  await rememberFactionForIds(ids,attitude,{isCurrent}).catch(()=>{});
  return isCurrent();
}
