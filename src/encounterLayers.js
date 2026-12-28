// Committed casts and secondary outcomes. No damage, movement or effect mutations.
const ms = f => f * 1000 / 30;
const weapons = new Set(["brand", "wrath", "thunder", "smite"]);
const phases = { faerie: 17, pattern: 21, hope: 41, bane: 17, calm: 21, blind: 28 };
const elements = ["fire", "shock", "ice", "acid", "peal", "stored"];
export function encounterLayers({ score, effects, mode, source, diameter, casterId, targets: people, dpi, gridScale,
  placement, choice, facts, zoneId }) {
  // Only a creature that burned has a last clip: the weapon made ready on the caster has none.
  const ending = mode === "end";
  if (ending && !score.phases.some((p) => p.phase === "end")) return [];
  const targets = ending ? people.filter(({ id }) => id !== casterId) : people;
  const k = score.encounter;
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  const smite = weapons.has(k);
  const cue = ending ? "end" : facts.cue || "";
  const first = targets[0];
  const root = facts.root || placement;
  const start = k === "spirit" ? root : source;
  const dx = (first?.center?.x || 0) - (start?.x || 0), dy = (first?.center?.y || 0) - (start?.y || 0);
  const facing = dx < 0 ? -1 : 1;
  const ranged = facts.range === "ranged" || (!facts.range && Math.hypot(dx, dy) > cell * 1.6);
  const out = [];
  if (k === "glyph" && !elements.includes(cue)) return out;
  if (k === "zephyr" && !cue) return out;
  if (k === "spirit" && !root) return out;
  if (k === "duel" && (!first || facts.outcomes?.[first.id] === "passed")) return out;
  if (smite && cue && !first) return out;
  function show(p, token, index) {
    const id = token?.id;
    const outcome = facts.outcomes?.[id];
    const variant = facts.choices?.[id] || choice;
    const module = p.clip.slice(k.length + 3, -2);
    const loop = p.phase === "loop";
    const area = p.anchor.startsWith("z") || p.anchor === "site";
    const weapon = (smite || k === "magic" || k === "spirit" || k === "zephyr")
      && (p.anchor === "c" || p.anchor === "root" || module === "magic") && module !== "run";
    let action = cue;
    if (k === "blind" && /assord|deaf/i.test(variant)) action = "deaf";
    if (k === "calm" && !area && /indiffer|truce/i.test(variant)) action = "truce";
    if (k === "glyph" && module === "seal") action = "trigger";
    if (k === "ward" && module === "filter" && facts.cleansed?.includes(id)) action = "clean";
    if ((p.when || "") !== action) return;
    if (id && ["faerie","pattern","bane","duel","blind","curse","calm"].includes(k)
      && ["passed","immune","miss"].includes(outcome)) return;
    if (k === "inflict" && !facts.hit && !["hit","critical"].includes(outcome)) return;
    if (k === "lesser" && !facts.cleansed?.includes(id)) return;
    if (k === "revivify" && !facts.revived?.includes(id)) return;
    if (k === "rebuke" && ["immune","miss"].includes(outcome)) return;
    if (k === "wrath" && loop && action && outcome !== "failed" && !facts.fear) return;
    if ((k === "brand" || k === "zephyr" || k === "magic") && weapon && action && ranged) return;
    if (k === "mark" && action && !facts.weaponHit) return;
    if (k === "curse" && action === "stifle" && !/action|azione/.test(variant)) return;
    if (k === "curse" && action === "thorn" && !/damage|necrot/.test(variant)) return;
    const onCaster = p.anchor === "c", board = p.anchor === "root";
    const center = board ? root : area ? placement : onCaster ? source : token?.center;
    if (!center) return;
    const effect = effects[p.id];
    const attach = board || (area && zoneId && k !== "glyph" && module !== "lift") ? "zone"
      : area ? "" : onCaster ? "caster" : "target";
    const cells = p.anchor.startsWith("z") ? Number(p.anchor.slice(1)) * 2 : 1;
    const size = area || weapon || module === "run" ? cell : (onCaster ? diameter : token?.diameter) || dpi;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const pose = weapon && !loop ? { mirror: facing < 0, rotation: Math.atan2(facing * dy, facing * dx) * 180 / Math.PI }
      : k === "duel" && !onCaster ? { mirror: true }
      : k === "inflict" || p.turn || (k === "curse" && module === "brand") ? { rotation: angle }
      : { rotation: facts.rotation || 0 };
    const delay = k === "ward" && module === "aegis" && facts.cleansed?.includes(id) ? 12
      : k === "brand" && ranged && action ? Math.max(0, p.at - 7) : p.at || 0;
    const offset = (p.offset || 0) + (loop ? (index * (phases[k] || 0)) % p.frames : 0);
    out.push({ effectId: p.id, effect, delay: ms(delay), persistent: loop, oneShot: !loop && (smite || !!action),
      layer: k === "dark" ? "UNDERLAY" : "ATTACHMENT", kind: "circle", center,
      radius: cells * size * (p.size || 1) / 2, scale: 1, attachedTo: attach,
      anchor: onCaster ? "caster" : area || board ? "area" : "target", ...(id ? { targetId: id } : {}),
      ...pose, ...(p.stop ? { duration: ms(p.stop) } : {}),
      ...(offset ? { offsetMs: ms(offset) } : {}),
      ...(p.fadeOut ? { fadeOutMs: ms(p.fadeOut) } : {}),
      ...(weapon ? { pose: board ? "replace" : "overlay" } : {}),
      ...(module === "pattern" ? { opacity: .78 } : {}),
      ...(p.id === "v-thunder-thunder-hit-A" && facts.manualPush === id && outcome === "failed"
        ? { manualPush: true, pushPixels: 2 * cell } : {}),
      ...(p.z ? { z: p.z } : {}),
    });
  }
  for (const p of score.phases) {
    if (p.anchor === "t") targets.forEach((token, index) => show(p, token, index));
    else show(p, null, 0);
  }
  return out;
}
