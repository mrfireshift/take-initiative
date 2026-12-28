// Who reads and who writes Take Initiative's shared data when players connect to the VTT from home (F4-D10 of the VTT's
// docs/PIANO_FASE_4B.md; first version from the census of lot F4-6, outcome in that plan). Data only: the VTT's server
// reads it (lot F4-11, contract «recipientFilters») and sends each player only what the rules leave; Owlbear has no
// server of ours, so there the trust of today stays (a declared difference, D6 of the VTT). Nothing in the core imports
// it: the pages keep projecting for the player in the browser as they do on Owlbear.
//
// Before these rules, the VTT's own filters (F4-10) already keep from a player the hidden items (`visible: false`) and
// what is attached to them, the scenes not active, the GM's library. The rules below apply to what is left.
//
// Readers and writers:
// - "all": every window;
// - "gm": the GM only (the table window reads like the GM, F4-D12; it writes like a player without tokens);
// - "owner": the GM and the player who owns the token (`assignedPlayer.id` in the token's meta, else `createdUserId`;
//   Take Initiative writes both when the GM assigns a character, src/playerAssignmentWriter.js);
// - "self": the GM and the player whose own entry it is (player metadata);
// - { reduce }: the GM and the owner read it whole; the other players read only the fields listed, each with its rule.
//
// A field `policy` names the room option that decides it (`${ID}/options-room`, src/options/optionsDefaults.js), so the
// server leaves a player what the GM's «Cosa vedono i giocatori» already shows in the browser, no more.
//
// Channels: `send` is who may send on it (a player's message on a "gm" channel is dropped), `deliver` who receives it.
// Channels Take Initiative sends only LOCAL (inside one window) never reach the server and are not listed.
import { ID } from "../../constants.js";

export const RECIPIENT_RULES_VERSION = 1;

const META = `${ID}/meta`;

// F4-D16 (a): what each mode of «Cosa vedono i giocatori» leaves of a creature's HP; the widest mode of its attitude
// among the surfaces wins (exact > bar > status > hidden).
const HP_MODES = Object.freeze({
  surfaces: Object.freeze(["trackerClassic", "trackerCompact", "map"]),
  order: Object.freeze(["exact", "bar", "status", "hidden"]),
  exact: "true",
  bar: "proportion100",
  status: "proportion100",
  hidden: "downOrNot",
});

// What a player who does not own a token reads of its `${ID}/meta`.
const TOKEN_META_REDUCED = Object.freeze({
  // The tracker, the order and the map need these for every visible creature.
  keep: Object.freeze([
    "inInitiative", "initiative", "initTouched", "attitude", "epic", "assignedPlayer", "elevation", "climbing",
    // Visual residue, scoped to an otherwise visible source, with no combat data.
    "vfxGround",
    "tableSide", "sharedHpSourceId", "sharedHpTrackerVisibility", "sharedHpExcludeFromInitiative",
  ]),
  // Kept, cut down by a room option, as optionsProjection.js does in the browser.
  byPolicy: Object.freeze({
    // The dead or KO mark and the «bar» and «status» modes are computed from these in the player's tracker
    // (src/trackerVitalStateCore.js, src/options/optionsProjection.js). F4-D16 (a): by the creature's attitude, the
    // widest mode among trackerClassic, trackerCompact and map: «exact» the true HP; «bar» or «status» the HP as a
    // proportion of 100 (hpMax 100); «hidden» only down or not (hp 0 or 1 of 1). The temporary HP only with «exact».
    hp: Object.freeze({ policy: "playerView.hp", modes: HP_MODES }),
    hpMax: Object.freeze({ policy: "playerView.hp", modes: HP_MODES }),
    tempHp: Object.freeze({ policy: "playerView.hp", onlyMode: "exact" }),
    // The instances marked `mechanics.gmOnly` never; the rest by the effects' policy.
    conditions: Object.freeze({ policy: "playerView.effects.conditions", dropGmOnly: true }),
    [`${ID}/spells`]: Object.freeze({ policy: "playerView.effects.spells" }),
    [`${ID}/concentration`]: Object.freeze({ policy: "playerView.effects.concentration" }),
    // Off when the reminders are hidden or the death saves are not shown (selectTrackerProjectionPolicy).
    deathSaves: Object.freeze({ policy: "playerView.reminders.showDeathSaves" }),
    legendary: Object.freeze({ policy: "playerView.bossDetails" }),
    legendaryResistances: Object.freeze({ policy: "playerView.bossDetails" }),
    paragon: Object.freeze({ policy: "playerView.bossDetails" }),
    // The tracker reads the class build of every entry for the class features' condition dice: only for characters
    // and allies, never a monster's card.
    initiativeCard: Object.freeze({ keepFields: Object.freeze(["characterBuild"]), onlyAttitudes: Object.freeze(["pc", "ally"]) }),
  }),
  // Everything else is the GM's: the monster's card (AC, saves, attacks, statblock reference, notes), the boss's state,
  // the auras, the resources, the reminders' answers, the transformation, the shared pool.
});

// Item metadata keys. The item itself follows the VTT's filters; the key, these rules.
export const ITEM_KEYS = Object.freeze({
  [META]: Object.freeze({
    read: Object.freeze({ reduce: TOKEN_META_REDUCED }),
    // The GM writes it all. The owner of a character writes only its height («Imposta quota…»); the host sends only the
    // fields that changed (diffOps), so a player's copy without the reduced fields never erases them.
    write: Object.freeze({ gm: "all", owner: Object.freeze(["elevation", "climbing"]) }),
  }),
  // Attachments drawn by the GM's window: they follow their token (a hidden token's bar and text never leave).
  [`${ID}/hpbar`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/hptext`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/activeTurnLabel`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/elevationLabelOf`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/elevationLabelLayout`]: Object.freeze({ read: "all", write: "gm" }),
  // Areas, zones and auras on the map.
  [`${ID}/aoeArea`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/spellStaticZone`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/spellZoneHover`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/spellAura`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/classFeatureAura`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/customAura`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/spellBoardToken`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/embersZoneVisual`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/dancingLightsVisual`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/lightVisual`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/arcaneGateVisual`]: Object.freeze({ read: "all", write: "gm" }),
  // The boss's marks, once drawn on the map.
  [`${ID}/bossSeam`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/bossCollapse`]: Object.freeze({ read: "all", write: "gm" }),
  // Keys of the evolutive study (§12.2 of the VTT's docs/STUDIO_FUNZIONALITA_EVOLUTIVE.md), declared before they exist:
  // regions and pins carry traps and secrets.
  [`${ID}/region`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/pin`]: Object.freeze({ read: "gm", write: "gm" }),
});

// Scene metadata keys.
export const SCENE_KEYS = Object.freeze({
  // The order holds the ids of hidden creatures too: opaque ids, and the player's tracker keeps the last visible card
  // lit on a hidden creature's turn with them. Known limit: a player can count the hidden creatures in the order.
  // A hidden creature's extra initiatives (a paragon's) never reach the player, nor the groups already rolled, whose
  // names may name a hidden creature (the VTT's F4-15, contract 1.17's `seen`).
  [`${ID}/state`]: Object.freeze({
    read: Object.freeze({ reduce: Object.freeze({ onlySeenKeys: Object.freeze(["paragonInits"]), drop: Object.freeze(["seededGroups"]) }) }),
    write: "gm",
  }),
  // Only the clocks the GM shows (`visible: true`); «Solo GM» clocks never.
  [`${ID}/clocks`]: Object.freeze({ read: Object.freeze({ reduce: Object.freeze({ listField: "clocks", onlyWhere: Object.freeze({ visible: true }) }) }), write: "gm" }),
  [`${ID}/options-scene`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/history`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/effects-recovery-v1`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/combat-log-state`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/encounter`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/encounters`]: Object.freeze({ read: "gm", write: "gm" }),
});

// Room metadata keys.
export const ROOM_KEYS = Object.freeze({
  [`${ID}/options-room`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/ui`]: Object.freeze({ read: "all", write: "gm" }),
  [`${ID}/speed-check-control`]: Object.freeze({ read: "all", write: "gm" }),
  // The cards by name hold the monsters' stat blocks: the player's own sheet reads its token instead (F4-11 checks it).
  [`${ID}/initiativeCards`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/hpMemory`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/actorVitals`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/factionRegistry`]: Object.freeze({ read: "gm", write: "gm" }),
  [`${ID}/playerAssignments`]: Object.freeze({ read: "gm", write: "gm" }),
});

// Player metadata keys.
export const PLAYER_KEYS = Object.freeze({
  // Each player's last roll, read by the whole party (the GM's hidden rolls are never written).
  [`${ID}/dice/last-roll`]: Object.freeze({ read: "all", write: "self" }),
});

// Channels that leave a window (REMOTE or ALL).
export const CHANNELS = Object.freeze({
  [`${ID}/turn-notice`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/turn-notice/replay`]: Object.freeze({ send: "all", deliver: "gm" }),
  [`${ID}/effect-save-reminder-notice`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/spell-zone-trigger-notice`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/concentration-warning`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/reminder-history-rearm`]: Object.freeze({ send: "gm", deliver: "all" }),
  // Show and clear go to everybody and each player keeps its rows; the answers go to the GM.
  [`${ID}/reaction-prompt`]: Object.freeze({ send: "all", deliver: "all" }),
  [`${ID}/death-save-notice-dismiss`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/dice/roll`]: Object.freeze({ send: "all", deliver: "all" }),
  [`${ID}/speed-state`]: Object.freeze({ send: "all", deliver: "all" }),
  [`${ID}/speed-warning`]: Object.freeze({ send: "gm", deliver: "all" }),
  // A drag of the tracked move goes to the processor, in the GM's window: a hidden token's path never to the players.
  [`${ID}/speed-drag`]: Object.freeze({ send: "all", deliver: "gm" }),
  [`${ID}/effects-selection`]: Object.freeze({ send: "all", deliver: "all" }),
  [`${ID}/fireball-visual`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/embers-matched-visual`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/options-invalidation`]: Object.freeze({ send: "gm", deliver: "all" }),
  [`${ID}/runtime-cache-cleanup`]: Object.freeze({ send: "gm", deliver: "all" }),
  // Commands to the GM's coordinators: Take Initiative sends them LOCAL; one from a player is never legitimate.
  [`${ID}/effects-mutation-command`]: Object.freeze({ send: "gm", deliver: "gm" }),
  [`${ID}/history-owner-command`]: Object.freeze({ send: "gm", deliver: "gm" }),
});

export const RECIPIENT_RULES = Object.freeze({
  version: RECIPIENT_RULES_VERSION,
  owner: Object.freeze({ metaKey: META, field: Object.freeze(["assignedPlayer", "id"]), fallback: "createdUserId" }),
  items: ITEM_KEYS,
  scene: SCENE_KEYS,
  room: ROOM_KEYS,
  player: PLAYER_KEYS,
  channels: CHANNELS,
});
