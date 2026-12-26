// GG-19 of the VTT's docs/STUDIO_GESTIONE_GIOCATORI.md (GG-D23 (a)): the tracker in a window of any size, in the VTT
// only. The host gives the page its window's size (capability fitWindows, the popover's `fit`); the rules below make the
// tracker follow it: the extended cards as wide as the window, the round's buttons on two rows when they do not fit, no
// horizontal bars (the compact strip keeps its arrows and the wheel). Owlbear's popovers have fixed sizes: nothing here
// runs there.
export const FIT_CLASS = "ti-fit";
const STYLE_ID = "ti-fit-style";

// The track: the cards' badges hang out on the left of a card, the list's scrollbar is on the right: room on both sides,
// at any width (UI revision of the VTT: at the narrowest the badges and the cards' right edge were cut).
export const FIT_RULES = `
html.${FIT_CLASS} [data-tracker-layout="classic"] [data-tracker-card="1"] {
  min-width: 0 !important; max-width: 520px !important; width: 100% !important; margin-left: 0 !important; margin-right: 0 !important;
}
html.${FIT_CLASS} [data-tracker-layout="classic"] [data-fit-part="track"] { box-sizing: border-box; padding-left: 30px !important; padding-right: 8px !important; }
html.${FIT_CLASS} [data-fit-part="list"] { overflow-x: hidden !important; }
html.${FIT_CLASS} [data-tracker-layout="classic"] [data-fit-part="round"] { flex-wrap: wrap !important; row-gap: 4px; height: auto !important; }
html.${FIT_CLASS} [data-compact-scroll="1"] { scrollbar-width: none !important; }
html.${FIT_CLASS} [data-compact-scroll="1"]::-webkit-scrollbar { display: none; }
`;

const PROJECTION_RULES = `
html.${FIT_CLASS}.ti-projection :is(button, input, select, .tbp-compact-resize-handle,
  [data-card-selection-ignore][data-icon-content="chevron-right.svg"], [data-card-selection-ignore][data-icon-content="chevron-down.svg"]) { display: none !important; }
html.${FIT_CLASS}.ti-projection [data-tracker-layout="compact"] [data-fit-part="round"] > :has([data-round-number]) {
  display: flex !important; align-items: center !important; justify-content: center !important;
}
html.${FIT_CLASS}.ti-projection [data-tracker-layout="compact"] [data-fit-part="round"] :has(> [data-layout-toggle]) { display: none !important; }
html.${FIT_CLASS}.ti-projection [data-fit-part="list"] { scrollbar-width: none !important; }
`;

// The smallest window each view fills without cutting anything (the compact one as tall as it asks).
export function fitMinimum(view, height) {
  if (view === "adventure") return { width: 380, height: 340 };
  // Both party tabs scroll their own list. Leave space for the names beside the six scores.
  if (view === "data") return { width: 540, height: 340 };
  if (view === "history") return { width: 420, height: 440 };
  if (view === "party") return { width: 572, height: 320 };
  return view === "compact"
    ? { width: 360, height: Math.max(100, Math.round(Number(height) || 156)) }
    : { width: 320, height: 320 };
}

// Effect chips are also shortcuts to the encyclopaedia. Keep the public effect, without the
// shortcut. New cards are mounted both on a change of turn and when the GM changes layout.
function passiveCards(root) {
  const selector = '[role="button"], [draggable="true"], [tabindex]';
  const strip = (node) => {
    if (node.getAttribute("role") === "button") node.removeAttribute("role");
    if (node.getAttribute("draggable") === "true") node.removeAttribute("draggable");
    if (node.hasAttribute("tabindex")) node.removeAttribute("tabindex");
  };
  root.querySelectorAll(selector).forEach(strip);
  const changes = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "attributes") strip(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        strip(node);
        node.querySelectorAll(selector).forEach(strip);
      }
    }
  });
  changes.observe(root, { subtree: true, childList: true, attributeFilter: ["role", "tabindex", "draggable"] });
}

// Marks the parts the rules name and switches them on in this page.
export function applyTrackerFit(documentRef, parts, projection = false) {
  if (!documentRef?.documentElement) return false;
  for (const [name, element] of Object.entries(parts ?? {})) {
    if (element?.dataset) element.dataset.fitPart = name;
  }
  if (!documentRef.getElementById(STYLE_ID)) {
    const style = documentRef.createElement("style");
    style.id = STYLE_ID;
    style.textContent = projection ? FIT_RULES + PROJECTION_RULES : FIT_RULES;
    documentRef.head.appendChild(style);
  }
  documentRef.documentElement.classList.add(FIT_CLASS);
  // Only this window is a projection. The GM and online players can all see a connected table.
  // Keep the live cards (including turn, reactions and effects) and cover future renders as well.
  if (projection && !documentRef.documentElement.inert) {
    documentRef.documentElement.classList.add("ti-projection");
    documentRef.documentElement.inert = true;
    if (documentRef.body) passiveCards(documentRef.body);
  }
  return true;
}
