# Warlock in Take Initiative! · Audit del Manuale del Giocatore 2014

> Fotografia iniziale al commit `6e7a4464`. Per lo stato dei lotti vedi [Avanzamento](./README.md).

**Il catalogo contiene tutte le 32 suppliche. La scheda non guida la scelta e solo quattro hanno un comportamento dedicato oltre alla scheda.** Due intervengono nel calcolo dei danni, una annota uno spostamento e una contribuisce alla visione del VTT. Nessuna delle 32 ha un pulsante di attivazione proprio nella scheda della classe.

Versione del plugin verificata `6e7a4464`, la stessa indicata da `ti.lock`. Confronto con il [Warlock nelle regole ufficiali 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Warlock) e con il [database italiano del Manuale, pp. 113–119](../../data/class-features/phb2014_classi_database_finale.json). Il database italiano è il riferimento per nomi e patroni anche fuori dalle regole gratuite. Il conteggio esclude le espansioni e la revisione 2024.

## Cosa vede il giocatore

In **Modifica → Capacità → Capacità attive**, dal 2° livello, il gruppo **Scelte di Suppliche Occulte** presenta caselle individuali. La voce generale è abilitata per impostazione iniziale. Le singole suppliche vanno spuntate e salvate. La scheda di lettura elenca quelle abilitate e le classifica tutte come «Promemoria Descrittivo», anche quando l’attacco o il VTT ne usano gli effetti.

Senza pacchetti privati, soltanto **Influenza Seducente** e **Sussurri Stregati** hanno il testo della regola incluso. Le altre 30 rimandano al pacchetto del Manuale del Giocatore. Importare i testi migliora la consultazione e lascia invariata la gestione degli effetti. Non è stato esaminato il contenuto privato di alcun browser.

### Scelta e avanzamento

| Livello da warlock | 1 | 2–4 | 5–6 | 7–8 | 9–11 | 12–14 | 15–17 | 18–20 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Suppliche conosciute da manuale | 0 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| Voci del Manuale proposte dalla scheda | 0 | 16 | 20 | 23 | 27 | 28 | 32 | 32 |
| Voci proposte includendo Xanathar | 0 | 21 | 30 | 36 | 40 | 41 | 46 | 46 |

Proporre molte alternative è corretto. Il problema è che **si possono abilitare tutte insieme**. Il database contiene la progressione e i prerequisiti, ma il filtro della scheda usa solo il livello minimo per queste opzioni. Manca anche una guida alla sostituzione di una supplica quando si sale di livello.

- A livello 2 la logica della scheda accetta insieme le 16 voci del Manuale. Accetta anche Libro degli Antichi Segreti e Voce del Signore delle Catene senza alcun patto, oppure Deflagrazione Agonizzante senza il trucchetto.
- A livello 5 accetta Patto del Tomo con Lama Assetata, che richiede il Patto della Lama. Il vincolo di un solo Dono del Patto, invece, funziona.
- A livello 18 accetta tutte le 32 voci del Manuale anziché segnalare il superamento di otto.

## Tutte le suppliche del Manuale

La seconda colonna indica quando appare la voce, la terza il requisito aggiuntivo da verificare al tavolo. **Incantesimo** indica che l’incantesimo esiste nel catalogo e va gestito separatamente. La colonna finale riporta in questi casi la regola da gestire. **Scheda** indica un promemoria senza effetto specifico rilevato. Le altre tre categorie descrivono ciò che il plugin fa già.

| Supplica | Appare dal | Requisito aggiuntivo | Gestione | Effetto o limite |
|---|---:|---|---|---|
| Armatura delle Ombre | 2° | — | Incantesimo | Armatura Magica a volontà su di sé. |
| Deflagrazione Agonizzante | 2° | Deflagrazione Occulta | Attacco | La console propone il Carisma per ogni raggio di Deflagrazione occulta. Il valore suggerito ha un minimo di zero. |
| Deflagrazione Respingente | 2° | Deflagrazione Occulta | Nota al colpo | La console annota la spinta di 3 m. Il movimento sulla mappa è manuale e la distanza è a discrezione del giocatore entro il limite. |
| Influenza Seducente | 2° | — | Scheda | Le competenze in Inganno e Persuasione vanno registrate a parte. |
| Ladro dei Cinque Fati | 2° | — | Incantesimo | Anatema, con slot del Patto e limite per riposo lungo. |
| Lancia Occulta | 2° | Deflagrazione Occulta | Scheda | La gittata di Deflagrazione occulta non viene estesa a 90 m dalla scelta. |
| Libro degli Antichi Segreti | 2° | Patto del Tomo | Scheda | Scelta dei rituali iniziali e aggiunte al libro da gestire a parte. |
| Lingue delle Bestie | 2° | — | Incantesimo | Parlare con gli Animali a volontà. |
| Maschera dei Molti Volti | 2° | — | Incantesimo | Camuffare Se Stesso a volontà. |
| Occhi del Custode delle Rune | 2° | — | Scheda | Lettura delle scritture affidata al tavolo. |
| Sguardo delle Due Menti | 2° | — | Scheda | Condivisione dei sensi e mantenimento affidati al tavolo. |
| Vigore Immondo | 2° | — | Incantesimo | Vita Falsata a volontà su di sé, al 1° livello. |
| Visioni Velate | 2° | — | Incantesimo | Immagine Silenziosa a volontà. |
| Vista del Diavolo | 2° | — | Visione VTT | La capacità di classe fornisce 36 m di Vista del Diavolo alla visione dinamica. |
| Vista dell'Occulto | 2° | — | Incantesimo | Individuazione del Magico a volontà. |
| Voce del Signore delle Catene | 2° | Patto della Catena | Scheda | Comunicazione e percezione tramite il famiglio affidate al tavolo. |
| Fardello Mentale | 5° | — | Incantesimo | Lentezza, con slot del Patto e limite per riposo lungo. |
| Lama Assetata | 5° | Patto della Lama | Scheda | Nessun secondo attacco assegnato all’arma del patto. |
| Presagio di Sventura | 5° | — | Incantesimo | Scagliare Maledizione, con slot del Patto e limite per riposo lungo. |
| Tutt'Uno con le Ombre | 5° | — | Scheda | Indicata come azione. Non attiva da sola l’invisibilità né la sua interruzione. |
| Parola Temibile | 7° | — | Incantesimo | Confusione, con slot del Patto e limite per riposo lungo. |
| Scultore della Carne | 7° | — | Incantesimo | Metamorfosi, con slot del Patto e limite per riposo lungo. |
| Sussurri Stregati | 7° | — | Incantesimo | Compulsione, con slot del Patto e limite per riposo lungo. |
| Balzo Ultraterreno | 9° | — | Incantesimo | Saltare a volontà su di sé. |
| Passo Ascendente | 9° | — | Incantesimo | Levitazione a volontà su di sé. |
| Servitori del Caos | 9° | — | Incantesimo | Evoca Elementale, con slot del Patto e limite per riposo lungo. |
| Sussurri dalla Tomba | 9° | — | Incantesimo | Parlare con i Morti a volontà. |
| Succhiavita | 12° | Patto della Lama | Attacco | La console suggerisce danni necrotici pari al modificatore di Carisma, minimo 1. Il tavolo verifica che sia l’arma del patto. |
| Catene di Carceri | 15° | Patto della Catena | Incantesimo | Blocca Mostri senza slot, con restrizioni sul tipo e sul riutilizzo contro la stessa creatura. |
| Maestro di Mille Forme | 15° | — | Incantesimo | Alterare Sé Stesso a volontà. |
| Visione dei Reami Lontani | 15° | — | Incantesimo | Occhio Arcano a volontà. |
| Vista Stregata | 15° | — | Scheda | Riconoscimento della vera forma affidato al tavolo. |

Dei **19** lanci diretti, **11** sono a volontà senza slot, **7** richiedono sia lo slot del Patto sia il limite di un uso per riposo lungo e **1** ha una restrizione per bersaglio (Catene di Carceri). Il Libro degli Antichi Segreti è contato a parte tra le nove schede, perché permette di scegliere e trascrivere rituali.

## Il resto della classe

Le **54 voci** del Manuale corrispondono una per una tra database e catalogo di gioco. Sono 7 privilegi generali, 3 doni, 12 privilegi dei patroni e 32 suppliche. Il conteggio misura la presenza dei contenuti. La tabella indica come funzionano in partita.

| Privilegio | Copertura verificata |
|---|---|
| Patrono Ultraterreno, 1° | Presenti i tre patroni. Le rispettive liste espanse suggeriscono 2, 4, 6, 8 e 10 incantesimi alle soglie corrette, senza aggiungerli automaticamente agli incantesimi conosciuti. |
| Magia del Patto, 1° | Numero e livello degli slot corretti su tutti i 20 livelli. Slot separati da quelli delle altre classi, spesa e recupero al riposo breve o lungo. Trucchetti e incantesimi conosciuti restano scelte del libro da verificare al tavolo. |
| Suppliche Occulte, 2° | Tutte presenti. Selezione, prerequisiti e attivazioni come sopra. |
| Dono del Patto, 3° | Una scelta alla volta. Catena applica uno stato per il famiglio. Lama offre un promemoria sull’arma magica. Tomo non guida la scelta dei tre trucchetti. |
| Aumento dei Punteggi di Caratteristica, 4°, 8°, 12°, 16°, 19° | Voce descrittiva. Adeguamento dei punteggi affidato all’utente. |
| Arcanum Mistico, 11°, 13°, 15°, 17° | Il contatore unico aumenta da 1 a 4 e si ricarica al riposo lungo. Non distingue l’uso dell’incantesimo di 6° da quelli di 7°, 8° e 9°. |
| Maestro dell’Occulto, 20° | Voce descrittiva. Manca l’azione dedicata che ripristina gli slot del Patto dopo un minuto e registra l’uso per riposo lungo. |

### I tre patroni

| Patrono | 1° | 6° | 10° | 14° |
|---|---|---|---|---|
| Il Signore Fatato | **Presenza Fatata** gestisce scelta della condizione e uso. | **Fuga Velata** gestisce invisibilità e uso. Spostamento manuale. | **Difese Seducenti** gestisce il fascino di ritorno. Non risulta una difesa passiva contro il fascino sulla voce. | **Delirio Oscuro** gestisce la condizione e la fine per danno. Uso da segnare. |
| L’Immondo | **Benedizione dell’Oscuro** richiede di assegnare i PF temporanei. | **Fortuna dell’Oscuro** lascia al tavolo il dado e l’uso. | **Resilienza Immonda** permette di scegliere la resistenza. | **Scagliare all’Inferno** registra la scomparsa e il ritorno. Danni e uso da gestire. |
| Il Grande Antico | **Mente Risvegliata** è un promemoria. | **Interdizione Entropica** scala l’uso. I modificatori ai tiri sono manuali. | **Scudo del Pensiero** concede resistenza psichica. Non risulta il ritorno automatico del danno. | **Creare Servitore** applica Affascinato. Fine dell’effetto affidata al GM. |

### Fuori dal conteggio del Manuale

Il catalogo contiene anche 14 suppliche di Xanathar, per un totale di 46. Non contiene suppliche attribuite a Tasha. Le funzioni già disponibili per Lancia della Letargia, Mantello di Mosche, Sguardo Fantasma, Tomba di Levistus, Punizione Occulta e Stretta di Hadar appartengono a Xanathar.

**Adepto Occulto** propone le 46 opzioni e avvisa per il livello. La scheda del talento ha una propria identità. Nella prova, Vista del Diavolo acquisita da warlock restituisce 36 m, mentre la stessa scelta tramite il talento lascia i sensi invariati.

## Priorità suggerite

1. **Rendere affidabile la scelta.** Mostrare quante suppliche sono state scelte sul totale consentito e segnalare i prerequisiti mancanti, conservando la possibilità di deroga del GM. Indicare sulla scheda dove si applicano gli effetti già disponibili.
2. **Collegare i 19 lanci al pannello Incantesimi.** Distinguere le tre regole di consumo e aggiungere i relativi limiti di bersaglio. Verificare che un lancio da supplica non alteri gli incantesimi conosciuti.
3. **Completare i casi di classe più incisivi.** Separare gli Arcani, gestire Maestro dell’Occulto e associare l’arma del patto a Lama Assetata e Succhiavita. Controllare anche la provenienza da Adepto Occulto.

## Verifiche e limiti

Confronto degli identificativi e dei livelli, prove in memoria con i moduli della scheda, verifica degli slot su 20 livelli e dei suggerimenti su 3 patroni × 20 livelli. Risolti tutti i 19 incantesimi nel catalogo. Eseguiti 19 file di test mirati con le opzioni Node del progetto, **153 superati su 153** per Owlbear e **153 su 153** per VTT. Non sono state eseguite partite in stanza, prove grafiche o la suite completa. Nessun intervento sui repository.

Riferimenti per ripetere i controlli nel repository del plugin

- [Catalogo e filtro delle scelte](../../src/classFeatureCatalog.js) · [Editor e salvataggio](../../src/initiative-card-modal.js) · [Testi e pacchetti privati](../../src/classFeatureDescriptions.js)
- [Dati di gioco](../../src/class-features-runtime.json) · [Slot](../../src/spellSlotCore.js) · [Liste dei patroni](../../src/subclassSpellsCatalog.js)
- [Danni aggiuntivi](../../src/pcAttackRiderCatalog.js) · [Effetti al colpo](../../src/pcAttackActivationCatalog.js) · [Sensi](../../src/tokenSensesCore.js)
- [Test del warlock](../../test/warlockFeatureRuntime.test.js) · [Test dei trucchetti](../../test/pcAttackCantrips.test.js) · [Test delle opzioni dei talenti](../../test/featBorrowedOptions.test.js)
