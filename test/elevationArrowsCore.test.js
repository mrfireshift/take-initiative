// FQ-2 of the VTT (docs/STUDIO_FRECCETTE_QUOTA.md): the arrows of the elevation on a flying token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEVATION_DOWN_BUTTON, ELEVATION_UP_BUTTON, elevationArrowButtons, eventConcerns, flightKey, isTurnOf, nextElevation, selectedTokenId } from "../src/elevationArrowsCore.js";

test("FQ-2: the token the arrows are for, chosen alone", () => {
  assert.equal(selectedTokenId(["drago"]), "drago");
  assert.equal(selectedTokenId(["drago", "orco"]), null);
  assert.equal(selectedTokenId([]), null);
  assert.equal(selectedTokenId(undefined), null);
  assert.equal(selectedTokenId([""]), null);
});

test("FQ-2: only the changes of the chosen token start the work again", () => {
  assert.equal(eventConcerns({ changedIds: ["aura", "drago"] }, "drago"), true);
  assert.equal(eventConcerns({ changedIds: ["aura", "etichetta"] }, "drago"), false);
  assert.equal(eventConcerns({ changedIds: [] }, "drago"), false);
  assert.equal(eventConcerns({}, "drago"), true, "an event that does not say which may concern it");
  assert.equal(eventConcerns({ changedIds: ["drago"] }, null), false);
});

test("FQ-2: the height alone keeps the flying speed's key; the card, the name or the layer change it", () => {
  const META = "ti/meta";
  const drago = { id: "drago", name: "Drago", layer: "CHARACTER", metadata: { [META]: { elevation: 0, initiativeCard: { speed: 12 } } } };
  const key = flightKey(drago, META);
  assert.equal(flightKey({ ...drago, metadata: { [META]: { elevation: 4.5, climbing: true, initiativeCard: { speed: 12 } } } }, META), key);
  assert.notEqual(flightKey({ ...drago, metadata: { [META]: { elevation: 0, initiativeCard: { speed: 12, monster: { speeds: { fly: 24 } } } } } }, META), key);
  assert.notEqual(flightKey({ ...drago, name: "Drago rosso" }, META), key);
  assert.notEqual(flightKey({ ...drago, layer: "PROP" }, META), key);
  // The spells sit under their own key (Fly given to the token).
  assert.notEqual(flightKey({ ...drago, metadata: { ...drago.metadata, "ti/spells": [{ id: "fly" }] } }, META), key);
  assert.equal(flightKey(null, META), "");
});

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
