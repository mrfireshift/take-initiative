import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { createSceneLifecycleAdapter } from "./sceneLifecycle.js";
import { subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { MONSTER_PROFILE_FIELD } from "./monsterProfileCore.js";
import { monsterStatblockTextRef } from "./monsterStatblockTextCore.js";
import { createMonsterStatblockTextLoader } from "./monsterStatblockTextLoader.js";
import { transformationFormOf, transformationFormStatblockRef } from "./transformationStatblockCore.js";
import { pcAttackStatblockLines } from "./pcAttackStatblockCore.js";
import {
  STATBLOCK_POPOUT_HEIGHT,
  STATBLOCK_POPOUT_PILL,
  STATBLOCK_POPOUT_WIDTH,
  statblockPopoutHead,
  statblockPopoutId,
  withStatblockPopoutMinimized,
} from "./statblockPopoutCore.js";
import { forgetStatblockPopout, readOpenStatblockPopouts, writeOpenStatblockPopouts } from "./statblockPopout.js";

// A monster's stat block on its own (docs/STUDIO_POPOUT_STATBLOCK.md, lots SP1–SP4). Read only: the header follows the
// token (D3), the stat block is the attack console's «Statblock» tab. GM only; it closes by itself when its monster
// leaves the scene, and forgets it (D4).
const META_KEY = `${ID}/meta`;
const itemId = new URLSearchParams(location.search).get("item") || "";
const popoverId = statblockPopoutId(itemId);
const lifecycle = createSceneLifecycleAdapter({ obr: OBR });
const loader = createMonsterStatblockTextLoader();
const $ = (id) => document.getElementById(id);
const shell = document.querySelector("[data-popover-id]");
if (shell) shell.dataset.popoverId = popoverId;

let unsubscribeItems = null;
let headSignature = "";
let statblockSignature = "";
let minimized = false;
// The height to unfold to: the one it had when folded.
let unfoldedHeight = 0;
let closing = false;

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
  return loader.view(ref, { fromArchive: card[MONSTER_PROFILE_FIELD]?.source === "5etools",
    revision: JSON.stringify(card[MONSTER_PROFILE_FIELD] || null) }).catch(() => null);
}

function renderStatblock(lines) {
  const signature = JSON.stringify(lines);
  if (signature === statblockSignature) return;
  statblockSignature = signature;
  $("statblock").replaceChildren(...(!lines
    ? [node("p", "Il testo non è in questo browser: reimporta il mostro (o aggiungi il suo libro all'archivio).", "statblock-text-missing")]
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
}

async function close({ forget = true } = {}) {
  if (closing) return;
  closing = true;
  if (forget) forgetStatblockPopout(itemId);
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
  button.textContent = minimized ? "+" : "−";
  button.title = minimized ? "Espandi" : "Riduci";
  button.setAttribute("aria-label", button.title);
  button.setAttribute("aria-expanded", String(!minimized));
}

function rememberMinimized() {
  writeOpenStatblockPopouts(withStatblockPopoutMinimized(readOpenStatblockPopouts(), itemId, minimized));
}

// D5: «−» folds to a pill, «+» or a click on the pill unfolds to the size it had.
async function setMinimized(on) {
  if (on === minimized) return;
  if (on) {
    unfoldedHeight = Number(await OBR.popover.getHeight(popoverId).catch(() => 0)) || STATBLOCK_POPOUT_HEIGHT;
    minimized = true;
    renderMinimized();
    await OBR.popover.setWidth(popoverId, STATBLOCK_POPOUT_PILL.width).catch(() => {});
    await OBR.popover.setHeight(popoverId, STATBLOCK_POPOUT_PILL.height).catch(() => {});
  } else {
    minimized = false;
    renderMinimized();
    await OBR.popover.setWidth(popoverId, STATBLOCK_POPOUT_WIDTH).catch(() => {});
    await OBR.popover.setHeight(popoverId, unfoldedHeight || STATBLOCK_POPOUT_HEIGHT).catch(() => {});
  }
  rememberMinimized();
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
// Opened again from a card or the console while folded (openStatblockPopout opens it at full size): the page is the
// same, so it reads its size to know it is unfolded.
window.addEventListener("resize", () => {
  if (minimized && window.innerHeight > STATBLOCK_POPOUT_PILL.height + 24) {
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
    // Opened folded after a reload (D4): the pill at once.
    minimized = window.innerHeight <= STATBLOCK_POPOUT_PILL.height + 24;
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
