import { PROTECTORS, CONSULT } from "./ancestralGuardian.js";
import { HERALD, STORM_AURA, STORM_SOUL, STORM_FURY } from "./stormHerald.js";
import { DIVINE_FURY, WARRIOR_GODS, FANATIC, ZEALOUS, BEYOND } from "./zealot.js";
import { FORM, SOUL, BITE, CLAWS, TAIL } from "./beastForm.js";
import { INFECTION, HUNT } from "./beastOptions.js";
import { AWARENESS, BOLSTER, WILD_SURGE, CONTROLLED, UNSTABLE } from "./barbarianWild.js";
import { KNOWLEDGE, optionalBarbarianFeatures } from "./barbarianOptions.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

const guardian="barbaro-cammino-del-guardiano-ancestrale";
add(PROTECTORS,"ancestralGuardian pcAttackCore","In Ira segna il primo bersaglio colpito nel tuo turno. Le console verificano chi attacca e chi è protetto.");
add(guardian+"-spiriti-protettori","reactionCandidatesCore","Su danni a un’altra creatura visibile entro 9 m, usa la reazione e indica il tiro di riduzione.");
add(CONSULT,"ancestralGuardian classFeatureRuntime","Presagio o Chiaroveggenza. Un uso condiviso per riposo breve o lungo.");
add(guardian+"-antenati-vendicativi","ancestralVengeance","Contro un attacco si restituiscono all’attaccante i danni effettivamente prevenuti da Spiriti Protettori.");
add(STORM_AURA,"stormHerald classFeatureRuntime","Scegli un ambiente in Modifica. Risolvi l’aura in Attive entrando in Ira e poi con azione bonus. Verifica la copertura totale.");
for (const [id,note] of [
  ["deserto","Fuoco a tutti gli altri nell’aura, anche agli alleati."],
  ["mare","Una creatura visibile. TS Destrezza per dimezzare i danni da fulmine."],
  ["tundra","PF temporanei alle creature scelte nell’aura."],
]) add(STORM_AURA+"-"+id,"stormHerald",note);
add(STORM_SOUL,"stormHerald movementProfileItemCore","Resistenza anche fuori dall’Ira. L’ambiente determina il beneficio aggiuntivo.");
add(HERALD+"-tempesta-protettrice","classFeatureAuraCore","Seleziona chi beneficia della resistenza nell’aura.");
add(STORM_FURY,"stormHerald reactionCandidatesCore","Deserto e Mare usano la reazione. Per Tundra scegli il bersaglio quando risolvi l’aura.");

add(DIVINE_FURY,"zealot pcAttackCore","Imposta il tipo in Statistiche. Sul primo colpo con arma del tuo turno in Ira indica i dadi in Attacchi.");
add(WARRIOR_GODS,"zealot","Il pannello di lancio segnala l’esenzione dai materiali per le magie che ti riportano in vita.","Ausilio");
add(FANATIC,"barbarianCore classFeatureRuntime","In Ira registra un nuovo tiro dopo un TS fallito. Vale il nuovo risultato.");
add(ZEALOUS,"zealot classFeatureRuntime","Scegli chi ti sente entro 18 m. Il vantaggio dura fino all’inizio del tuo prossimo turno.");
add(BEYOND,"zealot","A 0 PF in Ira continua ad agire e a registrare i TS contro morte. Controlla i PF alla fine dell’Ira.");

for (const f of optionalBarbarianFeatures)
  add(f.id,"barbarianOptions classChoiceCore",f.description,f.id===KNOWLEDGE || f.parentFeatureId===KNOWLEDGE?"Scelta":"Meccanica");
add(FORM,"beastForm classFeatureRuntime","Scegli l’arma quando entri in Ira. La trovi in Attacchi per questa Ira.");
add(CLAWS,"beastForm monkTurn","Con la mano libera, registra il primo colpo nell’azione Attacco per sbloccare quello aggiuntivo.");
add(BITE,"beastForm pcAttackCore","Sotto metà PF il Morso che infligge danni cura una volta nel tuo turno.");
add(TAIL,"beastForm reactionCandidatesCore","Portata 3 m. Se vieni colpito da una creatura visibile entro 3 m, puoi usare la reazione e tirare 1d8 per la CA.");
add(SOUL,"beastForm","Le armi della forma superano le difese non magiche. Scegli un adattamento dopo ogni riposo breve o lungo.");
add(HUNT,"beastOptions classFeatureRuntime","Seleziona i partecipanti entrando in Ira. L’uso si spende solo alla conferma.");
add(INFECTION,"beastOptions pcAttackCore","Al colpo dell’arma naturale, indica l’esito del TS Saggezza e scegli danno o attacco.");

add(AWARENESS,"classFeatureRuntime","In Attive controlla le scuole identificate. Verifica gli ostacoli al tavolo.");
add(BOLSTER,"barbarianWild classFeatureRuntime","Seleziona chi tocchi. Per lo slot indica il d3 e lo slot speso del destinatario.");
add(WILD_SURGE,"barbarianWild classFeatureRuntime","Indica l’esito entrando in Ira. In Attive risolvi l’effetto e gli eventuali usi successivi.");
add(CONTROLLED,"barbarianWildControls barbarianWild","Usa Tira 2d8 o indica entrambi i risultati prima della scelta.");
add(UNSTABLE,"reactionCandidatesCore classFeatureRuntime","Conferma l’innesco e il nuovo esito. La reazione sostituisce l’Impeto per il resto dell’Ira.");
for (const [index,[files,note]] of [
  ["classFeatureRuntime","Separa il d12 dei PF temporanei dal tiro comune dei danni necrotici."],
  ["classFeatureRuntime","Destinazione libera e visibile entro 9 m."],
  ["classFeatureRuntime","Scegli dove evocarlo. A fine turno risolvi lo scoppio entro 1,5 m."],
  ["wildWeapon classFeatureRuntime","Indica l’arma impugnata da infondere per questa Ira."],
  ["pcAttackExecution bossActionExecutionCore","Le console applicano 1d6 da forza a chi ti colpisce con un tiro per colpire."],
  ["classFeatureAuraCore","CA +1 a te e agli alleati entro 3 m."],
  ["barbarianWildTerrain speedCheck","Terreno difficile per i nemici entro 4,5 m."],
  ["classFeatureRuntime","Indica il TS Costituzione della creatura visibile entro 9 m."],
].entries()) add(WILD_SURGE+"-risultato-"+(index+1),files,note);

export function barbarianExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}
