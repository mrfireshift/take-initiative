const own = { party: true, visibleOnly: true, count: 1, variant: "A", selfOnly: true, endsUnder: true, requiresLoop: true };
const phase = (key, phase, frames, accent, more = {}) => {
  const clip = "f-" + key + "-A";
  return { id: clip, clip, phase, frames, anchor: "c", dpi: 160, side: phase === "loop" ? 400 : 480,
    ...(accent == null ? {} : { accent }), ...more };
};

export const blessed = "chierico-colpi-benedetti";

export const classCatalogueScores = [
  { ...own, id: blessed, name: "Colpi Benedetti", level: 8, selfOnly: false, requiresLoop: false, confirmedDamage: true,
    phases: [{ ...phase("smite-radiant", "impact", 36, 10, { anchor: "t" }), id: "f-smite-radiant-A-blessed" }] },
];
