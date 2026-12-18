import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { SPELL_STATIC_ZONE_META_KEY as zoneKey } from "./spellStaticZoneCore.js";
import { EMBERS_ZONE_VISUAL_KEY as visualKey, translatedVisualPreview } from "./embersVisualRehydrationCore.js";

const key = ID + "/spellSource";
const sourceZone = item => item?.metadata?.[zoneKey];
function currentPreview(item) {
  const visual = item.metadata?.[visualKey], origin = visual?.zonePosition || { x: 0, y: 0 };
  return translatedVisualPreview(visual?.preview, {
    x: (item.position?.x ?? origin.x) - origin.x, y: (item.position?.y ?? origin.y) - origin.y,
  });
}

// Confirm a dispel on the darkness card before ending it with the normal command.
// The cue is visual only. It cannot remove a region or spend a second slot.
async function confirmDispel(root, caster, current) {
  const z = sourceZone(root);
  const items = await OBR.scene.items.getItems();
  const active = items.find(t => t.id === caster.id)?.metadata?.[ID + "/meta"]?.[ID + "/spells"];
  const spell = active?.find(s => s.spellId === "darkness" && s.instanceId === z.instanceId);
  const dark = items.find(t => t.id === root.id && sourceZone(t)?.instanceId === z.instanceId);
  const preview = dark && currentPreview(dark);
  if (!spell || (spell.castContext?.slotLevel || 2) > 3 || dark?.metadata?.[key]?.covered || !preview?.start || dark.visible === false)
    throw Error("Oscurità assente, coperta o di livello superiore al terzo.");
  const [dpi, grid] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
  const range = grid?.multiplier > 0 ? dpi * (/^m/i.test(grid.unit) ? 22.5 : 75) / grid.multiplier : dpi * 15;
  const light = items.find(t => {
    const zone = sourceZone(t);
    if (zone?.spellId !== "daylight" || zone.role !== "root" || t.visible === false || t.metadata?.[key]?.covered) return false;
    const point = currentPreview(t)?.start;
    return point && Math.hypot(point.x - preview.start.x, point.y - preview.start.y) <= range;
  });
  if (!light) throw Error("Verifica la sovrapposizione con Luce diurna.");
  const { emitMatchedSpellVisual } = await import("./embersMatchedVisualRenderer.js");
  if (!current()) return;
  await emitMatchedSpellVisual({ spellId: "daylight", casterId: sourceZone(light).casterId, targetIds: [caster.id],
    eventId: z.instanceId + ":dispel", preview, facts: { cue: "dispel" }, persistent: false });
}

// GM-only controls on the caster's card. The existing zone owns geometry and vision.
// Bind its origin to the selected object's position without editing that object.
export async function appendSourceControls(list, caster, current) {
  const effects = caster?.metadata?.[ID + "/meta"]?.[ID + "/spells"];
  if (!Array.isArray(effects) || !effects.some(s => ["darkness","daylight"].includes(s.spellId))) return;
  const roots = await OBR.scene.items.getItems(item => {
    const z = sourceZone(item);
    return z?.role === "root" && z.casterId === caster.id && ["darkness","daylight"].includes(z.spellId);
  });
  for (const root of roots) {
    if (!current()) return;
    const z = sourceZone(root), status = root.metadata[key] || {};
    const row = document.createElement("div");
    row.className = "rest-actions";
    const hint = document.createElement("small");
    hint.textContent = z.spellId === "darkness" ? "Oscurità" : "Luce diurna";
    row.append(hint);
    function control(action, text) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.dataset.sourceAction = action;
      button.onclick = async () => {
        button.disabled = true;
        try {
          if (await OBR.player.getRole() !== "GM" || !current()) return;
          if (action === "dispel") {
            await confirmDispel(root, caster, current);
            hint.textContent = "Termina Oscurità dal pannello incantesimi.";
            return;
          }
          const link = action === "bind" && !status.objectId;
          const ids = link ? await OBR.player.getSelection() : [];
          const obj = link && ids.length === 1 && (await OBR.scene.items.getItems(ids))[0];
          if (link && (!obj?.position || obj.id === root.id || sourceZone(obj) || obj.visible === false ||
              !["PROP","MOUNT","CHARACTER"].includes(obj.layer))) throw Error("Seleziona un oggetto visibile o il portatore");
          if (!current()) return;
          await OBR.scene.items.updateItems([root.id], items => {
            const item = items[0];
            if (sourceZone(item)?.instanceId !== z.instanceId) return;
            const source = item.metadata[key] || {};
            if (action === "cover") source.covered = !source.covered;
            else if (!link) { delete source.objectId; delete item.attachedTo; }
            else {
              const visual = item.metadata[visualKey], p = visual?.preview?.start;
              if (!p) return;
              item.position = { x: obj.position.x - p.x + (visual.zonePosition?.x || 0),
                y: obj.position.y - p.y + (visual.zonePosition?.y || 0) };
              source.objectId = obj.id;
              item.attachedTo = obj.id;
              item.disableAttachmentBehavior = ["ROTATION","SCALE"];
            }
            item.metadata[key] = source;
          });
          row.remove();
          if (current()) await appendSourceControls(list, caster, current);
        } catch (error) { hint.textContent = error.message; }
        finally { button.disabled = false; }
      };
      row.append(button);
    }
    control("bind", status.objectId ? "Fissa qui" : "Lega alla selezione");
    control("cover", status.covered ? "Scopri fonte" : "Copri fonte");
    if (z.spellId === "darkness" && !status.covered)
      control("dispel", "Dissolta da Luce diurna · Solo animazione");
    list.prepend(row);
  }
}
