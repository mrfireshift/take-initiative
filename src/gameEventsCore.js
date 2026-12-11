// The game events of the fight (L5-3 of the VTT's docs/PIANO_FASE_5.md, contract 1.32 of the VTT): what the GM's tracker
// tells the VTT's host when the initiative's state changes, whoever changed it (next, back, reset, Undo). Pure, shared by
// the tracker and its tests; on Owlbear nobody listens (reportGameEvent of #platform does nothing).
//
// - The first state seen (opening the tracker, a new scene) is only remembered.
// - An order that fills is a combat start (with its first turn), one that empties a combat end.
// - A new round is a round; a new entry in turn is a turn. The same entry again in a new round (a fight of one) is only
//   the round.
// - A turn names the entry (a token, the lair, an epic action, a Paragon's extra turn «<token>::p<k>») and its token: the
//   Paragon's token, none for the lair and an epic action.
import { isEpicActionId, isLairId, splitParagonId } from "./initiativeSelectionProjectionCore.js";

// What of a state the events look at.
export function gameEventSummary(state) {
  const order = Array.isArray(state?.order) ? state.order : [];
  if (!order.length) return { size: 0, round: null, activeId: null };
  const round = Math.max(1, Math.floor(Number(state.round) || 1));
  const current = Math.floor(Number(state.current) || 0);
  const entry = order[current];
  return { size: order.length, round, activeId: typeof entry === "string" && entry ? entry : null };
}

// The token whose turn an entry is, or null.
export function turnTokenId(id) {
  if (typeof id !== "string" || !id || isLairId(id) || isEpicActionId(id)) return null;
  return splitParagonId(id).baseId || null;
}

function turnEvent(summary) {
  return { kind: "turn", id: summary.activeId, tokenId: turnTokenId(summary.activeId), round: summary.round };
}

// The events from one summary to the next, in order.
export function gameEventsBetween(previous, next) {
  if (!previous || !next) return [];
  if (!next.size) return previous.size ? [{ kind: "combat-end" }] : [];
  if (!previous.size) return [{ kind: "combat-start", round: next.round }, ...(next.activeId ? [turnEvent(next)] : [])];
  const events = [];
  if (next.round !== previous.round) events.push({ kind: "round", round: next.round });
  if (next.activeId && next.activeId !== previous.activeId) events.push(turnEvent(next));
  return events;
}
