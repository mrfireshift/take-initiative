import { SHROUD, graveSide, twilightSanctuary } from "./clericOptions.js";
import { WATCHERS_AURA } from "./paladinWatchers.js";
import { ALACRITY } from "./paladinGlory.js";
import { CONQUEST, conquestTrigger } from "./paladinConquest.js";
import { DRAGON_PRESENCE } from "./sorcererOptions.js";
import { ANGEL } from "./paladinVengeance.js";
import { ELDER } from "./paladinAncients.js";
import { NIMBUS, paladinAuraEffect } from "./paladinAura.js";
import { WILD_SURGE } from "./barbarianWild.js";
import { ID } from "./constants.js";
import {
  CLASS_FEATURE_STATE_FIELD,
  activeClassFeatureInstances,
  characterClassLevel,
  classFeatureEffectProjection,
  normalizeClassFeatureState,
} from "./classFeatureCore.js";
import {
  areaMembershipPlan,
  areaMembershipTargetIds,
} from "./spellAreaMembershipCore.js";
import { COUNTERCHARM, silenced } from "./bardSongs.js";
import { hasEffectiveCondition, getEffectiveConditionInstances, conditionKey } from "./conditionRulesCore.js";

export const CLASS_FEATURE_AURA_META_KEY = `${ID}/classFeatureAura`;
export const CLASS_FEATURE_AREA_EFFECT_TYPE = "class-feature-area";

const uniqueIds = (values = []) => Array.from(new Set(
  (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim())
    .filter(Boolean)
));

function normalizedConditionName(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase("it")
    .replace(/[_-]+/gu, " ")
    .replace(/\s+/gu, " ");
}

export function classFeatureAuraEndsOnSourceCondition(
  aura = null,
  conditionInstances = [],
) {
  if (twilightSanctuary(aura?.featureId) && hasEffectiveCondition(conditionInstances,"Morto")) return true;
  if (aura?.featureId===COUNTERCHARM && silenced(conditionInstances)) return true;
  const endConditions = Array.isArray(aura?.feature?.duration?.endConditions)
    ? aura.feature.duration.endConditions
    : [];
  return endConditions
    .map(normalizedConditionName)
    .filter(Boolean)
    .some((conditionName) => hasEffectiveCondition(conditionInstances, conditionName));
}

// An aura always on while its source can keep it (the Paladin's five): no duration in rounds and no action to start it
// (passive, or "innesco" for the Aura of Alacrity). An aura started with an action or lasting a minute (Spirit Totem)
// is not: it ends.
export function classFeatureAuraIsPassive(aura = null) {
  const feature = aura?.feature;
  if (!feature || (feature.duration?.rounds !== null && feature.duration?.rounds !== undefined)) return false;
  return ["passiva", "innesco"].includes(String(feature.activation?.primary || "").trim().toLowerCase());
}

function auraRule(aura) {
  const targetEffects = Array.isArray(aura?.targetEffects) && aura.targetEffects.length
    ? aura.targetEffects
    : aura?.targetEffect ? [aura.targetEffect] : [];
  const membershipTargeting = aura?.membershipTargeting
    && typeof aura.membershipTargeting === "object"
    ? aura.membershipTargeting
    : {};
  return {
    zonePolicy: {
      membershipTargeting: {
        // L’area applica la stessa etichetta al caster e agli alleati;
        // la sorgente non crea una pill separata sulla Card.
        includeCaster: membershipTargeting.includeCaster === true,
        filter: membershipTargeting.filter || "friendly",
      },
    },
    effectPolicy: {
      mode: "while-inside",
      effects: targetEffects,
    },
  };
}

export function classFeatureAuraEffectId(aura) {
  return `${String(aura?.featureId || "").trim()}:area`;
}

export function collectActiveClassFeatureAuras(
  items = [],
  {
    metaKey = "",
    featureById = new Map(),
    currentRound = null,
    characterBuildBySourceId = new Map(),
    charismaBySourceId = new Map(),
  } = {},
) {
  const result = [];
  for (const item of Array.isArray(items) ? items : []) {
    const state = normalizeClassFeatureState(item?.metadata?.[metaKey]?.[CLASS_FEATURE_STATE_FIELD]);
    for (const activation of activeClassFeatureInstances(state, currentRound)) {
      const feature = featureById.get(activation.featureId);
      const characterBuild = characterBuildBySourceId instanceof Map
        ? characterBuildBySourceId.get(activation.sourceId || item.id)
        : characterBuildBySourceId?.[activation.sourceId || item.id];
      const effectiveChoiceId = activation.choiceId
        || (activation.parentInstanceId
          ? state.instances.find((i) => i.instanceId === activation.parentInstanceId)?.choiceId
          : "")
        || "";
      const projection = classFeatureEffectProjection(
        feature,
        effectiveChoiceId,
        characterBuild || [],
      );
      if (projection.kind !== "aura") continue;
      if (activation.featureId===CONQUEST) {
        const level=characterClassLevel(characterBuild ?? item?.metadata?.[metaKey]?.initiativeCard?.characterBuild,"paladino");
        if (level<7) continue;
        projection.triggerPolicy={triggers:[conquestTrigger(level)]};
      }
      const cha=charismaBySourceId.get(activation.sourceId || item.id) ?? item?.metadata?.[metaKey]?.initiativeCard?.abilityModifiers?.cha;
      const benefit=paladinAuraEffect(activation.featureId,cha);
      if (twilightSanctuary(activation.featureId)) {
        const meta=item?.metadata?.[metaKey];
        const card=meta?.initiativeCard;
        const enabled=characterClassLevel(characterBuild ?? card?.characterBuild,"chierico")>=17 &&
          (!card?.classFeaturesConfigured || card.enabledClassFeatureIds?.includes(SHROUD));
        // Explicitly clear the previous benefit when the cleric loses the feature.
        benefit.mechanics={twilightSide:enabled ? graveSide(meta?.attitude) || "self" : ""};
      }
      result.push({
        instanceId: activation.instanceId,
        featureId: activation.featureId,
        sourceId: activation.sourceId || item.id,
        sourceName: String(item.name || "").trim(),
        feature,
        activation,
        radiusMeters: projection.radiusMeters,
        conditionName: projection.conditionName,
        theme: projection.theme,
        targetEffect: projection.targetEffect
          ? {
            id: classFeatureAuraEffectId({ featureId: activation.featureId }),
            label: projection.targetEffect.conditionName,
            kind: projection.targetEffect.effectKind,
            detail: projection.targetEffect.detail,
            mechanics: projection.targetEffect.mechanics,
            theme: projection.targetEffect.theme,
            ...benefit,
          }
          : null,
        targetEffects: projection.targetEffects.map((effect, index) => ({
          id: index === 0
            ? classFeatureAuraEffectId({ featureId: activation.featureId })
            : `${classFeatureAuraEffectId({ featureId: activation.featureId })}:${effect.idSuffix || `secondary-${index}`}`,
          label: effect.conditionName,
          kind: effect.effectKind,
          detail: effect.detail,
          mechanics: effect.mechanics,
          theme: effect.theme,
          ...(index===0 ? benefit : {}),
        })),
        membershipTargeting: projection.membershipTargeting,
        membershipMode: projection.membershipTargeting?.membership || "",
        ...(projection.triggerPolicy
          ? { triggerPolicy: projection.triggerPolicy }
          : {}),
      });
    }
  }
  return result;
}

export function classFeatureAuraTargetIds({
  aura = null,
  caster = null,
  area = null,
  candidates = [],
  metaKey = "",
  // MP-7 of the VTT: the aura's centre at its source's height (areaMembershipTargetIds).
  centreHeight = null,
  multiplier = 1,
} = {}) {
  const hasTargetEffects = !!(aura?.targetEffects?.length || aura?.targetEffect);
  const hasTriggers = !!aura?.triggerPolicy?.triggers?.length;
  // Alacrity is sampled at turn start. Watchers choose recipients when rolling initiative at the table.
  // Keep the circles and remove legacy continuous effects as creatures move.
  if (aura?.featureId===ALACRITY || aura?.featureId===WATCHERS_AURA) return [];
  if (!aura || !area || (!hasTargetEffects && !hasTriggers)) return [];
  const rule = auraRule(aura);
  const ids = areaMembershipTargetIds({
    sourceId: aura.sourceId,
    // The source can be outside initiative. Its allegiance still determines who is friendly.
    sourceItem: rule.zonePolicy.membershipTargeting.filter === "friendly" ? caster : null,
    rule,
    area,
    candidates,
    metaKey,
    centreHeight,
    multiplier,
  });
  if (aura.featureId===COUNTERCHARM) {
    const deaf=new Set();
    for (const {item} of candidates) {
      const state=item?.metadata?.[metaKey]?.conditions;
      const effects=state?.instances ?? state;
      if (hasEffectiveCondition(effects,"Assordato") || silenced(effects)) deaf.add(item.id);
    }
    return ids.filter(id=>!deaf.has(id));
  }
  if (aura.featureId===CONQUEST) {
    const afraid=new Set();
    for (const {item} of candidates) {
      const state=item?.metadata?.[metaKey]?.conditions;
      if (getEffectiveConditionInstances(state?.instances ?? state).some(c=>
        c.sourceId===aura.sourceId && conditionKey(c)==="spaventato")) afraid.add(item.id);
    }
    return ids.filter(id=>afraid.has(id));
  }
  if (aura.featureId===DRAGON_PRESENCE || aura.featureId===WILD_SURGE || aura.featureId===ANGEL || aura.featureId===ELDER || aura.featureId===NIMBUS) {
    // Neutral creatures have no declared alliance or hostility.
    const known=new Set(candidates.filter(({item})=>["pc","ally","enemy"].includes(item?.metadata?.[metaKey]?.attitude))
      .map(({item})=>item.id));
    return known.has(aura.sourceId) ? ids.filter(id=>known.has(id)) : [];
  }
  if (aura.membershipMode !== "selected") return ids;
  const selected = new Set(uniqueIds(aura.activation?.targetIds || []));
  return ids.filter((id) => selected.has(id));
}

export function classFeatureAuraMembershipPlan({
  aura = null,
  desiredTargetIds = [],
  items = [],
  metaKey = "",
} = {}) {
  if (!aura || !aura.targetEffects?.length && !aura.targetEffect) {
    return { entering: [], leaving: [], operations: [] };
  }
  return areaMembershipPlan({
    instanceId: aura.instanceId,
    sourceId: aura.sourceId,
    rule: auraRule(aura),
    desiredTargetIds: uniqueIds(desiredTargetIds),
    items,
    metaKey,
    sourceName: aura.sourceName,
    defaultExpiry: { mode: "manual" },
    effectType: CLASS_FEATURE_AREA_EFFECT_TYPE,
    manualRemoval: true,
  });
}

export function staleClassFeatureAuraEffectRemovals(
  items = [],
  {
    activeInstanceIds = [],
    suppressSourceCardPillInstanceIds = [],
    suppressCardPillInstanceIds = [],
    metaKey = "",
  } = {},
) {
  const active = new Set(uniqueIds(activeInstanceIds));
  const suppressSourceCardPills = new Set(uniqueIds([
    ...suppressSourceCardPillInstanceIds,
    ...suppressCardPillInstanceIds,
  ]));
  const removals = [];
  for (const item of Array.isArray(items) ? items : []) {
    const conditions = item?.metadata?.[metaKey]?.conditions;
    const instances = Array.isArray(conditions)
      ? conditions
      : Array.isArray(conditions?.instances) ? conditions.instances : [];
    for (const instance of instances) {
      const type = String(instance?.type || "");
      const parentEffectId = String(instance?.parentEffectId || "");
      const staleArea = type === CLASS_FEATURE_AREA_EFFECT_TYPE
        && !active.has(parentEffectId);
      const staleSuppressedSourceCardPill = suppressSourceCardPills.has(parentEffectId)
        && type === "class-feature"
        && String(instance.targetId || "") === String(instance.sourceId || "");
      if (!staleArea && !staleSuppressedSourceCardPill) continue;
      if (item?.id && instance?.id) {
        removals.push({
          itemId: item.id,
          instanceId: instance.id,
          ...(staleSuppressedSourceCardPill ? { skipClassFeatureReconcile: true } : {}),
        });
      }
    }
  }
  return removals;
}
