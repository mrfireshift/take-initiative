// ME-7 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.20, ME-D8, indication 5 of
// §3.1): Take Initiative's answer when the VTT sees a token lose its support (an open trapdoor, past the edge of a floor,
// its flight ended), and the fall once the GM confirmed it. Pure: floorTransfer.js gathers the token's data.
//
// - The VTT tells, Take Initiative decides: a creature with a flying speed now (its card, its conditions: Fly) does not
//   fall, and the GM sees nothing.
// - Another falls: the GM reads «Caduta da 4,5 m · 1d6» (1d6 for each full 3 m, two squares, at most 20, as the zones'
//   falls of zoneLandingCore.js), from the **absolute** height: the floor's base plus the elevation, down to the floor
//   that holds. With «Cade» the host writes it on that floor with its elevation back to 0 (the patch, in the same
//   group).
// - Once the host told the fall (onTransfer, reason "fall"), its pill: the dice asked at once, prone if it takes damage.
import { zoneFallConditionOperation, zoneFallDice } from "./zoneLandingCore.js";

// A height as the GM reads it: «4,5 m».
export function fallHeightText(height, unit) {
  const value = Math.round(Math.max(0, Number(height) || 0) * 100) / 100;
  return `${String(value).replace(".", ",")} ${String(unit || "").trim() || "m"}`;
}

// The d6 of a fall of `drop` (the scene's unit), with `perSquare` units a square.
export function floorFallDice(drop, perSquare) {
  const square = Number(perSquare) > 0 ? Number(perSquare) : 1.5;
  return zoneFallDice((Number(drop) || 0) / square);
}

// Only an explicit edit of a creature's height. A floor rebase, a zone landing
// and Undo also change elevation, but never come through this command.
export function manualFallOperation(id, before, after, { perSquare = 1.5, unit = "m" } = {}) {
  const drop = before - after;
  const operation = zoneFallConditionOperation({
    targetId: id, heightText: fallHeightText(drop, unit), dice: floorFallDice(drop, perSquare),
  });
  if (operation) {
    const format = value => String(value).replace(".", ",") + " " + unit;
    operation.options.mechanics = { manualFall: { from: format(before), to: format(after) } };
  }
  return operation;
}

// Keep possession of a flying speed separate from the ability to stay aloft.
// In particular a zero-speed debuff is not itself magical support.
export function staysAloft(resolved, card, instances) {
  const active = instances.filter(entry => entry?.active !== false);
  if (active.some(entry => entry.mechanics?.landing)) return true;
  const fly = resolved?.movementModes?.find(mode => mode.id === "fly");
  if (!fly || !(fly.baseSpeedMeters > 0)) return false;
  if (card?.monster?.hover === true || card?.hover === true) return true;
  if (active.some(entry => {
    const movement = entry.mechanics?.movement;
    const grant = movement?.modes?.fly;
    return (entry.type === "spell" || movement?.magical || entry.effectId === "flying-speed-18")
      && (grant?.grantMeters > 0 || grant?.copyFrom || grant?.copy || grant?.atLeastWalkingSpeed || grant?.twiceWalkingSpeed);
  })) return true;
  return !resolved.prone && !fly.blocked && fly.speedMeters > 0;
}

// The answer to the host's question ({ rid, items, from, to, height, drop, cause }): context { flies, meta, metaKey,
// perSquare, unit } of the token. A question that is not one: the host decides alone (a fall, without a label).
export function answerFloorFall(query, { flies = false, meta = null, metaKey = "", perSquare = 1.5, unit = "m" } = {}) {
  const id = Array.isArray(query?.items) ? String(query.items[0] || "") : "";
  const drop = Number(query?.drop);
  if (!id || !Number.isFinite(drop) || drop <= 0) return { fall: true };
  if (flies) return { fall: false, reason: "Vola" };
  const dice = floorFallDice(drop, perSquare);
  const height = fallHeightText(drop, unit);
  const answer = { fall: true, label: dice ? `Caduta da ${height} · ${dice}d6` : `Caduta da ${height}` };
  const elevation = Number(meta?.elevation) || 0;
  if (elevation !== 0 && meta && typeof meta === "object" && metaKey) answer.patch = { [id]: { [metaKey]: { ...meta, elevation: 0 } } };
  return answer;
}

// The pill of a fall the host told ({ reason: "fall", items, length }); null for another transfer or a fall too short to
// hurt.
export function floorFallOperation(event, { perSquare = 1.5, unit = "m" } = {}) {
  if (event?.reason !== "fall") return null;
  const id = Array.isArray(event.items) ? String(event.items[0] || "") : "";
  const drop = Number(event.length);
  if (!id || !Number.isFinite(drop) || drop <= 0) return null;
  return zoneFallConditionOperation({ targetId: id, heightText: fallHeightText(drop, unit), dice: floorFallDice(drop, perSquare) });
}

// ME-7: the end of a flight. `before` and `now`: whether the token flies (a flying speed), for a token the VTT sees with
// nothing under it at its height; true when it stopped flying: the fall is proposed then.
export function flightEnded(before, now) {
  return before === true && now === false;
}
