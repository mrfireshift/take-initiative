// Evidence for the independent class and PHB audits. No additional controls on the sheet.
const entries=new Map();
function check(id,files,notes,kind="Meccanica") {
  entries.set("stregone-"+id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}
function group(prefix) {
  return (key,...args)=>check(prefix+"-"+key,...args);
}

check("incantesimi","sorcererSpells spellSlotCore","Trucchetti, incantesimi conosciuti, lista e slot da incantatore pieno.");
check("origine-stregonesca","classFeatureCatalog","Scelta dell’origine dal 1° livello.","Scelta");
check("fonte-di-magia","sorcererFont classFeatureRuntime","Conversione come azione bonus, punti, distinzione fra slot ordinari, del Patto e creati.");
check("metamagia","metamagicCast classFeatureCatalog","Opzioni note, compatibilità, spesa dei punti al lancio o al tiro.","Scelta");
check("aumento-dei-punteggi-di-caratteristica","classProgression","Soglie della classe. Punteggi del profilo aggiornati dal giocatore.");
check("ripristino-stregonesco","classFeatureRuntime","Quattro punti al riposo breve dal 20° livello.");
check("guida-magica","sorcererOptions classFeatureRuntime","Punto dopo una prova fallita, secondo d20 al tavolo.");
check("incantesimi-aggiuntivi","sorcererSpells sorcererOptions","Estensione facoltativa della lista di classe di 21 incantesimi.");
check("versatilita-stregonesca","sorcererOptions sorcererSpells","Sostituzione facoltativa di un trucchetto o di una Metamagia alle soglie di aumento.","Scelta");

const meta=group("metamagia-incantesimo");
meta("celato","metamagicCast","Componenti verbali e somatiche al lancio, materiali invariati.");
meta("distante","metamagicRange aoeTargetTool","Gittata, contatto, aree e destinazioni senza ingrandire le sagome.");
meta("esteso","metamagicCast metamagicRange","Durata raddoppiata, limite di 24 ore.");
meta("intensificato","metamagicSaves","Svantaggio al primo tiro salvezza del bersaglio scelto.");
meta("potenziato","metamagicDamage","Dadi fisici da ritirare e limite per lancio anche su più raggi.");
meta("preciso","metamagicSaves","Successi dei destinatari protetti, compreso il danno dimezzato.");
meta("raddoppiato","metamagicTwinned spellAreaResolutionExecutor","Due bersagli distinti, esiti indipendenti e un solo lancio.");
meta("rapido","metamagicCast monkTurn","Tempo di lancio, azione bonus e vincoli sugli altri incantesimi del turno.");
meta("mirato","metamagicCast pc-attack","Rilancio del d20 dopo il mancato e costo anche insieme a un’altra opzione.");
meta("trasmutato","metamagicDamage metamagicCast","Tipo di danno al lancio e nelle applicazioni successive.");

const dragon=group("discendenza-draconica");
dragon("antenato-draconico","sorcererOptions","Elemento che determina i benefici di Affinità. Lingua e interazioni al tavolo.","Scelta");
dragon("resilienza-draconica","initiative-card-modal characterDerivedStatsCore","CA senza armatura su conferma. I PF della scheda comprendono il beneficio.");
dragon("affinita-elementale","sorcererOptions pcAttackCore spellUnifiedPanelSceneProvider","Carisma su un tiro di danno pertinente e resistenza opzionale.");
dragon("ali-di-drago","classFeatureRuntime movementProfileItemCore","Attivazione e ritiro con azione bonus, volo secondo il passo.");
dragon("presenza-draconica","draconicPresence classFeatureRuntime","Aura, concentrazione e risultati individuali di paura o fascino.");

const wild=group("magia-selvaggia");
wild("impulso-di-magia-selvaggia","wildMagicCast wildMagicSurgeCore wildMagicSurgeRuntime","Innesco e tabella completa. Dadi e interventi discrezionali del DM al tavolo.");
wild("onde-di-caos","wildMagicCast classFeatureRuntime","Uso, recupero su Impulso richiesto dal DM o riposo lungo.");
wild("piegare-la-fortuna","sorcererOptions classFeatureRuntime","Reazione e spesa per modificare il tiro prima dell’esito.");
wild("caos-controllato","wildMagicSurgeCore wildMagicSurgeRuntime","Scelta fra i due risultati tirati.","Scelta");
wild("bombardamento-magico","sorcererBombardment","Dado aggiuntivo dopo un massimo, una volta per turno.");

const divine=group("anima-divina");
divine("magia-divina","sorcererSpells sorcererOptions","Accesso alla lista del Chierico con una delle cinque affinità.","Scelta");
for (const affinity of ["bene","caos","legge","male","neutralita"])
  divine("magia-divina-"+affinity,"subclassSpellsCatalog sorcererSpells","Incantesimo aggiuntivo di affinità e sostituzione con un incantesimo da Chierico.");
divine("prescelto-dagli-dei","sorcererOptions classFeatureRuntime","Recupero breve o lungo, 2d4 al tavolo dopo un mancato o TS fallito.");
divine("guarigione-potenziata","sorcererDivine","Spesa e limite per turno. Dadi al tavolo prima della cura.");
divine("ali-ultraterrene","classFeatureRuntime movementProfileItemCore","Azione bonus e velocità di volo.");
divine("recupero-ultraterreno","sorcererDivine classFeatureRuntime","Soglia di metà PF, recupero e azione bonus.");

const shadow=group("magia-delle-ombre");
shadow("occhi-dell-oscuro","tokenSensesCore sorcererShadow","Scurovisione e Oscurità con slot o punti.");
shadow("forza-della-tomba","sorcererOptions classFeatureRuntime","Sopravvivenza dopo il tiro salvezza, eccezioni e riposo.");
shadow("segugio-dei-presagi-nefasti","sorcererHound classFeatureRuntime pc-attack","Evocazione, preda, morso, tattiche e svantaggio ai tiri salvezza.");
shadow("camminare-nelle-ombre","classFeatureRuntime","Teletrasporto con azione bonus, illuminazione verificata dal tavolo.");
shadow("forma-d-ombra","classFeatureRuntime damageDefensesCore","Durata, azione bonus, costo e resistenze.");

const storm=group("stregoneria-della-tempesta");
storm("portavoce-del-vento","sorcererOptions","Primordiale e dialetti sulla scheda personale.","Ausilio");
storm("magia-tempestosa","classFeatureRuntime monkTurn","Volo di 3 m con azione bonus in prossimità del lancio.");
storm("cuore-della-tempesta","classFeatureRuntime damageDefensesCore","Resistenze e danni di fulmine o tuono entro 3 m.");
storm("guida-della-tempesta","sorcererOptions","Pioggia e direzione del vento gestite al tavolo.","Ausilio");
storm("furia-della-tempesta","classFeatureRuntime reactionTriggerCatalog","Reazione a un colpo in mischia, danno e spinta su TS fallito.");
storm("anima-del-vento","classFeatureRuntime movementProfileItemCore damageDefensesCore","Immunità e volo anche per i compagni selezionati.");

const mind=group("mente-aberrante");
mind("incantesimi-psionici","subclassSpellsCatalog sorcererSpells","Concessioni e sostituzioni di pari livello secondo lista e scuola.");
mind("conversazione-telepatica","classFeatureRuntime monkTurn","Azione bonus, interlocutore e durata del legame.");
mind("difese-psichiche","damageDefensesCore sorcererOptions","Resistenza psichica e vantaggio contro fascino e paura.");
mind("stregoneria-psionica","sorcererPsionic","Punti in alternativa allo slot e componenti consumati.");
mind("rivelazione-della-carne","sorcererOptions classFeatureCore movementProfileItemCore","Benefici cumulabili, costo effettivo, movimento e durata.");
mind("implosione-distorcente","sorcererImplosion classFeatureRuntime","Teletrasporto, TS, danni e attrazione alla partenza.");

const clock=group("anima-meccanica");
clock("magia-meccanica","subclassSpellsCatalog sorcererSpells","Concessioni e sostituzioni per livello, lista e scuola.");
clock("ripristino-dell-equilibrio","classFeatureRuntime","Reazione prima del tiro e usi per riposo lungo.");
clock("bastione-della-legge","bastionDamage bastionInputs classFeatureRuntime","Protezione e d8 assorbiti in fase di danno.");
clock("trance-dell-ordine","attackAdvantageBlock classFeatureRuntime barbarianCore","Azione bonus, vantaggio impedito, d20 al tavolo e costo dopo il primo uso.");
clock("cavalleria-meccanica","clockworkCavalcade classFeatureRuntime","Cubo, distribuzione di 100 PF e termine degli incantesimi scelti per creatura. Oggetti al tavolo.");

export function sorcererCoverage(feature) {
  return entries.get(feature?.id) || null;
}
