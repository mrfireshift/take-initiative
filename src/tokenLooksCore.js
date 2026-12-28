// VFX-D1 / VFX-D2 (contract 1.57): pure projection of temporary visual portrait alterations from scene token state
// (initially Invisibility, Greater Invisibility, Cloak of Shadows, and the Invisible condition), synchronized with
// fade clips (p-fade-A / out-fade-A, f-shroud-A / f-unshroud-A) and reset cleanly on Undo.
import { ID } from "./constants.js";
import { CLASS_FEATURE_STATE_FIELD } from "./classFeatureCore.js";
import { hasEffectiveCondition } from "./conditionRulesCore.js";
import { EMBERS_MATCHED_VISUAL_EVENT_TYPE } from "./embersMatchedVisualCore.js";
import { EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE } from "./embersUndoVisualCore.js";

const META_KEY = `${ID}/meta`;
const SPELLS_FIELD = `${ID}/spells`;
const CONC_FIELD = `${ID}/concentration`;

export const INVISIBLE_CONDITION = "Invisibile";
export const INVISIBLE_SPELL_IDS = Object.freeze(new Set([
  "invisibility",
  "greater-invisibility",
  "mislead",
  "sequester",
  "etherealness",
]));
// Self-only invisibility spells that may be tracked on the caster's concentration map.
export const SELF_INVISIBLE_CONC_SPELL_IDS = Object.freeze(new Set([
  "mislead",
]));
export const INVISIBLE_FEATURE_IDS = Object.freeze(new Set([
  "chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre",
  "monaco-via-dell-ombra-manto-di-ombre",
  "monaco-corpo-vuoto",
  "warlock-il-signore-fatato-fuga-velata",
  "warlock-suppliche-occulte-tutt-uno-con-le-ombre",
  "ladro-lama-spirituale-velo-psichico",
  "ranger-natures-veil",
]));

// Default fade duration when no clip-specific sweep window is defined.
export const TOKEN_LOOK_TRANSITION_MS = 560;
export const TOKEN_LOOK_LEAD_MS = 240;
export const TOKEN_LOOK_MANUAL_MS = 350;
// Wait briefly when a token's invisibility state changes live so the broadcast visual event (which runs after
// async geometry reads) arrives before falling back to an unscheduled transition.
export const TOKEN_LOOK_PENDING_CUE_WAIT_MS = 280;
export const TOKEN_LOOK_CUE_TTL_MS = 2500;

// Measured directly against the WebM frames (30 fps):
// - p-fade-A: crystal veil sweeps bottom-to-top across the portrait from ~220 ms to ~900 ms.
// - out-fade-A: crystal veil sweeps top-to-bottom across the portrait from ~420 ms to ~1120 ms.
const CLIP_SWEEP_WINDOWS = Object.freeze({
  "ti-invisibility-0": Object.freeze({ offsetMs: 220, durationMs: 680 }),
  "ti-greater-invisibility-0": Object.freeze({ offsetMs: 220, durationMs: 680 }),
  "ti-invisibility-1": Object.freeze({ offsetMs: 420, durationMs: 700 }),
  "ti-greater-invisibility-1": Object.freeze({ offsetMs: 420, durationMs: 700 }),
});

const text = (value) => String(value || "").trim();

export function isInvisibleLookItem(item) {
  if (!item || typeof item !== "object") return false;
  if (item.attachedTo) return false;
  if (item.layer && item.layer !== "CHARACTER" && item.layer !== "MOUNT") return false;
  const meta = item.metadata?.[META_KEY];
  if (!meta || typeof meta !== "object") return false;
  const conditions = Array.isArray(meta.conditions?.instances)
    ? meta.conditions.instances
    : Array.isArray(meta.conditions)
      ? meta.conditions
      : [];
  if (hasEffectiveCondition(conditions, INVISIBLE_CONDITION)) return true;
  const spells = Array.isArray(meta[SPELLS_FIELD]) ? meta[SPELLS_FIELD] : [];
  if (spells.some((spell) => {
    const id = text(spell?.spellId);
    if (INVISIBLE_SPELL_IDS.has(id)) return true;
    if (id === "blink" && text(spell?.castContext?.blink?.plane).toLowerCase() === "ethereal") return true;
    return false;
  })) return true;
  const concentrations = meta[CONC_FIELD] && typeof meta[CONC_FIELD] === "object"
    ? Object.values(meta[CONC_FIELD])
    : [];
  if (concentrations.some((entry) => SELF_INVISIBLE_CONC_SPELL_IDS.has(text(entry?.spellId)))) return true;
  const features = Array.isArray(meta[CLASS_FEATURE_STATE_FIELD]?.instances)
    ? meta[CLASS_FEATURE_STATE_FIELD].instances
    : [];
  if (features.some((inst) => INVISIBLE_FEATURE_IDS.has(text(inst?.featureId)))) return true;
  if (conditions.some((cond) => (
    cond?.active !== false
    && cond?.type === "class-feature"
    && INVISIBLE_FEATURE_IDS.has(text(cond?.effectId))
  ))) return true;
  return false;
}

// The VTT offers the appearance to its local renderer. On Owlbear the
// offer is unavailable and this projection is never mounted. A completed
// off-plane effect has no lifetime of its own outside the real condition.
const BANISHING_ARROW = "guerriero-arciere-arcano-tiro-arcano-freccia-esiliante";
const offPlane = new Set(["monaco-corpo-vuoto","monaco-via-dell-ombra-manto-di-ombre"]);
function absentPortrait(item) {
  if (item?.attachedTo || item?.layer !== "CHARACTER") return false;
  const meta = item.metadata?.[META_KEY];
  const spells = meta?.[SPELLS_FIELD];
  if (Array.isArray(spells) && spells.some(s => s?.instanceId && s.active !== false
    && (["maze","banishment"].includes(s.spellId)
      || (s.spellId === "blink" && s.castContext?.blink?.plane === "ethereal")))) return true;
  const instances = meta?.[CLASS_FEATURE_STATE_FIELD]?.instances;
  if (Array.isArray(instances) && instances.some(x => x?.active !== false && offPlane.has(x?.featureId))) return true;
  const pills = meta?.conditions?.instances || meta?.conditions;
  return Array.isArray(pills) && pills.some(x => x?.active !== false && x?.type === "class-feature"
    && (x.effectId === BANISHING_ARROW && x.condition === "Esiliato" || offPlane.has(x.effectId)));
}

// [trigger, frames to fade, re-entry]. The two masking films supply their
// own moving edge. Change the held appearance under the completely closed mask.
const passages = new Map([
  ["s-spatial-labyrinth-A", [24,5]], ["s-spatial-egress-A", [17,4,true]],
  ["s-spatial-phase-B", [6,5]], ["s-spatial-resume-B", [8,4,true]],
  ["ti-banishment-0", [12,11]], ["ti-banishment-1", [23,11,true]],
  ["f-arrow-banish-A",[22,3]], ["f-arrow-banish-back-A",[10,4,true]],
  ["f-monk-svuota-A",[32,.25]], ["f-monk-inspira-A",[9,.25,true]],
  ["f-monk-scompare-A",[26,.25]], ["f-monk-riappare-A",[4,.25,true]],
]);
function passageCue(event, now) {
  const film = layer => String(layer?.effectId || "").split("--")[0];
  const layers = Array.isArray(event.layers) ? event.layers : [];
  const first = layers.find(layer => passages.has(film(layer)));
  if (!first) return null;
  const [offset,length,back] = passages.get(film(first));
  const targetIds = [...new Set(layers.filter(l => film(l) === film(first))
    .map(l => text(l.targetId || event.casterId)).filter(Boolean))];
  if (!targetIds.length) return null;
  const at = (Number.isFinite(event.startAt) ? event.startAt : now) + (first.delay || 0) + offset*1000/30;
  const durationMs = length*1000/30;
  return { type:"cue", kind:"absent", mode:back ? "end" : "start", targetIds, at, durationMs,
    expiresAt:at + durationMs + TOKEN_LOOK_CUE_TTL_MS };
}

export function tokenLookKindForItem(item) {
  if (absentPortrait(item)) return "absent";
  if (isInvisibleLookItem(item)) return "invisible";
  return null;
}

export function visualTransitionCueFromEvent(event, now = Date.now()) {
  if (!event || typeof event !== "object") return null;
  if (event.type === EMBERS_MATCHED_VISUAL_UNDO_EVENT_TYPE) {
    return { type: "undo" };
  }
  if (event.type !== EMBERS_MATCHED_VISUAL_EVENT_TYPE) return null;
  const passage = passageCue(event, now);
  if (passage) return passage;
  const spellId = text(event.spellId);
  const isInvisibleSpell = INVISIBLE_SPELL_IDS.has(spellId);
  const isInvisibleFeature = INVISIBLE_FEATURE_IDS.has(spellId);
  if (!isInvisibleSpell && !isInvisibleFeature) return null;

  const layers = Array.isArray(event.layers) ? event.layers : [];
  const layer = layers.find((entry) => Object.hasOwn(CLIP_SWEEP_WINDOWS, text(entry?.effectId)))
    || layers.find((entry) => Number.isFinite(Number(entry?.effect?.accentMs)))
    || layers[0]
    || null;
  const baseAt = Number.isFinite(Number(event.startAt)) ? Number(event.startAt) : Number(now);
  const delay = Math.max(0, Number(layer?.delay) || 0);
  const measured = CLIP_SWEEP_WINDOWS[text(layer?.effectId)];
  const accentMs = Math.max(0, Number(layer?.effect?.accentMs) || 0);
  const offsetMs = measured ? measured.offsetMs : Math.max(0, accentMs - TOKEN_LOOK_LEAD_MS);
  const durationMs = measured ? measured.durationMs : TOKEN_LOOK_TRANSITION_MS;
  const at = Math.round(baseAt + delay + offsetMs);

  const targetSet = new Set();
  for (const entry of layers) {
    const id = text(entry?.targetId);
    if (id) targetSet.add(id);
  }
  for (const id of Array.isArray(event.targetIds) ? event.targetIds : []) {
    const normalized = text(id);
    if (normalized) targetSet.add(normalized);
  }
  if (!targetSet.size && (isInvisibleFeature || SELF_INVISIBLE_CONC_SPELL_IDS.has(spellId)) && text(event.casterId)) {
    targetSet.add(text(event.casterId));
  }
  const targetIds = [...targetSet];
  if (!targetIds.length) return null;

  const isRevealCue = layers.some((entry) => text(entry?.effectId) === "f-shadows-open-A");
  return {
    type: "cue",
    kind: "invisible",
    mode: event.mode === "end" || isRevealCue ? "end" : "start",
    targetIds,
    at,
    durationMs,
    expiresAt: at + durationMs + TOKEN_LOOK_CUE_TTL_MS,
  };
}

export function buildSceneTokenLooks(items = [], {
  cues = new Map(),
  pending = new Map(),
  now = Date.now(),
} = {}) {
  const looks = [];
  for (const item of Array.isArray(items) ? items : []) {
    const id = text(item?.id);
    if (!id) continue;
    const activeKind = tokenLookKindForItem(item);
    const rawCue = cues instanceof Map ? cues.get(id) : cues?.[id];
    const cue = rawCue && Number(rawCue.expiresAt) > now ? rawCue : null;
    const rawPending = pending instanceof Map ? pending.get(id) : pending?.[id];
    const hold = rawPending && Number(rawPending.until) > now ? rawPending : null;

    if (activeKind) {
      if (cue && cue.mode === "start" && cue.kind === activeKind) {
        looks.push({ id, kind: activeKind, at: cue.at, durationMs: cue.durationMs });
      } else if (hold && hold.mode === "enter" && hold.kind === activeKind) {
        // Wait for the visual broadcast cue before fading in; do not snap to invisible prematurely.
        continue;
      } else if (rawPending && rawPending.mode === "enter" && rawPending.kind === activeKind) {
        // Pending window elapsed with no clip (e.g. manual Invisible condition): gentle fade.
        looks.push({ id, kind: activeKind, at: rawPending.until, durationMs: TOKEN_LOOK_MANUAL_MS });
      } else {
        looks.push({ id, kind: activeKind, durationMs: 0 });
      }
      continue;
    }

    if (cue && cue.mode === "end" && now < cue.at + cue.durationMs) {
      looks.push({ id, kind: cue.kind, at: cue.at, durationMs: cue.durationMs, removing: true });
    } else if (hold && hold.mode === "leave" && hold.kind) {
      // Keep the look active briefly while waiting for out-fade-A's broadcast cue.
      looks.push({ id, kind: hold.kind, durationMs: 0 });
    }
  }
  return looks;
}
