import OBR from "@owlbear-rodeo/sdk";
import { hostAnimation, hostClock } from "#platform";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { impactBatch } from "./consoleImpactCore.js";
import { publicToken } from "./visualAudience.js";

// No HP, damage totals or caster in the message. Separate hidden targets even in a mixed group.
// A console can close before the impact: only the background renderer owns the scheduled reactions.
export const IMPACT_CHANNEL = "take-initiative-vtt/console-impacts";

async function send(ids, epoch, timings) {
  const clock = hostClock();
  if (!clock || !hostAnimation() || !isCurrentSceneEpoch(epoch)) return;
  const items = await OBR.scene.items.getItems([...new Set(ids)]);
  if (!isCurrentSceneEpoch(epoch)) return;
  const now = clock();
  const recipients = new Map(items.map(item => [item.id, publicToken(item) ? "ALL" : "LOCAL"]));
  const hits = impactBatch(ids, timings, now);
  await Promise.all(["ALL", "LOCAL"].map(destination => {
    const group = hits.filter(hit => recipients.get(hit.tokenId) === destination);
    if (group.length) return OBR.broadcast.sendMessage(IMPACT_CHANNEL, { hits: group }, { destination });
  }));
}

export function announceImpacts(ids, epoch, timings = []) {
  if (!ids?.length) return;
  void send(ids, epoch ?? currentSceneEpoch(), timings).catch(error => console.warn("[impact]", error?.message || error));
}

export function receiveImpacts({data}) {
  const animation = hostAnimation();
  if (!animation || !Array.isArray(data?.hits) || !isCurrentSceneEpoch(currentSceneEpoch())) return;
  for (const hit of data.hits) {
    if (typeof hit?.tokenId === "string" && Number.isFinite(hit.at))
      animation.hit(hit.tokenId, { color: hit.color, at: hit.at });
  }
}
