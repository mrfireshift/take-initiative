import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { monsterStatblockTextRef } from "./monsterStatblockTextCore.js";
import { createMonsterStatblockTextLoader } from "./monsterStatblockTextLoader.js";
import { transformationFormOf, transformationFormStatblockRef } from "./transformationStatblockCore.js";
import { pcAttackStatblockLines } from "./pcAttackStatblockCore.js";
import { words as platformWords } from "#platform";
import {
  STATBLOCK_POPOUT_HEIGHT,
  STATBLOCK_POPOUT_PILL,
  STATBLOCK_POPOUT_WIDTH,
  STATBLOCK_PEEK_ID,
  statblockPopoutHead,
  statblockPopoutId,
  withStatblockPopoutMinimized,
} from "./statblockPopoutCore.js";
import { forgetStatblockPopout, readOpenStatblockPopouts, readTopStatblockPopout, requestStatblockPopoutRaise,
  writeOpenStatblockPopouts } from "./statblockPopout.js";
import { POPOVER_DRAG_CHANNEL } from "./popoverDrag.js";
import { setIconContent } from "./iconGlyph.js";

// A monster's stat block on its own (docs/STUDIO_POPOUT_STATBLOCK.md, lots SP1–SP4). Read only: the header follows the
// token (D3), the stat block is the attack console's «Statblock» tab. GM only; it closes by itself when its monster
// leaves the scene, and forgets it (D4).
const META_KEY = `${ID}/meta`;
const itemId = new URLSearchParams(location.search).get("item") || "";
// SB-D10 of the VTT (docs/STUDIO_STATBLOCK_CLIC_CENTRALE.md of take-initiative-vtt): the preview beside the token while
// the middle button is held. The same stat block, but no pill, no list of the popouts, no raising, no scroll kept: it
// comes and goes with the button.
const peek = new URLSearchParams(location.search).get("peek") === "1";
const popoverId = peek ? STATBLOCK_PEEK_ID : statblockPopoutId(itemId);
const lifecycle = createSceneLifecycleAdapter({ obr: OBR });
const loader = createMonsterStatblockTextLoader();
const $ = (id) => document.getElementById(id);
const shell = document.querySelector("[data-popover-id]");
if (shell) shell.dataset.popoverId = popoverId;
if (peek) {
  document.body.dataset.peek = "true";
  $("minimize").hidden = true;
}

let unsubscribeItems = null;
let headSignature = "";
let statblockSignature = "";
let minimized = false;
// The height to unfold to: the one it had when folded.
let unfoldedHeight = 0;
let closing = false;
// docs/STUDIO_ORDINE_RIQUADRI.md: brought to the front, the page loads again; where the stat block was scrolled is kept
// for this tab (sessionStorage) and put back once the text is drawn.
const SCROLL_KEY = `${ID}/statblock-popout-scroll/${itemId}`;
let scrollRestored = peek;

function node(tag, textValue = "", className = "") {
  const element = document.createElement(tag);
  if (textValue) element.textContent = textValue;
  if (className) element.className = className;
  return element;
}

function renderHead(head) {
  const signature = JSON.stringify(head);
  if (signature === headSignature) return;
  headSignature = signature;
  document.title = `${head.name} · Statblock`;
  $("name").textContent = head.name;
  $("armorClass").textContent = head.armorClass;
  $("hp").textContent = head.hp;
  $("pill").textContent = head.pill;
  $("pill").title = `${head.pill}. Clic per aprire lo statblock`;
  $("influence").hidden = !head.influence;
  $("influence").textContent = head.influence ? `(${head.influence})` : "";
  $("effects").hidden = !head.effects.length;
  $("effects").replaceChildren(...head.effects.map((name) => node("span", name, "effect")));
}

// The stat block the console's tab shows: a form's while it lasts, else the monster's (pc-attack.js, monsterTraitEntries).
async function statblockView(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const card = meta.initiativeCard || {};
  const shapeRef = transformationFormStatblockRef(transformationFormOf(meta));
  if (shapeRef) return loader.view(shapeRef, { fromArchive: true, revision: shapeRef }).catch(() => null);
  const ref = monsterStatblockTextRef({ isGM: true, attitude: meta.attitude, card });
  if (!ref) return null;
  return loader.view(ref, { itemId: meta.assetMonster ? item.id : "", fromArchive: card[MONSTER_PROFILE_FIELD]?.source === "5etools",
    revision: JSON.stringify(card[MONSTER_PROFILE_FIELD] || null) }).catch(() => null);
}

function renderStatblock(lines) {
  const signature = JSON.stringify(lines);
  if (signature === statblockSignature) return;
  statblockSignature = signature;
  $("statblock").replaceChildren(...(!lines
    ? [node("p", `${platformWords.textMissing}: reimporta il mostro (o aggiungi il suo libro all'archivio).`, "statblock-text-missing")]
    : lines.map((line) => {
      if (line.kind === "title") return node("h4", line.text, "statblock-text-title");
      if (line.kind === "abilities") {
        const table = node("table", "", "statblock-abilities");
        const headRow = node("tr");
        const bodyRow = node("tr");
        for (const row of line.scores) {
          headRow.append(node("th", row.ability));
          bodyRow.append(node("td", `${row.score} (${row.modifier})`));
        }
        table.append(headRow, bodyRow);
        return table;
      }
      const paragraph = node("p", "", line.kind === "entry" ? "statblock-text-entry" : "statblock-text-line");
      if (line.label) paragraph.append(node("b", line.kind === "entry" ? `${line.label}. ` : `${line.label} `));
      paragraph.append(document.createTextNode(line.text));
      return paragraph;
    })));
  if (!scrollRestored && lines) {
    scrollRestored = true;
    let top = 0;
    try { top = Number(sessionStorage.getItem(SCROLL_KEY)) || 0; } catch {}
    if (top > 0) document.querySelector("main")?.scrollTo?.({ top });
  }
}

document.querySelector("main")?.addEventListener("scroll", (event) => {
  if (peek) return;
  try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(event.currentTarget.scrollTop || 0))); } catch {}
}, { passive: true });

// docs/STUDIO_ORDINE_RIQUADRI.md (02/12): Owlbear keeps the popout opened last on top and has no other way to change the
// order; a click on a popout that is not the one on top asks the background to close it and open it again (it comes
// back last, so on top). After the click has done its own work: a fold or an unfold first, then the move (a drag is no
// click, and «×» closes it anyway).
let raiseTimer = 0;
window.addEventListener("click", (event) => {
  if (peek || closing || event.target?.closest?.("#close")) return;
  if (readTopStatblockPopout() === itemId) return;
  clearTimeout(raiseTimer);
  raiseTimer = setTimeout(() => {
    void foldQueue.then(() => new Promise((resolve) => setTimeout(resolve, 120))).then(() => {
      if (!closing && readTopStatblockPopout() !== itemId) void requestStatblockPopoutRaise(itemId);
    });
  }, 0);
}, true);

async function close({ forget = true } = {}) {
  if (closing) return;
  closing = true;
  if (forget && !peek) forgetStatblockPopout(itemId);
  await OBR.popover.close(popoverId).catch(() => {});
}

async function refresh() {
  const [item] = await OBR.scene.items.getItems([itemId]).catch(() => []);
  // The monster left the scene: the popout closes and forgets it.
  if (!item) {
    await close();
    return;
  }
  const head = statblockPopoutHead(item);
  if (head) renderHead(head);
  renderStatblock(pcAttackStatblockLines(await statblockView(item)));
}

function renderMinimized() {
  document.body.dataset.minimized = String(minimized);
  const button = $("minimize");
  setIconContent(button, minimized ? "plus.svg" : "minus.svg");
  button.title = minimized ? "Espandi" : "Riduci";
  button.setAttribute("aria-label", button.title);
  button.setAttribute("aria-expanded", String(!minimized));
}

function rememberMinimized() {
  if (peek) return;
  writeOpenStatblockPopouts(withStatblockPopoutMinimized(readOpenStatblockPopouts(), itemId, minimized));
}

// The height to unfold to: the one it had, never a pill's (a fold measured mid-way), at most the viewport's.
async function unfoldHeight() {
  const viewport = Number(await OBR.viewport.getHeight().catch(() => 0)) || 800;
  const wanted = unfoldedHeight > STATBLOCK_POPOUT_PILL.height + 24 ? unfoldedHeight : STATBLOCK_POPOUT_HEIGHT;
  return Math.max(240, Math.min(wanted, Math.floor(viewport - 120)));
}

// Owlbear resizes the popover one side at a time, each a message of its own: while the fold or the unfold runs, the
// resizes in between (the pill's width with the full height, 01/12 on the bench) say nothing about the state.
let folding = 0;
let foldQueue = Promise.resolve();

// D5: «−» folds to a pill, «+» or a click on the pill unfolds to the size it had. The clicks queue: a second one waits
// for the first to finish.
function setMinimized(on) {
  foldQueue = foldQueue.then(() => applyMinimized(on)).catch(() => {});
  return foldQueue;
}

async function applyMinimized(on) {
  if (on === minimized || closing) return;
  folding += 1;
  try {
    if (on) {
      const height = Number(await OBR.popover.getHeight(popoverId).catch(() => 0));
      if (height > STATBLOCK_POPOUT_PILL.height + 24) unfoldedHeight = height;
      minimized = true;
      renderMinimized();
      rememberMinimized();
      await OBR.popover.setHeight(popoverId, STATBLOCK_POPOUT_PILL.height).catch(() => {});
      await OBR.popover.setWidth(popoverId, STATBLOCK_POPOUT_PILL.width).catch(() => {});
    } else {
      minimized = false;
      renderMinimized();
      rememberMinimized();
      await OBR.popover.setWidth(popoverId, STATBLOCK_POPOUT_WIDTH).catch(() => {});
      await OBR.popover.setHeight(popoverId, await unfoldHeight()).catch(() => {});
      // A pill left near the bottom of the screen: the unfolded popout is moved back inside it, as a drag is
      // (popoverDragHost.js keeps it within the viewport); a drag of nothing leaves it where it is otherwise.
      void OBR.broadcast.sendMessage(POPOVER_DRAG_CHANNEL, {
        type: "drag-end",
        id: popoverId,
        dragId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        deltaX: 0,
        deltaY: 0,
      }, { destination: "LOCAL" }).catch(() => {});
    }
  } finally {
    // The last resize of the fold arrives after the call that asked it: a moment more before reading resizes again.
    setTimeout(() => { folding -= 1; }, 400);
  }
}

$("minimize").addEventListener("click", (event) => {
  event.stopPropagation();
  void setMinimized(!minimized);
});
$("close").addEventListener("click", (event) => {
  event.stopPropagation();
  void close();
});
$("heading").addEventListener("click", () => {
  if (minimized) void setMinimized(false);
});
// Opened again at full size from a card or the console while folded (openStatblockPopout): the page is the same, so it
// reads its size to know it is unfolded. Only both sides count, and never while a fold of its own runs.
window.addEventListener("resize", () => {
  if (peek || folding > 0 || !minimized) return;
  if (window.innerHeight > STATBLOCK_POPOUT_PILL.height + 24 && window.innerWidth > STATBLOCK_POPOUT_PILL.width + 24) {
    minimized = false;
    renderMinimized();
    rememberMinimized();
  }
});

OBR.onReady(async () => {
  try {
    if ((await OBR.player.getRole()) !== "GM" || !itemId) {
      // Never on a player's screen: the stat block's text lives only in the GM's browser.
      await close({ forget: false });
      return;
    }
    // Opened folded after a reload (D4): the pill at once. The list says so (openStatblockPopout writes it unfolded
    // before opening); the size only when the page has one.
    const entry = peek ? null : readOpenStatblockPopouts().find((popout) => popout.itemId === itemId);
    minimized = peek ? false : entry ? entry.minimized === true
      : window.innerHeight > 0 && window.innerHeight <= STATBLOCK_POPOUT_PILL.height + 24;
    renderMinimized();
    await lifecycle.mount();
    await refresh();
    unsubscribeItems = subscribeSceneItemChanges((event) => {
      const ids = [...(event?.changedIds || []), ...(event?.removedItems || []).map((item) => item?.id)];
      if (!ids.length || ids.includes(itemId)) void refresh().catch(() => {});
    }, { filter: (event) => event.flags.removed || event.flags.tracker || event.flags.hpBars || event.flags.conditions
      || event.flags.attitude || event.flags.trackerStructure });
  } catch (error) {
    $("statblock").replaceChildren(node("p", error?.message || "Statblock non disponibile.", "statblock-text-missing"));
  }
});
// Another scene: the popout closes, and stays in the list for when the scene comes back (D4).
lifecycle.subscribe((event) => {
  if (event.phase === "unavailable") void close({ forget: false });
});
window.addEventListener("pagehide", () => { unsubscribeItems?.(); lifecycle.dispose(); });
