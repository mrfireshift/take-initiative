// The dice tray's form (docs/PIANO_DADI_ONLINE.md, lot D-3): the dice buttons edit the formula written in the field,
// and the history of this browser's session. Pure: no SDK, no DOM.
import {
  DICE_ROLL_HISTORY_LIMIT,
  diceRollHistoryWith,
  formatDiceFormula,
  normalizeDiceRollRecord,
  parseDiceFormula,
} from "./diceCore.js";
import { ID } from "./constants.js";

// Lot D-4: a roll goes to the other screens on this channel; the roller's latest one also stays in the roller's
// player metadata, where a screen that opens later reads it (Owlbear Rodeo Dice does the same).
export const DICE_ROLL_CHANNEL = `${ID}/dice/roll`;
export const DICE_NOTICE_DONE_CHANNEL = `${ID}/dice/notice-done`;
export const DICE_LAST_ROLL_KEY = `${ID}/dice/last-roll`;
// The toolbar's 🎲 asks whether the tray is open ("ping") and an open tray answers ("pong"): a remembered state got
// lost whenever the tray closed without a word (diceTrayTool.js).
export const DICE_TRAY_STATE_CHANNEL = `${ID}/dice-tray/state`;
// TD-10 of the VTT: the tray and the others' rolls talk to the dice board's page (dice-board.html), in this window.
export const DICE_BOARD_CHANNEL = `${ID}/dice/board`;
export const DICE_BOARD_URL = "/dice-board.html";
export const DICE_TRAY_POPOVER_ID = `${ID}/dice-tray`;
export const DICE_TRAY_WIDTH = 320;
// TD-12 of the VTT (TD-D16/D17 (a)): the dice bar, where the host has a dice board: a narrow column.
export const DICE_BAR_WIDTH = 112;
// Its place: on the left, under Take Initiative's bar.
export const DICE_BAR_LEFT = 12;

// The tray's height: tall enough for the dice column, never past the viewport.
export function diceTrayHeight(viewportHeight) {
  return Math.max(420, Math.min(680, (Number(viewportHeight) || 800) - 100));
}

const EMPTY = Object.freeze({ ok: true, groups: [], modifier: 0 });

function editable(text) {
  if (!String(text ?? "").trim()) return EMPTY;
  const parsed = parseDiceFormula(text);
  if (parsed.ok) return parsed;
  // A modifier alone ("+3") is not a roll yet, but the buttons can still add dice to it.
  const flat = /^\s*([+-]?\d+)\s*$/.exec(String(text));
  return flat ? { ok: true, groups: [], modifier: Number(flat[1]) } : null;
}

// The formula after a click on a die's button: +1 die, or −1 with a right click. A plain group of that die (no keep,
// added) grows or shrinks; otherwise one is added at the end. A formula the field cannot read stays as it is.
export function formulaWithDie(text, sides, delta = 1) {
  const parsed = editable(text);
  if (!parsed) return String(text ?? "");
  const groups = parsed.groups.map((group) => ({ ...group }));
  const plain = groups.find((group) => group.sides === sides && group.sign > 0 && !group.keep);
  if (plain) plain.count = Math.max(0, plain.count + delta);
  else if (delta > 0) groups.push({ count: delta, sides, sign: 1, keep: null });
  const kept = groups.filter((group) => group.count > 0);
  if (!kept.length) return parsed.modifier ? String(parsed.modifier) : "";
  return formatDiceFormula({ ok: true, groups: kept, modifier: parsed.modifier });
}

// How many dice of each kind the formula throws (the buttons' badges).
export function diceCountsOf(text) {
  const parsed = editable(text);
  const counts = {};
  for (const group of parsed?.groups || []) counts[group.sides] = (counts[group.sides] || 0) + group.count;
  return counts;
}

export const DICE_SESSION_HISTORY_KEY = "com.thebigpicture.initiative/dice-history";

export function readDiceSessionHistory(storage = globalThis.sessionStorage) {
  try {
    const value = JSON.parse(storage?.getItem(DICE_SESSION_HISTORY_KEY) || "[]");
    return Array.isArray(value) ? value.slice(0, DICE_ROLL_HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

export function rememberDiceRoll(record, storage = globalThis.sessionStorage) {
  const next = diceRollHistoryWith(readDiceSessionHistory(storage), record);
  try { storage?.setItem(DICE_SESSION_HISTORY_KEY, JSON.stringify(next)); } catch {}
  return next;
}

// "Mario · Eroe" — who rolled, and the character when one is assigned.
export function diceRollAuthor(record) {
  return [record?.playerName, record?.character].filter(Boolean).join(" · ") || "Tiro";
}

// The tag of a roll not seen by everybody (TD-2 of the VTT): the GM's hidden one, a player's to the GM.
export function diceRollVisibilityLabel(record) {
  return record?.hidden ? "nascosto" : record?.toGm ? "al GM" : record?.toTable ? "al tavolo" : "";
}

// "Mario · Eroe · al GM" — the author with the tag, in the history and in the others' replay window.
export function diceRollHeading(record) {
  const label = diceRollVisibilityLabel(record);
  return label ? `${diceRollAuthor(record)} · ${label}` : diceRollAuthor(record);
}

// The others' roll in its small window (diceRollHost.js), bottom left past Owlbear's tool bar.
export const NOTICE_WIDTH = 220;
export const NOTICE_HEIGHT = 330;
// TD-4 of the VTT: on the table's screen the notice is as wide as a hand (millimetres of the screen, as the GM measured
// it), read from the table's edge; never more than half the screen's height. The table's window turns toward the
// active player (L7): the corner low on the left is in front of them.
const TABLE_NOTICE_MM = 90;
const TABLE_NOTICE_MARGIN_MM = 8;

// The notice's size and place: { width, height, left, scale } in the window's pixels.
export function diceNoticeLayout(screen, viewportHeight) {
  const height = Number(viewportHeight) || 800;
  if (!screen) return { width: NOTICE_WIDTH, height: NOTICE_HEIGHT, left: 72, bottom: 16, scale: 1 };
  const wanted = (TABLE_NOTICE_MM * screen.pxPerMm) / NOTICE_WIDTH;
  const scale = Math.max(1, Math.min(wanted, (height * 0.5) / NOTICE_HEIGHT));
  const margin = Math.round(TABLE_NOTICE_MARGIN_MM * screen.pxPerMm);
  return { width: Math.round(NOTICE_WIDTH * scale), height: Math.round(NOTICE_HEIGHT * scale), left: margin, bottom: margin, scale: Math.round(scale * 100) / 100 };
}

// TD-3 of the VTT: «Tiri della serata», the evening's rolls as text for the GM (the summary of the session). The
// evening is the latest run of rolls with no pause longer than `pauseMs`: an evening past midnight stays one.
export const DICE_EVENING_PAUSE_MS = 6 * 60 * 60 * 1000;

// `rolls` newest first, as the history; the evening's, oldest first.
export function diceEveningRolls(rolls, pauseMs = DICE_EVENING_PAUSE_MS) {
  const list = (Array.isArray(rolls) ? rolls : []).filter((record) => record && Number.isFinite(record.at));
  const evening = [];
  for (const record of list) {
    const later = evening[evening.length - 1];
    if (later && later.at - record.at > pauseMs) break;
    evening.push(record);
  }
  return evening.reverse();
}

const twoDigits = (value) => String(value).padStart(2, "0");

// "Tiri della serata · 12/12/2026" and one line a roll: "21:04  Aria · Lyra · al GM  1d20: 7 · +5 = 12".
export function diceEveningText(rolls, detail) {
  const evening = Array.isArray(rolls) ? rolls : [];
  if (!evening.length) return "";
  const first = new Date(evening[0].at);
  const lines = evening.map((record) => {
    const at = new Date(record.at);
    return `${twoDigits(at.getHours())}:${twoDigits(at.getMinutes())}  ${diceRollHeading(record)}  ${detail(record)}`;
  });
  return [`Tiri della serata · ${twoDigits(first.getDate())}/${twoDigits(first.getMonth() + 1)}/${first.getFullYear()}`, "", ...lines, ""].join("\n");
}

// When a roll of the history was: the hour today, the day and the hour before (TD-3: the campaign's history).
export function diceRollWhen(at, now = Date.now()) {
  const when = new Date(at);
  const hour = `${twoDigits(when.getHours())}:${twoDigits(when.getMinutes())}`;
  return when.toDateString() === new Date(now).toDateString() ? hour : `${twoDigits(when.getDate())}/${twoDigits(when.getMonth() + 1)} ${hour}`;
}

export function diceEveningFileName(rolls) {
  const first = new Date((Array.isArray(rolls) && rolls[0]?.at) || Date.now());
  return `tiri-${first.getFullYear()}-${twoDigits(first.getMonth() + 1)}-${twoDigits(first.getDate())}.txt`;
}

// The latest roll of each player in the room (their player metadata), checked, newest first.
export function lastRollsFromParty(players) {
  return (Array.isArray(players) ? players : [])
    .map((player) => normalizeDiceRollRecord(player?.metadata?.[DICE_LAST_ROLL_KEY]))
    .filter((record) => record && !record.hidden && !record.toGm)
    .sort((left, right) => right.at - left.at);
}

// The character a player plays in this scene (lot O3): the name of a token assigned to them, if any.
export function assignedCharacterName(items, playerId, metaKey = `${ID}/meta`) {
  if (!playerId) return "";
  const token = (Array.isArray(items) ? items : []).find((item) => item?.metadata?.[metaKey]?.assignedPlayer?.id === playerId);
  return String(token?.name || "").trim();
}

// The others' rolls waiting for the replay window: one each, oldest first, the newest few only (a burst of rolls
// would otherwise keep the window open for minutes).
export const DICE_NOTICE_QUEUE_LIMIT = 4;

export function diceNoticeQueueWith(queue, record, limit = DICE_NOTICE_QUEUE_LIMIT) {
  const current = (Array.isArray(queue) ? queue : []).filter((entry) => entry?.id !== record?.id);
  return (record?.id ? [...current, record] : current).slice(-limit);
}
