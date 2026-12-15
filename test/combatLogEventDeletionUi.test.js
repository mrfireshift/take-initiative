import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { transformSync } from "esbuild";
import { FakeNode } from "../test-support/fakeBossActionsDom.js";
import { setIconContent } from "../src/iconGlyph.js";

const source = readFileSync(new URL("../src/history-modal.ts", import.meta.url), "utf8");
const rowSource = source.slice(source.indexOf("function bindRowSelection("), source.indexOf("function undoReadinessLabel("));
const { code } = transformSync(rowSource, { loader: "ts" });

function fixture(askValue = async () => null) {
  const document = { activeElement: null, createElement: (tag) => Object.assign(new FakeNode(document, tag), { style: {} }) };
  const makeRow = runInNewContext(`${code}\nmakeEventRow`, {
    document, askValue,
    Event: class { constructor(type) { this.type = type; } },
    queueMicrotask,
    setIconContent,
    getCombatLogCategoryMeta: () => ({ tone: "#fff", label: "Nota" }),
    formatCombatLogTimestamp: () => "12:00",
    categoryBadge: () => document.createElement("span"),
    appendDetailSections: () => {},
    combatLogUiState: { expandedEvents: new Set() },
    combatLogStorageAction: false,
    combatLogPageLoading: false,
    sceneLifecycle: { isReady: () => true },
    button: (label) => Object.assign(document.createElement("button"), { textContent: label }),
  });
  return { document, makeRow };
}
const nodes = (node) => [node, ...node.children.flatMap(nodes)];
const trash = row => nodes(row).find(node => node.dataset.combatLogControl === "delete-event");

for (const boundary of [false, true]) {
  test(`event deletion uses one modal question even through a panel rebuild (boundary=${boundary})`, async () => {
    let answer;
    const asked = [];
    const { makeRow } = fixture(question => new Promise(resolve => { asked.push(question); answer = resolve; }));
    const event = { id: "chosen-event", title: "Evento", boundary };
    const deleted = [];
    const remove = trash(makeRow(event, async chosen => { deleted.push(chosen.id); }));
    let prevented = false;
    const first = remove.emit("click", { preventDefault() { prevented = true; } });
    assert.ok(prevented, "the trash action does not toggle the event accordion");
    assert.equal(asked[0].subject, event.title);
    assert.equal(asked[0].danger, true);
    await remove.click();
    assert.equal(asked.length, 1);
    answer(null);
    await first;
    assert.deepEqual(deleted, []);
    assert.equal(remove.disabled, false);
    const second = remove.click();
    makeRow({ ...event, id: "other" }, async chosen => deleted.push(chosen.id));
    answer(true);
    await second;
    assert.deepEqual(deleted, [event.id]);
    assert.equal(remove.disabled, false);
  });
}

test("in selection mode a checkbox replaces the trash button and a row click toggles it", async () => {
  const { makeRow } = fixture();
  const event = { id: "picked", title: "Evento" };
  const toggles = [];
  const row = makeRow(event, async () => {}, { active: true, selected: false, onToggle: (chosen, selected) => toggles.push([chosen.id, selected]) });
  assert.equal(nodes(row).some((node) => node.dataset.combatLogControl === "delete-event"), false);
  const checkbox = nodes(row).find((node) => node.dataset.combatLogControl === "select-event");
  assert.equal(checkbox.checked, false);
  const summary = nodes(row).find((node) => node.tagName === "SUMMARY");
  checkbox.dispatchEvent = (changeEvent) => checkbox.emit(changeEvent.type);
  await summary.emit("click", { target: summary });
  assert.equal(checkbox.checked, true);
  assert.deepEqual(toggles, [["picked", true]]);
  assert.equal(row.style.boxShadow.includes("inset"), true, "a selected row is outlined");
});
