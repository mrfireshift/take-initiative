import test from "node:test";
import assert from "node:assert/strict";
import { buildCircleArea } from "../src/aoeGeometryCore.js";
import { ID } from "../src/constants.js";
import { CLASS_FEATURE_BY_ID, CLASS_FEATURE_CATALOG } from "../src/classFeatureCatalog.js";
import {
  CLASS_FEATURE_AREA_EFFECT_TYPE,
  classFeatureAuraEndsOnSourceCondition,
  classFeatureAuraMembershipPlan,
  classFeatureAuraTargetIds,
  collectActiveClassFeatureAuras,
} from "../src/classFeatureAuraCore.js";
import {
  classFeatureConditionInstancesForActivation,
  classFeatureEffectProjection,
} from "../src/classFeatureCore.js";

const META_KEY = `${ID}/meta`;
const twilightId = "chierico-dominio-del-crepuscolo-incanalare-divinita-santuario-del-crepuscolo";
const wolfId = "barbaro-cammino-del-combattente-totemico-spirito-totemico-lupo";

function twilightItems() {
  return [{
    id: "cleric",
    name: "Cleric",
    metadata: {
      [META_KEY]: {
        attitude: "pc",
        classFeatureState: {
          instances: [{
            instanceId: "twilight-1",
            featureId: twilightId,
            sourceId: "cleric",
            targetIds: ["cleric"],
            suppressedTargetIds: [],
            startedRound: 1,
            expiresRound: 10,
          }],
        },
      },
    },
  }];
}

test("P9e · la Sentinella indica il raggio al tiro, senza lasciare bonus permanenti sui vicini", () => {
  const id = "paladino-giuramento-delle-sentinelle-aura-della-sentinella";
  const items = twilightItems();
  const meta = items[0].metadata[META_KEY];
  meta.classFeatureState.instances[0].featureId = id;
  meta.initiative = 17;
  const [aura] = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY, currentRound: 1,
    featureById: CLASS_FEATURE_BY_ID,
    characterBuildBySourceId: new Map([["cleric", [{classId:"paladino",level:18}]]]),
  });
  assert.equal(aura.radiusMeters, 9);
  for (const condition of ["Incapacitato","Paralizzato","Stordito","Privo di sensi"]) {
    assert.ok(classFeatureAuraEndsOnSourceCondition(aura, [{id:"s",condition,active:true}]), condition);
    assert.ok(!classFeatureAuraEndsOnSourceCondition(aura, [{id:"s",condition,active:false}]), condition);
  }
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 6, y: 0 }, 1, { x: 0, y: 0 });
  const ally = {id:"ally",metadata:{[META_KEY]:{attitude:"ally",initiative:12,conditions:{instances:[{
    id:"old",condition:"Bonus all'iniziativa",active:true,targetId:"ally",sourceId:"cleric",
    parentEffectId:"twilight-1",effectId:id+":area",type:CLASS_FEATURE_AREA_EFFECT_TYPE,effectKind:"buff",
  }]}}}};
  const candidates = [...items, ally].map(item=>({item,bounds:{min:{x:0,y:0},max:{x:1,y:1}}}));
  const desiredTargetIds = classFeatureAuraTargetIds({aura,area,candidates,metaKey:META_KEY});
  assert.deepEqual(desiredTargetIds, []);
  const {operations} = classFeatureAuraMembershipPlan({aura,desiredTargetIds,items:[...items,ally],metaKey:META_KEY});
  assert.equal(operations.length, 1);
  assert.equal(operations[0].removals[0].skipClassFeatureReconcile, true);
  assert.equal(meta.initiative, 17);
  assert.equal(ally.metadata[META_KEY].initiative, 12);
});

test("un'aura di capacità produce membership e buff area", () => {
  const items = twilightItems();
  const [aura] = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: new Map(CLASS_FEATURE_CATALOG.features.map((entry) => [entry.id, entry])),
    currentRound: 1,
  });
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 6, y: 0 }, 1, { x: 0, y: 0 });
  const candidates = [
    { item: items[0], bounds: { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } } },
    {
      item: { id: "ally", metadata: { [META_KEY]: { attitude: "ally" } } },
      bounds: { min: { x: 2, y: 0 }, max: { x: 3, y: 1 } },
    },
    {
      item: { id: "enemy", metadata: { [META_KEY]: { attitude: "enemy" } } },
      bounds: { min: { x: 3, y: 0 }, max: { x: 4, y: 1 } },
    },
    { item: { id: "far" }, bounds: { min: { x: 30, y: 0 }, max: { x: 31, y: 1 } } },
  ];
  const targetIds = classFeatureAuraTargetIds({ aura, area, candidates, metaKey: META_KEY });
  assert.deepEqual(targetIds, ["cleric", "ally", "enemy"]);

  const plan = classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: targetIds,
    items,
    metaKey: META_KEY,
  });
  assert.equal(plan.operations[0].type, "condition:add");
  assert.deepEqual(plan.operations[0].targetIds, ["cleric", "ally", "enemy"]);
  assert.equal(plan.operations[0].options.type, CLASS_FEATURE_AREA_EFFECT_TYPE);
  assert.equal(plan.operations[0].options.effectKind, "buff");
  assert.equal(plan.operations[0].options.parentEffectId, "twilight-1");
  assert.equal(plan.operations[0].options.theme.emoji, "🌙");
  assert.equal(plan.operations[0].options.theme.background, "#312e81");

  const itemsWithAreaMember = [{
    id: "ally",
    metadata: {
      [META_KEY]: {
        conditions: {
          instances: [{
            id: "twilight-area-ally",
            condition: "Santuario del Crepuscolo",
            active: true,
            targetId: "ally",
            sourceId: "cleric",
            parentEffectId: "twilight-1",
            effectId: `${twilightId}:area`,
            type: CLASS_FEATURE_AREA_EFFECT_TYPE,
            effectKind: "buff",
          }],
        },
      },
    },
  }];
  const leavingPlan = classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: ["cleric"],
    items: itemsWithAreaMember,
    metaKey: META_KEY,
  });
  assert.equal(leavingPlan.operations[0].removals[0].skipClassFeatureReconcile, true);
});

test("Spirito Totemico: Lupo produce aura e indicazione sul nemico vicino, mai sull’alleato", () => {
  const items = [
    {
      id: "barbarian",
      name: "Barbaro",
      metadata: {
        [META_KEY]: {
          attitude: "pc",
          classFeatureState: {
            instances: [
              {
                instanceId: "rage-parent",
                featureId: "barbaro-ira",
                sourceId: "barbarian",
                targetIds: ["barbarian"],
                startedRound: 1,
                expiresRound: 10,
              },
              {
                instanceId: "wolf-1",
                featureId: wolfId,
                sourceId: "barbarian",
                targetIds: ["barbarian"],
                parentFeatureId: "barbaro-ira",
                parentInstanceId: "rage-parent",
                startedRound: 1,
                expiresRound: 10,
              },
            ],
          },
        },
      },
    },
    {
      id: "ally",
      metadata: {
        [META_KEY]: {
          attitude: "ally",
        },
      },
    },
  ];
  const auras = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: new Map(CLASS_FEATURE_CATALOG.features.map((entry) => [entry.id, entry])),
    currentRound: 1,
  });
  assert.equal(auras.length, 1);
  const [aura] = auras;
  assert.equal(aura.featureId, wolfId);
  assert.equal(aura.radiusMeters, 1.5);
  assert.equal(aura.targetEffect.label, "Lupo · esposto agli alleati in mischia");
  assert.equal(aura.targetEffect.kind, "debuff");
  assert.equal(aura.targetEffects.length, 1);

  const area = buildCircleArea({ x: 0, y: 0 }, { x: 6, y: 0 }, 1, { x: 0, y: 0 });
  const targetIds = classFeatureAuraTargetIds({
    aura,
    area,
    candidates: [
      { item: items[0], bounds: { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } } },
      { item: items[1], bounds: { min: { x: 2, y: 0 }, max: { x: 3, y: 1 } } },
      {
        item: { id: "enemy", metadata: { [META_KEY]: { attitude: "enemy" } } },
        bounds: { min: { x: 3, y: 0 }, max: { x: 4, y: 1 } },
      },
    ],
    metaKey: META_KEY,
  });
  assert.deepEqual(targetIds, ["enemy"]);
  const plan = classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: targetIds,
    items,
    metaKey: META_KEY,
  });
  assert.equal(plan.operations[0].type, "condition:add");
  assert.deepEqual(plan.operations[0].targetIds, ["enemy"]);
  assert.equal(plan.operations[0].options.type, CLASS_FEATURE_AREA_EFFECT_TYPE);
  assert.equal(plan.operations[0].options.effectKind, "debuff");
  assert.equal(plan.operations[0].options.parentEffectId, "wolf-1");
  assert.equal(plan.operations[0].options.effectId, wolfId+":area");
  assert.equal(plan.operations[0].options.sourceId, "barbarian");
});

test("le aure del Paladino usano 3/9 metri e mostrano lo stesso effetto a Paladino e alleati", () => {
  const feature = CLASS_FEATURE_CATALOG.features.find((entry) =>
    entry.id === "paladino-aura-di-protezione"
  );
  const courage = CLASS_FEATURE_CATALOG.features.find((entry) =>
    entry.id === "paladino-aura-di-coraggio"
  );
  assert.ok(feature);
  assert.ok(courage);
  const levelSix = [{ classId: "paladino", level: 6 }];
  const levelTen = [{ classId: "paladino", level: 10 }];
  const levelEighteen = [{ classId: "paladino", level: 18 }];
  assert.equal(classFeatureEffectProjection(feature, "", []).radiusMeters, 3);
  assert.equal(classFeatureEffectProjection(feature, "", levelSix).radiusMeters, 3);
  assert.equal(classFeatureEffectProjection(feature, "", levelEighteen).radiusMeters, 9);
  assert.equal(classFeatureEffectProjection(courage, "", levelTen).radiusMeters, 3);
  assert.equal(classFeatureEffectProjection(courage, "", levelEighteen).radiusMeters, 9);
  assert.equal(feature.suppressSourceCardPill, true);
  assert.equal(courage.suppressSourceCardPill, true);
  assert.equal(feature.quickActionEligible, false);
  assert.equal(courage.quickActionEligible, false);
  assert.deepEqual(feature.duration.endConditions, ["privo_di_sensi"]);
  assert.deepEqual(courage.duration.endConditions, ["privo_di_sensi"]);
  assert.deepEqual(feature.effectPlan.targetEffect.targeting, {
    filter: "friendly",
    includeCaster: true,
  });
  assert.deepEqual(courage.effectPlan.targetEffect.targeting, {
    filter: "friendly",
    includeCaster: true,
  });
  for (const [auraFeature, instanceId, build] of [
    [feature, "protection-1", levelSix],
    [courage, "courage-1", levelTen],
  ]) {
    assert.deepEqual(classFeatureConditionInstancesForActivation(
      auraFeature,
      {
        instanceId,
        sourceId: "paladin",
        targetIds: ["paladin"],
        startedRound: 1,
      },
      "Paladino",
      build,
    ), []);
  }

  const items = [{
    id: "paladin",
    name: "Paladino",
    metadata: {
      [META_KEY]: {
        attitude: "pc",
        classFeatureState: {
          instances: [{
            instanceId: "protection-1",
            featureId: feature.id,
            sourceId: "paladin",
            targetIds: ["paladin"],
            startedRound: 1,
          }],
        },
      },
    },
  }];
  const [aura] = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: new Map([[feature.id, feature]]),
    currentRound: 1,
    characterBuildBySourceId: new Map([["paladin", levelSix]]),
  });
  assert.equal(aura.radiusMeters, 3);
  assert.equal(aura.targetEffect.label, "Bonus ai tiri salvezza");
  assert.equal(aura.targetEffect.kind, "buff");
  assert.equal(aura.targetEffects.length, 1);
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 6, y: 0 }, 1, { x: 0, y: 0 });
  const targetIds = classFeatureAuraTargetIds({
    aura,
    area,
    candidates: [
      { item: items[0], bounds: { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } } },
      {
        item: { id: "ally", metadata: { [META_KEY]: { attitude: "ally" } } },
        bounds: { min: { x: 2, y: 0 }, max: { x: 3, y: 1 } },
      },
      {
        item: { id: "enemy", metadata: { [META_KEY]: { attitude: "enemy" } } },
        bounds: { min: { x: 3, y: 0 }, max: { x: 4, y: 1 } },
      },
    ],
    metaKey: META_KEY,
  });
  assert.deepEqual(targetIds, ["paladin", "ally"]);
  const candidates = ["pc", "ally", "enemy", "neutral"].map((attitude) => ({
    item: { id: attitude, metadata: { [META_KEY]: { attitude } } },
    bounds: { min: { x: 2, y: 0 }, max: { x: 3, y: 1 } },
  }));
  for (const [attitude, expected] of [["pc", ["pc", "ally"]], ["enemy", ["enemy"]]]) {
    const caster = { id: "paladin", metadata: { [META_KEY]: { attitude } } };
    assert.deepEqual(classFeatureAuraTargetIds({ aura, caster, area, candidates, metaKey: META_KEY }),
      expected, "il paladino fuori iniziativa mantiene la propria fazione");
  }
  const membership = classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: targetIds,
    items,
    metaKey: META_KEY,
  });
  assert.deepEqual(membership.operations[0].targetIds, ["paladin", "ally"]);
  assert.equal(membership.operations[0].conditionName, "Bonus ai tiri salvezza");
  assert.equal(classFeatureAuraEndsOnSourceCondition(
    { feature },
    [{ id: "unconscious", condition: "Privo di Sensi", active: true }],
  ), true);
  assert.equal(classFeatureAuraEndsOnSourceCondition(
    { feature },
    [{ id: "unconscious", condition: "Privo di Sensi", active: false }],
  ), false);
});

test("Angelo Vendicatore usa un'aura ostile solo per i trigger e collega il volo", () => {
  const feature = CLASS_FEATURE_CATALOG.features.find((entry) =>
    entry.id === "paladino-giuramento-di-vendetta-angelo-vendicatore"
  );
  const items = [
    {
      id: "paladin",
      name: "Paladino",
      metadata: {
        [META_KEY]: {
          attitude: "pc",
          classFeatureState: {
            instances: [{
              instanceId: "angel-1",
              featureId: feature.id,
              sourceId: "paladin",
              targetIds: ["paladin"],
              startedRound: 1,
            }],
          },
        },
      },
    },
  ];
  const [aura] = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: new Map([[feature.id, feature]]),
    currentRound: 1,
  });
  const area = buildCircleArea({ x: 0, y: 0 }, { x: 9, y: 0 }, 1, { x: 0, y: 0 });
  const targetIds = classFeatureAuraTargetIds({
    aura,
    area,
    candidates: [
      { item: items[0], bounds: { min: { x: 0, y: 0 }, max: { x: 1, y: 1 } } },
      {
        item: { id: "ally", metadata: { [META_KEY]: { attitude: "ally" } } },
        bounds: { min: { x: 2, y: 0 }, max: { x: 3, y: 1 } },
      },
      {
        item: { id: "enemy", metadata: { [META_KEY]: { attitude: "enemy" } } },
        bounds: { min: { x: 3, y: 0 }, max: { x: 4, y: 1 } },
      },
    ],
    metaKey: META_KEY,
  });
  const [casterPill] = classFeatureConditionInstancesForActivation(
    feature,
    {
      instanceId: "angel-1",
      sourceId: "paladin",
      targetIds: ["paladin"],
      startedRound: 1,
    },
    "Paladino",
  );

  assert.equal(aura.targetEffects.length, 0);
  assert.equal(aura.triggerPolicy.triggers.length, 2);
  assert.deepEqual(targetIds, ["enemy"]);
  assert.deepEqual(classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: targetIds,
    items,
    metaKey: META_KEY,
  }).operations, []);
  assert.equal(casterPill.mechanics.movement.modes.fly.grantMeters, 18);
});

test("la riconciliazione migra una pill area senza tema al tema della Feature", () => {
  const items = twilightItems();
  const [aura] = collectActiveClassFeatureAuras(items, {
    metaKey: META_KEY,
    featureById: new Map(CLASS_FEATURE_CATALOG.features.map((entry) => [entry.id, entry])),
    currentRound: 1,
  });
  const plan = classFeatureAuraMembershipPlan({
    aura,
    desiredTargetIds: ["cleric"],
    items: [{
      id: "cleric",
      metadata: {
        [META_KEY]: {
          conditions: {
            instances: [{
              id: "legacy-twilight-area",
              condition: "Santuario del Crepuscolo",
              active: true,
              targetId: "cleric",
              sourceId: "cleric",
              parentEffectId: "twilight-1",
              effectId: `${twilightId}:area`,
              type: CLASS_FEATURE_AREA_EFFECT_TYPE,
              effectKind: "buff",
            }],
          },
        },
      },
    }],
    metaKey: META_KEY,
  });
  assert.equal(plan.operations[0].type, "condition:remove-instances");
  assert.equal(plan.operations[0].removals[0].skipClassFeatureReconcile, true);
  assert.equal(plan.operations[1].type, "condition:add");
  assert.equal(plan.operations[1].options.theme.background, "#312e81");
  assert.equal(plan.operations[1].options.theme.accent, "#a78bfa");
});

// The Paladin's auras are passive: always on while the Paladin is conscious. Ended at 0 HP, they wrote a History entry
// that an Undo restored while the Paladin was still unconscious, and the controller ended them again: Undo never got
// past them, and healing the Paladin did not bring them back. They are suspended instead (classFeatureAuraController).
test("le aure passive del Paladino si sospendono da Privo di sensi; quelle a tempo finiscono ancora", async () => {
  const { classFeatureAuraIsPassive } = await import("../src/classFeatureAuraCore.js");
  const byId = (id) => CLASS_FEATURE_CATALOG.features.find((entry) => entry.id === id);
  const unconscious = [{ id: "ko", condition: "Privo di sensi", active: true }];
  for (const id of ["paladino-aura-di-protezione", "paladino-aura-di-coraggio", "paladino-giuramento-delle-sentinelle-aura-della-sentinella",
    "paladino-giuramento-di-gloria-aura-di-alacrita", "paladino-giuramento-degli-antichi-aura-di-interdizione"]) {
    const aura = { feature: byId(id) };
    assert.ok(aura.feature, id);
    assert.equal(classFeatureAuraEndsOnSourceCondition(aura, unconscious), true, id);
    assert.equal(classFeatureAuraIsPassive(aura), true, `${id}: suspended, not ended`);
  }
  const totem = { feature: byId("druido-circolo-del-pastore-totem-spirituale") };
  assert.equal(classFeatureAuraIsPassive(totem), false, "a bonus action aura for 1 minute still ends");
  assert.equal(classFeatureAuraIsPassive({ feature: byId("warlock-suppliche-occulte-mantello-di-mosche") }), false,
    "no duration but started with a bonus action: it ends");
  assert.equal(classFeatureAuraIsPassive(null), false);

  const controller = (await import("node:fs")).readFileSync(new URL("../src/classFeatureAuraController.js", import.meta.url), "utf8")
    .replace(/\r\n/g, "\n");
  assert.match(controller, /const suspendedInstanceIds = new Set\(stoppedByCondition\n\s+\.filter\(classFeatureAuraIsPassive\)/);
  assert.match(controller, /const endedAuras = stoppedByCondition\.filter\(\(aura\) => !suspendedInstanceIds\.has\(aura\.instanceId\)\);/);
  assert.match(controller, /if \(suspendedInstanceIds\.has\(aura\.instanceId\) \|\| !caster \|\| !center \|\| !aura\.radiusMeters\) \{\n\s+cleanupAuraMembership\(\);/);
});
