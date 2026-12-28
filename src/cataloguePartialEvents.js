// The wave is an event, never a loop inferred from concentration or from
// simply seeing a zone again. The zone's current placement is resolved by
// the ordinary zoneOf path just before broadcasting.
const water = "control-water";
const trigger = "control-water-flood-wave-on-source-turn-start";
const active = (zone, casterId) => zone?.spellId === water && zone.casterId === casterId
  && zone.role === "root" && zone.ruleChoice === "flood";

function wave(casterId, instanceId, key) {
  return {
    spellId: water, casterId, targetIds: [], placementChoice: "flood",
    eventId: instanceId + ":flood:" + key, lifecycleId: instanceId,
    persistent: false, facts: { cue: "flood", zoneOf: instanceId },
  };
}

export function floodTurns(activations = []) {
  const events = new Map();
  for (const a of activations) {
    if (a?.spellId !== water || a.triggerId !== trigger || a.event !== "turn-start"
      || a.ruleChoice !== "flood" || !a.instanceId || !a.casterId || !a.turnKey
      || !a.id || !Array.isArray(a.targetIds) || !a.targetIds.includes(a.casterId)) continue;
    const event = wave(a.casterId, a.instanceId, "turn:" + a.turnKey);
    events.set(event.eventId, event);
  }
  return [...events.values()];
}


// The controller may replay a queued snapshot taken before the preceding
// runtime write. The same turn is still just one occurrence on the wire.
export function waveQueue() {
  let epoch;
  const sent = new Set();
  return (activations, sceneEpoch) => {
    if (sceneEpoch !== epoch) { epoch = sceneEpoch; sent.clear(); }
    return floodTurns(activations).filter(({ eventId }) => {
      if (sent.has(eventId)) return false;
      sent.add(eventId);
      if (sent.size > 256) sent.delete(sent.values().next().value);
      return true;
    });
  };
}

// A second use can switch from another branch. Wait for the actual root
// metadata to be committed. A rejected or pending choice is silent.
export function floodAction(mutation, history, zoneKey) {
  const c = history?.causality;
  const casterId = c?.actor?.id, instanceId = c?.cause?.instanceId;
  if (mutation?.status !== "applied" || mutation.duplicate || !mutation.commandId || !zoneKey
    || c?.eventType !== "active-action" || c.action?.id !== "control-water-flood"
    || c.cause?.spellId !== water || !casterId || !instanceId) return;
  const changes = mutation.commitResult?.sideEffectChanges;
  if (!Array.isArray(changes) || !changes.some(change => {
    const zone = change?.after?.value;
    return change?.type === "metadata" && change.id && change.metadataKey === zoneKey && change.after?.present === true
      && zone?.instanceId === instanceId && active(zone, casterId);
  })) return;
  return wave(casterId, instanceId, "action:" + mutation.commandId);
}

// A queued wave can reach the renderer after another action has changed
// the choice. Never trust a preview's original choice over the live root.
export function floodRoots(items = [], casterId, zoneKey) {
  return items.filter(item => item?.id && active(item.metadata?.[zoneKey], casterId));
}
