// The link belongs to the spell instance. A visual can be absent, rebuilt or disabled.
// Derive ownership from the existing storage, also for saves predating this view.
const forms = {
  "tasha-evoca-aberrazione": { star: "Progenie stellare", hover: "Affine ai beholder", slaad: "Slaad" },
  "tasha-evoca-celestiale": { bow: "Vendicatore", mace: "Difensore" },
  "tasha-evoca-costrutto": { metal: "Metallo", clay: "Argilla", stone: "Pietra" },
  "tasha-evoca-elementale": { flame: "Fuoco", sea: "Acqua", wind: "Aria", crag: "Terra" },
  "tasha-evoca-folletto": { mirth: "Gioioso", fuming: "Furente", trick: "Ingannatore" },
  "tasha-evoca-immondo": { demon: "Demone", devil: "Diavolo", yugo: "Yugoloth" },
  "tasha-evoca-non-morto": { ghost: "Spettrale", putrid: "Putrido", bone: "Scheletrico" },
  "tasha-evocare-bestia": { land: "Terra", air: "Aria", water: "Acqua" },
  "tasha-evoca-bestia-dombra": { fury: "Furia", despair: "Disperazione", fear: "Paura" },
};

const spirits = new Map(Object.entries(forms).map(([spellId, entries]) => [
  spellId, Object.freeze(Object.entries(entries).map(([id, name]) => Object.freeze({ id, name }))),
]));

export const spiritForms = spellId => spirits.get(spellId) || [];

export function spellPresence(kind, data, itemId) {
  const { spellId, instanceId, casterId } = data || {};
  if (!spellId || !instanceId || !casterId || !itemId || String(instanceId).startsWith("preview:")) return null;
  const base = { kind, spellId, instanceId, casterId, itemId };
  if (kind === "creature") {
    const link = data.castContext?.summon ?? data.castContext?.summonVisual;
    if (itemId === casterId || link?.id !== itemId || !spiritForms(spellId).some(f => f.id === link.form)) return null;
    const created = data.castContext?.summon?.origin === "created";
    return { ...base, origin: created ? "created" : "linked", onEnd: created ? "remove" : "unlink", form: link.form };
  }
  if (kind === "zone") return { ...base, origin: "created", onEnd: "remove", role: data.role || "root" };
  if (kind !== "piece" || data.kind !== "spell-board-token") return null;
  return { ...base, origin: "created", onEnd: "remove", number: data.number ?? null, form: data.objectSize || "" };
}

// All scene members of a cast share its lifetime, even when concentration
// replaces the last pill. Only callers with created scene items may remove them.
export function endedSpellMembers(items, plan, kind, key) {
  if (kind !== "piece" && kind !== "zone") return [];
  const changes = Array.isArray(plan?.changes) ? plan.changes : [];
  const active = side => {
    const ids = new Set();
    for (const change of changes) {
      const state = change?.[side];
      const spells = Array.isArray(state?.spells) ? state.spells : [];
      for (const entry of [...spells, ...Object.values(state?.concentrations || {})]) {
        const id = String(entry?.instanceId || "").trim();
        if (id) ids.add(id);
      }
    }
    return ids;
  };
  const ended = active("before");
  for (const id of active("after")) ended.delete(id);
  return items.filter(item => {
    const data = item.metadata[key];
    const presence = spellPresence(kind, data, item.id);
    // Older zones and pieces can have just the instance key.
    const id = String(presence?.instanceId || data.instanceId || "").trim();
    return !id.startsWith("preview:") && ended.has(id);
  });
}
