// The dice service (TD-1 of the VTT's docs/STUDIO_TIRADADI.md, TD-D1 (a)): the tray and the others' rolls ask it for
// a roll and listen to the rolls; who draws the values depends on the host. Pure: the SDK and the host's dice are
// passed in (diceService.js binds Owlbear's SDK and "#platform").
// - On Owlbear, and in a VTT without the capability serverDice: today's code, where it was. The roller's browser draws
//   the values (diceCore.js), the roll goes to the other screens on DICE_ROLL_CHANNEL and stays as the player's
//   latest roll in their metadata; the GM's hidden roll never leaves the browser. onRoll hears the others' rolls.
// - In the VTT with serverDice: the host's server draws the values (TD-D2), delivers the roll to the windows that may
//   see it and keeps it in the campaign's log. A roll the server refuses or does not answer fails: the browser never
//   draws instead (TD-D3). onRoll hears every roll this window may see, its own included.
import {
  createDiceRollRecord,
  formatDiceFormula,
  normalizeDiceRollRecord,
  rollDiceFormula,
} from "./diceCore.js";
import { DICE_LAST_ROLL_KEY, DICE_ROLL_CHANNEL } from "./diceTrayCore.js";

// TD-2 of the VTT (TD-D4 (a)): who sees a roll. Public: everybody. Hidden: the GM's own roll, the GM alone. To the GM:
// a player's roll, the roller and the GM; only with the host's dice (on Owlbear the broadcast cannot leave a player out).
// "table" (TD-4 of the VTT): the GM's roll sent to the table, which everybody sees.
export const DICE_VISIBILITIES = Object.freeze(["public", "hidden", "gm", "table"]);

// The record of the tray from a roll of the host's server: the values, the roller and the time are the server's; the
// throws, the style, the formula and the character travel in `data`, as the roller's page sent them.
export function diceRecordFromServerRoll(roll) {
  if (!roll || typeof roll !== "object") return null;
  const data = roll.data && typeof roll.data === "object" ? roll.data : {};
  return normalizeDiceRollRecord({
    n: roll.n,
    id: roll.id,
    playerId: roll.uid,
    connectionId: roll.connection,
    // A player's name is the campaign's registry's; the GM has none, and sends their own.
    playerName: roll.name || data.playerName || "",
    character: data.character || "",
    style: data.style,
    formula: data.formula || formatDiceFormula({ ok: true, groups: (roll.groups || []).map((group) => ({ ...group, count: group.dice?.length || 0 })), modifier: roll.modifier }),
    groups: roll.groups,
    modifier: roll.modifier,
    throws: data.throws,
    at: roll.at,
    ...(roll.visibility === "hidden" ? { hidden: true } : {}),
    ...(roll.visibility === "gm" ? { toGm: true } : {}),
    ...(roll.visibility === "table" ? { toTable: true } : {}),
    ...(data.board ? { board: data.board } : {}),
  });
}

// The request of the host's dice (DiceRequest of the VTT's contract) for a formula already read.
// `visibility` (TD-2): "public", "hidden" (the GM's) or "gm" (a player's to the GM).
// `board` (TD-10): where on the map the dice were thrown (boardPlace of diceBoardCore.js), for the others' boards.
export function serverDiceRequest({ parsed, throws, player = {}, character = "", style = "", visibility = "public", board = null }) {
  return {
    groups: parsed.groups.map((group) => ({
      sides: group.sides,
      count: group.count,
      sign: group.sign < 0 ? -1 : 1,
      ...(group.keep ? { keep: { mode: group.keep.mode === "low" ? "low" : "high", count: group.keep.count } } : {}),
    })),
    modifier: parsed.modifier || 0,
    visibility: DICE_VISIBILITIES.includes(visibility) ? visibility : "public",
    data: {
      formula: formatDiceFormula(parsed),
      throws: Array.isArray(throws) ? throws : [],
      style: String(style || ""),
      character: String(character || ""),
      playerName: String(player.name || ""),
      ...(board ? { board } : {}),
    },
  };
}

// The tray's dice while the values are on their way: the shapes and the throws, every value 1 (the 3D scene
// simulates the throw from them, and turns the dice to the real values once they arrive).
export function diceRollPlaceholder(parsed, throws) {
  return {
    groups: parsed.groups.map((group) => ({
      sides: group.sides,
      sign: group.sign,
      keep: group.keep,
      dice: Array.from({ length: group.count }, () => ({ value: 1, kept: true })),
    })),
    modifier: parsed.modifier || 0,
    throws: Array.isArray(throws) ? throws : [],
  };
}

// `readSession`: the history of this browser's session (Owlbear, a VTT without serverDice).
// `tableDice`: whether the host takes the GM's rolls to the table (TD-4).
export function createDiceService({ sdk, serverDice = () => null, tableDice = () => false, readSession = () => [], warn = (...args) => console.warn(...args) }) {
  // The others see the roll while the roller's tray plays it; a screen that opens later finds it in the player's
  // metadata (Owlbear Rodeo Dice does the same).
  async function shareRoll(record) {
    if (record.hidden) return;
    await Promise.all([
      sdk.broadcast.sendMessage(DICE_ROLL_CHANNEL, record, { destination: "REMOTE" }),
      sdk.player.setMetadata({ [DICE_LAST_ROLL_KEY]: record }),
    ]).catch((error) => warn("[dice] tiro non condiviso:", error?.message || error));
  }

  // `parsed`: the formula read by parseDiceFormula (with withAdvantage); `throws`: diceThrowParameters for its
  // physical dice; `visibility`: one of DICE_VISIBILITIES. Resolves with the record of the roll; fails with the reason.
  // `board` (TD-10 of the VTT): where on the map the dice were thrown; only with the host's dice (the others' boards).
  async function roll({ parsed, throws, player = {}, character = "", style = "", visibility = "public", board = null, id = globalThis.crypto.randomUUID() }) {
    if (!parsed?.ok) throw new Error(parsed?.error || "Formula non valida.");
    if (!DICE_VISIBILITIES.includes(visibility)) throw new Error("Visibilità del tiro non valida.");
    const host = serverDice();
    if (visibility === "table" && !(host && tableDice())) throw new Error("Tiro al tavolo non disponibile qui.");
    if (host) {
      const record = diceRecordFromServerRoll(await host.roll(serverDiceRequest({ parsed, throws, player, character, style, visibility, board })));
      if (!record) throw new Error("Risposta del server non valida.");
      // TD-3: a screen that opens later reads the server's history, not the player's metadata.
      return record;
    }
    if (visibility === "gm") throw new Error("Tiro al GM non disponibile qui.");
    const record = createDiceRollRecord({ id, result: rollDiceFormula(parsed), throws, player, character, style, hidden: visibility === "hidden" });
    void shareRoll(record);
    return record;
  }

  // listener(record) for each roll that arrives, checked; returns the unsubscribe.
  function onRoll(listener) {
    const host = serverDice();
    if (host) {
      return host.onRoll((raw) => {
        const record = diceRecordFromServerRoll(raw);
        if (record) listener(record);
      });
    }
    return sdk.broadcast.onMessage(DICE_ROLL_CHANNEL, (event) => {
      const record = normalizeDiceRollRecord(event?.data);
      if (record) listener(record);
    });
  }

  // Whether a player may roll to the GM here (the host's dice only).
  const canRollToGm = () => Boolean(serverDice());

  // Whether the GM may send a roll to the table (TD-4: the host's dice with tableDice).
  const canRollToTable = () => Boolean(serverDice()) && tableDice() === true;

  // TD-3 of the VTT: whether the history is the campaign's, on the server (else this browser's session).
  const historyFromServer = () => typeof serverDice()?.history === "function";

  // The rolls this screen may read, newest first: a page of the campaign's log on the server (numbers below `before`,
  // `limit` at most, `more` when older ones are left), or the whole history of this browser's session.
  async function history({ before, limit } = {}) {
    const host = serverDice();
    if (host && typeof host.history === "function") {
      const page = await host.history({ ...(before ? { before } : {}), ...(limit ? { limit } : {}) });
      return { rolls: (page?.rolls || []).map(diceRecordFromServerRoll).filter(Boolean), more: page?.more === true, server: true };
    }
    const session = readSession();
    return { rolls: Array.isArray(session) ? session : [], more: false, server: false };
  }

  return { roll, onRoll, canRollToGm, canRollToTable, historyFromServer, history };
}
