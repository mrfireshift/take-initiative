// Found at the table (29/11): the spell panel sent a spell's Embers animation to every target, also to a creature whose
// save left it as it was (Hold Person passed) and on a missed spell attack. The animation now goes only to the creatures
// the command reached.
import test, { mock } from "node:test";
import assert from "node:assert/strict";

const META_KEY = "com.thebigpicture.initiative/meta";
const items = new Map();
const visualCalls = [];
let changedIds = [];
const clone = (value) => (value === undefined ? undefined : structuredClone(value));

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: {
      onReady() {},
      room: { id: "spell-visual-room", getMetadata: async () => ({}) },
      player: { getRole: async () => "GM" },
      scene: {
        getMetadata: async () => ({}),
        items: {
          getItems: async (ids) => (Array.isArray(ids) ? ids.map((id) => items.get(id)).filter(Boolean) : [...items.values()]).map(clone),
          getItemBounds: async () => ({ min: { x: 0, y: 0 }, max: { x: 100, y: 100 }, center: { x: 50, y: 50 } }),
        },
        grid: { getDpi: async () => 100, getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }), snapPosition: async (p) => p },
      },
      broadcast: { onMessage: () => () => {}, sendMessage: async () => {} },
    },
    buildPath: () => ({}), buildLabel: () => ({}), buildImage: () => ({}), buildText: () => ({}), buildShape: () => ({}),
    Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
  },
});

mock.module("../src/effectsMutations.js", {
  exports: {
    runEffectsMutation: async () => ({ status: "applied", committed: true, changedIds: [...changedIds], historyEntryId: "h-1", undoAvailable: true }),
    requireAppliedEffectsMutation: (result) => result,
    tickRoundEffects: async () => ({ status: "applied", changedIds: [] }),
    getEffectsMutationSceneContext: async () => ({ sceneIdentity: "scene-1" }),
  },
});

mock.module("../src/embersMatchedVisualRenderer.js", {
  exports: {
    emitMatchedSpellVisual: async (context) => { visualCalls.push(context); },
    emitMatchedSpellVisualEnd: async () => {},
    emitMatchedClassFeatureVisual: async () => {},
    emitMatchedVisualEndsFromMutation: async () => {},
    mountEmbersMatchedVisualRenderer: () => {},
    unmountEmbersMatchedVisualRenderer: () => {},
  },
});

const { getSpellDefinition } = await import("../src/spells-srd.js");
const { executeSpellApplication } = await import("../src/spellApplicationExecutor.js");

function scene() {
  visualCalls.length = 0;
  items.clear();
  for (const [id, name] of [["caster", "Chierica"], ["ogre", "Ogre"], ["thug", "Bruto"]]) {
    items.set(id, { id, name, layer: "CHARACTER", position: { x: 100, y: 100 }, metadata: { [META_KEY]: { hp: 30, hpMax: 30, inInitiative: true } } });
  }
}

const cast = (spellId, extra) => executeSpellApplication({
  spell: getSpellDefinition(spellId), casterId: "caster", casterName: "Chierica", castContext: { slotLevel: 2 }, turns: 10, ...extra,
});

test("Hold Person: the creature that saved and stayed as it was gets no animation, the one that failed does", async () => {
  scene();
  changedIds = ["caster", "thug"];
  await cast("hold-person", { targetIds: ["ogre", "thug"], saveOutcomes: { ogre: "passed", thug: "failed" } });
  assert.deepEqual(visualCalls.map((call) => call.targetIds), [["thug"]]);
});

test("Hold Person saved by every creature: no animation at all", async () => {
  scene();
  changedIds = ["caster"];
  await cast("hold-person", { targetIds: ["ogre"], saveOutcomes: { ogre: "passed" } });
  assert.deepEqual(visualCalls, []);
});

test("a passed save the command still changed (half damage, a pill) keeps its animation", async () => {
  scene();
  changedIds = ["caster", "ogre"];
  await cast("hold-person", { targetIds: ["ogre"], saveOutcomes: { ogre: "passed" } });
  assert.deepEqual(visualCalls.map((call) => call.targetIds), [["ogre"]]);
});

test("a missed spell attack (Ray of Enfeeblement): no animation", async () => {
  scene();
  changedIds = ["caster"];
  await cast("ray-of-enfeeblement", { targetIds: ["ogre"], attackOutcome: "miss", manualAttackOutcomeRequired: true });
  assert.deepEqual(visualCalls, []);
});
