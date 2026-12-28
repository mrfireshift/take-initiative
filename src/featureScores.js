import { rogueScores } from "./rogueScores.js";

import { wizardScores } from "./wizardScores.js";
import { TECHNIQUE_PREFIX } from "./classProgression.js";
import { HEALING, QUICK_HEAL, WHOLENESS } from "./monkOptions.js";

// Class features with approved local clips, apart from the spells: they are never listed or cast as one.
// Offsets in 30 fps frames from the activation. The spent die says nothing about the outcome of the roll.
const SPENT_ON = "Per l'animazione, seleziona sulla mappa la creatura bersaglio.";
const own = { level: 1, count: 1, variant: "B", party: true, visibleOnly: true };
const gesture = (clip, anchor, frames, accent, at = 0, more = {}) =>
  ({ id: clip, clip, phase: "impact", anchor, side: 480, dpi: 160, frames, accent, ...(at ? { at } : {}), ...more });
const held = (clip, anchor, at, fadeOut = 9) =>
  ({ id: clip, clip, phase: "loop", anchor, side: 400, dpi: 160, frames: 120, at, fade: 10, fadeOut });
// The Bard's voice opens other features too: the same clip, with an id of its own in each score.
const voice = (use) => ({ id: `f-voice-B-${use}`, clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 });

// The Cleric's light leaves the Cleric and reaches each creature in its own time: perCell, frames for each square between the two.
const holy = { level: 2, count: 16, areaTargets: true, excludeSelf: true, variant: "A", party: true, visibleOnly: true };
const answer = (clip, frames, accent, at, perCell, more = {}) => gesture(clip, "t", frames, accent, at, { ...(perCell ? { perCell } : {}), ...more });
const answered = (clip, at, perCell = 0, fadeOut = 9) => ({ ...held(clip, "t", at, fadeOut), ...(perCell ? { perCell } : {}) });
const channel = (domain, use = "") => gesture(`f-channel-${domain}-A`, "c", 48, 19, 0, use ? { id: `f-channel-${domain}-A-${use}` } : {});
const mend = (use, anchor, at = 0, more = {}) => gesture("f-mend-A", anchor, 50, 16, at, { id: `f-mend-A-${use}`, ...more });
// Nine metres around the Cleric, 13.5 squares of clip.
const around = (clip, side, frames, more) => ({ id: clip, clip, anchor: "a6", side, dpi: side / 13.5, frames, ...more });
const DAWN_FRONT = [3, 6, 9, 12, 15, 19, 26];
// The Barbarian's Rage, and the paths whose features start with it.
const RAGE = "barbaro-ira";
const STORM = "barbaro-cammino-dell-araldo-della-tempesta-aura-tempestosa";
const TOTEM = "barbaro-cammino-del-combattente-totemico";
const BEAST = "barbaro-cammino-della-bestia-forma-della-bestia";
const SURGE = "barbaro-cammino-della-magia-selvaggia-impeto-selvaggio";
// The storm of each environment, three metres around the Barbarian: five squares of clip.
const TEMPESTS = { deserto: "f-tempest-desert-A", mare: "f-tempest-sea-A", tundra: "f-tempest-tundra-A" };
const tempest = (land, use = "") => ({ id: `${TEMPESTS[land]}${use ? `-${use}` : ""}`, clip: TEMPESTS[land], phase: "impact", anchor: "a2", side: 800, dpi: 160,
  frames: 48, accent: 16, ...(use ? {} : { element: land }) });
const HEALED = "Per l'animazione, seleziona chi recupera punti ferita";
const WARLOCK = "warlock-";
// The Ranger. What flies between two creatures: a strip five squares long, stretched to the distance.
const flying = (clip, far, more = {}) => ({ id: clip, clip, phase: "travel", anchor: "ray", side: 320, width: 1120, distance: 800, dpi: 160, frames: 20, accent: 8, far, ...more });
const leaving = (clip, frames, accent) => ({ ...gesture(clip, "c", frames, accent), phase: "end" });
// The swarm goes out and comes back. Beside the target it crosses at once; farther it flies, and the gestures around the
// flight are cut short. done: what it does there, at 8 or at 15, over both flights.
const swarm = (use, done) => [
  gesture("f-swarm-leaves-A", "c", 36, 10, 0, { id: `f-swarm-leaves-A-${use}`, near: 0, aim: true }),
  gesture("f-swarm-leaves-A", "c", 36, 10, 0, { id: `f-swarm-leaves-A-${use}-far`, far: 0, stop: 18, fadeOut: 5, aim: true }),
  flying("f-swarm-flies-A", 8, { id: `f-swarm-flies-A-${use}` }),
  flying("f-swarm-flies-A", 34, { id: `f-swarm-flies-A-${use}-back`, anchor: "back" }),
  ...done,
  gesture("f-swarm-returns-A", "c", 38, 13, 0, { id: `f-swarm-returns-A-${use}`, near: 25, aim: true }),
  gesture("f-swarm-returns-A", "c", 38, 13, 0, { id: `f-swarm-returns-A-${use}-far`, far: 40, fade: 6, aim: true }),
];
// The whirl's two blades, opposite each other: the angle of the first at each frame, clockwise from the east.
const blade = (frame) => { const t = Math.max(0, Math.min(1, (frame - 1) / 23)); return -2.35 + 3 * Math.PI * t * t * (3 - 2 * t); };
const passes = (frame, angle) => [0, Math.PI].some((side) => Math.floor((blade(frame) + side - angle) / (2 * Math.PI)) !== Math.floor((blade(frame - 1) + side - angle) / (2 * Math.PI)));
// Frames before a creature at this angle is cut: its clip starts four before the blade passes over it.
export const whirlDelay = (angle) => { for (let frame = 5; frame < 40; frame++) if (passes(frame, angle)) return frame - 4; return 8; };
// Where the swarm's gust or a leap may go: metres of the rule, as the feet the map's tool measures.
export const placeRangeFeet = (score) => Math.round((score?.placeMeters || 9) / 0.3);

// The Fighter. What its clips say by the order of the creatures: selected on the map, or named by the attack console.
const ANYWHERE = Infinity;
const fighter = { ...holy, count: 1, areaTargets: false };
const ADEPT = "talento-adepto-marziale-";
const MANEUVERS = "guerriero-maestro-di-battaglia-manovre-";
const ARROWS = "guerriero-arciere-arcano-tiro-arcano-freccia-";
const RUNES = "guerriero-cavaliere-runico-intagliatore-di-rune-runa-";
const PSIONIC = "guerriero-guerriero-psionico-";
// Battle Master, Martial Adept and Superior Technique share the clips, with distinct phase IDs.
const maneuvers = (slug, score) => [[MANEUVERS, ""], [ADEPT, "-adept"], [TECHNIQUE_PREFIX, "-technique"]]
  .map(([prefix, suffix]) => ({ ...fighter, id: prefix + slug, ...score(slug + suffix) }));
const onSelf = (id, name, level, clip, side, frames, accent, more = {}) => ({ ...fighter, id, name, level, excludeSelf: false, ...more,
  phases: [gesture(clip, "c", frames, accent, 0, { side })] });
const blow = (use, done) => [gesture("f-maneuver-A", "c", 22, 6, 0, { id: `f-maneuver-A-${use}`, side: 640, aim: true }), ...done];
const stays = (clip, side, at, more = {}) => ({ ...answered(clip, at), side, ...more });
// shot: the arrow's flight. The clip starts so that its frame lands falls as the tip reaches the creature: at, when the flight
// starts; frames, how long the tip travels (partyLayers.js).
const STRAIGHT = { at: 7, frames: 13, lands: 7 };
const CURVED = { at: 6, frames: 18, lands: 14 };
const flight = (use, more = {}) => ({ id: `f-arrow-flies-A-${use}`, clip: "f-arrow-flies-A", phase: "travel", anchor: "ray", side: 320, width: 1120, distance: 800, dpi: 160,
  frames: 16, accent: 8, at: 7, ...more });
const curve = (use, more = {}) => flight(use, { id: `f-arrow-curves-A-${use}`, clip: "f-arrow-curves-A", side: 560, frames: 22, accent: 11, at: 6, ...more });
const arrow = (use, done, flies = flight(use)) => [gesture("f-arrow-leaves-A", "c", 22, 8, 0, { id: `f-arrow-leaves-A-${use}`, side: 640, aim: true }), flies, ...done];
const pierced = (clip, side, frames, accent, more = {}) => answer(clip, frames, accent, 0, 0, { side, aim: true, shot: STRAIGHT, ...more });
// A save passed: the arrow lands all the same, without its magic.
const landed = (use, more = {}) => pierced("f-arrow-lands-A", 720, 28, 7, { id: `f-arrow-lands-A-${use}`, when: "passed", ...more });
const bound = (opens, holds, when) => [pierced(opens, 720, 48, 7, when), { ...stays(holds, 720, 36), aim: true, shot: STRAIGHT, ...when }];
const rune = (clip) => gesture(clip, "c", 50, 15, 0, { side: 720 });
const guard = (use) => [answer("f-parry-A", 36, 7, 0, 0, { id: `f-parry-A-${use}`, side: 640, fallen: true, aim: true })];

// The Sorcerer.
const SORCERER = "stregone-";
const SHADOW = `${SORCERER}magia-delle-ombre-`;
const TEMPEST = `${SORCERER}stregoneria-della-tempesta-`;
const DIVINE = `${SORCERER}anima-divina-`;
const CLOCKWORK = `${SORCERER}anima-meccanica-`;
const AFFINITY = `${DIVINE}magia-divina-`;
const crosses = (use, anchor, at, more = {}) => gesture("p-recover-H", anchor, 51, 13, at, { id: `p-recover-H-${use}`, side: 960, dpi: 320, ...more });
const beneath = (phase, side) => ({ ...phase, side, layer: "DRAWING" });

// The Druid. balm: leaves of light, then the crosses.
const DRUID = "druido-";
const MOON = `${DRUID}circolo-della-luna-`;
const DREAMS = `${DRUID}circolo-dei-sogni-`;
const SHEPHERD = `${DRUID}circolo-del-pastore-`;
const WILDFIRE = `${DRUID}circolo-della-fiamma-`;
const SPORES = `${DRUID}circolo-delle-spore-`;
const SPIRIT_TOTEM = `${SHEPHERD}totem-spirituale`;
const STARRY = `${DRUID}circolo-delle-stelle-forma-siderale`;
const ELEMENTALS = ["earth", "fire", "water", "air"];
const SPIRITS = [["falco", "hawk"], ["orso", "bear"], ["unicorno", "unicorn"]];
const STARS = [["arciere", "archer"], ["calice", "chalice"], ["drago", "dragon"]];
const PATH = { hide: 12, move: 16, show: 26 };
const balm = (use, anchor, more = {}) => gesture("f-balm-A", anchor, 50, 16, 0, { id: `f-balm-A-${use}`, ...more });
const burns = (use, at, more = {}) => answer("f-wildfire-burns-A", 42, 12, at, 0, { id: `f-wildfire-burns-A-${use}`, ...more });
const path = (use = "") => [["leaves", "origin", 34, 9, 0], ["lands", "dest", 48, 10, 16]].map(([way, anchor, frames, accent, at]) =>
  gesture(`f-hidden-path-${way}-A`, anchor, frames, accent, at, { aim: true, ...(use ? { id: `f-hidden-path-${way}-A-${use}` } : {}) }));

// hint: what the sheet and the console say when the clips need a token selected on the map.
export const featureVisualHint = (featureId) => featureScores.find((score) => score.id === featureId)?.hint || "";
// The damage types a feature's clips tell apart, for the one the GM chooses in the console.
// None when the feature's own variant tells (variantOf).
export const featureVisualElements = (featureId) => { const score = featureScores.find((entry) => entry.id === featureId);
  return score?.variantOf ? [] : [...new Set((score?.phases || []).map((phase) => phase.element).filter(Boolean))]; };
// The hint of a feature, with those of the ones it starts by itself: they are activated together, with one selection.
export const activationVisualHint = (feature, enabledIds = []) => [featureVisualHint(feature?.id),
  ...(feature?.autoActivateFeatureIds || []).filter((id) => enabledIds.includes(id) && featureVisualHint(id))
    .map((id) => `${featureScores.find((score) => score.id === id).name}: ${featureVisualHint(id)}`)].filter(Boolean).join(" ");
// manual: nothing in the game starts it, so the sheet and the console offer «Mostra animazione».
export const visualButtons = (id) => featureScores.find(s => s.id === id)?.visualButtons;
export const isManualFeatureVisual = (featureId) => featureScores.some((score) => score.id === featureId && score.manual);

// What a feature's card offers besides its own controls: a point to choose on the map (place), for the feature itself or for
// the variant active; or the clips of that variant, shown by hand. From the variant's own card when the sheet has it.
export const repeatedFeatureVisual = (featureId, choiceId = "", enabledIds = []) => {
  const variants = choiceId ? [`${featureId}-risultato-${choiceId}`, `${featureId}-${choiceId}`] : [];
  return featureScores.find((score) => (score.id === featureId && score.place)
    || (variants.includes(score.id) && !enabledIds.includes(score.id) && (score.place || score.manual))) || null;
};
// Frames before a feature's clips start, when they join the opening of another (joins): elapsed, the frames already gone by
// since then. Later than that they start at once.
export const joinWait = (score, elapsed, activeIds = []) => {
  if (!score?.joins || !Number.isFinite(elapsed)) return 0;
  const behind = Math.max(0, ...Object.entries(score.joins.after || {}).filter(([id]) => activeIds.includes(id)).map(([, frames]) => frames));
  return Math.max(0, Math.round(score.joins.at + behind - elapsed));
};

// passedBy: the label of the creature the effect leaves for its target, chosen on the card for the clips (Beguiling Twist).
export const featurePassedByLabel = (featureId) => featureScores.find((score) => score.id === featureId)?.passedBy || "";
// The variant chosen, for the loops that tell them apart.
export const featureLoopFacts = (featureId, choiceId) => (choiceId && featureScores.some((score) => score.id === featureId && score.byChoice)
  ? { facts: { element: choiceId } } : {});

// looks: the aspect that another feature's option, set on the sheet, gives to this one (Otherworldly Wings, by the affinity of
// Divine Magic). With none set, or with several that disagree, the first.
export const featureLook = (featureId, enabledIds = []) => {
  const looks = featureScores.find((score) => score.id === featureId)?.looks;
  if (!looks) return "";
  const fixed = new Set(enabledIds.map((id) => looks[id]).filter(Boolean));
  return fixed.size === 1 ? [...fixed][0] : Object.values(looks)[0];
};
// kept: clips that last on a creature with nothing in the game behind them: raised, struck and ended from the card.
export const keptFeatureVisual = (featureId) => featureScores.find((score) => score.id === featureId && score.kept) || null;

// on: clips with a point to choose, offered on the card of another feature that has more than one (Telekinetic Adept).
// onChoice: only while that variant is the one active (Unicorn Spirit).
export const placedFeatureVisuals = (featureId, choiceId = "") => featureScores.filter((score) => score.on === featureId && (!score.onChoice || score.onChoice === choiceId));
// endsWith: the loop goes when that number of the character runs out (Symbiotic Entity's temporary hit points). Where the
// character's hit points are not told, it stays.
export const lapsedFeatureVisual = (featureId, meta) => {
  const field = featureScores.find((score) => score.id === featureId)?.endsWith;
  return !!field && Object.hasOwn(meta || {}, "hp") && !(Number(meta[field]) > 0) && !(Number(meta.hp) > Number(meta.hpMax));
};
// stay: what the clips keep at points of the map, moved, used and put out from the card; with the feature active only (during).
export const stayingFeatureVisual = (featureId) => featureScores.find((score) => score.id === featureId && score.place === "stay") || null;
// guards: the clips stand between whoever is protected (the character itself, or the one chosen) and whoever struck.
export const guardsFeature = (featureId) => featureScores.some((score) => score.id === featureId && score.guards);
// ordered: the creatures are selected as the blow goes. from: the one it leaves for the last; before: the one it came from.
// Of three, with two alone, the one struck in between is the character.
export const orderedFacts = (score, sourceId, ids) => (!score?.ordered || ids.length < 2 ? {} : ids.length > 2 ? { before: ids[0], from: ids[1] }
  : score.ordered > 2 ? { before: ids[0], from: sourceId } : { from: ids[0] });

// A blow whose clips have a cue of their own, beside those of the activation (Slayer's Prey).
export const strikesOnCue = (featureId) => featureScores.some((score) => score.id === featureId && score.strike && score.phases.some((phase) => phase.when === "hit"));

// silentChoices: the outcomes chosen with the feature that show nothing (a passed save).
export const isSilentFeatureChoice = (featureId, choiceId) => !!choiceId
  && featureScores.some((score) => score.id === featureId && score.silentChoices?.includes(choiceId));

export const featureScores = [
  ...wizardScores,
  { id: "bardo-ispirazione-bardica", name: "Ispirazione Bardica", level: 1, count: 1, variant: "B", party: true, visibleOnly: true, excludeSelf: true, phases: [
    { id: "f-voice-B", clip: "f-voice-B", phase: "cast", anchor: "c", side: 480, dpi: 160, frames: 36, accent: 8 },
    { id: "f-gift-B", clip: "f-gift-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 66, at: 12, accent: 28 },
    { id: "f-die-B", clip: "f-die-B", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 120, at: 62, fade: 12, fadeOut: 7 },
    { id: "f-spent-B", clip: "f-spent-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 42, accent: 11, when: "spend" },
  ] },
  { ...fighter, id: QUICK_HEAL, name: "Guarigione Rapida", level: 4, excludeSelf: false, phases: [balm("quick-heal", "c")] },
  { ...fighter, id: WHOLENESS, name: "Integrità del Corpo", level: 6, excludeSelf: false, phases: [balm("wholeness", "c")] },
  { ...fighter, id: HEALING, name: "Mano Guaritrice", level: 3, excludeSelf: false, phases: [balm("mercy", "t")] },
  // The save is already failed when it starts (the console or the card). The fist leaves the Monk: aim turns it towards the
  // target, z keeps it over the wave, and the wave over what is held. single: one held wave per creature, even when two Monks stun it.
  { id: "monaco-colpo-stordente", name: "Colpo Stordente", level: 5, count: 1, variant: "B", party: true, visibleOnly: true, excludeSelf: true, single: true, phases: [
    { id: "f-fist-B", clip: "f-fist-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 32, accent: 13, aim: true, z: 2 },
    { id: "f-wave-B", clip: "f-wave-B", phase: "impact", anchor: "t", side: 480, dpi: 160, frames: 38, at: 7, accent: 6, z: 1 },
    { id: "f-held-B", clip: "f-held-B", phase: "loop", anchor: "t", side: 400, dpi: 160, frames: 120, at: 29, fade: 10, fadeOut: 5 },
    { id: "f-freed-B", clip: "f-freed-B", phase: "end", anchor: "t", side: 480, dpi: 160, frames: 26, accent: 9 },
  ] },
  // The same die as Bardic Inspiration, passed on: the same clips.
  { ...own, id: "bardo-collegio-dell-eloquenza-ispirazione-contagiosa", name: "Ispirazione Contagiosa", excludeSelf: true, phases: [
    voice("contagious"),
    gesture("f-gift-B", "t", 66, 28, 12, { id: "f-gift-B-contagious" }),
    { ...held("f-die-B", "t", 62, 7), id: "f-die-B-contagious", fade: 12 },
    gesture("f-spent-B", "t", 42, 11, 0, { id: "f-spent-B-contagious", when: "spend" }),
  ] },
  { ...own, id: "bardo-collegio-dell-eloquenza-parole-inquietanti", name: "Parole Inquietanti", phases: [
    voice("unsettling"),
    gesture("f-unsettle-B", "t", 40, 12, 12),
    held("f-unsettled-B", "t", 38, 7),
    gesture("f-subtracted-B", "t", 34, 8, 0, { when: "spend" }),
  ] },
  // Only the creatures that failed the save are selected.
  { ...own, id: "bardo-collegio-dell-incanto-esibizione-estasiante", name: "Esibizione Estasiante", count: 16, areaTargets: true, excludeSelf: true, phases: [
    gesture("f-enthrall-B", "t", 46, 22),
    held("f-enthralled-B", "t", 34),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-manto-di-maesta", name: "Manto di Maestà", phases: [
    gesture("f-majesty-B", "c", 48, 20),
    held("f-crown-B", "c", 36),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-maesta-inviolabile", name: "Maestà Inviolabile", phases: [
    gesture("f-inviolable-B", "c", 44, 18),
    held("f-rays-B", "c", 33),
  ] },
  // The target is the object's token, never the Bard.
  { ...own, id: "bardo-collegio-della-creazione-creazione-animata", name: "Creazione Animata", excludeSelf: true, phases: [
    voice("animating"),
    gesture("f-animate-B", "t", 50, 22, 12),
    held("f-dance-B", "t", 48),
  ] },
  // The guard closes and the label stays: no loop.
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-difensivo", name: "Virtuosismo Difensivo", phases: [
    gesture("f-guard-B", "c", 44, 19),
  ] },
  // strike: the attack console plays it on a hit. The arc goes on to the second creature the die damages.
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-tagliente", name: "Virtuosismo Tagliente", excludeSelf: true, strike: "secondary", phases: [
    gesture("f-slash-B", "t", 28, 9, 0, { aim: true }),
  ] },
  { ...own, id: "bardo-collegio-delle-spade-virtuosismo-della-lama-virtuosismo-mobile", name: "Virtuosismo Mobile", excludeSelf: true, strike: "target", phases: [
    gesture("f-thrust-B", "t", 34, 8, 0, { aim: true }),
  ] },
  // bySpend: also when the GM spends its die by hand, on the one creature selected on the map.
  { ...own, id: "bardo-collegio-dei-sussurri-lame-psichiche", name: "Lame Psichiche", excludeSelf: true, strike: "target", bySpend: true, hint: SPENT_ON, phases: [
    gesture("f-psyblade-B", "t", 38, 13, 0, { aim: true }),
  ] },
  // On the creature whose roll is cut, whoever it was about to hit.
  { ...own, id: "bardo-collegio-della-sapienza-parole-taglienti", name: "Parole Taglienti", excludeSelf: true, bySpend: true, hint: SPENT_ON, phases: [
    voice("cutting"),
    gesture("f-cutting-B", "t", 34, 11, 12, { aim: true }),
  ] },
  { ...own, id: "bardo-collegio-dell-incanto-manto-di-ispirazione", name: "Manto di Ispirazione", count: 16, areaTargets: true, phases: [
    gesture("f-mantle-B", "c", 42, 14),
    gesture("f-bestow-B", "t", 48, 20, 14),
  ] },
  // casterOnly: the GM and the Bard's player alone. The victim must not learn who did it.
  { ...own, id: "bardo-collegio-dei-sussurri-parole-di-terrore", name: "Parole di Terrore", excludeSelf: true, casterOnly: true, phases: [
    gesture("f-dread-B", "t", 54, 28),
    held("f-dreaded-B", "t", 42),
  ] },
  { ...own, id: "bardo-collegio-dei-sussurri-conoscenze-dell-ombra", name: "Conoscenze dell'Ombra", excludeSelf: true, casterOnly: true, phases: [
    gesture("f-secret-B", "t", 48, 24),
    held("f-secrets-B", "t", 36),
  ] },
  // The object takes shape on its token, when one is selected within 3 m; many objects have none, and the voice is enough.
  { ...own, id: "bardo-collegio-della-creazione-compimento-della-creazione", name: "Compimento della Creazione", excludeSelf: true, optionalTargetMeters: 3,
    hint: "Per l'animazione, seleziona la pedina dell'oggetto creato, entro 3 m dal Bardo.", phases: [
    voice("creating"),
    gesture("f-create-B", "t", 64, 36, 12),
  ] },

  // The Cleric, base class. Only the undead that failed the save are selected; with none, the sign alone.
  { ...holy, id: "chierico-incanalare-divinita-scacciare-non-morti", name: "Scacciare Non Morti", phases: [
    gesture("f-rebuke-A", "c", 50, 20),
    answer("f-repel-A", 38, 13, 7, 3, { aim: true, z: 1 }),
    answer("f-turn-A", 44, 13, 7, 3),
    answered("f-turned-A", 37, 3),
  ] },
  { ...holy, id: "chierico-distruggere-non-morti", name: "Distruggere Non Morti", level: 5, manual: true, needsTarget: true, optionalTargetMeters: 9,
    hint: "Seleziona i non morti distrutti, entro 9 m.", phases: [
    gesture("f-rebuke-A", "c", 50, 20, 0, { id: "f-rebuke-A-destroy" }),
    answer("f-repel-A", 38, 13, 7, 3, { id: "f-repel-A-destroy", aim: true, z: 1 }),
    answer("f-destroyed-A", 60, 21, 7, 3),
  ] },
  // Shown only when the request is granted.
  { ...holy, id: "chierico-intervento-divino", name: "Intervento Divino", level: 10, manual: true, phases: [
    gesture("f-miracle-A", "c", 90, 26, 0, { side: 960 }),
  ] },

  // Divine Strike: one gesture, the colour of the Domain's damage. The console plays it on a hit, with the die.
  { ...holy, id: "chierico-dominio-del-crepuscolo-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-radiant-A", "t", 36, 10, 0, { id: "f-smite-radiant-A-twilight" }),
  ] },
  { ...holy, id: "chierico-dominio-della-vita-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-radiant-A", "t", 36, 10, 0, { id: "f-smite-radiant-A-life" }),
  ] },
  { ...holy, id: "chierico-dominio-della-forgia-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-fire-A", "t", 36, 10, 0, { id: "f-smite-fire-A-forge" }),
  ] },
  { ...holy, id: "chierico-dominio-della-guerra-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-weapon-A", "t", 36, 10, 0, { id: "f-smite-weapon-A-war" }),
  ] },
  { ...holy, id: "chierico-dominio-dell-inganno-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-poison-A", "t", 36, 10, 0, { id: "f-smite-poison-A-trickery" }),
  ] },
  { ...holy, id: "chierico-dominio-dell-ordine-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-psychic-A", "t", 36, 10, 0, { id: "f-smite-psychic-A-order" }),
  ] },
  { ...holy, id: "chierico-dominio-della-tempesta-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", phases: [
    gesture("f-smite-thunder-A", "t", 36, 10, 0, { id: "f-smite-thunder-A-tempest" }),
  ] },
  // Chosen at each hit: element keeps the phase of the damage dealt, or the score's own.
  { ...holy, id: "chierico-dominio-della-natura-colpo-divino", name: "Colpo Divino", level: 8, strike: "target", element: "fire", phases: [
    gesture("f-smite-fire-A", "t", 36, 10, 0, { id: "f-smite-fire-A-nature", element: "fire" }),
    gesture("f-smite-cold-A", "t", 36, 10, 0, { id: "f-smite-cold-A-nature", element: "cold" }),
    gesture("f-smite-lightning-A", "t", 36, 10, 0, { id: "f-smite-lightning-A-nature", element: "lightning" }),
  ] },

  // Twilight Domain. The loop follows the Cleric; the gift goes to the one creature that takes the benefit.
  ...[["santuario-del-crepuscolo", "Santuario del Crepuscolo", ""], ["santuario-homebrew", "Santuario del Crepuscolo (homebrew)", "-home"]].map(([id, name, use]) => (
    { ...holy, id: `chierico-dominio-del-crepuscolo-incanalare-divinita-${id}`, name, excludeSelf: false, phases: [
      around("f-dusk-A", 1296, 72, { id: `f-dusk-A${use}`, phase: "impact", accent: 19 }),
      around("f-twilight-A", 1080, 120, { id: `f-twilight-A${use}`, phase: "loop", at: 60, fade: 10, fadeOut: 14 }),
      gesture("f-solace-A", "t", 50, 20, 0, { id: `f-solace-A${use}`, when: "gift" }),
    ] })),

  // Trickery Domain. The same clips on the Cleric and on every copy: nothing tells them apart. Only the copies vanish.
  { ...holy, id: "chierico-dominio-dell-inganno-incanalare-divinita-invocare-duplicato", name: "Invocare Duplicato", count: 4, areaTargets: false,
    optionalTargetMeters: 9, copies: true, hint: "Per l'animazione, seleziona le pedine delle copie, entro 9 m.", phases: [
    gesture("f-double-A", "c", 48, 18),
    gesture("f-double-A", "t", 48, 18, 0, { id: "f-double-A-copy" }),
    held("f-doubled-A", "c", 32),
    { ...held("f-doubled-A", "t", 32), id: "f-doubled-A-copy" },
    gesture("f-undouble-A", "t", 32, 7, 0, { phase: "end" }),
  ] },
  // No loop while invisible: it would show where the Cleric is.
  { ...holy, id: "chierico-dominio-dell-inganno-incanalare-divinita-manto-di-ombre", name: "Manto di Ombre", level: 6, excludeSelf: false, phases: [
    gesture("f-shroud-A", "c", 46, 26),
    gesture("f-unshroud-A", "c", 34, 7, 0, { phase: "end" }),
  ] },

  // Order Domain. The wrath comes with Divine Strike: it waits for the blow. Its loop leaves at once, under the strike.
  { ...holy, id: "chierico-dominio-dell-ordine-incanalare-divinita-pretesa-dell-ordine", name: "Pretesa dell'Ordine", phases: [
    channel("order"),
    answer("f-command-A", 50, 22, 5, 3),
    answered("f-commanded-A", 41, 3),
  ] },
  { ...holy, id: "chierico-dominio-dell-ordine-ira-dell-ordine", name: "Ira dell'Ordine", level: 17, count: 1, areaTargets: false, phases: [
    answer("f-wrath-A", 48, 15, 14),
    answered("f-wrathful-A", 46, 0, 4),
    answer("f-wrath-strike-A", 38, 9, 0, 0, { when: "spend" }),
  ] },

  // Light Domain. The front slows down towards the edge: front, the frame at which a creature's clip starts, 12 before the
  // light gets there, for each square from 0 to 6.
  { ...holy, id: "chierico-dominio-della-luce-incanalare-divinita-fulgore-dell-alba", name: "Fulgore dell'Alba", optionalTargetMeters: 9, dispelsDarkness: true,
    hint: "Per l'animazione, seleziona le creature danneggiate, entro 9 m.", phases: [
    around("f-dawn-A", 1296, 62, { phase: "impact", accent: 18 }),
    answer("f-sunstruck-A", 42, 12, 0, 0, { aim: true, front: DAWN_FRONT, z: 1 }),
    gesture("f-undark-A", "dark", 48, 14, 0, { side: 960, dpi: 120, aim: true, front: DAWN_FRONT }),
  ] },
  // Between the Cleric and the attacker, turned to it.
  { ...holy, id: "chierico-dominio-della-luce-lampo-di-interdizione", name: "Lampo di Interdizione", level: 1, count: 1, areaTargets: false, byReaction: true,
    optionalTargetMeters: 9, hint: "Per l'animazione, seleziona chi attacca.", phases: [
    gesture("f-ward-A", "c", 36, 8, 0, { aim: true }),
  ] },
  { ...holy, id: "chierico-dominio-della-luce-corona-di-luce", name: "Corona di Luce", level: 17, excludeSelf: false, phases: [
    gesture("f-corona-A", "c", 60, 20, 0, { side: 800 }),
    { ...held("f-corona-held-A", "c", 42), side: 640 },
  ] },

  // Nature Domain.
  { ...holy, id: "chierico-dominio-della-natura-incanalare-divinita-charme-su-animali-e-vegetali", name: "Charme su Animali e Vegetali", phases: [
    channel("nature"),
    answer("f-charm-A", 50, 22, 5, 3),
    answered("f-charmed-A", 41, 3),
  ] },
  { ...holy, id: "chierico-dominio-della-natura-mitigare-elementi", name: "Mitigare Elementi", level: 6, count: 1, areaTargets: false, excludeSelf: false, byReaction: true,
    optionalTargetMeters: 9, hint: "Per l'animazione, seleziona chi è protetto.", phases: [
    answer("f-dampen-A", 46, 16, 0),
  ] },

  // Peace Domain.
  { ...holy, id: "chierico-dominio-della-pace-legame-incoraggiante", name: "Legame Incoraggiante", level: 1, excludeSelf: false, phases: [
    answer("f-bond-A", 50, 21, 0),
    answered("f-bonded-A", 34),
  ] },
  { ...holy, id: "chierico-dominio-della-pace-incanalare-divinita-balsamo-della-pace", name: "Balsamo della Pace", optionalTargetMeters: Infinity,
    hint: `${HEALED}.`, phases: [
    channel("peace"),
    mend("balm", "t", 11, { perCell: 3 }),
  ] },
  // The protector leaves its square and arrives beside the creature, on its own side. The token is the GM's to move.
  { ...holy, id: "chierico-dominio-della-pace-legame-protettivo", name: "Legame Protettivo", level: 6, count: 1, areaTargets: false, byReaction: true,
    optionalTargetMeters: 9, hint: "Per l'animazione, seleziona la creatura protetta.", phases: [
    gesture("f-step-A", "c", 34, 9, 0, { aim: true, place: true }),
    gesture("f-shield-A", "beside", 48, 10, 13, { aim: true }),
  ] },

  // Tempest Domain.
  { ...holy, id: "chierico-dominio-della-tempesta-collera-della-tempesta", name: "Collera della Tempesta", level: 1, count: 1, areaTargets: false, byReaction: true,
    element: "lightning", optionalTargetMeters: Infinity, hint: "Per l'animazione, seleziona chi ha colpito il Chierico.", phases: [
    answer("f-storm-lightning-A", 36, 8, 0, 0, { aim: true, element: "lightning" }),
    answer("f-storm-thunder-A", 36, 8, 0, 0, { aim: true, element: "thunder" }),
  ] },
  { ...holy, id: "chierico-dominio-della-tempesta-colpo-del-tuono-e-del-fulmine", name: "Colpo del Tuono e del Fulmine", level: 6, count: 1, areaTargets: false, strike: "target", phases: [
    answer("f-storm-push-A", 34, 8, 0, 0, { aim: true }),
  ] },

  // Grave Domain.
  { ...holy, id: "chierico-dominio-della-tomba-incanalare-divinita-verso-la-tomba", name: "Verso la Tomba", count: 1, areaTargets: false, phases: [
    channel("grave"),
    answer("f-doom-A", 48, 15, 18),
    answered("f-doomed-A", 50, 0, 4),
    answer("f-doom-strike-A", 38, 9, 0, 0, { when: "spend" }),
  ] },
  { ...holy, id: "chierico-dominio-della-tomba-sentinella-alla-porta-della-morte", name: "Sentinella alla Porta della Morte", level: 6, count: 1, areaTargets: false,
    excludeSelf: false, byReaction: true, optionalTargetMeters: 9, hint: "Per l'animazione, seleziona chi ha subito il critico.", phases: [
    answer("f-sentinel-A", 48, 15, 0),
  ] },
  // From the creature that died (fallen) to the one that recovers.
  { ...holy, id: "chierico-dominio-della-tomba-custode-delle-anime", name: "Custode delle Anime", level: 17, count: 2, areaTargets: false, excludeSelf: false,
    manual: true, needsTarget: true, soul: true, optionalTargetMeters: 18, hint: "Seleziona la creatura morta e chi recupera punti ferita (nessuno: il Chierico).", phases: [
    answer("f-soul-A", 56, 22, 0, 0, { aim: true, fallen: true }),
    mend("soul", "t", 36, { fallen: false }),
  ] },

  // Life Domain. Blessed Healer answers a healing spell, which has its own clips on the ally.
  { ...holy, id: "chierico-dominio-della-vita-incanalare-divinita-preservare-vita", name: "Preservare Vita", excludeSelf: false, bySpend: true, signAlone: true,
    optionalTargetMeters: 9, hint: `${HEALED}, entro 9 m.`, phases: [
    channel("life"),
    mend("life", "t", 11, { perCell: 3 }),
  ] },
  { ...holy, id: "chierico-dominio-della-vita-guaritore-benedetto", name: "Guaritore Benedetto", level: 6, manual: true, phases: [
    mend("blessed", "c"),
  ] },

  // The Paladin, base class. The light falls under the blade and grows with the slot spent: slots, the levels of each size.
  // lone: the only sacred blow shown on a hit.
  { ...holy, id: "paladino-punizione-divina", name: "Punizione Divina", count: 1, areaTargets: false, strike: "target", lone: true, phases: [
    answer("f-divine-blade-A", 34, 13, 0, 0, { aim: true, z: 1 }),
    answer("f-divine-low-A", 48, 6, 7, 0, { slots: [1, 1] }),
    answer("f-divine-mid-A", 48, 6, 7, 0, { side: 640, slots: [2, 3] }),
    answer("f-divine-high-A", 48, 6, 7, 0, { side: 800, slots: [4, 9] }),
  ] },
  { ...holy, id: "paladino-imposizione-delle-mani", name: "Imposizione delle Mani", level: 1, count: 1, areaTargets: false, excludeSelf: false, phases: [
    answer("f-lay-A", 50, 16, 0),
  ] },
  { ...holy, id: "paladino-tocco-purificatore", name: "Tocco Purificatore", level: 14, count: 1, areaTargets: false, excludeSelf: false, phases: [
    answer("f-purify-A", 46, 14, 0),
  ] },

  // Three Oaths turn creatures with the same clips. Only those that failed the save are selected.
  ...[["degli-antichi-incanalare-divinita-scacciare-gli-infedeli", "Scacciare gli Infedeli", "faithless"],
    ["delle-sentinelle-incanalare-divinita-abiurare-creature-extraplanari", "Abiurare Creature Extraplanari", "extraplanar"],
    ["di-devozione-incanalare-divinita-scacciare-i-sacrileghi", "Scacciare i Sacrileghi", "unholy"]].map(([id, name, use]) => (
    { ...holy, id: `paladino-giuramento-${id}`, name, level: 3, phases: [
      gesture("f-abjure-A", "c", 50, 20, 0, { id: `f-abjure-A-${use}` }),
      answer("f-abjure-front-A", 38, 13, 7, 3, { id: `f-abjure-front-A-${use}`, aim: true, z: 1 }),
      answer("f-banish-A", 44, 13, 7, 3, { id: `f-banish-A-${use}` }),
      { ...answered("f-banished-A", 37, 3), id: `f-banished-A-${use}` },
    ] })),

  // Oath of the Ancients.
  { ...holy, id: "paladino-giuramento-degli-antichi-incanalare-divinita-collera-della-natura", name: "Collera della Natura", level: 3, count: 1, areaTargets: false, phases: [
    answer("f-vines-A", 48, 15, 0),
    answered("f-vined-A", 32),
  ] },
  { ...holy, id: "paladino-giuramento-degli-antichi-sentinella-imperitura", name: "Sentinella Imperitura", level: 15, phases: [
    gesture("f-undying-A", "c", 48, 15),
  ] },
  { ...holy, id: "paladino-giuramento-degli-antichi-campione-degli-antichi", name: "Campione degli Antichi", level: 20, excludeSelf: false, phases: [
    gesture("f-antlers-A", "c", 58, 21),
    { ...held("f-antlered-A", "c", 42), side: 480 },
  ] },

  // Oath of the Watchers.
  { ...holy, id: "paladino-giuramento-delle-sentinelle-incanalare-divinita-volonta-della-sentinella", name: "Volontà della Sentinella", level: 3, excludeSelf: false, phases: [
    answer("f-watch-A", 48, 15, 0, 3),
    answered("f-watched-A", 32, 3),
  ] },
  { ...holy, id: "paladino-giuramento-delle-sentinelle-baluardo-dei-mortali", name: "Baluardo dei Mortali", level: 20, excludeSelf: false, phases: [
    gesture("f-bulwark-A", "c", 56, 18),
    held("f-bulwark-held-A", "c", 40),
  ] },

  // Oath of Conquest.
  { ...holy, id: "paladino-giuramento-di-conquista-incanalare-divinita-presenza-conquistatrice", name: "Presenza Conquistatrice", level: 3, phases: [
    gesture("f-gauntlet-A", "c", 54, 18, 0, { side: 640 }),
    answer("f-cow-A", 48, 14, 10, 3, { side: 640 }),
    answered("f-cowed-A", 40, 3),
  ] },
  { ...holy, id: "paladino-giuramento-di-conquista-intimorire-sprezzante", name: "Intimorire Sprezzante", level: 15, count: 1, areaTargets: false,
    manual: true, needsTarget: true, optionalTargetMeters: Infinity, hint: "Seleziona chi ha colpito il Paladino.", phases: [
    answer("f-scorn-psychic-A", 50, 12, 0),
  ] },
  { ...holy, id: "paladino-giuramento-di-conquista-conquistatore-invincibile", name: "Conquistatore Invincibile", level: 20, excludeSelf: false, phases: [
    gesture("f-conqueror-A", "c", 56, 18),
    held("f-conqueror-held-A", "c", 40),
  ] },

  // Oath of Devotion.
  { ...holy, id: "paladino-giuramento-di-devozione-incanalare-divinita-arma-consacrata", name: "Arma Consacrata", level: 3, excludeSelf: false, phases: [
    gesture("f-hallow-A", "c", 48, 18),
    held("f-hallowed-A", "c", 34),
  ] },
  // The reminder by itself never implies radiant damage.
  { ...holy, id: "paladino-giuramento-di-devozione-nube-sacra", name: "Nube Sacra", level: 20, excludeSelf: false, phases: [
    around("f-nimbus-A", 1296, 62, { phase: "impact", accent: 18 }),
    answer("f-nimbus-strike-A", 42, 12, 0, 0, { aim: true, when: "turn", confirmedDamage: true }),
    around("f-nube-fine-A", 2160, 23, { phase: "end", accent: 5, ground: true, layer: "DRAWING" }),
  ] },

  // Oath of Glory. The vigour goes to whoever takes the temporary hit points, afterBlow: frames after the smite.
  { ...holy, id: "paladino-giuramento-di-gloria-incanalare-divinita-punizione-ispiratrice", name: "Punizione Ispiratrice", level: 3, excludeSelf: false,
    afterBlow: 36, optionalTargetMeters: 9, hint: "Per l'animazione, seleziona chi riceve i punti ferita temporanei, entro 9 m.", phases: [
    answer("f-heartened-A", 48, 20, 0, 3),
  ] },
  // onMiss: shown when the attack is registered as missed (reactionMissVisual.js). fallen: on the creature defended, turned
  // to the attacker.
  { ...holy, id: "paladino-giuramento-di-gloria-difesa-gloriosa", name: "Difesa Gloriosa", level: 15, count: 2, areaTargets: false, excludeSelf: false, onMiss: true,
    hint: "Lo scudo compare con l'avviso di reazione, se l'attacco manca.", phases: [
    answer("f-glory-A", 36, 8, 0, 0, { aim: true, fallen: true }),
  ] },
  { ...holy, id: "paladino-giuramento-di-gloria-leggenda-vivente", name: "Leggenda Vivente", level: 20, excludeSelf: false, phases: [
    gesture("f-legend-A", "c", 56, 18),
    held("f-legend-held-A", "c", 40),
  ] },

  // Oath of Redemption. The wound leaves the ally and reaches the Paladin: home, turned to the Paladin.
  { ...holy, id: "paladino-giuramento-di-redenzione-incanalare-divinita-intimorire-i-violenti", name: "Intimorire i Violenti", level: 3, count: 1, areaTargets: false,
    bySpend: true, optionalTargetMeters: 9, hint: "Per l'animazione, seleziona chi ha inflitto il danno.", phases: [
    answer("f-scorn-radiant-A", 50, 12, 0),
  ] },
  { ...holy, id: "paladino-giuramento-di-redenzione-aura-del-guardiano", name: "Aura del Guardiano", level: 7, count: 1, areaTargets: false, byReaction: true,
    optionalTargetMeters: 9, hint: "Per l'animazione, seleziona l'alleato protetto.", phases: [
    answer("f-wound-leaves-A", 34, 7, 0, 0, { aim: "home" }),
    gesture("f-wound-taken-A", "c", 46, 10, 9, { aim: "home" }),
  ] },
  { ...holy, id: "paladino-giuramento-di-redenzione-spirito-protettivo", name: "Spirito Protettivo", level: 15, manual: true, phases: [
    gesture("f-lay-A", "c", 50, 16, 0, { id: "f-lay-A-spirit" }),
  ] },

  // Oath of Vengeance. Whoever passes the save against Abjure Enemy is only slowed, and its pill says so.
  { ...holy, id: "paladino-giuramento-di-vendetta-incanalare-divinita-abiurare-nemico", name: "Abiurare Nemico", level: 3, count: 1, areaTargets: false,
    silentChoices: ["succeeded"], phases: [
    answer("f-chains-A", 48, 15, 0),
    answered("f-chained-A", 32),
  ] },
  { ...holy, id: "paladino-giuramento-di-vendetta-incanalare-divinita-giuramento-di-inimicizia", name: "Giuramento di Inimicizia", level: 3, count: 1, areaTargets: false, phases: [
    answer("f-enmity-A", 46, 14, 0),
    answered("f-enmity-held-A", 30),
  ] },
  { ...holy, id: "paladino-giuramento-di-vendetta-angelo-vendicatore", name: "Angelo Vendicatore", level: 20, excludeSelf: false, phases: [
    gesture("f-wings-A", "c", 58, 20),
    { ...held("f-winged-A", "c", 44), side: 480 },
  ] },

  // The Barbarian, base class. Rage opens everything: what starts with it joins its opening (joins), never covers it.
  // yields: its loop can give way to another clip on the same character, and come back.
  { ...holy, id: "barbaro-ira", name: "Ira", level: 1, excludeSelf: false, yields: true, phases: [
    gesture("f-rage-A", "c", 58, 22),
    held("f-raging-A", "c", 40),
    ...["f-ira-fine-A","f-ira-fine-braci-A"].map(clip => ({
      id: clip, clip, phase: "end", anchor: "c", side: 400, dpi: 160, frames: 25, accent: 6,
    })),
  ] },
  // Shown when the saving throw at 0 hit points succeeds. hushes: Rage's loop leaves under it and starts again at that frame.
  { ...holy, id: "barbaro-ira-implacabile", name: "Ira Implacabile", level: 11, manual: true, hushes: { id: RAGE, until: 40 },
    hint: "Quando il tiro salvezza a 0 PF riesce.", phases: [
    gesture("f-relentless-A", "c", 58, 22),
  ] },

  // Path of the Berserker. renews: used again on the same creature within so many rounds, only the loop: the roar is one.
  { ...holy, id: "barbaro-cammino-del-berserker-presenza-intimidatoria", name: "Presenza Intimidatoria", level: 10, count: 1, areaTargets: false, renews: 2, phases: [
    answer("f-menace-A", 60, 18, 0),
    answered("f-menaced-A", 42),
  ] },

  // Path of the Ancestral Guardian. The spirits stand around the creature hit, never around the Barbarian.
  { ...holy, id: "barbaro-cammino-del-guardiano-ancestrale-protettori-ancestrali", name: "Protettori Ancestrali", level: 3, count: 1, areaTargets: false, phases: [
    answer("f-ancestors-A", 50, 18, 0),
    answered("f-ancestors-held-A", 34),
  ] },
  // Two creatures: the one defended (fallen) and the attacker. aim "flip": mirrored towards the other, never turned.
  { ...holy, id: "barbaro-cammino-del-guardiano-ancestrale-spiriti-protettori", name: "Spiriti Protettori", level: 6, count: 2, areaTargets: false, excludeSelf: false, phases: [
    answer("f-spirit-shield-A", 44, 12, 0, 0, { aim: "flip", fallen: true }),
  ] },
  { ...holy, id: "barbaro-cammino-del-guardiano-ancestrale-antenati-vendicativi", name: "Antenati Vendicativi", level: 14, count: 2, areaTargets: false, excludeSelf: false, phases: [
    answer("f-spirit-avenge-A", 44, 14, 18, 0, { aim: "flip", fallen: false }),
  ] },

  // Path of the Storm Herald. byChoice: the environment chosen tells the phases apart. who: "others", never the Barbarian;
  // "gained", only who took the temporary hit points. max: with more creatures than this, none.
  { ...holy, id: STORM, name: "Aura Tempestosa", level: 3, excludeSelf: false, byChoice: true, joins: { id: RAGE, at: 20 }, optionalTargetMeters: 3,
    hint: "Per l'animazione, seleziona chi la tempesta raggiunge, entro 3 m (Mare: una sola creatura).", phases: [
    ...Object.keys(TEMPESTS).map((land) => tempest(land)),
    answer("f-scorched-A", 42, 12, 4, 0, { element: "deserto", who: "others", aim: true }),
    answer("f-sea-bolt-A", 42, 12, 4, 0, { element: "mare", who: "others", max: 1, aim: true }),
    answer("f-rimed-A", 48, 12, 4, 0, { element: "tundra", who: "gained" }),
  ] },
  // The storm again, as a bonus action on the later turns: shown by hand, from the card of its environment.
  { ...holy, id: `${STORM}-deserto`, name: "Deserto", level: 3, manual: true, optionalTargetMeters: 3, hint: "Seleziona chi subisce il danno, entro 3 m.", phases: [
    tempest("deserto", "again"),
    answer("f-scorched-A", 42, 12, 4, 0, { id: "f-scorched-A-again", aim: true }),
  ] },
  { ...holy, id: `${STORM}-mare`, name: "Mare", level: 3, count: 1, areaTargets: false, manual: true, optionalTargetMeters: 3, hint: "Seleziona la creatura colpita dal fulmine, entro 3 m.", phases: [
    tempest("mare", "again"),
    answer("f-sea-bolt-A", 42, 12, 4, 0, { id: "f-sea-bolt-A-again", aim: true }),
  ] },
  { ...holy, id: `${STORM}-tundra`, name: "Tundra", level: 3, excludeSelf: false, manual: true, optionalTargetMeters: 3, hint: "Seleziona chi riceve i punti ferita temporanei, entro 3 m.", phases: [
    tempest("tundra", "again"),
    answer("f-rimed-A", 48, 12, 4, 0, { id: "f-rimed-A-again" }),
  ] },
  // variantOf: the environment is the Aura's, active or set on the sheet.
  { ...holy, id: "barbaro-cammino-dell-araldo-della-tempesta-tempesta-furibonda", name: "Tempesta Furibonda", level: 14, count: 1, areaTargets: false, byReaction: true,
    variantOf: STORM, element: "deserto", optionalTargetMeters: 3, hint: "Per l'animazione, seleziona la creatura che subisce l'effetto, entro 3 m.", phases: [
    answer("f-scorched-A", 42, 12, 0, 0, { id: "f-scorched-A-raging", element: "deserto", aim: true }),
    answer("f-sea-fells-A", 46, 14, 0, 0, { element: "mare", aim: true }),
    answer("f-ice-grip-A", 48, 13, 0, 0, { element: "tundra" }),
  ] },

  // Path of the Totem Warrior. One animal at a time: another totem that starts with the same Rage waits for the first (after).
  ...[["orso", "Orso", "bear"], ["aquila", "Aquila", "eagle"], ["lupo", "Lupo", "wolf"]].map(([animal, label, clip]) => (
    { ...holy, id: `${TOTEM}-spirito-totemico-${animal}`, name: `Spirito Totemico: ${label}`, level: 3, excludeSelf: false, joins: { id: RAGE, at: 20 }, phases: [
      gesture(`f-totem-${clip}-A`, "c", 64, 22, 0, { side: 640 }),
    ] })),
  // muted: with the Eagle already among the spirits, it is the same one.
  { ...holy, id: `${TOTEM}-sintonia-totemica-aquila`, name: "Sintonia Totemica: Aquila", level: 14, excludeSelf: false, muted: `${TOTEM}-spirito-totemico-aquila`,
    joins: { id: RAGE, at: 20, after: { [`${TOTEM}-spirito-totemico-orso`]: 50, [`${TOTEM}-spirito-totemico-lupo`]: 50 } }, phases: [
    gesture("f-totem-eagle-A", "c", 64, 22, 0, { id: "f-totem-eagle-A-attuned", side: 640 }),
  ] },
  // The wolf comes from the side opposite the Barbarian. On a hit, from the console, or from the sheet.
  { ...holy, id: `${TOTEM}-sintonia-totemica-lupo`, name: "Sintonia Totemica: Lupo", level: 14, count: 1, areaTargets: false, strike: "target", phases: [
    answer("f-wolf-fells-A", 48, 13, 0, 0, { side: 640, aim: "flip" }),
  ] },

  // Path of the Zealot. mirror "alternate": every other creature, so a row of allies is not one image repeated.
  { ...holy, id: "barbaro-cammino-dello-zelota-presenza-zelante", name: "Presenza Zelante", level: 10, count: 10, phases: [
    gesture("f-litany-A", "c", 66, 22, 0, { side: 640 }),
    answer("f-litany-heard-A", 56, 20, 26, 3, { side: 560, mirror: "alternate" }),
  ] },
  { ...holy, id: "barbaro-cammino-dello-zelota-furia-divina", name: "Furia Divina", level: 3, count: 1, areaTargets: false, strike: "target", element: "radiant", phases: [
    answer("f-brand-radiant-A", 48, 6, 0, 0, { side: 640, element: "radiant" }),
    answer("f-brand-necrotic-A", 48, 6, 0, 0, { side: 640, element: "necrotic" }),
  ] },

  // Path of the Beast.
  { ...holy, id: BEAST, name: "Forma della Bestia", level: 3, excludeSelf: false, byChoice: true, joins: { id: RAGE, at: 20 }, phases: [
    gesture("f-beast-bite-A", "c", 46, 14, 0, { element: "morso" }),
    gesture("f-beast-claws-A", "c", 46, 14, 0, { element: "artigli" }),
    gesture("f-beast-tail-A", "c", 46, 14, 0, { element: "coda" }),
  ] },
  { ...holy, id: `${BEAST}-coda`, name: "Coda", level: 3, count: 2, areaTargets: false, excludeSelf: false, onMiss: true,
    hint: "La coda compare con l'avviso di reazione, se l'attacco manca.", phases: [
    answer("f-tail-parry-A", 36, 9, 0, 0, { aim: true, fallen: true }),
  ] },
  { ...holy, id: `${BEAST}-morso`, name: "Morso", level: 3, manual: true, hint: "Quando il morso fa recuperare punti ferita al Barbaro.", phases: [
    gesture("f-bite-heals-A", "c", 50, 16),
  ] },
  { ...holy, id: "barbaro-cammino-della-bestia-furia-contagiosa", name: "Furia Contagiosa", level: 10, count: 1, areaTargets: false, bySpend: true, hint: SPENT_ON, phases: [
    answer("f-infected-A", 48, 15, 0, 0, { aim: true }),
  ] },
  // The moon waits for Rage to be whole; the eyes light up one ally after the other.
  { ...holy, id: "barbaro-cammino-della-bestia-chiamata-alla-caccia", name: "Chiamata alla Caccia", level: 14, joins: { id: RAGE, at: 62 }, phases: [
    gesture("f-blood-moon-A", "c", 70, 24, 0, { side: 640 }),
    answer("f-pack-eyes-A", 52, 12, 54, 0, { stagger: 5 }),
  ] },

  // Path of Wild Magic. The eruption opens every result; what the roll gives comes out of it.
  { ...holy, id: SURGE, name: "Impeto Selvaggio", level: 3, excludeSelf: false, byChoice: true, joins: { id: RAGE, at: 20 }, optionalTargetMeters: 9,
    hint: "Per l'animazione, seleziona chi subisce l'effetto, entro 9 m (Viti Oscure: anche più creature; Dardo di Luce: una sola).", phases: [
    gesture("f-wild-surge-A", "c", 56, 14, 0, { side: 640 }),
    answer("f-tendrils-A", 48, 14, 30, 0, { element: "1", who: "others" }),
    gesture("f-tendrils-gift-A", "c", 48, 13, 46, { element: "1", who: "gained" }),
    gesture("f-infused-axe-A", "c", 60, 40, 30, { element: "4", side: 560 }),
    gesture("f-guard-lights-A", "c", 68, 24, 30, { element: "6" }),
    gesture("f-chest-light-A", "c", 32, 8, 30, { element: "8", who: "others", max: 1, aim: true }),
    answer("f-chest-bolt-A", 46, 10, 36, 0, { element: "8", who: "others", max: 1, aim: true }),
  ] },
  // The results that can be used again on the later turns, from the card of the Surge while it lasts. place: at a point chosen on the map,
  // and nothing without it.
  // The Barbarian vanishes at the 10th frame and is back at the 23rd (leapPace in classFeatureRuntime.js).
  { ...holy, id: `${SURGE}-risultato-2`, name: "Teletrasporto", level: 3, excludeSelf: false, place: "leap", pace: { hide: 10, move: 15, show: 23 }, phases: [
    gesture("f-leap-leaves-A", "origin", 34, 8, 0, { aim: true }),
    gesture("f-leap-lands-A", "dest", 46, 10, 14, { aim: true }),
  ] },
  { ...holy, id: `${SURGE}-risultato-3`, name: "Spirito Esplosivo", level: 3, excludeSelf: false, place: "wisp", phases: [
    gesture("f-wisp-A", "dest", 46, 12, 0, { side: 400 }),
    held("f-wisp-held-A", "dest", 28, 2),
    gesture("f-wisp-burst-A", "dest", 48, 13, 0, { side: 640, phase: "end" }),
  ] },
  // Whoever hits the Barbarian takes its force: never shown by the activation itself.
  { ...holy, id: `${SURGE}-risultato-5`, name: "Ritorsione della Forza", level: 3, count: 1, areaTargets: false, phases: [
    answer("f-force-back-A", 34, 8, 0, 0, { aim: true, when: "hit" }),
  ] },
  { ...holy, id: `${SURGE}-risultato-8`, name: "Dardo di Luce", level: 3, count: 1, areaTargets: false, manual: true, needsTarget: true, optionalTargetMeters: 9,
    hint: "Seleziona la creatura colpita, entro 9 m.", phases: [
    gesture("f-chest-light-A", "c", 32, 8, 0, { id: "f-chest-light-A-again", aim: true }),
    answer("f-chest-bolt-A", 46, 10, 6, 0, { id: "f-chest-bolt-A-again", aim: true }),
  ] },
  { ...holy, id: "barbaro-cammino-della-magia-selvaggia-reazione-instabile", name: "Reazione Instabile", level: 10, excludeSelf: false, byReaction: true, signAlone: true, phases: [
    gesture("f-wild-surge-A", "c", 56, 14, 0, { id: "f-wild-surge-A-reaction", side: 640 }),
  ] },
  { ...holy, id: "barbaro-cammino-della-magia-selvaggia-magia-corroborante", name: "Magia Corroborante", level: 6, count: 1, areaTargets: false, excludeSelf: false, phases: [
    answer("f-bolstered-A", 48, 17, 0, 0, { side: 560, aim: true }),
  ] },

  // INT-17 · The approved Ranger. near and far: the frame a phase starts at within reach squares of the target, and beyond;
  // with one of the two alone, the phase is for that distance only. when "hit": the blow, from the attack console.
  // over: the frames in which the loop it takes the place of fades. asLoop: the pose of the loop on the creature.
  // Slayer's Prey: the silver darts circle the prey, one sinks in with the first blow of the turn. Another prey within the
  // session (follows): they leave the one before (from) and fly to it.
  { ...holy, id: "ranger-uccisore-di-mostri-preda-dell-uccisore", name: "Preda dell'Uccisore", level: 3, count: 2, areaTargets: false, strike: "target", reach: 3, follows: true, phases: [
    answer("f-silver-darts-A", 48, 21, 0, 0, { aim: true, passing: false }),
    { ...answered("f-silver-darts-held-A", 36), aim: true, passing: false },
    answer("f-silver-leaves-A", 44, 12, 0, 0, { who: "from", aim: true, fade: 8 }),
    flying("f-silver-flies-A", 20, { anchor: "pass" }),
    answer("f-silver-darts-A", 48, 21, 0, 0, { id: "f-silver-darts-A-next", who: "to", aim: true, passing: true, near: 22, far: 28 }),
    { ...answered("f-silver-darts-held-A", 0), id: "f-silver-darts-held-A-next", who: "to", aim: true, passing: true, near: 58, far: 64 },
    answer("f-silver-strike-A", 32, 7, 0, 0, { when: "hit", aim: true, asLoop: "f-silver-darts-held-A" }),
  ] },
  // Planar Warrior: the Ranger draws on the planes and marks the creature; the next blow takes both loops away (spends).
  { ...holy, id: "ranger-viandante-dell-orizzonte-combattente-planare", name: "Combattente Planare", level: 3, count: 1, areaTargets: false, phases: [
    gesture("f-planar-A", "c", 48, 22),
    held("f-planar-held-A", "c", 36),
    answer("f-planar-mark-A", 48, 18, 20, 0, { aim: true }),
    { ...answered("f-planar-marked-A", 56), aim: true },
    gesture("f-planar-cast-A", "c", 26, 6, 0, { when: "hit", aim: true, fade: 3, over: 3 }),
    flying("f-planar-flies-A", 7, { when: "hit" }),
    answer("f-planar-strike-A", 40, 8, 0, 0, { when: "hit", near: 4, far: 13, aim: true, fade: 3, over: 3 }),
  ] },
  { ...holy, id: "ranger-viandante-dell-orizzonte-passo-etereo", name: "Passo Etereo", level: 7, excludeSelf: false, endsUnder: true, phases: [
    gesture("f-ethereal-A", "c", 48, 16),
    held("f-ethereal-held-A", "c", 36, 5),
    leaving("f-ethereal-ends-A", 38, 10),
  ] },
  // place "leap": the token vanishes at hide, moves and is back at show, in frames.
  { ...holy, id: "ranger-viandante-dell-orizzonte-colpo-distante", name: "Colpo Distante", level: 11, excludeSelf: false, place: "leap", placeMeters: 3, pace: { hide: 6, move: 7, show: 10 },
    placeHint: "Prima di un attacco, fino a 3 m: scegli la casella e la pedina ricompare lì.", phases: [
    gesture("f-distant-leaves-A", "origin", 20, 5, 0, { aim: true }),
    gesture("f-distant-lands-A", "dest", 24, 6, 5, { aim: true }),
  ] },
  { ...holy, id: "ranger-viandante-dell-orizzonte-difesa-spettrale", name: "Difesa Spettrale", level: 15, count: 1, areaTargets: false, phases: [
    gesture("f-spectral-guard-A", "c", 36, 8, 0, { aim: "home" }),
  ] },
  // Gathered Swarm: one of three, after a blow. slide: the frames of the clip in which the token it carries goes to the cell
  // chosen, on every screen; the scene has it there from move, under the slide.
  { ...holy, id: "ranger-custode-degli-sciami-sciame-riunito-danni-aggiuntivi", name: "Danni aggiuntivi", level: 3, count: 1, areaTargets: false, manual: true, needsTarget: true,
    hint: "Seleziona sulla mappa la creatura colpita.", phases: swarm("bites", [
      answer("f-swarm-bites-A", 46, 12, 0, 0, { near: 8, aim: true }),
      answer("f-swarm-bites-A", 46, 12, 0, 0, { id: "f-swarm-bites-A-far", far: 15, fade: 6, stop: 28, fadeOut: 6, aim: true }),
    ]) },
  { ...holy, id: "ranger-custode-degli-sciami-sciame-riunito-spostare-il-bersaglio", name: "Spostare il bersaglio", level: 3, count: 1, areaTargets: false, place: "push", placeMeters: 4.5,
    pace: { move: 35 }, placeHint: "Seleziona la creatura che ha fallito il TS, poi scegli la casella: fino a 4,5 m, e la pedina si sposta lì.", phases: swarm("pushes", [
      answer("f-swarm-pushes-A", 44, 15, 0, 0, { near: 8, far: 15, fade: 6, aim: "dest", slide: [15, 33] }),
    ]) },
  { ...holy, id: "ranger-custode-degli-sciami-sciame-riunito-muovere-il-ranger", name: "Muovere il ranger", level: 3, excludeSelf: false, place: "step", placeMeters: 1.5, pace: { move: 20 },
    placeHint: "Scegli la casella, fino a 1,5 m: la pedina del ranger si sposta lì.", phases: [
    gesture("f-swarm-pushes-A", "c", 44, 15, 0, { id: "f-swarm-pushes-A-step", aim: "dest", slide: [15, 26] }),
    gesture("f-swarm-returns-A", "c", 38, 13, 31, { id: "f-swarm-returns-A-step", fade: 8 }),
  ] },
  { ...holy, id: "ranger-custode-degli-sciami-marea-avvolgente", name: "Marea Avvolgente", level: 7, excludeSelf: false, endsUnder: true, phases: [
    gesture("f-tide-A", "c", 48, 19),
    held("f-tide-held-A", "c", 36, 6),
    leaving("f-tide-ends-A", 36, 9),
  ] },
  { ...holy, id: "ranger-custode-degli-sciami-dispersione-brulicante", name: "Dispersione Brulicante", level: 15, excludeSelf: false, place: "leap", placeMeters: 9, pace: { hide: 9, move: 20, show: 40 },
    placeHint: "Dopo il danno dimezzato, fino a 9 m: scegli la casella e la pedina ricompare lì.", phases: [
    gesture("f-disperse-leaves-A", "origin", 36, 8),
    gesture("f-disperse-lands-A", "dest", 44, 16, 24),
  ] },
  { ...holy, id: "ranger-viandante-fatato-colpi-terribili", name: "Colpi Terribili", level: 3, count: 1, areaTargets: false, strike: "target", phases: [
    answer("f-dreadful-A", 36, 8),
  ] },
  // Beguiling Twist: what was resisted leaves who made the save (from: the Ranger, or the one chosen on the sheet).
  { ...holy, id: "ranger-viandante-fatato-scambio-seducente", name: "Scambio Seducente", level: 7, count: 2, areaTargets: false, byChoice: true, reach: 3,
    passedBy: "TS superato da", phases: [
    answer("f-beguile-leaves-A", 38, 8, 0, 0, { who: "from", aim: true }),
    flying("f-beguile-flies-A", 16, { anchor: "pass" }),
    ...[["affascinato", "f-fey-charm-A", "f-fey-charmed-A"], ["spaventato", "f-fey-fear-A", "f-fey-feared-A"]].flatMap(([element, opens, holds]) => [
      answer(opens, 48, 20, 24, 0, { who: "to", aim: true, element }),
      { ...answered(holds, 60), who: "to", aim: true, element },
    ]),
  ] },
  // Misty Wanderer: with an ally beside the Ranger (from) the veil ties the two first, and the ally goes three frames later.
  { ...holy, id: "ranger-viandante-fatato-viandante-velato", name: "Viandante Velato", level: 15, count: 1, areaTargets: false, place: "leap", placeMeters: 9, optionalTargetMeters: 1.5,
    pace: { hide: 9, move: 16, show: 22, paired: 16, pairedGap: 3 }, placeHint: "Passo Velato, fino a 9 m. Per portare un alleato, selezionalo entro 1,5 m; poi scegli la casella.", phases: [
    gesture("f-misty-leaves-A", "origin", 34, 8, 0, { passing: false, aim: true }),
    gesture("f-misty-lands-A", "dest", 42, 10, 14, { passing: false, aim: true }),
    gesture("f-misty-wraps-A", "mid", 34, 13, 0, { aim: true }),
    gesture("f-misty-leaves-A", "origin", 34, 8, 16, { id: "f-misty-leaves-A-paired", passing: true, aim: true }),
    gesture("f-misty-lands-A", "dest", 42, 10, 30, { id: "f-misty-lands-A-paired", passing: true, aim: true }),
    gesture("f-misty-leaves-A", "origin", 34, 8, 19, { id: "f-misty-leaves-A-ally", who: "from", aim: true }),
    gesture("f-misty-lands-A", "dest", 42, 10, 33, { id: "f-misty-lands-A-ally", who: "from", aim: true }),
  ] },
  // The console resolves each hit separately. A manual selection lists the hits resolved at the table.
  ...["ranger-cacciatore-multiattacco-attacco-turbinante", "ranger-revised-conclave-del-cacciatore-multiattacco-attacco-turbinante"].map((id, index) => (
    { ...holy, id, name: "Attacco Turbinante", level: 11, manual: true, needsTarget: true, optionalTargetMeters: 1.5, hint: "Seleziona le creature colpite.", phases: [
      gesture("f-whirl-A", "c", 40, 12, 0, { id: `f-whirl-A-${index}`, side: 640 }),
      answer("f-whirl-cut-A", 26, 5, 0, 0, { id: `f-whirl-cut-A-${index}`, aim: true, sweep: true }),
    ] })),
  { ...holy, id: "ranger-revised-conclave-della-bestia-tempesta-di-artigli-e-zanne", name: "Tempesta di Artigli e Zanne", level: 11, manual: true, needsTarget: true, beast: 1.5,
    hint: "Seleziona la bestia e le creature colpite.", phases: [
    gesture("f-claw-storm-A", "c", 46, 13, 0, { side: 640 }),
    answer("f-claw-bite-A", 34, 5, 7, 0, { aim: true, stagger: 5 }),
  ] },

  // INT-23 · The approved Warlock (vfx/class-features/arte/warlock 001, 002, 003). Clip sides in pixels at 160 a square.
  // Hexblade's Curse: the formula is written around the target and stays; each blow of the warlock lights it (cue "hit",
  // from the rider); it burns out when the curse ends.
  { ...holy, id: `${WARLOCK}la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio`, name: "Maledizione della Lama del Sortilegio", level: 1, count: 1,
    areaTargets: false, strike: "target", phases: [
    gesture("f-curse-leaves-A", "c", 28, 12, 0, { side: 640, aim: true }),
    answer("f-curse-A", 52, 18, 16, 0, { side: 720 }),
    { ...answered("f-curse-held-A", 56, 0, 6), side: 720 },
    answer("f-curse-strike-A", 28, 4, 0, 0, { side: 720, when: "hit" }),
    answer("f-curse-ends-A", 34, 18, 0, 0, { side: 720, phase: "end" }),
  ] },
  // Hurl Through Hell: the ground opens under the creature, the scar waits under the tokens until it is spat back out.
  { ...holy, id: `${WARLOCK}l-immondo-scagliare-all-inferno`, name: "Scagliare all'Inferno", level: 14, count: 1, areaTargets: false, phases: [
    answer("f-hurl-A", 80, 13, 0, 0, { side: 720 }),
    { ...answered("f-hurl-scar-A", 68, 0, 6), side: 720, layer: "DRAWING" },
    answer("f-hurl-back-A", 52, 14, 0, 0, { side: 720, phase: "end" }),
  ] },
  // Eldritch Smite, the counterpart of Divine Smite: the pact blade falls, the ground gives way as wide as the slot.
  { ...holy, id: `${WARLOCK}suppliche-occulte-punizione-occulta`, name: "Punizione Occulta", level: 5, count: 1, areaTargets: false, strike: "target", lone: true, phases: [
    answer("f-eldritch-smite-A", 34, 13, 0, 0, { side: 560, aim: true }),
    answer("f-eldritch-ground-1-A", 48, 6, 7, 0, { side: 480, slots: [1, 1] }),
    answer("f-eldritch-ground-2-A", 48, 6, 7, 0, { side: 640, slots: [2, 3] }),
    answer("f-eldritch-ground-3-A", 48, 6, 7, 0, { side: 800, slots: [4, 5] }),
  ] },
  // Repelling Blast: the beam's fractures gather on the creature's flank and push, two frames after the beam leaves, so that
  // the push peaks with its contact. The token stays where it is: the push is the GM's, as before.
  { ...holy, id: `${WARLOCK}suppliche-occulte-deflagrazione-respingente`, name: "Deflagrazione Respingente", level: 2, count: 1, areaTargets: false, strike: "target", phases: [
    answer("f-repelling-A", 40, 6, 2, 0, { side: 480, width: 960, aim: true }),
  ] },
  { ...holy, id: `${WARLOCK}suppliche-occulte-tomba-di-levistus`, name: "Tomba di Levistus", level: 5, excludeSelf: false, phases: [
    gesture("f-levistus-A", "c", 52, 14, 0, { side: 640 }),
    { ...held("f-levistus-held-A", "c", 44, 6), side: 640, fade: 8 },
    gesture("f-levistus-ends-A", "c", 50, 6, 0, { side: 640, phase: "end" }),
  ] },
  // One with Shadows has no state of its own: «Mostra animazione» closes the shadow, pressed again it opens it (toggles).
  { ...holy, id: `${WARLOCK}suppliche-occulte-tutt-uno-con-le-ombre`, name: "Tutt'Uno con le Ombre", level: 5, excludeSelf: false, manual: true, toggles: true, phases: [
    gesture("f-shadows-close-A", "c", 46, 26, 0, { side: 480 }),
    gesture("f-shadows-open-A", "c", 34, 7, 0, { side: 480, when: "reveal" }),
  ] },
  { ...holy, id: `${WARLOCK}suppliche-occulte-sortilegio-implacabile`, name: "Sortilegio Implacabile", level: 7, excludeSelf: false, place: "leap", placeMeters: 9,
    pace: { hide: 12, move: 16, show: 30 }, placeHint: "Azione bonus, fino a 9 m: scegli una casella entro 1,5 m dal maledetto e la pedina ricompare lì.", phases: [
    gesture("f-relentless-leaves-A", "origin", 36, 18, 0, { side: 560 }),
    gesture("f-relentless-lands-A", "dest", 42, 5, 20, { side: 560 }),
  ] },
  // Maddening Hex: on the cursed creature (cursed: what marks it), then on whoever is beside it, from it.
  { ...holy, id: `${WARLOCK}suppliche-occulte-sortilegio-della-pazzia`, name: "Sortilegio della Pazzia", level: 5, count: 7, manual: true, needsTarget: true,
    cursed: [`${WARLOCK}la-lama-del-sortilegio-maledizione-della-lama-del-sortilegio`], hint: "Seleziona il maledetto e le creature entro 1,5 m da lui.", phases: [
    answer("f-madness-A", 38, 9, 0, 0, { side: 720, who: "from" }),
    answer("f-madness-near-A", 34, 9, 9, 0, { side: 560, who: "to", aim: true }),
  ] },

  // The Celestial. Healing Light: five lights leave the warlock and settle on whoever is healed, then the crosses. Neither
  // Celestial feature is automated yet: the GM shows them from the button, on the creatures selected.
  { ...holy, id: `${WARLOCK}il-celestiale-luce-guaritrice`, name: "Luce Guaritrice", level: 1, count: 1, areaTargets: false, excludeSelf: false,
    manual: true, needsTarget: true, optionalTargetMeters: 18, hint: `${HEALED}, entro 18 m.`, phases: [
    gesture("f-healing-light-leaves-A", "c", 40, 14, 0, { side: 640, aim: true }),
    answer("f-healing-light-A", 66, 26, 26, 0, { side: 720, aim: true }),
    answer("p-recover-H", 51, 13, 49, 0, { id: "p-recover-H-healing-light", side: 960, dpi: 320 }),
  ] },
  { ...holy, id: `${WARLOCK}il-celestiale-resilienza-celestiale`, name: "Resilienza Celestiale", level: 10, count: 5, areaTargets: false,
    manual: true, optionalTargetMeters: Infinity, hint: "Per l'animazione, seleziona fino a cinque creature che ricevono i punti ferita temporanei.", phases: [
    gesture("f-celestial-gift-A", "c", 48, 20, 0, { side: 480 }),
    answer("f-celestial-gift-A", 48, 20, 11, 0, { id: "f-celestial-gift-A-ally", side: 480, stagger: 3 }),
  ] },
  // Searing Vengeance: the wave leaves the warlock, the light strikes each creature blinded as it reaches it.
  { ...holy, id: `${WARLOCK}il-celestiale-vendetta-incandescente`, name: "Vendetta Incandescente", level: 14, optionalTargetMeters: 9,
    hint: "Per l'animazione, seleziona le creature accecate, entro 9 m.", phases: [
    gesture("f-searing-A", "c", 66, 22, 0, { side: 2160 }),
    answer("f-sunstruck-A", 42, 12, 15, 2, { id: "f-sunstruck-A-searing", aim: true }),
  ] },

  // The Genie. Bottled Respite: the warlock pours into the vessel; «Mostra animazione» opens it again (manualCue).
  { ...holy, id: `${WARLOCK}il-genio-recipiente-del-genio`, name: "Recipiente del Genio", level: 1, excludeSelf: false, manual: true, manualCue: "reveal", phases: [
    gesture("f-vessel-A", "c", 56, 14, 0, { side: 560, place: true }),
    gesture("f-vessel-ends-A", "c", 48, 6, 0, { side: 640, when: "reveal" }),
  ] },

  // The Great Old One. Entropic Ward: the line of the blow bends around the warlock; if it misses, the luck comes back.
  { ...holy, id: `${WARLOCK}il-grande-antico-interdizione-entropica`, name: "Interdizione Entropica", level: 6, count: 1, areaTargets: false, byReaction: true,
    onMiss: true, optionalTargetMeters: Infinity, hint: "Per l'animazione, seleziona chi attacca il warlock.", phases: [
    gesture("f-entropic-A", "c", 38, 10, 0, { side: 720, aim: true }),
    gesture("f-fortune-A", "c", 44, 15, 0, { side: 720, when: "miss" }),
  ] },

  // The Archfey. Fey Presence and Beguiling Defenses: the charm of the app's fey clips, on those who failed the save.
  { ...holy, id: `${WARLOCK}il-signore-fatato-presenza-fatata`, name: "Presenza Fatata", level: 1, phases: [
    gesture("f-fey-presence-A", "c", 48, 15, 0, { aim: true }),
    answer("f-fey-charm-A", 48, 20, 12, 0, { id: "f-fey-charm-A-presence", aim: true, stagger: 4 }),
    { ...answered("f-fey-charmed-A", 52), id: "f-fey-charmed-A-presence", aim: true, stagger: 4 },
  ] },
  // Misty Escape: a puff where the warlock was; the shadow opens on it when the invisibility ends. No loop while invisible.
  { ...holy, id: `${WARLOCK}il-signore-fatato-fuga-velata`, name: "Fuga Velata", level: 6, excludeSelf: false, phases: [
    gesture("f-misty-puff-A", "c", 46, 8, 0, { side: 640, place: true }),
    gesture("f-shadows-open-A", "c", 34, 7, 0, { id: "f-shadows-open-A-misty", phase: "end" }),
  ] },
  { ...holy, id: `${WARLOCK}il-signore-fatato-difese-seducenti`, name: "Difese Seducenti", level: 10, count: 1, areaTargets: false, phases: [
    gesture("f-beguiling-A", "c", 40, 13, 0, { side: 640, aim: true }),
    answer("f-fey-charm-A", 48, 20, 26, 0, { id: "f-fey-charm-A-beguiling", aim: true }),
    { ...answered("f-fey-charmed-A", 66), id: "f-fey-charmed-A-beguiling", aim: true },
  ] },
  // Dark Delirium: the GM and the warlock's player alone.
  { ...holy, id: `${WARLOCK}il-signore-fatato-delirio-oscuro`, name: "Delirio Oscuro", level: 14, count: 1, areaTargets: false, casterOnly: true, phases: [
    answer("f-delirium-A", 56, 20, 0, 0, { side: 640 }),
    { ...answered("f-delirium-held-A", 48, 0, 4), side: 640, fade: 8 },
    answer("f-delirium-ends-A", 34, 6, 0, 0, { side: 640, phase: "end" }),
  ] },

  // The Fiend. Dark One's Blessing plays when its button gives the temporary hit points (W7).
  { ...holy, id: `${WARLOCK}l-immondo-benedizione-dell-oscuro`, name: "Benedizione dell'Oscuro", level: 1, excludeSelf: false, phases: [
    gesture("f-dark-gift-A", "c", 48, 20),
  ] },

  // The Fathomless. The tentacle rises at a point and stays there (lasts) until it is drawn back from the sheet.
  { ...holy, id: `${WARLOCK}l-insondabile-tentacoli-delle-profondita`, name: "Tentacoli delle Profondità", level: 1, excludeSelf: false, place: "wisp", placeMeters: 18,
    lasts: true, placeLabel: "Fai sorgere il tentacolo", burstLabel: "Ritira il tentacolo", waitingNote: "Il tentacolo resta sulla mappa finché non lo ritiri.",
    placeHint: "Fino a 18 m: scegli la casella del tentacolo. Solo animazione: i colpi si tirano al tavolo.", phases: [
    gesture("f-tentacle-rises-A", "dest", 50, 13, 0, { side: 720 }),
    { ...held("f-tentacle-held-A", "dest", 34, 2), side: 640 },
    gesture("f-tentacle-sinks-A", "dest", 31, 12, 0, { side: 640, phase: "end" }),
  ] },
  // Fathomless Plunge: the sea opens under the warlock and under each creature that goes along, four frames apart.
  { ...holy, id: `${WARLOCK}l-insondabile-immersione-insondabile`, name: "Immersione Insondabile", level: 14, count: 5, areaTargets: false,
    optionalTargetMeters: 9, hint: "Per l'animazione, seleziona fino a cinque creature consenzienti entro 9 m.", phases: [
    gesture("f-plunge-leaves-A", "c", 48, 17, 0, { side: 640, place: true }),
    answer("f-plunge-leaves-A", 48, 17, 4, 0, { id: "f-plunge-leaves-A-ally", side: 640, stagger: 4 }),
  ] },

  // The Hexblade.
  { ...holy, id: `${WARLOCK}la-lama-del-sortilegio-spettro-maledetto`, name: "Spettro Maledetto", level: 6, count: 1, areaTargets: false,
    optionalTargetMeters: Infinity, hint: "Per l'animazione, seleziona l'umanoide ucciso.", phases: [
    answer("f-specter-A", 66, 38, 0, 0, { side: 720 }),
  ] },
  { ...holy, id: `${WARLOCK}la-lama-del-sortilegio-armatura-dei-sortilegi`, name: "Armatura dei Sortilegi", level: 10, count: 1, areaTargets: false, manual: true,
    needsTarget: true, optionalTargetMeters: Infinity, hint: "Seleziona sulla mappa chi attacca il warlock.", phases: [
    gesture("f-hex-armor-A", "c", 36, 10, 0, { side: 800, aim: true }),
  ] },

  // INT-22 · The approved Fighter. Its clips follow the blow: a maneuver is one gesture for all of them, then what becomes of
  // the creature; an arrow is seen to its mark, however far. outcomes: a save passed shows the blow without its effect.
  onSelf("guerriero-recuperare-energie", "Recuperare Energie", 1, "f-second-wind-A", 560, 50, 16, { bySpend: true, signAlone: true, manual: true }),
  onSelf("guerriero-azione-impetuosa", "Azione Impetuosa", 2, "f-action-surge-A", 480, 14, 5),
  onSelf("guerriero-campione-sopravvissuto", "Sopravvissuto", 18, "f-survivor-A", 480, 34, 9, { manual: true }),
  onSelf("guerriero-samurai-spirito-combattivo", "Spirito Combattivo", 3, "f-fighting-spirit-A", 560, 48, 17, { bySpend: true, signAlone: true, manual: true }),
  onSelf("guerriero-samurai-forza-di-fronte-alla-morte", "Forza di Fronte alla Morte", 18, "f-indomitable-A", 720, 58, 21),
  onSelf("guerriero-cavaliere-mistico-arma-vincolata", "Arma Vincolata", 3, "f-bonded-weapon-A", 560, 44, 15, { manual: true }),

  // Battle Master, and the feat's two maneuvers. The gesture lands at 6, and so does what it does.
  ...maneuvers("attacco-minaccioso", (use) => ({ name: "Attacco Minaccioso", level: 3, strike: "target", phases: blow(use, [
    answer("f-blade-menace-A", 48, 13, 1, 0, { id: `f-blade-menace-A-${use}`, side: 720, when: "failed" }),
    stays("f-blade-menace-held-A", 560, 35, { id: `f-blade-menace-held-A-${use}`, when: "failed" }),
  ]) })),
  ...maneuvers("attacco-con-spinta", (use) => ({ name: "Attacco con Spinta", level: 3, strike: "target", optionalTargetMeters: ANYWHERE, hint: SPENT_ON, phases: blow(use, [
    answer("f-pushing-A", 34, 4, 2, 0, { id: `f-pushing-A-${use}`, side: 640, aim: true, when: "failed" }),
  ]) })),
  ...maneuvers("attacco-disarmante", (use) => ({ name: "Attacco Disarmante", level: 3, strike: "target", optionalTargetMeters: ANYWHERE, hint: SPENT_ON, phases: blow(use, [
    answer("f-disarming-A", 48, 5, 1, 0, { id: `f-disarming-A-${use}`, side: 720, when: "failed" }),
  ]) })),
  // Sweeping Attack: from the first creature (from) to the second. eachLands: each takes its colour as its own clip lands.
  ...maneuvers("attacco-con-spazzata", (use) => ({ name: "Attacco con Spazzata", level: 3, count: 2, strike: "target", onward: true, eachLands: true, ordered: 2,
    optionalTargetMeters: ANYWHERE, hint: "Per l'animazione, seleziona in quest'ordine il bersaglio e la seconda creatura.", phases: blow(use, [
    answer("f-sweeping-A", 28, 5, 6, 0, { id: `f-sweeping-A-${use}`, side: 560, who: "to", passing: true, aim: true }),
  ]) })),
  ...maneuvers("incoraggiamento", (use) => ({ name: "Incoraggiamento", level: 3, optionalTargetMeters: ANYWHERE, hint: "Per l'animazione, seleziona sulla mappa l'alleato.", phases: [
    answer("f-rallying-A", 48, 20, 0, 0, { id: `f-rallying-A-${use}`, side: 560 }),
  ] })),
  // guards: the blade stands between the one protected (fallen) and the attacker; with no attacker on the map, to the right.
  ...maneuvers("parata", (use) => ({ name: "Parata", level: 3, count: 2, excludeSelf: false, guards: "self", optionalTargetMeters: ANYWHERE,
    hint: "Per l'animazione, seleziona chi ha colpito.", phases: guard(use) })),
  { ...fighter, id: "guerriero-cavaliere-errante-manovra-protettrice", name: "Manovra Protettrice", level: 7, count: 2, excludeSelf: false, guards: "chosen", onMiss: true,
    byReaction: true, signAlone: true, hint: "Per l'animazione, seleziona chi è protetto e chi attacca.", phases: guard("warding") },
  { ...fighter, id: "guerriero-cavaliere-errante-marchio-incrollabile", name: "Marchio Incrollabile", level: 3, phases: [
    answer("f-brand-A", 48, 12, 0, 0, { side: 560 }),
    stays("f-brand-held-A", 560, 34),
  ] },
  { ...fighter, id: "guerriero-cavaliere-mistico-carica-arcana", name: "Carica Arcana", level: 15, excludeSelf: false, place: "leap", placeMeters: 9, pace: { hide: 6, move: 9, show: 17 },
    placeHint: "Con Azione Impetuosa, fino a 9 m: scegli la casella e la pedina ricompare lì.", phases: [
    gesture("f-charge-leaves-A", "origin", 24, 6, 0, { side: 640, aim: true }),
    gesture("f-charge-lands-A", "dest", 30, 6, 11, { side: 640, aim: true }),
  ] },

  // Arcane Archer. The arrow leaves, flies and lands at any distance; what it carries is there as the tip arrives.
  ...[["afferrante", "Freccia Afferrante", "f-brambles-A", "f-brambles-held-A", {}], ["ammaliante", "Freccia Ammaliante", "f-arrow-charm-A", "f-arrow-charm-held-A", { when: "failed" }],
    ["d-ombra", "Freccia d'Ombra", "f-shadow-arrow-A", "f-shadow-arrow-held-A", { when: "failed" }], ["indebolente", "Freccia Indebolente", "f-enfeeble-A", "f-enfeeble-held-A", { when: "failed" }],
  ].map(([slug, name, opens, holds, when]) => ({ ...fighter, id: `${ARROWS}${slug}`, name, level: 3, strike: "target", eachLands: true,
    phases: arrow(slug, [...bound(opens, holds, when), ...(when.when ? [landed(slug)] : [])]) })),
  { ...fighter, id: `${ARROWS}esiliante`, name: "Freccia Esiliante", level: 3, strike: "target", eachLands: true, phases: arrow("esiliante", [
    pierced("f-arrow-banish-A", 720, 50, 7, { when: "failed" }),
    landed("esiliante"),
    { ...answer("f-arrow-banish-back-A", 42, 12, 0, 0, { side: 720 }), phase: "end" },
  ]) },
  // Bursting Arrow sticks in at 6 and bursts at 13: the creatures around take their colour then.
  { ...fighter, id: `${ARROWS}esplosiva`, name: "Freccia Esplosiva", level: 3, strike: "target", eachLands: true, optionalTargetMeters: ANYWHERE, hint: SPENT_ON, phases: arrow("esplosiva", [
    pierced("f-arrow-bursts-A", 1040, 48, 13, { shot: { ...STRAIGHT, lands: 6 } }),
  ]) },
  // No attack roll: Seeking Arrow turns to its creature; Piercing Arrow goes through every one on a line of nine metres (line,
  // in squares), each struck as the tip passes.
  { ...fighter, id: `${ARROWS}cercatrice`, name: "Freccia Cercatrice", level: 3, eachLands: true, optionalTargetMeters: ANYWHERE, hint: SPENT_ON, phases: arrow("cercatrice", [
    pierced("f-arrow-seeks-A", 800, 46, 14, { shot: CURVED }),
  ], curve("cercatrice")) },
  { ...fighter, id: `${ARROWS}perforante`, name: "Freccia Perforante", level: 3, count: 16, areaTargets: true, eachLands: true, optionalTargetMeters: ANYWHERE,
    hint: "Per l'animazione, seleziona le creature colpite.", phases: arrow("perforante", [
    pierced("f-arrow-pierces-A", 720, 28, 6, { aim: "line", shot: { ...STRAIGHT, lands: 6, line: 6 } }),
  ], flight("perforante", { anchor: "line", line: 6 })) },
  { ...fighter, id: "guerriero-arciere-arcano-tiro-curvo", name: "Tiro Curvo", level: 7, count: 2, manual: true, needsTarget: true, ordered: 2, optionalTargetMeters: ANYWHERE,
    hint: "Seleziona in quest'ordine il bersaglio mancato e il nuovo bersaglio.", phases: [
    curve("curving", { anchor: "pass", at: 0 }),
    pierced("f-arrow-lands-A", 720, 28, 7, { id: "f-arrow-lands-A-curving", who: "to", passing: true, shot: { ...CURVED, at: 0, lands: 7 } }),
  ] },

  // Rune Knight. Each rune lights on the knight, at 15; then what it does to somebody else.
  // The fire strikes as the shackles close (eachLands); a save passed, as the rune lights.
  { ...fighter, id: `${RUNES}del-fuoco`, name: "Runa del Fuoco", level: 3, strike: "target", eachLands: true, phases: [
    rune("f-rune-fire-A"),
    answer("f-shackles-A", 48, 13, 14, 0, { side: 720, when: "failed" }),
    stays("f-shackles-held-A", 720, 48, { when: "failed" }),
  ] },
  { ...fighter, id: `${RUNES}del-gelo`, name: "Runa del Gelo", level: 3, excludeSelf: false, phases: [rune("f-rune-frost-A")] },
  { ...fighter, id: `${RUNES}delle-colline`, name: "Runa delle Colline", level: 7, excludeSelf: false, phases: [rune("f-rune-hill-A")] },
  { ...fighter, id: `${RUNES}della-pietra`, name: "Runa della Pietra", level: 3, phases: [
    rune("f-rune-stone-A"),
    answer("f-stone-dream-A", 48, 14, 16, 0, { side: 720, when: "affected" }),
    stays("f-stone-dream-held-A", 640, 50, { when: "affected" }),
  ] },
  // Cloud Rune: the blow enters a cloud on the one it was meant for, and comes out of another on somebody else.
  { ...fighter, id: `${RUNES}delle-nuvole`, name: "Runa delle Nuvole", level: 3, count: 3, excludeSelf: false, manual: true, byReaction: true, signAlone: true, ordered: 3, optionalTargetMeters: ANYWHERE,
    hint: "Seleziona in quest'ordine chi attacca, chi era colpito e il nuovo bersaglio. Se era colpito il cavaliere, bastano gli altri due.", phases: [
    rune("f-rune-cloud-A"),
    answer("f-cloud-opens-A", 42, 10, 18, 0, { side: 800, who: "from", aim: "before" }),
    answer("f-cloud-closes-A", 42, 11, 18, 0, { side: 960, who: "to", passing: true, aim: true }),
  ] },
  // Storm Rune: the knight's own secret until the omen weighs on a roll (manualCue), in everyone's sight.
  { ...fighter, id: `${RUNES}delle-tempeste`, name: "Runa delle Tempeste", level: 7, excludeSelf: false, manual: true, needsTarget: true, manualCue: "roll", optionalTargetMeters: 18,
    hint: "Quando il presagio pesa su un tiro, seleziona chi tira, entro 18 m, e mostra l'animazione.", phases: [
    { ...rune("f-rune-storm-A"), casterOnly: true },
    answer("f-omen-A", 34, 11, 0, 0, { side: 800, when: "roll" }),
  ] },
  { ...fighter, id: "guerriero-cavaliere-runico-scudo-runico", name: "Scudo Runico", level: 7, count: 2, excludeSelf: false, guards: "chosen", bySpend: true, optionalTargetMeters: ANYWHERE,
    hint: "Per l'animazione, seleziona chi è protetto e chi ha colpito.", phases: [
    answer("f-runic-shield-A", 50, 13, 0, 0, { side: 880, fallen: true, aim: true }),
  ] },
  // Giant's Might. grows: the token takes four squares at 18, where there is room (transformationTokenSize.js), and its own back
  // at 11 of the end. grown: the clips of one that grew, or not; the loop and the end are drawn for a Large token.
  { ...fighter, id: "guerriero-cavaliere-runico-potenza-del-gigante", name: "Potenza del Gigante", level: 3, excludeSelf: false, endsUnder: true, grows: true, phases: [
    gesture("f-giant-rises-A", "c", 64, 18, 0, { side: 800, grown: true }),
    gesture("f-giant-stays-A", "c", 64, 18, 0, { grown: false }),
    { ...held("f-giant-held-A", "c", 42, 8), side: 640, dpi: 320 },
    { ...leaving("f-giant-ends-A", 44, 10), side: 800, dpi: 320, grown: true },
  ] },

  // Psi Warrior. ward: the field leaves the fighter for an ally ten frames before it opens there, and opens at once on the fighter.
  { ...fighter, id: `${PSIONIC}potere-psionico-campo-protettivo`, name: "Campo Protettivo", level: 3, count: 2, excludeSelf: false, guards: "chosen", optionalTargetMeters: ANYWHERE,
    hint: "Per l'animazione, seleziona chi è protetto, se non è il guerriero, e chi ha colpito.", phases: [
    gesture("f-psi-field-leaves-A", "c", 24, 7, 0, { aim: true, ward: "ally" }),
    answer("f-psi-field-A", 42, 11, 10, 0, { fallen: true, aim: true, ward: "ally" }),
    answer("f-psi-field-A", 42, 11, 0, 0, { id: "f-psi-field-A-self", fallen: true, aim: true, ward: "self" }),
  ] },
  { ...fighter, id: `${PSIONIC}potere-psionico-colpo-psionico`, name: "Colpo Psionico", level: 3, strike: "target", optionalTargetMeters: ANYWHERE, hint: SPENT_ON, phases: [
    answer("f-psi-strike-A", 34, 7, 0, 0, { side: 800, aim: true }),
  ] },
  { ...fighter, id: `${PSIONIC}potere-psionico-movimento-telecinetico`, name: "Movimento Telecinetico", level: 3, place: "push", placeMeters: 9, pace: { move: 20 },
    placeHint: "Seleziona chi viene mosso, poi scegli la casella: fino a 9 m, e la pedina si sposta lì.", phases: [
    answer("f-psi-lifts-A", 44, 15, 0, 0, { side: 720, aim: "dest", slide: [15, 29] }),
    gesture("f-psi-lands-A", "dest", 34, 7, 25, { side: 640 }),
  ] },
  { ...fighter, id: `${PSIONIC}adepto-telecinetico-balzo`, on: `${PSIONIC}adepto-telecinetico`, name: "Balzo psionico", level: 7, excludeSelf: false, place: "step", placeMeters: 18, pace: { move: 20 },
    placeHint: "Balzo: scegli la casella, fino al doppio della velocità, e la pedina del guerriero si sposta lì.", phases: [
    gesture("f-psi-lifts-A", "c", 44, 15, 0, { id: "f-psi-lifts-A-leap", side: 720, aim: "dest", slide: [15, 29] }),
    gesture("f-psi-lands-A", "dest", 34, 7, 25, { id: "f-psi-lands-A-leap", side: 640 }),
  ] },
  { ...fighter, id: `${PSIONIC}adepto-telecinetico-spinta`, on: `${PSIONIC}adepto-telecinetico`, name: "Spinta telecinetica", level: 7, place: "push", placeMeters: 3, pace: { move: 12 },
    placeHint: "Spinta dopo il Colpo Psionico: seleziona chi ha fallito il TS, poi scegli la casella, fino a 3 m.", phases: [
    answer("f-psi-thrust-A", 36, 6, 0, 0, { side: 720, aim: true, slide: [6, 24] }),
  ] },
  { ...fighter, id: `${PSIONIC}baluardo-della-forza`, name: "Baluardo della Forza", level: 15, count: 16, areaTargets: true, excludeSelf: false, phases: [
    answer("f-psi-bulwark-A", 48, 15, 0, 0, { side: 720 }),
    stays("f-psi-bulwark-held-A", 640, 34),
  ] },

  // INT-24 · The approved Sorcerer. Telepathic Speech shows nothing on purpose: the bond is a secret.
  // Wild Magic Surge: the same burst whatever the row says, once its outcome is written (wildMagicSurgeRuntime.js).
  onSelf(`${SORCERER}magia-selvaggia-impulso-di-magia-selvaggia`, "Impulso di Magia Selvaggia", 1, "f-wild-magic-A", 640, 56, 14),

  // Draconic Bloodline. The scales of the damage type chosen, for as long as the resistance lasts. The wings open under the
  // token, which stands on them.
  { ...fighter, id: `${SORCERER}discendenza-draconica-affinita-elementale`, name: "Affinità Elementale", level: 6, excludeSelf: false, byChoice: true, phases: [
    ...["fire", "cold", "lightning", "acid", "poison"].map((type) => gesture(`f-scales-${type}-A`, "c", 50, 14, 0, { element: type })),
    ...["fire", "cold", "lightning", "acid", "poison"].map((type) => ({ ...held(`f-scales-${type}-held-A`, "c", 42), element: type })),
  ] },
  { ...fighter, id: `${SORCERER}discendenza-draconica-ali-di-drago`, name: "Ali di Drago", level: 14, excludeSelf: false, endsUnder: true, phases: [
    beneath(gesture("f-dragon-wings-A", "c", 52, 16), 560),
    beneath(held("f-dragon-winged-A", "c", 44, 6), 400),
    beneath(leaving("f-dragon-wings-fold-A", 40, 7), 480),
  ] },

  // Shadow Magic.
  { ...fighter, id: `${SHADOW}camminare-nelle-ombre`, name: "Camminare nelle Ombre", level: 14, excludeSelf: false, place: "leap", placeMeters: 36, pace: { hide: 26, move: 31, show: 41 },
    placeHint: "Da un'ombra a un'altra, fino a 36 m: scegli la casella e la pedina ricompare lì.", phases: [
    gesture("f-shadow-walk-leaves-A", "origin", 46, 26),
    gesture("f-shadow-walk-lands-A", "dest", 40, 7, 34),
  ] },
  onSelf(`${SHADOW}forza-della-tomba`, "Forza della Tomba", 1, "f-grave-strength-A", 480, 48, 20),
  { ...fighter, id: `${SHADOW}forma-d-ombra`, name: "Forma d'Ombra", level: 18, excludeSelf: false, endsUnder: true, phases: [
    gesture("f-umbral-A", "c", 44, 14),
    held("f-umbral-held-A", "c", 38, 6),
    leaving("f-umbral-ends-A", 36, 6),
  ] },
  // Hound of Ill Omen: the omen on its prey, as long as the condition lasts. The pool of shadow opens where the GM is about to
  // put the hound (mark: nothing moves and nothing stays): one square, whatever the size of the sorcerer (fixed).
  { ...fighter, id: `${SHADOW}segugio-dei-presagi-nefasti`, name: "Segugio dei Presagi Nefasti", level: 6, phases: [
    answer("f-hound-omen-A", 40, 12, 0),
    answered("f-hound-omen-held-A", 34),
  ] },
  { ...fighter, id: `${SHADOW}segugio-dei-presagi-nefasti-arrivo`, on: `${SHADOW}segugio-dei-presagi-nefasti`, name: "Arrivo del segugio", level: 6, excludeSelf: false, place: "mark", placeMeters: 45,
    placeLabel: "Apri la pozza d'ombra", placeHint: "Prima di mettere la pedina del segugio: scegli la sua casella, entro 9 m dal bersaglio.", phases: [
    gesture("f-hound-rises-A", "dest", 44, 18, 0, { fixed: true }),
  ] },

  // Storm Sorcery. Tempestuous Magic: the air stays where it lifted the sorcerer, who glides three metres (slide).
  { ...fighter, id: `${TEMPEST}magia-tempestosa`, name: "Magia Tempestosa", level: 1, excludeSelf: false, place: "step", placeMeters: 3, pace: { move: 18 }, placeLabel: "Vola",
    placeHint: "Prima o dopo un incantesimo dal 1° livello in su, fino a 3 m: scegli la casella e la pedina vola lì.", phases: [
    gesture("f-gale-leaves-A", "c", 40, 10, 0, { place: true, slide: [10, 20] }),
    gesture("f-gale-lands-A", "dest", 30, 4, 16),
  ] },
  // Heart of the Storm: the burst as wide as its three metres (a2), then the Tempest Domain's blow on each creature chosen.
  { ...holy, id: `${TEMPEST}cuore-della-tempesta`, name: "Cuore della Tempesta", level: 6, manual: true, element: "lightning", optionalTargetMeters: 3,
    hint: "Per l'animazione, seleziona le creature scelte entro 3 m.", phases: [
    gesture("f-storm-heart-lightning-A", "a2", 36, 5, 0, { side: 880, element: "lightning" }),
    gesture("f-storm-heart-thunder-A", "a2", 36, 5, 0, { side: 880, element: "thunder" }),
    answer("f-storm-lightning-A", 36, 8, 6, 0, { id: "f-storm-lightning-A-heart", aim: true, element: "lightning" }),
    answer("f-storm-thunder-A", 36, 8, 6, 0, { id: "f-storm-thunder-A-heart", aim: true, element: "thunder" }),
  ] },
  { ...fighter, id: `${TEMPEST}furia-della-tempesta`, name: "Furia della Tempesta", level: 14, byReaction: true, optionalTargetMeters: ANYWHERE,
    hint: "Per l'animazione, seleziona chi ha colpito lo stregone.", phases: [
    answer("f-storm-lightning-A", 36, 8, 0, 0, { id: "f-storm-lightning-A-fury", aim: true }),
  ] },

  // Clockwork Soul. Bastion of Law: the ring stays on whoever is warded until the GM ends it (kept); a blow absorbed bends it
  // towards the striker (fallen: the one warded).
  { ...fighter, id: `${CLOCKWORK}bastione-della-legge`, name: "Bastione della Legge", level: 6, count: 2, excludeSelf: false, endsUnder: true, optionalTargetMeters: 9,
    kept: { raise: "Alza il bastione", hit: "Assorbe un colpo", end: "Il bastione finisce",
      hint: "Seleziona chi è protetto, entro 9 m; senza nessuno, lo stregone. Solo animazione.",
      after: "Il bastione resta finché non lo fai finire. Quando assorbe un colpo, seleziona chi ha colpito." }, phases: [
    answer("f-law-A", 44, 16, 0),
    answered("f-law-held-A", 38, 0, 6),
    answer("f-law-absorbs-A", 26, 4, 0, 0, { side: 400, when: "hit", fallen: true, aim: true }),
    { ...answer("f-law-ends-A", 32, 2, 0), phase: "end" },
  ] },
  // Clockwork Cavalcade: the cube is drawn on the map as Thunderwave's, and the clip turns with it (cube).
  { ...holy, id: `${CLOCKWORK}cavalleria-meccanica`, name: "Cavalleria Meccanica", level: 18, excludeSelf: false, place: "cube", placeMeters: 9, optionalTargetMeters: 13.5,
    placeLabel: "Scegli il cubo", placeHint: "Per le croci, seleziona prima chi recupera punti ferita. Poi trascina il cubo di 9 m da una casella accanto allo stregone e conferma con ✓.", phases: [
    gesture("f-cavalcade-A", "cube", 64, 30, 0, { side: 1120 }),
    crosses("cavalcade", "t", 30, { stagger: 4 }),
  ] },

  // Divine Soul. The wings are one score, with three aspects that share every offset.
  onSelf(`${DIVINE}prescelto-dagli-dei`, "Prescelto dagli Dèi", 1, "f-favored-A", 480, 38, 12),
  { ...fighter, id: `${DIVINE}recupero-ultraterreno`, name: "Recupero Ultraterreno", level: 18, excludeSelf: false, phases: [
    gesture("f-unearthly-A", "c", 30, 10),
    crosses("unearthly", "c", 10),
  ] },
  { ...fighter, id: `${DIVINE}ali-ultraterrene`, name: "Ali Ultraterrene", level: 14, excludeSelf: false, byChoice: true,
    looks: { [`${AFFINITY}bene`]: "eagle", [`${AFFINITY}legge`]: "eagle", [`${AFFINITY}male`]: "bat", [`${AFFINITY}caos`]: "bat", [`${AFFINITY}neutralita`]: "dragonfly" },
    hint: "L'aspetto delle ali segue l'affinità segnata in Magia Divina; senza, sono d'aquila.", phases: [
    ...["eagle", "bat", "dragonfly"].map((look) => gesture(`f-wings-${look}-A`, "c", 58, 20, 0, { element: look })),
    ...["eagle", "bat", "dragonfly"].map((look) => ({ ...held(`f-winged-${look}-A`, "c", 40, 12), side: 480, element: look })),
  ] },

  // Aberrant Mind. Warping Implosion: nine metres around the space left, whatever the size of the sorcerer (fixed), who is
  // back while they still collapse.
  { ...fighter, id: `${SORCERER}mente-aberrante-implosione-distorcente`, name: "Implosione Distorcente", level: 18, excludeSelf: false, place: "leap", placeMeters: 36, pace: { hide: 10, move: 11, show: 12 },
    placeHint: "Fino a 36 m: scegli la casella e la pedina ricompare lì. Chi è trascinato verso lo spazio lasciato si sposta a mano.", phases: [
    gesture("f-implosion-A", "origin", 44, 14, 0, { side: 2160, fixed: true }),
    gesture("f-implosion-lands-A", "dest", 30, 4, 8),
  ] },

  // INT-25 · The approved Druid (vfx/class-features/arte/druido 003, 011, 017). Several creatures: six frames apart.
  // Wild Shape. shapes: the clips follow the form on the pill (wildShapeVisual.js), and the token takes its size and its
  // portrait at 24, both ways, while they hide it (transformationTokenSize.js). shape: the squares each clip is drawn for.
  { ...fighter, id: `${DRUID}forma-selvatica`, name: "Forma Selvatica", level: 2, excludeSelf: false, shapes: true, phases: [
    gesture("f-wild-shape-A", "c", 67, 24, 0, { element: "medium", shape: 1 }),
    gesture("f-wild-shape-large-A", "c", 67, 24, 0, { side: 960, element: "large", shape: 2 }),
    gesture("f-wild-shape-ends-A", "c", 72, 24, 0, { phase: "end", element: "medium", shape: 1 }),
    gesture("f-wild-shape-large-ends-A", "c", 72, 24, 0, { side: 960, phase: "end", element: "large", shape: 2 }),
  ] },
  { ...fighter, id: `${MOON}forma-selvatica-elementale`, name: "Forma Selvatica Elementale", level: 10, excludeSelf: false, shapes: true, phases: [
    ...ELEMENTALS.map((matter) => gesture(`f-wild-shape-${matter}-A`, "c", 67, 24, 0, { side: 960, element: matter, shape: 2 })),
    ...ELEMENTALS.map((matter) => gesture(`f-wild-shape-${matter}-ends-A`, "c", 72, 24, 0, { side: 960, phase: "end", element: matter, shape: 2 })),
  ] },
  // Combat Wild Shape plays once its slot has healed the form.
  { ...fighter, id: `${MOON}forma-selvatica-da-combattimento`, name: "Forma Selvatica da Combattimento", level: 2, excludeSelf: false, phases: [balm("combat", "c")] },

  // Dreams.
  { ...fighter, id: `${DREAMS}balsamo-della-corte-dell-estate`, name: "Balsamo della Corte dell'Estate", level: 2, excludeSelf: false, bySpend: true, manual: true, needsTarget: true,
    optionalTargetMeters: 36, hint: `${HEALED}, entro 36 m.`, phases: [balm("summer", "t")] },
  { ...fighter, id: `${DREAMS}sentieri-nascosti`, name: "Sentieri Nascosti", level: 10, excludeSelf: false, place: "leap", placeMeters: 18, pace: PATH,
    placeHint: "Fino a 18 m: scegli la casella e la pedina ricompare lì.", phases: path() },
  { ...fighter, id: `${DREAMS}sentieri-nascosti-alleato`, on: `${DREAMS}sentieri-nascosti`, name: "Sentieri Nascosti", level: 10, place: "push", placeMeters: 9, pace: PATH,
    optionalTargetMeters: 1.5, placeLabel: "Teletrasporta un'altra creatura",
    placeHint: "Seleziona la creatura consenziente che tocchi, poi scegli la casella, fino a 9 m.", phases: path("ally") },

  // Shepherd. stay: the spirit waits at the point chosen, and leaves with the feature (during); the Bear's strength goes at
  // once to whoever takes its temporary hit points.
  { ...holy, id: SPIRIT_TOTEM, name: "Totem Spirituale", level: 2, excludeSelf: false, byChoice: true, place: "stay", during: true, placeMeters: 18,
    placeLabel: "Fai apparire lo spirito", placeHint: "Fino a 18 m: scegli il punto dello spirito. Per muoverlo, scegline un altro. Solo animazione.", phases: [
    ...SPIRITS.map(([choice, spirit]) => gesture(`f-spirit-${spirit}-A`, "dest", 64, 32, 0, { fixed: true, element: choice })),
    ...SPIRITS.map(([choice, spirit]) => ({ ...held(`f-spirit-${spirit}-held-A`, "dest", 46), fixed: true, element: choice })),
    answer("f-bear-vigor-A", 48, 20, 0, 0, { element: "orso", who: "gained", stagger: 6 }),
  ] },
  { ...holy, id: `${SPIRIT_TOTEM}-spirito-unicorno`, on: SPIRIT_TOTEM, onChoice: "unicorno", name: "Spirito Unicorno", level: 2, excludeSelf: false, manual: true, needsTarget: true,
    hint: `Dopo una cura con uno slot, seleziona chi è nell'aura e recupera i punti ferita in più.`, phases: [balm("unicorn", "t", { stagger: 6 })] },
  { ...holy, id: `${SHEPHERD}spirito-guardiano`, name: "Spirito Guardiano", level: 10, excludeSelf: false, manual: true, needsTarget: true,
    hint: "Seleziona le bestie e i folletti evocati che recuperano punti ferita nell'aura.", phases: [balm("guardian", "t", { stagger: 6 })] },

  // Wildfire. The spirit rises where its token will stand, which appears at 20.
  { ...holy, id: `${WILDFIRE}evocare-spirito-della-fiamma`, name: "Evocare Spirito della Fiamma", level: 2, place: "mark", during: true, placeMeters: 9, optionalTargetMeters: ANYWHERE,
    placeLabel: "Fai apparire lo spirito", placeHint: "Seleziona prima chi ha fallito il tiro salvezza, se c'è; poi scegli la casella dello spirito, entro 9 m. Solo animazione.", phases: [
    gesture("f-wildfire-rises-A", "dest", 58, 19, 0, { side: 960, fixed: true }),
    burns("spirit", 18, { stagger: 6, travelBurn: true }),
  ] },
  // The flames wait where a creature fell, more than one at a time (stays); the use puts out the one beside whoever enters.
  { ...fighter, id: `${WILDFIRE}fiamme-cauterizzanti`, name: "Fiamme Cauterizzanti", level: 10, excludeSelf: false, place: "stay", placeMeters: 9,
    placeLabel: "Accendi una fiamma", placeHint: "Se manca la fiamma, indica dove è morta una creatura almeno Piccola. Per reagire seleziona chi vedi entrare.",
    uses: [{ cue: "mend", label: "Cura", ends: true }, { cue: "burn", label: "Brucia", ends: true }, { cue: "", label: "Spegni", ends: true }], phases: [
    gesture("f-ember-rises-A", "dest", 50, 20, 0, { fixed: true }),
    { ...held("f-ember-held-A", "dest", 38, 12), fixed: true },
    answer("f-ember-heals-A", 50, 16, 0, 0, { when: "mend" }),
    burns("ember", 0, { when: "burn" }),
  ] },
  { ...fighter, id: `${WILDFIRE}recupero-ardente`, name: "Recupero Ardente", level: 14, optionalTargetMeters: 36, phases: [
    answer("f-wildfire-yields-A", 44, 12, 0, 0, { aim: "home" }),
    gesture("f-blazing-revival-A", "c", 68, 33, 12),
  ] },

  // Spores. The cloud on a creature only when it failed: the game does not write that save, so the GM shows it.
  { ...fighter, id: `${SPORES}alone-di-spore`, name: "Alone di Spore", level: 2, manual: true, needsTarget: true, optionalTargetMeters: 3,
    hint: "Se il tiro salvezza fallisce, seleziona chi subisce le spore, entro 3 m.", phases: [
    answer("f-spores-hit-A", 48, 18, 0, 0, { aim: true }),
  ] },
  // endsWith: the loop also goes when the temporary hit points do.
  { ...fighter, id: `${SPORES}entita-simbiotica`, name: "Entità Simbiotica", level: 2, excludeSelf: false, endsWith: "tempHp", phases: [
    gesture("f-symbiotic-A", "c", 58, 24),
    held("f-symbiotic-held-A", "c", 44),
  ] },
  { ...fighter, id: `${SPORES}infestazione-fungina`, name: "Infestazione Fungina", level: 6, phases: [answer("f-infestation-A", 62, 30, 0)] },
  // corner: a cube of two squares, from its first one.
  { ...holy, id: `${SPORES}diffusione-di-spore`, name: "Diffusione di Spore", level: 10, excludeSelf: false, place: "stay", during: true, corner: true, placeMeters: 9,
    placeLabel: "Scegli il cubo", placeHint: "Fino a 9 m: scegli la casella in alto a sinistra del cubo di 3 m. Solo animazione.",
    uses: [{ cue: "spores", label: "Spore sulle creature" }], hint: "Seleziona chi fallisce il tiro salvezza nel cubo.", phases: [
    gesture("f-spore-cube-A", "dest", 56, 20, 0, { side: 640, fixed: true }),
    { ...held("f-spore-cube-held-A", "dest", 42), side: 640, fixed: true },
    answer("f-spores-hit-A", 48, 18, 0, 0, { id: "f-spores-hit-A-cube", when: "spores", stagger: 6 }),
  ] },

  // Stars. The constellation chosen with the form; the Archer's arrow and the Chalice's healing are the table's.
  { ...fighter, id: STARRY, name: "Forma Siderale", level: 2, excludeSelf: false, byChoice: true, phases: [
    ...STARS.map(([choice, star]) => gesture(`f-starry-${star}-A`, "c", 64, 25, 0, { element: choice })),
    ...STARS.map(([choice, star]) => ({ ...held(`f-starry-${star}-held-A`, "c", 46), element: choice })),
  ] },
  // The arrow lands twelve frames after it leaves, and two later for each square beyond 3.7 (front, by squares).
  { ...fighter, id: `${STARRY}-arciere`, name: "Arciere", level: 2, manual: true, needsTarget: true, optionalTargetMeters: 18,
    hint: "Quando la freccia colpisce, seleziona il bersaglio, entro 18 m.", phases: [
    gesture("f-star-arrow-leaves-A", "c", 34, 10, 0, { aim: true }),
    answer("f-star-arrow-hits-A", 44, 8, 12, 0, { aim: true, front: [0, 0, 0, 0, ...Array.from({ length: 9 }, (_, i) => .6 + 2 * i)] }),
  ] },
  { ...fighter, id: `${STARRY}-calice`, name: "Calice", level: 2, excludeSelf: false, manual: true, needsTarget: true, optionalTargetMeters: 9,
    hint: "Dopo una cura con uno slot, seleziona chi recupera i punti ferita in più, entro 9 m.", phases: [balm("chalice", "t")] },
  ...rogueScores,
];
