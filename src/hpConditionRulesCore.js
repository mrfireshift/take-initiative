import { BEYOND, beyondDeath } from "./zealot.js";
import { LAST_STAND } from "./classProgression.js";
import { conditionKey } from "./conditionRulesCore.js";
import { FOLLOWS_CHARACTER_FIELD } from "./actorIdentityCore.js";

export const ZERO_HP_UNCONSCIOUS_TYPE = "hp-zero";
// The type a reminder's damage gave its Privo di sensi before it used the one above: still the automatic pill.
const LEGACY_ZERO_HP_UNCONSCIOUS_TYPES = new Set([ZERO_HP_UNCONSCIOUS_TYPE, "zero-hp-unconscious"]);

// Who rolls death saves: a PC, and since 30/11 an ally whose card follows it between scenes («PNG ricorrente», decision
// S4 of docs/STUDIO_STABILIZZARE_E_GRUPPO_DALLE_SCHEDE.md). Any other creature dies at 0 HP; a recurring enemy too.
export function rollsDeathSaves(meta = {}) {
  const attitude = String(meta?.attitude || "").trim().toLocaleLowerCase("it");
  return attitude === "pc" || (attitude === "ally" && meta?.initiativeCard?.[FOLLOWS_CHARACTER_FIELD] === true);
}

// At 0 HP, unconscious and rolling death saves (the name says PC; it is every creature of rollsDeathSaves).
export function shouldPCBeUnconsciousAtZeroHP(meta = {}) {
  const hp = Number(meta?.hp);
  const hpMax = Number(meta?.hpMax);
  return rollsDeathSaves(meta)
    && Number.isFinite(hp)
    && Number.isFinite(hpMax)
    && hpMax > 0
    && hp <= 0;
}

// Await the Constitution save before applying unconsciousness and releasing grapples.
export function rageSavePending(meta,instances) {
  if (!shouldPCBeUnconsciousAtZeroHP(meta) || !Array.isArray(instances)) return false;
  const card=meta.initiativeCard;
  if (!card?.characterBuild?.some(c=>c.classId==="barbaro" && c.level>=11) ||
      (card.classFeaturesConfigured && !card.enabledClassFeatureIds?.includes("barbaro-ira-implacabile"))) return false;
  return instances.some(c=>c?.active!==false && c?.type==="class-feature" && c.effectId==="barbaro-ira")
    && !instances.some(c=>c?.active!==false && (c?.effectId===BEYOND || ["morto","stabile"].includes(conditionKey(c))));
}

export function resolveZeroHPUnconsciousAction(meta = {}, instances = []) {
  const automaticIds = (Array.isArray(instances) ? instances : [])
    .filter((instance) => instance?.active !== false)
    .filter((instance) => conditionKey(instance) === "privo di sensi")
    .filter((instance) => LEGACY_ZERO_HP_UNCONSCIOUS_TYPES.has(String(instance.type || "")))
    .map((instance) => String(instance.id || "").trim())
    .filter(Boolean);
  // A PC dead by its death saves ("Morto") is no longer unconscious: that pill takes the place of this one.
  const dead = (Array.isArray(instances) ? instances : [])
    .some((instance) => instance?.active !== false && conditionKey(instance) === "morto");
  const delayed = Array.isArray(instances) && instances.some(c=>c?.active!==false && c?.effectId===LAST_STAND);
  const shouldHave = shouldPCBeUnconsciousAtZeroHP(meta) && !dead && !delayed && !rageSavePending(meta,instances) && !beyondDeath(meta,instances);
  return {
    shouldHave,
    add: shouldHave && automaticIds.length === 0,
    removeInstanceIds: shouldHave ? [] : automaticIds,
  };
}

export function resolveDamageEndsConditionRemovals(instances = []) {
  return (Array.isArray(instances) ? instances : [])
    .filter((instance) => instance?.active !== false)
    .filter((instance) => instance?.mechanics?.endsOnDamage === true || instance?.endsOnDamage === true)
    .map((instance) => String(instance.id || "").trim())
    .filter(Boolean);
}
