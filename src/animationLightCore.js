// AN-2 of the VTT (docs/STUDIO_ANIMAZIONI_INCANTESIMI.md, AN-D4 (a)): the light an animation's clip casts for a while
// in the VTT, written on its item with its timing (animationClockCore.js, timingMetadata). Its colour comes from the
// clip's name (JB2A says it: Orange, Blue, Green…); clips that are no light (darkness, fog, webs, wind, blades, marks)
// cast none. The host draws it cosmetic: it lights only what a light of the scene already lights. Owlbear never reads
// it (no clock: no timing at all). Pure.

// The colours of JB2A's names, the longer names first (BlueYellow before Blue).
const COLOURS = [
  ["GreenOrange", "#ffb36b"], ["BlueYellow", "#fff1b0"], ["BlueTeal", "#5fe0d0"], ["Light_Blue", "#a8dcff"],
  ["Dark_Red", "#ff4a3a"], ["Dark_Purple", "#9a6cff"], ["Orange", "#ff8a3d"], ["Yellow", "#ffd36b"], ["Blue", "#6fb6ff"],
  ["Green", "#7bea7b"], ["Purple", "#b07cff"], ["Pink", "#ff8fd0"], ["Red", "#ff4a3a"],
];
// Clips that are no light: darkness, smoke and fog, webs and vines, wind, blades, sounds, marks and symbols.
const DARK = /Darkness|Grease|FogCloud|Web_|WindWall|GustOfWind|Dagger|WallOfForce|Entangle|BlackTentacles|SleetStorm|CloudOfDaggers|SleepSymbol|Marker|HuntersMark|Glint|Soundwave|Shatter|ArmsOfHadar/;
// The bright ones: fire, lightning, radiance, rays that burn.
const BRIGHT = /Fire|Lightning|Burning|Scorching|GuidingBolt|SacredFlame|Moonbeam|Disintegrate|FlamingSphere|RangedInstant|Portal|^e-|^fire-/;
// The fire of fireScores.js: every flame lights, save for smoke, what goes out, the tops of a cloud already lit below, and
// the embers that only circle their token.
const FIRE_DARK = /^fire-(?:fumo-|luminescenza-|pirotecnica-spegnimento|nube-veli|frecce-faretra|melf-brace-)/;
const FIRE_TINTS = [[/^fire-verde-/, "#8fe86a"], [/^fire-scudo-freddo-/, "#8fd0ff"], [/^fire-/, "#ff9a4a"]];

const clipName = (url) => String(url || "").split("/").pop().replace(/\.webm$/i, "");

// The colour of a clip's light, or null when it casts none.
export function clipLightColour(url) {
  const name = clipName(url);
  if (!name || DARK.test(name)) return null;
  // One cosmetic glow per confirmed heal, shared by both single-target spells.
  if (name === "b-recover-R") return "#9ceaca";
  if (FIRE_DARK.test(name)) return null;
  const flame = FIRE_TINTS.find(([pattern]) => pattern.test(name));
  if (flame) return flame[1];
  // Eldritch Blast's Fenditura (INT-23): the violet the remote clip cast.
  if (/^e-eldritch-/.test(name)) return "#b07cff";
  if (/^e-(?:bolt|chain-|witch-(?:ignition|pulse)|lure-(?:lash|snap)|arrow-(?:comet|burst)|storm-(?:squall|strike))/.test(name)) return "#9fc4ff";
  for (const [word, colour] of COLOURS) if (name.includes(word)) return colour;
  return null;
}

const finitePoint = (point) => (point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y)) ? { x: Number(point.x), y: Number(point.y) } : null);

// The light of a clip on an item at `position`: a circle's around its centre, a line's (a ray, a bolt, a cone) where
// it lands or along it. `radius` and `length` in scene pixels, `dpi` the scene's; `duration` the clip's (ms); `loop`:
// a lasting area, its light steady and softer. Null when the clip casts none.
export function animationLightFor({ url, kind = "circle", position, radius = 0, destination = null, dpi = 150, duration = 2000, loop = false } = {}) {
  const colour = clipLightColour(url);
  const at = finitePoint(position);
  if (!colour || !at) return null;
  const square = Math.max(1, Number(dpi) || 150);
  const bright = BRIGHT.test(clipName(url));
  let offset = { x: 0, y: 0 };
  let reach = Math.max(1.5 * square, (Number(radius) || 0) * 1.6);
  const end = finitePoint(destination);
  if (kind !== "circle" && end) {
    const dx = end.x - at.x, dy = end.y - at.y;
    const length = Math.hypot(dx, dy);
    // A cone or a wall lights along it; a ray or a bolt where it lands.
    if (kind === "cone" || kind === "wall" || kind === "line") { offset = { x: dx / 2, y: dy / 2 }; reach = Math.max(2 * square, length / 2 + square); }
    else { offset = { x: dx, y: dy }; reach = 2 * square; }
  }
  const length = Math.max(400, Number(duration) || 2000);
  return {
    color: colour,
    radius: Math.round(reach),
    ...(offset.x || offset.y ? { offset: { x: Math.round(offset.x), y: Math.round(offset.y) } } : {}),
    intensity: loop ? (bright ? 0.6 : 0.4) : (bright ? 1 : 0.6),
    rise: loop ? 400 : 120,
    hold: loop ? 0 : Math.round(length * 0.35),
    fall: loop ? 0 : Math.round(length * 0.45),
  };
}
