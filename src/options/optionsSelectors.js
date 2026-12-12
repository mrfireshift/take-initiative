import { cloneOptionsValue } from "./optionsNormalize.js";

function resolved(options) {
  if (!options || typeof options !== "object" || !options.local || !options.shared) {
    throw new TypeError("options selector requires a resolved options snapshot");
  }
  return options;
}

function clone(value) {
  return cloneOptionsValue(value);
}

export function selectResolvedOptions(options) {
  return clone(resolved(options));
}

export function selectTrackerLayout(options) {
  return resolved(options).local.tracker.layout;
}

export function selectFollowActiveTurn(options) {
  return resolved(options).local.tracker.followActiveTurn;
}

// GM's tracker scale on this browser (local option); players use selectPlayerTrackerScale.
export function selectGmTrackerScale(options) {
  return resolved(options).local.tracker.scale;
}

export function selectToolbarPreset(options) {
  return resolved(options).local.tracker.toolbarPreset;
}

export function selectEffectsDisplayMode(options) {
  return resolved(options).shared.uiSync.effectsDisplayMode;
}

export function selectEffectSummaryPartsEnabled(options) {
  return resolved(options).shared.uiSync.showEffectSummaryParts;
}

export function selectClocksCompact(options) {
  return resolved(options).local.windows.clocksCompact;
}

export function selectPcAttackAutoOpen(options) {
  return resolved(options).local.windows.pcAttackAutoOpen;
}

// The monsters' switch: its own value once touched, else the characters' one.
export function selectPcAttackAutoOpenMonsters(options) {
  const windows = resolved(options).local.windows;
  return typeof windows.pcAttackAutoOpenMonsters === "boolean" ? windows.pcAttackAutoOpenMonsters : windows.pcAttackAutoOpen;
}

// The Console Boss's switch: its own value once touched, else the monsters' one.
export function selectBossConsoleAutoOpen(options) {
  const windows = resolved(options).local.windows;
  return typeof windows.bossConsoleAutoOpen === "boolean" ? windows.bossConsoleAutoOpen : selectPcAttackAutoOpenMonsters(options);
}

// The 5eTools archive's data folder this browser uses, or "" (attacchi dei mostri, fase 3).
export function selectFiveToolsArchive(options) {
  return resolved(options).local.tools.fiveToolsArchive || "";
}

// The 5eTools token images' folder this browser uses, or "" (attacchi dei mostri, fase 4, lotto 3).
// Whether this browser imports the 2024 stat blocks (fase 3, lotto 6).
export function selectFiveTools2024(options) {
  return resolved(options).local.tools.fiveTools2024 === true;
}

export function selectFiveToolsImages(options) {
  return resolved(options).local.tools.fiveToolsImages || "";
}

export function selectDistance3dToolEnabled(options) {
  return resolved(options).local.tools.distance3d;
}

export function selectReferenceToolEnabled(options) {
  return resolved(options).local.tools.reference;
}

export function selectCombatLogEnabled(options) {
  return resolved(options).local.runtime.combatLog;
}

export function selectPlayerHpPolicy(options) {
  return clone(resolved(options).shared.playerView.hp);
}

export function selectPlayerHpVisibility(options, { surface, attitude } = {}) {
  const policy = resolved(options).shared.playerView.hp;
  const surfaceKey = ["trackerClassic", "trackerCompact", "map"].includes(surface)
    ? surface
    : "trackerClassic";
  const attitudeKey = ["pc", "ally", "neutral", "enemy"].includes(attitude)
    ? attitude
    : "enemy";
  return policy[surfaceKey][attitudeKey];
}

export function selectPlayerEffectsPolicy(options) {
  return clone(resolved(options).shared.playerView.effects);
}

export function selectPlayerReminderPolicy(options) {
  return clone(resolved(options).shared.playerView.reminders);
}

export function selectPlayerBossDetails(options) {
  return resolved(options).shared.playerView.bossDetails;
}

export function selectTurnPopupEnabled(options) {
  return resolved(options).shared.turn.popup;
}

export function selectDirectReminderResolution(options) {
  return resolved(options).shared.turn.directReminderResolution;
}

export function selectMovementReminderEnabled(options) {
  return resolved(options).shared.turn.movementReminder;
}

export function selectMapHpBarsEnabled(options) {
  return resolved(options).shared.map.hpBars;
}

export function selectMapEffectLabelsEnabled(options) {
  return resolved(options).shared.map.effectLabels;
}

export function selectActiveTurnLabelEnabled(options) {
  return resolved(options).shared.map.activeTurnLabel;
}

export function selectElevationLabelsEnabled(options) {
  return resolved(options).shared.map.elevationLabels;
}

// L6-6 of the VTT (F5-D29 (b)): how the decorations look.
export function selectMapDecorationLook(options) {
  return clone(resolved(options).shared.map.look);
}

export function selectClocksToolEnabled(options) {
  return resolved(options).shared.tools.clocks;
}

export function selectKnownFactionAssignmentEnabled(options) {
  return resolved(options).shared.automation.knownFactionAssignment;
}

export function selectEmbersAnimationsEnabled(options) {
  const value = resolved(options);
  // Online profile: a player may turn them off on their own screen (menu «Schermo»). The Table profile reads the room only.
  if (value.shared.profile === "online" && value.local.runtime.playerAnimations === false) return false;
  return value.shared.integrations.embersAnimations;
}

export function selectTrackerOpenSyncEnabled(options) {
  return resolved(options).shared.uiSync.trackerOpen;
}

export function selectTrackerPlacementSyncEnabled(options) {
  const value = resolved(options);
  // Online profile (lot O5): every player keeps their own tracker view and place; the room switch is the table's.
  if (value.shared.profile === "online") return false;
  return value.shared.uiSync.trackerPlacement;
}

export function selectPlayerTrackerScale(options) {
  const value = resolved(options);
  // Online profile: a player's own size (menu «Schermo»), else 100% (lot O5): the room's size is the table screen's,
  // read from a distance. The Table profile reads the room only.
  if (value.shared.profile === "online") return value.local.tracker.playerScale ?? 1;
  return value.shared.playerView.trackerScale;
}

// The room profile (audit online): only "online" changes what the players' screens do; "table" is the default.
export function selectOnlineRoomProfile(options) {
  return resolved(options).shared.profile === "online";
}

// TD-D14 (a) of the VTT: the play mode the VTT's campaign decides ("table" | "online"), or null where the options do.
export function selectRoomProfileFromHost(options) {
  return resolved(options).source.profileFromHost ?? null;
}

// A player's own Segui, read only in the Online profile.
export function selectPlayerFollowActiveTurn(options) {
  return resolved(options).local.tracker.playerFollowActiveTurn;
}

// The menu «Schermo» of a player: their own choices as stored in this browser.
export function selectPlayerScreenPreferences(options) {
  const value = resolved(options);
  return {
    follow: value.local.tracker.playerFollowActiveTurn === true,
    scale: value.local.tracker.playerScale,
    animations: value.local.runtime.playerAnimations !== false,
    remindersMineOnly: value.local.runtime.playerRemindersMineOnly === true,
  };
}

// «Promemoria: solo i miei» (menu «Schermo»), read only in the Online profile.
export function selectPlayerRemindersMineOnly(options) {
  const value = resolved(options);
  return value.shared.profile === "online" && value.local.runtime.playerRemindersMineOnly === true;
}

export function selectSceneOverriddenPaths(options) {
  return [...resolved(options).source.overriddenPaths];
}

export function selectOptionsRevision(options) {
  const value = resolved(options).source;
  return {
    roomUpdatedAt: Number(value.room?.updatedAt) || 0,
    sceneUpdatedAt: Number(value.scene?.updatedAt) || 0,
  };
}

export function selectTrackerProjectionPolicy(options) {
  const value = resolved(options).shared.playerView;
  // Lot L4 of the tracker UI study: the death saves on a PC's card follow the players' death-save notices.
  const deathSaves = value.reminders?.visibility !== "hidden" && value.reminders?.showDeathSaves !== false;
  return clone({ hp: value.hp, effects: value.effects, bossDetails: value.bossDetails, deathSaves });
}

export function selectReminderProjectionPolicy(options) {
  const value = resolved(options);
  return clone({
    player: value.shared.playerView.reminders,
    popup: value.shared.turn.popup,
    directResolution: value.shared.turn.directReminderResolution,
  });
}

function panelSceneEntry(options, path, roomValue) {
  const entry = resolved(options).source.scene?.overrides?.[path];
  return entry?.mode === "override"
    ? { mode: "override", value: clone(entry.value) }
    : { mode: "inherit", value: clone(roomValue) };
}

export function selectOptionsPanelModel(options) {
  const value = resolved(options);
  const room = value.source.room;
  if (!room || typeof room !== "object") {
    throw new TypeError("options panel selector requires normalized scope sources");
  }
  return clone({
    local: {
      layout: value.local.tracker.layout,
      followActiveTurn: value.local.tracker.followActiveTurn,
      trackerScale: value.local.tracker.scale,
      combatLog: value.local.runtime.combatLog,
      pcAttackAutoOpen: value.local.windows.pcAttackAutoOpen,
      pcAttackAutoOpenMonsters: value.local.windows.pcAttackAutoOpenMonsters,
      bossConsoleAutoOpen: value.local.windows.bossConsoleAutoOpen,
      fiveToolsArchive: value.local.tools.fiveToolsArchive || "",
      fiveToolsImages: value.local.tools.fiveToolsImages || "",
      fiveTools2024: value.local.tools.fiveTools2024 === true,
    },
    room: {
      profile: room.profile,
      trackerOpen: room.uiSync.trackerOpen,
      trackerPlacement: room.uiSync.trackerPlacement,
      trackerScale: room.playerView.trackerScale,
      knownFactionAssignment: room.automation.knownFactionAssignment,
      embersAnimations: room.integrations.embersAnimations,
      hp: room.playerView.hp,
      effects: room.playerView.effects,
      reminders: room.playerView.reminders,
      popup: room.turn.popup,
      directResolution: room.turn.directReminderResolution,
      movementReminder: room.turn.movementReminder,
      activeTurnLabel: room.map.activeTurnLabel,
      summaryParts: room.uiSync.showEffectSummaryParts,
      look: room.map.look,
    },
    scene: {
      hp: panelSceneEntry(value, "playerView.hp", room.playerView.hp),
      effects: panelSceneEntry(value, "playerView.effects", room.playerView.effects),
      reminders: panelSceneEntry(value, "playerView.reminders", room.playerView.reminders),
      popup: panelSceneEntry(value, "turn.popup", room.turn.popup),
      directResolution: panelSceneEntry(
        value,
        "turn.directReminderResolution",
        room.turn.directReminderResolution,
      ),
      movementReminder: panelSceneEntry(
        value,
        "turn.movementReminder",
        room.turn.movementReminder,
      ),
      activeTurnLabel: panelSceneEntry(
        value,
        "map.activeTurnLabel",
        room.map.activeTurnLabel,
      ),
      summaryParts: panelSceneEntry(
        value,
        "uiSync.showEffectSummaryParts",
        room.uiSync.showEffectSummaryParts,
      ),
    },
  });
}

// The dice style of this browser in the Online dice tray.
export function selectDiceStyle(options) {
  return resolved(options).local.tools.diceStyle;
}

// TD-10 of the VTT: whether the dice roll on the map in this browser (where the host has a dice board).
export function selectDiceBoardEnabled(options) {
  return resolved(options).local.tools.diceBoard !== false;
}

// The dice's impact sounds in this browser (lot D-5).
export function selectDiceSoundsEnabled(options) {
  return resolved(options).local.tools.diceSounds !== false;
}
