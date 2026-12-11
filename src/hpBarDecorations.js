// L6-4 of the VTT's docs/PIANO_FASE_5.md (F5-D27 (a), F5-D28 (a)): in a host that draws decorations (contract 1.34) the
// HP bar and its number are no items. Each window works them out from the token it sees, with the same place, colours
// and rules as the items the GM writes on Owlbear (hpbar-items.js): background, fill, the temporary hit points' part,
// the number. What the players may not see carries visible: false, as the items do: the host fades it for the GM and
// leaves it out for the table and the players. A player's window has the hit points already cut down by the server
// («Cosa vedono i giocatori», F4-D16 (a)): the same rules give the same answer on them.
//
// L6-4b: each window mounts it from the background (hpBarRuntime.js) and gives its bars to the host; the item writers
// stay off (hpbar-items.js: mountHPBars) and take the old bars away once.
import OBR, { buildShape, buildText } from "@owlbear-rodeo/sdk";
import { hasCapability, offerDecorations } from "#platform";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { decorationLook, onDecorationLookChange, withDecorationLook } from "./decorationLook.js";
import { ID } from "./constants.js";
import {
  BAR_BG_COLOR, BAR_BG_OPACITY, BAR_BORDER_COLOR, BAR_FILL_OPACITY, BAR_INSET, HP_TEXT_FONT_SIZE,
  barLayoutFromBounds, hpColorByPct, hpTextPosition,
} from "./hpbar-items.js";
import { mapHpDisclosure } from "./options/optionsProjection.js";
import { quickHPBarSegments, quickHPStateOf, TEMP_HP_COLOR } from "./quickHpCore.js";

export const HP_DECORATION_SOURCE = "hp";
const META_KEY = `${ID}/meta`;
const ITEM_ONLY = ["id", "position", "createdUserId", "lastModified", "lastModifiedUserId", "metadata", "attachedTo"];
const clamp01 = (n) => Math.max(0, Math.min(1, n));

// A token that has hit points of its own (hpbar-items.js: hasCanonicalHP).
export function hasCanonicalHp(token) {
  const meta = token?.metadata?.[META_KEY];
  return !!meta && ((meta.hp ?? null) !== null || (meta.hpMax ?? null) !== null);
}

// An image token's bounds as if it were not rotated, from the item alone (no call to the host per token): its picture's
// size and its anchor (grid.offset) in the scene's dpi, times its scale. null for any other item.
export function imageTokenBounds(token, sceneDpi) {
  const width = Number(token?.image?.width), height = Number(token?.image?.height);
  const gridDpi = Number(token?.grid?.dpi), dpi = Number(sceneDpi);
  const x = Number(token?.position?.x), y = Number(token?.position?.y);
  if (token?.type !== "IMAGE" || !(width > 0 && height > 0 && gridDpi > 0 && dpi > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const unit = dpi / gridDpi;
  const scaleX = Math.abs(Number(token?.scale?.x ?? 1)) || 0, scaleY = Math.abs(Number(token?.scale?.y ?? 1)) || 0;
  const offsetX = Number(token?.grid?.offset?.x ?? width / 2), offsetY = Number(token?.grid?.offset?.y ?? height / 2);
  const flipX = Number(token?.scale?.x ?? 1) < 0, flipY = Number(token?.scale?.y ?? 1) < 0;
  const left = x - (flipX ? width - offsetX : offsetX) * unit * scaleX;
  const top = y - (flipY ? height - offsetY : offsetY) * unit * scaleY;
  const w = width * unit * scaleX, h = height * unit * scaleY;
  return { min: { x: left, y: top }, max: { x: left + w, y: top + h }, width: w, height: h, center: { x: left + w / 2, y: top + h / 2 } };
}

function decoration(item) {
  for (const field of ITEM_ONLY) delete item[field];
  return item;
}

// The bar's decorations for a token: bg, fg, temp (while there are temporary hit points shown) and the number. bounds:
// the token's bounds as if not rotated (imageTokenBounds); policy: the players' HP policy ({ map: { pc, ally, … } });
// look: the bars' look (L6-6: size of the height and of the number, opacity, under or above the token).
export function hpBarDecorationsOf(token, bounds, policy, look = { size: 1, opacity: 1, place: "below" }) {
  if (!token?.id || !bounds || !hasCanonicalHp(token)) return [];
  const meta = token.metadata[META_KEY];
  const hp = Number(meta.hp) || 0, hpMax = Number(meta.hpMax) || 0;
  const tempHp = Math.max(0, Math.floor(Number(meta.tempHp) || 0));
  const size = Number(look?.size) || 1, opacity = Number(look?.opacity) || 1;
  const { barW, barH, leftX, topY, tokenZ } = barLayoutFromBounds(bounds, token.zIndex, { size, place: look?.place });
  const fontSize = Math.round(HP_TEXT_FONT_SIZE * size);
  const at = { x: Number(token.position?.x) || 0, y: Number(token.position?.y) || 0 };
  const offset = (x, y) => ({ x: x - at.x, y: y - at.y });
  const attitude = String(meta.attitude || "").toLowerCase().trim() || null;
  const disclosure = mapHpDisclosure({ hp, hpMax, attitude }, policy);
  const pct = disclosure.mode === "status" ? disclosure.ratio : clamp01(hpMax > 0 ? hp / hpMax : 0);
  const tokenVisible = token.visible !== false;
  const barVisible = disclosure.mode !== "hidden" && tokenVisible;
  const textVisible = disclosure.mode === "exact" && tokenVisible;
  const showTemp = disclosure.mode === "exact" || disclosure.mode === "hidden";
  const segments = showTemp ? quickHPBarSegments({ hp, hpMax, tempHp }) : { hpRatio: pct, tempRatio: 0 };
  const inner = Math.max(0, barW - BAR_INSET * 2);
  const fillW = Math.floor(inner * segments.hpRatio);
  const tempW = Math.floor(inner * segments.tempRatio);
  const innerH = Math.max(1, barH - BAR_INSET * 2);
  const shape = (kind, width, height, x, y, z, fill, fillOpacity, stroke, strokeWidth) => withDecorationLook({
    ...decoration(buildShape()
      .shapeType("RECTANGLE")
      .width(width).height(height)
      .layer("ATTACHMENT")
      .disableAttachmentBehavior(["ROTATION", "VISIBLE", "COPY", "SCALE"])
      .visible(barVisible)
      .zIndex(z)
      .fillColor(fill).fillOpacity(fillOpacity)
      .strokeColor(stroke).strokeWidth(strokeWidth)
      .name(`HPBAR_${kind.toUpperCase()}`)
      .build()),
    id: `${token.id}|${kind}`, attachedTo: token.id, type: "SHAPE", offset: offset(x, y),
  }, { opacity });
  const list = [
    shape("bg", barW, barH, leftX, topY, tokenZ + 2, BAR_BG_COLOR, BAR_BG_OPACITY, BAR_BORDER_COLOR, 1),
    shape("fg", fillW, innerH, leftX + BAR_INSET, topY + BAR_INSET, tokenZ + 3, hpColorByPct(pct), BAR_FILL_OPACITY, "transparent", 0),
  ];
  if (tempW > 0) list.push(shape("temp", tempW, innerH, leftX + BAR_INSET + fillW, topY + BAR_INSET, tokenZ + 4, TEMP_HP_COLOR, BAR_FILL_OPACITY, "transparent", 0));
  const state = quickHPStateOf({ hp, hpMax, tempHp });
  const text = `${state.hp}/${state.hpMax}${state.tempHp > 0 ? ` +${state.tempHp}` : ""}`;
  const position = hpTextPosition(leftX, topY, barW, barH, text, fontSize);
  list.push(withDecorationLook({
    ...decoration(buildText()
      .plainText(text)
      .textType("PLAIN")
      .fontFamily('"Helvetica Neue", Helvetica, Arial, sans-serif')
      .fontSize(fontSize)
      .fontWeight(700)
      .lineHeight(1)
      .textAlign("CENTER")
      .textAlignVertical("MIDDLE")
      .fillColor("#f8fafc")
      .strokeColor("rgba(2,6,23,0.9)")
      .strokeWidth(2)
      .layer("ATTACHMENT")
      .disableAttachmentBehavior(["ROTATION", "VISIBLE", "COPY", "SCALE"])
      .zIndex(tokenZ + 1000)
      .visible(textVisible)
      .name("HP Text")
      .build()),
    id: `${token.id}|text`, attachedTo: token.id, type: "TEXT", offset: offset(position.x, position.y),
  }, { opacity }));
  return list;
}

// Every token's bar, from the items as they are: no call to the host per token.
export function hpBarDecorationsOfItems(items = [], sceneDpi, policy, look = decorationLook("hpBars")) {
  const list = [];
  for (const token of items) {
    if (!hasCanonicalHp(token)) continue;
    list.push(...hpBarDecorationsOf(token, imageTokenBounds(token, sceneDpi), policy, look));
  }
  return list;
}

let mounted = false;
let timer = 0;
let revision = 0;
let unsubscribers = [];
let offered = [];
let policy = { map: { pc: "exact", ally: "exact", neutral: "hidden", enemy: "hidden" } };
const shownListeners = new Set();

// L6-4c: whether this window draws the bars as decorations, and who wants to know when that changes (the elevation
// label sits above the bar).
export function hpBarDecorationsShown() {
  return mounted;
}

export function onHPBarDecorationsShown(listener) {
  shownListeners.add(listener);
  return () => shownListeners.delete(listener);
}

function tellShown() {
  for (const listener of shownListeners) {
    try { listener(mounted); } catch (error) { console.warn("[hp-decorations]", error); }
  }
}

// Where a token's bar starts (its top left corner), as drawn here: null without a bar.
export function hpBarDecorationAt(token, sceneDpi) {
  if (!mounted || !hasCanonicalHp(token)) return null;
  const bounds = imageTokenBounds(token, sceneDpi);
  if (!bounds) return null;
  const { size, place } = decorationLook("hpBars");
  const { leftX, topY } = barLayoutFromBounds(bounds, token.zIndex, { size, place });
  return { x: leftX, y: topY };
}

async function offerNow() {
  const own = ++revision;
  try {
    const [items, dpi] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.grid.getDpi().catch(() => 150)]);
    if (!mounted || own !== revision) return;
    const list = hpBarDecorationsOfItems(items, dpi, policy);
    offered = list;
    offerDecorations(HP_DECORATION_SOURCE, list.length ? list : null);
  } catch (error) {
    console.warn("[hp-decorations]", error);
  }
}

function schedule() {
  if (!mounted) return;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; void offerNow(); }, 50);
}

// The players' HP policy («Cosa vedono i giocatori»): a change draws the bars again.
export function setHPBarDecorationPolicy(next) {
  if (!next || typeof next !== "object" || JSON.stringify(next) === JSON.stringify(policy)) return;
  policy = next;
  schedule();
}

// L6-4c: the bars this window gives the host, as the bar items they replace (their metadata, size, text, visibility),
// for the fluidity room check (fluidityRoomCheck.js), which reads the bars from the scene's items.
export function hpBarDecorationsAsItems() {
  if (!mounted) return [];
  return offered.map((entry) => {
    const [targetId, kind] = [entry.attachedTo, entry.id.slice(entry.attachedTo.length + 1)];
    return {
      ...entry,
      id: `${HP_DECORATION_SOURCE}/${entry.id}`,
      metadata: kind === "text" ? { [`${ID}/hptext`]: { targetId } } : { [`${ID}/hpbar`]: { kind, targetId } },
    };
  });
}

export async function mountHPBarDecorations() {
  if (mounted || !hasCapability("tokenDecorations")) return false;
  mounted = true;
  unsubscribers = [
    subscribeSceneItemChanges(schedule, { domains: ["hp", "token-scale"], immediate: true }),
    OBR.scene.grid.onChange(schedule),
    onDecorationLookChange(schedule),
  ];
  window.addEventListener("pagehide", unmountHPBarDecorations, { once: true });
  schedule();
  tellShown();
  return true;
}

export async function unmountHPBarDecorations() {
  if (!mounted) return;
  mounted = false;
  revision++;
  clearTimeout(timer);
  timer = 0;
  for (const stop of unsubscribers) stop?.();
  unsubscribers = [];
  offered = [];
  offerDecorations(HP_DECORATION_SOURCE, null);
  tellShown();
}

export async function reconcileHPBarDecorations() {
  if (!mounted) return false;
  clearTimeout(timer);
  timer = 0;
  await offerNow();
  return true;
}
