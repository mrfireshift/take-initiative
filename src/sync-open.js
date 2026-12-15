import OBR from "@owlbear-rodeo/sdk";
import { onTableOpenChange, tableOpen, tableScreen } from "#platform";
import { ID } from "./constants.js";
import {
  TRACKER_LAYOUT_CHANNEL,
  TRACKER_LAYOUT_COMPACT,
  getTrackerLayout,
  isTrackerPopoverOpen,
  markTrackerPopoverClosed,
  moveClassicTrackerPopover,
  moveCompactTrackerPopover,
  openTrackerPopover,
  readSharedTrackerView,
  resetCompactTrackerPopoverPosition,
  setTrackerPopoverOpen,
  storeSharedTrackerView,
  toggleClassicTrackerSide,
} from "./trackerPopover.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import {
  selectTrackerLayout,
  selectGmTrackerScale,
  selectOnlineRoomProfile,
  selectPlayerTrackerScale,
  selectTrackerOpenSyncEnabled,
  selectTrackerPlacementSyncEnabled,
} from "./options/optionsSelectors.js";
import { METADATA_OWNERSHIP, writeRoomMetadataKey } from "./metadataKeyScoped.js";
import {
  combatStarted,
  keepsTrackerDismissed,
  readTrackerDismissal,
  writeTrackerDismissal,
} from "./trackerDismissalCore.js";

const UI_KEY = `${ID}/ui`;

if (!window.__TBP_SYNC_OPEN_MOUNTED) {
  window.__TBP_SYNC_OPEN_MOUNTED = true;

  OBR.onReady(async () => {
    // A new Owlbear page has no tracker open, but the flag its page stored can still say "open" (Owlbear closed or
    // reloaded with the tracker on screen). On the table screen the tracker then never reopened after F5; on the GM's
    // the icon's first click "closed" the missing tracker. OBR does not answer in time for a popover that does not
    // exist, so the flag is cleared without a probe, before anything can open the tracker.
    markTrackerPopoverClosed();

    let role = "";
    // UR-D13: presence permits the GM to publish. Only the projection can adopt that view online.
    const placementEnabled = (options) => selectTrackerPlacementSyncEnabled(
      options, role === "GM" ? tableOpen() === true : tableScreen() !== null,
    );

    // GM -> players: the GM's tracker view (layout, side, positions) in the shared UI record, merged with the
    // open state. Written only when the GM changes it, and only when it differs from the shared one.
    const publishTrackerView = async () => {
      if (role !== "GM" || !runtimeOptionsService.get(placementEnabled)) return;
      const view = await readSharedTrackerView();
      const metadata = await OBR.room.getMetadata();
      const current = metadata?.[UI_KEY] && typeof metadata[UI_KEY] === "object" ? metadata[UI_KEY] : {};
      if (JSON.stringify(current.view) === JSON.stringify(view)) return;
      await writeRoomMetadataKey(OBR.room, METADATA_OWNERSHIP.SHARED_UI, { ...current, view }, { runtime: "sync-open" });
    };
    const afterLocalChange = (work) => {
      void Promise.resolve(work).then(() => publishTrackerView()).catch((error) => {
        console.warn("[tracker-sync] vista del GM non pubblicata:", error?.message || error);
      });
    };

    OBR.broadcast.onMessage(TRACKER_LAYOUT_CHANNEL, (event) => {
      if (event?.data?.type === "tracker-layout-change") {
        afterLocalChange(setTrackerPopoverOpen(true, { refresh: true }));
      } else if (event?.data?.type === "tracker-position-change") {
        // The handle moves whichever layout is shown: the compact bar or the extended tracker.
        afterLocalChange(getTrackerLayout() === TRACKER_LAYOUT_COMPACT
          ? moveCompactTrackerPopover(event.data.deltaX, event.data.deltaY)
          : moveClassicTrackerPopover(event.data.deltaX, event.data.deltaY));
      } else if (event?.data?.type === "tracker-position-reset") {
        afterLocalChange(resetCompactTrackerPopoverPosition());
      } else if (event?.data?.type === "tracker-side-toggle") {
        afterLocalChange(toggleClassicTrackerSide());
      }
    });

    await startRuntimeOptions().catch(() => {});
    role = await OBR.player.getRole().catch(() => "PLAYER");

    // Players: the GM's view first (stored on this screen, redrawn only when it changed), then the open state.
    // Room metadata changes often: an unchanged view never reopens or redraws the tracker.
    const applySharedState = async (metadata) => {
      const state = metadata?.[UI_KEY];
      if (!state || role === "GM") return;
      let redraw = false;
      // A new position, side or scale moves the open tracker in place; a new layout (extended/compact) is a new page.
      let layoutChanged = false;
      if (state.view && runtimeOptionsService.get(placementEnabled)) {
        const result = await storeSharedTrackerView(state.view);
        layoutChanged = !!result.layoutChanged || (!!result.layout && runtimeOptionsService.get(selectTrackerLayout) !== result.layout);
        if (layoutChanged) {
          // The tracker page reads its layout from the local options too.
          await runtimeOptionsService.updateLocal((current) => ({
            ...current,
            tracker: { ...current.tracker, layout: result.layout },
          })).catch((error) => console.warn("[tracker-sync] layout locale non salvato:", error?.message || error));
        }
        redraw = result.changed || layoutChanged;
      }
      const redrawOptions = layoutChanged ? { refresh: true } : { reposition: true };
      if (runtimeOptionsService.get(selectTrackerOpenSyncEnabled)) {
        // Online room profile only (audit online, O2a): a tracker the player closed stays closed until the GM opens
        // it again. The Table profile never reads the closing: the table screen follows the GM as always.
        const online = runtimeOptionsService.get(selectOnlineRoomProfile);
        const dismissed = online && keepsTrackerDismissed({ online, dismissal: readTrackerDismissal(), sharedUi: state });
        if (online && !dismissed && state.open) writeTrackerDismissal(null);
        if (state.open && redraw && isTrackerPopoverOpen()) await openTrackerPopover(redrawOptions);
        else if (!dismissed) await setTrackerPopoverOpen(!!state.open);
      } else if (redraw && isTrackerPopoverOpen()) {
        await openTrackerPopover(redrawOptions);
      }
    };
    // One application at a time: bursts of room metadata changes never redraw twice in parallel.
    let applying = Promise.resolve();
    const applyTrackerOpenState = (metadata) => {
      applying = applying.then(() => applySharedState(metadata)).catch((error) => {
        console.warn("[tracker-sync] stato del GM non applicato:", error?.message || error);
      });
      return applying;
    };

    OBR.room.onMetadataChange((metadata) => {
      void applyTrackerOpenState(metadata);
    });

    runtimeOptionsService.subscribe(selectTrackerOpenSyncEnabled, (enabled) => {
      if (!enabled || role === "GM") return;
      void OBR.room.getMetadata().then(applyTrackerOpenState).catch(() => {});
    }, { emitCurrent: false });
    // Turning the layout and position sync on: the GM publishes, the players follow.
    runtimeOptionsService.subscribe(placementEnabled, (enabled) => {
      if (!enabled) return;
      if (role === "GM") afterLocalChange();
      else void OBR.room.getMetadata().then(applyTrackerOpenState).catch(() => {});
    }, { emitCurrent: false });

    // Players' table screen: a new tracker scale redraws the open tracker at the new size.
    runtimeOptionsService.subscribe(selectPlayerTrackerScale, () => {
      if (role !== "PLAYER" || !isTrackerPopoverOpen()) return;
      void setTrackerPopoverOpen(true, { reposition: true });
    }, { emitCurrent: false });
    // The GM's screen: a new local tracker scale (this browser) redraws the open tracker at the new size.
    runtimeOptionsService.subscribe(selectGmTrackerScale, () => {
      if (role !== "GM" || !isTrackerPopoverOpen()) return;
      void setTrackerPopoverOpen(true, { reposition: true });
    }, { emitCurrent: false });

    if (role === "GM") {
      // The GM may have moved the tracker while the projection was closed.
      const stop = onTableOpenChange((open) => {
        if (open) afterLocalChange();
      });
      window.addEventListener?.("pagehide", stop, { once: true });
      // A previous session may have left another layout in the room.
      await publishTrackerView().catch(() => {});
      return;
    }

    // Online room profile: a new combat (the initiative order going from empty to not empty) forgets the player's
    // closing and reopens the GM's open tracker. Not listened to in the Table profile.
    let unsubscribeCombatStart = null;
    let previousOrderLength = null;
    runtimeOptionsService.subscribe(selectOnlineRoomProfile, (online) => {
      if (!online) {
        unsubscribeCombatStart?.();
        unsubscribeCombatStart = null;
        previousOrderLength = null;
        return;
      }
      if (unsubscribeCombatStart) return;
      unsubscribeCombatStart = OBR.scene.onMetadataChange((sceneMetadata) => {
        const order = sceneMetadata?.[`${ID}/state`]?.order;
        const orderLength = Array.isArray(order) ? order.length : 0;
        const started = combatStarted(previousOrderLength, orderLength);
        previousOrderLength = orderLength;
        if (!started || !readTrackerDismissal()) return;
        writeTrackerDismissal(null);
        void OBR.room.getMetadata().then(applyTrackerOpenState).catch(() => {});
      });
    });
    const metadata = await OBR.room.getMetadata();
    await applyTrackerOpenState(metadata);
  });
}
