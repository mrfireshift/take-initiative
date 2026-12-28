import { compactBeacon, chill } from "./catalogueBellFacts.js";

// Return only the facts needed for an animation after the attack coordinator
// compacts a successful response. No prior HP totals, effects or character data.
export function attackVisualResult(change) {
  function sign(key) {
    const read = slot => key === "tempHp" && slot?.present === false ? 0
      : slot?.present && Number.isFinite(slot.value) ? slot.value : null;
    const before = read(change?.beforeMetadata?.[key]), after = read(change?.afterMetadata?.[key]);
    return before === null || after === null ? 0 : Math.sign(after-before);
  }
  const health = sign("hp");
  const damaged = health < 0 || sign("tempHp") < 0;
  const before = change?.before?.spells;
  const after = change?.after?.spells;
  const sliver = Array.isArray(after) && after.find(s => s?.instanceId && s.spellId === "tasha-scheggia-della-mente" &&
    Array.isArray(before) && !before.some(p => p?.instanceId === s.instanceId));
  const beacon = compactBeacon(change);
  const clasp = compactBeacon(change, chill);
  return damaged || health > 0 || sliver || beacon || clasp ? { attackVisual: {
    ...(beacon ? { beacon } : {}), ...(clasp ? { clasp } : {}),
    ...(damaged ? { damaged:true } : {}), ...(health > 0 ? { healed:true } : {}),
    ...(sliver ? { sliver:sliver.instanceId } : {}),
  } } : {};
}
