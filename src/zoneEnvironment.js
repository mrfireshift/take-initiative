// L10-2 of the VTT's docs/PIANO_FASE_5.md: in the GM's window of a host that draws the zones' effects (contract 1.42),
// every spell's zone of the scene gets its physical effects (zoneEnvironmentCore.js), whatever made it: a cast, a move,
// an Undo, a reload. The host keeps them on the zone's item, so they go with it. On Owlbear nothing mounts.
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, setZoneEffects } from "#platform";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { sceneZoneEffects, zoneEffectsOf } from "./zoneEnvironmentCore.js";

let mounted = false;
let timer = 0;
let revision = 0;
let unsubscribers = [];
// What this window gave each zone, so that a change elsewhere on the scene does not give it again.
const given = new Map();

// The effects of one zone at once, for who asks the host about them (spellStaticZone.js) before the next pass.
export function ensureZoneEffects(item) {
  const effects = mounted ? zoneEffectsOf(item) : [];
  if (!effects.length) return;
  const id = String(item.id), key = JSON.stringify(effects);
  if (given.get(id) !== key && setZoneEffects(id, effects)) given.set(id, key);
}

async function reconcileNow() {
  const own = ++revision;
  try {
    const items = await OBR.scene.items.getItems();
    if (!mounted || own !== revision) return;
    const present = new Set(items.map((item) => String(item?.id || "")));
    for (const id of [...given.keys()]) if (!present.has(id)) given.delete(id);
    const zones = new Map(sceneZoneEffects(items).map((zone) => [zone.id, zone.effects]));
    for (const id of given.keys()) {
      if (!zones.has(id) && setZoneEffects(id, null)) given.delete(id);
    }
    for (const [id, effects] of zones) {
      const key = JSON.stringify(effects);
      if (given.get(id) === key) continue;
      if (setZoneEffects(id, effects)) given.set(id, key);
    }
  } catch (error) {
    console.warn("[zone-environment]", error);
  }
}

function schedule() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void reconcileNow(); }, 150);
}

export async function mountZoneEnvironment() {
  if (mounted || !hasCapability("environmentEffects")) return false;
  if (await OBR.player.getRole().catch(() => "PLAYER") !== "GM") return false;
  if (mounted) return false;
  mounted = true;
  unsubscribers = [
    subscribeSceneItemChanges(schedule, { immediate: true }),
    OBR.scene.onReadyChange?.(() => { given.clear(); schedule(); }),
  ];
  window.addEventListener("pagehide", unmountZoneEnvironment, { once: true });
  schedule();
  return true;
}

export function unmountZoneEnvironment() {
  if (!mounted) return;
  mounted = false;
  revision++;
  clearTimeout(timer);
  timer = 0;
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  given.clear();
}
