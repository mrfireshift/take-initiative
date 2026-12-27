// Audit evidence only. Keep the table's alternative Sanctuary outside the three source counts.
const records=new Map();
function check(id,files,notes,kind="Meccanica") {
  records.set("chierico-"+id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}
function domain(slug) {
  return (id,...detail)=>check("dominio-"+slug+"-"+id,...detail);
}
check("dominio-divino","classFeatureCatalog","Il profilo seleziona un dominio al primo livello.","Scelta");
check("incantesimi","clericSpells spellSlotCore","Preparazione nel libro, livello degli slot, rituali e incantesimi di dominio sempre preparati.");
check("incanalare-divinita","classFeatureCore","Le opzioni condividono una riserva da uno, due o tre usi. Riposo breve o lungo.");
check("incanalare-divinita-scacciare-non-morti","paladinTurning classFeatureRuntime","TS su Saggezza e durata per i soli non morti che falliscono. Il danno libera il singolo bersaglio.");
check("distruggere-non-morti","clericTurning sharedHpCore","Controlla il GS dei non morti scacciati. Conferma del GM per i casi incerti.");
check("intervento-divino","clericOptions classFeatureRuntime","Esito al tavolo, successo al 20° e attesa di sette giorni di gioco dopo il successo.");
check("aumento-dei-punteggi-di-caratteristica","classProgression","Soglie di classe e statistiche in Modifica.");

const life=domain("della-vita"), knowledge=domain("della-conoscenza"), nature=domain("della-natura");
const trick=domain("dell-inganno"), war=domain("della-guerra"), storm=domain("della-tempesta"), light=domain("della-luce");
const forge=domain("della-forgia"), grave=domain("della-tomba"), order=domain("dell-ordine");
const peace=domain("della-pace"), night=domain("del-crepuscolo");
const channel="incanalare-divinita-";
for (const add of [life,nature,trick,war,storm,forge,order,night])
  add("colpo-divino","clericStrikes pcAttackRiderCatalog pcAttackCore","Danno da arma una volta nel proprio turno, tipo del dominio e secondo dado dal 14°.");
for (const add of [knowledge,light,grave,peace])
  add("incantesimi-potenti","clericStrikes pcAttackCore","Saggezza ai danni dei trucchetti da Chierico identificati.");
for (const add of [life,nature,war,storm,forge,order,night])
  add([life,nature].includes(add)?"competenza-bonus":"competenze-bonus","classFeatureCatalog","Competenze e addestramento restano sulla scheda del giocatore.","Ausilio");

life("discepolo-della-vita","clericHealing spellAreaResolutionExecutor spellApplicationExecutor","Bonus alle cure con incantesimi di livello, anche ripetute.");
life(channel+"preservare-vita","clericLife classFeatureRuntime","Distribuzione fino a metà dei PF massimi entro la riserva disponibile.");
life("guaritore-benedetto","clericHealing","Cura al Chierico una sola volta al lancio su altri.");
life("guarigione-suprema","clericHealing","Massimizza i dadi di cura riconosciuti.");
knowledge("benedizioni-della-conoscenza","classFeatureCatalog","Lingue e competenze nelle conoscenze al tavolo.","Ausilio");
knowledge(channel+"conoscenze-secolari","classFeatureRuntime","Durata della competenza temporanea e spesa della risorsa.");
knowledge(channel+"lettura-del-pensiero","clericKnowledge classFeatureRuntime","Esito, esclusione fino al riposo lungo e Suggestione durante l’effetto.");
knowledge("visioni-del-passato","clericKnowledge classFeatureRuntime","Minuti, concentrazione e recupero al riposo. Informazioni fornite dal GM.");
nature("accolito-della-natura","clericNature","Trucchetto da Druido nel libro con Saggezza. Competenza al tavolo.","Scelta");
nature(channel+"charme-su-animali-e-vegetali","clericNature classFeatureRuntime","Applica il fascino a chi fallisce e lo termina al danno.");
nature("mitigare-elementi","reactionTriggerCatalog reactionFeatureRuntime","Reazione e resistenza contro il danno elementale.");
nature("maestro-della-natura","classFeatureRuntime monkTurn","Azione bonus per il comando alle creature affascinate in grado di sentire.");
trick("benedizione-dell-ingannatore","classFeatureRuntime","Un beneficiario diverso dal Chierico. Sostituzione alla nuova attivazione.");
trick(channel+"invocare-duplicato","classFeatureRuntime","Durata, concentrazione e movimento con azione bonus. La posizione è scelta dal GM.");
trick(channel+"manto-di-ombre","classFeatureRuntime","Invisibilità interrotta da attacco o lancio.");
trick("duplicato-migliorato","classFeatureRuntime","Fino a quattro copie, un unico comando per il movimento.");
war("sacerdote-di-guerra","monkTurn pcAttackCore","Attacco bonus dopo l’azione Attacco, usi secondo Saggezza.");
war(channel+"colpo-guidato","pcAttackActivationCatalog","Bonus al tiro per colpire e spesa di Incanalare.");
war(channel+"benedizione-del-dio-della-guerra","reactionFeatureRuntime","Reazione e uso di Incanalare per il tiro di un alleato.");
war("avatar-della-battaglia","classFeatureCore","Resistenza ai danni fisici degli attacchi non magici.");
storm("collera-della-tempesta","reactionFeatureRuntime","Reazione, danni elementali e dimezzamento sul TS riuscito.");
storm(channel+"collera-distruttiva","reactionFeatureRuntime pcAttackFeatureFormCore","Massimo dei danni da tuono o fulmine con Incanalare.");
storm("colpo-del-tuono-e-del-fulmine","pcAttackActivationCatalog","Spinta su danno da fulmine, posizione e taglia al tavolo.","Ausilio");
storm("nato-dalla-tempesta","clericOptions speedCheck","All’aperto il volo segue il passo.");
light("trucchetto-bonus","clericSpells","Luce disponibile nel libro senza duplicati.");
light("lampo-di-interdizione","reactionFeatureRuntime","Usi e svantaggio all’attacco con reazione.");
light(channel+"fulgore-dell-alba","clericOptions classFeatureRuntime","TS su Costituzione, danni radiosi ad area o sola oscurità.");
light("lampo-migliorato","reactionFeatureRuntime","Estende la protezione agli altri bersagli.");
light("corona-di-luce","clericOptions classFeatureAuraCore","Area mobile e svantaggio al TS dei nemici contro fuoco o radioso.");

forge("benedizione-della-forgia","clericForge classFeatureRuntime","Arma magica con bonus o armatura migliorata fino al riposo lungo o alla morte.");
forge(channel+"benedizione-dell-artigiano","classFeatureRuntime","Spesa di Incanalare. Materiali e oggetto creato al tavolo.");
forge("anima-della-forgia","classFeatureCore clericForge","Resistenza al fuoco. Il giocatore include la CA dell’armatura pesante nella scheda.");
forge("santo-della-forgia-e-del-fuoco","clericForge classFeatureCore","Immunità al fuoco e resistenza fisica non magica con armatura pesante.");
grave("cerchio-di-mortalita","clericGrave spellAreaResolutionExecutor","Cura massima a zero PF e Salvare i Morenti a distanza anche come azione bonus.");
grave("occhi-della-tomba","classFeatureRuntime","Ricerca dei non morti riservata al GM, con usi giornalieri.");
grave(channel+"verso-la-tomba","damageDefensesCore spellApplicationExecutor","Vulnerabilità sul primo colpo idoneo. Termina con il colpo anche nelle console mostri e incantesimi.");
grave("sentinella-alla-porta-della-morte","reactionFeatureRuntime","Trasforma un critico in un colpo normale con la reazione.");
grave("custode-delle-anime","clericGrave classFeatureRuntime","Cura dal numero di Dadi Vita del nemico morto, una volta per turno del Chierico.");

order("voce-dell-autorita","clericAuthority spell-unified-panel","Una reazione offerta dopo il lancio con slot su un alleato.");
order(channel+"pretesa-dell-ordine","clericOptions classFeatureRuntime","Fascino sui fallimenti e disarmo al tavolo.");
order("incarnazione-della-legge","elderCast","Incantesimo di ammaliamento con slot come azione bonus. Usi separati.");
order("ira-dell-ordine","clericWrath pcAttackCore bossActionExecutionCore spellApplicationExecutor","Danni psichici sul primo colpo alleato, anche con incantesimi.");
peace("strumento-di-pace","classFeatureCatalog","La competenza scelta rimane sulla scheda del giocatore.","Ausilio");
peace("legame-incoraggiante","clericPeace classFeatureRuntime","Partecipanti e prossimità tra membri dello stesso legame. Il d4 si tira al tavolo.");
peace(channel+"balsamo-della-pace","clericBalm","Movimento, una cura per destinatario e una spesa per l’intero gruppo.");
peace("legame-protettivo","clericPeace damageReactionCore","Il protettore spende la reazione e riceve i danni. Destinazione al tavolo.");
peace("legame-espansivo","clericPeace damageReactionCore","Portata estesa e resistenza al danno trasferito.");
night("occhi-della-notte","tokenSensesCore classFeatureRuntime","Scurovisione condivisa, prima gratuita, poi con slot.");
night("benedizione-vigile","classFeatureRuntime","Traccia il vantaggio al prossimo tiro di iniziativa senza cambiare l’ordine.");
night(channel+"santuario-del-crepuscolo","classFeatureAuraCore reminderResolutionCore","Aura e beneficio a fine turno, PF temporanei o fine di un effetto.");
night("passi-nella-notte","monkTurn speedCheck","Velocità di volo, azione bonus e usi giornalieri.");
night("sudario-del-crepuscolo","classFeatureAuraCore psiWarrior","Mezza copertura per il Chierico e i suoi alleati nell’area.");
check("colpi-benedetti","clericStrikes pcAttackCore","Sostituzione del privilegio di dominio e danno radioso a una creatura.");
check("sfruttare-il-potere-divino","clericOptions classFeatureRuntime","Recupero di slot con azione bonus, Incanalare e contatore giornaliero.");
check("incantesimi-aggiuntivi","clericSpells","Abilita otto incantesimi aggiuntivi per la preparazione.","Scelta");
check("versatilita-dei-trucchetti","clericOptions clericSpells","Sostituzione nel libro ai livelli di aumento.","Scelta");

export function clericCoverage(feature) {
  return records.get(feature?.id) || null;
}
