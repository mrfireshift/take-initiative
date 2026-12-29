export const zones = Object.freeze({
  dawn: "xanathar-alba",
  winds: "xanathar-controllare-venti",
  hunger: "phb2014-fame-di-hadar",
  vortex: "xanathar-maelstrom",
  gas: "stinking-cloud",
  madness: "xanathar-oscurita-della-follia",
});
const areaIds = new Set(Object.values(zones));
export const isRevZone = spellId => areaIds.has(spellId);
