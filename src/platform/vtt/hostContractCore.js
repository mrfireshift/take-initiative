// The contract between Take Initiative and the host of its own VTT (take-initiative-vtt): the host publishes itself on
// its top window as `__tivttHost = { contractVersion, sdk, capabilities }`. A different major version means the two
// were built for different contracts, and Take Initiative stops with a clear message instead of failing later. Pure.
export const HOST_GLOBAL = "__tivttHost";
export const CONTRACT_MAJOR = 1;
// Since 1.48 (AN-1 of the VTT's docs/STUDIO_ANIMAZIONI_INCANTESIMI.md): on a local video item, when its clip plays on
// the host's clock, { startAt, loop } (animationClockCore.js writes it). The same as the VTT's @tivtt/contract.
export const ANIMATION_META_KEY = "take-initiative-vtt/animation";

export function contractMajor(version) {
  const match = /^(\d+)(?:\.\d+)*$/.exec(String(version ?? "").trim());
  return match ? Number(match[1]) : null;
}

// null when the host can serve this Take Initiative, otherwise the reason, in the user's words.
export function hostContractError(host) {
  if (!host || typeof host !== "object") return "Take Initiative per il VTT è aperto fuori dal VTT: manca l'host.";
  const major = contractMajor(host.contractVersion);
  if (major === null) return "L'host del VTT non dichiara la versione del contratto.";
  if (major !== CONTRACT_MAJOR) {
    return `L'host del VTT usa il contratto ${major}, questo Take Initiative il ${CONTRACT_MAJOR}: aggiorna quello più vecchio.`;
  }
  if (!host.sdk || typeof host.sdk !== "object") return "L'host del VTT non offre l'API di base.";
  return null;
}

// The host object visible from this window: its own, or the top window's when this page is one of its frames.
export function findHost(win = globalThis.window) {
  if (!win) return null;
  try {
    return win.top?.[HOST_GLOBAL] ?? win[HOST_GLOBAL] ?? null;
  } catch {
    return win[HOST_GLOBAL] ?? null;
  }
}
