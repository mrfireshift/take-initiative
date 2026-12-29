import test from "node:test";
import assert from "node:assert/strict";
import { handLayers } from "../src/catalogueHand.js";
import { revisionSample } from "../src/revisionScores.js";
import { catalogueScores } from "../src/catalogueScores.js";
import { terrain, terrainSample } from "../src/catalogueTerrain.js";
import { gestureSample } from "../src/catalogueGestures.js";
import { outsideSample } from "../src/catalogueAmbientStudio.js";
import { formExample } from "../src/catalogueFormsStudio.js";
import {
  EMBERS_MATCHED_CLASS_FEATURE_IDS,
  EMBERS_MATCHED_SPELL_IDS,
  EMBERS_MATCHED_VISUAL_CHANNEL,
  buildMatchedVisualEvent,
  getMatchedSpellVisualDefinition,
  isMatchedClassFeatureVisual,
  matchedVisualEffectIds,
  matchedVisualLayerPlan,
} from "../src/embersMatchedVisualCore.js";

const sampleGeometry = {
  caster: { x: 100, y: 100 },
  targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
  targetIds: ["target-1"],
  preview: {
    type: "circle",
    start: { x: 700, y: 100 },
    end: { x: 1300, y: 100 },
    radius: 600,
    dpi: 150,
  },
  sceneDpi: 150,
};

test("il mapping delle regie e dei trucchetti rimane univoco", () => {
  // Replacing a legacy mapping must not double-count the spell.
  assert.equal(EMBERS_MATCHED_SPELL_IDS.length, 176 + catalogueScores.length - 25);
  assert.equal(new Set(EMBERS_MATCHED_SPELL_IDS).size, EMBERS_MATCHED_SPELL_IDS.length);
  for (const spellId of EMBERS_MATCHED_SPELL_IDS) {
    assert.ok(getMatchedSpellVisualDefinition(spellId), spellId);
  }
});

test("il contratto visuale mantiene il renderer Fireball dedicato", () => {
  const definition = getMatchedSpellVisualDefinition("fireball");
  assert.equal(definition.usesExistingFireballRenderer, true);
  assert.equal(buildMatchedVisualEvent({
    spellId: "fireball",
    ...sampleGeometry,
  }), null);
});

test("Guscio anti-vita mantiene un solo ciclo locale finché è attivo", () => {
  const definition = getMatchedSpellVisualDefinition("antilife-shell");
  assert.equal(definition.visuals.length, 1);
  assert.match(definition.visuals[0].effectId, /^s-protection-shell-A/);
  assert.equal(definition.visuals[0].attachedTo, "caster");
  assert.equal(definition.visuals[0].persistent, true);

  const event = buildMatchedVisualEvent({
    spellId: "antilife-shell",
    eventId: "antilife-shell-cast",
    lifecycleId: "antilife-shell-instance",
    facts: { active: true },
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 150 },
    targetIds: ["caster-1"],
    sceneDpi: 150,
    gridScale: { multiplier: 1.5, unit: "m" },
  });
  assert.equal(event.layers.length, 1);
  assert.equal(event.layers[0].persistent, true);
  assert.deepEqual(event.layers[0].center, { x: 100, y: 100 });
  assert.equal(matchedVisualLayerPlan(event.layers[0], event.dpi).duration, 3600);
});

test("tutte le entry non-Fireball producono almeno un layer WebM con geometria valida", () => {
  for (const spellId of EMBERS_MATCHED_SPELL_IDS.filter((id) => id !== "fireball")) {
    const score = catalogueScores.find(s => s.id === spellId);
    if (score?.hand) {
      const layers = handLayers({ cue:"invoca", handId:"root", center:{x:200,y:200}, dpi:150 });
      assert.deepEqual(layers.map(l=>matchedVisualLayerPlan(l,150).url),["/vfx/s-hand-invoca-A.webm","/vfx/s-hand-vigile-A.webm"]);
      continue;
    }
    const event = buildMatchedVisualEvent({
      spellId,
      eventId: `${spellId}-event`,
      casterId: "caster-1",
      ...sampleGeometry,
      ...(["xanathar-passo-del-tuono", "misty-step", "xanathar-passo-remoto"].includes(spellId) ? { preview: { ...sampleGeometry.preview, origin: { x: 100, y: 100 }, destination: { x: 700, y: 100 } } } : {}),
      ...(catalogueScores.some(s => s.id === spellId) ? { zoneId: "root" } : {}),
      ...(spellId === "xanathar-assorbire-elementi" ? { placementChoice: "freddo" } : {}),
      ...(score?.partial ? { placementChoice:spellId==="control-water"?"flood":"rock-to-mud",
        preview:{ ...sampleGeometry.preview,type:"square" } } : {}),
      ...(spellId === terrain.jet ? { preview:{ ...sampleGeometry.preview,type:"rectangle" } } : {}),
      ...(spellId === terrain.hand ? { preview:{ ...sampleGeometry.preview,start:{x:550,y:100} } } : {}),
      ...(["wind-wall","xanathar-onda-di-marea","xanathar-muro-di-sabbia","color-spray"].includes(spellId)
        ? { preview: { ...sampleGeometry.preview, type: spellId === "color-spray" ? "cone" : "line" } } : {}),
      facts: {
        "phb2014-frusta-di-spine": { outcomes: { "target-1": "hit" } },
        "xanathar-infestazione": { outcomes: { "target-1": "failed" } },
        "chill-touch": { outcomes: { "target-1": "hit" },beacons: { "target-1": "clasp" } },
        "guiding-bolt": { outcomes: { "target-1": "hit" },beacons: { "target-1": "beacon" } },
        "xanathar-rintocco-dei-morti": { outcomes: { "target-1": "passed" } },
        "phb2014-raggio-di-infermita": { outcomes: { "target-1": "passed" } },
        "ray-of-frost": { outcomes: { "target-1": "hit" } },
        "magic-missile": { darts: { "target-1": { count: 3 } } },
        light: { cue: "kindle" },
        "dancing-lights": { lights: { shape:"wisp", slots:[{id:"target-1",i:0}] } },
        "cure-wounds": { healed: ["target-1"] },
        "death-ward": { cue: "consumed" }, "glyph-of-warding": { cue: "fire" },
        "inflict-wounds": { outcomes: { "target-1": "hit" } }, "revivify": { revived: ["target-1"] },
        "lesser-restoration": { cleansed: ["target-1"] }, "xanathar-colpo-dello-zefiro": { cue: "move" },
        "wall-of-ice": { panels: [{ id: "panel-1", index: 1, start: { x: 0, y: 0 }, end: { x: 300, y: 0 } }] }, "storm-of-vengeance": { cue: "hail" },
        "xanathar-controllare-fiamme": { cue: "swell" },
      }[spellId] || (score?.rev && revisionSample(score, "target-1", "caster-1")) || terrainSample(spellId, "target-1") || gestureSample(spellId, "target-1")
        || (score?.summon && { summon: { id: "target-1", form:score.forms[0].id }, cue:"arrival" })
        || outsideSample(spellId, "target-1") || formExample(spellId, "caster-1", ["target-1"]) || (catalogueScores.some(s => s.id === spellId)
        ? { active: true, moved: true, applied: ["target-1"], damaged: ["target-1"], healed: ["target-1"],
          cleared: ["target-1"], outcomes: { "target-1": "failed" } }
        : { outcomes: { "target-1": "failed" }, affected: ["target-1"] }),
    });
    assert.ok(event, spellId);
    assert.equal(event.type, "embers-matched");
    assert.ok(event.layers.length > 0, spellId);
    for (const layer of event.layers) {
      const plan = matchedVisualLayerPlan(layer, event.dpi);
      assert.ok(plan?.url, `${spellId}:${layer.effectId}`);
      assert.ok(plan.scale > 0, `${spellId}:${layer.effectId}`);
    }
  }
});

test("l'area usa il raggio scena e la presa si apre direttamente sul bersaglio", () => {
  const event = buildMatchedVisualEvent({
    spellId: "phb2014-nube-di-pugnali",
    eventId: "cloud-event", casterId:"caster-1", zoneId:"root",
    ...sampleGeometry,
  });
  const plan = matchedVisualLayerPlan(event.layers[0], event.dpi);
  assert.equal(event.layers[0].radius, 75);
  assert.equal(plan.rotation, 0);
  assert.equal(plan.url, "/vfx/s-daggers-nube-A.webm");
  assert.equal(plan.scale*plan.width/160,2);

  const projectile = buildMatchedVisualEvent({
    spellId: "chill-touch",
    casterId: "caster-1", eventId: "bolt-event",facts:{ outcomes:{"target-1":"hit"} },
    ...sampleGeometry,
  });
  const projectilePlan = matchedVisualLayerPlan(projectile.layers[0], projectile.dpi);
  assert.equal(projectilePlan.rotation, 0);
  assert.deepEqual(projectilePlan.position, { x: 700, y: 100 });
});

test("Braccia di Hadar emette un unico gesto dal lanciatore sotto le pedine", () => {
  const event = buildMatchedVisualEvent({
    spellId: "phb2014-braccia-di-hadar",
    eventId: "arms-of-hadar-event",
    lifecycleId: "arms-of-hadar-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 700, y: 700 }, diameter: 150 },
    targets: [{ id: "target-1", center: { x: 1000, y: 700 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 150,
  });

  assert.equal(event.layers.length, 1);
  const [casterLayer] = event.layers;
  assert.equal(casterLayer.anchor,"caster");
  assert.equal(casterLayer.attachedTo,"caster");
  assert.equal(casterLayer.layer,"DRAWING");
  assert.equal(casterLayer.persistent,false);
  assert.deepEqual(casterLayer.center,{x:700,y:700});
  const plan=matchedVisualLayerPlan(casterLayer,event.dpi);
  assert.equal(plan.url,"/vfx/s-echo-hadar-R.webm");
  assert.equal(plan.width,800);
  assert.equal(plan.scale,1);
  assert.equal(plan.duration,80*1000/30);
});

test("i cast self e target costruiscono il lifecycle persistente", () => {
  const self = buildMatchedVisualEvent({
    spellId: "shield",
    eventId: "shield-start",
    lifecycleId: "shield-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 },
    targetIds: [],
    sceneDpi: 100,
  });
  assert.equal(self.mode, "start");
  assert.equal(self.layers.length, 1);
  assert.equal(self.layers[0].effectId, "u-guard-A");
  assert.equal(self.layers[0].persistent, true);
  assert.deepEqual(self.layers[0].center, { x: 100, y: 100 });
  assert.equal(self.layers[0].anchor, "caster");

  const target = buildMatchedVisualEvent({
    spellId: "hunters-mark",
    eventId: "mark-start",
    lifecycleId: "mark-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 150,
  });
  const loop = target.layers.find((layer) => layer.effectId === "v-mark-sign-R");
  assert.equal(loop.persistent, true);
  assert.equal(loop.targetId, "target-1");
});

test("un cast target che include il caster conserva l'ancora sul token", () => {
  const event = buildMatchedVisualEvent({
    spellId: "shield-of-faith",
    eventId: "shield-faith-self-target",
    lifecycleId: "shield-faith-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 },
    targets: [{ id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 }],
    targetIds: ["caster-1"],
    sceneDpi: 100,
  });
  const loop = event.layers.find((layer) => layer.effectId === "shieldFaithLoop");
  assert.equal(loop.targetId, "caster-1");
  assert.deepEqual(loop.center, { x: 100, y: 100 });
  assert.equal(loop.persistent, true);
  assert.equal(loop.attachedTo, "target");
});

test("un cast self senza targetIds aggancia comunque il loop al caster", () => {
  const event = buildMatchedVisualEvent({
    spellId: "shield-of-faith",
    eventId: "shield-faith-self-empty-targets",
    lifecycleId: "shield-faith-self-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 },
    targetIds: [],
    sceneDpi: 100,
  });
  const loop = event.layers.find((layer) => layer.effectId === "shieldFaithLoop");
  assert.equal(loop.targetId, "caster-1");
  assert.deepEqual(loop.center, { x: 100, y: 100 });
  assert.equal(loop.attachedTo, "target");
});

test("Folata di vento usa una sola animazione persistente con il supporto 14 × 4 e nessun outro dedicato", () => {
  const start = buildMatchedVisualEvent({
    spellId: "gust-of-wind",
    eventId: "gust-of-wind-start",
    lifecycleId: "gust-of-wind-instance", zoneId: "flow",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 150 },
    preview: {
      type: "rectangle",
      start: { x: 100, y: 100 },
      end: { x: 1900, y: 100 },
      widthSquares: 2,
      dpi: 150,
    },
    sceneDpi: 150,
  });

  assert.equal(start.layers.length, 1);
  const [layer] = start.layers;
  assert.equal(layer.effectId, "s-wind-jet-A--gust-of-wind-0");
  assert.equal(layer.persistent, true);
  assert.equal(layer.attachedTo, "zone");
  assert.equal(layer.layer, "DRAWING");
  const plan = matchedVisualLayerPlan(layer, start.dpi);
  assert.equal(plan.url, "/vfx/s-wind-jet-A.webm");
  assert.equal(plan.duration, 2800);
  assert.equal(plan.scale, 1);
  assert.deepEqual(plan.offset,{x:.25,y:.5});
  assert.deepEqual(plan.position, { x: 100, y: 100 });
  assert.equal(plan.rotation, 0);

  const end = buildMatchedVisualEvent({
    spellId: "gust-of-wind",
    eventId: "gust-of-wind-end",
    lifecycleId: "gust-of-wind-instance",
    mode: "end",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 150 },
    preview: start.preview,
    sceneDpi: 150,
  });
  assert.deepEqual(end.layers, []);
});

test("Blocca persone segue il token e chiude il lifecycle senza outro Embers dedicato", () => {
  const start = buildMatchedVisualEvent({
    spellId: "hold-person",
    eventId: "hold-person-start",
    facts: { outcomes: { "target-1": "failed" } },
    lifecycleId: "hold-person-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  const intro = start.layers.find((layer) => layer.effectId === "holdPersonIntro");
  const loop = start.layers.find((layer) => layer.effectId === "holdPersonLoop");
  assert.equal(intro.attachedTo, "target");
  assert.equal(intro.layer, "ATTACHMENT");
  assert.equal(intro.targetId, "target-1");
  assert.equal(intro.persistent, false);
  assert.equal(matchedVisualLayerPlan(intro, start.dpi).duration, 32 * 1000 / 30);
  assert.match(matchedVisualLayerPlan(intro, start.dpi).url, /p-clamp-A\.webm$/);
  assert.equal(loop.attachedTo, "target");
  assert.equal(loop.targetId, "target-1");
  assert.equal(loop.persistent, true);
  assert.equal(loop.layer, "ATTACHMENT");
  assert.match(matchedVisualLayerPlan(loop, start.dpi).url, /p-lock-A\.webm$/);
  assert.equal(matchedVisualLayerPlan(loop, start.dpi).duration, 120 * 1000 / 30, "the hold tightens once every four seconds");

  const definition = getMatchedSpellVisualDefinition("hold-person");
  assert.deepEqual(definition.endVisuals, []);
  const end = buildMatchedVisualEvent({
    spellId: "hold-person",
    eventId: "hold-person-end",
    lifecycleId: "hold-person-instance",
    mode: "end",
    casterId: "caster-1",
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  assert.equal(end.mode, "end");
  assert.deepEqual(end.layers, []);
});

test("Blocca mostri riusa in modo identico il visual lifecycle di Blocca persone", () => {
  const person = getMatchedSpellVisualDefinition("hold-person");
  const monster = getMatchedSpellVisualDefinition("hold-monster");
  assert.deepEqual(monster.visuals, person.visuals);
  assert.deepEqual(monster.endVisuals, person.endVisuals);

  const event = buildMatchedVisualEvent({
    spellId: "hold-monster",
    eventId: "hold-monster-start",
    facts: { outcomes: { "target-1": "failed" } },
    lifecycleId: "hold-monster-instance",
    casterId: "caster-1",
    caster: { id: "caster-1", center: { x: 100, y: 100 }, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  assert.deepEqual(
    event.layers.map((layer) => ({
      effectId: layer.effectId,
      delay: layer.delay,
      persistent: layer.persistent,
      attachedTo: layer.attachedTo,
      layer: layer.layer,
      scale: layer.scale,
      targetId: layer.targetId,
    })),
    [
      {
        effectId: "holdPersonIntro",
        delay: 2 * 1000 / 30,
        persistent: false,
        attachedTo: "target",
        layer: "ATTACHMENT",
        scale: 1,
        targetId: "target-1",
      },
      {
        effectId: "holdPersonLoop",
        delay: 600,
        persistent: true,
        attachedTo: "target",
        layer: "ATTACHMENT",
        scale: 1,
        targetId: "target-1",
      },
    ],
  );
});

test("Guardiani Spirituali usa il raggio dell'aura anche senza preview", () => {
  const event = buildMatchedVisualEvent({
    spellId: "spirit-guardians",
    eventId: "spirit-guardians-aura",
    lifecycleId: "spirit-guardians-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 100 },
    sceneDpi: 100,
    gridScale: { multiplier: 1.5, unit: "m" },
  });
  assert.equal(event.layers.length, 1);
  assert.equal(event.layers[0].radius, 300);
  assert.equal(matchedVisualLayerPlan(event.layers[0], event.dpi).scale, 1);
});

test("Ragnatela usa il lato della preview quadrata, non la diagonale", () => {
  const event = buildMatchedVisualEvent({
    spellId: "web",
    eventId: "web-square-area",
    lifecycleId: "web-instance", zoneId:"root",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 100 },
    preview: {
      type: "square",
      start: { x: 500, y: 500 },
      end: { x: 900, y: 900 },
      dpi: 100,
    },
    sceneDpi: 100,
  });
  assert.equal(event.layers[0].radius, 50);
  assert.equal(matchedVisualLayerPlan(event.layers[0],100).width,800);
  assert.equal(event.layers[0].layer, "DRAWING");
  assert.equal(matchedVisualLayerPlan(event.layers[0], event.dpi).scale, 1);
});

test("Sfera Infuocata aggancia il WebM al root della zona mobile", () => {
  const event = buildMatchedVisualEvent({
    spellId: "flaming-sphere",
    eventId: "flaming-sphere-zone",
    lifecycleId: "flaming-sphere-instance",
    casterId: "caster-1",
    zoneId: "zone-root-1",
    caster: { x: 100, y: 100, diameter: 100 },
    preview: {
      type: "circle",
      start: { x: 700, y: 100 },
      end: { x: 850, y: 100 },
      radius: 75,
      dpi: 100,
    },
    sceneDpi: 100,
  });
  assert.equal(event.zoneId, "zone-root-1");
  assert.deepEqual(event.layers.map((layer) => [layer.persistent, layer.attachedTo, layer.anchor]), [[false, "", "area"], [true, "zone", "area"]]);
});

test("Bagliore Lunare aggancia il loop al root della zona mobile", () => {
  const event = buildMatchedVisualEvent({
    spellId: "moonbeam",
    eventId: "moonbeam-zone",
    lifecycleId: "moonbeam-instance",
    casterId: "caster-1",
    zoneId: "zone-root-1",
    caster: { x: 100, y: 100, diameter: 100 },
    preview: {
      type: "circle",
      start: { x: 700, y: 100 },
      end: { x: 850, y: 100 },
      radius: 75,
      dpi: 100,
    },
    sceneDpi: 100,
  });

  const loop = event.layers.find((layer) => layer.effectId === "v-moonbeam-luna-R");
  assert.ok(loop);
  assert.equal(loop.persistent, true);
  assert.equal(loop.attachedTo, "zone");
  assert.equal(loop.anchor, "area");
});

test("Turbine mette il ciclone sotto i token e lo aggancia al root della zona", () => {
  const event = buildMatchedVisualEvent({
    spellId: "xanathar-turbine",
    eventId: "xanathar-turbine-zone",
    lifecycleId: "xanathar-turbine-instance",
    casterId: "caster-1",
    zoneId: "zone-root-1",
    caster: { x: 100, y: 100, diameter: 100 },
    preview: {
      type: "circle",
      start: { x: 700, y: 100 },
      end: { x: 1000, y: 100 },
      radius: 300,
      dpi: 100,
    },
    sceneDpi: 100,
  });

  const whirlwind = event.layers.find((layer) => layer.effect.asset === "/vfx/s-wind-funnel-A.webm");
  assert.ok(whirlwind);
  assert.equal(whirlwind.persistent, true);
  assert.equal(whirlwind.attachedTo, "zone");
  assert.equal(whirlwind.layer, "DRAWING");
  assert.equal(whirlwind.anchor, "area");
});

test("Muro di Fuoco seleziona una sola geometria e brucia dal lato scelto", () => {
  const line = buildMatchedVisualEvent({
    spellId: "wall-of-fire",
    placementChoice: "line-hot-right",
    eventId: "wall-of-fire-line",
    lifecycleId: "wall-of-fire-line-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 150 },
    preview: {
      type: "line",
      start: { x: 100, y: 100 },
      end: { x: 1300, y: 100 },
      gridOrigin: { x: 0, y: 0 },
      widthSquares: 1,
      widthAnchor: "edge",
      dpi: 100,
    },
    sceneDpi: 100,
  });
  // It catches, then burns: twelve squares long, its base along the middle of its squares, turned to the side that burns.
  assert.deepEqual(line.layers.map((layer) => [layer.effect.asset, layer.persistent, layer.layer, layer.rotation, layer.mirror]), [
    ["/vfx/fire-muro-accensione-A.webm", false, "DRAWING", 180, true], ["/vfx/fire-muro-ciclo-A.webm", true, "DRAWING", 180, true]]);
  assert.equal(line.placementChoice, "line-hot-right");
  assert.deepEqual(line.layers[0].center, { x: 700, y: 150 });
  assert.equal(matchedVisualLayerPlan(line.layers[0], line.dpi).scale, 1);

  const ring = buildMatchedVisualEvent({
    spellId: "wall-of-fire",
    placementChoice: "ring-hot-inside",
    eventId: "wall-of-fire-ring",
    lifecycleId: "wall-of-fire-ring-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 150 },
    preview: {
      type: "circle",
      start: { x: 700, y: 700 },
      end: { x: 1000, y: 700 },
      radius: 300,
      dpi: 100,
    },
    sceneDpi: 100,
  });
  assert.deepEqual(ring.layers.map((layer) => [layer.effect.asset, layer.kind, layer.persistent, layer.layer]), [
    ["/vfx/fire-anello-dentro-accensione-A.webm", "circle", false, "DRAWING"], ["/vfx/fire-anello-dentro-ciclo-A.webm", "circle", true, "DRAWING"]]);
  assert.equal(ring.placementChoice, "ring-hot-inside");
});

test("Sortilegio mostra solo il marchio all'applicazione, senza anticipare il colpo", () => {
  const event = buildMatchedVisualEvent({
    spellId: "phb2014-sortilegio",
    eventId: "hex-lifecycle",
    lifecycleId: "hex-instance",
    facts: { applied: ["target-1"] },
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  assert.equal(event.layers.length, 1);
  const [loop] = event.layers;
  assert.equal(loop.effect.asset, "/vfx/s-necrotic-curse-A.webm");
  assert.equal(loop.persistent, true);
  assert.equal(loop.attachedTo, "target");
  assert.equal(loop.targetId, "target-1");
});

test("il piano visuale conserva attachment e duration override del blueprint Embers", () => {
  const shield = buildMatchedVisualEvent({
    spellId: "shield",
    eventId: "shield-timing",
    lifecycleId: "shield-timing-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    sceneDpi: 100,
  });
  assert.equal(shield.layers[0].attachedTo, "caster");
  assert.equal(matchedVisualLayerPlan(shield.layers[0], shield.dpi).duration, 2400);

  const entangle = buildMatchedVisualEvent({
    spellId: "entangle",
    eventId: "entangle-timing",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    preview: {
      type: "circle",
      start: { x: 100, y: 100 },
      end: { x: 700, y: 100 },
      radius: 600,
      dpi: 150,
    },
    sceneDpi: 150,
  });
  assert.equal(matchedVisualLayerPlan(entangle.layers[0], entangle.dpi).duration, 1400);
  assert.equal(entangle.layers[1].delay, 1400);
});

test("Scudo chiude il guscio senza un secondo filmato", () => {
  const event = buildMatchedVisualEvent({
    spellId: "shield",
    eventId: "shield-end",
    lifecycleId: "shield-instance",
    mode: "end",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    sceneDpi: 100,
  });
  assert.equal(event.mode, "end");
  assert.equal(event.layers.length, 0);
});

test("Esilio apre il portale una volta e inverte la sequenza al rientro", () => {
  const start = buildMatchedVisualEvent({
    spellId: "banishment",
    eventId: "banishment-start",
    facts: { outcomes: { "target-1": "failed" } },
    lifecycleId: "banishment-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  assert.equal(start.layers.length, 1);
  const [gate] = start.layers;
  assert.equal(gate.delay, 2 * 1000 / 30);
  assert.equal(gate.persistent, false);
  assert.equal(gate.effect.asset, "/vfx/p-gate-A.webm");
  assert.equal(gate.attachedTo, "target");
  assert.equal(gate.targetId, "target-1");

  const end = buildMatchedVisualEvent({
    spellId: "banishment",
    eventId: "banishment-end",
    lifecycleId: "banishment-instance",
    mode: "end",
    casterId: "caster-1",
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    targetIds: ["target-1"],
    sceneDpi: 100,
  });
  assert.equal(end.layers.length, 1);
  assert.equal(end.layers[0].effect.asset, "/vfx/out-gate-A.webm");
  assert.equal(end.layers[0].persistent, false);
  assert.equal(matchedVisualLayerPlan(end.layers[0], 100).duration, 47 * 1000 / 30);
  assert.equal(end.layers[0].targetId, "target-1");
  assert.equal(end.layers[0].layer, "ATTACHMENT");
});

test("Scudo della Fede rimuove il loop senza inventare un outro", () => {
  const definition = getMatchedSpellVisualDefinition("shield-of-faith");
  assert.deepEqual(definition.endVisuals, []);
  const event = buildMatchedVisualEvent({
    spellId: "shield-of-faith",
    eventId: "shield-faith-end",
    lifecycleId: "shield-faith-instance",
    mode: "end",
    casterId: "caster-1",
    targetIds: ["target-1"],
    caster: { x: 100, y: 100, diameter: 200 },
    targets: [{ id: "target-1", center: { x: 700, y: 100 }, diameter: 150 }],
    sceneDpi: 100,
  });
  assert.equal(event.mode, "end");
  assert.deepEqual(event.layers, []);
});

test("Ispirazione Bardica Ã¨ registrata come capacitÃ , non come spell", () => {
  // The Cleric's are in clericVisual.test.js, the Paladin's in paladinVisual.test.js, the Barbarian's in barbarianVisual.test.js,
  // the Ranger's in rangerVisual.test.js, the Warlock's in warlockVisual.test.js, the Fighter's in fighterVisual.test.js,
  // the Sorcerer's in sorcererVisual.test.js and the Monk's in monkVisuals.test.js.
  assert.deepEqual(EMBERS_MATCHED_CLASS_FEATURE_IDS.filter((id) => !/^(?:chierico|paladino|barbaro|ranger|warlock|guerriero|stregone|druido|ladro|mago|monaco|talento-adepto-marziale)-/.test(id)), ["bardo-ispirazione-bardica",
    "bardo-collegio-dell-eloquenza-ispirazione-contagiosa", "bardo-collegio-dell-eloquenza-parole-inquietanti",
    "bardo-collegio-dell-incanto-esibizione-estasiante", "bardo-collegio-dell-incanto-manto-di-maesta",
    "bardo-collegio-dell-incanto-maesta-inviolabile", "bardo-collegio-della-creazione-creazione-animata",
    "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo",
    "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-tagliente", "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-mobile",
    "bardo-collegio-dei-sussurri-lame-psichiche", "bardo-collegio-della-sapienza-parole-taglienti",
    "bardo-collegio-dell-incanto-manto-di-ispirazione", "bardo-collegio-dei-sussurri-parole-di-terrore",
    "bardo-collegio-dei-sussurri-conoscenze-dell-ombra", "bardo-collegio-della-creazione-compimento-della-creazione",
    "tecnica-superiore-attacco-minaccioso", "tecnica-superiore-attacco-con-spinta", "tecnica-superiore-attacco-disarmante",
    "tecnica-superiore-attacco-con-spazzata", "tecnica-superiore-incoraggiamento", "tecnica-superiore-parata", "bardo-controfascino",
    "tecnica-superiore-attacco-adescante", "tecnica-superiore-colpo-distraente"]);
  assert.equal(isMatchedClassFeatureVisual("bardo-ispirazione-bardica"), true);
  assert.equal(EMBERS_MATCHED_VISUAL_CHANNEL, "com.thebigpicture.initiative/embers-matched-visual");
});


test("Passo Velato rispetta le due nebbie e le loro durate a 30 fps", () => {
  const event = buildMatchedVisualEvent({
    spellId: "misty-step",
    eventId: "misty-step-vfx",
    lifecycleId: "misty-step-instance",
    casterId: "caster-1",
    caster: { x: 100, y: 100, diameter: 150 },
    facts: { moved: true },
    preview: { start: { x: 700, y: 100 }, origin: { x: 100, y: 100 }, destination: { x: 700, y: 100 }, dpi: 100 },
    sceneDpi: 100,
  });
  const [out, incoming] = event.layers;
  assert.equal(out.delay, 1000 / 30);
  assert.equal(incoming.delay, 400);
  assert.deepEqual(out.center, {x: 100, y: 100});
  assert.deepEqual(incoming.center, {x: 700, y: 100});
  assert.equal(out.oneShot, true);
  assert.equal(incoming.oneShot, true);
  assert.equal(matchedVisualLayerPlan(out, event.dpi).duration, 46000 / 30);
  assert.equal(matchedVisualLayerPlan(incoming, event.dpi).duration, 47000 / 30);
});

const cantripGeometry = {
  casterId: "caster-1",
  caster: { x: 150, y: 150, diameter: 150 },
  targets: [
    { id: "target-1", center: { x: 750, y: 150 }, diameter: 150 },
    { id: "target-2", center: { x: 900, y: 300 }, diameter: 150 },
  ],
  sceneDpi: 150,
};
const cantripEvent = (spellId, targetIds = ["target-1"]) => buildMatchedVisualEvent({ spellId, eventId: `${spellId}-cast`,
  facts: spellId==="chill-touch" ? { outcomes:{"target-1":"hit"},beacons:{"target-1":"clasp"} } : spellId==="phb2014-frusta-di-spine" ? {outcomes:{"target-1":"hit"}} : ["xanathar-parola-radiosa", "tasha-scheggia-della-mente","xanathar-infestazione"].includes(spellId) ? { applied: targetIds, outcomes: Object.fromEntries(targetIds.map(id => [id, "failed"])) } : {},
  lifecycleId: `${spellId}-cast:spell`, ...cantripGeometry, targets: cantripGeometry.targets.filter((entry) => targetIds.includes(entry.id)), targetIds });

test("i trucchetti della console usano le edizioni locali approvate", () => {
  const urls = (spellId, targetIds) => cantripEvent(spellId, targetIds).layers.map((layer) => matchedVisualLayerPlan(layer, 150).url.split("/").pop());
  assert.deepEqual(urls("chill-touch"), ["s-echo-reach-R.webm", "s-echo-clasp-R.webm"]);
  assert.deepEqual(urls("produce-flame"), ["fire-mano-accensione-A.webm", "fire-mano-ciclo-A.webm"]);
  assert.deepEqual(urls("poison-spray"), ["s-thorn-spray-A.webm"]);
  for (const spellId of ["shocking-grasp", "phb2014-frusta-di-spine", "vicious-mockery", "xanathar-infestazione",
    "tasha-scheggia-della-mente", "xanathar-parola-radiosa", "tasha-turbine-di-spade"]) {
    const prefix = spellId === "shocking-grasp" ? "/vfx/u-" : spellId === "vicious-mockery" ? "/vfx/b-" : spellId === "xanathar-parola-radiosa" ? "/vfx/p-" : spellId === "tasha-scheggia-della-mente" ? "/vfx/s-" : "/vfx/s-thorn-";
    assert.ok(cantripEvent(spellId).layers.every((layer) => matchedVisualLayerPlan(layer, 150)?.url.startsWith(prefix)), spellId);
  }
});

test("i loop dei trucchetti con pill restano attaccati al bersaglio; gli altri sono one-shot", () => {
  const loops = (spellId) => cantripEvent(spellId).layers.filter((layer) => layer.persistent).map((layer) => [layer.effectId, layer.attachedTo]);
  assert.deepEqual(loops("chill-touch"), [["s-echo-clasp-R--chill-touch-1", "target"]]);
  assert.deepEqual(loops("shocking-grasp"), []);
  assert.deepEqual(loops("vicious-mockery"), []);
  assert.deepEqual(loops("tasha-scheggia-della-mente"), [["s-psychic-fault-B--tasha-scheggia-della-mente-1", "target"]]);
  assert.deepEqual(loops("produce-flame"), [["e-produce-flame-1", "caster"]]);
  for (const spellId of ["phb2014-frusta-di-spine", "poison-spray",
    "xanathar-infestazione", "xanathar-parola-radiosa", "tasha-turbine-di-spade"]) {
    assert.deepEqual(loops(spellId), [], spellId);
  }
});

test("Lama Verdefiamma: fiamma sul bersaglio, salto dal bersaglio alla seconda creatura, fiamma sulla seconda", () => {
  const event = cantripEvent("tasha-lama-verdefiamma", ["target-1", "target-2"]);
  assert.deepEqual(event.layers.map((layer) => [layer.kind, layer.effectId, layer.targetId, layer.delay]), [
    ["circle", "e-tasha-lama-verdefiamma-0", "target-1", 0],
    ["target", "e-tasha-lama-verdefiamma-1", "target-2", 300],
    ["circle", "e-tasha-lama-verdefiamma-2", "target-2", 600],
  ]);
  assert.deepEqual(event.layers[1].source, { x: 750, y: 150 }, "the leap starts at the target, never at the caster");
  assert.deepEqual(cantripEvent("tasha-lama-verdefiamma").layers.map((layer) => layer.targetId), ["target-1"],
    "without a second creature: only the flame on the target");
});

test("le emanazioni di 1,5 m coprono il quadrato dell'incantatore e gli otto intorno", () => {
  for (const spellId of ["tasha-turbine-di-spade", "xanathar-parola-radiosa"]) {
    const caster = cantripEvent(spellId).layers.find((layer) => layer.anchor === "caster");
    assert.deepEqual(caster.center, { x: 150, y: 150 }, spellId);
    if (spellId==="tasha-turbine-di-spade") {
      // R1 has a quarter-square of margin on each side of the three-square field.
      // Its source is already sized in scene units. A 3x scale would triple it.
      const plan=matchedVisualLayerPlan(caster,150);
      assert.equal(plan.url,"/vfx/s-thorn-blades-B.webm");
      assert.equal(plan.scale*plan.width/caster.effect.dpi-.5,3);
    } else assert.equal(caster.radius,225);
  }
  assert.deepEqual(cantripEvent("xanathar-parola-radiosa", ["target-1", "target-2"]).layers.filter((layer) => layer.anchor === "target")
    .map((layer) => [layer.targetId, layer.delay]), [["target-1", 7 * 1000 / 30], ["target-2", 7 * 1000 / 30]], "the radiance on every creature chosen");
});

