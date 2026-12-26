// VFX-D3 (a): Undo reconciles matched visuals on every window — restoring loops whose end was undone
// (unlocking endedLifecycles) and cleanly removing loops/intros of an undone cast without playing end clips.
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { createVersionedIndexedDB, versionedKeyRange } from "../test-support/fakeVersionedIndexedDb.js";
import { ID } from "../src/constants.js";
import { SPELL_STATIC_ZONE_META_KEY } from "../src/spellStaticZoneCore.js";
import { EMBERS_ZONE_VISUAL_KEY } from "../src/embersVisualRehydrationCore.js";
import {
  extractUndoVisualReconciliation,
  undoRestoredZoneLifecycleIds,
} from "../src/embersUndoVisualCore.js";

globalThis.indexedDB = createVersionedIndexedDB();
globalThis.IDBKeyRange = versionedKeyRange;

const clone = (value) => (value === undefined ? undefined : structuredClone(value));
const META = `${ID}/meta`;
const LOCAL_META = "com.thebigpicture.initiative/embersMatchedVisual";

const blessEntry = (casterId, instanceId = "bless-1") => ({
  id: "e-bless",
  name: "Benedizione",
  spellId: "bless",
  casterId,
  instanceId,
  turns: 8,
  conc: true,
});

const silenceZoneItem = (instanceId = "silence-1") => ({
  id: "zone-silence-1",
  name: "Silenzio",
  position: { x: 300, y: 300 },
  visible: true,
  metadata: {
    [SPELL_STATIC_ZONE_META_KEY]: {
      role: "root",
      instanceId,
      spellId: "silence",
      casterId: "cleric",
    },
    [EMBERS_ZONE_VISUAL_KEY]: {
      version: 1,
      preview: { start: { x: 300, y: 300 }, end: { x: 600, y: 300 }, radius: 300, dpi: 150, type: "circle" },
      zonePosition: { x: 300, y: 300 },
    },
  },
});

const local = { items: [], added: [], deleted: [], broadcasts: [] };
let sceneItems = [];
const broadcastListeners = new Map();
const itemChangeListeners = new Set();

const sdkStub = {
  onReady() {},
  player: { getRole: async () => "GM", getId: async () => "gm-1" },
  room: { id: "undo-vfx-room", getMetadata: async () => ({}) },
  scene: {
    isReady: async () => true,
    onReadyChange: () => () => {},
    getMetadata: async () => ({ [`${ID}/state`]: { round: 2 } }),
    grid: { getDpi: async () => 150, getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }) },
    items: {
      getItems: async (ids) => {
        if (typeof ids === "function") return sceneItems.filter(ids).map(clone);
        const wanted = Array.isArray(ids) ? new Set(ids) : null;
        return sceneItems.filter((item) => !wanted || wanted.has(item.id)).map(clone);
      },
      getItemBounds: async ([id]) => {
        const item = sceneItems.find((entry) => entry.id === id);
        const { x, y } = item?.position || { x: 0, y: 0 };
        return { min: { x, y }, max: { x: x + 150, y: y + 150 }, width: 150, height: 150, center: { x: x + 75, y: y + 75 } };
      },
      onChange(listener) {
        itemChangeListeners.add(listener);
        return () => itemChangeListeners.delete(listener);
      },
    },
    local: {
      getItems: async (predicate) => (typeof predicate === "function" ? local.items.filter(predicate) : local.items).map(clone),
      addItems: async (items) => {
        local.added.push(...items.map(clone));
        local.items.push(...items.map(clone));
      },
      deleteItems: async (ids) => {
        const remove = new Set(ids);
        local.deleted.push(...ids);
        local.items = local.items.filter((item) => !remove.has(item.id));
      },
    },
  },
  broadcast: {
    onMessage(channel, listener) {
      const set = broadcastListeners.get(channel) || new Set();
      set.add(listener);
      broadcastListeners.set(channel, set);
      return () => set.delete(listener);
    },
    async sendMessage(channel, data, options) {
      local.broadcasts.push({ channel, data: clone(data), options: clone(options) });
      // Mimic OBR/VTT broadcast delivery to other windows (sender receives via local hook).
    },
  },
};

function imageBuilder(props) {
  const item = { id: `local-${Math.random().toString(36).slice(2, 8)}`, ...props, metadata: {} };
  const builder = new Proxy({}, {
    get(_, key) {
      if (key === "build") return () => item;
      if (key === "metadata") return (value) => { item.metadata = { ...item.metadata, ...value }; return builder; };
      return (value) => { item[key] = value; return builder; };
    },
  });
  return builder;
}

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildImage: (props) => imageBuilder(props),
    buildLabel: () => ({}), buildText: () => ({}), buildShape: () => ({}), buildPath: () => ({}),
    Command: { MOVE: 0, LINE: 1, CUBIC: 2, CLOSE: 3 },
  },
});

const {
  mountEmbersMatchedVisualRenderer,
  unmountEmbersMatchedVisualRenderer,
  rehydratePersistentVisuals,
  emitMatchedSpellVisual,
  emitMatchedSpellVisualEnd,
  emitMatchedVisualEndsFromMutation,
} = await import("../src/embersMatchedVisualRenderer.js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitForLoop(id) {
  const deadline=Date.now()+2000;
  while (!local.items.some(item=>item.metadata?.[LOCAL_META]?.lifecycleId===id) && Date.now()<deadline) await sleep(10);
}

test("extractUndoVisualReconciliation classifies removed vs restored spells, concentrations and zone side effects", () => {
  const endUndone = extractUndoVisualReconciliation({
    status: "applied",
    changes: [
      {
        id: "cleric",
        before: { concentrations: {} },
        after: { concentrations: { benedizione: { instanceId: "bless-1", spellId: "bless", targets: ["kos"] } } },
      },
      {
        id: "kos",
        before: { spells: [] },
        after: { spells: [blessEntry("cleric", "bless-1")] },
      },
    ],
    undoSideEffects: [
      { type: "item", id: "zone-silence-1", expected: null, restore: silenceZoneItem("silence-1") },
    ],
  }, { zoneMetaKey: SPELL_STATIC_ZONE_META_KEY });

  assert.equal(endUndone.removed.length, 0);
  assert.deepEqual(endUndone.restored.map((e) => e.lifecycleId).sort(), ["bless-1", "silence-1"]);
  assert.equal(endUndone.rehydrate, true);

  const castUndone = extractUndoVisualReconciliation({
    status: "applied",
    changes: [
      {
        id: "cleric",
        before: { concentrations: { silenzio: { instanceId: "silence-1", spellId: "silence", targets: [] } } },
        after: { concentrations: {} },
      },
    ],
    undoSideEffects: [
      { type: "item", id: "zone-silence-1", expected: silenceZoneItem("silence-1"), restore: null },
    ],
  }, { zoneMetaKey: SPELL_STATIC_ZONE_META_KEY });

  assert.equal(castUndone.restored.length, 0);
  assert.deepEqual(castUndone.removed.map((e) => e.lifecycleId), ["silence-1"]);
  assert.equal(castUndone.removed[0].partial, false);
  assert.equal(castUndone.rehydrate, true);

  const restoredByHostUndo = undoRestoredZoneLifecycleIds(
    [silenceZoneItem("silence-host-1")],
    ["zone-silence-1"],
    { zoneMetaKey: SPELL_STATIC_ZONE_META_KEY },
  );
  assert.deepEqual(restoredByHostUndo, ["silence-host-1"]);
});

test("VFX-D3: Undo of a spell end unlocks endedLifecycles and restores the persistent loop without replaying the intro", async () => {
  local.items = [];
  local.added = [];
  local.deleted = [];
  local.broadcasts = [];
  sceneItems = [
    { id: "cleric", name: "Cleric", visible: true, position: { x: 0, y: 0 }, metadata: { [META]: {
      [`${ID}/concentration`]: { benedizione: { instanceId: "bless-1", spellId: "bless", targets: ["kos"] } },
    } } },
    { id: "kos", name: "Kos", visible: true, position: { x: 300, y: 300 }, metadata: { [META]: {
      [`${ID}/spells`]: [blessEntry("cleric", "bless-1")],
    } } },
  ];

  mountEmbersMatchedVisualRenderer();
  await rehydratePersistentVisuals();
  await sleep(30);
  assert.deepEqual(
    local.items.map((item) => item.metadata?.[LOCAL_META]?.effectId),
    ["blessLoop"],
    "initial loop is active",
  );

  // Spell ends: loop disappears and bless-1 is recorded in endedLifecycles.
  await emitMatchedSpellVisualEnd({ spellId: "bless", casterId: "cleric", targetIds: ["kos"], lifecycleId: "bless-1" });
  await sleep(40);
  assert.equal(local.items.length, 0, "loop removed on end");

  // Rehydration alone would stay blocked by endedLifecycles without Undo reconciliation.
  const blocked = await rehydratePersistentVisuals();
  assert.equal(blocked.rendered, 0, "endedLifecycles blocks plain rehydration");

  // Now Undo restores Bless in the scene and calls emitMatchedVisualEndsFromMutation(..., { undo: true }).
  local.added.length = 0;
  await emitMatchedVisualEndsFromMutation({
    status: "applied",
    commandId: "undo-bless-end",
    changes: [
      {
        id: "cleric",
        before: { concentrations: {} },
        after: { concentrations: { benedizione: { instanceId: "bless-1", spellId: "bless", targets: ["kos"] } } },
      },
      {
        id: "kos",
        before: { spells: [] },
        after: { spells: [blessEntry("cleric", "bless-1")] },
      },
    ],
  }, { undo: true });
  await waitForLoop("bless-1");

  const restoredEffects = local.items
    .filter((item) => item.metadata?.[LOCAL_META]?.lifecycleId === "bless-1")
    .map((item) => item.metadata[LOCAL_META].effectId);
  assert.deepEqual(restoredEffects, ["blessLoop"], "persistent loop comes back without replaying blessIntro");
  assert.ok(local.broadcasts.some((b) => b.data?.type === "embers-matched-undo"), "reconcile broadcast sent to other windows");

  await unmountEmbersMatchedVisualRenderer();
});

test("VFX-D3: Undo of a cast cleanly removes active clips without playing the spell's end/outro clip", async () => {
  local.items = [];
  local.added = [];
  local.deleted = [];
  local.broadcasts = [];
  const zone = silenceZoneItem("silence-undo-cast");
  sceneItems = [
    { id: "cleric", name: "Cleric", visible: true, position: { x: 0, y: 0 }, metadata: { [META]: {
      [`${ID}/concentration`]: { silenzio: { instanceId: "silence-undo-cast", spellId: "silence", targets: [] } },
    } } },
    zone,
  ];

  mountEmbersMatchedVisualRenderer();
  await emitMatchedSpellVisual({
    spellId: "silence",
    casterId: "cleric",
    zoneId: zone.id,
    lifecycleId: "silence-undo-cast",
    preview: zone.metadata[EMBERS_ZONE_VISUAL_KEY].preview,
  });
  // Silence's intro starts at frame 4 (~133 ms), while its loop is scheduled at frame 35 (~1167 ms).
  await sleep(180);
  assert.ok(local.items.some((item) => item.metadata?.[LOCAL_META]?.lifecycleId === "silence-undo-cast"),
    "cast started its intro clip");

  // Undo the cast: remove zone and concentration from scene, then reconcile undo.
  sceneItems = [
    { id: "cleric", name: "Cleric", visible: true, position: { x: 0, y: 0 }, metadata: { [META]: {} } },
  ];
  local.added.length = 0;
  await emitMatchedVisualEndsFromMutation({
    status: "applied",
    commandId: "undo-silence-cast",
    changes: [
      {
        id: "cleric",
        before: { concentrations: { silenzio: { instanceId: "silence-undo-cast", spellId: "silence", targets: [] } } },
        after: { concentrations: {} },
      },
    ],
    undoSideEffects: [
      { type: "item", id: zone.id, expected: zone, restore: null },
    ],
  }, { undo: true });
  await sleep(60);

  assert.equal(
    local.items.filter((item) => item.metadata?.[LOCAL_META]?.lifecycleId === "silence-undo-cast").length,
    0,
    "all clips of the undone cast are removed",
  );
  assert.equal(
    local.added.some((item) => item.metadata?.[LOCAL_META]?.effectId === "ti-silence-2"),
    false,
    "end/outro clip (out-hush-C) is NOT played on cast Undo",
  );

  await unmountEmbersMatchedVisualRenderer();
});

test("VFX-D3: Native host Undo restoring a deleted spell zone rehydrates its loop", async () => {
  local.items = [];
  local.added = [];
  local.deleted = [];
  local.broadcasts = [];
  const zone = silenceZoneItem("silence-host-undo");
  sceneItems = [
    { id: "cleric", name: "Cleric", visible: true, position: { x: 0, y: 0 }, metadata: { [META]: {} } },
  ];

  mountEmbersMatchedVisualRenderer();
  await sleep(30);
  // Seed initial known items and mark lifecycle ended as if it had been cleared.
  for (const listener of itemChangeListeners) listener(sceneItems.map(clone), { origin: "write" });
  await emitMatchedSpellVisualEnd({ spellId: "silence", casterId: "cleric", lifecycleId: "silence-host-undo" });
  await sleep(30);

  // Host Ctrl+Z brings the zone item back with origin === "undo".
  sceneItems = [
    { id: "cleric", name: "Cleric", visible: true, position: { x: 0, y: 0 }, metadata: { [META]: {} } },
    zone,
  ];
  for (const listener of itemChangeListeners) {
    listener(sceneItems.map(clone), { origin: "undo", diff: { added: [zone.id], changed: [], removed: [] } });
  }
  await waitForLoop("silence-host-undo");

  assert.deepEqual(
    local.items
      .filter((item) => item.metadata?.[LOCAL_META]?.lifecycleId === "silence-host-undo")
      .map((item) => item.metadata[LOCAL_META].effectId),
    ["ti-silence-1"],
    "zone loop is restored after native host Undo",
  );

  await unmountEmbersMatchedVisualRenderer();
});

test("VFX-D3: Spirit Guardians -> break concentration -> Undo restores persistent procession loop (including plan.lifecycle aura)", async () => {
  local.items = [];
  local.added = [];
  local.deleted = [];
  local.broadcasts = [];
  const sgSpell = {
    id: "sg-entry-1",
    name: "Guardiani Spirituali",
    spellId: "spirit-guardians",
    instanceId: "sg-1",
    casterId: "cleric",
    conc: true,
    castContext: { slotLevel: 3, choice: "radiant", mobileAura: true },
  };
  const sgConc = {
    "guardiani spirituali": {
      name: "Guardiani Spirituali",
      spellId: "spirit-guardians",
      instanceId: "sg-1",
      targets: ["cleric"],
    },
  };
  const sgAura = {
    id: "aura-sg-1",
    type: "CURVE",
    layer: "DRAWING",
    metadata: {
      [`${ID}/spellAura`]: {
        version: 2,
        instanceId: "sg-1",
        ruleId: "spirit-guardians:aura",
        spellId: "spirit-guardians",
        casterId: "cleric",
      },
    },
  };

  sceneItems = [
    { id: "cleric", name: "Gunter", visible: true, position: { x: 300, y: 300 }, metadata: { [META]: {
      [`${ID}/spells`]: [sgSpell],
      [`${ID}/concentration`]: sgConc,
    } } },
    sgAura,
  ];

  mountEmbersMatchedVisualRenderer();
  await rehydratePersistentVisuals();
  await sleep(40);
  assert.deepEqual(
    local.items.map((item) => item.metadata?.[LOCAL_META]?.effectId),
    ["ti-spirit-guardians-0"],
    "Spirit Guardians loop starts active",
  );

  // Break concentration: ends loop and marks sg-1 in endedLifecycles.
  sceneItems = [
    { id: "cleric", name: "Gunter", visible: true, position: { x: 300, y: 300 }, metadata: { [META]: {
      [`${ID}/spells`]: [],
      [`${ID}/concentration`]: {},
    } } },
  ];
  await emitMatchedSpellVisualEnd({
    spellId: "spirit-guardians",
    casterId: "cleric",
    targetIds: ["cleric"],
    lifecycleId: "sg-1",
  });
  await sleep(40);
  assert.equal(local.items.length, 0, "Spirit Guardians loop cleared when concentration breaks");

  // Undo restores concentration + spell + aura (plan.lifecycle shape from buildHistoryUndoPlan).
  sceneItems = [
    { id: "cleric", name: "Gunter", visible: true, position: { x: 300, y: 300 }, metadata: { [META]: {
      [`${ID}/spells`]: [sgSpell],
      [`${ID}/concentration`]: sgConc,
    } } },
    sgAura,
  ];
  await emitMatchedVisualEndsFromMutation({
    status: "applied",
    commandId: "undo-sg-break",
    changes: [
      {
        id: "cleric",
        before: { spells: [], concentrations: {} },
        after: { spells: [sgSpell], concentrations: sgConc },
      },
    ],
    plan: {
      lifecycle: [{ id: sgAura.id, before: null, after: sgAura }],
    },
  }, { undo: true });
  await waitForLoop("sg-1");

  assert.deepEqual(
    local.items
      .filter((item) => item.metadata?.[LOCAL_META]?.lifecycleId === "sg-1")
      .map((item) => item.metadata[LOCAL_META].effectId),
    ["ti-spirit-guardians-0"],
    "Spirit Guardians loop returns after Undo of concentration break",
  );

  await unmountEmbersMatchedVisualRenderer();
});

test("End without explicit outro fades opacity smoothly to 0 and Undo mid-fade still restores cleanly", async () => {
  local.items = [];
  local.added = [];
  local.deleted = [];
  local.broadcasts = [];
  const opacitySteps = [];
  sdkStub.scene.local.updateItems = async (ids, updater) => {
    const idSet = new Set(ids);
    const matched = local.items.filter((item) => idSet.has(item.id));
    await updater(matched);
    for (const item of matched) {
      if (typeof item.opacity === "number") opacitySteps.push(item.opacity);
    }
  };
  try {
    const sgSpell = {
      id: "sg-fade-entry",
      name: "Guardiani Spirituali",
      spellId: "spirit-guardians",
      instanceId: "sg-fade-1",
      casterId: "cleric",
      conc: true,
      castContext: { slotLevel: 3, choice: "radiant", mobileAura: true },
    };
    const sgConc = {
      "guardiani spirituali": {
        name: "Guardiani Spirituali",
        spellId: "spirit-guardians",
        instanceId: "sg-fade-1",
        targets: ["cleric"],
      },
    };
    sceneItems = [
      { id: "cleric", name: "Gunter", visible: true, position: { x: 300, y: 300 }, metadata: { [META]: {
        [`${ID}/spells`]: [sgSpell],
        [`${ID}/concentration`]: sgConc,
      } } },
    ];

    mountEmbersMatchedVisualRenderer();
    await rehydratePersistentVisuals();
    await waitForLoop("sg-fade-1");
    assert.equal(local.items.length, 1, "Spirit Guardians loop starts active");

    // 1) Break concentration -> smooth fade-out (not abrupt deletion)
    await emitMatchedSpellVisualEnd({
      spellId: "spirit-guardians",
      casterId: "cleric",
      targetIds: ["cleric"],
      lifecycleId: "sg-fade-1",
    });
    await sleep(160);
    assert.equal(local.items.length, 1, "loop is still fading out at 160 ms");
    assert.ok(opacitySteps.some((value) => value > 0.05 && value < 0.95),
      `intermediate fade opacity recorded: ${JSON.stringify(opacitySteps)}`);
    await sleep(320);
    assert.equal(local.items.length, 0, "loop deleted once fade-out completes");

    // 2) Restore via Undo, break again, and immediately Undo MID-FADE (~100 ms)
    await emitMatchedVisualEndsFromMutation({
      status: "applied",
      commandId: "undo-sg-fade-restore-1",
      changes: [{ id: "cleric", before: { spells: [], concentrations: {} }, after: { spells: [sgSpell], concentrations: sgConc } }],
    }, { undo: true });
    await waitForLoop("sg-fade-1");
    assert.equal(local.items.length, 1, "loop restored");
    const beforeMidUndoId = local.items[0].id;

    await emitMatchedSpellVisualEnd({
      spellId: "spirit-guardians",
      casterId: "cleric",
      targetIds: ["cleric"],
      lifecycleId: "sg-fade-1",
    });
    await sleep(100);
    assert.equal(local.items.length, 1, "fading item still present mid-fade");

    await emitMatchedVisualEndsFromMutation({
      status: "applied",
      commandId: "undo-sg-fade-restore-2",
      changes: [{ id: "cleric", before: { spells: [], concentrations: {} }, after: { spells: [sgSpell], concentrations: sgConc } }],
    }, { undo: true });
    await waitForLoop("sg-fade-1");
    assert.equal(local.items.length, 1, "exactly one fresh loop active after Undo mid-fade");
    assert.notEqual(local.items[0].id, beforeMidUndoId, "dying item replaced by fresh restored loop");
    await sleep(420);
    assert.equal(local.items.length, 1, "restored loop survives past the old fade-out timer");
  } finally {
    await unmountEmbersMatchedVisualRenderer();
    delete sdkStub.scene.local.updateItems;
  }
});
