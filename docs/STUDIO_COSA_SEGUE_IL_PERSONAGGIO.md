# Studio: cosa segue il personaggio

28 novembre 2026. Studio, nessun codice. Nasce dalle prove in stanza dell'archivio degli attori
([PIANO_ARCHIVIO_ATTORI.md](PIANO_ARCHIVIO_ATTORI.md)):

- dopo la prova 7 l'utente ha chiesto che anche le **pill** passino da una scena all'altra con il personaggio;
- nella prova di A6 bis Karmakar, **PG** nella stanza della campagna, è arrivato **Neutrale** in una stanza nuova.

**Regola già decisa dall'utente (28/11):** la fazione segue il personaggio, ma un cambio fatto in una scena resta di
quella scena.

## Cosa segue già il personaggio

| Cosa | Come | Da |
| --- | --- | --- |
| Scheda | registro delle schede e archivio | R1, A1, A3 |
| PF e PF massimi | registro dei PF e archivio | A4 |
| Slot, risorse di classe e dei talenti | sezione `state` dell'archivio | A5 |
| PF temporanei (senza la pill che li ha dati) | sezione `state` | A5 |
| Tiri salvezza contro la morte (solo a 0 PF) | sezione `state` | A5 |
| Indebolimento di base | scheda (`initiativeCard.exhaustion`), ricostruito come pill | prima dell'archivio |

**Non segue:** le altre pill, gli incantesimi attivi, la concentrazione, le capacità accese (Ira, Forma Selvatica), le
trasformazioni, la fazione.

## Come vivono le pill

Le pill stanno nei metadata del token, in `meta.conditions.instances`. Accanto ci sono gli incantesimi attivi
(`…/spells`) e la concentrazione (`…/concentration`). Ogni pill ha un nome, un tipo e i suoi meccanismi; molte
puntano ad altre cose della scena:

- **chi l'ha data:** `sourceId`, il token di chi lancia, afferra o emana l'aura;
- **da cosa dipende:** `parentEffectId`, l'incantesimo sul token di chi lancia o la capacità accesa;
- **quando finisce:** `expiry`. I modi sono `manual`, `rounds`, `turn-start`, `turn-end` e `concentration`, e si
  contano sull'iniziativa della scena: il round in cui è nata è un numero assoluto di quella scena, i turni portano
  l'id di un token di quella scena. Non esistono durate in minuti o in ore;
- **cosa c'è sulla mappa:** zone, aure e pedine di incantesimo puntano all'incantesimo, e la pulizia toglie quello che
  resta senza incantesimo.

Oggi nessun pezzo del plugin copia pill da un token all'altro.

## Quali pill possono seguire il personaggio

Una pill può passare in un'altra scena solo se non dipende da niente di quella da cui viene.

| Tipo di pill | Esempi | Proposta |
| --- | --- | --- |
| Condizione a durata manuale, senza chi l'ha data | Avvelenato da un veleno, Maledetto, Assordato | **segue** |
| Condizione di posizione o di presa | Prono, Afferrato, Trattenuto | **resta**: è la situazione della scena (D2) |
| Livelli di Indebolimento in più, dati da un effetto | contributi di Indebolimento | **segue**, come le altre pill manuali |
| Effetto di incantesimo a concentrazione | Benedizione, Velocità | **resta**: dipende dalla concentrazione di chi lancia, che è della scena |
| Effetto di incantesimo con durata in round o turni | Scudo della fede (rounds) | **resta**: il conto è dell'iniziativa della scena |
| Effetto di incantesimo a durata manuale, senza concentrazione | Armatura magica, Aiuto, Banchetto degli eroi | **segue**, staccato dall'incantesimo di chi l'ha lanciato (D4 per quelli che cambiano i PF) |
| Capacità accesa e le sue pill | Ira, Aura di protezione | **resta** (già deciso in A5) |
| Aure e zone | aura di un'arma, zona di un incantesimo | **resta**: sono oggetti della mappa |
| Trasformazione | Forma Selvatica, Metamorfosi | **resta**: cambia token, scala e PF della scena |
| Concentrazione | — | **resta**: è legata all'incantesimo attivo |

La regola in una riga: **segue una pill a durata manuale, senza concentrazione, che non viene da una capacità accesa,
da un'aura o da una zona e non è una trasformazione**, tranne Prono, Afferrato e Trattenuto.

Una pill che segue si stacca dalla scena da cui viene: niente `sourceId`, niente `parentEffectId`, niente round o
turni. Resta il nome di chi l'ha data, per la scritta. Toglierla in un'altra scena non tocca l'incantesimo di chi l'ha
lanciata.

## Come passano le pill

Come gli slot (A5): la sezione `state` dell'archivio prende anche l'elenco delle pill che seguono.

- **Durante la scena:** mettere o togliere una di quelle pill su un token già ripristinato la scrive nell'archivio.
- **All'apertura di una scena:** il token prende le pill dell'archivio. Le pill che seguono, già sul token, si
  sostituiscono; quelle della scena restano.
- **Tra i due computer:** come lo stato, vale il server (E4).

È diverso dalla fazione: per le pill vale l'archivio a ogni apertura di scena, come per gli slot (D3). Così una pill
tolta in una scena, per esempio un veleno curato, non torna fuori in un'altra.

## La fazione

**Oggi.** La fazione (`attitude`: PG, alleato, neutrale, nemico) è un campo del token. Quando un token entra
nell'iniziativa, il tracker (`initiativeList.js`) prende in quest'ordine:

1. il registro delle fazioni (per immagine), che vive nei metadata della stanza e in una copia nel browser;
2. la fazione che il token ha già, anche quella salvata nell'asset;
3. altrimenti «nemico».

In una stanza nuova il registro è vuoto, e Karmakar ha preso «neutrale» dal suo asset.

**Proposta, con la regola dell'utente:**

- l'archivio ricorda la fazione del personaggio. La prende dal token la prima volta e poi da ogni cambio che il GM fa
  sul token principale del personaggio;
- un token che **compare o si aggancia** in una scena prende la fazione dell'archivio, prima di entrare
  nell'iniziativa;
- i token che già stanno in una scena tengono la loro: un cambio fatto in una scena resta di quella scena, e
  all'apertura di una scena la fazione non si ripristina (D5).

Il registro delle fazioni della stanza resta più forte quando il token entra nell'iniziativa, perché vive in
`initiativeList.js` e quel file non si tocca (D6). Se la stanza ha registrato Karmakar come neutrale, vince la stanza.

## Rischi

| Rischio | Come lo tengo |
| --- | --- |
| Una pill che segue resta senza l'incantesimo da cui viene, e un pezzo del plugin la toglie come orfana | la copia si stacca (`parentEffectId`, `sourceId`, fine del genitore); da verificare nel lotto con i test della pulizia |
| Pill che cambiano i PF massimi o i PF temporanei (Aiuto, Banchetto, Vita falsata) | in un lotto a parte (D4), dopo aver verificato l'ordine con la regola M0 della memoria dei PF: PF prima, pill dopo |
| Scritture sui token all'apertura della scena | la strada di A5, che rilegge il token e scarta il ripristino se è cambiato |
| La fazione scritta mentre il token entra nell'iniziativa | si scrive solo quando il token compare o si aggancia, prima che il GM lo aggiunga; `initiativeList.js` non si tocca |
| Due finestre del GM, due computer | come lo stato di A5: vale il server |

Turni, ordine d'iniziativa e barre sulla mappa non sono toccati.

## Lotti proposti

| Lotto | Cosa | Tocca |
| --- | --- | --- |
| **S1** | La fazione segue il personaggio (D5, D6) | `actorStateArchiveCore.js`, `actorStateArchive.js`, l'aggancio dei token |
| **S2** | Il classificatore delle pill che seguono, puro e con i test (D1, D2) | file nuovo |
| **S3** | Le pill semplici seguono il personaggio (condizioni, effetti manuali, Indebolimento in più) | sezione `state`, ripristino di A5 |
| **S4** | Le pill che cambiano PF massimi e PF temporanei (D4) | memoria dei PF (M0), A5 |

Ogni lotto con la sua patch prevista prima del codice, come nel piano dell'archivio.

## Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| D1 | Segue una pill a durata manuale, senza concentrazione, non da capacità accese, aure o zone, non una trasformazione | **sì** |
| D2 | Prono, Afferrato e Trattenuto restano della scena anche se manuali | **sì** |
| D3 | Le pill seguono come gli slot: a ogni apertura di scena vale l'archivio | **sì**: una pill tolta non torna fuori |
| D4 | Le pill che cambiano PF massimi o PF temporanei in un lotto a parte (S4) | **sì** |
| D5 | Fazione: l'archivio prende l'ultimo cambio del GM sul token principale; la riceve solo un token che compare o si aggancia | **sì**: è la regola dell'utente |
| D6 | Il registro delle fazioni della stanza resta più forte all'ingresso nell'iniziativa | **sì**: `initiativeList.js` non si tocca |

## Valutazione di costi e prestazioni (28 novembre 2026)

Chiesta dall'utente, che temeva un costo in fluidità. L'ha fatta un agente (Fable 5.2, sforzo alto) leggendo il
codice, senza misure: i pesi delle pill sono stime dai campi.

**La fluidità non è il problema.** Con l'archivio spento il costo è zero. Acceso:

- **S1 (fazione):** nessun costo a un colpo o a un tick. Un cambio di fazione costa una transazione IndexedDB e un giro
  col server, ma capita quasi mai. Quando un token compare, la fazione entra nella stessa scrittura degli slot.
- **S3 (pill):** a ogni tick di round o di turno, l'ascolto aprirebbe una transazione IndexedDB per ogni PG con una
  pill che scala, solo per scoprire che quelle che seguono sono uguali. Sono pochi millisecondi nello sfondo, e una
  firma tenuta in memoria li toglie. All'apertura di una scena costa al massimo una scrittura in più. Non tocca la
  Cronologia né la stanza.
- **Peso:** fino a circa 3 KB per personaggio nell'archivio. Niente nei metadata della stanza.

**Il problema è il rapporto tra beneficio e rischio di S3:**

- «durata manuale» non vuol dire «lunga»: ci sono 52 effetti manuali in 26 file (azioni dei boss, manovre, zone). Al
  contrario, il catalogo converte le ore in round, quindi alcuni effetti lunghi non seguirebbero. La regola di D1
  sbaglia in tutti e due i versi;
- con D3 una pill vecchia resterebbe finché il GM non la toglie: S3 può creare lavoro invece di toglierlo;
- il ripristino scriverebbe le pill fuori dal coordinatore degli effetti, e un comando in volo fallirebbe
  (`stale-effects-plan`). Con un solo laptop è raro;
- veleno, maledizione e malattia sono etichette che il GM rimette con due clic: è la regola «ciò che è facile al
  tavolo resta pill».

**I casi veri sono Aiuto (8 ore) e Banchetto degli eroi (24 ore):** cambiano i PF massimi, e oggi nella scena dopo il
PG arriva al massimo base, senza il bonus. Ma è S4, e tocca la memoria dei PF (M0).

**Da verificare per S1:** se all'ingresso nell'iniziativa il registro della stanza scrive «neutrale» sul token
principale, l'archivio lo prenderebbe per un cambio del GM.

| Opzione | Fluidità | Rischio | Beneficio |
| --- | --- | --- | --- |
| S1 | costo nullo | basso | reale, visto in prova |
| S3 come proposto | quasi nullo | medio-alto | basso |
| S4 come proposto | quasi nullo | alto | medio (Aiuto, Banchetto) |
| Elenco chiuso (Aiuto, Banchetto, Indebolimento in più) e ripristino a richiesta dal coordinatore | nullo all'apertura | medio, solo per i PF | medio |
| Lasciare le pill alla scena | nullo | nullo | — |

**Raccomandazione:** S1 sì. S2 e S3 no, non per la fluidità ma perché il beneficio è basso. Aiuto e Banchetto solo
se al tavolo mancano davvero: elenco chiuso, ripristino a richiesta passando dal coordinatore (con Annulla), lotto a
parte con il rischio sui PF scritto prima.

## Decisioni dell'utente (28 novembre 2026)

Dopo la valutazione l'utente ha scelto: **S1 (la fazione) e anche Aiuto e Banchetto degli eroi.** Le altre pill
restano alla scena. Quindi:

- **S2 e S3 non si fanno**, e D1, D2 e D3 cadono: niente classificatore generale, niente pill semplici che seguono.
- **D4 diventa il lotto S4:** seguono solo **Aiuto** e **Banchetto degli eroi**, da un elenco chiuso. Il come
  (all'apertura della scena o a richiesta dal coordinatore, con Annulla) si decide nella sua patch prevista, dopo S1,
  perché tocca la memoria dei PF (M0).
- **D5 e D6 restano**, con una precisazione in S1 qui sotto: l'archivio ricorda solo **PG** e **alleato**.

## S1: la patch prevista

Scritta prima del codice. L'utente ha dato il via il 28/11: scrive la fazione sui token.

### La regola

- **Cosa ricorda l'archivio.** La sezione `state` del personaggio prende anche `attitude`, ma solo se è **PG** o
  **alleato**. Se il token principale diventa neutrale o nemico in una scena (per esempio un alleato affascinato, o il
  registro delle fazioni della stanza), l'archivio tiene la fazione di prima: è un cambio di quella scena.
- **Quando la prende.** La prima volta che lo stato del personaggio entra nell'archivio, e poi a ogni cambio di stato
  del token principale già ripristinato, come gli slot. Un personaggio che ha già lo stato ma non la fazione (gli
  archivi di oggi) la prende dal suo token all'apertura della scena.
- **Chi la riceve.** Solo un token che **compare** in una scena (messo dalla libreria, incollato) o che si **aggancia**
  al personaggio. Il ripristino all'apertura della scena non la tocca: i token che già stanno in una scena tengono la
  loro (D5).
- **Il registro della stanza** resta più forte quando il token entra nell'iniziativa (D6). Se scrive «neutrale» sul
  token, quel cambio resta della scena, e l'archivio tiene PG.

### Le modifiche

| File | Cosa |
| --- | --- |
| `src/actorStateArchiveCore.js` | `attitude` nello stato (solo PG e alleato); `actorStateRestoreMeta` la scrive solo con l'opzione `appeared`; il confronto prima della scrittura comprende la fazione |
| `src/actorStateArchive.js` | `restore(ids, { appeared })`; la scrittura nell'archivio tiene la fazione già ricordata quando quella del token non è PG o alleato; la fazione mancante si prende dal token |
| `src/actorVitalsStore.js` | `reconcileSceneItems` accetta `appeared` e lo passa al ripristino dello stato; lo usa solo il ramo dei token comparsi o agganciati (`handleItemEvent`) |

L'aggancio dopo un import (A6 bis) passa da lì, perché un token che si aggancia è un token «agganciato» per il
dispatcher.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| La fazione decide cosa vedono i giocatori (PF dei nemici, statblock) | si scrive solo PG o alleato, e solo su un token che compare o si aggancia: un nemico non diventa mai PG per l'archivio |
| Un token che non è davvero quel personaggio (un doppelganger con la sua immagine) | si aggancia solo con l'identità sull'asset o con una sola scheda per nome e immagine, come oggi |
| Gara con l'ingresso nell'iniziativa | la fazione si scrive quando il token compare, prima che il GM lo aggiunga; `initiativeList.js` non si tocca |
| Gara con il GM che cambia la fazione nello stesso momento | la scrittura rilegge il token e lo lascia stare se è cambiato, come gli slot |
| `actorVitalsStore.js` è la sincronizzazione dei PF | cambia solo un'opzione passata al ripristino dello stato, dopo i PF |

Con l'archivio spento non cambia niente.

### Test previsti

- la regola pura: PG e alleato si ricordano, neutrale e nemico no; la fazione si scrive solo con `appeared`;
- un token che compare prende PG dall'archivio; uno già presente alla riapertura della scena tiene la sua;
- un token che diventa neutrale in scena: la scena lo tiene, l'archivio tiene PG;
- un archivio senza fazione la prende dal token all'apertura della scena;
- con lo store dei PF vero: il ramo dei token comparsi passa `appeared`, quello dell'apertura della scena no.

## Esito di S1 (28 novembre 2026)

Fatto come previsto sopra.

- `src/actorStateArchiveCore.js`: lo stato porta `attitude` solo se è PG o alleato (`rememberedActorAttitude`); il
  confronto la conta; `actorStateRestoreMeta(meta, value, { appeared })` la scrive solo per un token comparso o
  agganciato. Il campo `attitude` entra tra quelli ascoltati e nel controllo prima della scrittura.
- `src/actorStateArchive.js`: `restore(ids, { appeared })`; una scrittura senza fazione (un token neutrale o nemico)
  tiene quella già ricordata; un archivio senza fazione la prende dal token principale all'apertura della scena,
  tenendo la sua data e i suoi slot.
- `src/actorVitalsStore.js`: `reconcileSceneItems` accetta `appeared` e lo passa al ripristino dello stato; lo
  passa solo il ramo dei token comparsi o agganciati (`handleItemEvent`).

Come per gli slot, nella scena scrive nell'archivio il **token principale** del personaggio (l'id più basso): un cambio
di fazione su un altro token dello stesso personaggio resta della scena.

**Test:** quattro in `test/actorStateArchive.test.js` (la regola; un token comparso e uno già nella scena; un archivio
di prima senza fazione; con lo store dei PF vero, chi passa `appeared`).

**Non provato:** dentro Owlbear. Le prove sono nella sezione D5 di `PROVE_IN_STANZA.md`.

## S4: la patch prevista

Scritta prima del codice. L'utente ha dato il via il 28/11, con S4-D1–D4 come proposte: tocca le pill e i PF massimi dei token.

### Come funzionano oggi Aiuto e Banchetto

- Sono pill con `mechanics.maxHp`: Aiuto (`spellId` «aid», +5 e altri 5 per ogni slot sopra il 2°) e Banchetto degli
  eroi (`stack` «heroes-feast», 2d10). Il Banchetto dà anche l'immunità al veleno e a Spaventato e il vantaggio ai TS di
  Saggezza. Si chiudono a mano (M8) o con il riposo lungo (Aiuto, M11).
- **La memoria dei PF (M0)** tiene il personaggio senza questi bonus. Ogni token li riprende dalle **sue** pill: in
  un'altra scena, senza la pill, il PG ha il massimo base.
- La pill di Aiuto sul bersaglio punta all'incantesimo di chi l'ha lanciato e, se tolta, chiude anche quello
  (`endsParentOnRemoval`).

### La patch

1. **Cosa ricorda l'archivio.** Lo stato del personaggio prende anche l'elenco delle sue pill di Aiuto e Banchetto, da
   un **elenco chiuso** (solo questi due): nome, incantesimo, meccanica (`maxHp` e le difese del Banchetto), scritte.
   Senza chi l'ha lanciata, senza legame con l'incantesimo, senza round.
2. **All'apertura della scena** (S4-D1), dopo i PF, come gli slot: il token prende le pill dell'archivio.
   - Una pill che il token non ha arriva come **copia staccata**: toglierla in quella scena non chiude l'incantesimo di
     chi l'ha lanciata.
   - Una pill che il token ha ma l'archivio no (tolta in un'altra scena, o chiusa dal riposo) se ne va.
   - Una pill che il token ha già, per esempio quella vera nella scena del lancio, resta com'è.
3. **PF massimi e PF attuali nella stessa scrittura**, con la regola M0: dalla base del token (massimo senza le sue
   pill di prima) al massimo con le pill di dopo. I PF attuali **non salgono** di nuovo (S4-D2): come nell'esempio di
   M0, il PG arriva a 30/35, non a 35/35.
4. **Durante la scena:** mettere o togliere Aiuto o Banchetto sul token principale aggiorna l'archivio. Il riposo
   lungo che chiude Aiuto in una scena lo chiude anche nelle altre, alla loro apertura (S4-D4).
5. **Un token in una forma** (Forma Selvatica, Metamorfosi) non riceve né perde queste pill finché la forma dura: i suoi
   PF sono quelli della forma (S4-D3).

### Le prestazioni

L'ascolto dello stato guarda già i cambi dei token ripristinati. Con le pill deve guardare anche `conditions`, che
cambia a ogni scatto di round per le pill a durata. Per non aprire una transazione IndexedDB a ogni scatto, l'ascolto
tiene in memoria la firma dell'ultimo stato scritto per ogni personaggio e scrive solo se cambia: uno scatto di round
che non tocca Aiuto e Banchetto non costa niente.

### Le modifiche

| File | Cosa |
| --- | --- |
| `src/actorStateArchiveCore.js` | l'elenco chiuso, la copia staccata delle due pill, il loro posto nello stato e nel confronto; `actorStateRestoreMeta` aggiunge e toglie le pill e riscrive PF e massimo con `maxHpBaseValues` e `maxHpEffectiveValues` |
| `src/actorStateArchive.js` | l'ascolto anche di `conditions`, con la firma in memoria |

`actorVitalsStore.js`, la memoria dei PF e il coordinatore degli effetti non si toccano.

### Rischi

| Rischio | Come lo tengo |
| --- | --- |
| PF massimi sbagliati | PF e massimo si scrivono insieme alle pill, con le funzioni di M0 già provate; i test coprono arrivo, partenza e la pill già presente |
| Il bonus contato due volte (pill vera e copia nella stessa scena) | una pill si confronta per incantesimo (`stack`): se il token ha già Aiuto non arriva la copia; e M2 conta comunque un solo Aiuto |
| La scrittura passa fuori dal coordinatore degli effetti: un comando in volo sullo stesso token fallisce (`stale-effects-plan`) | succede solo all'apertura della scena e a un token che compare, quando di solito non ci sono comandi; il comando si ripete |
| Niente voce nella Cronologia, quindi niente Annulla per il ripristino | come gli slot; la pill si toglie a mano |
| La memoria dei PF che si muove | non cambia: la base resta quella, e lanciare o togliere un bonus non scrive la memoria (M0) |
| Una forma | escluso (S4-D3) |
| Due computer | vale il server (E4), come per tutto lo stato |

Con l'archivio spento non cambia niente.

### Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| S4-D1 | Aiuto e Banchetto arrivano da soli all'apertura della scena, come gli slot (e non con un pulsante a richiesta) | **sì**: niente da ricordare al tavolo; il pulsante con Annulla è più sicuro ma chiede un clic per PG e per scena |
| S4-D2 | Nella scena dopo, i PF attuali non salgono di nuovo: sale il massimo, come in M0 (30/35) | **sì** |
| S4-D3 | Un token in una forma non riceve né perde Aiuto e Banchetto finché la forma dura | **sì** |
| S4-D4 | Tolte in una scena (a mano o dal riposo), se ne vanno anche dalle altre alla loro apertura | **sì**: come gli slot |

### Test previsti

- la copia staccata: niente chi l'ha lanciata, niente legame, niente chiusura dell'incantesimo;
- arrivo in un'altra scena: 30/30 diventa 30/35, con la pill; il Banchetto con le sue difese;
- partenza: la pill tolta altrove se ne va e il massimo torna 30;
- la pill già presente resta e non si raddoppia; un token in una forma non cambia;
- il riposo lungo che chiude Aiuto in una scena lo chiude anche nell'altra;
- uno scatto di round che non tocca le due pill non scrive l'archivio.

## Esito di S4 (28 novembre 2026)

Fatto come previsto sopra.

- `src/actorStateArchiveCore.js`: l'elenco chiuso (`CARRIED_MAX_HP_STACKS`: «aid», «heroes-feast»), la copia staccata
  (`carriedPillCopy`, id `carried-<effetto>`, senza chi l'ha lanciata, senza legame con l'incantesimo, senza round), la
  lista `maxHpPills` nello stato e nel confronto. `actorStateRestoreMeta` aggiunge e toglie le pill e riscrive PF e
  massimo con `maxHpBaseValues` e `maxHpEffectiveValues` (M0); un token in una forma resta com'è. Uno stato scritto prima
  di S4 non ha la lista e non tocca le pill; la prende dal token principale all'apertura della scena.
- `src/actorStateArchive.js`: l'ascolto guarda anche `conditions`, con la firma dell'ultimo stato scritto in memoria
  per ogni personaggio: uno scatto di round che non tocca Aiuto e Banchetto non apre transazioni.

**Test:** tre in `test/actorStateArchive.test.js` (la copia e l'elenco chiuso; arrivo a 30/35, partenza, pill già
presente, forma, stato di prima; due scene con il riposo lungo e lo scatto di round che non scrive).

**Non provato:** dentro Owlbear (il lancio vero dalla console, il riposo vero, i chip delle pill). Le prove sono
nella sezione D5 di `PROVE_IN_STANZA.md`.

### Prova in stanza di S4, 28 novembre 2026: cosa ha trovato

Nella campagna, con Aiuto lanciato prima della patch su Dars, Gunter ed Ezmerelda, la pill non arrivava nell'altra
scena: l'archivio aveva imparato «nessun Aiuto». **La pill di un lancio non porta il nome dell'incantesimo**
(`spellId`): per il plugin il suo effetto è «aid-vitality», e S4 cercava «aid» (i test usavano una pill costruita a
mano, con `spellId`). Corretto:

- Aiuto si riconosce anche come «aid-vitality», il Banchetto anche come «heroes-feast-benefits»;
- la lista nello stato si chiama `carriedPills`: la prima (`maxHpPills`), che non vedeva l'Aiuto di un lancio, vale
  come assente e si rilegge dal token principale all'apertura della scena. Senza questo, la correzione avrebbe tolto
  Aiuto dalla scena del lancio, perché l'archivio diceva «nessuno».

Per rifare la prova: dopo il deploy, aprire **prima** la scena dove i PG hanno Aiuto, poi l'altra.

**Trovato anche:** i token trascinati dalla barra in basso in una scena già aperta restavano staccati dal personaggio
(0/0 PF) fino al ricaricamento: l'aggancio partiva all'apertura di una scena e dopo un import, non quando un token
compare. Corretto con il via dell'utente: con l'archivio acceso, lo sfondo aggancia un token PG o alleato appena compare
in una scena aperta, o appena diventa PG o alleato lì (`background.js`, la stessa funzione di A6 bis). Ogni token si
prova una volta per nome, immagine e fazione, così uno senza scheda non si riprova a ogni cambio.

**Secondo giro della prova (28/11).** Con Aiuto ormai nell'archivio (Dars e Gunter, «Aiuto:5»), i token trascinati
nell'altra scena prendevano i PF ma non Aiuto, e il massimo scendeva alla base. Dopo l'aggancio, altri pezzi del plugin
scrivono le pill del token nello stesso momento (la scheda rimette l'Indebolimento, le condizioni a 0 PF dopo il
ripristino dei PF); il ripristino dello stato vedeva il token cambiato dal suo piano e lasciava stare tutto. Corretto:
in quel caso slot, PF temporanei e tiri contro la morte restano come sono, ma Aiuto, Banchetto e la fazione si
applicano su quello che il token ha in quel momento. Test in `test/actorStateArchive.test.js`.

**Ezmerelda** ha due copie nella libreria («D'Avenir» e «d'Avenir») e quindi due identità nell'archivio: una con la
scheda e senza stato, l'altra con lo stato. Il plugin non le riunisce da solo (collegare e scollegare a mano è un lavoro
rimasto per dopo).

**La copia uguale a quella del lancio (28/11, chiesto dall'utente).** Un lancio di Aiuto scrive su ogni bersaglio due
cose: il **record dell'incantesimo** (la chip «Aiuto (M) ×» del tracker) e la **pill dell'effetto** legata a quello.
La copia portava solo la pill, e si vedeva diversa. Ora l'archivio tiene anche il record del bersaglio, e un token di
un'altra scena riceve tutti e due sotto un'istanza solo sua (`carried-aid:<token>`): il tracker mostra «Aiuto (M) ×» come
nella scena del lancio, e la × chiude solo quella copia. Il record non ha il token di chi lancia (non è nella scena), ma
ne tiene il nome. Quando Aiuto se ne va, se ne va anche il record di quel token; quello di chi l'ha lanciato non si
tocca. La lista nello stato si chiama `carriedEffects`: quelle di prima valgono come assenti e si rileggono dal token.
Sulla mappa la copia si vede come pill dell'effetto, perché le etichette degli incantesimi partono dal token di chi
lancia.

## Aiuto porta anche i PF attuali (29/11, cambia S4-D2 e M0)

Prova in stanza del 29/11: Ezmerelda con Aiuto a 87/87 (82 più 5) arrivava in una scena nuova a 82/87. Con M0 il
registro teneva 82/82 (i PF attuali tagliati al massimo senza la pill) e, con S4-D2, Aiuto arrivato in un'altra scena
alzava solo il massimo. Per il PHB Aiuto alza massimo **e** PF attuali: l'utente ha chiesto di cambiare la regola.

- **Cosa si ricorda** (`maxHpBaseValues`, `maxHpModifierCore.js`): il massimo senza il bonus delle pill (come prima) e i
  PF attuali **interi**, anche sopra quel massimo: 87/87 con Aiuto è 87/82, 85/87 è 85/82. Un token senza la pill li
  taglia al suo massimo: 82/82. Lo fa `maxHpEffectiveValuesWithin`, usata dove le memorie scrivono sui token (ripristino
  dei PF, fine di una forma, arrivo di Aiuto, memoria per nome): sopra il massimo i PF si leggerebbero come temporanei
  (`quickHpCore.js`). `maxHpEffectiveValues` resta com'era, per il vecchio formato dei temporanei; un vecchio registro con
  i temporanei dentro i PF li perde passando di scena (i temporanei viaggiano nello stato di gioco da CAP-TEMP).
- **Quando Aiuto o il Banchetto arrivano o se ne vanno** su un token (`actorStateRestoreMeta`), i PF vengono dal registro
  che il ripristino dei PF ha appena usato (lo store li passa al ripristino dello stato), non dal token appena tagliato:
  87/82 con Aiuto è 87/87, 85/82 è 85/87, 0 resta 0. Senza il registro, come prima.
- **Passaggio dalla regola vecchia:** un registro scritto prima tiene i PF tagliati (82/82). Un token che ha Aiuto e i
  PF interi (87/87) non viene «ripristinato» a 82/87: è la sua versione tagliata, non un cambio. Alla sua prossima
  modifica il registro impara il valore intero.
- **Cambia:** gettare Aiuto scrive il registro (35/35 è 35/30), prima no.

Test: `test/maxHpMemory.test.js` (memoria e registro con i PF interi, il passaggio), `test/actorStateArchive.test.js`
(Aiuto in un'altra scena con i PF del registro), `test/actorVitalsStore.test.js` (lo store passa il registro).
