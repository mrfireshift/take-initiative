// ME-0 of the VTT (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT's repository): a token moved to another floor only
// changes the floors' snapshot (contract 1.5), not its item. The aura controllers listen to the floors' event and
// measure again; the custom aura's runtime below stands for the three of them and the zones. The harness is the one of
// customAuraControllerRuntime.test.js, with a host's floors in place of #platform's.
import assert from "node:assert/strict";
import test, { mock } from "node:test";

const clone = (value) => (
  value === undefined ? undefined : structuredClone(value)
);

const ID = "com.thebigpicture.initiative";
const META_KEY = `${ID}/meta`;
const STATE_KEY = `${ID}/state`;
const CUSTOM_AURA_META_KEY = `${ID}/customAura`;
const REMINDER_HISTORY_REARM_CHANNEL = `${ID}/reminder-history-rearm`;

const scene = {
  ready: true,
  metadata: {
    [STATE_KEY]: { order: ["source"], current: 0, round: 1 },
  },
  items: [],
};
const itemListeners = new Set();
const readyListeners = new Set();
const metadataListeners = new Set();
const broadcastListeners = new Map();
let visualSequence = 0;
const deliveries = [];

function readItems(idsOrFilter) {
  if (typeof idsOrFilter === "function") {
    return scene.items.filter(idsOrFilter).map(clone);
  }
  if (Array.isArray(idsOrFilter)) {
    const wanted = new Set(idsOrFilter);
    return scene.items.filter((item) => wanted.has(item.id)).map(clone);
  }
  return scene.items.map(clone);
}

function emitItems() {
  const snapshot = scene.items.map(clone);
  for (const listener of itemListeners) listener(snapshot);
}

function builder(type) {
  const props = { type };
  const value = {
    build() {
      return {
        id: type === "PATH" ? `aura-visual-${++visualSequence}` : `${type.toLowerCase()}-1`,
        type,
        layer: props.layer || "DRAWING",
        position: props.position || { x: 0, y: 0 },
        attachedTo: props.attachedTo,
        name: props.name || "",
        metadata: props.metadata || {},
        commands: props.commands || [],
      };
    },
  };
  for (const key of [
    "commands",
    "fillRule",
    "fillColor",
    "fillOpacity",
    "strokeColor",
    "strokeOpacity",
    "strokeWidth",
    "position",
    "attachedTo",
    "locked",
    "disableHit",
    "layer",
    "disableAttachmentBehavior",
    "visible",
    "zIndex",
    "metadata",
    "name",
  ]) {
    value[key] = (next) => {
      props[key] = next;
      return value;
    };
  }
  return value;
}

const sdk = {
  onReady(callback) {
    queueMicrotask(() => callback?.());
  },
  room: { id: "custom-aura-floor-change-room", getMetadata: async () => ({}) },
  player: { getRole: async () => "GM", getSelection: async () => [] },
  scene: {
    isReady: async () => scene.ready,
    onReadyChange(listener) {
      readyListeners.add(listener);
      return () => readyListeners.delete(listener);
    },
    onMetadataChange(listener) {
      metadataListeners.add(listener);
      return () => metadataListeners.delete(listener);
    },
    getMetadata: async () => clone(scene.metadata),
    setMetadata: async (next) => {
      scene.metadata = { ...scene.metadata, ...clone(next) };
      for (const listener of metadataListeners) listener(clone(scene.metadata));
    },
    grid: {
      getDpi: async () => 150,
      getScale: async () => ({ parsed: { multiplier: 1.5, unit: "m" } }),
      snapPosition: async (position) => position,
      onChange: () => () => {},
    },
    items: {
      getItems: async (idsOrFilter) => readItems(idsOrFilter),
      onChange(listener) {
        itemListeners.add(listener);
        return () => itemListeners.delete(listener);
      },
      updateItems: async (idsOrFilter, updater) => {
        const drafts = readItems(idsOrFilter);
        await updater(drafts);
        const byId = new Map(drafts.map((item) => [item.id, item]));
        scene.items = scene.items.map((item) => byId.get(item.id) || item);
        emitItems();
        return drafts;
      },
      addItems: async (items) => {
        scene.items.push(...clone(items || []));
        emitItems();
      },
      deleteItems: async (ids) => {
        const wanted = new Set(ids || []);
        scene.items = scene.items.filter((item) => !wanted.has(item.id));
        emitItems();
      },
      getItemBounds: async (ids) => {
        const id = Array.isArray(ids) ? ids[0] : ids;
        const item = scene.items.find((entry) => entry.id === id);
        const x = Number(item?.position?.x) || 0;
        const y = Number(item?.position?.y) || 0;
        const side = 100 * (Math.abs(Number(item?.scale?.x)) || 1);
        return {
          min: { x, y },
          max: { x: x + side, y: y + side },
          center: { x: x + side / 2, y: y + side / 2 },
          width: side,
          height: side,
        };
      },
    },
  },
  broadcast: {
    onMessage(channel, listener) {
      const listeners = broadcastListeners.get(channel) || new Set();
      listeners.add(listener);
      broadcastListeners.set(channel, listeners);
      return () => listeners.delete(listener);
    },
    async sendMessage(channel, data) {
      for (const listener of broadcastListeners.get(channel) || []) {
        listener({ data: clone(data) });
      }
    },
  },
};

mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdk,
    buildLabel: () => builder("LABEL"),
    buildImage: () => builder("IMAGE"),
    buildText: () => builder("TEXT"),
    buildShape: () => builder("SHAPE"),
    buildPath: () => builder("PATH"),
    Command: {
      MOVE: "MOVE",
      CUBIC: "CUBIC",
      CLOSE: "CLOSE",
    },
  },
});

mock.module("../src/options/reminderProjectionBroadcast.js", {
  exports: {
    sendProjectedReminderPayload: async (channel, payload) => {
      deliveries.push({ channel, payload: clone(payload) });
      return { gm: payload?.notices?.length || 0, player: 0 };
    },
  },
});

// The host's floors: the target up on «Piano 2» (base 6 m), out of the aura's 3 m.
let floorSnapshot = {
  ground: "terra",
  floors: [{ id: "terra", name: "Terra", base: 0 }, { id: "piano-2", name: "Piano 2", base: 6 }],
  items: { target: "piano-2" },
};
const floorListeners = new Set();
const realPlatform = await import("#platform");
mock.module("#platform", {
  exports: {
    ...realPlatform,
    floors: () => clone(floorSnapshot),
    onFloorsChange(listener) {
      floorListeners.add(listener);
      return () => floorListeners.delete(listener);
    },
  },
});
function moveToFloor(itemId, floorId) {
  const items = { ...floorSnapshot.items };
  if (floorId === "terra") delete items[itemId];
  else items[itemId] = floorId;
  floorSnapshot = { ...floorSnapshot, items };
  for (const listener of [...floorListeners]) listener(clone(floorSnapshot));
}

globalThis.location = { pathname: "/background.html" };
const effects = await import("../src/effectsMutations.js");
const { mountCustomAuraController, unmountCustomAuraController } =
  await import("../src/customAuraController.js");
const { buildArea } = await import("../src/aoeGeometryCore.js");
const { collectActiveCustomAuras, customAuraTargetIds } =
  await import("../src/customAuraCore.js");
const { buildReminderResolutionPlan } =
  await import("../src/reminderResolutionCore.js");
const { currentSceneEpoch } = await import("../src/sceneEpoch.js");

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function aura(enabled = true) {
  return {
    id: "aura-1",
    enabled,
    name: "Aura del Custode",
    radiusMeters: 3,
    targeting: { filter: "all", includeSource: false },
    pills: [
      { id: "pill-1", enabled: true, label: "Protetto", kind: "buff" },
      { id: "pill-2", enabled: true, label: "Vigile", kind: "buff" },
      { id: "pill-3", enabled: true, label: "Saldo", kind: "buff" },
    ],
    reminders: [
      {
        id: "save-1",
        enabled: true,
        event: "turn-start",
        label: "TS Des contro l'aura",
        resolution: "manual-save",
        ability: "dex",
        dcMode: "fixed",
        dc: 15,
        damage: { dice: "1d6", type: "freddo", onSave: "half" },
        failureCondition: { condition: "Prono" },
      },
      {
        id: "enter-1",
        enabled: true,
        event: "enter",
        label: "Ingresso nell'aura",
        resolution: "informational",
      },
      {
        id: "leave-1",
        enabled: true,
        event: "leave",
        label: "Uscita dall'aura",
        resolution: "informational",
      },
      {
        id: "end-1",
        enabled: true,
        event: "turn-end",
        label: "Fine turno nell'aura",
        resolution: "informational",
      },
    ],
  };
}

function token(id, x, meta = {}) {
  return {
    id,
    name: id === "source" ? "Custode" : "Goblin",
    type: "IMAGE",
    layer: "CHARACTER",
    position: { x, y: 0 },
    metadata: {
      [META_KEY]: {
        conditions: [],
        ...meta,
      },
    },
  };
}

function metadataLessToken(id, x) {
  const item = token(id, x);
  delete item.metadata[META_KEY];
  return item;
}

function auraConditions(item) {
  const value = item?.metadata?.[META_KEY]?.conditions;
  return Array.isArray(value) ? value : value?.instances || [];
}

function auraEffectIds(item) {
  return auraConditions(item)
    .filter((entry) => entry.type === "custom-aura" && entry.effectId?.startsWith("aura-1:pill-"))
    .map((entry) => entry.effectId)
    .sort();
}

test("ME-0 del VTT: un token che cambia solo piano o sola quota entra ed esce da un'aura personalizzata", async () => {
  deliveries.length = 0;
  scene.items = [
    token("source", 0, { customAuras: [aura()], inInitiative: true, attitude: "ally" }),
    metadataLessToken("target", 50),
  ];
  await wait(100);
  emitItems();
  await effects.mountEffectsMutationCoordinatorService();
  await wait(100);
  assert.equal(await mountCustomAuraController(), true);
  for (const listener of readyListeners) listener(true);
  emitItems();
  try {
    await wait(300);
    const protectedNow = () => auraConditions(scene.items.find((item) => item.id === "target"))
      .some((entry) => entry.condition === "Protetto");
    assert.equal(protectedNow(), false, "6 m sopra, fuori dall'aura di 3 m");

    moveToFloor("target", "terra");
    await wait(300);
    assert.equal(protectedNow(), true, "sceso a terra senza muoversi sulla mappa: entra");

    moveToFloor("target", "piano-2");
    await wait(300);
    assert.equal(protectedNow(), false, "risalito: esce");

    // La sola quota, sullo stesso piano: il dominio dell'aura si alza anche per lei.
    moveToFloor("target", "terra");
    await wait(300);
    assert.equal(protectedNow(), true);
    const setElevation = (value) => sdk.scene.items.updateItems(["target"], (drafts) => {
      drafts[0].metadata = { ...drafts[0].metadata, [META_KEY]: { ...(drafts[0].metadata?.[META_KEY] || {}), elevation: value } };
    });
    await setElevation(6);
    await wait(300);
    assert.equal(protectedNow(), false, "sollevato di 6 m: esce");
    await setElevation(0);
    await wait(300);
    assert.equal(protectedNow(), true, "riabbassato: rientra");
  } finally {
    unmountCustomAuraController();
    effects.unmountEffectsMutationCoordinatorService();
  }
  assert.equal(floorListeners.size, 1, "smontato, il controller non ascolta più i piani (resta quello delle altezze)");
});
