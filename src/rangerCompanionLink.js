export const COMPANION="ranger-signore-delle-bestie-compagno-del-ranger";

export function companionOf(meta) {
  const pills=Array.isArray(meta?.conditions)?meta.conditions:meta?.conditions?.instances;
  return Array.isArray(pills) ? pills.find(c=>c?.active!==false && c?.effectId===COMPANION) : null;
}
