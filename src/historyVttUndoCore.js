// F3-D10 of take-initiative-vtt (its docs/PIANO_FASE_3.md): in the VTT, Ctrl+Z undoes the most recent thing, a gesture
// of the host on the map or an action of Take Initiative. Take Initiative offers the host its latest History entry that
// Ctrl+Z may undo; this picks it. Pure.
//
// - Moves and tokens added or removed on the map are the host's gestures: the host's own undo takes them back, and
//   Take Initiative follows as it does today («Movimento annullato»). Its entries for them stay in its History (Alt+Z
//   and the History window still reach them), but Ctrl+Z never gets them from here: one owner per change.
// - The latest entry is undone as Alt+Z does (through, with the automatic consequences before it). An entry with
//   gesture entries after it is undone alone, so that those stay the host's.

const HOST_GESTURE_KINDS = new Set(["move", "scene-add", "scene-remove"]);

// Whether a History entry only records what a gesture on the map did (a move, tokens added or removed).
export function isHostGestureEntry(entry) {
  const kind = String(entry?.kind || "");
  if (HOST_GESTURE_KINDS.has(kind)) return true;
  if (kind !== "scene") return false;
  const changes = Array.isArray(entry?.changes) ? entry.changes : [];
  return changes.length > 0 && changes.every((change) => (
    change && typeof change === "object"
    && (Object.hasOwn(change, "sceneBefore") || Object.hasOwn(change, "sceneAfter"))
  ));
}

// The entry Ctrl+Z may undo: { id, at, label, through }, or null.
export function vttUndoTarget(entries) {
  const list = Array.isArray(entries) ? entries : [];
  for (let index = list.length - 1; index >= 0; index -= 1) {
    const entry = list[index];
    if (!entry?.id || isHostGestureEntry(entry)) continue;
    const at = Number(entry.at);
    if (!Number.isFinite(at)) return null;
    return {
      id: String(entry.id),
      at,
      label: String(entry.label || "").trim() || "Take Initiative",
      through: index === list.length - 1,
    };
  }
  return null;
}
