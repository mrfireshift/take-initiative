# Riferimento delle funzioni

## Matrice GM/player

| Funzione | GM | Player |
| --- | --- | --- |
| Vedere ordine, round e turno attivo | Sì | Sì |
| Toolbar Incontro/Tracker | Sì | No |
| Modificare HP, condizioni e incantesimi | Sì | No |
| Usare azioni rapide delle card | Sì | No |
| Vedere reminder di turno, TS ed effetti | Sì | Sì |
| Gestire il registro degli incantesimi attivi | Sì | No |
| Vedere HP dei PG | Sì | Sì |
| Vedere HP degli alleati | Sì | Sì nell'estesa; nascosti nella compatta |
| Vedere HP di neutrali/nemici | Sì | No |
| Console HP rapida | Sì | No |
| Creare/stilizzare aree AoE | Sì | No |
| Vedere aree persistenti | Sì | Sì |
| Creare e gestire clock | Sì | No |
| Vedere clock dichiarati visibili | Sì | Sì |
| Impostare quota | Sì | Sì, sui PG |
| Usare Distanza 3D | Sì | Sì |
| Aprire Enciclopedia DM | Sì | No |
| Configurare il registry automatico delle fazioni | Sì | No |
| Vedere capacità e reminder configurati | Sì | Sì |
| Configurare, attivare e terminare capacità | Sì | No |

## Condizioni predefinite

Il catalogo comprende:

- Accecato
- Affascinato
- Afferrato
- Assordato
- Avvelenato
- Incapacitato
- Invisibile
- Paralizzato
- Pietrificato
- Privo di sensi
- Prono
- Spaventato
- Stordito
- Trattenuto
- Indebolimento
- Ira
- Giuramento di Inimicizia

L'indebolimento è riconosciuto dal catalogo ma viene modificato dalla scheda personaggio, non dal selettore generico. È inoltre possibile definire condizioni personalizzate.

### Modalità di scadenza

| Modalità | Comportamento |
| --- | --- |
| Manuale | Resta attiva finché il GM non la rimuove. |
| Round | Scade dopo il numero di round indicato. |
| Inizio turno | Scade all'inizio del turno dell'attore associato. |
| Fine turno | Scade alla fine del turno dell'attore associato. |
| Concentrazione | Termina quando viene interrotta la concentrazione collegata. |

## Interazioni condizioni/velocità

Modalità risolte: camminare, volare, nuotare e scalare. La velocità di
camminata viene dalla scheda; le altre modalità devono essere concesse o
copiate da un effetto.

| Condizione | Effetto automatico |
| --- | --- |
| Afferrato | Velocità 0 |
| Trattenuto | Velocità 0 |
| Paralizzato | Velocità 0 |
| Pietrificato | Velocità 0 |
| Stordito | Velocità 0 |
| Privo di sensi | Velocità 0 |
| Indebolimento 2–4 | Velocità dimezzata, caselle arrotondate per difetto |
| Indebolimento 5 | Velocità 0 |
| Prono | Rialzarsi costa metà movimento; movimento prono ×2 |

Le zone possono aggiungere un moltiplicatore di costo, per esempio `×2` per il
terreno difficile. Più costi dichiarativi usano il valore più alto; il costo
direzionale di Folata di Vento non è ancora incluso.

## Console HP rapida

| Modalità | Risultato |
| --- | --- |
| Danno | Sottrae HP dopo l'applicazione del fattore. |
| Cura | Aggiunge HP senza superare `hpMax`. |
| HP temp. | Imposta gli HP temporanei secondo la logica del modulo. |

Fattori per bersaglio: `×2`, `1`, `½`, `¼`. L'anteprima mostra valore precedente, valore successivo e variazione prima della conferma.

## Fazioni e filtri

Condizioni, Incantesimi e Console HP condividono la stessa logica:

- ricerca testuale per nome;
- toggle indipendenti PG, Alleati, Neutrali e Nemici;
- nessun toggle attivo equivale a nessun filtro di fazione;
- più toggle attivi producono l'unione delle categorie;
- la selezione della lista è sincronizzata con la selezione sulla mappa.

## Incantesimi

### Composizione del catalogo

| Provenienza | Definizioni |
| --- | ---: |
| Base SRD 5.1 | 319 |
| Xanathar | 95 |
| Tasha | 20 |
| Integrazioni PHB 2014 | 41 |
| Alias legacy | 2 |
| **Totale runtime** | **477** |

Il pannello unificato espone tutte le 477 voci: 361 provengono dalle opzioni
trackable, 63 soltanto dalla console ad area e 53 sono incantesimi di cui il
plugin registra soltanto il lancio, con il suo slot. Il catalogo comprende inoltre 163 regole di area per 145 incantesimi
distinti, 108 definizioni con `saveAutomation` e 52 definizioni con azioni
attive esposte dal contratto unificato. La presenza di una
geometria non implica che ogni clausola RAW dell'incantesimo sia già
automatizzata.

### Registro e ciclo di vita

| Funzione | Comportamento |
| --- | --- |
| Registro globale | Aggrega le istanze create da Incantesimi e dalla Console effetti ad area. |
| Durata | Avanza con round e turni secondo la definizione. |
| Concentrazione | Vive sul caster e collega spell, effetti figli, zone e aure. |
| Fine naturale | Termina l'istanza e ripulisce gli elementi collegati. |
| Interruzione | Esegue la stessa pulizia quando viene rimossa la concentrazione. |
| Preparazione | Conserva l'istanza sul caster e la risolve in seguito sui bersagli scelti. |
| Azione attiva | Applica una fase successiva senza ricreare l'incantesimo. |

### Reminder di tiro salvezza

| Regola | Comportamento |
| --- | --- |
| Timing | Etichetta esplicita **INIZIO TURNO** o **FINE TURNO**. |
| Identità | Mostra token, effetto e nome del caster. |
| CD | Legge la CD dalla scheda del caster, se disponibile. |
| Concorrenti | Più reminder nello stesso momento vengono aggregati. |
| Navigazione | Il nuovo turno sostituisce il reminder precedente. |
| Nessun evento | Se il nuovo attore non è coinvolto, il reminder scompare. |
| Esito | Il GM tira al tavolo e dichiara Superato o Fallito. |
| Risoluzione | Solo i reminder con `resolution` strutturata espongono i controlli al GM. |
| Conseguenze | Danni, condizioni ed effetti sono applicati dal coordinatore esistente in una sola operazione. |
| Player | Vede il reminder, ma non pulsanti, input o controlli di regia. |
| Idempotenza | Il comando usa l'ID di attivazione e un marker scoped nei metadata del token. |

### Contratto di risoluzione

Un reminder risolvibile trasporta una descrizione JSON serializzabile con
target, sorgente, caratteristica/CD, esiti `passed`, `failed` e `immune`,
azioni su condizioni, spell o concentrazione e una regola danni `full`, `half`
o `zero`. Le condizioni vengono applicate solo quando sono dichiarate dal
catalogo; le etichette descrittive non vengono interpretate come script.

Il successo può rimuovere una condizione o terminare l'effetto indicato. Il
fallimento mantiene l'effetto oppure applica la condizione modellata. L'esito
immune non applica danni né condizioni. Il risultato dei dadi viene inserito
dal GM una sola volta e la metà usa arrotondamento per difetto.

La mutazione unificata passa da metadata key-scoped e dal coordinatore effetti,
quindi la History contiene una sola entry comprensiva di HP, condizioni,
spell/concentrazione e marker. Undo ripristina l'intera entry; la stessa entry
produce un evento `reminder-resolution` nel Combat Log. Se scena, target,
sorgente o attivazione non sono più correnti, il comando è rifiutato senza
History e il reminder resta chiudibile.

### Eventi delle zone

| Evento | Uso |
| --- | --- |
| `cast` | Effetti informativi o immediati al posizionamento. |
| `enter` | Prima entrata valida nella zona. |
| `move` | Movimento all'interno o attivazione per spostamento. |
| `leave` | Attraversamento o uscita dalla geometria. |
| `turn-start` | Permanenza nella zona all'inizio del proprio turno. |
| `turn-end` | Permanenza nella zona alla fine del proprio turno. |

Ogni trigger può essere un semplice reminder, un tiro salvezza oppure un
effetto condizionato da condizioni già presenti. Il sistema mantiene separati
i trigger concorrenti dello stesso incantesimo.

### Esempi di azioni attive

La tabella è rappresentativa: il contratto unificato espone attualmente azioni
attive per 26 definizioni.

| Incantesimo | Azioni |
| --- | --- |
| Controllare Acqua | Vortice, Inondazione, Devia corrente, Separa acque |
| Sguardo penetrante | Superato, Sonno, Panico, Nausea |
| Riscaldare il metallo | Ripeti calore |
| Collera della Natura | Liane Trattenuto, Rocce Prono |
| Colpo dello Zefiro | Usa colpo |
| Controllare Venti | Folate, Discendente, Ascendente, Sospendi venti |
| Investitura del Ghiaccio | Cono gelido |

Il dettaglio del catalogo, dei casi speciali e della copertura residua è in
[Incantesimi, zone e reminder](INCANTESIMI_E_ZONE.md).

## Fazioni automatiche

Il configuratore GM salva nella room le associazioni tra fazione e asset dei
token. La chiave preferita è l'URL canonico dell'immagine; il nome normalizzato
è un fallback. **Aggiungi attori** usa il registry per i token riconosciuti e
lascia al GM i casi ambigui o sconosciuti. Un reset del registry non modifica
le fazioni già presenti nei metadata dei token.

## Capacità di classe

La card può contenere una build fino a quattro classi, con livelli 1–20 e
sottoclassi. Il catalogo runtime contiene 860 record, 105 pool di risorse, 267
capacità `implemented` e 593 voci `not-automated`. Le prime sono attivabili dal
GM; le seconde restano descrittive o manuali. Le capacità pronte possono usare
risorse, creare condizioni persistenti o proiettare aure, ma tiri, scelte ed
esiti non deterministici restano conferme del GM. Il riferimento completo è in
[Capacità di classe](CAPACITA_CLASSE.md).

## Azioni rapide

| Proprietà | Valori |
| --- | --- |
| Massimo per profilo | 12 |
| Tipi | Incantesimo, condizione, capacità di classe supportata |
| Bersaglio | Caster oppure selezione |
| Workflow spell | Fast path diretto quando completo; altrimenti Pannello Incantesimi o Console effetti ad area |
| Scadenza condizione | Manuale, round, inizio turno, fine turno |
| Persistenza | Profilo della card tra scene |

Un'azione sul caster o su un solo bersaglio può essere eseguita direttamente.
Inoltre, una spell con TS iniziale, targeting discreto e nessun input
aggiuntivo irrisolto può eseguire direttamente il ramo `failed` per tutti i
bersagli selezionati. Placement, varianti, contesto, danno, active action e
altri input necessari mantengono il fallback al pannello corretto con i dati
precompilati.

## Risorse boss

| Modalità | Metadata principali | Effetto nell'ordine |
| --- | --- | --- |
| Leggendario | azioni e resistenze, ciascuna con `current` e `max` | Card boss con due contatori |
| Paragon | numero di azioni/turni | Più voci virtuali per lo stesso token |
| Epic | flag epic e iniziativa 20 | Azioni epiche virtuali nell'ordine |

Le tre modalità sono mutuamente esclusive.

## Clock

| Proprietà | Valori |
| --- | --- |
| Segmenti | 4, 6, 8, 12 |
| Valore | da 0 al numero di segmenti |
| Visibilità | tutti oppure solo GM |
| Colori | rosso, ambra, verde, azzurro, viola, rosa |
| Operazioni | crea, rinomina, ±1, azzera, riordina, elimina |

## Distanza 3D

Il calcolo usa:

```text
distanza_3D = sqrt(distanza_planare² + dislivello²)
```

La distanza planare non è centro-centro: viene calcolata tra le caselle occupate più vicine. La misura risultante è espressa nelle unità della scena e presentata anche in caselle D&D.

## Aree di effetto

| Forma | Misura mostrata | Regola di inclusione |
| --- | --- | --- |
| Cerchio | raggio | Centro della casella entro il raggio (circa metà coperta, Guida del DM) |
| Quadrato | lato | Caselle comprese nel quadrato |
| Cono | lunghezza | Sagoma oltre il 15% della casella, dalla mediana del lato; rotazione libera |
| Linea | lunghezza | Centro della casella nella fascia, dalla prima casella alla lunghezza esclusa |
| Rettangolo | lunghezza × larghezza | Soglia prossima al 50% per le geometrie spell dedicate |

La selezione considera l'intersezione tra l'area e l'ingombro del token, inclusi i token grandi. Ogni area persistente conserva geometria e stile nei propri metadata.

Le aree generiche possono essere usate soltanto per selezionare bersagli. Le
zone e le aure degli incantesimi aggiungono invece appartenenza, terreno
difficile, trigger turnali, attraversamento e pulizia legata all'istanza.

## Enciclopedia DM

La apre solo il GM, dallo strumento **Enciclopedia DM**. Ha tre schede:

| Scheda | Contenuto | Fonte | Caricamento |
| --- | --- | --- | --- |
| Condizioni | Le 15 condizioni dell'Appendice A più Ira | `src/referenceData.js` | all'apertura |
| Incantesimi | Il catalogo del tracker con il testo italiano, dove c'è | `src/spells-srd.js`, `src/spell-reference-it.json` | alla prima apertura della scheda |
| Regole | 243 voci SRD in 7 argomenti, con 24 tabelle | `src/rules-reference-it.json` | alla prima apertura della scheda |

La scheda Regole mostra gli argomenti come un albero (argomento › sezione › voce)
e, durante una ricerca, la lista dei risultati con il percorso di ognuno. La
ricerca (`src/rulesReferenceCore.js`) parte 120 ms dopo l'ultimo tasto, vuole
tutte le parole e mette prima nome esatto, inizio del nome, nome, alias,
percorso e infine testo; mostra al massimo 60 risultati. Una voce mostra
percorso, etichetta **Regola opzionale**, testo e tabelle, **Vedi anche** verso
altre regole o condizioni (con **‹ Indietro**) e la pagina dell'SRD.

`openReferencePopover({ tab, entry })` apre l'Enciclopedia su una scheda: per
Condizioni e Incantesimi `entry` è il testo cercato, per Regole è l'id della
voce (per esempio `lottare`).

Il compendio si rigenera dal PDF SRD italiano estratto con `pdftotext`:
`npm run generate:rules-reference -- --pdf-text=srd-it.txt`. Il contenuto si
cambia nell'indice scritto a mano `scripts/srd-rules-outline-it.json` (titoli,
alias, rimandi, parti escluse, tabelle ricostruite), mai nel JSON generato. Nel
bundle entra solo testo SRD 5.1; il piano è in
[PIANO_COMPENDIO_REGOLE_FASE_1.md](PIANO_COMPENDIO_REGOLE_FASE_1.md).

### Pacchetti privati

I testi dei manuali che non sono nell'SRD non stanno né nel bundle né nel repo
([fase 2](PIANO_COMPENDIO_REGOLE_FASE_2.md)). I cataloghi tengono la meccanica;
il testo arriva da un pacchetto che il GM importa nel pannello **Pacchetti**
dell'Enciclopedia.

| Pezzo | Dove |
| --- | --- |
| Formato, validazione, unione delle regole con l'SRD | `src/privatePackCore.js` |
| Archivio nel browser (IndexedDB `…private-packs`, sessione senza IndexedDB) | `src/privatePackStore.js` |
| Testo di incantesimi, capacità e tabelle dai pacchetti | `src/spellbookCatalog.js`, `src/classFeatureDescriptions.js` |
| Cartella privata (`TAKE_INITIATIVE_PRIVATE_DIR`, di default `L:/Dungeons & Dragons/Take Initiative`) | `scripts/privateSources.mjs` |
| Regole di un manuale privato (indice scritto a mano, correzioni OCR, tabelle ricostruite) | `scripts/generate-private-rules.mjs` |
| Costruzione dei pacchetti | `scripts/build-private-packs.mjs` |
| Ricerca dei testi privati nel repo e in una build | `scripts/check-private-texts.mjs` |

Un pacchetto è un JSON `{ format: "take-initiative/private-pack", schemaVersion:
1, id, title, badge, rules?, spells?, classFeatures?, classFeatureTables? }`,
uno per manuale (`phb2014`, `dmg2014`, `xanathar`, `tasha`, `ranger-revised`).
Una voce di regole di un pacchetto non sostituisce mai una voce SRD con lo
stesso id. Nella scheda Regole il filtro per fonte (`rulesSourceCounts`,
`filterRulesCatalogBySource`) ricostruisce indice e albero senza le fonti
nascoste; le fonti nascoste si salvano in `localStorage` del browser, e un
argomento senza voci visibili sparisce dall'albero. Un incantesimo non SRD porta in `italianReference` solo i fatti e
`privateSource`/`privateTextId`; una capacità resta con il testo nel repo solo
se il testo è SRD.

Le regole di un manuale si costruiscono come il compendio SRD: il testo del PDF
(`sorgenti/regole/<manuale>.txt`, da `pdftotext`) è tagliato ai titoli
dell'indice `sorgenti/regole/<manuale>-indice.json`, che dichiara anche il
piè di pagina, lo scarto tra pagine del PDF e del libro, il prefisso degli id
(`xge-`), le correzioni degli errori di OCR (espressioni regolari, che possono
anche dividere una riga) e le intestazioni delle tabelle da ricostruire dalle
celle (`autoTables`: due colonne una cella per riga, come "Attività / CD", o
tabelle a dado con l'intestazione su una riga, come "d100 Effetto") o da
sostituire alle righe che le spezzano (`tables`). Le `tables` dei manuali privati
sono scritte da `sorgenti/regole/<manuale>-tabelle.cjs` con gli strumenti di
`tabelle.cjs`:

- le tabelle a dado le cui righe il PDF incolla in un'unica riga ("Codardo; …
  2 Avido; …") si trovano da sole, prendendo i numeri di riga solo in sequenza;
- per le altre il file indica la riga d'inizio e di fine e le righe della
  tabella, ricavate dal testo con un parser o scritte a mano.

Il generatore controlla che le celle abbiano le stesse parole delle righe che
sostituiscono. Fa eccezione una tabella `transcribed`, trascritta
dall'immagine della pagina perché l'OCR ne ha rovinato le celle ("lo" per 1°).
Prima,
`scripts/repair-ocr-text.mjs` ripara gli errori dell'OCR nel testo
(`<manuale>-pdf.txt` → `<manuale>.txt`) e scrive ogni riparazione in
`<manuale>-riparazioni.txt`, da rileggere. Nell'ordine:

- toglie gli spazi intorno all'apostrofo e dentro le preposizioni articolate
  ("dell 'esperienza", "a ll'inizio", "a i giocatori");
- unisce i frammenti vicini, anche a cavallo di due righe, che insieme formano
  una parola nota ("d ivertono", "pe" / "rsonaggio");
- corregge le lettere scambiate ("nemnici", "egii", "LiveJlo");
- separa due parole incollate ("lepergamene", "delFuoco").

Le parole note vengono da tre fonti: l'elenco di parole del modello italiano di
Tesseract (`tessdata/ita-words.txt` nella cartella privata, estratto con
`combine_tessdata -u` e `dawg2wordlist`), i testi SRD e i testi privati di
incantesimi e capacità. L'elenco di Tesseract contiene anche parole straniere,
pezzi di parole e parole incollate. Per questo conta solo le parole che finiscono
in vocale e cominciano come una parola italiana. Non unisce mai due parole vere
se una è un articolo o una preposizione ("lo stregone", "con i"), né pezzi di
maiuscolo e minuscolo ("Medio Evo"). Non cambia la prima lettera dei nomi
propri. Gli scambi tipici di Tesseract (t o f letti al posto di l) valgono solo
con `--tesseract`: sul livello di testo dei PDF di Xanathar e Tasha
cambierebbero parole giuste ("partano" in "parlano").

Il PDF italiano del Manuale del Giocatore ha un livello di testo illeggibile:
il suo testo viene dall'OCR. Le pagine si rasterizzano con l'API PDF di Windows
e si leggono con Tesseract e il modello italiano (`tessdata/ita.traineddata`
nella cartella privata), una colonna alla volta, tagliando sulla canalina
centrale, così le tabelle a destra non si mescolano al testo a sinistra.
`sorgenti/regole/join-phb.cjs` mette insieme le pagine (`phb2014-ocr.txt`) e
`phb2014-pulizia.cjs` pulisce il risultato (`phb2014-ocr.txt` →
`phb2014-pdf.txt`): toglie piè di pagina, filigrana e le righe lette nelle
illustrazioni, e ricostruisce elenchi puntati e frasi spezzate. Poi
`repair:ocr` con `--tesseract` corregge le lettere scambiate (`phb2014.txt`). Le
correzioni si scrivono come espressioni regolari in `phb2014-correzioni.cjs`,
che produce il JSON letto dall'indice, e `phb2014-bozza-indice.cjs` scrive
l'indice dai titoli in maiuscolo. L'indice copre solo le parti che il
compendio SRD non ha: dettagli e caratteristiche personali, i 13 background,
equipaggiamento di partenza, taglie, stile di vita e oggetti insoliti, i talenti
e le parti non SRD dei capitoli 7–9 (attività durante il viaggio, interazioni
sociali, griglia, descrizione dei danni).

La Guida del DM (`dmg2014`) segue la stessa strada: `join-dmg.cjs`,
`dmg2014-pulizia.cjs` (che tiene anche le righe di soli numeri delle tabelle,
come "1° 25 50 75 100"), `repair:ocr` con `--tesseract`,
`dmg2014-correzioni.cjs` e `dmg2014-bozza-indice.cjs`. L'indice copre la
creazione degli incontri e gli incontri casuali (cap. 3), gli ambienti
d'avventura senza le trappole (cap. 5), il tempo tra le avventure (cap. 6),
le regole del tavolo, il combattimento, gli inseguimenti e l'equipaggiamento
d'assedio (cap. 8) e il laboratorio del DM (cap. 9), in quattro argomenti:
Strumenti del DM, Avventura, Combattimento e il nuovo **Regole opzionali**.
Le voci che il compendio SRD ha già (la follia) restano fuori. Delle tabelle,
quelle a dado si trovano da sole (anche "d12+d8"); le altre sono in
`dmg2014-tabelle.cjs`, quasi tutte trascritte dalle immagini delle pagine
perché l'OCR perde righe e legge male i numeri. Una voce `tables` con
`drop: true` toglie dal testo un gruppo di righe senza metterci una tabella:
le illustrazioni lette come lettere e la colonna di una tabella che l'OCR
legge dopo il testo vicino.

La cartella privata contiene `sorgenti/` (file grezzi e database completi),
`testi/<manuale>/incantesimi.json` e `capacita.json` (scritti dai generatori) e
`pacchetti/`. Per aggiornare i pacchetti dopo una modifica:

```text
npm run generate:supplement-spells
npm run generate:class-features
npm run repair:ocr -- --book=xanathar
npm run generate:private-rules -- --book=xanathar
npm run repair:ocr -- --book=tasha
npm run generate:private-rules -- --book=tasha
npm run repair:ocr -- --book=phb2014 --tesseract
npm run generate:private-rules -- --book=phb2014
npm run repair:ocr -- --book=dmg2014 --tesseract
npm run generate:private-rules -- --book=dmg2014
npm run packs:build
npm run check:private-texts -- --dist=dist
```

I test che leggono i testi privati si saltano quando la cartella non c'è (CI,
clone nuovo); `test/privateTextGuard.test.js` verifica sempre che i cataloghi e
i database nel repo non abbiano testi non SRD.

## Persistenza funzionale

| Dato | Ambito |
| --- | --- |
| HP, iniziativa, fazione, condizioni, incantesimi, boss, quota | Token |
| Build, capacità abilitate, risorse e stato attivo delle capacità | Token, dentro metadata `meta` |
| Azioni rapide | Profilo card nella room, con fallback locale |
| Ordine, turno, round, gruppi, turni virtuali | Scena |
| Registro incantesimi attivi | Derivato dalle istanze sui token |
| Zone statiche e aure mobili | Item della scena collegati all'istanza |
| Clock | Scena |
| Cronologia Undo e log di combattimento | Scena |
| Memoria persistente dei PG e card | Room, con fallback locale |
| Registry automatico delle fazioni | Room, con fallback locale |
| Posizioni finestre, layout e stile AoE | Browser locale |

Per i nomi esatti delle chiavi consulta [Architettura e dati](ARCHITETTURA.md).
