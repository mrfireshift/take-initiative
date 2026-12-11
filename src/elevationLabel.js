import OBR, { buildLabel } from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { formatDistance } from "./distance3dCore.js";
import { readElevation } from "./distance3d.js";
import { isSpellBoardTokenActor } from "./spellBoardTokenCore.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { hasCapability } from "#platform";

const LABEL_OWNER_META = `${ID}/elevationLabelOf`;
const LABEL_LAYOUT_META = `${ID}/elevationLabelLayout`;
const HP_BAR_META = `${ID}/hpbar`;
const TOKEN_META_KEY = `${ID}/meta`;
const ELEVATION_FIELD = "elevation";
const LABEL_LAYOUT_VERSION = 5;
const LABEL_HEIGHT = 21;
const LABEL_BAR_GAP = 3;
const MAX_VIEW_SCALE = 1.35;
let mounted = false;
let running = false;
let queued = false;
let timer = 0;
let unsubscribeItems = null;
let unsubscribeHPBars = null;
let unsubscribeGrid = null;
const idleWaiters = new Set();

function resolveIdleWaiters() {
  if (running || queued || timer) return;
  for (const resolve of idleWaiters) resolve();
  idleWaiters.clear();
}

function waitForElevationIdle() {
  if (!running && !queued && !timer) return Promise.resolve();
  return new Promise((resolve) => idleWaiters.add(resolve));
}

function labelText(elevation, unit) {
  const arrow = elevation > 0 ? "\u25B2" : "\u25BC";
  const suffix = unit ? ` ${unit}` : "";
  return `${arrow} ${formatDistance(Math.abs(elevation), 2)}${suffix}`;
}

export function labelSpec(token, elevation, unit, hpBar) {
  const width = Math.max(54, Math.min(118, 26 + labelText(elevation, unit).length * 6.5));
  if (hpBar) {
    return {
      text: labelText(elevation, unit),
      width,
      x: Math.round(Number(hpBar.position?.x) || 0),
      y: Math.round((Number(hpBar.position?.y) || 0) - LABEL_HEIGHT - LABEL_BAR_GAP),
      color: "#111827",
    };
  }
  const scaleX = Math.abs(Number(token.scale?.x)) || 1;
  const scaleY = Math.abs(Number(token.scale?.y)) || 1;
  const tokenWidth = Math.max(1, (Number(token.width) || 70) * scaleX);
  const tokenHeight = Math.max(1, (Number(token.height) || 70) * scaleY);
  const diameter = Math.min(tokenWidth, tokenHeight);
  const left = Number(token.position?.x || 0) - tokenWidth / 2;
  const top = Number(token.position?.y || 0) - tokenHeight / 2;
  const radius = diameter / 2;
  const concentrationX = left + radius * (0.9 - Math.SQRT1_2);
  return {
    text: labelText(elevation, unit),
    width,
    x: Math.round(concentrationX - width / 2),
    y: Math.round(top + diameter * 0.76),
    color: "#111827",
  };
}

function differs(label, spec, tokenId) {
  return label.attachedTo !== tokenId ||
    label.position?.x !== spec.x || label.position?.y !== spec.y ||
    label.text?.plainText !== spec.text ||
    label.text?.width !== spec.width || label.text?.height !== LABEL_HEIGHT ||
    label.style?.backgroundColor !== spec.color ||
    label.metadata?.[LABEL_LAYOUT_META] !== LABEL_LAYOUT_VERSION ||
    (label.visible !== false) !== spec.visible;
}

// The label of a token, as the GM writes it on Owlbear; in the VTT the same label is a decoration (L6-1 of the VTT's
// docs/PIANO_FASE_5.md, elevationDecorations.js).
export function buildElevationLabelItem(token, spec) {
  const label = buildLabel()
    .plainText(spec.text)
    .position({ x: spec.x, y: spec.y })
    .width(spec.width).height(LABEL_HEIGHT)
    .padding(0)
    .fontFamily('"Helvetica Neue", Helvetica, Arial, sans-serif')
    .fontSize(13).fontWeight(700).lineHeight(1)
    .textAlign("CENTER").textAlignVertical("MIDDLE")
    .fillColor("#f8fafc").strokeColor("rgba(2,6,23,.75)").strokeWidth(1)
    .backgroundColor(spec.color).backgroundOpacity(0.86)
    .cornerRadius(LABEL_HEIGHT / 2).pointerWidth(0).pointerHeight(0)
    .pointerDirection("LEFT").maxViewScale(MAX_VIEW_SCALE)
    .attachedTo(token.id).layer("TEXT")
    .visible(spec.visible)
    .name(`Quota: ${token.name || "Token"}`)
    .metadata({
      [LABEL_OWNER_META]: token.id,
      [LABEL_LAYOUT_META]: LABEL_LAYOUT_VERSION,
    })
    .build();
  label.locked = true;
  label.disableHit = true;
  label.zIndex = 220010;
  return label;
}

export function elevationLabelTokens(items = []) {
  return items.filter((item) => {
    if (isSpellBoardTokenActor(item)) return true;
    if (item?.layer !== "CHARACTER") return false;
    if (!item?.attachedTo) return true;
    // A carried CHARACTER may still own the canonical elevation field. Keep
    // this exception scoped to that field instead of promoting arbitrary
    // attached scene items into actor labels.
    return Object.prototype.hasOwnProperty.call(
      item?.metadata?.[TOKEN_META_KEY] || {},
      ELEVATION_FIELD,
    );
  });
}

async function reconcileElevationLabels() {
  if (!mounted) return;
  if (running) {
    queued = true;
    return;
  }
  running = true;
  try {
    const [items, scale] = await Promise.all([
      OBR.scene.items.getItems(),
      OBR.scene.grid.getScale().catch(() => ({ parsed: { unit: "" } })),
    ]);
    const unit = String(scale?.parsed?.unit || "").trim();
    const tokens = elevationLabelTokens(items);
    const tokensById = new Map(tokens.map((item) => [item.id, item]));
    const labels = items.filter((item) => item.type === "LABEL" && item.metadata?.[LABEL_OWNER_META]);
    const labelsByOwner = new Map(labels.map((item) => [item.metadata[LABEL_OWNER_META], item]));
    const hpBarsByOwner = new Map(items
      .filter((item) => item.metadata?.[HP_BAR_META]?.kind === "bg")
      .map((item) => [item.metadata[HP_BAR_META].targetId, item]));
    const removeIds = [];
    const addItems = [];
    const updates = new Map();

    for (const label of labels) {
      const token = tokensById.get(label.metadata?.[LABEL_OWNER_META]);
      // One label per token: a second one (made by an older player client) kept its old text.
      const extra = labelsByOwner.get(label.metadata?.[LABEL_OWNER_META]) !== label;
      if (!token || readElevation(token) === 0 || extra) removeIds.push(label.id);
    }

    for (const token of tokens) {
      const elevation = readElevation(token);
      if (elevation === 0) continue;
      // OBR does not hide an attachment with its token: a token hidden from the players hides its label too.
      const spec = { ...labelSpec(token, elevation, unit, hpBarsByOwner.get(token.id)), visible: token.visible !== false };
      const current = labelsByOwner.get(token.id);
      if (!current) {
        addItems.push(buildElevationLabelItem(token, spec));
      } else if (differs(current, spec, token.id)) {
        updates.set(current.id, { tokenId: token.id, spec });
      }
    }

    if (removeIds.length) await OBR.scene.items.deleteItems(removeIds);
    if (addItems.length) await OBR.scene.items.addItems(addItems);
    if (updates.size) {
      await OBR.scene.items.updateItems(Array.from(updates.keys()), (draft) => {
        for (const label of draft) {
          const next = updates.get(label.id);
          if (!next) continue;
          const { tokenId, spec } = next;
          label.attachedTo = tokenId;
          label.position = { x: spec.x, y: spec.y };
          label.visible = spec.visible;
          label.locked = true;
          label.disableHit = true;
          label.layer = "TEXT";
          label.zIndex = 220010;
          label.style = label.style || {};
          label.style.backgroundColor = spec.color;
          label.style.backgroundOpacity = 0.86;
          label.style.cornerRadius = LABEL_HEIGHT / 2;
          label.style.pointerWidth = 0;
          label.style.pointerHeight = 0;
          label.style.pointerDirection = "LEFT";
          label.style.maxViewScale = MAX_VIEW_SCALE;
          label.text = label.text || {};
          label.text.type = "PLAIN";
          label.text.plainText = spec.text;
          label.text.width = spec.width;
          label.text.height = LABEL_HEIGHT;
          label.text.style = label.text.style || {};
          label.text.style.padding = 0;
          label.text.style.fontFamily = '"Helvetica Neue", Helvetica, Arial, sans-serif';
          label.text.style.fontSize = 13;
          label.text.style.fontWeight = 700;
          label.text.style.lineHeight = 1;
          label.text.style.textAlign = "CENTER";
          label.text.style.textAlignVertical = "MIDDLE";
          label.metadata = {
            ...(label.metadata || {}),
            [LABEL_OWNER_META]: tokenId,
            [LABEL_LAYOUT_META]: LABEL_LAYOUT_VERSION,
          };
        }
      });
    }
  } catch (error) {
    console.warn("[elevation-label] reconcile:", error);
  } finally {
    running = false;
    if (queued) {
      queued = false;
      scheduleElevationLabels();
    }
    resolveIdleWaiters();
  }
}

function scheduleElevationLabels() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    void reconcileElevationLabels();
  }, 80);
}

export async function cleanupOwnedElevationLabels() {
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (role !== "GM") return 0;
  const labels = await OBR.scene.items.getItems((item) => (
    item.type === "LABEL" && !!item.metadata?.[LABEL_OWNER_META]
  ));
  if (labels.length) await OBR.scene.items.deleteItems(labels.map((item) => item.id));
  return labels.length;
}

export async function reconcileAllElevationLabels() {
  if (!mounted) return false;
  clearTimeout(timer);
  timer = 0;
  await reconcileElevationLabels();
  await waitForElevationIdle();
  return true;
}

export async function mountElevationLabelWatcher() {
  if (mounted) return true;
  mounted = true;
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (!mounted) return false;
  // The labels are the GM's to write: a player client left mounted reconciled them too, twice with the GM.
  if (role !== "GM") {
    mounted = false;
    return false;
  }
  // L6-1 of the VTT's docs/PIANO_FASE_5.md: a host that draws decorations gets the labels from every window's
  // background (elevationDecorations.js); the GM's items made before go once, as when the option is turned off.
  if (hasCapability("tokenDecorations")) {
    mounted = false;
    await cleanupOwnedElevationLabels().catch((error) => console.warn("[elevation-label] cleanup:", error));
    return false;
  }
  unsubscribeItems = subscribeSceneItemChanges(scheduleElevationLabels, {
    domains: ["elevation"],
    immediate: true,
  });
  unsubscribeHPBars = subscribeSceneItemChanges(scheduleElevationLabels, {
    domains: ["hp"],
  });
  unsubscribeGrid = OBR.scene.grid.onChange(scheduleElevationLabels);
  scheduleElevationLabels();
  return true;
}

export async function unmountElevationLabelWatcher() {
  mounted = false;
  clearTimeout(timer);
  timer = 0;
  queued = false;
  unsubscribeItems?.();
  unsubscribeHPBars?.();
  unsubscribeGrid?.();
  unsubscribeItems = null;
  unsubscribeHPBars = null;
  unsubscribeGrid = null;
  await waitForElevationIdle();
}
