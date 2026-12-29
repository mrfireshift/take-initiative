// The others' rolls (docs/PIANO_DADI_ONLINE.md, lot D-4), in the background page of every screen, Online room profile
// only. A roll reaches the other screens through the dice service (diceServiceCore.js: the broadcast on Owlbear, the
// host's server in the VTT with serverDice, which sends a screen its own rolls too); this host keeps it in the session's history (the
// tray's ☰) and replays it in a small 3D window that closes by itself, one after the other. A screen that opens later
// fills the history from the latest roll each player keeps in their player metadata. The GM's hidden roll is never
// sent, and a screen does not replay its own rolls (the tray already showed them).
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { normalizeDiceRollRecord, physicalDiceOf } from "./diceCore.js";
import { diceService } from "./diceService.js";
import { diceBoard, tableScreen } from "#platform";
import { createDiceBoardClient } from "./diceBoardClient.js";
import { boardReplayHere, boardTableUnitPx } from "./diceBoardCore.js";
import {
  DICE_BAR_LEFT,
  DICE_BAR_WIDTH,
  DICE_NOTICE_DONE_CHANNEL,
  diceNoticeLayout,
  diceNoticeQueueWith,
  lastRollsFromParty,
  rememberDiceRoll,
} from "./diceTrayCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectOnlineRoomProfile } from "./options/optionsSelectors.js";

const NOTICE_POPOVER_ID = `${ID}/dice-notice`;
// The notice closes itself when its replay is over; this is the backstop for a page that never says so (a hidden
// Owlbear tab draws no animation frames).
const NOTICE_TIMEOUT_MS = 12000;
let mounted = false;
let active = false;
let stopListeners = [];
let queue = [];
let showing = null;
let showingTimer = null;
let ownConnectionId = "";

async function closeNotice() {
  if (showingTimer !== null) clearTimeout(showingTimer);
  showingTimer = null;
  if (!showing) return;
  showing = null;
  await OBR.popover.close(NOTICE_POPOVER_ID).catch(() => {});
}

async function showNext() {
  if (showing || !active) return;
  const record = queue.shift();
  if (!record) return;
  showing = record.id;
  const height = await OBR.viewport.getHeight().catch(() => 800);
  const layout = diceNoticeLayout(tableScreen(), height);
  try {
    await OBR.popover.open({
      id: NOTICE_POPOVER_ID,
      url: `/dice-notice.html?roll=${encodeURIComponent(JSON.stringify(record))}${layout.scale > 1 ? `&scale=${layout.scale}` : ""}`,
      width: layout.width,
      height: layout.height,
      anchorReference: "POSITION",
      // Bottom left, past Owlbear's tool bar: the zoom controls are on the right. In the VTT, past the dice bar too
      // (TD-15: it stands on the left, from the top).
      anchorPosition: { left: diceBoard() && !tableScreen() ? Math.max(layout.left, DICE_BAR_LEFT + DICE_BAR_WIDTH + 12) : layout.left, top: (Number(height) || 800) - layout.bottom },
      anchorOrigin: { horizontal: "LEFT", vertical: "BOTTOM" },
      transformOrigin: { horizontal: "LEFT", vertical: "BOTTOM" },
      hidePaper: true,
      disableClickAway: true,
      marginThreshold: 8,
    });
  } catch (error) {
    console.warn("[dice-notice] apertura:", error?.message || error);
    showing = null;
    return;
  }
  showingTimer = setTimeout(() => void closeNotice().then(showNext), NOTICE_TIMEOUT_MS);
}

// TD-10 of the VTT: a roll thrown on the map rolls on this window's board at the same place, when the place is in its
// view; else on the board all the same, from the bottom of this view (19/12, boardReplayHere: before, the notice's
// small tray). TD-11: the table's window too (it gets
// the public rolls only): its map is at the miniatures' scale, so the dice have their real size, and it turns with
// the table. A board that cannot show it gives the notice.
let boardClient = null;
function replayOnBoard(record) {
  const board = diceBoard();
  if (!board) return false;
  const table = tableScreen();
  const shown = boardReplayHere(record, board.view(), physicalDiceOf(record).length, table ? boardTableUnitPx(table.pxPerMm) : undefined);
  if (!shown) return false;
  boardClient ??= createDiceBoardClient({ obr: OBR, board });
  if (!boardClient.usable()) return false;
  boardClient.post({ type: "replay", id: record.id, record: shown }, { lost: () => showNotice(record) });
  return true;
}

function showNotice(record) {
  queue = diceNoticeQueueWith(queue, record);
  void showNext();
}

function receiveRoll(raw) {
  const record = normalizeDiceRollRecord(raw);
  if (!record || record.hidden) return;
  rememberDiceRoll(record);
  if (ownConnectionId && record.connectionId === ownConnectionId) return;
  if (!replayOnBoard(record)) showNotice(record);
}

// A screen that opens late: the latest roll of everyone in the room, its own included, in the history only.
async function fillHistoryFromParty() {
  const [players, ownMetadata] = await Promise.all([
    OBR.party.getPlayers().catch(() => []),
    OBR.player.getMetadata().catch(() => ({})),
  ]);
  for (const record of lastRollsFromParty([...players, { metadata: ownMetadata }])) rememberDiceRoll(record);
}

function start() {
  if (active) return;
  active = true;
  stopListeners = [
    diceService.onRoll(receiveRoll),
    // A private Online roll outside the tray has no scene of its own.
    OBR.broadcast.onMessage(ID + "/local-dice-replay", event => {
      const record = normalizeDiceRollRecord(event?.data);
      if (!active || !record?.hidden) return;
      if (!replayOnBoard(record)) showNotice(record);
    }),
    OBR.broadcast.onMessage(DICE_NOTICE_DONE_CHANNEL, (event) => {
      if (event?.data?.id && event.data.id === showing) void closeNotice().then(showNext);
    }),
  ];
  void OBR.player.getConnectionId().then((id) => { ownConnectionId = String(id || ""); }).catch(() => {});
  // TD-3 of the VTT: with the host's dice the tray reads the campaign's history from the server.
  if (!diceService.historyFromServer()) void fillHistoryFromParty().catch(() => {});
}

function stop() {
  if (!active) return;
  active = false;
  for (const unsubscribe of stopListeners) {
    try { unsubscribe?.(); } catch {}
  }
  stopListeners = [];
  queue = [];
  void closeNotice();
}

export function mountDiceRollHost(service = runtimeOptionsService) {
  if (mounted) return;
  mounted = true;
  void startRuntimeOptions().then(() => {
    service.subscribe(selectOnlineRoomProfile, (online) => (online === true ? start() : stop()));
  }).catch((error) => console.warn("[dice-roll-host] avvio:", error?.message || error));
}
