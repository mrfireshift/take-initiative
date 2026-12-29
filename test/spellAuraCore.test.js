import test from "node:test";
import assert from "node:assert/strict";

import {
  collectActiveMobileAuras,
  mobileAuraLegacyCasterEffectRemovals,
  mobileAuraMembershipPlan,
  mobileAuraTargetIds,
  staleMobileAuraEffectRemovals,
} from "../src/spellAuraCore.js";

const META = "meta";
const SPELLS = "spells";
const bounds = (x, y, size = 100) => ({
  min: { x, y },
  max: { x: x + size, y: y + size },
});
const token = (id, {
  spells = [],
  conditions = [],
  attitude = "neutral",
} = {}) => ({
  id,
  metadata: {
    [META]: {
      [SPELLS]: spells,
      attitude,
      ...(conditions.length ? { conditions: { version: 2, instances: conditions } } : {}),
    },
  },
});

test("rileva soltanto le aure mobili abilitate nel contesto di lancio", () => {
  const items = [
    token("caster", {
      spells: [{
        spellId: "xanathar-investitura-del-ghiaccio",
        instanceId: "spell-1",
        casterId: "caster",
        castContext: { mobileAura: true },
      }, {
        spellId: "xanathar-investitura-del-ghiaccio",
        instanceId: "spell-2",
        casterId: "caster",
        castContext: { mobileAura: false },
      }],
    }),
  ];
  const auras = collectActiveMobileAuras(items, { metaKey: META, spellsKey: SPELLS });
  assert.equal(auras.length, 1);
  assert.equal(auras[0].instanceId, "spell-1");
  assert.equal(auras[0].rule.kind, "aura");
});

test("le aure benefiche di un nemico riconoscono la sua fazione, anche fuori iniziativa", () => {
  const area = { cells: [{ x: 0, y: 0, width: 800, height: 200 }] };
  for (const [spellId, expected] of [
    ["phb2014-aura-di-purezza", ["friend", "neutral"]],
    ["phb2014-aura-di-vita", ["caster", "friend", "neutral"]],
    ["legacy-crusaders-mantle", ["caster", "friend", "neutral"]],
    ["phb2014-cerchio-di-potere", ["friend"]],
    ["pass-without-trace", ["caster", "friend"]],
  ]) {
    const caster = token("caster", {
      attitude: "enemy",
      spells: [{ spellId, instanceId: "active", casterId: "caster", castContext: { mobileAura: true } }],
    });
    const [aura] = collectActiveMobileAuras([caster], { metaKey: META, spellsKey: SPELLS });
    const items = [caster, token("pc", { attitude: "pc" }), token("ally", { attitude: "ally" }),
      token("friend", { attitude: "enemy" }), token("neutral")];
    const candidates = items.map((item, i) => ({ item, bounds: bounds(i * 100, 0) }));
    const desiredTargetIds = mobileAuraTargetIds({ aura, area, candidates, metaKey: META });
    assert.deepEqual(desiredTargetIds, expected, spellId);
    assert.deepEqual(mobileAuraTargetIds({ aura, caster, area, candidates: candidates.slice(1), metaKey: META }),
      expected.filter(id => id !== "caster"), spellId);
    const plan = mobileAuraMembershipPlan({ aura, desiredTargetIds, items, metaKey: META });
    assert.deepEqual(plan.operations.find(op => op.type === "condition:add")?.targetIds, expected, spellId);
  }
});

test("Purezza rimuove dal PG solo il beneficio dell'istanza ostile e lo assegna al compagno del nemico", () => {
  const caster = token("caster", { attitude: "enemy", spells: [{
    spellId: "phb2014-aura-di-purezza", instanceId: "bad", casterId: "caster", castContext: { mobileAura: true },
  }] });
  const [aura] = collectActiveMobileAuras([caster], { metaKey: META, spellsKey: SPELLS });
  const items = [caster, token("hero", { attitude: "pc", conditions: ["good", "bad"].map(id =>
    ({ id, parentEffectId: id, effectId: "aura-of-purity-zone" })) }), token("foe", { attitude: "enemy" })];
  const plan = mobileAuraMembershipPlan({ aura, desiredTargetIds: ["foe"], items, metaKey: META });
  assert.deepEqual(plan.operations.find(op => op.type === "condition:remove-instances").removals,
    [{ itemId: "hero", instanceId: "bad" }]);
  assert.deepEqual(plan.operations.find(op => op.type === "condition:add").targetIds, ["foe"]);
});

test("Sudario Spirituale usa un'unica aura di 3 m per slow e pill danni scalata", () => {
  const caster = token("caster", {
    attitude: "pc",
    spells: [{
      spellId: "tasha-sudario-spirituale",
      instanceId: "spirit-instance",
      casterId: "caster",
      castContext: { mobileAura: true, slotLevel: 5, choice: "radiosi" },
    }],
  });
  const enemy = token("enemy", { attitude: "enemy" });
  const ally = token("ally", { attitude: "ally" });
  const [aura] = collectActiveMobileAuras([caster], {
    metaKey: META,
    spellsKey: SPELLS,
  });
  assert.ok(aura);
  assert.equal(aura.rule.geometry.size.value, 3);
  assert.equal(aura.rule.targeting.includeCaster, false);
  assert.equal(aura.rule.triggerPolicy.triggers[0].resolution, "manual-condition");
  assert.deepEqual(aura.castContext, {
    mobileAura: true,
    slotLevel: 5,
    choice: "radiosi",
  });

  const membership = mobileAuraMembershipPlan({
    aura,
    desiredTargetIds: ["enemy", "ally"],
    items: [caster, enemy, ally],
    metaKey: META,
    sourceName: "Caster",
  });
  assert.deepEqual(membership.entering, ["enemy"]);
  assert.equal(membership.operations.length, 1);
  assert.equal(membership.operations[0].type, "condition:add");
  assert.deepEqual(membership.operations[0].targetIds, ["enemy"]);
  assert.equal(membership.operations[0].conditionName, "Subisce 2d8 danni extra");
  assert.equal(membership.operations[0].options.parentEffectId, "spirit-instance");
  assert.equal(membership.operations[0].options.effectId, "spirit-shroud-aura-damage");
  assert.equal(membership.operations[0].options.mechanics.damageBonus.dice, "2d8");
  assert.equal(membership.operations[0].options.mechanics.damageBonus.type, "radiosi");
  assert.deepEqual(membership.operations[0].options.summaryParts, [
    { id: "spirit-shroud-aura-damage", label: "Subisce 2d8 danni extra" },
  ]);
});

test("calcola i bersagli nell'area escludendo il caster", () => {
  const caster = token("caster");
  const inside = token("inside");
  const outside = token("outside");
  const [aura] = collectActiveMobileAuras([
    {
      ...caster,
      metadata: {
        [META]: {
          [SPELLS]: [{
            spellId: "xanathar-investitura-del-ghiaccio",
            instanceId: "spell-1",
            casterId: "caster",
            castContext: { mobileAura: true },
          }],
        },
      },
    },
  ], { metaKey: META, spellsKey: SPELLS });
  const area = { cells: [{ x: 0, y: 0, width: 300, height: 300 }] };
  assert.deepEqual(mobileAuraTargetIds({
    aura,
    area,
    metaKey: META,
    candidates: [
      { item: caster, bounds: bounds(100, 100) },
      { item: inside, bounds: bounds(250, 100) },
      { item: outside, bounds: bounds(400, 100) },
    ],
  }), ["inside"]);
});

test("entrata e uscita producono mutazioni limitate alla singola istanza", () => {
  const [aura] = collectActiveMobileAuras([
    token("caster", {
      spells: [{
        spellId: "xanathar-investitura-del-ghiaccio",
        instanceId: "spell-1",
        casterId: "caster",
        castContext: { mobileAura: true },
      }],
    }),
  ], { metaKey: META, spellsKey: SPELLS });
  const items = [
    token("old-target", {
      conditions: [{
        id: "condition-old",
        condition: "Terreno difficile / aura ghiacciata",
        parentEffectId: "spell-1",
        effectId: "ice-investiture-difficult-terrain",
      }],
    }),
    token("other-aura", {
      conditions: [{
        id: "condition-other",
        condition: "Terreno difficile / aura ghiacciata",
        parentEffectId: "spell-2",
        effectId: "ice-investiture-difficult-terrain",
      }],
    }),
  ];
  const plan = mobileAuraMembershipPlan({
    aura,
    desiredTargetIds: ["new-target"],
    items,
    metaKey: META,
    sourceName: "Omar",
  });
  assert.deepEqual(plan.entering, ["new-target"]);
  assert.deepEqual(plan.leaving, ["old-target"]);
  assert.deepEqual(plan.operations[0].removals, [{
    itemId: "old-target",
    instanceId: "condition-old",
  }]);
  assert.equal(plan.operations[1].options.parentEffectId, "spell-1");
  assert.equal(plan.operations[1].options.mechanics.movement.costMultiplier, 2);
});

test("ripulisce la vecchia pill personale di Aura di Vita solo sul caster dell’istanza attiva", () => {
  const spells = [{
    spellId: "phb2014-aura-di-vita",
    instanceId: "life-instance",
    casterId: "caster",
    castContext: { mobileAura: true },
  }];
  const [aura] = collectActiveMobileAuras([
    token("caster", { spells }),
  ], { metaKey: META, spellsKey: SPELLS });
  const caster = token("caster", {
    spells,
    conditions: [
      {
        id: "legacy-personal",
        parentEffectId: "life-instance",
        effectId: "aura-of-life",
      },
      {
        id: "shared-zone",
        parentEffectId: "life-instance",
        effectId: "aura-of-life-zone",
      },
      {
        id: "inactive-personal",
        active: false,
        parentEffectId: "life-instance",
        effectId: "aura-of-life",
      },
    ],
  });

  assert.deepEqual(mobileAuraLegacyCasterEffectRemovals({
    aura,
    items: [caster],
    metaKey: META,
  }), [{
    itemId: "caster",
    instanceId: "legacy-personal",
  }]);
});

test("ripulisce soltanto gli effetti appartenenti ad aure non più attive", () => {
  const items = [
    token("active", { conditions: [{
      id: "active-condition",
      parentEffectId: "spell-active",
      effectId: "ice-investiture-difficult-terrain",
    }] }),
    token("stale", { conditions: [{
      id: "stale-condition",
      parentEffectId: "spell-ended",
      effectId: "ice-investiture-difficult-terrain",
    }] }),
  ];
  assert.deepEqual(staleMobileAuraEffectRemovals(items, {
    activeInstanceIds: ["spell-active"],
    auraEffectIds: ["ice-investiture-difficult-terrain"],
    metaKey: META,
  }), [{ itemId: "stale", instanceId: "stale-condition" }]);
});
