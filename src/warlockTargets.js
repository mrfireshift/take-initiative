export const CHAINS = "warlock-suppliche-occulte-catene-di-carceri";
const prefix = CHAINS + ":";

// One ephemeral counter per target, in the same mutation as the cast.
export function chainsPool(id) {
  return id?.startsWith(prefix) ? { id, name:"Catene di Carceri", capacity:{type:"fixed",value:1},
    refresh:[{event:"riposo_lungo",amount:"massimo"}], forgetOnReset:true } : null;
}

export function chainsTarget(sourceId, targetId, meta = {}, resources = {}) {
  if (!targetId || prefix.length + targetId.length > 220) return { error:"Seleziona un solo bersaglio per Catene di Carceri." };
  const pool = chainsPool(prefix + targetId);
  if (resources[pool.id]?.current === 0) return { error:"Bersaglio già scelto. Occorre un riposo lungo." };
  const type = String(meta.creatureType || meta.creatureTypeName || meta.creatureTypeLabel ||
    meta.initiativeCard?.monster?.type || "").toLowerCase().split("(")[0].trim();
  const allowed = /\b(celestial[ei]?|immond[oi]|fiend|elemental[ei]?)\b/u.test(type);
  if (!allowed && /\b(aberration|aberrazione|beast|bestia|construct|costrutto|dragon|drago|fey|folletto|giant|gigante|humanoid|umanoide|monstrosity|mostruosità|ooze|melma|plant|vegetale|undead|non morto)\b/u.test(type)) {
    return { error:"Catene di Carceri richiede un celestiale, un immondo o un elementale." };
  }
  return { confirm: !allowed, operation: { type:"class-feature:adjust-resource", sourceId, pool,
    operationId:"chains:" + Date.now().toString(36), adjustment:{delta:-1}, requireAvailable:true } };
}
