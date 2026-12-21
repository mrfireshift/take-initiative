import { DREAD, GLOOM, STALKER } from "./rangerGloom.js";
import { PLANAR, ETHEREAL, PREY, PORTAL, DISTANT, HORIZON } from "./rangerHorizon.js";
import { TWIST } from "./rangerHunterDefense.js";
import { REINFORCEMENTS, MISTY_WANDERER } from "./rangerFeyMagic.js";
import { KEEPER, SWARM, BITES, PUSH_SWARM, STEP_SWARM, MIGHTY, DISPERSE, TIDE } from "./rangerSwarm.js";
import { PRIMAL_BEAST } from "./rangerCompanionLink.js";
import { ADDITIONAL } from "./rangerSpellOptions.js";
import { optionalRangerFeatures, DEFT, FOE, PRIMAL, NATURES_VEIL, TIRELESS, RANGER_VERSATILITY, DRUIDIC_WARRIOR, DRUIDIC_FOCUS } from "./rangerOptions.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

add(DREAD,"rangerGloom monkTurn pcAttackCore","Aggiungi Saggezza all’iniziativa. Nel primo turno guadagni 3 m al passo e un attacco aggiuntivo per azione Attacco. Sul colpo aggiuntivo la console include 1d8.");
add(STALKER,"rangerGloom monkTurn","Una volta nel tuo turno, dopo aver mancato con un’arma, scegli la Raffica nella console per effettuare un altro attacco.");
add(GLOOM+"-vista-dell-ombra","rangerGloom tokenSensesCore","Scurovisione a 18 m o 9 m in più se già fornita dalla specie. Nel buio verifica se l’osservatore dipende dalla scurovisione.");
add(GLOOM+"-schivata-dell-ombra","reactionTriggerCatalog reactionCandidatesCore","Prima del tiro avversario verifica che non abbia vantaggio. Usa la reazione per imporgli svantaggio.");
const iron=GLOOM+"-mente-di-ferro";
add(iron,"rangerGloom initiativeCards","Ottieni competenza ai TS Saggezza. Se già competente, scegli Intelligenza o Carisma.");
for (const [id,label] of [["int","Intelligenza"],["cha","Carisma"]])
  add(iron+"-"+id,"rangerGloom initiativeCards","Se già competente ai TS Saggezza puoi acquisire la competenza ai TS "+label+".","Scelta");

add(PORTAL,"rangerHorizon classFeatureRuntime","Seleziona i portali conosciuti sulla mappa. La scheda indica direzione e distanza del più vicino entro 1,5 km. Puoi registrare l’uso anche senza selezione.");
add(PLANAR,"rangerHorizon pcAttackCore","Con l’azione bonus indica una creatura entro 9 m. Il primo colpo con arma del turno aggiunge 1d8, dal livello 11 aggiunge 2d8. Tutti i danni del colpo diventano forza.");
add(ETHEREAL,"rangerHorizon speedCheck","Passa al Piano Etereo fino a fine turno. Al rientro, se lo spazio è occupato, sposta il Ranger nel più vicino libero e conferma la distanza per i danni.");
add(DISTANT,"rangerHorizon monkTurn","Puoi teletrasportarti di 3 m prima di ogni attacco dell’azione Attacco. Se attacchi due creature diverse puoi attaccarne una terza.");
add(HORIZON+"-difesa-spettrale","reactionTriggerCatalog reactionFeatureRuntime","Quando un attacco ti colpisce, usa la reazione per resistere ai suoi danni.");
const slayer="ranger-uccisore-di-mostri";
add(PREY,"rangerSlayer pcAttackCore","Indica la preda con un’azione bonus. Il primo colpo con arma contro di lei in ciascun turno aggiunge 1d6.");
add(slayer+"-percezione-del-cacciatore","rangerHunterSense classFeatureRuntime","Con un’azione esamina le difese ai danni di una creatura visibile entro 18 m. Verifica eventuali protezioni dalla divinazione.");
add(slayer+"-difesa-soprannaturale","rangerSlayerDefense pcAttackTurnActionCore","Aggiungi 1d6 ai TS imposti dalla tua preda e alle prove per sfuggire alla sua lotta.","Ausilio");
add(slayer+"-nemesi-degli-incantatori","rangerNemesis reactionFeatureRuntime","Come reazione puoi fermare un incantesimo o teletrasporto entro 18 m se l’autore fallisce il TS Saggezza.");
add(slayer+"-contrattacco-dell-uccisore","rangerCounter pcAttackExecution","Prima del TS imposto dalla preda puoi attaccarla con un’arma come reazione. Se colpisci superi il TS.");

const fey="ranger-viandante-fatato";
add(fey+"-magia-del-viandante-fatato","subclassSpellsCatalog","Il libro aggiunge gli incantesimi dell’archetipo alle soglie previste, senza occupare il limite degli incantesimi conosciuti.");
add(fey+"-colpi-terribili","pcAttackRiderCatalog pcAttackCore","Una volta per creatura in ogni turno, aggiungi 1d4 psichici a un colpo con arma. Il dado diventa 1d6 all’11°.");
add(fey+"-fascino-ultraterreno","rangerTraining classExpertise","In Modifica scegli Inganno, Intrattenere o Persuasione. Le prove di Carisma includono il modificatore di Saggezza, minimo uno.");
add(TWIST,"rangerHunterDefense classFeatureRuntime","Vantaggio ai TS contro fascino e paura. Un successo tuo o di una creatura visibile può innescare la reazione contro un’altra creatura.");
add(REINFORCEMENTS,"rangerFeyMagic spellCastContextCore","Evoca Folletto è sempre conosciuto. Un lancio gratuito per riposo lungo. Anche con slot puoi scegliere un minuto senza concentrazione.");
add(MISTY_WANDERER,"rangerFeyMagic rangerFeyStep","Lancia Passo Velato senza slot dalla scheda. Anche con uno slot il pannello offre un passeggero adiacente e la scelta della casella d’arrivo.");

add(KEEPER+"-magia-del-custode-degli-sciami","subclassSpellsCatalog","Il libro aggiunge Mano Magica e gli altri incantesimi dell’archetipo alle soglie previste.");
add(SWARM,"rangerSwarm rangerSwarmMove","Una volta nel tuo turno dopo un colpo scegli danno perforante, spinta o movimento personale. Le opzioni condividono l’uso.");
add(BITES,"pcAttackRiderCatalog pcAttackCore","In Attacchi scegli Sciame Riunito per aggiungere danni perforanti. Sul critico tira due dadi.");
add(PUSH_SWARM,"rangerSwarmMove classFeatureRuntime","Dopo un colpo indica il TS Forza della creatura. Se fallisce scegli una casella entro 4,5 m.");
add(STEP_SWARM,"rangerSwarmMove classFeatureRuntime","Dopo un colpo puoi farti spostare dallo sciame di 1,5 m in orizzontale.");
add(TIDE,"rangerSwarm monkTurn conditionAutomationCore","Attiva registra la spesa e avvia il conto di 10 round. Il tracker rimuove il volo anche in caso di incapacitazione.");
add(MIGHTY,"rangerSwarmMove pcAttackRiderCatalog","Lo sciame usa 1d8. La spinta può far cadere prono il bersaglio e il movimento personale dà mezza copertura fino all’inizio del prossimo turno.");
add(DISPERSE,"reactionFeatureRuntime classFeatureRuntime","Dopo la reazione, Completa teletrasporto resta disponibile fino a fine turno senza spendere un secondo uso.");

const implementations=new Map([
  [ADDITIONAL,"rangerSpellOptions rangerSpells"],
  [PRIMAL_BEAST,"rangerPrimalSummon rangerPrimalBeast rangerPrimalRevival rangerCommands"],
  [PRIMAL,"subclassSpellsCatalog speciesInnateSpellCore"],
  [FOE,"rangerFoe rangerFoeSpell pcAttackCore"],
  [NATURES_VEIL,"monkTurn classFeatureRuntime"],
  [DEFT,"rangerTraining classExpertise classFeatureCore"],
  [TIRELESS,"classFeatureRuntime groupRestCore"],
  [DRUIDIC_WARRIOR,"rangerTrainingControls subclassSpellsCatalog spell-unified-panel"],
  ["ranger-stile-di-combattimento-blind-fighting","tokenSensesCore"],
  ["ranger-stile-di-combattimento-thrown-weapon-fighting","fightingStyle"],
]);
for (const f of optionalRangerFeatures) {
  const kind=[RANGER_VERSATILITY,DRUIDIC_FOCUS].includes(f.id)?"Ausilio":f.id===DRUIDIC_WARRIOR?"Scelta":"Meccanica";
  const files=implementations.get(f.grantedByFeatureId===PRIMAL?PRIMAL:f.id);
  add(f.id,files?"rangerOptions "+files:"rangerOptions",f.description,kind);
}
export function rangerExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}
