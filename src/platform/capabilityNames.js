// The capabilities a host can offer Take Initiative beyond what Owlbear Rodeo gives (platform layer, lotto L0 of the
// VTT's docs/STUDIO_VTT.md). The core asks the platform ("#platform") before using one; the Owlbear version answers
// false to all of them, and a feature that needs one degrades on Owlbear in a declared way. Pure, shared by the two
// implementations and by the contract test.
export const CAPABILITY_NAMES = Object.freeze([
  // A write changes only the fields it names: concurrent writes on other fields of the same item survive.
  "fieldWrites",
  // Campaign (room) data without the 16 kB ceiling of Owlbear's room metadata.
  "roomStorageUnlimited",
  // Messages addressed to one connection or user, without the 16 kB ceiling.
  "addressedMessages",
  // Windows with an order (the clicked one in front), a readable position and an open state.
  "windowManagement",
  // Storage kept by the host's server, shared by every computer of the GM.
  "serverStorage",
  // The host filters what each player receives (hidden items, GM-only keys).
  "privacyFilters",
  // Walls, lights and vision computed by the host.
  "dynamicVision",
  // Floors in a scene, links between them and the transfer of a token from one to another (ME-3 of the VTT, contract
  // 1.18).
  "sceneFloors",
  // The items' change events say { origin: "undo" | "redo" } when the host's own Undo or Redo wrote them (L3-1 of the
  // VTT's docs/PIANO_FASE_5.md, contract 1.26).
  "changeOrigin",
  // The items' change events say which items changed, came and went since the last one, with a revision (L5-1 of the
  // VTT's docs/PIANO_FASE_5.md, contract 1.30).
  "itemDiffs",
  // What Take Initiative draws on the tokens, drawn by the host without items (offerDecorations, L6-0 of the VTT's
  // docs/PIANO_FASE_5.md, contract 1.34).
  "tokenDecorations",
  // The rolls drawn by the host's server, delivered by visibility and kept in the campaign's log (dice, TD-0 of the
  // VTT's docs/STUDIO_TIRADADI.md, contract 1.35). The tray uses them from TD-1.
  "serverDice",
  // TD-4 of the VTT (contract 1.36): the GM's dice go to the table (visibility "table"); tableScreen in its window.
  "tableDice",
  // TD-9 of the VTT (contract 1.38): a transparent window over the map for the dice thrown on it (diceBoard).
  "boardDice",
  // L10-0 of the VTT (contract 1.42): environment, the physical effects of the zones drawn on the map.
  "environmentEffects",
  "spatialQueries",
  // GG-19 of the VTT (contract 1.46): a window may take any size; the page gets it whole (the popover's `fit`).
  "fitWindows",
  // UR-6 of the VTT (contract 1.47): a tool created with `keysOnly: true` has no button in the column, only its shortcut.
  "keyOnlyTools",
]);

// Every known capability as a boolean: true only when the host says exactly true. Unknown names are ignored, so an
// older Take Initiative keeps working with a newer host.
export function normalizeCapabilities(raw = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  return Object.freeze(Object.fromEntries(CAPABILITY_NAMES.map((name) => [name, source[name] === true])));
}
