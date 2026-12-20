// PHB 2014, Circle of the Land. Each consecutive pair unlocks at druid levels 3, 5, 7, 9.
export const LAND_CIRCLE = "druido-circolo-della-terra";
export const LAND_CHOICE = LAND_CIRCLE + "-incantesimi-del-circolo";
const spells = {
  artico: ["hold-person", "spike-growth", "sleet-storm", "slow", "freedom-of-movement", "ice-storm", "commune-with-nature", "cone-of-cold"],
  costa: ["mirror-image", "misty-step", "water-breathing", "water-walk", "control-water", "freedom-of-movement", "conjure-elemental", "scrying"],
  deserto: ["blur", "silence", "create-food-and-water", "protection-from-energy", "blight", "hallucinatory-terrain", "insect-plague", "wall-of-stone"],
  foresta: ["barkskin", "spider-climb", "call-lightning", "plant-growth", "divination", "freedom-of-movement", "commune-with-nature", "tree-stride"],
  prateria: ["invisibility", "pass-without-trace", "daylight", "haste", "divination", "freedom-of-movement", "dream", "insect-plague"],
  montagna: ["spider-climb", "spike-growth", "lightning-bolt", "meld-into-stone", "stone-shape", "stoneskin", "passwall", "wall-of-stone"],
  palude: ["darkness", "acid-arrow", "water-walk", "stinking-cloud", "freedom-of-movement", "locate-creature", "insect-plague", "scrying"],
  underdark: ["spider-climb", "web", "gaseous-form", "stinking-cloud", "greater-invisibility", "stone-shape", "cloudkill", "insect-plague"],
};

export function landSpellsByLevel(featureId) {
  const ids = spells[featureId.slice(LAND_CHOICE.length + 1)];
  if (!Array.isArray(ids)) return null;
  return { 3: ids.slice(0, 2), 5: ids.slice(2, 4), 7: ids.slice(4, 6), 9: ids.slice(6) };
}
