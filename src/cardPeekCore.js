// The key values on the tracker's cards while the GM holds a button (docs/STUDIO_INFO_SULLE_CARD.md, 30/11): on every
// creature's card, the AC, the spell save DC and the six saves. The band is built hidden with the card and shown by the
// CSS while the tracker's root has data-peek="true" (index.html): nothing is drawn again, nothing is written.
import { ID } from "./constants.js";
import { transformationArmorClassView } from "./transformationFormsCore.js";
import { pcAttackTargetSaveBonus } from "./pcAttackCore.js";

const META_KEY = `${ID}/meta`;
// Alt+X, a stateless tool of Owlbear (background.js, as Alt+Z for Undo): Owlbear hears it with the focus on the map, where
// the tracker's own keys never arrive; it says only that the keys were pressed, so it switches the bands on and off. The
// tracker listens on this local channel; the plugin's other popovers pass the keys on it (cardPeekShortcut.js).
export { CARD_PEEK_CHANNEL, CARD_PEEK_TOOL_ID, CARD_PEEK_TOOL_SHORTCUT } from "./cardPeekShortcutCore.js";
export const CARD_PEEK_SAVES = Object.freeze([["str", "For"], ["dex", "Des"], ["con", "Cos"], ["int", "Int"], ["wis", "Sag"], ["cha", "Car"]]);

const finite = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
  ? null : Number(value));
const signed = (value) => (value === null ? "—" : value >= 0 ? `+${value}` : `−${Math.abs(value)}`);

// What the band shows for a token: { armorClass, spellSaveDC, saves: [{ key, label, value }] }. The AC of a form while it
// lasts; the saves as the attack console reads a target's (a PC's sheet, a monster's stat block or its modifier).
export function cardPeekValues(item) {
  const meta = item?.metadata?.[META_KEY];
  if (!meta || typeof meta !== "object") return null;
  const card = meta.initiativeCard && typeof meta.initiativeCard === "object" ? meta.initiativeCard : {};
  return {
    armorClass: finite(transformationArmorClassView(card, meta).armorClass),
    spellSaveDC: finite(card.spellSaveDC),
    saves: CARD_PEEK_SAVES.map(([key, label]) => ({ key, label, value: finite(pcAttackTargetSaveBonus(item, key)) })),
  };
}

// The band's texts: «CA 16», «CD 15» (empty when the sheet has none), «CA 16 · CD 15», and the saves as label and value.
export function cardPeekLines(peek) {
  if (!peek) return null;
  const armorClass = `CA ${peek.armorClass ?? "—"}`;
  const spellSaveDC = peek.spellSaveDC === null || peek.spellSaveDC === undefined ? "" : `CD ${peek.spellSaveDC}`;
  return {
    armorClass,
    spellSaveDC,
    head: [armorClass, spellSaveDC].filter(Boolean).join(" · "),
    saves: (Array.isArray(peek.saves) ? peek.saves : []).map((save) => ({ label: save.label, value: signed(save.value) })),
  };
}

const cell = (documentRef, text, style) => {
  const node = documentRef.createElement("span");
  node.textContent = text;
  Object.assign(node.style, style);
  return node;
};

// The hidden band. layout "classic": from `left` (right of the portrait) to the card's right edge, over the HP row: AC
// and DC in a column, then the six saves as a small table (labels over values). layout "compact": the card's lower part,
// «CA 16 · CD 15» over the saves in two columns («For +1»).
export function buildCardPeek(peek, { layout = "classic", left = 0, documentRef = globalThis.document } = {}) {
  const lines = cardPeekLines(peek);
  if (!lines || !documentRef) return null;
  const compact = layout === "compact";
  const band = documentRef.createElement("div");
  band.dataset.cardPeek = "1";
  band.setAttribute("aria-hidden", "true");
  Object.assign(band.style, {
    position: "absolute",
    display: "none",
    left: compact ? "3px" : `${Math.max(0, Math.round(Number(left) || 0))}px`,
    right: compact ? "3px" : "6px",
    bottom: "3px",
    zIndex: "20",
    padding: compact ? "3px 4px" : "2px 8px",
    borderRadius: compact ? "8px" : "7px",
    border: "1px solid rgba(var(--obrt-accent-pale-rgb), .45)",
    background: "rgba(var(--obrt-ground-rgb, 8, 12, 21), .95)",
    boxShadow: "0 2px 8px rgba(0,0,0,.45)",
    color: "#fff",
    fontVariantNumeric: "tabular-nums",
    lineHeight: compact ? "1.2" : "1.1",
    pointerEvents: "none",
    boxSizing: "border-box",
  });
  const strong = { fontWeight: "700", whiteSpace: "nowrap" };
  const muted = { color: "rgba(var(--obrt-accent-text-rgb), .72)", whiteSpace: "nowrap" };
  const grid = documentRef.createElement("div");
  if (compact) {
    band.appendChild(cell(documentRef, lines.head, { ...strong, display: "block", fontSize: "var(--obrt-type-secondary, 11px)", textAlign: "center" }));
    Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: "4px", fontSize: "var(--obrt-type-caption, 10px)" });
    for (const save of lines.saves) {
      const pair = documentRef.createElement("span");
      Object.assign(pair.style, { display: "flex", justifyContent: "space-between", gap: "2px" });
      pair.append(cell(documentRef, save.label, muted), cell(documentRef, save.value, strong));
      grid.appendChild(pair);
    }
  } else {
    Object.assign(grid.style, {
      display: "grid",
      gridTemplateColumns: "max-content repeat(6, minmax(0, 1fr))",
      gridTemplateRows: "auto auto",
      columnGap: "4px",
      alignItems: "baseline",
      fontSize: "var(--obrt-type-caption, 10px)",
    });
    grid.append(cell(documentRef, lines.armorClass, { ...strong, fontSize: "var(--obrt-type-body, 12px)", paddingRight: "4px" }),
      ...lines.saves.map((save) => cell(documentRef, save.label, { ...muted, textAlign: "center" })),
      cell(documentRef, lines.spellSaveDC, { ...strong, fontSize: "var(--obrt-type-body, 12px)", paddingRight: "4px" }),
      ...lines.saves.map((save) => cell(documentRef, save.value, { ...strong, textAlign: "center" })));
  }
  band.appendChild(grid);
  return band;
}
