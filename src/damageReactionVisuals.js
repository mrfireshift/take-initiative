// The clips of the reactions written in a command's records (an attack, a monster's action, an area spell).
import OBR from "@owlbear-rodeo/sdk";
import { damageReactionVisuals } from "./partyResults.js";

// Whether the creature's sheet has the feature: the records name the reaction used, not what its level adds to it.
async function hasFeature(itemId, featureId) {
  const [{ getInitiativeCard }, { getEnabledClassFeatures }, [item]] = await Promise.all([
    import("./initiativeCards.js"), import("./classFeatureCatalog.js"), OBR.scene.items.getItems([itemId])]);
  return !!item && getEnabledClassFeatures(getInitiativeCard(item)).some((feature) => feature.id === featureId);
}

export function showDamageReactions(emit, records, rollerId, commandId, sceneEpoch) {
  for (const { onlyWith, ...event } of damageReactionVisuals(records, rollerId, commandId)) {
    if (!onlyWith) void Promise.resolve(emit({ ...event, sceneEpoch })).catch(() => {});
    else void hasFeature(event.casterId, onlyWith).then((has) => (has ? emit({ ...event, sceneEpoch }) : null)).catch(() => {});
  }
}
