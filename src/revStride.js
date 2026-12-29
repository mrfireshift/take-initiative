import { ID } from "./constants.js";
import { strideInk } from "./revStrideInk.js";

// Party Special 002 R. Both approved sources describe an exposure of the
// moving portrait itself. There is deliberately no substitute video on cast.
export const strideDirection = Object.freeze({
  id: "longstrider", name: "Passo veloce", level: 1, count: 1, perSlot: 1,
  variant: "R", dynamic: true, phases: Object.freeze([]),
});

const trailKey = "take-initiative-vtt/portraitTrail";
const metaKey = ID + "/meta", spellsKey = ID + "/spells";

export function strideActors(items) {
  const active = new Map(), visible = new Set();
  for (const token of items) {
    if (token?.type === "IMAGE" && token.layer === "CHARACTER" && token.visible !== false && token.opacity !== 0)
      visible.add(token.id);
  }
  for (const token of items) {
    const spells = token?.metadata?.[metaKey]?.[spellsKey];
    if (!Array.isArray(spells) || !visible.has(token.id) || !token.image?.url || !token.grid ||
        !Number.isFinite(token.position?.x) || !Number.isFinite(token.position?.y)) continue;
    const spell = spells.find(s => s?.spellId === strideDirection.id && s.instanceId && s.active !== false
      && (!s.casterId || visible.has(s.casterId)));
    if (spell) active.set(token.id, { token, instance: spell.instanceId });
  }
  return active;
}

// The VTT samples the portrait that is actually drawn, including an
// interaction copy. The marker is local, invisible, untargetable and carries
// no spell data. On Owlbear we can sample only positions reported by its SDK.
export function mountStride(api, { buildImage, native, enabled, epoch, ink = strideInk }) {
  const tracked = new Map();
  let stopped = false, stamp = 0, current = epoch();
  const discard = id => api.scene.local.deleteItems([id]).catch(() => {});
  function drop(id) {
    const record = tracked.get(id);
    tracked.delete(id);
    record?.ink?.stop();
    if (record?.marker) void discard(record.marker);
  }
  function clear() { for (const id of tracked.keys()) drop(id); }

  async function start(token, record) {
    const session = current;
    const live = () => !stopped && epoch() === session && tracked.get(token.id) === record;
    if (!await enabled() || !live()) {
      if (live()) drop(token.id);
      return;
    }
    if (!native) {
      const dpi = await api.scene.grid.getDpi();
      if (live()) record.ink = ink(api.scene.local, buildImage, record.token, dpi);
      return;
    }
    // Reuse the token's already loaded picture, with zero opacity.
    const marker = buildImage({ ...token.image }, { ...token.grid })
      .position({ ...token.position }).layer("DRAWING").attachedTo(token.id)
      .disableHit(true).locked(true).disableAutoZIndex(true)
      .metadata({ [trailKey]: 1 }).build();
    marker.opacity = 0;
    await api.scene.local.addItems([marker]);
    if (live()) record.marker = marker.id;
    else await discard(marker.id);
  }

  function observe(items, meta) {
    if (stopped || !Array.isArray(items)) return;
    stamp++;
    const next = epoch();
    if (current !== next || meta?.origin === "undo" || meta?.origin === "redo") clear();
    current = next;
    if (!tracked.size && !items.some(t => t?.metadata?.[metaKey]?.[spellsKey]?.some?.(s => s?.spellId === strideDirection.id))) return;
    const actors = strideActors(items);
    for (const id of tracked.keys()) if (!actors.has(id)) drop(id);
    for (const [id, { token, instance }] of actors) {
      const previous = tracked.get(id);
      if (previous?.instance === instance && previous.token.image.url === token.image.url) {
        previous.token = token;
        previous.ink?.move(token);
        continue;
      }
      drop(id);
      const record = { token, instance };
      tracked.set(id, record);
      void start(token, record).catch(() => { if (tracked.get(id) === record) drop(id); });
    }
  }
  async function refresh() {
    const revision = ++stamp;
    const items = await api.scene.items.getItems().catch(() => null);
    if (!stopped && revision === stamp) observe(items);
  }
  const off = api.scene.onReadyChange?.(ready => {
    stamp++;
    clear();
    if (ready) void refresh();
  });
  void refresh();
  return {
    observe,
    option(on) { stamp++; clear(); if (on !== false) void refresh(); },
    stop() { stopped = true; off?.(); clear(); },
  };
}
