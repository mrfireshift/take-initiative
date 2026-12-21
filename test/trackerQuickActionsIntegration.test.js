import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const initiativeSource = readFileSync(
  new URL("../src/initiativeList.js", import.meta.url),
  "utf8",
);
const popoverSource = readFileSync(
  new URL("../src/tracker-quick-actions.js", import.meta.url),
  "utf8",
);
const popoverHtml = readFileSync(
  new URL("../tracker-quick-actions.html", import.meta.url),
  "utf8",
);
const viteSource = readFileSync(
  new URL("../vite.config.js", import.meta.url),
  "utf8",
);
const initiativeCardsSource = readFileSync(
  new URL("../src/initiativeCards.js", import.meta.url),
  "utf8",
);
const cardModalSource = readFileSync(
  new URL("../src/initiative-card-modal.js", import.meta.url),
  "utf8",
);
const conditionsSource = readFileSync(
  new URL("../src/conditions.js", import.meta.url),
  "utf8",
);
const contextMenuSource = readFileSync(
  new URL("../src/contextMenu.js", import.meta.url),
  "utf8",
);

test("il tracker usa solo le azioni rapide e i preferiti configurati nella scheda", () => {
  assert.match(
    initiativeSource,
    /const initiativeCard = theftProfile\(getInitiativeCard\(it\),it\)/,
  );
  assert.match(
    initiativeSource,
    /quickActions: IS_GM\s*\?\s*spellbookTrackerQuickActions\(initiativeCard\)/,
  );
  assert.doesNotMatch(initiativeSource, /buildClassFeatureQuickActions\(initiativeCard\)/);
  assert.match(initiativeSource, /action\?\.kind === "feature"/);
  assert.match(initiativeSource, /return activateClassFeature\(\{/);
});

test("l'editor consente di scegliere manualmente una feature per le azioni rapide", () => {
  assert.match(cardModalSource, /\["feature",/);
  assert.match(cardModalSource, /featureSelect\.dataset\.quickActionField = "featureId"/);
  assert.match(cardModalSource, /classFeatureTargetMode\(feature\)/);
  assert.match(cardModalSource, /activateClassFeature\(\{/);
});

test("il Giuramento non appartiene al catalogo condizioni e non c'e menu feature sul token", () => {
  assert.doesNotMatch(conditionsSource, /"Giuramento di Inimicizia"\s*:/);
  assert.doesNotMatch(conditionsSource, /\n\s*"Giuramento di Inimicizia",/);
  assert.doesNotMatch(contextMenuSource, /ctx-class-features/);
  assert.doesNotMatch(viteSource, /ctxClassFeatures/);
});

test("il launcher viene montato sia sulle card classiche sia su quelle compatte", () => {
  assert.match(
    initiativeSource,
    /function __mountTrackerQuickActions[\s\S]*?if \(\s*!IS_GM\s*\|\|/,
  );
  assert.match(
    initiativeSource,
    /__mountTrackerQuickActions\(card,\s*entry,\s*\{\s*compact:\s*true\s*\}\)/,
  );
  assert.match(
    initiativeSource,
    /mountTrackerQuickActions:\s*__mountTrackerQuickActions/,
  );
});

test("il fallback conserva i pannelli esistenti per le azioni non dirette", () => {
  assert.match(initiativeSource, /result\.mode !== "review"/);
  assert.match(initiativeSource, /openCardEffectsPopup\(sourceEntry/);
  assert.match(initiativeSource, /openCardSpellsPopup\(sourceEntry/);
  assert.match(initiativeSource, /openGlobalQuickHPPopup\(\{\s*sourceId,\s*quickActionId[\s,}]/);
});

test("il routing delle quick action spell risolve l'azione dal catalogo della card", () => {
  assert.match(
    initiativeSource,
    /findQuickAction,\s*\n\s*sanitizeQuickActions/,
  );
  assert.match(initiativeSource, /const quickAction = quickActionId\s*\n\s*\? findQuickAction\(sourceEntry, quickActionId\)/);
  assert.match(initiativeSource, /routeRequest: result\.route\?\.request \|\| \{\}/);
  assert.match(initiativeSource, /data\.intent === "spell-cast"/);
  assert.doesNotMatch(initiativeSource, /action\.kind === "spell"[\s\S]{0,240}openQuickHPPopup/);
});

test("il pulsante apre e richiude un popover dedicato alle macro", () => {
  assert.match(
    initiativeSource,
    /__trackerQuickActionsRequestId\s*&&\s*__trackerQuickActionsSourceId\s*===\s*sourceId\s*&&\s*__trackerQuickActionsGroup\s*===\s*group/,
  );
  assert.match(initiativeSource, /OBR\.popover\.open\(\{\s*id:\s*TRACKER_QUICK_ACTIONS_POPOVER_ID/);
  assert.match(initiativeSource, /url:\s*`\/tracker-quick-actions\.html\?request=/);
  assert.match(initiativeSource, /mountTrackerQuickActionsPopoverListener\(\)/);
});

test("il popover usa il protocollo isolato e restituisce solo l'id azione", () => {
  assert.match(popoverSource, /readStoredMenuPayload\(localStorage,\s*PAYLOAD_PREFIX,\s*requestId\)/);
  assert.match(popoverSource, /sendAfterExit\("action",\s*\{\s*actionId:\s*action\.id\s*\}\)/);
  assert.match(popoverHtml, /id="menu"\s+role="menu"/);
  assert.match(viteSource, /trackerQuickActions:\s*path\.resolve\(process\.cwd\(\),\s*"tracker-quick-actions\.html"\)/);
});

test("il popover mostra tutte le azioni e disabilita le capacità già attive", () => {
  assert.match(initiativeSource, /function __disabledTrackerQuickActionIds\(/);
  assert.match(initiativeSource, /disabledActionIds/);
  assert.match(popoverSource, /payload\?\.disabledActionIds/);
  assert.match(popoverSource, /button\.disabled = disabled/);
  assert.match(popoverHtml, /max-height:none/);
  assert.doesNotMatch(popoverHtml, /max-height:100vh/);
  assert.match(initiativeSource, /const TRACKER_QUICK_ACTIONS_INITIAL_HEIGHT = 520/);
});

test("le azioni rapide vengono reidratate dalla memoria senza aprire la scheda", () => {
  assert.match(
    initiativeCardsSource,
    /export function restoreInitiativeCardQuickActionsFromMemory\(itemIds\)/,
  );
  assert.match(
    initiativeCardsSource,
    /loadInitiativeCard\(item,\s*\{\s*hydrate:\s*true,\s*registry(?:,\s*monsterModels)?\s*\}\)/,
  );
  assert.match(
    initiativeSource,
    /await restoreInitiativeCardQuickActionsFromMemory\(/,
  );
  assert.match(
    initiativeSource,
    /filter:\s*\(event\) => event\.flags\.quickActionHydration,\s*immediate:\s*true/,
  );
});


test("Tocco Purificatore dalle Azioni Rapide del tracker riusa il workflow speciale della Scheda Personaggio", () => {
  assert.match(
    initiativeSource,
    /feature\?\.runtimeSupport\?\.adapter === "purifying-touch"/,
  );
  assert.match(
    initiativeSource,
    /openInitiativeCardPopup\(sourceEntry, \{ quickActionId: action\.id \}\)/,
  );
  assert.match(
    initiativeSource,
    /initiative-card-modal\.html\?source=.*quickAction=/,
  );
  assert.match(
    cardModalSource,
    /const requestedQuickActionId = initiativeCardSearchParams\.get\("quickAction"\)/,
  );
  assert.match(
    cardModalSource,
    /const action = findQuickAction\(profile, requestedQuickActionId\)/,
  );
  assert.match(
    cardModalSource,
    /await launchQuickAction\(action\)/,
  );
  assert.match(
    cardModalSource,
    /\["lay-on-hands", "purifying-touch"\]\.includes\(feature\?\.runtimeSupport\?\.adapter\)/,
  );
});

test("l'autorun della quick action viene consumato una sola volta", () => {
  assert.match(cardModalSource, /let requestedQuickActionHandled = false/);
  assert.match(
    cardModalSource,
    /if \(requestedQuickActionHandled \|\| !requestedQuickActionId \|\| !profile \|\| !isGM\) return/,
  );
  assert.match(cardModalSource, /requestedQuickActionHandled = true;[\s\S]*?await launchQuickAction\(action\)/);
});

test("the spellbook launcher (🪄) sits between ⚡ and 🗡️ and its menu opens one submenu per spell level", () => {
  // The card carries only ⚡ and the attack console's 🗡️, on its portrait; the 🪄 menu's code stays.
  assert.match(initiativeSource, /for \(const group of \["quick"\]\)/);
  assert.match(initiativeSource, /pcAttackConsole: IS_GM \? trackerHasConsoleEntries\(initiativeCard\) : false/);
  assert.match(initiativeSource, /if \(sourceEntry\.pcAttackConsole && !sourceEntry\.isEpic\) \{\s*const consoleLauncher = buildTrackerConsoleLauncher\(/);
  assert.match(initiativeSource, /openPcAttackConsoleForActor\(sourceId\)/);
  assert.match(
    readFileSync(new URL("../src/initiativeCardClassicBuilder.js", import.meta.url), "utf8"),
    /mountTrackerQuickActions\?\.\(card, e, \{ anchor: header \}\)/,
  );
  assert.match(initiativeSource, /spellbookMenu: IS_GM \? spellbookMenuSections\(initiativeCard\) : \[\]/);
  assert.match(initiativeSource, /group === "spells" && sourceEntry\.spellbookMenu\?\.length \? \{ sections: sourceEntry\.spellbookMenu \}/);
  assert.match(initiativeSource, /group === "spells" \? "Incantesimi"/);
  // The menu: inline favourites, a submenu per level with a way back, the plain list without sections.
  assert.match(popoverSource, /function menuSections\(payload, actions\)/);
  assert.match(popoverSource, /button\.className = "submenu"/);
  assert.match(popoverSource, /back\.className = "back"/);
  assert.match(popoverSource, /if \(!sections\.length\) \{\s*for \(const action of actions\)/);
  assert.match(popoverHtml, /body\[data-tone="spells"\]/);
});

test("card menus open towards the side with room and never grow past it, so their last items are not cut", () => {
  const contextMenuSource = readFileSync(new URL("../src/initiative-card-context-menu.js", import.meta.url), "utf8");
  assert.match(initiativeSource, /const vertical = roomBelow >= height \|\| roomBelow >= roomAbove\s*\? "TOP"\s*: "BOTTOM";/);
  assert.match(initiativeSource, /const maxHeight = Math\.max\(120, Math\.floor\(vertical === "TOP" \? roomBelow : roomAbove\)\);/);
  assert.match(initiativeSource, /initiative-card-context-menu\.html\?request=\$\{encodeURIComponent\(requestId\)\}&maxHeight=\$\{maxHeight\}/);
  assert.match(initiativeSource, /tracker-quick-actions\.html\?request=\$\{encodeURIComponent\(requestId\)\}&maxHeight=\$\{basePlacement\.maxHeight\}/);
  // maxHeight never reaches OBR.popover.open: it travels in the menu's URL.
  assert.match(initiativeSource, /const \{ maxHeight, \.\.\.popoverPlacement \} = placement;/);
  assert.match(contextMenuSource, /Math\.min\(viewportHeight - 24, ROOM_HEIGHT \|\| Infinity\)/);
  assert.match(popoverSource, /Math\.min\(naturalHeight, viewportHeight - 24, ROOM_HEIGHT \|\| Infinity\)/);
});

test("il menu 🪄 apre la console attacchi per un trucchetto d'attacco e avvisa di un lancio registrato", () => {
  const runner = initiativeSource.slice(
    initiativeSource.indexOf("async function __runTrackerQuickAction"),
    initiativeSource.indexOf("function __mountTrackerQuickActions"),
  );
  assert.match(runner, /isSpellbookQuickAction\(action\)\s*\?\s*spellbookCantripAttackAction\(sourceEntry\?\.quickActions, action\.spellId\)/u);
  // Lotto L4: a leveled attack spell opens the console too, and the console opens on the spell chosen.
  assert.match(runner, /\|\| spellbookSpellAttackAction\(sourceEntry\?\.quickActions, action\.spellId\)/u);
  assert.match(runner, /await openPcAttackPopover\(sourceId, cantripAttack\.id, action\.spellId\);/u);
  assert.ok(
    runner.indexOf("spellbookCantripAttackAction") < runner.indexOf("executeDirectQuickAction"),
    "the console opens before any cast",
  );
  assert.match(runner, /result\.mode === "executed" && result\.recorded/u);
  assert.match(runner, /`Lancio registrato: \$\{action\.label\}/u);
});
