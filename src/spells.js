import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  requireAppliedEffectsMutation,
  runEffectsMutation,
  tickRoundEffects,
} from "./effectsMutations.js";
import { spellPillCounter, spellExpiryDescription } from "./spellExpiryCore.js";
import { spellColorFor } from "./spellColorCore.js";
import { readiedHoldName } from "./reactionTrackerCore.js";
import { setIconContent } from "./iconGlyph.js";

const META_KEY = ID + "/meta";
const SPELLS_META_KEY = ID + "/spells";
const CONC_META_KEY = ID + "/concentration";

const keyOf = (name) => String(name || "").trim().toLocaleLowerCase();

async function applySpellMutation(operations, options = {}) {
  const result = await runEffectsMutation(operations, options);
  return requireAppliedEffectsMutation(result);
}

function createId(prefix) {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {}
  return prefix + ":" + Date.now().toString(36) + ":" + Math.random().toString(36).slice(2);
}

export function createSpellInstanceId() {
  return createId("spell");
}

export function getSpellsFromItem(item) {
  const meta = item?.metadata?.[META_KEY] || {};
  const list = meta[SPELLS_META_KEY];
  return Array.isArray(list) ? list : [];
}

export function getVisibleSpellsFromItem(item) {
  const itemId = String(item?.id || "").trim();
  return getSpellsFromItem(item).filter((spell) => {
    const spellId = String(spell?.spellId || "").trim();
    const casterId = String(spell?.casterId || "").trim();
    const isTurbine = spellId === "xanathar-turbine"
      || keyOf(spell?.name) === "turbine";
    const isTurbineOwner = isTurbine && (
      spell?.castContext?.staticZoneOwner === true
      || (!!itemId && casterId === itemId)
    );
    // The owner record is required for concentration/lifecycle bookkeeping,
    // but Turbine is represented on the affected targets, not on its caster.
    if (isTurbineOwner) return false;
    return spell?.castContext?.staticZoneOwner !== true
      || (
        !!itemId
        && String(spell?.casterId || "").trim() === itemId
      );
  });
}

export function getSpellFromItemByName(item, spellName) {
  const spells = getSpellsFromItem(item);
  const target = keyOf(spellName);
  return spells.find((s) => keyOf(s.name) === target) || null;
}

export function getSpellFromItemByInstanceId(item, instanceId) {
  const spells = getSpellsFromItem(item);
  return spells.find((s) => s.id === instanceId) || null;
}

export async function isCastingSpell(casterId, spellName) {
  if (!casterId) return false;
  const items = await OBR.scene.items.getItems([casterId]);
  const it = items[0];
  if (!it) return false;

  const spells = getSpellsFromItem(it);
  const target = keyOf(spellName);
  const activeSpell = spells.find((s) => keyOf(s.name) === target);
  if (!activeSpell) return false;

  const concMeta = it.metadata?.[META_KEY]?.[CONC_META_KEY];
  const conc = concMeta && typeof concMeta === "object" ? concMeta : {};
  return !!conc[target];
}

export async function getCastingDetails(casterId, spellName) {
  if (!casterId) return null;
  const items = await OBR.scene.items.getItems([casterId]);
  const it = items[0];
  if (!it) return null;

  const spells = getSpellsFromItem(it);
  const target = keyOf(spellName);
  const activeSpell = spells.find((s) => keyOf(s.name) === target);
  if (!activeSpell) return null;

  const concMeta = it.metadata?.[META_KEY]?.[CONC_META_KEY];
  const conc = concMeta && typeof concMeta === "object" ? concMeta : {};
  return { caster: it, conc: conc[target] };
}

export async function setSpellsOnItem(itemId, spells) {
  await applySpellMutation([{
    type: "spell:set",
    targetIds: [itemId],
    spells: Array.isArray(spells) ? spells : [],
  }], { kind: "spell", label: "Aggiornate magie", targetIds: [itemId] });
}

async function __getConcentration(casterId) {
  const [it] = await OBR.scene.items.getItems([casterId]);
  const conc = it?.metadata?.[META_KEY]?.[CONC_META_KEY] || {};
  return { caster: it, conc };
}

export async function addOrUpdateSpell(itemId, name, turns, opts = {}) {
  await applySpellMutation([{
    type: "spell:upsert",
    targetIds: [itemId],
    name,
    turns,
    conc: opts.conc,
    source: opts.source,
    instanceId: opts.instanceId,
    spellId: opts.spellId,
    replaceNames: [opts.enteredName, name, opts.storedName],
  }], { kind: "spell", label: `Applicata: ${name}`, targetIds: [itemId] });
}

export function findSpellByInstance(state, instanceId) {
  return state?.spells.find((spell) => instanceId
    ? String(spell?.id || "").trim() === String(instanceId).trim()
    : false) || null;
}

export async function removeSpellByName(itemId, name) {
  return removeSpellByNameAndSource(itemId, name, null);
}

export async function removeSpellByNameAndSource(itemId, name, casterId = null) {
  if (!itemId || !name) return;
  await applySpellMutation([{
    type: "spell:remove-name-source",
    targetIds: [itemId],
    name,
    casterId,
  }], { kind: "spell", label: `Rimossa: ${name}`, targetIds: [itemId] });
}

export async function removeSpellByInstance(itemId, instanceId) {
  const id = String(instanceId || "").trim();
  if (!itemId || !id) return;
  await applySpellMutation([{
    type: "spell:remove-instance",
    targetIds: [itemId],
    instanceId: id,
  }], { kind: "spell", label: "Rimossa magia", targetIds: [itemId] });
}

export async function tickSpellsForItems(itemIds) {
  return tickRoundEffects(itemIds, -1);
}

export async function adjustSpellsForItems(itemIds, delta) {
  if (!itemIds?.length || !Number.isFinite(delta) || delta === 0) return new Map();
  const ids = Array.from(new Set(itemIds.filter(Boolean)));
  const plan = await applySpellMutation([{
    type: "spell:adjust",
    targetIds: ids,
    delta,
  }], { kind: "spell", label: "Aggiornata durata magie", targetIds: ids });
  const updates = new Map();
  const scope = new Set(ids);
  for (const change of plan.changes) {
    if (scope.has(change.id) && change.fields.spells) {
      updates.set(change.id, change.after.spells || []);
    }
  }
  return updates;
}

export async function registerConcentration(casterId, name, targetIds, opts = {}) {
  await applySpellMutation([{
    type: "concentration:register",
    casterId,
    targetIds,
    name,
    instanceId: opts.instanceId,
    spellId: opts.spellId,
  }], { kind: "concentration", label: `Concentrazione: ${name}`, targetIds: [casterId, ...(targetIds || [])] });
}

export async function getCasterConcentrations(casterId) {
  const { conc } = await __getConcentration(casterId);
  return conc;
}

export async function breakConcentration(casterId, nameOrInstanceId) {
  await applySpellMutation([{
    type: "concentration:break",
    casterIds: [casterId],
    reference: nameOrInstanceId,
  }], { kind: "concentration", label: "Interrotta concentrazione", targetIds: [casterId] });
}

export async function breakAllConcentrations(casterId) {
  await breakAllConcentrationsForItems([casterId]);
}

export async function breakAllConcentrationsForItems(casterIds) {
  await applySpellMutation([{
    type: "concentration:break",
    casterIds: Array.from(new Set((casterIds || []).filter(Boolean))),
  }], { kind: "concentration", label: "Interrotte concentrazioni", targetIds: casterIds });
}

export async function clearSpellsOnItems(itemIds) {
  const ids = Array.from(new Set(Array.isArray(itemIds) ? itemIds.filter(Boolean) : []));
  if (!ids.length) return;
  await applySpellMutation([{
    type: "spell:clear-non-concentration",
    targetIds: ids,
  }], { kind: "spell", label: "Rimosse magie non concentrate", targetIds: ids });
}

export function buildSpellChips(spells, options = {}) {
  const frag = document.createDocumentFragment();
  const list = Array.isArray(spells) ? spells : [];
  const onTerminate = typeof options.onTerminate === "function" ? options.onTerminate : null;
  const onActions = typeof options.onActions === "function" ? options.onActions : null;
  for (const spell of list) {
    const displayName = spell?.displayName || spell?.name || "";
    const chip = document.createElement("span");
    chip.className = "chip spell-chip";
    chip.dataset.referenceType = "spells";
    chip.dataset.referenceEntry = displayName;
    if (spell?.instanceId) chip.dataset.spellInstanceId = String(spell.instanceId);
    const label = document.createElement("span");
    const spellChipLabel = options.concentrationOnly ? displayName : formatSpellChip(displayName, spell);
    label.textContent = spellChipLabel;
    if (options.concentrating) {
      const marker = document.createElement("span");
      marker.dataset.concentrationMarker = "1";
      marker.textContent = "C";
      // A readied spell's hold (lot T6e of docs/STUDIO_AZIONI_DI_TURNO.md): «Palla di fuoco (azione preparata)».
      marker.title = `Concentrazione: ${readiedHoldName(displayName, spell)}`;
      marker.setAttribute("aria-label", marker.title);
      Object.assign(marker.style, { display: "inline-flex", alignItems: "center", justifyContent: "center",
        flex: "0 0 auto", width: "12px", height: "12px", borderRadius: "50%",
        fontSize: "var(--obrt-type-caption, 10px)", fontWeight: "800", lineHeight: "1", background: "rgba(0,0,0,.4)",
        border: "1px solid rgba(255,255,255,.45)", boxSizing: "border-box" });
      chip.appendChild(marker);
    }
    chip.appendChild(label);
    const boardTokenHP = options.boardTokenHP && typeof options.boardTokenHP === "object"
      ? options.boardTokenHP
      : null;
    if (
      boardTokenHP?.itemId
      && Number.isFinite(Number(boardTokenHP.hp))
      && Number.isFinite(Number(boardTokenHP.hpMax))
    ) {
      const hp = document.createElement("span");
      hp.dataset.badge = "hp";
      hp.dataset.spellBoardTokenHp = "1";
      hp.dataset.itemId = String(boardTokenHP.itemId);
      hp.textContent = `PF ${Math.max(0, Math.floor(Number(boardTokenHP.hp)))} / ${Math.max(0, Math.floor(Number(boardTokenHP.hpMax)))}`;
      hp.title = `Punti ferita di ${displayName}. Clicca per modificare`;
      hp.setAttribute("aria-label", hp.title);
      Object.assign(hp.style, {
        flex: "0 1 auto",
        minWidth: "0",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        fontWeight: "700",
        cursor: "text",
      });
      chip.appendChild(hp);
    }
    const spellChipTitle = readiedHoldName(displayName, spell) + " — " + (options.concentrationOnly ? "Concentrazione attiva" : spellExpiryDescription(spell));
    chip.title = spellChipTitle;
    const color = spellColorFor(spell?.spellId || displayName);
    Object.assign(chip.style, {
      display: "inline-flex",
      alignItems: "center",
      gap: options.concentrating || onTerminate || onActions || boardTokenHP?.itemId ? "3px" : "0",
      padding: "2px 6px",
      borderRadius: "999px",
      background: color.solid,
      border: `2px solid ${color.border}`,
      boxShadow: "0 1px 0 rgba(0,0,0,0.35)",
      fontSize: "var(--obrt-type-caption, 10px)",
      fontWeight: "500",
      lineHeight: "1",
      color: "#e6eefc",
      whiteSpace: "nowrap",
      cursor: "pointer",
    });
    // The ⚡ opens the spell's active actions next to the pill (spell-pill-actions.js).
    if (onActions) {
      const actions = document.createElement("button");
      actions.type = "button";
      setIconContent(actions, "quick-actions.svg");
      actions.dataset.cardSelectionIgnore = "1";
      actions.dataset.spellPillActions = "1";
      actions.title = `Azioni di ${displayName}`;
      actions.setAttribute("aria-label", actions.title);
      Object.assign(actions.style, {
        minWidth: "12px",
        width: "12px",
        height: "12px",
        padding: "0",
        border: "0",
        borderRadius: "50%",
        background: "rgba(0,0,0,.28)",
        color: "inherit",
        font: "inherit",
        fontSize: "var(--obrt-type-caption, 10px)",
        lineHeight: "12px",
        cursor: "pointer",
      });
      actions.addEventListener("mouseenter", () => {
        actions.style.background = "rgba(var(--obrt-accent-rgb), .8)";
      });
      actions.addEventListener("mouseleave", () => {
        actions.style.background = "rgba(0,0,0,.28)";
      });
      actions.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        onActions(spell, event);
      });
      chip.appendChild(actions);
    }
    if (onTerminate) {
      const terminate = document.createElement("button");
      terminate.type = "button";
      setIconContent(terminate, "close.svg");
      terminate.dataset.cardSelectionIgnore = "1";
      // The pill of a zone or of an aura stands for the whole spell, not for one target; so does the concentration's, on
      // who holds it.
      terminate.title = options.concentrating || spell?.castContext?.staticZoneOwner === true || spell?.castContext?.mobileAura === true
        ? `Termina ${displayName}`
        : `Termina ${displayName} su questo bersaglio`;
      terminate.setAttribute("aria-label", terminate.title);
      Object.assign(terminate.style, {
        minWidth: "10px",
        width: "10px",
        height: "10px",
        padding: "0",
        border: "0",
        borderRadius: "50%",
        background: "rgba(0,0,0,.22)",
        color: "inherit",
        font: "inherit",
        fontSize: "var(--obrt-type-caption, 10px)",
        fontWeight: "800",
        lineHeight: "10px",
        cursor: "pointer",
      });
      terminate.addEventListener("mouseenter", () => {
        terminate.style.background = "rgba(220,38,38,.72)";
      });
      terminate.addEventListener("mouseleave", () => {
        terminate.style.background = "rgba(0,0,0,.22)";
      });
      terminate.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (terminate.disabled) return;
        terminate.disabled = true;
        try {
          await onTerminate(spell);
        } catch (error) {
          terminate.disabled = false;
          console.warn("[spells] terminate tracker chip:", error?.message || error);
        }
      });
      chip.appendChild(terminate);
    }
    // Le card mostrano solo la pill canonica della spell. I summaryParts
    // restano presentation-only per le superfici di dettaglio dedicate.
    frag.appendChild(chip);
  }
  return frag;
}

function formatSpellChip(name, spell) {
  const normalizedName = String(name || "").trim();
  // Chips wrap to a new line in the card, so a name keeps up to 24 characters.
  const short = normalizedName.length > 24
    ? normalizedName.slice(0, 23) + "…"
    : normalizedName;
  const counter = spellPillCounter(spell);
  return counter ? short + " (" + counter + ")" : short;
}
