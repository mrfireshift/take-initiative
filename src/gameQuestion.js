import { ID } from "./constants.js";
import { currentSceneEpoch, isCurrentSceneEpoch } from "./sceneEpoch.js";
import { askValue } from "./pluginDialog.js";

// Questions suspend the caller, not the scene. Only read the real participants
// (never the initiative order, which can include virtual turns).
export async function askGame(obr, {
  actorId, showActor = true, targetIds = [], checkSelection = false, current = () => true,
  ask = askValue, subject = "", ...options
}) {
  const epoch = currentSceneEpoch();
  const ids = [...new Set([actorId, ...(targetIds ?? [])].filter(Boolean))];
  const snapshot = async () => {
    const [items, metadata, user, role, selection] = await Promise.all([
      obr.scene.items.getItems(ids), obr.scene.getMetadata(), obr.player.getId(),
      obr.player.getRole(), checkSelection ? obr.player.getSelection() : null,
    ]);
    const turn = metadata?.[ID + "/state"];
    const byId = new Map(items.map(item => [item.id, item]));
    if (!actorId || ids.some(id => !byId.has(id)) || !isCurrentSceneEpoch(epoch) || !current()) return null;
    const actors = ids.map(id => {
      const item = byId.get(id);
      return [id, item.name, item.layer, item.position, item.metadata?.[ID + "/meta"]];
    });
    return {
      name: byId.get(actorId).name,
      key: JSON.stringify([user, role, turn?.round, turn?.current, turn?.order, turn?.revision,
        turn?.active, actors, selection && [...selection].sort()]),
    };
  };
  const before = await snapshot().catch(() => null);
  if (before) {
    const result = await ask({ ...options, subject: [showActor && before.name, subject].filter(Boolean).join(" · ") });
    if (result == null) return null;
    const after = await snapshot().catch(() => null);
    if (after?.key === before.key) return result;
  }
  await obr.notification?.show("Azione scaduta. Riprova.", "WARNING").catch(() => {});
  return null;
}

export function quickQuestions(obr) {
  return {
    confirmConcentration: (_message, names, context) => askGame(obr, {
      ...context, title: "Sostituire la concentrazione?", subject: names.join(", ") + " → " + context.spell,
      action: "Sostituisci",
    }),
    confirmSpellSlot: (_message, context) => askGame(obr, {
      ...context, title: context.reaction ? "Reazione già usata" : context.reason,
      subject: context.spell, action: context.reaction ? "Lancia comunque" : context.upcastLevel ? `Usa slot di ${context.upcastLevel}°` : context.reason.includes("slot") ? "Lancia senza slot" : "Lancia comunque",
    }),
  };
}
