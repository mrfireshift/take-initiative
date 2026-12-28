// Twinned Spell commits one roll per recipient. The shared panel attack
// field represents neither of them; damage (including zero) is no hit test.
const bolt = "phb2014-dardo-stregato";
const frost = "ray-of-frost";
const attack = value => ["hit", "critical", "miss"].includes(value);

export function twinRayOutcomes(plan) {
  const { spell, command } = plan;
  const rows = command?.outcomes?.attacks;
  if (![bolt, frost, "guiding-bolt", "chill-touch"].includes(spell?.id) || !Array.isArray(rows) || rows.length !== 2) return;
  const ids = new Set(command.targeting?.targetIds);
  if (ids.size !== 2 || !rows.every(row => ids.delete(row?.id) && attack(row?.outcome))) return;
  // Keep the command's final per-target rolls, including critical hits.
  return Object.fromEntries(rows.map(row => [row.id, row.outcome]));
}

// Plan each ray independently. In particular a miss cannot take another
// recipient's impact, or start a second tether. Reopening only reconstructs
// links found on the actual recipients of this spell instance.
export function stormRays(input, plan) {
  const { mode, score, facts = {}, source, targets } = input;
  if (!Number.isFinite(source?.x) || !Number.isFinite(source?.y)) return [];
  const witch = score.id === bolt;
  const repeat = witch && facts.cue === "pulse";
  return targets.flatMap(target => {
    const id = target.id;
    const raw = facts.outcomes?.[id];
    // The current panel encodes “Mancato” as immune, the old one as passed.
    const outcome = witch ? ({ failed: "hit", passed: "miss", immune: "miss" }[raw] || raw) : raw;
    const applied = witch && facts.applied?.includes(id);
    const restored = !outcome && !repeat && mode !== "end" && applied;
    if (!id || (mode !== "end" && !repeat && !restored && !attack(outcome))) return [];
    const layers = plan({ ...input, targets: [target], facts: { ...facts, outcomes: { [id]: outcome } } });
    return layers.filter(layer => layer.persistent
      ? !facts.applied || applied
      : !restored).map(layer => outcome === "miss" ? { ...layer, quiet: true } : layer);
  });
}

export function linkedPulse(targetIds) {
  const ids = [...new Set(targetIds.filter(Boolean))];
  if (!ids.length || ids.length > 2) return null;
  return { targetIds: ids, facts: { cue: "pulse", outcomes: {} } };
}

export function stormBolt(instanceId, targetId, outcome) {
  if (!instanceId || !targetId || !attack(outcome)) return null;
  return { targetIds: [targetId], facts: { cue: "squall", outcomes: { [targetId]: outcome }, zoneOf: instanceId } };
}
