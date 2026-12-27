// Evidence used by the two audits only. Descriptive features remain at the table.
const entries=new Map();
function check(id,files,notes,kind="Meccanica") {
  entries.set("druido-"+id,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}
function circle(name) {
  return (id,...detail)=>check("circolo-"+name+"-"+id,...detail);
}

check("druidico","classFeatureCatalog","Lingua e messaggi segreti rimangono sulla scheda e al tavolo.","Ausilio");
check("incantesimi","druidSpells spellSlotCore","Lista del Druido, preparazione, rituali, trucchetti e slot multiclasse.");
check("circolo-druidico","classFeatureCatalog","Il profilo apre il circolo dal secondo livello.","Scelta");
check("forma-selvatica","transformationFormsCore classFeatureRuntime transformationHpCore","Forme, movimento, durata, usi, PF della forma e ritorno.");
check("aumento-dei-punteggi-di-caratteristica","classProgression","Soglie e modificatori del profilo. La scelta avviene sulla scheda del giocatore.");
check("corpo-senza-tempo","classFeatureCatalog","L’invecchiamento rallentato resta al tavolo.","Ausilio");
check("incantesimi-bestiali","druidCasting","Dal 18° in forma ammette gli incantesimi da Druido senza materiali.");
check("arcidruido","classFeatureCore druidCasting","Forma illimitata e deroga alle componenti ammesse al 20°.");
check("compagno-selvatico","druidOptions classFeatureRuntime","Trova Famiglio con una carica di Forma Selvatica e durata legata al livello.");
check("incantesimi-aggiuntivi","druidOptions druidSpells","Sedici incantesimi di Tasha facoltativi per la preparazione.","Scelta");
check("versatilita-dei-trucchetti","druidOptions druidSpells","Sostituzione nel libro ai livelli di aumento.","Scelta");

const land=circle("della-terra");
land("trucchetto-bonus","druidSpells","Un trucchetto aggiuntivo dalla lista da Druido.");
land("recupero-naturale","druidRecovery group-rest","Scelta degli slot regolari spesi al riposo breve e utilizzo per riposo lungo.");
land("incantesimi-del-circolo","subclassSpellsCatalog","Scelta del terreno fra otto alternative.","Scelta");
for (const terrain of ["artico","costa","deserto","foresta","montagna","palude","prateria","underdark"])
  land("incantesimi-del-circolo-"+terrain,"subclassSpellsCatalog","Due incantesimi sempre preparati a ogni soglia del terreno "+terrain+".");
land("andatura-sul-territorio","spellUnifiedPanelSceneProvider speedCheck","Terreno difficile non magico e vantaggio contro le piante magiche riconosciute.");
land("interdizione-della-natura","druidOptions","Immunità e vincoli alla fonte per gli effetti di ammaliamento o paura.");
land("rifugio-della-natura","pcAttackCore bossActionExecutionCore","TS Saggezza per bestie e vegetali e immunità dopo il successo.");

const moon=circle("della-luna");
moon("forma-selvatica-da-combattimento","classFeatureRuntime monkTurn","Trasformazione bonus e cura della forma con uno slot.");
moon("forme-del-circolo","transformationFormsCore","Limiti del GS secondo il livello da Druido della Luna.");
moon("colpo-primordiale","spellGrantedActionsCore","Attacchi della forma magici dal 6°.");
moon("forma-selvatica-elementale","classFeatureRuntime transformationFormsCore","Una delle quattro forme elementali al costo di due usi.");
moon("mille-forme","druidOptions spell-unified-panel","Alterare Se Stesso a volontà con concentrazione.");

const dreams=circle("dei-sogni");
dreams("balsamo-della-corte-dell-estate","druidOptions pc-attack","Scelta dei dadi entro i limiti, cura e PF temporanei con azione bonus.");
dreams("focolare-della-luce-lunare-e-dellombra","classFeatureCatalog","Protezione e prove fisiche del gruppo al riposo si risolvono al tavolo.","Ausilio");
dreams("sentieri-nascosti","classFeatureRuntime","Teletrasporto del Druido o di una creatura consenziente, distanza e usi.");
dreams("viandante-dei-sogni","druidOptions classFeatureRuntime","Scrutare senza slot. Sogno e Cerchio consumano la stessa risorsa.");

const shepherd=circle("del-pastore");
shepherd("lingua-dei-boschi","classFeatureCatalog","Lingua e comunicazione con le bestie al tavolo.","Ausilio");
shepherd("totem-spirituale","druidTotem classFeatureRuntime","Aura mobile, durata e uso recuperabile al riposo.");
shepherd("totem-spirituale-spirito-falco","druidSpiritAura reactionCandidatesCore","Vantaggio con reazione per il tiro di attacco nell’aura.");
shepherd("totem-spirituale-spirito-orso","druidSpiritAura classFeatureRuntime","PF temporanei all’apparizione e indicazione sui TS Forza.");
shepherd("totem-spirituale-spirito-unicorno","druidUnicorn","Cura aggiuntiva degli alleati scelti nell’aura.");
shepherd("evocatore-possente","druidOptions classFeatureRuntime","PF per dado vita e armi naturali magiche per bestie e folletti.");
shepherd("spirito-guardiano","druidGuardian","Recupero dei PF delle evocazioni collegate a fine turno nell’aura.");
shepherd("evocazioni-fedeli","druidFaithful","Uso e durata fuori turno. Le quattro bestie vengono disposte dal GM.");

const spores=circle("delle-spore");
spores("alone-di-spore","druidHalo druidHaloRuntime","Ingresso o inizio turno, TS, reazione e danno necrotico.");
spores("entita-simbiotica","druidSporeAttack effectsMutationCore","Carica, PF temporanei, raddoppio dei dadi di Alone e danni in mischia.");
spores("infestazione-fungina","druidInfestation druidFortitude","Creatura idonea, reazione, zombi da un PF, turno e Tempra.");
spores("diffusione-di-spore","druidCube druidHaloRuntime","Cubo, azione bonus, durata e limite di un danno per turno e bersaglio.");
spores("corpo-fungino","druidFungalBody","Immunità alle condizioni previste e trattamento dei critici.");

const stars=circle("delle-stelle");
stars("carta-celeste","druidOptions subclassSpellsCatalog","Guida e Dardo Tracciante, inclusi i lanci gratuiti.");
stars("forma-siderale","classFeatureRuntime monkTurn","Scelta della costellazione, uso di Forma Selvatica e durata.");
stars("forma-siderale-arciere","druidStars","Attacco radioso all’attivazione e con azione bonus nei turni successivi.");
stars("forma-siderale-calice","druidUnicorn","Cura aggiuntiva quando si cura con uno slot.");
stars("forma-siderale-drago","concentrationSaveReminderCore speedCheck","Soglia del dado per la concentrazione e volo dal 10°.");
stars("profezia-cosmica","reactionTriggerCatalog classFeatureRuntime","Reazione e usi per i presagi, dadi fisici.");
stars("costellazioni-scintillanti","classFeatureRuntime druidStars","Cambio a inizio turno e potenziamento delle tre costellazioni.");
stars("manto-di-stelle","damageDefensesCore","Resistenze fisiche automatiche in Forma Siderale.");

const fire=circle("della-fiamma");
fire("evocare-spirito-della-fiamma","druidWildfire druidWildfireTravel","Evocazione, danno iniziale, ordine, Seme e Teletrasporto Infuocato.");
fire("legame-migliorato","druidOptions pcAttackCore spellUnifiedPanelSceneProvider aoeTargetTool","Dado aggiuntivo e origine alternativa con lo spirito attivo.");
fire("fiamme-cauterizzanti","druidFlames effectsMutations classFeatureRuntime","Morte, durata, reazione, cura o fuoco.");
fire("recupero-ardente","classFeatureRuntime druidOptions","Alla perdita di sensi a zero PF, sacrificio dello spirito e recupero di metà dei PF massimi.");

export function druidCoverage(feature) {
  return entries.get(feature?.id) || null;
}
