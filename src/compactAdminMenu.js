import { hasHostOptions } from "#platform";
import { buildIconGlyph } from "./iconGlyph.js";
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  createMenuMessage,
  isAllowedCompactAdminMenuAction,
} from "./menuPopoverProtocolCore.js";

const CHANNEL = `${ID}/compact-admin-menu`;
const params = new URLSearchParams(window.location.search);
const requestId = params.get("request") || "";
// The current mode of the effect labels on the map; choosing the item moves to the next one.
const MAP_LABEL_MODES = Object.freeze({ compact: "compatte", all: "complete", selected: "complete sui selezionati" });
const mapLabelsMode = MAP_LABEL_MODES[params.get("mapLabels")] || MAP_LABEL_MODES.selected;
// docs/STUDIO_INFO_SULLE_CARD.md (P2): the key values on the cards, on until chosen again.
const cardPeekOn = params.get("cardPeek") === "1";
const shell = document.querySelector("#shell");
const menu = document.querySelector("#menu");
let closeOnBlurArmed = false;

function send(type, action = "") {
  if (type === "action" && !isAllowedCompactAdminMenuAction(action)) return;
  void OBR.broadcast.sendMessage(
    CHANNEL,
    createMenuMessage(requestId, type, { action }),
    { destination: "LOCAL" }
  ).catch(() => {});
}

function iconNode(icon) {
  const node = document.createElement("span");
  node.className = "icon";
  if (icon.endsWith(".svg")) {
    // The icon as a mask of the item's colour (docs/ICONE.md, IC-D7).
    node.appendChild(buildIconGlyph(icon, 16));
  } else {
    node.textContent = icon;
  }
  return node;
}

function addAction({ action, label, icon, danger = false, detail = "" }) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("role", "menuitem");
  if (danger) button.classList.add("danger");
  button.appendChild(iconNode(icon));

  const text = document.createElement("span");
  text.className = "label";
  text.textContent = label;
  if (detail) {
    const value = document.createElement("span");
    value.className = "detail";
    value.textContent = detail;
    text.appendChild(value);
  }
  button.appendChild(text);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    send("action", action);
  });
  menu.appendChild(button);
}

if (requestId) {
  [
    { action: "reset-round", label: "Azzera round", icon: "reset.svg" },
    { action: "history", label: "Registro", icon: "combat-log.svg" },
    { action: "party-glance", label: "Il gruppo", icon: "party-glance.svg" },
    { action: "card-peek", label: "Valori sulle card", detail: `${cardPeekOn ? "accesi" : "spenti"} · Alt+X`, icon: "card-peek.svg" },
    { action: "map-labels", label: "Etichette mappa", detail: mapLabelsMode, icon: "map-labels.svg" },
    { action: "options", label: "Opzioni", icon: "options.svg" },
    { action: "data-center", label: "Dati", icon: "data-center.svg" },
    { action: "add-all", label: "Aggiungi attori", icon: "plus.svg" },
    { action: "clear-initiative", label: "Svuota iniziativa", icon: "delete.svg", danger: true },
  ].filter(({ action }) => action !== "options" || !hasHostOptions()).forEach(addAction);

  shell.tabIndex = -1;
  requestAnimationFrame(() => {
    try {
      window.focus();
      shell.focus({ preventScroll: true });
      closeOnBlurArmed = true;
    } catch {}
  });
} else {
  menu.textContent = "Menu non disponibile";
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") send("close");
  if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = [...menu.querySelectorAll('[role="menuitem"]')];
  if (!items.length) return;
  event.preventDefault();
  const current = items.indexOf(document.activeElement);
  const last = items.length - 1;
  const index = {
    Home: 0, End: last,
    ArrowDown: current === last ? 0 : current + 1,
    ArrowUp: current <= 0 ? last : current - 1,
  }[event.key];
  items[index].focus();
});

window.addEventListener("blur", () => {
  if (closeOnBlurArmed) send("close");
});

document.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  event.stopPropagation();
  send("close");
}, { capture: true });
