// Only confirmed outcomes and damage intents. Never derive an impact from an observed HP difference.
export function struckTargets(rows) {
  return [...new Set((rows || []).filter(row => row?.id && !["immune", "miss"].includes(row.outcome)
    && (["hit", "critical", "failed", "burst", "secondary"].includes(row.outcome) || row.requestedDamage > 0))
    .map(row => row.id))];
}

export function areaImpacts({ entries, command, effectSubjectIds }) {
  const ids = new Set();
  for (const { item, change, outcome } of entries) {
    if (change.mode === "damage" && change.requested > 0 && !change.withoutDamage && outcome !== "immune") ids.add(item.id);
  }
  for (const id of command.targeting?.targetIds || []) {
    const outcome = command.outcomes?.byTarget?.[id];
    if (outcome === "immune" || outcome === "miss") continue;
    if (outcome === "failed" && effectSubjectIds.includes(id)) ids.add(id);
    if (["hit", "critical"].includes(outcome) || (command.targeting.targetIds.length === 1
      && ["hit", "critical"].includes(command.outcomes?.attack))) ids.add(id);
  }
  return [...ids];
}

// A layer can colour and delay a hit, never add targets. The first contact wins over stacked layers.
export function impactBatch(ids, timings, now) {
  const byId = new Map();
  for (const hit of timings) {
    if (!byId.has(hit.tokenId) || hit.at < byId.get(hit.tokenId).at) byId.set(hit.tokenId, hit);
  }
  return [...new Set(ids.filter(Boolean))].map(tokenId => {
    const timed = byId.get(tokenId);
    return { tokenId, color: timed?.color || "#ffae70", at: Math.max(now + 90, timed?.at ?? 0) };
  });
}

// A feature's clips: the creatures struck take their colour as the clips start; a blade or a blow (strike), as it lands.
// contactMs: when it lands, if the clips say it themselves; contacts: the same for each creature, where they differ.
export function featureImpactTimings(ids, startAt, score, contactMs = null, contacts = null) {
  if (!Number.isFinite(startAt)) return [];
  const at = startAt + (Number.isFinite(contactMs) ? contactMs : score?.strike ? score.phases[0].accent * 1000 / 30 : 0);
  return ids.map((tokenId) => ({ tokenId, at: Number.isFinite(contacts?.[tokenId]) ? startAt + contacts[tokenId] : at }));
}
