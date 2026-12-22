import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, sendTo } from "#platform";
import { ID } from "./constants.js";
import { rogue } from "./rogueScores.js";

const meta = token => token?.metadata?.[ID + "/meta"];
const owner = token => meta(token)?.assignedPlayer?.id || token?.createdUserId;
export const knownToViewer = (items, ids) => ids.every(id => items.some(t => t.id === id && t.visible !== false));

// Only the local GM gets the original event. The VTT can also address the owner.
// On Owlbear send a cue without the victim, effect geometry, token image or roll.
// The owner's copy resolves the target from its own confirmed feature instance.
export async function sendRogueVisual(channel, event, reserved) {
  const ids = [...new Set([event.casterId, ...event.targetIds].filter(Boolean))];
  const items = await OBR.scene.items.getItems(ids).catch(() => []);
  const visible = knownToViewer(items, ids);
  await OBR.broadcast.sendMessage(channel, event, { destination: reserved || !visible ? "LOCAL" : "ALL" });
  if (!reserved || !visible) return;
  const player = owner(items.find(t => t.id === event.casterId));
  if (!player) return;
  if (hasCapability("addressedMessages")) {
    await sendTo({ players: [player] }, channel, event);
    return;
  }
  const { casterId, lifecycleId, mode } = event;
  const tokenAction = event.spellId === rogue.tokens ? (event.layers[0]?.effectId === "f-rogue-pegno-A" ? "capture" : "ask") : "";
  await OBR.broadcast.sendMessage(channel, { privateCue: true, player, casterId, lifecycleId, mode, tokenAction }, { destination: "REMOTE" });
}

export async function resolveRogueCue(cue, epoch, build) {
  if (!cue.player || cue.player !== await OBR.player.getId().catch(() => "")) return null;
  const { casterId, lifecycleId, mode, tokenAction } = cue;
  const [actor] = await OBR.scene.items.getItems([casterId]).catch(() => []);
  if (!actor || actor.visible === false || owner(actor) !== cue.player) return null;
  const input = { casterId, resolvedLifecycleId: lifecycleId, originEpoch: epoch, mode,
    resolvedEventId: mode === "end" ? lifecycleId + ":end" : lifecycleId };
  if (mode === "end") return (await build({ ...input, spellId: rogue.study, targetIds: [] })).event;
  if (["capture","ask"].includes(tokenAction)) {
    return (await build({ ...input, spellId: rogue.tokens, targetIds: [], facts: { element: tokenAction } })).event;
  }
  const active = meta(actor)?.classFeatureState?.instances?.find(i => i.instanceId === lifecycleId);
  if (![rogue.study, rogue.trick].includes(active?.featureId) || !active.targetIds?.length) return null;
  return (await build({ ...input, spellId: active.featureId, targetIds: active.targetIds })).event;
}
