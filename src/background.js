import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  cleanupOwnedEffectsLabels,
  mountEffectsReconciler,
  reconcileAllEffectsLabels,
  unmountEffectsReconciler,
} from "./effectsReconciler.js";
import {
  mountActiveTurnDecorations,
  reconcileActiveTurnDecorations,
  unmountActiveTurnDecorations,
} from "./activeTurnDecorations.js";
import {
  mountElevationDecorations,
  reconcileElevationDecorations,
  unmountElevationDecorations,
} from "./elevationDecorations.js";
import { mountTokenSenses } from "./tokenSenses.js";
import { mountTokenLooks } from "./tokenLooks.js";
import { mountZoneEnvironment } from "./zoneEnvironment.js";
import { mountSourceFollow } from "./sourceFollowHost.js";
import { mountSpellAuraController } from "./spellAuraController.js";
import { mountClassFeatureAuraController } from "./classFeatureAuraController.js";
import { mountCustomAuraController } from "./customAuraController.js";
import { mountStaticSpellZoneController } from "./spellStaticZone.js";
import { mountEffectSaveReminderController } from "./effectSaveReminderController.js";
import { mountClassFeatureReminderController } from "./classFeatureReminderController.js";
import { mountPreparedSpellResolutionController } from "./preparedSpellResolutionController.js";
import { mountCallLightningTurnPromptController } from "./callLightningTurnPromptController.js";
import { mountCompulsionMovementReminderController } from "./compulsionMovementReminderController.js";
import { mountTransformationTokenSizeController } from "./transformationTokenSize.js";
import { mountPcAttackTurnController } from "./pcAttackTurnController.js";
import { mountBossCollapseController } from "./bossCollapseController.js";
import { mountEffectsMutationCoordinatorService, runEffectsMutation } from "./effectsMutations.js";
import { mountTurnNoticeHost } from "./turnNoticeHost.js";
import { mountReactionNoticeHost } from "./reactionNoticeHost.js";
import { mountDiceRollHost } from "./diceRollHost.js";
import { mountDiceTrayTool } from "./diceTrayTool.js";
import { createTableOrientationBridge } from "./tableOrientationBridge.js";
import "./sync-open.js";
import "./speedMoveTool.js";
import {
  cleanupClocksTool,
  mountClocksTool,
  reconcileClocksTool,
  unmountClocksTool,
} from "./clocksTool.js";
import {
  cleanupDistance3dTool,
  mountDistance3dTool,
  reconcileDistance3dTool,
  unmountDistance3dTool,
} from "./distance3dTool.js";
import {
  cleanupReferenceTool,
  mountReferenceTool,
  reconcileReferenceTool,
  unmountReferenceTool,
} from "./referenceTool.js";
import { removeDataCenterTool } from "./dataCenterTool.js";
import "./aoeTargetTool.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import {
  selectActiveTurnLabelEnabled,
  selectClocksToolEnabled,
  selectDistance3dToolEnabled,
  selectElevationLabelsEnabled,
  selectMapDecorationLook,
  selectEmbersAnimationsEnabled,
  selectMapEffectLabelsEnabled,
  selectReferenceToolEnabled,
} from "./options/optionsSelectors.js";
import {
  bindOptionalRuntimeOption,
  createOptionalRuntimeLifecycle,
} from "./options/optionalRuntimeLifecycle.js";
import { mountCombatLogEventSink } from "./combatLog.js";
import { mountHistoryOwner } from "./historyOwner.js";
import { undoHistoryThrough } from "./history.js";
import { mountVttUndoOffer } from "./historyVttUndo.js";
import { mountHostOptions } from "./hostOptions.js";
import { mountDerivedItemsSweep } from "./derivedItemsSweep.js";
import { setDecorationLook } from "./decorationLook.js";
import { mountVttCopyRule } from "./vttCopyRule.js";
import { bringLocalMonsterCards, mountImageRelink } from "#platform";
import { mountFloorTransfer } from "./floorTransfer.js";
import { mountElevationArrows } from "./elevationArrows.js";
import { mountSpellPush } from "./spellPush.js";
import { mountStatblockInspect } from "./statblockInspect.js";
import { readLegacyHPMemoryForItem } from "./hpMemory.js";
import { adoptLocalMonsterCardsIntoArchive, loadInitiativeCard, migrateInitiativeCardActorIdentities, readInitiativeCardRegistry, realignStaleInitiativeCards, rememberedActorAttitudesForItems, saveSceneCardsToRegistry } from "./initiativeCards.js";
import { actorSceneSavePlan } from "./actorSceneSaveCore.js";
import {
  actorVitalsRecordFor,
  isValidActorVitalsRecord,
} from "./actorVitalsCore.js";
import {
  actorVitalsStore,
  saveActorCanonicalHP,
  startActorVitalsRuntime,
} from "./actorVitalsStore.js";
import { actorProfileIdFromItem, bareActorRelinkIds, isBareActorRelinkCandidate, isLegacyActorMigrationEligible } from "./actorIdentityCore.js";
import { currentSceneEpoch, isCurrentSceneEpoch, subscribeSceneEpoch } from "./sceneEpoch.js";
import { createSharedHpInitiativeController } from "./sharedHpInitiativeController.js";
import { planSharedHpFactions } from "./sharedHpCore.js";
import { mountHPBarsBackgroundRuntime } from "./hpBarRuntime.js";
import { enqueueInitiativeStateReducer } from "./initiativeStateGateway.js";
import { readSceneItemsSnapshot, subscribeSceneItemChanges } from "./sceneItemEvents.js";
import { buildInfoLabel } from "./buildInfo.js";
import {
  mountFireballVisualRenderer,
  unmountFireballVisualRenderer,
} from "./fireballVisualRenderer.js";
import {
  mountEmbersMatchedVisualRenderer,
  unmountEmbersMatchedVisualRenderer,
} from "./embersMatchedVisualRenderer.js";
import { mountSpatialSceneSnapshotService } from "./spatialSceneSnapshot.js";
import {
  METADATA_OWNERSHIP,
  reconcileOwnedRoomMetadataBudget,
} from "./metadataKeyScoped.js";
import { ownedRoomMetadataBudgetEntries } from "./roomMetadataBudgetEntries.js";
import { roomBudgetPruningNotice } from "./roomBudgetNoticeCore.js";
import { mountActorArchiveSync } from "./actorArchiveSyncRuntime.js";
import { mountContentLibrarySync } from "./contentLibrarySyncRuntime.js";
import { actorArchiveEnabled, createActorArchiveStore } from "./actorArchiveStore.js";
import { actorArchiveServerSyncOn, roomCardsBudgetBytes } from "./actorArchiveConfig.js";
import { actorIdentityMergeMap, actorIdentityMergedTokenMeta } from "./actorIdentityMergeCore.js";
import { mountCompanionSync } from "./rangerCompanionSync.js";
import { mountActorStateArchive } from "./actorStateArchive.js";
import { perfBootPage } from "./perfProbe.js";
import { mountSecondGmWarning } from "./secondGmWarning.js";
import { mountPlayerAssignmentMemory } from "./playerAssignmentMemory.js";
import { CARD_PEEK_CHANNEL, CARD_PEEK_TOOL_ID, CARD_PEEK_TOOL_SHORTCUT } from "./cardPeekCore.js";
import { mountStatblockPopoutRaiser, reopenStatblockPopouts } from "./statblockPopout.js";
import { cacheAnimations, canOfferUndo, hasCapability } from "#platform";
import { matchedVisualAssetUrls } from "./embersMatchedVisualCore.js";

perfBootPage(OBR, { observeTraffic: true, observeSdk: true });

const HISTORY_UNDO_TOOL_ID = `${ID}/history-undo`;
const HISTORY_UNDO_TOOL_SHORTCUT = "Alt+Z";
let historyUndoToolInProgress = false;

async function reconcileRoomMetadataBudget() {
  const role = await OBR.player.getRole().catch(() => "PLAYER");
  if (String(role).toUpperCase() !== "GM") return null;
  // Lot A7c-3: the cards have the space of the hit points' copy too, with the archive on and a server set.
  const plan = await reconcileOwnedRoomMetadataBudget(
    OBR.room,
    ownedRoomMetadataBudgetEntries({ cardsBudgetBytes: roomCardsBudgetBytes() }),
    { runtime: "background-room-metadata-budget" },
  );
  // Studio archivio attori, lotto R0: the GM is told what the compaction took out of the Room (until now the console only).
  const notice = roomBudgetPruningNotice(plan);
  if (notice) await OBR.notification.show(notice, "WARNING").catch(() => {});
  return plan;
}

async function runHistoryUndoTool() {
  if (historyUndoToolInProgress) return;
  const sceneEpoch = currentSceneEpoch();
  if (!isCurrentSceneEpoch(sceneEpoch)) return;

  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM" || !isCurrentSceneEpoch(sceneEpoch)) return;

  historyUndoToolInProgress = true;
  try {
    const result = await undoHistoryThrough(undefined, { sceneEpoch });
    if (!isCurrentSceneEpoch(sceneEpoch)) return;
    if (result?.status === "conflict") {
      console.info("[history] Alt+Z bloccato: lo stato della scena è cambiato.");
    } else if (result?.status === "failed" || result?.status === "rejected") {
      console.warn("[history] Alt+Z non applicato:", result?.result?.reason || result?.reason || result?.status);
    }
  } catch (error) {
    if (isCurrentSceneEpoch(sceneEpoch)) {
      console.warn("[history] Alt+Z:", error?.message || error);
    }
  } finally {
    historyUndoToolInProgress = false;
  }
}

// docs/STUDIO_INFO_SULLE_CARD.md: Alt+X switches the key values on the tracker's cards, from anywhere in the room (GM).
async function mountCardPeekTool() {
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  try {
    await OBR.tool.remove(CARD_PEEK_TOOL_ID);
  } catch {}
  await OBR.tool.create({
    id: CARD_PEEK_TOOL_ID,
    shortcut: CARD_PEEK_TOOL_SHORTCUT,
    // UR-6 of the VTT: there the button leaves the column and Alt+X stays (holding «Il gruppo» and the compact
    // tracker's "…" menu remain); Owlbear unchanged.
    ...(hasCapability("keyOnlyTools") ? { keysOnly: true } : {}),
    icons: [{
      icon: "/card-peek.svg",
      label: "Valori sulle card: CA, CD e TS (Take Initiative)",
      filter: { roles: ["GM"] },
    }],
    onClick: () => {
      void OBR.broadcast.sendMessage(CARD_PEEK_CHANNEL, { type: "toggle" }, { destination: "LOCAL" }).catch(() => {});
      // Stateless, as Undo: it never becomes the active tool.
      return false;
    },
  });
  return true;
}

async function mountHistoryUndoTool() {
  const role = await OBR.player.getRole().catch(() => "");
  if (role !== "GM") return false;
  // UR-6 of the VTT (UR-D3 (a) of its docs/STUDIO_REVISIONE_UI.md): there ↶ and Ctrl+Z undo Take Initiative too, and Alt+Z
  // is the host's: no tool in the column. On Owlbear it stays.
  if (canOfferUndo()) {
    try { await OBR.tool.remove(HISTORY_UNDO_TOOL_ID); } catch {}
    return false;
  }

  // Rimuove l'eventuale ToolAction della build precedente.
  try {
    await OBR.tool.removeAction(HISTORY_UNDO_TOOL_ID);
  } catch {}

  // Evita duplicati durante hot reload / remount.
  try {
    await OBR.tool.remove(HISTORY_UNDO_TOOL_ID);
  } catch {}

  await OBR.tool.create({
    id: HISTORY_UNDO_TOOL_ID,
    shortcut: HISTORY_UNDO_TOOL_SHORTCUT,
    icons: [{
      icon: "/undo.svg",
      label: "Annulla (Take Initiative)",
      filter: { roles: ["GM"] },
    }],
    onClick: () => {
      void runHistoryUndoTool();
      // Tool stateless: esegue Undo senza diventare il tool attivo.
      return false;
    },
  });
  return true;
}


// F3-D9 of the VTT: once per page, the animations' clips handed to the platform, which keeps them ahead of play on
// the VTT and does nothing on Owlbear.
let animationsHanded = false;

function mountEmbersVisualRenderers() {
  mountFireballVisualRenderer();
  mountEmbersMatchedVisualRenderer();
  if (!animationsHanded) {
    animationsHanded = true;
    cacheAnimations(matchedVisualAssetUrls())
      .then((report) => { if (report?.failed) console.warn("[embers] animazioni non tenute dal VTT:", report.failed); })
      .catch(() => {});
  }
}

async function unmountEmbersVisualRenderers() {
  await Promise.all([
    unmountFireballVisualRenderer(),
    unmountEmbersMatchedVisualRenderer(),
  ]);
}

async function bootstrapActorVitalsRuntime() {
  try {
    const role = await OBR.player.getRole();
    if (role !== "GM") return;

    // DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md): where the archive is always on, the monsters' cards of the
    // browser's old copy come into this campaign's archive once. On Owlbear nothing happens.
    try {
      const brought = await bringLocalMonsterCards({ roomId: OBR.room.id, adopt: adoptLocalMonsterCardsIntoArchive });
      if (brought) console.info(`[actor-archive] ${brought} schede di mostri portate dal browser all'archivio`);
    } catch (error) {
      console.warn("[actor-archive] schede dei mostri del browser:", error?.message || error);
    }

    // DG-4a of the VTT (docs/STUDIO_DATI_DI_GIOCO.md): the room's monsters become models of the GM's library, once per
    // room. It only reads the scene and the registry; it does not wait and writes nothing on them.
    void (async () => {
      const [{ adoptMonsterModels }, { createMonsterModelStore }] = await Promise.all([
        import("./monsterModelAdoption.js"), import("./monsterModelStore.js"),
      ]);
      const report = await adoptMonsterModels({
        roomId: OBR.room.id, items: await OBR.scene.items.getItems(), readRegistry: readInitiativeCardRegistry, store: createMonsterModelStore(),
      });
      if (report.adopted) console.info(`[monster-models] ${report.adopted} mostri diventati modelli`);
      // DG-5c of the VTT: the adopted monsters' portraits kept in its Raccolta.
      if (report.adopted) {
        const { shareMonsterPortraits } = await import("./monsterModelPortraits.js");
        const shared = await shareMonsterPortraits(createMonsterModelStore());
        if (shared.moved || shared.missing) console.info(`[monster-models] ritratti nella Raccolta: ${shared.moved}, non trovati: ${shared.missing}`);
      }
    })().catch((error) => console.warn("[monster-models] passaggio dei mostri:", error?.message || error));

    const migrationEpoch = currentSceneEpoch();
    const items = await OBR.scene.items.getItems();
    const legacyHPByItemId = new Map();
    for (const item of items) {
      if (!isLegacyActorMigrationEligible(item)) continue;
      const legacyHP = await readLegacyHPMemoryForItem(item, migrationEpoch);
      if (legacyHP) legacyHPByItemId.set(item.id, legacyHP);
    }
    const migration = await migrateInitiativeCardActorIdentities(items, {
      isCurrent: () => isCurrentSceneEpoch(migrationEpoch),
    });
    if (isCurrentSceneEpoch(migrationEpoch)) {
      const existingVitals = await actorVitalsStore.read();
      for (const link of migration.links || []) {
        if (!isCurrentSceneEpoch(migrationEpoch)) break;
        const legacyHP = legacyHPByItemId.get(link.itemId);
        if (!legacyHP || isValidActorVitalsRecord(
          actorVitalsRecordFor(existingVitals, link.actorProfileId),
        )) continue;
        await saveActorCanonicalHP(
          link.actorProfileId,
          legacyHP.hp,
          legacyHP.hpMax,
          // Lot V4 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: a seed, beaten by any real record.
          { sceneEpoch: migrationEpoch, force: true, seed: true },
        );
      }
    }
  } catch (error) {
    console.warn("[initiative-card] actor identity migration:", error?.message || error);
  }
  await startActorVitalsRuntime({ authority: "GM" }).catch((error) => {
    console.warn("[actorVitals] runtime bootstrap:", error?.message || error);
  });
  // Lot A7c-2 of docs/PIANO_ARCHIVIO_ATTORI.md (H3): with the archive on and a server set, the room's copy of the hit
  // points is no longer written; once, it is taken away, and its space goes to the card registry (A7c-3).
  if (actorArchiveServerSyncOn()) {
    try {
      const key = METADATA_OWNERSHIP.ACTOR_VITALS.key;
      const metadata = await OBR.room.getMetadata();
      if (metadata && Object.prototype.hasOwnProperty.call(metadata, key) && metadata[key] !== undefined) {
        await OBR.room.setMetadata({ [key]: undefined });
        console.info("[actor-archive] copia dei PF tolta dalla stanza: passano dall'archivio e dal server");
      }
    } catch (error) {
      console.warn("[actor-archive] copia dei PF nella stanza:", error?.message || error);
    }
  }
}

const optionalRuntimes = [
  [selectMapEffectLabelsEnabled, createOptionalRuntimeLifecycle({
    name: "map-effect-labels",
    mount: mountEffectsReconciler,
    unmount: unmountEffectsReconciler,
    cleanupOwnedOutputs: cleanupOwnedEffectsLabels,
    reconcileFull: reconcileAllEffectsLabels,
  })],
  // L6-1 of the VTT: the elevation labels as decorations, in every window (nothing mounts on Owlbear).
  [selectElevationLabelsEnabled, createOptionalRuntimeLifecycle({
    name: "map-elevation-decorations",
    mount: mountElevationDecorations,
    unmount: unmountElevationDecorations,
    reconcileFull: reconcileElevationDecorations,
  })],
  // L6-2 of the VTT: the turn label as a decoration, in every window (nothing mounts on Owlbear).
  [selectActiveTurnLabelEnabled, createOptionalRuntimeLifecycle({
    name: "map-turn-decoration",
    mount: mountActiveTurnDecorations,
    unmount: unmountActiveTurnDecorations,
    reconcileFull: reconcileActiveTurnDecorations,
  })],
  [selectClocksToolEnabled, createOptionalRuntimeLifecycle({
    name: "clocks-tool",
    mount: mountClocksTool,
    unmount: unmountClocksTool,
    cleanupOwnedOutputs: cleanupClocksTool,
    reconcileFull: reconcileClocksTool,
  })],
  [selectDistance3dToolEnabled, createOptionalRuntimeLifecycle({
    name: "distance-3d-tool",
    mount: mountDistance3dTool,
    unmount: unmountDistance3dTool,
    cleanupOwnedOutputs: cleanupDistance3dTool,
    reconcileFull: reconcileDistance3dTool,
  })],
  [selectReferenceToolEnabled, createOptionalRuntimeLifecycle({
    name: "reference-tool",
    mount: mountReferenceTool,
    unmount: unmountReferenceTool,
    cleanupOwnedOutputs: cleanupReferenceTool,
    reconcileFull: reconcileReferenceTool,
  })],
  [selectEmbersAnimationsEnabled, createOptionalRuntimeLifecycle({
    name: "embers-animations",
    mount: mountEmbersVisualRenderers,
    unmount: unmountEmbersVisualRenderers,
  })],
];

OBR.onReady(async () => {
  // Lot V0 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: which build the background runs (after a deploy it stays the old
  // one until the room is reloaded, while the Options open with the new one).
  console.info("[take-initiative] sfondo:", buildInfoLabel());
  mountSpatialSceneSnapshotService();
  await mountHistoryOwner().catch((error) => {
    console.warn("[history-owner] bootstrap:", error?.message || error);
  });
  void startRuntimeOptions().catch(() => {});
  mountCombatLogEventSink();
  mountTurnNoticeHost();
  // Online room profile: the others' dice rolls (lot D-4).
  mountDiceRollHost();
  // Avvisi di reazione, lot R6: the GM's reaction prompt on the players' screens (not the GM's).
  mountReactionNoticeHost();
  mountDiceTrayTool();
  // FV-8 of the VTT: the tokens' senses for the dynamic vision, from the GM's window (nothing mounts on Owlbear).
  void mountTokenSenses().catch((error) => console.warn("[token-senses]", error?.message || error));
  // VFX-D1 / VFX-D2 of the VTT: temporary portrait alterations (Invisibility…), in every window (nothing on Owlbear).
  mountTokenLooks();
  // L10-2 of the VTT: the zones' physical effects drawn by the host, from the GM's window (nothing mounts on Owlbear).
  void mountZoneEnvironment().catch((error) => console.warn("[zone-environment]", error?.message || error));
  // Darkness and Daylight cast on an object: the question of whom they follow, on the GM's screen.
  void mountSourceFollow().catch((error) => console.warn("[source-follow]", error?.message || error));
  // Silent until the table browser's userscript says hello (public/table-rotation.user.js).
  const tableOrientationBridge = createTableOrientationBridge({ obr: OBR, subscribeItems: subscribeSceneItemChanges });
  tableOrientationBridge.mount();
  window.addEventListener("pagehide", () => tableOrientationBridge.unmount(), { once: true });
  void reconcileRoomMetadataBudget().catch((error) => {
    console.warn("[room-metadata-budget] bootstrap:", error?.message || error);
  });
  void bootstrapActorVitalsRuntime();
  void OBR.player.getRole().then((role) => {
    if (role !== "GM") return;
    mountSecondGmWarning();
    // Online room profile: remembered players go back to their characters' tokens (lot O3).
    void startRuntimeOptions().then(() => mountPlayerAssignmentMemory()).catch((error) => {
      console.warn("[player-assignment] memoria:", error?.message || error);
    });
    // UR-12 of the VTT: «Take Initiative», «Dati» and the tracker's size in the VTT's «Opzioni» (nothing on Owlbear).
    void startRuntimeOptions().then(() => {
      const unmount = mountHostOptions();
      window.addEventListener("pagehide", () => unmount(), { once: true });
    }).catch((error) => console.warn("[host-options]:", error?.message || error));
  }).catch(() => {});
  void mountEffectsMutationCoordinatorService().then(async () => {
    const hpBarsRuntime = mountHPBarsBackgroundRuntime({ service: runtimeOptionsService });
    window.addEventListener("pagehide", () => { void hpBarsRuntime.stop(); }, { once: true });
    await hpBarsRuntime.ready;
    if (await OBR.player.getRole() === "GM") {
      const sharedHpInitiative = createSharedHpInitiativeController({
        readItems: () => OBR.scene.items.getItems(), enqueueStateReducer: enqueueInitiativeStateReducer,
        subscribeItems: subscribeSceneItemChanges, getSceneEpoch: currentSceneEpoch, isCurrent: isCurrentSceneEpoch,
        reconcileFactions: async (items, sceneEpoch) => {
          const metadataPatches = planSharedHpFactions(items);
          if (!metadataPatches.length || !isCurrentSceneEpoch(sceneEpoch)) return;
          const targetIds = metadataPatches.filter(patch => patch.fields.attitude.mode !== "assert").map(patch => patch.id);
          await runEffectsMutation([{ type: "condition:reconcile-zero-hp", targetIds }], {
            metadataPatches, sceneEpoch, history: false, kind: "shared-hp-faction", targetIds,
          });
        },
      });
      await sharedHpInitiative.start();
      const unsubscribeEpoch = subscribeSceneEpoch(({ phase }) => {
        if (phase === "ready") void sharedHpInitiative.reconcile().catch(error => console.warn("[shared-hp] scene:", error));
      });
      window.addEventListener("pagehide", () => { sharedHpInitiative.stop(); unsubscribeEpoch(); }, { once: true });
      // Studio archivio attori, lotto R1b: at each scene opening the tokens whose card is older than the registry's
      // get the registry's (until now only opening their sheet did it). After the coordinator: it writes the tokens.
      const realignInitiativeCards = async () => {
        const sceneEpoch = currentSceneEpoch();
        try {
          if (!await OBR.scene.isReady() || !isCurrentSceneEpoch(sceneEpoch)) return;
          const items = await OBR.scene.items.getItems();
          await realignStaleInitiativeCards(items, { isCurrent: () => isCurrentSceneEpoch(sceneEpoch) });
        } catch (error) {
          console.warn("[initiative-card] scene realignment:", error?.message || error);
        }
      };
      void realignInitiativeCards();
      const unsubscribeCardEpoch = subscribeSceneEpoch(({ phase }) => {
        if (phase === "ready") void realignInitiativeCards();
      });
      window.addEventListener("pagehide", () => unsubscribeCardEpoch(), { once: true });
      // docs/STUDIO_POPOUT_STATBLOCK.md (D4): the stat block popouts left open open again, after a reload or when their
      // scene comes back, for the GM only.
      const reopenStatblocks = async () => {
        const sceneEpoch = currentSceneEpoch();
        try {
          if ((await OBR.player.getRole().catch(() => "")) !== "GM") return;
          if (!await OBR.scene.isReady() || !isCurrentSceneEpoch(sceneEpoch)) return;
          const items = await OBR.scene.items.getItems();
          if (isCurrentSceneEpoch(sceneEpoch)) await reopenStatblockPopouts(items);
        } catch (error) {
          console.warn("[statblock-popout] reopen:", error?.message || error);
        }
      };
      void reopenStatblocks();
      // docs/STUDIO_ORDINE_RIQUADRI.md: the background brings a clicked stat block popout to the front (GM only).
      void OBR.player.getRole().then((role) => {
        if (role !== "GM") return;
        const unsubscribeRaiser = mountStatblockPopoutRaiser();
        window.addEventListener("pagehide", () => unsubscribeRaiser?.(), { once: true });
      }).catch(() => {});
      const unsubscribeStatblockEpoch = subscribeSceneEpoch(({ phase }) => {
        if (phase === "ready") void reopenStatblocks();
      });
      window.addEventListener("pagehide", () => unsubscribeStatblockEpoch(), { once: true });
      // Lot V3 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md (C5): a token that appears in an open scene already linked to
      // its character (dragged from the library) gets the registry's card at once, as at the scene opening; until now
      // only a reload or opening its sheet did it. R1b writes only the tokens whose card is older than the registry's.
      let cardRealignTimer = null;
      const unsubscribeCardItems = subscribeSceneItemChanges((event) => {
        const appeared = (Array.isArray(event?.changedRecords) ? event.changedRecords : [])
          .some((record) => !record?.before && record?.after?.item?.layer === "CHARACTER"
            && !record.after.item.attachedTo && actorProfileIdFromItem(record.after.item));
        if (!appeared) return;
        if (cardRealignTimer !== null) clearTimeout(cardRealignTimer);
        cardRealignTimer = setTimeout(() => {
          cardRealignTimer = null;
          void realignInitiativeCards();
        }, 300);
      }, { domains: ["hp-memory-autofill", "tracker"] });
      window.addEventListener("pagehide", () => {
        unsubscribeCardItems();
        if (cardRealignTimer !== null) clearTimeout(cardRealignTimer);
      }, { once: true });
      // Archivio degli attori, lotto A6 bis: with the archive on, the scene's character tokens that have no character
      // yet are linked as at start-up (only one card for their name and image), then the linked characters take their
      // card, hit points and play state by the roads of R1b, A4 and A5. After an import every character of the scene
      // is realigned (decision H1); at a scene opening only the ones just linked, the others the registry restores
      // already (decision H2). A changed scene stops it.
      // Lot Q2 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the tokens a relink could not link (no single card for their
      // name and image), by name, image and faction; the listener below does not try them again for the same ones.
      const relinkTried = new Map();
      const relinkKey = (item) => [item.name, item.image?.url, item.metadata?.[`${ID}/meta`]?.attitude].join("\u001f");
      // Lot R3 of docs/STUDIO_RIUNIRE_IDENTITA.md: the room archive's references («Riunisci»: B merged into A).
      let mergeArchiveStore = null;
      const readMergeMap = async () => {
        let roomId = "";
        try { roomId = String(OBR.room.id || ""); } catch {}
        if (!roomId) return new Map();
        mergeArchiveStore ||= createActorArchiveStore();
        return actorIdentityMergeMap(await mergeArchiveStore.list(roomId).catch(() => []));
      };
      const relinkActorTokens = async ({ realignAll = false } = {}) => {
        const sceneEpoch = currentSceneEpoch();
        const isCurrent = () => isCurrentSceneEpoch(sceneEpoch);
        try {
          if (!actorArchiveEnabled() || !await OBR.scene.isReady() || !isCurrent()) return;
          let sceneItems = await OBR.scene.items.getItems();
          // Lot R3: the scene's tokens of an identity merged into another (in a scene not open at the merge, or on the
          // other computer, which got the reference from the server) take the one that stays, as «Riunisci» gives it to
          // the open scene's tokens; their hit points and play state follow below, as for a token just linked.
          const remapped = new Set();
          const mergeMap = await readMergeMap();
          if (mergeMap.size && isCurrent()) {
            const merged = sceneItems.filter((item) => mergeMap.has(actorProfileIdFromItem(item)));
            if (merged.length) {
              await OBR.scene.items.updateItems(merged.map((item) => item.id), (drafts) => {
                for (const draft of drafts) {
                  const into = mergeMap.get(actorProfileIdFromItem(draft));
                  if (!into) continue;
                  draft.metadata = { ...(draft.metadata || {}), [`${ID}/meta`]: actorIdentityMergedTokenMeta(draft.metadata?.[`${ID}/meta`], into) };
                  remapped.add(into);
                }
              });
              console.info("[actor-archive] rimando: token passati all'identità che resta", merged.map((item) => item.name));
              if (!isCurrent()) return;
              sceneItems = await OBR.scene.items.getItems();
            }
          }
          // Lot Q1: the hit points the memory by name holds for the tokens about to be linked, read before the link
          // (the memory reads only tokens without an identity); seeded below when the character has none.
          const legacyHPByItemId = new Map();
          for (const item of sceneItems) {
            if (item.layer !== "CHARACTER" || item.attachedTo || actorProfileIdFromItem(item) || !isLegacyActorMigrationEligible(item)) continue;
            const legacyHP = await readLegacyHPMemoryForItem(item, sceneEpoch).catch(() => null);
            if (legacyHP) legacyHPByItemId.set(item.id, legacyHP);
          }
          if (!isCurrent()) return;
          // docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md, K1: the bare tokens (dragged from Owlbear's bar, never in the
          // initiative) whose character the archive remembers as PC or ally are linked too, outside the initiative; their
          // hit points, play state and faction then come by the roads of a token just linked. Tried once each.
          const bareCandidates = sceneItems.filter((item) => isBareActorRelinkCandidate(item)
            && relinkTried.get(item.id) !== relinkKey(item));
          const remembered = bareCandidates.length ? await rememberedActorAttitudesForItems(bareCandidates) : new Map();
          if (!isCurrent()) return;
          const extraEligibleIds = bareActorRelinkIds(bareCandidates, remembered);
          const migration = await migrateInitiativeCardActorIdentities(sceneItems, { isCurrent, extraEligibleIds });
          if (!isCurrent()) return;
          const linked = new Set([...(migration.links || []).map((link) => link.actorProfileId).filter(Boolean), ...remapped]);
          // Lot Q1: with the memory by name no longer writing a token the registry can link, a character without hit
          // points in the registry takes the memory's as a seed (the oldest date), as at start-up.
          if (legacyHPByItemId.size && (migration.links || []).length) {
            const existingVitals = await actorVitalsStore.read();
            for (const link of migration.links || []) {
              const legacyHP = legacyHPByItemId.get(link.itemId);
              if (!legacyHP || !isCurrent()
                || isValidActorVitalsRecord(actorVitalsRecordFor(existingVitals, link.actorProfileId))) continue;
              await saveActorCanonicalHP(link.actorProfileId, legacyHP.hp, legacyHP.hpMax, { sceneEpoch, force: true, seed: true });
            }
            if (!isCurrent()) return;
          }
          // Lot Q2: the characters this relink tried and did not link (no single card for them) are not tried again by the
          // listener for the same name, image and faction.
          const tried = [...sceneItems.filter((item) => item.layer === "CHARACTER" && !item.attachedTo
            && !actorProfileIdFromItem(item) && isLegacyActorMigrationEligible(item)), ...bareCandidates];
          const linkedItemIds = new Set((migration.links || []).map((link) => link.itemId));
          const missed = tried.filter((item) => !linkedItemIds.has(item.id));
          for (const item of missed) relinkTried.set(item.id, relinkKey(item));
          // What the relink did, for the room tests: one line after an import, or at a scene opening that linked some.
          if (realignAll || linked.size || migration.ambiguousIds?.length) {
            console.info("[actor-archive] riaggancio", { dopoImport: realignAll, agganciati: linked.size,
              fuoriIniziativa: (migration.links || []).filter((link) => extraEligibleIds.has(link.itemId)).length,
              ambigui: migration.ambiguousIds?.length || 0 });
          }
          if (!realignAll && !linked.size) return;
          await realignInitiativeCards();
          if (!isCurrent()) return;
          // K2 (docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md): a bare token just linked takes its card as at the entry into
          // initiative (the tracker does it only for tokens in initiative), and its hit points and play state as a token
          // that appeared, so the state gives it its character's faction too.
          const bareLinks = (migration.links || []).filter((link) => extraEligibleIds.has(link.itemId));
          const bareActorIds = new Set(bareLinks.map((link) => link.actorProfileId));
          if (bareLinks.length) {
            const { registry } = await readInitiativeCardRegistry();
            for (const item of await OBR.scene.items.getItems(bareLinks.map((link) => link.itemId))) {
              if (!isCurrent()) return;
              await loadInitiativeCard(item, { hydrate: true, registry, recordHistory: false });
            }
            if (!isCurrent()) return;
            await actorVitalsStore.realignActors([...bareActorIds], sceneEpoch, { appeared: true });
            if (!isCurrent()) return;
          }
          const actorIds = (realignAll
            ? (await OBR.scene.items.getItems()).map((item) => actorProfileIdFromItem(item)).filter(Boolean)
            : [...linked]).filter((actorProfileId) => !bareActorIds.has(actorProfileId));
          if (actorIds.length) await actorVitalsStore.realignActors(actorIds, sceneEpoch);
          // After an import, for the room tests: the scene's characters, linked or not, their hit points on the token
          // and the ones the registry holds for them.
          if (realignAll && isCurrent()) {
            const registry = await actorVitalsStore.read();
            const time = (at) => (at ? new Date(at).toLocaleTimeString("it-IT") : "");
            console.info("[actor-archive] riaggancio, token della scena", (await OBR.scene.items.getItems())
              .filter((item) => item.layer === "CHARACTER" && (actorProfileIdFromItem(item) || isLegacyActorMigrationEligible(item)
                || item.metadata?.[`${ID}/meta`]?.initiativeCard))
              .map((item) => {
                const meta = item.metadata?.[`${ID}/meta`] || {};
                const id = actorProfileIdFromItem(item);
                const record = id ? registry?.actors?.[id] : null;
                return {
                  nome: item.name,
                  agganciato: !!id,
                  fazione: String(meta.attitude || ""),
                  inIniziativa: meta.inInitiative === true,
                  idSullaScheda: !!meta.initiativeCard?.actorProfileId,
                  pfToken: `${meta.hp}/${meta.hpMax}`,
                  pfRegistro: record ? `${record.hp}/${record.hpMax} ${time(record.updatedAt)}` : "-",
                };
              }));
          }
        } catch (error) {
          console.warn("[actor-archive] relink:", error?.message || error);
        }
      };
      // A token that appears in an open scene (dragged from the library) or becomes PG or ally there is linked too, at
      // once: without this it kept its asset's values (0/0 HP) until a reload (room test of S4, 28/11).
      // Lot Q2 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the relink looks at the token's state, not at one event. A token
      // is a candidate while it has no identity, until a relink found no single card for it (relinkTried, written by
      // the relink); one that loses its identity (another page's write sent back its old metadata, 29/11) is again.
      let relinkTimer = null;
      const unsubscribeRelinkItems = subscribeSceneItemChanges((event) => {
        if (!actorArchiveEnabled()) return;
        const records = Array.isArray(event?.changedRecords) ? event.changedRecords : [];
        // Lot Q0: a token in initiative that had an identity and has none now, with what else changed in the event.
        const lost = records.filter((record) => record?.after?.item && actorProfileIdFromItem(record?.before?.item)
          && !actorProfileIdFromItem(record.after.item));
        if (lost.length) {
          console.info("[actor-archive] identità persa", lost.map((record) => {
            const before = record.before.item.metadata?.[`${ID}/meta`] || {};
            const after = record.after.item.metadata?.[`${ID}/meta`] || {};
            return {
              nome: record.after.item.name,
              identitaPrima: `…${String(actorProfileIdFromItem(record.before.item)).slice(-8)}`,
              pfPrima: `${before.hp}/${before.hpMax}`,
              pfDopo: `${after.hp}/${after.hpMax}`,
              schedaDopo: !!after.initiativeCard,
              campiCambiati: [...new Set([...Object.keys(before), ...Object.keys(after)])]
                .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])),
            };
          }));
          for (const record of lost) relinkTried.delete(record.after.item.id);
        }
        const candidates = records
          .map((record) => record?.after?.item)
          .filter((item) => item?.id && item.layer === "CHARACTER" && !item.attachedTo
            && !actorProfileIdFromItem(item) && (isLegacyActorMigrationEligible(item) || isBareActorRelinkCandidate(item))
            && relinkTried.get(item.id) !== relinkKey(item));
        if (!candidates.length) return;
        if (relinkTimer !== null) clearTimeout(relinkTimer);
        relinkTimer = setTimeout(() => {
          relinkTimer = null;
          void relinkActorTokens();
        }, 300);
        // K1 (docs/STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md): a token dragged from Owlbear's bar has none of the plugin's
        // data, so its arrival carries no domain; the events that add an item are listened to as well.
      }, { filter: (event) => event?.flags?.added === true
        || ["hp-memory-autofill", "tracker"].some((domain) => event?.domains?.includes(domain)) });
      // Riallineamento a scritture finite (docs/STUDIO_VALORI_VECCHI_IN_STANZA.md, 29/11). At the entry into initiative
      // the tracker and the background write the same tokens in the same second (initiative, faction, card, link,
      // hit points, play state); Owlbear has no atomic write of one field, so some writes undo others, and a step tied
      // to one event can miss it. «Riallinea la scena», which compares the tokens with the registry, always worked.
      // So the tokens that appear or enter initiative are noted; when no write touched them for a second (at most four
      // after the first), they get what «Riallinea la scena» gives, for them alone: link, card, hit points, play state.
      // Idempotent: a token already right is not written.
      const SETTLE_QUIET_MS = 1000;
      const SETTLE_MAX_MS = 4000;
      const settling = new Map();
      let settleTimer = null;
      let settleEpoch = null;
      const runSettledRealign = async () => {
        settleTimer = null;
        const sceneEpoch = settleEpoch;
        const ids = [...settling.keys()];
        settling.clear();
        if (!ids.length || !actorArchiveEnabled() || !isCurrentSceneEpoch(sceneEpoch)) return;
        try {
          await relinkActorTokens();
          if (!isCurrentSceneEpoch(sceneEpoch)) return;
          await realignInitiativeCards();
          if (!isCurrentSceneEpoch(sceneEpoch)) return;
          const items = await OBR.scene.items.getItems(ids);
          const actorIds = [...new Set(items.map((item) => actorProfileIdFromItem(item)).filter(Boolean))];
          console.info("[actor-archive] riallineo i token appena entrati", items.map((item) => item.name));
          if (actorIds.length) await actorVitalsStore.realignActors(actorIds, sceneEpoch);
        } catch (error) {
          console.warn("[actor-archive] riallineamento a scritture finite:", error?.message || error);
        }
      };
      const scheduleSettledRealign = () => {
        if (settleTimer !== null) clearTimeout(settleTimer);
        const first = Math.min(...settling.values());
        const wait = Math.max(0, Math.min(SETTLE_QUIET_MS, first + SETTLE_MAX_MS - Date.now()));
        settleTimer = setTimeout(() => { void runSettledRealign(); }, wait);
      };
      const unsubscribeSettleItems = subscribeSceneItemChanges((event) => {
        if (!actorArchiveEnabled()) return;
        const records = Array.isArray(event?.changedRecords) ? event.changedRecords : [];
        let touched = false;
        for (const record of records) {
          const after = record?.after?.item;
          if (!after?.id || after.layer !== "CHARACTER" || after.attachedTo) continue;
          const before = record?.before?.item;
          const entered = after.metadata?.[`${ID}/meta`]?.inInitiative === true
            && before?.metadata?.[`${ID}/meta`]?.inInitiative !== true;
          if (!record.before || entered) {
            if (!settling.has(after.id)) settling.set(after.id, Date.now());
            settleEpoch = currentSceneEpoch();
            touched = true;
          } else if (settling.has(after.id)) {
            touched = true;
          }
        }
        if (touched && settling.size) scheduleSettledRealign();
      });
      const unsubscribeSettleEpoch = subscribeSceneEpoch(({ phase }) => {
        if (phase !== "unload") return;
        settling.clear();
        if (settleTimer !== null) clearTimeout(settleTimer);
        settleTimer = null;
      });
      window.addEventListener("pagehide", () => {
        unsubscribeSettleItems();
        unsubscribeSettleEpoch();
        if (settleTimer !== null) clearTimeout(settleTimer);
      }, { once: true });
      const unsubscribeRelinkEpoch = subscribeSceneEpoch(({ phase }) => {
        if (phase === "unload") relinkTried.clear();
        if (phase === "ready") void relinkActorTokens();
      });
      window.addEventListener("pagehide", () => { unsubscribeRelinkEpoch(); unsubscribeRelinkItems(); }, { once: true });
      // Archivio degli attori, lotto A3: with the archive on and a server configured in this browser (the Options),
      // the working archive and the server are kept aligned; cards that arrive realign the scene's tokens.
      const actorArchiveSync = mountActorArchiveSync({
        obr: OBR,
        // Lot R3: cards that arrive may bring a reference («Riunisci» on the other computer): the relink applies it.
        onCardsPulled: () => relinkActorTokens().then(realignInitiativeCards),
        // Lot A4: hit points that arrive realign the scene's tokens of those characters, by the scene opening's road.
        onVitalsPulled: (actorProfileIds) => actorVitalsStore.realignActors(actorProfileIds),
        // Lot A5: the play state comes by the same road, right after the hit points.
        onStatePulled: (actorProfileIds) => actorVitalsStore.realignActors(actorProfileIds),
        // Lot A6 bis (decision H1): a file imported from the Options relinks the open scene at once.
        onImported: () => relinkActorTokens({ realignAll: true }),
        // «Salva gli attori della scena» (docs/STUDIO_SALVA_ATTORI_SCENA.md, SA2): relink (no new identity), then the
        // cards missing or older in the registry, hit points and play state as seeds for the characters without them, and
        // the registry's hit points the archive lacks. Never over a newer value; the tokens are not written.
        onSaveScene: async () => {
          const sceneEpoch = currentSceneEpoch();
          if (!actorArchiveEnabled() || !await OBR.scene.isReady()) throw new Error("Apri una scena con l'archivio acceso.");
          await relinkActorTokens();
          if (!isCurrentSceneEpoch(sceneEpoch)) throw new Error("La scena è cambiata: riprova.");
          const roomId = String(OBR.room.id || "");
          mergeArchiveStore ||= createActorArchiveStore();
          const [items, { registry: cardRegistry }, vitalsRegistry, archiveRecords] = await Promise.all([
            OBR.scene.items.getItems(),
            readInitiativeCardRegistry(),
            actorVitalsStore.read(),
            mergeArchiveStore.list(roomId),
          ]);
          const plan = actorSceneSavePlan({ items, cardRegistry, vitalsRegistry, archiveRecords });
          const cards = await saveSceneCardsToRegistry(plan.cardWrites);
          for (const seed of plan.hpSeeds) {
            await saveActorCanonicalHP(seed.actorProfileId, seed.hp, seed.hpMax, { sceneEpoch, force: true, seed: true });
          }
          for (const entry of plan.vitalsToArchive) {
            await mergeArchiveStore.writeSection(roomId, "actor", entry.actorProfileId, "vitals", entry.record);
          }
          for (const seed of plan.stateSeeds) {
            await mergeArchiveStore.writeSection(roomId, "actor", seed.actorProfileId, "state", seed.state);
          }
          console.info("[actor-archive] attori della scena salvati", { personaggi: plan.characters.length, schede: cards,
            semiPF: plan.hpSeeds.length, semiStato: plan.stateSeeds.length, pfNellArchivio: plan.vitalsToArchive.length,
            senzaScheda: plan.noCard, conPiuSchede: plan.ambiguous });
          return { characters: plan.characters.length, cards, hpSeeds: plan.hpSeeds.length, stateSeeds: plan.stateSeeds.length,
            vitalsToArchive: plan.vitalsToArchive.length, noCard: plan.noCard, ambiguous: plan.ambiguous };
        },
        subscribeSceneReady: (listener) => subscribeSceneEpoch(({ phase }) => { if (phase === "ready") listener(); }),
      });
      const unmountImageRelink = mountImageRelink({ obr: OBR, sync: actorArchiveSync.syncNow });
      window.addEventListener("pagehide", () => { unmountImageRelink(); actorArchiveSync.stop(); }, { once: true });
      // La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md, lot L5): with the library on in this browser and the
      // archive's server configured, the monsters' stat blocks follow the GM on every computer. Scene and tokens untouched.
      const contentLibrarySync = mountContentLibrarySync({ obr: OBR });
      window.addEventListener("pagehide", () => contentLibrarySync.stop(), { once: true });
      // Lot A5: the play state of the restored tokens goes to the archive while the scene lasts (archive on only).
      const stopCompanions=mountCompanionSync({
        subscribeItems:subscribeSceneItemChanges,subscribeEpoch:subscribeSceneEpoch,
        getItems:epoch=>{
          const snapshot=readSceneItemsSnapshot(epoch);
          return snapshot.complete?snapshot.items:OBR.scene.items.getItems();
        },current:currentSceneEpoch,isCurrent:isCurrentSceneEpoch,
        sync:async(id,epoch)=>(await import("./classFeatureRuntime.js")).syncRangerCompanion(id,epoch),
      });
      window.addEventListener("pagehide",stopCompanions,{once:true});
      const unmountActorState = mountActorStateArchive();
      window.addEventListener("pagehide", () => unmountActorState(), { once: true });
    }
    // L6-6 of the VTT: the decorations' look from the Options, in every window (nobody reads it on Owlbear).
    setDecorationLook(runtimeOptionsService.get(selectMapDecorationLook));
    runtimeOptionsService.subscribe(selectMapDecorationLook, (look) => { setDecorationLook(look); }, { emitCurrent: false });
    await Promise.all(optionalRuntimes.map(([selector, lifecycle]) => (
      bindOptionalRuntimeOption({
        service: runtimeOptionsService,
        selector,
        lifecycle,
      }).ready
    )));
    // DG-2 of the VTT, then DG-D1 revised (11/12): the centre «Dati» opens from the Options, not from the column.
    await removeDataCenterTool().catch((error) => {
      console.warn("[data-center] tool bootstrap:", error?.message || error);
    });
    void import("./adventure/open.js").then(({ mountAdventure }) => mountAdventure()).catch(() => {
      console.warn("[avventura] Strumento non disponibile.");
    });
    // Registra Undo per ultimo tra i tool custom dell'estensione,
    // così Owlbear lo colloca in fondo alla sezione dei tool custom.
    await mountCardPeekTool().catch((error) => {
      console.warn("[card-peek] tool bootstrap:", error?.message || error);
    });
    await mountHistoryUndoTool().catch((error) => {
      console.warn("[history] host Undo tool bootstrap:", error?.message || error);
    });
    // F3-D10 of the VTT: in the VTT the GM's Ctrl+Z reaches Take Initiative's undo too (on Owlbear nothing mounts).
    void mountVttUndoOffer().catch((error) => {
      console.warn("[history] Ctrl+Z del VTT:", error?.message || error);
    });
    // L6-5 of the VTT: the old derived items of a campaign imported from Owlbear, taken away (on Owlbear nothing mounts).
    void mountDerivedItemsSweep().catch((error) => {
      console.warn("[derived-items]", error?.message || error);
    });
    // UI-16 of the VTT: what the GM may copy there (on Owlbear nothing mounts).
    void mountVttCopyRule().catch((error) => {
      console.warn("[copia] regola del VTT:", error?.message || error);
    });
    // ME-3 of the VTT: the answer to a token taking a link between floors (on Owlbear nothing mounts).
    void mountFloorTransfer().catch((error) => {
      console.warn("[piani] passaggio del VTT:", error?.message || error);
    });
    // DG-5b of the VTT: the monsters of «Dati» for its Dock (on Owlbear nothing mounts).
    void import("./monsterModelService.js").then(({ mountMonsterModelService }) => mountMonsterModelService()).catch((error) => {
      console.warn("[mostri] servizio del VTT:", error?.message || error);
    });
    // FQ-2 of the VTT: the arrows of the elevation on a flying token (on Owlbear nothing mounts).
    void mountElevationArrows().catch((error) => {
      console.warn("[quota] freccette del VTT:", error?.message || error);
    });
    void mountSpellPush().catch(error => console.warn("[spinta]",error));
    // SB-1 of the VTT: a monster's stat block with the middle click on its token (on Owlbear nothing mounts).
    void mountStatblockInspect().catch((error) => {
      console.warn("[statblock-popout] clic centrale del VTT:", error?.message || error);
    });
    void mountSpellAuraController();
    void mountClassFeatureAuraController();
    void mountCustomAuraController();
    void mountStaticSpellZoneController();
    void mountEffectSaveReminderController();
    void mountClassFeatureReminderController();
    void mountPreparedSpellResolutionController();
    void mountCallLightningTurnPromptController();
    void mountCompulsionMovementReminderController();
    // Trasformazioni, lotto W4b: the token's size follows its form (decision G36).
    void mountTransformationTokenSizeController();
    void mountPcAttackTurnController();
    void mountBossCollapseController();
  }).catch((error) => {
    console.warn("[background] bootstrap:", error?.message || error);
  });
});
