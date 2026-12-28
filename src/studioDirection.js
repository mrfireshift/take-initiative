// Development entry. Only synthetic outcomes here. Replay through the same
// event builder used by the game and expose every independent cue to the Studio.
import { buildMatchedVisualEvent, matchedVisualLayerPlan } from "./embersMatchedVisualCore.js";
import { flightPath } from "./flight.js";
import { spellDirections, directionFor } from "./spellDirection.js";
import { secondaryCues } from "./partyLayers.js";

const label = {
  parry: "Parata confermata",
  kindle: "Oggetto illuminato", eat: "Bacca consumata", spend: "D4 speso", reveal: "Aura confermata",
  pulse: "Ingresso o inizio turno", miss: "Mancato", move: "Movimento", flare: "TS fallito a inizio turno",
  roll: "Attacco o TS", avert: "Deviazione", clean: "Veleno rimosso", deaf: "Sordità",
  stifle: "Azione persa", thorn: "Danno necrotico", truce: "Indifferenza", dispel: "Dissoluzione",
  fire: "Fuoco", shock: "Fulmine", ice: "Freddo", acid: "Acido", peal: "Tuono", stored: "Magia custodita",
  hit: "Colpo riuscito", darkHit: "Colpo necrotico", damage: "Danno condiviso", consumed: "Protezione consumata",
  restrain: "Trattenuto", turn: "Turno successivo", release: "Liberazione", saved: "TS riuscito",
  dark: "Necrotico", blocked: "Arrivo impedito", box: "Forma solida", end: "Ritorno",
  hold: "Fiamma nella mano", missed: "Attacchi mancati", noHeal: "Nessun PF recuperato",
};
function options(s) {
  const has = flag => s.phases.some(p => p.when === flag);
  const variants = [...new Set(s.phases.map(p => p.when).filter(x => secondaryCues.has(x)))];
  if (has("failed") || has("reduced")) variants.push("saved");
  if (has("healed")) variants.push("noHeal");
  if (s.id === "produce-flame") variants.push("hold");
  if (has("struck")) variants.push("missed");
  if (has("dark")) variants.push("dark");
  if (has("blocked")) variants.push("blocked");
  if (has("box")) variants.push("box");
  if (s.phases.some(p => p.phase === "end")) variants.push("end");
  const base = has("consumed") || s.id === "light" || ["glyph","zephyr"].includes(s.encounter) ? [] : [{ value: "", label: has("failed") || has("reduced") ? "TS fallito" : has("healed") ? "PF recuperati" : "Lancio" }];
  return [...base, ...variants.map(value => ({ value, label: label[value] }))];
}
export const catalog = spellDirections.map(s => ({
  id: s.id, name: s.name, level: s.level, concentration: !!s.concentration,
  variant: s.variant || s.phases[0].clip.split("-").pop(),
  aim: s.pointOnly || s.phases.some(p => ["beam", "double"].includes(p.anchor)),
  selfOnly: !!s.selfOnly || !!s.pointOnly, excludeSelf: !!s.excludeSelf,
  persistent: s.phases.some(p => p.phase === "loop"), options: options(s),
  audience: s.casterOnly ? "Vista del lanciatore" : s.private ? "Vista del bersaglio" : s.gmOnly ? "Vista GM" : "",
}));

export function limit(id, slot) {
  const score = directionFor(id);
  if (!score) return 0;
  const level = Number.isInteger(slot) ? Math.min(9, Math.max(score.level, slot)) : score.level;
  return score.count + (level - score.level) * (score.perSlot || 0);
}

export function rehearsal({ id, slot, actors, selected, dpi, mode = "start", option = "" }) {
  const score = directionFor(id);
  if (!actors.length || !score) return null;
  const [caster, first] = actors;
  const extra = secondaryCues.has(option);
  const targetIds = extra && score.selfOnly && first ? [first.id] : [...new Set(selected)].slice(0, limit(id, slot));
  const targets = actors.filter(a => targetIds.includes(a.id));
  const origin = caster.center;
  const aim = (score.selfOnly || score.pointOnly ? first : targets[0])?.center || origin;
  const start = score.phases.some(p => ["beam","cone"].includes(p.anchor)) ? origin : aim;
  const outcomes = Object.fromEntries(targetIds.map(t => [t, option === "saved" ? "passed" :
    option === "missed" ? "miss" : score.phases.some(p => p.when === "struck") ? "hit" : "failed"]));
  const facts = {
    ...(score.confirmSpell ? { applied: option === "saved" || option === "missed" ? [] : targetIds } : {}),
    ...(id === "magic-missile" ? { darts: Object.fromEntries(targetIds.map((id, i) =>
      [id, { count: 1 + (i ? 0 : limit("magic-missile", slot) - targetIds.length) }])) } : {}),
    ...(score.encounter ? { hit: true, weaponHit: true, revived: targetIds, cleansed: score.encounter === "lesser" ? targetIds : [],
      range: "melee", root: origin, fear: true, choices: Object.fromEntries(targetIds.map(id => [id, option === "stifle" ? "action" : "damage"])) } : {}),
    cue: extra ? option : "", healed: option === "noHeal" ? [] : targetIds,
    affected: option === "saved" ? [] : targetIds, reduced: option === "saved" ? [] : targetIds,
    outcomes: option === "hold" ? {} : outcomes, blocked: option === "blocked",
    others: actors.filter(a => !targetIds.includes(a.id)).slice(0,3), double: first,
  };
  return buildMatchedVisualEvent({
    spellId: id, sceneDpi: dpi, casterId: caster.id, caster, targetIds, targets, facts,
    placementChoice: option, mode: option === "end" ? "end" : mode,
    preview: { start, origin, end: aim, dpi, type: "circle",
      ...(id === "fog-cloud" ? { radius: 4 * dpi * Math.max(1, slot || 1) } : {}),
      ...(id === "dimension-door" ? { destination: aim } : {}) },
    lifecycleId: "studio",
  });
}
export function preview(input) {
  const { dpi } = input;
  return (rehearsal(input)?.layers || []).map(layer => {
    const plan = matchedVisualLayerPlan(layer, dpi);
    const sx = (plan.scaleX ?? plan.scale) * dpi / layer.effect.dpi;
    const sy = (plan.scaleY ?? plan.scale) * dpi / layer.effect.dpi;
    return {
      id: layer.effectId, target: layer.targetId || input.actors[0].id, phase: layer.effect.phase,
      url: plan.url, start: layer.delay, duration: plan.duration, loop: layer.persistent,
      fade: layer.effect.fadeInMs, accent: layer.effect.accentMs ?? null,
      ...(layer.flight ? { ...flightPath(layer.flight), fadeOut: layer.fadeOutMs } : {}),
      x: plan.position.x + (layer.shift?.x || 0), y: plan.position.y + (layer.shift?.y || 0), width: plan.width * sx, height: plan.height * sy,
      offsetX: plan.offset.x * plan.height * sx, offsetY: plan.offset.y * plan.height * sy,
      rotation: plan.rotation,
    };
  });
}
