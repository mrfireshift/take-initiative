import test from "node:test";
import assert from "node:assert/strict";
import {
  clampPopoverHeight,
  FITTED_POPOVER_LIMITS,
  neededWindowHeight,
  OTHER_POPOVER_LIMITS,
  stackedHeight,
  trackerPopoverLimits,
} from "../src/popoverFitCore.js";

const ID = "com.thebigpicture.initiative";

test("Conditions, Spells, the effects console and the card sheet may grow to 760; the others stop at 560", () => {
  for (const name of ["effects-modal", "spells-modal", "quick-hp-modal", "initiative-card-modal"]) {
    assert.equal(trackerPopoverLimits(`${ID}/${name}`), FITTED_POPOVER_LIMITS, name);
  }
  for (const name of ["options-modal", "history-modal", "party-glance", "reference-modal"]) {
    assert.equal(trackerPopoverLimits(`${ID}/${name}`), OTHER_POPOVER_LIMITS, name);
  }
  assert.equal(trackerPopoverLimits(undefined), OTHER_POPOVER_LIMITS);
});

test("the tracker keeps the asked height within the limits", () => {
  assert.equal(clampPopoverHeight(425, FITTED_POPOVER_LIMITS), 425);
  assert.equal(clampPopoverHeight(200, FITTED_POPOVER_LIMITS), 320);
  assert.equal(clampPopoverHeight(900, FITTED_POPOVER_LIMITS), 760);
  assert.equal(clampPopoverHeight(700, OTHER_POPOVER_LIMITS), 560);
  assert.equal(clampPopoverHeight(334.6, FITTED_POPOVER_LIMITS), 335);
  assert.equal(clampPopoverHeight("nonsense", FITTED_POPOVER_LIMITS), 320);
});

test("an area needs its shown children stacked, the gaps between them, its paddings and borders", () => {
  const children = [
    { height: 141, marginTop: 0, marginBottom: 0 },
    { height: 106, marginTop: 2, marginBottom: 0 },
    { height: 0, marginTop: 2, marginBottom: 0 },
    { height: 83, marginTop: 2, marginBottom: 0 },
  ];
  assert.equal(stackedHeight({ children, gap: 10, paddingTop: 12, paddingBottom: 12 }), 141 + 108 + 85 + 20 + 24);
  assert.equal(stackedHeight({ paddingTop: 10, paddingBottom: 96, borderTop: 1, borderBottom: 1 }), 108);
  assert.equal(stackedHeight(), 0);
});

test("the window needs what lies outside the area plus what the area needs", () => {
  // Conditions on the bench: a 760 window, a 713 area holding 378 of content.
  assert.equal(neededWindowHeight({ windowHeight: 760, areaHeight: 713, areaNeeds: 378 }), 425);
  assert.equal(neededWindowHeight({ windowHeight: 760, areaHeight: 302, areaNeeds: 64.2 }), 523);
});
