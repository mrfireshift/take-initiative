# M0 · Audit del Monaco 2014

[Indice delle classi](README.md) · [Piano M0–M10](Completamento-Monaco.md) · [Piano comune](Piano-classi-2014.md)

Riferimento **`04e0cb65`** di Take Initiative. Regole della quinta edizione 2014. Il confronto include classe base, tre tradizioni del Manuale del Giocatore, tre di Xanathar, due di Tasha e le quattro opzioni di classe di Tasha. Esclude la revisione 2024, il materiale di prova, gli altri manuali e i talenti come voci autonome.

## Esito M10 · verifica dopo gli interventi

Il [piano di completamento](Completamento-Monaco.md) registra prove e scelte di gestione per ogni lotto. Le tabelle successive a questa sezione fotografano **M0**, comprese le lacune di allora.

| Fonte | Voci M10 | Meccanica | Ausilio | Scelta | Solo scheda |
|---|---:|---:|---:|---:|---:|
| PHB | 49 | 41 | 4 | 4 | 0 |
| Xanathar | 17 | 14 | 1 | 2 | 0 |
| Tasha · tradizioni | 13 | 10 | 3 | 0 | 0 |
| Totale sul perimetro di M0 | 79 | 65 | 8 | 6 | 0 |
| Tasha · opzioni aggiunte | 4 | 4 | 0 | 0 | 0 |
| **Catalogo attuale** | **83** | **69** | **8** | **6** | **0** |

Il passaggio da 22 a 65 meccaniche sullo stesso perimetro comprende le funzionalità documentate in M1–M9. Le quattro nuove voci sono Arma dedicata, Attacco alimentato dal ki, Guarigione rapida e Mira focalizzata. Restano opzionali. L’audit controlla tutti i livelli di ciascuna tradizione e restituisce per ogni riga la categoria, l’indicazione mostrata in scheda e i file pertinenti. I criteri delle espansioni sono in [monkCoverage.js](../../src/monkCoverage.js). Per il dettaglio eseguire `node scripts/audit-monk2014.mjs --json`.

Gli adattatori generici passano da 15 a 16 per gli stati e da 27 a 29 per le risorse. Le altre 38 voci comprendono controlli dedicati, scelte e interventi nelle console. I testi inclusi passano da 6 a 10. Gli ausili PHB riguardano lingua, invecchiamento, Sintonia e Forma del Fiume Fluente. Quelli delle espansioni riguardano strumenti e competenze del Maestro Ubriaco e della Misericordia, voce e prove sociali del Volto. Le due scelte in più sono raggruppamento e strumento del Kensei.

## Risultato iniziale M0

Il plugin presenta **79 voci su 79 dei database locali** e tutte le **8 tradizioni**. Mancano quattro privilegi opzionali di Tasha già a monte del catalogo. Il numero di voci dipende da come il progetto scompone i privilegi. Per esempio il Volto del Sé Astrale e i suoi tre benefici sono quattro righe. Le diverse modalità di Corpo Vuoto condividono una riga.

| Fonte | Voci | Tradizioni | Stato applicabile | Solo risorsa nella scheda | Senza comando dedicato in scheda | Testo incluso |
|---|---:|---:|---:|---:|---:|---:|
| PHB | 49 | 3 | 8 | 19 | 22 | 6 |
| Xanathar | 17 | 3 | 3 | 5 | 9 | 0 |
| Tasha | 13 | 2 | 4 | 3 | 6 | 0 |
| **Totale** | **79** | **8** | **15** | **27** | **37** | **6** |

Le tre colonne centrali descrivono gli adattatori della scheda (`condition`, `resource-only` o nessuno). I **42 comandi** coincidono con il [batch storico](../class-features/audits/MONACO_FASE2.md). Attacchi, reazioni e statistiche possono aggiungere effetti. Testo incluso significa descrizione restituita senza pacchetti privati. Il conteggio esclude le istruzioni brevi dei comandi e non misura la giocabilità.

### Copertura effettiva

| Gruppo | Voci | Meccanica | Ausilio | Scelta | Scheda |
|---|---:|---:|---:|---:|---:|
| PHB · base e azioni del ki | 22 | 7 | 4 | 2 | 9 |
| PHB · Mano Aperta | 4 | 3 | 0 | 0 | 1 |
| PHB · Ombra | 4 | 2 | 2 | 0 | 0 |
| PHB · Quattro Elementi | 19 | 1 | 15 | 2 | 1 |
| **PHB** | **49** | **13** | **21** | **4** | **11** |
| Xanathar | 17 | 4 | 4 | 1 | 8 |
| Tasha · tradizioni | 13 | 5 | 3 | 0 | 5 |
| **Tre fonti** | **79** | **22** | **28** | **5** | **24** |

Nelle tabelle **M** indica una meccanica osservabile, anche parziale, **A** un ausilio come una spesa o una proposta di reazione, **C** una scelta o un raggruppamento e **S** la sola scheda. Per il PHB si usa [phbCoverage](../../src/phbCoverage.js). Per le espansioni la valutazione è manuale e motivata riga per riga. I quattro opzionali assenti sono separati dai totali. Le lacune comprendono sia automatismi utili sia controlli che conviene lasciare al tavolo.

### Dove si rischia un risultato errato

- **Ki e lanci, M6–M7.** Le dodici magie delle discipline sono già nel catalogo. Nessuna delle dodici schede porta al lancio tramite `innateSpell`. Oggi è possibile spendere ki e poi lanciare separatamente. Si rischiano una seconda spesa in slot e due annullamenti. Lo stesso problema riguarda le quattro magie delle Arti dell’Ombra.
- **Attacchi, M3–M5.** Nella console esistono sei opzioni al colpo. Alcuni controlli si fermano alla mischia o a uno stato attivo. Il GM verifica se il colpo appartiene alla Raffica, è senz’armi o usa l’arma richiesta. Una manovra mostrata tra le scelte non prova che il colpo sia idoneo.
- **Sé Astrale, M9.** Il [catalogo delle reazioni](../../src/reactionTriggerCatalog.js) propone `deflect-energy` con le sole Braccia e indica anche il livello da monaco nella riduzione. Il [riscontro sul privilegio pubblicato](https://dnd5e.wikidot.com/monk:astral-self) richiede il Corpo con Braccia e Volto, e indica 1d10 + Saggezza, minimo 1. Con dado 4, Saggezza +3 e livello 11 il suggerimento porta a 18 invece di 7. È una discrepanza dell’indicazione e dei prerequisiti. L’importo effettivo viene inserito al tavolo. Verificare anche la forma risvegliata e confermare la formula sul manuale italiano prima della correzione.
- **Recuperi, M1 e M8.** Il profilo del ki contiene la condizione di meditazione sul riposo breve. La funzione `classFeatureResourceRefreshEvents` restituisce gli eventi e non verifica il tempo meditato. Il GM controlla il requisito per entrambi i riposi. Manca una gestione dedicata dei 4 ki all’iniziativa per Perfezione Interiore.

## Manuale del Giocatore · classe base

Le colonne ki riportano quanto la funzione attuale contabilizza direttamente. Il trattino indica che non è stato trovato un addebito diretto per quella riga. I costi da introdurre compaiono nell’ultima colonna. Il livello è quello da monaco.

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 1 | Arti Marziali | S | — | Il dado è già calcolato per Colpo Abile e Mano del Dolore. Manca la progressione sull’attacco base con le relative condizioni. | M1, M3 |
| 1 | Difesa Senza Armatura | S | — | Manca una proposta di CA basata su Des e Sag con verifica di armatura e scudo. | M2 |
| 2 | Ki | C | — | Raggruppa tre azioni. Riserva per livello di classe e recuperi disponibili. Verificare meditazione e CD. | M1 |
| 2 | Difesa Paziente | M | 1 | Schivata fino all’inizio del turno seguente. Verificare visibilità e cessazione. | M3 |
| 2 | Passo del Vento | M | 1 | Scatto o Disimpegno dalla console. Il raddoppio del salto è un promemoria. | M3 |
| 2 | Raffica di Colpi | A | 1 | Registra la spesa. Mancano il collegamento all’azione Attacco e il conteggio dei due colpi della Raffica. | M3 |
| 2 | Movimento Senza Armatura | S | — | Progressione nei dati. Verificare bonus effettivo, scudo, armatura e superfici dal 9°. | M2 |
| 3 | Tradizione Monastica | C | — | Sottoclasse nel profilo e filtro per livello. | M10 |
| 3 | Deviare Proiettili | A | — | Reazione con riduzione inserita. Verificare arma a distanza, mano libera e rilancio a 1 ki solo se catturato. | M4 |
| 4 | Aumento dei Punteggi di Caratteristica | S | — | Mancano le soglie guidate per il monaco e il controllo del punteggio di partenza. | M2 |
| 4 | Caduta Lenta | A | — | Reazione registrabile. Applicare la riduzione di 5 per livello al danno da caduta. | M4 |
| 5 | Attacco Extra | S | — | Manca il conteggio per azione con mancato cumulo multiclasse. | M3 |
| 5 | Colpo Stordente | M | 1 | In console, TS Cos e stato fino alla fine del turno successivo. Verificare costo anche su TS riuscito e tipo di attacco. | M4 |
| 6 | Colpi Ki Potenziati | A | — | Suggerimento di attacco magico. Verificare il superamento delle difese appropriate. | M4 |
| 7 | Elusione | M | — | Passiva sui danni con TS Des idoneo. Provare successo, fallimento e TS diversi. | M4 |
| 7 | Mente Lucida | S | — | Serve la scelta del singolo effetto di paura o charme da terminare. | M8 |
| 10 | Purezza del Corpo | M | — | Immunità ai danni da veleno e ad Avvelenato. Malattie da verificare al tavolo. | M8 |
| 13 | Lingua del Sole e della Luna | S | — | Comunicazione al tavolo. Rendere espliciti i limiti sulle lingue parlate. | M8 |
| 14 | Anima Adamantina | M | 1 | Competenze nei sei TS e spesa per il nuovo tiro. Verificare il fallimento e il secondo risultato. | M8 |
| 15 | Corpo Senza Tempo | S | — | Invecchiamento, cibo e acqua al tavolo. | M8 |
| 18 | Corpo Vuoto | M | 4 | Invisibilità e resistenze per 10 round, esclusa forza. Proiezione Astrale personale a 8 ki resta manuale. | M8 |
| 20 | Perfezione Interiore | S | — | Ripristino al tiro di iniziativa solo a riserva vuota. | M8 |

### Via della Mano Aperta

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Tecnica della Mano Aperta | M | — | In console tre opzioni con TS diversi o senza TS. La spinta è una nota. Il GM conferma la Raffica. | M5 |
| 6 | Integrità del Corpo | S | — | Manca la cura personale pari a 3 per livello con uso per riposo lungo. | M5 |
| 11 | Tranquillità | M | — | Stato di protezione. Verificare riposo, TS e interruzioni secondo Santuario. | M5 |
| 17 | Palmo Tremante | M | 3 | Vibrazioni e successiva risoluzione in console. Verificare colpo senz’armi, bersaglio unico, piano e durata in giorni. | M5 |

### Via dell’Ombra

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Arti dell'Ombra | A | 2 | Spesa unica generica. Collegare `darkness`, `darkvision`, `pass-without-trace`, `silence` e concedere separatamente `minor-illusion` gratis. | M6 |
| 6 | Passo dell'Ombra | M | — | Stato per il turno. Partenza, arrivo, illuminazione, movimento entro 18 m e primo attacco idoneo da verificare. | M6 |
| 11 | Manto di Ombre | M | — | Invisibilità. Provare attacco, lancio e luce intensa separatamente. | M6 |
| 17 | Opportunista | A | — | Reazione registrabile. Il GM verifica chi ha colpito e la distanza del bersaglio. | M6 |

### Via dei Quattro Elementi

[C1](../../src/classChoiceCore.js) segnala quantità errate e assenza di Sintonia prima del 6°. Si possono salvare deroghe. Le soglie 3/6/11/17 portano a 2/3/4/5 discipline totali. Nessun meccanismo dedicato dimostra che un cambio sia avvenuto al passaggio di livello corretto.

| Liv. | Voce | Tipo | Ki | Destinazione o limite | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Discepolo degli Elementi | C | — | Rimanda al gruppo delle discipline. | M7 |
| 3 | Discipline Elementali | C | — | Contenitore delle 17 opzioni. | M7 |
| 3 | Sintonia Elementale | S | — | Effetti minori da scegliere e descrivere al tavolo. | M7 |
| 3 | Colpo della Cenere Turbinante | A | 2 | `burning-hands` · 1° | M7 |
| 3 | Forma del Fiume Fluente | A | 1 | Acqua, ghiaccio e geometria al tavolo. | M7 |
| 3 | Frusta d’Acqua | A | 2 | Manca il flusso per ki extra, TS Des, danno e spostamento o Prono. | M7 |
| 3 | Pugno dei Quattro Tuoni | A | 2 | `thunderwave` · 1° | M7 |
| 3 | Pugno dell’Aria Inviolabile | A | 2 | Manca il flusso per ki extra, TS For, danno, spinta e Prono. | M7 |
| 3 | Spiriti della Burrasca Impetuosa | A | 2 | `gust-of-wind` · 2° | M7 |
| 3 | Zanne del Serpente di Fuoco | M | 1 | Attivazione per il turno e 1 ki facoltativo per 1d10 al colpo. Verificare portata, pugni e tipo del danno. | M7 |
| 6 | Gong della Sommità | A | 3 | `shatter` · 2° | M7 |
| 6 | Morsa del Vento del Nord | A | 3 | `hold-person` · 2° | M7 |
| 11 | Cavalcare il Vento | A | 4 | `fly` · 3°, solo sé | M7 |
| 11 | Fiamme della Fenice | A | 4 | `fireball` · 3° | M7 |
| 11 | Postura della Nebbia | A | 4 | `gaseous-form` · 3°, solo sé | M7 |
| 17 | Difesa della Montagna Eterna | A | 5 | `stoneskin` · 4°, solo sé | M7 |
| 17 | Fiume della Fiamma Famelica | A | 5 | `wall-of-fire` · 4° | M7 |
| 17 | Onda della Terra Tumultuosa | A | 6 | `wall-of-stone` · 5° | M7 |
| 17 | Soffio dell’Inverno | A | 6 | `cone-of-cold` · 5° | M7 |

I 12 identificativi indicano **destinazioni verificate nel catalogo**, da collegare in M7. Il costo è proprio della disciplina. Per esempio, le prime due magie di 1° e Raffica di Vento di 2° costano tutte 2 ki. Non ricavare il costo dal solo livello della magia.

## Xanathar · tre tradizioni

### Via del Maestro Ubriaco

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Competenze Bonus | S | — | Verificare Intrattenere e strumenti da mescitore senza duplicazioni. | M9 |
| 3 | Tecnica dell'Ubriaco | M | — | Stato di Disimpegno e +3 m fino a fine turno. Collegare l’innesco alla Raffica. | M9 |
| 6 | Andatura Ondeggiante | A | 1 | Proposta dopo colpo in mischia mancato. Separare rialzarsi a costo ridotto dal deviare il colpo. | M9 |
| 11 | Fortuna dell'Ubriacone | A | 2 | Spesa presente. Collegare al singolo tiro con svantaggio. | M9 |
| 17 | Frenesia Intossicata | S | — | Mancano gli attacchi aggiuntivi della Raffica contro bersagli distinti. | M9 |

### Via del Kensei

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Cammino del Kensei | C | — | Raggruppa quattro benefici. Non vanno trattati come alternative esclusive. | M9 |
| 3 | Armi da Kensei | S | — | Conservare i tipi di arma scelti e le aggiunte successive. | M9 |
| 3 | Parata Agile | M | — | Stato di +2 CA. Verificare colpo senz’armi, arma impugnata e CA applicata. | M9 |
| 3 | Tiro del Kensei | M | — | Stato per il turno. Verificare il d4 sugli attacchi a distanza idonei. | M9 |
| 3 | Via del Pennello | S | — | Scelta degli strumenti da salvare o annotare. | M9 |
| 6 | Tutt'Uno con la Lama | M | 1 | Colpo Abile usa il dado di Arti Marziali con limite per turno. Il suggerimento di arma magica non identifica da solo un’arma da kensei. | M9 |
| 11 | Affilare la Lama | S | — | Il dato ammette costo variabile. Nessun comando pronto per scegliere 1–3 ki, vincolare un’arma e far scadere il bonus. | M9 |
| 17 | Precisione Infallibile | S | — | Ritiro di un attacco mancato con arma idonea da seguire per turno. | M9 |

### Via dell’Anima Solare

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Dardo del Sole Radioso | A | 1 | Il contatore riguarda la coppia aggiuntiva. Separare il dardo base gratuito, gittata, tipo radioso e dado. | M9 |
| 6 | Colpo dell'Onda Incandescente | A | 2 | Solo costo base. Collegare Mani Brucianti dopo Attacco, con potenziamento e limite proprio. | M9 |
| 11 | Esplosione Solare Incandescente | S | — | Separare l’area gratuita dagli incrementi a pagamento e risolvere i TS. | M9 |
| 17 | Scudo Solare | S | — | Luce e risposta al colpo in mischia da trattare separatamente. | M9 |

## Tasha · due tradizioni e quattro privilegi opzionali

### Via della Misericordia

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Strumenti di Misericordia | S | — | Verificare competenze, strumenti e scelta narrativa della maschera. | M9 |
| 3 | Mano Guaritrice | A | 1 | La cura passa oggi dai PF manuali. Distinguere l’azione dal colpo sostituito nella Raffica. | M9 |
| 3 | Mano del Dolore | M | 1 | Dado di Arti Marziali + Sag, danno necrotico e limite per turno. Verificare pugno e gratuità dal livello 11 nella Raffica. | M9 |
| 6 | Tocco del Medico | M | — | Stato Avvelenato associato al ramo offensivo. Manca la scelta della malattia o condizione da rimuovere con la cura. | M9 |
| 11 | Raffica di Guarigione e Dolore | S | — | Verificare sostituzioni e gratuità per evitare doppi addebiti. | M9 |
| 17 | Mano della Misericordia Suprema | A | 5 | Spende anche un uso per riposo lungo. Conferma del GM per morte, tempo trascorso, ritorno in vita e condizioni. | M9 |

### Via del Sé Astrale

| Liv. | Voce | Tipo | Ki | Supporto e controllo residuo | Lotto |
|---:|---|:---:|---:|---|---|
| 3 | Braccia del Sé Astrale | M | 1 | Stato per 100 round. Verificare area iniziale, TS, portata, danno da forza e uso di Sag. | M9 |
| 6 | Volto del Sé Astrale | M | 1 | Stato per 100 round. Anche se evocato con le Braccia mantiene il suo costo. | M9 |
| 6 | Parola dello Spirito | S | — | Indicazione nel testo del Volto. Gestione della voce al tavolo. | M9 |
| 6 | Saggezza dello Spirito | S | — | Beneficio ricordato dal Volto. Vantaggio sulle due prove da verificare. | M9 |
| 6 | Vista Astrale | S | — | Il Volto ricorda la vista a 36 m. Verificare oscurità magica e ripristino della visione. | M9 |
| 11 | Corpo del Sé Astrale | A | — | Proposta di reazione sui tipi di danno pertinenti. Riesaminare prerequisiti e formula come indicato sopra, oltre al danno extra del pugno. | M9 |
| 17 | Sé Astrale Risvegliato | M | 5 | Stato per 100 round. Verificare +2 CA, tre attacchi idonei e benefici inclusi senza pagare di nuovo Braccia e Volto. | M9 |

### Opzioni di classe assenti

Nel JSON di Tasha sono presenti 10 privilegi e 3 opzioni delle due tradizioni. La ricerca nel catalogo compilato e nei percorsi di esecuzione non ha individuato le seguenti quattro voci. I nomi inglesi evitano di attribuire traduzioni non verificate all’edizione italiana. Tutte le opzioni richiedono abilitazione indipendente del GM.

| Liv. | Nome di riferimento | Effetto da rappresentare | Lotto |
|---:|---|---|---|
| 2 | Dedicated Weapon | Arma idonea designata al riposo, competenza e revoca della scelta precedente. | M9 |
| 3 | Ki-Fueled Attack | Dopo una spesa di ki nell’azione del proprio turno, un attacco bonus idoneo. | M9 |
| 4 | Quickened Healing | Azione, 2 ki, cura personale con dado di Arti Marziali e competenza complessiva. | M9 |
| 5 | Focused Aim | Dopo il mancato, 1–3 ki per +2 per punto al tiro. Aggiornare l’esito prima dei danni. | M9 |

## Due casi riprodotti nel VTT

Prova con Chrome headless, su un server locale isolato con schede sintetiche. Nessun pacchetto privato. Gli esiti fotografano il comportamento iniziale da confrontare dopo M7.

| Profilo | Procedura | Esito osservato |
|---|---|---|
| Monaco 3 / Mago 8 · Quattro Elementi | In Modifica → Capacità selezionare Pugno dei Quattro Tuoni e Frusta d’Acqua. Aggiungere Sintonia e togliere Frusta. | A 2/2 avviso di Sintonia mancante. A 3/2 avviso di eccesso. Tornando a 2/2 nessun avviso. Fiamme della Fenice non compare, anche con livello totale 11. |
| Monaco 11 / Mago 1 · Quattro Elementi | Partire con 11 ki e quattro discipline, fra cui Fiamme della Fenice. Nella scheda della disciplina premere Conferma consumo. | La riserva scende a 7/11 e nessuno slot viene speso. Non è presente Lancia e non si apre il pannello di Palla di Fuoco. Per il lancio occorre un secondo passaggio manuale. |

## Verifiche e riproducibilità

Dalla radice di Take Initiative, con Node 24, eseguire

```powershell
node scripts/audit-monk2014.mjs
node scripts/audit-monk2014.mjs --json
node scripts/audit-phb2014.mjs
node --experimental-test-module-mocks --test test/monkAudit.test.js test/monkFeatureRuntime.test.js test/classChoiceCore.test.js test/pcAttackActivations.test.js test/pcAttackTurnActionVia.test.js test/damageReactions.test.js
```

- [Audit eseguibile](../../scripts/audit-monk2014.mjs) e [prove M0](../../test/monkAudit.test.js). Confrontano i tre database in [data/class-features](../../data/class-features/) con il catalogo. Controllano identificativi, nomi, primo livello, collegamento delle opzioni, otto tradizioni, disponibilità in 160 profili e progressione del ki e del dado anche per 19 profili multiclasse. Evidenziano le aggiunte esterne ai JSON. Il controllo dei 12 incantesimi verifica identità e livello di destinazione. Gli altri cinque poteri dei Quattro Elementi non sono lanci.
- [Scheda](../../src/classFeatureCatalog.js), [risorse](../../src/classFeatureCore.js), [esecuzione](../../src/classFeatureRuntime.js) e [statistiche](../../src/characterDerivedStatsCore.js). Verificare i percorsi effettivi anche quando l’adattatore è assente. I [test storici](../../test/monkFeatureRuntime.test.js) descrivono il batch originale. Quando un adattatore cambia, sostituire l’aspettativa sul vecchio stato con una prova del comportamento nuovo.
- [Attacchi](../../src/pcAttackActivationCatalog.js), [risoluzione](../../src/pcAttackCore.js), [azioni di turno](../../src/pcAttackTurnActionViaCore.js), [candidati alle reazioni](../../src/reactionCandidatesCore.js) e [danni](../../test/damageReactions.test.js). Il suggerimento dell’azione, la modifica dei dati e l’animazione sono verifiche distinte.
- Le soglie di disponibilità vengono controllate contro i metadati delle voci. Il confronto non prova l’esattezza di ogni dato del manuale, la completezza di tutti i testi, la geometria dei bersagli o il funzionamento in una stanza reale.

## Fonti e limiti

Per la classe base e la Mano Aperta si usano le [regole ufficiali 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Monk). Gli indici ufficiali di [Xanathar](https://www.dndbeyond.com/sources/dnd/xgte) e [Tasha](https://www.dndbeyond.com/sources/dnd/tcoe) confermano le tradizioni. Per le regole non visibili negli indici sono stati consultati come riscontri secondari le [opzioni di classe](https://dnd5e.wikidot.com/monk), [Ombra](https://dnd5e.wikidot.com/monk:shadow), [Quattro Elementi](https://dnd5e.wikidot.com/monk:four-elements) e [discipline](https://dnd5e.wikidot.com/monk:four-elements:disciplines), [Maestro Ubriaco](https://dnd5e.wikidot.com/monk:drunken-master), [Kensei](https://dnd5e.wikidot.com/monk:kensei), [Anima Solare](https://dnd5e.wikidot.com/monk:sun-soul), [Misericordia](https://dnd5e.wikidot.com/monk:mercy) e [Sé Astrale](https://dnd5e.wikidot.com/monk:astral-self).

Le pagine e i nomi italiani del catalogo sono quelli dei dati locali. Prima di correggere le formule controverse e pubblicare nomi ufficiali mancanti, confrontare i passaggi interessati con l’edizione italiana. L’audit non incorpora testi dei manuali o dei pacchetti privati.
