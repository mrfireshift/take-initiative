# Ladro 2014 · audit e completamento L0–L10

[Piano delle classi](Piano-classi-2014.md) · [Avanzamento](README.md) · [Dubbi per il controllo finale](Registro-revisione.md)

## L0 · Situazione al commit `dd489908`

Le tre tabelle locali contengono 63 voci e nove archetipi. Nella verifica dei 180 profili, dal 1° al 20° per archetipo, coincidono identificatori, nomi, livelli e legami delle opzioni. Una riga di catalogo può indicare una scelta o un uso. La presenza di un contatore da sola non verifica il funzionamento del privilegio.

| Fonte | Presenza | Cosa funziona già | Cosa verificare o aggiungere |
|---|---:|---|---|
| [PHB 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Rogue) | 28 | 13 di classe e cinque per archetipo. 10 meccaniche, 2 ausili, 1 scelta e 15 voci di sola scheda. | Maestria, armi del Furtivo, vantaggio, passivi, attivazioni ed effetti del primo round. |
| Xanathar | 21 | Combattimento Intuitivo e Spavalderia hanno uno stato. La console propone Aiuto, Schermagliatore e Maestro di Imboscate. Gioco di Gambe protegge dal bersaglio e l’iniziativa considera il Carisma. | Prove, distanze, azione bonus, bersaglio del Furtivo, competenze, velocità, reazioni e scadenze. |
| Tasha | 14 | Lamenti dalla Tomba dipende dal Furtivo. Esistono alcune riserve psioniche e stati tra cui Velo Psichico. | Manca [Steady Aim](https://dnd5e.wikidot.com/rogue). Controllare i pegni, il recupero dei dadi, gli attacchi, le alternative e il riposo. |

Riscontri iniziali nel [catalogo](../../src/classFeatureCatalog.js), nei [danni aggiuntivi](../../src/pcAttackRiderCatalog.js), negli [effetti al colpo](../../src/pcAttackActivationCatalog.js), nelle [azioni del turno](../../src/pcAttackTurnActionViaCore.js), nelle [reazioni](../../src/reactionTriggerCatalog.js) e nei [limiti del libro degli incantesimi](../../src/thirdCaster.js). Le fonti esterne servono al confronto delle regole. I testi integrali restano nei pacchetti privati.

## Piano

| Lotto | Stato | Criteri |
|---|---|---|
| L0 | Completato | Censimento delle tre fonti e percorso di prova. |
| L1 | Completato | Maestria, Gergo Ladresco, Dote Affidabile, competenze del Bardo e Survivalista. |
| L2 | Completato (L2a–L2b) | Attacco Furtivo, Azione Scaltra e Mira Stabile. Arma, distanza, dadi, turno di reazione e movimento. |
| L3 | Completato (L3a–L3b) | Schivata Prodigiosa, Elusione, Percezione Cieca, Mente Sfuggente, Inafferrabile e Colpo di Fortuna. Controllare anche soglie e aumenti. |
| L4 | Completato (L4a–L4b) | [Furfante](https://dnd5e.wikidot.com/rogue:thief). Azioni sugli oggetti, scalata, salto, furtività e secondo turno nel primo round. |
| L5 | Completato | [Assassino](https://dnd5e.wikidot.com/rogue:assassin). Competenze, identità, ordine di iniziativa, sorpresa confermata, critico e TS per il raddoppio dei danni. |
| L6 | Completato | [Mistificatore Arcano](https://dnd5e.wikidot.com/rogue:arcane-trickster). Scuole, Mano Magica, imboscata, vantaggio e furto degli incantesimi. |
| L7 | Completato | [Indagatore](https://dnd5e.wikidot.com/rogue:inquisitive) e [Pianificatore](https://dnd5e.wikidot.com/rogue:mastermind). Prove, avversario studiato, Aiuto e deviazione. |
| L8 | Completato | [Esploratore](https://dnd5e.wikidot.com/rogue:scout) e [Spadaccino](https://dnd5e.wikidot.com/rogue:swashbuckler). Movimento, iniziativa, duello, secondo Furtivo, scadenze e riposi. |
| L9 | Completato | [Fantasma](https://dnd5e.wikidot.com/rogue:phantom) e [Lama Spirituale](https://dnd5e.wikidot.com/rogue:soulknife). Pegni, danni secondari, lame, poteri e dadi psionici. |
| L10 | Completato | Ripetere confronto su 180 profili, importazione, multiclasse, comandi annullabili e indicazioni in scheda. Riunire le decisioni residue nel registro comune. |

## L1 · Prove e Maestria

- In **Modifica → Capacità** il Ladro sceglie due competenze al 1° e altre due al 6°, inclusi gli arnesi da scasso. Il Bardo sceglie solo abilità al 3° e al 10°. Il tavolo conferma le competenze di partenza. [Il calcolo](../../src/classExpertise.js) usa il livello totale per la competenza e il livello della singola classe per il numero di scelte. Survivalista include Natura e Sopravvivenza dal 3° da Esploratore. [Lo stesso bonus si moltiplica una sola volta](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/using-ability-scores#ProficiencyBonus).
- La [scheda](../../src/classExpertiseControls.js) propone le passive senza sovrascrivere valori importati. Il calcolatore accetta il d20 fisico, la caratteristica scelta dal tavolo e competenza semplice o doppia. Dall’11° da Ladro mostra il risultato con Dote Affidabile. Per il Gergo Ladresco basta il promemoria su segni e tempi.
- [Prove](../../test/rogueSkills.test.js) di soglia, disattivazione, sovrapposizioni e persistenza nel registro della stanza. In Chrome sul VTT un Ladro 11/Bardo 3 ha conservato Percezione 24 e applicato Intuizione 23 su conferma. Con 3 sul d20, Des +4 e arnesi con Maestria il totale proposto è 24.

- Entrambe le build riuscite. Su 7855 test, Owlbear ne supera 7846 e ne salta 9, VTT ne supera 7854 e ne salta uno. Il controllo PHB supera 4.277 confronti.

## L2a · Attacco Furtivo

- In **Modifica → Attacchi** si indica se l’arma è accurata, a distanza o di altro tipo. La [console](../../src/rogueAttack.js) esclude i colpi senz’armi, le armi naturali della Bestia, le armi dichiarate non idonee e le azioni prive di tiro per colpire. Per gli attacchi importati senza proprietà chiede di controllare l’arma al tavolo.
- La console segnala un altro nemico del bersaglio entro 1,5 m, se la misura è disponibile e la creatura può agire. Il tavolo verifica vantaggio e svantaggio. Il controllo finale applica i limiti dei d6 anche sul critico e conserva la possibilità di un altro Furtivo nel turno altrui.
- [Prove](../../test/rogueAttack.test.js) e verifica su Chrome nel VTT. La console ha riconosciuto il secondo nemico, rifiutato 20 su 3d6 e sottratto 15 PF per 5 danni base e 10 di Furtivo. Entrambe le build riuscite. Su 7858 test, Owlbear ne supera 7849 e ne salta 9, VTT ne supera 7857 e ne salta uno.

## L2b · Azioni bonus e Mira Stabile

- L’opzione di [Tasha](https://dnd5e.wikidot.com/rogue) porta il catalogo del Ladro a 64 voci. Dal 3° livello, [Mira Stabile](../../src/rogueAim.js) controlla turno, azione bonus e movimento registrato. Il comando conferma l’assenza di movimento al tavolo se la misura manca. Azione Scaltra e Maestro di Tattiche condividono la stessa azione bonus.
- Il primo attacco del turno consuma il beneficio anche quando manca. La velocità rimane zero fino a fine turno, inclusi Scatto e volo. [Prove](../../test/rogueAim.test.js) di movimento, consumo e annullamento. In Chrome nel VTT un Ladro di 5° ha usato il vantaggio e inflitto 15 danni conservando il vincolo al movimento.
- Entrambe le build riuscite. Su 7861 test, Owlbear ne supera 7852 e ne salta 9, VTT ne supera 7860 e ne salta uno.

## L3a · Difese

- Elusione al 7° e Mente Sfuggente al 15° sono già collegate a danni e TS. [Inafferrabile](../../src/rogueDefenses.js) aggiorna gli avvisi di vantaggio nelle console del personaggio e del boss. Il vantaggio non si applica, ma gli effetti che terminano al primo attacco si consumano comunque. Il tavolo tira il dado fisico.
- [Percezione Cieca](../../src/tokenSensesCore.js) si sospende con Assordato, senza cancellare correzioni o altri sensi. La sola localizzazione uditiva non basta per [Schivata Prodigiosa](../../src/reactionFeatureRuntime.js). Al momento della spesa si ricontrollano vista, reazione e bersaglio. Il tavolo conferma la visibilità dell’attaccante.
- [Test mirati](../../test/rogueDefenses.test.js) e [prova di annullamento dei danni](../../test/damageReactionIntegration.test.js). In Chrome nel VTT il suggerimento Inafferrabile è sparito quando il bersaglio è stato stordito. Entrambe le build riuscite. Su 7865 test, Owlbear ne supera 7856 e ne salta 9, VTT ne supera 7864 e ne salta uno.

## L3b · Colpo di Fortuna

- Dal 20° dopo **Mancato** il Ladro può convertire l’esito in **Colpito**. Se cambia bersaglio, attacco o incantesimo, la conversione decade. [La risorsa](../../src/rogueLuck.js) è la stessa usata in **Capacità** per trattare come 20 il dado di una prova fallita. Il tavolo conferma il fallimento e gli eventuali bonus aggiuntivi.
- [Test](../../test/rogueLuck.test.js) di disattivazione sotto soglia, aumenti di caratteristica incluso il 10°, seconda spesa, riposo breve e lungo, annullamento di spesa e danni insieme. In Chrome nel VTT una prova senza competenza con Des +4 propone 24. Cambiando bersaglio il colpo torna da determinare. Confermando sul bersaglio scelto i PF scendono da 30 a 25 e l’uso da 1 a 0.
- Entrambe le build riuscite. Su 7868 test, Owlbear ne supera 7859 e ne salta 9, VTT ne supera 7867 e ne salta uno.

## L4a · Furfante dal 3° al 13°

- In **Capacità → Mani Veloci** si registrano Rapidità di Mano, arnesi da scasso o uso di un oggetto, con il limite comune all’azione bonus. L’opzione Stabilizzare applica gli effetti del kit da guaritore alla creatura scelta. Il tavolo segna l’uso del kit e verifica i requisiti residui degli oggetti magici.
- La [scalata](../../src/speedCheckCore.js) e i cambi di piano mantengono gli altri costi, compreso il terreno difficile. La scheda calcola il bonus ai salti con rincorsa. [Furtività Suprema](../../src/rogueThief.js) confronta lo spostamento registrato con metà velocità e ricorda il vincolo fino a fine turno.
- [Test](../../test/rogueThief.test.js) di livello, movimento e annullamento della stabilizzazione con ripristino di azione bonus e tiri contro la morte. In Chrome nel VTT l’avviso cambia a 6 m con soglia 4,5 m e Mani Veloci registra l’azione bonus. Entrambe le build riuscite. Su 7872 test, Owlbear ne supera 7863 e ne salta 9, VTT ne supera 7871 e ne salta uno.

## L4b · Riflessi da Furfante

- Il [tracker](../../src/initiativeList.js) usa una seconda carta a iniziativa −10 nel primo round dal 17°. Il token è lo stesso e la chiave di turno è distinta per movimento e azioni. La seconda iniziativa segue la prima, anche sotto zero. In presenza di turni Paragon personalizzati prevale la configurazione del GM.
- [Prove](../../test/rogueReflexes.test.js) di livello, sorpresa, disattivazione, cambio di round e rientro con azioni epiche. Nel VTT su Chrome, ordine 9, 2, −1 nel primo round e 9, 2 nel secondo. Tornando indietro si riprende a −1. Avanzando di nuovo il turno scompare.
- Entrambe le build riuscite. Su 7875 test, Owlbear ne supera 7866 e ne salta 9, VTT ne supera 7874 e ne salta uno.

## L5 · Assassino

- [Assassinare](../../src/rogueAssassin.js) conferisce vantaggio prima del primo turno del bersaglio. Quando il GM conferma la sorpresa, il colpo diventa critico. Dal 17° il TS di Costituzione contro 8 + Des + competenza decide se raddoppiare i danni del colpo prima delle difese. La scheda ricorda strumenti, tempi e costi per infiltrazione e imitazione.
- [Prove](../../test/rogueAssassin.test.js) di iniziativa, sorpresa, difese e danno. Su Chrome nel VTT il critico attende il TS a CD 18. Cambiare bersaglio azzera la conferma. Con TS fallito e 7 danni il bersaglio passa da 30 a 16 PF.
- Entrambe le build riuscite. Su 7880 test, Owlbear ne supera 7871 e ne salta 9, VTT ne supera 7879 e ne salta uno.

## L6a · Mistificatore Arcano

- [Mano Magica](../../src/arcaneTrickster.js) si controlla come azione bonus. Ingannatore Versatile usa la stessa azione e concede vantaggio contro il bersaglio indicato fino a fine turno, anche per il Furtivo. Imboscata Magica segnala lo svantaggio ai TS contro gli incantesimi del Ladro nel pannello e in console.
- [Prove](../../test/rogueMageHand.test.js) di progressione del libro, scuole, azione bonus, bersaglio e annullamento. In Chrome nel VTT il comando per controllare la mano registra l’azione bonus del turno.
- Entrambe le build riuscite. Su 7883 test, Owlbear ne supera 7874 e ne salta 9, VTT ne supera 7882 e ne salta uno.

## L6b1 · Libro temporaneo

- [Ladro di Incantesimi](../../src/spellTheft.js) proietta le magie sottratte nel libro, nella console e nel menu del tracker per la durata del furto. Il Ladro spende i propri slot. Il libro salvato resta invariato. Il lanciatore perde l’accesso per nuovi attacchi, preparazioni, azioni rapide e reazioni con quella magia.
- [Prove](../../test/rogueSpellThief.test.js) di livello, reazione, scadenza, termine anticipato e annullamento. In Chrome nel VTT Raggio rovente compare nella console del Ladro al 17° con slot di 2° e 3° dopo un furto manuale.
- Entrambe le build riuscite. Su 7887 test, Owlbear ne supera 7878 e ne salta 9, VTT ne supera 7886 e ne salta uno.

## L6b2 · Reazione a un lancio

- [Il pannello](../../src/spell-unified-panel.js) presenta la CD e chiede il TS del lanciatore. Trucchetti e magie di livello troppo alto possono essere negati. Un tiro riuscito consuma comunque reazione e uso. Se resta un altro bersaglio, solo il lancio già iniziato può proseguire. Con un unico bersaglio e senza zone o pedine persistenti il costo rientra nello stesso Annulla del furto.
- [Prove](../../test/rogueSpellThief.test.js) di livello effettivo, ripetizione, scadenza, pagamento e ripristino. In Chrome nel VTT Blocca persone su un bersaglio consuma uno slot di 2° (3 → 2). Su due bersagli il pannello esclude il Ladro, conserva il secondo e consuma uno slot di 3° (2 → 1).
- Entrambe le build riuscite. Su 7891 test, Owlbear ne supera 7882 e ne salta 9, VTT ne supera 7890 e ne salta uno.

## L7a · Indagatore in combattimento

- [La console](../../src/rogueInquisitive.js) confronta Intuizione e Inganno. La prova usa l’azione bonus, anche in caso di parità o fallimento. Solo il successo cambia il bersaglio studiato, per dieci round. Dalla scheda si conferma direttamente un successo risolto al tavolo.
- [Prove](../../test/rogueInquisitive.test.js) di rinnovo, cambio bersaglio, annullamento, scadenza, incapacità e dadi critici. Nel VTT su Chrome, 18 contro 15 segna l’azione bonus e propone 12d6 per l’Attacco Furtivo di un Indagatore di 17°.
- Entrambe le build riuscite. Su 7895 test, Owlbear ne supera 7886 e ne salta 9, VTT ne supera 7894 e ne salta uno.

## L7b · Sensi dell’Indagatore

- Orecchio per l’Inganno applica il minimo di 8 al dado per riconoscere una menzogna, anche senza competenza. Dote Affidabile mantiene il suo minimo di 10 quando si applica. Percezione e Indagare possono usare l’azione bonus. L’Indagatore vede la soglia di metà movimento per il vantaggio.
- Occhio Infallibile spende l’azione e un uso, si ricarica al riposo lungo e richiede vista e udito. Le possibili illusioni e trasformazioni registrate entro 9 m sono segnalate al GM.
- [Prove](../../test/rogueInquisitive.test.js) di soglia, competenza, azione, usi e sensi. Nel VTT su Chrome, Percezione come azione bonus, metà movimento di 4,5 m su 9 e Occhio Infallibile da 3 a 2 usi.
- Entrambe le build riuscite. Su 7899 test, Owlbear ne supera 7890 e ne salta 9, VTT ne supera 7898 e ne salta uno.

## L7c · Fuorviare

- Nella console degli attacchi e in quella dei boss, prima dell’esito di un tiro per colpire, il GM può scegliere la creatura che offre copertura entro 1,5 m. La reazione cambia il bersaglio dell’attacco. La selezione della mappa non sovrascrive la deviazione mentre si risolve il tiro.
- [Prove](../../test/rogueMastermind.test.js) di portata e riconvalida. Nel VTT su Chrome il Pianificatore spende la reazione e resta a 30 PF. I 5 danni registrati portano solo la creatura scelta da 30 a 25 PF.
- Entrambe le build riuscite. Su 7901 test, Owlbear ne supera 7892 e ne salta 9, VTT ne supera 7900 e ne salta uno.

## L7d · Pianificatore

- La scheda salva due lingue e un gioco, ricorda strumenti e imitazione dell’accento, confronta Intelligenza, Saggezza, Carisma e livelli. Con soli modificatori uguali il confronto dei punteggi resta da verificare.
- La console verifica i 9 m per Aiuto all’attacco, anche come azione bonus. Individuazione dei Pensieri e Zona di Verità segnalano Anima Ingannevole quando il privilegio è abilitato.
- [Prove](../../test/rogueMastermind.test.js) di confronto, scelte e incantesimi. Nel VTT su Chrome, Elfico, Nanico e Scacchi salvati e riletti nel riepilogo.
- Entrambe le build riuscite. Su 7904 test, Owlbear ne supera 7895 e ne salta 9, VTT ne supera 7903 e ne salta uno.

## L8a · Movimento e iniziativa dell’Esploratore

- Mobilità Superiore aggiunge 3 m alla velocità a piedi e alle velocità di scalata e nuoto già presenti. Un impedimento al movimento resta valido.
- [Prove](../../test/rogueScout.test.js) di soglia, velocità, multiclasse e disattivazione. Nel VTT su Chrome la scheda mostra il vantaggio all’iniziativa da Maestro di Imboscate senza il suggerimento sull’Ira del Barbaro.
- Entrambe le build riuscite. Su 7906 test, Owlbear ne supera 7897 e ne salta 9, VTT ne supera 7905 e ne salta uno.

## L8b · Schermagliatore

- Con gli avvisi di movimento attivi, vicino a «Turno successivo» compare un comando per il GM quando un nemico è entro 1,5 m. Vale anche se il nemico è rimasto fermo. Il GM decide quando il nemico ha finito di agire e sposta il Ladro prima di avanzare.
- [Prove](../../test/rogueSkirmisher.test.js) di distanza, cambi turno, movimento impedito e reazione usata. [Un unico comando annullabile](../../test/pcAttackExecutionIntegration.test.js) registra la reazione e la protezione dagli attacchi di opportunità. Nel VTT su Chrome, 6 m disponibili su 12, entrambe le condizioni registrate e turno invariato fino al comando del GM.
- Entrambe le build riuscite. Su 7909 test, Owlbear ne supera 7900 e ne salta 9, VTT ne supera 7908 e ne salta uno.

## L8c · Maestro di Imboscate

- Il primo colpo del primo round segna il bersaglio fino all’inizio del prossimo turno dell’Esploratore. Vale anche per un attacco con incantesimo o fuori turno. La console segnala il vantaggio salvo Inafferrabile.
- [Prove degli attacchi](../../test/pcAttackActivations.test.js) e [dell’uscita dall’iniziativa](../../test/rogueScout.test.js). Svuotare l’iniziativa rimuove il segno del primo colpo, Annulla lo ripristina. Nel VTT su Chrome il colpo da 5 danni ha portato il bersaglio da 30 a 25 PF, con la scadenza agganciata al turno dell’Esploratore.
- Entrambe le build riuscite. Su 7911 test, Owlbear ne supera 7902 e ne salta 9, VTT ne supera 7910 e ne salta uno.

## L8d · Colpo Improvviso

- Dal 17° l’Esploratore può effettuare un attacco come azione bonus dopo aver usato l’azione Attacco nel proprio turno, anche se ha mancato. Il primo Furtivo conserva il bersaglio. Un eventuale secondo Furtivo richiede questa azione bonus e una creatura diversa.
- [Prove](../../test/rogueAttack.test.js) di livello, turno, bersaglio e azione bonus. Nel VTT su Chrome due creature distinte sono passate ciascuna da 30 a 13 PF e il secondo attacco ha impegnato il bonus.
- Entrambe le build riuscite. Su 7913 test, Owlbear ne supera 7904 e ne salta 9, VTT ne supera 7912 e ne salta uno. Ripetuta la suite VTT dopo il mancato completamento della sincronizzazione entro i 30 ms del test A6 bis.

## L8e e L8f · Spadaccino

- Audacia del Fanfarone verifica la distanza dal Ladro e la vicinanza di altre creature. Dopo un mancato Maestro Duellante permette di registrare il nuovo tiro con vantaggio, anche se manca di nuovo. La risorsa si recupera con un riposo breve o lungo.
- Manovra Elegante impegna il bonus e dà vantaggio alla prossima prova di Atletica o Acrobazia entro fine turno. Le manovre della console consumano il beneficio anche quando la prova fallisce. Per una prova al tavolo si può rimuovere l’effetto dalla scheda.
- [Attacchi](../../test/rogueAttack.test.js) e [manovre](../../test/rogueSwashbuckler.test.js) verificati. In Chrome sul VTT un mancato seguito dal secondo tiro ha portato il bersaglio da 30 a 25 PF e consumato Maestro Duellante.
- Entrambe le build riuscite. Su 7920 test, Owlbear ne supera 7911 e ne salta 9, VTT ne supera 7919 e ne salta uno. Ripetuta la suite VTT dopo il limite di tempo del test A6 bis.

## L8g e L8h · Spavalderia

- La console confronta Persuasione e Intuizione, verifica l’udito, registra l’azione anche in caso di insuccesso e propone l’atteggiamento dal token. Contro un ostile segnala lo svantaggio e limita gli attacchi di opportunità. Per un non ostile applica Affascinato se non è immune.
- [Prove](../../test/rogueSwashbuckler.test.js) di attacchi, magie, danni, movimento e annullamento. Un attacco di un compagno interrompe la provocazione anche se manca. La distanza viene controllata al movimento e al cambio di turno. In Chrome sul VTT un 18 contro 15 ha applicato l’effetto ostile che si è rimosso oltre 18 m.
- Entrambe le build riuscite. Su 7927 test, Owlbear ne supera 7918 e ne salta 9, VTT ne supera 7926 e ne salta uno.

## L9a–L9c · Sussurri dei Morti e Pegni dei Defunti

- In Modifica puoi scegliere una competenza mancante dopo il riposo. Il calcolatore la usa senza raddoppiare il bonus. In Chrome sul VTT Percezione è rimasta salvata. Dote Affidabile ha trasformato un 3 in 10 e portato il totale a 19.
- La scheda registra un pegno per spirito con il limite di competenza, la reazione per crearlo e il possesso. Per porre una domanda usa un’azione e distruggi il pegno. Dal 17° il riposo lungo dà un pegno se mancano tutti.
- Un pegno portato conferisce vantaggio ai TS su Costituzione, compresa la concentrazione, e contro morte. [Prove sui pegni](../../test/roguePhantom.test.js) e [sulle competenze](../../test/rogueSkills.test.js).
- Entrambe le build riuscite. Su 7934 test, Owlbear ne supera 7925 e ne salta 9, VTT ne supera 7933 e ne salta uno.

## L9d · Lamenti dalla Tomba

- Nel turno del Ladro, dopo i danni del Furtivo, la console propone una seconda creatura visibile entro 9 m dalla prima. Il tiro necrotico usa metà dei dadi del Furtivo arrotondata per eccesso e non raddoppia sul critico. Il costo è un uso o un pegno portato.
- Dal 17° lo stesso tiro può danneggiare entrambe le creature. Le difese si applicano separatamente. La [prova di esecuzione](../../test/pcAttackExecutionIntegration.test.js) verifica anche l’annullamento di danni e costo. In Chrome sul VTT un colpo da 5, un Furtivo da 12 e Lamenti da 7 hanno portato due bersagli da 30 a 6 e 23 PF.
- Entrambe le build riuscite. Su 7937 test, Owlbear ne supera 7928 e ne salta 9, VTT ne supera 7936 e ne salta uno.

## L9e e L9f · Cammino Fantasma

- Il Ladro spende l’azione bonus per iniziare o terminare il Cammino. Dopo il primo uso prima del riposo lungo può distruggere un pegno anche distante. Il GM può correggere lo stato senza costo. In Chrome sul VTT la conferma ha consumato l’uso e il bonus e attivato il Cammino.
- La scheda concede il volo stazionario di 3 m per dieci minuti. Le due console segnalano lo svantaggio agli attacchi contro il Fantasma. Attraversare pedine o oggetti alla stessa quota costa terreno difficile. A fine turno una sovrapposizione propone al GM i danni da forza senza interrompere il Cammino.
- [Prove](../../test/roguePhantom.test.js) di attivazione, riuso, movimento, quota, promemoria e danni. Entrambe le build riuscite. Su 7941 test, Owlbear ne supera 7932 e ne salta 9, VTT ne supera 7940 e ne salta uno.

## L9g e L9h · energia della Lama Spirituale

- La riserva è distinta da quella del Guerriero Psionico. Il dado cresce al 5°, 11° e 17° livello del Ladro. Il riposo lungo ripristina i dadi. Una volta per riposo il Ladro può recuperarne uno con l’azione bonus.
- In Chrome sul VTT Abilità Psicorinforzata ha conservato il dado con 12 + 3 contro CD 16 e portato la riserva da 12 a 11 con 12 + 4.
- Sussurri Psichici registra destinatari e durata, consente di interrompere un singolo collegamento e controlla la distanza. Velo Psichico applica Invisibile e termina per danni inflitti o TS imposto. Ciascun potere offre il primo uso gratuito per riposo lungo e poi costa un dado.
- [Prove](../../test/rogueSoulknife.test.js) di progressione, costi, durata e annullamento. Entrambe le build riuscite. Su 7947 test, Owlbear ne supera 7938 e ne salta 9, VTT ne supera 7946 e ne salta uno.

## L9i–L9k · Lame Psichiche e poteri

- La console genera le lame da mischia e da lancio, con Forza o Destrezza. La seconda richiede l’altra mano libera e il bonus. In Chrome sul VTT un mancato con la prima ha reso disponibile la seconda, che ha portato il bersaglio da 30 a 24 PF e speso il bonus.
- Colpi Guidati corregge il tiro e conserva il dado se manca. Squarciare la Mente richiede i danni del Furtivo, propone il TS Saggezza con CD basata su Destrezza e, se necessario, i TS successivi contro Stordito. Dopo il primo uso prima del riposo lungo costa tre dadi.
- [Prove sui poteri](../../test/rogueSoulknife.test.js) e [sulla console](../../test/pcAttackExecutionIntegration.test.js). Teletrasporto Psichico verifica un massimo di 3 m per punto del dado e la disponibilità della destinazione. Annullare ripristina posizione, dado e bonus.
- Entrambe le build riuscite. Su 7951 test, Owlbear ne supera 7942 e ne salta 9, VTT ne supera 7950 e ne salta uno.

## L9l · Pegni del Fantasma tra scene

- L’archivio conserva per ogni pegno l’identificativo, lo spirito e se il Ladro lo porta con sé. Un elenco vuoto cancella i pegni precedenti. Se il campo manca in un vecchio archivio, il primo passaggio conserva quelli del token senza alterare la data della scheda.
- Le [prove](../../test/actorStateArchive.test.js) includono la lettura delle vecchie schede e l’annullamento dopo la prima acquisizione. Entrambe le build riuscite. Su 7953 test, Owlbear ne supera 7944 e ne salta 9, VTT ne supera 7952 e ne salta uno.

## L10 · Controllo finale

L’audit ripetibile con `node scripts/audit-class2014.mjs ladro` ha verificato 180 profili dei nove archetipi dal 1° al 20° livello. Nessun errore. Alle 63 voci importate si aggiunge Mira Stabile, opzionale.

| Fonte | Voci | Meccanica | Ausilio | Scelta | Solo scheda |
|---|---:|---:|---:|---:|---:|
| PHB 2014 | 28 | 22 | 5 | 1 | 0 |
| Xanathar | 21 | 19 | 1 | 1 | 0 |
| Tasha | 15 | 14 | 0 | 1 | 0 |
| Totale | 64 | 55 | 6 | 3 | 0 |

- Le [prove di completamento](../../test/rogueCompletion.test.js) includono multiclasse, disattivazione e ripristino delle soglie. Le [prove sulle lame](../../test/rogueSoulknife.test.js) coprono Colpo di Fortuna dopo Colpi Guidati falliti. Il dado resta disponibile e il costo di Squarciare la Mente rimane distinto.
- Su Chrome nel VTT di prova, Spavalderia apre il confronto tra Persuasione e Intuizione. Dopo un mancato con la prima lama, la seconda indica e consuma il bonus, portando il bersaglio da 30 a 24 PF.
- I casi di arbitraggio sono nel [registro condiviso](Registro-revisione.md). Entrambe le build riuscite. Su 7958 test, Owlbear ne supera 7949 e ne salta 9, VTT ne supera 7957 e ne salta uno.
