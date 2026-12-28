# Le 12 classi del Manuale del Giocatore 2014 in Take Initiative!

> Fotografia iniziale al commit `6e7a4464`. Per lo stato dei lotti vedi [Avanzamento](./README.md).

## Consegna dopo il Mago

1. [Mago completato fino a MG10](Completamento-Mago.md). Verificate 63 voci sulle tre fonti e 220 profili. Il [riepilogo del PHB](README.md#risultato-dopo-il-mago--mg10) registra per le dodici classi 355 meccaniche, 47 ausili e 38 scelte. I valori storici più sotto restano quelli dell’audit iniziale.
2. Integrare in `main` tutto il lavoro sulle classi. Verificare i commit, eseguire il push e controllare il riferimento remoto. Verificare la build di sviluppo e quella di produzione dell’app desktop sulla stessa revisione del plugin. Seguire la [procedura di consegna](Prompt-revisione-persistente.md#consegna-e-punto-di-arresto).
3. Chiudere qui questa fase. Dopo gli interventi indipendenti dell’autore sulla console Attacchi, riprendere in un’attività successiva la verifica trasversale e la revisione UX/UI sulla nuova interfaccia. Conservare i dubbi nel [registro](Registro-revisione.md). Il censimento VFX resta separato.

**Audit e piano di completamento proposto** · Plugin `6e7a4464` · [Registro filtrabile delle 440 voci](./Registro-classi-2014.html) · [Dati e verifiche](./risultati-classi.json) · [Approfondimento sul Warlock](./Audit-Warlock-2014.md)

## Cosa conviene fare prima

Il catalogo porta in gioco tutti i 319 privilegi e le 121 opzioni della fonte italiana. La copertura cambia radicalmente tra sottoclassi. Il Maestro di Battaglia ha 14 voci con meccaniche e altre 4 assistite. Per il Campione tutte e 5 restano affidate alla scheda. Sul Ladro il confronto è analogo fra Mistificatore Arcano e Assassino.

**Prima priorità** — correggere le scelte incoerenti per cinque classi e la mancata assegnazione degli incantesimi del Circolo della Terra. Questi problemi si riproducono già sulla composizione del personaggio. Non dipendono da come il GM risolve una situazione in partita.

**Seconda priorità** — usare l’origine della capacità per collegare lanci, risorse e attacchi. In questo modo un incantesimo che esiste già può rispettare il costo della supplica o della disciplina che lo concede. Poi affrontare le singole classi, dando precedenza alle capacità che cambiano l’esito di un turno.

## Come leggere la copertura

Ogni voce compare una sola volta nella prima categoria applicabile. La valutazione è prudenziale. Una meccanica può gestire solo una parte del privilegio.

- **Meccanica** — calcolo, risoluzione, stato sul token, aura, difesa, modifica del movimento o azione collegata. Include funzioni disponibili fuori dalla scheda e progressioni applicate in base alla classe.
- **Ausilio** — spesa di risorse, registrazione o suggerimento di una reazione, nota al colpo o promemoria contestuale. Anche quando il suggerimento contiene una formula, non si presume che l’intero effetto venga applicato.
- **Scelta** — voce che dà accesso a una sottoclasse o raggruppa opzioni. Le singole opzioni sono valutate separatamente.
- **Scheda** — nessuna gestione specifica individuata nei percorsi esaminati. Alcune capacità narrative possono essere adeguatamente rappresentate così. Altre, come Critico Migliorato, hanno un effetto misurabile che merita un intervento.
- **Testo incluso** — asse separato, con il browser privo dei pacchetti privati. Il conteggio indica il testo restituito dal modulo delle descrizioni. Un pacchetto può fornire gli altri testi senza cambiare la parte meccanica.

| Classe | Voci | Meccanica | Ausilio | Scelta | Scheda | Testo incluso |
|---|---:|---:|---:|---:|---:|---:|
| Barbaro | 32 | 11 | 2 | 4 | 15 | 4 |
| Bardo | 19 | 4 | 3 | 1 | 11 | 7 |
| Chierico | 47 | 18 | 9 | 2 | 18 | 3 |
| Druido | 27 | 7 | 2 | 2 | 16 | 5 |
| Guerriero | 46 | 16 | 9 | 3 | 18 | 7 |
| Ladro | 28 | 9 | 2 | 1 | 16 | 9 |
| Mago | 46 | 10 | 6 | 1 | 29 | 9 |
| Monaco | 49 | 13 | 21 | 4 | 11 | 6 |
| Paladino | 32 | 19 | 4 | 2 | 7 | 2 |
| Ranger | 36 | 6 | 3 | 6 | 21 | 11 |
| Stregone | 24 | 9 | 9 | 2 | 4 | 2 |
| Warlock | 54 | 13 | 4 | 3 | 34 | 5 |
| **Totale** | **440** | **135** | **74** | **31** | **200** | **70** |

**Perché evitare una percentuale di completezza.** Un solo record comprende la Forma Selvatica, mentre otto record rappresentano i terreni del Circolo della Terra. Un calcolo basato sul numero delle voci darebbe ai terreni un peso otto volte maggiore. Inoltre i 127 record attivabili nella scheda includono 43 ausili, mentre 51 voci classificate come promemoria hanno una meccanica altrove. Il registro permette di isolare entrambi i gruppi.

## Problemi riprodotti

Le prove hanno alimentato le funzioni del profilo con tutte le opzioni del gruppo. Il confronto riguarda le scelte che il profilo mantiene insieme, non il numero di alternative che è giusto mostrare a video.

| Classe e soglia | Il profilo accetta | Regola da rappresentare |
|---|---|---|
| Barbaro totemico, 3°, 6°, 14° | 3 opzioni contemporanee in ciascun gruppo | Una scelta distinta a ciascuna soglia, anche animali diversi |
| Guerriero, 1° | 6 stili | Uno, con secondo stile distinto per il Campione dal 10° |
| Maestro di Battaglia, 3° | 16 manovre | 3, poi 5/7/9 ai livelli 7/10/15 |
| Monaco dei Quattro Elementi, 3° | 8 discipline | Sintonia Elementale e una scelta, poi progressione e sostituzioni ai livelli 6/11/17 |
| Stregone, 3° | 8 metamagie | 2, poi 3 al 10° e 4 al 17° |
| Warlock, 2° | 16 suppliche del Manuale, anche senza il patto richiesto | 2, poi 3/4/5/6/7/8 ai livelli 5/7/9/12/15/18. Controllare anche il trucchetto richiesto. |
| Druido della Terra | 1 terreno correttamente esclusivo, **0** incantesimi aggiunti per ciascuno degli 8 terreni ai livelli 3/5/7/9/20 | 2/4/6/8 incantesimi sempre preparati alle quattro soglie, 8 al 20° |

Sono risultati esclusivi anche lo stile del Paladino e del Ranger, i quattro gruppi del Cacciatore e il Dono del Patto. L’esclusività impedisce due scelte insieme, ma da sola non assicura che sia stata fatta la prima. Le tre opzioni iniziali del Ki sono usi disponibili insieme e vanno preservate.

Le regole generali sono state riscontrate sulle [Basic Rules 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes). Per i casi specifici si vedano [Circolo della Terra](https://www.dndbeyond.com/subclasses/20-circle-of-the-land), [Maestro di Battaglia](https://www.dndbeyond.com/posts/641-fighter-101-battle-master) e [Sage Advice 2014 sulle discipline sostituibili](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium). Nomi, pagine e inventario delle sottoclassi provengono dal [database italiano del progetto](../../data/class-features/phb2014_classi_database_finale.json).

## Piano di completamento

Dopo C0–C2 e W1–W5 sono stati completati i [lotti Warlock W6–W11](Completamento-Warlock.md). Il [registro di avanzamento](README.md) riporta i conteggi attuali e l’[audit delle espansioni](Audit-Warlock-espansioni.md) indica per ogni opzione ciò che rimane al tavolo. Le tabelle iniziali conservano la situazione del commit di partenza.

Il [piano del Monaco M0–M10](Completamento-Monaco.md) è concluso. Dopo l’[audit M0](Audit-Monaco-2014.md) sono stati completati ki e meditazione, CA e movimento, aumenti e azioni del Monaco, reazioni, difese, Mano Aperta e Ombra. Questi interventi contribuiscono a C5–C9 per questa classe. I lotti comuni restano aperti. M9 e M10 completano anche le cinque tradizioni delle espansioni. Il [piano del Guerriero G0–G10](Completamento-Guerriero.md) è concluso con 123 voci verificate sugli otto archetipi. G1 estende anche il conteggio di Attacco Extra e le soglie degli aumenti nelle altre classi. Il [piano del Barbaro BA0–BA10](Completamento-Barbaro.md) è concluso con 76 voci e 140 profili verificati. È iniziato il [piano del Ladro L0–L10](Completamento-Ladro.md). Il [registro della revisione](Registro-revisione.md) indica il percorso per tutte le classi e conserva i dubbi fino alla verifica finale.

Il lavoro appartiene al nucleo condiviso di Take Initiative in `obr-initiative`. Ogni riga è un obiettivo verificabile. Dove ci sono più famiglie, rilasciare e provare una famiglia per commit.

### Prima fase · Schede affidabili

| Lotto | Intervento | Prova di uscita |
|---|---|---|
| C0 | Trasformare i casi riprodotti in test di regressione. Mostrare nella scheda se l’effetto entra negli attacchi, nella visione o nelle risorse. | Attacco Furtivo e Vista del Diavolo indicano dove agiscono. La sola spesa dei punti di Metamagia è riconoscibile. Una voce priva di testo indica il pacchetto. |
| C1 | Portare nella scheda il numero di scelte per livello di classe, le alternative e i prerequisiti. Prima Warlock, poi Stregone, Guerriero, Barbaro e Monaco. | Tutti i casi della tabella precedente segnalano eccessi e carenze. Profili importati e deroghe del GM si conservano. Il livello totale multiclasse non sblocca opzioni prima del tempo. |
| C2 | Collegare il terreno scelto agli incantesimi del Circolo tramite il sistema delle liste aggiuntive. Può procedere indipendentemente da C1. | 40 combinazioni terreno/livello corrispondenti alle attese. Un cambio di terreno toglie solo le concessioni precedenti. Nessuna duplicazione o variazione del limite di preparazione. |
| C3 | Guidare gli incantesimi conosciuti, i trucchetti aggiuntivi e le eccezioni per classe, iniziando da Tomo e Segreti Magici. | Cambiare livello e provenienza senza perdere le scelte manuali, contando una sola volta le magie duplicate. Separare le liste dei patroni da quelle sempre preparate. |

### Seconda fase · Risoluzione al tavolo

| Lotto | Intervento | Prova di uscita |
|---|---|---|
| C4 | Dopo C1, collegare i lanci diretti delle 19 suppliche al pannello Incantesimi. Iniziare con Armatura delle Ombre e Ladro dei Cinque Fati. | 11 lanci a volontà, 7 con slot e limite per riposo lungo e un caso per bersaglio. Annullamento, concentrazione e riposo rispettano il costo della fonte. |
| C5 | Riutilizzare C4 per le discipline del Monaco, le Arti dell’Ombra e gli incantesimi concessi da privilegi. Gestire la Metamagia una variante alla volta. | Verificare costo in ki senza slot, costo variabile e annullamento. Per ogni metamagia provare che cambi il lancio corrispondente e che i punti scalino una volta. |
| C6 | Calcolare Attacco Extra, stili e proprietà dell’arma del patto. Proseguire con Campione, Critico Brutale, Arti Marziali e Assassinare. | Per le sei voci Attacco Extra controllare soglie e mancato cumulo multiclasse. Distinguere azione, singolo colpo, reazione e attacco bonus. |
| C7 | Rendere distinti risultati e risorse che oggi condividono un contatore. Prima Arcani e Portento, poi Recupero Arcano e Naturale e Maestro dell’Occulto. | Spendere il risultato selezionato, mantenere gli altri, ricaricare il profilo e recuperare solo al riposo previsto. |
| C8 | Cure ed effetti sui PF. Iniziare con Recuperare Energie, Benedizione dell’Oscuro e Preservare Vita. Poi Interdizione Arcana e Canto di Riposo. | Limiti per bersaglio, PF temporanei e danno residuo corretti. Un solo annullamento ripristina risorse ed effetti per tutti i bersagli. |
| C9 | Sensi, competenze, difese e movimento. Trattare insieme i casi condivisi e verificare la provenienza da talento oltre che da classe. | Difesa Senza Armatura di Barbaro e Monaco segue requisiti diversi. Maestria e Factotum non si sommano indebitamente. Vista del Diavolo da Adepto Occulto risulta nei sensi del VTT. |
| C10 | Chiudere il ciclo del compagno del Ranger e del famiglio del Patto della Catena in due lotti distinti. | Verificare legame, comando, reazione, sparizione, cambio scena e ripristino senza intaccare altri token. |
| C11 | Riesaminare le 40 sottoclassi per piccoli gruppi. Cominciare con Campione, Assassino, Furfante, Signore delle Bestie e scuole del Mago. | Per ogni voce residua registrare una prova, una gestione manuale motivata o un difetto aperto. Confrontare con il registro iniziale e verificare anche le integrazioni già attive. |

**Criterio di completamento.** Per i privilegi che cambiano dati di gioco, verificare almeno un caso valido, uno non valido, un cambio di livello e, dove pertinente, spesa, scadenza, riposo e annullamento. Per le capacità narrative basta rendere chiaro quando usarle e quali decisioni restano al tavolo. Una riga descrittiva non diventa automaticamente una richiesta di sviluppo.

Per ciascun lotto eseguire le prove mirate e quindi `npm test`, `npm run test:vtt`, `npm run build` e `npm run build:vtt`. Verificare il percorso utente nel VTT di prova prima di aggiornare `ti.lock`. Le prove in stanza Owlbear precedono la pubblicazione su Owlbear. Nessuna modifica dell’host è necessaria per iniziare.

## Dodici casi di accettazione

### Barbaro

Ira, Frenesia e totem producono stati o aure. Il bonus ai danni entra nella console e Movimento Veloce nel profilo.

Le tre scelte totemiche accettano alternative simultanee. Mancano un calcolo dedicato per Critico Brutale e una guida a Difesa Senza Armatura.

**Prova proposta** — Scegliere una sola opzione per ciascuna soglia 3/6/14. Su un critico aggiungere 1/2/3 dadi dell’arma ai livelli 9/13/17 senza raddoppiare i modificatori.

### Bardo

Ispirazione Bardica scala da d6 a d12 e cambia recupero al 5°. Controfascino ha un’aura. Parole Taglienti ha una proposta di reazione.

Factotum, Maestria e Canto di Riposo richiedono intervento manuale. I Segreti Magici non guidano la scelta degli incantesimi.

**Prova proposta** — Su un riposo breve confrontare bardi di 4° e 5°. Applicare il dado di Canto soltanto a chi spende Dadi Vita, senza cumuli indebiti.

### Chierico

Tutti e sette i domini forniscono gli incantesimi. Scacciare Non Morti ha un flusso dedicato. Colpo Divino e Incantesimi Potenti entrano negli attacchi.

Preservare Vita consente la spesa, ma manca la ripartizione delle cure. Discepolo della Vita e Guaritore Benedetto richiedono calcoli separati.

**Prova proposta** — Con un chierico della Vita di 6° distribuire fino a 30 PF fra bersagli ammessi entro metà dei PF massimi di ciascuno, poi annullare una volta.

### Druido

Forma Selvatica usa la forma scelta, i suoi PF e il limite di GS. Il Circolo della Luna ha le sue soglie e la cura tramite slot.

La scelta del terreno non aggiunge gli incantesimi del Circolo della Terra. Recupero Naturale conta l’uso senza guidare il recupero degli slot.

**Prova proposta** — Verificare 2/4/6/8 incantesimi sempre preparati ai livelli 3/5/7/9 per ciascun terreno. Cambiare terreno senza cancellare una magia già scritta nel libro.

### Guerriero

Le 16 manovre hanno una gestione almeno parziale. Dodici figurano nella console degli attacchi. Tiro incide sul bonus dedotto. Il Cavaliere Mistico ha gli slot.

Il Guerriero può scegliere tutti gli stili e tutte le manovre. Le cinque voci del Campione non hanno un effetto dedicato identificato. Recuperare Energie conta l’uso.

**Prova proposta** — Controllare il secondo stile del Campione al 10°, i critici al 19 e poi al 18 dal 15°, e gli attacchi per azione a 5/11/20. Separare Azione Impetuosa da Attacco Extra.

### Ladro

Attacco Furtivo scala e ha un limite per turno. Sono presenti Azione Scaltra, Elusione e la reazione a Schivata Prodigiosa. Il Mistificatore ha slot e furto di incantesimi.

Mancano controlli specifici per Assassinare, Maestria e Dote Affidabile. Le capacità del Furfante richiedono conferme al tavolo.

**Prova proposta** — Provare un furtivo nel proprio turno e uno nella reazione del turno successivo. Tenere distinti un bersaglio sorpreso e uno che non ha ancora agito.

### Mago

Preparazione, slot e rituali dal libro sono supportati. Alcune scuole intervengono nei danni o nelle difese. Il contatore di Portento aumenta al 14°.

Recupero Arcano e Portento contano gli usi. Mancano la selezione degli slot, i risultati conservati dei dadi e la riserva separata di Interdizione Arcana.

**Prova proposta** — Sul Portento conservare e spendere un risultato specifico, anche dopo ricarica. Con Interdizione Arcana assorbire prima della sottrazione di PF ed evitare il doppio conteggio.

### Monaco

Ki, Colpo Stordente, Passo del Vento, Elusione e difese passive hanno supporto. Anima Adamantina estende le competenze dei tiri salvezza.

Aggiornamento [M0](Audit-Monaco-2014.md) · C1 segnala le quantità e la Sintonia iniziale. Fra le 17 discipline, 15 hanno un comando di sola spesa e 12 corrispondono a magie già presenti. Manca il collegamento al lancio. Il dado di Arti Marziali è disponibile per alcuni colpi speciali. Restano da estenderlo agli attacchi base e da gestire il movimento senza armatura.

**Prova proposta** — Al 3° verificare Sintonia Elementale e una disciplina scelta. Al 6° consentire la sostituzione. Una disciplina annullata deve restituire il ki senza consumare slot.

### Paladino

Imposizione delle Mani, Punizione Divina, aure, Tocco Purificatore e liste dei tre giuramenti sono collegati. Lo stile è a scelta esclusiva.

Restano manuali diversi stili, Attacco Extra e parte delle difese. Un’aura tracciata non garantisce da sola l’applicazione di ogni clausola.

**Prova proposta** — Misurare le aure prima e dopo il 18°, uscita e rientro, sovrapposizioni e fonte incapacitata. Verificare che un colpo mancato non consumi lo slot della Punizione.

### Ranger

Le quattro scelte del Cacciatore sono esclusive. Sterminatore di Colossi entra negli attacchi. Svanire ed Elusione hanno effetti. Il compagno riceve uno stato.

Nemico Prescelto ed Esploratore Nato non guidano le scelte. Lo stato del compagno non dimostra l’applicazione dei bonus, della progressione e dei comandi del Signore delle Bestie.

**Prova proposta** — Usare il Ranger del 2014. Al 3° verificare CA e PF della bestia. Ai livelli 7/11/15 verificare comandi, attacchi e condivisione degli incantesimi.

### Stregone

La Fonte di Magia consente conversioni, la Magia Selvaggia ha tabella e gestione delle Onde di Caos. Le otto metamagie spendono punti.

Tutte e otto le metamagie si possono abilitare dal 3°. Il calcolo del costo non dimostra che durata, gittata, bersagli o tempo di lancio cambino.

**Prova proposta** — Confrontare 2/3/4 scelte ai livelli 3/10/17. Provare Esteso, Distante e Raddoppiato con lanci validi, annullati e non idonei, pagando una sola volta.

### Warlock

Slot del Patto, liste dei tre patroni e contatore degli Arcani sono presenti. Delle 32 suppliche, tre hanno effetti nei danni o nella visione e una annota la spinta.

Mancano conteggio e prerequisiti delle suppliche, collegamento dei 19 lanci diretti, distinzione degli Arcani e ripristino con Maestro dell’Occulto.

**Prova proposta** — Verificare 2 scelte al 2° e 8 al 18°, con prerequisiti di patto e trucchetto. Al 17° l’uso dell’Arcano di 6° non consuma quello di 7° e non può ripetersi.

## Appendice · Classe base e sottoclassi

Le righe delle sottoclassi includono soltanto i privilegi propri e le loro opzioni. Per capire cosa riceve un personaggio, considerare anche la classe base. Le liste espanse degli incantesimi sono controllate separatamente.

| Classe | Ambito | Voci | Meccanica | Ausilio | Scelta | Scheda |
|---|---|---:|---:|---:|---:|---:|
| Barbaro | Cammino del Berserker | 4 | 2 | 1 | 0 | 1 |
| Barbaro | Cammino del Combattente Totemico | 14 | 6 | 0 | 3 | 5 |
| Barbaro | Classe base | 14 | 3 | 1 | 1 | 9 |
| Bardo | Classe base | 11 | 4 | 0 | 1 | 6 |
| Bardo | Collegio del Valore | 4 | 0 | 1 | 0 | 3 |
| Bardo | Collegio della Sapienza | 4 | 0 | 2 | 0 | 2 |
| Chierico | Classe base | 7 | 2 | 0 | 2 | 3 |
| Chierico | Dominio dell'Inganno | 5 | 4 | 0 | 0 | 1 |
| Chierico | Dominio della Conoscenza | 5 | 3 | 1 | 0 | 1 |
| Chierico | Dominio della Guerra | 6 | 3 | 1 | 0 | 2 |
| Chierico | Dominio della Luce | 6 | 2 | 2 | 0 | 2 |
| Chierico | Dominio della Natura | 6 | 2 | 1 | 0 | 3 |
| Chierico | Dominio della Tempesta | 6 | 1 | 3 | 0 | 2 |
| Chierico | Dominio della Vita | 6 | 1 | 1 | 0 | 4 |
| Druido | Circolo della Luna | 5 | 3 | 1 | 0 | 1 |
| Druido | Circolo della Terra | 14 | 1 | 1 | 1 | 11 |
| Druido | Classe base | 8 | 3 | 0 | 1 | 4 |
| Guerriero | Campione | 5 | 0 | 0 | 0 | 5 |
| Guerriero | Cavaliere Mistico | 6 | 1 | 1 | 0 | 4 |
| Guerriero | Classe base | 13 | 1 | 4 | 2 | 6 |
| Guerriero | Maestro di Battaglia | 22 | 14 | 4 | 1 | 3 |
| Ladro | Assassino | 5 | 0 | 0 | 0 | 5 |
| Ladro | Classe base | 13 | 5 | 2 | 1 | 5 |
| Ladro | Furfante | 5 | 0 | 0 | 0 | 5 |
| Ladro | Mistificatore Arcano | 5 | 4 | 0 | 0 | 1 |
| Mago | Classe base | 6 | 1 | 1 | 1 | 3 |
| Mago | Scuola di Abiurazione | 5 | 1 | 1 | 0 | 3 |
| Mago | Scuola di Ammaliamento | 5 | 1 | 1 | 0 | 3 |
| Mago | Scuola di Divinazione | 5 | 2 | 1 | 0 | 2 |
| Mago | Scuola di Evocazione | 5 | 0 | 1 | 0 | 4 |
| Mago | Scuola di Illusione | 5 | 0 | 1 | 0 | 4 |
| Mago | Scuola di Invocazione | 5 | 2 | 0 | 0 | 3 |
| Mago | Scuola di Negromanzia | 5 | 2 | 0 | 0 | 3 |
| Mago | Scuola di Trasmutazione | 5 | 1 | 0 | 0 | 4 |
| Monaco | Classe base | 22 | 7 | 4 | 2 | 9 |
| Monaco | Via dei Quattro Elementi | 19 | 1 | 15 | 2 | 1 |
| Monaco | Via dell'Ombra | 4 | 2 | 2 | 0 | 0 |
| Monaco | Via della Mano Aperta | 4 | 3 | 0 | 0 | 1 |
| Paladino | Classe base | 17 | 7 | 2 | 2 | 6 |
| Paladino | Giuramento degli Antichi | 5 | 4 | 1 | 0 | 0 |
| Paladino | Giuramento di Devozione | 5 | 4 | 0 | 0 | 1 |
| Paladino | Giuramento di Vendetta | 5 | 4 | 1 | 0 | 0 |
| Ranger | Cacciatore | 15 | 2 | 3 | 4 | 6 |
| Ranger | Classe base | 17 | 3 | 0 | 2 | 12 |
| Ranger | Signore delle Bestie | 4 | 1 | 0 | 0 | 3 |
| Stregone | Classe base | 14 | 3 | 8 | 2 | 1 |
| Stregone | Discendenza Draconica | 5 | 3 | 0 | 0 | 2 |
| Stregone | Magia Selvaggia | 5 | 3 | 1 | 0 | 1 |
| Warlock | Classe base | 42 | 5 | 3 | 3 | 31 |
| Warlock | Il Grande Antico | 4 | 2 | 1 | 0 | 1 |
| Warlock | Il Signore Fatato | 4 | 4 | 0 | 0 | 0 |
| Warlock | L'Immondo | 4 | 2 | 0 | 0 | 2 |

## Metodo e riproducibilità

**Versione e perimetro.** Il commit `6e7a446449704ec14ed4d8ac2c0023d34dfbe5a6` è il valore di `ti.lock` locale al momento dell’analisi. Catalogo della sola fonte `phb2014`, con il Ranger del 2014. Esclusi Ranger Revised, espansioni, classi 2024, specie e talenti, salvo i controlli trasversali esplicitati. La corrispondenza delle 440 voci è verificata rispetto alla fonte italiana del progetto. Non è una ricollazione parola per parola dell’intero manuale commerciale.

**Verifiche ripetibili.** Dalla radice di `obr-initiative`, eseguire con Node 24 il [programma di verifica](../../scripts/audit-phb2014.mjs) passando a `node` il percorso del file. Con l’opzione `--json` il programma legge i moduli del plugin e scrive i risultati JSON sull’uscita standard. Il [risultato conservato](./risultati-classi.json) separa i confronti automatici (`checks` e `problems`), le cardinalità osservate (`groups`), i cinque campioni per terreno (`land`), le liste a livello 20 (`lists`) e il registro (`rows`). Per ripetere sullo stesso codice usare il commit indicato. Per versioni successive rivedere anche la mappa delle integrazioni specifiche.

- **4.269 confronti di coerenza**, senza discrepanze residue. Comprendono identificativi, attribuzione a classe e sottoclasse, livelli minimi, abilitazione singola e livello precedente, 240 profili di classe e 800 combinazioni sottoclasse/livello. Questi confronti misurano la coerenza dei dati e dei moduli. Le lacune della tabella iniziale emergono da prove distinte su scelte simultanee e terreni.
- **Magia.** Slot ordinari e del Patto, progressioni di Cavaliere Mistico e Mistificatore Arcano, limiti di preparazione con modificatore +4. Per sette domini, tre giuramenti e tre patroni sono stati verificati i conteggi delle liste nei venti livelli, distinguendo magie concesse e suggerite. Non sono state rilette le singole descrizioni di ogni incantesimo.
- **Progressioni.** Bonus di competenza, competenze nei tiri salvezza e risorse campione, tra cui Ira, dado di Ispirazione, Incanalare Divinità, Forma Selvatica, Azione Impetuosa, Indomito, Attacco Furtivo, ki, Imposizione delle Mani, punti stregoneria e Arcani. Al 20° il privilegio Arcidruido prevale correttamente sul valore generico di due usi nella tabella della fonte.
- **112 file di test mirati per configurazione**, eseguiti con Node e le opzioni del progetto. Su Owlbear e VTT, separatamente, 1.137 superati, 0 falliti, 1 saltato su 1.138. Il test saltato richiede i testi privati della Scuola di Invocazione. Verificato il registro HTML in Chrome headless con profili temporanei, filtri, ricerca e dettaglio su due larghezze.
- **Limiti.** Ispezione del codice, prove in memoria e test mirati. Nessuna partita nei due host, nessuna ispezione dei pacchetti personali, nessuna build o suite integrale. Un effetto rilevato non garantisce tutte le condizioni del manuale. Un esito «Scheda» indica l’assenza di prove di un’integrazione nei percorsi esaminati. I file segnalati dal registro sono punti di partenza e non elenchi esaustivi. Esclusi dal conteggio meccanico animazioni, suoni e semplici citazioni nei commenti.

### Dove intervenire nel plugin

- [Catalogo e filtro](../../src/classFeatureCatalog.js), [editor e salvataggio](../../src/initiative-card-modal.js), [dati di gioco](../../src/class-features-runtime.json) e [descrizioni](../../src/classFeatureDescriptions.js).
- [Calcoli del personaggio](../../src/characterDerivedStatsCore.js), [risorse](../../src/classFeatureCore.js), [attivazioni](../../src/classFeatureRuntime.js) e [forme](../../src/transformationFormsCore.js).
- [Slot](../../src/spellSlotCore.js), [preparazione](../../src/spellPreparationCore.js), [liste aggiuntive](../../src/subclassSpellsCatalog.js) e [libro](../../src/spellbookCatalog.js).
- [Console delle capacità](../../src/pcAttackFeatureFormCore.js), [effetti al colpo](../../src/pcAttackActivationCatalog.js), [danni](../../src/pcAttackRiderCatalog.js), [reazioni](../../src/reactionTriggerCatalog.js) e [sensi](../../src/tokenSensesCore.js).
