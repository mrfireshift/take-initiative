import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCallLightningCloudPreview,
  centeredSquarePlacementBounds,
  completeSpellAreaPlacement,
  constrainedSpellAreaEnd,
  createSpellAreaPlacementSession,
  nearestGridCellCenter,
  nearestGridCellSideCenter,
  nearestGridCorner,
  nearestGridFootprintCenter,
  reviewSpellAreaPlacement,
  spellAreaPlacementParentUnavailable,
  spellAreaGridCells,
  spellAreaRangeCells,
  spellAreaOriginAdjacentToCaster,
  spellCastPointsInRange,
  spellAreaOriginWithinRange,
} from "../src/spellAreaPlacementCore.js";
import {
  getSpellAreaPlacementChoices,
  getSpellAreaRuleById,
  getSpellAreaRuleForPlacement,
} from "../src/spellAreaRules.js";

test("DR9i2 · una sola origine per punti e sagome, anche dopo aver rimosso la prima", () => {
  const pos=x=>({x,y:0});
  const options={dpi:100,scale:{multiplier:1.5,unit:"m"},range:{value:3,unit:"m"},casterOrigin:pos(0),spiritOrigin:pos(400)};
  const check=(x,...previous)=>spellCastPointsInRange({...options,origin:pos(x),previous:previous.map(pos)});
  assert.equal(check(600),true);
  assert.equal(check(601),false);
  assert.equal(check(600,200),true);
  assert.equal(check(600,200,0),false);
  assert.equal(check(0,200,600),false);
  assert.equal(check(0,200),true);
  assert.equal(spellCastPointsInRange({...options,origin:pos(400),spiritOrigin:null}),false);
});

test("il contesto di un cast normale non richiede una zona parent", () => {
  assert.equal(spellAreaPlacementParentUnavailable({
    phase: "cast",
    spellId: "fireball",
  }), false);
  assert.equal(spellAreaPlacementParentUnavailable({
    phase: "cast",
    spellId: "call-lightning",
    parentZoneId: "root-zone",
  }), true);
  assert.equal(spellAreaPlacementParentUnavailable({
    parentZoneId: "root-zone",
  }, { id: "root-zone" }, { type: "circle" }), false);
});

test("converte le misure delle spell nelle scale metriche e imperiali della griglia", () => {
  const radius = { value: 6, unit: "m", measure: "radius" };
  assert.equal(spellAreaGridCells(radius, { multiplier: 1.5, unit: "m" }), 4);
  assert.equal(spellAreaGridCells(radius, { multiplier: 5, unit: "ft" }), 4);
  assert.equal(spellAreaGridCells(null, { multiplier: 1.5, unit: "m" }), 0);
});

test("Invocare il fulmine deriva la nube da 18 m dal punto della scarica", () => {
  const cloud = buildCallLightningCloudPreview({
    type: "circle",
    start: { x: 300, y: 450 },
    end: { x: 450, y: 450 },
    radius: 150,
    dpi: 150,
    gridOrigin: { x: 0, y: 0 },
    targetIds: ["target-1"],
  });

  assert.deepEqual(cloud.start, { x: 300, y: 450 });
  assert.deepEqual(cloud.end, { x: 2100, y: 450 });
  assert.equal(cloud.radius, 1800);
  assert.deepEqual(cloud.targetIds, []);
  assert.equal(buildCallLightningCloudPreview({ type: "line" }), null);
});

test("converte la portata massima in celle senza arrotondarla", () => {
  const range = { value: 18, unit: "m", measure: "range" };
  assert.equal(spellAreaRangeCells(range, { multiplier: 1.5, unit: "m" }), 12);
  // Lot L25 (MP-09): a "5 ft" cell is D&D's 1,5 m square, so 18 m (60 ft) is 12 cells, not 11.8.
  assert.ok(Math.abs(spellAreaRangeCells(range, { multiplier: 5, unit: "ft" }) - 12) < 1e-9);
  assert.equal(spellAreaRangeCells({ value: 2, unit: "m" }, { multiplier: 1.5, unit: "m" }), 2 / 1.5);
  assert.equal(spellAreaRangeCells(null, { multiplier: 1.5, unit: "m" }), 0);
});

test("cerchio e quadrato mantengono la dimensione indipendentemente dal trascinamento", () => {
  assert.deepEqual(constrainedSpellAreaEnd({
    shape: "circle",
    start: { x: 100, y: 100 },
    pointer: { x: 101, y: 500 },
    dpi: 150,
    sizeCells: 4,
  }), { x: 700, y: 100 });
  assert.deepEqual(constrainedSpellAreaEnd({
    shape: "square",
    start: { x: 100, y: 100 },
    pointer: { x: 20, y: 300 },
    dpi: 150,
    sizeCells: 4,
  }), { x: -500, y: 700 });
});

test("coni, linee e rettangoli conservano direzione libera e lunghezza vincolata", () => {
  const cone = constrainedSpellAreaEnd({
    shape: "cone",
    start: { x: 0, y: 0 },
    pointer: { x: 300, y: 100 },
    dpi: 150,
    sizeCells: 3,
  });
  assert.deepEqual(cone, { x: 450, y: 150 });

  const line = constrainedSpellAreaEnd({
    shape: "line",
    start: { x: 0, y: 0 },
    pointer: { x: 3, y: 4 },
    dpi: 10,
    sizeCells: 5,
  });
  assert.deepEqual(line, { x: 30, y: 40 });

  const rectangle = constrainedSpellAreaEnd({
    shape: "rectangle",
    start: { x: 0, y: 0 },
    pointer: { x: 3, y: 4 },
    dpi: 10,
    sizeCells: 12,
  });
  assert.deepEqual(rectangle, { x: 72, y: 96 });

  assert.deepEqual(constrainedSpellAreaEnd({
    shape: "cone",
    start: { x: 20, y: 20 },
    pointer: { x: 20, y: -100 },
    dpi: 10,
    sizeCells: 3,
  }), { x: 20, y: -10 });
});

test("la portata usa la scala reale della griglia", () => {
  const common = {
    casterOrigin: { x: 0, y: 0 },
    range: { value: 18, unit: "m", measure: "range" },
    dpi: 150,
    scale: { multiplier: 1.5, unit: "m" },
  };
  assert.equal(spellAreaOriginWithinRange({
    ...common,
    origin: { x: 1800, y: 0 },
  }), true);
  assert.equal(spellAreaOriginWithinRange({
    ...common,
    origin: { x: 1950, y: 0 },
  }), false);
});

test("l'origine di linee e coni può agganciarsi alla mediana del lato", () => {
  assert.deepEqual(nearestGridCellCenter(
    { x: 200, y: 181 },
    { x: 150, y: 150 },
    150,
  ), {
    position: { x: 225, y: 225 },
    gridOrigin: { x: 150, y: 150 },
  });
  assert.deepEqual(nearestGridCellSideCenter(
    { x: 200, y: 181 },
    { x: 150, y: 150 },
    150,
    { x: -1, y: 0 },
  ), {
    position: { x: 150, y: 225 },
    gridOrigin: { x: 150, y: 150 },
    cellCenter: { x: 225, y: 225 },
  });
});

test("l'origine di un'area quadrata scatta soltanto agli angoli della griglia", () => {
  assert.deepEqual(nearestGridCorner(
    { x: 224, y: 226 },
    { x: 150, y: 150 },
    150,
  ), {
    position: { x: 150, y: 300 },
    gridOrigin: { x: 150, y: 150 },
  });
});

test("il punto di ritorno usa il centro del footprint dispari e il centro geometrico pari", () => {
  const raw = { x: 220, y: 220 };
  const anchor = { x: 0, y: 0 };
  assert.deepEqual(nearestGridFootprintCenter(raw, anchor, 150, {
    widthCells: 1,
    heightCells: 1,
  }).position, { x: 225, y: 225 });
  assert.deepEqual(nearestGridFootprintCenter(raw, anchor, 150, {
    widthCells: 3,
    heightCells: 3,
  }).position, { x: 225, y: 225 });
  assert.deepEqual(nearestGridFootprintCenter(raw, anchor, 150, {
    widthCells: 2,
    heightCells: 2,
  }).position, { x: 150, y: 150 });
  assert.deepEqual(nearestGridFootprintCenter(raw, anchor, 150, {
    widthCells: 4,
    heightCells: 4,
  }).position, { x: 150, y: 150 });
});

test("Porta Dimensionale costruisce il quadrato attorno al centro della casella", () => {
  assert.deepEqual(centeredSquarePlacementBounds(
    { x: 225, y: 225 },
    150,
    1,
  ), {
    position: { x: 225, y: 225 },
    start: { x: 150, y: 150 },
    end: { x: 300, y: 300 },
  });
});

test("accetta soltanto la corona di caselle immediatamente attorno al caster", () => {
  const casterBounds = {
    min: { x: 150, y: 150 },
    max: { x: 300, y: 300 },
  };
  assert.equal(spellAreaOriginAdjacentToCaster({
    origin: { x: 75, y: 225 },
    casterBounds,
    dpi: 150,
  }), true);
  assert.equal(spellAreaOriginAdjacentToCaster({
    origin: { x: 75, y: 75 },
    casterBounds,
    dpi: 150,
  }), true);
  assert.equal(spellAreaOriginAdjacentToCaster({
    origin: { x: 225, y: 225 },
    casterBounds,
    dpi: 150,
  }), false);
  assert.equal(spellAreaOriginAdjacentToCaster({
    origin: { x: -75, y: 225 },
    casterBounds,
    dpi: 150,
  }), false);
});

test("la sessione passa da posizionamento a revisione e conclusione", () => {
  const rule = getSpellAreaRuleById("burning-hands:cast");
  const session = createSpellAreaPlacementSession({
    requestId: "request-1",
    rule,
    casterId: "caster",
    previousToolId: "ruler",
    previousModeId: "ruler-mode",
  });
  assert.equal(session.phase, "placing");
  assert.deepEqual(session.previousTool, {
    id: "ruler",
    modeId: "ruler-mode",
  });

  const review = reviewSpellAreaPlacement(session, {
    type: "cone",
    start: { x: 0, y: 0 },
    end: { x: 450, y: 0 },
    gridOrigin: { x: 0, y: 0 },
    dpi: 150,
    widthSquares: 2,
    targetIds: ["a", "a", "b"],
  });
  assert.equal(review.phase, "review");
  assert.deepEqual(review.preview.targetIds, ["a", "b"]);
  assert.equal(review.preview.widthSquares, 2);
  assert.equal(completeSpellAreaPlacement(review, "confirmed").phase, "confirmed");
});

test("la revisione conserva il raggio reale della sagoma circolare", () => {
  const session = createSpellAreaPlacementSession({
    requestId: "request-fireball",
    rule: getSpellAreaRuleById("fireball:cast"),
  });
  const review = reviewSpellAreaPlacement(session, {
    type: "circle",
    start: { x: 100, y: 100 },
    end: { x: 6850, y: 100 },
    radius: 600,
    gridOrigin: { x: 0, y: 0 },
    dpi: 150,
  });

  assert.equal(review.preview.radius, 600);
});

test("un placement ancorato conserva identità e origine del bersaglio grande", () => {
  const session = createSpellAreaPlacementSession({
    requestId: "request-lightning-anchor",
    rule: getSpellAreaRuleById("phb2014-freccia-folgorante:cast"),
  });
  const review = reviewSpellAreaPlacement(session, {
    type: "circle",
    start: { x: 300, y: 300 },
    end: { x: 750, y: 300 },
    radius: 450,
    gridOrigin: { x: 0, y: 0 },
    dpi: 150,
    anchorTargetId: "large-primary",
    anchorOrigin: { x: 300, y: 300 },
    targetIds: ["large-primary", "nearby"],
  });

  assert.equal(review.phase, "review");
  assert.equal(review.preview.anchorTargetId, "large-primary");
  assert.deepEqual(review.preview.anchorOrigin, { x: 300, y: 300 });
  assert.deepEqual(review.preview.targetIds, ["large-primary", "nearby"]);
});

test("un'area circolare ancorata mantiene il centro anche se il cursore si sposta", () => {
  const anchor = { x: 300, y: 300 };
  const first = constrainedSpellAreaEnd({
    shape: "circle",
    start: anchor,
    pointer: { x: 450, y: 300 },
    dpi: 150,
    sizeCells: 3,
  });
  const second = constrainedSpellAreaEnd({
    shape: "circle",
    start: anchor,
    pointer: { x: 3000, y: 30 },
    dpi: 150,
    sizeCells: 3,
  });

  assert.deepEqual(first, { x: 750, y: 300 });
  assert.deepEqual(second, first);
});

test("la revisione conserva il centro confermato di una pedina magica", () => {
  const rule = getSpellAreaRuleById("spiritual-weapon:board-token");
  const session = createSpellAreaPlacementSession({
    requestId: "request-board-token",
    rule,
    casterId: "caster",
  });
  const review = reviewSpellAreaPlacement(session, {
    type: "square",
    start: { x: 225, y: 375 },
    end: { x: 225, y: 375 },
    position: { x: 225, y: 375 },
    gridOrigin: { x: 0, y: 0 },
    dpi: 150,
  });
  assert.deepEqual(review.preview.position, { x: 225, y: 375 });
});

test("la revisione conserva le posizioni del placement batch di Animare oggetti", () => {
  const rule = getSpellAreaRuleById("animate-objects:board-token");
  const session = createSpellAreaPlacementSession({
    requestId: "request-animated-objects",
    rule,
    casterId: "caster",
  });
  const review = reviewSpellAreaPlacement(session, {
    type: "square",
    start: { x: 0, y: 0 },
    end: { x: 150, y: 0 },
    gridOrigin: { x: 0, y: 0 },
    dpi: 150,
    positions: [
      { objectSize: "tiny", ordinal: 0, position: { x: 75, y: 75 } },
      { objectSize: "large", ordinal: 1, position: { x: 300, y: 300 } },
    ],
  });

  assert.deepEqual(review.preview.positions, [
    { objectSize: "tiny", ordinal: 0, position: { x: 75, y: 75 } },
    { objectSize: "large", ordinal: 1, position: { x: 300, y: 300 } },
  ]);
});

test("non conferma una sessione priva di anteprima", () => {
  const session = createSpellAreaPlacementSession({
    requestId: "request-2",
    rule: getSpellAreaRuleById("fireball:cast"),
  });
  assert.throws(
    () => completeSpellAreaPlacement(session, "confirmed"),
    /placement-preview-required/
  );
  assert.equal(completeSpellAreaPlacement(session, "cancelled").phase, "cancelled");
});

test("Gabbia di forza conserva la variante scelta nella sessione", () => {
  assert.deepEqual(getSpellAreaPlacementChoices("forcecage"), [
    { value: "cage", label: "Gabbia 4×4" },
    { value: "box", label: "Box solida 2×2" },
  ]);
  const boxRule = getSpellAreaRuleForPlacement("forcecage:cast", "box");
  assert.equal(boxRule.geometry.size.value, 3);
  const session = createSpellAreaPlacementSession({
    requestId: "request-forcecage",
    rule: boxRule,
    ruleChoice: "box",
  });
  assert.equal(session.ruleChoice, "box");
  assert.equal(session.shape, "square");
});

test("la revisione conserva le sagome confermate insieme (areaBatch) e senza aree resta invariata", () => {
  const session = createSpellAreaPlacementSession({
    requestId: "request-meteor",
    rule: getSpellAreaRuleById("boss-action-area:circle:40ft"),
  });
  const base = { type: "circle", start: { x: 0, y: 0 }, end: { x: 1200, y: 0 }, radius: 1200, gridOrigin: { x: 0, y: 0 }, dpi: 150 };
  const review = reviewSpellAreaPlacement(session, {
    ...base,
    targetIds: ["a", "b"],
    areas: [
      { start: { x: 0, y: 0 }, end: { x: 1200, y: 0 }, radius: 1200, targetIds: ["a", "a", "b"] },
      { start: { x: 3000, y: 0 }, end: { x: 4200, y: 0 }, radius: 1200, targetIds: [] },
      { start: null, end: { x: 1, y: 1 }, targetIds: ["c"] },
    ],
  });
  assert.deepEqual(review.preview.areas, [
    { start: { x: 0, y: 0 }, end: { x: 1200, y: 0 }, radius: 1200, targetIds: ["a", "b"] },
    { start: { x: 3000, y: 0 }, end: { x: 4200, y: 0 }, radius: 1200, targetIds: [] },
  ]);
  assert.equal("areas" in reviewSpellAreaPlacement(session, { ...base, targetIds: [] }).preview, false);
});
