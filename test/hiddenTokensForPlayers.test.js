import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { readFileSync } from "node:fs";

import { classifySceneItemSnapshots, createSceneItemsSnapshot } from "../src/sceneItemChangeDispatcherCore.js";
import { buildTurnNoticePayload, turnNoticeForPlayers } from "../src/turnNotice.js";
import { __groupKey } from "../src/initiativeOrderCore.js";
import { collectEffectsInvalidation } from "../src/effectsReconcilerCore.js";

mock.module("@owlbear-rodeo/sdk", { defaultExport: {} });
const { withoutHiddenTokenNotices } = await import("../src/options/reminderProjectionBroadcast.js");

// Lot L16 of the bugfix pass: hidden tokens and the players (decision D2), the attitude fallback (D10).
const META_KEY = "com.thebigpicture.initiative/meta";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const tracker = read("../src/initiativeList.js");

test("L16 (HP-02, AV-07): nascondere o mostrare un token ricalcola barre, aure e tracker", () => {
  const token = (visible) => ({ id: "orc", type: "IMAGE", layer: "CHARACTER", visible, position: { x: 0, y: 0 },
    metadata: { [META_KEY]: { hp: 7, hpMax: 15, inInitiative: true } } });
  const { flags } = classifySceneItemSnapshots(createSceneItemsSnapshot([token(true)]), createSceneItemsSnapshot([token(false)]));
  assert.equal(flags.hpBars, true);
  assert.equal(flags.aura, true);
  assert.equal(flags.trackerStructure, true);
  assert.equal(flags.visibility, true);
  assert.match(tracker, /\}, \{ filter: \(event\) => event\.flags\.tracker \|\| event\.flags\.visibility \}\);/,
    "the tracker redraws at once when a token is shown or hidden");
});

test("L16 (HP-02): barra e numero dei PF di un token nascosto restano al solo GM", () => {
  const bars = read("../src/hpbar-items.js");
  assert.match(bars, /const playerBarVisible = disclosure\.mode !== "hidden" && tokenVisible;/);
  assert.match(bars, /const playerTextVisible = disclosure\.mode === "exact" && tokenVisible;/);
  assert.match(bars, /visible: disclosure\.mode === "exact" && token\.visible !== false,/);
});

test("L16 (AV-07): le tre aure prendono la visibilità del token e la aggiornano senza ricrearsi", () => {
  for (const [file, holder] of [["spellAuraController", "caster"], ["classFeatureAuraController", "caster"], ["customAuraController", "source"]]) {
    const source = read(`../src/${file}.js`);
    assert.match(source, new RegExp(`\\.visible\\(${holder}\\?\\.visible !== false\\)`), file);
    assert.match(source, new RegExp(`\\(item\\?\\.visible !== false\\) !== \\(desired\\.${holder}\\?\\.visible !== false\\)\\) return true;`), file);
    assert.match(source, new RegExp(`item\\.visible = desired\\.${holder}\\?\\.visible !== false;\\n\\s+if \\(!desired\\.reminderUpdate\\?\\.changed\\) continue;`), file);
  }
});

function playerTracker(isGM, labelEntries = new Map()) {
  const body = tracker.slice(tracker.indexOf("function __hiddenFromPlayers("), tracker.indexOf("function __trackerCardHasOpenEditor("));
  return new Function("IS_GM", "__activeLabelEntriesById",
    `${body} return { hidden: __hiddenFromPlayers, trackState: __playerTrackState };`)(isGM, labelEntries);
}

test("L16 (OP-02): finché il GM tiene nascosto un token, i giocatori non ne vedono la card", () => {
  const player = playerTracker(false);
  assert.equal(player.hidden({ id: "lurker", hiddenToken: true }), true);
  assert.equal(player.hidden({ id: "lurker::p1", hiddenToken: true }), true, "its Paragon entry too");
  assert.equal(player.hidden({ id: "orc" }), false, "a visible token");
  assert.equal(playerTracker(true).hidden({ id: "lurker", hiddenToken: true }), false, "the GM sees every card");
  assert.match(tracker, /if \(!IS_GM\) \{\n\s+state = __playerTrackState\(state, entries\);\n\s+entries = entries\.filter\(\(entry\) => !__hiddenFromPlayers\(entry\)\);/);
  assert.doesNotMatch(tracker, /__revealActiveHiddenCreature|revealedInCombat: true/, "no mark on the token any more");
  assert.match(tracker, /delete me\.inInitiative;\n\s+\/\/ The mark of an earlier version of the hidden tokens \(lot L16\), no longer written\.\n\s+delete me\.revealedInCombat;/);
});

test("L16 (OP-02): durante il turno di una creatura nascosta i giocatori vedono ancora l'ultima card attiva", () => {
  const player = playerTracker(false);
  const entries = [{ id: "pc" }, { id: "lurker", hiddenToken: true }, { id: "ghost", hiddenToken: true }, { id: "orc" }];
  const state = (current) => ({ order: ["pc", "lurker", "ghost", "orc"], current, round: 2 });
  assert.equal(player.trackState(state(0), entries).current, 0);
  assert.equal(player.trackState(state(1), entries).current, 0, "the hidden turn keeps the last visible card lit");
  assert.equal(player.trackState(state(2), entries).current, 0, "two hidden turns in a row as well");
  const real = state(2);
  player.trackState(real, entries);
  assert.equal(real.current, 2, "the real state is not touched");
  assert.equal(player.trackState(state(3), entries).current, 3, "a visible turn moves on");
  const fresh = playerTracker(false);
  assert.equal(fresh.trackState(state(1), entries).current, 1, "no visible turn seen yet: nothing to keep");
  const gm = playerTracker(true);
  assert.equal(gm.trackState(state(1), entries).current, 1, "the GM follows the real turn");
  assert.match(tracker, /__conditionTurnMark = null;[\s\S]{0,400}__playerLastVisibleActiveId = "";/);
});

test("L16 (OP-02): il turno di una creatura nascosta non manda avvisi ai giocatori, e la prossima nascosta non è nominata", () => {
  const entries = new Map([
    ["pc", { name: "Aria" }],
    ["lurker", { name: "Ombra", hiddenToken: true }],
    ["orc", { name: "Orco" }],
  ]);
  const notice = buildTurnNoticePayload({ order: ["pc", "lurker", "orc"], current: 0, round: 1 }, entries);
  assert.equal(notice.nextName, "Ombra", "the GM sees it");
  assert.equal(notice.nextPlayerName, "Orco", "the players see the next visible creature");
  assert.equal(Object.hasOwn(notice, "currentHidden"), false);
  const hiddenTurn = buildTurnNoticePayload({ order: ["pc", "lurker", "orc"], current: 1, round: 1 }, entries);
  assert.equal(hiddenTurn.currentHidden, true);
  // F4-11 of the VTT: the players' copy names and identifies the next visible creature, never the hidden one; the
  // whole notice stays with the GM (LOCAL), the copy goes to the others (REMOTE).
  const copy = turnNoticeForPlayers(notice);
  assert.equal(copy.nextName, "Orco");
  assert.equal(copy.nextId, "orc");
  assert.equal(Object.hasOwn(copy, "nextKnownId"), false);
  const known = buildTurnNoticePayload({ order: ["pc", "orc", "lurker"], current: 0, round: 1 }, entries);
  assert.equal(turnNoticeForPlayers(known), known);
  assert.match(tracker, /if \(notice\?\.currentHidden\) await send\(notice, "LOCAL"\);\s*else if \(forPlayers === notice\) await send\(notice, "ALL"\);\s*else \{\s*await send\(notice, "LOCAL"\);\s*await send\(forPlayers, "REMOTE"\);/);
  const page = read("../src/turn-notice.ts");
  assert.match(page, /const shownNextName = noticeRole !== "GM" && notice\.nextPlayerName \? notice\.nextPlayerName : notice\.nextName;/);
});

test("L16 (OP-02): i promemoria proiettati ai giocatori scartano i token nascosti", () => {
  const notices = [
    { id: "a", sourceId: "lurker" },
    { id: "b", casterId: "lurker" },
    { id: "c", target: { id: "lurker" } },
    { id: "d", targets: [{ id: "lurker" }, { id: "pc" }] },
    { id: "e", targets: [{ id: "lurker" }] },
    { id: "f", sourceId: "pc", targets: [{ id: "orc" }] },
  ];
  const shown = withoutHiddenTokenNotices(notices, new Set(["lurker"]));
  assert.deepEqual(shown.map((notice) => notice.id), ["d", "f"]);
  assert.deepEqual(shown[0].targets, [{ id: "pc" }]);
  assert.equal(shown[1], notices[5], "an untouched notice stays the same object");
  assert.equal(withoutHiddenTokenNotices(notices, new Set()), notices);
});

test("L16 (OP-02): la concentrazione di una creatura nascosta resta al GM", () => {
  const runtime = read("../src/concentrationSaveReminder.js");
  assert.match(runtime, /function hiddenConcentratorIds\(/);
  assert.match(runtime, /\[scopedWarnings\.filter\(\(warning\) => !hiddenIds\.has\(String\(warning\?\.targetId \|\| ""\)\)\), "ALL"\],\n\s+\[scopedWarnings\.filter\(\(warning\) => hiddenIds\.has\(String\(warning\?\.targetId \|\| ""\)\)\), "LOCAL"\],/);
});

test("L16 (OP-02): le animazioni con un caster o un bersaglio nascosto restano sullo schermo del GM", async () => {
  const visible = { orc: true, pc: true, lurker: false };
  const sceneOBR = { scene: { items: { getItems: async (ids) => ids.filter((id) => id in visible).map((id) => ({ id, visible: visible[id] })) } } };
  const source = read("../src/hiddenTokenBroadcast.js").replace(/^import .*\n/m, "").replace("export async function", "async function");
  const load = (OBR) => new Function("OBR", `${source} return broadcastDestinationForTokens;`)(OBR);
  const pick = load(sceneOBR);
  const destinations = [];
  for (const ids of [["pc", "orc"], ["lurker"], ["pc", "lurker"], [], "orc", ["", null]]) destinations.push(await pick(ids));
  assert.deepEqual(destinations, ["ALL", "LOCAL", "LOCAL", "ALL", "ALL", "ALL"]);
  const failing = load({ scene: { items: { getItems: async () => { throw new Error("offline"); } } } });
  assert.equal(await failing(["orc"]), "LOCAL");
  assert.equal(await pick(["pc","missing"]), "LOCAL");
  assert.equal(await pick(["pc","orc"], t => t.id !== "pc"), "LOCAL");
  assert.match(read("../src/embersMatchedVisualRenderer.js"),
    /broadcastDestinationForTokens\(\[casterId, .*visualAnchors\(event\)\], publicToken\);\s+await OBR\.broadcast\.sendMessage\(\s+EMBERS_MATCHED_VISUAL_CHANNEL,\s+event,\s+\{ destination \},/);
  assert.match(read("../src/fireballVisualRenderer.js"),
    /broadcastDestinationForTokens\(\[casterId, .*visualEvent\.targetIds.*\], publicToken\);[\s\S]+?await OBR\.broadcast\.sendMessage\(\n\s+FIREBALL_VISUAL_CHANNEL,\n\s+visualEvent,\n\s+\{ destination \},/);
});

test("L16 (OP-02): la vista di un giocatore non segue un token nascosto", () => {
  // The Online room profile (lot O2a) decides whether the view follows at all; a hidden token never moves it.
  assert.match(tracker, /const hiddenFromPlayerView = !IS_GM && __activeLabelEntriesById\.get\(anchorId\)\?\.hiddenToken === true;/);
  assert.match(tracker, /if \(followsTurn && !hiddenFromPlayerView\) \{/);
});

test("L16 (OP-08): un token senza attitudine si mostra neutrale; le chiavi dei gruppi restano quelle salvate", () => {
  assert.match(tracker, /attitude: meta\.attitude \|\| "neutral",\n\s+groupAttitude: meta\.attitude \|\| "ally",/);
  assert.ok(__groupKey({ name: "Goblin", attitude: "neutral", groupAttitude: "ally" }).startsWith("ally"));
  assert.match(tracker, /return `\$\{e\.groupAttitude \|\| e\.attitude \|\| "ally"\}\$\{__GROUP_SEP\}\$\{base\}`;/);
});

// The GM's mark on a hidden token's card: its portrait dimmed, as Owlbear shows it on the map, with a large eye struck
// through in the middle, in both layouts. The players never draw that card, so it never reaches them.
test("L16: sulla card del GM il ritratto di un token nascosto è oscurato con l'occhio barrato al centro", async () => {
  const { buildCompactCardPortrait, buildCompactCardName } = await import("../src/initiativeCardCompact.js");
  const documentRef = {
    createElement(tagName) {
      return {
        tagName: String(tagName).toUpperCase(), style: {}, dataset: {}, attributes: {}, children: [], textContent: "", title: "",
        setAttribute(name, value) { this.attributes[name] = String(value); },
        removeAttribute(name) { delete this.attributes[name]; },
        appendChild(child) { this.children.push(child); return child; },
      };
    },
  };
  const options = { active: false, boss: false, portraitSize: 48, faction: { border: "#f00", base: "#f00" }, rgba: () => "rgba(0,0,0,0)", documentRef };
  const { portrait } = buildCompactCardPortrait({ name: "Ombra", portrait: "ombra.png", hiddenToken: true }, { ...options, isGM: true });
  const [image, overlay] = portrait.children;
  assert.equal(portrait.dataset.hiddenToken, "1");
  assert.equal(image.style.opacity, ".42", "dimmed");
  assert.equal(image.style.filter, "grayscale(.65)");
  assert.equal(overlay.dataset.hiddenTokenOverlay, "1");
  assert.equal(overlay.style.pointerEvents, "none", "the card still opens, drags and selects");
  const [mark] = overlay.children;
  assert.match(mark.style.mask, /hidden-token\.svg/);
  assert.equal(mark.style.width, "26px", "about half the portrait");
  assert.equal(portrait.title, "Token nascosto: i giocatori non lo vedono");
  assert.equal(buildCompactCardPortrait({ name: "Ombra", portrait: "ombra.png", hiddenToken: true }, options).portrait.children.length, 1,
    "a player's card never carries it");
  assert.equal(buildCompactCardPortrait({ name: "Orco", portrait: "orco.png" }, { ...options, isGM: true }).portrait.children.length, 1);
  assert.equal(buildCompactCardName({ name: "Ombra", hiddenToken: true }, { active: false, documentRef }).children.length, 0,
    "nothing beside the name any more");

  const classic = read("../src/initiativeCardClassicBuilder.js");
  assert.match(classic, /avatarWrap\.appendChild\(avatarInner\);\n.*\nif \(IS_GM && e\.hiddenToken === true\) markHiddenTokenPortrait\(avatarWrap, avatarInner, AVA\);/);
  assert.doesNotMatch(classic, /buildHiddenTokenMark/);
  assert.match(tracker, /bossFrameMask: BOSS_PORTRAIT_FRAME_MASK,\n\s+isGM: IS_GM,\n\s+\}\);/);
  assert.match(read("../public/hidden-token.svg"), /<mask id="hidden-token-cut"/);
});


// The condition and effect pills of a hidden token: each screen draws its own, and the players' one did not look at
// the token's visibility.
test("le pill di un token nascosto non compaiono sullo schermo dei giocatori e si ridisegnano quando si mostra", () => {
  const token = (visible) => ({ id: "orc", type: "IMAGE", layer: "CHARACTER", visible, position: { x: 0, y: 0 },
    metadata: { [META_KEY]: { inInitiative: true, conditions: { instances: [] } } } });
  const event = classifySceneItemSnapshots(createSceneItemsSnapshot([token(true)]), createSceneItemsSnapshot([token(false)]));
  const invalidation = collectEffectsInvalidation(event, { metaKey: META_KEY });
  assert.deepEqual([invalidation.conditions, invalidation.concentration], [["orc"], ["orc"]]);
  assert.match(read("../src/effectsLayout.js"),
    /if \(effectsProjection\.role !== "GM" && item\.visible === false\) return null;\n\s+const spells = getSpellWidgetLayoutData\(projectedItem\);/);
});

// F4-11 of the VTT: there a player's window never receives a hidden creature or zone (the server keeps them), so the
// pages read the missing item as hidden.
test("F4-11: nel VTT il turno di una creatura che non arriva lascia accesa l'ultima card visibile", () => {
  const source = read("../src/initiativeList.js");
  assert.match(source, /const stateClean = __playerAbsentTurnState\(\n\s+sanitizeState\(stateRaw \?\? \{ order: \[\], current: 0 \}, byId\),\n\s+stateRaw,\n\s+byId,\n\s+\);/);
  assert.match(source, /function __playerAbsentTurnState\(clean, raw, byId\) \{\n\s+if \(IS_GM \|\| [^\n]+\n\s+const activeId = raw\.order\[raw\.current\];\n\s+if \(!activeId \|\| byId\.has\(activeId\)\) return clean;\n\s+let index = __playerLastVisibleActiveId \? clean\.order\.indexOf\(__playerLastVisibleActiveId\) : -1;/);
});

test("F4-11: nel VTT il promemoria di una zona che non arriva resta fino al timeout del pannello", () => {
  const source = read("../src/turn-notice.ts");
  assert.match(source, /\.concat\(openResponseIds\)\n\s+\.concat\(hiddenZoneEntryIds\(currentEntries, itemsById\)\),/);
  assert.match(source, /function hiddenZoneEntryIds\(entries: any\[\], itemsById: Map<string, any>\) \{\n\s+if \(noticeRole === "GM"\) return \[\];/);
  assert.match(source, /return zoneIds\.length > 0 && zoneIds\.every\(\(id: string\) => !itemsById\.has\(id\)\);/);
});
