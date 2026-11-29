# Studio: caricare i dati dei personaggi anche fuori dall'iniziativa

29 novembre 2026. Studio approvato lo stesso giorno, con F2 e F4 riscritte dall'utente (vedi «Esito»). Lotti K1–K3
fatti, non committati. La richiesta dell'utente:

> PF e dati vari dei PG vengono caricati soltanto quando entrano nel tracker di iniziativa. Forse è il caso di fare un
> auto-load di questi dati anche se non sono inseriti in un'iniziativa. Dovrebbe includere gli alleati trattati come
> PNG ricorrenti, e anche il colpo d'occhio e il riposo dovrebbero.

Nasce da «Il gruppo» ([STUDIO_INFO_RAPIDE_PG.md](STUDIO_INFO_RAPIDE_PG.md)). Oggi «Colpo d'occhio» legge in sola
lettura, dal registro, la scheda di un PG mai entrato nel tracker: non ha i suoi PF. «Riposo» non lo elenca proprio.

AGENTS.md chiede di fermarsi e spiegare i rischi prima di toccare la sincronizzazione dei PF, le barre dei PF sulla mappa
o i cicli del metadata. Questa proposta li tocca tutti e tre.

## Cosa succede oggi

**Un token trascinato dalla barra di Owlbear arriva nudo:** senza `com.thebigpicture.initiative/meta`, quindi senza
fazione, PF, scheda né identità.

**Lo sfondo del GM aggancia i token della scena all'archivio degli attori** (`relinkActorTokens` in `background.js`,
lotti A6 bis e Q2):
- lo fa all'apertura della scena e quando un token compare;
- vale solo per i token che hanno **già** la fazione PG o alleato, oppure sono in iniziativa
  (`isLegacyActorMigrationEligible`, `actorIdentityCore.js`);
- un token nudo non è candidato, quindi resta nudo finché non entra in iniziativa.

**Un token agganciato riceve tutto dalle strade che ci sono già, anche fuori dall'iniziativa:**
- i PF dal registro dei PF (`actorVitalsStore.realignActors`);
- la scheda (`realignInitiativeCards`);
- lo stato di gioco: slot, risorse, PF temporanei, tiri contro la morte, Aiuto e Banchetto, e la **fazione**, che lo
  stato rimette a un token appena comparso (`actorStateArchiveCore.js`, regola `appeared`).

**Le barre dei PF sulla mappa** (`hpbar-items.js`) compaiono per **ogni** token con PF nel metadata, in iniziativa o
no. Un token uscito dall'iniziativa infatti tiene la sua barra.

**Lo studio dei valori vecchi del 28/11** ([STUDIO_VALORI_VECCHI_IN_STANZA.md](STUDIO_VALORI_VECCHI_IN_STANZA.md),
«Dare l'identità già al trascinamento?») aveva già pesato questa idea. Decisione E5: «no per ora, si rivede dopo
N1–N4». Da allora N2–N5 sono fatti (N1 scartato), quindi le gare all'ingresso che la sconsigliavano (I2, I3) sono
chiuse.

## La proposta

**Allargare l'aggancio ai token nudi del livello dei personaggi** (CHARACTER) quando valgono tutte e tre le condizioni:
- l'archivio degli attori ricorda il loro personaggio come **PG o alleato**. È la stessa lettura che il «+» del tracker
  usa già (N5, `rememberedActorAttitudesForItems`);
- nome e immagine portano a **una sola** scheda con identità, la regola di sempre dell'aggancio;
- la scheda **non** è uno statblock di mostro, salvo i PNG ricorrenti (`followsCharacter`). Lo dice già
  `isActorIdentityCandidate`.

Agganciato il token, il resto lo fanno le strade di oggi:
- PF, scheda, stato e fazione arrivano come all'apertura di una scena;
- «Colpo d'occhio» e «Riposo» lo vedono come ogni PG con dati, PF compresi;
- il tracker non cambia: mostra solo i token con `inInitiative`, e il flag non viene scritto.

Gli **alleati e i PNG ricorrenti** rientrano da soli, perché l'archivio ricorda anche la fazione «alleato». «Il gruppo»
però elenca i PG (decisione D3 dello studio sulle info rapide): vedi F4.

### Cosa cambia per chi gioca

- **Barre dei PF sulla mappa:** un PG trascinato in una scena qualsiasi, di esplorazione o di viaggio, mostra la sua
  barra anche fuori dal combattimento. Oggi la barra compare quando entra in iniziativa, e resta quando ne esce.
- **Colore della fazione:** il token prende la fazione PG o alleato appena compare, non più all'ingresso in iniziativa.
- **Riposo del gruppo:** riposa anche chi non è in iniziativa, perché ora ha PF e stato sul token.

### Rischi

| Rischio | Quanto | Come si tiene a bada |
| --- | --- | --- |
| **Token che non è il personaggio** (illusione, Simulacro, statua con l'immagine del PG): verrebbe agganciato e condividerebbe PF e stato con il PG | oggi succede solo se entra in iniziativa; con la proposta basta trascinarlo | solo il livello CHARACTER: una statua sul livello degli oggetti (PROP) resta nuda. In più, F5 |
| **Sincronizzazione dei PF:** lo store scrive i PF del registro sul token appena agganciato | è la strada di ogni apertura di scena, già provata in stanza (A4, N4) | nessuna strada nuova di scrittura dei PF: solo un candidato in più per l'aggancio |
| **Cicli del metadata:** l'aggancio scrive il token, l'evento sveglia l'ascoltatore | l'ascoltatore guarda solo i token senza identità; un token agganciato non è più candidato; chi non si aggancia (zero o due schede) è segnato in `relinkTried` | come oggi; un test che conta le scritture su un token che non si aggancia |
| **Più scritture** nelle scene senza combattimento | pochi byte di identità, qualche kB di scheda e stato per PG; metadata dei token, non della stanza | il budget della stanza non cambia |
| **Archivio spento** | niente aggancio: tutto come oggi | «Colpo d'occhio» tiene la lettura dal registro, senza PF |

## Strade possibili

- **A. Automatico al trascinamento** (la richiesta). Lo sfondo aggancia i token nudi ricordati come PG o alleati
  quando compaiono e all'apertura della scena.
- **B. A richiesta:** un pulsante «Carica i personaggi della scena» in «Il gruppo» fa lo stesso aggancio, quando il GM
  lo preme. Nessuna sorpresa nelle scene in cui non serve, ma bisogna ricordarsene: è il contrario di «auto-load».
- **C. Lasciare com'è:** «Colpo d'occhio» in sola lettura, senza PF; «Riposo» solo per chi è passato dal tracker.

**Raccomandazione: A.** Risponde alla richiesta e non apre strade di scrittura nuove: allarga di un caso l'aggancio
che c'è già. I rischi veri sono due, le barre fuori dal combattimento e i token che non sono il personaggio: li
decidi tu con F2 e F5.

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **F1** | La strada: A (automatico), B (pulsante) o C (com'è)? | **A** |
| **F2** | Le barre dei PF sulla mappa fuori dall'iniziativa: restano come la regola di oggi (ogni token con PF ha la barra), o si nascondono finché il token non entra in iniziativa? | **restano**: è già la regola per chi esce dall'iniziativa; nasconderle tocca gli item delle barre (`hpbar-items.js`), un'area da non toccare senza motivo |
| **F3** | Chi si carica: i token ricordati come PG o alleati (PNG ricorrenti compresi), mai i mostri? | **sì** |
| **F4** | «Il gruppo» elenca anche alleati e PNG ricorrenti, o solo i PG come oggi (D3)? Vale per «Colpo d'occhio» e per «Riposo» | **solo i PG**, come oggi: gli alleati si caricano lo stesso (F3), ma restano fuori dal gruppo |
| **F5** | Un modo per escludere un token che usa l'immagine di un PG ma non è lui | **il livello**: lo metti sul livello degli oggetti (PROP). Niente interruttori nuovi |
| **F6** | «Colpo d'occhio» tiene la lettura dal registro per l'archivio spento? | **sì**: non costa e non scrive |

## Lotti proposti (dopo l'approvazione)

| Lotto | Cosa | File | Tocca | Rischio |
| --- | --- | --- | --- | --- |
| **K1** | L'aggancio accetta anche i token nudi CHARACTER che l'archivio ricorda come PG o alleati: la lista arriva da `rememberedActorAttitudesForItems` e `migrateInitiativeCardActorIdentities` la riceve. Gli altri controlli restano | `background.js` (`relinkActorTokens` e il suo ascoltatore), `initiativeCards.js` (`migrateInitiativeCardActorIdentities`: un parametro in più) | identità del token | medio: è la strada dei PF. Test: un token nudo ricordato si aggancia, uno non ricordato no, uno con due schede no, e uno che non si aggancia non viene riprovato all'infinito |
| **K2** | Dopo l'aggancio di un token nudo, il ripristino dello stato lo tratta come «comparso», così riceve la fazione. Va verificato nel codice e al banco, e corretto solo se non lo fa già | `actorStateArchive.js` | fazione e stato del token | basso-medio |
| **K3** | «Il gruppo»: niente di nuovo se K1–K2 funzionano; la riga «mai entrato nel tracker» resta solo per l'archivio spento | `party-glance.js`, `partyGlanceCore.js` | niente | basso |
| **K4** | Prove: al banco con l'archivio finto, nelle due viste; prove in stanza nuove in `docs/PROVE_IN_STANZA.md` | test, documenti | | |

**Prove in stanza previste:**
- trascina un PG dalla barra in una scena senza combattimento: in pochi secondi ha fazione, barra dei PF giusta, e
  compare in «Colpo d'occhio» con i PF;
- «Riposo» lo riposa senza che entri in iniziativa;
- un mostro con lo stesso nome di un PG non si aggancia;
- una statua sul livello degli oggetti con l'immagine di un PG resta nuda;
- il tracker non mostra il PG finché non lo aggiungi all'iniziativa;
- poi aggiungilo con il «+»: entra come PG, con i suoi PF, senza valori vecchi.

## Esito (29/11)

**Le risposte dell'utente.**
- **F1, F3, F5, F6:** approvate come proposte.
- **F2:** «le barre dei PF sotto i token dovranno comparire sempre per i PG, anche fuori iniziativa». È la regola delle
  barre di oggi (`hpbar-items.js` disegna la barra a ogni token con PF): basta che il PG abbia i suoi PF sul token.
- **F4:** «Il gruppo» elenca **PG e PNG ricorrenti**, in «Colpo d'occhio» e in «Riposo». Un PNG ricorrente è un alleato
  con «PNG ricorrente» acceso sulla scheda; gli altri alleati, i neutrali e un nemico ricorrente restano fuori
  (`isGroupRestMemberMeta`, `groupRestCore.js`).

**Cosa è stato fatto.**

- **K1:** in `actorIdentityCore.js`, `isBareActorRelinkCandidate` e `bareActorRelinkIds` dicono quali token nudi sono
  candidati:
  - un token nudo è sul livello CHARACTER, senza identità, fazione né iniziativa;
  - è candidato se l'archivio ricorda il suo personaggio come PG o alleato.

  In `background.js`, `relinkActorTokens` li passa a `migrateInitiativeCardActorIdentities`, che ora accetta
  `extraEligibleIds`. Un token nudo prende solo un'identità che esiste già, mai una nuova. Ogni token si prova una volta
  sola (`relinkTried`). L'ascoltatore ora sente anche gli eventi che aggiungono un token: l'arrivo di un token senza
  dati del plugin non porta nessun dominio.
- **K2:** al banco il token si collegava e prendeva i PF, ma **non** la fazione né la scheda. Le cause erano due:
  - il riallineamento dei PF dopo il collegamento non usava la regola «comparso», e segnava il token come già
    ripristinato;
  - la scheda arriva da sola solo ai token che ne hanno già una, o a quelli in iniziativa (dal tracker).

  Ora per i token nudi appena collegati lo sfondo idrata la scheda (`loadInitiativeCard`, `hydrate: true`). Poi
  riallinea PF e stato come «comparsi» (`realignActors` ha l'opzione `appeared`, `actorVitalsStore.js`).
- **K3:**
  - «Colpo d'occhio» tiene la lettura dal registro per l'archivio spento (F6) e la estende ai PNG ricorrenti, letti
    come alleati;
  - `groupRestMembers` include i PNG ricorrenti, quindi anche il riposo li vede.

**Prova al banco (vista espansa, archivio acceso).** Sera, scheda salvata, viene tolta e rimessa come token nudo con
lo stesso nome, cioè «trascinata dalla barra».
- **Dopo 1,5 s:** ha la sua identità, la fazione PG, PF 38/38 e la scheda (CA 13, mago), e non è in iniziativa.
- **Mappa:** ha la barra dei PF.
- **Tracker:** non la mostra.
- **«Il gruppo»:** la mostra con i PF in «Colpo d'occhio», e «Riposo» la elenca.
- **Chi resta nudo:** una statua con lo stesso nome sul livello degli oggetti e un goblin nudo restano senza dati.
- **Vista compatta:** non è cambiato niente di specifico, perché il lavoro è nello sfondo e nel popover, uguali nelle
  due viste.

Prove in stanza: C13.

