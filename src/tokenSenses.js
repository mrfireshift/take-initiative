// FV-8 of the VTT's docs/STUDIO_MURI_VISIONE_LUCI.md (FV-D16 (a)): in the GM's window of a host with dynamic vision,
// the senses of the scene's tokens (tokenSensesCore.js) offered to the host, which keeps them on the tokens for the
// table's and the players' windows. Only the GM's window reads the monsters' stat blocks and the whole cards. On
// Owlbear, or with an older host, nothing mounts.
import OBR from "@owlbear-rodeo/sdk";
import { hasCapability, offerSenses } from "#platform";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { createMonsterStatblockTextStore } from "./monsterStatblockTextStore.js";
import { sceneTokenSenses } from "./tokenSensesCore.js";

export const SENSES_SOURCE = "take-initiative";
// A monster's stat block is read once per window; one not there (not imported yet) is asked again after a while.
const MISS_RETRY_MS = 30_000;

let mounted = false;
let timer = 0;
let revision = 0;
let unsubscribers = [];
let store = null;
const statblocks = new Map();
const loading = new Set();

function statblockOf(ref) {
  const known = statblocks.get(ref);
  if (known && (known.record || Date.now() - known.at < MISS_RETRY_MS)) return known.record;
  if (!loading.has(ref)) {
    loading.add(ref);
    store ??= createMonsterStatblockTextStore();
    void store.get(ref).then((record) => record ?? null, () => null).then((record) => {
      loading.delete(ref);
      const before = statblocks.get(ref)?.record ?? null;
      statblocks.set(ref, { record, at: Date.now() });
      if (record !== before) schedule();
    });
  }
  return known?.record ?? null;
}

async function offerNow() {
  const own = ++revision;
  try {
    const items = await OBR.scene.items.getItems();
    if (!mounted || own !== revision) return;
    offerSenses(SENSES_SOURCE, sceneTokenSenses(items, statblockOf));
  } catch (error) {
    console.warn("[token-senses]", error);
  }
}

function schedule() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void offerNow(); }, 150);
}

export async function mountTokenSenses() {
  if (mounted || !hasCapability("dynamicVision")) return false;
  if (await OBR.player.getRole().catch(() => "PLAYER") !== "GM") return false;
  if (mounted) return false;
  mounted = true;
  unsubscribers = [subscribeSceneItemChanges(schedule, { immediate: true })];
  window.addEventListener("pagehide", unmountTokenSenses, { once: true });
  schedule();
  return true;
}

export function unmountTokenSenses() {
  if (!mounted) return;
  mounted = false;
  revision++;
  clearTimeout(timer);
  timer = 0;
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  offerSenses(SENSES_SOURCE, null);
}
