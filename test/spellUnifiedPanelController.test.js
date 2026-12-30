import assert from "node:assert/strict";
import test from "node:test";
import { ID } from "../src/constants.js";
import { getSpellDefinition } from "../src/spells-srd.js";
import {
  buildSpellUnifiedPopupEvent,
  SPELL_UNIFIED_PANEL_POPUP_CHANNEL,
  SPELL_UNIFIED_PANEL_POPUP_STATUSES,
} from "../src/spellUnifiedPopupProtocol.js";
import { SPELL_AREA_PLACEMENT_CHANNEL } from "../src/spellAreaPlacementCore.js";
import { routeSpellUnifiedPanelOpenRequest } from "../src/spellUnifiedPanelRoutingCore.js";

const META_KEY = ID + "/meta";
const sdkStub = {
  onReady: () => {},
  broadcast: {
    onMessage: () => () => {},
    sendMessage: async () => {},
  },
  popover: {
    close: async () => {},
  },
  scene: {
    items: {
      getItems: async () => [],
      onChange: () => () => {},
    },
  },
};
const { mock } = await import("node:test");
mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: sdkStub,
    buildImage: () => ({}),
    buildLabel: () => ({}),
    buildPath: () => ({}),
    buildShape: () => ({}),
    buildText: () => ({}),
    Command: class {},
  },
});
globalThis.document = { querySelector: () => null };
globalThis.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
};
const { bootSpellUnifiedPanel } = await import("../src/spell-unified-panel.js");

class FakeNode {
  constructor(documentRef, tagName) {
    this.ownerDocument = documentRef;
    this.tagName = String(tagName || "div").toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.dataset = {};
    this.listeners = new Map();
    this.className = "";
    this.id = "";
    this.textContent = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.hidden = false;
    this.selected = false;
  }

  append(...nodes) {
    for (const node of nodes.flat()) {
      if (!node) continue;
      if (node.parentNode) node.parentNode.removeChild(node);
      node.parentNode = this;
      this.children.push(node);
    }
  }

  appendChild(node) {
    this.append(node);
    return node;
  }

  removeChild(node) {
    const index = this.children.indexOf(node);
    if (index >= 0) {
      this.children.splice(index, 1);
      node.parentNode = null;
    }
    return node;
  }

  replaceChildren(...nodes) {
    for (const child of [...this.children]) this.removeChild(child);
    this.append(...nodes);
  }

  setAttribute(name, value) {
    const normalized = String(name);
    const stringValue = String(value);
    this.attributes[normalized] = stringValue;
    if (normalized === "id") this.id = stringValue;
    if (normalized === "class") this.className = stringValue;
    if (normalized === "value") this.value = stringValue;
    if (normalized === "checked") this.checked = stringValue !== "false";
    if (normalized.startsWith("data-")) {
      const key = normalized.slice(5).replace(/-([a-z])/g, (match, letter) =>
        letter.toUpperCase());
      this.dataset[key] = stringValue;
    }
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  addEventListener(type, callback) {
    const callbacks = this.listeners.get(type) || [];
    callbacks.push(callback);
    this.listeners.set(type, callbacks);
  }

  async emit(type, overrides = {}) {
    const event = {
      type,
      target: this,
      currentTarget: this,
      preventDefault() {},
      stopPropagation() {},
      ...overrides,
    };
    const callbacks = this.listeners.get(type) || [];
    await Promise.all(callbacks.map((callback) => Promise.resolve(callback(event))));
  }

  click() {
    return this.emit("click");
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  setSelectionRange() {}

  matches(selector) {
    const value = String(selector || "").trim();
    if (!value) return false;
    if (value.startsWith("#")) return this.id === value.slice(1);
    if (value.startsWith(".")) {
      return this.className.split(/\s+/).includes(value.slice(1));
    }
    if (value === "*" || value.toLowerCase() === this.tagName.toLowerCase()) return true;
    const attribute = value.match(/^\[([^\]=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]$/);
    if (!attribute) return false;
    const name = attribute[1];
    const expected = attribute[2] ?? attribute[3] ?? attribute[4];
    const actual = this.getAttribute(name)
      ?? (name.startsWith("data-")
        ? this.dataset[name.slice(5).replace(/-([a-z])/g, (match, letter) =>
          letter.toUpperCase())]
        : this[name]);
    if (expected === undefined) return actual !== undefined && actual !== null;
    return String(actual) === expected;
  }

  closest(selector) {
    let current = this;
    while (current) {
      if (current.matches(selector)) return current;
      current = current.parentNode;
    }
    return null;
  }

  querySelectorAll(selector) {
    const found = [];
    const visit = (node) => {
      if (node.matches?.(selector)) found.push(node);
      for (const child of node.children || []) visit(child);
    };
    visit(this);
    return found;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  get firstChild() {
    return this.children[0] || null;
  }

  get childElementCount() {
    return this.children.length;
  }
}

class FakeTextNode {
  constructor(text) {
    this.textContent = String(text);
    this.parentNode = null;
  }
}

class FakeDocument {
  constructor() {
    this.activeElement = null;
    this.root = new FakeNode(this, "body");
  }

  createElement(tagName) {
    return new FakeNode(this, tagName);
  }

  createTextNode(text) {
    return new FakeTextNode(text);
  }

  getElementById(id) {
    return this.root.querySelector("#" + id);
  }

  querySelector(selector) {
    return this.root.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.root.querySelectorAll(selector);
  }
}

class FakeWindow {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(type, callback) {
    const callbacks = this.listeners.get(type) || [];
    callbacks.push(callback);
    this.listeners.set(type, callbacks);
  }

  removeEventListener(type, callback) {
    const callbacks = this.listeners.get(type) || [];
    this.listeners.set(type, callbacks.filter((candidate) => candidate !== callback));
  }
}

class FakeBroadcast {
  constructor() {
    this.listeners = new Map();
    this.calls = [];
    this.pendingPlacement = null;
  }

  onMessage(channel, callback) {
    const callbacks = this.listeners.get(channel) || [];
    callbacks.push(callback);
    this.listeners.set(channel, callbacks);
    return () => {
      this.listeners.set(
        channel,
        (this.listeners.get(channel) || []).filter((candidate) => candidate !== callback),
      );
    };
  }

  async sendMessage(channel, data) {
    this.calls.push({ channel, data });
    if (channel === SPELL_AREA_PLACEMENT_CHANNEL) {
      if (data.type === "start") this.pendingPlacement = data;
      if (data.type === "confirm" || data.type === "cancel") {
        const requestId = data.requestId;
        this.pendingPlacement = null;
        this.emit(channel, {
          type: "result",
          requestId,
          status: data.type === "confirm" ? "confirmed" : "cancelled",
          preview: data.type === "confirm"
            ? { label: "Area confermata", targetIds: ["target-a"] }
            : null,
        });
      }
    }
  }

  emit(channel, data) {
    for (const callback of this.listeners.get(channel) || []) callback({ data });
  }
}

function sceneItems() {
  return [
    {
      id: "caster-a",
      name: "Caster A",
      layer: "CHARACTER",
      metadata: { [META_KEY]: { hp: 30, hpMax: 30, faction: "pc" } },
    },
    {
      id: "target-a",
      name: "Target A",
      layer: "CHARACTER",
      metadata: { [META_KEY]: { hp: 20, hpMax: 20, faction: "enemy" } },
    },
    {
      id: "target-b",
      name: "Target B",
      layer: "CHARACTER",
      metadata: { [META_KEY]: { hp: 18, hpMax: 18, faction: "enemy" } },
    },
  ];
}

function createProvider({ overview = [], pendingTriggers = [] } = {}) {
  let currentOverview = overview;
  let currentPendingTriggers = pendingTriggers;
  const items = sceneItems();
  const itemById = new Map(items.map((item) => [item.id, item]));
  return {
    getCatalogEntries: () => [
      { key: "fireball", label: "Palla di fuoco", flags: { placement: true, targeting: true } },
      { key: "bless", label: "Benedizione", flags: { concentration: true, targeting: true } },
      { key: "xanathar-sfera-della-tempesta", label: "Sfera della Tempesta", flags: { placement: true, active: true } },
    ],
    getCasters: async () => items,
    targetCandidate: (item) => ({
      key: item.id,
      label: item.name,
      subtitle: item.id === "caster-a" ? "Caster" : "Creatura",
      faction: item.metadata?.[META_KEY]?.faction || "neutral",
      hp: item.metadata?.[META_KEY]?.hp,
      hpMax: item.metadata?.[META_KEY]?.hpMax,
    }),
    getOverview: async () => currentOverview,
    getContextOrSelectionIds: async () => [],
    getCardTargetIds: async () => [],
    getCasterConcentrations: async () => ({}),
    getPendingZoneTriggers: async () => currentPendingTriggers,
    setSelection: async () => {},
    onSelectionChange: () => () => {},
    onSceneItemsChange: () => () => {},
    setOverview(value) {
      currentOverview = value;
    },
    setPendingTriggers(value) {
      currentPendingTriggers = value;
    },
    itemById,
  };
}

function createDocument() {
  const documentRef = new FakeDocument();
  const root = documentRef.createElement("main");
  root.id = "spell-unified-panel-root";
  documentRef.root.append(root);
  return { documentRef, root };
}

async function settle(turns = 8) {
  for (let index = 0; index < turns; index += 1) {
    await Promise.resolve();
    await new Promise((resolve) => setImmediate(resolve));
  }
}

function requiredNode(root, selector) {
  const node = root.querySelector(selector);
  assert.ok(node, "missing node " + selector);
  return node;
}

function targetRow(root, key) {
  return requiredNode(root, '[data-target-key="' + key + '"]');
}

function targetInput(root, key) {
  const input = targetRow(root, key).querySelector("input");
  assert.ok(input, "missing target input " + key);
  return input;
}

function boot(options) {
  const { documentRef, root } = createDocument();
  const windowRef = new FakeWindow();
  const panel = bootSpellUnifiedPanel(documentRef, {
    windowRef,
    ...options,
  });
  return { documentRef, root, windowRef, panel };
}

test("il controller completa cast area, placement, undo e reset senza duplicare la mutation", async () => {
  const provider = createProvider();
  const broadcast = new FakeBroadcast();
  const areaCommands = [];
  const undoCalls = [];
  const { root, panel } = boot({
    provider,
    broadcast,
    route: { status: "ready", spellId: "fireball", session: { casterId: "caster-a" } },
    areaExecutor: async (command) => {
      areaCommands.push(command);
      return {
        status: "applied",
        changedIds: command.targeting.targetIds,
        historyEntryId: "history-1",
        undoAvailable: true,
      };
    },
    undoHistoryThrough: async (historyEntryId) => {
      undoCalls.push(historyEntryId);
      return Object.assign([{ changes: [{ id: "target-a" }] }], { status: "applied" });
    },
  });
  await settle();

  assert.equal(root.querySelector(".unified-effect-inputs"), null);
  assert.equal(root.querySelector("#spell-unified-sticky-damage"), null);
  assert.equal(root.querySelector('[data-undo-capable="true"]'), null);
  assert.equal(root.querySelector(".unified-quiet-button"), null);
  assert.match(
    String(requiredNode(root, ".unified-reference-button").querySelector("img")?.style?.mask),
    /url\("\/info\.svg"\)/,
  );
  assert.equal(root.querySelector(".unified-placement h2"), null);
  assert.equal(root.querySelector(".unified-placement-card__status"), null);
  assert.equal(root.querySelector(".unified-placement-card__rules"), null);
  assert.equal(root.querySelector(".unified-placement-preview"), null);
  assert.equal(requiredNode(root, ".unified-placement").querySelector(".unified-state-dot"), null);

  const target = targetInput(root, "target-a");
  target.checked = true;
  await target.emit("change");
  assert.ok(root.querySelector("#spell-unified-sticky-damage"));
  const outcome = requiredNode(targetRow(root, "target-a"), '[data-outcome="failed"]');
  root.scrollTop = 123;
  root.scrollLeft = 7;
  requiredNode(root, ".unified-target-list").scrollTop = 41;
  await outcome.click();
  assert.equal(root.scrollTop, 123);
  assert.equal(root.scrollLeft, 7);
  assert.equal(requiredNode(root, ".unified-target-list").scrollTop, 41);
  const damage = requiredNode(root, '[data-field="damage"]');
  assert.equal(damage.getAttribute("type"), "text");
  assert.equal(damage.getAttribute("min"), null);
  damage.value = "12";
  await damage.emit("change");

  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);
  assert.equal(panel.state.session.placement.state, "pending");
  assert.ok(broadcast.pendingPlacement);

  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.equal(panel.state.session.placement.state, "confirmed");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(targetRow(root, "target-a"), '[data-outcome="failed"]').click();
  const confirmedDamage = requiredNode(root, '[data-field="damage"]');
  confirmedDamage.value = "12";
  await confirmedDamage.emit("change");
  const primary = requiredNode(root, '[data-primary-action="apply"]');
  assert.equal(primary.disabled, false);
  await primary.click();
  await settle(10);

  assert.equal(areaCommands.length, 1);
  assert.deepEqual(areaCommands[0].targeting.targetIds, ["target-a"]);
  assert.equal(panel.state.session.commitState.state, "committed");
  const undo = requiredNode(root, '[data-undo-capable="true"]');
  assert.equal(undo.disabled, false);
  await undo.click();
  await settle(8);
  assert.deepEqual(undoCalls, ["history-1"]);
  assert.equal(panel.state.session.undoState.available, false);
  assert.equal(root.querySelector(".unified-quiet-button"), null);
  assert.equal(panel.state.session.spellId, "fireball");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  assert.equal(panel.state.session.placement.state, "confirmed");
  assert.equal(areaCommands.length, 1);
});

test("Allucinazione di Forza blocca il bersaglio prima del placement e non lo deseleziona", async () => {
  const provider = createProvider();
  const selectionWrites = [];
  const selectionListeners = [];
  provider.setSelection = async (ids) => selectionWrites.push([...ids]);
  provider.onSelectionChange = (callback) => {
    selectionListeners.push(callback);
    return () => {};
  };
  const broadcast = new FakeBroadcast();
  const { root, panel } = boot({
    provider,
    broadcast,
    route: {
      status: "ready",
      spellId: "phb2014-allucinazione-di-forza",
      session: { casterId: "caster-a" },
    },
  });
  await settle();

  const target = targetInput(root, "target-a");
  target.checked = true;
  await target.emit("change");
  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);

  assert.equal(panel.state.session.placement.state, "pending");
  assert.equal(panel.state.session.placement.targetLocked, true);
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  assert.equal(targetInput(root, "target-a").disabled, true);
  assert.deepEqual(selectionWrites, [["target-a"]]);

  await selectionListeners[0](["target-b"]);
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
});

test("Catena di fulmini seleziona il primario al primo clic e conserva il primario sui secondari", async () => {
  const provider = createProvider();
  const selectionListeners = [];
  const references = [];
  provider.onSelectionChange = (callback) => {
    selectionListeners.push(callback);
    return () => {};
  };
  provider.validateTargetSelection = async () => ({
    valid: true,
    errors: [],
    invalidDistanceTargetIds: [],
  });
  provider.showTargetingReference = async (options) => references.push(options);
  provider.clearTargetingReference = () => {};
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: {
      status: "ready",
      spellId: "chain-lightning",
      session: { casterId: "caster-a", slotLevel: 6 },
    },
  });
  await settle();

  await selectionListeners[0](["target-a"]);
  await settle();
  assert.equal(panel.state.session.primaryTargetId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  assert.equal(references.length, 1);
  assert.equal(references[0].radiusMeters, 9);

  await selectionListeners[0](["target-b"]);
  await settle();
  assert.equal(panel.state.session.primaryTargetId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a", "target-b"]);

  await requiredNode(root, "[data-primary-reset]").click();
  await settle();
  assert.equal(panel.state.session.primaryTargetId, "");
  assert.deepEqual(panel.state.session.targetIds, []);
  await selectionListeners[0](["target-b"]);
  await settle();
  assert.equal(panel.state.session.primaryTargetId, "target-b");
  assert.deepEqual(panel.state.session.targetIds, ["target-b"]);
});

test("Catena di fulmini non riscrive la selezione che è già sulla mappa", async () => {
  const provider = createProvider();
  const writes = [];
  let listener = () => {};
  provider.onSelectionChange = (callback) => {
    listener = callback;
    return () => {};
  };
  // The map answers after the write has ended, as it does in the room.
  provider.setSelection = async (ids) => {
    writes.push([...ids]);
    setTimeout(() => listener([...ids]), 0);
  };
  provider.validateTargetSelection = async () => ({ valid: true, errors: [], invalidDistanceTargetIds: [] });
  provider.showTargetingReference = async () => {};
  provider.clearTargetingReference = () => {};
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "chain-lightning", session: { casterId: "caster-a", slotLevel: 6 } },
  });
  await settle();
  const pause = () => new Promise((resolve) => setTimeout(resolve, 60));

  listener(["target-a"]);
  await pause();
  assert.deepEqual(writes, [], "the primary target is already selected on the map");
  listener(["target-b"]);
  await pause();
  assert.deepEqual(writes, [["target-a", "target-b"]], "the primary target comes back once, and its echo ends there");
  assert.deepEqual(panel.state.session.targetIds, ["target-a", "target-b"]);

  const second = targetInput(root, "target-b");
  second.checked = false;
  await second.emit("change");
  await pause();
  assert.deepEqual(writes.slice(1), [["target-a"]], "a click in the panel still moves the selection of the map");
  await panel.destroy();
});

test("una quick action area avvia il broadcast di placement all'apertura del controller", async () => {
  const provider = createProvider();
  const broadcast = new FakeBroadcast();
  const route = routeSpellUnifiedPanelOpenRequest({
    sourceId: "caster-a",
    spellId: "fireball",
    quickActionId: "quick-fireball",
    origin: "quick-action",
  });
  const { panel } = boot({ provider, broadcast, route });

  await settle(10);

  assert.equal(panel.state.session.placement.state, "pending");
  assert.equal(broadcast.pendingPlacement?.ruleId, "fireball:cast");
  assert.equal(broadcast.pendingPlacement?.casterId, "caster-a");
  await panel.destroy();
});

test("il controller collega popup, completamento, chiusura e terminazione ai contratti attivi", async () => {
  const stormAction = getSpellDefinition("xanathar-sfera-della-tempesta")
    .activeActions.find((action) => action.id === "storm-sphere-lightning");
  const stormOverview = [{
    instanceId: "storm-1",
    name: "Sfera della Tempesta",
    casterName: "Caster A",
    context: {
      spellId: "xanathar-sfera-della-tempesta",
      instanceId: "storm-1",
      casterId: "caster-a",
      casterName: "Caster A",
      zoneItemId: "zone-1",
      sceneEpoch: 1,
      revision: 1,
    },
    actions: [{ ...stormAction }],
  }];
  const provider = createProvider({ overview: stormOverview });
  const broadcast = new FakeBroadcast();
  const opened = [];
  const closed = [];
  const undoCalls = [];
  const { root, panel } = boot({
    provider,
    broadcast,
    route: {
      status: "ready",
      spellId: "xanathar-sfera-della-tempesta",
      session: {
        casterId: "caster-a",
        activeInstanceId: "storm-1",
        activeActionId: "storm-sphere-lightning",
      },
    },
    sceneEpoch: 1,
    currentSceneEpoch: 1,
    currentRevision: 1,
    openActiveResolution: async (payload) => opened.push(payload),
    closePopover: async (id) => closed.push(id),
    undoHistoryEntry: async (historyEntryId) => {
      undoCalls.push(historyEntryId);
      return Object.assign([{ changes: [{ id: "target-a" }] }], { status: "applied" });
    },
  });
  await settle();

  await requiredNode(root, '[data-primary-action="resolve-active-action"]').click();
  await settle(10);
  assert.equal(opened.length, 1, JSON.stringify({
    opened,
    activeActionState: panel.state.session.activeActionState,
    feedback: panel.state.session.feedback,
  }));
  assert.equal(panel.state.session.activeActionState.state, "opened");

  broadcast.emit(
    SPELL_UNIFIED_PANEL_POPUP_CHANNEL,
    buildSpellUnifiedPopupEvent({
      status: SPELL_UNIFIED_PANEL_POPUP_STATUSES.COMPLETED,
      instanceId: "storm-1",
      actionId: "storm-sphere-lightning",
      historyEntryId: "history-popup",
      undoAvailable: true,
    }),
  );
  await settle(8);
  assert.equal(panel.state.session.activeActionState.state, "selected");
  assert.equal(panel.state.session.feedback.state, "success");
  assert.equal(panel.state.session.undoState.available, true);
  await requiredNode(root, '[data-undo-capable="true"]').click();
  await settle(8);
  assert.deepEqual(undoCalls, ["history-popup"]);
  assert.equal(panel.state.session.undoState.available, false);

  assert.equal(root.querySelector(".unified-quiet-button"), null);
  assert.equal(closed.length, 0);

  const terminationProvider = createProvider({
    overview: [{
      instanceId: "bless-1",
      name: "Benedizione",
      casterName: "Caster A",
      context: {
        spellId: "bless",
        instanceId: "bless-1",
        casterId: "caster-a",
        targetIds: ["target-a"],
        concentration: true,
      },
    }],
  });
  const mutations = [];
  const terminationPanel = boot({
    provider: terminationProvider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "bless", session: { casterId: "caster-a" } },
    runEffectsMutation: async (operations) => {
      mutations.push(operations);
      return { status: "applied" };
    },
    requireAppliedEffectsMutation: () => {},
    refreshConditionLabels: async () => {},
  });
  await settle();
  await requiredNode(
    terminationPanel.root,
    '[data-terminate-instance="bless-1"]',
  ).click();
  await settle(10);
  assert.equal(mutations.length, 1);
  assert.equal(
    mutations[0].some((operation) => operation.type === "spell:remove-instance"),
    true,
  );
});

test("i comandi del Muro Prismatico aprono il popup al primo clic", async () => {
  const spell = getSpellDefinition("prismatic-wall");
  for (const actionId of ["prismatic-wall-traversal", "prismatic-wall-layers"]) {
    const action = spell.activeActions.find((entry) => entry.id === actionId);
    const overview = [{
      instanceId: `wall-${actionId}`,
      name: spell.displayName,
      casterName: "Caster A",
      context: {
        spellId: spell.id,
        instanceId: `wall-${actionId}`,
        casterId: "caster-a",
        casterName: "Caster A",
        zoneItemId: "wall-root",
        sceneEpoch: 1,
        revision: 1,
        castContext: {
          staticZoneOwner: true,
          slotLevel: 9,
          prismaticWall: { remainingLayers: ["red"] },
        },
      },
      actions: [{ ...action, type: "manual", available: true, disabled: false }],
    }];
    const opened = [];
    const provider = createProvider({ overview });
    const { root, panel } = boot({
      provider,
      broadcast: new FakeBroadcast(),
      route: {
        status: "ready",
        spellId: spell.id,
        session: { casterId: "caster-a" },
      },
      sceneEpoch: 1,
      currentSceneEpoch: 1,
      currentRevision: 1,
      openActiveResolution: async (payload) => opened.push(payload),
    });
    await settle(8);

    const actionButton = requiredNode(root, `[data-value="${actionId}"]`);
    await actionButton.click();
    await settle(10);
    assert.equal(opened.length, 1, actionId);
    assert.equal(opened[0].actionId, actionId);
    assert.equal(panel.state.session.activeActionState.state, "opened");
    await panel.destroy();
  }
});

test("la terminazione non lascia il pannello bloccato se il refresh delle label resta in attesa", async () => {
  const provider = createProvider({
    overview: [{
      instanceId: "bless-lock-1",
      name: "Benedizione",
      casterName: "Caster A",
      context: {
        spellId: "bless",
        instanceId: "bless-lock-1",
        casterId: "caster-a",
        targetIds: ["target-a"],
        concentration: true,
      },
    }],
  });
  const openedReferences = [];
  const { root, panel: terminationPanel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "bless", session: { casterId: "caster-a" } },
    runEffectsMutation: async () => {
      provider.setOverview([]);
      return { status: "applied" };
    },
    requireAppliedEffectsMutation: () => {},
    refreshConditionLabels: () => new Promise(() => {}),
    openReferencePopover: async (payload) => openedReferences.push(payload),
  });
  await settle();
  await requiredNode(
    root,
    '[data-terminate-instance="bless-lock-1"]',
  ).click();
  await settle(10);

  assert.equal(terminationPanel.state.committing, false);
  assert.equal(terminationPanel.state.session.feedback.state, "success");
  await requiredNode(root, ".unified-combobox-toggle").click();
  assert.equal(terminationPanel.state.catalogState.expanded, true);
  await requiredNode(root, ".unified-reference-button").click();
  await settle(2);
  assert.deepEqual(openedReferences, [{ tab: "spells", entry: "bless" }]);
});

test("la terminazione chiude l'eventuale risoluzione attiva della stessa spell", async () => {
  const provider = createProvider({
    overview: [{
      instanceId: "bless-popup-1",
      name: "Benedizione",
      casterName: "Caster A",
      context: {
        spellId: "bless",
        instanceId: "bless-popup-1",
        casterId: "caster-a",
        targetIds: ["target-a"],
        concentration: true,
      },
      actions: [{ id: "resolve-bless", type: "resolve", label: "Risolvi" }],
    }],
  });
  const closedPopovers = [];
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: {
      status: "ready",
      spellId: "bless",
      session: {
        casterId: "caster-a",
        activeInstanceId: "bless-popup-1",
        activeActionId: "resolve-bless",
        activeActionState: {
          state: "opened",
          instanceId: "bless-popup-1",
          actionId: "resolve-bless",
        },
      },
    },
    runEffectsMutation: async () => {
      provider.setOverview([]);
      return { status: "applied" };
    },
    requireAppliedEffectsMutation: () => {},
    refreshConditionLabels: async () => {},
    closePopover: async (id) => closedPopovers.push(id),
  });
  await settle();
  await requiredNode(root, '[data-terminate-instance="bless-popup-1"]').click();
  await settle(10);

  assert.equal(closedPopovers.length, 1);
  assert.equal(panel.state.session.activeInstanceId, "");
  assert.equal(panel.state.session.activeActionState.state, "idle");
});

test("SP-B04A — Termina rimuove il lifecycle owner-side di una zona non concentrata", async () => {
  const provider = createProvider({
    overview: [{
      instanceId: "grease-1",
      name: "Unto",
      casterName: "Caster A",
      targetIds: [],
      persistent: {
        kind: "zone",
        state: "present",
        itemId: "grease-zone",
      },
      context: {
        spellId: "grease",
        instanceId: "grease-1",
        casterId: "caster-a",
        targetIds: [],
        concentration: false,
        castContext: { staticZoneOwner: true, staticZoneRuleId: "grease:cast" },
      },
    }],
  });
  const calls = [];
  const { root } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "grease", session: { casterId: "caster-a" } },
    runEffectsMutation: async (operations, options) => {
      calls.push({ operations, options });
      provider.setOverview([]);
      return { status: "applied" };
    },
    requireAppliedEffectsMutation: () => {},
    refreshConditionLabels: async () => {},
  });
  await settle();
  await requiredNode(root, '[data-terminate-instance="grease-1"]').click();
  await settle(10);

  assert.equal(calls.length, 1);
  const removal = calls[0].operations.find((operation) => operation.type === "spell:remove-instance");
  assert.deepEqual(removal.targetIds, ["caster-a"]);
  assert.deepEqual(calls[0].options.sideEffects, [{
    type: "static-zone:remove-ended",
    selectors: [{ instanceId: "grease-1" }],
  }]);
});

test("ARCH-07 T1/T2/T3/T5: il solo cambio turno aggiorna l'overview aperta", async () => {
  const turn = { actorId: "caster-a", current: 0, round: 2 };
  const turnListeners = new Set();
  let overviewReads = 0;
  let turnReprojections = 0;
  const provider = createProvider();
  const overviewForTurn = (state) => {
    const available = state.actorId === "caster-a";
    return [{
      instanceId: "telekinesis-1",
      name: "Telecinesi",
      casterName: "Caster A",
      context: {
        spellId: "telekinesis",
        instanceId: "telekinesis-1",
        casterId: "caster-a",
        turnKey: `${state.round}:${state.current}:${state.actorId}`,
      },
      actions: [{
        id: "telekinesis-contest",
        type: "manual",
        buttonLabel: "Contesa",
        available,
        disabled: !available,
        disabledReason: available ? "" : "Disponibile solo nel turno del caster.",
      }],
    }];
  };
  provider.getOverview = async () => {
    overviewReads += 1;
    return overviewForTurn(turn);
  };
  provider.reprojectOverviewForInitiativeState = (overview, state) => {
    turnReprojections += 1;
    return overviewForTurn({
      actorId: state.order[state.current],
      current: state.current,
      round: state.round,
    });
  };
  provider.onInitiativeStateChange = (callback) => {
    turnListeners.add(callback);
    return () => turnListeners.delete(callback);
  };

  const { panel } = boot({
    provider,
    route: { status: "ready", spellId: "telekinesis", session: { casterId: "caster-a" } },
  });
  await settle();

  assert.equal(panel.state.activeOverview[0].context.turnKey, "2:0:caster-a");
  assert.equal(panel.state.activeOverview[0].actions[0].available, true);
  assert.equal(turnListeners.size, 1, "il pannello deve sottoscrivere initiative/state");

  turn.actorId = "caster-b";
  turn.current = 1;
  for (const listener of turnListeners) listener({
    order: ["caster-a", "caster-b"], current: 1, round: 2,
  });
  await settle();

  assert.equal(overviewReads, 1, "il cambio turno non rilegge l'intera scena");
  assert.equal(turnReprojections, 1, "il cambio turno riesegue una sola projection");
  assert.equal(panel.state.activeOverview[0].actions[0].available, false);
  assert.equal(panel.state.activeOverview[0].actions[0].disabledReason,
    "Disponibile solo nel turno del caster.");

  for (const listener of turnListeners) listener({
    order: ["caster-a", "caster-b"], current: 1, round: 3,
  });
  await settle();

  assert.equal(overviewReads, 1, "il cambio round non richiede una scan scena");
  assert.equal(turnReprojections, 2);
  assert.equal(panel.state.activeOverview[0].context.turnKey, "3:1:caster-b");
  await panel.destroy();
  assert.equal(turnListeners.size, 0, "destroy rimuove la subscription turn state");
});

test("ARCH-07 T6: riaprire il pannello non accumula subscription initiative/state", async () => {
  const turnListeners = new Set();
  const provider = createProvider();
  provider.onInitiativeStateChange = (callback) => {
    turnListeners.add(callback);
    return () => turnListeners.delete(callback);
  };
  provider.reprojectOverviewForInitiativeState = (overview) => overview;

  for (let index = 0; index < 3; index += 1) {
    const { panel } = boot({
      provider,
      route: { status: "ready", spellId: "bless", session: { casterId: "caster-a" } },
    });
    await settle();
    assert.equal(turnListeners.size, 1);
    await panel.destroy();
    assert.equal(turnListeners.size, 0);
  }
});

test("passando a Dimension Door ricarica i candidati prima di calcolare i passeggeri", async () => {
  const provider = createProvider();
  const requestedSpellIds = [];
  const casterCandidate = {
    key: "caster-a",
    label: "Caster A",
    layer: "CHARACTER",
    isCreature: true,
  };
  const diagonalCandidate = {
    key: "diagonal-existing",
    label: "Diagonale già presente",
    layer: "CHARACTER",
    isCreature: true,
  };
  provider.getCatalogEntries = () => [
    { key: "fireball", label: "Palla di fuoco", flags: { placement: true, targeting: true } },
    { key: "dimension-door", label: "Porta Dimensionale", flags: { placement: true, targeting: true } },
  ];
  provider.getTargetCandidates = async (spellId) => {
    requestedSpellIds.push(spellId);
    return spellId === "dimension-door"
      ? [casterCandidate, diagonalCandidate]
      : [casterCandidate];
  };
  provider.getTeleportPassengerCandidateIds = async (casterId, candidates) => (
    casterId === "caster-a"
      ? candidates.map((candidate) => candidate.key).filter((id) => id !== casterId)
      : []
  );

  const { root, panel } = boot({
    provider,
    route: { status: "ready", spellId: "fireball", session: { casterId: "caster-a" } },
  });
  await settle();
  assert.deepEqual(panel.state.targetCandidates.map((candidate) => candidate.key), ["caster-a"]);

  await requiredNode(root, ".unified-combobox-toggle").click();
  await requiredNode(root, '[data-catalog-key="dimension-door"]').click();
  await settle();

  assert.equal(requestedSpellIds.at(-1), "dimension-door");
  assert.deepEqual(
    panel.state.targetCandidates.map((candidate) => candidate.key),
    ["caster-a", "diagonal-existing"],
  );
  assert.deepEqual(panel.state.teleportPassengerCandidateIds, ["diagonal-existing"]);
  assert.deepEqual(
    panel.state.model.targets.teleport.passenger.options.map((option) => option.value),
    ["", "diagonal-existing"],
  );
  await panel.destroy();
});

test("Dimension Door mantiene il passeggero dal selettore fino al command dopo il placement", async () => {
  const provider = createProvider();
  let passengerCandidateIds = ["target-a"];
  let notifySceneChange = null;
  provider.targetCandidate = (item) => ({
    key: item.id,
    label: item.name,
    subtitle: "Creatura",
    faction: item.metadata?.[META_KEY]?.faction || "neutral",
    layer: item.layer,
    isCreature: item.layer === "CHARACTER",
  });
  provider.getTeleportPassengerCandidateIds = async (casterId) => (
    casterId === "caster-a" ? passengerCandidateIds : []
  );
  provider.onSceneItemsChange = (callback) => {
    notifySceneChange = callback;
    return () => {};
  };
  provider.validateTargetSelection = async () => ({
    valid: true,
    errors: [],
    invalidPassengerIds: [],
  });

  const broadcast = new FakeBroadcast();
  broadcast.sendMessage = async (channel, data) => {
    broadcast.calls.push({ channel, data });
    if (channel !== SPELL_AREA_PLACEMENT_CHANNEL) return;
    if (data.type === "start") {
      broadcast.pendingPlacement = data;
      return;
    }
    if (data.type === "confirm" || data.type === "cancel") {
      broadcast.pendingPlacement = null;
      broadcast.emit(channel, {
        type: "result",
        requestId: data.requestId,
        status: data.type === "confirm" ? "confirmed" : "cancelled",
        preview: data.type === "confirm"
          ? {
            type: "square",
            start: { x: 225, y: 225 },
            end: { x: 375, y: 375 },
            position: { x: 300, y: 300 },
            targetIds: [],
          }
          : null,
      });
    }
  };

  let command = null;
  const { root, panel } = boot({
    provider,
    broadcast,
    route: {
      status: "ready",
      spellId: "dimension-door",
      session: { casterId: "caster-a" },
    },
    areaExecutor: async (nextCommand) => {
      command = nextCommand;
      return {
        status: "applied",
        changedIds: ["caster-a", "target-a"],
        historyEntryId: "dimension-door-history",
        undoAvailable: true,
      };
    },
  });
  await settle(10);

  const passenger = requiredNode(root, "#spell-unified-teleport-passenger");
  passenger.value = "target-a";
  await passenger.emit("change");
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  // Una lettura del footprint può essere vuota durante l'interazione di
  // placement. Non deve trasformare questo stesso cast in caster-only.
  passengerCandidateIds = [];
  notifySceneChange?.();
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  passengerCandidateIds = ["target-a"];
  notifySceneChange?.();
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle(6);

  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(5);
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.equal(panel.state.session.placement.state, "confirmed");
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  // Il punto è bloccato, ma il passeggero resta modificabile fino al commit.
  passenger.value = "";
  await passenger.emit("change");
  await settle(6);
  assert.equal(panel.state.session.passengerId, "");
  assert.deepEqual(panel.state.session.targetIds, []);
  passenger.value = "target-a";
  await passenger.emit("change");
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);
  assert.equal(command?.teleport?.passengerId, "target-a", JSON.stringify(command));
  assert.deepEqual(command?.teleport?.affectedTargetIds, ["caster-a", "target-a"]);
  await panel.destroy();
});

test("Dimension Door ignora le selezioni spurie della mappa dopo la scelta del passeggero", async () => {
  const provider = createProvider();
  const selectionListeners = [];
  provider.targetCandidate = (item) => ({
    key: item.id,
    label: item.name,
    subtitle: "Creatura",
    faction: item.metadata?.[META_KEY]?.faction || "neutral",
    layer: item.layer,
    isCreature: item.layer === "CHARACTER",
  });
  provider.getTeleportPassengerCandidateIds = async (casterId) => (
    casterId === "caster-a" ? ["target-a"] : []
  );
  provider.validateTargetSelection = async () => ({
    valid: true,
    errors: [],
    invalidPassengerIds: [],
  });
  provider.onSelectionChange = (callback) => {
    selectionListeners.push(callback);
    return () => {};
  };
  let currentSelection = [];
  provider.setSelection = async (ids) => {
    const echoedIds = [...ids];
    if (JSON.stringify(echoedIds) === JSON.stringify(currentSelection)) return;
    currentSelection = echoedIds;
    setImmediate(() => selectionListeners[0]?.(echoedIds));
  };

  const broadcast = new FakeBroadcast();
  broadcast.sendMessage = async (channel, data) => {
    broadcast.calls.push({ channel, data });
    if (channel !== SPELL_AREA_PLACEMENT_CHANNEL) return;
    if (data.type === "start") {
      broadcast.pendingPlacement = data;
      return;
    }
    if (data.type === "confirm" || data.type === "cancel") {
      broadcast.pendingPlacement = null;
      broadcast.emit(channel, {
        type: "result",
        requestId: data.requestId,
        status: data.type === "confirm" ? "confirmed" : "cancelled",
        preview: data.type === "confirm"
          ? {
            type: "square",
            start: { x: 225, y: 225 },
            end: { x: 375, y: 375 },
            position: { x: 300, y: 300 },
            targetIds: [],
          }
          : null,
      });
    }
  };
  let command = null;
  const { root, panel } = boot({
    provider,
    broadcast,
    route: {
      status: "ready",
      spellId: "dimension-door",
      session: { casterId: "caster-a" },
    },
    areaExecutor: async (nextCommand) => {
      command = nextCommand;
      return {
        status: "applied",
        changedIds: ["caster-a", "target-a"],
        historyEntryId: "dimension-door-selection-echo-history",
        undoAvailable: true,
      };
    },
  });
  await settle(10);

  const passenger = requiredNode(root, "#spell-unified-teleport-passenger");
  passenger.value = "target-a";
  await passenger.emit("change");
  await settle(6);

  selectionListeners[0]?.([]);
  selectionListeners[0]?.(["caster-a"]);
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(6);

  assert.equal(panel.state.session.placement.state, "pending");
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  selectionListeners[0]?.([]);
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  selectionListeners[0]?.(["caster-a"]);
  await settle(6);
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);

  assert.equal(command?.teleport?.passengerId, "target-a", JSON.stringify(command));
  assert.deepEqual(command?.teleport?.affectedTargetIds, ["caster-a", "target-a"]);
  await panel.destroy();
});

test("Dimension Door non perde il passeggero se il placement viene avviato durante la validazione", async () => {
  const provider = createProvider();
  provider.targetCandidate = (item) => ({
    key: item.id,
    label: item.name,
    subtitle: "Creatura",
    faction: item.metadata?.[META_KEY]?.faction || "neutral",
    layer: item.layer,
    isCreature: item.layer === "CHARACTER",
  });
  provider.getTeleportPassengerCandidateIds = async (casterId) => (
    casterId === "caster-a" ? ["target-a"] : []
  );
  let resolveValidationStarted;
  const validationStarted = new Promise((resolve) => {
    resolveValidationStarted = resolve;
  });
  let resolveValidation;
  const validation = new Promise((resolve) => {
    resolveValidation = resolve;
  });
  provider.validateTargetSelection = async () => {
    resolveValidationStarted();
    return validation;
  };

  const broadcast = new FakeBroadcast();
  broadcast.sendMessage = async (channel, data) => {
    broadcast.calls.push({ channel, data });
    if (channel !== SPELL_AREA_PLACEMENT_CHANNEL) return;
    if (data.type === "start") {
      broadcast.pendingPlacement = data;
      return;
    }
    if (data.type === "confirm" || data.type === "cancel") {
      broadcast.pendingPlacement = null;
      broadcast.emit(channel, {
        type: "result",
        requestId: data.requestId,
        status: data.type === "confirm" ? "confirmed" : "cancelled",
        preview: data.type === "confirm"
          ? {
            type: "square",
            start: { x: 225, y: 225 },
            end: { x: 375, y: 375 },
            position: { x: 300, y: 300 },
            targetIds: [],
          }
          : null,
      });
    }
  };

  let command = null;
  const { root, panel } = boot({
    provider,
    broadcast,
    route: {
      status: "ready",
      spellId: "dimension-door",
      session: { casterId: "caster-a" },
    },
    areaExecutor: async (nextCommand) => {
      command = nextCommand;
      return {
        status: "applied",
        changedIds: ["caster-a", "target-a"],
        historyEntryId: "dimension-door-race-history",
        undoAvailable: true,
      };
    },
  });
  await settle(10);

  const passenger = requiredNode(root, "#spell-unified-teleport-passenger");
  passenger.value = "target-a";
  const changePromise = passenger.listeners.get("change")[0](
    { type: "change", target: passenger, currentTarget: passenger },
  );
  await validationStarted;
  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);

  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);
  assert.equal(panel.state.session.placement.state, "pending");

  resolveValidation({ valid: true, errors: [], invalidPassengerIds: [] });
  await changePromise;
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);

  assert.equal(command?.teleport?.passengerId, "target-a", JSON.stringify(command));
  assert.deepEqual(command?.teleport?.affectedTargetIds, ["caster-a", "target-a"]);
  await panel.destroy();
});

test("Dimension Door reidrata il passeggero dalla selezione scena iniziale", async () => {
  const provider = createProvider();
  provider.targetCandidate = (item) => ({
    key: item.id,
    label: item.name,
    subtitle: "Creatura",
    faction: item.metadata?.[META_KEY]?.faction || "neutral",
    layer: item.layer,
    isCreature: item.layer === "CHARACTER",
  });
  provider.getSelection = async () => ["caster-a", "target-a"];
  provider.getTeleportPassengerCandidateIds = async (casterId) => (
    casterId === "caster-a" ? ["target-a"] : []
  );
  provider.validateTargetSelection = async () => ({
    valid: true,
    errors: [],
    invalidPassengerIds: [],
  });

  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: {
      status: "ready",
      spellId: "dimension-door",
      session: { casterId: "caster-a" },
    },
  });
  await settle(10);

  assert.equal(panel.state.session.passengerId, "target-a");
  assert.deepEqual(panel.state.session.targetIds, ["target-a"]);
  assert.equal(requiredNode(root, "#spell-unified-teleport-passenger").value, "target-a");
  await panel.destroy();
});

test("un incantesimo non automatizzato si registra dal pannello, anche senza bersagli", async () => {
  const provider = createProvider();
  const requests = [];
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "create-food-and-water", session: { casterId: "caster-a" } },
    lifecycleExecutor: async (request) => {
      requests.push(request);
      return [];
    },
  });
  await settle();
  const primary = requiredNode(root, '[data-primary-action="apply"]');
  assert.equal(primary.textContent, "Registra lancio");
  assert.equal(primary.disabled, false, "no target is needed to record the cast");
  await primary.click();
  await settle(10);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].recordOnly, true);
  assert.equal(requests[0].spell.id, "create-food-and-water");
  assert.deepEqual(requests[0].targetIds, []);
  assert.equal(requests[0].castContext.slotLevel, 3);
  assert.equal(panel.state.session.feedback.state, "success");
  assert.match(panel.state.session.feedback.message, /^Lancio registrato: effetti al tavolo/u);
  await panel.destroy();
});

test("Controincantesimo non si registra dal pannello: apre il suo popup con il caster e lo slot", async () => {
  const opened = [];
  sdkStub.popover.open = async (options) => { opened.push(options); };
  const provider = createProvider();
  const requests = [];
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    route: { status: "ready", spellId: "counterspell", session: { casterId: "caster-a" } },
    lifecycleExecutor: async (request) => {
      requests.push(request);
      return [];
    },
  });
  await settle();
  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);
  delete sdkStub.popover.open;
  assert.deepEqual(requests, [], "nothing is cast from the panel");
  assert.equal(opened.length, 1);
  assert.match(opened[0].url, /^\/counterspell\.html\?source=caster-a&slotLevel=3/u);
  assert.match(panel.state.session.feedback.message, /^Controincantesimo: scegli nel popup/u);
  await panel.destroy();
});

test("un incantesimo a concentrazione chiede conferma se il caster ne mantiene già una", async () => {
  const provider = createProvider();
  provider.getCasterConcentrations = async () => ({
    "shield-of-faith": { spellId: "shield-of-faith", targets: ["caster-a"] },
  });
  const requests = [];
  const answers = [false, true];
  const messages = [];
  const windowRef = new FakeWindow();
  const askCast = (message) => {
    messages.push(message);
    return answers.shift();
  };
  const { root, panel } = boot({
    provider,
    broadcast: new FakeBroadcast(),
    windowRef, askCast,
    route: { status: "ready", spellId: "bless", session: { casterId: "caster-a" } },
    lifecycleExecutor: async (request) => {
      requests.push(request);
      return ["target-a"];
    },
  });
  await settle();
  const target = targetInput(root, "target-a");
  target.checked = true;
  await target.emit("change");
  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);
  assert.equal(requests.length, 0, "kept the old concentration: nothing cast");
  assert.equal(messages[0].action, "Sostituisci");
  assert.match(messages[0].subject, /Scudo della fede → Benedizione/u);
  assert.match(panel.state.session.feedback.message, /^Lancio annullato/u);
  await requiredNode(root, '[data-primary-action="apply"]').click();
  await settle(10);
  assert.equal(requests.length, 1, "confirmed: Bless replaces it");
  await panel.destroy();
});

// Mass Cure Wounds: up to six creatures of the caster's choice in the sphere (area-subset, the caster's side first).
function healItems() {
  return [
    { id: "caster-a", name: "Chierica", layer: "CHARACTER", metadata: { [META_KEY]: { hp: 30, hpMax: 30, attitude: "pc" } } },
    { id: "ally-a", name: "Guerriero", layer: "CHARACTER", metadata: { [META_KEY]: { hp: 10, hpMax: 40, attitude: "pc" } } },
    { id: "enemy-a", name: "Orco", layer: "CHARACTER", metadata: { [META_KEY]: { hp: 12, hpMax: 15, attitude: "enemy" } } },
  ];
}

function healProvider() {
  const provider = createProvider();
  const items = healItems();
  provider.getCasters = async () => items;
  provider.targetCandidate = (item) => ({
    key: item.id, label: item.name, subtitle: "Creatura",
    faction: item.metadata?.[META_KEY]?.attitude === "enemy" ? "enemy" : "pc",
    hp: item.metadata?.[META_KEY]?.hp, hpMax: item.metadata?.[META_KEY]?.hpMax,
  });
  provider.itemById = new Map(items.map((item) => [item.id, item]));
  return provider;
}

class HealBroadcast extends FakeBroadcast {
  async sendMessage(channel, data) {
    this.calls.push({ channel, data });
    if (channel === SPELL_AREA_PLACEMENT_CHANNEL) {
      if (data.type === "start") this.pendingPlacement = data;
      if (data.type === "confirm") {
        this.pendingPlacement = null;
        this.emit(channel, { type: "result", requestId: data.requestId, status: "confirmed",
          preview: { label: "Area confermata", targetIds: ["ally-a", "enemy-a"] } });
      }
    }
  }
}

test("Cura ferite di massa: the area selects the caster's side, the GM edits the list and casts on the targets chosen", async () => {
  const areaCommands = [];
  const { root, panel } = boot({
    provider: healProvider(),
    broadcast: new HealBroadcast(),
    route: { status: "ready", spellId: "mass-cure-wounds", session: { casterId: "caster-a", slotLevel: 5 } },
    areaExecutor: async (command) => {
      areaCommands.push(command);
      return { status: "applied", changedIds: command.targeting.targetIds, historyEntryId: "h", undoAvailable: true };
    },
  });
  await settle();
  assert.equal(panel.state.contract.presentation.targeting.selectionMode, "area-subset");
  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.deepEqual(panel.state.session.targetIds, ["ally-a"], "the enemy in the sphere is not selected");
  const healing = requiredNode(root, '[data-field="healing"]');
  healing.value = "15";
  await healing.emit("change");

  // Modifica bersagli: the area stays, the list opens to any creature (the caster, out of the sphere here).
  await requiredNode(root, "[data-placement-unlock]").click();
  await settle(4);
  assert.equal(panel.state.session.placement.state, "confirmed");
  assert.equal(panel.state.model.placement.actionLabel, "Riposiziona area");
  const caster = targetInput(root, "caster-a");
  assert.equal(caster.disabled, false, "a real checkbox ignores the click while disabled");
  caster.checked = true;
  await caster.emit("change");
  await settle(4);
  assert.deepEqual(panel.state.session.targetIds, ["ally-a", "caster-a"]);
  const primary = requiredNode(root, '[data-primary-action="apply"]');
  assert.equal(primary.disabled, false);
  await primary.click();
  await settle(10);
  assert.equal(areaCommands.length, 1);
  assert.equal(areaCommands[0].valid, true, JSON.stringify(areaCommands[0].errors));
  assert.deepEqual(areaCommands[0].targeting.targetIds, ["ally-a", "caster-a"]);
});

test("Cura ferite di massa: a map selection while the area is drawn never replaces the caster's side", async () => {
  // Owlbear selects the caster again when the area tool opens or closes; the caster stands out of the sphere here.
  const provider = healProvider();
  const selectionListeners = [];
  provider.onSelectionChange = (callback) => {
    selectionListeners.push(callback);
    return () => {};
  };
  const areaCommands = [];
  const { root, panel } = boot({
    provider,
    broadcast: new HealBroadcast(),
    route: { status: "ready", spellId: "mass-cure-wounds", session: { casterId: "caster-a", slotLevel: 5 } },
    areaExecutor: async (command) => {
      areaCommands.push(command);
      return { status: "applied", changedIds: command.targeting.targetIds, historyEntryId: "h", undoAvailable: true };
    },
  });
  await settle();
  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);
  assert.equal(panel.state.session.placement.state, "pending");
  selectionListeners[0]?.(["caster-a"]);
  await settle(3);
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.deepEqual(panel.state.session.targetIds, ["ally-a"], "the ally in the sphere, never the stray caster selection");
  const healing = requiredNode(root, '[data-field="healing"]');
  healing.value = "15";
  await healing.emit("change");
  const primary = requiredNode(root, '[data-primary-action="apply"]');
  assert.equal(primary.disabled, false);
  await primary.click();
  await settle(10);
  assert.equal(areaCommands.length, 1);
  assert.deepEqual(areaCommands[0].targeting.targetIds, ["ally-a"]);
  await panel.destroy();
});

// Hallow's area counts the caster too, so the zone knows who stands in it.
class AreaWithCasterBroadcast extends FakeBroadcast {
  async sendMessage(channel, data) {
    this.calls.push({ channel, data });
    if (channel === SPELL_AREA_PLACEMENT_CHANNEL) {
      if (data.type === "start") this.pendingPlacement = data;
      if (data.type === "confirm") {
        this.pendingPlacement = null;
        this.emit(channel, { type: "result", requestId: data.requestId, status: "confirmed",
          preview: { label: "Area confermata", targetIds: ["caster-a", "ally-a", "enemy-a"] } });
      }
    }
  }
}

test("Santificare: the area ticks everyone but the caster, the rows stay open, and the command takes the ticks", async () => {
  const areaCommands = [];
  const { root, panel } = boot({
    provider: healProvider(),
    broadcast: new AreaWithCasterBroadcast(),
    route: { status: "ready", spellId: "hallow", session: { casterId: "caster-a", slotLevel: 5, variant: "fear" } },
    areaExecutor: async (command) => {
      areaCommands.push(command);
      return { status: "applied", changedIds: command.targeting.targetIds, historyEntryId: "h", undoAvailable: true };
    },
  });
  await settle();
  await requiredNode(root, "[data-placement-action]").click();
  await settle(3);
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.deepEqual(panel.state.session.targetIds, ["ally-a", "enemy-a"], "both sides, not the caster");

  const caster = targetInput(root, "caster-a");
  assert.equal(caster.disabled, false, "no Modifica bersagli needed for the caster standing in the area");
  caster.checked = true;
  await caster.emit("change");
  await settle(4);
  const enemy = targetInput(root, "enemy-a");
  assert.equal(enemy.disabled, false);
  enemy.checked = false;
  await enemy.emit("change");
  await settle(4);
  assert.deepEqual(panel.state.session.targetIds, ["ally-a", "caster-a"]);

  const primary = requiredNode(root, '[data-primary-action="apply"]');
  assert.equal(primary.disabled, false);
  await primary.click();
  await settle(10);
  assert.equal(areaCommands.length, 1);
  assert.equal(areaCommands[0].valid, true, JSON.stringify(areaCommands[0].errors));
  assert.deepEqual(areaCommands[0].targeting.targetIds, ["ally-a", "caster-a"]);
  await panel.destroy();
});

test("Lentezza: a map selection while the area is drawn never replaces the other side's preselection", async () => {
  const provider = healProvider();
  const selectionListeners = [];
  provider.onSelectionChange = (callback) => {
    selectionListeners.push(callback);
    return () => {};
  };
  const { root, panel } = boot({
    provider,
    broadcast: new HealBroadcast(),
    route: { status: "ready", spellId: "slow", session: { casterId: "caster-a", slotLevel: 3 } },
  });
  await settle();
  await requiredNode(root, '[data-placement-action="required"]').click();
  await settle(3);
  selectionListeners[0]?.(["caster-a"]);
  await settle(3);
  await requiredNode(root, "[data-placement-confirm]").click();
  await settle(8);
  assert.deepEqual(panel.state.session.targetIds, ["enemy-a"], "the enemy in the cube, never the stray caster selection");
  await panel.destroy();
});

// Lot L4 of the bugfix pass (SP-3): two clicks before the commit takes the busy state (while it reads its scene
// context, the concentration and the slot) cast the spell twice, with two slots.
test("L4: un doppio clic su Registra lancio o su Applica esegue una volta sola", async () => {
  for (const [spellId, target] of [["create-food-and-water", null], ["bless", "target-a"]]) {
    const requests = [];
    const { root, panel } = boot({
      provider: createProvider(),
      broadcast: new FakeBroadcast(),
      route: { status: "ready", spellId, session: { casterId: "caster-a" } },
      lifecycleExecutor: async (request) => {
        requests.push(request);
        return target ? [target] : [];
      },
    });
    await settle();
    if (target) {
      const input = targetInput(root, target);
      input.checked = true;
      await input.emit("change");
    }
    const primary = requiredNode(root, "[data-primary-action=\"apply\"]");
    await Promise.all([primary.click(), primary.click()]);
    await settle(10);
    assert.equal(requests.length, 1, spellId);
    await panel.destroy();
  }
});

test("R6c · il pannello offre la condivisione solo sul Ranger, richiede la scelta e ricontrolla la posizione",async t=>{
  const provider=createProvider(),requests=[];
  const [owner,pet]=await provider.getCasters();
  const subclassId="ranger-signore-delle-bestie",featureId=subclassId+"-compagno-del-ranger";
  const old=sdkStub.scene.items.getItems,oldGrid=sdkStub.scene.grid;
  t.after(()=>{sdkStub.scene.items.getItems=old;sdkStub.scene.grid=oldGrid;});
  Object.assign(owner.metadata[META_KEY],{attitude:"pc",initiativeCard:{characterBuild:[{classId:"ranger",subclassId,level:15}]},
    classFeatureState:{instances:[{instanceId:"bond",featureId,sourceId:owner.id,targetIds:[pet.id],startedRound:1}]}});
  pet.metadata[META_KEY].conditions={instances:[{id:"beast",condition:"Compagno del Ranger",effectId:featureId,parentEffectId:"bond",sourceId:owner.id}]};
  owner.position={x:0,y:0};
  pet.position={x:800,y:0};
  sdkStub.scene.items.getItems=async ids=>[owner,pet].filter(i=>ids.includes(i.id));
  sdkStub.scene.grid={getDpi:async()=>100,getScale:async()=>({parsed:{multiplier:5,unit:"ft"}})};
  const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),
    route:{status:"ready",spellId:"longstrider",session:{casterId:owner.id,slotLevel:1}},
    lifecycleExecutor:async request=>{requests.push(request);return request.targetIds;}});
  t.after(()=>panel.destroy());
  await settle();
  assert.ok(!root.querySelector("#spell-share-companion"));
  const target=targetInput(root,owner.id);
  target.checked=true;
  await target.emit("change");
  await settle();
  const check=requiredNode(root,"#spell-share-companion");
  assert.equal(check.checked,false);
  check.checked=true;
  await check.emit("change");
  const apply=async()=>{
    await requiredNode(root,'[data-primary-action="apply"]').click();
    await settle(14);
  };
  await apply();
  assert.equal(requests.length,0);
  assert.match(panel.state.session.feedback.message,/9 m/);
  pet.position.x=400;
  await apply();
  assert.equal(requests.length,1,panel.state.session.feedback.message);
  assert.deepEqual(requests[0].targetIds,[owner.id,pet.id]);
});

test("R9d · lancio gratuito dal Ranger, annullato se cambiano gli usi o il privilegio",async t=>{
  const provider=createProvider(),requests=[];
  const [owner]=await provider.getCasters();
  const id="ranger-primal-awareness",spellId="speak-with-animals",featureId=id+"-"+spellId;
  const old=sdkStub.scene.items.getItems;
  t.after(()=>{sdkStub.scene.items.getItems=old;});
  const meta=owner.metadata[META_KEY];
  const card={characterBuild:[{classId:"ranger",level:3}],abilityModifiers:{wis:3},
    classFeaturesConfigured:true,enabledClassFeatureIds:[id,"ranger-incantesimi"]};
  Object.assign(meta,{attitude:"pc",initiativeCard:card,classFeatureState:{resources:{}}});
  sdkStub.scene.items.getItems=async ids=>ids.includes(owner.id)?[owner]:[];
  const {speciesSpellActionId}=await import("../src/speciesInnateSpellCore.js");
  const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId,
    quickActionId:speciesSpellActionId(featureId),session:{casterId:owner.id,slotLevel:1,targetIds:[owner.id]}},
    lifecycleExecutor:async request=>{requests.push(request);return request.targetIds;}});
  t.after(()=>panel.destroy());
  await settle();
  const cast=async()=>{await requiredNode(root,'[data-primary-action="apply"]').click();await settle(14);};
  card.enabledClassFeatureIds=["ranger-consapevolezza-primordiale"];
  await cast();
  assert.equal(requests.length,0);
  assert.match(panel.state.session.feedback.message,/non più disponibile/);
  card.enabledClassFeatureIds=[id,"ranger-incantesimi"];
  meta.classFeatureState.resources[featureId+"-usi"]={current:0,maximum:1};
  await cast();
  assert.equal(requests.length,0);
  assert.match(panel.state.session.feedback.message,/Uso gratuito/);
  delete meta.classFeatureState.resources[featureId+"-usi"];
  await cast();
  assert.equal(requests.length,1,panel.state.session.feedback.message);
  assert.deepEqual(requests[0].extraOperations.map(op=>op.pool.id),[featureId+"-usi"]);
  assert.equal(requests[0].castContext.slotLevel,1);
});

test("A · la scomparsa del PG non trasferisce il tratto a un altro Tiefling",async t=>{
  const provider=createProvider();
  const [owner,other]=await provider.getCasters();
  provider.getCasters=async()=>[other];
  other.metadata[META_KEY].initiativeCard={species:{id:"tiefling"},characterBuild:[{classId:"mago",level:5}]};
  const {panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId:"darkness",
    sourceId:owner.id,quickActionId:"species-spell:specie-tiefling-eredita-infernale-oscurita",
    session:{casterId:owner.id,slotLevel:2}}});
  t.after(()=>panel.destroy());
  await settle();
  assert.notEqual(panel.state.session.casterId,other.id);
  assert.ok(panel.state.casters.some(c=>c.id===other.id),"gli altri PG restano fra i bersagli");
});

test("A · la nuova scena non eredita il lancio neppure a parità di ID del token",async t=>{
  const provider=createProvider();
  const [owner]=await provider.getCasters();
  owner.metadata[META_KEY].initiativeCard={species:{id:"tiefling"},characterBuild:[{classId:"mago",level:5}]};
  let notify;
  const sceneLifecycle={mount:async()=>{},isReady:()=>true,capture:()=>({sceneEpoch:1}),isCurrent:()=>true,
    registerSceneCleanup:()=>{},subscribe:callback=>{notify=callback;return ()=>{};}};
  const {panel}=boot({provider,sceneLifecycle,broadcast:new FakeBroadcast(),route:{status:"ready",spellId:"darkness",
    sourceId:owner.id,quickActionId:"species-spell:specie-tiefling-eredita-infernale-oscurita",
    session:{casterId:owner.id,slotLevel:2}}});
  t.after(()=>panel.destroy());
  await settle();
  assert.equal(panel.state.session.casterId,owner.id);
  notify({phase:"unavailable"});
  notify({phase:"ready",reason:"scene-switch"});
  await settle();
  assert.equal(panel.state.session.casterId,"");
});

test("A1 · la perdita del tratto dopo apertura non rende gratuito il lancio",async t=>{
  const provider=createProvider(),requests=[];
  const [owner]=await provider.getCasters();
  const old=sdkStub.scene.items.getItems;
  t.after(()=>{sdkStub.scene.items.getItems=old;});
  const card={species:{id:"tiefling"},characterBuild:[{classId:"mago",level:5}],abilityModifiers:{cha:3}};
  Object.assign(owner.metadata[META_KEY],{initiativeCard:card,classFeatureState:{resources:{}}});
  sdkStub.scene.items.getItems=async()=>[owner];
  const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId:"darkness",
    quickActionId:"species-spell:specie-tiefling-eredita-infernale-oscurita",slotSource:"none",
    session:{casterId:owner.id,slotLevel:2,targetIds:[owner.id]}},
    areaExecutor:async command=>{requests.push(command);return {status:"applied",changedIds:[owner.id]};}});
  t.after(()=>panel.destroy());
  await settle();
  assert.deepEqual(panel.state.model.context.slot.options.map(o=>o.value),["2"]);
  delete card.species;
  await requiredNode(root,'[data-primary-action="apply"]').click();
  await settle(14);
  assert.match(panel.state.session.feedback.message,/non più disponibile/);
  assert.equal(requests.length,0);
});

test("R11c · Rinforzi Fatati con e senza slot, verifica al lancio e concentrazione preservata",async t=>{
  const provider=createProvider(),requests=[];
  const [owner]=await provider.getCasters();
  const subclassId="ranger-viandante-fatato",spellId="tasha-evoca-folletto",featureId=subclassId+"-rinforzi-fatati";
  const old=sdkStub.scene.items.getItems;
  sdkStub.player={getRole:async()=>"GM"};
  owner.position={x:0,y:0};
  t.after(()=>{sdkStub.scene.items.getItems=old;delete sdkStub.player;});
  const meta=owner.metadata[META_KEY];
  const card={characterBuild:[{classId:"ranger",level:11,subclassId}],abilityModifiers:{wis:3}};
  Object.assign(meta,{attitude:"pc",initiativeCard:card,classFeatureState:{resources:{}}});
  sdkStub.scene.items.getItems=async ids=>(typeof ids==="function"?ids(owner):ids.includes(owner.id))?[owner]:[];
  const {speciesSpellActionId}=await import("../src/speciesInnateSpellCore.js");
  for (const free of [false,true]) {
    const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId,
      quickActionId:free?speciesSpellActionId(featureId):"",session:{casterId:owner.id,slotLevel:3,targetIds:[owner.id]}},
      lifecycleExecutor:async request=>{requests.push(request);return request.targetIds;}});
    t.after(()=>panel.destroy());
    await settle();
    const cast=async()=>{await requiredNode(root,'[data-primary-action="apply"]').click();await settle(14);};
    const mode=requiredNode(root,"#summon-mode");
    mode.value="manual";
    await mode.emit("change");
    await settle();
    const choose=async()=>{
      const check=requiredNode(root,"#spell-fey-minute");
      assert.equal(check.checked,false);
      check.checked=true;
      await check.emit("change");
      await settle();
      assert.equal(panel.state.contract.spell.concentration,false);
      assert.equal(panel.state.session.durationTurns,10);
    };
    await choose();
    card.characterBuild[0].level=10;
    await cast();
    assert.equal(requests.length,0);
    assert.equal(panel.state.contract.spell.concentration,true);
    card.characterBuild[0].level=11;
    panel.render();
    await settle();
    await choose();
    await cast();
    assert.equal(requests.length,1,panel.state.session.feedback.message);
    const request=requests.pop();
    assert.equal(request.requestedConcentration,false);
    assert.equal(request.turns,10);
    assert.equal(request.extraOperations.some(op=>op.pool?.id===featureId+"-usi"),free);
  }
});

test("R11d · solo il Viandante Velato può scegliere un passeggero per Passo Velato",async t=>{
  for (const level of [14,15]) {
    const provider=createProvider();
    const [owner]=await provider.getCasters();
    owner.metadata[META_KEY].initiativeCard={abilityModifiers:{wis:3},characterBuild:[{classId:"ranger",subclassId:"ranger-viandante-fatato",level}]};
    provider.getTeleportPassengerCandidateIds=async()=>["target-a"];
    const old=sdkStub.scene.items.getItems;
    t.after(()=>{sdkStub.scene.items.getItems=old;});
    sdkStub.scene.items.getItems=async ids=>ids.includes(owner.id)?[owner]:[];
    const broadcast=new FakeBroadcast(),{speciesSpellActionId}=await import("../src/speciesInnateSpellCore.js");
    const featureId="ranger-viandante-fatato-viandante-velato";
    const emit=broadcast.emit.bind(broadcast);
    broadcast.emit=(channel,data)=>emit(channel,data.preview?{...data,preview:{type:"square",dpi:150,
      position:{x:300,y:300},start:{x:225,y:225},end:{x:375,y:375},targetIds:[]}}:data);
    let command;
    const {root,panel}=boot({provider,broadcast,route:{status:"ready",spellId:"misty-step",
      quickActionId:speciesSpellActionId(featureId),session:{casterId:owner.id,slotLevel:2}},
      areaExecutor:async next=>{command=next;return {status:"applied",changedIds:[owner.id,"target-a"]};}});
    t.after(()=>panel.destroy());
    await settle();
    const pick=root.querySelector("#spell-unified-teleport-passenger");
    assert.equal(!!pick,level===15);
    assert.equal(panel.state.session.passengerId,"");
    if (!pick) continue;
    pick.value="target-a";
    await pick.emit("change");
    await settle();
    assert.equal(panel.state.session.passengerId,"target-a");
    const side=requiredNode(root,"#spell-fey-side");
    side.value="s";
    await side.emit("change");
    assert.equal(panel.state.session.castContext.passengerSide,"s");
    await requiredNode(root,'[data-placement-action="required"]').click();
    await settle(5);
    await requiredNode(root,"[data-placement-confirm]").click();
    await settle(8);
    await requiredNode(root,'[data-primary-action="apply"]').click();
    await settle(10);
    assert.equal(command?.teleport?.passengerId,"target-a",panel.state.session.feedback.message);
    assert.equal(command.teleport.passengerSide,"s");
  }
});

test("P6d · il pannello offre l’azione bonus, ricontrolla la trasformazione e spende solo alla conferma",async t=>{
  const provider=createProvider(),requests=[];
  const [owner]=await provider.getCasters();
  const subclassId="paladino-giuramento-degli-antichi",spellId="detect-magic",featureId=subclassId+"-campione-degli-antichi";
  const old=sdkStub.scene.items.getItems,oldState=sdkStub.scene.getMetadata;
  t.after(()=>{sdkStub.scene.items.getItems=old;sdkStub.scene.getMetadata=oldState;});
  const meta=owner.metadata[META_KEY];
  const form={instanceId:"elder",sourceId:owner.id,featureId,startedRound:1,expiresRound:10};
  Object.assign(meta,{attitude:"pc",initiativeCard:{characterBuild:[{classId:"paladino",level:20,subclassId}]},
    classFeatureState:{resources:{},instances:[form]}});
  sdkStub.scene.items.getItems=async ids=>ids.includes(owner.id)?[owner]:[];
  sdkStub.scene.getMetadata=async()=>({[META_KEY.replace("/meta","/state")]:{order:[owner.id],round:1,current:0}});
  const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId,
    session:{casterId:owner.id,slotLevel:1,targetIds:[owner.id]}},
    lifecycleExecutor:async request=>{requests.push(request);return request.targetIds;}});
  t.after(()=>panel.destroy());
  await settle();
  const cast=async()=>{await requiredNode(root,'[data-primary-action="apply"]').click();await settle(14);};
  const choose=async()=>{
    const check=requiredNode(root,"#spell-elder-bonus");
    assert.equal(check.checked,false);
    check.checked=true;
    await check.emit("change");
  };
  await choose();
  assert.ok(!meta.pcAttackState);
  meta.classFeatureState.instances=[];
  await cast();
  assert.equal(requests.length,0);
  meta.classFeatureState.instances=[form];
  panel.render();
  await settle();
  await choose();
  await cast();
  assert.equal(requests.length,1,panel.state.session.feedback.message);
  assert.equal(requests[0].elderCast.patch.fields.pcAttackState.value.monkTurn.bonus,"elder");
  assert.match(requests[0].castCost,/azione bonus/);
});

test("T1 · la conferma di Reazione usata non addebita un talento cambiato nel frattempo",async t=>{
  const provider=createProvider(),requests=[];
  const [owner]=await provider.getCasters();
  const old=sdkStub.scene.items.getItems,oldMeta=sdkStub.scene.getMetadata;
  t.after(()=>{sdkStub.scene.items.getItems=old;sdkStub.scene.getMetadata=oldMeta;});
  const feat={id:"iniziato-alla-magia",choice:{classId:"mago",spellIds:["shield"]}};
  const card={characterBuild:[{classId:"mago",level:5}],abilityModifiers:{int:4},feats:[feat]};
  Object.assign(owner.metadata[META_KEY],{attitude:"pc",initiativeCard:card,
    conditions:{version:2,instances:[{id:"r1",condition:"Reazione usata",active:true}]}});
  sdkStub.scene.getMetadata=async()=>({[ID+"/state"]:{round:2,order:[owner.id,"orc"],current:1}});
  sdkStub.scene.items.getItems=async ids=>ids.includes(owner.id)?[structuredClone(owner)]:[];
  const {speciesSpellActionId}=await import("../src/speciesInnateSpellCore.js");
  let asked=0;
  const {root,panel}=boot({provider,broadcast:new FakeBroadcast(),route:{status:"ready",spellId:"shield",
    quickActionId:speciesSpellActionId("talento-iniziato-alla-magia-incantesimo-shield"),
    session:{casterId:owner.id,slotLevel:1,targetIds:[owner.id]}},
    askCast:()=>{asked++;feat.choice.spellIds=["alarm"];return true;},
    lifecycleExecutor:async request=>{requests.push(request);return request.targetIds;}});
  t.after(()=>panel.destroy());
  await settle();
  await requiredNode(root,'[data-primary-action="apply"]').click();
  await settle(16);
  assert.equal(asked,1,panel.state.session.feedback.message);
  assert.equal(requests.length,0);
  assert.match(panel.state.session.feedback.message,/Talento cambiato/);
});
