// The expanded tracker's movement panel (18/11, the user's layout X; one row shorter since 28/11): the name, the mode and
// the metres on the first row; Scatto, Bonus, the lock and the reset on the second (the GM's); the bar last. The second
// row's controls 26px tall, the mode's menu 22px, the texts never below 10px, a smaller padding; for the players the mode
// is plain text beside the name, and the second row is not there.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tracker = readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
const block = tracker.slice(tracker.indexOf("const movementReadout = document.createElement(\"div\");"), tracker.indexOf("function renderMovementReadoutMeta("));
const style = (name) => block.slice(block.indexOf(`Object.assign(${name}.style, {`), block.indexOf("});", block.indexOf(`Object.assign(${name}.style, {`)));

test("name, mode and metres, then the allowance with lock and reset, and the bar last", () => {
  assert.ok(block.includes("movementReadoutHead.append(movementReadoutValue, movementModeChip, movementReadoutMeta);"));
  assert.ok(block.includes("movementReadoutLine.append(movementCompactLimitControl);"));
  assert.ok(block.includes("movementDetails.append(movementDashStepper.wrap, movementBonusStepper.wrap, movementLimitControl, movementResetButton);"));
  assert.ok(block.includes("movementReadout.append(movementReadoutHead, movementReadoutLine, movementDetails, movementReadoutTrack);"));
  // The second row, the lock and the reset are the GM's.
  assert.ok(block.includes('movementDetails.style.display = IS_GM && !isCompactTrackerLayout() ? "flex" : "none";'));
  assert.ok(block.includes('movementResetButton.style.display = IS_GM && !isCompactTrackerLayout() ? "inline-flex" : "none";'));
  // The compact limit's row is not drawn in the expanded tracker.
  assert.match(tracker, /movementReadoutLine\.style\.justifyContent = "space-between";\s+\/\/[^\n]*\n\s+movementReadoutLine\.style\.display = "none";/);
});

test("the mode as wide as its word beside the metres, the name giving way first, the metres never", () => {
  assert.match(style("movementModeChip"), /flex: "0 0 auto",[\s\S]*height: "22px",/);
  assert.match(style("movementLimitControl"), /width: "26px",\s+height: "26px",/);
  assert.match(style("movementResetButton"), /width: "26px",\s+height: "26px",/);
  assert.match(style("movementReadoutValue"), /flex: "1 1 auto",/);
  assert.match(style("movementReadoutMeta"), /flex: "0 0 auto",\s+\/\/[^\n]*\n\s+marginLeft: "auto",/);
  // Its speed is the metres' "/ 9 m": the mode shows its word.
  assert.ok(tracker.includes("movementModeLabel.textContent = snapshot.activeModeLabel;"));
  const presentation = readFileSync(new URL("../src/initiativeMovementPresentation.js", import.meta.url), "utf8");
  assert.match(presentation, /gridTemplateColumns: "20px minmax\(0, 1fr\) 20px",[\s\S]*padding: "2px",[\s\S]*border: "1px solid/);
});

test("the texts one step smaller, none below 10px; a smaller padding; the mode's menu opens where there is room", () => {
  assert.match(style("movementReadoutValue"), /fontSize: "var\(--obrt-type-body, 12px\)",/);
  assert.match(style("movementReadoutMeters"), /fontSize: "var\(--obrt-type-secondary, 11px\)",/);
  assert.match(style("movementModeChip"), /fontSize: "var\(--obrt-type-caption, 10px\)",/);
  assert.ok(block.includes('stepper.value.style.fontSize = "var(--obrt-type-caption, 10px)";'));
  for (const size of block.matchAll(/fontSize: "(?:var\(--obrt-type-[a-z-]+, )?(\d+(?:\.\d+)?)px/g)) assert.ok(Number(size[1]) >= 10, size[0]);
  assert.match(style("movementReadout"), /gap: "5px",\s+padding: "6px 8px",/);
  assert.match(tracker, /gap: "5px",\s+padding: "6px 8px",\s+borderRadius: "14px",/);
  assert.match(tracker, /padding: selectable \? "0 18px 0 6px" : "0",/);
  assert.match(tracker, /borderWidth: selectable \? "1px" : "0",/);
  assert.match(tracker, /height: selectable \? "22px" : "auto",/);
  assert.match(style("movementReadoutHead"), /fontSize: "var\(--obrt-type-caption, 10px\)",/);
  assert.match(tracker, /const toRight = chip\.left \+ movementModeMenu\.offsetWidth <= panel\.right;/);
});
