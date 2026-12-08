import test from "node:test";
import assert from "node:assert/strict";
import { registerInPageMenu } from "../src/inPageMenus.js";

// A page as the helper sees it: a document and its window, and elements that know what they hold.
function page() {
  const win = new EventTarget();
  const doc = new EventTarget();
  doc.defaultView = win;
  return { win, doc };
}
function box() {
  const self = { closest: () => null };
  const node = { contains: (target) => target === self || target === node, self };
  return node;
}
function press(doc, target) {
  const event = new Event("pointerdown");
  Object.defineProperty(event, "target", { value: target });
  doc.dispatchEvent(event);
}
function menu(doc, inside) {
  const state = { open: false, closes: [] };
  registerInPageMenu({ doc, inside, isOpen: () => state.open, close: (options) => { state.open = false; state.closes.push(options ?? null); } });
  return state;
}

test("MN-3: a press outside closes the menu, a press inside keeps it", () => {
  const { doc } = page();
  const button = box(), list = box();
  const state = menu(doc, [button, list]);
  state.open = true;
  press(doc, list.self);
  assert.equal(state.open, true);
  press(doc, button.self);
  assert.equal(state.open, true);
  press(doc, box().self);
  assert.equal(state.open, false);
});

test("MN-3: a press on another menu's button closes the one open", () => {
  const { doc } = page();
  const a = box(), b = box();
  const first = menu(doc, [a]), second = menu(doc, [b]);
  first.open = true;
  press(doc, b.self);
  assert.equal(first.open, false);
  assert.equal(second.closes.length, 0);
});

// The page's own keys do not see it: stopped at the window's capture, it reaches neither the document nor the window's
// bubbling (a plain EventTarget here has no path, so only the stop is checked).
test("MN-3: Escape closes only the menu, with the focus back", () => {
  const { win, doc } = page();
  const state = menu(doc, [box()]);
  state.open = true;
  const escape = new Event("keydown", { cancelable: true });
  escape.key = "Escape";
  let stopped = false;
  escape.stopPropagation = () => { stopped = true; };
  win.dispatchEvent(escape);
  assert.equal(stopped, true);
  assert.equal(state.open, false);
  assert.deepEqual(state.closes, [{ focus: true }]);
  assert.equal(escape.defaultPrevented, true);
  // With no menu open, Escape is the page's.
  const again = new Event("keydown", { cancelable: true });
  again.key = "Escape";
  win.dispatchEvent(again);
  assert.equal(again.defaultPrevented, false);
});

test("MN-3: the page losing the focus closes its menus", () => {
  const { win, doc } = page();
  const state = menu(doc, [box()]);
  state.open = true;
  win.dispatchEvent(new Event("blur"));
  assert.equal(state.open, false);
});

test("MN-3: selectors are read at each press; a document without a window registers nothing", () => {
  const { doc } = page();
  const inMenu = { closest: (selector) => (selector === "#menu" ? {} : null) };
  const state = menu(doc, ["#menu"]);
  state.open = true;
  press(doc, inMenu);
  assert.equal(state.open, true);
  press(doc, { closest: () => null });
  assert.equal(state.open, false);
  const fake = new EventTarget();
  assert.equal(typeof registerInPageMenu({ doc: fake, inside: [], isOpen: () => true, close: () => {} }), "function");
});
