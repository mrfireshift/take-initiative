import test from "node:test";
import assert from "node:assert/strict";
import { FakeNode } from "../test-support/fakeBossActionsDom.js";
import { askDiscard, askValue, dismissQuestion } from "../src/pluginDialog.js";

function fixture(t) {
  const view = new EventTarget();
  const doc = { createElement: tag => Object.assign(new FakeNode(doc, tag), {
    showModal() { this.open = true; },
    close() { this.open = false; },
    remove() { this.parentNode.removeChild(this); },
    validity: { valid: true },
    select() {},
  }) };
  doc.body = doc.createElement("body");
  const opener = doc.createElement("input");
  opener.isConnected = true;
  opener.focus();
  globalThis.window = view;
  globalThis.document = doc;
  t.after(() => { dismissQuestion(); delete globalThis.window; delete globalThis.document; });
  return { view, doc, opener };
}

test("UR-17a: discard starts on Cancel, Escape restores the opener, a second question cannot take over", async t => {
  const { doc, opener } = fixture(t);
  const draft = askDiscard("Una bozza <in corso>");
  const dialog = doc.body.children[0];
  const [cancel, accept] = dialog.children.at(-1).children;
  assert.equal(doc.activeElement, cancel);
  assert.deepEqual([cancel.textContent, accept.textContent, accept.className], ["Annulla", "Scarta", "danger"]);
  assert.equal(dialog.children[1].textContent, "Una bozza <in corso>");
  assert.equal(await askDiscard("Seconda"), null);
  dialog.onkeydown({ key: "Escape", stopPropagation() {}, preventDefault() {} });
  accept.onclick();
  assert.equal(await draft, null);
  assert.equal(doc.activeElement, opener);
  assert.equal(doc.body.children.length, 0);
});

test("UR-17a: a named preset accepts Enter once, ignores composition, repeat and spaces", async t => {
  const { doc } = fixture(t);
  const result = askValue({ title: "Nuovo preset", action: "Crea", field: { label: "Nome", value: "  " } });
  const dialog = doc.body.children[0];
  const input = doc.activeElement;
  const enter = extra => dialog.onkeydown({ key: "Enter", target: input, stopPropagation() {}, preventDefault() {}, ...extra });
  assert.equal(input.tagName, "INPUT");
  enter({});
  assert.equal(dialog.children.at(-1).children[1].disabled, true);
  input.value = " Aurora ";
  enter({ repeat: true });
  enter({ isComposing: true });
  assert.equal(dialog.open, true);
  enter({});
  enter({});
  assert.equal(await result, "Aurora");
  assert.equal(dialog.open, false);
});

test("UR-17a: close, page change and scene change all cancel without submitting", async t => {
  const { view, doc } = fixture(t);
  for (const close of [() => doc.body.children[0].onclose(), () => view.dispatchEvent(new Event("pagehide")), dismissQuestion]) {
    const pending = askDiscard("Opzioni");
    close();
    assert.equal(await pending, null);
    assert.equal(doc.body.children.length, 0);
  }
});

test("UR-17b: die limits, misses and dismissal are distinct", async t => {
  const { doc } = fixture(t);
  const number = askValue({ title: "Dado", field: { label: "1–6", integer: true, min: 1, max: 6 }, action: "Usa" });
  const button = doc.body.children[0].children.at(-1).children[1];
  for (const value of ["", "0", "7", "1.5", "1e0"]) {
    doc.activeElement.value = value;
    button.onclick();
    assert.equal(button.disabled, true);
  }
  doc.activeElement.value = "6";
  button.onclick();
  assert.equal(await number, "6");
  const hit = askValue({ title: "Morso", alternate: "Mancato", action: "Colpito" });
  doc.body.children[0].children.at(-1).children[1].onclick();
  assert.equal(await hit, false);
});

import { askGame } from "../src/gameQuestion.js";
import { ID } from "../src/constants.js";

test("UR-17b: recheck turn, role, selection, resources and actual targets before resuming", async () => {
  for (const change of ["round", "current", "role", "selection", "resource", "target", "expired", "none"]) {
    const turn = { round: 1, order: ["virtual", "a"], current: 0 };
    const meta = { classFeatureState: { resources: { uses: 2 } } };
    const items = [{ id: "a", name: "Dars", metadata: { [ID + "/meta"]: meta } }, { id: "b" }];
    let role = "GM", selection = ["b"], expired = false;
    const obr = {
      player: { getId: () => "gm", getRole: () => role, getSelection: () => selection },
      scene: { getMetadata: () => ({ [ID + "/state"]: turn }), items: { getItems: () => items } },
    };
    const result = await askGame(obr, { actorId: "a", targetIds: ["b"], checkSelection: true,
      current: () => !expired, ask: ({ subject }) => {
        assert.equal(subject, "Dars");
        if (change === "round") turn.round++;
        if (change === "current") turn.current++;
        if (change === "role") role = "PLAYER";
        if (change === "selection") selection = [];
        if (change === "resource") meta.classFeatureState.resources.uses--;
        if (change === "target") items.pop();
        if (change === "expired") expired = true;
        return true;
      } });
    assert.equal(result, change === "none" ? true : null, change);
  }
});
