// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md): the arrows of the elevation on a flying token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEVATION_DOWN_BUTTON, ELEVATION_UP_BUTTON, elevationArrowButtons, isTurnOf, nextElevation } from "../src/elevationArrowsCore.js";

test("FQ-2: two arrows on a token that flies, down off on the ground; none for a token that does not", () => {
  assert.deepEqual(elevationArrowButtons({ itemId: "drago", elevation: 0, canFly: true, step: 1.5, unit: "m" }), [
    { id: ELEVATION_UP_BUTTON, item: "drago", icon: "up", title: "Sali 1,5 m" },
    { id: ELEVATION_DOWN_BUTTON, item: "drago", icon: "down", title: "Scendi 1,5 m", disabled: true },
  ]);
  assert.equal(elevationArrowButtons({ itemId: "drago", elevation: 3, canFly: true, step: 1.5, unit: "m" })[1].disabled, undefined);
  assert.equal(elevationArrowButtons({ itemId: "drago", elevation: 0, canFly: true, step: 5, unit: "ft" })[0].title, "Sali 5 ft");
  assert.deepEqual(elevationArrowButtons({ itemId: "orco", elevation: 0, canFly: false, step: 1.5, unit: "m" }), []);
  assert.deepEqual(elevationArrowButtons({ itemId: "", elevation: 0, canFly: true, step: 1.5, unit: "m" }), []);
  assert.deepEqual(elevationArrowButtons({ itemId: "drago", elevation: 0, canFly: true, step: 0, unit: "m" }), []);
});

test("FQ-2: a press moves the elevation by one step, never below the ground", () => {
  assert.equal(nextElevation(0, 1.5, ELEVATION_UP_BUTTON), 1.5);
  assert.equal(nextElevation(4.5, 1.5, ELEVATION_DOWN_BUTTON), 3);
  assert.equal(nextElevation(1, 1.5, ELEVATION_DOWN_BUTTON), 0);
  assert.equal(nextElevation(0, 1.5, ELEVATION_DOWN_BUTTON), 0);
  assert.equal(nextElevation(0.1 + 0.2, 1.5, ELEVATION_UP_BUTTON), 1.8);
  assert.equal(nextElevation("x", 1.5, ELEVATION_UP_BUTTON), 1.5);
  assert.equal(nextElevation(3, 1.5, "altro"), 3);
});

test("FQ-2: the turn's token, also a copy of the same creature in the order", () => {
  const state = { order: ["orco", "drago::p2"], current: 1, round: 2 };
  assert.equal(isTurnOf(state, "drago"), true);
  assert.equal(isTurnOf(state, "orco"), false);
  assert.equal(isTurnOf(null, "drago"), false);
  assert.equal(isTurnOf(state, ""), false);
});
