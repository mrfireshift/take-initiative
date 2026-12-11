import assert from "node:assert/strict";
import test from "node:test";
import { compactRoomOptionsForStorage, normalizeRoomOptions } from "../src/options/optionsNormalize.js";
import { buildOptionsPanelPatches, normalizeOptionsPanelDraft } from "../src/options/optionsPanelCore.js";

// L6-6 of the VTT's docs/PIANO_FASE_5.md (F5-D29 (b)): the decorations' look in the room's options.
test("L6-6: the look is kept within its bounds, in steps of 0.05; the bar's place is under or above", () => {
  const { look } = normalizeRoomOptions({ map: { look: {
    hpBars: { size: 3, opacity: 0.01, place: "left" },
    activeTurnLabel: { size: 1.234, opacity: "0.5" },
    elevationLabels: { size: null },
  } } }).map;
  assert.deepEqual(look.hpBars, { size: 2, opacity: 0.2, place: "below" });
  assert.deepEqual(look.activeTurnLabel, { size: 1.25, opacity: 0.5 });
  assert.deepEqual(look.elevationLabels, { size: 1, opacity: 1 });
  assert.deepEqual(look.effectLabels, { size: 1, opacity: 1 });
});

test("L6-6: as today it is not stored; a change is stored alone", () => {
  assert.equal("map" in compactRoomOptionsForStorage({}), false);
  const stored = compactRoomOptionsForStorage({ map: { look: { hpBars: { place: "above" } } } });
  assert.deepEqual(stored.map, { look: { hpBars: { place: "above" } } });
});

test("L6-6: the Options page's draft carries the look and Salva writes it in the room's map", () => {
  const draft = normalizeOptionsPanelDraft({ room: { look: { effectLabels: { size: 1.5, opacity: 0.8 } } } });
  assert.deepEqual(draft.room.look.effectLabels, { size: 1.5, opacity: 0.8 });
  assert.deepEqual(buildOptionsPanelPatches(draft).room.map.look.effectLabels, { size: 1.5, opacity: 0.8 });
});
