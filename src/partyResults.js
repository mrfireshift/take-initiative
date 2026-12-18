// Visual facts only, read after the action has been committed. Never infer a cost,
// hit, failed save or the consumption of Death Ward from damage alone.
export function areaVisualFacts(plan) {
  const entries = plan.entries || [];
  const outcomes = { ...plan.command?.outcomes?.byTarget };
  const healed = [], reduced = [...(plan.reducedIds || [])], affected = new Set(plan.effectSubjectIds || []);
  for (const { item, change, outcome } of entries) {
    if (!item || !change) continue;
    if (outcome) outcomes[item.id] = outcome;
    if (change.afterHP > change.hp) healed.push(item.id);
    if (change.afterHpMax < change.hpMax || change.afterHPMax < change.hpMax) reduced.push(item.id);
    if (change.changed) affected.add(item.id);
  }
  return { outcomes, healed, reduced, affected: [...affected] };
}

export function reactionVisuals(records = []) {
  const events = [];
  for (const record of records || []) {
    if (!record?.id) continue;
    if (record.kind === "death-ward") events.push({
      spellId: "death-ward", targetIds: [record.id], facts: { cue: "consumed" },
    });
    if (record.kind === "warding-bond" && record.protectedId) events.push({
      spellId: "warding-bond", casterId: record.id, targetIds: [record.protectedId], facts: { cue: "damage" },
    });
  }
  return events;
}
