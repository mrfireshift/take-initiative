import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { hasCapability, sendTo, spatial } from "#platform";
import { ID } from "./constants.js";
import { wizardPose } from "./wizardMotion.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { publicAnchors } from "./visualAudience.js";

const ownerOf = item => item?.metadata?.[ID + "/meta"]?.assignedPlayer?.id || item?.createdUserId;

export function privateWizardAnchorsVisible(items, ids) {
  const [casterId] = ids;
  return ids.every(id => {
    const item = items.find(t => t.id === id);
    if (!item || item.visible === false) return false;
    const conditions = item.metadata?.[ID + "/meta"]?.conditions;
    if (hasEffectiveCondition(conditions?.instances ?? conditions, "Invisibile")) return false;
    return id === casterId || !hasCapability("spatialQueries") || spatial.canSee(casterId, id).sees === "yes";
  });
}

// Never send a private trajectory and rely on the other screens to discard it.
// On a host without addressed messages each authorised viewer can play it locally.
export async function sendWizardVisual(channel, event, privateChoice) {
  const ids = [...new Set([event.casterId, ...event.targetIds])];
  const items = await OBR.scene.items.getItems(ids).catch(() => []);
  const owner = ownerOf(items.find(t => t.id === event.casterId));
  const visible = privateChoice ? privateWizardAnchorsVisible(items, ids)
    : publicAnchors(items, ids);
  const gm = await OBR.player.getRole().catch(() => "") === "GM";
  if (!gm && (!visible || (privateChoice && (!owner || owner !== await OBR.player.getId())))) return false;
  await OBR.broadcast.sendMessage(channel, event, { destination: privateChoice || !visible ? "LOCAL" : "ALL" });
  if (gm && privateChoice && visible && owner && owner !== await OBR.player.getId()) {
    await sendTo({ players: [owner] }, channel, event);
  }
  return true;
}

// The illusion is a local image only, without the character's metadata or controls.
// It starts separating at frame 7, breaks at 25+7, disappears by 25+13.
export async function showWizardPortrait(casterId, flight, age, live) {
  const [actor] = await OBR.scene.items.getItems([casterId]);
  if (!actor?.image?.url || !actor.grid || !live() || age() >= 38000 / 30) return;
  const image = buildImage(actor.image, actor.grid).position(actor.position)
    .rotation(actor.rotation || 0).scale(actor.scale || { x: 1, y: 1 })
    .layer("ATTACHMENT").disableHit(true).locked(true).opacity(0).build();
  const local = OBR.scene.local;
  await local.addItems([image]);
  try {
    while (live()) {
      const ms = age(), frame = ms * 30 / 1000;
      if (frame >= 38) break;
      if (frame >= 7) {
        const pos = wizardPose(flight, ms);
        await local.updateItems([image.id], ([copy]) => {
          if (!copy) return;
          copy.position = { x: actor.position.x + pos.x - flight.from.x, y: actor.position.y + pos.y - flight.from.y };
          copy.opacity = .68 * Math.min(1, (frame - 7) / 4, (38 - frame) / 5);
        });
      }
      await new Promise(resolve => setTimeout(resolve, 1000 / 60));
    }
  } finally {
    await local.deleteItems([image.id]);
  }
}
