import { revArmsScores, revArmsLayers, revArmsSample } from "./revArms.js";
import { revBuffScores, revBuffLayers, revBuffSample } from "./revBuff.js";
import { revHitsScores, revHitsLayers, revHitsSample } from "./revHits.js";
import { revNatureScores, revNatureLayers, revNatureSample } from "./revNature.js";
import { revSpiritScores, revSpiritLayers, revSpiritSample } from "./revSpirit.js";
import { revWallsScores, revWallsLayers, revWallsSample } from "./revWalls.js";
import { revZonesScores, revZonesLayers, revZonesSample } from "./revZones.js";

export const revisionScores = [
  ...revArmsScores,
  ...revBuffScores,
  ...revHitsScores,
  ...revNatureScores,
  ...revSpiritScores,
  ...revWallsScores,
  ...revZonesScores,
];
const layers = {
  Arms: revArmsLayers,
  Buff: revBuffLayers,
  Hits: revHitsLayers,
  Nature: revNatureLayers,
  Spirit: revSpiritLayers,
  Walls: revWallsLayers,
  Zones: revZonesLayers,
};
const samples = {
  Arms: revArmsSample,
  Buff: revBuffSample,
  Hits: revHitsSample,
  Nature: revNatureSample,
  Spirit: revSpiritSample,
  Walls: revWallsSample,
  Zones: revZonesSample,
};

export function revisionLayers(input) {
  return layers[input.score.rev](input);
}

// Synthetic outcomes are only for studio playback and geometry tests.
export function revisionSample(score, target, caster) {
  const id = target?.id || target;
  return {
    active: true, applied: [id], damaged: [id], outcomes: { [id]: "failed" },
    ...samples[score.rev](score.id, score.rev === "Spirit" ? { id } : id, caster),
  };
}
