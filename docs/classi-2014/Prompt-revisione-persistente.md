# Take Initiative · Revisione delle classi in Persistent Mode

Prosegui autonomamente la revisione delle dodici classi di D&D 2014 nel repository `E:\Progetti\obr-initiative`. Completa il [piano delle classi](Piano-classi-2014.md) e i piani specifici, includendo tutte le sottoclassi di Manuale del Giocatore, Guida Omnicomprensiva di Xanathar e Calderone Omnicomprensivo di Tasha, le varianti e le opzioni già incluse, compreso il Ranger Revised. Mantieni distinte le regole del Ranger PHB e del Revised.

Il censimento VFX, la stima delle animazioni e lo sviluppo di nuovi effetti visivi saranno un lavoro separato. Preserva le integrazioni esistenti.

## Come proseguire

- Leggi `AGENTS.md`, il [registro](Registro-revisione.md), l’[indice](README.md) e il piano della classe. Controlla commit, modifiche locali, copie di prova, processi e risultati effettivi. Distingui cosa è sviluppato, verificato, integrato nel ramo principale e disponibile nell’app. Riparti dal primo punto ancora aperto. Preserva il lavoro altrui.
- Procedi per lotti coerenti, classe per classe. Porta avanti le verifiche di un lotto mentre prepari il successivo quando i due lavori sono indipendenti. Prima di ripetere una prova lunga controlla se è ancora attiva e se i risultati esistenti coprono la versione da integrare.
- Alla fine di ogni lotto aggiorna il piano con esito, verifiche e prossimo passo. Registra un commit locale distinto. Prosegui senza attendere conferma. Una domanda di stato o un chiarimento lasciano attivo il lavoro. Applica i criteri di interfaccia ai flussi modificati nel lotto. Il riesame generale dei lotti precedenti seguirà i cambiamenti dell’autore alla console Attacchi.
- Comunica i progressi attraverso esempi di gioco, risultati verificati e ostacoli concreti. Se una prova fallisce, riproduci il problema, correggilo e riprova. Se una dipendenza esterna blocca un punto, procedi sulle parti indipendenti. Rispetta eventuali richieste di pausa, le autorizzazioni e le regole dei repository. Niente push, pubblicazioni o aggiornamenti dell’installazione senza richiesta.

## Cosa spetta al plugin

Take Initiative aiuta il DM al tavolo con mappe proiettate, dadi fisici e schede gestite dai giocatori. Per ogni capacità verifica la fonte 2014, i prerequisiti, le opzioni e le interazioni. Se mancano dati affidabili, segnala la regola da verificare. Non inventare regole. Scegli il primo livello di supporto utile nel flusso di gioco.

1. **Automazione completa.** Applica la meccanica se il sistema possiede già dati, eventi e strumenti per farlo correttamente e ne deriva un vantaggio al tavolo.
2. **Automazione assistita.** Chiedi soltanto l’informazione che manca, nel momento in cui serve. Lascia i dadi fisici ai giocatori. Usa l’esito per applicare le conseguenze osservabili.
3. **Tracciamento.** Quando il tavolo risolve l’effetto, conserva soltanto risorse, durate, condizioni o stati che servono al plugin.
4. **Riferimento descrittivo.** Lascia al tavolo le capacità senza conseguenze gestite dal sistema. Una scelta motivata di questo tipo completa la revisione della capacità.

Prima di introdurre un dato, una scelta o un controllo, individua il comportamento di gioco che ne dipende. Mantieni ciò che determina attacchi, danni, resistenze, tiri salvezza gestiti, incantesimi, risorse, reazioni, condizioni, movimento, aure ed evocazioni. Lascia ai giocatori maestrie e competenze nelle abilità, lingue, strumenti, giochi, prove interamente fisiche, scelte narrative e benefici che riguardano soltanto la scheda cartacea. Evita sottosistemi creati per rendere rilevante una scelta altrimenti priva di effetti.

## Criteri UX/UI per i flussi modificati

Assumi come riferimenti la scheda personaggio dopo `b36b89fe` e la console Attacchi attuale. Applica la stessa cura alle capacità di classe, alle sottoclassi e ai talenti collegati. Limita le modifiche a ciò che migliora riconoscibilità, leggibilità e rapidità d’uso. Mantieni il linguaggio visivo e terminologico di Take Initiative.

- Privilegia le automazioni invisibili. Colloca ogni scelta nella capacità o nella console dove il giocatore sta già agendo. Mostra un comando contestuale solo quando è pertinente e utilizzabile. Rendi comprensibile l’eventuale indisponibilità attraverso lo stato già visibile.
- **Il pulsante indica l’azione.** Usa un verbo breve e un oggetto quando serve. Tieni fuori dall’etichetta costi, punti, usi, slot e tipo di azione. Evita etichette generiche come «Conferma consumo» quando si conosce l’effetto. Se il tavolo ha già eseguito l’azione e il plugin registra soltanto l’uso, usa «Registra uso». Non promettere un tiro automatico quando si usano dadi fisici.
- **Il costo deve essere comprensibile prima della conferma.** Riutilizza la riga della risorsa, i metadati della capacità o il selettore già presente. Se il costo dipende da una scelta, aggiorna il valore nello stesso punto. Distingui costo, disponibilità e risultato. Evita duplicati, nuove pillole e informazioni indispensabili affidate solo al passaggio del mouse o al colore.
- Controlla i menu a discesa anche quando sono inseriti direttamente nella riga dei comandi. Confrontali con un menu esistente della stessa superficie, per esempio Fonte di Magia nella scheda. Verifica gli angoli arrotondati, l’altezza, i margini interni, la freccia, la leggibilità delle opzioni e il focus. La prima opzione valida già visibile deve funzionare senza doverla riselezionare.
- Riusa gerarchia, caratteri, spaziature, allineamenti, contrasto, dimensioni dei comandi e stati di interazione della scheda e della console Attacchi. Cura il focus da tastiera, la leggibilità dei nomi lunghi e la stabilità del layout. Evita nuovi pannelli, contatori di configurazione, calcolatori accessori, spiegazioni superflue e note tecniche dell’audit.
- Verifica che il gesto più frequente resti facile da trovare e non richieda clic aggiuntivi. Ogni modifica deve giustificare lo spazio e l’attenzione richiesti. Estendi questo controllo ai lotti già integrati con una passata mirata sulle superfici condivise. Correggi le incoerenze trovate senza ridisegnare l’app.

| Esempio | Comando | Informazione nel contesto esistente |
| --- | --- | --- |
| Recupero Ultraterreno | Recupera PF | Cura prevista, uso disponibile e azione bonus |
| Piegare la Fortuna | Modifica tiro | Reazione, 2 punti stregoneria e modifica al dado fisico |
| Fonte di Magia | Crea slot | Livello scelto, punti necessari e punti disponibili |
| Spostamento di un effetto | Muovi | Azione bonus quando richiesta |

## Verifiche e integrazione

- Per ogni lotto controlla le fonti e le interazioni. Prova soglie di livello, multiclasse, scelte incompatibili, risorse insufficienti, riposi, concentrazione, condizioni, annullamento e ripristino quando pertinenti. Verifica che costo, azione ed effetto siano applicati una volta sola e annullati insieme. Preserva le fonti canoniche di PF, iniziativa e metadati.
- Rispetta la regola dello specchio. Esegui le prove mirate e, per l’integrazione, `npm test`, `npm run test:vtt`, `npm run build` e `npm run build:vtt`. Prova i flussi nel VTT di sviluppo in un ambiente isolato. Segui le istruzioni locali per i temporanei su E:. Mantieni il codice di Take Initiative nel suo repository.
- Confronta visivamente schermate reali prima e dopo, a parità di personaggio e situazione. Controlla la scheda compatta, la console pertinente, un multiclasse di alto livello e un personaggio estraneo alla modifica. Dove applicabile verifica l’uso disponibile, quello esaurito, il cambio di scelta e Annulla. Cerca costi sui pulsanti, comandi estranei, testi troncati, disallineamenti, scorrimento orizzontale o salti di layout. Correggi e ripeti la prova.
- Annota nel piano cosa cambia al tavolo, le prove effettivamente svolte, i limiti e cosa resta da fare. Non dichiarare disponibile nell’app una modifica provata soltanto in una copia di sviluppo.

## Consegna e punto di arresto

Risolvi autonomamente le decisioni ordinarie. In caso di dubbio progettuale scegli la soluzione meno invasiva e annota capacità, problema, alternative, raccomandazione e conseguenze per gioco e interfaccia nel registro comune.

L’autore ha autorizzato la consegna dopo MG10, compresi commit, push e integrazione nelle build di produzione e sviluppo.

1. Concludi i lotti del Mago, verifica entrambe le versioni del plugin e porta in `main` i lotti delle classi con la loro documentazione. Controlla cosa entrerà nel push, incluse le modifiche già presenti nella cronologia. Preserva le modifiche di altre attività.
2. Esegui le prove del VTT sulla versione candidata. Dopo l’esito positivo aggiorna `ti.lock` nel `main` di Take Initiative VTT al commit verificato del plugin. Registra gli aggiornamenti di consegna e verifica il push dei rami interessati confrontando i commit remoti con quelli locali.
3. Integra la stessa revisione nella build di sviluppo e in quella di produzione dell’app desktop. Verifica le versioni effettivamente caricate e prova nel VTT i flussi interessati. Riporta commit, prove, limiti e stato delle due build. Tieni distinta la pubblicazione su Owlbear dalle build dell’app.
4. Fermati alla consegna verificata. L’autore modifica autonomamente l’interfaccia della console Attacchi. La verifica trasversale delle dodici classi, la revisione UX/UI complessiva e la discussione dei dubbi residui ripartiranno dopo quei cambiamenti, su richiesta dell’autore. Il censimento VFX resta un’attività separata.
