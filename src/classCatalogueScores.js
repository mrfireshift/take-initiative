// Studio handoff 28 December. The closing frame of the entry is F0 of the loop.
const own = { party: true, visibleOnly: true, count: 1, variant: "A", selfOnly: true, endsUnder: true, requiresLoop: true };
const phase = (key, phase, frames, accent, more = {}) => {
  const clip = "f-" + key + "-A";
  return { id: clip, clip, phase, frames, anchor: "c", dpi: 160, side: phase === "loop" ? 400 : 480,
    ...(accent == null ? {} : { accent }), ...more };
};
const sequence = (name, accent, { at = 0, ...more } = {}) => [
  phase(name + "-entra", "cast", 45, accent, { at, stop: 44, ...more }),
  phase(name + "-ciclo", "loop", 120, null, { at: at + 44, fadeOut: 9, follows: true, ...more }),
  phase(name + "-fine", "end", 33, 9, more),
];

export const countercharm = "bardo-controfascino";
export const nightSteps = "chierico-dominio-del-crepuscolo-passi-nella-notte";
export const genieGift = "warlock-il-genio-dono-elementale";
export const genies = ["dao", "djinni", "efreeti", "marid"];
export const primal = "ranger-signore-delle-bestie-compagno-primordiale";
export const frenzy = "barbaro-cammino-del-berserker-frenesia";
export const reckless = "barbaro-attacco-irruento";
export const vigilant = "chierico-dominio-del-crepuscolo-benedizione-vigile";
export const blessed = "chierico-colpi-benedetti";
export const lethargy = "warlock-suppliche-occulte-lancia-della-letargia";
const maneuvers = [
  ["guerriero-maestro-di-battaglia-manovre-", "master"],
  ["tecnica-superiore-", "technique"],
  ["talento-adepto-marziale-", "adept"],
].flatMap(([prefix, use]) => ["attacco-adescante","colpo-distraente"].map(slug => {
  const taunt = slug === "attacco-adescante";
  const on = { anchor: "t", ...(!taunt ? { aim: "flip" } : {}) };
  const maneuver = taunt ? "adesca" : "distrae";
  const phases = [
    { ...phase("maneuver", "impact", 22, 6, { aim: true, side: 640 }), id: "f-maneuver-A-" + slug },
    phase(maneuver + "-entra", "impact", taunt ? 37 : 45, 13, { ...on, stop: taunt ? 36 : 44 }),
    phase(maneuver + "-ciclo", "loop", 120, null, { ...on, at: taunt ? 36 : 44, fadeOut: 9, follows: true }),
    phase(maneuver + "-fine", "end", taunt ? 26 : 48, taunt ? 10 : 22, { ...on, ...(!taunt ? { exit: "expired", asLoop: "f-distrae-ciclo-A" } : {}) }),
    ...(!taunt ? [phase("distrae-consumo", "end", 39, 16, { ...on, exit: "spent", asLoop: "f-distrae-ciclo-A" })] : []),
  ];
  return { ...own, id: prefix + slug, name: taunt ? "Attacco Adescante" : "Colpo Distraente", level: 3, selfOnly: false,
    maneuver, phases: phases.map(p => ({ ...p, id: p.id + "-" + use })) };
}));

// All alternative exits still belong above every opening and loop in the same score.
const closeLast = phases => [...phases.filter(p => p.phase !== "end"), ...phases.filter(p => p.phase === "end")];
export const classCatalogueScores = [
  { ...own, id: "warlock-suppliche-occulte-mantello-di-mosche", name: "Mantello di Mosche", level: 5,
    phases: sequence("mosche", 16, { fixed: true }) },
  { ...own, id: countercharm, selfOnly: false, name: "Controfascino", level: 6, element: "canto",
    phases: closeLast([
      { id: "f-voice-B-countercharm", clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8, element: "canto" },
      ...sequence("canto", 14, { element: "canto", at: 9 }),
      ...sequence("eco", 14, { element: "eco", anchor: "t" }),
    ]) },
  { ...own, id: nightSteps, name: "Passi nella Notte", level: 6, appliedFlight: true, phases: sequence("notte", 19) },
  // The patron selection belongs to the sheet. Never put the choice on the public channel.
  { ...own, id: genieGift, name: "Dono Elementale", level: 6, appliedFlight: true, casterOnly: true,
    phases: closeLast(genies.flatMap(element => sequence(element, 19, { element }))) },
  { ...own, id: primal, name: "Compagno Primordiale", level: 3, selfOnly: false, confirmedPlace: true, requiresLoop: false,
    phases: [
      phase("acero-entra", "cast", 48, 10, { anchor: "dest", fixed: true, layer: "DRAWING" }),
      phase("acero-fine", "end", 34, 9, { anchor: "dest", fixed: true, layer: "DRAWING" }),
    ] },
  { ...own, id: frenzy, name: "Frenesia", level: 3, joins: { id: "barbaro-ira", at: 16 },
    phases: [phase("frenesia-accento", "impact", 44, 12)] },
  { ...own, id: reckless, name: "Attacco Irruento", level: 2, appliedPill: true, faceLeft: true,
    phases: sequence("rischio", 17) },
  { ...own, id: vigilant, name: "Benedizione Vigile", level: 1, appliedPill: true, selfOnly: false,
    phases: [
      ...["entra","dono","destra"].map(gift => phase("vigile-" + gift, "cast", 45, 20, { anchor: "t", stop: 44, gift })),
      phase("vigile-ciclo", "loop", 120, null, { anchor: "t", at: 44, fadeOut: 9, follows: true }),
      phase("vigile-fine", "end", 33, 10, { anchor: "t" }),
    ] },
  { ...own, id: blessed, name: "Colpi Benedetti", level: 8, selfOnly: false, requiresLoop: false, confirmedDamage: true,
    phases: [{ ...phase("smite-radiant", "impact", 36, 10, { anchor: "t" }), id: "f-smite-radiant-A-blessed" }] },
  ...maneuvers,
  { ...own, id: lethargy, name: "Lancia della Letargia", level: 5, selfOnly: false, appliedPill: true, postContact: 8,
    phases: sequence("letargia", 20, { anchor: "t" }).map(p => p.phase === "end" ? { ...p, accent: 10 } : p) },
];
