# Barbaro 2014 · audit e completamento

[Avanzamento comune](README.md) · [Registro della revisione](Registro-revisione.md)

## BA0 · Inventario alla chiusura del Guerriero

La base è il commit `f95c60d5`. Sono presenti 68 voci e sette cammini. Il conteggio comprende opzioni e risultati casuali. Non equivale al numero dei privilegi distinti.

| Fonte | Voci presenti | Verifiche prioritarie |
|---|---:|---|
| PHB 2014 | 32 | 14 di classe, 4 del Berserker e 14 del Combattente Totemico. All’inizio 13 meccaniche, 2 ausili, 4 scelte e 13 voci di sola scheda. |
| Xanathar | 16 | Guardiano Ancestrale, Araldo della Tempesta e Zelota. Verificare scelta dell’ambiente, reazioni, trasferimento dei danni e sopravvivenza. |
| Tasha | 20 | Bestia e Magia Selvaggia, inclusi gli otto risultati dell’impeto. Mancano le due opzioni di classe Primal Knowledge e Instinctive Pounce. |

Riferimenti per la [classe 2014 e il Berserker](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Barbarian) e per le [opzioni di classe](https://dnd5e.wikidot.com/barbarian). Il [primo audit del combattimento](../../data/class-features/barbaro-combat-audit.json) resta storico. Il confronto con i dati importati richiede di distinguere le etichette estese di sei totem e degli otto esiti dell’impeto da eventuali differenze di livello o di origine.

## Piano

| Lotto | Stato | Criterio di verifica |
|---|---|---|
| BA1 | Completato | CA con o senza scudo, ordine delle classi e velocità in mappa. |
| BA2 | Completato (BA2a–BA2d) | Ira, azione bonus, durata, concentrazione, attacchi, danni subiti e uscita anticipata. |
| BA3 | Completato (BA3a–BA3b) | Attacco Irruento, Percezione del Pericolo, Istinto Ferino e dadi di Critico Brutale. |
| BA4 | Completato (BA4a–BA4b) | Ira Implacabile con CD progressiva, Potenza Indomabile e Campione Primordiale. |
| BA5 | Completato (BA5a–BA5c) | Berserker, Frenesia e indebolimento, immunità, intimidazione e reazioni. |
| BA6 | Completato (BA6a–BA6d) | Combattente Totemico, scelte indipendenti a 3/6/14, rituali ed effetti durante l’Ira. |
| BA7 | Completato (BA7a1–BA7c3) | Tre cammini di Xanathar, verificati separatamente. |
| BA8 | Completato | Opzioni di Tasha attivabili separatamente. Competenze a 3 e 10, movimento a 7. |
| BA9 | Completato (BA9a1–BA9b11) | Bestia e Magia Selvaggia, scelte e tiri per ogni nuova Ira. |
| BA10 | Completato | Sette cammini dal 1° al 20°, multiclasse, importazione, riposi, Annulla e dubbi residui. |

## BA1 · Difesa Senza Armatura e Movimento Veloce

- In Modifica → Statistiche indicare l’equipaggiamento. La scheda propone 10 + Des + Cos, con altri 2 punti se si usa lo scudo. La CA cambia solo con il pulsante di conferma. Se il Monaco precede il Barbaro rimane la prima Difesa Senza Armatura.
- Dal 5° livello la mappa aggiunge già 3 m alla velocità indicata. Profilo e controllo sul percorso sospendono il bonus in armatura pesante. Le vecchie schede senza indicazione mantengono il comportamento precedente.
- [Prove](../../test/barbarianTraining.test.js) di equipaggiamento, ordine delle classi, soglie, modificatori e salvataggio. In Chrome sul VTT la proposta con scudo ha portato la CA da 18 a 17 solo alla conferma, preservando la velocità di 9 m. Entrambe le build riuscite. Su 7744 test, Owlbear ne supera 7735 e ne salta 9, VTT ne supera 7743 e ne salta uno.

## BA2a · Durata e azione bonus

- L’Ira dura al massimo dieci round anche dal 15° livello. Al 20° sono illimitati gli usi. La scheda distingue «Fine Ira · bonus» dalla rimozione amministrativa e controlla il turno prima di spendere. Le resistenze fisiche di base dipendono dall’armatura attuale.
- Frenesia ora rilegge l’Ira se l’ha avviata direttamente. Prima tentava di collegarsi a uno stato precedente, dopo aver già consumato la risorsa.
- [Prove](../../test/barbarianRage.test.js) di attivazione, durata, usi, riposi, Frenesia e Annulla. Adeguate al turno del Barbaro le scene delle prove visive e di Tempesta e Magia Selvaggia. In Chrome sul VTT un Barbaro di 15° è passato da 5 a 4 usi e ha terminato l’Ira con l’azione bonus del turno successivo. Entrambe le build riuscite. Su 7747 test, Owlbear ne supera 7738 e ne salta 9, VTT ne supera 7746 e ne salta uno.

## BA2b · Fine turno e perdita dei sensi

- Il comando di attacco registra anche un tiro mancato contro un nemico. I comandi per i PF registrano i danni, compresi quelli assorbiti dai PF temporanei. Gli eventi contano fino alla fine del turno del Barbaro, inclusi quelli avvenuti prima di entrare in Ira.
- Se mancano riscontri digitali il promemoria permette di confermare l’attività al tavolo oppure chiudere l’Ira con gli effetti collegati. Ira Persistente esclude questa domanda. La perdita dei sensi o la morte chiudono l’Ira. A 0 PF restano da risolvere Ira Implacabile e Ira Imperitura se abilitate. Anche il comando volontario in Attacchi usa l’azione bonus.
- [Prove](../../test/barbarianRage.test.js) di attacco, PF, condizioni, reazioni fuori turno e Annulla, inclusa la chiusura di Frenesia con indebolimento. In Chrome sul VTT scelta «Fine Ira» dal promemoria e verificata l’uscita. Entrambe le build riuscite. Su 7752 test, Owlbear ne supera 7743 e ne salta 9, VTT ne supera 7751 e ne salta uno.

## BA2c · Danni con Forza

- Configurare la caratteristica degli attacchi in mischia. Con Forza la console seleziona il bonus dell’Ira e lo compila con 2, 3 o 4 punti al livello di Barbaro 1, 9 o 16. Il bonus resta fisso su critico e si può deselezionare se è già incluso nel totale. La console verifica di nuovo l’importo alla conferma.
- Per le vecchie armi senza indicazione rimane la spunta manuale con il valore calcolato. Con altra caratteristica, a distanza o in armatura pesante il bonus è escluso. Le Arti Marziali comunicano la caratteristica usata per il colpo.
- [Prove](../../test/barbarianRage.test.js) di mischia, livelli, multiclasse, importi e Annulla. In Chrome sul VTT un Barbaro di 15° ha inflitto 8 + 3 danni, da 30 a 19 PF. Entrambe le build riuscite. Su 7754 test, Owlbear ne supera 7745 e ne salta 9, VTT ne supera 7753 e ne salta uno.

## BA2d · Incantesimi in Ira

- Il pannello incantesimi, le azioni rapide, gli attacchi, la preparazione e le reazioni controllano l’Ira anche alla conferma. Entrare in Ira interrompe la concentrazione. Restano risolvibili gli effetti di incantesimi già lanciati che non la richiedono.
- [Prove](../../test/barbarianRage.test.js) di attacco e di [lancio rapido](../../test/quickActionExecution.test.js). In Chrome sul VTT un Barbaro 15 / Mago 5 in Ira ha scelto bersaglio, colpo e danni per Dardo di Fuoco. Il comando è rimasto disabilitato con la motivazione visibile. Entrambe le build riuscite. Su 7756 test, Owlbear ne supera 7747 e ne salta 9, VTT ne supera 7755 e ne salta uno.

## BA3a · Percezione del Pericolo e Istinto Ferino

- La scheda e le console segnalano il vantaggio al TS Des se il Barbaro vede il pericolo. Accecamento, assordamento e incapacità lo escludono. Per il TS For si controllano Ira, equipaggiamento e Potenza del Gigante.
- In Capacità compaiono iniziativa, vantaggio e indicazione sulla sorpresa. Il tracker riceve il totale del tavolo. [Calcolo](../../src/classInitiative.js) con Allerta, competenza intera o dimezzata e modificatori delle sottoclassi. Riscontri per [Harengon](https://dnd5e.wikidot.com/harengon), [Spadaccino](https://dnd5e.wikidot.com/rogue:swashbuckler), [Cacciatore delle Tenebre](https://dnd5e.wikidot.com/ranger:gloom-stalker) e [Magia della Guerra](https://dnd5e.wikidot.com/wizard:war-magic).
- [Prove](../../test/dodgeSaveAdvantage.test.js) di condizioni, soglie, opzioni e multiclasse. In Chrome sul VTT un Barbaro di 7° con Des +2 e Allerta vede +7, vantaggio e avvertenza sulla sorpresa. Entrambe le build riuscite. Su 7758 test, Owlbear ne supera 7749 e ne salta 9, VTT ne supera 7757 e ne salta uno.

## BA3b · Attacco Irruento e Critico Brutale

- Attivare Attacco Irruento quando si decide il primo attacco nel proprio turno. Dopo il primo tiro registrato, anche mancato, la scelta è chiusa. La console indica il vantaggio in mischia con Forza, condizionale per le vecchie armi senza caratteristica. Chi attacca il Barbaro vede il vantaggio anche a distanza fino all’inizio del prossimo turno del Barbaro.
- Il critico in mischia aggiunge un dado dell’arma dal 9° livello, due dal 13°, tre dal 17°. Il primo gruppo di dadi della prima componente rappresenta l’arma. Se manca la formula si indica quanti dadi aggiungere. Il tavolo inserisce il totale.
- [Prove](../../test/barbarianRage.test.js) di attacchi, turni, livelli e Annulla. In Chrome sul VTT un Barbaro di 9° ha attivato Attacco Irruento e visto il vantaggio e 5d6+4 su critico con un’arma da 2d6+4. Entrambe le build riuscite. Su 7760 test, Owlbear ne supera 7751 e ne salta 9, VTT ne supera 7759 e ne salta uno.

## BA4a · Ira Implacabile

- A 0 PF durante l’Ira, se il personaggio non è morto sul colpo, la scheda propone il TS di Costituzione alla CD corrente. Prima dell’esito attendono la perdita dei sensi, il rilascio delle prese e il primo tiro contro la morte. Risolvere prima di proseguire con altri danni.
- Con successo resta a 1 PF. Fallimento o rinuncia chiudono l’Ira e applicano le conseguenze a 0 PF. La CD parte da 10, aumenta di 5 per tentativo, segue il personaggio fra le scene e si azzera al riposo breve o lungo anche di gruppo. Il caso speciale dello Zelota è previsto in BA7.
- [Prove](../../test/barbarianRage.test.js) di entrambi i percorsi dei PF, presa, Annulla, riposi e archivio. In Chrome sul VTT un attacco da 20 danni ha portato il Barbaro da 20 a 0 PF. Con «TS superato» è rimasto a 1 PF, CD 15, poi CD 10 dopo il riposo breve. Entrambe le build riuscite. Su 7765 test, Owlbear ne supera 7756 e ne salta 9, VTT ne supera 7764 e ne salta uno.

## BA4b · Potenza Indomabile e Campione Primordiale

- Dal 18° si possono indicare i punteggi esatti in Statistiche. Le prove di Forza in scheda, le contese in Attacchi e Telecinesi indicano il minimo disponibile. Un modificatore da solo lascia due punteggi possibili. L’importazione conserva i punteggi se coerenti con i modificatori forniti.
- Al 20° spuntare Campione Primordiale soltanto se i punteggi indicati precedono l’aumento. Il +4 entro 24 aggiorna i modificatori, i TS derivati e la proposta di CA. Per il [massimo dei PF](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/using-ability-scores#Constitution) si moltiplica la variazione del modificatore di Costituzione per 20. Si può indicare il massimo precedente senza bonus temporanei e confermare in Capacità. Il comando controlla quel valore e lascia invariati i PF attuali e temporanei.
- [Prove](../../test/barbarianTraining.test.js) di importazione, salvataggio, modificatori, livelli, Aiuto e Annulla. In Chrome sul VTT da For 20 e Cos 19 a 24 e 23, CA 20 con scudo e Des +2, TS For +13 e Cos +12, 20/50 PF diventati 20/90 senza un secondo aumento. Entrambe le build riuscite. Su 7769 test, Owlbear ne supera 7760 e ne salta 9, VTT ne supera 7768 e ne salta uno.

## BA5a · Frenesia e Ira Incontenibile

- Scegliere Frenesia entrando in Ira. Dal turno successivo la console propone un singolo attacco con arma in mischia come azione bonus. Consuma l’azione anche se manca. La chiusura dell’Ira applica l’Indebolimento.
- Con Ira Incontenibile abilitata dal livello 6, l’Ira impedisce nuove applicazioni di Affascinato e Spaventato. Gli effetti già presenti restano memorizzati con la loro scadenza, sospesi fino all’uscita dall’Ira.
- [Prove](../../test/barbarianRage.test.js) di turni, risorse, immunità, esclusioni e Annulla. In Chrome sul VTT un Berserker di 6° ha attivato Frenesia, ricevuto entrambe le immunità e consumato la sola azione bonus con un attacco mancato nel turno seguente. Entrambe le build riuscite. Su 7771 test, Owlbear ne supera 7762 e ne salta 9, VTT ne supera 7770 e ne salta uno.

## BA5b · Presenza Intimidatoria

- L’azione verifica la distanza di 9 m e propone la CD del TS Saggezza con competenza e Carisma. Un fallimento applica Spaventato fino alla fine del prossimo turno del Barbaro. Rinnova usa un’altra azione sullo stesso bersaglio senza nuovo TS. Un successo registra l’immunità verso quel Barbaro, da rimuovere dopo 24 ore di gioco.
- A fine turno del bersaglio la distanza misurabile oltre 18 m interrompe l’effetto. Il tavolo verifica linea di vista, udito e altri impedimenti sensoriali.
- [Prove](../../test/barbarianRage.test.js) di attivazione, rinnovo, distanza, immunità e azioni. In Chrome sul VTT un Berserker di 10° con Carisma +1 ha applicato Spaventato con CD 13 e rinnovato al turno seguente. Entrambe le build riuscite. Su 7774 test, Owlbear ne supera 7765 e ne salta 9, VTT ne supera 7773 e ne salta uno.

## BA5c · Ritorsione

- Dal 14° l’avviso di reazione apre Attacchi contro l’aggressore. Anche per i danni dichiarati al tavolo si può scegliere Ritorsione. Il giocatore conferma l’innesco. Il comando verifica attacco con arma in mischia, distanza entro 1,5 m e reazione disponibile. La spende anche su un mancato e durante il turno del Barbaro, senza usare l’azione Attacco.
- [Regole del Berserker](https://dnd5e.wikidot.com/barbarian:berserker) e [prova integrata](../../test/pcAttackExecutionIntegration.test.js) di conferma, esclusioni e Annulla. In Chrome sul VTT la console ha preselezionato Ritorsione contro il bersaglio indicato e registrato la reazione su un mancato nel turno del Barbaro. Entrambe le build riuscite. Su 7775 test, Owlbear ne supera 7766 e ne salta 9, VTT ne supera 7774 e ne salta uno.

## BA6a · Scelte e rituali

- Il [Combattente Totemico](https://dnd5e.wikidot.com/barbarian:totem-warrior) ha tre scelte indipendenti al 3°, 6° e 14°. Per ciascuna il conteggio segnala una scelta mancante o di troppo, anche quando si ripete lo stesso animale a livelli diversi. Le opzioni di altri manuali restano fuori dal perimetro.
- Cercatore di Spiriti aggiunge Parlare con gli Animali e Percezione delle Bestie, Viandante Spirituale aggiunge Comunione con la Natura. Il libro e il menu rapido li propongono come rituali senza slot anche senza un libro compilato. Chi conosce lo stesso incantesimo da un’altra fonte conserva il lancio normale e può scegliere il rituale dalla scheda. Al tavolo si gestiscono il tempo di lancio, la bestia e le risposte degli spiriti.
- [Prove](../../test/barbarianTotem.test.js) di livello, multiclasse, abilitazione e scelte. In Chrome sul VTT un Barbaro di 10° vede le tre righe con il privilegio di provenienza e la dicitura «solo come rituale». Entrambe le build riuscite. Su 7779 test, Owlbear ne supera 7770 e ne salta 9, VTT ne supera 7778 e ne salta uno.

## BA6b · Aure del Lupo e dell’Orso

- Lo Spirito del Lupo segna gli ostili entro 1,5 m. Le console di attacco indicano il vantaggio agli alleati che li attaccano in mischia, anche con portata da fuori dell’aura. Il Barbaro stesso è escluso.
- La Sintonia dell’Orso indica lo svantaggio all’attaccante nell’aura contro bersagli diversi dal Barbaro e dagli altri portatori del privilegio. Niente indicazione per chi è immune alla paura o insieme accecato e assordato. Al tavolo rimane la verifica di vista e udito.
- Catalogo rigenerato a partire dalle [regole locali](../../data/class-features/runtime-feature-overrides.json). [Prove delle aure](../../test/classFeatureAuraCore.test.js) e [delle due console](../../test/barbarianTotem.test.js). In Chrome sul VTT il bersaglio con l’effetto dell’aura ha mostrato il vantaggio in mischia. Entrambe le build riuscite. Su 7781 test, Owlbear ne supera 7772 e ne salta 9, VTT ne supera 7780 e ne salta uno.

## BA6c · Scatto dell’Aquila e Prono del Lupo

- Lo Spirito dell’Aquila si attiva con l’Ira senza spendere un’altra azione bonus. Lo Scatto successivo la consuma. In armatura pesante l’Ira resta disponibile ma non concede né questo Scatto né lo svantaggio agli attacchi di opportunità. La proposta di reazione include lo svantaggio.
- Sintonia del Lupo consuma la stessa azione bonus quando un attacco con arma in mischia colpisce. La scheda consente di confermare un colpo risolto al tavolo. Su entrambi i percorsi una taglia nota oltre Grande impedisce Prono. Se manca il dato verifica la taglia al tavolo.
- [Prove](../../test/barbarianRage.test.js) di cambio turno, equipaggiamento, attacco, taglia, reazione e ripristino con Annulla. Entrambe le build riuscite. Su 7784 test, Owlbear ne supera 7775 e ne salta 9, VTT ne supera 7783 e ne salta uno.

## BA6d · Aspetto della Bestia e volo dell’Aquila

- Dal 6° la scheda calcola il carico dell’Orso con la Forza esatta. I valori sono per taglia Piccola o Media senza altri moltiplicatori. La scheda distingue il vantaggio sugli oggetti dalle altre prove di Forza. Per Aquila e Lupo ricorda vista, luce fioca, tracce e passo di viaggio. Il tavolo stabilisce le circostanze.
- L’avviso compatto di movimento mostra lo svantaggio contro lo Spirito dell’Aquila. La Sintonia dell’Aquila conserva la velocità di volo esistente. A fine turno, se il Barbaro è ancora in quota, il tavolo verifica se ha un altro sostegno prima di risolvere la caduta.
- [Prove degli aspetti](../../test/barbarianTotem.test.js) e [del promemoria](../../test/barbarianRage.test.js). In Chrome sul VTT un Barbaro di 6° con Forza 17 mostra 255 kg di carico e 510 kg per spinta, traino e sollevamento. Entrambe le build riuscite. Su 7786 test, Owlbear ne supera 7777 e ne salta 9, VTT ne supera 7785 e ne salta uno.

## BA7a1 · Guardiano Ancestrale, Consultare gli Spiriti

- Dal 10° il [Guardiano Ancestrale](https://dnd5e.wikidot.com/barbarian:ancestral-guardian) sceglie in Capacità tra Presagio e Chiaroveggenza. I due lanci usano Saggezza e condividono una risorsa, senza slot né materiali. Il costo viene ricontrollato alla conferma. La descrizione del presagio e del sensore resta al tavolo.
- [Prove](../../test/ancestralGuardian.test.js) di livello, multiclasse, lancio, esaurimento, Annulla e recupero dopo entrambi i riposi. In Chrome sul VTT Presagio ha consumato l’uso e Annulla lo ha restituito. Entrambe le build riuscite. Su 7788 test, Owlbear ne supera 7779 e ne salta 9, VTT ne supera 7787 e ne salta uno.

## BA7a2 · Protettori Ancestrali

- [Attacco del PG](../../src/pcAttackCore.js) e [azioni dei mostri](../../src/bossActionExecutionCore.js) distinguono il Barbaro dagli altri bersagli. Il primo colpo nel proprio turno durante l’Ira applica il marchio, vincolato all’Ira e all’inizio del turno seguente. Resta disponibile la registrazione da scheda per i tiri risolti al tavolo.
- Sul marchiato la console ricorda lo svantaggio contro terzi e applica la resistenza ai danni dell’attacco contro di loro, senza dimezzare due volte. Esclusi gli effetti su TS.
- [Prove](../../test/ancestralGuardian.test.js) e [azioni dei mostri](../../test/bossActionExecutionCore.test.js). In Chrome sul VTT di prova ho verificato la selezione automatica bloccata al primo colpo e il marchio legato all’Ira sul bersaglio. Entrambe le build riuscite. Su 7792 test, Owlbear ne supera 7783 e ne salta 9, VTT ne supera 7791 e ne salta uno.

## BA7a3 · Spiriti Protettori

- Durante l’Ira il Barbaro può spendere la reazione per un’altra creatura visibile entro 9 m, anche neutrale. Il tavolo conferma la linea di vista e inserisce il tiro. Il plugin verifica 2d6, 3d6 o 4d6 ai livelli 6, 10 e 14, limita la riduzione al danno e registra la reazione nello stesso comando.
- [Controlli](../../src/ancestralGuardian.js) alla conferma per posizione, accecamento, Ira, bersaglio e reazione disponibile. [Candidati](../../test/reactionCandidates.test.js) e [integrazione](../../test/damageReactionIntegration.test.js) coprono anche lo spostamento tra proposta e conferma, il doppio uso e Annulla.
- Entrambe le build riuscite. Su 7793 test, Owlbear ne supera 7784 e ne salta 9, VTT ne supera 7792 e ne salta uno.

## BA7a4 · Antenati Vendicativi

- Dal 14° con il privilegio abilitato, [il contraccolpo](../../src/ancestralVengeance.js) parte dai danni effettivamente prevenuti da Spiriti Protettori contro un attacco. Se il tiro è 11 e restano 3 danni, la base è 3. La resistenza della vittima si calcola dopo la riduzione. I danni da forza rispettano le difese e i PF temporanei dell’attaccante. Senza PF registrati resta la cifra nel registro.
- [Attacchi](../../test/damageReactionIntegration.test.js) e [azioni dei mostri](../../test/bossActionExecutionCore.test.js) mantengono nello stesso comando riduzione, reazione e danni. Se l’attacco cura anche il mostro, si applica prima la cura. I danni da TS non provocano il contraccolpo. Verificati Annulla, immunità, resistenza, vulnerabilità e il limite al livello 13.
- Entrambe le build riuscite. Su 7796 test, Owlbear ne supera 7787 e ne salta 9, VTT ne supera 7795 e ne salta uno.

## BA7b1 · Aura Tempestosa

- [Araldo della Tempesta](https://dnd5e.wikidot.com/barbarian:storm-herald). In **Capacità → Attive → Risolvi aura** il GM conferma la copertura totale e la visibilità. [La scheda](../../src/stormHeraldControls.js) propone le creature entro 3 m, [il comando](../../src/classFeatureRuntime.js) rilegge l’aura, le posizioni e il turno alla conferma. All’ingresso in Ira la Tundra mantiene l’assegnazione sulla selezione. Deserto e Mare si risolvono una volta senza altra spesa. Nei turni successivi si usa l’azione bonus, condivisa con le altre capacità.
- [Calcoli](../../src/stormHerald.js) per fuoco a tutti gli altri inclusi gli alleati, fulmine su una creatura con TS Des ed Elusione, PF temporanei a scelta senza somma. [Prove con il coordinatore](../../test/speciesHpTraitsIntegration.test.js) per reimpiego, distanza, turno cambiato, difese e Annulla.
- In Chrome sul VTT di prova, Mare a livello 10 ha proposto 2d6 e CD 15. Con 11 e TS riuscito il bersaglio è passato da 30 a 25 PF. Entrambe le build riuscite. Su 7799 test, Owlbear ne supera 7790 e ne salta 9, VTT ne supera 7798 e ne salta uno.

## BA7b2 · Anima Tempestosa e Tempesta Protettrice

- Dal 6° anche senza Ira la resistenza dipende dall’ambiente. Il Mare concede nuoto 9 m nel [profilo di movimento](../../src/movementProfileItemCore.js) e nel [controllo sulla mappa](../../src/speedCheck.js). La scheda ricorda respirazione e protezione dal clima. Deserto e Tundra registrano l’azione per il fuoco o il ghiaccio. Il ghiaccio ha un promemoria di 10 round sul Barbaro. La posizione del cubo, il contatto e la natura dell’oggetto spettano al tavolo.
- Dal 10° la protezione segue [le creature scelte](../../data/class-features/runtime-feature-overrides.json), anche di altre fazioni, senza costo di azione. La resistenza segue ingresso, uscita e fine dell’aura.
- [Movimento](../../test/barbarianTraining.test.js), [azioni e Annulla](../../test/speciesHpTraitsIntegration.test.js), [aure](../../test/barbarianFeatureRuntime.test.js) e catalogo rigenerato. Entrambe le build riuscite. Su 7803 test, Owlbear ne supera 7794 e ne salta 9, VTT ne supera 7802 e ne salta uno.

## BA7b3 · Tempesta Furibonda

- Dal 14° gli [avvisi](../../src/reactionCandidatesCore.js) distinguono il colpo subito in Deserto (TS Des e danni da fuoco) e quello inflitto in Mare (TS For o Prono). Il GM può risolverli anche dalla scheda per gli attacchi al tavolo. La reazione è spesa anche se il TS riesce.
- In Tundra, all’ingresso in Ira o dopo l’azione bonus, selezionare una creatura visibile entro 3 m e indicare il TS For dalla scheda. Se fallisce, velocità 0 fino all’inizio del turno seguente dell’Araldo. Una volta per attivazione, senza consumare la reazione. Il GM verifica visibilità e copertura totale.
- [Avvisi con TS](../../test/reactionPrompt.test.js), [inneschi](../../test/reactionCandidates.test.js), [effetti e Annulla](../../test/speciesHpTraitsIntegration.test.js). In Chrome sul VTT un Araldo di 14° ha colpito, ottenuto l’avviso Mare nel proprio turno e, dopo TS fallito, applicato Prono e speso la reazione. Entrambe le build riuscite. Su 7808 test, Owlbear ne supera 7799 e ne salta 9, VTT ne supera 7807 e ne salta uno.

## BA7c1 · Furia Divina e Guerriero degli Dei

- [Zelota](https://dnd5e.wikidot.com/barbarian:zealot) dal 3°. In Statistiche si fissa il tipo di danno. Al primo colpo con arma nel proprio turno in Ira la console chiede il tiro, verifica 1d6 o 2d6 sul critico e aggiunge metà del livello da barbaro. Per le vecchie schede senza scelta si indicano tipo e totale. Un mancato non consuma l'effetto.
- Il pannello incantesimi segnala l'esenzione dai materiali per il bersaglio idoneo su cinque magie di ritorno in vita. La disponibilità dei materiali rimane al tavolo.
- [Prove](../../test/pcAttackRiders.test.js) e prova nel VTT di sviluppo. Con 8 danni dell'arma, 3 sul dado e bonus 5, il bersaglio passa da 30 a 14 PF. Entrambe le build riuscite. Su 7811 test, Owlbear ne supera 7802 e ne salta 9, VTT ne supera 7810 e ne salta uno.

## BA7c2 · Concentrazione Fanatica e Presenza Zelante

- Dal 6° livello la scheda segnala il nuovo tiro disponibile sui TS durante l'Ira. Il comando registra l'uso sulla singola Ira, anche se il primo tiro è stato fatto al tavolo. Vale il nuovo risultato.
- Dal 10° Presenza Zelante spende l'azione bonus e l'uso per riposo lungo. Controlla distanza di 18 m, massimo dieci altre creature e sordità. Il tavolo conferma chi può sentire. Attacchi e TS segnalano il vantaggio fino all'inizio del prossimo turno.
- [Prove](../../test/speciesHpTraitsIntegration.test.js) di attivazione, limiti e Annulla. Nel VTT di sviluppo il comando di ritira compare in Ira e ne registra l'uso. Entrambe le build riuscite. Su 7813 test, Owlbear ne supera 7804 e ne salta 9, VTT ne supera 7812 e ne salta uno.

## BA7c3 · Ira Imperitura

- Dal 14° lo Zelota in Ira resta cosciente a 0 PF e conserva le reazioni. Può ancora scegliere Ira Implacabile. In caso di rinuncia o fallimento i TS contro morte proseguono, compresi i fallimenti per danni a 0 PF.
- Al terzo fallimento il registro e la scheda segnalano la morte sospesa. Se a fine Ira i PF sono ancora zero si applica Morto. Con meno fallimenti si applica la normale perdita di sensi. La cura o il 20 naturale riaprono la scelta per una nuova caduta. Morte istantanea e danno massiccio restano immediati.
- [Coordinatore e Annulla](../../test/barbarianRage.test.js) e [popup](../../test/deathSavesIntegration.test.js). Nel VTT di sviluppo 20 danni e rinuncia al TS lasciano lo Zelota a 0 PF con entrambe le condizioni, senza perdita di sensi. Entrambe le build riuscite. Su 7817 test, Owlbear ne supera 7808 e ne salta 9, VTT ne supera 7816 e ne salta uno.

## BA8 · Opzioni di Tasha

- [Riscontro delle due opzioni](https://dnd5e.wikidot.com/barbarian). Entrambe sono disattivate in partenza, indipendenti e aggiunte al catalogo giocabile. Le sei abilità sono scelte di Conoscenza Primordiale. Con queste otto voci il totale del Barbaro passa da 68 a 76.
- Conoscenza Primordiale permette una scelta dal 3° e due dal 10° livello da Barbaro. La scheda conserva le selezioni in eccesso e avvisa. Per i calcoli valgono solo le prime ammesse in ordine di catalogo. Mostra modificatore e competenza insieme, anche in lotta e spinta per Atletica. In Statistiche il giocatore può applicare la Percezione passiva calcolata. Il tavolo verifica le competenze pregresse.
- Balzo Istintivo dal 7° aggiunge metà della velocità del modo attivo al limite di movimento del turno d'ingresso, una sola volta anche con Scatto. La mappa registra il movimento, al tavolo va effettuato subito. Nessuna seconda azione bonus. Annulla rimuove il beneficio con l'Ira.
- [Scelte](../../test/classChoiceCore.test.js) e [movimento](../../test/barbarianRage.test.js). Nel VTT di sviluppo un Barbaro di 11° mostra Atletica +8, Percezione +7 e il Balzo nel turno d'ingresso. Entrambe le build riuscite. Su 7819 test, Owlbear ne supera 7810 e ne salta 9, VTT ne supera 7818 e ne salta uno.

## BA9a1 · Armi della Bestia

- [Cammino della Bestia](https://dnd5e.wikidot.com/barbarian:beast). Attivare Forma della Bestia in scheda e scegliere una delle tre armi all'ingresso in Ira. Attacchi usa la forma attiva e calcola tiro e danni su Forza, portata e natura magica dal 6° con Anima Bestiale. Se Forza manca in scheda si completa il tiro al tavolo.
- Artigli richiede una mano libera, verificata al tavolo. Registrare il primo come parte dell'azione Attacco per sbloccare il colpo aggiuntivo, anche se il primo manca. Il Morso che infligge danni sotto metà PF cura una volta nel proprio turno. La registrazione e Annulla comprendono il bersaglio e il Barbaro.
- [Prove](../../test/barbarianRage.test.js). Nel VTT di sviluppo 8 danni del Morso più 3 di Ira portano il bersaglio da 30 a 19 PF e la cura porta il Barbaro da 20 a 24 su 50. Entrambe le build riuscite. Su 7822 test, Owlbear ne supera 7813 e ne salta 9, VTT ne supera 7821 e ne salta uno.

## BA9a2 · Coda e Anima Bestiale

- Con la Coda attiva le console propongono la reazione prima dei danni entro 3 m. Il giocatore conferma di vedere l'attaccante. Il d8 aumenta la CA solo per il colpo, tenendo conto dei bonus noti. Se si indica il totale del tiro la console può segnare Mancato, tranne sul critico. Annulla restituisce la reazione.
- In Capacità si registra la scelta fatta al riposo. Nuoto e Scalata seguono la velocità di cammino. Il salto traduce il totale di Atletica in metri una volta per turno. Il tavolo decide il percorso, gestisce la respirazione e conferma quando avviene il riposo. Riposo breve e lungo cancellano la scelta precedente anche in gruppo.
- [Prove](../../test/barbarianRage.test.js). Nel VTT di sviluppo Nuoto resta attivo mentre la Coda trasforma un 21 in Mancato, da CA 18 a 22. Risultano 0 danni e una reazione spesa. Entrambe le build riuscite. Su 7825 test, Owlbear ne supera 7816 e ne salta 9, VTT ne supera 7824 e ne salta uno.

## BA9a3 · Chiamata alla Caccia

- All'ingresso in Ira il Barbaro invita altre creature visibili e consenzienti entro 9 m. Il tavolo conferma vista e consenso. Il limite è il modificatore di Costituzione, minimo uno. Ogni partecipante concede 5 PF temporanei al Barbaro. La Chiamata consuma un uso su competenza per riposo lungo.
- In Attacchi ogni invitato può aggiungere 1d6 ai danni una volta nel proprio turno finché dura l'Ira. Vale anche per un attacco con incantesimo. Restano esclusi gli effetti automatici e i tiri salvezza. Annulla ripristina la disponibilità.
- [Prove](../../test/barbarianRage.test.js). Entrambe le build riuscite. Su 7827 test, Owlbear ne supera 7818 e ne salta 9, VTT ne supera 7826 e ne salta uno.

## BA9a4 · Furia Contagiosa

- Al colpo di Morso, Coda o Artigli in Ira, Attacchi propone il TS Saggezza con CD su Costituzione. Consuma un uso anche sul successo, con usi pari alla competenza per riposo lungo. Sul fallimento si applicano 2d12 psichici anche sul critico oppure si impegna la reazione disponibile del bersaglio. Annulla comprende danni, uso e reazione.
- Nel secondo caso la console permette di passare alla vittima. Il Barbaro sceglie un'altra creatura che vede. Il tavolo verifica che sia possibile colpirla in mischia e registra l'attacco separatamente.
- [Prove](../../test/barbarianRage.test.js). In Chrome sul VTT il Morso porta il Barbaro da 20 a 24 PF e la vittima da 30 a 19. La vittima mostra Reazione usata e si apre come attaccante fuori turno. Entrambe le build riuscite. Su 7828 test, Owlbear ne supera 7819 e ne salta 9, VTT ne supera 7827 e ne salta uno.

## BA9b1 · Consapevolezza Magica

- Consuma l'azione e un uso su competenza per riposo lungo. Scade al termine del prossimo turno. In Capacità il GM può ripetere la ricerca sulle posizioni correnti entro 18 m. Il risultato mostra pedina e scuola degli incantesimi registrati senza pubblicare l'elenco nei dati della scena. Il GM esclude la copertura totale e integra oggetti e magie non registrati.
- [Prove](../../test/barbarianWild.test.js) con bersaglio sul limite e fuori portata, azione, Annulla e scadenza. Su Chrome nel VTT Armatura Magica produce «Bersaglio · Abiurazione». Entrambe le build riuscite. Su 7829 test, Owlbear ne supera 7820 e ne salta 9, VTT ne supera 7828 e ne salta uno.

## BA9b2 · Magia Corroborante

- Dal 6° livello, in Capacità e in console, azione a contatto anche su sé stessi. Ogni uso consuma una delle cariche pari alla competenza per riposo lungo. Il bonus alle prove e agli attacchi dura 100 round. L'alternativa ripristina subito uno slot speso, ordinario o del Patto, di livello entro il risultato del d3.
- Chi riceve lo slot ha una propria risorsa fino al riposo lungo. Il riposo breve o quello di un altro personaggio non la ricaricano. In multiclasse su sé stessi, una sola modifica conserva sia la spesa sia il recupero. Annulla comprende entrambi e l'azione.
- [Prove](../../test/barbarianWild.test.js). In Chrome sul VTT un bersaglio fuori portata viene escluso. A contatto un 3 ripristina uno slot di 2° e azzera la disponibilità del destinatario. Entrambe le build riuscite. Su 7832 test, Owlbear ne supera 7823 e ne salta 9, VTT ne supera 7831 e ne salta uno.

## BA9b3 · Il d3 del beneficiario

- In Capacità si sommano al risultato della prova o dell'iniziativa i punti del d3. In Attacchi il dado facoltativo modifica la soglia per colpire e il confronto con la CA. Il critico e l'1 naturale dipendono dal d20. Il beneficio non entra nei TS. Il cambio bersaglio e un nuovo attacco azzerano il dado.
- [Prove](../../test/barbarianWild.test.js), incluse condizioni rilette e recupero slot precedente. Chrome sul VTT conferma la prova 11 + 3 = 14 e il colpo contro CA 18 con 6 naturale, +10 e 2 sul d3. Entrambe le build riuscite. Su 7833 test, Owlbear ne supera 7824 e ne salta 9, VTT ne supera 7832 e ne salta uno.

## BA9b4 · Viti Oscure e Dardo di Luce

- In Capacità aprire l'Impeto attivo. La scheda legge la mappa, calcola la CD di Costituzione e propone le creature entro 9 m. Il tavolo verifica la vista e registra i TS. Viti Oscure applica un tiro comune di 1d12 necrotici ai fallimenti. I PF temporanei del Barbaro sono già registrati all'attivazione, con un tiro distinto.
- Dardo di Luce applica 1d6 radianti a una sola altra creatura se fallisce e, salvo immunità, Accecato fino all'inizio del prossimo turno del Barbaro. La prima risoluzione è inclusa nell'Impeto. Le successive usano l'azione bonus. Annulla comprende danni, condizione e disponibilità.
- [Prove](../../test/barbarianWild.test.js), incluse resistenze, PF temporanei e turno cambiato. Nel VTT di sviluppo il Dardo porta il bersaglio da 30 a 25 PF e lo acceca. Entrambe le build riuscite. Su 7836 test, Owlbear ne supera 7827 e ne salta 9, VTT ne supera 7835 e ne salta uno.

## BA9b5 · Teletrasporto e Spirito Esplosivo

- Teletrasporto muove solo il Barbaro entro 9 m. Il giocatore conferma che la casella sia libera e visibile. Il primo spostamento o la prima evocazione appartiene all'Impeto. Per le ripetizioni serve l'azione bonus mentre dura l'Ira.
- Per lo spirito il punto deve trovarsi entro 1,5 m da una creatura entro 9 m dal Barbaro. Il tavolo verifica la vista. Allo scoppio a fine turno, o su conferma in scheda, il plugin conserva le creature entro 1,5 m anche se si muovono successivamente. Il GM può escludere chi è in copertura totale e registrare i TS su Destrezza anche a Ira terminata. Un solo 1d6 da forza si applica ai fallimenti. Annulla ripristina i PF e la richiesta.
- [Prove delle regole](../../test/barbarianWild.test.js) e [delle animazioni](../../test/barbarianVisual.test.js), inclusi ricaricamento e cambio turno. Entrambe le build riuscite. Su 7838 test, Owlbear ne supera 7829 e ne salta 9, VTT ne supera 7837 e ne salta uno.

## BA9b6 · Arma Infusa

- All'esito 4, nella scheda dell'Impeto il GM conferma l'arma impugnata tra gli attacchi configurati. La console converte in forza il danno dell'azione scelta e offre anche il lancio con gittata 6/18 m. Il profilo originale resta invariato. La fine dell'Ira rimuove la variante e invalida l'attacco da lancio aperto.
- La scheda ricorda la proprietà leggera e il ritorno in mano alla fine del turno. Il tavolo verifica l'effettiva disponibilità in mano, come per le altre armi.
- [Prove](../../test/barbarianWild.test.js), inclusi Annulla, arma diversa, tiro a distanza e fine Ira. In Chrome sul VTT la Spada mostra forza, gittata e ritorno. Entrambe le build riuscite. Su 7839 test, Owlbear ne supera 7830 e ne salta 9, VTT ne supera 7838 e ne salta uno.

## BA9b7 · Ritorsione della Forza

- Con il risultato 5 le console Attacchi e Boss tirano 1d6 da forza contro chi colpisce il Barbaro con un tiro per colpire, anche a distanza. Non costa la reazione. Il danno considera difese e PF temporanei dell'attaccante ed entra nel comando del colpo, dopo le eventuali cure. Il registro conserva dado e danno. Se i PF non sono disponibili resta il conteggio al tavolo.
- [Colpo, mancato, reinvio e Annulla](../../test/barbarianWild.test.js) e [risucchio del mostro con resistenza alla forza](../../test/bossActionExecutionCore.test.js). Entrambe le build riuscite. Su 7841 test, Owlbear ne supera 7832 e ne salta 9, VTT ne supera 7840 e ne salta uno.

## BA9b8 · Luci Protettive e Rampicanti

- L'esito 6 dà +1 CA al Barbaro e agli alleati entro 3 m. L'esito 7 rende difficile il terreno entro 4,5 m per i nemici. Il controllo del movimento addebita il costo extra solo nel tratto interessato e rispetta volo e immunità. Le due aree seguono il Barbaro e terminano con l'Impeto.
- [Prove](../../test/barbarianWild.test.js) su alleati, neutrali, sovrapposizioni, percorso parzialmente coperto e scadenza. Entrambe le build riuscite. Su 7843 test, Owlbear ne supera 7834 e ne salta 9, VTT ne supera 7842 e ne salta uno.

## BA9b9 · Impeto Controllato

- Dal 14° la scheda tira due d8 su richiesta. Si possono anche inserire i risultati del tavolo, in scheda o in Attacchi. Con due risultati distinti sono ammessi solo quei due esiti. Un doppio libera la scelta. Il tiro singolo resta disponibile. Il controllo si ripete prima della spesa, incluso il d12 dei PF temporanei dell'esito 1.
- [Prove](../../test/barbarianWild.test.js) di livello, combinazioni e rifiuto prima della spesa. In Chrome sul VTT con 1 e 8 erano disponibili solo Viti e Dardo. Risolti danni e accecamento del Dardo. Entrambe le build riuscite. Su 7845 test, Owlbear ne supera 7836 e ne salta 9, VTT ne supera 7844 e ne salta uno.

## BA9b10 · Reazione Instabile

- In Capacità e in Attacchi conferma un danno subito o un TS fallito in Ira e scegli il nuovo esito. Dal 14° puoi usare Impeto Controllato. Il comando verifica disponibilità e collegamento all’Ira anche fuori turno. Sostituisce l'effetto con la sua animazione e registra la reazione senza consumare un'altra Ira o prolungarla.
- [Prove](../../test/barbarianWild.test.js) di attivazione, secondo uso, collegamento scaduto, PF temporanei e Annulla. [Chiusura della vecchia animazione](../../test/barbarianVisual.test.js) prima della nuova. In Chrome sul VTT il passaggio da Dardo a Luci lascia un solo Impeto con la reazione spesa. Entrambe le build riuscite. Su 7847 test, Owlbear ne supera 7838 e ne salta 9, VTT ne supera 7846 e ne salta uno.

## BA9b11 · Avviso di Reazione Instabile

- Dopo il danno le console Attacchi e Boss propongono la reazione se il Barbaro può ancora usarla e l'Impeto è collegato all'Ira. Usa apre la capacità nella scheda del Barbaro. La spesa avviene solo confermando il nuovo esito. Sui TS il promemoria lascia al tavolo l'esito del dado. L'apertura ordinaria della scheda resta su Statistiche.
- [Avviso, reazione già spesa, Annulla e scadenza](../../test/barbarianWild.test.js) e [apertura della scheda](../../test/initiativeCardTabs.test.js). In Chrome sul VTT un danno registrato ha aperto la proposta, poi la scheda ha sostituito il Dardo con le Luci. Entrambe le build riuscite. Su 7848 test, Owlbear ne supera 7839 e ne salta 9, VTT ne supera 7847 e ne salta uno.

## BA10 · Riscontro dei sette cammini

| Fonte | Importate | In gioco | Meccaniche | Ausili | Scelte |
|---|---:|---:|---:|---:|---:|
| PHB 2014 | 32 | 32 | 26 | 2 | 4 |
| Xanathar | 16 | 16 | 15 | 1 | 0 |
| Tasha | 20 | 28 | 21 | 0 | 7 |
| Totale | 68 | 76 | 62 | 3 | 11 |

- `node scripts/audit-class2014.mjs barbaro --json` confronta le tre tabelle con il catalogo, i livelli 1–20 di ogni cammino, le risorse e i riferimenti al codice. Nessun problema sui 140 profili. Per i sei totem e gli otto risultati dell'Impeto si verificano entrambe le etichette oltre all'ID, al livello e al collegamento. Le otto aggiunte sono documentate in BA8. Il [riscontro del PHB](../../scripts/audit-phb2014.mjs) supera 4.277 confronti sulle dodici classi.
- La [guida in scheda](../../src/barbarianCoverage.js) e il rapporto usano le stesse indicazioni. Nelle schede nuove Forma della Bestia e Chiamata alla Caccia sono disponibili rispettivamente dal 3° e dal 14°. L'uso rimane facoltativo. Le schede configurate conservano la selezione. Per Furia Contagiosa la scheda rimanda ad Attacchi.
- [Importazione, calo di livello, multiclasse e conteggi](../../test/barbarianCompletion.test.js). Per i riposi e Annulla valgono le prove dei singoli lotti rieseguite nelle due suite. In Chrome sul VTT verificati entrambi i comandi su una scheda nuova e le indicazioni di Furia Contagiosa. Entrambe le build riuscite. Su 7850 test, Owlbear ne supera 7841 e ne salta 9, VTT ne supera 7849 e ne salta uno.
- Il controllo dei profili verifica la disponibilità. Il tavolo decide intenzioni, consenso, visibilità effettiva, copertura e risultati dei dadi fisici. Le interpretazioni rinviate sono nel [registro comune](Registro-revisione.md).

### BA10b · Prova delle varianti e delle azioni rapide

I d8 di Impeto Controllato appartengono al selettore del singolo tiro. Un'altra capacità o una scheda ridisegnata non li riusa. Anche l'azione rapida per l'Impeto diretto chiede il d12 dei PF temporanei quando dovuto. [Prova di regressione](../../test/barbarianChoiceRoll.test.js) e cambio d'Impeto verificato in Chrome sul VTT. Entrambe le build riuscite. Su 7851 test, Owlbear ne supera 7842 e ne salta 9, VTT ne supera 7850 e ne salta uno.
