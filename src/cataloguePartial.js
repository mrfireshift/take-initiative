import { phase, spell } from "./cataloguePhases.js";

// Only the two ground conversions from Earth 011 A and the repeatable
// wave of Water 012 A are selected. No fallback to a different branch.
const stone = "xanathar-trasmutare-roccia";
const flood = "control-water";
const held = { phase: "loop", ground: true, hold: true };
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

export const partialScores = [
  spell(stone, "Trasmutare Roccia", 5, [
    phase("earth-slurry-A", "field", 1, "rock-to-mud", held),
    phase("earth-crust-A", "field", 1, "mud-to-rock", { ...held, deposit: true }),
  ], { partial: true, pointOnly: true }),
  spell(flood, "Controllare Acqua", 4, [
    phase("water-swell-A", "field", 1, "flood", { ground: true }),
  ], { partial: true, pointOnly: true, concentration: true }),
];

export function partialLayers({ score, effects, mode, casterId, dpi, gridScale, preview,
  placement, choice, facts = {}, zoneId }) {
  if (mode === "end" || !casterId || !point(preview?.start) || !point(placement)
    || preview.type !== "square") return [];
  const p = score.phases.find(phase => phase.rule === choice);
  if (!p || (!zoneId && !p.deposit)) return [];
  const repeat = score.id === flood && facts.cue === "flood";
  if ((facts.cue && !repeat) || (!p.hold && facts.restoring)) return [];
  const scale = Number(gridScale?.multiplier);
  const cell = scale > 0 ? dpi * (/^m/i.test(gridScale.unit) ? 1.5 : 5) / scale : dpi;
  if (!(cell > 0) || !Number.isFinite(cell)) return [];

  // The masters include their own margin (10 cells over 8, 24 over 20).
  // Never size a field from a target or include occupants in a ground cue.
  const layer = {
    effectId: p.id, effect: effects[p.id], kind: "circle", center: placement,
    anchor: "area", attachedTo: "", layer: "DRAWING", radius: cell / 2, scale: 1,
    delay: repeat || facts.restoring ? 0 : p.at * 1000 / 30,
  };
  if (!p.hold) return [{ ...layer, persistent: false, oneShot: true }];
  return [{ ...layer, persistent: true, hold: true,
    ...(zoneId ? { attachedTo: "zone" } : { fixedPoint: true, deposit: true }),
    ...(facts.restoring ? { restored: true } : {}),
  }];
}
