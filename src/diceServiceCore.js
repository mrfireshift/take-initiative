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
  diceResultFromValues,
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
    ...(roll.manual === true ? { manual: true } : {}),
  });
}

// The request of the host's dice (DiceRequest of the VTT's contract) for a formula already read.
// `visibility` (TD-2): "public", "hidden" (the GM's) or "gm" (a player's to the GM). `values` (TD-5): the values of
// real dice, one list a group, which the server keeps (contract 1.38, capability manualDice).
export function serverDiceRequest({ parsed, throws, player = {}, character = "", style = "", visibility = "public", values = null }) {
  return {
    groups: parsed.groups.map((group, index) => ({
      sides: group.sides,
      count: group.count,
      sign: group.sign < 0 ? -1 : 1,
      ...(group.keep ? { keep: { mode: group.keep.mode === "low" ? "low" : "high", count: group.keep.count } } : {}),
      ...(Array.isArray(values) ? { values: [...values[index]] } : {}),
    })),
    modifier: parsed.modifier || 0,
    visibility: DICE_VISIBILITIES.includes(visibility) ? visibility : "public",
    data: {
      formula: formatDiceFormula(parsed),
      throws: Array.isArray(throws) ? throws : [],
      style: String(style || ""),
      character: String(character || ""),
      playerName: String(player.name || ""),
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
// `tableDice`: whether the host takes the GM's rolls to the table (TD-4). `manualDice`: whether the host's server keeps
// the values of real dice (TD-5).
export function createDiceService({ sdk, serverDice = () => null, tableDice = () => false, manualDice = () => false, readSession = () => [], warn = (...args) => console.warn(...args) }) {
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
  // physical dice; `visibility`: one of DICE_VISIBILITIES; `values` (TD-5 of the VTT, «A mano»): the values read on real
  // dice, one list a group of `parsed`, kept instead of drawn and marked `manual`. Resolves with the record of the roll;
  // fails with the reason.
  async function roll({ parsed, throws, player = {}, character = "", style = "", visibility = "public", values = null, id = globalThis.crypto.randomUUID() }) {
    if (!parsed?.ok) throw new Error(parsed?.error || "Formula non valida.");
    if (!DICE_VISIBILITIES.includes(visibility)) throw new Error("Visibilità del tiro non valida.");
    const written = values === null || values === undefined ? null : diceResultFromValues(parsed, values);
    if (values !== null && values !== undefined && !written) throw new Error("Valori non validi per questi dadi.");
    const host = serverDice();
    if (visibility === "table" && !(host && tableDice())) throw new Error("Tiro al tavolo non disponibile qui.");
    if (host) {
      if (written && manualDice() !== true) throw new Error("Tiro a mano non disponibile qui.");
      const record = diceRecordFromServerRoll(await host.roll(serverDiceRequest({ parsed, throws, player, character, style, visibility, values: written ? values : null })));
      if (!record) throw new Error("Risposta del server non valida.");
      // TD-3: a screen that opens later reads the server's history, not the player's metadata.
      return record;
    }
    if (visibility === "gm") throw new Error("Tiro al GM non disponibile qui.");
    const record = createDiceRollRecord({ id, result: written ?? rollDiceFormula(parsed), throws, player, character, style, hidden: visibility === "hidden", manual: Boolean(written) });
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

  // TD-5 of the VTT: whether real dice may be written by hand here (always on Owlbear; with the host's dice, when its
  // server keeps them).
  const canRollManual = () => !serverDice() || manualDice() === true;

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

  return { roll, onRoll, canRollToGm, canRollToTable, canRollManual, historyFromServer, history };
}
