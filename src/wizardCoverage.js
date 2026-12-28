// The evidence belongs to the audits, never to the character sheet.
const entries=new Map();
function check(id,files,notes,kind="Meccanica") {
  const key="mago-"+id;
  if (entries.has(key)) throw Error("Doppia valutazione "+key);
  entries.set(key,{kind,notes,files:files.split(" ").map(file=>file+".js")});
}
function school(name,savant) {
  const prefix="scuola-di-"+name+"-";
  check(prefix+savant+"-sapiente","classFeatureCatalog","Tempo e costo delle trascrizioni sono gestiti al tavolo.","Ausilio");
  return (key,...args)=>check(prefix+key,...args);
}

check("incantesimi","wizardSpells wizardSpellList spellSlotCore","Libro, preparazione, rituali, origine e slot da incantatore pieno.");
check("recupero-arcano","classFeatureRuntime druidRecovery spellSlotCore","Al riposo breve propone solo combinazioni valide di slot spesi.");
check("tradizione-arcana","classFeatureCatalog","Sottoclasse nel profilo dal secondo livello.","Scelta");
check("aumento-dei-punteggi-di-caratteristica","classProgression","Soglie del Mago. Il giocatore aggiorna i punteggi.");
check("maestria-negli-incantesimi","wizardSpellUse wizardSpells","Due formule del libro ai livelli base se preparate, altrimenti valgono i vincoli ordinari.");
check("incantesimi-personali","wizardSpellUse wizardSpells","Due formule di terzo sempre preparate, usi separati e ripristino.");
check("formule-per-trucchetti","wizardSpells classFeatureRuntime","Opzione al riposo lungo e sostituzione del trucchetto da Mago.","Scelta");
check("incantesimi-aggiuntivi","wizardSpells wizardSpellList","Lista estesa di Tasha su scelta del tavolo.");

const div=school("divinazione","divinatore");
div("portento","classFeatureRuntime wizardOptions","Registrazione prima del tiro e limite per turno. Valori fisici al tavolo.");
div("divinazione-esperta","wizardDivination","Recupera uno slot inferiore con un lancio idoneo, anche da Patto.");
div("terzo-occhio","classFeatureRuntime effectsMutationCore","Stato e termine al riposo o per incapacitazione.");
div("portento-superiore","classFeatureCore","La riserva sale a tre dadi al quattordicesimo livello.");

const abj=school("abiurazione","abiuratore");
abj("interdizione-arcana","wizardWard wizardWardDamage","Creazione, ricarica e assorbimento prima dei danni alla creatura.");
abj("interdizione-proiettata","projectedWard reactionFeatureRuntime","Reazione e spesa della riserva sui danni con avviso di reazione.");
abj("abiurazione-migliorata","wizardOptions counterspellRuntime","Competenza nelle prove per interrompere o dissolvere magie.");
abj("resistenza-agli-incantesimi","wizardOptions spellUnifiedPanelViewCore","Indicazioni sui tiri salvezza e resistenza ai danni da incantesimi.");

const evo=school("invocazione","invocatore");
evo("plasmare-incantesimi","wizardSculpt pcAttackCore","Protezione di un numero limitato di bersagli nelle aree compatibili.");
evo("trucchetto-potente","pcAttackCore spellUnifiedPanelViewCore","Danni dimezzati sul tiro salvezza riuscito, senza effetti accessori.");
evo("invocazione-potente","wizardSpells pcAttackCore","Bonus su un tiro di danno da Invocazione del Mago. Totale fisico per le risoluzioni manuali.");
evo("saturazione-magica","wizardOverchannel wizardActiveDamage","Massimizzazione, conteggio dei lanci e contraccolpo anche per magie preparate.");

const conj=school("evocazione","evocatore");
conj("evocazione-minore","classFeatureCatalog","Oggetti, forma e fragilità risolti al tavolo.","Ausilio");
conj("trasposizione-benevola","wizardConjuration wizardTranspositionTravel","Spostamento o scambio sulla mappa e recupero al lancio.");
conj("evocazione-focalizzata","concentrationSaveReminderCore","Esclusione del tiro da danno se la scuola della magia mantenuta è nota e idonea.");
conj("evocazioni-perduranti","classFeatureRuntime","Il DM indica le creature appena evocate per attribuire i PF temporanei.");

const enchant=school("ammaliamento","ammaliatore");
enchant("sguardo-ipnotico","wizardGaze classFeatureRuntime","Incapacita, arresta il movimento e richiede di mantenere lo sguardo.");
enchant("fascino-istintivo","wizardCharm reactionCandidatesCore","Proposta di reazione prima dell’esito e nuovo bersaglio dopo il tiro.");
enchant("ammaliamento-condiviso","wizardSplit","Un secondo bersaglio per le magie compatibili.");
enchant("alterare-ricordi","wizardOptions","Il DM risolve la memoria alterata e il tiro fisico.","Ausilio");

const illusion=school("illusione","illusionista");
illusion("illusione-minore-migliorata","wizardSpells","Trucchetto supplementare senza duplicazione. Effetti narrativi al tavolo.");
illusion("illusioni-duttili","wizardOptions","Il tavolo cambia la natura dell’illusione.","Ausilio");
illusion("sosia-illusorio","reactionTriggerCatalog reactionFeatureRuntime","Reazione difensiva, risorsa e ripristino.");
illusion("realta-illusoria","wizardOptions","Oggetto reso reale temporaneamente e conseguenze gestite dal tavolo.","Ausilio");

const necro=school("negromanzia","negromante");
necro("raccolto-macabro","classFeatureRuntime wizardOptions","Recupero di PF dopo un’uccisione idonea e limite per turno.");
necro("servitori-non-morti","wizardThralls wizardSpells","Animare Morti nel libro, bersaglio aggiuntivo e benefici dei servitori indicati.");
necro("impervio-alla-non-morte","wizardOptions damageDefensesCore","Resistenza necrotica e protezione dalla riduzione dei PF massimi.");
necro("comandare-non-morti","classFeatureRuntime wizardOptions","Selezione, CD, controllo, condizioni di fine e tiro al tavolo.");

const trans=school("trasmutazione","trasmutatore");
trans("alchimia-minore","classFeatureCatalog","Materiali, lavorazione e impiego dell’oggetto al tavolo.","Ausilio");
trans("pietra-del-trasmutatore","wizardStoneSave classFeatureRuntime","Benefici e destinatario della pietra, inclusa la competenza nei TS.","Scelta");
trans("mutaforma","wizardSpells classFeatureRuntime","Metamorfosi nel libro e uso speciale personale.");
trans("maestro-trasmutatore","wizardMaster classFeatureRuntime","Quattro impieghi, consumo e vincolo di ricreazione della pietra.");

const war=(key,...args)=>check("magia-della-guerra-"+key,...args);
war("ingegno-tattico","classInitiative","Intelligenza all’iniziativa.");
war("deviazione-arcana","classFeatureRuntime reactionFeatureRuntime","Reazione sul colpo o sul tiro salvezza e vincolo sui lanci successivi.");
war("impulso-di-potere","wizardWarMagic pcAttackCore","Riserva, guadagno, riposi e unica spesa condivisa nel turno.");
war("magia-durevole","wizardWarMagic","CA e tiri salvezza durante la concentrazione.");
war("sudario-di-deviazione","wizardOptions classFeatureRuntime","Danni su bersagli scelti dopo Deviazione Arcana.");

const blade=(key,...args)=>check("canto-della-lama-"+key,...args);
blade("arte-della-guerra-e-del-canto","classFeatureCatalog","Competenze gestite sulla scheda personale.","Ausilio");
blade("melodia-della-lama","wizardOptions classFeatureRuntime","Attivazione, durata, usi, movimento, CA e concentrazione.");
blade("attacco-extra","monkTurn pcAttackCore","Sostituzione di un attacco con un trucchetto per azione Attacco.");
blade("canzone-di-difesa","wizardSongDefense reactionFeatureRuntime","Reazione e scelta di uno slot disponibile con Melodia attiva.");
blade("canzone-di-vittoria","wizardOptions pcAttackCore","Danno fisso facoltativo sul colpo in mischia con arma.");

const scribe=(key,...args)=>check("ordine-degli-scribi-"+key,...args);
scribe("calamo-incantato","wizardScribe","Scrittura e trascrizione fisica al tavolo.","Ausilio");
scribe("libro-degli-incantesimi-risvegliato","wizardScribe wizardBookDamage","Rituale rapido e tipo del danno per le formule immediate supportate.");
scribe("mente-manifesta","wizardScribe classFeatureRuntime","Manifestazione e lanci conteggiati separatamente. Posizione al tavolo.");
scribe("scrivano-arcano","wizardScribe","Uso della pergamena. Il tavolo verifica la formula e i materiali.");
scribe("comunione-con-il-testo","wizardScribe classFeatureRuntime","Reazione e congedo della Mente. Danno evitato e formule sospese al tavolo.");

export function wizardCoverage(feature) {
  return entries.get(feature?.id) || null;
}
