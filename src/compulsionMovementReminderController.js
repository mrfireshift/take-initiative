import OBR from "@owlbear-rodeo/sdk";
import {
  EFFECT_SAVE_REMINDER_NOTICE_CHANNEL,
  ID,
} from "./constants.js";
import { planBrambleMovementNotices, planShadowMovementNotices, planBoomingBladeMovementNotices, planCompulsionMovementReminderNotices } from "./compulsionMovementReminderCore.js";
import { camouflagePill, camouflagedIds } from "./rangerCamouflage.js";
import { panachePairs } from "./roguePanache.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { sendProjectedReminderPayload } from "./options/reminderProjectionBroadcast.js";

const STATE_KEY = `${ID}/state`;
const announcedActivationIds = new Set();
let mounted = false;
let unsubscribeMovement = null;
let unsubscribeEpoch = null;

async function handleMovement(event) {
  const sceneEpoch = event?.sceneEpoch ?? currentSceneEpoch();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;

  const metadata = await OBR.scene.getMetadata().catch(() => ({}));
  if (!isCurrentSceneEpoch(sceneEpoch)) return;

  // Compulsion's forced movement and Booming Blade's thunder (CAP-LINK): the same movement of the creature in turn.
  const movement = {
    items: event?.allItems,
    changedRecords: event?.changedRecords,
    initiativeState: metadata?.[STATE_KEY] || null,
  };
  // L8h. The GM's coordinator rechecks both live positions and the instance before removing it.
  const movedIds=(event.changedRecords || []).filter(r=>r?.flags?.movement || r?.domains?.includes("movement"))
    .map(r=>r.after?.item?.id || r.after?.id).filter(Boolean);
  const movedRangers=camouflagedIds(event.allItems || [],movedIds);
  if (movedRangers.length) {
    const camouflageIds=Object.fromEntries(movedRangers.map(id=>[id,camouflagePill(event.allItems.find(i=>i.id===id)).id]));
    const label="Nascondersi in Piena Vista · movimento";
    void import("./effectsMutations.js").then(({runEffectsMutation})=>isCurrentSceneEpoch(sceneEpoch)
      && runEffectsMutation([],{kind:"camouflage-move",targetIds:movedRangers,sceneEpoch,label,
        history:{kind:"camouflage-move",label,payload:{camouflageIds}}}))
      .catch(error=>console.warn("[ranger] movimento:",error?.message || error));
  }
  if (panachePairs(event.allItems || [],movedIds).length) {
    void import("./effectsMutations.js").then(({runEffectsMutation})=>isCurrentSceneEpoch(sceneEpoch)
      && runEffectsMutation([],{kind:"panache-distance",targetIds:movedIds,sceneEpoch,label:"Spavalderia · oltre 18 m"}))
      .catch(error=>console.warn("[panache] distanza:",error?.message || error));
  }
  const notices = [...planCompulsionMovementReminderNotices(movement), ...planBoomingBladeMovementNotices(movement), ...planShadowMovementNotices(movement), ...planBrambleMovementNotices(movement)]
    .filter((notice) => !announcedActivationIds.has(notice.activationId));
  if (!notices.length || !isCurrentSceneEpoch(sceneEpoch)) return;

  for (const notice of notices) announcedActivationIds.add(notice.activationId);
  if (announcedActivationIds.size > 500) {
    const recent = [...announcedActivationIds].slice(-250);
    announcedActivationIds.clear();
    for (const activationId of recent) announcedActivationIds.add(activationId);
  }

  await sendProjectedReminderPayload(
    EFFECT_SAVE_REMINDER_NOTICE_CHANNEL,
    { type: "show-effect-save-notices", notices },
  );
}

export async function mountCompulsionMovementReminderController() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") return false;

  mounted = true;
  unsubscribeMovement = subscribeSceneItemChanges((event) => {
    void handleMovement(event).catch((error) => {
      console.warn("[compulsion] movement reminder:", error?.message || error);
    });
  }, {
    domains: ["movement"],
    filter: (event) => !event?.derived?.output,
  });
  unsubscribeEpoch = subscribeSceneEpoch(({ phase }) => {
    if (phase === "unload") announcedActivationIds.clear();
  });
  return true;
}

export function unmountCompulsionMovementReminderController() {
  unsubscribeMovement?.();
  unsubscribeMovement = null;
  unsubscribeEpoch?.();
  unsubscribeEpoch = null;
  announcedActivationIds.clear();
  mounted = false;
}
