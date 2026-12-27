import test, { mock } from "node:test";
import assert from "node:assert/strict";

const META_KEY = "com.thebigpicture.initiative/meta";
const SPELLS_KEY = "com.thebigpicture.initiative/spells";
const CONCENTRATION_KEY = "com.thebigpicture.initiative/concentration";
const STATE_KEY = "com.thebigpicture.initiative/state";

const items = new Map();
const mutationCalls = [];

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

const sdk = {
  onReady() {},
  room: { id: "prepared-runtime-room", getMetadata: async () => ({}) },
  player: { getRole: async () => "GM" },
  scene: {
    getMetadata: async () => ({
      [STATE_KEY]: { round: 1, current: 0, order: ["caster", "target"] },
    }),
    items: {
      getItems: async (ids) => {
        const selected = Array.isArray(ids)
          ? ids.map((id) => items.get(id)).filter(Boolean)
          : [...items.values()];
        return selected.map(clone);
      },
      updateItems: async () => {},
      deleteItems: async () => {},
      addItems: async () => {},
    },
    grid: { getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }) },
  },
  broadcast: {
    onMessage: () => () => {},
    sendMessage: async () => {},
  },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdk,
    buildLabel: () => ({ build: () => ({ id: "label" }) }),
    buildImage: () => ({ build: () => ({ id: "image" }) }),
    buildText: () => ({ build: () => ({ id: "text" }) }),
    buildShape: () => ({ build: () => ({ id: "shape" }) }),
    Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
    buildPath: () => ({
      commands: () => ({
        fillRule: () => ({
          fillColor: () => ({
            fillOpacity: () => ({
              strokeColor: () => ({
                strokeOpacity: () => ({
                  strokeWidth: () => ({
                    position: () => ({
                      locked: () => ({
                        disableHit: () => ({
                          layer: () => ({
                            metadata: () => ({
                              name: () => ({ build: () => ({ id: "path" }) }),
                            }),
                          }),
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    }),
  },
});

mock.module("../src/effectsMutations.js", {
  exports: {
    runEffectsMutation: async (operations, options) => {
      mutationCalls.push({ operations, options });
      return {
        status: "applied",
        committed: true,
        changedIds: ["caster", "target"],
        historyEntryId: "history-prepared-1",
        undoAvailable: true,
      };
    },
    requireAppliedEffectsMutation: (result) => result,
    tickRoundEffects: async () => ({ status: "applied", changedIds: [] }),
  },
});

const { getSpellDefinition } = await import("../src/spells-srd.js");
const { getSpellCastPhasePlan } = await import("../src/spellCastPhaseCore.js");
const { executeSpellApplication } = await import(
  "../src/spellApplicationExecutor.js?prepared-runtime",
);

function token(id, name, meta) {
  return {
    id,
    name,
    metadata: { [META_KEY]: { hp: 50, hpMax: 50, ...meta } },
  };
}

function resetScene() {
  mutationCalls.length = 0;
  items.clear();
  items.set("caster", token("caster", "Ranger", {
    [SPELLS_KEY]: [{
      spellId: "phb2014-punizione-tonante",
      instanceId: "thunderous-instance",
      castContext: { phase: "prepare", slotLevel: 1 },
    }],
    [CONCENTRATION_KEY]: {
      "Punizione Tonante": {
        spellId: "phb2014-punizione-tonante",
        instanceId: "thunderous-instance",
        targets: ["caster"],
      },
    },
  }));
  items.set("target", token("target", "Goblin", {}));
}

function request(overrides = {}) {
  const spell = getSpellDefinition("Punizione Tonante");
  const castContext = { phase: "resolve", slotLevel: 1 };
  return {
    spell,
    enteredName: spell.displayName,
    turns: 9,
    casterId: "caster",
    targetIds: ["target"],
    castContext,
    phasePlan: getSpellCastPhasePlan(spell, "resolve", castContext),
    activeConcentration: { instanceId: "thunderous-instance", targets: ["caster"] },
    requestedConcentration: true,
    manualAttackOutcomeRequired: true,
    attackOutcome: "hit",
    saveOutcome: "passed",
    damageValue: 7,
    appliedAt: { round: 1, actorId: "caster", phase: "turn", turnKey: "1:caster" },
    casterName: "Ranger",
    ...overrides,
  };
}

test("MG4b13 · Punizione Tonante e ritorno radioso nella stessa operazione",async()=>{
  const pool="mago-interdizione-arcana-pf";
  const mage=current=>({
    initiativeCard:{characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],abilityModifiers:{int:4},
      damageDefenses:{resistances:["radiant"]}},
    classFeatureState:{resources:{[pool]:{current,maximum:22}}}});
  resetScene();
  Object.assign(items.get("caster").metadata[META_KEY],mage(6));
  items.get("target").metadata[META_KEY].initiativeCard={characterBuild:[{classId:"paladino",level:20,subclassId:"paladino-giuramento-di-redenzione"}]};
  await executeSpellApplication(request({damageValue:20}));
  const [{operations,options}]=mutationCalls;
  assert.equal(options.metadataPatches[0].fields.hp.value,40);
  assert.deepEqual(operations.filter(o=>o.type==="class-feature:adjust-resource").map(o=>[o.sourceId,o.adjustment.current]),[["caster",1]]);
  assert.ok(!operations.some(op=>op.type==="hp:set"));
});

test("MG4b10 · Punizione Tonante, assorbimento e resistenza condividono la mutazione",async()=>{
  resetScene();
  const meta=items.get("target").metadata[META_KEY];
  meta.initiativeCard={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],
    abilityModifiers:{int:4},damageDefenses:{resistances:["thunder"]}};
  meta.classFeatureState={resources:{"mago-interdizione-arcana-pf":{current:4,maximum:22}}};
  await executeSpellApplication(request());
  assert.equal(mutationCalls.length,1);
  const [{operations,options}]=mutationCalls;
  assert.equal(options.metadataPatches[0].fields.hp.value,49);
  assert.deepEqual(operations.filter(o=>o.type==="class-feature:adjust-resource").map(o=>[o.expectedWard,o.adjustment.current]),[[4,0]]);
  assert.equal(options.history.payload.causality.targets[0].requestedDamage,1);
});

test("prepared resolve usa HP/History canonici e dismiss scoped", async () => {
  resetScene();
  const result = await executeSpellApplication(request());

  assert.equal(result.historyEntryId, "history-prepared-1");
  assert.equal(mutationCalls.length, 1);
  const [{ operations, options }] = mutationCalls;
  assert.deepEqual(operations[0], {
    type: "concentration:break",
    casterIds: ["caster"],
    reference: "thunderous-instance",
  });
  assert.equal(options.metadataPatches[0].id, "target");
  assert.equal(options.metadataPatches[0].fields.hp.value, 43);
  assert.equal(options.history.payload.causality.action.attackOutcome, "hit");
  assert.equal(options.history.payload.causality.action.damageRoll, 7);
  assert.equal(options.history.payload.causality.targets[0].requestedDamage, 7);
});

test("miss prepared non consuma e stale resolve non duplica mutation", async () => {
  resetScene();
  const missed = await executeSpellApplication(request({
    attackOutcome: "miss",
    saveOutcome: undefined,
    damageValue: undefined,
  }));
  assert.equal(missed.status, "miss");
  assert.equal(missed.pending, true);
  assert.equal(mutationCalls.length, 0);

  items.get("caster").metadata[META_KEY][SPELLS_KEY] = [];
  const stale = await executeSpellApplication(request());
  assert.equal(stale.status, "stale");
  assert.equal(stale.stale, true);
  assert.equal(mutationCalls.length, 0);
});

// F1 of the purple popups' audit: a smite's damage meets the target's defense, and the GM may ignore it.
const withDefenses = (damageDefenses) => {
  items.get("target").metadata[META_KEY].initiativeCard = { damageDefenses };
};

test("F1: a resistance halves the smite, an immunity cancels it, a vulnerability doubles it", async () => {
  for (const [defenses, hp, applied] of [
    [{ resistances: ["thunder"] }, 46, 4],
    [{ immunities: ["thunder"] }, 50, 0],
    [{ vulnerabilities: ["thunder"] }, 32, 18],
    [{ resistances: ["fire"] }, 41, 9],
  ]) {
    resetScene();
    withDefenses(defenses);
    await executeSpellApplication(request({ damageValue: 9 }));
    const [{ options }] = mutationCalls;
    const target = options.history.payload.causality.targets[0];
    assert.equal(options.history.payload.causality.action.damageRoll, 9, "the number written stays the roll");
    assert.equal(target.requestedDamage, applied, JSON.stringify(defenses));
    if (applied === 0) assert.equal(options.metadataPatches.length, 0, "immune: no hit point to write");
    else assert.equal(options.metadataPatches.find((patch) => patch.id === "target").fields.hp.value, hp, JSON.stringify(defenses));
  }
});

test("F1: the combat log says which defense counted, and the hit point intent carries what was taken", async () => {
  resetScene();
  withDefenses({ resistances: ["thunder"] });
  await executeSpellApplication(request({ damageValue: 9 }));
  const [{ options }] = mutationCalls;
  assert.deepEqual(options.history.payload.causality.targets[0].defenses, [{ type: "thunder", defense: "resistance" }]);
  assert.equal(options.metadataPatches[0].hpIntent.amount, 4);
});

test("F1: a defense ignored with a click on its chip does not count, and the log says so", async () => {
  resetScene();
  withDefenses({ resistances: ["thunder"] });
  await executeSpellApplication(request({ damageValue: 9, ignoredDefenses: { target: ["thunder"] } }));
  const [{ options }] = mutationCalls;
  assert.equal(options.metadataPatches[0].fields.hp.value, 41);
  assert.deepEqual(options.history.payload.causality.targets[0].defenses, [{ type: "thunder", defense: "resistance", ignored: true }]);
});

test("F1: no defense, no change: the smite deals what is written", async () => {
  resetScene();
  await executeSpellApplication(request({ damageValue: 9 }));
  const [{ options }] = mutationCalls;
  assert.equal(options.metadataPatches[0].fields.hp.value, 41);
  assert.equal("defenses" in options.history.payload.causality.targets[0], false);
});

// Banishing Smite: the 50 hit points are read after the damage, so after the defense.
function banishingScene(hp) {
  resetScene();
  items.set("caster", token("caster", "Paladino", {
    [SPELLS_KEY]: [{ spellId: "phb2014-punizione-esiliante", instanceId: "banishing-instance", castContext: { phase: "prepare", slotLevel: 5 } }],
    [CONCENTRATION_KEY]: {
      "Punizione Esiliante": { spellId: "phb2014-punizione-esiliante", instanceId: "banishing-instance", targets: ["caster"] },
    },
  }));
  items.set("target", token("target", "Diavolo", { hp, hpMax: 80, initiativeCard: { damageDefenses: { resistances: ["force"] } } }));
}
function banishingRequest(overrides = {}) {
  const spell = getSpellDefinition("phb2014-punizione-esiliante");
  const castContext = { phase: "resolve", slotLevel: 5 };
  return request({
    spell,
    enteredName: spell.displayName,
    castContext,
    phasePlan: getSpellCastPhasePlan(spell, "resolve", castContext),
    activeConcentration: { instanceId: "banishing-instance", targets: ["caster"] },
    saveOutcome: undefined,
    ...overrides,
  });
}
const banished = () => mutationCalls[0].operations.some((operation) => operation?.type === "condition:add"
  && (operation.targetIds || []).includes("target"));

test("F1: Banishing Smite reads the 50 hit points after the defense", async () => {
  banishingScene(60);
  await executeSpellApplication(banishingRequest({ damageValue: 20 }));
  assert.equal(mutationCalls[0].options.metadataPatches[0].fields.hp.value, 50, "20 force, halved: 60 → 50");
  assert.equal(banished(), true, "at 50 the target goes");
  banishingScene(60);
  await executeSpellApplication(banishingRequest({ damageValue: 18 }));
  assert.equal(mutationCalls[0].options.metadataPatches[0].fields.hp.value, 51, "18 force, halved: 60 → 51");
  assert.equal(banished(), false, "the resistance keeps it above 50: before F1 the 18 whole sent it away");
});
