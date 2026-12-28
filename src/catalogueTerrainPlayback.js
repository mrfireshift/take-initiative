// The VTT renderer already suppresses the stationary pose while the hand
// squeezes. Owlbear only needs to hide our local video, never a scene item.
// Keep the two effects independent even if a second action arrives early.
const hidden = new WeakMap();
export function coverTerrainHand(local, active, event, layer, live) {
  if (!layer.terrainHand || layer.hold || layer.reverse || !event.zoneId || !layer.targetId
      || typeof local?.updateItems !== "function") return;
  const entries = [];
  for (const list of active.values()) for (const entry of list)
    if (!entry.leaving && entry.attachmentId === event.zoneId && entry.targetId === layer.targetId
      && entry.outro?.layer?.terrainHand && entry.outro.layer.hold) entries.push(entry);
  if (!entries.length) return;
  let closed = false;
  const update = (rows,visible) => rows.length && local.updateItems(rows.map(e => e.itemId), drafts => {
    if (!live()) return;
    for (const item of drafts) {
      const row = rows.find(e => e.itemId === item.id);
      if (row && !row.leaving && visible === !hidden.has(row)) item.visible = visible;
    }
  }).catch(error => console.warn("[spell] local hand",error));
  for (const row of entries) hidden.set(row,(hidden.get(row) || 0)+1);
  void update(entries,false);
  return () => {
    if (closed) return;
    closed = true;
    const restore = [];
    for (const row of entries) {
      const count = (hidden.get(row) || 1)-1;
      if (count) hidden.set(row,count);
      else {
        hidden.delete(row);
        if (!row.leaving && active.get(row.outro.event.lifecycleId)?.includes(row)) restore.push(row);
      }
    }
    void update(restore,true);
  };
}
