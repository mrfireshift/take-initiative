// Trasformazioni, lotto W4b (docs/PIANO_TRASFORMAZIONI.md, decisione G36): in the GM's background, the token takes the
// size of its form and gets its own back (transformationTokenSizeCore.js). It listens to the pills only ("effects"), not
// to the tokens' scale: a token the GM resizes by hand is left alone. One write for all the tokens; a token moved to fit
// the grid is relocated, not walked (the speed check charges nothing). Outside the History, as the monsters' size: an Undo
// that takes the pill away brings the size back through this same pass.
// 16/11/2026: the form's portrait on the token too (setTokenPortrait keeps its footprint), and its own image back.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { suppressMovementHistory } from "./history.js";
import { isCurrentSceneEpoch, currentSceneEpoch } from "./sceneEpoch.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { setTokenCells, tokenCells, tokenCentreSnap } from "./tokenSizeCore.js";
import { setTokenPortrait } from "./tokenPortraitCore.js";
import { TRANSFORMATION_TOKEN_BEFORE_FIELD, giantCue, giantGrowth, giantWait, planTransformationTokenSizes, startingGiants, wildShapedTokens } from "./transformationTokenSizeCore.js";
import { EMBERS_MATCHED_VISUAL_CHANNEL, onOwnMatchedVisual } from "./embersMatchedVisualCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectEmbersAnimationsEnabled } from "./options/optionsSelectors.js";
import { hostClock } from "#platform";

const META_KEY = `${ID}/meta`;
let mounted = false;
let unsubscribe = null;
let running = null;
let again = false;
// Without animations nothing hides the token: it changes at once.
let animated = true;
async function animationsOn() {
  try { await startRuntimeOptions(); return runtimeOptionsService.get(selectEmbersAnimationsEnabled) !== false; } catch { return true; }
}
// Giant's Might (INT-22): for each use, whether the token had room to grow as it started, as its clips show; and the changes of
// size whose moment in the clips has come (due), or is on its way (timers, each { timer, cued }).
const giants = new Map();
const due = new Set();
const timers = new Map();
// On the host's clock, the instant the giant's clips start, by token and moment, as their event says (giantWait).
const cues = new Map();
let stopCues = null;

function cue(event) {
  const heard = giantCue(event);
  if (!heard) return;
  cues.set(`${heard.tokenId}:${heard.moment}`, heard.at);
  void reconcile();
}

function wake(key, ms, cued) {
  clearTimeout(timers.get(key)?.timer);
  timers.set(key, { cued, timer: setTimeout(() => { timers.delete(key); due.add(key); void reconcile(); }, Math.max(0, ms)) });
}

function whenDue(key, moment, tokenId) {
  if (due.has(key) || !animated) return true;
  const wait = giantWait(moment, { now: hostClock()?.(), cue: cues.get(`${tokenId}:${moment}`) });
  if (wait.cued ? !timers.get(key)?.cued : !timers.has(key)) wake(key, wait.ms, wait.cued);
  return false;
}

function done(key, tokenId, moment) {
  due.delete(key);
  cues.delete(`${tokenId}:${moment}`);
}

function samePoint(left, right) {
  return Number(left?.x) === Number(right?.x) && Number(left?.y) === Number(right?.y);
}

// The token's own image and its grid, as the field kept them.
function restoreTokenImage(draft, saved) {
  if (!draft.image || !saved?.image || !saved.grid) return;
  draft.image = { ...draft.image, url: saved.image.url, mime: saved.image.mime, width: saved.image.width, height: saved.image.height };
  draft.grid = { ...(draft.grid || {}), dpi: saved.grid.dpi, ...(saved.grid.offset ? { offset: { ...saved.grid.offset } } : {}) };
}

async function reconcileOnce(sceneEpoch) {
  const items = await OBR.scene.items.getItems();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  const planned = planTransformationTokenSizes(items, META_KEY);
  const returning = planned.restore;
  const starting = startingGiants(items, META_KEY);
  if (returning.length || starting.length || planned.resize.length || planned.portrait.length) animated = await animationsOn();
  // Wild Shape: the size and the portrait of its form together, at the frame of its clips that hides the token.
  const shaped = wildShapedTokens(items, META_KEY);
  const covered = new Map();
  const ready = ({ id }) => {
    const use = shaped.get(id);
    if (use && !covered.has(id)) covered.set(id, whenDue(`${use}:shapes`, "shapes", id));
    return covered.get(id) ?? true;
  };
  const resize = planned.resize.filter(ready);
  const portrait = planned.portrait.filter(ready);
  for (const [id, now] of covered) if (now) done(`${shaped.get(id)}:shapes`, id, "shapes");
  const byId = new Map(items.map((item) => [item.id, item]));
  if (starting.length) {
    const dpi = await OBR.scene.grid.getDpi().catch(() => 150);
    for (const { id, instanceId, huge } of starting) {
      const room = giantGrowth(byId.get(id), items, dpi, huge);
      if (!giants.has(instanceId)) giants.set(instanceId, !!room);
      if (!giants.get(instanceId) || !whenDue(`${instanceId}:grows`, "grows", id)) continue;
      giants.set(instanceId, false);
      done(`${instanceId}:grows`, id, "grows");
      if (room) resize.push(room);
    }
  }
  const returns = (entry) => (entry.giant ? "ends" : entry.shape ? "returns" : "");
  const restore = returning.filter((entry) => !returns(entry) || whenDue(`${entry.id}:${returns(entry)}`, returns(entry), entry.id));
  for (const entry of restore) if (returns(entry)) done(`${entry.id}:${returns(entry)}`, entry.id, returns(entry));
  if (!resize.length && !restore.length && !portrait.length) return;
  const resizes = new Map(resize.map((entry) => [entry.id, entry]));
  const restores = new Map(restore.map((entry) => [entry.id, entry]));
  const portraits = new Map(portrait.map((entry) => [entry.id, entry]));
  // Where each token's centre belongs with its new size (an even size on a corner, an odd one in a square).
  const positions = new Map();
  for (const id of [...resizes.keys(), ...restores.keys()]) {
    const item = byId.get(id);
    const scale = restores.get(id)?.scale;
    const cells = resizes.get(id)?.cells || (scale ? tokenCells({ ...item, scale }) : 0);
    if (!cells) continue;
    const { useCorners, useCenter } = tokenCentreSnap(cells);
    const wanted = resizes.get(id)?.position || restores.get(id)?.position || item.position;
    const snapped = await OBR.scene.grid.snapPosition(wanted, 1, useCorners, useCenter).catch(() => null);
    if (Number.isFinite(snapped?.x) && Number.isFinite(snapped?.y) && !samePoint(snapped, item.position)) positions.set(id, snapped);
  }
  if (!isCurrentSceneEpoch(sceneEpoch)) return;
  for (const [id, position] of positions) suppressMovementHistory(id, position, 5000, { relocation: true });
  const ids = [...new Set([...resizes.keys(), ...restores.keys(), ...portraits.keys()])];
  await OBR.scene.items.updateItems(ids, (drafts) => {
    for (const draft of drafts) {
      const meta = draft.metadata?.[META_KEY] && typeof draft.metadata[META_KEY] === "object" ? draft.metadata[META_KEY] : {};
      const grow = resizes.get(draft.id);
      const back = restores.get(draft.id);
      const wear = portraits.get(draft.id);
      // The portrait first: it keeps the token's cells, which the size then sets.
      const worn = wear?.portrait ? setTokenPortrait(draft, wear.portrait) : false;
      if (wear?.image) restoreTokenImage(draft, wear);
      const grown = grow ? setTokenCells(draft, grow.cells) : false;
      // What the token had, kept with its first change: never a portrait worn without it.
      const before = grown || worn ? (grow?.before || wear?.before || null) : null;
      if (before) draft.metadata[META_KEY] = { ...meta, [TRANSFORMATION_TOKEN_BEFORE_FIELD]: { ...before, ...(shaped.has(draft.id) ? { shape: true } : {}) } };
      if (back) {
        if (back.image) restoreTokenImage(draft, back);
        if (back.scale) draft.scale = { x: back.scale.x, y: back.scale.y };
        const { [TRANSFORMATION_TOKEN_BEFORE_FIELD]: _gone, ...rest } = meta;
        draft.metadata[META_KEY] = rest;
      }
      const position = positions.get(draft.id);
      if (position) draft.position = { x: position.x, y: position.y };
    }
  });
}

// One pass at a time; a change during a pass asks for one more.
function reconcile() {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await reconcileOnce(currentSceneEpoch()).catch((error) => {
        console.warn("[transformation] token size:", error?.message || error);
      });
    } while (again);
  })().finally(() => { running = null; });
  return running;
}

export async function mountTransformationTokenSizeController() {
  if (mounted) return true;
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") return false;
  mounted = true;
  unsubscribe = subscribeSceneItemChanges(() => { void reconcile(); }, { domains: ["effects"] });
  const heard = OBR.broadcast?.onMessage?.(EMBERS_MATCHED_VISUAL_CHANNEL, ({ data } = {}) => cue(data));
  const own = onOwnMatchedVisual(cue);
  stopCues = () => { heard?.(); own(); };
  void reconcile();
  return true;
}

export function unmountTransformationTokenSizeController() {
  unsubscribe?.();
  unsubscribe = null;
  stopCues?.();
  stopCues = null;
  for (const { timer } of timers.values()) clearTimeout(timer);
  for (const kept of [giants, due, timers, cues]) kept.clear();
  mounted = false;
}
