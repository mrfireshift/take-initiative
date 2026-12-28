// DG-4b of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG4-D5 (a)): the sheet's editor on a monster's model, opened from
// the centre's «Mostri» beside it: «Nuovo mostro» (an import without a token) or «Apri» (the model, to read or correct).
import OBR from "@owlbear-rodeo/sdk";
import { beginSheetEditor } from "#platform";
import { MONSTER_MODEL_EDITOR_ID, monsterModelEditorUrl } from "./monsterModelCore.js";
import { openTrackedPopover } from "./popoverDragHost.js";

export const MONSTER_MODEL_EDITOR_WIDTH = 440;

// `beside`: the left edge and top of the centre, the editor opens on its right (or on its left, without room).
export async function openMonsterModelEditor(ref = "", { beside = null, obr = OBR, ticket = "" } = {}) {
  const [viewportWidth, viewportHeight] = await Promise.all([
    Promise.resolve().then(() => obr.viewport.getWidth()).catch(() => 1200),
    Promise.resolve().then(() => obr.viewport.getHeight()).catch(() => 800),
  ]);
  const width = Number(viewportWidth) || 1200;
  const right = beside ? beside.left + beside.width + 12 : width - MONSTER_MODEL_EDITOR_WIDTH - 24;
  const left = right + MONSTER_MODEL_EDITOR_WIDTH <= width - 12 ? right : Math.max(12, (beside?.left ?? width) - MONSTER_MODEL_EDITOR_WIDTH - 12);
  await obr.popover.close(MONSTER_MODEL_EDITOR_ID).catch(() => {});
  await openTrackedPopover({
    id: MONSTER_MODEL_EDITOR_ID,
    url: monsterModelEditorUrl(ref) + (ticket ? "&sheetTicket=" + encodeURIComponent(ticket) : ""),
    width: MONSTER_MODEL_EDITOR_WIDTH,
    height: Math.max(360, Math.min(720, Math.floor((Number(viewportHeight) || 800) - 92))),
    anchorReference: "POSITION",
    anchorPosition: { left, top: beside?.top ?? 60 },
    anchorOrigin: { horizontal: "LEFT", vertical: "TOP" },
    transformOrigin: { horizontal: "LEFT", vertical: "TOP" },
    disableClickAway: true,
    marginThreshold: 12,
    hidePaper: true,
  });
}

let active = false;
export async function editModel(initial) {
  if (active || await OBR.player.getRole() !== "GM") return null;
  active = true;
  try {
    return await beginSheetEditor(initial, ticket => openMonsterModelEditor(initial.row?.ref || "",{ticket}));
  } finally { active = false; }
}
