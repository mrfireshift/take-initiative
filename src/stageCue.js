// A7 of the VTT. The cue contains only a public sound family, no token, destination, spell name,
// boss, book or passage. Direct casts can offer separate, local anchors for the GM's visibility check.
import { hostClock, stageDesk } from "#platform";
import { isCurrentSceneEpoch } from "./sceneEpoch.js";
import { sourceHash } from "./sourceHash.js";

const timbres = new Map([
  ...["fireball", "delayed-blast-fireball", "scorching-ray", "burning-hands", "fire-bolt", "meteor-swarm",
    "heat-metal", "flame-strike", "fire-storm", "hellish-rebuke", "produce-flame", "xanathar-immolazione"].map(id => [id, "fire"]),
  ...["cone-of-cold", "ray-of-frost", "ice-storm", "freezing-sphere", "sleet-storm", "xanathar-coltello-di-ghiaccio",
    "xanathar-morsa-del-gelo", "xanathar-sciame-di-palle-di-neve-di-snilloc", "phb2014-armatura-di-agathys"].map(id => [id, "ice"]),
  ...["lightning-bolt", "chain-lightning", "call-lightning", "phb2014-dardo-stregato", "tasha-lenza-elettrizzante",
    "phb2014-freccia-folgorante", "xanathar-sfera-della-tempesta"].map(id => [id, "lightning"]),
  ...["shatter", "earthquake", "destructive-wave", "thunderwave", "xanathar-rombo-di-tuono", "tasha-lama-roboante"].map(id => [id, "impact"]),
]);

// Observe the dispatch result after the game transaction. No await in the caller, no callback or
// extra fields in the visual message. A late broadcast cannot cue the next scene.
export function watchCastCue(spellId, castId, dispatch, directActors) {
  const report = stageDesk();
  if (!report || !spellId || typeof castId !== "string" || !castId.trim()) return;
  void Promise.resolve(dispatch).then(result => {
    if (result?.sent !== true || !Number.isFinite(result.publicImpactAt) || !isCurrentSceneEpoch(result.sceneEpoch)) return;
    const id = sourceHash("vfx/" + castId).slice(0, 32);
    const anchors = result.publicActorsOnly === true && directActors ? [...new Set(directActors)] : undefined;
    report({ kind: "vfx", timbre: timbres.get(spellId) || "magic", id, at: result.publicImpactAt }, anchors);
  }).catch(() => {});
}

// A fresh gesture every time, including on an HTTP table where randomUUID may not be available.
export function manualStageCue(kind) {
  if (kind !== "story" && kind !== "boss") return false;
  try {
    const report = stageDesk();
    const at = hostClock()?.();
    if (!report || !Number.isFinite(at)) return false;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const id = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    return report({ kind, id, at });
  } catch {
    return false;
  }
}
