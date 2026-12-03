// UI-6 of the VTT: a page dragged by its header moves its window live where the host can (src/liveWindowDrag.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bindLiveWindowDrag, LIVE_DRAG_THRESHOLD } from "../src/liveWindowDrag.js";

// A handle inside a root, with a close button inside the handle; events as the browser sends them while captured.
function setup({ available = true } = {}) {
  const steps = [];
  const ends = [];
  const view = new EventTarget();
  view.setTimeout = (task) => { view.pending = task; };
  const documentElement = { style: { userSelect: "" } };
  const root = new EventTarget();
  root.ownerDocument = { defaultView: view, documentElement };
  const handle = new EventTarget();
  const close = new EventTarget();
  const body = new EventTarget();
  const captured = [];
  handle.setPointerCapture = (id) => captured.push(id);
  handle.releasePointerCapture = () => {};
  handle.contains = (node) => node === handle || node === close;
  handle.closest = (selector) => (selector.includes("button") ? null : handle);
  close.closest = (selector) => (selector.includes("button") ? close : handle);
  body.closest = () => null;
  const platform = {
    canDragWindow: () => available,
    dragWindow: (id, step) => { steps.push([id, step.phase, step.dx, step.dy]); return true; },
  };
  const unbind = bindLiveWindowDrag(root, {
    id: () => "ti/stats",
    handleFor: (target) => (target === handle || target === close ? handle : null),
    onEnd: (dx, dy) => ends.push([dx, dy]),
    platform,
  });
  // Dispatched on the root with the target the browser would give (bubbling from the handle).
  const send = (type, target, fields = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    Object.assign(event, { button: 0, isPrimary: true, pointerId: 1, ...fields });
    root.dispatchEvent(event);
    return event;
  };
  return { steps, ends, view, root, handle, close, body, captured, documentElement, unbind, send };
}

test("UI-6: dragged by its handle, the window follows each step and ends where the pointer was released", () => {
  const { steps, ends, handle, captured, documentElement, send } = setup();
  send("pointerdown", handle, { screenX: 100, screenY: 200 });
  assert.deepEqual(captured, [1]);
  // A tremble under the threshold is still a click.
  send("pointermove", handle, { screenX: 100 + LIVE_DRAG_THRESHOLD - 1, screenY: 200 });
  assert.deepEqual(steps, []);
  const moved = send("pointermove", handle, { screenX: 130, screenY: 210 });
  assert.equal(moved.defaultPrevented, true);
  assert.equal(documentElement.style.userSelect, "none");
  send("pointermove", handle, { screenX: 160, screenY: 190 });
  send("pointerup", handle, { screenX: 161, screenY: 191 });
  assert.deepEqual(steps, [
    ["ti/stats", "start", 0, 0],
    ["ti/stats", "move", 30, 10],
    ["ti/stats", "move", 60, -10],
    ["ti/stats", "end", 61, -9],
  ]);
  // The page does at the end what it did at the end of the HTML5 drag; the selection comes back.
  assert.deepEqual(ends, [[61, -9]]);
  assert.equal(documentElement.style.userSelect, "");
});

test("UI-6: the click after a drag is swallowed; a click without a drag is a click", () => {
  const { view, handle, send, ends } = setup();
  send("pointerdown", handle, { screenX: 0, screenY: 0 });
  send("pointerup", handle, { screenX: 1, screenY: 0 });
  const plain = new Event("click", { cancelable: true });
  view.dispatchEvent(plain);
  assert.equal(plain.defaultPrevented, false);
  assert.deepEqual(ends, []);
  send("pointerdown", handle, { screenX: 0, screenY: 0 });
  send("pointermove", handle, { screenX: 40, screenY: 0 });
  send("pointerup", handle, { screenX: 40, screenY: 0 });
  const after = new Event("click", { cancelable: true });
  view.dispatchEvent(after);
  assert.equal(after.defaultPrevented, true);
  const next = new Event("click", { cancelable: true });
  view.dispatchEvent(next);
  assert.equal(next.defaultPrevented, false);
});

test("UI-6: a cancelled gesture puts the window back; controls and other pointers do not drag", () => {
  const { steps, handle, close, body, send } = setup();
  send("pointerdown", close, { screenX: 0, screenY: 0 });
  send("pointermove", close, { screenX: 50, screenY: 0 });
  send("pointerdown", body, { screenX: 0, screenY: 0 });
  send("pointermove", body, { screenX: 50, screenY: 0 });
  send("pointerdown", handle, { screenX: 0, screenY: 0, button: 2 });
  send("pointermove", handle, { screenX: 50, screenY: 0, button: 2 });
  assert.deepEqual(steps, []);
  send("pointerdown", handle, { screenX: 0, screenY: 0 });
  send("pointermove", handle, { screenX: 0, screenY: 30, pointerId: 2 });
  send("pointermove", handle, { screenX: 0, screenY: 30 });
  send("pointercancel", handle, {});
  assert.deepEqual(steps, [["ti/stats", "start", 0, 0], ["ti/stats", "move", 0, 30], ["ti/stats", "cancel", 0, 0]]);
});

test("UI-6: no HTML5 drag on a bound handle; nothing bound where the host cannot move the window (Owlbear)", () => {
  const { handle, body, send, unbind } = setup();
  assert.equal(send("dragstart", handle).defaultPrevented, true);
  assert.equal(send("dragstart", body).defaultPrevented, false);
  unbind();
  assert.equal(send("dragstart", handle).defaultPrevented, false);
  assert.equal(setup({ available: false }).unbind, null);
});

test("UI-10: the page tells the host once that it moves its window itself; nobody takes it on Owlbear", async () => {
  const { claimLiveWindowDrag } = await import("../src/liveWindowDrag.js?claim");
  const page = {};
  assert.equal(claimLiveWindowDrag(page, { claimWindowDrag: () => false }), false);
  const told = [];
  const host = { claimWindowDrag: (view) => { told.push(view); return true; } };
  assert.equal(claimLiveWindowDrag(page, host), true);
  assert.equal(claimLiveWindowDrag(page, host), true);
  assert.deepEqual(told, [page]);
  assert.equal(claimLiveWindowDrag(null, { claimWindowDrag: () => true }), true);
});

test("UI-10: the platform's claim, mirrored: false on Owlbear and outside the VTT's host", async () => {
  const obr = await import("../src/platform/obr/index.js");
  const vtt = await import("../src/platform/vtt/index.js");
  assert.equal(obr.claimWindowDrag({}), false);
  assert.equal(vtt.claimWindowDrag({}), false);
});
