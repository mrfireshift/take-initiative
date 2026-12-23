# Console Attacchi · Piano di implementazione delle capacità PG

> **Per chi esegue il piano** — Usare `superpowers:executing-plans` per procedere un lotto alla volta. Se è stato scelto il lavoro con agenti separati, usare `superpowers:subagent-driven-development`. Le caselle documentano l’avanzamento.

**Obiettivo** — Il GM deve poter usare le capacità di combattimento da Attacchi, aprire Incantesimi con la fonte corretta e trovare in scheda soltanto le scelte che richiedono davvero la configurazione del PG.

**Architettura** — Il codice condiviso di Take Initiative gestisce i due host. La console raccoglie i dati e richiama i comandi già usati dalla scheda. Il pannello Incantesimi conserva il controllo del lancio, del costo e dell’annullamento.

**Tecnologie** — Moduli ES e DOM delle pagine esistenti, Node con `node:test`, Vite, SDK Owlbear e facciata VTT già presenti. Nessuna dipendenza aggiuntiva.

**Specifica e tracciabilità** — [Registro delle 233 capacità con lotto, ID, comportamento attuale e risultato richiesto](./2026-12-22-console-attacchi-capacita.csv). La colonna «Vincoli» integra le prove del lotto. Vedere anche [regole del plugin](../../../AGENTS.md) e [prove in stanza](../../PROVE_IN_STANZA.md).

## Ordine di consegna

**Partire da A1.** Con un Tiefling base di 5° livello, scegliere **Capacità → Eredità infernale – Oscurità → Lancia**. Si apre direttamente Incantesimi con Oscurità già selezionata, Carisma e uso razziale. Finché si sta scegliendo il bersaglio, l’uso è intatto. Intimorire infernale prova anche la reazione e il livello imposto. Questo percorso completo è la prima consegna, senza una fase preliminare di rifacimento della console.

| Fase | Cosa cambia per chi gioca | Rinvii | Altri casi | Totale |
|---|---|---:|---:|---:|
| [A · A1–A8](#fase-a) | Lancia direttamente, con eventuale scelta della magia | 144 | 4 | 148 |
| [B · B1–B9](#fase-b) | Sceglie arma, esito, bersaglio e costo in Capacità | 4 | 24 | 28 |
| [C · C1–C6](#fase-c) | Gestisce mutazioni, cure, danni e caduta a 0 PF | 17 | 2 | 19 |
| [D · D1–D6](#fase-d) | Sceglie sulla mappa e risponde all’evento pertinente | 0 | 20 | 20 |
| [E · E1–E4](#fase-e) | Rinnova, termina o completa un effetto già attivo | 0 | 10 | 10 |
| [F · F1–F2](#fase-f) | Apre la voce esatta della scheda e impartisce ordini al compagno | 0 | 8 | 8 |
| **35 lotti del registro** | **Un lotto principale per ID** | **165** | **68** | **233** |

Seguono [T1–T2](#fase-t) per le **208 opzioni di talento** citate a margine e [il collaudo conclusivo](#chiusura). Lavorare nell’ordine indicato. A1 introduce il percorso riutilizzato fino ad A8 e in T1. B1 introduce il collegamento puntuale completato in F1. C2 serve a T2, D1 a D2, B8 a E4 e F1 a F2. Ogni lotto deve lasciare utilizzabili le voci ancora da migrare.

### Base di partenza e confini

- Audit del 22 dicembre 2026, repository `obr-initiative`. Con `ti.lock` a `933fec1da41c6c59b2dabbc2b1d4be645e5255c8` ci sono 163 rinvii. Nel codice locale di sviluppo ce ne sono 165, inclusi Scacciare gli Infedeli e Abiurare Creature Extraplanari. Il CSV distingue le due aggiunte. I 68 casi ulteriori sono osservazioni sullo sviluppo, incluse due indicazioni testuali e quattro capacità con magia alternativa.
- Verificare all’avvio di ciascun lotto se la regola di classe è nel commit corrente o ancora in modifiche di altri lavori. Se una parte è già risolta, provarla e registrarne la copertura. Tenere separati i cambiamenti altrui. Non introdurre nel lotto una seconda implementazione di una regola ancora in sviluppo.
- Contare per ID di capacità. Le 144 voci di lancio corrispondono a 86 incantesimi distinti. Il CSV conserva l’ID della magia quando è fisso. Il catalogo è la fonte delle regole. Il CSV è un riferimento per prove e copertura e non va caricato nell’app.
- Restano sui percorsi attuali i 42 attacchi con `breath`, le armi naturali già configurate, Scarica di adrenalina, Sentinella Imperitura, Parata Agile e il popup dell’Impulso di Magia Selvaggia. Occhi della Notte è di consultazione nel catalogo analizzato. Taumaturgia è testo del tratto del Tiefling, senza un’azione autonoma da migrare.

## Vincoli comuni

- Lavorare in `E:\Progetti\obr-initiative`. Nessuna pagina duplicata nel VTT, nessuna modifica al contratto con l’host o a `ti.lock` per sviluppare. Se occorre un servizio di piattaforma, rispettare la regola dello specchio. Mantenere i permessi esistenti.
- Prima della patch individuare funzioni e file e spiegare l’intervento. Per i lotti che potrebbero toccare sincronizzazione PF, barre, turno attivo, ordine o cicli di metadata, fermarsi prima della modifica e spiegare il rischio concreto come richiede AGENTS.md. Riusare i comandi esistenti. PF e massimi rimangono in `meta.hp` e `meta.hpMax`. Conservare memoria PG, precondizioni, gestione delle revisioni e Cronologia.
- Nessuna spesa per apertura, consultazione, selezione o annullamento della bozza. Confermare l’azione nell’interfaccia che ne è responsabile. Se un evento è già stato registrato, chiudere una scelta successiva non annulla quell’evento. I comandi manuali e le proposte automatiche condividono controlli e identità dell’operazione.
- A ogni conferma rileggere scena, PG, capacità abilitata, bersagli, stato di turno, riserve e istanza pertinente. Scartare risposte obsolete. Un rifiuto lascia intatta la bozza valida e spiega il motivo. Non perdere attacco, scheda della console, filtri e selezione al ritorno da un pannello.
- In console mostrare azione, fonte, costo, residuo e condizione che impedisce l’uso. «Spendi» è riservato ai casi davvero manuali. «Usa reazione» da solo non sostituisce un effetto eseguibile. Nessun comando «Usa» implicito per un modulo di consultazione.
- Usare un server di prova e profili Chrome headless isolati. Per le build e i materiali voluminosi usare una cartella univoca in `E:\Progetti\_CodexWork` oppure una directory ignorata su E: se la prima non è scrivibile. Impostare TEMP e TMP solo nel processo di lavoro. Tenere separati gli output delle build dalle modifiche locali.

## Cinque rischi da verificare

| Rischio | Prova che deve passare |
|---|---|
| Stessa magia da fonti diverse | A1, A4 e T1. L’origine scelta determina costo e CD anche se il titolo coincide. |
| Richiesta ripetuta o scena cambiata | A1 e D1. Una sola apertura per richiesta, nessuna scrittura sul nuovo attore. |
| Spesa composta interrotta | A6 e A8. Se uno dei costi manca non si addebita nulla. Un solo Annulla ripristina tutto. |
| Assenza di scelta interpretata come esito | B2 e B3. Selezione vuota, fallimento e successo sono tre stati distinti. |
| Evento già trattato da un altro flusso | C3–C6 e D2. Un solo addebito e una sola variazione dei PF, anche dopo riapertura. |

## File e interfacce da usare

I riferimenti ai file dei lotti sono relativi a `src/`. Le prove sono in `test/`. I moduli di regole elencati vanno consultati e riutilizzati. Modificarli solo se un test dimostra che manca un dato necessario.

| Componente | Responsabilità |
|---|---|
| `pcAttackPickerCore.js` · `pcAttackFeatureEntries(profile)` | Ordine e visibilità. Considerare utilizzabili anche i nuovi comandi specifici su voci oggi di consultazione. Non mostrare passivi come azioni autonome. |
| `pcAttackFeatureFormCore.js` · `pcAttackFeatureForm(feature, state, options)` e `pcAttackFeatureRequest(feature, form, values, context)` | Descrivere i campi e validare la richiesta. Estendere le opzioni con profilo e risorse correnti quando servono. Mantenere le richieste esistenti con fn e params oppure args. |
| `pc-attack.js` · `featureForm`, `featureCard`, `featureFields`, `renderLaunch`, `runFeature` | Mostrare i dati, raccogliere input, proteggere da doppio clic e aggiornare lo stato. Per sottocomandi sullo stesso ID conservare la modalità scelta nella bozza del singolo PG. |
| `initiative-card-modal.js` · `renderClassFeatures`, `openSpeciesSpell`, `buildSpeciesHpTraitControls` | Riferimento per la parità. Estrarre solo calcoli puri condivisibili. Non caricare la pagina della scheda per eseguire un comando in console. |
| `classFeatureRuntime.js` e moduli di classe | Risolvere regole, controllare stato e scrivere con i comandi canonici. La vista non modifica direttamente metadata o PF. |
| `pc-attack.js` · `openCharacterSheet(featureId)` | Da B1 conservare source, aggiungere feature codificato quando noto. Rispettare la gestione di requestedFeature in scheda e mantenere l’apertura generica senza selezione. |

### Contratto del primo lotto

1. Creare `src/pcAttackFeatureSpellCore.js` con `pcAttackFeatureSpellRequest({sourceId, featureId, spellId, card, resources})` che restituisce `{request, cast}` oppure `{error}`. Accettare solo fonti migrate e disponibili. Usare `speciesSpellCast` per ricostruire la combinazione valida e `speciesSpellOpenRequest(cast.feature, sourceId, card)` per aprirla. Non replicare calcolo di CD o costi. Per un’opzione multipla il chiamante deve passare lo spellId selezionato.
2. In `pcAttackFeatureForm` introdurre `kind: "feature-spell"` con etichetta «Lancia». In `pcAttackFeatureRequest` produrre `{featureSpell: {featureId, spellId}}`. In `runFeature` trattare questo ramo prima dell’invocazione generica. Il bersaglio personale deriva dalla magia concessa. Non dedurlo dal targetMode della capacità.
3. Estendere `askTrackerToLaunch` e `launchThroughTracker` sul canale locale già esistente `PC_ATTACK_SPELL_LAUNCH_CHANNEL`. Il messaggio dedicato è `{type:"launch", requestId, sourceId, featureSpell:{featureId, spellId}}`. Non accettare insieme actionId e featureSpell. Per i tentativi della stessa apertura riutilizzare requestId e scartare duplicati anche durante l’attesa. Conservare il percorso del grimorio e delle ricariche dei mostri.
4. In `initiativeList.js` limitare la modifica a `mountPcAttackSpellLaunchListener` e agli import necessari. Dopo i controlli GM, lettura dell’attore e verifica della scena, ricostruire la richiesta dai dati canonici del token. Se la proiezione del tracker è incompleta, leggere la scheda completa e classFeatureState dal token. Richiamare `openCardSpellsPopup` con quickActionId e routeRequest come in `__activateClassFeatureFromContext`. Conservare `launch-accepted` e `launch-result` con `mode: "review"` all’apertura. Tenere il rifiuto di un featureId generico, già coperto in `pcAttackSpellLaunchListener.test.js`.
5. In `spell-unified-panel.js` verificare l’origine identificata da `species-spell:<featureId>` anche alla conferma. Se il tratto è sparito o la scelta non è più valida, arrestare il lancio. La spesa rimane nel flusso di conferma esistente con `planSpeciesSpellCost`. Preservare preparazione, concentrazione, reazioni e ripristino. Una risposta di apertura non equivale a un lancio avvenuto.

### Ciclo obbligatorio per ciascun lotto

Le tre caselle di ogni lotto descrivono il test iniziale, la modifica e la verifica. La terza comprende la chiusura indicata qui.

1. Aggiungere il caso in `test/pcAttackFeatureForm.test.js` o in un test mirato elencato nel lotto. In A1 creare anche `test/pcAttackFeatureSpell.test.js` e `test/pcAttackFeatureCoverage.test.js`. Nel secondo usare profili compatibili e un elenco atteso indipendente dal codice di instradamento. Estenderlo nei lotti successivi con gli ID del registro. Un test per ogni ID deve identificare azione attesa, eventuale stato attivo e dati obbligatori, anche quando il destinatario finale resta la scheda.
2. Prima della modifica eseguire il test mirato e verificare che fallisca per la causa prevista. Se il caso è già risolto, conservare la prova come regressione. Dopo la modifica ripetere su entrambe le configurazioni. Esempio per A1, dalla radice di Take Initiative.

```powershell
$prove = @('test/pcAttackFeatureSpell.test.js', 'test/pcAttackFeatureCoverage.test.js',
  'test/pcAttackFeatureForm.test.js', 'test/pcAttackSpellLaunchListener.test.js',
  'test/speciesInnateSpells.test.js', 'test/spellUnifiedPanelController.test.js')
node --experimental-test-module-mocks --test $prove
node --conditions=vtt --experimental-test-module-mocks --test $prove
```

3. Eseguire la prova funzionale descritta nel lotto, automatizzando le interazioni su server di prova. In A1 predisporre un percorso ripetibile con PG fittizio, console a 380 × 560 e pannello Incantesimi. Estenderlo alle nuove famiglie. Verificare uso da tastiera, testi lunghi, ridimensionamento e annullamento. Conservare prima e dopo di risorse, bersagli, istanze e Cronologia.
4. Prima di chiudere il lotto, eseguire nell’ordine `npm.cmd test`, `npm.cmd run test:vtt`, `npm.cmd run build` e `npm.cmd run build:vtt`. Eseguire le build in una copia isolata su E: se gli output locali sono occupati. Controllare il diff e registrare esito e prove nel piano. Fare un commit circoscritto al lotto con la sigla nel messaggio. Nessun push senza richiesta.
5. Le prove nel VTT precedono ogni eventuale avanzamento di `ti.lock`. Le prove in stanza Owlbear precedono la pubblicazione Owlbear. Non vincolano il rilascio VTT.

<a id="fase-a"></a>
## A · Incantesimi direttamente da Capacità

### A1 · Tiefling del Manuale del Giocatore · 2 voci

**File** `pcAttackFeatureSpellCore.js` (nuovo), `pcAttackFeatureFormCore.js`, `pcAttackPickerCore.js`, `pc-attack.js`, `initiativeList.js`, `speciesInnateSpellCore.js`, `spell-unified-panel.js`.

**Prove** `pcAttackSpellLaunchListener.test.js`, `speciesInnateSpells.test.js`, `spellUnifiedPanelController.test.js`.

- [x] **Prima della modifica** — Su un Tiefling senza grimorio, controllare 0, 1, 2 lanci razziali ai livelli 1, 3, 5. Al 3° la reazione apre Intimorire infernale di 2° con Carisma. Al 5° Oscurità ha un uso distinto. Nessuna apertura della scheda e nessuna spesa all’apertura.
- [x] **Intervento** — Collegare la richiesta descritta nel [contratto del primo lotto](#contratto-del-primo-lotto) ai due ID del Tiefling base, con una sola funzione di ammissibilità condivisa tra modulo e tracker. Esercitare anche il caso in cui lo stesso PG abbia Oscurità nel libro. Mostrare origine, costo e motivo di indisponibilità.
- [x] **Verifica e commit A1** — Nel VTT scegliere Oscurità dal tratto, annullare, riaprire, confermare e annullare in Cronologia. Osservare 1 → 1 → 0 → 1 usi e slot invariati. Ripetere dal libro, verificando il costo del libro. Provare tracker chiuso, doppio clic, richiesta ripetuta e cambio scena.

**Esito** — Suite complete e build Owlbear e VTT riuscite. In Chrome sul VTT, `node scripts/probe-pc-attack-spells.mjs` controlla chiusura, conferma e Annulla sullo stesso PG. Uso 1 → 1 → 0 → 1, slot 3 → 2 → 3 dal libro. Test di scena e richieste duplicate superati. Su Windows le suite usano la suddivisione in gruppi di test-local-store.mjs già presente nello sviluppo locale.

### A2 · Altri incantesimi di specie · 97 voci

**File** `pcAttackFeatureSpellCore.js`, `speciesTraitCore.js`, `speciesInnateSpellCore.js`.

**Prove** `speciesInnateSpells.test.js`, `speciesTraits.test.js`.

- [x] **Prima della modifica** — Per tutti i 99 ID di specie verificare equivalenza tra console e richiesta della scheda. Usare variante corretta, livello minimo, livello sotto soglia e scelta di caratteristica quando prevista.
- [x] **Intervento** — Estendere il criterio a tutti i tratti di specie con innateSpell abilitati. Togliere il limite del caso pilota. Utilizzare speciesSpellCast per CD, livello, sé, risorsa e caratteristica. Informare delle reazioni senza spenderle due volte.
- [x] **Verifica e commit A2** — Provare le 26 voci Tiefling incluse le prime due, Scudo githzerai, una variante con caratteristica scelta e un bersaglio esterno. Verificare anche la perdita del tratto dopo apertura. Nessun lancio libero di ripiego.

**Esito** — 99 tratti controllati sul registro, con soglia di livello, caratteristica, bersaglio e perdita del tratto. 132 test mirati e build riusciti in ciascuna versione.

### A3 · Guerriero psionico e Ranger · 8 voci

**File** `pcAttackFeatureSpellCore.js`, `psiWarrior.js`, `rangerOptions.js`, `rangerFeyMagic.js`, `speciesInnateSpellCore.js`.

**Prove** `psiWarrior.test.js`, `rangerPrimalAwareness.test.js`, `rangerFey.test.js`.

- [x] **Prima della modifica** — Esaurire l’uso gratuito di Telecinesi con e senza dado psionico disponibile. Verificare i cinque incantesimi di Consapevolezza Primordiale opzionale e i due del Viandante Fatato con riserve separate.
- [x] **Intervento** — Abilitare Maestro della Telecinesi e le sette concessioni del Ranger. Leggere il costo effettivo dal profilo corrente. Per il Ranger esaurito indicare l’eventuale lancio dal libro come scelta separata.
- [x] **Verifica e commit A3** — Confermare che il secondo uso di Telecinesi consuma un solo dado, la rinuncia non lo tocca e il Ranger non spende slot implicitamente. Verificare la scelta del passeggero per Passo velato.

**Esito** — 255 test mirati e build riusciti in entrambe le versioni. Verificati il passaggio da uso gratuito a dado, la rinuncia senza addebito, le sette riserve del Ranger e il rifiuto a risorsa esaurita.

### A4 · Discipline elementali e Anima Solare · 13 voci

**File** `pcAttackFeatureSpellCore.js`, `monkOptions.js`, `speciesInnateSpellCore.js`, `spell-unified-panel.js`.

**Prove** `monkElementSpells.test.js`, `monkElements.test.js`, `monkSun.test.js`.

- [x] **Prima della modifica** — Provare le 12 discipline e Colpo dell’Onda Incandescente al costo base, sotto costo e al massimo potenziamento lecito. Separare livello dell’incantesimo e ki.
- [x] **Intervento** — Usare monkSpellFeature e i livelli restituiti al pannello. Verificare la spesa sulla riserva effettiva del Monaco, rispettare la limitazione personale di Volare e l’innesco dopo Attacco dell’Anima Solare.
- [x] **Verifica e commit A4** — Provare Mani brucianti dalle due origini e dal libro. Rifiutare un livello oltre limite e il cambio di riserva mentre il pannello è aperto. Annulla ripristina i ki.

**Esito** — 134 test mirati e build riusciti per ambiente. Verificati costo base, massimo e rifiuto oltre limite, riserva insufficiente, Volare personale e vincolo di Attacco per Anima Solare.

### A5 · Suppliche senza slot del Patto · 17 voci

**File** `pcAttackFeatureSpellCore.js`, `warlockOptions.js`, `warlockLinks.js`, `spell-unified-panel.js`.

**Prove** `warlockInvocations.test.js`, `warlockLinks.test.js`, `warlockSpells.test.js`.

- [x] **Prima della modifica** — Separare 14 voci senza addebito di riserva e 3 con uso dedicato. Per Catene di Carceri e Scrittura Lontana coprire i vincoli speciali anche senza addebito.
- [x] **Intervento** — Abilitare le suppliche senza pact. Lasciare nel pannello la verifica del bersaglio, della firma e della ripetibilità. Per le voci a uso limitato mostrare il residuo.
- [x] **Verifica e commit A5** — Lanciare due volte una supplica a volontà. Esaurire Dono delle Profondità. Verificare il rifiuto del bersaglio non idoneo e l’assenza di addebiti agli slot.

**Esito** — 153 test mirati e build riusciti nelle due versioni. Coperte 14 suppliche senza addebito e 3 con uso proprio. Le verifiche su firma e bersaglio restano nel pannello.

### A6 · Suppliche con doppio costo · 7 voci

**File** `pcAttackFeatureSpellCore.js`, `speciesInnateSpellCore.js`, `spellSlotSpendCore.js`, `spell-unified-panel.js`.

**Prove** `warlockSpells.test.js`, `warlockInvocations.test.js`, `classFeatureUndoIntegration.test.js`.

- [x] **Prima della modifica** — Per ciascuna delle sette suppliche combinare uso e slot disponibili o esauriti, inclusa perdita dell’ultimo slot prima della conferma.
- [x] **Intervento** — Abilitare pact e mantenere operation e slotOperation nello stesso comando. Usare il livello corrente del Patto anche su multiclasse. Eliminare i filtri provvisori per famiglia dove ormai basta la fonte abilitata.
- [x] **Verifica e commit A6** — Dopo conferma entrambi i contatori scendono di uno. Un solo Annulla li restituisce. Il riposo breve ripristina solo ciò che è previsto. Misurare 144 lanci diretti e 21 rinvii residui sui 165 ID iniziali.

**Esito** — 173 test mirati e build riusciti nelle due versioni. Le 7 coppie uso + Patto vengono rifiutate per intero se si esaurisce uno dei contatori. Su 165 rinvii del registro ci sono 144 lanci e 21 voci fuori fase. Al commit base 933fec1d solo 19 di queste rinviano ancora alla scheda. Abiurare Creature Extraplanari e Scacciare gli Infedeli sono già attivabili.

### A7 · Magie alternative di Barbaro e Monaco · 3 voci

**File** `pcAttackFeatureSpellCore.js`, `pcAttackFeatureFormCore.js`, `ancestralGuardian.js`, `monkOptions.js`.

**Prove** `barbarianFeatureRuntime.test.js`, `monkShadow.test.js`, `monkHighLevels.test.js`.

- [x] **Prima della modifica** — Consultare gli Spiriti deve offrire due magie al posto del solo Spendi, Arti dell’Ombra cinque e Corpo Vuoto una via alternativa all’effetto personale.
- [x] **Intervento** — Creare le opzioni da spiritSpells e shadowSpells tramite consultation e monkSpellFeature. Presentare Proiezione astrale personale per 8 ki separata dall’attivazione ordinaria di Corpo Vuoto. Verificare l’opzione ricevuta sul tracker.
- [x] **Verifica e commit A7** — Provare Presagio e Chiaroveggenza, Illusione minore a costo zero, le altre quattro a 2 ki e Corpo Vuoto in entrambe le modalità. La sola scelta non scala risorse.

**Esito** — 358 test mirati e build riusciti nelle due versioni. Il selettore conserva la modalità per PG, permette Illusione minore a zero ki e mantiene Attiva e Termina per Corpo Vuoto.

### A8 · Arcanum Mistico · 1 voce

**File** `pcAttackFeatureSpellCore.js`, `warlockOptions.js`, `initiative-card-modal.js`, `spell-unified-panel.js`.

**Prove** `warlockArcana.test.js`, `warlockChoices.test.js`.

- [x] **Prima della modifica** — Costruire un Warlock con Arcani appresi e un altro incantesimo dello stesso livello in libro. Verificare che compaia solo la scelta valida per ogni livello accessibile.
- [x] **Intervento** — Riusare chosenArcanum e arcanumSpellFeature con il profilo completo. Mostrare uso per livello e totale. Se manca la scelta offrire la configurazione in scheda, senza inventare un Arcano.
- [x] **Verifica e commit A8** — Provare livelli 6–9, esaurimento del totale e del singolo livello separatamente. La conferma aggiorna entrambi, Annulla li restituisce, il Patto resta invariato.

**Esito** — 8.372 test rilevati per ambiente, nessun errore. Entrambe le build superate. Verificati Arcani 6°–9°, scelte ambigue, riserva totale e individuale. Prova Chrome VTT superata per A1–A8, incluso lancio da tastiera dopo ridimensionamento. Il comando usa VTT_DIR se il VTT non è nella cartella accanto al plugin.

### Chiusura della fase A

I test collegano il registro a 144 lanci diretti e alle 4 capacità con scelta. Le 21 voci rimanenti del gruppo iniziale restano nei lotti successivi. La differenza fra inventario e versione di partenza del Paladino è annotata in A6.

La revisione ha aggiunto quattro controlli.

- La capacità resta legata alla scena, al PG e alla magia di origine. Se il PG sparisce, il lancio non si trasferisce a un altro incantatore.
- Il costo di una magia contrastata con successo usa la stessa risorsa della capacità. Il comando di Controincantesimo include l’eventuale secondo addebito e un unico Annulla.
- Il cambio di turno conserva la modalità scelta separatamente per ciascun PG. Il costo delle suppliche mostra anche gli slot del Patto rimasti.
- `node scripts/probe-pc-attack-spells.mjs` usa il client VTT compilato e `dist-vtt`, Chrome headless, una scena fittizia e un profilo temporaneo. La prova copre tutti i lotti, una selezione da tastiera dopo il ridimensionamento e il Controincantesimo su Dito della Morte. L’Arcano di 7° passa da 1 a 0 e il totale da 4 a 3, con il Patto invariato. In un worktree separato impostare `VTT_DIR` sulla radice di Take Initiative VTT. Per Chrome fuori dal percorso predefinito usare `CHROME_PATH`.

| Controllo finale | Superati | Saltati | Falliti |
|---|---:|---:|---:|
| `npm.cmd test` | 8.342 | 35 | 0 |
| `npm.cmd run test:vtt` | 8.350 | 27 | 0 |

Build Owlbear e VTT riuscite, con avvisi di Vite sugli import e sulle dimensioni dei pacchetti. Per i lotti intermedi sono state eseguite le prove mirate sui due ambienti e le due build. Le suite complete sono state eseguite per A1, A8 e dopo la revisione. Su Windows si è usata la modifica locale già presente in `scripts/test-local-store.mjs`, che divide l’elenco dei test in più comandi. Tale modifica è indipendente dai commit della fase A. Nessuna pubblicazione o modifica a `ti.lock`.

<a id="fase-b"></a>
## B · Scelte da completare in console

### B1 · Arma Consacrata e Affilare la Lama · 2 voci

**File** `pcAttackPickerCore.js`, `pcAttackFeatureFormCore.js`, `pc-attack.js`, `pcAttackFeatureWeaponCore.js`, `classFeatureRuntime.js`, `sacredWeapon.js`, `monkKensei.js`.

**Prove** `paladinWeapon.test.js`, `monkKensei.test.js`, `monkCompletion.test.js`, `pcAttackPicker.test.js`, `pcAttackFeatureCoverage.test.js`, `pcAttackPopover.test.js` e `node scripts/probe-pc-attack-spells.mjs --weapons`.

- [x] **Prima della modifica** — Una voce di consultazione non deve generare Usa per ripiego. Verificare zero armi, arma valida, arma già potenziata e arma rimossa dopo la scelta.
- [x] **Intervento** — Riutilizzare sacredWeaponOptions per choiceId e il filtro kenseiWeapon per weaponId e value da 1 a min(3, ki). Allineare classificazione, pulsante e richiesta. Per mancanza di armi usare il collegamento mirato descritto in F1.
- [x] **Verifica e commit B1** — Il bonus si applica alla sola arma scelta. Termina conserva l’istanza corretta. Parata Agile resta associata al colpo senz’armi e Arma Vincolata conserva Richiama.

**Esito** — Sei prove mirate superate su entrambi gli host, compresi cambio di arma, risorse, doppia conferma fuori iniziativa e rinvio alla capacità corretta. In Chrome sul VTT, la Spada di riserva riceve il bonus senza aprire la scheda. Incanalare Divinità passa da 1 a 0 e i ki da 11 a 8. Termina rimuove il bonus e lascia consumata l'azione bonus del Monaco. Build riuscite e suite complete senza errori su Owlbear (8.348 superate, 35 saltate) e VTT (8.356 superate, 27 saltate). Su Windows le suite hanno usato temporaneamente la suddivisione in gruppi di `scripts/test-local-store.mjs` presente nello sviluppo locale, esclusa dal commit.

### B2 · Tiri salvezza con più esiti · 4 voci

**Dipendenze del Paladino** — Le regole di Collera della Natura e Abiurare Nemico sono disponibili nella copia di sviluppo del plugin. Il collaudo descritto in fondo alla fase verifica la console con queste regole in una copia isolata.

**File** `pcAttackFeatureFormCore.js`, `classFeatureRuntime.js`, `runeKnight.js`, `paladinAncients.js`, `paladinVengeance.js`, `rangerHunterDefense.js`.

**Prove** `runeKnight.test.js`, `paladinAncients.test.js`, `paladinVengeance.test.js`, `rangerFey.test.js`.

- [x] **Prima della modifica** — Senza esito esplicito il comando deve restare inattivo. Runa della Pietra richiede runeSave, Collera della Natura vineSave, Scambio Seducente twistSave e il primo soggetto, Abiurare Nemico la verifica preventiva.
- [x] **Intervento** — Usare inspectAbjuration e choiceId per successo, fallimento o immunità. Mantenere bersaglio di turno della runa, distinzione tra i soggetti di Scambio e conferma del bersaglio dopo la verifica. Tradurre pulsante per pulsante gli esiti della scheda.
- [x] **Verifica e commit B2** — Provare fallimento, successo, immunità applicabile, reazione già usata e cambio selezione. Su successo spendere ciò che è previsto senza imporre l’effetto di un fallimento.

**Esito** — 305 prove mirate per host e prova del cambio di selezione nel pannello. Suite complete senza errori (8.351 superate su Owlbear, 8.359 su VTT) e build riuscite. In assenza dei comandi del Paladino la verifica di Abiurare e il successo di Collera si fermano prima di spendere. Le prove complete da B2 usano una copia isolata con il runner Windows a gruppi già presente nello sviluppo locale.

### B3 · Incanalare Divinità su più bersagli · 4 voci

**File** `pcAttackFeatureFormCore.js`, `pc-attack.js`, `paladinTurning.js`, `classFeatureRuntime.js`.

**Prove** `clericDomainsFeatureRuntime.test.js`, `paladinTurning.test.js`, `paladinChannel.test.js`.

- [x] **Prima della modifica** — Provare Scacciare Non Morti, Scacciare i Sacrileghi, Scacciare gli Infedeli e Abiurare Creature Extraplanari. Una selezione vuota senza conferma lascia l’uso intatto.
- [x] **Intervento** — Riprendere buildTurnCreaturesControls. Inviare mode failed-targets con gli ID scelti oppure no-targets solo per «Nessun fallimento». Ricordare di escludere i non morti già distrutti. Conservare limiti e validazioni per giuramento.
- [x] **Verifica e commit B3** — Con tre fallimenti e con nessuno verificare un solo consumo. Annulla ripristina uso e condizioni. In fase di gioco includere i due nuovi giuramenti solo dopo la disponibilità delle relative regole.

**Esito** — 175 prove mirate per host. Verificati tre fallimenti distinti, selezione vuota, conferma senza bersagli e risorsa esaurita per tutte e quattro le voci. I due giuramenti aggiunti nello sviluppo usano la modalità di gruppo solo con adapter turn-creatures. Suite complete senza errori (8.355 su Owlbear, 8.363 su VTT) e build riuscite.

### B4 · Taglia, presagio e luce · 3 voci

**File** `pcAttackFeatureFormCore.js`, `classFeatureRuntime.js`, `runeKnight.js`, `monkOptions.js`.

**Prove** `runeKnight.test.js`, `monkSun.test.js`.

- [x] **Prima della modifica** — Potenza del Gigante offre Enorme solo con Colosso Runico. Runa delle Tempeste attiva permette Presagio. Scudo Solare richiede una modalità luce distinta dalla reazione.
- [x] **Intervento** — Inviare choiceId large o huge, useStormOmen per soggetto e segno, toggleSunShield per Spegni o Riaccendi. Preservare il comando di attivazione della runa.
- [x] **Verifica e commit B4** — Verificare spazio ridotto, selezione multipla vietata per Presagio e cambio della luce senza consumo della reazione.

**Esito** — 177 prove mirate per host, compresi spazio ridotto, selezione singola per Presagio, reazione già usata e alternanza della luce. Suite complete senza errori (8.358 su Owlbear, 8.366 su VTT) e build riuscite.

### B5 · Frusta d’Acqua e Pugno dell’Aria Inviolabile · 2 voci

**File** `pcAttackFeatureFormCore.js`, `monkElementCore.js`, `classFeatureRuntime.js`.

**Prove** `monkElements.test.js`, `monkKi.test.js`.

- [x] **Prima della modifica** — Provare ki insufficienti, tiro assente, successo, fallimento e combinazioni non valide di spinta e prono.
- [x] **Intervento** — Riprendere buildDisciplineControls. Inviare ki, roll, outcome, prone e meters ad applyMonkDiscipline. Mostrare tiro e CD corretti. Usare il bersaglio effettivo al momento della conferma.
- [x] **Verifica e commit B5** — Controllare dimezzamento, direzione e distanza massima di ogni disciplina. Una conferma produce un costo e un danno. Annulla ripristina anche la posizione quando il comando la modifica.

**Esito** — 178 prove mirate per host su esiti, distanze, combinazioni, costo, PF e Annulla. Il comando rilegge la selezione e rifiuta il cambio di bersaglio prima di applicare danni. Suite complete senza errori (8.361 su Owlbear, 8.369 su VTT) e build riuscite.

### B6 · Sé Astrale · 2 voci

**File** `pcAttackFeatureFormCore.js`, `monkAstral.js`, `classFeatureRuntime.js`.

**Prove** `monkAstral.test.js`, `monkKi.test.js`.

- [x] **Prima della modifica** — Provare Braccia da sole, Braccia e Volto, Risveglio, Volto già attivo e bersagli che hanno superato il TS.
- [x] **Intervento** — Usare withVisage e burst facoltativo con failedIds e roll. Mostrare un costo totale di 1, 2 o 5 ki secondo la forma. Non ripetere l’evocazione se già attiva.
- [x] **Verifica e commit B6** — Senza danno attivare solo la forma. Con danno richiedere fallimenti validi e applicare una volta i danni e il costo. Cambiare PG azzera la selezione.

**Esito** — 179 prove mirate per host. Verificati costi da 1, 2 e 5 ki, danni ai soli fallimenti, nessun danno, Volto già attivo e cambio del PG. Suite complete senza errori (8.363 su Owlbear, 8.371 su VTT) e build riuscite.

### B7 · Misericordia e Mente Lucida · 4 voci

**File** `pcAttackFeatureFormCore.js`, `pc-attack.js`, `monkMercy.js`, `monkTurn.js`, `classFeatureRuntime.js`.

**Prove** `monkMercy.test.js`, `monkHighLevels.test.js`, `monkTurn.test.js`.

- [x] **Prima della modifica** — Coprire Mano Guaritrice, Mano della Misericordia Suprema, Tocco del Medico e Mente Lucida. Provare condizione scomparsa e bersaglio non più raggiungibile.
- [x] **Intervento** — Riprendere buildMercyControls e useMercy. Integrare Tocco nella cura o in Mano del Dolore. Mostrare la sostituzione del colpo di Raffica e la conferma di morte entro 24 ore. Per Mente Lucida usare resolveMonkPrivilege con istanza selezionata.
- [x] **Verifica e commit B7** — Una Raffica già pagata non costa di nuovo. Rimuovere solo la condizione selezionata. Verificare PF, esiti della rianimazione e Annulla con gli altri effetti intatti.

**Esito** — 191 prove mirate per host e prova del cambio di bersaglio prima della rianimazione. Verificati portata a contatto, rimozione puntuale, veleno su Mano del Dolore, Raffica già pagata e Annulla. Suite complete senza errori (8.368 su Owlbear, 8.376 su VTT) e build riuscite.

### B8 · Ranger, cure temporanee e percezioni · 3 voci

**File** `pcAttackFeatureFormCore.js`, `rangerOptions.js`, `rangerHunterSense.js`, `rangerAwareness.js`, `classFeatureRuntime.js`.

**Prove** `rangerTireless.test.js`, `rangerSlayer.test.js`, `rangerAwareness.test.js`.

- [x] **Prima della modifica** — Instancabile senza d8, Percezione del Cacciatore senza visibilità e Consapevolezza Primordiale senza slot valido devono fermarsi prima del comando.
- [x] **Intervento** — Chiedere rispettivamente value 1–8, visibleTarget e protectedTarget, slotLevel disponibile e durata. Dare il responso nella console del GM e consentire la scansione durante l’effetto.
- [x] **Verifica e commit B8** — Controllare protezione dalla divinazione, selezione cambiata, nessuno slot e scansione ripetuta senza nuovo addebito. Distinguere il privilegio a slot dai cinque lanci di A3.

**Esito** — 186 prove mirate per host e prova del responso in console su selezione aggiornata. Verificati d8, visibilità, protezione, durata e scansioni ripetute senza nuovi addebiti. Suite complete senza errori (8.372 su Owlbear, 8.380 su VTT) e build riuscite.

### B9 · Riserve psioniche e Maestro dell’Occulto · 4 voci

**File** `pcAttackFeatureFormCore.js`, `psiWarrior.js`, `soulknife.js`, `warlockOptions.js`, `classFeatureRuntime.js`.

**Prove** `psiWarrior.test.js`, `rogueSoulknife.test.js`, `warlockBase.test.js`.

- [x] **Prima della modifica** — Distinguere i due Poteri Psionici anche in multiclasse. Verificare Sussurri Psichici senza tiro di durata e recupero del Patto con slot già pieni.
- [x] **Intervento** — Usare usePsiPower per la riserva corretta, value e destinatari per Sussurri con verifica dei collegamenti, applyEldritchMaster dopo conferma del minuto trascorso.
- [x] **Verifica e commit B9** — Provare primo uso gratuito e successivo, limite per riposo, destinatario non valido e Patto ripristinato. Nessun recupero duplicato.

**Esito** — Poteri Psionici distinti per classe, costo dei Sussurri ricontrollato e recupero del Patto solo dopo conferma. La revisione finale ha aggiunto le prove di selezione e turno cambiati, CD della scheda, costi obsoleti, Annulla di gruppo e selettori con nomi lunghi. Suite complete di 8.422 test senza errori su entrambi gli host (Owlbear 8.387 superati e 35 saltati, VTT 8.395 superati e 27 saltati), build riuscite. Sul ramo isolato Chrome ha verificato B1 e 21 percorsi B2–B9. Per le quattro integrazioni del Paladino vedere il collaudo seguente.

### Collaudo della fase B

**Copertura** — 28 ID distinti del registro in nove lotti. I comandi sono condivisi fra Owlbear e VTT. Tocco del Medico resta collegato a Mano Guaritrice e Mano del Dolore. La voce di consultazione ne indica le opzioni.

**Riproduzione nel VTT** — Con client del VTT e plugin già compilati, eseguire dalla radice del plugin i seguenti comandi. Se il VTT non è nella cartella sorella impostare `VTT_DIR` sul suo percorso.

```powershell
node scripts/probe-pc-attack-spells.mjs --weapons
node scripts/probe-pc-attack-spells.mjs --choices
node scripts/probe-pc-attack-spells.mjs
```

Per verificare anche Collera della Natura, Abiurare Nemico, Scacciare gli Infedeli e Abiurare Creature Extraplanari usare `--choices --paladin` sulla versione che contiene le regole dei giuramenti. Il ramo di partenza `3eed34b8` non le include tutte. La console evita di registrare il fallimento di un TS superato quando manca la regola di Collera. La verifica di Abiurare richiede `inspectAbjuration` e i due comandi di gruppo richiedono `turn-creatures`.

**Prova di integrazione** — In una copia isolata del plugin con le modifiche locali dei giuramenti, 520 test mirati superati per ciascuna piattaforma, entrambe le build riuscite. In Chrome su server VTT locale, il collaudo ha esercitato i due potenziamenti delle armi e 25 percorsi di B2–B9. In Mano Guaritrice ha verificato anche la rimozione di Avvelenato tramite Tocco del Medico. Ripetuto il giro degli incantesimi della fase A. La prova in stanza su Owlbear rimane quella prevista prima della pubblicazione.

**Verifiche trasversali** — `pcAttackChoiceFields.js` valida i campi obbligatori. `pcAttackFeatureChoices.js`, `pcAttackMonkChoices.js` e `pcAttackPowerChoices.js` costruiscono le richieste. `pcAttackExecution.js` include anche i possibili soggetti di Scambio fuori iniziativa. `pc-attack.js` vincola gli esiti al turno o alla selezione e scarta risposte obsolete. `pc-attack.html` limita la larghezza dei selettori nella console da 380 × 560. `classFeatureRuntime.js` verifica prima della spesa i destinatari, i costi confermati e la portata delle cure. Le regressioni sono in `pcAttackFeatureCoverage.test.js`, `pcAttackPopover.test.js`, `pcAttackFeatureGroup.test.js`, `pcAttackExecutionIntegration.test.js` e nelle prove delle singole classi.

<a id="fase-c"></a>
## C · PF e risoluzione del danno

### C1 · Otto Mutazioni degli Shifter · 8 voci

**File** `pcAttackFeatureFormCore.js`, `speciesHpTraitCore.js`, `pcAttackTurnActionViaCore.js`, `classFeatureRuntime.js`.

**Prove** `speciesHpTraits.test.js`, `speciesHpTraitsIntegration.test.js`.

- [x] **Prima della modifica** — Su entrambe le edizioni verificare ciascuna delle quattro varianti, il d6 solo per Pelle bestiale e il rifiuto della seconda attivazione.
- [x] **Intervento** — Inviare il valore eventuale ad activateClassFeature, come in buildSpeciesHpTraitControls. Usare le regole della singola edizione per i PF temporanei e l’istanza per la durata.
- [x] **Verifica e commit C1** — Mutazione e PF cambiano insieme. Passo rapido già attivo mantiene il movimento senza attacchi di opportunità e la sua reazione. Non sommare due riserve temporanee.

**Esito** — Verificate otto Mutazioni, dado, durata, riserva maggiore, seconda attivazione, movimento dopo l’ultimo uso e Annulla. Suite complete su Owlbear e VTT (8403 e 8411 superati). Entrambe le build riuscite.

### C2 · Mani guaritrici · 2 voci

**File** `pcAttackFeatureFormCore.js`, `speciesHpTraitCore.js`, `classFeatureRuntime.js`.

**Prove** `speciesHpTraits.test.js`, `speciesHpTraitsIntegration.test.js`.

- [x] **Prima della modifica** — Provare Aasimar a livello noto e variante Multiverso con somma dei d4, sé senza selezione, un alleato a contatto, due selezioni e fuori portata.
- [x] **Intervento** — Inviare ad applySpeciesHpTrait il bersaglio e il valore solo se richiesto. Rileggere la selezione alla conferma e rendere esplicito il destinatario.
- [x] **Verifica e commit C2** — Verificare il limite dei PF massimi, uso esaurito, Cronologia e Annulla sul PG e sull’alleato. Il comando annullato non scrive nulla.

**Esito** — Cura fissa o somma dei d4, sé e alleato, doppia selezione, cambio del bersaglio, distanza, riserva, limite dei PF e Annulla verificati. Suite complete su Owlbear e VTT (8410 e 8418 superati). Entrambe le build riuscite.

### C3 · Fauci fameliche · 2 voci

**File** `pcAttackFeatureFormCore.js`, `pc-attack.js`, `pcAttackExecution.js`, `speciesHpTraitCore.js`.

**Prove** `speciesHpTraits.test.js`, `pcAttackExecutionIntegration.test.js`.

- [x] **Prima della modifica** — Per ciascun Lucertoloide simulare morso a segno e mancato. Un normale morso senza dichiarazione della capacità non consuma l’uso.
- [x] **Intervento** — Offrire la dichiarazione sul morso compatibile. Usare hit dall’esito confermato oppure Colpito e Mancato manuali se risolto al tavolo. Evitare due risoluzioni della stessa dichiarazione.
- [x] **Verifica e commit C3** — Controllare un consumo in entrambi gli esiti e PF temporanei solo sul colpo secondo l’edizione. Ripetere conferma, annullamento e ripristino senza doppio beneficio.

**Esito** — Verificate entrambe le edizioni, morso semplice, colpo e mancato dichiarati, nuova conferma della stessa operazione e Annulla. Dopo un timeout isolato in actorArchiveFile, prova e suite complete ripetute con esito positivo. Suite complete su Owlbear e VTT (8417 e 8425 superati). Entrambe le build riuscite.

### C4 · Tenacia implacabile e Ira Implacabile · 3 voci

**File** `reactionHpCore.js`, `hpConditionAutomation.js`, `classFeatureRuntime.js`, `speciesHpTraitCore.js`.

**Prove** `reactionHpIntegration.test.js`, `barbarianRage.test.js`, `speciesHpTraitsIntegration.test.js`.

- [x] **Prima della modifica** — Verificare Mezzorco, Orco e Barbaro anche sullo stesso PG. Provare 0 PF, PF già ripristinati, morte immediata, Ira non attiva e rinuncia.
- [x] **Intervento** — Quando si scende a zero proporre le alternative idonee nel flusso PF. Usare applySpeciesHpTrait o resolveRelentlessRage con la CD corrente. Se il danno proviene dal tavolo rendere disponibile la conferma manuale.
- [x] **Verifica e commit C4** — Risolvere un’alternativa, poi rivalutare le altre. Verificare TS riuscito e fallito, CD successiva, coscienza, reazione se prevista e Annulla. Nessun recupero automatico alla sola lettura dei PF.

**Esito** — Proposte indipendenti a 0 PF, niente recupero in lettura. Su Barbaro mezzorco e orco verificati recupero unico, TS, rinuncia, coscienza, CD e Annulla. Suite complete su Owlbear e VTT (8422 e 8430 superati). Entrambe le build riuscite.

### C5 · Riduzioni dopo il danno · 3 voci

**File** `reactionHpCore.js`, `reactionFeatureRuntime.js`, `speciesHpTraitCore.js`, `classFeatureRuntime.js`.

**Prove** `damageReactionIntegration.test.js`, `reactionHpPreview.test.js`, `speciesHpTraitsIntegration.test.js`.

- [x] **Prima della modifica** — Per Goliath nelle due edizioni e Hadozee provare danno noto, cronologia assente, secondo danno sopravvenuto, riduzione già registrata e reazione usata.
- [x] **Intervento** — Distinguere riduzione preventiva da restituzione successiva. Dopo il danno usare previewSpeciesHpTrait, mostrare fonte e quantità, chiedere il valore e passare damage e value ad applySpeciesHpTrait. Invalidare l’anteprima superata.
- [x] **Verifica e commit C5** — Un danno non deve essere corretto due volte. Verificare anche i PF temporanei, la riduzione superiore al danno e l’uso manuale. Un giocatore non riceve dettagli riservati alla vista GM.

**Esito** — Verificate riduzioni di Goliath e Hadozee su attacchi, magie e danni al tavolo. Provati danni assorbiti o eccedenti i PF, riserva temporanea, fonte, secondo colpo, reazione già usata, conferme concorrenti e Annulla. Suite complete su Owlbear e VTT (8445 e 8453 superati). Entrambe le build riuscite.

### C6 · Forza di Fronte alla Morte · 1 voce

**File** `samuraiTurn.js`, `classFeatureRuntime.js`, `pc-attack.js`, `reactionHpCore.js`.

**Prove** `samurai.test.js`, `reactionHpIntegration.test.js`.

- [x] **Prima della modifica** — Distinguere danno ancora da registrare da danno già registrato. Verificare personaggio a 0 PF e turno extra già attivo.
- [x] **Intervento** — Usare il percorso del Samurai per iniziare l’extra con damage solo se necessario, poi finishSamuraiTurn. Rendere raggiungibile la conclusione dalla console senza avanzare arbitrariamente l’iniziativa.
- [x] **Verifica e commit C6** — Provare guarigione nel turno extra e permanenza a zero. Il turno originale riprende una volta sola. Verificare anche avanzamento concorrente, ricaricamento e registrazione del danno una volta.

**Esito** — Provati danno al tavolo e già applicato, guarigione e permanenza a zero, riapertura, Annulla, cambio d’ordine a indice invariato e doppia chiusura. Il turno interrotto mantiene i suoi conteggi. Suite complete su Owlbear e VTT (8451 e 8459 superati). Entrambe le build riuscite.

### Collaudo della fase C

**Copertura** — `pcAttackFeatureCoverage.test.js` confronta 19 ID distinti del registro con i comandi visibili. Sono 17 rinvii alla scheda e 2 casi aggiuntivi. Insieme ad A e B sono stati trattati 195 dei 233 ID, di cui 30 dei 68 casi aggiuntivi.

**Uso in console**

- C1 e C2 usano i valori della singola edizione. Il movimento di Passo rapido durante la Mutazione consuma la reazione. Mani guaritrici mostra il destinatario prima di curare e rifiuta una selezione cambiata.
- C3 propone Fauci fameliche sul Morso generato dal tratto, come attacco isolato con azione bonus. In Capacità si registra un morso risolto al tavolo. In combattimento i due percorsi condividono il controllo dell’azione bonus. Fuori combattimento il tavolo gestisce il turno.
- C4 propone le alternative disponibili a 0 PF. Un successo del TS o Tenacia fanno rivalutare le altre opzioni. Dopo la stabilizzazione o l’inizio dei tiri contro morte non si apre un nuovo recupero.
- C5 distingue la reazione prima della conferma del danno dalla restituzione dopo la conferma. La Cronologia collega la riduzione all’ultimo colpo. Se il danno ha portato a 0 PF e manca il totale, si indica anche la parte oltre lo zero. Senza Cronologia si possono indicare i danni a mano a PF positivi. Se il colpo ha già chiuso l’effetto che forniva i PF temporanei, usare Annulla e la riduzione preventiva.
- C6 chiede i danni solo se il Samurai ha ancora PF. A turno extra aperto, anche dopo aver riaperto la console o essersi curati, «Concludi turno extra» chiude l’istanza mostrata. L’iniziativa resta sotto il controllo del tavolo.

**Riproduzione nel VTT** — Con client e plugin VTT compilati, impostare `VTT_DIR` sulla radice del VTT se si usa una copia isolata. Eseguire `node scripts/probe-pc-attack-spells.mjs --hp` dalla radice del plugin. La prova in Chrome headless crea un server, una scena e un profilo temporanei. Copre i sei lotti, tastiera, annullamento della bozza, nome lungo, 380 × 560 e riapertura a 340 px. Ha superato il percorso anche con la patch cumulativa A–C applicata alla copia locale di sviluppo basata su `8a85f22b`.

**Regressioni nel VTT** — Nella copia di integrazione sono passati anche i percorsi A e B dello stesso script, senza argomenti e con `--weapons`, `--choices` e `--choices --paladin`.

**Revisione e verifiche** — La revisione indipendente ha portato a ulteriori prove sulle riserve temporanee, sulla riduzione dovuta a una magia, sui PF massimi, sullo stato del curante, sull’azione bonus, sui TS contro morte e sui cambiamenti del turno. Il commit di chiusura include queste ultime correzioni trasversali. Superate 613 prove mirate per configurazione sul ramo e 616 per configurazione nella copia di integrazione. Le suite complete di ciascun lotto sono state eseguite su copie isolate con il runner Windows a gruppi già presente nello sviluppo locale. Il runner resta esterno ai commit. Gli avvisi di build riguardano import e dimensioni dei pacchetti. Questa fase non pubblica il plugin e non interviene su `ti.lock`. La prova in stanza Owlbear resta prevista prima della pubblicazione.

<a id="fase-d"></a>
## D · Mappa, prove e reazioni

### D1 · Destinazione dei teletrasporti · 6 voci

**File** `pc-attack.js`, `speciesTeleportCore.js`, `spellAreaPlacementClient.js`, `classFeatureRuntime.js`.

**Prove** `speciesTeleport.test.js`, `monkShadow.test.js`.

- [x] **Prima della modifica** — Verificare le due versioni di Eladrin e Shadar-kai, Elfo astrale e Passo dell’Ombra. Coprire casella fuori limite, annullamento e cambio PG.
- [x] **Intervento** — Usare speciesTeleportRuleId e la scelta casella già disponibile. Delegare ad applySpeciesTeleport con sourceId, featureId, targetIds, position e sceneEpoch. Conservare limiti, condizioni ambientali, eventuale passeggero e benefici collegati.
- [x] **Verifica e commit D1** — Esc ripristina la console con attore e scelta originali, senza costo. Confermare una sola volta e ripristinare posizione ed effetti con Annulla.

**Esito** — 388 prove mirate per versione. Verificati cambio turno, annullamento, portata, passeggero, resistenza, danni e Annulla. Il test di sincronizzazione archivio H1 è passato isolato e alla ripetizione completa con concorrenza 10. Suite complete su Owlbear e VTT (8454 e 8462 superati). Entrambe le build riuscite.

### D2 · Spostamenti dopo dado o reazione · 2 voci

**File** `pc-attack.js`, `soulknife.js`, `rangerSwarm.js`, `reactionFeatureRuntime.js`, `classFeatureRuntime.js`.

**Prove** `rogueSoulknife.test.js`, `rangerSwarm.test.js`.

- [x] **Prima della modifica** — Teletrasporto Psichico richiede il dado prima della scelta. Per Dispersione Brulicante verificare sia la reazione sospesa sia una reazione già completata.
- [x] **Intervento** — Calcolare la portata con psychicDestination. Riutilizzare il selettore di D1. Per il Ranger collegare la destinazione alla reazione esistente distinguendo ciò che è già stato pagato.
- [x] **Verifica e commit D2** — Rifiutare dado fuori intervallo e destinazione scaduta. Annullare la sola scelta non restituisce né ripaga una reazione già applicata. Il completamento non riduce di nuovo il danno. Includere la prova delle due spinte descritta nella [chiusura](#chiusura).

**Esito** — 433 test mirati per versione. Destinazione vincolata al dado e all’istanza della reazione, con prova delle due spinte sullo stesso colpo. La seconda spinta ha un comando separato dopo il movimento e può essere annullata senza ripetere il danno. Suite complete su Owlbear e VTT (8458 e 8466 superati). Entrambe le build riuscite.

### D3 · Recuperare prove e mancati del Ladro · 2 voci

**File** `classExpertiseControls.js`, `rogueLuck.js`, `soulknife.js`, `pcAttackExecution.js`.

**Prove** `rogueLuck.test.js`, `rogueSoulknife.test.js`, `rogueSkills.test.js`.

- [x] **Prima della modifica** — Provare Abilità Psicorinforzata su prova con e senza competenza, fallimento o successo dopo il dado, Colpo di Fortuna su prova fallita e su mancato.
- [x] **Intervento** — Rendere raggiungibile lo stesso calcolo di totale, CD e dado con psiCheck. Tenere separata la trasformazione di un mancato con Colpo di Fortuna. Non offrire un pagamento generico anticipato.
- [x] **Verifica e commit D3** — Consumare il dado psicorinforzato soltanto quando la prova riesce. Un rilancio della vista non riapplica la correzione.

**Esito** — 208 test mirati per versione. Risultato, competenza e dado sono verificati prima del comando. Il mancato resta nel flusso di attacco. La correzione della prova usa il d20 già conteggiato nel totale. Suite complete su Owlbear e VTT (8460 e 8468 superati). Entrambe le build riuscite.

### D4 · Interventi del Patto · 3 voci

**File** `warlockLinks.js`, `classFeatureRuntime.js`, `reactionCandidatesCore.js`, `reactionFeatureRuntime.js`.

**Prove** `warlockIntervention.test.js`, `warlockLinks.test.js`, `featReactions.test.js`.

- [x] **Prima della modifica** — Provare Dono del Protettore con firmatario a 0 PF, Investitura con danno al famiglio e Castigo del Talismano con scelta della spinta. Includere omonimi scollegati.
- [x] **Intervento** — Richiamare resolvePactIntervention passando i dati richiesti e rileggendo il soggetto collegato. Condividere il comando tra evento pertinente e conferma manuale.
- [x] **Verifica e commit D4** — Nessun intervento su collegamento scaduto. Verificare applicazione unica di resistenza, reazione e spinta, compresa rinuncia allo spostamento.

**Esito** — 381 test mirati per versione. Dono solo a 0 PF, Investitura nel calcolo della resistenza o su danno ancora da applicare, Castigo con scelta esplicita della spinta. Verificati omonimi, collegamenti scaduti e Annulla. Le prove incrociate degli avvisi dopo il colpo sono riportate nel collaudo D6. Suite complete su Owlbear e VTT (8465 e 8473 superati). Entrambe le build riuscite.

### D5 · Recuperi su iniziativa e Scudo Mentale · 5 voci

**File** `classProgression.js`, `monkDefenseCore.js`, `psiWarrior.js`, `classFeatureRuntime.js`, `turnNotice.js`.

**Prove** `fighterFeatureRuntime.test.js`, `monkHighLevels.test.js`, `psiWarrior.test.js`.

- [x] **Prima della modifica** — Riserva vuota o non vuota per Implacabile, Tiro Sempre Pronto, Spirito Instancabile e Perfezione Interiore. Per Scudo Mentale verificare inizio turno con fascino, paura o nessuno dei due.
- [x] **Intervento** — Usare regainSuperiority, resolveMonkPrivilege e usePsiPower. Offrire il recupero su tiro di iniziativa confermato, anche manuale. Per Scudo Mentale consentire il dado solo all’inizio del turno pertinente.
- [x] **Verifica e commit D5** — Ripetere apertura, aggiornamento e nuovo round senza simulare un nuovo tiro. Verificare recuperi +1, +1, +1 e +4 ki, rimozione dei soli effetti pertinenti e nessun cambio dell’ordine.

**Esito** — 388 prove mirate per versione. Conferma del tiro inserito o tirato al tavolo, riserve a zero, recuperi +1 o +4 ki, rifiuto della stessa richiesta e Annulla senza riordinare. Scudo al proprio inizio turno su fascino o paura. Suite complete su Owlbear e VTT (8472 e 8480 superati). Entrambe le build riuscite.

### D6 · Pegni dei Defunti e Cammino Fantasma · 2 voci

**File** `phantom.js`, `classFeatureRuntime.js`, `reactionFeatureRuntime.js`.

**Prove** `roguePhantom.test.js`, `reactionCandidates.test.js`.

- [x] **Prima della modifica** — Provare cattura con limite o reazione esaurita, pegno portato o lasciato e pagamento alternativo quando manca l’uso gratuito.
- [x] **Intervento** — Usare changeTrinket per l’evento e identificare il pegno con trinketId nel comando di Cammino. Offrire Fine Cammino come bonus. L’inventario completo resta nella scheda.
- [x] **Verifica e commit D6** — Il pegno scelto deve esistere ancora alla conferma. Distruggerlo una sola volta. Interrompere il Cammino senza nuovo pagamento e verificare il ripristino.

**Esito** — Verificati cattura entro 9 m previa conferma, limite e reazione, pegno portato o distante, pagamento alternativo per ID, Fine Cammino con azione bonus e ripristino. Inclusi i controlli emersi nella revisione finale D1–D6. Suite complete su Owlbear e VTT (8487 e 8495 superati). Entrambe le build riuscite.

### Collaudo della fase D

Le sei prove di lotto coprono i 20 ID del registro. In totale le fasi A–D coprono 215 ID distinti su 233, con 165 rinvii e 50 delle 68 osservazioni aggiuntive. Restano 10 voci in E e 8 in F.

- **Mappa** — Il clic conferma la destinazione. Esc conserva la bozza. Cambio di scheda o di turno, incapacità, cecità, distanza e casella occupata sono controllati prima della spesa. Per Passo dell’Ombra il GM conferma la luce. Per Dispersione già pagata si completa il movimento della sola reazione ancora in attesa.
- **Due spinte sullo stesso colpo** — La prima è nel comando del colpo. La seconda è facoltativa e usa la nuova posizione. Annullarla lascia invariati danni, costi e primo movimento. La prova combinata non aggiunge ID al registro.
- **Prove del Ladro** — Il GM indica il totale fallito e la CD. Per Abilità Psicorinforzata conferma la competenza e immette il dado. Colpo di Fortuna sostituisce con 20 il valore del d20 già incluso nel totale. Per correggere un attacco si parte da Mancato.
- **Patto e Pegni** — Investitura può prevenire danni prima di Registra o applicare il danno ancora da risolvere al tavolo. Dono richiede un firmatario vivo a 0 PF. Castigo prevede anche nessuna spinta. La cattura richiede la conferma della morte. Interrogare uno spirito e pagare Cammino usano l’ID del singolo pegno, anche distante. Fine Cammino consuma il bonus.
- **Iniziativa** — L’inserimento esplicito nel tracker con riserva vuota propone il recupero. Il GM distingue un nuovo tiro da una correzione e può confermare un tiro eseguito al tavolo. Nessun recupero automatico ad apertura o cambio round. Per Scudo Mentale, il GM conferma l’inizio turno. La console controlla anche le azioni e i movimenti registrati.
- **Revisione** — Aggiunte regressioni per PG senza scheda, bersaglio mantenuto al ridisegno, Annulla dalla console e dalla Cronologia, reazione non più disponibile, vista, occupazione, azione già compiuta e aggiornamento dei pegni dalla scheda.

**Prova VTT** — Con il client VTT compilato e `VTT_DIR` impostato, eseguire `npm.cmd run build:vtt` e `node scripts/probe-pc-attack-spells.mjs --map`. Chrome headless ha verificato i sei lotti in una scena privata con console da 380 × 560 e 440 × 560, clic sulla mappa, Esc, conferma da tastiera, nome lungo e nessuna apertura della scheda. Nella copia di integrazione con le modifiche locali a Ranger e Paladino sono passati 724 test mirati per configurazione, le due build e i giri VTT di A–D.

**Ambiente** — Per ogni lotto, suite complete e build su copie isolate. Su Windows si è usato il runner locale a gruppi esterno ai commit, con concorrenza di test limitata a 10 dopo il primo tentativo. Restano avvisi di build sugli import e sulle dimensioni dei pacchetti. Nessun aggiornamento di `ti.lock` o pubblicazione. Prima del rilascio Owlbear resta la prova in stanza.

<a id="fase-e"></a>
## E · Azioni sulle capacità attive

### E1 · Rinnovi, conclusioni e rientro · 3 voci

**File** `berserker.js`, `warlockCombat.js`, `rangerHorizon.js`, `classFeatureRuntime.js`.

**Prove** `barbarianFeatureRuntime.test.js`, `warlockCombat.test.js`, `rangerHorizon.test.js`.

- [x] **Prima della modifica** — Presenza Intimidatoria deve potersi terminare anche quando compare Rinnova. Sguardo delle Due Menti deve potersi rinnovare. Passo Etereo distingue il rientro dal danno di spostamento.
- [x] **Intervento** — Usare l’instanceId attuale per deactivateClassFeature e renewInstanceId per il rinnovo. Rispettare durata e stesso piano. Per la correzione del rientro chiamare resolveEtherealReturn sull’effetto pendente.
- [x] **Verifica e commit E1** — Non ripetere tiro, costo iniziale o danno. Rifiutare un’istanza scaduta e provare due istanze distinte.

**Esito** — Due istanze distinte, azione e stesso piano, danno confermato sulla distanza aggiornata e Annulla. 400 prove mirate per configurazione. In Chrome, rinnovo da tastiera e conclusione senza aprire la scheda. Suite complete su Owlbear e VTT (8489 e 8497 superati). Entrambe le build riuscite.

### E2 · Araldo della Tempesta · 2 voci

**File** `stormHerald.js`, `stormHeraldControls.js`, `classFeatureRuntime.js`.

**Prove** `barbarianCompletion.test.js`, `barbarianFeatureRuntime.test.js`.

- [x] **Prima della modifica** — Aura Tempestosa già attiva deve permettere l’impulso. Tempesta Furibonda richiede il ramo ambientale e, solo dove prevista, la reazione.
- [x] **Intervento** — Riutilizzare i dati di stormPulseControl con resolveStormPulse e resolveStormFury. Mostrare esito del TS e selezione pertinenti all’ambiente senza riattivare l’aura.
- [x] **Verifica e commit E2** — Provare deserto, mare e tundra con successo, fallimento e reazione esaurita. Controllare durata dell’aura e applicazione singola dell’impulso.

**Esito** — 441 prove mirate per configurazione. Deserto, Mare e Tundra, TS superato e fallito, reazione già spesa, una sola risoluzione e Annulla. In Chrome, ingresso nel Mare con TS superato, danni dimezzati e aura conservata. Suite complete su Owlbear e VTT (8491 e 8499 superati). Entrambe le build riuscite.

### E3 · Impeto Selvaggio già risolto · 1 voce

**File** `barbarianWild.js`, `classFeatureRuntime.js`, `pcAttackFeatureFormCore.js`.

**Prove** `barbarianWild.test.js`, `barbarianChoiceRoll.test.js`.

- [x] **Prima della modifica** — Con esito 4 deve essere selezionabile un’arma. Con 1 e 8 sono disponibili i TS successivi applicabili. Gli altri esiti non devono offrire azioni incompatibili.
- [x] **Intervento** — Riprendere i controlli dell’istanza attiva della scheda e resolveWildSave. Conservare il tiro iniziale, eventuali esiti controllati e gestione dello spirito rimasto in scena.
- [x] **Verifica e commit E3** — Sostituire l’Impeto mentre il modulo è aperto invalida i comandi precedenti. Nessun nuovo tiro o ulteriore uso di Ira per queste azioni.

**Esito** — 436 prove mirate per configurazione. Provati i risultati 1, 4 e 8, i comandi esclusi per gli altri esiti e la sostituzione mentre il modulo è aperto. In Chrome, Dardo di Luce con danni e stessa Ira. Suite complete su Owlbear e VTT (8494 e 8502 superati). Entrambe le build riuscite.

### E4 · Scansioni e responso al GM · 4 voci

**File** `paladinSense.js`, `barbarianWild.js`, `rangerSenses.js`, `rangerHorizon.js`, `rangerAwareness.js`.

**Prove** `paladinSense.test.js`, `barbarianWild.test.js`, `rangerSenses.test.js`, `rangerHorizon.test.js`.

- [x] **Prima della modifica** — Confrontare con la scheda Percezione del Divino, Consapevolezza Magica, Sensi Ferini e Individuazione dei Portali. Includere scena priva di risultati e dati spaziali incompleti.
- [x] **Intervento** — Offrire la ricerca durante gli effetti attivi, la scansione pertinente per Sensi Ferini e detectPortal all’uso. Riutilizzare il formato anche per Consapevolezza Primordiale di B8. Tenere i risultati nella vista autorizzata.
- [x] **Verifica e commit E4** — Provare distanze limite, risultato vuoto e secondo controllo durante l’effetto. Le ricerche gratuite non ripagano il costo iniziale. La registrazione di un nuovo uso di Portali resta distinta.

**Esito** — Scansioni ripetute senza nuovi addebiti, controllo del ruolo, portali selezionati e registrazione al tavolo. 408 prove mirate per configurazione sulle scansioni e 637 con le regressioni di fase. In Chrome, tutte le dieci voci delle fasi E1–E4. Suite complete su Owlbear e VTT (8507 e 8515 superati). Entrambe le build riuscite.

### Collaudo della fase E

I quattro lotti coprono 10 capacità, tutte fra le osservazioni aggiuntive. Il controllo del CSV restituisce **225 ID distinti su 233** per A–E, con 165 rinvii e 60 dei 68 casi ulteriori. Restano 6 voci in F1 e 2 in F2. I talenti sono conteggiati separatamente.

- **Rinnovi e rientro** — Selezionare l’effetto attivo. Due istanze sullo stesso bersaglio hanno numeri distinti. Presenza Intimidatoria rinnova la paura o la termina. Sguardo delle Due Menti richiede l’azione e la conferma dello stesso piano. Il rientro volontario usa l’azione del Ranger. Se il rientro lascia una correzione pendente, spostare il Ranger nello spazio libero più vicino, verificare la distanza e confermare il danno. Una distanza cambiata richiede una nuova lettura.
- **Araldo** — L’impulso riprende l’ambiente dell’aura e distingue ingresso e bonus. Il GM decide visibilità e copertura. Per Tempesta Furibonda il TS è esplicito, la reazione serve soltanto in Deserto e Mare. Il comando verifica anche l’istanza e le condizioni alla scrittura.
- **Impeto** — Con esito 4 si sceglie l’arma impugnata. Viti Oscure e Dardo di Luce richiedono i TS delle creature scelte. Il dado di danno appare su fallimento. Il Dardo ripetuto richiede il bonus. I controlli dell’Impeto iniziale e dello spirito restano sui percorsi esistenti.
- **Scansioni** — I responsi restano nella console GM. Percezione del Divino e Consapevolezza Magica si possono ripetere sull’istanza attiva. Sensi Ferini mostra caselle senza identità e lascia al tavolo la verifica dei sensi. Individuazione dei Portali misura la selezione o registra un uso al tavolo. Entrambe le modalità consumano un uso. Verificati anche i limiti di 9 m, 18 m, 1,5 km e 9 km e il responso di Consapevolezza Primordiale in B8.
- **Revisione e regressioni** — Il lotto di chiusura include le prove sui costi di rientro e rinnovo, sulla perdita del ruolo GM, sulle istanze omonime, sul costo mostrato in Tundra e sui cambiamenti durante la misura dell’aura. Per i casi fuori combattimento resta il conteggio delle azioni al tavolo previsto dal runtime.
- **Ambiente** — Per ogni lotto, suite complete e build su copie isolate su E:. Su Windows è stato usato il runner locale a gruppi per il limite di lunghezza della riga di comando, escluso dai commit. Restano gli avvisi di build sugli import e sulle dimensioni dei pacchetti. Nessun aggiornamento di `ti.lock`. Prima del rilascio Owlbear resta la prova in stanza.

**Prova VTT ripetibile** — Con il client VTT compilato e `VTT_DIR` impostato, eseguire `npm.cmd run build:vtt` e `node scripts/probe-pc-attack-spells.mjs --map --active`. Il percorso in Chrome headless usa scena e profilo privati, console a 380 × 560 e 440 × 560, conferma da tastiera, bersaglio dal nome lungo e controllo della mancata apertura della scheda.

**Compatibilità** — Su una copia del plugin locale alla revisione `305965f2`, comprese le modifiche locali alla scheda, la patch cumulativa ha superato `git apply --check`, 673 prove mirate per configurazione e le due build. Superati i sette percorsi Chrome di A–E, comprese le due varianti con `--choices`. La prova B8 ha fatto ripristinare il responso nella barra di stato oltre che nella capacità. Le prove in copia non aggiornano il ramo principale.

<a id="fase-f"></a>
## F · Scheda mirata e compagni

### F1 · Configurazioni e confronti in scheda · 6 voci

**File** `pc-attack.js`, `pcAttackFeatureFormCore.js`, `initiative-card-modal.js`, `classProgression.js`, `barbarianCore.js`.

**Prove** `initiativeCardTabs.test.js`, `initiativeCardVariantChoice.test.js`, `pcAttackFeatureForm.test.js`.

- [x] **Prima della modifica** — Provare collegamento puntuale a Conosci il tuo Nemico, Manipolatore Intuitivo, Anima Bestiale, Anima Tempestosa, Campione Primordiale e Arma Vincolata.
- [x] **Intervento** — Completare il collegamento introdotto in B1 con source e feature. Mantenere in scheda confronti, progressione, adattamenti e associazione. Evidenziare il controllo di salto o interazione ambientale dove disponibile. Richiama resta in console.
- [x] **Verifica e commit F1** — Aprire con scheda chiusa, già aperta sullo stesso PG o su altro PG, e con voce scomparsa. Nessuna modifica automatica di PF massimi, legami o selezioni. Conservare gli editor aperti.

**Esito** — In Chrome headless sul VTT, sei destinazioni verificate a 380 o 440 × 560, compresi salto, interazione ambientale e vincolo. Provati tastiera, riuso, altro PG e conservazione della modifica, dei PF e della selezione. Coperta la capacità rimossa prima del clic. Suite complete su Owlbear e VTT (8509 e 8517 superati). Entrambe le build riuscite.

### F2 · Compagno del Ranger e Compagno Primordiale · 2 voci

**File** `rangerCommands.js`, `rangerCompanion.js`, `rangerPrimalSummon.js`, `rangerPrimalRevival.js`, `classFeatureRuntime.js`, `initiative-card-modal.js`.

**Prove** `rangerCommands.test.js`, `rangerCompanion.test.js`, `rangerPrimalBeast.test.js`.

- [x] **Prima della modifica** — Provare assenza di compagno, evocazione, compagno già collegato, sostituzione dopo riposo e compagno a terra. La forma mancante non deve generare un Attiva destinato a fallire.
- [x] **Intervento** — Usare il collegamento mirato per forma, nome, associazione, sostituzione e manutenzione. Esporre ordini e richiamo consentiti in console dal legame attuale con commandCompanion e i controlli di companionOrders.
- [x] **Verifica e commit F2** — Verificare proprietario, costo di turno, bersaglio e stato della bestia. Un compagno sostituito non riceve ordini. La gestione della rianimazione resta raggiungibile.

**Esito** — Verificati collegamento in scheda, evocazione, richiamo, ordini e rianimazione. I controlli impediscono di spendere su un compagno sostituito o dopo un cambio del turno o del riposo. Incluse le regressioni sul registro, sull’arma sostituita e sul cambio di voce durante l’apertura. Inventario completo di classe e specie. Suite complete su Owlbear e VTT (8519 e 8527 superati). Entrambe le build riuscite.

### Collaudo della fase F

F1 e F2 completano gli **8 casi di gestione in scheda**. Il test di inventario controlla i 233 ID distinti del CSV. Ai 165 rinvii si aggiungono 2 casi testuali, 4 opzioni di lancio, 20 casi con dati specifici, 8 sulla mappa, 16 su evento, 10 azioni successive e 8 gestioni in scheda. I 208 casi dei talenti restano in T1 e T2.

- **Scheda del PG** — Conosci il Tuo Nemico e Manipolatore Intuitivo portano al primo confronto. Anima Bestiale porta al totale di Atletica se è attivo il salto. Anima Tempestosa porta al controllo ambientale disponibile. Campione Primordiale apre la progressione senza modificare i PF massimi. Arma Vincolata apre Modifica → Attacchi. Con armi già vincolate resta disponibile Richiama.
- **Conservazione dei dati** — Il collegamento mirato legge la versione più recente tra token e archivio senza sincronizzarli in apertura. Una scheda in modifica sullo stesso PG resta intatta. Per un altro PG si usa una finestra distinta. Verificati anche la rimozione della capacità, il cambio di voce durante l’apertura, il cambio dell’unica arma e la conservazione di selezione e risorse.
- **Compagni** — Senza legame si apre la scheda per associare la bestia o scegliere forma e nome. Richiama ricollega unicamente un compagno già identificato nella scena. Una copia ambigua o un omonimo non bastano. Il compagno attivo riceve gli ordini sia da Capacità sia da Azioni, anche se non ha una propria posizione in iniziativa. La scelta dopo il riposo è segnalata prima di impartire un ordine. La sostituzione e la rianimazione restano in scheda.
- **Conferma** — Verificati proprietario, identità, cambio turno, costo, bersaglio, Aiutare, Multiattacco, Furtività facoltativa, azione autonoma e Annulla. Una conferma precedente al riposo o alla sostituzione non consuma l’azione. La rianimazione richiede ancora la conferma in scheda e uno slot.
- **Prova ripetibile** — Con il client VTT compilato e `VTT_DIR` impostato, eseguire `npm.cmd run build:vtt`, poi `node scripts/probe-pc-attack-spells.mjs --map --sheet` e `node scripts/probe-pc-attack-spells.mjs --map --sheet --companions`. Chrome headless usa scena e profilo isolati.
- **Ambiente** — Per ogni lotto sono state usate copie isolate su E: con il runner locale a gruppi per il limite di lunghezza dei comandi Windows. Il runner resta fuori dai commit. Le build segnalano avvisi sugli import e sulle dimensioni dei pacchetti. Nessun aggiornamento di `ti.lock`. Prima della pubblicazione su Owlbear resta la prova in stanza.

**Compatibilità** — La patch A–F ha superato `git apply --check` sul plugin locale a `305965f2`. La prova in copia ha incluso anche le modifiche locali alla scheda e `initiativeCardVariantChoice.test.js`. Superati 785 test mirati per configurazione, le due build e i nove percorsi Chrome delle fasi A–F. Due controlli supplementari in copia hanno verificato il richiamo del compagno classico dopo il cambio di scena, compreso il rifiuto delle identità duplicate, e l’apertura degli attacchi della bestia senza ulteriori spese.

<a id="fase-t"></a>
## T · Estensione ai talenti

Questi due lotti estendono la soluzione alle opzioni collaterali dell’audit. Restano separati dalla chiusura delle 233 voci di classe e specie. Le 207 opzioni magiche si ripartiscono fra Iniziato alla Magia (73), Rudimenti da Artefice (73), Adepto Occulto (24), Contaminazione Fatata (20), Contaminazione Ombrosa (9), Alta Magia Drow (3), Magia degli Elfi dei Boschi (2), Teletrasporto Fatato, Telecinesi e Telepatia (una ciascuno).

### T1 · Opzioni magiche di talento · 207 opzioni

**File** `featCatalog.js`, `classFeatureCatalog.js`, `speciesInnateSpellCore.js`, `pcAttackFeatureSpellCore.js`.

**Prove** `featSpells.test.js`, `featChosenSpells.test.js`, `featBorrowedOptions.test.js`.

- [x] **Prima della modifica** — Per le 207 opzioni individuare almeno un profilo ammesso o documentare perché l’opzione non è selezionabile. Provare lo stesso incantesimo da talento, specie e classe.
- [x] **Intervento** — Estendere il percorso di A1–A6 alla fonte talento con ID proprio, caratteristica scelta e costi effettivi. Per Adepto Occulto mantenere i controlli delle suppliche e la riserva corretta.
- [x] **Verifica e commit T1** — Le opzioni non scelte restano assenti. Verificare limiti, recupero, identità della fonte e Annulla. Tenere il risultato separato dai 144 lanci di classe e specie.

**Esito** — Verificati 207 profili su 207 in dieci talenti, compreso lo stesso incantesimo da tre fonti. Nel VTT, chiusura senza addebiti, lancio e Annulla con ripristino dell’uso. Le verifiche di concorrenza emerse in revisione sono incluse nel collaudo di chiusura. Suite Owlbear 8730 superati e 35 saltati. Suite VTT 8738 superati e 27 saltati. Entrambe le build riuscite.

### T2 · Guaritore · 1 opzione

**File** `featCatalog.js`, `speciesHpTraitCore.js`, `pcAttackFeatureFormCore.js`, `classFeatureRuntime.js`.

**Prove** `featHealer.test.js`, `speciesHpTraitsIntegration.test.js`.

- [x] **Prima della modifica** — Verificare bersaglio a contatto, tiro, Dadi Vita letti o richiesti, eventuale limite per bersaglio e uso del kit secondo le regole già presenti.
- [x] **Intervento** — Estendere il modulo di C2 con hitDice e il calcolo già definito per Guaritore. Mantenere separata l’azione Stabilizzare.
- [x] **Verifica e commit T2** — Confrontare con la scheda a parità di tiro e bersaglio. Controllare che selezione annullata e bersaglio non idoneo lascino PF e risorse invariati.

**Esito** — Guaritore verificato su PG, mostro, autocura e bersaglio privo di Dadi Vita, con Annulla, bersaglio cambiato, fuori portata e PF temporanei concorrenti. Completati anche il controllo dei rinvii residui e le prove T1 dopo le conferme. Suite Owlbear 8738 superati e 35 saltati. Suite VTT 8746 superati e 27 saltati. Entrambe le build riuscite.

### Collaudo della fase T

- **T1.** Tutte le 207 opzioni hanno almeno un profilo selezionabile. Nessuna esclusa dal catalogo. Il test costruisce un PG per opzione, con il Patto della Catena o del Tomo dove pertinente. I prerequisiti segnalati da Adepto Occulto restano avvisi per il GM. Catene di Carceri e Scrittura Lontana indicano il vincolo sul bersaglio o sul firmatario.
- **Fonte e costo.** Le opzioni non scelte restano assenti. La fonte di Individuazione del Magico distingue Firbolg, Warlock e Rudimenti da Artefice. Quando è consentito anche il lancio ordinario con slot, questo resta in Incantesimi. Dopo le conferme il pannello ricontrolla talento, CD e riserve. La prova con Scudo sostituito da Allarme durante la conferma della reazione non applica il lancio.
- **T2.** Guaritore cura a contatto per 1d6 + 4 + Dadi Vita massimi del destinatario. Usa il livello del PG o la formula del mostro importato. Chiede i Dadi Vita solo se mancano. Senza selezione cura il PG stesso. Stabilizzare resta separato. Gli usi della borsa e il vincolo per riposo restano al tavolo come in scheda. Una cura conserva i PF temporanei ricevuti durante l’operazione, anche in autocura.
- **Registro.** Le 233 voci sono tutte presenti e distinte. I 165 rinvii comprendono 99 origini di specie e 45 di classe per 86 magie distinte. Le 68 osservazioni aggiuntive, le 207 opzioni magiche dei talenti e Guaritore sono conteggi separati. Il test `pcAttackSheetFallback.test.js` confronta il catalogo con 11 rinvii motivati, otto gestioni in scheda e tre configurazioni mancanti di B1 e A8. Nessun aggiornamento automatico della lista.
- **Integrazione.** Sulla copia locale basata su `b7682a27` il catalogo passa da 1.834 a 1.840 voci. Le sei nuove voci del Paladino sono fuori dal registro. La patch cumulativa combina Difesa Gloriosa con le reazioni e la seconda spinta, conserva il controllo del lancio del Paladino e richiede Punizione Divina solo per Punizione Ispiratrice, senza impedire il morso del Lucertoloide. Nella copia sono passati 921 test mirati per configurazione, le due build e 11 percorsi VTT. In quella prova il ramo principale e `ti.lock` non sono stati aggiornati.
- **Riproduzione.** Nelle copie di prova su Windows le suite usano il lanciatore `test-local-store.mjs` del ramo di sviluppo per rispettare il limite di lunghezza dei comandi. Per la prova del VTT compilare con `npm run build:vtt`, impostare `VTT_DIR` sulla radice del VTT ed eseguire `node scripts/probe-pc-attack-spells.mjs --feats` e `node scripts/probe-pc-attack-spells.mjs --hp --healer`. Vedere anche [Prove in stanza](../../PROVE_IN_STANZA.md#prove-console-attacchi).

### Integrazione su main

Il merge del 23 dicembre 2026 unisce i 38 commit da A1 a T2 (`e132c3fb`) con il ramo di sviluppo (`b7682a27`). Mantiene le aggiunte del Paladino, comprese Difesa Gloriosa e le verifiche di lancio. Il controllo dei danni da Punizione Divina riguarda Punizione Ispiratrice e lascia utilizzabili entrambe le versioni di Fauci Fameliche.

Sul risultato del merge sono passati 8.867 test per Owlbear (35 saltati) e 8.875 per il VTT (27 saltati), senza fallimenti. Entrambe le build sono riuscite in cartelle isolate. Nel VTT locale sono passati gli undici percorsi in Chrome headless. La prova di Sguardo delle Due Menti attende che nel menu compaia l’istanza rinnovata prima di terminarla. La pubblicazione e l’aggiornamento di `ti.lock` restano separati.

<a id="chiusura"></a>
## Chiusura e criteri di accettazione

Integrare questi controlli nell’ultimo commit della fase interessata e ripeterli alla chiusura del piano. Le conferme sullo stato finale sono distinte dai conteggi iniziali del registro.

- [x] **A6** — 99 origini di specie e 45 di classe aprono direttamente Incantesimi. La scheda non si apre lungo il percorso.
- [x] **A8** — I quattro casi A7–A8 mantengono le proprie alternative senza addebiti preliminari.
- [x] **B3 e C5** — Tutti i 165 ID originari hanno un percorso di gioco senza apertura obbligatoria della scheda quando i prerequisiti sono presenti. Incanalare con selezione vuota richiede una decisione esplicita. Le modifiche ai PF partono da un solo comando riconoscibile.
- [x] **D1–D2** — Coprire anche il limite combinato segnalato fuori dal CSV in `pcAttackExecution.js`. Per due spinte sullo stesso colpo, registrare il colpo una sola volta e offrire la seconda scelta di Adepto Telecinetico sulla mappa dopo la prima. Rileggere la posizione aggiornata. Consentire rinuncia alla seconda spinta senza ripetere attacco, costo o danni. Test in `test/pcAttackExecutionIntegration.test.js`. Contare questa prova come scenario combinato di D2, senza creare un altro ID.
- [x] **F2** — Le 68 osservazioni aggiuntive sono tutte provate. Verificare separatamente 2 rinvii testuali, 4 opzioni di lancio, 20 casi con dati specifici, 8 sulla mappa, 16 su evento, 10 azioni successive e 8 gestioni in scheda. Per queste ultime provare arrivo sulla voce esatta e ritorno senza perdita del contesto.
- [x] **T2** — Rendicontare a parte le 207 opzioni magiche e Guaritore. Provare le opzioni effettivamente selezionabili e indicare quelle escluse dal catalogo per prerequisiti. Non sommare i talenti ai 233 ID.
- [x] **Controllo finale** — Confrontare gli ID effettivi col registro, distinguendo eventuali nuove capacità. Aggiungere una prova che segnali ogni nuova voce che ricade su `kind: "sheet"` senza motivazione documentata. Controllare le azioni già dirette, i percorsi originali dalla scheda e dal tracker e il lancio delle magie dei mostri con ricarica. Nessun aggiornamento automatico della lista attesa.
- [x] **Rilascio** — Riportare gli esiti delle due suite, delle due build e della prova VTT. Annotare in `docs/PROVE_IN_STANZA.md` i percorsi verificati e quelli rimasti da provare nei due host. Nessuna pubblicazione implicita.

### Controllo ripetibile del registro

In PowerShell dalla radice di Take Initiative. I 68 includono anche le due righe di tipo Testo.

```powershell
$registro = Import-Csv -LiteralPath 'docs/superpowers/plans/2026-12-22-console-attacchi-capacita.csv' -Delimiter ';'
if ($registro.Count -ne 233 -or ($registro.FeatureId | Sort-Object -Unique).Count -ne 233) { throw 'ID mancanti o duplicati' }
if (($registro | Where-Object Tipo -eq 'Rinvio').Count -ne 165) { throw 'Rinvii diversi da 165' }
if (($registro | Where-Object Tipo -ne 'Rinvio').Count -ne 68) { throw 'Altri casi diversi da 68' }
if (($registro | Where-Object Gruppo -eq 'Incantesimi').Count -ne 144) { throw 'Lanci diversi da 144' }
if ($registro | Where-Object { $_.Lotto -notmatch '^(A[1-8]|B[1-9]|[CD][1-6]|E[1-4]|F[12])$' }) { throw 'Lotto non previsto' }
$registro | Group-Object Lotto | Sort-Object Name | Format-Table Name,Count
```
