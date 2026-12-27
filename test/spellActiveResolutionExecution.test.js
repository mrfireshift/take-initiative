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

const boundsById = new Map();
const sdk = {
  onReady() {},
  room: { id: "active-resolution-runtime-room", getMetadata: async () => ({}) },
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
      getItemBounds: async (ids) => {
        const id = Array.isArray(ids) ? ids[0] : ids;
        return clone(boundsById.get(id)) || null;
      },
      updateItems: async () => {},
      deleteItems: async () => {},
      addItems: async () => {},
    },
    grid: {
      getDpi: async () => 100,
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
      snapPosition: async (position) => position,
    },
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
        historyEntryId: "history-vitality-1",
        undoAvailable: true,
      };
    },
    requireAppliedEffectsMutation: (result) => result,
    tickRoundEffects: async () => ({ status: "applied", changedIds: [] }),
  },
});

const { getSpellDefinition } = await import("../src/spells-srd.js");
const {
  buildSpellActiveResolutionPayload,
} = await import("../src/spellActiveResolutionCore.js");
const {
  executeSpellActiveResolution,
} = await import("../src/spellApplicationExecutor.js?active-resolution-runtime");
const {
  telekinesisCastContext,
} = await import("../src/telekinesisRules.js");

function mentalPrisonPayload() {
  mutationCalls.length = 0;
  items.clear();
  boundsById.clear();
  const spell = getSpellDefinition("xanathar-prigione-mentale");
  const parent = {
    spellId: spell.id, instanceId: "prison-1", casterId: "caster",
    name: "Prigione Mentale", conc: true, turns: 10,
    appliedAt: { turnKey: "1:0:caster" }, castContext: { slotLevel: 6 },
  };
  items.set("caster", token("caster", "Caster", {
    [CONCENTRATION_KEY]: { prison: { ...parent, targets: ["target"] } },
  }));
  items.set("target", token("target", "Target", {
    hp: 80, hpMax: 100, [SPELLS_KEY]: [parent],
    conditions: [
      { id: "prison-restraint", condition: "Trattenuto", parentEffectId: "prison-1", sourceId: "caster", active: true },
      { id: "prison-link", condition: "Isolamento illusorio", effectId: "mental-prison-link", parentEffectId: "prison-1", sourceId: "caster", active: true },
    ],
  }));
  items.set("other", token("other", "Other", {}));
  return buildSpellActiveResolutionPayload({
    spell,
    action: spell.activeActions.find(action => action.id === "mental-prison-break"),
    group: {
      ...parent, casterName: "Caster",
      effectInstances: [{ itemId: "target", effectId: "mental-prison-link", instanceId: "prison-link", active: true }],
    },
    sceneEpoch: 7, turnKey: "1:0:caster",
  });
}

test("MG4b10 · Prigione Mentale, prima la protezione e poi la resistenza",async()=>{
  const payload=mentalPrisonPayload();
  const meta=items.get("target").metadata[META_KEY];
  meta.initiativeCard={characterBuild:[{classId:"mago",subclassId:"mago-scuola-di-abiurazione",level:9}],
    abilityModifiers:{int:4},damageDefenses:{resistances:["psychic"]}};
  meta.classFeatureState={resources:{"mago-interdizione-arcana-pf":{current:8,maximum:22}}};
  await executeSpellActiveResolution({payload,targetIds:["target"],outcomes:{target:"failed"},damageRoll:53,
    sceneEpoch:7,isCurrent:()=>true});
  const [{operations,options}]=mutationCalls;
  assert.equal(options.metadataPatches.find(p=>p.id==="target").fields.hp.value,58);
  assert.deepEqual(operations.filter(o=>o.type==="class-feature:adjust-resource").map(o=>[o.expectedWard,o.adjustment.current]),[[8,0]]);
  assert.ok(operations.some(o=>o.type==="concentration:break" && o.reference==="prison-1"));
});

test("Prigione Mentale: attraversamento applica danno e termina l'istanza nella stessa mutazione Undoabile", async () => {
  const activePayload = mentalPrisonPayload();
  const result = await executeSpellActiveResolution({
    payload: activePayload, targetIds: ["target"], outcomes: { target: "failed" }, damageRoll: 53,
    sceneEpoch: 7, isCurrent: () => true,
  });
  assert.equal(result.undoAvailable, true);
  assert.equal(mutationCalls.length, 1);
  const [{ operations, options }] = mutationCalls;
  assert.ok(operations.some(op => op.type === "concentration:break"
    && op.reference === "prison-1" && op.casterIds[0] === "caster"));
  const hpPatch = options.metadataPatches.find(patch => patch.id === "target");
  assert.equal(hpPatch.fields.hp.value, 27);
  assert.equal(hpPatch.fields.hpMax.value, 100);
  assert.equal(options.history.payload.damageRoll, 53);
  const { buildEffectsMutationPlan } = await import("../src/effectsMutationCore.js");
  const states = [...items.values()].map(item => {
    const meta = item.metadata[META_KEY];
    return { id: item.id, spells: meta[SPELLS_KEY] || [], conditions: meta.conditions || [], concentrations: meta[CONCENTRATION_KEY] || {} };
  });
  const end = buildEffectsMutationPlan(states, operations);
  assert.deepEqual(end.states.find(state => state.id === "target").conditions, []);
  assert.deepEqual(end.states.find(state => state.id === "target").spells, []);
  assert.deepEqual(end.states.find(state => state.id === "caster").concentrations, {});
});

test("Prigione Mentale: rifiuta bersagli estranei o collegati a un'altra istanza", async () => {
  for (const targetId of ["other", "target"]) {
    const activePayload = mentalPrisonPayload();
    if (targetId === "target") items.get("target").metadata[META_KEY].conditions[1].parentEffectId = "another-prison";
    await assert.rejects(executeSpellActiveResolution({
      payload: activePayload, targetIds: [targetId], outcomes: { [targetId]: "failed" }, damageRoll: 53,
      sceneEpoch: 7, isCurrent: () => true,
    }), /target-required-effect-missing/);
    assert.equal(mutationCalls.length, 0);
  }
});

test("Prigione Mentale: un popup rimasto aperto dopo la fine della spell non infligge altri danni", async () => {
  const activePayload = mentalPrisonPayload();
  items.get("caster").metadata[META_KEY][CONCENTRATION_KEY] = {};
  items.get("target").metadata[META_KEY][SPELLS_KEY] = [];
  await assert.rejects(executeSpellActiveResolution({
    payload: activePayload, targetIds: ["target"], outcomes: { target: "failed" }, damageRoll: 53,
    sceneEpoch: 7, isCurrent: () => true,
  }), /spell-instance-missing/);
  assert.equal(mutationCalls.length, 0);
});

function token(id, name, meta) {
  return {
    id,
    name,
    metadata: { [META_KEY]: { hp: 50, hpMax: 50, ...meta } },
  };
}

function resetScene({ targetX = 100 } = {}) {
  mutationCalls.length = 0;
  items.clear();
  boundsById.clear();
  items.set("caster", token("caster", "Caster", {
    hp: 45,
    hpMax: 50,
    [SPELLS_KEY]: [{
      spellId: "phb2014-aura-di-vitalita",
      instanceId: "vitality-instance",
      casterId: "caster",
      name: "Aura di Vitalità",
      conc: true,
    }],
    [CONCENTRATION_KEY]: {
      "vitality-instance": {
        spellId: "phb2014-aura-di-vitalita",
        instanceId: "vitality-instance",
      },
    },
  }));
  items.set("target", token("target", "Target", { hp: 6, hpMax: 20, attitude: "ally" }));
  boundsById.set("caster", {
    min: { x: 0, y: 0 },
    max: { x: 100, y: 100 },
    center: { x: 50, y: 50 },
  });
  boundsById.set("target", {
    min: { x: targetX, y: 0 },
    max: { x: targetX + 100, y: 100 },
    center: { x: targetX + 50, y: 50 },
  });
}

function payload() {
  const spell = getSpellDefinition("Aura di Vitalità");
  return buildSpellActiveResolutionPayload({
    spell,
    action: spell.activeActions[0],
    group: {
      instanceId: "vitality-instance",
      casterId: "caster",
      casterName: "Caster",
      castContext: { mobileAura: true, slotLevel: 4 },
    },
    sceneEpoch: 7,
  });
}

function resetTelekinesisScene({ remaining = 87, outcome = "failed" } = {}) {
  mutationCalls.length = 0;
  items.clear();
  boundsById.clear();
  const appliedAt = { round: 1, actorId: "caster", turnKey: "1:0:caster" };
  const castContext = telekinesisCastContext({
    castContext: { slotLevel: 5, applyAutomatedConditions: true },
    casterId: "caster",
    targetId: "target",
    outcome,
  });
  items.set("caster", token("caster", "Caster", {
    [SPELLS_KEY]: [],
    [CONCENTRATION_KEY]: {
      telecinesi: {
        name: "Telecinesi",
        instanceId: "telekinesis-1",
        spellId: "telekinesis",
        targets: ["target"],
        appliedAt,
        castContext,
      },
    },
  }));
  items.set("target", {
    ...token("target", "Target", {
      [SPELLS_KEY]: [{
        id: "telekinesis-entry",
        name: "Telecinesi",
        turns: remaining,
        conc: true,
        casterId: "caster",
        casterName: "Caster",
        instanceId: "telekinesis-1",
        spellId: "telekinesis",
        appliedAt,
        castContext,
      }],
    }),
    layer: "CHARACTER",
  });
  boundsById.set("caster", {
    min: { x: 0, y: 0 },
    max: { x: 100, y: 100 },
    center: { x: 50, y: 50 },
  });
  boundsById.set("target", {
    min: { x: 100, y: 0 },
    max: { x: 200, y: 100 },
    center: { x: 150, y: 50 },
  });
}

function telekinesisPayload(turnKey = "1:0:caster") {
  const spell = getSpellDefinition("telekinesis");
  const action = spell.activeActions.find((entry) => entry.id === "telekinesis-maintain");
  const castContext = telekinesisCastContext({
    castContext: { slotLevel: 5, applyAutomatedConditions: true },
    casterId: "caster",
    targetId: "target",
    outcome: "failed",
  });
  return buildSpellActiveResolutionPayload({
    spell,
    action,
    group: {
      instanceId: "telekinesis-1",
      casterId: "caster",
      casterName: "Caster",
      name: "Telecinesi",
      castContext,
      appliedAt: { round: 1, actorId: "caster", turnKey: "1:0:caster" },
      targets: new Map([["target", "Target"]]),
      turns: [87],
      effectInstances: [],
    },
    sceneEpoch: 7,
    turnKey,
  });
}

test("single-heal applica una sola mutazione HP, mantiene spell/concentrazione e resta Undoabile", async () => {
  resetScene();
  const result = await executeSpellActiveResolution({
    payload: payload(),
    targetIds: ["target"],
    damageRoll: 9,
    sceneEpoch: 7,
    isCurrent: () => true,
  });

  assert.equal(result.historyEntryId, "history-vitality-1");
  assert.equal(result.undoAvailable, true);
  assert.equal(mutationCalls.length, 1);
  const [{ operations, options }] = mutationCalls;
  assert.deepEqual(operations, []);
  assert.equal(options.metadataPatches.length, 1);
  assert.equal(options.metadataPatches[0].id, "target");
  assert.equal(options.metadataPatches[0].fields.hp.value, 15);
  assert.equal(options.metadataPatches[0].fields.hpMax.value, 20);
  assert.equal(options.history.payload.healingRoll, 9);
  assert.equal(options.history.payload.causality.targets[0].appliedHpDelta, 9);
  assert.equal(options.history.payload.causality.concentrationAction, undefined);
});

test("CH5c · Aura di Vitalità, bonus per ogni cura e nessun nuovo Guaritore Benedetto",async()=>{
  for (const [level,expected] of [[6,13],[17,18]]) {
    resetScene();
    const card={characterBuild:[{classId:"chierico",level,subclassId:"chierico-dominio-della-vita"}]};
    items.get("caster").metadata[META_KEY].initiativeCard=card;
    items.get("target").metadata[META_KEY].hpMax=50;
    await executeSpellActiveResolution({payload:payload(),targetIds:["target"],damageRoll:7,
      sceneEpoch:7,isCurrent:()=>true});
    const [{options}]=mutationCalls;
    assert.equal(options.metadataPatches.length,1);
    assert.equal(options.metadataPatches[0].id,"target");
    assert.equal(options.metadataPatches[0].fields.hp.value,6+expected);
    assert.equal(options.history.payload.causality.targets[0].appliedHpDelta,expected);
  }
});

test("single-heal rifiuta il bersaglio fuori dall'aura mobile prima della mutazione", async () => {
  resetScene({ targetX: 1000 });

  await assert.rejects(
    executeSpellActiveResolution({
      payload: payload(),
      targetIds: ["target"],
      damageRoll: 9,
      sceneEpoch: 7,
      isCurrent: () => true,
    }),
    /target-outside-aura/,
  );
  assert.equal(mutationCalls.length, 0);
});

test("single-heal rifiuta un parent stale senza consumare lo spell", async () => {
  resetScene();
  items.get("caster").metadata[META_KEY][SPELLS_KEY] = [];
  items.get("caster").metadata[META_KEY][CONCENTRATION_KEY] = {};

  await assert.rejects(
    executeSpellActiveResolution({
      payload: payload(),
      targetIds: ["target"],
      damageRoll: 9,
      sceneEpoch: 7,
      isCurrent: () => true,
    }),
    /spell-instance-missing/,
  );
  assert.equal(mutationCalls.length, 0);
});

test("single-heal consente il caster come bersaglio valido", async () => {
  resetScene();
  const result = await executeSpellActiveResolution({
    payload: payload(),
    targetIds: ["caster"],
    damageRoll: 4,
    sceneEpoch: 7,
    isCurrent: () => true,
  });

  assert.equal(result.historyEntryId, "history-vitality-1");
  assert.equal(mutationCalls.length, 1);
  assert.equal(mutationCalls[0].options.metadataPatches[0].id, "caster");
  assert.equal(mutationCalls[0].options.metadataPatches[0].fields.hp.value, 49);
});

test("Telecinesi conserva la durata residua e applica Trattenuto solo su contesa vinta", async () => {
  resetTelekinesisScene();
  await executeSpellActiveResolution({
    payload: telekinesisPayload(),
    targetIds: ["target"],
    outcomes: { target: "passed" },
    sceneEpoch: 7,
    isCurrent: () => true,
  });

  assert.equal(mutationCalls.length, 1);
  const { operations } = mutationCalls[0];
  const upsert = operations.find((operation) => operation.type === "spell:upsert");
  const restrained = operations.find((operation) => operation.type === "condition:add");
  const automate = operations.find((operation) => operation.type === "condition:automate");
  assert.equal(upsert.turns, 87);
  assert.equal(upsert.instanceId, "telekinesis-1");
  assert.equal(restrained.conditionName, "Trattenuto");
  assert.equal(restrained.options.parentEffectId, "telekinesis-1");
  assert.deepEqual(restrained.options.expiry, {
    mode: "turn-end",
    actor: "source",
    actorId: "caster",
    remaining: 1,
    anchor: "next-turn",
  });
  assert.deepEqual(automate.subjectIds, ["target"]);

  resetTelekinesisScene();
  await executeSpellActiveResolution({
    payload: telekinesisPayload(),
    targetIds: ["target"],
    outcomes: { target: "failed" },
    sceneEpoch: 7,
    isCurrent: () => true,
  });
  assert.equal(mutationCalls.length, 1);
  assert.equal(
    mutationCalls[0].operations.some((operation) => operation.type === "condition:add"),
    false,
  );
});
