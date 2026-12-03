// UI-6 of the VTT (its docs/PIANO_INTERFACCIA.md, UI-D9): a page dragged by its header moves its window while the
// pointer moves, so it stays readable during the whole gesture. Only where the host can move the window ("#platform"
// canDragWindow: the VTT, contract 1.4). On Owlbear nothing changes: the page keeps its HTML5 drag, whose ghost image is
// all Owlbear allows, and the window moves at the end.
// The travel is measured on the screen (screenX/screenY): the page moves with its window, so its own coordinates under
// the pointer stay almost the same. At the end the page does what it did at the end of the HTML5 drag (onEnd), and the
// click that follows the release is swallowed (the extended tracker's handle toggles its side on a click).
import { canDragWindow, claimWindowDrag, dragWindow } from "#platform";

export const LIVE_DRAG_THRESHOLD = 4;

// UI-10 of the VTT (UI-D13 (a), contract 1.7): once a handle is bound, the page tells the host it moves its window
// itself, and the host takes away its own tab over the window. Only once per page; false where nobody takes it.
let claimed = false;
export function claimLiveWindowDrag(view = globalThis.window, platform = { claimWindowDrag }) {
  if (claimed || !view) return claimed;
  claimed = platform.claimWindowDrag(view) === true;
  return claimed;
}

const CONTROLS = "button, input, select, textarea, details, summary, a[href], [contenteditable='true']";

// `root`: where the pointer is listened to. `id`: the popover's id, or a function that reads it at the press.
// `handleFor(target)`: the handle the press is on, or null. A control inside the handle is not a handle (the close
// button of a header); the handle itself may be a button (the tracker's grip).
// Returns the function that unbinds it, or null where the host cannot move the window.
export function bindLiveWindowDrag(root, { id, handleFor, onEnd, platform = { canDragWindow, dragWindow } } = {}) {
  if (!root?.addEventListener || typeof handleFor !== "function" || !platform.canDragWindow()) return null;
  const view = root.ownerDocument?.defaultView ?? globalThis.window ?? null;
  let gesture = null;

  const step = (phase, dx, dy) => platform.dragWindow(gesture.id, { phase, dx, dy });
  const travel = (event) => ({ dx: Number(event.screenX) - gesture.x, dy: Number(event.screenY) - gesture.y });
  const release = () => {
    const ended = gesture;
    gesture = null;
    if (ended?.selectionSaved !== undefined && ended.style) ended.style.userSelect = ended.selectionSaved;
    try { ended?.handle.releasePointerCapture?.(ended.pointerId); } catch {}
  };

  const down = (event) => {
    if (gesture || event.button !== 0 || event.isPrimary === false) return;
    const target = event.target;
    const handle = target ? handleFor(target) : null;
    if (!handle) return;
    const control = target.closest?.(CONTROLS);
    if (control && control !== handle && handle.contains?.(control)) return;
    const windowId = typeof id === "function" ? id() : id;
    if (!windowId || !Number.isFinite(Number(event.screenX)) || !Number.isFinite(Number(event.screenY))) return;
    gesture = {
      id: windowId, handle, pointerId: event.pointerId, x: Number(event.screenX), y: Number(event.screenY), started: false,
    };
    try { handle.setPointerCapture?.(event.pointerId); } catch {}
  };

  const move = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const { dx, dy } = travel(event);
    if (!gesture.started) {
      if (Math.abs(dx) + Math.abs(dy) < LIVE_DRAG_THRESHOLD) return;
      gesture.started = true;
      // No text selected while the window moves.
      const style = root.ownerDocument?.documentElement?.style;
      if (style) {
        gesture.style = style;
        gesture.selectionSaved = style.userSelect;
        style.userSelect = "none";
      }
      step("start", 0, 0);
    }
    event.preventDefault?.();
    step("move", dx, dy);
  };

  const up = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const { started } = gesture;
    const { dx, dy } = travel(event);
    if (started) step("end", dx, dy);
    release();
    if (!started) return;
    // The click of this release is the end of the drag, not a click.
    if (view?.addEventListener) {
      const swallow = (click) => { click.preventDefault(); click.stopImmediatePropagation(); };
      view.addEventListener("click", swallow, { capture: true, once: true });
      view.setTimeout?.(() => view.removeEventListener("click", swallow, { capture: true }), 0);
    }
    onEnd?.(dx, dy);
  };

  const cancel = (event) => {
    if (!gesture || (event.pointerId !== undefined && event.pointerId !== gesture.pointerId)) return;
    if (gesture.started) step("cancel", 0, 0);
    release();
  };

  // The HTML5 drag would take the pointer away (pointercancel): never on a handle bound here.
  const noNativeDrag = (event) => {
    if (event.target && handleFor(event.target)) event.preventDefault();
  };

  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", cancel);
  root.addEventListener("lostpointercapture", cancel);
  root.addEventListener("dragstart", noNativeDrag);
  return () => {
    if (gesture?.started) step("cancel", 0, 0);
    release();
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", up);
    root.removeEventListener("pointercancel", cancel);
    root.removeEventListener("lostpointercapture", cancel);
    root.removeEventListener("dragstart", noNativeDrag);
  };
}
