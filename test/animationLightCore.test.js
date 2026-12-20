// AN-2 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md): the light an animation's clip casts in the VTT.
import { test } from "node:test";
import assert from "node:assert/strict";
import { animationLightFor, clipLightColour } from "../src/animationLightCore.js";
import { timingMetadata, ANIMATION_META_KEY } from "../src/animationClockCore.js";
import { matchedVisualAssetUrls } from "../src/embersMatchedVisualCore.js";

const base = "https://assets.example/";

test("the colour comes from the clip's name; darkness, fog, webs and blades cast none", () => {
  assert.equal(clipLightColour(`${base}FireballExplosion_01_Orange_800x800.webm`), "#ff8a3d");
  assert.equal(clipLightColour(`${base}GuidingBolt_01_Regular_BlueYellow_30ft_1600x400.webm`), "#fff1b0");
  assert.equal(clipLightColour(`${base}RayOfFrost_01_Regular_Blue_30ft_1600x400.webm`), "#6fb6ff");
  assert.equal(clipLightColour(`${base}Darkness_01_Green_75OPA_600x600.webm`), null);
  assert.equal(clipLightColour(`${base}Web_01_White_01_75OPA_400x400.webm`), null);
  assert.equal(clipLightColour(`${base}Dagger01_01_Regular_White_30ft_1600x400.webm`), null);
  assert.equal(clipLightColour("/vfx/b-recover-R.webm"), "#9ceaca");
  assert.equal(clipLightColour("/vfx/b-cadence-R.webm"), null);
  assert.equal(clipLightColour("/vfx/fire-palla-scoppio-A.webm"), "#ff9a4a");
  assert.equal(clipLightColour("/vfx/fire-verde-colpo-A.webm"), "#8fe86a");
  assert.equal(clipLightColour("/vfx/fire-scudo-freddo-ciclo-A.webm"), "#8fd0ff");
  for (const name of ["fumo-ciclo", "nube-veli", "luminescenza-bordo", "melf-brace-ciclo"]) assert.equal(clipLightColour(`/vfx/fire-${name}-A.webm`), null, name);
  assert.equal(clipLightColour("/vfx/e-eldritch-blast-A.webm"), "#b07cff");
  assert.equal(clipLightColour(""), null);
});

test("every clip of the matched visuals: a light of a known colour, or none on purpose", () => {
  const lit = matchedVisualAssetUrls().filter((url) => clipLightColour(url));
  assert.equal(lit.length, 35); // Remote clips left after the local families, the elements, fire and Eldritch Blast among them.
  for (const url of lit) assert.match(clipLightColour(url), /^#[0-9a-f]{6}$/);
});

test("a circle lights around its centre, larger than itself; a ray where it lands; a cone along it", () => {
  const circle = animationLightFor({ url: `${base}Fireball_Orange.webm`, kind: "circle", position: { x: 0, y: 0 }, radius: 600, dpi: 150, duration: 4000 });
  assert.equal(circle.radius, 960);
  assert.equal(circle.offset, undefined);
  assert.equal(circle.intensity, 1);
  assert.deepEqual([circle.rise, circle.hold, circle.fall], [120, 1400, 1800]);
  const ray = animationLightFor({ url: `${base}RayOfFrost_01_Regular_Blue.webm`, kind: "target", position: { x: 0, y: 0 }, destination: { x: 900, y: 0 }, dpi: 150 });
  assert.deepEqual(ray.offset, { x: 900, y: 0 });
  assert.equal(ray.radius, 300);
  assert.equal(ray.intensity, 0.6);
  const cone = animationLightFor({ url: `${base}BurningHands_01_Regular_Orange_600x600.webm`, kind: "cone", position: { x: 0, y: 0 }, destination: { x: 0, y: 900 }, dpi: 150 });
  assert.deepEqual(cone.offset, { x: 0, y: 450 });
  assert.equal(cone.radius, 600);
});

test("a lasting area's light is steady and softer", () => {
  const loop = animationLightFor({ url: `${base}WallOfFire_01_Yellow_Ring_75OPA_400x400.webm`, kind: "circle", position: { x: 0, y: 0 }, radius: 300, dpi: 150, loop: true });
  assert.deepEqual([loop.intensity, loop.rise, loop.hold, loop.fall], [0.6, 400, 0, 0]);
});

test("the light goes on the item with its timing, never without the clock", () => {
  const light = { color: "#ffffff", radius: 300 };
  assert.deepEqual(timingMetadata(5000, true, light), { [ANIMATION_META_KEY]: { startAt: 5000, loop: true, light } });
  assert.deepEqual(timingMetadata(null, false, light), {});
});

// AN-3: an area's clip says how the walls stop it; effects on a creature, rays and walls say nothing.
import { animationClipArea } from "../src/areaWallsCore.js";

test("AN-3: an area's clip is cut like the area, the rest is whole", () => {
  assert.deepEqual(animationClipArea({ kind: "circle", anchor: "area" }, "fireball"), { block: "spread" });
  assert.deepEqual(animationClipArea({ kind: "circle", anchor: "caster", radiusCells: 2 }, "xanathar-rombo-di-tuono"), { block: "movement" });
  assert.equal(animationClipArea({ kind: "circle", anchor: "caster" }, "sacred-flame"), null);
  assert.equal(animationClipArea({ kind: "circle", anchor: "caster" }, "shield"), null);
  assert.deepEqual(animationClipArea({ kind: "cone" }, "cone-of-cold"), { block: "movement" });
  assert.equal(animationClipArea({ kind: "circle", anchor: "target" }, "cure-wounds"), null);
  assert.equal(animationClipArea({ kind: "target" }, "fire-bolt"), null);
  assert.equal(animationClipArea({ kind: "wall" }, "wall-of-fire"), null);
  assert.deepEqual(timingMetadata(5000, false, null, { block: "movement" }), { [ANIMATION_META_KEY]: { startAt: 5000, clip: { block: "movement" } } });
});
