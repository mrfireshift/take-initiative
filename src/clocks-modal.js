import { bindLiveWindowDrag, claimLiveWindowDrag } from "./liveWindowDrag.js";
import { askValue } from "./pluginDialog.js";
import OBR from "@owlbear-rodeo/sdk";
import {
  CLOCKS_POPOVER_CHANNEL,
  CLOCKS_POPOVER_ID,
  CLOCKS_KEY,
  loadClocksState,
  updateClocksState,
} from "./clocks.js";
import {
  CLOCK_COLOR_OPTIONS,
  CLOCK_SEGMENT_OPTIONS,
  applyClockEdit,
  moveClock,
  normalizeClocksState,
} from "./clocksCore.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";

const COMPACT_KEY = "com.thebigpicture.initiative/clocks-compact";
const app = document.querySelector("#app");
const sceneLifecycle = createSceneLifecycleAdapter({ obr: OBR });
let state = normalizeClocksState(null);
let isGM = false;
let compact = localStorage.getItem(COMPACT_KEY) === "1";
let editor = null;
let focusForm = false;
let renderQueued = false;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clockId() {
  return globalThis.crypto?.randomUUID?.() || `clock-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function polar(cx, cy, radius, angle) {
  const radians = (angle - 90) * Math.PI / 180;
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
}

function segmentPath(index, total) {
  const gap = Math.min(3.2, 30 / total);
  const start = (index * 360 / total) + gap;
  const end = ((index + 1) * 360 / total) - gap;
  const outerStart = polar(40, 40, 35, start);
  const outerEnd = polar(40, 40, 35, end);
  const innerEnd = polar(40, 40, 28, end);
  const innerStart = polar(40, 40, 28, start);
  return `M ${outerStart.x} ${outerStart.y} A 35 35 0 0 1 ${outerEnd.x} ${outerEnd.y} L ${innerEnd.x} ${innerEnd.y} A 28 28 0 0 0 ${innerStart.x} ${innerStart.y} Z`;
}

function ringMarkup(clock) {
  const paths = Array.from({ length: clock.segments }, (_, index) =>
    `<path d="${segmentPath(index, clock.segments)}" fill="${index < clock.value ? clock.color : "#ffffff26"}"/>`).join("");
  return `<div class="clock-ring-wrap"><svg viewBox="0 0 80 80" aria-hidden="true">${paths}</svg><span>${clock.value}/${clock.segments}</span></div>`;
}

const glyphs = {
  clock: "M12 2v10h10A10 10 0 1 1 12 2ZM16 2.8V8h5.2A10 10 0 0 0 16 2.8Z",
  compact: "M4 10h16M4 14h16M9 3l3 3 3-3M9 21l3-3 3 3",
  expand: "M4 10h16M4 14h16M9 6l3-3 3 3M9 18l3 3 3-3",
  visible: "M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M6 6Q4 7 2 12Q7 21 15 18M10 5Q17 4 22 12L19 16",
  edit: "M3 21l5-1L21 7l-4-4L4 16ZM14 6l4 4",
  delete: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7",
  up: "M12 21V3M5 10l7-7 7 7",
  down: "M12 3v18M5 14l7 7 7-7",
};

function icon(key) {
  return glyphs[key]
    ? `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`
    : `<span class="ti-icon ti-icon-${key}" aria-hidden="true"></span>`;
}

function action(key, label, content, disabled = false) {
  return `<button type="button" data-action="${key}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}" ${disabled ? "disabled" : ""}>${content}</button>`;
}

function colorsMarkup(selected) {
  const names = ["Rosso", "Arancione", "Verde", "Azzurro", "Viola", "Rosa"];
  return CLOCK_COLOR_OPTIONS.map((color, i) => (
    `<button type="button" class="color-choice" style="--choice-color:${color}" data-color="${color}" aria-pressed="${color === selected}" aria-label="${names[i]}"></button>`
  )).join("");
}

function createMarkup() {
  return isGM && editor && !editor.original ? settingsMarkup(null, -1) : "";
}

function settingsMarkup(clock, index) {
  const source = editor.original;
  const color = source?.color ?? CLOCK_COLOR_OPTIONS[0];
  const order = index + editor.shift;
  const value = editor.reset ? 0 : clock?.value;
  return `<form class="clock-create" data-create-form data-id="${escapeHtml(clock?.id)}">
    <strong>${clock ? `${icon("edit")} Modifica clock <small data-progress>${value}/${clock.segments}</small>` : `${icon("plus")} Nuovo clock`}</strong>
    <div class="fields">
      <label>Nome<input name="name" maxlength="60" placeholder="Nome del clock" value="${escapeHtml(source?.name)}" required /></label>
      <label>Segmenti<select name="segments">${CLOCK_SEGMENT_OPTIONS.map((n) => `<option${n === (source?.segments ?? 6) ? " selected" : ""}>${n}</option>`).join("")}</select></label>
    </div>
    <div class="clock-color-row">${colorsMarkup(color)}
      <input type="hidden" name="color" value="${color}" />
      <label class="clock-visible-new"><input type="checkbox" name="visible" aria-label="Visibile ai giocatori" ${clock?.visible ? "checked" : ""} />
        <span>${icon("hidden")} Solo GM</span><span>${icon("visible")} Giocatori</span>
      </label>
    </div>
    ${clock ? `<div class="clock-settings-actions">
      ${action("move-up", "Sposta su", icon("up"), order <= 0)}
      ${action("move-down", "Sposta giù", icon("down"), order >= state.clocks.length - 1)}
      ${action("reset", editor.reset ? "Annulla azzeramento" : "Azzera", editor.reset ? "Ripristina" : "Azzera", !clock.value)}
      ${action("delete", "Elimina clock", icon("delete"))}
    </div>` : ""}
    <div class="actions">${action("cancel", "Annulla", "Annulla")}<button class="primary-button" type="submit">${clock ? "Salva" : "Crea"}</button></div>
  </form>`;
}

function cardMarkup(clock, index) {
  if (editor?.original?.id === clock.id) return settingsMarkup(clock, index);
  const title = escapeHtml(clock.name);
  const tag = isGM && !editor ? "button" : "span";
  return `<article class="clock-card" data-clock-id="${escapeHtml(clock.id)}" data-visible="${clock.visible}">
    ${ringMarkup(clock)}
    <${tag} class="clock-main" title="${title}" ${tag === "button" ? 'type="button" data-action="edit"' : ""}>
      <strong>${title}</strong>${isGM ? `<small>${clock.visible ? "Giocatori" : "Solo GM"}</small>` : ""}
    </${tag}>
    ${isGM ? `${action("visibility", `${clock.visible ? "Nascondi" : "Mostra"} ai giocatori · ${clock.name}`, icon(clock.visible ? "visible" : "hidden"))}
      ${action("decrement", `Arretra ${clock.name}`, icon("minus"), clock.value === 0)}
      ${action("increment", `Avanza ${clock.name}`, icon("plus"), clock.value === clock.segments)}
      ${action("edit", `Modifica ${clock.name}`, icon("more"), !!editor)}` : ""}
  </article>`;
}

async function resizePopover() {
  const height = Math.max(100, app.querySelector(".clock-header").offsetHeight + app.querySelector(".clock-list").scrollHeight + 2);
  await OBR.broadcast.sendMessage(CLOCKS_POPOVER_CHANNEL, {
    type: "resize", width: 320, height,
  }, { destination: "LOCAL" }).catch(() => {});
}

// Keep the draft and caret only while editing the same clock.
function captureClocksPanelDraft(root) {
  const form = root.querySelector?.("[data-create-form]");
  const name = form?.querySelector?.("[name=name]");
  return {
    form: form ? {
      id: form.dataset.id,
      name: name?.value || "",
      segments: form.querySelector?.("[name=segments]")?.value || "",
      color: form.querySelector?.("[name=color]")?.value || "",
      visible: form.querySelector?.("[name=visible]")?.checked === true,
      focused: !!name && document.activeElement === name,
      selection: name ? [name.selectionStart, name.selectionEnd] : null,
    } : null,
  };
}

function restoreClocksPanelDraft(root, draft) {
  const saved = draft?.form;
  const form = root.querySelector?.("[data-create-form]");
  if (!saved || !form || saved.id !== form.dataset.id) return;
  const name = form.querySelector?.("[name=name]");
  if (name) name.value = saved.name;
  const segments = form.querySelector?.("[name=segments]");
  if (segments && saved.segments) segments.value = saved.segments;
  const color = form.querySelector?.("[name=color]");
  if (color && saved.color) {
    color.value = saved.color;
    form.querySelectorAll?.(".color-choice").forEach((choice) => (
      choice.setAttribute("aria-pressed", String(choice.dataset.color === saved.color))
    ));
  }
  const visible = form.querySelector?.("[name=visible]");
  if (visible) visible.checked = saved.visible;
  if (saved.focused && name) {
    name.focus({ preventScroll: true });
    if (saved.selection) try { name.setSelectionRange(saved.selection[0], saved.selection[1]); } catch {}
  }
}

function render() {
  if (!sceneLifecycle.isReady()) return;
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    if (!sceneLifecycle.isReady()) return;
    document.body.dataset.compact = String(compact);
    const visibleClocks = isGM ? state.clocks : state.clocks.filter((clock) => clock.visible);
    if (editor?.original && !visibleClocks.some((clock) => clock.id === editor.original.id)) editor = null;
    const displayed = editor?.original ? moveClock(visibleClocks, editor.original.id, editor.shift) : visibleClocks;
    const scrollTop = app.querySelector(".clock-list")?.scrollTop ?? 0;
    const active = document.activeElement;
    const draft = captureClocksPanelDraft(app);
    app.innerHTML = `<header class="clock-header" data-drag-handle draggable="true" title="Trascina per spostare">
      <h1 class="clock-title">${icon("clock")} Clock</h1>
      ${isGM ? action("create", "Nuovo clock", icon("plus"), !!editor) : ""}
      ${action("toggle-compact", compact ? "Espandi" : "Compatta", icon(compact ? "expand" : "compact"))}
      <button type="button" class="icon-button clock-close" data-action="close" aria-label="Chiudi" title="Chiudi"><span class="ti-icon ti-icon-close" aria-hidden="true"></span></button>
    </header>
    <section class="clock-list">
      ${createMarkup()}
      ${displayed.map((clock) => cardMarkup(clock, state.clocks.indexOf(clock))).join("")}
      ${!displayed.length && !editor ? `<div class="clock-empty">${isGM ? action("create", "Nuovo clock", "Nuovo clock") : "Nessun clock visibile"}</div>` : ""}
    </section>`;
    restoreClocksPanelDraft(app, draft);
    app.querySelector(".clock-list").scrollTop = scrollTop;
    if (focusForm) {
      app.querySelector("[name=name]")?.focus();
      focusForm = false;
    } else if (active?.dataset?.action) {
      const rowId = active.closest("[data-clock-id]")?.dataset.clockId;
      const row = rowId ? app.querySelector(`[data-clock-id="${CSS.escape(rowId)}"]`) : app;
      row?.querySelector(`[data-action="${active.dataset.action}"]`)?.focus({ preventScroll: true });
    }
    const form = app.querySelector("form");
    if (form && editor?.original) {
      const update = () => {
        const segments = Number(form.elements.segments.value);
        const value = state.clocks.find((clock) => clock.id === editor.original.id)?.value ?? 0;
        form.querySelector("[data-progress]").textContent = `${editor.reset ? 0 : Math.min(value, segments)}/${segments}`;
      };
      form.elements.segments.onchange = update;
      update();
    }
    void resizePopover();
  });
}

async function mutateClock(id, updater) {
  const operation = sceneLifecycle.capture({ operationId: `clock-mutate:${id}:${Date.now().toString(36)}` });
  if (!sceneLifecycle.isCurrent(operation)) return;
  const next = await updateClocksState((current) => ({
    ...current,
    clocks: current.clocks.map((clock) => clock.id === id
      ? { ...clock, ...updater(clock), updatedAt: Date.now() }
      : clock),
  }), { isCurrent: () => sceneLifecycle.isCurrent(operation) });
  if (!next || !sceneLifecycle.isCurrent(operation)) return;
  state = next;
  render();
}

async function handleAction(button) {
  // UR-4 of the VTT: the × closes, scene or not.
  if (button.dataset.action === "close") { await OBR.popover.close(CLOCKS_POPOVER_ID).catch(() => {}); return; }
  if (!sceneLifecycle.isReady()) return;
  const action = button.dataset.action;
  const id = button.closest('[data-clock-id]')?.dataset.clockId;
  if (action === "toggle-compact") {
    compact = !compact;
    localStorage.setItem(COMPACT_KEY, compact ? "1" : "0");
    await OBR.broadcast.sendMessage(CLOCKS_POPOVER_CHANNEL, { type: "compact-change", compact }, { destination: "LOCAL" }).catch(() => {});
    render();
    return;
  }
  if (!isGM || editor?.busy) return;
  if (action === "edit" || action === "create") {
    if (editor) return;
    const original = action === "edit" ? state.clocks.find((clock) => clock.id === id) : null;
    if (original === undefined) return;
    editor = { original, shift: 0, reset: false };
    focusForm = true;
    render();
    return;
  }
  if (action === "increment") return mutateClock(id, (clock) => ({ value: Math.min(clock.segments, clock.value + 1) }));
  if (action === "decrement") return mutateClock(id, (clock) => ({ value: Math.max(0, clock.value - 1) }));
  if (action === "visibility") return mutateClock(id, (clock) => ({ visible: !clock.visible }));
  if (!editor) return;
  if (action === "delete" && editor.original) {
    const draft = editor;
    const operation = sceneLifecycle.capture({ operationId: "clock-delete" });
    if (await askValue({ title: "Eliminare il clock?", subject: draft.original.name, action: "Elimina", danger: true })
      && editor === draft && sceneLifecycle.isCurrent(operation)) await saveClock(null);
    return;
  }
  if (action === "cancel") editor = null;
  if (action === "reset") editor.reset = !editor.reset;
  if (action === "move-up") editor.shift--;
  if (action === "move-down") editor.shift++;
  render();
}

async function saveClock(data) {
  const draft = editor;
  if (!draft || draft.busy || !isGM || !sceneLifecycle.isReady()) return;
  const operation = sceneLifecycle.capture({ operationId: `clock-save:${Date.now().toString(36)}` });
  const now = Date.now();
  const fields = data && {
    name: String(data.get("name") || "Nuovo clock"),
    segments: Number(data.get("segments")) || 6,
    color: String(data.get("color") || CLOCK_COLOR_OPTIONS[0]),
    visible: data.get("visible") === "on",
  };
  draft.busy = true;
  try {
    const next = await updateClocksState((current) => {
      if (!draft.original) {
        const created = { ...fields, id: clockId(), value: 0, createdAt: now, updatedAt: now };
        return { ...current, clocks: [...current.clocks, created] };
      }
      if (!data && !current.clocks.some(clock => clock.id === draft.original.id && clock.updatedAt === draft.original.updatedAt)) {
        throw new Error("Clock cambiato. Riapri il clock.");
      }
      const clocks = !data
        ? current.clocks.filter((clock) => clock.id !== draft.original.id)
        : applyClockEdit(current.clocks, draft.original, fields, draft, now);
      return { ...current, clocks };
    }, { isCurrent: () => sceneLifecycle.isCurrent(operation) });
    if (!next || !sceneLifecycle.isCurrent(operation)) return;
    if (editor === draft) editor = null;
    state = next;
    render();
  } catch (error) {
    if (sceneLifecycle.isCurrent(operation)) void OBR.notification.show(error.message || "Salvataggio non riuscito.", "ERROR");
  } finally {
    draft.busy = false;
  }
}

app.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveClock(new FormData(event.target));
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (button) void handleAction(button);
  const color = event.target.closest(".clock-create .color-choice");
  if (!color) return;
  const form = color.closest("form");
  form.elements.color.value = color.dataset.color;
  form.querySelectorAll(".color-choice").forEach((choice) => choice.setAttribute("aria-pressed", String(choice === color)));
});

let dragState = null;

function dragDelta(event) {
  if (!dragState) return { deltaX: 0, deltaY: 0 };
  return {
    deltaX: event.screenX - dragState.screenX,
    deltaY: event.screenY - dragState.screenY,
  };
}

const liveDrag = bindLiveWindowDrag(app, {
  id: CLOCKS_POPOVER_ID,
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
  event.dataTransfer.setData("text/plain", "clock-panel");
  event.dataTransfer.setDragImage(
    app,
    Math.max(0, event.clientX - rect.left),
    Math.max(0, event.clientY - rect.top),
  );
  handle.classList.add("is-dragging");
});

app.addEventListener("dragend", (event) => {
  if (!dragState) return;
  const delta = dragDelta(event);
  dragState = null;
  app.querySelector("[data-drag-handle]")?.classList.remove("is-dragging");
  if (!Number.isFinite(event.screenX) || !Number.isFinite(event.screenY)) return;
  if (Math.abs(delta.deltaX) + Math.abs(delta.deltaY) < 4) return;
  void OBR.broadcast.sendMessage(CLOCKS_POPOVER_CHANNEL, { type: "drag-end", ...delta }, { destination: "LOCAL" }).catch(() => {});
});

OBR.onReady(async () => {
  sceneLifecycle.subscribe((event) => {
    if (event.phase === "unavailable") {
      editor = null;
      state = normalizeClocksState(null);
      renderQueued = false;
      app.replaceChildren();
      app.textContent = "Scena non disponibile: riapri i clock.";
    } else if (event.phase === "ready" && event.reason !== "scene-bootstrap-ready") {
      void loadClocksState().then((next) => {
        if (!sceneLifecycle.isReady()) return;
        state = next;
        render();
      });
    }
  });
  await sceneLifecycle.mount();
  if (!sceneLifecycle.isReady()) {
    app.textContent = "Scena non disponibile: riapri i clock.";
    return;
  }
  isGM = await OBR.player.getRole().then((role) => role === "GM").catch(() => false);
  state = await loadClocksState();
  if (isGM && !state.clocks.length) editor = { original: null, shift: 0 };
  if (!sceneLifecycle.isReady()) return;
  render();
  await OBR.broadcast.sendMessage(CLOCKS_POPOVER_CHANNEL, { type: "opened" }, { destination: "LOCAL" }).catch(() => {});

  OBR.scene.onMetadataChange((metadata) => {
    if (!sceneLifecycle.isReady()) return;
    const next = normalizeClocksState(metadata?.[CLOCKS_KEY]);
    // Only the clocks redraw the panel (lot L20): a turn, a History entry or an aura change the scene's metadata
    // too, and each closed "Gestisci" and erased the name being typed.
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    render();
  });
});

window.addEventListener("pagehide", () => {
  void OBR.broadcast.sendMessage(CLOCKS_POPOVER_CHANNEL, { type: "closed" }, { destination: "LOCAL" }).catch(() => {});
  sceneLifecycle.dispose();
});
