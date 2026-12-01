import {
  isAllowedCompactAdminMenuAction,
  isAllowedInitiativeCardMenuAction,
} from "./menuPopoverProtocolCore.js";
import { hasReadiedAction, readiedSpellHold } from "./reactionTrackerCore.js";
import { canOpenInitiativeCardSheet, initiativeCardSheetLabel } from "./initiativeCardSheetAccessCore.js";

const COMPACT_ADMIN_MENU_ACTION_SELECTORS = Object.freeze({
  "reset-round": "[data-reset-round='1']",
  history: "[data-history='1']",
  "group-rest": "[data-group-rest='1']",
  "party-glance": "[data-party-glance='1']",
  "card-peek": "[data-card-peek-toggle='1']",
  "add-all": "[data-add-all-initiative='1']",
  "map-labels": "[data-map-labels-cycle='1']",
  options: "[data-options-panel='1']",
  "clear-initiative": "[data-clear-initiative='1']",
});

export function resolveCompactAdminMenuAction(data) {
  if (data?.type !== "action" ||
      !isAllowedCompactAdminMenuAction(data.action)) return null;
  const action = String(data.action);
  const selector = COMPACT_ADMIN_MENU_ACTION_SELECTORS[action];
  return selector ? { action, selector } : null;
}

export function deriveInitiativeCardBossMode(entry) {
  if (entry?.isEpic) return "epic";
  if (Number(entry?.paragonActions) > 1) return "paragon";
  if (Number(entry?.legendary?.max) > 0) return "legendary";
  return "none";
}

function readiedActionMenuEntries(sourceEntry) {
  if (!hasReadiedAction(sourceEntry?.conditions)) return {};
  const hold = readiedSpellHold(sourceEntry?.conditions, sourceEntry?.spells);
  if (hold) return { readiedSpell: { instanceId: hold.instanceId, name: hold.name } };
  return sourceEntry?.pcAttackConsole ? { readiedAttack: true } : {};
}

export function buildInitiativeCardContextMenuPayload({
  sourceEntry,
  scopeIds = [],
  hasActiveConcentration = false,
  // Current side of the table (south/west/north/east), null when none, undefined when unknown.
  tableSide = undefined,
  // Quick conditions with their state over the scope (quickConditionMenuEntries).
  quickConditions = null,
  // Online room profile only (lot O3): the players to choose from (playerAssignmentMenuChoices) and the current one.
  // Null in the Table profile: no «Giocatore» menu.
  playerChoices = null,
  playerId = null,
} = {}) {
  const normalizedScopeIds = Array.isArray(scopeIds) ? scopeIds : [];
  const isBulkScope = normalizedScopeIds.length > 1;
  const menuTitle = sourceEntry?.__groupCollapsed
    ? sourceEntry?.__groupBase
    : sourceEntry?.name;
  const classFeatures = !isBulkScope && Array.isArray(sourceEntry?.classFeatures)
    ? sourceEntry.classFeatures.slice(0, 64)
    : [];
  const showClassFeatureResourceReset = !isBulkScope
    && ["pc", "ally"].includes(sourceEntry?.attitude);
  // A player's creature, one card at a time: the side the table screen turns to on its turn.
  const showTableSideMenu = !isBulkScope
    && !sourceEntry?.__groupCollapsed
    && ["pc", "ally"].includes(sourceEntry?.attitude);

  return {
    title: isBulkScope
      ? `${menuTitle || "Azioni"} (${normalizedScopeIds.length})`
      : (menuTitle || "Azioni"),
    isBulkScope,
    scopeCount: normalizedScopeIds.length,
    expandedTokenMenu: !sourceEntry?.__groupCollapsed,
    hasActiveConcentration: !!hasActiveConcentration,
    attitude: sourceEntry?.attitude,
    activeMode: deriveInitiativeCardBossMode(sourceEntry),
    groupCollapsed: !!sourceEntry?.__groupCollapsed,
    // Lot U3c: the combat log filtered on this creature (by its name, as the log's Partecipante filter).
    showRecentChanges: !isBulkScope && !sourceEntry?.__groupCollapsed && !!String(sourceEntry?.name || "").trim(),
    // Lot U2: the same rule as the sheet icon on the card (the GM opens every creature's), named as the icon.
    showInitiativeCard: !isBulkScope && canOpenInitiativeCardSheet(sourceEntry, { isGM: true }),
    ...(!isBulkScope && canOpenInitiativeCardSheet(sourceEntry, { isGM: true })
      ? { sheetLabel: initiativeCardSheetLabel(sourceEntry) } : {}),
    // docs/STUDIO_POPOUT_STATBLOCK.md (D1): a monster with its stat block in this browser, in a popout of its own.
    ...(!isBulkScope && !sourceEntry?.__groupCollapsed && sourceEntry?.hasStatblock === true ? { showStatblockPopout: true } : {}),
    showBossMenu: !isBulkScope && sourceEntry?.attitude === "enemy",
    ...(classFeatures.length ? { classFeatures } : {}),
    ...(showClassFeatureResourceReset ? { showClassFeatureResourceReset: true } : {}),
    ...(showTableSideMenu
      ? { showTableSideMenu: true, ...(tableSide !== undefined ? { tableSide: tableSide || "none" } : {}) }
      : {}),
    ...(Array.isArray(quickConditions) && quickConditions.length ? { quickConditions } : {}),
    ...(showTableSideMenu && Array.isArray(playerChoices)
      ? { showPlayerMenu: true, playerChoices: playerChoices.slice(0, 24), playerId: playerId || "none" }
      : {}),
    // Readied action (reactionTrackerCore.js), one creature at a time. readiedAttack: a creature the attack console shows
    // (the card's 🗡️) can set it off with an attack, there (lot T3 of docs/STUDIO_AZIONI_DI_TURNO.md). readiedSpell: the
    // spell it holds, released in the spell panel (lot T6c): no other way to set it off, which would lose the spell.
    ...(!isBulkScope && !sourceEntry?.__groupCollapsed
      ? { showReadiedActionMenu: true, hasReadiedAction: hasReadiedAction(sourceEntry?.conditions),
        ...readiedActionMenuEntries(sourceEntry) }
      : {}),
  };
}

export async function routeInitiativeCardContextMenuAction(
  context,
  data,
  handlers = {},
) {
  const action = String(data?.action || "");
  const value = String(data?.value || "");
  if (!isAllowedInitiativeCardMenuAction(action, value)) return false;

  const sourceEntry = context?.sourceEntry;
  const scopeIds = context?.scopeIds;
  const invoke = async (name, ...args) => {
    if (typeof handlers[name] !== "function") return false;
    await handlers[name](...args);
    return true;
  };

  if (action === "conditions") {
    if (!await invoke("selectScope", scopeIds)) return false;
    return invoke("openConditions", sourceEntry);
  }
  if (action === "clear-conditions") {
    return invoke("clearConditions", scopeIds);
  }
  if (action === "toggle-condition") {
    return invoke("toggleQuickCondition", scopeIds, value);
  }
  if (action === "spells") {
    if (!await invoke("selectScope", scopeIds)) return false;
    return invoke("openSpells", sourceEntry);
  }
  if (action === "clear-spells") {
    return invoke("clearSpells", scopeIds);
  }
  if (action === "clear-concentration") {
    return invoke("clearConcentrations", scopeIds, sourceEntry);
  }
  if (action === "class-feature-activate") {
    return invoke("activateClassFeature", sourceEntry, value, scopeIds);
  }
  if (action === "class-feature-deactivate") {
    return invoke("deactivateClassFeature", sourceEntry, value);
  }
  if (action === "class-feature-reset-resources") {
    return invoke("resetClassFeatureResources", sourceEntry);
  }
  if (action === "initiative-card") {
    return invoke("openInitiativeCard", sourceEntry);
  }
  if (action === "statblock-popout") {
    return invoke("openStatblockPopout", sourceEntry);
  }
  if (action === "recent-changes") {
    return invoke("openRecentChanges", sourceEntry);
  }
  if (action === "attitude") {
    return invoke("setAttitude", scopeIds, value);
  }
  if (action === "boss-mode") {
    return invoke("setBossMode", sourceEntry, value);
  }
  if (action === "table-side") {
    return invoke("setTableSide", sourceEntry, value === "none" ? null : value);
  }
  if (action === "assign-player") {
    return invoke("setPlayer", sourceEntry, value);
  }
  if (action === "readied-action") {
    return invoke("toggleReadiedAction", sourceEntry);
  }
  if (action === "readied-action-trigger") {
    return invoke("triggerReadiedAction", sourceEntry);
  }
  if (action === "readied-action-attack") {
    return invoke("triggerReadiedActionWithAttack", sourceEntry);
  }
  if (action === "readied-spell-release") {
    return invoke("releaseReadiedSpell", sourceEntry);
  }
  if (action === "remove") {
    return invoke("removeFromInitiative", scopeIds);
  }
  return false;
}
