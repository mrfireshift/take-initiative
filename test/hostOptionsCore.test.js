// UR-12 of the VTT (its docs/STUDIO_REVISIONE_UI.md, UR-D5 (a)): what Take Initiative offers the VTT's «Opzioni».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as platform from "#platform";
import { HOST_OPTION_ENTRIES, TRACKER_SCALE_SETTING_ID, trackerScaleSetting, withGmTrackerScale } from "../src/hostOptionsCore.js";
import { TRACKER_SCALE_CHOICES } from "../src/trackerScaleCore.js";
import { COMPACT_ADMIN_MENU_ACTIONS } from "../src/menuPopoverProtocolCore.js";
import { resolveCompactAdminMenuAction } from "../src/initiativeMenuActionsCore.js";

test("the entries are «Take Initiative» and «Dati», in this order", () => {
  assert.deepEqual(HOST_OPTION_ENTRIES.map((entry) => [entry.id, entry.label]), [["take-initiative", "Take Initiative"], ["dati", "Dati"]]);
});

test("the tracker's size: the scale's choices, the value among them, normalized", () => {
  const setting = trackerScaleSetting(1.25);
  assert.equal(setting.id, TRACKER_SCALE_SETTING_ID);
  assert.equal(setting.label, "Dimensione tracker");
  assert.equal(setting.value, 1.25);
  assert.deepEqual(setting.choices, [...TRACKER_SCALE_CHOICES]);
  const between = trackerScaleSetting(1.3);
  assert.equal(between.value, 1.3);
  assert.deepEqual(between.choices, [0.5, 0.75, 1, 1.25, 1.3, 1.5, 1.75, 2]);
  assert.equal(trackerScaleSetting("x").value, 1);
  assert.equal(trackerScaleSetting(9).value, 2);
});

test("the GM's tracker size goes to the local options, the rest kept", () => {
  const local = { layout: "classic", tracker: { scale: 1, followActiveTurn: true } };
  assert.deepEqual(withGmTrackerScale(local, 1.5), { layout: "classic", tracker: { scale: 1.5, followActiveTurn: true } });
  assert.deepEqual(local.tracker.scale, 1);
  assert.deepEqual(withGmTrackerScale(null, 0.75), { tracker: { scale: 0.75 } });
});

test("«Dati» is an action of the tracker's \"…\" menu, after «Opzioni»", () => {
  const at = COMPACT_ADMIN_MENU_ACTIONS.indexOf("data-center");
  assert.equal(COMPACT_ADMIN_MENU_ACTIONS[at - 1], "options");
  assert.deepEqual(resolveCompactAdminMenuAction({ type: "action", action: "data-center" }), { action: "data-center", selector: "[data-data-center='1']" });
  const menu = readFileSync(new URL("../src/compactAdminMenu.js", import.meta.url), "utf8");
  assert.match(menu, /\{ action: "data-center", label: "Dati", icon: "data-center\.svg" \}/);
});

test("the tracker defers its options to a host that already offers them, including in the compact menu", () => {
  const tracker = readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
  const menu = readFileSync(new URL("../src/compactAdminMenu.js", import.meta.url), "utf8");
  assert.ok(tracker.includes("if (!hasOptionsBtn && !hasHostOptions()) roundHistorySlot.appendChild(optionsPanelButton)"));
  assert.ok(menu.includes('action !== "options" || !hasHostOptions()'));
});

test("outside a host there are no host options: Take Initiative keeps its own", () => {
  assert.equal(platform.hasHostOptions(), false);
  assert.equal(platform.openHostOptions(), false);
  assert.equal(platform.offerHostOptions([]), false);
  assert.equal(platform.offerHostSettings(null), false);
  const options = readFileSync(new URL("../options-modal.html", import.meta.url), "utf8");
  assert.equal(options.match(/data-host-options-elsewhere/g)?.length, 2);
});
