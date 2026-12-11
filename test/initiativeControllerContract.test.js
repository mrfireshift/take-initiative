import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/initiativeList.js", import.meta.url), "utf8");
const normalizedSource = source.replace(/\r\n/g, "\n");
const turnNoticeSource = readFileSync(
  new URL("../src/turn-notice.ts", import.meta.url),
  "utf8"
).replace(/\r\n/g, "\n");
const turnNoticeHostSource = readFileSync(
  new URL("../src/turnNoticeHost.js", import.meta.url),
  "utf8"
);
const backgroundSource = readFileSync(
  new URL("../src/background.js", import.meta.url),
  "utf8"
);
const classicBuilderSource = readFileSync(
  new URL("../src/initiativeCardClassicBuilder.js", import.meta.url),
  "utf8"
);
const historySource = readFileSync(new URL("../src/history.js", import.meta.url), "utf8");

function sourceSectionIn(sourceText, startMarker, endMarker) {
  const start = sourceText.indexOf(startMarker);
  const end = sourceText.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0, `marker iniziale assente: ${startMarker}`);
  assert.ok(end > start, `marker finale assente: ${endMarker}`);
  return sourceText.slice(start, end);
}

function sourceSection(startMarker, endMarker) {
  return sourceSectionIn(source, startMarker, endMarker);
}

function assertOrdered(section, markers) {
  let previous = -1;
  for (const marker of markers) {
    const position = section.indexOf(marker);
    assert.ok(position >= 0, `contratto assente: ${marker}`);
    assert.ok(position > previous, `ordine del contratto cambiato: ${marker}`);
    previous = position;
  }
}

test("il controller reale serializza gli eventi metadata prima di processarli", () => {
  const section = sourceSection(
    "OBR.scene.onMetadataChange((meta) => {",
    "subscribeSceneItemChanges(({ items }) => {"
  );
  assertOrdered(section, [
    "const metadataRevision = ++__initiativeMetadataRevision;",
    "const run = () => __processInitiativeMetadata",
    "__initiativeMetadataProcessor.enqueue(run)",
  ]);
});

test("il primo metadata di un nuovo scene epoch usa la baseline senza perdere il primo cambio", () => {
  const lifecycle = sourceSection(
    "function __mountSceneEpochLifecycle(renderCapability = null) {",
    "// Scansione e deduplicazione una tantum all'avvio."
  );
  assert.match(lifecycle, /createInitiativeReadinessHandshake\(/);
  assert.match(lifecycle, /subscribeReadiness: \(listener\) => OBR\.scene\.onReadyChange\(listener\)/);
  assert.match(lifecycle, /readInitialReadiness: \(\) => OBR\.scene\.isReady\(\)/);
  assert.match(lifecycle, /invalidateSceneEpoch\("scene-unload"\)/);
  assert.match(lifecycle, /markSceneEpochReady\(reason \|\| "scene-ready"\)/);
  assertOrdered(lifecycle, [
    "subscribeReadiness: (listener) => OBR.scene.onReadyChange(listener)",
    "readInitialReadiness: () => OBR.scene.isReady()",
    "void __sceneReadinessHandshake.mount()",
  ]);
  assert.doesNotMatch(lifecycle, /runtime-mount/);

  const metadata = sourceSection(
    "async function __processInitiativeMetadata(",
    "OBR.scene.onMetadataChange((meta) => {"
  );
  const baseline = metadata.indexOf("if (__sceneBaselineEpoch !== sceneEpoch)");
  const firstRoundTick = metadata.indexOf('mutationType: "effects:tick-round"');
  assert.ok(baseline >= 0, "manca il gate baseline del metadata");
  assert.ok(firstRoundTick > baseline, "il baseline deve precedere ogni tick di round");
  assertOrdered(metadata.slice(baseline, firstRoundTick), [
    "const previousState = __latestInitiativeState;",
    "await __adoptInitiativeSceneBaseline(",
    "!previousState",
    "if (!previousState || baselineDigest === stateDigest) return;",
  ]);
  assert.match(metadata.slice(baseline, firstRoundTick), /__lastQueuedInitiativeMetadataDigest = stateDigest;/);
});

test("il bootstrap separa setup UI e gate scene prima delle letture dipendenti dalla scena", () => {
  const boot = sourceSection(
    "OBR.onReady(async () => {",
    "await __mountTrackerSelectionSync();"
  );
  assertOrdered(boot, [
    "const sceneReadiness = __mountSceneEpochLifecycle(renderCapability);",
    "await OBR.player?.getRole?.()",
    "IS_GM = String(role).toUpperCase() === \"GM\";",
    "const readinessState = await sceneReadiness?.waitUntilReady();",
    "const bootstrapSceneEpoch = currentSceneEpoch();",
  ]);
  assert.match(boot, /if \(!readinessState\?\.ready\) return;/);
  assert.doesNotMatch(boot, /const bootstrapSceneEpoch = currentSceneEpoch\(\);\s*mountTracker/);
  assert.doesNotMatch(boot, /mountTurnNoticeBroadcast/);
});

test("il lifecycle baseline usa gli helper di stato nello scope modulo", async () => {
  const mountStart = normalizedSource.indexOf(
    "export function mountInitiativeList(container) {",
  );
  const activeStart = normalizedSource.indexOf("function __activeIdForState(state) {");
  const conditionStart = normalizedSource.indexOf(
    "function __conditionTurnStateSnapshot(state) {",
  );
  assert.ok(mountStart >= 0, "mountInitiativeList assente");
  assert.ok(activeStart >= 0 && activeStart < mountStart);
  assert.ok(conditionStart >= 0 && conditionStart < mountStart);
  assert.equal(
    (normalizedSource.match(/function __activeIdForState\s*\(/g) || []).length,
    1,
    "__activeIdForState deve avere una sola definizione canonica",
  );
  assert.equal(
    (normalizedSource.match(/function __conditionTurnStateSnapshot\s*\(/g) || []).length,
    1,
    "__conditionTurnStateSnapshot deve avere una sola definizione canonica",
  );
  assert.equal(
    normalizedSource.slice(mountStart).includes("function __activeIdForState(state)"),
    false,
    "__activeIdForState non deve tornare annidato in mountInitiativeList",
  );
  assert.equal(
    normalizedSource.slice(mountStart).includes("function __conditionTurnStateSnapshot(state)"),
    false,
    "__conditionTurnStateSnapshot non deve tornare annidato in mountInitiativeList",
  );

  const activeHelper = sourceSectionIn(
    normalizedSource,
    "function __activeIdForState(state) {",
    "function __conditionTurnStateSnapshot(state) {",
  );
  const conditionHelper = sourceSectionIn(
    normalizedSource,
    "function __conditionTurnStateSnapshot(state) {",
    "function __getInitiativeRenderScheduler() {",
  );
  const adoptBaseline = sourceSectionIn(
    normalizedSource,
    "async function __adoptInitiativeSceneBaseline(",
    "async function __acquireInitiativeSceneBaseline(",
  );
  const acquireBaseline = sourceSectionIn(
    normalizedSource,
    "async function __acquireInitiativeSceneBaseline(",
    "function __mountSceneEpochLifecycle(renderCapability = null) {",
  );

  const runBaseline = new Function(`
    let __sceneBaselineEpoch = null;
    let __lastInitiativeMetadataDigest;
    let __lastQueuedInitiativeMetadataDigest;
    let __latestInitiativeState = null;
    let __lastActiveId = null;
    let __lastTurnNoticeActiveId = null;
    let __lastRoundSeen = null;
    let __lastRoundSeenConfirmed = null;
    let __lastConditionTurnState = null;
    // L5-3 of the VTT: the game events' memory of the state.
    let __gameEventsSummary = null;
    const gameEventSummary = (state) => state ? { size: state.order.length } : null;
    let __conditionTurnMark = null;
    const initiativeTurnMark = (state) => state ? { round: state.round, actorId: state.order[state.current], index: state.current } : null;
    let __lastConditionTurnStateConfirmed = null;
    let __conditionNavigationHint = null;
    const STATE_KEY = "state";
    const state = { order: ["A", "B"], current: 1, round: 3 };
    const OBR = { scene: { getMetadata: async () => ({ [STATE_KEY]: state }) } };
    function __isCurrentSceneOperation() { return true; }
    function syncSpeedCheckTurn() {}
    function __initiativeDiag() {}
    function initiativeStateDigest(value) { return JSON.stringify(value); }
    ${activeHelper}
    ${conditionHelper}
    ${adoptBaseline}
    ${acquireBaseline}
    return (async () => {
      const acquired = await __acquireInitiativeSceneBaseline(7, "scene-ready", false);
      return {
        acquired,
        activeId: __lastActiveId,
        round: __lastRoundSeen,
        condition: __lastConditionTurnState,
      };
    })();
  `);

  const result = await runBaseline();
  assert.equal(result.acquired, true);
  assert.equal(result.activeId, "B");
  assert.equal(result.round, 3);
  assert.deepEqual(result.condition, {
    order: ["A", "B"],
    current: 1,
    round: 3,
  });
});

test("il baseline metadata precoce attende la capability render senza perdere l'update", async () => {
  const metadata = sourceSection(
    "async function __processInitiativeMetadata(",
    "OBR.scene.onMetadataChange((meta) => {",
  );
  assert.match(metadata, /renderCapability/);
  assert.match(metadata, /await renderCapability\("metadata"\)/);
  assert.match(
    normalizedSource,
    /const renderCapability = async \(reason\) => \{\s*await renderRuntimeReady;\s*return renderAll\(reason\);/s,
  );
  const listener = sourceSection(
    "OBR.scene.onMetadataChange((meta) => {",
    "subscribeSceneItemChanges(({ items }) => {",
  );
  assert.match(listener, /renderCapability,/);

  const activeHelper = sourceSectionIn(
    normalizedSource,
    "function __activeIdForState(state) {",
    "function __conditionTurnStateSnapshot(state) {",
  );
  const conditionHelper = sourceSectionIn(
    normalizedSource,
    "function __conditionTurnStateSnapshot(state) {",
    "function __getInitiativeRenderScheduler() {",
  );
  const adoptBaseline = sourceSectionIn(
    normalizedSource,
    "async function __adoptInitiativeSceneBaseline(",
    "async function __acquireInitiativeSceneBaseline(",
  );
  const acquireBaseline = sourceSectionIn(
    normalizedSource,
    "async function __acquireInitiativeSceneBaseline(",
    "function __mountSceneEpochLifecycle(renderCapability = null) {",
  );

  const runEarlyMetadata = new Function(`
    let __sceneBaselineEpoch = null;
    let __lastInitiativeMetadataDigest;
    let __lastQueuedInitiativeMetadataDigest;
    let __latestInitiativeState = null;
    let __lastActiveId = null;
    let __lastTurnNoticeActiveId = null;
    let __lastRoundSeen = null;
    let __lastRoundSeenConfirmed = null;
    let __lastConditionTurnState = null;
    // L5-3 of the VTT: the game events' memory of the state.
    let __gameEventsSummary = null;
    const gameEventSummary = (state) => state ? { size: state.order.length } : null;
    let __conditionTurnMark = null;
    const initiativeTurnMark = (state) => state ? { round: state.round, actorId: state.order[state.current], index: state.current } : null;
    let __lastConditionTurnStateConfirmed = null;
    let __conditionNavigationHint = null;
    let releaseRender;
    const renderReady = new Promise((resolve) => { releaseRender = resolve; });
    const renderCalls = [];
    const renderCapability = async (reason) => {
      await renderReady;
      renderCalls.push(reason);
      return { status: "committed" };
    };
    const STATE_KEY = "state";
    const state = { order: ["A", "B"], current: 1, round: 3 };
    const OBR = { scene: { getMetadata: async () => ({ [STATE_KEY]: state }) } };
    function __isCurrentSceneOperation() { return true; }
    function syncSpeedCheckTurn() {}
    function __initiativeDiag() {}
    function initiativeStateDigest(value) { return JSON.stringify(value); }
    ${activeHelper}
    ${conditionHelper}
    ${adoptBaseline}
    ${acquireBaseline}
    return (async () => {
      const pending = __acquireInitiativeSceneBaseline(
        7,
        "metadata",
        true,
        renderCapability,
      );
      await Promise.resolve();
      releaseRender();
      const acquired = await pending;
      return {
        acquired,
        renderCalls,
        activeId: __lastActiveId,
        round: __lastRoundSeen,
        condition: __lastConditionTurnState,
      };
    })();
  `);

  const result = await runEarlyMetadata();
  assert.equal(result.acquired, true);
  assert.deepEqual(result.renderCalls, ["scene-baseline"]);
  assert.equal(result.activeId, "B");
  assert.equal(result.round, 3);
  assert.deepEqual(result.condition, {
    order: ["A", "B"],
    current: 1,
    round: 3,
  });
});

test("il dirty flush degli editor condivide lo scope del renderer del tracker", () => {
  const mountStart = normalizedSource.indexOf("export function mountInitiativeList(container) {");
  const flushStart = normalizedSource.indexOf("function __scheduleEditorDirtyFlush()", mountStart);
  const renderStart = normalizedSource.indexOf('async function renderAll(reason = "unspecified")', mountStart);
  assert.ok(mountStart >= 0, "mountInitiativeList assente");
  assert.ok(flushStart > mountStart, "il dirty flush deve essere dichiarato dentro mountInitiativeList");
  assert.ok(renderStart > flushStart, "renderAll deve condividere lo scope del dirty flush");
  assert.equal(
    normalizedSource.indexOf("function __scheduleEditorDirtyFlush()"),
    flushStart,
    "non deve esistere un dirty flush top-level separato dal renderer",
  );
  const flush = normalizedSource.slice(flushStart, normalizedSource.indexOf("if (container.__initiativeMounted)", flushStart));
  assertOrdered(flush, [
    "const requiresFull = __fullRenderDirty;",
    'await renderAll("editor-close")',
    "await __requestIncrementalTrackerItems(",
    'if (!scheduled) await renderAll("editor-close-fallback")',
  ]);
});

test("le condizioni canoniche forzano la sincronizzazione completa della card", () => {
  const syncStart = normalizedSource.indexOf(
    "// Le condizioni cambiano poco frequentemente ma modificano struttura e altezza"
  );
  const quickActionStart = normalizedSource.indexOf(
    'if (!__isCurrentSceneOperation(sceneEpoch, "quick-action-restore")) return null;',
    syncStart,
  );
  assert.ok(syncStart >= 0, "manca il subscriber immediato per la sync condizioni/card");
  assert.ok(quickActionStart > syncStart, "il subscriber condizioni/card non e delimitabile");
  const sync = normalizedSource.slice(syncStart, quickActionStart);
  assertOrdered(sync, [
    'if (!__isCurrentSceneOperation(sceneEpoch, "condition-card-full-sync")) return;',
    "const trackedIds = (event?.items || [])",
    "__latestSceneItemEventRevision = Math.max(",
    "if (__suspendRenders || __editingInitForId || __editingHPForId) {",
    "__fullRenderDirty = true;",
    'void renderAll("conditions-canonical")',
    "filter: (event) => event.flags.conditions,",
    "immediate: true,",
  ]);
});

test("il bootstrap acquisisce il turno corrente senza inviare un reminder", () => {
  const boot = sourceSection(
    "const bootPersistedState = await getSceneState();",
    "void recordCombatTurn(__latestInitiativeState",
  );
  assertOrdered(boot, [
    "await __adoptInitiativeSceneBaseline(",
  ]);
  assert.doesNotMatch(boot, /broadcastTurnNotice\(/);
});

test("il background apre il turn notice on demand e lo chiude quando è invisibile", () => {
  const sender = sourceSection(
    "let __turnNoticeSequence = 0;",
    "async function showConcentrationDamageWarning("
  );
  assert.doesNotMatch(sender, /mountTurnNoticeBroadcast|__turnNoticeReady|__pendingTurnNotice/);
  assert.match(sender, /return __turnNoticeDelivery\.request\(notice, sceneEpoch/);
  assert.match(sender, /__lastTurnNoticeDeliveryKey = event\.key/);
  assert.doesNotMatch(sender, /__lastTurnNoticeDeliveryKey = deliveryKey/);
  assert.match(backgroundSource, /mountTurnNoticeHost\(\)/);
  assert.match(turnNoticeHostSource, /enqueueTurnNoticeHostPayload\(pendingPayloads, payload\)/);
  assert.match(turnNoticeHostSource, /const first = pendingPayloads\[0\];\s*if \(await openTurnNoticePopover\(first\)\)/);
  const receiveNotice = sourceSectionIn(
    turnNoticeHostSource,
    "function receiveNoticePayload(payload)",
    "function receiveReadyMessage(payload)",
  );
  assert.doesNotMatch(receiveNotice, /enqueueHostTask/);
  assert.ok(
    receiveNotice.indexOf("enqueueTurnNoticeHostPayload")
      < receiveNotice.indexOf("scheduleNoticePump()"),
  );
  assert.match(turnNoticeHostSource, /OBR\.popover\.open\(\{/);
  assert.match(turnNoticeHostSource, /OBR\.popover\.close\(TURN_NOTICE_POPOVER_ID\)/);
  assert.match(turnNoticeHostSource, /TURN_NOTICE_UI_CHANNEL/);
  assert.match(turnNoticeHostSource, /TURN_NOTICE_READY_CHANNEL/);
  assert.match(turnNoticeHostSource, /await OBR\.popover\.close\(TURN_NOTICE_POPOVER_ID\)/);
  assert.match(turnNoticeHostSource, /popoverOpen = false/);
  const hostMount = turnNoticeHostSource.slice(
    turnNoticeHostSource.indexOf("export function mountTurnNoticeHost()"),
  );
  assert.doesNotMatch(hostMount, /OBR\.popover\.open\(/);
  assert.match(hostMount, /OBR\.popover\.close\(TURN_NOTICE_POPOVER_ID\)/);

  assertOrdered(turnNoticeSource, [
    "unsubscribeUiBroadcast = OBR.broadcast.onMessage(UI_CHANNEL",
    "unsubscribeTurnNoticeReadyRequest = OBR.broadcast.onMessage(",
    "void announceReady();",
  ]);
  assert.match(turnNoticeSource, /type: "turn-notice-ready"/);
  assert.match(turnNoticeSource, /sceneEpoch: noticeSceneEpoch/);
  assert.match(turnNoticeSource, /noticeSceneEpoch = Math\.floor\(requestedEpoch\)/);
  assert.match(turnNoticeSource, /destination: "LOCAL"/);
});

test("il reminder di turno precede render e tick; i TS restano al solo background", () => {
  const metadata = sourceSection(
    "async function __processInitiativeMetadata(",
    "OBR.scene.onMetadataChange((meta) => {"
  );
  assertOrdered(metadata, [
    "const noticeActiveId = __activeIdForState(st);",
    "isInitiativeTurnTransition(",
    "const transitionSeq = ++__temporalTransitionSequence;",
    "const temporalDescriptors = [];",
    "void __enqueueInitiativeTemporalDescriptor(",
    'await renderCapability("metadata")',
    'if (!__isCurrentSceneOperation(sceneEpoch, "condition-turn-tick"',
  ]);
  assert.match(metadata, /temporalCapture: true/);
  assert.match(metadata, /metadata:temporal-captured-stale-navigation/);
  assert.doesNotMatch(metadata, /sceneMetadataPreconditions/);
  assert.equal(
    (metadata.match(/broadcastTurnNotice\(st, sceneEpoch, \{ source: "metadata" \}\)/g) || []).length,
    1,
  );
  assert.doesNotMatch(metadata, /await runEffectsMutation\(\[operation\]/);
  assert.doesNotMatch(source, /__broadcastEffectSaveReminderTransition/);
  assert.doesNotMatch(source, /planEffectSaveReminderNotices/);

  const navigation = sourceSection(
    "async function __flushNavigationState()",
    "function queueNavigationState("
  );
  assertOrdered(navigation, [
    "const applied = await setSceneState({",
    'kind: "advance-turn"',
    "if (!initiativeStateResultApplied(applied)) return;",
    "shouldSuppressTurnNoticeBroadcast({",
    'broadcastTurnNotice(desired, sceneEpoch, { source: "navigation" })',
  ]);
  assert.equal((source.match(/prewarmSpeedCheckTurn\(next\)/g) || []).length, 2);
});

test("il cambio scena scarta il render tardivo e usa il primo snapshot history come baseline", () => {
  const render = sourceSection(
    "async function renderAll(reason = \"unspecified\") {",
    "OBR.onReady(async () => {"
  );
  // The state comes from the latest metadata event (a "metadata" render) or from the scene: both before the guard.
  const renderRead = render.indexOf("const stateRaw = reason === \"metadata\"");
  const sceneRead = render.indexOf(": await getSceneState();", renderRead);
  const staleRenderGuard = render.indexOf('"render-read-state"');
  const renderCommit = render.indexOf("renderTrack(ordered, stateClean");
  assert.ok(renderRead >= 0 && sceneRead > renderRead && staleRenderGuard > sceneRead);
  assert.match(render, /eventState\.metadataRevision === __initiativeMetadataRevision/);
  assert.ok(renderCommit > staleRenderGuard);

  const watcherStart = historySource.indexOf("export async function mountSceneHistoryWatcher()");
  const watcherEnd = historySource.indexOf("async function appendEntryNow", watcherStart);
  const watcher = historySource.slice(watcherStart, watcherEnd);
  const baseline = watcher.indexOf("if (__sceneHistoryBaselineEpoch === eventEpoch)");
  const diff = watcher.indexOf("sceneTokenHistoryChange");
  const append = watcher.indexOf("appendSceneHistoryChanges(pending, eventEpoch)");
  assert.ok(baseline >= 0 && diff > baseline && append > baseline);
});

test("il full render condivide il raw item snapshot tra tracker e spell board", () => {
  const render = sourceSection(
    "async function __executeFullRenderRequest(request)",
    "OBR.onReady(async () => {",
  );
  assert.match(render, /const itemSnapshot = readSceneItemsSnapshot\(sceneEpoch\);/);
  assert.match(render, /readFullRenderItemSnapshot\(/);
  assert.match(render, /const rawItems = itemRead\.items;/);
  assert.match(render, /getEntriesWithLair\(stateRaw, rawItems\)/);
  assert.match(render, /spellBoardTokenTrackerItems\(rawItems\)/);
  assert.doesNotMatch(render, /getSpellBoardTokenItems\(/);
  assert.match(render, /sourceGeneration: request\?\.sourceGeneration/);
});

test("la scadenza naturale degli incantesimi elimina atomicamente le zone concluse", () => {
  const section = sourceSectionIn(
    normalizedSource,
    "async function __applyInitiativeTemporalDescriptor(descriptor)",
    "function __enqueueInitiativeTemporalDescriptor(descriptor)"
  );
  assertOrdered(section, [
    "const mutationType = descriptor.mutationType;",
    "const commandId = mutationType ===",
    'kind: mutationType',
    '...(mutationType === "effects:tick-round" ? { history: false } : {})',
    "commandId,",
    'sideEffects: [{',
    "selectors: [{ all: true }]",
    'type: mutationType',
    "operationId: `${commandId}:operation`",
    "requireAppliedEffectsMutation(mutation)",
  ]);
  assert.doesNotMatch(section, /sceneMetadataPreconditions/);
  assert.match(section, /mutationType === "effects:tick-round" \? \{ history: false \} : \{\}/);
  assert.match(section, /suppressHistoryOnTerminalAccumulation: true/);
});

test("la riconciliazione reale propaga lo scene epoch a GC e backfill", () => {
  const section = sourceSection(
    "async function reconcileStateWithItems(",
    "// --- DnD helper:"
  );
  assert.match(section, /async function reconcileStateWithItems\(sceneEpoch = currentSceneEpoch\(\)\)/);
  assertOrdered(section, [
    "runSceneEpochSteps({",
    "(epoch) => __gcSeededGroups(epoch)",
    "(epoch) => __backfillInitiativeForSeededGroups(epoch)",
  ]);
});

test("Undo cattura l'epoch prima della coda e lo propaga a restore e sync", () => {
  const section = sourceSectionIn(
    historySource,
    "async function undoHistoryThroughNow(",
    "export async function undoLastHistoryEntry()"
  );
  assertOrdered(section, [
    "async function undoHistoryThroughNow(entryId, sceneEpoch)",
    "const coordinatedBatch = undoOrder.some(entryTouchesEffects)",
    "const { undoEffectsMutation } = await import(\"./effectsMutations.js\")",
    "const mutation = await undoEffectsMutation(undoOrder,",
    "commandId: undoCommandId",
    "syncRestoredEntry({",
    "recordCombatUndo(undoOrder, { sceneEpoch })",
    "const sceneEpoch = currentSceneEpoch();",
    "() => undoHistoryThroughNow(entryId, sceneEpoch)",
  ]);
  assertOrdered(section, [
    "restoreEntry(entry, epoch)",
    "syncRestoredEntry(entry, epoch)",
  ]);
});

test("il turn notice porta lo scene epoch e viene cancellato all'unload", () => {
  const sender = sourceSection(
    "async function broadcastTurnNotice(",
    "async function showConcentrationDamageWarning("
  );
  assert.match(sender, /sceneEpoch,/);
  assert.match(sender, /__isCurrentSceneOperation\(sceneEpoch, "turn-notice"\)/);
  assert.match(turnNoticeSource, /isTurnNoticeForScene\(data, noticeSceneEpoch, noticeSceneReady\)/);
  const lifecycle = sourceSectionIn(
    turnNoticeSource,
    "unsubscribeZoneSceneReady = OBR.scene.onReadyChange((ready) => {",
    "announceNoticeLayout();\n  if (!SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED) return;"
  );
  assertOrdered(lifecycle, [
    "noticeSceneEpoch += 1;",
    "noticeSceneReady = false;",
    "clearTurnNotice();",
    "noticeSceneReady = true;",
  ]);
});

test("i reminder di zona usano il layer persistente del turno senza un secondo popover", () => {
  for (const marker of [
    "ZONE_TRIGGER_NOTICE_MODAL_ID",
    "reopenZoneTriggerNoticeLayer",
    "mountZoneTriggerNoticeBroadcast",
    "/zone-trigger-notice.html",
  ]) {
    assert.equal(
      source.includes(marker),
      false,
      `initiativeList non deve gestire il lifecycle zona: ${marker}`
    );
  }

  assert.match(turnNoticeSource, /SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED/);
  assert.match(
    turnNoticeSource,
    /if \(!SPELL_ZONE_TRIGGER_WORKFLOW_ENABLED\) return;/
  );
  assert.match(turnNoticeSource, /requestPendingZoneNoticeSync\(\);/);
  assert.doesNotMatch(turnNoticeSource, /unsubscribeZoneItems/);
  assert.doesNotMatch(turnNoticeSource, /OBR\.scene\.items\.onChange\(/);
  assert.doesNotMatch(turnNoticeSource, /PENDING_SYNC_INTERVAL_MS|setInterval/);
  assert.match(turnNoticeSource, /app\.replaceChildren\(panel\)/);
  assert.match(turnNoticeSource, /function clearZoneNotice\(\)/);
  const turnNotice = sourceSectionIn(
    turnNoticeSource,
    "function showNotice(raw: any)",
    "function renderSaveReminderBatch(batch: any)",
  );
  assert.match(turnNotice, /shouldClearZoneNoticeAtTurn\(currentZoneTurnKey, notice\.turnKey\)/);
  assert.match(turnNotice, /clearZoneNotice\(\)/);
  assert.match(turnNoticeSource, /mergeSaveReminderNoticeBatch/);
  assert.match(turnNoticeSource, /SAVE_REMINDER_AGGREGATION_MS = 16/);
  assert.match(turnNoticeSource, /function queueSaveReminderNotices/);
  assert.doesNotMatch(
    turnNoticeSource,
    /requestAnimationFrame\(\(\) => requestAnimationFrame/,
  );
  assert.match(turnNoticeSource, /function clearTurnNotice\(\)/);
  assert.doesNotMatch(turnNoticeSource, /Apri Effetti ad Area per risolvere/);
  assert.doesNotMatch(turnNoticeSource, /zone-target-badge/);
  assert.doesNotMatch(source, /mountTurnNoticeBroadcast|TURN_NOTICE_POPOVER_ID/);
  assert.match(turnNoticeHostSource, /OBR\.broadcast\.onMessage\(SPELL_ZONE_TRIGGER_NOTICE_CHANNEL/);
  assert.match(turnNoticeHostSource, /height: initialPopoverHeight\(payload\)/);
  assert.match(turnNoticeHostSource, /await OBR\.popover\.close\(TURN_NOTICE_POPOVER_ID\)/);
});

test("il sync HP immediato scrive il testo della card compatta con lo stesso formato della card, poi la barra", () => {
  const syncSection = sourceSection("function syncTrackerHPNow(", "const fill = card.querySelector(\"[data-hp-fill='1']\");");
  assert.match(syncSection, /if \(showHP\) writeCompactHPText\(hpText, nHP, nHPMax, \{ tempHp: shownTempHp\(hpText\) \}\);\s*else hpText\.textContent = "";/);
  assert.doesNotMatch(syncSection, /hpText\.textContent = showHP \?/);
});

test("HP immediati e rendering incrementale restano separati dal fallback globale", () => {
  const hpSection = sourceSection(
    "subscribeSceneItemChanges(({ items }) => {",
    "subscribeSceneItemChanges(async (event) => {"
  );
  assert.match(hpSection, /syncTrackerHPNow\(item\.id, meta\.hp, meta\.hpMax, meta\.tempHp \?\? 0\)/);
  assert.match(hpSection, /immediate:\s*true/);

  const trackerSection = sourceSection(
    "subscribeSceneItemChanges(async (event) => {",
    "// \u2014\u2014\u2014 Auto-ripristino HP"
  );
  assertOrdered(trackerSection, [
    "const renderPlan = planIncrementalTrackerItemRender(event);",
    "__renderIncrementalTrackerItems(event, renderPlan, \"items\")",
    "await reconcileStateWithItems(sceneEpoch);",
    "await enforceUniqueNamePrefixes();",
    "await renderAll(",
  ]);
});

test("il rendering incrementale aggiorna la cache e conserva il fallback strutturale", () => {
  const section = sourceSection(
    "function __cachedEntriesForIncrementalItems(items, state) {",
    "async function renderAll(reason = \"unspecified\") {"
  );
  assertOrdered(section, [
    "entryFromSceneItem(item)",
    "expandParagonEntries([entry], state)",
    "renderTrack(cached.ordered, state",
    "__activeLabelEntriesById = cached.nextById;",
    "__initiativeDiag(\"render:incremental-committed\"",
  ]);
});

test("il render reale conserva revisioni stale e guard degli editor", () => {
  const section = sourceSection(
    "async function renderAll(reason = \"unspecified\") {",
    "OBR.onReady(async () => {"
  );
  assertOrdered(section, [
    "const renderRevision = ++__renderRequestRevision;",
    "isCurrentRenderRevision(renderRevision, __latestAcceptedRenderRevision)",
    "if (__editingInitForId || __editingHPForId || track.querySelector(\"[data-renaming='1']\"))",
    "renderTrack(ordered, stateClean",
    "__initiativeDiag(\"render:committed\"",
  ]);
  assert.match(
    section,
    /__initiativeDiag\("render:committed",\s*\{[\s\S]*?durationMs:\s*renderDurationMs\(\)/
  );
});

test("la card classica non monta le pill buff e debuff dello spell", () => {
  const section = sourceSectionIn(
    classicBuilderSource,
    "// 2) Incantesimi",
    "// 3) Monta TUTTO assieme"
  );

  assert.doesNotMatch(section, /buildSpellEffectChips/);
  assert.match(section, /fragAll\.appendChild\(fragSp\)/);
});

test("il renderer classico delega la costruzione completa al builder estratto", () => {
  const adapter = sourceSection(
    "function buildClassicTrackerCardForRender(entry, state, nextId) {",
    "function renderTrack(entries, state, opts = {}) {"
  );
  const render = sourceSection(
    "function renderTrack(entries, state, opts = {}) {",
    "async function ensureState("
  );

  assert.match(adapter, /return buildClassicTrackerCard\(entry,\s*\{/);
  assert.match(render, /buildClassicTrackerCardForRender\(entry,\s*state,\s*nextId\)/);
});

test("lotto 6.4: il GM modifica gli HP dal compatto con l'editor del classico, e il sync non chiude l'editor", () => {
  const syncSection = sourceSection("function syncTrackerHPNow(", "const fill = card.querySelector(\"[data-hp-fill='1']\");");
  // The card's own HP: never a summon's or a shared-HP badge in the header (lot L27 of the bugfix pass).
  assert.ok(syncSection.includes("\"[data-badge='hp']:not([data-card-hp-text='1']):not([data-spell-board-token-hp='1']):not([data-shared-hp-badge='1'])\""));
  assert.ok(syncSection.includes(`if (hpText && hpText.dataset.hpEditing !== "1")`));

  const compactSection = sourceSection("} = buildCompactCardHP(entry, {", "const name = buildCompactCardName(entry, { active, boss });");
  assert.ok(compactSection.includes("IS_GM && showHP && !virtual && !entry.__groupCollapsed"));
  assert.ok(compactSection.includes("!isLairId(entry.id) && !isEpicActionId(entry.id)"));
  assert.ok(compactSection.includes("bindHPEditorForEntry(hpText, hpFill, () => {}, entry, { formatHP: compactHPTextHTML })"));
  // Only the text opens the editor: the HP bar has no handler of its own.
  assert.ok(!compactSection.includes("hpTrack.addEventListener"));
});

test("barra compatta: il round sta nella colonna sinistra, non in una linguetta sopra la barra", () => {
  assert.ok(source.includes("compactRoundControls.replaceChildren(trackerDragHandle, roundStatus, compactBottomControls);"));
  assert.ok(source.includes('gridTemplateRows: "26px auto minmax(0, 1fr)"'));
  // Both render paths write the caption and the number through the same helper.
  assert.equal(source.split('__writeRoundLabel(document.getElementById("tbp-round-label")').length - 1, 2);
  assert.ok(!source.includes("lbl.textContent = `Round"));

  const popoverSource = readFileSync(new URL("../src/trackerPopover.js", import.meta.url), "utf8");
  assert.ok(!popoverSource.includes("openCompactRoundTabPopover"));
  assert.equal(popoverSource.split("closeCompactRoundTabPopover(),").length - 1, 2);
  const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(indexHtml.includes('[data-tracker-layout="compact"] #tbp-round-label [data-round-number]'));
});

test("barra compatta: gli effetti si aprono in un cassetto accanto alla card, non in un popover sotto la barra", () => {
  const compactSection = source.slice(source.indexOf("function renderCompactTrack("));
  // Lot L2: the drawer holds what compactStatusLayout leaves out of the row (every effect without the label).
  const effectsAt = compactSection.indexOf("appendCompactEffectsDrawer(card, statusLayout.drawer");
  const companionsAt = compactSection.indexOf("appendCompactCompanionDrawer(");
  assert.ok(effectsAt > 0 && companionsAt > effectsAt, "the effects drawer sits next to the card, before the companions");
  const toggle = source.slice(source.indexOf("async function __toggleCompactEffectsPopover("), source.indexOf("function renderCompactTrack("));
  assert.ok(toggle.includes('await renderAll("compact-effects-drawer");'));
  assert.ok(!toggle.includes("openTrackedPopover("));
  // Scrolling the strip or refreshing the card keeps the drawer open.
  const scrollHandler = source.slice(source.indexOf('trackWrap.addEventListener("scroll"'), source.indexOf('trackWrap.addEventListener("scroll"') + 240);
  assert.ok(!scrollHandler.includes("__closeCompactEffectsPopover"));
});

test("lotto 6.5: il GM modifica l'iniziativa dal compatto con l'editor del classico", () => {
  const compactSection = source.slice(source.indexOf("function renderCompactTrack("));
  assert.ok(compactSection.includes("if (IS_GM && !virtual && !entry.isEpic && !isLairId(entry.id) && !isEpicActionId(entry.id)) {"));
  assert.ok(compactSection.includes("markCompactInitiativeBadgeEditable(initiativeBadge, entry);"));
  assert.ok(compactSection.includes("bindInitiativeEditorForEntry(initiativeBadge, entry);"));
  const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(indexHtml.includes('[data-compact-card="1"] [data-badge="init"][data-init-editing="1"]'));
});

test("barra compatta: il testo HP in modifica resta al suo posto, tutto bianco al peso dei massimi, senza sfondo né bordo", () => {
  const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const start = indexHtml.indexOf('[data-card-hp-text="1"][data-hp-editing="1"] {');
  const rules = indexHtml.slice(start, indexHtml.indexOf("</style>", start));
  assert.ok(start > 0);
  assert.ok(rules.includes(String.raw`content: "PF\00a0";`), "the caption stays");
  assert.ok(rules.includes("color: #fff !important;"), "all white while editing");
  assert.ok(rules.includes("font-weight: 600 !important;"), "the maximum's weight for both numbers");
  assert.ok(rules.includes("box-shadow: inset 0 -1px 0 rgba(255, 255, 255, .5);"), "a faint line under the numbers");
  // No field look: the editing rules set no background and no outline.
  const hpEditingRules = indexHtml.split('[data-card-hp-text="1"][data-hp-editing="1"]').slice(1)
    .map((part) => part.slice(0, part.indexOf("}")));
  assert.ok(hpEditingRules.length > 0);
  assert.ok(hpEditingRules.every((rule) => !rule.includes("background") && !rule.includes("outline")));
});

// Lot L27 of the bugfix pass: what a player's classic card shows and lets do.
test("L27: il badge dell'iniziativa si modifica solo dal GM, nella vista classica come nella compatta", () => {
  assert.ok(classicBuilderSource.includes(`badge.title = IS_GM ? "Clic: modifica l'iniziativa" : "Iniziativa";`));
  assert.ok(classicBuilderSource.includes(`cursor: IS_GM ? "text" : "default",`));
  assert.ok(classicBuilderSource.includes("if (IS_GM) bindInitiativeEditorForEntry(badge, e);"));
  assert.ok(!classicBuilderSource.includes("\nbindInitiativeEditorForEntry(badge, e);"));
});

test("L27: la seconda card di un Paragon scrive condizioni, incantesimi, leggendarie e nome sul token", () => {
  assert.ok(classicBuilderSource.includes("const cardTokenId = e.__paragonBaseId || e.id;"));
  for (const call of [
    "__removeConditionOnTrackerCard(cardTokenId, group)",
    "__terminateClassFeatureOnTrackerCard(cardTokenId, instance)",
    "__terminateSpellOnTrackerCard(cardTokenId, entry)",
    "setLegendaryCurrent(cardTokenId, nextCurrent)",
    "setLegendaryMax(cardTokenId, nextMax)",
    "setLegendaryResistanceCurrent(cardTokenId, nextCurrent)",
    "setLegendaryResistanceMax(cardTokenId, nextMax)",
    "saveClassicTrackerEntryName({ ...e, id: cardTokenId }, nextName)",
  ]) assert.ok(classicBuilderSource.includes(call), call);
});

test("L27: un giocatore non vede i PF delle evocazioni di un nemico, né sulla pill né nel cassetto", () => {
  assert.ok(classicBuilderSource.includes(
    `if (boardToken?.state?.hpMax > 0 && (IS_GM || (e.hpDisclosure?.mode || "exact") === "exact")) {`,
  ));
  const helper = sourceSection("function __trackerCompanionsForEntry(", "async function saveClassicTrackerEntryName(");
  const companionsFor = (isGM) => new Function("IS_GM", "spellBoardTokenCompanionsForEntry", `${helper}; return __trackerCompanionsForEntry;`)(
    isGM,
    () => [{ itemId: "object-1", label: "Oggetto", hp: 9, hpMax: 25 }],
  );
  const enemy = { id: "boss", hpDisclosure: { mode: "hidden" } };
  const pc = { id: "wizard", hpDisclosure: { mode: "exact" } };
  assert.equal(companionsFor(false)(enemy, new Map())[0].hp, undefined);
  assert.equal(companionsFor(false)(pc, new Map())[0].hp, 9);
  assert.equal(companionsFor(true)(enemy, new Map())[0].hp, 9);
});

// Lot L6 of the bugfix pass: turn and order in initiativeList.js.
test("L6: la riconciliazione passa il turno della creatura uscita alla successiva (D3)", () => {
  const section = sourceSection("async function reconcileStateWithItems(", "async function _reorderWithinSameInitiative(");
  assert.ok(section.includes("currentAfterOrderChange("));
  assert.ok(!section.includes("let newCurrent = 0;"));
  assert.ok(section.includes("await setSceneState({ order: newOrder, current: newCurrent, round }, sceneEpoch, {"));
});

test("L6: Tana solo accanto a creature, ◀ fermo al primo turno, attivo dimenticato a ordine vuoto", () => {
  assert.ok(source.includes("if (state?.lairEnabled && base.length) base.push(makeLairEntry());"));
  assert.ok(source.includes("    const nextBase = advanceInitiativeState(st, -1);\n    if (nextBase === st) return;"));
  const metadataSection = sourceSection("await renderCapability(\"metadata\");", "const activeId = st.order[st.current];");
  assert.ok(metadataSection.includes("__lastActiveId = null;"));
});

test("L6: riordino con i turni Paragon e casella Tana della scena mostrata", () => {
  assert.equal(source.split("const entries = expandParagonEntries(baseEntries, st);").length - 1, 2);
  assert.ok(source.includes("lairChk.checked = !!stateRaw?.lairEnabled;"));
});

// Lot L7 of the bugfix pass (HP-05): a new member of a group took the edited member's current hit points.
test("L7: un nuovo membro del gruppo entra con i PF massimi, non con quelli del membro appena colpito", async () => {
  const META_KEY = "com.thebigpicture.initiative/meta";
  const seedSource = sourceSection("async function trySeedGroupHP(", "/**\n * Aggiorna la label visibile dei token rinominati.");
  const writes = [];
  const items = [
    { id: "g1", metadata: { [META_KEY]: { hp: 2, hpMax: 7 } } },
    { id: "g4", metadata: { [META_KEY]: {} } },
  ];
  const trySeedGroupHP = new Function("deps", `const { getSceneState, _getGroupForItemId, OBR, runEffectsMutation,
    requireAppliedEffectsMutation, syncTrackerHPNow, setSceneState, META_KEY } = deps; ${seedSource}; return trySeedGroupHP;`)({
    META_KEY,
    getSceneState: async () => ({ order: [], current: 0, round: 1, seededGroups: { goblin: { hp: true } } }),
    _getGroupForItemId: async () => ({ key: "goblin", members: ["g1", "g4"] }),
    OBR: { scene: { items: { getItems: async () => items } } },
    runEffectsMutation: async (operations) => { writes.push(...operations); return { status: "applied" }; },
    requireAppliedEffectsMutation: () => {},
    syncTrackerHPNow: () => {},
    setSceneState: async () => {},
  });
  await trySeedGroupHP("g1", 2, 7);
  assert.deepEqual(writes[0].updates, [{ itemId: "g4", hp: 7, hpMax: 7 }]);
});

// Lot L7 of the bugfix pass (HP-07): «Crit» stayed on after Applica, and the next hit at 0 HP counted twice.
test("L7: la console PF spegne «Crit» dopo un'applicazione riuscita", () => {
  const consoleSource = readFileSync(new URL("../src/quick-hp-modal.js", import.meta.url), "utf8");
  const applied = sourceSectionIn(consoleSource, "sharedHpSelection = { policy: \"once\", chosenTargetIds: {} };\n    //", "await refreshConditionSourceOptions(");
  assert.ok(applied.includes("criticalIds = new Set();"));
});

// A Tab pressed while the next card's HP editor is still reading its values found no field and the browser moved the
// focus to the tracker's buttons: until that editor is ready, Tab stays in the tracker.
test("Tab tra le card dei PF non scappa sui pulsanti mentre si apre l'editor successivo", () => {
  const guard = sourceSection("function __holdTabUntilHPEditorReady()", "function bindHPEditorForEntry(");
  assert.match(guard, /event\.key !== "Tab" \|\| Date\.now\(\) >= __hpEditorTabHandoffUntil/);
  assert.match(guard, /event\.target\?\.closest\?\.\("\[data-badge='hp'\]"\)\) return;\s*event\.preventDefault\(\);/);
  const editor = sourceSection("function bindHPEditorForEntry(", "function bindSpellBoardTokenHPEditor(");
  assert.match(editor, /editorReady: \(\) => \{\s*__suspendRenders = false;\s*__releaseTabAfterHPEditorHandoff\(\);/);
  assert.match(editor, /__suspendRenders = true;\s*__holdTabUntilHPEditorReady\(\);/);
});
