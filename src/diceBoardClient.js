// What the tray and the others' rolls use to talk to the dice board (TD-10 of the VTT): it opens the board's window
// when it is closed, asks its page whether it is ready, and keeps the messages until it is. The board's page closes its
// window when idle; the next message opens it again.
import { DICE_BOARD_CHANNEL, DICE_BOARD_URL } from "./diceTrayCore.js";

// How often, and for how long, a page not ready yet is asked again.
const HELLO_EVERY_MS = 250;
const HELLO_FOR_MS = 15000;

export function createDiceBoardClient({ obr, board }) {
  let ready = false;
  let waiting = [];
  let asking = null;
  const send = (data) => void obr.broadcast.sendMessage(DICE_BOARD_CHANNEL, data, { destination: "LOCAL" }).catch(() => {});
  const stopListening = obr.broadcast.onMessage(DICE_BOARD_CHANNEL, (event) => {
    if (event?.data?.type !== "ready" || !board.isOpen()) return;
    ready = true;
    clearInterval(asking);
    asking = null;
    for (const data of waiting.splice(0)) send(data);
  });

  // The board open and asked; true when it is ready now.
  function ensure() {
    if (!board.isOpen()) {
      ready = false;
      board.open(DICE_BOARD_URL);
    }
    if (ready) return true;
    if (!asking) {
      const started = Date.now();
      send({ type: "hello" });
      asking = setInterval(() => {
        if (ready || Date.now() - started > HELLO_FOR_MS) {
          clearInterval(asking);
          asking = null;
          if (!ready) waiting = [];
          return;
        }
        send({ type: "hello" });
      }, HELLO_EVERY_MS);
    }
    return false;
  }

  function post(data) {
    if (ensure()) send(data);
    else waiting.push(data);
  }

  return {
    ensure,
    post,
    view: () => board.view(),
    pointOnBoard: (page, point) => board.pointOnBoard(page, point),
    stop() {
      clearInterval(asking);
      stopListening?.();
    },
  };
}
