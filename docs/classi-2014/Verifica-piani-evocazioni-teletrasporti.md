# Evocazioni e teletrasporti su mappe multipiano

## Caso riprodotto

Griglia da 1,5 m, piano predefinito a −3 m, Ranger a +3 m. Prima della creazione, l’ID del compagno manca nell’elenco dei token del VTT. La misura assegnava alla bestia la base del seminterrato. Con 6 m di dislivello, ognuna delle otto caselle adiacenti risultava distante 6,2 m.

Il controllo geometrico ora usa il piano di riferimento della capacità e la quota relativa della creatura. La simulazione mantiene l’ID distinto della nuova pedina, così chi evoca rimane un ostacolo. Il VTT crea le pedine sul piano di lavoro del GM. Se il piano non coincide, la richiesta indica quale selezionare. Il coordinatore ricontrolla il piano prima della creazione.

## Verifica dei percorsi di classe

La verifica riguarda il difetto di assegnazione del piano e i controlli di prossimità collegati. Comprende le classi 2014, le opzioni di Xanathar e Tasha e il Ranger Revised. Il confronto riguarda il codice dei percorsi condivisi. Le prove specifiche su più piani sono elencate sotto.

| Classe | Percorso verificato | Esito |
|---|---|---|
| Ranger | Compagno Primordiale | Corrette ricerca e verifica finale dello spazio sul piano del Ranger. |
| Ranger | Viandante Velato, Passo Velato | Corretti elenco passeggeri, verifica dell’adiacenza e ostacoli nelle due caselle di arrivo. Colpo Distante e Dispersione Brulicante proiettano il token esistente. |
| Ranger Revised UA | Compagno Animale | Legame con una pedina esistente. Nessun ID provvisorio nella ricerca del posto. |
| Druido | Spirito della Fiamma | Corretti raggio, ingombro e bersagli dell’arrivo sul piano del Druido. Teletrasporto Infuocato e Sentieri Nascosti conservano gli ID dei viaggiatori. |
| Druido | Totem Spirituale e Compagno Selvatico | Geometria dell’aura e gestione del famiglio senza ricerca adiacente con ID provvisorio. |
| Stregone | Segugio dei Presagi Nefasti | Corretto il controllo entro 9 m dalla preda sul suo piano. Resta la verifica tridimensionale dei 36 m fra Stregone e preda. |
| Stregone | Camminare nelle Ombre e Implosione Distorcente | Spostano i token esistenti. |
| Barbaro | Magia Selvaggia | Lo Spirito Esplosivo conserva il piano scelto fino allo scoppio. Il teletrasporto sposta il Barbaro esistente. |
| Bardo | Collegio della Creazione | Oggetti e bersagli selezionati senza la ricerca adiacente del Compagno Primordiale. |
| Chierico | Legame Protettivo | La collocazione è affidata al tavolo. |
| Guerriero | Carica Arcana | Sposta il Guerriero esistente. |
| Ladro e Monaco | Teletrasporto Psichico e Passo dell’Ombra | Controllo dell’arrivo con l’ID del viaggiatore. |
| Mago | Trasposizione Benevola e Mente Manifesta | Spostamento o scambio di token esistenti e gestione di un punto sulla mappa. |
| Paladino | Effetti e incantesimi concessi | Nessun creatore di pedine di classe con la stessa ricerca. Si applicano i percorsi comuni degli incantesimi. |
| Warlock | Sortilegio Implacabile, Legame del Talismano, famiglio | Movimento del token esistente, spostamento assistito o legame con la pedina selezionata. |

Gli incantesimi con una pedina posata sulla mappa passano da `spellBoardToken.js` e `effectsMutations.js`. Non cercano le otto caselle vicine con un token provvisorio. I teletrasporti con passeggero che usano l’adiacenza di griglia condividono il filtro del piano nel pannello Incantesimi. Il passaggio intenzionale fra livelli della mappa resta una funzione del VTT.

## File interessati

- `src/classPlacementFloor.js` e `src/distance3d.js` risolvono il piano di riferimento per i controlli geometrici.
- `src/rangerPrimalSummon.js`, `src/druidWildfire.js` e `src/sorcererHound.js` verificano posizione, portata e ingombro. `src/effectsMutations.js` ricontrolla il piano prima di creare il token.
- `src/classFeatureRuntime.js` conserva il piano dello Spirito Esplosivo e controlla i salti in coppia. `src/spellUnifiedPanelSceneProvider.js` e `src/rangerFeyStep.js` verificano passeggeri e arrivo.

## Prove ripetibili

`node --conditions=vtt --experimental-test-module-mocks --test test/classPlacementFloors.test.js`

Le prove coprono un vicino sullo stesso piano, una casella occupata solo al piano inferiore, la quota relativa, la vista del GM su un altro piano, il cambio di piano durante una domanda, l’area di arrivo del Druido, il limite di distanza dalla preda, lo scoppio differito del Barbaro e il passeggero del Ranger. Le suite delle singole capacità verificano anche le mappe senza piani, l’esaurimento degli spazi e Annulla.
