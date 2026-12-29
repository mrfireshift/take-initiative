import { revisionScores } from "./revisionScores.js";
import { phase, spell } from "./cataloguePhases.js";
import { outsideScores } from "./catalogueAmbient.js";
import { barrierScores } from "./catalogueBarrier.js";
import { terrainScores } from "./catalogueTerrain.js";
import { handScore } from "./catalogueHandScore.js";
import { silkScores } from "./catalogueSilk.js";
import { marshScores } from "./catalogueMarsh.js";
import { thornScores } from "./catalogueThorn.js";
import { formScores } from "./catalogueForms.js";
import { gestureScores } from "./catalogueGestures.js";
import { summonScores } from "./catalogueSummons.js";
import { partialScores } from "./cataloguePartial.js";
import { echoScores } from "./catalogueEcho.js";
import { bellScores } from "./catalogueBell.js";

export const lifeScores = [
  spell("finger-of-death", "Dito della morte", 7, [
    phase("necrotic-finger-A", "ray", 0, "save", { inset: .389 }),
    phase("necrotic-spasm-A", "t", 8, "damage", { opacity: .89 }),
    phase("necrotic-stir-A", "t", 0, "rise", { cue: "rise", scale: .884 }),
  ], { attempts: true }),
  spell("xanathar-flusso-di-energia-negativa", "Flusso di Energia Negativa", 5, [
    phase("necrotic-flood-B", "ray", 0, "flow", { inset: .389 }),
    phase("necrotic-bind-B", "t", 13, "damage", { opacity: .89 }),
    phase("necrotic-shroud-B", "t", 13, "temporary"),
    phase("necrotic-stir-B", "t", 0, "rise", { cue: "rise", scale: .884 }),
  ], { attempts: true }),
  spell("heal", "Guarigione", 6, [
    phase("healing-spring-A", "ray", 0, "healed"),
    phase("healing-breath-A", "t", 9, "healed", { selfAt: 0 }),
    phase("healing-clear-A", "t", 2, "cleared"),
  ], { attempts: true }),
  spell("mass-heal", "Guarigione di massa", 9, [
    phase("healing-tide-A", "c", 0, "recovery", { ground: true }),
    phase("healing-share-A", "t", 3, "healed"),
    phase("healing-clear-A", "t", 4, "cleared"),
  ], { attempts: true, areaTargets: true }),
  spell("blight", "Inaridire", 4, [
    phase("necrotic-blight-C", "t", 0, "damage"),
    phase("necrotic-bough-C", "t", 0, "plant", { cue: "plant" }),
  ], { attempts: true }),
  spell("phb2014-parola-del-potere-guarire", "Parola del Potere Guarire", 9, [
    phase("healing-voice-A", "c", 0, "recovery", { aim: true }),
    phase("healing-plenary-A", "t", 6, "healed"),
    phase("healing-clear-A", "t", 9, "cleared", { onHeal: .65 }),
  ], { attempts: true }),
  spell("greater-restoration", "Ristorare superiore", 5, [
    phase("healing-release-A", "t", 1, "release"),
    phase("healing-mineral-A", "t", 3, "mineral"),
  ], { attempts: true }),
  spell("vampiric-touch", "Tocco del vampiro", 3, [
    phase("nature-veil-C", "c", 0, "active", { fade: 6, fadeOut: 9 }),
    phase("nature-dust-C", "between", 3, "attack", { cue: "touch" }),
    phase("nature-sip-C", "between", 18, "damage", { cue: "touch" }),
    phase("nature-mend-A", "c", 37, "healed", { cue: "touch" }),
  ], { selfOnly: true, concentration: true }),
];

export const replacementScores = [
  spell("xanathar-aculeo-mentale", "Aculeo Mentale", 2, [
    phase("psychic-probe-A", "t", 10, "save"),
    phase("psychic-oculus-A", "t", 22, "marked", { fade: 6, fadeOut: 7, casterOnly: true }),
  ], { attempts: true, confirmSpell: true, concentration: true }),
  spell("antilife-shell", "Guscio anti-vita", 5, [
    phase("protection-shell-A", "c", 0, "active", { fixed: true, fade: 11, fadeOut: 9 }),
  ], { selfOnly: true, concentration: true }),
  spell("wall-of-force", "Muro di forza", 5, [
    phase("force-wall-C", "link", 0, "wall", { distance: 880, fade: 2, fadeOut: 13 }),
    phase("force-cap-C", "zone", 0, "cap", { fade: 2, fadeOut: 13 }),
    phase("force-thread-C", "ray", 0, "barrier", { cue: "barrier" }),
  ], { pointOnly: true, concentration: true }),
  spell("xanathar-passo-remoto", "Passo Remoto", 5, [
    phase("spatial-shift-B", "origin", 2, "move"),
    phase("spatial-land-B", "dest", 10, "move"),
    phase("spatial-trace-B", "c", 25, "active", { fade: 7, fadeOut: 5 }),
  ], { selfOnly: true, concentration: true, teleport: 16.5 }),
  spell("misty-step", "Passo velato", 2, [
    phase("spatial-veil-B", "origin", 1, "move"),
    phase("spatial-coalesce-B", "dest", 12, "move"),
  ], { selfOnly: true, teleport: 19.5 }),
  spell("tasha-scheggia-della-mente", "Scheggia della Mente", 0, [
    phase("psychic-splinter-B", "t", 5, "failed"),
    phase("psychic-fault-B", "t", 19, "marked", { fade: 6, fadeOut: 6 }),
  ], { attempts: true, confirmSpell: true }),
  spell("phb2014-sortilegio", "Sortilegio", 1, [
    phase("necrotic-curse-A", "t", 0, "applied", { fade: 12, fadeOut: 11 }),
    phase("necrotic-sting-A", "t", 0, "hit", { cue: "hit" }),
  ], { confirmSpell: true, concentration: true }),
  spell("xanathar-turbine", "Turbine", 7, [
    phase("wind-funnel-A", "zone", 1, "zone", { ground: true, fade: 13, fadeOut: 13 }),
  ], { pointOnly: true, concentration: true }),
  spell("disintegrate", "Disintegrazione", 6, [
    phase("force-thread-A", "ray", 0, "save", { inset: .414 }),
    phase("force-ash-A", "t", 7, "ash"),
    phase("force-rent-A", "t", 7, "rent", { scale: .82 }),
  ], { attempts: true }),
];

export const mindScores = [
  spell("weird", "Fatale", 9, [
    phase("psychic-abyss-A", "field", 5, "origin", { gmOnly: true, ground: true }),
    phase("psychic-haunt-A", "t", 16, "marked", { fade: 12, fadeOut: 10, stagger: 38 }),
    phase("psychic-nightfall-A", "t", 0, "damage", { cue: "fear", offset: 8 }),
  ], { attempts: true, concentration: true, confirmSpell: true, private: true }),
  spell("xanathar-incuti-paura", "Incuti Paura", 1, [
    phase("spatial-mortality-A", "t", 5, "marked"),
    phase("spatial-dread-A", "t", 39, "marked", { fade: 6, fadeOut: 6 }),
  ], { attempts: true, concentration: true, perSlot: 1, confirmSpell: true }),
  spell("maze", "Labirinto", 8, [
    phase("spatial-labyrinth-A", "t", 1, "applied", { below: true }),
    phase("spatial-egress-A", "t", 0, "return", { phase: "end", below: true }),
  ], { concentration: true, confirmSpell: true }),
  spell("xanathar-prigione-mentale", "Prigione Mentale", 6, [
    phase("psychic-bind-B", "t", 8, "save"),
    phase("psychic-snare-B", "t", 18, "marked", { fade: 9, fadeOut: 11, fixedPoint: true, privateTarget: true }),
    phase("psychic-escape-B", "t", 0, "breach", { cue: "breach", offset: 7, fixedPoint: true, privateTarget: true }),
  ], { attempts: true, concentration: true, confirmSpell: true }),
  spell("legacy-tashas-mind-whip", "Scudiscio Mentale di Tasha", 2, [
    phase("psychic-lash-A", "ray", 1, "save"),
    phase("psychic-fray-A", "t", 12, "marked", { fade: 6, fadeOut: 6 }),
  ], { attempts: true, perSlot: 1, confirmSpell: true }),
  spell("blur", "Sfocatura", 2, [
    phase("illusion-blur-A", "c", 0, "active", { fade: 14, fadeOut: 15, blur: true }),
  ], { selfOnly: true, concentration: true }),
  spell("color-spray", "Spruzzo colorato", 1, [
    phase("illusion-spray-A", "cone", 0, "origin"),
    phase("illusion-after-A", "t", 9, "blinded", { opacity: .77 }),
  ], { attempts: true }),
];

export const zoneScores = [
  // The ten-cell useful span lies between the margins of the twelve-cell canvas.
  spell("wind-wall", "Muro di Vento", 3, [
    phase("wind-lift-A", "link", 0, "wall", { distance: 720, ground: true, fade: 7, fadeOut: 11 }),
  ], { pointOnly: true, concentration: true }),
  spell("xanathar-muro-di-sabbia", "Muro di Sabbia", 3, [
    phase("wind-sand-A", "link", 1, "wall", { distance: 624, ground: true, fade: 14, fadeOut: 11 }),
  ], { pointOnly: true, concentration: true }),
  spell("xanathar-eruzione-terrestre", "Eruzione Terrestre", 3, [
    phase("earth-fountain-A", "field", 2, "deposit", { phase: "loop", ground: true, hold: true }),
  ], { pointOnly: true }),
  spell("xanathar-onda-di-marea", "Onda di Marea", 3, [
    phase("water-breaker-A", "line", 1, "wave", { ground: true }),
    phase("water-wash-A", "line", 18, "wave", { ground: true }),
  ], { pointOnly: true }),
  spell("xanathar-sfera-acquea", "Sfera Acquea", 4, [
    phase("water-orb-A", "zone", 1, "sphere", { fade: 12, fadeOut: 7 }),
    phase("water-burst-A", "zone", 0, "fall", { phase: "end", ground: true }),
  ], { pointOnly: true, concentration: true }),
];

export const ambientScores = [
  spell("dancing-lights", "Luci danzanti", 0, [
    phase("party-wisp-B","t",0,"wisp",{ fade:10 }),
    phase("party-figure-B","t",0,"figure",{ fade:10 }),
  ], { ambient:true, count:4, concentration:true }),
];

export const catalogueScores = [...replacementScores, ...ambientScores, ...outsideScores, ...lifeScores, ...mindScores, ...formScores, ...gestureScores, ...summonScores, ...partialScores, ...bellScores, ...echoScores, ...zoneScores, ...terrainScores, ...marshScores, ...silkScores, handScore, ...thornScores, ...barrierScores, ...revisionScores];
