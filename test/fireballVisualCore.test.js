import test from "node:test";
import assert from "node:assert/strict";
import {
  FIREBALL_VISUAL_CHANNEL,
  FIREBALL_VISUAL_EVENT_TYPE,
  buildFireballVisualEvent,
  fireballVideoPlan,
  fireballLocalVisualLayers,
  fireballRadiusFromPreview,
} from "../src/fireballVisualCore.js";

test("costruisce un evento visuale neutro senza dipendere da Embers", () => {
  const event = buildFireballVisualEvent({
    preview: {
      start: { x: 100, y: 200 },
      end: { x: 6850, y: 200 },
      radius: 600,
      dpi: 150,
    },
    casterId: "caster-1",
    eventId: "spell-1",
  });

  assert.equal(FIREBALL_VISUAL_CHANNEL, "com.thebigpicture.initiative/fireball-visual");
  assert.deepEqual(event, {
    type: FIREBALL_VISUAL_EVENT_TYPE,
    eventId: "spell-1",
    center: { x: 100, y: 200 },
    radius: 600,
    dpi: 150,
    casterId: "caster-1",
  });
  assert.equal(fireballRadiusFromPreview(event), 600);
});

test("il fallback conserva il raggio reale e crea livelli animabili", () => {
  const layers = fireballLocalVisualLayers({ radius: 600, dpi: 150 });
  assert.equal(layers.length, 4);
  assert.equal(layers[0].radius, 600);
  assert.equal(layers[0].shape, "circle");
  assert.equal(layers[1].radius, 504);
  assert.equal(layers[1].shape, "blob");
  assert.equal(layers[2].radius, 300);
  assert.equal(layers[2].shape, "blob");
  assert.equal(layers[3].shape, "rays");
});

test("scarta un evento visuale senza centro o raggio", () => {
  assert.equal(buildFireballVisualEvent({
    preview: { start: { x: 0, y: 0 }, radius: 0, dpi: 150 },
  }), null);
});

test("il raggio parte da chi lancia, si allunga solo sul suo verso, e lo scoppio nasce dove finisce", () => {
  const plan = fireballVideoPlan({ center: { x: 1000, y: 500 }, source: { x: 400, y: 500 }, radius: 600, dpi: 150 });
  assert.equal(Math.round(plan.explosionDelay * 30 / 1000), 17, "the explosion starts on the ray's seventeenth frame");
  assert.deepEqual([plan.beam.url, plan.beam.position, plan.beam.rotation], ["/vfx/fire-palla-raggio-A.webm", { x: 400, y: 500 }, 0]);
  // Four squares of the ray's twelve; its width stays its own.
  assert.ok(Math.abs(plan.beam.scale.x - 4 / 12) < 1e-9);
  assert.equal(plan.beam.scale.y, 1);
  assert.deepEqual([plan.explosion.url, plan.explosion.position, plan.explosion.scale], ["/vfx/fire-palla-scoppio-A.webm", { x: 1000, y: 500 }, { x: 1, y: 1 }]);
  assert.deepEqual([plan.beam, plan.explosion].map(({ duration }) => Math.round(duration)), [1000, 1533]);
  for (const { url, offset, height, dpi } of [plan.beam]) assert.equal(offset.x * height, dpi, `${url}: one square before its start`);
  const here = fireballVideoPlan({ center: { x: 400, y: 500 }, radius: 600, dpi: 150 });
  assert.deepEqual([here.beam, here.explosionDelay], [null, 0]);
});
