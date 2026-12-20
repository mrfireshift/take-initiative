# Completamento del Warlock 2014

Il [piano delle dodici classi](Piano-classi-2014.md) resta il riferimento per i lotti comuni. W1–W5 hanno introdotto lanci, risorse, patti e supporto alle 32 suppliche PHB. La [tabella corrente](README.md) distingue calcoli e gestione assistita. Non misura la fedeltà di ogni effetto.

## Piano e criteri di verifica

| Lotto | Obiettivo | Prova di accettazione |
|---|---|---|
| W6 | Catene di Carceri, Arcani e Versatilità Occulta | Un uso per bersaglio fino al riposo lungo. Un Arcano per livello, sostituzione senza recupero. Avvisi per le scelte incompatibili. |
| W7 | Benedizione dell’Oscuro, Mente Risvegliata e aumenti | PF temporanei con conferma del GM e gestione del valore precedente. Distanza senza rivelare token. Scadenze per livello di classe. |
| W8 | Automazioni parziali PHB | Spinta per colpo, rinnovo dei sensi, interruzione dell’invisibilità e distinzione tra attacco e azione. |
| W9 | Interazioni di Tasha | Identità dei partecipanti, pagine distinte, portatore, reazioni e famiglio. Verifiche sulle risorse e sui bersagli. |
| W10 | Audit delle espansioni | Inventario puntuale per fonte di suppliche e patroni, controlli per livello, costo e limiti. |
| W11 | Collaudo complessivo | Profili dal 1° al 20°, multiclasse, Adepto Occulto, regressioni dei lotti, due build e prova nel VTT. |

Le [regole del Warlock 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Warlock) e i dati disponibili nel progetto sono il riferimento. Per le opzioni di Tasha si usa anche l’estratto fornito dall’autore. Le deroghe restano visibili al GM.

## Esiti e limiti

### W6 · Scelte e limiti

In Modifica → Incantesimi scegli una magia del libro per ciascun Arcano sbloccato. Per le vecchie schede monoclasse una sola candidata identifica l’Arcano. Se la scelta è ambigua o la scheda è multiclasse occorre indicarla. La sostituzione usa sempre il contatore di quel livello. Il GM verifica la lista, l’aumento di caratteristica e l’accordo su Versatilità Occulta. Gli avvisi mostrano i prerequisiti mancanti dopo il cambio.

Catene di Carceri controlla una creatura alla volta e chiede conferma per un tipo ignoto. L’identità è quella del token. Il limite viene registrato con il lancio e cancellato al riposo lungo individuale o di gruppo. Una copia della creatura con un nuovo identificativo va verificata al tavolo.

### W7 · Privilegi di classe e patroni

Benedizione dell’Oscuro usa il pulsante di conferma dell’abbattimento in Capacità. Contano il livello da warlock e Carisma, minimo 1. Il percorso dei PF temporanei conserva il valore maggiore. Mente Risvegliata verifica i 9 m sulla selezione del GM. Visibilità, lingua e comunicazione restano al tavolo.

Statistiche mostra le soglie raggiunte. In Modifica → Statistiche si può calcolare un +2 o due +1, con tetto 20. Inserisci il punteggio corrente perché il profilo salva il modificatore e non la parità. Dopo il calcolo verifica i valori derivati e annota i punteggi. L’avanzamento e l’eventuale scelta di un talento restano del giocatore.

### W8 · Risoluzione al tavolo

La console propone per ogni colpo di Deflagrazione Respingente lo spostamento manuale oppure la spinta di 1,5 o 3 m in linea retta sul piano della mappa. Il GM decide la distanza e controlla spazio, ostacoli e dislivelli prima di registrare. La spinta automatica è nello stesso comando dei danni. Per Lama Assetata registra separatamente i due attacchi, senza cumulo con Attacco Extra. Per il Tomo e la Catena il possesso del libro, la comunicazione e il piano restano al tavolo.

Rinnova sostituisce lo stato di Sguardo delle Due Menti e la sua scadenza con una sola operazione annullabile. Per Tutt’Uno con le Ombre le azioni di turno registrate, oltre agli attacchi, rimuovono l’invisibilità. Il movimento genera un avviso al GM. Verifica spostamenti forzati, azioni fuori console e reazioni e termina lo stato quando richiesto.

### W9 · Interazioni di Tasha

In Modifica → Incantesimi il GM collega il token selezionato al nome del famiglio, al portatore o a una pagina. I legami usano l’identità del token. Per due omonimi usa nomi distinti. Dopo una copia o un cambio scena ricollega il nuovo token. Due copie sincronizzate dello stesso personaggio non possono fungere da sorgente e bersaglio distinti. Per proteggere il warlock usa il token della sua stessa scheda. Scrittura Lontana verifica la pagina del destinatario selezionato oppure chiede conferma per un invio senza token. Testo e risposta restano privati al tavolo.

In Capacità seleziona un solo bersaglio. Dono del Protettore porta il firmatario da 0 a 1 PF e consuma l’uso comune. Il GM conferma la sopravvivenza e interviene subito, prima di altre conseguenze dello zero. Per Investitura inserisci un singolo danno prima della resistenza, senza averlo già registrato. Non sommare più resistenze. Il comando d’attacco, le velocità, la CD e gli attacchi magici sono indicazioni per il tavolo.

Castigo verifica la distanza dal warlock, applica le difese psichiche e permette una spinta dal portatore. Il GM verifica il colpo, la visibilità e lo spazio libero. Per entrambe le reazioni il comando include la spesa in combattimento. Per Legame verifica piano e spazio libero prima di spostare il token a mano. Il d4 dopo una prova o un TS fallito resta su richiesta, con riserve separate.

### W10 · Audit delle espansioni

Il [registro delle espansioni](Audit-Warlock-espansioni.md) confronta 51 voci, incluse tutte le 14 suppliche censite per Xanathar e le 8 di Tasha. Per Celestiale, Lama del Sortilegio, Insondabile e le quattro varianti del Genio il controllo attraversa le liste ai livelli 1–20. Corretto il suggerimento acquatico dell’Insondabile. Le magie già registrate nei libri esistenti non vengono sostituite. Restano da confrontare i testi integrali dei patroni e delle suppliche di Xanathar.

### W11 · Collaudo complessivo

La prova `test/warlockRegression.test.js` attraversa i livelli da 1 a 20 e i corrispondenti profili multiclasse fino al 20° totale. Controlla livelli e quantità di slot del Patto, soglie di patti, suppliche e Arcani. Le 54 opzioni di Adepto Occulto restano distinte dal conteggio delle suppliche di classe. I prerequisiti mancanti e le scelte duplicate generano avvisi. Le deroghe del GM restano possibili.

In Modifica → Talenti scegli la caratteristica della supplica secondo le [errata di Tasha](https://media.wizards.com/2021/dnd/downloads/TCE-Errata.pdf). Nelle vecchie schede senza scelta la CD non viene dedotta. Le suppliche di lancio del talento mantengono riserva e costo originali. Se manca uno slot adeguato del Patto, uno slot ordinario non lo sostituisce. Le opzioni di attacco sono riconosciute una sola volta. Il collaudo delle 54 scelte riguarda la disponibilità in scheda, senza garanzia che ogni pulsante speciale di classe sia replicato per il talento.

La prova `test/warlockIntervention.test.js` verifica il comando effettivo e Annulla per Dono del Protettore, Investitura, Castigo e Deflagrazione Respingente. Comprende PF temporanei, blocco di una seconda reazione e ripristino delle posizioni. Le prove nel VTT usano scene sintetiche. Resta distinto il collaudo in stanza Owlbear prima della pubblicazione.

## Stato dei lotti

W6–W11 completati nel perimetro descritto. L’audit PHB rileva 44 meccaniche, 7 ausili e 3 scelte sulle 54 voci del Warlock. Le 32 suppliche PHB comprendono 28 meccaniche e 4 ausili. Le verifiche manuali dei singoli effetti sono elencate sopra e nel registro delle espansioni.
