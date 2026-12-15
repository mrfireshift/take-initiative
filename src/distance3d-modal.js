import { tokenPortraitUrl } from "./tokenPortraitCore.js";
import { bindLiveWindowDrag, claimLiveWindowDrag } from "./liveWindowDrag.js";
import OBR from "@owlbear-rodeo/sdk";
import { onFloorsChange } from "#platform";
import {
  DISTANCE_3D_CHANNEL,
  DISTANCE_3D_POPOVER_ID,
  loadDistanceContext,
  measureItems,
  readElevation,
} from "./distance3d.js";
import { formatDistance } from "./distance3dCore.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";

const app = document.querySelector("#app");
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
let context = { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
const expanded = new Set();
let lastMarkup = null;
let originId = null;
let renderRevision = 0;
let resizeFrame = 0;
let lastRequestedHeight = 0;
let dragState = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function itemLabel(item) {
  return String(item?.name || "Token").trim() || "Token";
}

function unitSuffix() {
  return context.unit ? ` ${escapeHtml(context.unit)}` : "";
}

function precision() {
  return Math.max(1, context.digits || 0);
}

function elevationText(item) {
  return `${formatDistance(readElevation(item), precision())}${unitSuffix()}`;
}

function originMarkup(origin) {
  const options = context.items.map((item) => (
    `<option value="${escapeHtml(item.id)}"${item.id === origin.id ? " selected" : ""}>${escapeHtml(itemLabel(item))}</option>`
  )).join("");
  const name = escapeHtml(itemLabel(origin));
  return `<label class="origin-select-label" title="Origine · ${name}"><strong>${name}</strong>
    <span class="ti-icon ti-icon-chevron-down" aria-hidden="true"></span>
    <select aria-label="Origine" data-action="origin">${options}</select></label>`;
}

function portrait(item) {
  const url = tokenPortraitUrl(item);
  return `<span class="portrait" aria-hidden="true">${escapeHtml(itemLabel(item).slice(0, 1))}${url ? `<img src="${escapeHtml(url)}" alt="" />` : ""}</span>`;
}

function targetMarkup(origin, target) {
  const result = measureItems(origin, target, context);
  const length = (value) => `${formatDistance(value, precision())}${unitSuffix()}`;
  const pair = context.items.length === 2;
  const name = escapeHtml(itemLabel(target));
  const open = expanded.has(target.id);
  return `<article class="distance-card">
    <div class="distance-card-header">
      <div class="portraits">${pair ? portrait(origin) : ""}${portrait(target)}</div>
      <div class="route">
        <div>${pair ? `${originMarkup(origin)}<span aria-hidden="true">→</span>` : ""}<strong title="${name}">${name}</strong></div>
        <small>Dislivello ${length(result.vertical)}</small>
      </div>
      <button type="button" class="distance-result" data-action="details" data-id="${escapeHtml(target.id)}" aria-expanded="${open}" aria-label="Dettagli ${name} · ${length(result.spatial)}">
        ${length(result.spatial)}<span class="ti-icon ti-icon-chevron-down" aria-hidden="true"></span>
      </button>
    </div>
    ${open ? `<div class="distance-breakdown">
      <span>Piano <b>${length(result.horizontal)}</b>${formatDistance(result.squares, 1)} caselle</span>
      <span>Quota origine <b>${elevationText(origin)}</b></span>
      <span>Quota arrivo <b>${elevationText(target)}</b></span>
    </div>` : ""}
  </article>`;
}

function requestPopoverResize() {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    const style = getComputedStyle(app);
    const padding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
    const gap = Number.parseFloat(style.rowGap || style.gap) || 0;
    const children = Array.from(app.children);
    const content = children.reduce((total, child) => (
      total + (child.classList.contains("distance-list") ? child.scrollHeight : child.offsetHeight)
    ), 0);
    const height = Math.ceil(padding + content + gap * Math.max(0, children.length - 1) + 2);
    if (height === lastRequestedHeight) return;
    lastRequestedHeight = height;
    void OBR.broadcast.sendMessage(
      DISTANCE_3D_CHANNEL,
      { type: "resize", height },
      { destination: "LOCAL" }
    ).catch(() => {});
  });
}

function render() {
  if (!sceneLifecycle.isReady()) return;
  const ids = new Set(context.items.map((item) => item.id));
  if (!originId || !ids.has(originId)) originId = context.items[0]?.id || null;

  for (const id of expanded) if (!ids.has(id) || id === originId) expanded.delete(id);
  const origin = context.items.find((item) => item.id === originId);
  const targets = context.items.filter((item) => item !== origin);
  const scrollTop = app.querySelector(".distance-list")?.scrollTop ?? 0;
  const active = document.activeElement?.dataset;
  const markup = `<header class="distance-header" data-drag-handle draggable="true" title="Trascina per spostare">
      <h1 class="distance-title"><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 2 20h20ZM12 2v13L2 20m10-5 10 5"/></svg>Distanza 3D</h1>
      <button type="button" class="distance-close" data-action="close" aria-label="Chiudi" title="Chiudi"><span class="ti-icon ti-icon-close" aria-hidden="true"></span></button>
    </header>
    <section class="distance-list">
      ${targets.length > 1 ? `<div class="origin-panel">${portrait(origin)} Origine ${originMarkup(origin)}<span>Quota ${elevationText(origin)}</span></div>` : ""}
      ${targets.length ? targets.map((target) => targetMarkup(origin, target)).join("") :
        `<div class="distance-empty" title="La quota si imposta dal menu del token.">Seleziona almeno due token</div>`}
    </section>`;
  if (markup === lastMarkup) return;
  lastMarkup = markup;
  app.innerHTML = markup;
  app.querySelector(".distance-list").scrollTop = scrollTop;
  if (active?.action === "origin") app.querySelector("select")?.focus({ preventScroll: true });
  if (active?.id) app.querySelector(`[data-id="${CSS.escape(active.id)}"]`)?.focus({ preventScroll: true });
  requestPopoverResize();
}

async function refresh() {
  const revision = ++renderRevision;
  const operation = sceneLifecycle.capture({ operationId: `distance-refresh:${revision}` });
  if (!sceneLifecycle.isCurrent(operation)) return;
  const next = await loadDistanceContext({ isCurrent: () => sceneLifecycle.isCurrent(operation) });
  if (revision !== renderRevision || !sceneLifecycle.isCurrent(operation)) return;
  context = next;
  render();
}

// UR-4 of the VTT: the × of the common head.
app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action=details]");
  if (button) {
    const id = button.dataset.id;
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
    render();
  }
  if (event.target.closest?.("[data-action='close']")) void OBR.popover.close(DISTANCE_3D_POPOVER_ID).catch(() => {});
});

app.addEventListener("change", (event) => {
  const control = event.target;
  if (control?.dataset?.action === "origin") {
    originId = control.value;
    render();
  }
});

const liveDrag = bindLiveWindowDrag(app, {
  id: DISTANCE_3D_POPOVER_ID,
  handleFor: (target) => target.closest?.("[data-drag-handle]"),
});
if (liveDrag) claimLiveWindowDrag();

app.addEventListener("dragstart", (event) => {
  if (liveDrag) { event.preventDefault(); return; }
  const handle = event.target.closest("[data-drag-handle]");
  if (!handle || event.target.closest("button, input, select, details")) {
    event.preventDefault();
    return;
  }
  const rect = app.getBoundingClientRect();
  dragState = { screenX: event.screenX, screenY: event.screenY };
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", "distance-3d-panel");
  event.dataTransfer.setDragImage(
    app,
    Math.max(0, event.clientX - rect.left),
    Math.max(0, event.clientY - rect.top),
  );
  handle.classList.add("is-dragging");
});

app.addEventListener("dragend", (event) => {
  if (!dragState) return;
  const deltaX = event.screenX - dragState.screenX;
  const deltaY = event.screenY - dragState.screenY;
  dragState = null;
  app.querySelector("[data-drag-handle]")?.classList.remove("is-dragging");
  if (!Number.isFinite(event.screenX) || !Number.isFinite(event.screenY)) return;
  if (Math.abs(deltaX) + Math.abs(deltaY) < 4) return;
  void OBR.broadcast.sendMessage(
    DISTANCE_3D_CHANNEL,
    { type: "drag-end", deltaX, deltaY },
    { destination: "LOCAL" },
  ).catch(() => {});
});

OBR.onReady(async () => {
  sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      context = { items: [], dpi: 1, multiplier: 1, unit: "", digits: 0 };
      expanded.clear();
      originId = lastMarkup = null;
      app.replaceChildren();
      app.textContent = "Scena non disponibile: riapri Distanza 3D.";
    }
  });
  await sceneLifecycle.mount();
  if (!sceneLifecycle.isReady()) {
    app.textContent = "Scena non disponibile: riapri Distanza 3D.";
    return;
  }
  await OBR.broadcast.sendMessage(DISTANCE_3D_CHANNEL, { type: "opened" }, { destination: "LOCAL" }).catch(() => {});
  OBR.player.onChange(() => void refresh());
  OBR.scene.items.onChange(() => void refresh());
  OBR.scene.grid.onChange(() => void refresh());
  // MP-3 of the VTT: a token changing floor, or a floor moving in height, changes the distances but not the items.
  onFloorsChange(() => void refresh());
  await refresh();
});

window.addEventListener("pagehide", () => {
  void OBR.broadcast.sendMessage(DISTANCE_3D_CHANNEL, { type: "closed" }, { destination: "LOCAL" }).catch(() => {});
  sceneLifecycle.dispose();
});
