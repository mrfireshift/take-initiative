// The list is presentation only. The controller still owns one runtime per
// instance, including its original payloads, turn key and target selection.
export function turnChoiceList(requests, turnKey) {
  const choices = new Map();
  for (const request of requests) {
    if (request.kind === "choice") {
      choices.set(request.instanceId, { ...request, grouped: true, actions: [...request.actions] });
      continue;
    }
    const payload = request.payload;
    const { instanceId, spellId, spellName, casterId, casterName, zoneItemId, sceneEpoch } = payload;
    if (!choices.has(instanceId)) {
      choices.set(instanceId, {
        kind: "choice", grouped: true, instanceId, spellId, spellName,
        casterId, casterName, zoneItemId, sceneEpoch, turnKey, actions: [],
      });
    }
    choices.get(instanceId).actions.push(payload);
  }
  return [...choices.values()].map((choice, listIndex) => ({ ...choice, listIndex }));
}

export function choiceListHeight(choices, viewportHeight) {
  const content = choices.reduce((height, request) => height + 54
    + (request.choiceHint ? 46 : 0)
    + (request.targetSelection || request.spellId === "eyebite" ? 42 : 0)
    + (request.actions.length > 1 ? 12 + request.actions.length * 38 : 0), 48);
  return Math.min(content, 460, Math.max(140, viewportHeight - 108));
}
