// AN-1 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md, AN-D3 (a)): the animations on the host's common clock. With it
// (#platform hostClock(), the VTT), an animation event carries `startAt`, the instant it was cast on that clock; each
// layer plays at startAt + its delay in every window, its local item is created a little ahead (the host prepares the
// clip, hidden on its first frame) and says when it plays (ANIMATION_META_KEY), and its cleanup counts from then.
// Without the clock (Owlbear, an old host) every function gives back today's timings. Pure.

// The host's key (src/platform/vtt/hostContractCore.js, the VTT's @tivtt/contract); test/animationClockCore.test.js
// checks they are equal.
export const ANIMATION_META_KEY = "take-initiative-vtt/animation";

// How long before it plays a layer's item is created, so that its clip is loaded and held on its first frame.
export const PREPARE_AHEAD_MS = 1000;

// The look-ahead above is for *later* layers. It must not postpone the
// opening by a whole second. These leads only apply to new host events.
export const CAST_LEAD_MS = 120;
export const SHORT_CLIP_LEAD_MS = 280;
export function openingLead({ together, spellId, short, prepare, crossing }) {
  // Match the confirmed token crossing in stepPace, including its passenger.
  if (crossing) return 350;
  // Multiple cold decoders must all see the first frame of the opening.
  if (together) return spellId === "entangle" ? 2050 : 500;
  if (short) return SHORT_CLIP_LEAD_MS;
  return prepare ? CAST_LEAD_MS : 0;
}

const finite = (value) => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);

// When to create a layer's item (`wait`, ms from `now`) and when it plays (`playAt`, on the clock; null without one).
export function layerSchedule({ startAt = null, delay = 0, now = null } = {}) {
  const ownDelay = Math.max(0, Number(delay) || 0);
  const start = finite(startAt);
  const clock = finite(now);
  if (start === null || clock === null) return { wait: ownDelay, playAt: null };
  const playAt = start + ownDelay;
  return { wait: Math.max(0, playAt - PREPARE_AHEAD_MS - clock), playAt };
}

// How long from `now` the item of a clip of `duration` ms lasts: from when it plays (playAt) to its end; `duration`
// itself without a clock. Zero or less: the clip is over already (a window that got it late).
export function remainingLife({ duration, playAt = null, now = null } = {}) {
  const length = Math.max(0, Number(duration) || 0);
  const at = finite(playAt);
  const clock = finite(now);
  if (at === null || clock === null) return length;
  return at + length - clock;
}

// The item's metadata entry for the host: when it plays, AN-2 the light it casts (animationLightCore.js), AN-3 how the
// walls cut it (areaWallsCore.js, animationClipArea); {} without a clock.
export function timingMetadata(playAt, loop = false, light = null, clip = null, fadeInMs = 0, pose = {}) {
  const at = finite(playAt);
  if (at === null) return {};
  return { [ANIMATION_META_KEY]: { startAt: at, ...pose, ...(fadeInMs > 0 ? { fadeInMs } : {}), ...(loop ? { loop: true } : {}), ...(light ? { light } : {}), ...(clip ? { clip } : {}) } };
}
