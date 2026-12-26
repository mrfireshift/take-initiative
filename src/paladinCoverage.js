// Coverage evidence for the three books. The character sheet keeps its own concise descriptions.
import {CONQUERING, CONQUEST, REBUKE, CONQUEROR} from "./paladinConquest.js";
import {PEACE, VIOLENT, GUARDIAN, SPIRIT, EMISSARY} from "./paladinRedemption.js";
import {ATHLETE, INSPIRING, ALACRITY, GLORIOUS, LEGEND, MORTAL_BULWARK} from "./paladinGlory.js";
import {WATCHERS_WILL, WATCHERS_AURA, VIGILANT} from "./paladinWatchers.js";
import {optionalPaladinFeatures, EXTRA_PALADIN, HARNESS, BLESSED, PALADIN_VERSATILITY} from "./paladinOptions.js";

const rows=new Map();
function add(id,files,notes,kind="Meccanica") {
  rows.set(id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}

const channel=oath=>"paladino-giuramento-"+oath+"-incanalare-divinita";
for (const oath of ["di-conquista","di-redenzione","di-gloria","delle-sentinelle"])
  add(channel(oath),"classFeatureCatalog classFeatureCore","Scegli una delle due modalità al momento dell’uso. Condividono Incanalare Divinità.","Scelta");

add(CONQUERING,"paladinConquest classFeatureRuntime","Conferma i fallimenti del TS o nessun fallimento. Segna Spaventato con nuovo TS a fine turno.");
add(channel("di-conquista")+"-colpo-guidato","pcAttackActivationCatalog pcAttackCore","Scegli il +10 al tiro prima di risolvere l’attacco. Consuma un uso anche se manchi.");
add(CONQUEST,"paladinConquest classFeatureAuraCore","Velocità zero per chi teme il Paladino. Conferma la copertura per i danni a inizio turno.");
add(REBUKE,"paladinConquest pcAttackCore bossActionExecutionCore","Danni psichici a chi colpisce il Paladino se questi è in grado di agire.");
add(CONQUEROR,"paladinConquest monkTurn damageDefensesCore","Per un minuto resistenza ai danni, attacco aggiuntivo e critico esteso in mischia.");

add(PEACE,"classFeatureRuntime monkTurn","Traccia azione bonus, uso e dieci minuti. Il giocatore applica il +5 a Persuasione.");
add(VIOLENT,"reactionTriggerCatalog reactionFeatureRuntime classFeatureRuntime","Conferma attaccante, danni a un’altra creatura e TS su Saggezza. Registra reazione e danni radiosi.");
add(GUARDIAN,"damageReactionCore pcAttackCore bossActionExecutionCore","Con la reazione trasferisci al Paladino i danni dell’altra creatura, senza trasferire gli effetti secondari.");
add(SPIRIT,"protectiveSpirit","Sotto metà PF e ancora in vita, recupero a fine turno con il d6 del tavolo.");
add(EMISSARY,"redemptionEmissary emissaryDamage","Resistenza e risposta radiosa. La perdita del beneficio si registra per singola creatura fino al riposo lungo.");

add(ATHLETE,"paladinGlory classFeatureRuntime monkTurn","Traccia uso, azione bonus e dieci minuti. Il tavolo gestisce prove, carico e salti.");
add(INSPIRING,"pcAttackCore paladinGlory","Dopo Punizione Divina distribuisci i PF temporanei con azione bonus e uso di Incanalare Divinità.");
add(ALACRITY,"alacrityTurn classFeatureAuraCore","Aumenta la velocità del Paladino e degli alleati che iniziano il turno nell’area.");
add(GLORIOUS,"gloriousDefense classFeatureRuntime pcAttackExecution","Proteggi chi è colpito con la reazione e, se il colpo manca, puoi contrattaccare.");
add(LEGEND,"paladinCapstone pcAttackCore reminderResolutionCore","Trasforma un mancato con arma nel tuo turno e ripeti un TS fallito con la reazione. Le prove di Carisma restano al tavolo.");

add(WATCHERS_WILL,"paladinWatchers classFeatureRuntime barbarianCore","Vantaggio ai tre TS mentali per il Paladino e le creature scelte per un minuto.");
add(channel("delle-sentinelle")+"-abiurare-creature-extraplanari","paladinTurning classFeatureRuntime","Scaccia le creature che sentono il Paladino e falliscono il TS. Chi subisce danni si libera.");
add(WATCHERS_AURA,"paladinWatchers classFeatureAuraCore","Mostra il raggio e sospendilo durante l’incapacità. Al tiro, includi il bonus nei totali dei beneficiari scelti.","Ausilio");
add(VIGILANT,"classFeatureRuntime initiative-card-modal","Dopo un TS mentale superato, seleziona chi lo ha imposto e registra la reazione con i danni da forza.");
add(MORTAL_BULWARK,"paladinCapstone tokenSensesCore pcAttackCore","Vista pura, vantaggio per tipo ed esilio facoltativo su un colpo che infligge danni. Il tavolo conferma il piano natale.");

const files=new Map([
  [EXTRA_PALADIN,"paladinSpells"],[HARNESS,"classFeatureRuntime spellSlotCore"],
  [BLESSED,"initiativeCards subclassSpellsCatalog"],[PALADIN_VERSATILITY,"classFeatureCatalog initiative-card-modal"],
  ["paladino-stile-di-combattimento-blind-fighting","tokenSensesCore"],
  ["paladino-stile-di-combattimento-interception","reactionFeatureRuntime reactionTriggerCatalog"],
]);
for(const feature of optionalPaladinFeatures) {
  const sources=files.get(feature.id);
  if(sources) add(feature.id,"paladinOptions "+sources,feature.description,feature.id===PALADIN_VERSATILITY?"Scelta":"Meccanica");
}

export function paladinExpansionCoverage(feature) {
  return rows.get(feature?.id) || null;
}
