const LAIR_ID = "__LAIR__";
const EPIC_PREFIX = "__EPIC__";

function entryForId(id, entriesById) {
  const direct = entriesById?.get?.(id);
  if (direct) return direct;
  const baseId = String(id || "").split("::p")[0];
  return entriesById?.get?.(baseId) || null;
}

function entryName(id, entriesById) {
  const entry = entryForId(id, entriesById);
  const rawName = String(entry?.name || "").trim();
  if (id === LAIR_ID) return rawName || "Azioni di Tana";
  if (String(id || "").startsWith(EPIC_PREFIX)) {
    return rawName ? rawName + " (Azione Epica)" : "Azione Epica";
  }
  if (rawName) return rawName;

  return "Creatura";
}

// Lot L16: a token the GM keeps hidden is never named to the players: not as the creature of the turn (that notice
// stays with the GM), not as the next one (the next visible creature instead).
function unknownToPlayers(entry) {
  return entry?.hiddenToken === true;
}

function nextKnownId(order, current, entriesById) {
  for (let step = 1; step <= order.length; step += 1) {
    const id = order[(current + step) % order.length];
    if (!unknownToPlayers(entryForId(id, entriesById))) return id;
  }
  return "";
}

function nextKnownName(order, current, entriesById) {
  const id = nextKnownId(order, current, entriesById);
  return id ? entryName(id, entriesById) : "";
}

// The player who plays an entry (lot O3), only in the Online room profile: the entries carry it there alone.
function assignedPlayerOf(entry) {
  const player = entry?.assignedPlayer;
  return player && typeof player.id === "string" && player.id ? player : null;
}

export function buildTurnNoticePayload(state, entriesById) {
  const order = Array.isArray(state?.order) ? state.order.filter(Boolean) : [];
  if (!order.length) return null;
  const current = Math.max(0, Math.min(order.length - 1, Math.floor(Number(state?.current) || 0)));
  const currentId = order[current];
  const nextId = order[(current + 1) % order.length];
  const currentEntry = entryForId(currentId, entriesById);
  const portrait = String(currentEntry?.portrait || "").trim();
  const round = Math.max(1, Math.floor(Number(state?.round) || 1));
  return {
    currentId,
    nextId,
    currentName: entryName(currentId, entriesById),
    nextName: entryName(nextId, entriesById),
    ...(unknownToPlayers(entryForId(nextId, entriesById))
      ? { nextPlayerName: nextKnownName(order, current, entriesById), nextKnownId: nextKnownId(order, current, entriesById) }
      : {}),
    ...(unknownToPlayers(currentEntry) ? { currentHidden: true } : {}),
    // Online room profile (lot O4a): who plays this turn and the next known one, so each player's screen can say
    // «Tocca a te» or «Sei il prossimo». Absent in the Table profile.
    ...(assignedPlayerOf(currentEntry) ? { currentPlayerId: assignedPlayerOf(currentEntry).id } : {}),
    ...(assignedPlayerOf(entryForId(nextKnownId(order, current, entriesById), entriesById))
      ? { nextPlayerId: assignedPlayerOf(entryForId(nextKnownId(order, current, entriesById), entriesById)).id }
      : {}),
    currentPortrait: portrait.length <= 2048 ? portrait : "",
    currentAttitude: String(currentEntry?.attitude || "neutral").trim().toLowerCase(),
    round,
    turnKey: `${round}:${current}:${currentId}`,
  };
}

export function isInitiativeTurnTransition(previousState, nextState) {
  const previousOrder = Array.isArray(previousState?.order)
    ? previousState.order.filter(Boolean)
    : [];
  const nextOrder = Array.isArray(nextState?.order)
    ? nextState.order.filter(Boolean)
    : [];
  if (
    !previousOrder.length
    || previousOrder.length !== nextOrder.length
    || previousOrder.some((id, index) => id !== nextOrder[index])
  ) {
    return false;
  }
  const previousCurrent = Math.max(
    0,
    Math.min(
      previousOrder.length - 1,
      Math.floor(Number(previousState?.current) || 0),
    ),
  );
  const nextCurrent = Math.max(
    0,
    Math.min(
      nextOrder.length - 1,
      Math.floor(Number(nextState?.current) || 0),
    ),
  );
  return previousOrder[previousCurrent] !== nextOrder[nextCurrent];
}

export function isTurnNoticeForScene(payload, sceneEpoch, sceneReady = true) {
  return sceneReady === true && Number(payload?.sceneEpoch) === Number(sceneEpoch);
}

// F4-11 of the VTT (docs/PIANO_FASE_4B.md): the copy of a notice the players get. A hidden next creature is neither
// named nor identified to them: the next visible one takes its place, as their screen already shows it. The GM keeps the
// whole notice on this client. A notice whose next creature is known goes to everybody as it is.
export function turnNoticeForPlayers(notice) {
  if (!notice || typeof notice !== "object" || !Object.hasOwn(notice, "nextPlayerName")) return notice;
  const { nextKnownId: known, ...rest } = notice;
  return { ...rest, nextId: known || "", nextName: notice.nextPlayerName };
}
