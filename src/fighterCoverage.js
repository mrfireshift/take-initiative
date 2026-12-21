// The same guidance appears on the sheet and in the three-source report.
import * as fighter from "./classProgression.js";
import * as rune from "./runeKnight.js";
import * as psi from "./psiWarrior.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

for (const id of [fighter.SAMURAI_SKILL,fighter.CAVALIER_SKILL])
  add(id,"classProgression classChoiceCore","Scegli una competenza o una lingua in Modifica → Capacità.","Scelta");
add(fighter.LORE,"classProgression classChoiceCore","Scegli una competenza e un trucchetto in Modifica → Capacità.","Scelta");
add(fighter.ARCANE_SHOT,"classChoiceCore pcAttackActivationCatalog","Scegli due frecce al 3° e una in più al 7°, 10°, 15° e 18°. Due usi per riposo.","Scelta");
add(fighter.MAGIC_ARROW,"pcAttackCore","In Attacchi le frecce scagliate con arco corto o lungo superano le difese non magiche.");
add(fighter.CURVE,"monkTurn","Dopo un mancato con freccia magica scegli lo stesso arco e un altro bersaglio entro 18 m dal primo. Usa l’azione bonus.");
add(fighter.EVER_READY,"fighterCore","A riserva vuota conferma il tiro di iniziativa per recuperare un Tiro Arcano.");
for (const [arrow,note] of [
  ["afferrante","In Attacchi applica i rovi. Verifica gli spostamenti di almeno 30 cm e rimuovili dopo una prova riuscita di Atletica."],
  ["ammaliante","Scegli l’alleato entro 9 m dal bersaglio. Il suo attacco, un danno o un TS imposto alla vittima interrompono il fascino."],
  ["cercatrice","Usa la modalità Freccia Cercatrice in Attacchi. Verifica il percorso e rivela la posizione se il bersaglio fallisce il TS."],
  ["d-ombra","TS Saggezza. Se fallisce, il bersaglio non vede oltre 1,5 m fino all’inizio del tuo prossimo turno."],
  ["esiliante","TS Carisma. Se fallisce, il bersaglio torna alla fine del suo prossimo turno."],
  ["esplosiva","Sul colpo scegli le creature entro 3 m dal bersaglio, incluso il bersaglio."],
  ["indebolente","TS Costituzione. Se fallisce, dimezza i danni da arma del bersaglio fino all’inizio del tuo prossimo turno."],
  ["perforante","In Attacchi indica chi si trova sulla linea lunga 9 m e larga 30 cm. TS Destrezza per dimezzare."],
]) add(fighter.ARCANE_SHOT+"-freccia-"+arrow,"pcAttackCore pcAttackActivationCatalog",note);
for (const entry of fighter.optionalFighterFeatures) {
  if (entry.parentFeatureId===fighter.COURT)
    add(entry.id,"classProgression",entry.name+". Scegli una sola alternativa.","Scelta");
  else if (entry.parentFeatureId===fighter.STYLE) {
    const file=entry.id===fighter.TECHNIQUE?"classProgression":entry.id.endsWith("blind-fighting")?"tokenSensesCore":
      entry.id.endsWith("interception")?"reactionFeatureRuntime":"fightingStyle";
    add(entry.id,file,entry.description);
  } else add(entry.id,"classProgression classChoiceCore",entry.description,"Scelta");
}
for (const m of fighter.additionalManeuvers) add(m.id,"battleMaster pcAttackCore",m.description);
for (const [id,file] of [
  [fighter.MARK,"cavalier"],[fighter.WARD,"wardingManeuver"],[fighter.HOLD_LINE,"opportunityAttackCore"],
  [fighter.VIGILANT,"cavalier"],[fighter.FEROCIOUS,"pcAttackCore"],[fighter.SPIRIT,"classFeatureRuntime"],
  [fighter.COURT,"classProgression"],[fighter.TIRELESS,"fighterCore"],[fighter.RAPID,"monkTurn"],
  [fighter.LAST_STAND,"samuraiTurn"],[rune.GIANT,"transformationTokenSizeCore"],[rune.COLOSSUS,"opportunityAttackCore"],
  [rune.RUNIC_SHIELD,"reactionCandidatesCore"],[rune.FIRE,"pcAttackCore"],[rune.FROST,"runeKnight"],
  [rune.CLOUD,"reactionFeatureRuntime"],[rune.STONE,"tokenSensesCore classFeatureRuntime"],
  [rune.HILL,"runeKnight"],[rune.STORM,"classFeatureRuntime"],[rune.KNIGHT+"-statura-torreggiante","pcAttackRiderCatalog"],
  [rune.KNIGHT+"-maestro-delle-rune","runeKnight"],[psi.POWER,"classFeatureRuntime"],
  [psi.STRIKE,"pcAttackCore"],[psi.FIELD,"reactionFeatureRuntime"],[psi.MIND,"classFeatureRuntime"],
  [psi.MOVING,"psiWarriorCore"],[psi.ADEPT,"psiWarriorCore pcAttackCore"],[psi.BULWARK,"psiWarrior pcAttackTargetFactsCore"],
  [psi.TELEKINETIC_MASTER,"speciesInnateSpellCore monkTurn"],
]) add(id,file);
add(rune.CARVER,"classChoiceCore runeKnight",null,"Scelta");
add(rune.KNIGHT+"-competenze-bonus","runeKnight",null,"Ausilio");
add(fighter.CAVALIER+"-nato-in-sella","classProgression",null,"Ausilio");

export function fighterExpansionCoverage(feature) {
  const row=rows.get(feature?.id);
  return row ? {...row,notes:row.notes || feature.description} : null;
}
