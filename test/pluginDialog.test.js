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
