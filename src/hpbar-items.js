// src/hpbar-items.js
import OBR, { buildShape, buildText } from "@owlbear-rodeo/sdk";
import { hasCapability } from "#platform";
import { ID } from "./constants.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { reconcileOwnedSceneItems } from "./sceneItemReconcileCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { mapHpDisclosure } from "./options/optionsProjection.js";
import { attachmentBehaviorsWith, unrotatedTokenBounds } from "./tokenFootprintCore.js";
import { quickHPBarSegments, quickHPStateOf, TEMP_HP_COLOR } from "./quickHpCore.js";

/* ========= Chiavi metadata ========= */
const META_KEY         = `${ID}/meta`;    // nei token: { hp, hpMax, ... }
const HPBAR_META_FLAG  = `${ID}/hpbar`;   // nelle shape-barre: { kind: "bg"|"fg"|"temp", targetId }
const HPTEXT_META_FLAG = `${ID}/hptext`;  // text item: { targetId }

/* ========= Parametri estetici/posizionamento ========= */
// Barra “mini”: sottile, centrata, sotto al bordo, con lieve sovrapposizione
export const OVERLAP_FRAC     = 0.18; // quanto “entra” nel token (in % dell’altezza)
export const GAP_FRAC         = 0.015; // piccolo distacco verso il basso
export const BAR_INSET        = 2;
export const BAR_BG_COLOR     = "#0f172a";
export const BAR_BG_OPACITY   = 0.82;
export const BAR_BORDER_COLOR = "rgba(255,255,255,0.34)";
export const BAR_FILL_OPACITY = 0.96;
export const HP_TEXT_FONT_SIZE = 13;
const HP_WIDGET_RECOVERY_DELAY_MS = 500;
let   IS_GM            = false;

/* ========= Throttle/Batch (evita rate limit) ========= */
const FLUSH_MS  = 120;                  // aggiorna al massimo ogni 120ms
const _pending  = new Map();            // tokenId -> {hp, hpMax}
let   _flushT   = null;
let   _flushing = false;
let   _sceneEpoch = 0;
let   _readyListenerMounted = false;
let   _sceneItemListenerMounted = false;
let   _mounted = false;
let   _runtimeEnabled = false;
let   _unsubscribeReady = null;
let   _unsubscribeSceneItems = null;
let   _flushPromise = null;
let   _fastFillPromise = null;

// cache dell’ultimo stato applicato (evita update inutili)
const _last = new Map(); // tokenId -> {barW, barH, leftX, topY, pct, color}
const _barRefs = new Map(); // tokenId -> {fgId, inner, textId?}
const _fastFillPending = new Map(); // tokenId -> {hp, hpMax}
let _fastFillScheduled = false;
let _fastFillFlushing = false;
const _tokenRevision = new Map(); // tokenId -> ultimo aggiornamento richiesto
const _textRevision = new Map(); // tokenId -> ultimo testo richiesto
const _textQueues = new Map(); // tokenId -> coda seriale del testo HP
const _recoveryTimers = new Set();

function nextTokenRevision(tokenId) {
  const next = (_tokenRevision.get(tokenId) || 0) + 1;
  _tokenRevision.set(tokenId, next);
  return next;
}

function scheduleFlush(delay = FLUSH_MS) {
  if (_flushing || _flushT) return;
  _flushT = setTimeout(() => {
    _flushT = null;
    const operation = flushQueued();
    _flushPromise = operation;
    void operation.then(() => {
      if (_flushPromise === operation) _flushPromise = null;
    }, () => {
      if (_flushPromise === operation) _flushPromise = null;
    });
  }, Math.max(0, delay));
}

function resetRuntimeState() {
  _sceneEpoch += 1;
  if (_flushT) clearTimeout(_flushT);
  _flushT = null;
  _pending.clear();
  _last.clear();
  _barRefs.clear();
  _fastFillPending.clear();
  _fastFillScheduled = false;
  _tokenRevision.clear();
  _textRevision.clear();
  for (const timer of _recoveryTimers) clearTimeout(timer);
  _recoveryTimers.clear();
}

/* ========= Utils ========= */
const clamp   = (n, a, b) => Math.max(a, Math.min(b, n));
const clamp01 = (n) => clamp(n, 0, 1);

let playerHpPolicy = {
  map: { pc: "exact", ally: "exact", neutral: "hidden", enemy: "hidden" },
};

export function setHPBarPlayerPolicy(policy) {
  const next = policy && typeof policy === "object" ? policy : playerHpPolicy;
  const changed = JSON.stringify(next) !== JSON.stringify(playerHpPolicy);
  playerHpPolicy = next;
  if (changed) _last.clear();
  return changed;
}

// diff veloce fra due firme
function __diffSig(a = {}, b = {}) {
  const diff = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[k] !== b[k]) diff[k] = { from: a[k], to: b[k] };
  }
  return diff;
}

// Normalizza l'attitude
function getAttitude(item){
  try {
    const att = String(item?.metadata?.[META_KEY]?.attitude || "").toLowerCase().trim();
    return att || null;
  } catch { return null; }
}

function playerDisclosure(hp, hpMax, attitude) {
  return mapHpDisclosure({ hp, hpMax, attitude }, playerHpPolicy);
}

function hasStatusProjection() {
  return Object.values(playerHpPolicy?.map || {}).includes("status");
}

export function hpColorByPct(p){
  if (p > 0.66) return "#22c55e"; // verde
  if (p > 0.33) return "#f59e0b"; // ambra
  return "#ef4444";               // rosso
}

// CAP-TEMP: the temporary hit points of each token, from its metadata as last read; the text shows them as "+N". The
// text is the players' only with the exact HP (D5), as before.
const _tempHpById = new Map();

function rememberTempHp(tokenId, meta) {
  if (tokenId && meta) _tempHpById.set(tokenId, Math.max(0, Math.floor(Number(meta.tempHp) || 0)));
}

function hpTextValue(hp, hpMax, tokenId = "") {
  const state = quickHPStateOf({ hp, hpMax, tempHp: _tempHpById.get(tokenId) || 0 });
  return `${state.hp}/${state.hpMax}${state.tempHp > 0 ? ` +${state.tempHp}` : ""}`;
}

// fontSize: the number's size (L6-6 of the VTT: the decorations' look may change it; the items keep 12).
export function hpTextPosition(leftX, topY, barW, barH, value, fontSize = HP_TEXT_FONT_SIZE) {
  const estimatedWidth = String(value || "").length * fontSize * 0.58;
  return {
    x: Math.round(leftX + Math.max(BAR_INSET, (barW - estimatedWidth) / 2)),
    y: Math.round(topY + Math.max(0, (barH - fontSize) / 2)),
  };
}

function rememberHPTextRef(tokenId, textId) {
  if (!textId) return;
  const ref = _barRefs.get(tokenId);
  if (ref) _barRefs.set(tokenId, { ...ref, textId });
}

function scheduleFastFill() {
  if (_fastFillScheduled || _fastFillFlushing) return;
  _fastFillScheduled = true;
  setTimeout(() => {
    _fastFillScheduled = false;
    const operation = flushFastFills();
    _fastFillPromise = operation;
    void operation.then(() => {
      if (_fastFillPromise === operation) _fastFillPromise = null;
    }, () => {
      if (_fastFillPromise === operation) _fastFillPromise = null;
    });
  }, 0);
}

async function flushFastFills() {
  if (_fastFillFlushing) return;
  _fastFillFlushing = true;
  try {
    const entries = Array.from(_fastFillPending.entries());
    _fastFillPending.clear();
    if (!entries.length) return;

    // Una label può essere stata creata dal fallback dopo la prima cache delle barre.
    // Risolvi tutti gli eventuali ID mancanti con una sola lettura della scena.
    const missingTextTargets = new Set(entries
      .filter(([tokenId, next]) => next.epoch === _sceneEpoch && _barRefs.get(tokenId) && !_barRefs.get(tokenId).textId)
      .map(([tokenId]) => tokenId));
    if (missingTextTargets.size) {
      const sceneItems = await OBR.scene.items.getItems();
      for (const item of sceneItems) {
        const targetId = item.metadata?.[HPTEXT_META_FLAG]?.targetId;
        if (missingTextTargets.has(targetId)) rememberHPTextRef(targetId, item.id);
      }
    }

    const updatesById = new Map();
    for (const [tokenId, next] of entries) {
      if (next.epoch !== _sceneEpoch) continue;
      const ref = _barRefs.get(tokenId);
      if (!ref) continue;

      const pct = clamp01(next.hpMax > 0 ? next.hp / next.hpMax : 0);
      // CAP-TEMP: the fill on the total with the temporary hit points, and their part after it, as the flush does;
      // a part that appears or goes is the flush's to create or remove.
      const segments = ref.showTemp
        ? quickHPBarSegments({ hp: next.hp, hpMax: next.hpMax, tempHp: _tempHpById.get(tokenId) || 0 })
        : { hpRatio: pct, tempRatio: 0 };
      const fillW = Math.floor(ref.inner * segments.hpRatio);
      updatesById.set(ref.fgId, {
        width: fillW,
        fillColor: hpColorByPct(pct),
      });
      if (ref.tempId && segments.tempRatio > 0) {
        updatesById.set(ref.tempId, {
          width: Math.floor(ref.inner * segments.tempRatio),
          fillColor: TEMP_HP_COLOR,
          position: { x: ref.leftX + BAR_INSET + fillW, y: ref.topY + BAR_INSET },
        });
      }
      if (ref.textId) {
        const plainText = hpTextValue(next.hp, next.hpMax, tokenId);
        updatesById.set(ref.textId, {
          plainText,
          position: hpTextPosition(ref.leftX, ref.topY, ref.barW, ref.barH, plainText),
        });
      }
    }

    const ids = Array.from(updatesById.keys());
    if (!ids.length) return;
    await OBR.scene.items.updateItems(ids, (items) => {
      for (const item of items) {
        const update = updatesById.get(item.id);
        if (!update) continue;
        if (update.width !== undefined) {
          item.width = update.width;
          item.style = {
            ...(item.style || {}),
            fillColor: update.fillColor,
            fillOpacity: BAR_FILL_OPACITY,
          };
        }
        if (update.plainText !== undefined) {
          if (!item.text) item.text = { type: "PLAIN", plainText: update.plainText };
          item.text.type = "PLAIN";
          item.text.plainText = update.plainText;
        }
        if (update.position) item.position = update.position;
      }
    });
  } catch (error) {
    console.warn("[hpbar] fast batch error:", error?.message || error);
  } finally {
    _fastFillFlushing = false;
    if (_fastFillPending.size) scheduleFastFill();
  }
}

function queueFastFill(tokenId, hp, hpMax) {
  if (hasStatusProjection()) return;
  _fastFillPending.set(tokenId, {
    hp: Number(hp) || 0,
    hpMax: Number(hpMax) || 0,
    epoch: _sceneEpoch,
  });
  scheduleFastFill();
}

// Attende che la scena sia pronta (evita "No scene found")
async function waitForSceneReady(timeoutMs = 10000) {
  const start = Date.now();
  while (true) {
    try {
      await OBR.scene.getMetadata();
      return;
    } catch (e) {
      const msg = e?.message || e?.error?.message || "";
      if (msg.includes("No scene found") || msg.includes("MissingDataError")) {
        if (Date.now() - start > timeoutMs) throw e;
        await new Promise(r => setTimeout(r, 150));
        continue;
      }
      throw e;
    }
  }
}

// OBR non espone getItem(id): emuliamo
async function getItemById(id) {
  const all = await OBR.scene.items.getItems();
  return all.find(it => it.id === id) || null;
}

/* ========= Dimensioni e layout proporzionali ========= */

// Spessore/larghezza proporzionali alla taglia del token
export function computeBarSizeByToken(bbox){
  const W = bbox.width;
  const H = bbox.height;

  // Larghezza = 92% della larghezza del token (copre le caselle del token)
  const barW = Math.round(W * 0.92);

  // Altezza leggibile e proporzionata alla taglia del token (20..30 px)
  const barH = Math.round(Math.max(20, Math.min(30, H * 0.135)));

  return { barW, barH };
}

async function computeBarLayout(tokenId, tokenSnapshot = null){
  let b;
  try { b = await OBR.scene.items.getItemBounds([tokenId]); }
  catch { return null; }
  if (!b) return null;

  const tokenItem = tokenSnapshot || await getItemById(tokenId);
  // Measured on the token as if it were not rotated (lot L20): the bar follows its scale, never its rotation.
  const sceneDpi = await Promise.resolve().then(() => OBR.scene.grid.getDpi()).catch(() => null);
  b = unrotatedTokenBounds(b, tokenItem, sceneDpi);
  return barLayoutFromBounds(b, tokenItem?.zIndex);
}

// The bar's place from the token's bounds as if it were not rotated (L6-4a of the VTT: the decorations use it too).
// size and place: the decorations' look in the VTT (L6-6): the bar's height times size, under or above the token; the
// items keep 1 and "below".
export function barLayoutFromBounds(b, zIndex = 0, { size = 1, place = "below" } = {}) {
  const base = computeBarSizeByToken(b);
  const barW = base.barW;
  const barH = Math.round(base.barH * size);

  // sotto al token: 2% di distacco e 6% di sovrapposizione al bordo
  const gap     = Math.max(1, Math.round(b.height * GAP_FRAC));
  const overlap = Math.round(b.height * OVERLAP_FRAC);

  const cx   = (b.min.x + b.max.x) / 2;
  const leftX = Math.round(cx - barW / 2);
  const topY  = place === "above"
    ? Math.round(b.min.y + overlap - gap - barH)
    : Math.round(b.max.y - overlap + gap);

  const tokenZ    = zIndex ?? 0;

  return { barW, barH, leftX, topY, tokenZ };
}

// Trasformazioni (16/11/2026): the bar and its number keep their own size whatever the token's. Owlbear may hand them
// the token's scale when it changes (a form's size, lot W4b): the flush puts it back to 1, and does not inherit it.
function hasHPBarOwnScale(it) {
  return Math.abs(Number(it?.scale?.x ?? 1)) === 1 && Math.abs(Number(it?.scale?.y ?? 1)) === 1
    && (Array.isArray(it?.disableAttachmentBehavior) ? it.disableAttachmentBehavior : []).includes("SCALE");
}

function restoreHPBarOwnScale(it) {
  if (Math.abs(Number(it?.scale?.x ?? 1)) !== 1 || Math.abs(Number(it?.scale?.y ?? 1)) !== 1) it.scale = { x: 1, y: 1 };
  it.disableAttachmentBehavior = attachmentBehaviorsWith(it.disableAttachmentBehavior, "ROTATION", "VISIBLE", "COPY", "SCALE");
}

// Whether the flush's update would change this bar or label: the same fields, with the same rules, as its updater.
// An item already in that state stays out of the write, which would otherwise reach every client as a change.
function hpBarUpdateChangesItem(it, u) {
  if (it.locked !== true || it.disableHit !== true) return true;
  if (!hasHPBarOwnScale(it)) return true;
  if (u.position && (it.position?.x !== u.position.x || it.position?.y !== u.position.y)) return true;
  if (u.zIndex !== undefined && it.zIndex !== u.zIndex) return true;
  if (u.visible !== undefined && it.visible !== !!u.visible) return true;
  if (u.plainText !== undefined && (it.text?.type !== "PLAIN" || it.text?.plainText !== u.plainText)) return true;
  if (!it.text) {
    if (u.width !== undefined && it.width !== u.width) return true;
    if (u.height !== undefined && it.height !== u.height) return true;
    if (!u.fillColor && u.fillOpacity === undefined) return false;
    const style = it.style || {};
    return (!!u.fillColor && style.fillColor !== u.fillColor)
      || (u.fillOpacity !== undefined && style.fillOpacity !== u.fillOpacity)
      || (u.strokeColor !== undefined && style.strokeColor !== u.strokeColor)
      || (u.strokeWidth !== undefined && style.strokeWidth !== u.strokeWidth);
  }
  const style = it.text.style || {};
  return (u.fontFamily !== undefined && style.fontFamily !== u.fontFamily)
    || (u.fontSize !== undefined && style.fontSize !== u.fontSize)
    || (u.fontWeight !== undefined && style.fontWeight !== u.fontWeight)
    || style.lineHeight !== 1
    || style.textAlign !== "CENTER"
    || style.textAlignVertical !== "MIDDLE"
    || (u.fillColor !== undefined && style.fillColor !== u.fillColor)
    || (u.strokeColor !== undefined && style.strokeColor !== u.strokeColor)
    || (u.strokeWidth !== undefined && style.strokeWidth !== u.strokeWidth);
}

/* ========= Creazione & ricerca shape ========= */

function hpBarIdentity(tokenId, kind) {
  return `${tokenId}|${kind}`;
}

// CAP-TEMP: "temp" is the light cyan part of the temporary hit points, after the fill, only while there are some.
function hpBarItemIdentity(item) {
  const metadata = item?.metadata?.[HPBAR_META_FLAG];
  return metadata?.targetId && (metadata.kind === "bg" || metadata.kind === "fg" || metadata.kind === "temp")
    ? hpBarIdentity(metadata.targetId, metadata.kind)
    : "";
}

// withTemp: the token has temporary hit points shown on its bar; without, an old temporary part is removed.
async function createHPBars(
  tokenId,
  sceneEpoch = currentSceneEpoch(),
  layout = null,
  itemsSnapshot = null,
  { withTemp = false } = {},
){
  const L = layout || await computeBarLayout(tokenId);
  if (!L) return null;
  const { barW, barH, leftX, topY, tokenZ } = L;

  const bg = buildShape()
    .shapeType("RECTANGLE")
    .width(barW).height(barH)
    .position({ x: leftX, y: topY })
    .attachedTo(tokenId).locked(true).disableHit(true)
    .layer("ATTACHMENT")
    .disableAttachmentBehavior(["ROTATION","VISIBLE","COPY","SCALE"])
    .visible(false) // GM-only
    .zIndex(tokenZ + 2)
    .fillColor(BAR_BG_COLOR).fillOpacity(BAR_BG_OPACITY)
    .strokeColor(BAR_BORDER_COLOR).strokeWidth(1)
    .metadata({ [HPBAR_META_FLAG]: { kind: "bg", targetId: tokenId } })
    .name("HPBAR_BG")
    .build();

  const fg = buildShape()
    .shapeType("RECTANGLE")
    .width(0) // impostata nel layout
    .height(Math.max(1, barH - BAR_INSET * 2))
    .position({ x: leftX + BAR_INSET, y: topY + BAR_INSET })
    .attachedTo(tokenId).locked(true).disableHit(true)
    .layer("ATTACHMENT")
    .disableAttachmentBehavior(["ROTATION","VISIBLE","COPY","SCALE"])
    .visible(false)
    .zIndex(tokenZ + 3)
    .fillColor("#22c55e").fillOpacity(BAR_FILL_OPACITY)
    .strokeColor("transparent").strokeWidth(0)
    .metadata({ [HPBAR_META_FLAG]: { kind: "fg", targetId: tokenId } })
    .name("HPBAR_FG")
    .build();

  const temp = withTemp ? buildShape()
    .shapeType("RECTANGLE")
    .width(0) // impostata nel layout
    .height(Math.max(1, barH - BAR_INSET * 2))
    .position({ x: leftX + BAR_INSET, y: topY + BAR_INSET })
    .attachedTo(tokenId).locked(true).disableHit(true)
    .layer("ATTACHMENT")
    .disableAttachmentBehavior(["ROTATION","VISIBLE","COPY","SCALE"])
    .visible(false)
    .zIndex(tokenZ + 4)
    .fillColor(TEMP_HP_COLOR).fillOpacity(BAR_FILL_OPACITY)
    .strokeColor("transparent").strokeWidth(0)
    .metadata({ [HPBAR_META_FLAG]: { kind: "temp", targetId: tokenId } })
    .name("HPBAR_TEMP")
    .build() : null;

  const result = await reconcileOwnedSceneItems({
    desired: [
      { identity: hpBarIdentity(tokenId, "bg"), item: bg, tokenId },
      { identity: hpBarIdentity(tokenId, "fg"), item: fg, tokenId },
      ...(temp ? [{ identity: hpBarIdentity(tokenId, "temp"), item: temp, tokenId }] : []),
    ],
    readItems: () => OBR.scene.items.getItems((item) => (
      item?.metadata?.[HPBAR_META_FLAG]?.targetId === tokenId
    )),
    identityOfItem: hpBarItemIdentity,
    isCompatible: (item, spec) => (
      item.type === "SHAPE"
      && item.attachedTo === spec.tokenId
      && item.layer === "ATTACHMENT"
    ),
    buildItem: (spec) => spec.item,
    addItems: (items) => OBR.scene.items.addItems(items),
    deleteItems: (ids) => OBR.scene.items.deleteItems(ids),
    isCurrent: () => isCurrentSceneEpoch(sceneEpoch),
    initialItems: Array.isArray(itemsSnapshot)
      ? itemsSnapshot.filter((item) => item?.metadata?.[HPBAR_META_FLAG]?.targetId === tokenId)
      : null,
  });
  return {
    bg: result.itemsByIdentity.get(hpBarIdentity(tokenId, "bg")) || null,
    fg: result.itemsByIdentity.get(hpBarIdentity(tokenId, "fg")) || null,
    temp: withTemp ? result.itemsByIdentity.get(hpBarIdentity(tokenId, "temp")) || null : null,
  };
}

/* ========= Coda aggiornamenti (batch) ========= */
function queueToken(tokenId, hp, hpMax){
  const nHP  = Number(hp)    || 0;
  const nMax = Number(hpMax) || 0;
  const revision = nextTokenRevision(tokenId);
  _pending.set(tokenId, { hp: nHP, hpMax: nMax, revision, epoch: _sceneEpoch });

  scheduleFlush(FLUSH_MS);
}

async function flushQueued(){
  if (_flushing) {
    scheduleFlush(0);
    return;
  }
  _flushing = true;

  const hpTextUpdates = [];
  const candidates = [];
  const operationEpoch = currentSceneEpoch();
  let entries = [];
  try {
    await waitForSceneReady();
    if (!isCurrentSceneEpoch(operationEpoch)) return;

    entries = Array.from(_pending.entries());
    _pending.clear();
    if (!entries.length) { return; }

    const idsToUpdate = [];
    const updatesById = new Map();

    // mappa: tokenId -> textItem (se esiste)
    const allItemsNow = await OBR.scene.items.getItems();
    const itemsById = new Map(allItemsNow.map(it => [it.id, it]));
    const hptextByToken = new Map();
    const hptextCountsByToken = new Map();
    const hpbarKindsByToken = new Map();
    // The tokens whose bar or number carries a scale of its own (hasHPBarOwnScale): they are written again.
    const rescaledTokenIds = new Set();
    for (const it of allItemsNow) {
      const m = it.metadata?.[HPTEXT_META_FLAG];
      if (m?.targetId) {
        hptextByToken.set(m.targetId, it);
        hptextCountsByToken.set(m.targetId, (hptextCountsByToken.get(m.targetId) || 0) + 1);
        if (!hasHPBarOwnScale(it)) rescaledTokenIds.add(m.targetId);
      }
      const barMeta = it.metadata?.[HPBAR_META_FLAG];
      if (barMeta?.targetId && !hasHPBarOwnScale(it)) rescaledTokenIds.add(barMeta.targetId);
      if (barMeta?.targetId) {
        if (!hpbarKindsByToken.has(barMeta.targetId)) hpbarKindsByToken.set(barMeta.targetId, new Map());
        const counts = hpbarKindsByToken.get(barMeta.targetId);
        counts.set(barMeta.kind, (counts.get(barMeta.kind) || 0) + 1);
        if ((barMeta.kind === "bg" || barMeta.kind === "fg" || barMeta.kind === "temp") && (
          it.type !== "SHAPE"
          || it.attachedTo !== barMeta.targetId
          || it.layer !== "ATTACHMENT"
        )) {
          counts.set("invalid", (counts.get("invalid") || 0) + 1);
        }
      }
    }

    for (const [tokenId, { hp, hpMax, revision, epoch }] of entries){
      if (epoch !== _sceneEpoch || _tokenRevision.get(tokenId) !== revision) continue;
      // Ricava item+nome (solo per log)
      const item = itemsById.get(tokenId) || null;
      if (!item) continue;
      rememberTempHp(tokenId, item.metadata?.[META_KEY]);

      // Layout
      const layout = await computeBarLayout(tokenId, item);
      if (!layout) { continue; }

      const { barW, barH, leftX, topY, tokenZ } = layout;
      const canonicalPct = clamp01(hpMax > 0 ? hp / hpMax : 0);
      const att = getAttitude(item);
      const disclosure = playerDisclosure(hp, hpMax, att);
      const pct = disclosure.mode === "status"
        ? disclosure.ratio
        : canonicalPct;
      const color = hpColorByPct(pct);
      // A hidden token (the GM's choice) shows the players nothing of its hit points, whatever the policy allows
      // (lot L16, HP-02). The GM still sees the bar: OBR shows hidden items to the GM.
      const tokenVisible = item.visible !== false;
      const playerBarVisible = disclosure.mode !== "hidden" && tokenVisible;
      const playerTextVisible = disclosure.mode === "exact" && tokenVisible;
      // CAP-TEMP: the temporary hit points after the HP, on their total, where the players see the exact HP or
      // nothing of them (D5): a bar or a status they see would tell them the reserve.
      const showTemp = disclosure.mode === "exact" || disclosure.mode === "hidden";
      const segments = showTemp
        ? quickHPBarSegments({ hp, hpMax, tempHp: _tempHpById.get(tokenId) || 0 })
        : { hpRatio: pct, tempRatio: 0 };
      const inner = Math.max(0, barW - BAR_INSET * 2);
      const fillW = Math.floor(inner * segments.hpRatio);
      const tempW = Math.floor(inner * segments.tempRatio);

      // Firma di dedup (include hp/hpMax)
      const sig = {
        barW, barH, leftX, topY, pct, color, hp, hpMax, fillW, tempW,
        playerMode: disclosure.mode,
        playerBarVisible,
        playerTextVisible,
      };
      const last = _last.get(tokenId);
      if (last) {
        const ds = __diffSig(last, sig);
        const keysChanged = Object.keys(ds);
        const barKinds = hpbarKindsByToken.get(tokenId);
        const textItem = hptextByToken.get(tokenId);
        const textIsCurrent = hptextCountsByToken.get(tokenId) === 1
          && textItem?.type === "TEXT"
          && textItem?.attachedTo === tokenId
          && textItem?.layer === "ATTACHMENT"
          && textItem?.text?.plainText === hpTextValue(hp, hpMax, tokenId)
          && textItem?.visible === playerTextVisible;
        if (!keysChanged.length
          && !rescaledTokenIds.has(tokenId)
          && barKinds?.get("bg") === 1
          && barKinds?.get("fg") === 1
          && (barKinds?.get("temp") || 0) === (tempW > 0 ? 1 : 0)
          && !barKinds?.get("shadow")
          && !barKinds?.get("invalid")
          && textIsCurrent) {
          continue;
        }
      }

      // Crea prima gli elementi mancanti e pulisce duplicati/legacy soltanto
      // dopo aver verificato una coppia completa nella scena corrente.
      const { bg, fg, temp } = await createHPBars(
        tokenId,
        operationEpoch,
        layout,
        allItemsNow,
        { withTemp: tempW > 0 },
      );
      if (!bg || !fg) continue;

      // La policy Player controlla separatamente geometria pubblica e testo;
      // il GM vede comunque gli attachment anche quando visible=false.
      updatesById.set(bg.id, {
        width: barW, height: barH,
        position: { x: leftX, y: topY },
        zIndex: tokenZ + 2,
        fillColor: BAR_BG_COLOR,
        fillOpacity: BAR_BG_OPACITY,
        strokeColor: BAR_BORDER_COLOR,
        strokeWidth: 1,
        visible: playerBarVisible,
      });
      updatesById.set(fg.id, {
        width: fillW, height: Math.max(1, barH - BAR_INSET * 2),
        position: { x: leftX + BAR_INSET, y: topY + BAR_INSET },
        zIndex: tokenZ + 3,
        fillColor: color, fillOpacity: BAR_FILL_OPACITY,
        strokeColor: "transparent",
        strokeWidth: 0,
        visible: playerBarVisible,
      });
      idsToUpdate.push(bg.id, fg.id);
      if (temp) {
        updatesById.set(temp.id, {
          width: tempW, height: Math.max(1, barH - BAR_INSET * 2),
          position: { x: leftX + BAR_INSET + fillW, y: topY + BAR_INSET },
          zIndex: tokenZ + 4,
          fillColor: TEMP_HP_COLOR, fillOpacity: BAR_FILL_OPACITY,
          strokeColor: "transparent",
          strokeWidth: 0,
          visible: playerBarVisible,
        });
        idsToUpdate.push(temp.id);
      }

      // riallinea anche il TEXT se esiste (NO width/height sui TextItem)
      const txt = hptextByToken.get(tokenId);
      if (txt) {
        const plainText = hpTextValue(hp, hpMax, tokenId);
        updatesById.set(txt.id, {
          position: hpTextPosition(leftX, topY, barW, barH, plainText),
          zIndex: tokenZ + 1000,
          visible: playerTextVisible,
          plainText,
          fontFamily: '"Figtree", "Segoe UI", system-ui, sans-serif',
          fontSize: HP_TEXT_FONT_SIZE,
          fontWeight: 700,
          fillColor: "#f8fafc",
          strokeColor: "rgba(2,6,23,0.9)",
          strokeWidth: 2,
        });
        idsToUpdate.push(txt.id);
      }

      candidates.push({ tokenId, hp, hpMax, revision, epoch, sig, bgId: bg.id, fgId: fg.id, tempId: temp?.id || null,
        showTemp, textId: txt?.id || null, inner });
    }

    let updatedIds = new Set();
    if (idsToUpdate.length) {
      // ricontrollo esistenza id prima di aggiornare
      const current = await OBR.scene.items.getItems(idsToUpdate);
      const existing = new Set(current.map(i => i?.id).filter(Boolean));
      const finalIds = Array.from(new Set(idsToUpdate.filter(id => existing.has(id))));

      if (finalIds.length) {
        // The items just read are the base of the update: given ids, the SDK would read the same items again.
        const finalIdSet = new Set(finalIds);
        const finalItems = current.filter((item, index, list) => (
          finalIdSet.has(item?.id) && list.findIndex((other) => other?.id === item.id) === index
        ));
        // Only the items whose values differ are written; with none, there is nothing to send. The others are
        // already as wanted, so they count as updated for the cache below.
        const changedItems = finalItems.filter((item) => {
          const update = updatesById.get(item.id);
          return !!update && hpBarUpdateChangesItem(item, update);
        });
        if (changedItems.length) await OBR.scene.items.updateItems(changedItems, (items) => {
          for (const it of items) {
            const u = updatesById.get(it.id);
            if (!u) { continue; }
            it.locked = true;
            it.disableHit = true;
            restoreHPBarOwnScale(it);

            const isText = !!it.text;

            if (!isText) {
              // SHAPE (bg/fg): ok width/height/pos/zIndex/visible + fill
              if (u.width       !== undefined) { it.width = u.width; }
              if (u.height      !== undefined) { it.height = u.height; }
              if (u.position)                   { it.position = u.position; }
              if (u.zIndex      !== undefined) { it.zIndex = u.zIndex; }
              if (u.visible     !== undefined) { it.visible = !!u.visible; }
              if (u.plainText   !== undefined) {
                it.text.type = "PLAIN";
                it.text.plainText = u.plainText;
              }

              if (u.fillColor || u.fillOpacity !== undefined) {
                it.style = { ...(it.style || {}) };
                if (u.fillColor)                 { it.style.fillColor   = u.fillColor; }
                if (u.fillOpacity !== undefined) { it.style.fillOpacity = u.fillOpacity; }
                if (u.strokeColor !== undefined) { it.style.strokeColor = u.strokeColor; }
                if (u.strokeWidth !== undefined) { it.style.strokeWidth = u.strokeWidth; }
              }
            } else {
              // TEXT: solo pos/zIndex/visibilità (no width/height/no fill)
              if (u.position)                   { it.position = u.position; }
              if (u.zIndex      !== undefined) { it.zIndex = u.zIndex; }
              if (u.visible     !== undefined) { it.visible = !!u.visible; }
              if (u.plainText   !== undefined) {
                it.text.type = "PLAIN";
                it.text.plainText = u.plainText;
              }
              it.text.style = {
                ...(it.text.style || {}),
                fontFamily: u.fontFamily ?? it.text.style?.fontFamily,
                fontSize: u.fontSize ?? it.text.style?.fontSize,
                fontWeight: u.fontWeight ?? it.text.style?.fontWeight,
                lineHeight: 1,
                textAlign: "CENTER",
                textAlignVertical: "MIDDLE",
                fillColor: u.fillColor ?? it.text.style?.fillColor,
                strokeColor: u.strokeColor ?? it.text.style?.strokeColor,
                strokeWidth: u.strokeWidth ?? it.text.style?.strokeWidth,
              };
            }
          }
        });
        updatedIds = new Set(finalIds);
      }
    }

    // La cache rappresenta soltanto aggiornamenti confermati da OBR.
    for (const candidate of candidates) {
      if (candidate.epoch !== _sceneEpoch) continue;
      if (_tokenRevision.get(candidate.tokenId) !== candidate.revision) continue;
      if (!updatedIds.has(candidate.bgId) || !updatedIds.has(candidate.fgId)) continue;
      if (candidate.tempId && !updatedIds.has(candidate.tempId)) continue;
      _last.set(candidate.tokenId, candidate.sig);
      _barRefs.set(candidate.tokenId, {
        fgId: candidate.fgId,
        tempId: candidate.tempId,
        showTemp: candidate.showTemp,
        inner: candidate.inner,
        textId: candidate.textId,
        leftX: candidate.sig.leftX,
        topY: candidate.sig.topY,
        barW: candidate.sig.barW,
        barH: candidate.sig.barH,
      });
      if (!candidate.textId || !updatedIds.has(candidate.textId)) hpTextUpdates.push(candidate);
    }

    // Pulizia orfani (barre senza token target)
    const all = await OBR.scene.items.getItems();
    const ids = new Set(all.map(i => i.id));
    const toRemove = [];
    for (const it of all){
      const m = it.metadata?.[HPBAR_META_FLAG];
      if (m && !ids.has(m.targetId)) toRemove.push(it.id);
    }
    if (toRemove.length) {
      await OBR.scene.items.deleteItems(toRemove);
    }

  } catch (e) {
    console.warn("[hpbar] flush error:", describeHPBarError(e));
    if (isCurrentSceneEpoch(operationEpoch)) {
      for (const [tokenId, pending] of entries) {
        if (pending.epoch !== _sceneEpoch) continue;
        const newer = _pending.get(tokenId);
        if (!newer || newer.revision < pending.revision) {
          _pending.set(tokenId, pending);
        }
      }
    }
  } finally {
    _flushing = false;
    if (_pending.size) scheduleFlush(0);
  }

  // Il testo segue le barre senza trattenere il lock del batch grafico.
  for (const { tokenId, hp, hpMax, revision, epoch } of hpTextUpdates) {
    if (epoch !== _sceneEpoch || _tokenRevision.get(tokenId) !== revision) continue;
    await syncHPTextNow(tokenId, hp, hpMax);
  }
}

// An error of the flush as text: Owlbear's come as { error: { name, message } }, and a reconcile that gave up keeps
// the last refusal in `cause`. Without this the console showed only «{error: {…}}» (found in a room test, 28/11).
function describeHPBarError(error) {
  const text = (value) => {
    if (!value) return "";
    if (typeof value !== "object") return String(value);
    const message = value.message || value.error?.message || value.error?.name;
    if (message) return String(message);
    try { return JSON.stringify(value); } catch { return String(value); }
  };
  const main = text(error);
  return error?.cause ? `${main} ← ${text(error.cause)}` : main;
}

/* ========= Entrypoint pubblico ========= */
function hasCanonicalHP(meta) {
  return !!meta && ((meta.hp ?? null) !== null || (meta.hpMax ?? null) !== null);
}

async function queueCanonicalHPItems() {
  if (!_runtimeEnabled || !IS_GM) return;
  const items = await OBR.scene.items.getItems();
  if (!_runtimeEnabled || !IS_GM) return;
  for (const item of items) {
    const meta = item.metadata?.[META_KEY];
    if (!hasCanonicalHP(meta)) continue;
    rememberTempHp(item.id, meta);
    queueToken(item.id, Number(meta.hp) || 0, Number(meta.hpMax) || 0);
  }
  if (_flushT) clearTimeout(_flushT);
  _flushT = null;
  scheduleFlush(0);
}

export async function removeHPWidgetsBatchNow(tokenIds = []) {
  const targets = new Set(
    (Array.isArray(tokenIds) ? tokenIds : [tokenIds])
      .map((tokenId) => String(tokenId || "").trim())
      .filter(Boolean),
  );
  if (!targets.size) return;
  const epoch = _sceneEpoch;
  const pendingTexts = [];
  for (const tokenId of targets) {
    _pending.delete(tokenId);
    _fastFillPending.delete(tokenId);
    _last.delete(tokenId);
    _barRefs.delete(tokenId);
    _tokenRevision.set(tokenId, (_tokenRevision.get(tokenId) || 0) + 1);
    _textRevision.set(tokenId, (_textRevision.get(tokenId) || 0) + 1);
    const pendingText = _textQueues.get(tokenId);
    if (pendingText) pendingTexts.push(pendingText);
  }
  if (pendingTexts.length) await Promise.allSettled(pendingTexts);
  if (epoch !== _sceneEpoch) return;
  const widgets = await OBR.scene.items.getItems((item) => {
    const hpBarTargetId = item.metadata?.[HPBAR_META_FLAG]?.targetId;
    const hpTextTargetId = item.metadata?.[HPTEXT_META_FLAG]?.targetId;
    return targets.has(hpBarTargetId) || targets.has(hpTextTargetId);
  });
  if (epoch !== _sceneEpoch) return;
  if (widgets.length) await OBR.scene.items.deleteItems(widgets.map((item) => item.id));
}

export async function removeHPWidgetsNow(tokenId) {
  return removeHPWidgetsBatchNow([tokenId]);
}

export async function mountHPBars(){
  const { deferInitialSync = false, observeSceneItems = true } = arguments[0] || {};
  // L6-4b of the VTT: with a host that draws decorations the bars are decorations (hpBarDecorations.js). Nothing here
  // mounts, in the background or in the tracker, so no bar item is written (the quick fill and the number included);
  // the GM's old bars and numbers go away once, as when the option is turned off.
  if (hasCapability("tokenDecorations")) {
    await cleanupOwnedHPWidgets().catch((error) => console.warn("[hpbar] cleanup:", error?.message || error));
    return false;
  }
  _runtimeEnabled = true;
  if (_mounted) {
    if (!deferInitialSync && IS_GM) await queueCanonicalHPItems();
    return IS_GM;
  }
  _mounted = true;
  try {
    const role =
      (await OBR.player?.getRole?.()) ||
      (await OBR.room?.getRole?.()) || "PLAYER";
    IS_GM = String(role).toUpperCase() === "GM";
  } catch { IS_GM = false; }

  if (!deferInitialSync) {
    await waitForSceneReady();

    if (IS_GM) {
      const all = await OBR.scene.items.getItems();
      const oldShadows = all
        .filter(it => it.metadata?.[HPBAR_META_FLAG]?.kind === "shadow")
        .map(it => it.id);
      if (oldShadows.length) await OBR.scene.items.deleteItems(oldShadows);

      await queueCanonicalHPItems();
    }
  }

  if (!_readyListenerMounted) {
    _readyListenerMounted = true;
    _unsubscribeReady = OBR.scene.onReadyChange((ready) => {
      resetRuntimeState();
      if (!ready || !observeSceneItems || !IS_GM || !_runtimeEnabled || !_mounted) return;
      void queueCanonicalHPItems().catch((error) => {
        console.warn("[hpbar] scene ready sync error:", error?.message || error);
      });
    });
  }

  if (observeSceneItems && !_sceneItemListenerMounted) {
    _sceneItemListenerMounted = true;
    _unsubscribeSceneItems = subscribeSceneItemChanges(({ items }) => {
      if (!IS_GM || !_runtimeEnabled || !_mounted) return;
      for (const cur of items) {
        if (cur.metadata?.[HPBAR_META_FLAG]) continue;
        const m = cur.metadata?.[META_KEY];
        if (!hasCanonicalHP(m)) continue;
        rememberTempHp(cur.id, m);
        queueToken(cur.id, Number(m.hp)||0, Number(m.hpMax)||0);
      }
    }, { filter: (event) => event.flags.hpBars || event.flags.tokenScale });
  }
  return IS_GM;
}

export async function syncInitialHPBars() {
  return reconcileAllHPBars();
}

export function syncHPBarNow(tokenId, hp, hpMax) {
  if (!_runtimeEnabled || !_mounted || !IS_GM) return;
  try {
    queueFastFill(tokenId, hp, hpMax);
    queueToken(tokenId, Number(hp) || 0, Number(hpMax) || 0);
    if (_flushT) clearTimeout(_flushT);
    _flushT = null;
    scheduleFlush(0);
  } catch {}
}

function hpTextIdentity(tokenId) {
  return `hptext|${tokenId}`;
}

function buildHPTextItem(spec) {
  return buildText()
    .plainText(spec.text)
    .textType("PLAIN")
    .fontFamily('"Figtree", "Segoe UI", system-ui, sans-serif')
    .fontSize(HP_TEXT_FONT_SIZE)
    .fontWeight(700)
    .lineHeight(1)
    .textAlign("CENTER")
    .textAlignVertical("MIDDLE")
    .fillColor("#f8fafc")
    .strokeColor("rgba(2,6,23,0.9)")
    .strokeWidth(2)
    .position(spec.position)
    .layer("ATTACHMENT")
    .attachedTo(spec.tokenId)
    .locked(true)
    .disableHit(true)
    .disableAttachmentBehavior(["ROTATION","VISIBLE","COPY","SCALE"])
    .zIndex(spec.zIndex)
    .visible(spec.visible)
    .metadata({ [HPTEXT_META_FLAG]: { targetId: spec.tokenId } })
    .name("HP Text")
    .build();
}

function hpTextNeedsUpdate(item, spec) {
  return item.layer !== "ATTACHMENT"
    || item.attachedTo !== spec.tokenId
    || item.locked !== true
    || item.disableHit !== true
    || item.position?.x !== spec.position.x
    || item.position?.y !== spec.position.y
    || item.zIndex !== spec.zIndex
    || item.visible !== spec.visible
    || item.text?.plainText !== spec.text
    || !hasHPBarOwnScale(item);
}

function applyHPTextSpec(item, spec) {
  restoreHPBarOwnScale(item);
  item.layer = "ATTACHMENT";
  item.attachedTo = spec.tokenId;
  item.locked = true;
  item.disableHit = true;
  item.position = spec.position;
  item.zIndex = spec.zIndex;
  item.visible = spec.visible;
  if (!item.text) item.text = { type: "PLAIN", plainText: spec.text };
  item.text.type = "PLAIN";
  item.text.plainText = spec.text;
  item.text.style = {
    ...(item.text.style || {}),
    fontFamily: '"Figtree", "Segoe UI", system-ui, sans-serif',
    fontSize: HP_TEXT_FONT_SIZE,
    fontWeight: 700,
    lineHeight: 1,
    textAlign: "CENTER",
    textAlignVertical: "MIDDLE",
    fillColor: "#f8fafc",
    strokeColor: "rgba(2,6,23,0.9)",
    strokeWidth: 2,
  };
  item.metadata = {
    ...(item.metadata || {}),
    [HPTEXT_META_FLAG]: { targetId: spec.tokenId },
  };
}

async function reconcileHPTextItem(spec, sceneEpoch, initialItems = null) {
  return reconcileOwnedSceneItems({
    desired: [{ ...spec, identity: hpTextIdentity(spec.tokenId) }],
    readItems: () => OBR.scene.items.getItems((item) => (
      item?.metadata?.[HPTEXT_META_FLAG]?.targetId === spec.tokenId
    )),
    identityOfItem: (item) => {
      const targetId = item?.metadata?.[HPTEXT_META_FLAG]?.targetId;
      return targetId ? hpTextIdentity(targetId) : "";
    },
    isCompatible: (item, desired) => (
      item.type === "TEXT"
      && item.attachedTo === desired.tokenId
    ),
    needsUpdate: hpTextNeedsUpdate,
    buildItem: buildHPTextItem,
    addItems: (items) => OBR.scene.items.addItems(items),
    updateItems: async (updates) => {
      const byId = new Map(updates.map(({ item, spec: desired }) => [item.id, desired]));
      await OBR.scene.items.updateItems([...byId.keys()], (items) => {
        for (const item of items) {
          const desired = byId.get(item.id);
          if (desired) applyHPTextSpec(item, desired);
        }
      });
    },
    deleteItems: (ids) => OBR.scene.items.deleteItems(ids),
    isCurrent: () => isCurrentSceneEpoch(sceneEpoch),
    initialItems,
  });
}

// Modifica
// Crea/aggiorna un item di TESTO "(HP/Max - %)" sopra le HPBAR.
// Usa il TextBuilder correttamente (plainText + metodi stile del builder).
async function syncHPTextAtRevision(tokenId, hp, hpMax, revision, epoch) {
  if (!_runtimeEnabled || !_mounted || !IS_GM) return;
  const sceneEpoch = currentSceneEpoch();
  try {
    await waitForSceneReady();
    if (epoch !== _sceneEpoch || _textRevision.get(tokenId) !== revision) return;

    const [token] = await OBR.scene.items.getItems([tokenId]);
    if (!token) return;

    // The token just read gives the layout its zIndex: without it, computeBarLayout reads the whole scene.
    const L = await computeBarLayout(tokenId, token);
    if (!L) return;
    const { leftX, topY, barH, tokenZ } = L;

    rememberTempHp(tokenId, token.metadata?.[META_KEY]);
    const textStr = hpTextValue(hp, hpMax, tokenId);

    // Visibilità lato player (GM vede comunque anche se false)
    const att = getAttitude(token);
    const disclosure = playerDisclosure(hp, hpMax, att);

    const pos = hpTextPosition(leftX, topY, L.barW, barH, textStr);
    const z   = (Number(tokenZ) || 0) + 1000;

    // dedup
    const all = await OBR.scene.items.getItems();
    if (epoch !== _sceneEpoch || _textRevision.get(tokenId) !== revision) return;
    const result = await reconcileHPTextItem({
      tokenId,
      text: textStr,
      position: pos,
      zIndex: z,
      visible: disclosure.mode === "exact" && token.visible !== false,
    }, sceneEpoch, all.filter((item) => (
      item.metadata?.[HPTEXT_META_FLAG]?.targetId === tokenId
    )));
    const existing = result.itemsByIdentity.get(hpTextIdentity(tokenId)) || null;
    if (existing) rememberHPTextRef(tokenId, existing.id);
  } catch (error) {
    console.warn("[hptext] sync error:", error?.message || error);
    if (
      epoch === _sceneEpoch
      && _textRevision.get(tokenId) === revision
      && isCurrentSceneEpoch(sceneEpoch)
    ) {
      const recoveryTimer = setTimeout(() => {
        _recoveryTimers.delete(recoveryTimer);
        if (
          epoch === _sceneEpoch
          && _textRevision.get(tokenId) === revision
          && isCurrentSceneEpoch(sceneEpoch)
        ) {
          void syncHPTextNow(tokenId, hp, hpMax);
        }
      }, HP_WIDGET_RECOVERY_DELAY_MS);
      _recoveryTimers.add(recoveryTimer);
    }
  }
}

export function syncHPTextNow(tokenId, hp, hpMax) {
  if (!_runtimeEnabled || !_mounted || !IS_GM) return Promise.resolve();
  const revision = (_textRevision.get(tokenId) || 0) + 1;
  const epoch = _sceneEpoch;
  _textRevision.set(tokenId, revision);

  const previous = _textQueues.get(tokenId) || Promise.resolve();
  const run = previous
    .catch(() => {})
    .then(() => syncHPTextAtRevision(tokenId, hp, hpMax, revision, epoch));
  const tracked = run.finally(() => {
    if (_textQueues.get(tokenId) === tracked) _textQueues.delete(tokenId);
  });
  _textQueues.set(tokenId, tracked);
  return tracked;
}

// Aggiornamento affidabile per operazioni multi-target: risolve le label dalla
// scena corrente e le modifica con un solo batch composto esclusivamente da TextItem.
export async function syncHPTextBatchNow(updates = []) {
  if (!_runtimeEnabled || !_mounted || !IS_GM) return;
  const valuesByToken = new Map();
  for (const update of updates) {
    const tokenId = String(update?.tokenId || "");
    if (!tokenId) continue;
    valuesByToken.set(tokenId, {
      hp: Number(update.hp) || 0,
      hpMax: Number(update.hpMax) || 0,
    });
  }
  if (!valuesByToken.size) return;

  const epoch = _sceneEpoch;
  // Invalida eventuali aggiornamenti testuali più vecchi ancora in coda.
  for (const tokenId of valuesByToken.keys()) {
    _textRevision.set(tokenId, (_textRevision.get(tokenId) || 0) + 1);
  }

  await waitForSceneReady();
  if (epoch !== _sceneEpoch) return;

  const sceneItems = await OBR.scene.items.getItems();
  if (epoch !== _sceneEpoch) return;

  const textIds = [];
  const foundTargets = new Set();
  const textCountsByTarget = new Map();
  for (const item of sceneItems) if (valuesByToken.has(item.id)) rememberTempHp(item.id, item.metadata?.[META_KEY]);
  for (const item of sceneItems) {
    const targetId = item.metadata?.[HPTEXT_META_FLAG]?.targetId;
    if (!valuesByToken.has(targetId)) continue;
    // A label that already shows this value is not written again.
    const value = valuesByToken.get(targetId);
    if (item.text?.type !== "PLAIN" || item.text?.plainText !== hpTextValue(value.hp, value.hpMax, targetId)) {
      textIds.push(item.id);
    }
    foundTargets.add(targetId);
    textCountsByTarget.set(targetId, (textCountsByTarget.get(targetId) || 0) + 1);
    rememberHPTextRef(targetId, item.id);
  }

  if (textIds.length) {
    try {
      await OBR.scene.items.updateItems(Array.from(new Set(textIds)), (items) => {
        for (const item of items) {
          const targetId = item.metadata?.[HPTEXT_META_FLAG]?.targetId;
          const value = valuesByToken.get(targetId);
          if (!value) continue;
          const plainText = hpTextValue(value.hp, value.hpMax, targetId);
          if (!item.text) item.text = { type: "PLAIN", plainText };
          item.text.type = "PLAIN";
          item.text.plainText = plainText;
        }
      });
    } catch {
      await Promise.all([...valuesByToken].map(([tokenId, value]) =>
        syncHPTextNow(tokenId, value.hp, value.hpMax)
      ));
      return;
    }
  }

  // Il fallback convergente crea le label mancanti e compatta i duplicati.
  const missing = Array.from(valuesByToken.entries())
    .filter(([tokenId]) => (
      !foundTargets.has(tokenId)
      || (textCountsByTarget.get(tokenId) || 0) !== 1
    ));
  await Promise.all(missing.map(([tokenId, value]) =>
    syncHPTextNow(tokenId, value.hp, value.hpMax)
  ));
}

export async function reconcileAllHPBars() {
  if (!_runtimeEnabled || !_mounted || !IS_GM) return false;
  await waitForSceneReady();
  if (!_runtimeEnabled || !_mounted || !IS_GM) return false;
  await queueCanonicalHPItems();
  return true;
}

export async function cleanupOwnedHPWidgets() {
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (String(role).toUpperCase() !== "GM") return 0;
  const cleanupEpoch = _sceneEpoch;
  const widgets = await OBR.scene.items.getItems((item) => (
    !!item.metadata?.[HPBAR_META_FLAG] || !!item.metadata?.[HPTEXT_META_FLAG]
  ));
  if (cleanupEpoch !== _sceneEpoch) return 0;
  if (widgets.length) await OBR.scene.items.deleteItems(widgets.map((item) => item.id));
  return widgets.length;
}

export async function unmountHPBars() {
  _runtimeEnabled = false;
  _mounted = false;
  _unsubscribeReady?.();
  _unsubscribeSceneItems?.();
  _unsubscribeReady = null;
  _unsubscribeSceneItems = null;
  _readyListenerMounted = false;
  _sceneItemListenerMounted = false;
  const pendingOperations = [
    _flushPromise,
    _fastFillPromise,
    ..._textQueues.values(),
  ].filter(Boolean);
  resetRuntimeState();
  if (pendingOperations.length) await Promise.allSettled(pendingOperations);
  resetRuntimeState();
}
