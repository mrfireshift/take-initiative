// What the tray and the others' rolls use to talk to the dice board (TD-10 of the VTT): it opens the board's window
// when it is closed, asks its page whether it is ready, and keeps the messages until it is. The board's page closes its
// window when idle; the next message opens it again. TD-11: a board that cannot draw (no WebGL, says «broken») or that
// does not answer is not used; the messages kept for it call their `lost` (the tray rolls in the tray, the others' rolls
// show the notice). 19/12: a board only slow to load (a player far from the server) is used as soon as it answers; one
// that cannot draw never again in this page.
import { DICE_BOARD_CHANNEL, DICE_BOARD_URL } from "./diceTrayCore.js";

// How often, and for how long, a page not ready yet is asked again.
const HELLO_EVERY_MS = 250;
const HELLO_FOR_MS = 15000;

// `onBroken`: called once the board is known not to work here (the tray hides its choice). TD-31: `onAgain(id)` when
// a die taken from the map is thrown again from this window, `onRested(id, record)` once that throw is at rest. `onReady`:
// each time the board answers that it is ready.
export function createDiceBoardClient({ obr, board, onBroken = null, onReady = null, onAgain = null, onRested = null }) {
  let ready = false;
  let broken = false;
  // It did not answer in time: not used until it does.
  let late = false;
  let waiting = [];
  let asking = null;
  const loseWaiting = () => {
    for (const entry of waiting.splice(0)) { try { entry.lost?.(); } catch {} }
  };
  const send = (data) => void obr.broadcast.sendMessage(DICE_BOARD_CHANNEL, data, { destination: "LOCAL" }).catch(() => {});
  const stopListening = obr.broadcast.onMessage(DICE_BOARD_CHANNEL, (event) => {
    const type = event?.data?.type;
    if (type === "broken") {
      broken = true;
      ready = false;
      clearInterval(asking);
      asking = null;
      loseWaiting();
      for (const resolve of readyWaiters.splice(0)) resolve(false);
      board.close();
      try { onBroken?.(); } catch {}
      return;
    }
    if (type === "rested" && typeof event.data.id === "string") {
      restWaiters.get(event.data.id)?.();
      restWaiters.delete(event.data.id);
      if (event.data.record) { try { onRested?.(event.data.id, event.data.record); } catch {} }
      return;
    }
    if (type === "again" && typeof event.data.id === "string") {
      try { onAgain?.(event.data.id); } catch {}
      return;
    }
    if (type === "released" && typeof event.data.id === "string") {
      answers.get(event.data.id)?.(event.data);
      answers.delete(event.data.id);
      return;
    }
    if (type !== "ready" || !board.isOpen() || broken) return;
    ready = true;
    late = false;
    clearInterval(asking);
    asking = null;
    for (const entry of waiting.splice(0)) send(entry.data);
    for (const resolve of readyWaiters.splice(0)) resolve(true);
    try { onReady?.(); } catch {}
  });
  const readyWaiters = [];
  // TD-14: the board's answers to a release (the dice's state when let go), by the roll's id.
  const answers = new Map();
  // TD-30: who waits for the dice of a roll to be at rest, by the roll's id.
  const restWaiters = new Map();
  // The board open and asked; true when it is ready now.
  function ensure() {
    if (broken) return false;
    if (!board.isOpen()) {
      ready = false;
      late = false;
      board.open(DICE_BOARD_URL);
    }
    if (ready) return true;
    if (!asking && !late) {
      const started = Date.now();
      send({ type: "hello" });
      asking = setInterval(() => {
        if (ready || Date.now() - started > HELLO_FOR_MS) {
          clearInterval(asking);
          asking = null;
          if (!ready) {
            late = true;
            loseWaiting();
            try { onBroken?.(); } catch {}
          }
          return;
        }
        send({ type: "hello" });
      }, HELLO_EVERY_MS);
    }
    return false;
  }

  // True once the board answers, false after `ms` or if it cannot draw; it opens the board if it is closed.
  function whenReady(ms) {
    if (ensure() && board.isOpen()) return Promise.resolve(true);
    if (broken) return Promise.resolve(false);
    return new Promise((resolve) => {
      readyWaiters.push(resolve);
      setTimeout(() => {
        const at = readyWaiters.indexOf(resolve);
        if (at >= 0) readyWaiters.splice(at, 1);
        resolve(ready && !broken && board.isOpen());
      }, ms);
    });
  }

  // `lost`: called if the board never shows it (it cannot draw, or does not answer).
  function post(data, { lost = null } = {}) {
    if (broken) { lost?.(); return; }
    const now = ensure();
    if (late) { lost?.(); return; }
    if (now) send(data);
    else waiting.push({ data, lost });
  }

  // The board's answer to the release of the roll `id`: { throws, place }, or null after `ms`.
  function released(id, ms = 2000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { answers.delete(id); resolve(null); }, ms);
      answers.set(id, (data) => { clearTimeout(timer); resolve(data); });
    });
  }

  // Resolves once the dice of the roll `id` are at rest on the board (or gone from it), or after `ms` anyway.
  function rested(id, ms = 15000) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => { restWaiters.delete(id); resolve(); }, ms);
      restWaiters.set(id, () => { clearTimeout(timer); resolve(); });
    });
  }

  return {
    ensure,
    whenReady,
    released,
    rested,
    post,
    // Whether the board answers now (the tray throws on it only then; else in the tray).
    ready: () => ready && !broken && board.isOpen(),
    usable: () => !broken && !(late && board.isOpen()),
    view: () => board.view(),
    pointOnBoard: (page, point) => board.pointOnBoard(page, point),
    stop() {
      clearInterval(asking);
      stopListening?.();
    },
  };
}
