export const DAMAGE_TYPES = Object.freeze([
  Object.freeze({ id: "acid", label: "acido" }),
  Object.freeze({ id: "bludgeoning", label: "contundenti" }),
  Object.freeze({ id: "cold", label: "freddo" }),
  Object.freeze({ id: "fire", label: "fuoco" }),
  Object.freeze({ id: "force", label: "forza" }),
  Object.freeze({ id: "lightning", label: "fulmine" }),
  Object.freeze({ id: "necrotic", label: "necrotici" }),
  Object.freeze({ id: "piercing", label: "perforanti" }),
  Object.freeze({ id: "poison", label: "veleno" }),
  Object.freeze({ id: "psychic", label: "psichici" }),
  Object.freeze({ id: "radiant", label: "radiosi" }),
  Object.freeze({ id: "slashing", label: "taglienti" }),
  Object.freeze({ id: "thunder", label: "tuono" }),
]);

export function damageTypeLabel(type) {
  return DAMAGE_TYPES.find((entry) => entry.id === type)?.label || String(type || "");
}
