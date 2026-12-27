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
| ST3e e seguenti | Aperto | Altre opzioni, combinazioni, console e tiri al tavolo. |
| ST4 | Aperto | Discendenza Draconica. |
| ST5 | Aperto | Magia Selvaggia e tabella degli esiti. |
| ST6 | Aperto | Anima Divina. |
| ST7 | Aperto | Magia delle Ombre. |
| ST8 | Aperto | Stregoneria della Tempesta. |
| ST9 | Aperto | Mente Aberrante e Anima Meccanica, incluse le sostituzioni. |
| ST10 | Aperto | Copertura di tutte le voci, importazione, multiclasse e registro finale. |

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
