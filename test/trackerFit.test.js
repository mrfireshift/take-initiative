// GG-19 of the VTT (contract 1.46): the tracker in a window of any size, in the VTT only.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";
import { applyTrackerFit, FIT_CLASS, FIT_RULES, fitMinimum } from "../src/platform/vtt/trackerFit.js";
import { CONTRACT_MAJOR } from "../src/platform/vtt/hostContractCore.js";

test("GG-19: Owlbear keeps its fixed tracker: no fit in the window, no rules in the page", () => {
  assert.deepEqual(obr.windowFit("compact", 156), {});
  assert.equal(obr.fitTrackerPage({}), false);
});

test("GG-19: the VTT asks for a fitted window only from a host with fitWindows", async () => {
  const previous = globalThis.window;
  try {
    assert.deepEqual(vtt.windowFit("compact", 156), {});
    // The capabilities are read once a host answers: a fresh module for each host.
    const older = await import("../src/platform/vtt/index.js?gg19-older");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.45`, sdk: {}, capabilities: {} } };
    assert.deepEqual(older.windowFit("compact", 156), {});
    assert.equal(older.fitTrackerPage({}), false);
    const fitting = await import("../src/platform/vtt/index.js?gg19-fit");
    globalThis.window = { __tivttHost: { contractVersion: `${CONTRACT_MAJOR}.46`, sdk: {}, capabilities: { fitWindows: true } } };
    assert.deepEqual(fitting.windowFit("compact", 156), { fit: { width: 360, height: 156 } });
    assert.deepEqual(fitting.windowFit("classic", 900), { fit: { width: 320, height: 320 } });
    assert.deepEqual(fitting.windowFit("party"), { fit: { width: 572, height: 320 } });
    assert.deepEqual(fitting.windowFit("data"), { fit: { width: 540, height: 340 } });
    assert.deepEqual(fitting.windowFit("history"), { fit: { width: 420, height: 440 } });
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("GG-19: the smallest window of each view; the compact as tall as it asks, never under 100", () => {
  assert.deepEqual(fitMinimum("compact", 234), { width: 360, height: 234 });
  assert.deepEqual(fitMinimum("compact", 40), { width: 360, height: 100 });
  assert.deepEqual(fitMinimum("compact", undefined), { width: 360, height: 156 });
  assert.deepEqual(fitMinimum("classic"), { width: 320, height: 320 });
});

test("GG-19: the page marks its parts, adds its rules once and the class that turns them on", () => {
  const added = [];
  const classes = new Set();
  const documentRef = {
    documentElement: { classList: { add: (name) => classes.add(name) } },
    head: { appendChild: (node) => added.push(node) },
    getElementById: (id) => added.find((node) => node.id === id) ?? null,
    createElement: () => ({ id: "", textContent: "" }),
  };
  const list = { dataset: {} }, round = { dataset: {} };
  assert.equal(applyTrackerFit(documentRef, { list, round }), true);
  assert.equal(applyTrackerFit(documentRef, { list, round }), true);
  assert.equal(added.length, 1);
  assert.equal(added[0].textContent, FIT_RULES);
  assert.ok(classes.has(FIT_CLASS));
  assert.equal(list.dataset.fitPart, "list");
  assert.equal(round.dataset.fitPart, "round");
  // Every rule needs the class: nothing changes where the page does not add it.
  for (const rule of FIT_RULES.split("}").map((part) => part.trim()).filter(Boolean)) assert.match(rule, new RegExp(`^html\\.${FIT_CLASS} `));
  assert.equal(applyTrackerFit(null, {}), false);
});

test("UR revision of the VTT: the narrow tracker keeps room on both sides of its cards", () => {
  assert.match(FIT_RULES, /\[data-fit-part="track"\] \{ box-sizing: border-box; padding-left: 30px !important; padding-right: 8px !important; \}/);
  assert.match(FIT_RULES, /width: 100% !important; margin-left: 0 !important; margin-right: 0 !important;/);
});

test("UR-14: only the projected tracker is passive, even with a table connected to all three windows", async () => {
  const saved = { window: globalThis.window, document: globalThis.document };
  try {
    for (const role of ["gm", "table", "player"]) {
      const platform = await import("../src/platform/vtt/index.js?ur14-" + role);
      const classes = new Set();
      const styles = new Map();
      globalThis.document = {
        documentElement: { classList: { add: name => classes.add(name) } },
        head: { appendChild: node => styles.set(node.id, node.textContent) },
        getElementById: id => styles.get(id),
        createElement: () => ({}),
      };
      globalThis.window = { __tivttHost: {
        contractVersion: `${CONTRACT_MAJOR}.51`, sdk: {}, capabilities: { fitWindows: true, tableDice: true },
        tableOpen: () => true,
        tableScreen: () => role === "table" ? { pxPerMm: 4, calibrated: false } : null,
      } };
      assert.equal(platform.fitTrackerPage({}), true);
      assert.equal(platform.fitTrackerPage({}), true);
      assert.equal(classes.has("ti-projection"), role === "table");
      assert.equal(!!document.documentElement.inert, role === "table");
      assert.equal(styles.size, 1);
    }
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test("UR-14: effect chips keep their label without a shortcut, also on a new card", () => {
  const previous = globalThis.MutationObserver;
  const attributes = new Map([["role", "button"], ["tabindex", "0"], ["draggable", "true"]]);
  const chip = {
    nodeType: 1, textContent: "Prono", querySelectorAll: () => [],
    getAttribute: name => attributes.get(name), hasAttribute: name => attributes.has(name),
    removeAttribute: name => attributes.delete(name),
  };
  let update;
  try {
    globalThis.MutationObserver = class {
      constructor(fn) { update = fn; }
      observe() {}
    };
    const doc = {
      documentElement: { classList: { add() {} } },
      body: { querySelectorAll: () => [chip] },
      head: { appendChild() {} },
      getElementById: () => null,
      createElement: () => ({}),
    };
    applyTrackerFit(doc, {}, true);
    assert.equal(attributes.size, 0);
    attributes.set("role", "button");
    update([{ type: "childList", addedNodes: [chip] }]);
    assert.equal(attributes.size, 0);
    attributes.set("draggable", "true");
    update([{ type: "attributes", target: chip, addedNodes: [] }]);
    assert.equal(attributes.size, 0);
    assert.equal(chip.textContent, "Prono");
  } finally {
    if (previous === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = previous;
  }
});
