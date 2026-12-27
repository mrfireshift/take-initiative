# Stregone 2014 · audit e piano ST0–ST10

## ST0 · Stato alla partenza

Confrontati PHB 2014, Guida Omnicomprensiva di Xanathar e Calderone Omnicomprensivo di Tasha con il catalogo di Take Initiative. Escluse le versioni di prova e le regole 2024. Le fonti di confronto per [classe e Metamagia](https://dnd5e.wikidot.com/sorcerer), [lista base](https://dnd5e.wikidot.com/spells:sorcerer-core) e [opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-sorcerer/) distinguono i privilegi opzionali dalle aggiunte automatiche. Le due opzioni definitive di Metamagia sono Seeking Spell e Transmuted Spell. La variante UA omonima di Seeking Spell ha un effetto diverso ed è esclusa.

I dati importati comprendono 24 voci PHB, 21 di Xanathar e 11 di Tasha. Le 56 voci includono 14 voci comuni e 42 delle origini, comprese le alternative di Magia Divina. 26 voci hanno una funzione di esecuzione esplicita, di cui 14 gestiscono il solo consumo. La presenza di questa funzione non misura da sola la copertura. Per esempio Furia della Tempesta passa dal catalogo delle reazioni.

L’audit iniziale con `node scripts/audit-class2014.mjs stregone` segnala 35 verifiche da fare. Si tratta di Antenato Draconico, Resilienza Draconica, Bombardamento Magico e tutte le 32 voci dei supplementi ancora da classificare. Il conteggio esclude le opzioni assenti dal catalogo. Non indica 35 capacità inutilizzabili.

### Classe

- **Incantesimi e Origine Stregonesca**. La progressione degli slot è quella dell’incantatore pieno. Mancano la verifica della lista personale, i limiti di incantesimi conosciuti e trucchetti e l’ampliamento facoltativo di Tasha. Per il confronto sono state individuate 184 voci PHB e Xanathar e 21 aggiunte facoltative nel catalogo incantesimi.
- **Fonte di Magia e Ripristino Stregonesco**. Sono presenti creazione e conversione degli slot, punti e recupero manuale di quattro punti. Verificare che ogni conversione consumi una sola azione bonus, i limiti, la durata degli slot, il riposo breve automatico al 20° e Annulla.
- **Metamagia**. Otto opzioni PHB e soglie di scelta 3°, 10° e 17°. Il consumo dei punti è separato dal lancio. Mancano le due aggiunte di Tasha. Verificare le combinazioni consentite, il costo di Raddoppiato, l’origine del lancio, i tiri fisici e il talento Adepto di Metamagia.
- **Aumenti e privilegi opzionali**. Conservare le soglie. Stregoneria Versatile e Guida Magica sono assenti. La prima riguarda le sostituzioni. La seconda può spendere un punto dopo una prova fallita al tavolo. Non occorre digitalizzare la prova.

### Origini

| Origine | Voci | Riscontro e lavoro necessario |
|---|---:|---|
| [Discendenza Draconica](https://dnd5e.wikidot.com/sorcerer:draconic-bloodline) | 5 | Legare l’antenato al danno e alla resistenza. Verificare CA e PF già inclusi nell’importazione, Ali e Presenza con concentrazione. |
| [Magia Selvaggia](https://dnd5e.wikidot.com/sorcerer:wild-magic) | 5 | Impulso e Onde hanno un flusso dedicato. Verificare innesco a discrezione del DM, ripristino, Piegare la Fortuna, Caos Controllato, Bombardamento e interazioni degli esiti. |
| [Anima Divina](https://dnd5e.wikidot.com/sorcerer:divine-soul) | 10 | Le cinque affinità sono scelte di catalogo. Manca il collegamento al libro per l’incantesimo gratuito e la lista del Chierico. Verificare Prescelto, Guarigione, Ali e Recupero. |
| [Magia delle Ombre](https://dnd5e.wikidot.com/sorcerer:shadow-magic) | 5 | Oscurità non compare tra le concessioni al 3°. Verificare la via a punti, la vista, Forza della Tomba, Segugio, Camminare e Forma d’Ombra. |
| [Stregoneria della Tempesta](https://dnd5e.wikidot.com/sorcerer:storm-sorcery) | 6 | Lingua e meteo restano al tavolo. Verificare volo breve, reazione, danno ad area, difese e volo condiviso. |
| [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) | 6 | Presenti 11 concessioni. Verificare sostituzioni e pagamento psionico, telepatia, difese e Implosione. Nel VTT Rivelazione della Carne mostra «Non disponibile». |
| [Anima Meccanica](https://dnd5e.wikidot.com/sorcerer:clockwork-soul) | 5 | Presenti 10 concessioni. Verificare sostituzioni, reazione, dadi di Bastione, Trance e ripartizione delle cure della Cavalleria. |

### Piano di completamento

| Lotto | Stato | Risultato atteso |
|---|---|---|
| ST0 | Completato | Soglie delle sette origini e incantesimi iniziali di Tasha. |
| ST1 | Completato | Lista, libro, limiti, ampliamento facoltativo e Versatilità. |
| ST2a | Completato | Ripristino Stregonesco al riposo breve. |
| ST2b | Completato | Fonte di Magia e azione bonus per creare e convertire slot. |
| ST2c | Completato | Spesa e durata degli slot creati. |
| ST2c2 | Completato | Scelta dello slot e limite dei punti recuperati. |
| ST2d | Completato | Guida Magica facoltativa. |
| ST3a | Completato | Dieci opzioni di Metamagia, scelte di classe e talento. |
| ST3b | Completato | Incantesimo Rapido e costo al lancio. |
| ST3c | Completato | Distante per i bersagli selezionati singolarmente. |
| ST3c2 | Completato | Descrizioni delle opzioni senza pacchetti privati. |
| ST3c3 | Completato | Distante per aree con origine in un punto. |
| ST3c4 | Completato | Distante per il bersaglio primario di Catena di Fulmini. |
| ST3c5 | Completato | Distante per Porta Dimensionale e Passo del Tuono. |
| ST3d | Completato | Incantesimo Esteso. |
| ST3e | Completato | Trasmutato per 21 incantesimi con danni immediati. |
| ST3e2 | Completato | Trasmutato per Freccia Acida e Sfera al Vetriolo. |
| ST3e3 | Completato | Trasmutato per le azioni successive di cinque incantesimi. |
| ST3e4 | Completato | Trasmutato per le aree persistenti di quattro incantesimi. |
| ST3e5 | Completato | Trasmutato per Immolazione e Miscela Caustica di Tasha, Elusione al lancio. |
| ST3e6 | Completato | Trasmutato per il globo della Sfera Congelante. |
| ST3e7 | Completato | Trasmutato per Palla di Fuoco Ritardata. |
| ST3e8 | Completato | Trasmutato per Freccia Folgorante e posizione del bersaglio. |
| ST3e9 | Completato | Trasmutato per Punizione Incandescente e Punizione Tonante. |
| ST3f | Completato | Preciso per i tiri salvezza al lancio. |
| ST3g | Completato | Intensificato per il primo tiro salvezza al lancio. |
| ST3h | Completato | Celato e percezione del lancio. |
| ST3i | Completato | Raddoppiato per benefici su una creatura. |
| ST3i2 | Completato | Raddoppiato con tiri salvezza indipendenti. |
| ST3i3 | Completato | Raddoppiato per cure, stabilizzazione e rimozione di effetti. |
| ST3i4 | Completato | Raddoppiato per gli attacchi diretti. |
| ST3i5 | Completato | Raddoppiato per i lanci registrati. |
| ST3i6 | Completato | Raddoppiato per le Parole del Potere e gli effetti su una creatura. |
| ST3i7 | Completato | Metamorfosi con due forme indipendenti. |
| ST3i8 | Completato | Raggio di Infermità e Raggio di Indebolimento. |
| ST3i9 | Completato | Dardo Stregato e ripetizione dell’azione. |
| ST3i10 | Completato | Flusso di Energia Negativa e Duello Obbligato. |
| ST3i11 | Completato | Vincolo di Interdizione con due protetti e fine a 0 PF. |
| ST3i12 | Completato | Allucinazione di Forza e bersagli indipendenti dalla sagoma. |
| ST3i13 | Completato | Contagio e verifica dei criteri per Raddoppiato. |
| ST3j | Completato | Incantesimo Mirato sui tiri per colpire del pannello di lancio. |
| ST3k | Completato | Incantesimo Potenziato nel pannello di lancio. |
| ST3l | Completato | Potenziato sui danni successivi a bersaglio singolo o collegato. |
| ST3l2 | Completato | Mirato e Potenziato sugli attacchi delle azioni successive al lancio. |
| ST3l3 | Completato | Potenziato sul danno ad area delle azioni successive al lancio. |
| ST3l4 | Completato | Potenziato sul colpo di una punizione preparata. |
| ST3l5 | Completato | Potenziato sui danni ricorrenti nei promemoria di turno. |
| ST3l6 | Completato | Potenziato alla detonazione di Palla di Fuoco Ritardata. |
| ST3l7 | Completato | Rilascio di un incantesimo preparato e danni delle aree differite. |
| ST4a | Completato | Antenato Draconico e resistenza di Affinità Elementale. |
| ST4b | Completato | Affinità Elementale nella console degli attacchi. |
| ST4c | Completato | Affinità sul tiro fisico del pannello Incantesimi. |
| ST4c2 | Completato | Dadi dei trucchetti calcolati sul livello complessivo. |
| ST4d | Completato | Resilienza Draconica, CA alternativa e PF del token. |
| ST4e | Completato | Ali di Drago, controllo del turno e congedo. |
| ST4f | Completato | Presenza Draconica. |
| ST5a | Completato | Impulso, Onde di Caos e scelta del d100. |
| ST5b | Completato | Incantesimi dell’Impulso e Metamagia. |
| ST5c | Completato | Piegare la Fortuna. |
| ST5d | Completato | Bombardamento Magico. |
| ST5e | Completato | Scudo spettrale. |
| ST5f | Completato | Effetti ricorrenti a inizio turno. |
| ST5g | Completato | Invisibilità ed esiti su più creature. |
| ST5h | Completato | Scadenze del Piano Astrale, della Pianta e di Spaventato. |
| ST5i | Completato | Fulmini e drenaggio. |
| ST5j | Completato | Luce radiosa, immunità e azione immediata. |
| ST5k | Completato | Aumento di taglia. |
| ST5l | Completato | Tempo di lancio e componenti verbali. |
| ST5m | Completato | Effetti sul prossimo incantesimo. |
| ST5n | Completato | Distanze e Reincarnazione. Chiusura dei 50 esiti della tabella. |
| ST6a | Completato | Magia Divina, lista e affinità. |
| ST6b | Completato | Sostituzione per Magia Divina. |
| ST6c | Completato | Ali Ultraterrene. |
| ST6d | Completato | Recupero Ultraterreno. |
| ST6e | Completato | Guarigione Potenziata e Prescelto dagli Dèi. |
| ST7a | Completato | Scurovisione e Oscurità nel libro. |
| ST7b | Completato | Oscurità a punti. |
| ST7c | Completato | Forza della Tomba. |
| ST7c UI | Completato | Quattro comandi nella scheda dello Stregone. |
| ST7d | Completato | Evocazione, pedina e fine del legame del Segugio. |
| ST7d2 | Completato | Morso e TS Forza della preda. |
| ST7d3 | Completato | Svantaggio ai TS contro l’evocatore. |
| ST7d4 | Completato | Tattiche di Branco. |
| ST7e | Completato | Camminare nelle Ombre. |
| ST7f | Completato | Forma d’Ombra. |
| ST8a | Completato | Magia Tempestosa, Portavoce del Vento e Guida della Tempesta. |
| ST8b | Completato | Cuore della Tempesta. |
| ST8c | Completato | Furia della Tempesta. |
| ST8d | Completato | Anima del Vento. |
| ST9a | Completato | Incantesimi Psionici e Magia Meccanica, sostituzioni nel libro. |
| ST9b | Completato | Conversazione Telepatica. |
| ST9c | Completato | Difese Psichiche e riepilogo degli incantesimi dell’origine. |
| ST9d | Completato | Stregoneria Psionica, punti in alternativa allo slot. |
| ST9e | Completato | Rivelazione della Carne, scelta combinata e velocità. |
| ST9f | Completato | Implosione Distorcente, teletrasporto e attrazione. |
| ST9g | Completato | Ripristino dell’Equilibrio e Magia Meccanica. |
| ST9h | Completato | Bastione della Legge, assegnazione e durata dei dadi. |
| ST9h2 | Completato | Dadi del Bastione nella risoluzione dei danni. |
| ST9i | Completato | Trance dell’Ordine, azione bonus, costo e tiri. |
| ST9j | Completato | Cavalleria Meccanica e recupero degli usi singoli. |
| ST10 | Completato | Copertura delle 61 voci, importazione, multiclasse e registro finale. |

[Prove di progressione](../../test/sorcererProgression.test.js) su 140 profili, con livelli da Mago fino al 20° complessivo. Verificate le soglie 1, 6, 14 e 18 e i singoli incantesimi concessi ai livelli 1, 3, 5, 7 e 9. Superati 124 test mirati e le due build. VTT 14/14 prima e dopo, con confronto di Mente Aberrante 20, Ombre 14 con Warlock 6 e Ladro 11 con Mago 9.

## ST1 · Incantesimi conosciuti, trucchetti e Versatilità

Il libro offre la [lista da Stregone](../../src/sorcererSpells.js) nei limiti del livello della classe. Alle 129 voci PHB e 55 di Xanathar si possono aggiungere 21 incantesimi con l’[opzione di Tasha](../../src/sorcererOptions.js). Stregoneria Versatile è indipendente. La sostituzione di un trucchetto o di una scelta di Metamagia si effettua negli editor esistenti. Il DM verifica al tavolo il passaggio di livello.

L’editor tiene separati trucchetti e incantesimi conosciuti. Gli avvisi non cancellano scelte importate. Le concessioni di sottoclasse non occupano posti e un libro multiclasse conserva la classe di apprendimento. Le eccezioni delle singole origini sono previste nei lotti ST6–ST9.

[Prove del libro](../../test/sorcererSpells.test.js) incluse nei 188 test mirati superati. Riuscite entrambe le build. VTT 16/16 prima e 22/22 dopo. Mente Aberrante 20 esclude le concessioni già presenti. Ombre 2 con Warlock 18 può apprendere Individuazione del Magico e conserva la classe dopo il salvataggio, senza accedere a Passo Velato dalla lista da Stregone. La scheda del Ladro 11 con Mago 9 rimane invariata.

## ST2a · Ripristino Stregonesco

Il riposo breve della scheda e quello del gruppo recuperano automaticamente quattro punti al 20° livello da Stregone, senza superare il massimo. Il conteggio dipende dal livello di classe e dall’abilitazione del privilegio. Rimosso il recupero separato dalla scheda e dalla console. Il riposo lungo resta invariato.

[Prove di regressione](../../test/sorcererRest.test.js) individuali e di gruppo, inclusi massimo, privilegio disattivato, esclusione dei PG non selezionati e Annulla di punti e PF insieme. Prima della correzione fallivano i recuperi da 13 a 17 e da 18 a 20. Superati 531 test mirati e le due build. VTT 19/19 prima e dopo, con confronto della scheda. Lo Stregone 20 passa da 13 a 17. Lo Stregone 19 con Warlock 1 resta a 13 e recupera lo slot del Patto. Entrambi mantengono gli slot ordinari spesi.

## ST2b · Azione bonus per Fonte di Magia

Il controllo condiviso del turno vale per entrambe le conversioni in combattimento. La scheda non propone l’operazione se manca l’azione bonus, la console spiega il motivo e la conferma verifica il turno e le risorse. Fuori iniziativa sono consentite operazioni consecutive. Il rifiuto non modifica slot, punti o azione bonus.

[Prove di regressione](../../test/sorcererFont.test.js) con due errori riprodotti prima della modifica. Superati 772 test mirati e le due build. VTT 19/19 prima e dopo. Creare uno slot di 1° da 13 punti ne lascia 11 e usa il bonus. I comandi spariscono dopo la spesa e fuori turno. Annulla ripristina i punti, gli slot e la disponibilità dell’azione bonus.

## ST2c · Inventario degli slot temporanei

La [tabella del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes) fissa il costo in punti. Sei punti consentono uno slot di 4° e sette uno di 5° anche se il livello della classe non consente ancora di apprendere incantesimi di quel livello. Il libro continua ad applicare la propria progressione. La console usava impropriamente la progressione degli incantesimi conosciuti. Aggiornata anche la relativa attesa del test.

Gli slot risiedono nell’inventario. Eliminato il promemoria persistente che impediva una seconda creazione. Gli slot aggiunti si spendono uno alla volta anche dalla scheda e sopravvivono al riposo breve. Il riposo lungo ripristina i massimi ordinari.

[Prove di regressione](../../test/sorcererSlots.test.js) con tre errori iniziali riprodotti. Superati 832 test mirati e le due build. VTT 19/19 prima e dopo. Da sei slot di 1°, una spesa ne lascia cinque e Annulla ne ripristina sei. Il multiclasse Stregone 7 con Warlock 13 mostra lo slot di 5° creato separatamente dagli slot del Patto.

## ST2c2 · Scegliere lo slot da convertire

La scheda e la console offrono le [stesse scelte](../../src/sorcererFont.js). La scheda usa un selettore e un comando contestuale. Gli slot ordinari e del Patto di pari livello si scelgono separatamente. La conferma non spende un altro slot se nel frattempo quello scelto si è esaurito. A riserva piena la conversione non è disponibile. Per uno slot che supera i punti mancanti il selettore mostra quanto si recupera effettivamente. Nel libro lo slot extra senza massimo ordinario è indicato da +1.

[Prove di regressione](../../test/sorcererConversion.test.js) con tre errori iniziali riprodotti. Superati 835 test mirati e le due build. VTT 13/13 prima e 19/19 dopo. Con Stregone 15 e Warlock 5, conversione di uno slot del Patto di 3° da 14 a 15 punti, senza consumare i tre slot ordinari. Annulla ripristina le due riserve e l’azione bonus.

## ST2d · Guida Magica

Opzione dal 5° livello da Stregone. Dopo aver fallito una prova di caratteristica al tavolo il giocatore può spendere un punto per ritirare il d20, tenendo il secondo risultato. La scheda non chiede né il risultato della prova né l’abilità. Il comando scompare a zero punti.

[Prove di Guida Magica](../../test/sorcererGuidance.test.js) incluse nei 549 test mirati superati. Riuscite entrambe le build. VTT 13/13 prima e 18/18 dopo. Stregone 5 con Mago 15, spesa fuori turno, nessuna azione impegnata, Annulla di punto e comando. Verificata anche l’assenza del privilegio sullo Stregone 19 che non l’ha scelto e sulla scheda di un Ladro con livelli da Mago.

## ST3a · Metamagia di Tasha

Incantesimo Mirato e Incantesimo Trasmutato entrano nelle scelte dello Stregone e di Adepto di Metamagia. Mirato consente di ripetere un attacco con incantesimo mancato anche dopo un’altra Metamagia. Trasmutato cambia un tipo di danno elementale ammesso. In questo lotto il comando in scheda registra la spesa per una risoluzione al tavolo. Resta da integrare l’effetto nelle console.

[Prove di Metamagia](../../test/sorcererMetamagic.test.js) incluse nei 914 test mirati superati. Riuscite entrambe le build. VTT 13/13 prima e 21/21 dopo con spesa di due punti dalla riserva corretta, Annulla, confronto delle schede di Stregone con Mago, Stregone con Warlock e controllo su Ladro con Mago. La scheda del talento mostrava ancora il comando di spesa dopo aver esaurito i punti. Corretto in ST3b.

## ST3b · Incantesimo Rapido

La finestra di lancio propone Rapido se il tempo è un’azione, anche per un trucchetto. Nell’iniziativa serve il proprio turno con azione bonus libera. Il lancio ricontrolla l’opzione e la riserva prima della spesa. Il comando usa la stessa Cronologia dello slot e registra la restrizione agli altri incantesimi del turno. Fuori iniziativa si spendono solo le risorse. La scheda conserva il consumo manuale per il gioco al tavolo e lo nasconde quando i punti non bastano.

[Prove di Rapido](../../test/sorcererQuickened.test.js) incluse negli 856 test mirati superati. Riuscite entrambe le build. VTT 13/13 prima e 21/21 dopo con Eroismo su un alleato adiacente. Uno slot, due punti e l’azione bonus ripristinati insieme da Annulla. Confrontate le schede di Stregone 5 con Mago 15, Stregone 19 con Warlock 1 e Adepto a zero punti, Ladro 11 con Mago 9.

## ST3c · Incantesimo Distante e bersagli singoli

Per un punto, il contatto raggiunge 9 m e una gittata di almeno 1,5 m raddoppia. Controllo in selezione e alla conferma del lancio, anche con una regola di distanza specifica. Resta invariata la distanza massima tra i bersagli. La riserva è quella dell’opzione selezionata e l’azione bonus rimane libera. Le eccezioni esplicite del DM restano possibili.

[Prove di distanza](../../test/spellCasterRange.test.js) e [di spesa](../../test/sorcererQuickened.test.js) incluse negli 879 test mirati superati. Riuscite entrambe le build. VTT 17/17 prima e 25/25 dopo. Rimossa la selezione iniziale del lanciatore, Eroismo raggiunge Clara oltre il contatto soltanto con Distante. Verificati nome del destinatario, spesa e Annulla di punto e slot.

## ST3c2 · Metamagia senza pacchetti privati

Descrizione breve per il privilegio e per le sette opzioni PHB prive di un testo disponibile senza pacchetti. Le descrizioni importate hanno precedenza. Le scelte di Adepto di Metamagia ereditano il testo della classe. Nessun campo nuovo in scheda.

[Confronto delle dieci opzioni](../../test/sorcererMetamagic.test.js) incluso nei 1.233 test mirati superati. Riuscite entrambe le build. VTT 13/13 prima e 16/16 dopo, con confronto della scheda Stregone e di quella con il talento. Verificata anche la scheda Ladro 11 con Mago 9.

## ST3c3 · Gittata delle aree

La posizione iniziale del centro usa la portata di Distante. Il raggio, la geometria e gli spostamenti successivi della zona restano invariati. Durante il posizionamento la scelta è bloccata. Togliendo Distante prima del lancio si scartano la sagoma e i bersagli selezionati nella finestra. Per la sola anteprima non si spendono punti né slot.

[Prove di Frantumare](../../test/sorcererQuickened.test.js) incluse nei 943 test mirati superati. Riuscite entrambe le build. VTT 14/14 prima e 21/21 dopo con l’alleata a 27 m. Confrontati l’avviso di superamento dei 18 m e la nuova conferma entro 36 m. Verificati il raggio di 3 m, la selezione della sola alleata e il ritorno al posizionamento senza consumi.

## ST3c4 · Gittata di Catena di Fulmini

La distanza dal lanciatore al primo bersaglio passa da 45 a 90 m con Distante. I bersagli secondari restano entro 9 m dal primo. Il numero dipende dal livello dello slot. La stessa portata vale nella selezione, nella preparazione del comando e al controllo finale della mappa. Togliendo Distante si ricontrolla la catena già selezionata.

[Prove di selezione e risoluzione](../../test/spellCasterRange.test.js) incluse nei 948 test mirati superati. Riuscite entrambe le build. VTT 17/17 prima e 23/23 dopo con primo bersaglio a 60 m e secondo a 7,5 m da quest’ultimo. Verificata la rimozione della catena fuori portata dopo la rinuncia a Distante.

## ST3c5 · Gittata dei teletrasporti

Con Distante, Porta Dimensionale accetta una destinazione entro 300 m. Il passeggero deve sempre essere adiacente. Passo del Tuono raggiunge 54 m e mantiene l’area di 3 m intorno alla partenza. Cambiare la scelta di Metamagia invalida la destinazione estesa. Passo Velato e Passo Remoto hanno gittata personale e restano invariati.

[Prove di gittata e passeggeri](../../test/spellCasterRange.test.js) e [controlli sulle destinazioni](../../test/sorcererQuickened.test.js) inclusi nei 1.001 test mirati superati. Riuscite entrambe le build. VTT Porta Dimensionale 14/14 prima, 21/21 dopo con rinuncia e 23/23 con lancio a 225 m e Annulla di posizione, slot e punto. Passo del Tuono 14/14 prima e 20/20 dopo con scelta e revoca della destinazione a 42 m.

## ST3d · Incantesimo Esteso

Un punto raddoppia la durata a partire da un minuto, fino a 24 ore. La scelta segue lo slot e la variante. Sortilegio al quinto livello ha già raggiunto il limite. Immagine Maggiore dal sesto dura fino alla dissoluzione. In entrambi i casi il pannello evita una spesa inutile. Un effetto secondario a tempo non rende ammissibile un incantesimo istantaneo. Per gli effetti che coprono l’intero lancio anche la scadenza segue la durata estesa.

[Prove di Esteso](../../test/sorcererExtended.test.js) incluse nei 1.029 test mirati superati. Riuscite entrambe le build. VTT 19/19 prima e 21/21 dopo con Eroismo su Clara, da 10 a 20 round, concentrazione, punto e slot ripristinati insieme da Annulla. Oltre 10 round il riepilogo nasconde il contatore come per gli altri effetti lunghi. Verificate anche le schede multiclasse e il talento senza punti disponibili.

## ST3e · Trasmutato al lancio

[Incantesimo Trasmutato](https://dnd5e.wikidot.com/sorcerer) costa un punto. Nel menu della Metamagia compaiono solo gli altri cinque tipi tra acido, freddo, fuoco, fulmine, tuono e veleno. La selezione vale per quel lancio e conserva la fonte dei punti. Anteprima, resistenze, reazioni e Legame Potenziato del Druido seguono il tipo scelto. Cambiarlo annulla le eccezioni alle difese e le reazioni al danno del tipo precedente. Per i danni misti cambia solo la parte pertinente. Restano separati i danni differiti, le azioni successive e gli attacchi in console.

[Scelta e costo](../../test/sorcererTransmuted.test.js) e [danni misti](../../test/spellDamageParts.test.js) inclusi nei 1.090 test mirati superati. Riuscite entrambe le build. VTT 18/18 prima e 22/22 dopo. Morsa del Gelo da 10 contro resistenza al freddo porta da 18 a 13 PF, convertita in fuoco da 18 a 8. Verificate rinuncia, conferma e restituzione del punto e dei PF con un unico Annulla.

## ST3e2 · Trasmutato per il danno differito

La scelta rimane nel promemoria di fine turno e nella risoluzione del danno. Freccia Acida mancata conserva il dimezzamento iniziale e non genera il promemoria. Sfera al Vetriolo applica il danno differito solo a chi fallisce il TS. Le definizioni di base restano invariate per il lancio successivo.

[Prove di danno differito e resistenze](../../test/deferredSpellWorkflow.test.js) incluse nei 1.192 test mirati superati. Riuscite entrambe le build. VTT 21/21 prima e 25/25 dopo. Freccia Acida su un Ladro resistente all’acido con rinuncia a Schivata Prodigiosa, 10 danni da fuoco invece di 5 da acido e promemoria da 2d4 dello stesso tipo. Verificati slot di secondo livello, punto, PF e Annulla.

## ST3e3 · Trasmutato per le azioni successive

Dardo Stregato, Riscaldare il Metallo, Invocare il Fulmine, le meteore di Melf e Sfera della Tempesta mantengono il tipo di danno nella finestra delle azioni successive. Il costo resta sul lancio iniziale. Per Sfera della Tempesta resta contundente il danno dell’area. Solo il fulmine successivo cambia tipo. Per Dardo Stregato anche il legame sulla creatura riporta il tipo scelto.

[Prove di risoluzione e ripetizione](../../test/sorcererTransmuted.test.js) incluse nei 1.247 test mirati superati. Riuscite entrambe le build. VTT 25/25 prima e 29/29 dopo, compreso il turno successivo. Su un bersaglio resistente al fulmine il tiro da 6 produce 3 danni normalmente, 6 con il fuoco. Annullare la ripetizione conserva concentrazione e spesa del primo lancio.

## ST3e4 · Trasmutato per le aree persistenti

Per Nube Incendiaria, Creare Falò, Muro di Fuoco e Muro di Ghiaccio il promemoria legge il tipo di danno dalla specifica istanza dell’incantesimo del lanciatore. La zona mantiene frequenza, geometria e dadi. Il tipo resta negli avvisi in attesa, anche quando si riaprono. Nel catalogo di prova il menu offre cinque alternative per ciascuno dei 32 incantesimi coperti da ST3e–ST3e4.

[Prove di ingresso e fine turno](../../test/spellStaticZoneReminderCore.test.js) incluse nei 1.387 test mirati superati. Riuscite entrambe le build. VTT 24/24 prima e 26/26 dopo. Nube Incendiaria contro un Ladro con Elusione e resistenza al fuoco, due TS falliti e tiri di danno da 10 e 8. Da 18 PF a 16 e 14 con il fuoco, a 13 e 9 con il freddo. Il secondo danno non consuma altri punti o slot.

## ST3e5 · Trasmutato per i danni ricorrenti ed Elusione al lancio

Immolazione mantiene il nuovo tipo di danno nel TS ripetuto a fine turno. Miscela Caustica di Tasha lo conserva nel danno a inizio turno, senza introdurre un danno al lancio. Rimangono invariati l’aumento dei dadi con lo slot e la rimozione manuale della miscela. La scelta è disponibile per 34 incantesimi.

La verifica ha evidenziato anche una differenza tra anteprima e conferma del TS iniziale. Il calcolo dei PF ora considera la caratteristica indicata dal flusso di lancio quando manca nel comando, come fa il pannello. Verificati Immolazione e Intimorire Infernale con il Ladro, sia sul fallimento sia sul successo. Il TS successivo di Immolazione non dimezza il danno sul successo e quindi non attiva Elusione.

[Prove di Elusione](../../test/classFeatureEvasion.test.js) e [promemoria ricorrenti](../../test/sorcererTransmuted.test.js) inclusi nei 1.441 test mirati superati. Riuscite entrambe le build. VTT prima 19/21. Con due TS falliti e tiri da 10 e 8, il Ladro resistente al fuoco scendeva da 18 a 13 e poi a 9 PF. Dopo la correzione 21/21 con il fuoco, da 18 a 16 e poi a 12 PF. Con il freddo 25/25, da 18 a 13 e poi a 5 PF. Nessun costo aggiuntivo al secondo tiro.

## ST3e6 · Trasmutato per la Sfera Congelante

Si sceglie il tipo al lancio immediato o quando si trattiene il globo. Il globo riporta il danno aggiornato in base allo slot e all’elemento scelto. L’esplosione usa lo stesso elemento per le reazioni e per le difese dei bersagli. Annulla ripristina il globo e i PF conservando la spesa iniziale.

[Prove di risoluzione e Annulla](../../test/spellSlotSpendUndo.test.js) incluse nei 1.458 test mirati superati. Riuscite entrambe le build. VTT 25/25 prima e 27/27 dopo. Sullo stesso bersaglio resistente al freddo, il tiro da 10 porta da 18 a 13 PF con il freddo e da 18 a 8 PF con il fuoco. Uno slot di 6° e un punto alla preparazione con Trasmutato, nessuna nuova spesa all’esplosione.

## ST3e7 · Trasmutato per Palla di Fuoco Ritardata

L’elemento rimane associato alla perla mentre accumula dadi. Il riepilogo, il tipo indicato alla detonazione e le resistenze applicate ai PF leggono la stessa scelta. Le istanze precedenti prive di scelta conservano il fuoco.

[Prove di accumulo e detonazione](../../test/delayedBlastFireballWorkflow.test.js) incluse nei 1.470 test mirati superati. Riuscite entrambe le build. VTT 25/25 prima e 27/27 dopo. Sul Ladro resistente al fuoco, un tiro da 10 con TS fallito porta da 18 a 16 PF con il fuoco e da 18 a 13 PF con il freddo. La detonazione non consuma altri punti o slot.

## ST3e8 · Freccia Folgorante

Il colpo e l’esplosione conservano lo stesso elemento, con tiri e difese separati. Anche su un mancato si applica prima il dimezzamento e poi la difesa pertinente. Il cerchio ancorato usa il centro effettivo della pedina anche quando non è allineata alla griglia. Resta attiva la verifica della posizione alla conferma.

[Prove di colpo e area](../../test/lightningArrowDirectHit.test.js) e [geometria](../../test/areaGeometryFixes.test.js) incluse nei 1.552 test mirati superati. Riuscite entrambe le build. VTT prima 23/26 per il disallineamento del centro. Dopo la correzione 26/26 con il fulmine e 28/28 con il fuoco. Con due tiri da 10, due bersagli resistenti al fulmine e il secondo con Elusione, i danni sono 5 e 2 con il fulmine, 10 e 5 con il fuoco. Un solo Annulla ripristina i PF di entrambi.

## ST3e9 · Punizione Incandescente e Punizione Tonante

L’elemento scelto al lancio determina il tipo del danno aggiuntivo al colpo. Per Punizione Incandescente cambia anche quello del d6 a inizio turno. Il tiro salvezza su Forza di Punizione Tonante, la spinta e la condizione Prono restano invariati. Il pannello usa la CD del lancio anche per l’effetto differito. Se la scheda non fornisce la CD, il promemoria evita di indicare zero.

[Prove di Trasmutato](../../test/sorcererTransmuted.test.js) e [CD del promemoria](../../test/spellApplicationPlanCore.test.js) incluse nei 1.608 test mirati superati. Una prova sui testi privati di 41 incantesimi è stata saltata in loro assenza. Riuscite entrambe le build. VTT per Punizione Incandescente 26/26 prima, 29/29 dopo con il freddo e 27/27 con il fuoco e CD 16. Con tiri da 10 e 6 contro resistenza al fuoco, da 18 a 13 e poi 10 PF con il fuoco, da 18 a 8 e poi 2 PF con il freddo. VTT per Punizione Tonante 23/23 prima e 25/25 dopo. Su un bersaglio resistente al tuono, 5 danni con il tuono e 10 con il freddo, Prono in entrambi i casi sul TS fallito.

## ST3f · Incantesimo Preciso

Quando il pannello richiede un TS al lancio, Preciso abilita Proteggi sui bersagli selezionati fino al modificatore di Carisma, minimo uno. Protetto imposta un successo e lo conserva anche se si impostano gli esiti in blocco. Revocare la scelta ripristina il risultato precedente. Si applicano gli effetti del successo previsti nel 2014, compresi dimezzamento ed Elusione. Il pannello ricontrolla i bersagli e il punto della classe o del talento prima della spesa.

[Prove di Preciso](../../test/sorcererSaveMetamagic.test.js) incluse nei 1.610 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 23/23 prima e 32/32 dopo. Con Palla di Fuoco da 10, il bersaglio protetto passa da 18 a 13 PF. Verificati anche la revoca sul Ladro, il limite di un bersaglio con Carisma +1 e Annulla di PF, slot e punto. Il comando usa lo stile dei filtri nella stessa riga del nome.

## ST3g · Incantesimo Intensificato

La [regola del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Metamagic) dà svantaggio a un solo bersaglio sul primo tiro salvezza. Se il pannello richiede quel tiro, la riga selezionata segnala Svantaggio senza imporre un esito. Il risultato rimane quello del dado fisico. La scelta si può revocare e spostare. Non si aggiungono condizioni permanenti. Per i TS risolti interamente al tavolo rimane la spesa in scheda. Per il talento vale D14, con il dubbio sulle riserve miste in registro.

[Prove di Intensificato](../../test/sorcererSaveMetamagic.test.js) incluse nei 1.611 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 23/23 prima e 31/31 dopo. Palla di Fuoco con due bersagli, svantaggio spostato dal primo al secondo e risultato fisico conservato. Annulla ripristina i tre punti, lo slot e i PF.

## ST3h · Incantesimo Celato

Il [Sage Advice Compendium 2014](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) distingue un lancio privo di componenti da uno che mantiene la componente materiale. Celato rimuove V e S. Se manca M, il pannello non propone le reazioni alla percezione del lancio, conservando Ladro di Incantesimi e le reazioni al danno. Nessuna modifica alle condizioni e agli effetti già applicati.

[Prove di Celato](../../test/sorcererSubtle.test.js) e [reazioni](../../test/reactionPrompt.test.js) incluse nei 1.660 test mirati superati. Una prova saltata per assenza dei testi privati. Verificate le componenti su 477 incantesimi. Riuscite entrambe le build. VTT 19/19 prima e 21/21 dopo per ciascuna delle due prove con incantatori avversari. Controincantesimo scompare per Inaridire e rimane per Disintegrazione. Verificati slot, punto e Annulla.

## ST3i · Incantesimo Raddoppiato sui benefici

Per i [requisiti del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Metamagic) e i casi dubbi del [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) il solo limite numerico non basta. Primo gruppo di 30 incantesimi su una creatura, esclusi gli effetti che permettono anche oggetti o altri bersagli. Il costo segue lo slot effettivo, con un punto per i trucchetti. Il limite passa a due soltanto per il lancio selezionato. Nessuna deroga permanente. La conferma richiede due creature diverse, un’unica spesa e una sola concentrazione.

[Prove di Raddoppiato](../../test/sorcererTwinned.test.js) con controlli su Adepto, costo, cambio di livello e capienza. 1.663 test mirati superati e una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 21/21 prima e 24/24 dopo. La prima prova ha rivelato una scrittura su uno stato immutabile del pannello. Corretta con una copia locale. Eroismo al 1° su Bruno e Clara per 10 round con un punto e uno slot. Annulla ripristina i costi ed entrambi i bersagli.

## ST3i2 · Incantesimo Raddoppiato con tiri salvezza

Il pannello estende la scelta a 34 incantesimi con salvezza. Ciascun bersaglio conserva il suo esito, le difese e la distanza dal lanciatore. Nel lancio al livello base non si applica il vincolo di prossimità tra creature previsto da alcuni incantesimi per lo slot superiore. Il limite di due vale anche durante la risoluzione e la verifica sulla scena. Il normale controllo sul massimo non viene aggirato.

[Prove di Raddoppiato](../../test/sorcererTwinned.test.js) con bersagli distanti, terzo bersaglio, gittata, livelli superiori ed esiti opposti. 1.665 test mirati superati, una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 21/21 prima e 26/26 dopo. Blocca Persone al 2° livello su Bruno e Clara oltre 9 m tra loro. Solo Clara resta paralizzata. Una concentrazione, due punti e uno slot. Annulla ripristina lo stato di tutte e tre le creature.

## ST3i3 · Cure con Incantesimo Raddoppiato

Otto incantesimi aggiuntivi. Cura Ferite e Parola Guaritrice conservano il tiro del tavolo, limitando la cura ai PF mancanti di ciascun destinatario. Guarigione, Parola del Potere Guarire, Salvare i Morenti e Rigenerazione seguono i flussi esistenti. Ristorare Inferiore e Superiore conservano separatamente l’effetto scelto per ciascuna creatura. La scelta non si estende alle cure di massa e a Trasferimento di Vita.

[Prove di Raddoppiato](../../test/sorcererTwinned.test.js) incluse nei 1.711 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 21/21 prima e 24/24 dopo. Cura Ferite da 6 PF porta Bruno da 9 a 15 e Clara da 18 a 20. Un punto, uno slot e un unico Annulla per i costi e le due cure.

## ST3i4 · Due attacchi distinti

Dardo Tracciante, Tocco Gelido e Raggio di Gelo usano due attacchi quando si sceglie Raddoppiato. Il pannello chiede i danni solo dei colpi a segno. Le difese, le reazioni, il critico e gli effetti sul colpo sono individuali. La Cronologia distingue il mancato e i danni dei due attacchi. Un solo lancio e un solo Annulla anche con due mancati. Le [descrizioni 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells) e il [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) guidano la selezione. [Freccia Acida](https://roll20.net/compendium/dnd5e/Acid%20Arrow) ammette un bersaglio generico, perciò resta tra i casi rimessi al DM.

[Prove di attacco](../../test/sorcererTwinnedAttacks.test.js) incluse nei 1.749 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 23/23 prima, 28/28 con un colpo e un mancato, 30/30 con un colpo e un critico. Schivata Prodigiosa offerta a Clara, 6 e 8 danni distinti, vantaggio sul prossimo attacco solo contro chi è stato colpito. Verificati costi e Annulla.

## ST3i5 · Lanci registrati con Raddoppiato

Dieci incantesimi risolti al tavolo possono registrare entrambe le creature e spendere i punti insieme al lancio. Deflagrazione Occulta è disponibile soltanto prima del 5° livello complessivo. Il limite viene ricontrollato sul personaggio, anche se il pannello non conosce il numero di raggi. Dardo di Fuoco consente oggetti e Dardo di Caos può colpire altre creature. Restano esclusi.

[Prove di Raddoppiato](../../test/sorcererTwinned.test.js) incluse nei 1.769 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 19/19 prima e 22/22 dopo. Globo Cromatico registrato con Bruno e Clara, PF invariati, un punto e uno slot. Annulla ripristina entrambe le risorse.

## ST3i6 · Soglie delle Parole del Potere

Raddoppiato ammette altri nove incantesimi, incluse le Parole del Potere Uccidere, Stordire e Dolore. Con Stordire e Dolore il controllo precedente lasciava passare tutto il gruppo se almeno una creatura rientrava nella soglia. Ora si applicano le condizioni ai soli bersagli idonei. Se entrambe le creature superano il limite si registra comunque la spesa.

[Prove di soglia](../../test/sorcererTwinnedThreshold.test.js) con riproduzione del difetto e verifica dopo la correzione. 1.800 test mirati superati e una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 20/20 prima e 23/23 dopo. Parola del Potere Stordire riguarda Clara a 150 PF e lascia Bruno a 151 PF senza effetti. Annulla toglie la condizione e restituisce lo slot di 8° e gli otto punti.

## ST3i7 · Due forme con Metamorfosi

Ogni bersaglio usa il proprio selettore di forma e i propri limiti. Una sola concentrazione mantiene entrambe le forme. Metamorfosi Pura consente anche oggetti e resta esclusa dalla proposta automatica.

[Prova di integrazione delle forme](../../test/transformationHpIntegration.test.js) con ritorno ai PF originali alla fine della concentrazione. 1.902 test mirati superati e una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 21/21 prima e 25/25 dopo. Bruno diventa un lupo con 11 PF e Clara un orso con 34. Annulla ripristina rispettivamente 9 e 18 PF e restituisce lo slot e i quattro punti.

Nel catalogo di 477 incantesimi, 95 identificativi sono ammessi dal controllo di Raddoppiato al livello base, compresa Deflagrazione Occulta per un personaggio sotto il 5° livello. La disponibilità in partita richiede anche il livello, le scelte e le risorse del personaggio. Restano da verificare i casi con attacco seguito da salvezza o collegamenti persistenti.

## ST3i8 · Raggi con Incantesimo Raddoppiato

Il [Raggio di Infermità del 2014](https://dnd5e.wikidot.com/spell:ray-of-sickness) richiede due attacchi, danni distinti e un tiro salvezza per ogni colpo a segno. Il TS decide solo l’avvelenamento. [Raggio di Indebolimento](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#RayofEnfeeblement) mantiene l’effetto soltanto su chi viene colpito.

[Prove di attacco](../../test/sorcererTwinnedAttacks.test.js) incluse nei 1.904 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 24/24 prima e 31/31 dopo. Clara subisce 6 danni e resta avvelenata, Bruno subisce 8 danni da critico e supera il TS. Verificati reazione, slot, punto e Annulla.

## ST3i9 · Dardo Stregato

[Dardo Stregato](https://dnd5e.wikidot.com/spell:witch-bolt) usa due attacchi distinti. La ripetizione applica un solo d12 ai bersagli ancora collegati allo stesso lancio. La conferma ricontrolla i due legami e le distanze. Se uno dei bersagli è stato mancato al lancio, si usa il flusso ordinario per l’unico legame. Il DM gestisce la copertura totale e la fine del legame come per il lancio semplice.

[Prove di attacco e ripetizione](../../test/sorcererTwinnedAttacks.test.js) incluse nei 1.959 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 29/29 prima e 36/36 dopo. Con un 6 sul dado Clara perde 3 PF grazie alla resistenza e Bruno perde 6 PF. Annulla ripristina i PF senza toccare la concentrazione e i costi del lancio iniziale.

## ST3i10 · Due esiti diversi con un lancio

[Flusso di Energia Negativa](https://dnd5e.wikidot.com/spell:negative-energy-flood) risolve il danno sul vivente e i PF temporanei sul non morto con lo stesso tiro, rispettando le difese e i PF temporanei preesistenti. [Duello Obbligato](https://dnd5e.wikidot.com/spell:compelled-duel) applica le restrizioni ai soli bersagli che falliscono il TS. Le altre cause di fine anticipate restano alla valutazione del tavolo.

[Prove di risoluzione](../../test/sorcererTwinnedAttacks.test.js) incluse nei 1.991 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 22/22 prima e 26/26 dopo. Clara scende da 18 a 5 PF e Bruno ottiene 6 PF temporanei senza perdere PF. Verificati costo di cinque punti, uno slot e ripristino con Annulla.

## ST3i11 · Vincolo di Interdizione

[Vincolo di Interdizione](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#WardingBond) applica le difese ai due destinatari dello stesso lancio. Il danno subito da ciascuno raggiunge una volta il lanciatore. Se a fine risoluzione il lanciatore cade a 0 PF, si chiudono entrambi i vincoli. [Interdizione alla Morte](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#DeathWard) lascia invece il lanciatore a 1 PF e conserva i vincoli. La distanza durante il mantenimento, gli anelli e i lanci successivi restano alla verifica del tavolo.

[Prove di integrazione](../../test/reactionHpIntegration.test.js) con danni simultanei, danni diretti e ad area, difesa salvavita, vincolo di un altro incantatore e Annulla. Aggiornata anche l’anteprima che annunciava la fine del vincolo a 1 PF. 2.221 test mirati superati e una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 22/22 prima e 25/25 dopo. Verificati due protetti, un’ora senza concentrazione, un solo slot, due punti e Annulla.

## ST3i12 · Allucinazione di Forza

[Allucinazione di Forza](https://dnd5e.wikidot.com/spell:phantasmal-force) conserva i due bersagli scelti prima del posizionamento. Un singolo fenomeno ha una sola sagoma. La posizione decide quando ricordare il danno, mentre ogni TS decide chi percepisce l’illusione. Il tavolo verifica che non si tratti di costrutti o non morti.

[Prove di risoluzione e posizionamento](../../test/spellAreaResolutionExecutor.test.js) incluse nei 2.255 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 26/26 prima e 31/31 dopo. Clara fallisce il TS e percepisce l’illusione. Bruno supera il TS. Il lanciatore nella sagoma resta escluso. Verificati slot, due punti, una concentrazione e Annulla.

## ST3i13 · Contagio e verifica di Raddoppiato

[Contagio](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#Contagion) richiede due attacchi fisici. Il pannello chiede i due esiti solo con Raddoppiato, conserva la verifica della portata per entrambi e avvia il tracciamento esistente sui soli colpiti. Due mancati registrano il lancio e la spesa. La sequenza della malattia preesistente è discussa nel [registro](Registro-revisione.md).

Su 477 incantesimi del catalogo, il controllo dell’opzione al livello base ne ammette 103 prima di verificare le risorse e i livelli del singolo personaggio. Di questi, 52 passano dalla risoluzione ad area e 51 dalla gestione del lancio, inclusi quelli risolti al tavolo. La disponibilità effettiva dipende anche dal livello dello slot e, per Deflagrazione Occulta, dal livello complessivo. Seguiti i criteri del [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) per i casi dubbi. Debilitazione e Trasferimento di Vita coinvolgono anche i PF del lanciatore con lo stesso tiro, quindi la gestione di eventuali eccezioni resta al DM.

[Prove di Contagio](../../test/contagionWorkflow.test.js) con i quattro esiti possibili, portata e costo del lancio incluse nei 2.264 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 24/24 prima e 29/29 dopo. Clara viene colpita e Bruno mancato. Verificati slot, cinque punti e Annulla.

## ST3j · Incantesimo Mirato

[Mirato di Tasha](https://dnd5e.wikidot.com/sorcerer) consente di ripetere un d20 mancato e costa due punti, anche insieme a un’altra opzione. Il giocatore tiene il nuovo tiro fisico e aggiorna l’esito. La scelta rimane associata a quel bersaglio fino alla conferma. Per Coltello di Ghiaccio vale il solo attacco primario. Un normale TS non attiva la scelta. Il pannello non spende punti per il nuovo tiro se il lancio viene neutralizzato prima dell’attacco.

[Prove di costo e ripristino](../../test/sorcererQuickened.test.js) con Rapido, riserva unica o due riserve distinte, punti insufficienti e cambio di turno. 2.266 test mirati superati e una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 31/31 prima e 33/33 dopo. Dardo Tracciante Raddoppiato colpisce Clara e manca Bruno. Mirato compare soltanto su Bruno. Al nuovo tiro il giocatore registra un critico. Verificati reazione di Clara, danni distinti, un solo slot, tre punti e Annulla.

Per i lanci che il pannello registra senza conoscere il tiro resta il consumo manuale della scheda. Le altre console sono comprese nella verifica ST3l.

## ST3k · Incantesimo Potenziato

La [regola del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Metamagic) e il [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) consentono la spesa di un punto per ritirare fino al modificatore di Carisma in dadi di danno, con un minimo di uno. Il limite vale per tutto il lancio, anche con più raggi. Il giocatore tiene i nuovi risultati e scrive i totali nei campi già presenti.

Il comando compare quando si tirano danni. Distingue la metà con un TS riuscito, il mancato di Freccia Acida, i raggi dannosi di Spruzzo Prismatico e i dardi assegnati. Si combina con Mirato e con la scelta iniziale. Il controllo finale riunisce le spese della stessa riserva e distingue i punti di Adepto. Un lancio impedito prima dei tiri esclude il costo dei ritiri.

[Prove](../../test/sorcererQuickened.test.js) incluse nei 2.291 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 32/32 prima e 36/36 dopo. Su Dardo Tracciante Raddoppiato con Mirato e Potenziato, Clara subisce 9 danni e Bruno 8 da critico. Verificati reazione, slot, quattro punti e Annulla.

## ST3l · Potenziato dopo il lancio

Nella console di un incantesimo attivo il tiro di danno singolo, anche su due bersagli collegati, può usare Potenziato solo se non è già stato usato su quel lancio. La scelta è accanto al totale. Invocare un’altra volta Dardo Stregato non costa un altro slot. Si applica il limite di un uso della stessa opzione per lancio indicato nel [Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium).

La spesa distingue classe e talento e resta nella stessa voce di cronologia dei danni. Il contesto del lancio conserva l’uso di Mirato e Potenziato per le azioni successive. Una finestra aperta in precedenza non può ripetere una spesa già registrata o ricreare una concentrazione terminata.

[Prove di regressione](../../test/sorcererTwinnedAttacks.test.js) comprese nei 2.293 test mirati superati, uno saltato per assenza dei testi privati. Entrambe le build riuscite. VTT 37/37 prima e 40/40 dopo. Al secondo turno Dardo Stregato infligge 3 danni a Clara resistente e 6 a Bruno. Annulla riporta entrambi ai PF del primo turno, restituisce il punto e riabilita Potenziato senza restituire lo slot o spezzare la concentrazione.

## ST3l2 · Attacchi successivi al lancio

La console degli incantesimi attivi propone Mirato sul mancato e Potenziato quando si tirano danni. Per Lama del Disastro la scelta del nuovo tiro distingue i due attacchi anche sullo stesso bersaglio. Un cambio di bersaglio invalida il nuovo tiro. Un solo Potenziato copre il totale dei dadi consentiti dal Carisma. Le spese si sommano tenendo separate le riserve di classe e talento.

La riduzione degli usi di Corona di Stelle conserva la Metamagia già usata. L’aggiornamento riguarda solo l’istanza in corso. Il consumo di punti e il danno sono annullabili insieme.

[Prove di regressione](../../test/sorcererTwinnedAttacks.test.js) incluse nei 2.295 test mirati superati, uno saltato per assenza dei testi privati. Entrambe le build riuscite. VTT 19/19 prima e 20/20 dopo. Con Arma Spirituale, Bruno manca Clara, usa Mirato, la colpisce e sceglie Potenziato. La conferma spende tre punti. Ai cinque danni si aggiungono una sola volta i sette di Ira dell’Ordine, portando Clara da 18 a 6 PF.

## ST3l3 · Danno ad area degli incantesimi attivi

La scelta di Potenziato dipende dagli esiti dei bersagli ancora inclusi nell’area. Un tiro salvezza riuscito può lasciare metà danno. I bersagli immuni da soli non richiedono il tiro. Il colpo di Freccia Folgorante e lo scoppio condividono un solo uso, anche quando il colpo manca e il bersaglio prende metà danno. Mirato riguarda gli attacchi con incantesimo e resta escluso dal tiro dell’arma.

[Prove di regressione](../../test/sorcererTwinnedAttacks.test.js) con Invocare il Fulmine e Freccia Folgorante incluse nei 2.296 test mirati superati, uno saltato per assenza dei testi privati. Entrambe le build riuscite. VTT 29/29 prima e 30/30 dopo. Con Freccia Folgorante trasmutata in fuoco, un solo punto per Potenziato copre il danno su Bruno e lo scoppio su Clara. Annulla ripristina i PF e il punto di Potenziato. Restano spesi lo slot e il punto per Trasmutato alla preparazione.

## ST3l4 · Punizioni preparate

Il comando Potenziato compare insieme al danno del colpo preparato. La scelta riguarda i dadi aggiuntivi della punizione. Il tiro dell’arma resta al tavolo. La spesa verifica l’istanza in preparazione, la scheda, il turno e i punti disponibili. Se il colpo manca, la preparazione rimane. Se cambia il turno o è già stato risolto lo stesso colpo, la vecchia finestra non può addebitare il punto.

[Prove di regressione](../../test/sorcererQuickened.test.js) incluse nei 2.297 test mirati superati. Una prova saltata per assenza dei testi privati. Entrambe le build riuscite. VTT 30/30 prima e 31/31 dopo. Punizione Incandescente al 3° livello viene trasmutata in freddo alla preparazione. Il colpo usa Potenziato una volta e Bruno passa da 18 a 8 PF. Al turno di Bruno il TS fallito infligge altri 6 danni da freddo senza costi ulteriori. Annulla sul colpo restituisce il punto e riapre la preparazione mantenendo Trasmutato.

## ST3l5 · Danni ricorrenti

Per un promemoria che richiede dadi di danno il comando Potenziato usa l’incantesimo di origine, risalendo dal singolo effetto o dalla zona. Il punto è dell’incantatore. La scelta vale soltanto per un lancio ancora presente che non abbia già usato Potenziato. Una cura, un danno fisso o un effetto senza il suo incantesimo non richiedono il comando. Se il tiro salvezza o Elusione elimina il tiro di danno, non si spende nulla.

[Prove di regressione](../../test/sorcererQuickened.test.js) incluse nei 2.319 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 31/31 prima e 33/33 dopo. Il giocatore tiene il punto al colpo di Punizione Incandescente e lo usa solo al turno di Bruno. Il TS fallito porta il bersaglio da 8 a 2 PF. Annulla riporta Bruno a 8 e restituisce il punto mantenendo gli effetti del colpo.

Il [controllo degli avvisi di turno](../../test/spellAreaIndex.test.js) ha rilevato un caricamento anticipato del catalogo degli incantesimi. La verifica iniziale legge soltanto il tipo di danno, il riferimento al lancio e le capacità dell’incantatore. Le regole di Metamagia si caricano su richiesta quando servono. La prova mirata comprende 122 verifiche superate.

## ST3l6 · Detonazione di Palla di Fuoco Ritardata

La perla calcola i bersagli presenti al momento dello scoppio. Se non ci sono bersagli o se tutti evitano il danno grazie a Elusione, non chiede Potenziato. La conferma verifica il lancio ancora presente, il turno e la riserva corretta. La spesa segue la risoluzione dell’area e la fine della concentrazione.

[Prove di regressione](../../test/sorcererQuickened.test.js) incluse nei 2.320 test mirati superati. Una prova saltata per assenza dei testi privati. Entrambe le build riuscite. VTT 29/29 prima e 30/30 dopo. La perla trasmutata in freddo detona su Clara. Elusione riduce da 10 a 5 il danno del TS fallito. Si spende un punto per Potenziato. Annulla ripristina i PF e quel punto mantenendo spesi lo slot di 7° e il punto di Trasmutato.

## ST3l7 · Rilascio e globo trattenuto

Al rilascio, solo Mirato e Potenziato si applicano al tiro fisico del momento. Il controllo comprende l’identificativo della preparazione e lo slot originario. Le scelte di slot e di spesa restano nascoste per un lancio già pagato. Un vecchio pannello non può consumare punti per una nuova preparazione dello stesso incantesimo.

[Integrazione di Palla di Fuoco](../../test/spellReadiedReleaseIntegration.test.js) con preparazione, reazione e un punto. Annulla ripristina la reazione, i PF, il punto e la preparazione. 2.364 test mirati superati. Una prova saltata per assenza dei testi privati. Riuscite entrambe le build. VTT 28/28 prima e 29/29 dopo. Sfera Congelante trattenuta e trasmutata in fuoco resta al 6° e tira 10d6. Clara passa da 18 a 8 PF. Annulla ripristina il globo e il punto di Potenziato. Restano spesi lo slot e il punto per Trasmutato.

## ST4a · Antenato e resistenza

Nel [PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#DraconicBloodline) i dieci antenati corrispondono a cinque tipi di danno. L’editor propone una sola scelta in Antenato Draconico, salvata con le normali opzioni di classe. I cinque valori aiutano a risolvere la stessa capacità e non alterano il censimento. Lingua e prove di Carisma con i draghi restano al tavolo.

Al 6° livello da Stregone la resistenza di Affinità Elementale costa un punto per un’ora e segue il tipo salvato. Una richiesta discordante viene respinta prima della spesa. Le schede senza un tipo univoco mantengono la scelta all’uso. [Prove](../../test/sorcererDraconic.test.js) sui cinque tipi, configurazioni ambigue e cambi di origine. 913 test mirati superati, uno saltato. Entrambe le build riuscite. VTT 16/16 prima e 19/19 dopo. Stregone 6/Mago 14 passato da fuoco a freddo con una sola scelta salvata, resistenza freddo, punti da 4 a 3 e PF invariati. Verificate anche le schede Stregone 19/Warlock 1 senza scelta e Ladro 11/Mago 9.

## ST4b · Un tiro di danno nella console degli attacchi

Come indicato nel [PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#DraconicBloodline), il bonus è facoltativo e vale per un solo tiro di danno del lancio, anche con più raggi o balzi. La console verifica di nuovo tipo e Carisma al momento della registrazione. Il critico non raddoppia il modificatore. Se manca l’antenato la console ammette solo i cinque elementi e la conferma del tipo resta al tavolo.

[Prove](../../test/sorcererAffinityAttacks.test.js) con critico, Fiotto Acido, Globo Cromatico, Raggio Rovente e Dardo di Caos. 1.176 test mirati superati ed entrambe le build riuscite. VTT 13/13 prima e 17/17 dopo. Stregone 8/Mago 12 con antenato di fuoco, Raggio di Gelo escluso e Dardo di Fuoco con tiro 6 e Carisma 3. Da 18 a 9 PF, poi 18 con Annulla. Controllate anche le schede del Chierico e del Ladro/Mago.

## ST4c · Affinità nel pannello Incantesimi

L’indicazione facoltativa accanto alla formula usa il tipo di danno dopo Trasmutato, una sola volta sul tiro pertinente. Come per Legame Migliorato il tavolo inserisce il totale finale, che include l’eventuale bonus. Nessuna seconda somma, nessun campo aggiuntivo. [Prove](../../test/sorcererAffinityPanel.test.js) con più componenti, cure, Trasmutato e Legame Migliorato. 557 test mirati superati ed entrambe le build riuscite. VTT 23/23 prima e 24/24 dopo. Morsa del Gelo trasmutata in fuoco con totale 10 porta Clara da 18 a 8 PF. Tornando a freddo scompare il bonus e la resistenza porta l’anteprima a 13. Annulla ripristina PF e punto. Il controllo visivo ha evidenziato la formula base 1d6 anche al livello complessivo 20, da correggere in ST4c2.

## ST4c2 · Livello del personaggio per i trucchetti

La formula dei trucchetti con danni crescenti nel pannello Incantesimi usa la progressione della console attacchi, sul livello complessivo del lanciatore. Se il livello è ignoto rimane la progressione scritta. Il totale inserito e il calcolo dei PF restano invariati. [Prove delle soglie](../../test/sorcererAffinityPanel.test.js) al 5°, 11° e 17° livello, anche dopo Trasmutato, e del livello mancante.

825 test mirati superati ed entrambe le build riuscite. VTT 24/24 prima e 25/25 dopo. Su Stregone 6/Mago 14 la formula di Morsa del Gelo trasmutata in fuoco passa da 1d6 a 4d6, con lo stesso bonus facoltativo di Carisma. Il tiro totale di 10 produce gli stessi PF in anteprima e alla conferma. Annulla ripristina i PF e il punto.

## ST4d · Resilienza Draconica

Secondo [PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#DraconicBloodline) e [Sage Advice](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium) la CA senza armatura è un’alternativa alle altre formule. Nelle statistiche si può applicare 13 + Des, con lo scudo se già dichiarato. Nessuna proposta se manca Des, se è dichiarata un’armatura o se la CA presente è almeno pari. La scelta resta al tavolo quando l’equipaggiamento è ignoto. I PF massimi comprendono 1 PF per livello da Stregone. La scheda non conosce il massimo precedente a questo beneficio. I PG conservano il totale sul token.

[Prove di CA e importazione](../../test/sorcererResilience.test.js), 789 test mirati superati ed entrambe le build riuscite. VTT 17/17 prima e 18/18 dopo. Stregone 6/Mago 14 con Des +3 da CA 13 a 16 dopo conferma, PF 18/20 invariati. Nessun comando per lo Stregone con CA 17 e il Ladro/Mago.

## ST4e · Ali di Drago

Al 14° la velocità di volo segue il passo attuale. L’attivazione e il congedo volontario consumano ciascuno l’azione bonus del proprio turno sulla scheda e nella console. Il DM può correggere lo stato a mano. Con armatura dichiarata si conferma che sia adattata alle ali. Se l’equipaggiamento è ignoto decide il tavolo. Una conferma tardiva dopo il cambio del turno non spende il bonus.

[Prove di turno, armatura e Annulla](../../test/sorcererWings.test.js). Il confronto nel VTT ha segnalato un errore riproducibile anche nella versione precedente della scheda durante il cambio turno. Fonte di Magia ora inizializza l’etichetta direttamente senza richiamare la proprietà onchange del menu. 864 test mirati superati ed entrambe le build riuscite. VTT 12/13 prima con l’errore di console, 17/17 dopo e 18/18 nella ripetizione con verifica della Fonte di Magia. Controllati anche il ripristino delle ali e il congedo al turno successivo.

## ST4f · Presenza Draconica

[PHB 2014, Discendenza Draconica](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#DraconicBloodline). Dal livello 18 la scelta fra Paura e Venerazione costa un’azione e 5 punti stregoneria. L’aura dura al massimo dieci round e richiede concentrazione. Si conferma l’eventuale interruzione di una concentrazione precedente.

Quando un nemico inizia il turno entro 18 m, il promemoria esistente chiede l’esito del TS Saggezza con CD su Carisma. Un fallimento applica una sola condizione legata all’aura anche se la creatura si allontana. Un successo blocca i successivi tiri per lo stesso Stregone. Il DM rimuove l’immunità dopo 24 ore di gioco.

[Prove di attivazione, cambio di concentrazione, esiti e Annulla](../../test/sorcererPresence.test.js). 1.141 test mirati superati e due build riuscite. Confronto VTT con Stregone 18/Mago 2, Bardo 15/Guerriero 5 e Ladro 11/Mago 9. Prima 15/15. La prima verifica della modifica ha rilevato la lettura anticipata dello stato della capacità. Dopo la correzione 18/18, compresi la spesa dei punti, l’azione e un solo Spaventato dopo il tiro fisico fallito.

## ST5a · Onde di Caos e innesco dell’Impulso

[Magia Selvaggia, PHB 2014](https://dnd5e.wikidot.com/sorcerer:wild-magic). Il DM decide se chiedere il d20, una volta per turno dopo un incantesimo da Stregone di livello 1 o superiore. Con 1 si passa al d100. Al 14° il giocatore può confrontare i due risultati nella scheda e inserisce nella finestra dell’Impulso solo quello scelto. Nessun tiro automatico dopo un lancio da un’altra classe.

Onde di Caos spende l’uso al momento del tiro fisico, senza creare una condizione permanente. Il recupero su tiro diretto richiesto dal DM è esplicito, solo a risorsa spesa. Si registra con l’esito e viene annullato insieme. Un recupero già avvenuto blocca la conferma superata. Resta il recupero al riposo lungo.

[Prove di risorsa e cronologia](../../test/wildMagicSurgeIntegration.test.js). 1.184 test mirati superati e due build riuscite. VTT 15/15 prima e 22/22 dopo. Verificati d100 11 senza recupero e 41 con ripristino e Pianta in vaso, più le altre due schede multiclasse.

## ST5b · Incantesimi dell’Impulso e Metamagia

Il d100 apre il pannello esistente con l’origine del lancio. La [sessione](../../src/spellUnifiedPanelRoutingCore.js) lega l’esclusione della [Metamagia](../../src/metamagicCast.js) all’incantesimo generato dall’Impulso. Sono escluse anche le opzioni del talento e quelle al tiro dei danni. Un altro incantesimo, oppure un lancio ordinario senza slot, mantiene le opzioni a cui ha diritto.

[Prove di selezione e di spesa](../../test/sorcererSaveMetamagic.test.js). 484 test mirati superati ed entrambe le build riuscite. VTT 15/15 prima e 15/15 dopo. Inserendo 07 nel d100, Palla di fuoco si apre al 3° livello senza slot. Prima offriva Rapido e Trasmutato, dopo non compare il menu. Invariate le schede multiclasse di controllo.

## ST5c · Piegare la Fortuna

Dal 6° livello da Stregone il [suggerimento di reazione](../../src/reactionCandidatesCore.js) compare per il tiro per colpire di un’altra creatura alleata o nemica, prima di registrare l’esito. Con un attacco di gruppo si distingue la singola vittima. Nessun limite di distanza prefissato. Il DM verifica la visibilità e sceglie se aggiungere o sottrarre il d4 fisico. Per le prove e i tiri salvezza al tavolo rimane il comando nella scheda e nella console.

La reazione e due punti stregoneria si spendono e si annullano insieme. Il suggerimento sparisce dopo l’uso. Se il DM deve correggere la situazione può ancora autorizzare l’eccezione «Usa comunque» dalla console. L’eccezione riguarda solo la reazione già segnata. Restano i controlli su punti, incapacità e cecità senza vista cieca.

[Prove di innesco, costo e annullamento](../../test/sorcererBendLuck.test.js). La verifica estesa ha identificato due prove dell’eccezione manuale. Dopo averla preservata sono passati 1.881 test mirati ed entrambe le build. VTT con Stregone 6/Mago 14 e altre due schede multiclasse. Attacco PG 11/11 prima e 16/16 dopo, azione del mostro 12/12 prima e 16/16 dopo.

## ST5d · Bombardamento Magico

Dal 18° da Stregone della Magia Selvaggia il giocatore può ritirare uno dei dadi che mostrano il massimo e aggiungerlo al totale, una volta per turno. I singoli dadi restano al tavolo. L’indicazione compare accanto al danno nel pannello incantesimi e fra le note dell’attacco con incantesimo, senza campi supplementari. Il limite viene gestito al tavolo come per Aggressore Selvaggio.

[Prove di livello, multiclasse, dadi e totale](../../test/sorcererBombardment.test.js). 1.625 test mirati superati e due build riuscite. VTT 22/22 prima e 23/23 dopo. Provati Morsa del Gelo, Trasmutato, resistenza, anteprima, spesa e Annulla con Stregone 18/Mago 2, oltre alle due schede di controllo.

## ST5e · Scudo spettrale, 51–52

L’esito dura dieci round. L’effetto [registra](../../src/wildMagicSurgeCore.js) sia +2 CA sia l’immunità a Dardo Incantato. La CA sulla scheda rimane invariata. L’eventuale nota personalizzata del DM non eredita automaticamente il beneficio.

[Prove di applicazione, disattivazione e Annulla](../../test/wildMagicSurgeIntegration.test.js). 507 test mirati superati ed entrambe le build riuscite. VTT 17/17 prima e dopo, con CA effettiva salita da 16 a 18 nella console avversaria. Le prove verificano anche che lo scudo blocchi ogni dardo.

## ST5f · Impulsi a inizio turno, 01–02 e 15–16

Il primo risultato ricorda il d100 a ogni inizio turno per un minuto e segnala di ignorare una ripetizione del medesimo risultato. Il secondo usa il promemoria di Rigenerazione con 5 PF proposti. Si conferma la cura sul bersaglio ferito, senza applicarla già al momento dell’Impulso. Il [salvataggio dell’effetto](../../src/wildMagicSurgeRuntime.js) conserva l’identificativo dello Stregone necessario a verificare la fonte.

[Prove di inizio turno, conferma, ripetizione e PF massimi](../../test/wildMagicSurgeIntegration.test.js). 510 test mirati superati ed entrambe le build riuscite. VTT 16/16 prima e 19/19 dopo. Lo Stregone a 12 su 20 PF rimane a 12 fino al turno successivo e sale a 17 alla conferma. La stessa attivazione viene riconosciuta come già risolta.

## ST5g · Invisibilità e bersagli della tabella

Il 69–70 include lo Stregone e le creature indicate dal DM entro 9 m. Il 89–90 riguarda solo lo Stregone, che non si può neppure sentire. [L’invisibilità dell’Impulso](../../src/wildMagicInvisibility.js) termina per chi attacca, anche se manca, o lancia un incantesimo registrato. Restano gli effetti delle altre fonti e degli altri bersagli. Il 73–74 richiede una sola creatura estratta dal DM entro 18 m, anche lo Stregone. Il 95–96 conta ciascun bersaglio una volta.

[Prove di applicazione, attacco, lancio e annullamento](../../test/wildMagicSurgeIntegration.test.js). 1.861 test mirati superati ed entrambe le build riuscite. VTT 18/18 prima e dopo. Prima del cambio soltanto Bruno e Clara diventavano invisibili e Bruno restava tale dopo un mancato. Adesso anche Alessia riceve l’effetto e solo Bruno lo perde. Console e schede multiclasse invariate.

## ST5h · Scadenze degli Impulsi 31–32, 41–42 e 67–68

Il Piano Astrale e Spaventato terminano a fine del turno successivo dello Stregone. La Pianta in vaso e la sua incapacità scadono insieme a inizio del turno successivo. Se lo Stregone scende a zero PF, [la stessa operazione che registra il danno](../../src/effectsMutations.js) interrompe i due effetti. Il tavolo decide la casella del ritorno e la creatura più vicina.

[Prove di inizio e fine turno, effetti indipendenti e Annulla](../../test/wildMagicSurgeIntegration.test.js). Riprodotti i quattro errori prima della modifica. Dopo la correzione sono passati 392 test mirati e le due build. VTT 16/16 prima e dopo. Sulla multiclasse Stregone 5 e Mago 15 i due effetti del 41–42 conservano i 18 PF e hanno la stessa scadenza, legata allo Stregone. Schede delle altre classi invariate.

## ST5i · Danni degli Impulsi 65–66 e 83–84

Il DM indica le creature sulla mappa e inserisce il tiro comune nel campo Totale dell’Impulso. Il [comando](../../src/wildMagicSurgeRuntime.js) verifica i PF e i 9 m prima della scrittura. Il fulmine raggiunge fino a tre bersagli. Per il drenaggio si sommano i danni necrotici dopo le difese, compresa la parte assorbita dai PF temporanei. Se lo Stregone è tra i selezionati subisce il danno prima della cura. Si conservano gli avvisi di concentrazione e un unico Annulla.

Dubbio per il riepilogo finale · 83–84. Il testo indica tutte le creature entro 9 m senza escludere esplicitamente lo Stregone. Aggiungerlo automaticamente oppure lasciarlo nella selezione del DM cambia il danno, la concentrazione e l’eventuale passaggio a zero. Si consiglia di includerlo nella selezione esplicita, come indica la finestra, così il DM controlla i destinatari prima di applicare i danni.

[Prove di selezione, difese, PF temporanei, morte, interdizione e annullamento](../../test/wildMagicSurgeIntegration.test.js). 427 test mirati superati e due build riuscite. VTT 18/18 prima e dopo. Bruno e Clara scendono da 18 a 11 PF con 7 da fulmine, poi a 7 PF con 4 necrotici. Alessia sale da 18 a 20 su 20. Controllate anche le schede multiclasse.

## ST5j · Luce radiosa, immunità e azione immediata

La [Luce radiosa](../../src/wildMagicLight.js) del 75–76 dura dieci round. Alla fine di ogni turno, se la creatura si trova entro 1,5 m, riceve Accecato fino alla fine del proprio turno successivo. Si verifica la distanza tridimensionale, si rispettano le immunità anche dei mostri e si rinnova l’effetto una sola volta. Per il 73–74 si controlla anche l’immunità ad Avvelenato. Il promemoria del 81–82 termina a fine del turno in corso. L’azione va usata immediatamente al tavolo, senza consumare Azione Impetuosa.

Dubbio per il riepilogo finale · 75–76. La fonte rientra tra le creature entro 1,5 m. Si consiglia di includerla come fa il controllo di fine turno. Escluderla risparmierebbe allo Stregone la cecità senza un’eccezione esplicita nella tabella. Il DM può rimuovere la condizione dal tracker.

[Prove di ingresso, uscita, rinnovo e immunità](../../test/wildMagicSurgeIntegration.test.js). 356 test mirati superati e due build riuscite. La prova iniziale senza tracker aperto non elaborava il cambio turno. Con il tracker GM aperto il confronto VTT supera 19/19 prima e dopo. Alessia e Bruno vengono accecati al termine dei rispettivi turni, Clara fuori portata rimane indenne. Schede multiclasse invariate.

## ST5k · Aumento di taglia, 93–94

La [categoria successiva](../../src/wildMagicSize.js) vale per le verifiche di Uccisore di Giganti, Lupo, Infestazione e Fiamme. La mappa usa la taglia nota del profilo o della forma temporanea. Le categorie Piccola e Media occupano entrambe una casella. Non si aggiungono modificatori di Forza o danni. Il ridimensionamento ordinario lascia la precedenza alla gestione specifica delle pedine dei boss e della Potenza del Gigante.

Dubbio per il riepilogo finale · 93–94. In assenza di una taglia dichiarata si potrebbe dedurla dall’immagine o chiedere un dato in più. Si consiglia di conservare il promemoria temporaneo e lasciare al tavolo l’ingombro in questi casi. Si evita così di trattare una pedina Piccola come Media o di alterare un’immagine personalizzata.

[Prove di taglia, sovrapposizione e ripristino](../../test/wildMagicSurgeIntegration.test.js). 692 test mirati superati e due build riuscite. VTT 15/15 prima e 17/17 dopo. Controllate sulla mappa una casella iniziale, due per lato durante l’Impulso e il ritorno alla scala iniziale con Annulla. I PF rimangono a 18 su 20. Schede multiclasse invariate.

## ST5l · Tempo di lancio e componenti, 27–28 e 49–50

Nel [pannello incantesimi](../../src/spell-unified-panel.js) il 27–28 usa l’azione bonus per i lanci da un’azione. Si verifica la disponibilità in combattimento, si esclude Rapido e si conserva l’altra Metamagia scelta. La preparazione di un’azione non ammette questi lanci. L’Impulso non addebita di nuovo l’azione al rilascio o alla risoluzione di un incantesimo già lanciato. I lanci imposti dalla tabella rimangono separati.

Con le bolle rosa del 49–50 il pannello blocca una componente verbale nota. Celato può eliminarla. Per gli incantesimi senza dati sui componenti decide il tavolo.

[Prove di disponibilità e costi](../../test/sorcererQuickened.test.js). 529 test mirati superati e due build riuscite. VTT 20/20 prima e 21/21 dopo. Eroismo Esteso dura 20 round e consuma uno slot e un punto. Ora usa anche la bonus senza punti ulteriori. Annulla ripristina i costi e conserva l’Impulso. Controllate le altre schede e la dicitura nel campo del lanciatore.

## ST5m · Svantaggio e danno massimo, 21–22 e 33–34

[Il pannello di lancio](../../src/wildMagicCast.js) applica separatamente lo svantaggio al primo incantesimo con TS iniziale e il massimo al primo che infligge danni. Se coincidono, li consuma nello stesso comando. La risoluzione di effetti già attivi non li consuma. Si mostra lo svantaggio accanto alla CD per il tiro fisico e si evita la spesa ridondante di Intensificato. Per le formule note si propone il massimo, ricalcolato quando cambia lo slot. Un valore inserito dal DM resta modificabile. Quando non si tirano dadi si omettono i suggerimenti di Potenziato e Bombardamento. Tiri successivi, attacchi separati, dardi e formule non disponibili restano al tavolo.

[Prove di consumo e danno](../../test/wildMagicCast.test.js), 594 test mirati superati e due build riuscite. VTT 25/25 prima e 26/26 dopo. Stregone 18/Mago 2, Morsa del Gelo, TS con svantaggio CD 17, 24 danni su 4d6. La resistenza riduce a 12, Trasmutato in fuoco riporta a 24 e consuma un punto. Annulla ripristina i 38 PF, il punto e i due Impulsi. Verificate le schede multiclasse e la finestra prima e dopo il lancio.

## ST5n · Distanze, Reincarnazione e chiusura della tabella

[Applicazione degli Impulsi](../../src/wildMagicSurgeRuntime.js). Il DM seleziona le creature sulla mappa. Il 69–70 e il 95–96 comprendono lo Stregone e controllano i 9 m per le altre. Il 73–74 verifica i 18 m per la singola creatura estratta dal tavolo. Una selezione non valida lascia intatti gli effetti e Onde di Caos. Il 91–92 usa la stessa rilevazione di morte del Druido e avvisa solo dopo la conferma della modifica. A 0 PF con tiri contro morte non interviene.

**Decisione da riesaminare a fine revisione**. Per il 91–92 il plugin conosce la morte, ma non il consenso al ritorno, il nuovo corpo o i PF concordati. Si potrebbe avviare direttamente il ritorno a 1 PF oppure avvisare il DM e lasciargli confermare Reincarnazione. Si raccomanda il secondo comportamento adottato, che richiede al tavolo di risolvere subito il ritorno e non riscrive il personaggio.

Verificati i 50 intervalli della [tabella 2014](https://dnd5e.wikidot.com/sorcerer:wild-magic) con il [piano degli effetti](../../src/wildMagicSurgeCore.js). Oltre ai casi ST5a–m, gli incantesimi aprono il pannello esistente, il 39–40 usa il totale fisico, il 59–60 e il 99–00 ripristinano risorse. Il DM gestisce la vista, le creature evocate sotto il suo controllo, il punto libero dei teletrasporti, il ritorno dal Piano Astrale e gli effetti sugli oggetti. Per il 43–44 il promemoria dura dieci round e il tavolo gestisce la bonus e lo spostamento. Aspetto, età, prove di Percezione e conseguenze narrative restano al tavolo.

[Prove di integrazione](../../test/wildMagicSurgeIntegration.test.js). 445 test mirati superati e due build riuscite. VTT 14/14 prima e 15/15 dopo. Il 95–96 prima colpiva tutte e tre le pedine, compresa quella lontana. Ora blocca la selezione, consente la correzione senza ritirare il d100 e coinvolge solo Alessia e Bruno. Controllate le tre schede multiclasse e la finestra dell’Impulso.

## ST6a · Anima Divina, lista e affinità

Il [libro dello Stregone](../../src/sorcererSpells.js) propone anche trucchetti e incantesimi della lista base del Chierico con Magia Divina attiva. Si usa il livello da Stregone, senza ereditare i privilegi opzionali del Chierico. Le cinque affinità concedono rispettivamente Cura ferite, Infliggi ferite, Benedizione, Anatema e Protezione dal bene e dal male per Bene, Male, Legge, Caos e Neutralità. La [concessione](../../src/subclassSpellsCatalog.js) segue la scelta esistente e non consuma il limite di incantesimi conosciuti, anche se il libro importato conteneva già lo stesso incantesimo. Senza scelta non si presume alcuna affinità.

[Prove di lista e concessioni](../../test/sorcererDivine.test.js). 410 test mirati superati e due build riuscite. VTT 22/22 prima e 24/24 dopo. Verificate le schede Stregone 20, Stregone 2/Warlock 18 e Ladro 11/Mago 9. Bene e Caos mostrano le concessioni nel libro. Dardo tracciante rimane appreso come incantesimo dello Stregone dopo il salvataggio.

## ST6b · Sostituzione per Magia Divina

Dal 2° livello da Stregone, scegliendo nel [libro](../../src/initiative-card-modal.js) un incantesimo di livello accessibile del Chierico si può sostituire la concessione invece di apprenderlo normalmente. La scelta vale soltanto per l’affinità attuale, resta fuori dal conteggio e si può tornare alla concessione iniziale. Si controllano anche gli import e la riduzione di livello. La progressione di livello viene dichiarata al tavolo. Si conservano eventuali copie di un’altra classe, quelle manuali e quelle di origine incerta nei multiclasse.

[Prove di sostituzione](../../test/sorcererDivine.test.js). 572 test mirati, due build riuscite e VTT 23/23 prima e 25/25 dopo. Bruno, Stregone 2/Warlock 18, sostituisce Anatema con Dardo tracciante. Verificati anteprima, salvataggio con lista ordinaria vuota e riapertura. La scelta è assente per i trucchetti e per le altre classi.

## ST6c · Ali Ultraterrene

Dal 14° la scheda e la console Attacchi offrono attivazione e congedo volontario con la stessa azione bonus delle altre capacità. Restano il volo di 9 m indipendente dal passo, anche in armatura, e la correzione del DM senza addebito. Incapacitazione, stordimento e morte tolgono il volo e l’istanza attiva insieme. Le Ali di Drago mantengono le proprie regole.

[Prove di ali e turni](../../test/sorcererWings.test.js). 705 test mirati, entrambe le build e VTT 14/14 prima e 18/18 dopo. Verificati il pulsante fuori turno, il congedo al turno successivo, il ripristino con Annulla e tre schede multiclasse di livello 20.

## ST6d · Recupero Ultraterreno

Al 18° [Recupero Ultraterreno](../../src/sorcererDivine.js) verifica i PF attuali e massimi, la capacità di agire e l’azione bonus. Sotto metà dei PF massimi restituisce metà del massimo arrotondata per difetto, con un uso per riposo lungo. Cura, bonus e risorsa sono nello stesso comando. La scheda offre il valore effettivo, la console Attacchi usa le stesse verifiche.

[Prove di cura, soglia e riposi](../../test/sorcererRecovery.test.js). 802 test mirati superati e due build riuscite. VTT 11/11 prima e 17/17 dopo. Da 10 su 21 si passa a 20 su 21, i 3 PF temporanei restano e Annulla ripristina anche la bonus e l’uso. Con 10 su 20 la cura non è disponibile. Verificate le descrizioni delle Ali e del Recupero e le schede multiclasse.

## ST6e · Guarigione Potenziata e Prescelto dagli Dèi

Il DM conferma al tavolo l’incantesimo di cura e l’eventuale alleato entro 1,5 m. [Guarigione Potenziata](../../src/sorcererDivine.js) richiede un punto, vieta l’uso in caso di incapacità e registra un solo rilancio per turno in iniziativa, anche nel turno di altri. La cura si risolve una volta sola col totale definitivo dei dadi fisici. Prescelto dagli Dèi ricorda i 2d4 dopo un attacco mancato o un TS fallito e registra un uso per riposo breve o lungo.

[Prove di innesco e recupero](../../test/sorcererDivineTriggers.test.js). 771 test mirati, entrambe le build e VTT 11/11 prima e 17/17 dopo. Controllati costo, nessuna variazione autonoma dei PF, limite per turno, disponibilità fuori turno, Annulla e assenza di controlli sulle altre classi.

## ST7a · Occhi dell’Oscuro

[Scurovisione](../../src/tokenSensesCore.js) entro 36 m dal 1° livello, senza ridurre una portata maggiore e senza estendere alla normale scurovisione i benefici della Vista del Diavolo. Al 3° da Stregone [il libro](../../src/subclassSpellsCatalog.js) concede Oscurità senza incidere sul numero di incantesimi conosciuti, anche se il profilo importato la conteneva già.

[Verifica dei livelli](../../test/sorcererShadow.test.js). 453 test mirati, entrambe le build e VTT 22/22 prima e dopo. Oscurità compare fra le concessioni dello Stregone 20. Non compare per Stregone 2/Warlock 18. Controllata anche la scheda Ladro 11/Mago 9.

## ST7b · Oscurità a punti

Nel menu Spendi di Oscurità di 2° livello si può scegliere di spendere due punti stregoneria di classe. Solo quel lancio evita al suo autore Accecato nella zona. Il [ricalcolo dell’area](../../src/spellStaticZoneCore.js) rilegge l'istanza attiva sul token anche al rientro e distingue la zona creata con uno slot.

[Verifica di costi e zone](../../test/sorcererShadow.test.js). 742 test mirati, entrambe le build e VTT 20/20 prima e 22/22 dopo. Nella stessa zona Alessia passa da 4 a 2 punti, mantiene 3 slot e solo Bruno è accecato. Annulla ripristina il costo e rimuove l’effetto. Verificate anche le schede multiclasse.

**Decisione da riesaminare a fine revisione**. La visione dinamica del VTT tratta l'area oscurata in modo globale. Consiglio di mantenere l’eccezione nel tracker per il singolo lancio e affidare al DM la visibilità sulla mappa. Per rendere visibile quella zona solo al lanciatore servirebbe estendere il contratto del VTT. Attribuirgli la Vista del Diavolo estenderebbe il beneficio anche alle altre oscurità.

## ST7c · Forza della Tomba

Il [tiro a 0 PF](../../src/druidFortitude.js) distingue il TS Carisma dello Stregone da Tempra dei Non Morti. Il DM indica l’esito alla risoluzione dei danni. Interdizione alla Morte ha la precedenza. Il tracker esclude critici e radiosi riconosciuti e ricorda le esclusioni quando la causa manca. Solo il successo lascia il personaggio a 1 PF e consuma l’uso fino al riposo lungo. Nessun comando di consumo duplicato nella scheda.

[Prove di colpi, scritture dirette, danni ad area e Annulla](../../test/sorcererGrave.test.js). 771 prove mirate, entrambe le build e VTT 19/19 prima, 23/23 dopo. Debilitazione da 14 danni su Alessia a 4 PF propone CD 19. Il successo salva a 1 PF e Annulla restituisce PF e uso. Verificate le schede di due multiclasse Stregone e di un Ladro/Mago.

### ST7c UI · Comandi dello Stregone

Nella [scheda](../../src/initiative-card-modal.js) il pulsante di Recupero Ultraterreno indica «Recupera PF». La quantità prevista compare accanto ai dati dell’azione quando il recupero è disponibile. Piegare la Fortuna offre «Modifica tiro». Guarigione Potenziata e Guida Magica usano «Registra uso» perché il dado si ritira al tavolo. I costi si leggono nel testo della capacità.

815 test mirati e due build. VTT 15/15 prima e 20/20 dopo. Provati Stregone 18/Mago 2, Stregone 19/Warlock 1 e Ladro 11/Mago 9. Con 10 PF su 21 la cura riporta a 20, mantiene 3 PF temporanei e consuma l’uso e l’azione bonus. Il comando scompare e Annulla ripristina lo stato di partenza.

## ST7d · Segugio dei Presagi Nefasti

Dopo la selezione della preda entro 36 m, «Evoca Segugio» chiede una casella libera entro 9 m dalla preda. [La pedina](../../src/sorcererHound.js) usa il [Lupo Feroce 2014](https://www.dndbeyond.com/monsters/16841-dire-wolf) con le modifiche della [Magia delle Ombre](https://dnd5e.wikidot.com/sorcerer:shadow-magic). Taglia Media, mostruosità, 37 PF, CA 14 e PF temporanei pari a metà dei livelli da Stregone arrotondati per difetto. L’iniziativa è individuale, col tiro del tavolo. Il terreno occupato dalle creature ha costo doppio. Al DM restano visibilità, percorso diretto, oggetti disegnati sulla mappa e i 5 danni da forza se termina il turno al loro interno.

[Prove di creazione, congedo, danno e Annulla](../../test/sorcererHound.test.js). Controllati anche due Segugi sulla stessa preda e uno spostamento della preda prima della conferma. 872 test mirati, entrambe le build e VTT 16/16 prima, 22/22 dopo. Una Stregona 7/Maga 13 passa da 7 a 4 punti, spende l’azione bonus, conserva il turno e crea la pedina con 3 PF temporanei. Nessun comando estraneo sul Druido e sul Ladro/Mago.

## ST7d2 · Morso

La [console Attacchi](../../src/pc-attack.js) del Segugio offre soltanto Morso contro la preda. Un attacco in turno anche se manca. La preda resta l’unico bersaglio ammesso per un attacco di opportunità. Dopo un colpo il DM indica il TS Forza CD 13 e il fallimento applica Prono se il bersaglio non è immune. L’arrivo del Segugio usa la stessa casella dell’evocazione, senza dover scegliere due volte il punto.

[Verifiche](../../test/sorcererHound.test.js). 1265 test mirati, entrambe le build e VTT 24/24 prima e 28/28 dopo. La scheda ha un unico comando per l’evocazione. Verificato anche il Morso su Bruno da 5 a 2 PF, Prono e azione spesa.

## ST7d3 · Svantaggio ai TS

Il [pannello incantesimi](../../src/spellUnifiedPanelSceneProvider.js) verifica l’identità della preda, il lanciatore, il legame attivo e la distanza da almeno un Segugio vivo. Entro 1,5 m la riga della preda indica lo svantaggio ai tiri salvezza contro gli incantesimi dell’evocatore. Il tiro resta fisico.

[Verifica del vincolo](../../test/sorcererHound.test.js). 433 test mirati, entrambe le build e VTT 26/26 prima e dopo. Blocca Persone mostra l’indicazione solo sotto Bruno a una casella. Nel primo scenario, a 2 m, l’indicazione era assente come previsto.

## ST7d4 · Tattiche di Branco

Nella [console Attacchi](../../src/pc-attack.js) del Segugio il vantaggio appare sotto la CA della preda se accanto a lei c’è almeno un alleato del Segugio in grado di agire. La lista degli alleati è distinta dalla lista dei bersagli. Il Segugio può selezionare solo la sua preda.

[Verifiche](../../test/sorcererHound.test.js). 767 test mirati, entrambe le build e VTT 29/29 prima e dopo. Provate distanza, fazione, alleato stordito o a 0 PF, selezione e risoluzione di Morso con TS.

## ST7e · Camminare nelle Ombre

Dal livello 14 «Teletrasportati» riusa la scelta sulla mappa. La descrizione ricorda al tavolo di verificare luce fioca o oscurità sia alla partenza sia alla destinazione e la visibilità della casella. Il plugin verifica livello, turno, impedimenti, spazio libero e distanza fino a 36 m. Sposta solo lo Stregone e impegna il bonus alla conferma. Annulla ripristina posizione e bonus.

[Verifiche](../../test/sorcererShadowWalk.test.js). 572 test mirati, entrambe le build e VTT 12/12 prima e 16/16 dopo, inclusa la scomparsa del comando dopo il movimento e il controllo multiclasse.

## ST7f · Forma d’Ombra

«Trasformati» usa il bonus e 6 punti stregoneria. Il costo resta nella descrizione. Al turno successivo la riga attiva consente di tornare alla forma normale col bonus. Anche i comandi delle ali indicano solo il gesto. La forma termina dopo dieci round, in caso di incapacità o morte. Restano le resistenze preesistenti, con le eccezioni per forza e radioso.

Il movimento attraverso creature e oggetti alla stessa quota costa il doppio. Il controllo del movimento include anche il Segugio. A fine turno solo la sovrapposizione con un oggetto indipendente sulla mappa propone 5 danni da forza. Il DM verifica che lo Stregone sia davvero all’interno prima di confermare. Per gli ostacoli disegnati sulla mappa la verifica resta al tavolo.

[Verifiche](../../test/sorcererUmbralForm.test.js). 1.051 test mirati, entrambe le build e VTT 15/15 prima e 20/20 dopo. Verificati costo, turno, congedo, Annulla e assenza di comandi sulle altre classi. Con 4 punti il vecchio comando era visibile pur non potendo attivare la forma. Prova aggiuntiva VTT 12/12 dopo la correzione.

## ST8a · Magia Tempestosa, Portavoce del Vento e Guida della Tempesta

Nella scheda e nella console Attacchi «Vola» fa scegliere una casella libera entro 3 m. L’azione bonus è impegnata col movimento. L’esenzione dagli attacchi di opportunità vale per quello spostamento. Nessuna immunità per il resto del turno. Il tavolo verifica che sia subito prima o dopo un incantesimo di almeno 1° livello e che il percorso sia praticabile. Lingua, pioggia e direzione del vento rimangono descrittive.

[Prove](../../test/sorcererTempest.test.js). 836 test mirati, entrambe le build e VTT con confronto visivo. Scheda 12/12 prima e 16/16 dopo, console 3/3 e 6/6. La casella di Bruno ha impedito lo spostamento senza impegnare il bonus. Su una casella libera a 3 m lo spostamento è riuscito da entrambe le superfici. Annulla restituisce posizione e bonus.

## ST8b · Cuore della Tempesta

All’inizio del lancio, il DM verifica incantesimo, livello, danno e visibilità. La scelta resta distinta dalla risoluzione dell’incantesimo perché l’innesco precede anche un’eventuale interruzione. Nella scheda e in Attacchi il selettore già presente sceglie fra fulmine e tuono. «Applica danni» verifica i bersagli selezionati entro 3 m, compresa la quota. Un solo comando applica metà del livello da Stregone arrotondata per difetto, con le difese e i PF temporanei di ciascuno. Restano automatiche le due resistenze. Nessuna azione fittizia per il meteo.

[Verifiche](../../test/sorcererStormHeart.test.js). 910 prove mirate ed entrambe le build. VTT prima e dopo, scheda 12/12 e 15/15, console 3/3 e 5/5. Stregone 14 e Mago 6, 7 danni solo a Bruno. Corrette l’etichetta del bersaglio e la comparsa del comando disabilitato accanto a quello valido. Verificati anche la selezione mista non valida, Annulla, immunità, resistenza e vulnerabilità.

## ST8c · Furia della Tempesta

L’avviso dopo un colpo in mischia indica il danno da fulmine, pari al livello da Stregone, e la CD di Forza basata su Carisma e competenza totale. Il DM indica l’esito del tiro fisico e, in caso di fallimento, la distanza libera fino a 6 m. Un TS superato impedisce solo la spinta. La direzione deriva dalle posizioni delle pedine. Un unico Annulla ripristina reazione, PF e posizione.

[Verifiche](../../test/sorcererStormFury.test.js). 932 prove mirate ed entrambe le build. VTT 11/11 prima e 15/15 dopo. Alessia conserva i 3 danni della spada, Bruno subisce 14 danni da fulmine e arretra di 3 m. Provati anche attacco a distanza, TS superato, resistenza, spinta nulla e massima, reazione già spesa.

## ST8d · Anima del Vento

Dal livello 18 la velocità di volo è di 18 m. «Condividi volo» impegna l’azione e un uso che torna al riposo breve o lungo. Lo Stregone è incluso automaticamente, oltre alle creature selezionate entro 9 m, fino a 3 più il modificatore di Carisma. Per un’ora la velocità concessa da questo privilegio è di 9 m per tutti loro. Restano automatiche le immunità a fulmine e tuono.

[Verifiche](../../test/sorcererWindSoul.test.js). 980 test mirati, entrambe le build e VTT 12/12 prima e 15/15 dopo. Confermati i 600 round e il volo di Alessia e Bruno senza coinvolgere Clara. Provati i livelli 17 e 18, Annulla, il limite con Carisma negativo, il ritorno a 18 m e i due tipi di riposo.

## ST9a · Sostituzioni di Mente Aberrante e Anima Meccanica

In modifica del libro, «Sostituisci un incantesimo dell’origine» mostra gli incantesimi concessi dal livello raggiunto e le alternative di pari livello. Per [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) sono ammesse divinazione e ammaliamento, per [Anima Meccanica](https://dnd5e.wikidot.com/sorcerer:clockwork-soul) abiurazione e trasmutazione. Le opzioni provengono dalle liste di Stregone, Mago e Warlock nel perimetro del piano. Le concessioni restano separate dal limite di incantesimi appresi. Si può ripristinare l’originale.

Il libro salva solo gli scambi. Per importare anche schede avanzate il controllo verifica che ogni scambio sia assegnabile a un diverso livello da Stregone, mai prima della concessione. Il tavolo verifica il momento effettivo del passaggio di livello. La correzione di una scheda non richiede un registro della progressione.

[Prove](../../test/sorcererOriginSpells.test.js). 614 test mirati, entrambe le build, VTT 18/18 prima e 24/24 dopo. Provate entrambe le progressioni da 1 a 20, scuole, duplicati e multiclassi. Salvati e riletti Allarme → Armatura di Agathys e Braccia di Hadar → Sortilegio anche con il libro ordinario vuoto. Il Ladro/Mago non vede i controlli.

## ST9b · Conversazione Telepatica

La [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) sceglie una creatura visibile entro 9 m. Collega usa l’azione bonus, registra l’interlocutore e segue per dieci round per livello da Stregone la durata sulla fonte. Cambiare interlocutore sostituisce il legame precedente. Morte o incapacità dello Stregone lo interrompono. Il tavolo verifica linea di vista, lingue e distanza durante la conversazione. La scheda non gestisce i messaggi.

[Prove](../../test/sorcererTelepathy.test.js). 1.031 test mirati, entrambe le build, VTT 12/12 prima e 15/15 dopo. Con Stregone 14 e Mago 6 il collegamento a Bruno dura 140 round e il comando sparisce dopo l’uso. Provati anche cambio di bersaglio, Annulla, cecità, distanza, turno, stordimento e morte.

## ST9c · Difese Psichiche

Dal 6° livello della [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) la resistenza psichica esistente è affiancata dal vantaggio contro fascino e paura nelle indicazioni dei TS riconosciuti. Basta un solo avviso anche con più fonti di vantaggio. Il tiro resta fisico. Per le due origini di Tasha la scheda riporta gli incantesimi effettivamente conosciuti, comprese le sostituzioni, senza presentarli come preparati.

[Prove](../../test/sorcererPsychicDefense.test.js). 459 test mirati, entrambe le build, VTT 14/14 prima e 15/15 dopo. Charme su persone offre il vantaggio al solo Stregone idoneo. Provati anche livello 5 e 6, opzione disabilitata, TS senza fascino o paura, nomi italiani e sostituzione di Braccia di Hadar.

## ST9d · Stregoneria Psionica

Dal 6° livello della [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) il menu Spendi offre i punti per gli Incantesimi Psionici effettivi, incluse le sostituzioni. Il costo è il livello base dell’incantesimo. Lo slot resta la scelta ordinaria e serve per potenziare il lancio. Nessun addebito per il trucchetto. Al lancio si ricontrollano le concessioni e i punti disponibili dopo la Metamagia.

Quando si spendono punti non servono voce e gesti. Restano solo i materiali consumati, rilevanti per le reazioni che richiedono di vedere il lancio. Fra le opzioni verificate li consumano [Divinazione](https://roll20.net/compendium/dnd5e/Divination) e [Conoscenza delle Leggende](https://roll20.net/compendium/dnd5e/Legend%20Lore). Il tavolo verifica il possesso dei materiali.

[Prove](../../test/sorcererPsionic.test.js). 522 test mirati, entrambe le build, VTT 21/21 prima e 22/22 dopo. Charme su persone al posto di Braccia di Hadar costa un punto, lascia intatti i quattro slot e applica Affascinato. Annulla ripristina insieme costo ed effetto. Provati anche incantesimi estranei, materiali, punti insufficienti, soglia del 6°, privilegio disattivato e multiclasse.

## ST9e · Rivelazione della Carne

Dal livello 14 la [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) sceglie i benefici in scheda o in Attacchi. Trasformati usa l’azione bonus e un punto per beneficio per 100 round. Le velocità di volo e nuoto seguono il passo effettivo, mantenendo eventuali velocità superiori. Il tavolo verifica visibilità e copertura totale, fluttuare, respirazione, passaggi stretti e la spesa di movimento per liberarsi da prese o vincoli non magici. Le indicazioni associate alla trasformazione dipendono dai benefici scelti.

[Prove](../../test/sorcererRevelation.test.js). 997 test mirati, entrambe le build, scheda nel VTT 12/12 prima e 17/17 dopo, console 3/3 e 6/6. Verificati 13° e 14° con Mago, costo effettivo anche con richiesta manipolata, punti insufficienti, incapacità, selezioni duplicate, variazioni del passo, rilettura e Annulla. In entrambi i flussi Volo e Nuoto usano insieme due dei tre punti rimasti.

## ST9f · Implosione Distorcente

Al 18° livello della [Mente Aberrante](https://dnd5e.wikidot.com/sorcerer:aberrant-mind) Teletrasportati sceglie una casella libera visibile entro 36 m. Il primo uso si recupera al riposo lungo, i successivi costano cinque punti stregoneria ciascuno. La spesa segue l’azione e il teletrasporto. Entro 9 m dalla partenza il DM indica chi fallisce il TS Forza e il risultato comune di 3d10. Si applicano i danni da forza con dimezzamento, difese e PF temporanei. L’attrazione si risolve a partire dalla creatura più vicina, rispettando ingombri, destinazione e ostacoli rappresentati da pedine. Il tavolo verifica linea di vista, ostacoli disegnati e spostamenti tra quote diverse.

[Prove](../../test/sorcererImplosion.test.js). 1.117 test mirati, entrambe le build, VTT 12/12 prima e 20/20 dopo. CD 17, 13 danni e attrazione di Bruno, 6 danni a Clara senza spostarla. Verificati anche costo cambiato, riserva insufficiente, riposi, nessuna creatura, tutti i TS superati, annullamento della scelta, caselle occupate, cambi di turno o bersagli e Annulla di azione, risorse, danni e posizioni.

## ST9g · Ripristino dell’Equilibrio

Prima del d20 fisico con vantaggio o svantaggio, [Anima Meccanica](https://dnd5e.wikidot.com/sorcerer:clockwork-soul) può normalizzare il tiro in scheda o in Attacchi. La selezione indica chi tira. Se è vuota il bersaglio è lo Stregone. La capacità verifica distanza, cecità, reazione e usi. Al tavolo si verificano la visuale completa e la presenza di vantaggio o svantaggio prima del lancio del dado. La procedura non apre richieste per ogni prova. La scheda ricorda anche la regola di sostituzione di Magia Meccanica.

[Prove](../../test/sorcererBalance.test.js). 1.036 test mirati, entrambe le build, scheda nel VTT 12/12 prima e 15/15 dopo, console 3/3 e 5/5. Fuori turno con Stregone 1 e Mago 19 l’uso e la reazione lasciano cinque usi sui sei della competenza. Provati i confini dei 18 m, incapacità, riserva esaurita, riposi e Annulla.

## ST9h · Bastione della Legge

Dal 6° livello in Anima Meccanica, «Proteggi» assegna da uno a cinque d8 alla creatura visibile selezionata entro 9 m oppure allo Stregone. La prima scelta è già valida. Il menu mostra insieme i dadi e i punti stregoneria necessari. La protezione sulla creatura è l’unica riserva. Il nuovo uso rimuove il Bastione precedente della stessa fonte. Solo il riposo lungo dello Stregone lo scioglie. La visibilità dietro ostacoli resta al tavolo.

[Prove](../../test/sorcererBastion.test.js). 1.212 test mirati, entrambe le build, scheda nel VTT 12/12 prima e 15/15 dopo, console 3/3 e 5/5. Stregone 6 e Mago 14 con tre dadi su un alleato dalla scheda e un dado su di sé dalla console. Verificati soglia, distanza, riserva, azione, altre fonti, riposi e Annulla. Il menu riprende la forma di Fonte di Magia. Segue la spesa dei dadi al danno.

## ST9h2 · Assorbire un colpo con il Bastione

Nelle console Attacchi e Boss e nel pannello degli incantesimi con anteprima dei danni, la riga del Bastione appare solo per chi ha dadi. «Assorbi» permette di scegliere quanti d8 spendere e inserire il totale fisico. La riduzione segue i dimezzamenti e precede le resistenze. Il comando finale ricontrolla la protezione e aggiorna insieme PF e dadi senza usare la reazione. All’esaurimento rimuove la protezione. Restano al tavolo i danni fuori dalle risoluzioni assistite, comprese le modifiche dirette dei PF.

[Prove di integrazione](../../test/damageReactionIntegration.test.js). 1.608 test mirati, entrambe le build e VTT 5/5 prima e 14/14 dopo. Con 18 PF e tre dadi, un colpo da 12 e un tiro di 9 su due d8 lasciano 15 PF e un dado. Annulla ripristina la situazione iniziale. Provati anche Schivata Prodigiosa, l’area di Palla di Fuoco, il danno misto di un mostro, il cambio di riserva fra anteprima e scrittura e la leggibilità del menu nella console compatta.

## ST9i · Trance dell’Ordine

Dal 14° livello da Stregone, «Entra in trance» usa l’azione bonus e dura dieci round. La scheda e Attacchi mostrano il costo corrente prima della conferma. Il primo uso si recupera con un riposo lungo, i successivi costano 5 punti stregoneria. Se nel frattempo cambia il costo, il comando si ferma senza consumare risorse.

Gli attacchi contro lo Stregone ignorano le fonti di vantaggio riconosciute dalla console. Lo svantaggio resta applicabile. Ai suoi attacchi e tiri salvezza la console ricorda che può trattare un d20 di 9 o meno come 10. Il giocatore decide sul dado fisico, anche durante una prova di caratteristica.

[Prove di integrazione](../../test/sorcererTrance.test.js). 1.985 controlli mirati, entrambe le build e VTT 12/12 prima, 15/15 al primo uso e 19/19 nel confronto fra i due costi. Stregone 14 / Mago 6 con 14 punti invariati oppure da 8 a 3. Provati anche livello insufficiente, turno altrui, incapacità, scadenza, ripristino, Annulla e assenza di comandi estranei sulle altre schede.

## ST9j · Cavalleria Meccanica

Dal 18° livello di Anima Meccanica, «Scegli il cubo» apre la capacità nella console Attacchi. Lo strumento per le aree parte da una casella adiacente allo Stregone. Nel cubo di 9 m si possono distribuire fino a 100 PF fra le creature ferite, includendo a scelta lo Stregone all’origine. La scelta di terminare tutti gli incantesimi fino al 6° livello è indipendente per ciascun destinatario. Il DM gestisce gli oggetti, le riparazioni e gli effetti privi di un livello riconoscibile. Per le sole riparazioni si può confermare senza scegliere creature.

[Regole e risoluzione](../../src/clockworkCavalcade.js). Il comando «Evoca» impegna l’azione, usa la riserva giornaliera o 7 punti e applica tutto in una sola registrazione. Il cambio di turno, di costo, di posizione o di stato rilevante richiede una nuova verifica. Annulla ripristina PF, magie, riserva e azione. Gli incantesimi ripristinati possono tornare in fondo all’elenco.

[Prove di integrazione](../../test/sorcererCavalcade.test.js). 1.855 test mirati superati e 5 relativi ai testi privati saltati. Dopo aver rimosso il vecchio comando doppio, 169 verifiche mirate superate. Entrambe le build e VTT 12/12 prima, 21/21 dopo con la scheda, il disegno sulla mappa, il passaggio da 12 e 5 PF a 16 e 15 e il terzo personaggio fuori area a 12 PF invariati.

[Prove sulle riserve](../../test/classFeatureFixedRecovery.test.js). Per i massimi fissi definiti a una soglia si conserva il valore ai livelli successivi. La verifica arriva al 20° per Trance dell’Ordine, Cavalleria Meccanica, Anima del Vento, Implosione Distorcente, Maestà Inviolabile e Manto di Sussurri. Nella console esaurire il primo uso di Trance, Cavalleria o Implosione lascia visibile la riserva di punti utilizzabile.

## ST10 · Verifica delle sette origini

Confronto tra le tabelle locali, il catalogo giocabile e i [riscontri per capacità](../../src/sorcererCoverage.js) tramite `node scripts/audit-class2014.mjs stregone`. Sette origini per venti livelli, 140 profili e zero anomalie di corrispondenza. Le 56 voci importate diventano 61 con le aggiunte di Tasha. Per le singole scelte e i limiti dell’automazione valgono le verifiche di ST1–ST9.

| Fonte | Importate | In gioco | Meccanica | Scelta | Ausilio |
|---|---:|---:|---:|---:|---:|
| PHB 2014 | 24 | 24 | 20 | 4 | 0 |
| Xanathar | 21 | 21 | 18 | 1 | 2 |
| Tasha | 11 | 16 | 15 | 1 | 0 |
| Totale | 56 | 61 | 53 | 6 | 2 |

Le cinque aggiunte sono Incantesimi dello Stregone aggiuntivi, Stregoneria Versatile, Guida Magica e le Metamagie Mirato e Trasmutato. Portavoce del Vento e Guida della Tempesta rimangono descrittive. Il giocatore tiene i dadi fisici e il DM decide gli inneschi discrezionali. Le voci meccaniche possono richiedere una conferma, il risultato di un tiro o l’indicazione delle creature interessate.

[Prove di chiusura](../../test/sorcererCompletion.test.js). Verificate importazione, cambio di origine, riduzione di livello e multiclasse. Dieci voci hanno ricevuto descrizioni brevi in assenza dei testi privati. Il confronto del PHB tramite `node scripts/audit-phb2014.mjs` restituisce 4.297 confronti e zero anomalie. Test mirati 1.279 superati, 5 saltati per i testi privati. Dopo aver chiarito il limite di classe per gli incantesimi del multiclasse, altre 33 prove superate. Entrambe le build riuscite, VTT 12/12 prima e 15/15 dopo su Anima Divina 20, Ombre 2 / Mago 18 e Ladro 11 / Mago 9.

I dubbi su Incantesimi, Impulsi, Discendenza Draconica e Oscurità sono raccolti nel [registro condiviso](Registro-revisione.md).
