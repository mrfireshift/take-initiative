# Guerriero 2014 · audit e completamento

[Avanzamento comune](README.md) · [Registro della revisione](Registro-revisione.md)

## G0 · Inventario alla chiusura del Monaco

| Fonte | Voci presenti | Verifiche prioritarie |
|---|---:|---|
| PHB | 46 | 13 di classe, 5 del Campione, 22 del Maestro di Battaglia, 6 del Cavaliere Mistico. Prima di G1 risultavano 16 meccaniche, 9 ausili, 3 scelte e 18 voci di sola scheda. |
| Xanathar | 26 | Arciere Arcano 13, Cavaliere Errante 7, Samurai 6. Le otto frecce hanno già adattatori. Verificare tiri, costi, durata e recuperi. |
| Tasha | 21 | Cavaliere Runico 13, Guerriero Psionico 8. Verificare le sei rune, i dadi psionici e i benefici passivi. Mancano nel gruppo le opzioni di classe e le nuove manovre. |

Le 93 voci contano i record di [catalogo](../../src/classFeatureCatalog.js), incluse le opzioni. Una voce può contenere più benefici. I conteggi per le espansioni misurano la presenza. A fine revisione verificare anche ciò che ha già comandi e indicatori. Riferimenti per il confronto delle regole di base e delle opzioni [Basic Rules 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#Fighter) e [indice del Guerriero](https://dnd5e.wikidot.com/fighter).

| Lotto | Stato | Criterio di uscita |
|---|---|---|
| G1 | Completato | Risorse, PF, secondo tiro del TS, aumenti e conteggio degli attacchi per azione. |
| G2 | Completato | Sei stili PHB condivisi. Controllare CA, danni, reazioni e bonus già inclusi. |
| G3 | Completato | Campione. Verificare soglie di critico, prove, secondo stile e recupero dei PF. |
| G4 | Completato (G4a–G4e) | Maestro di Battaglia. Riprovare le 16 manovre PHB, i dadi, le CD e i recuperi. Includere le opzioni di Tasha e le interazioni con i talenti. |
| G5 | Completato (G5a–G5c) | Cavaliere Mistico. Controllare armi legate, magia, attacchi bonus e spostamento. |
| G6 | Completato (G6a–G6b) | Arciere Arcano. Verificare scelte, effetti e recuperi. |
| G7 | Completato (G7a–G7c) | Cavaliere Errante. Marchio, protezione, reazioni e cavalcatura. |
| G8 | Completato (G8a–G8b) | Samurai. Vantaggio, competenze, PF temporanei e turno aggiuntivo. |
| G9 | Completato (G9a–G9i) | Cavaliere Runico e Guerriero Psionico in interventi distinti. |
| G10 | Completato | Ricontrollo delle tre fonti, multiclasse, importazione, riposi, Annulla e dubbi da discutere a fine revisione. |

## G1 · Classe e progressioni comuni

- [Aumenti](../../src/classProgression.js) per livello nella singola classe, incluse le soglie speciali del Guerriero e del Ladro. Il giocatore sceglie i punteggi o il talento.
- [Attacco Extra](../../src/monkTurn.js) offre il massimo applicabile tra le classi. Con il Guerriero a livello 5, 11 e 20 si contano 2, 3 e 4 attacchi. Si può registrare anche un attacco isolato. Azione Impetuosa apre un secondo conteggio per chi usa l’azione per attaccare. Al 17° ci sono due usi tra i riposi e resta il limite di uno per turno.
- [Recuperare Energie](../../src/classFeatureRuntime.js) dalla scheda e dalla console aggiunge al d10 il livello da Guerriero e applica il limite di PF. [Indomito](../../src/reminderResolutionCore.js) permette di ripetere il TS fallito nel promemoria e conserva la spesa se il secondo tiro fallisce.
- Entrambe le build riuscite. Su 7657 test, Owlbear ne supera 7648 e ne salta 9, VTT ne supera 7656 e ne salta uno.
- [Prove](../../test/fighterBase.test.js) di progressione, multiclasse, conteggio, spesa e annullamento. In Chrome nel VTT di prova un Guerriero di 11° nel proprio turno sale da 20 a 37 PF con un 6. Entrambi gli usi scendono a zero e la console registra tre attacchi ordinari e uno aggiuntivo anche quando mancano il bersaglio.

## G2 · Stili del PHB

- In Modifica → Attacchi indica per ciascuna arma solo ciò che manca nei danni. [Duellare e seconda arma](../../src/fightingStyle.js) correggono il primo componente una sola volta prima delle resistenze. Il tiro con Armi Possenti ripete una volta gli 1 e i 2 dell’arma e mostra i risultati. Si può immettere anche il totale dei dadi fisici. Per un’arma lanciata conferma al tavolo quali stili si applicano.
- Tiro entra nei suggerimenti in scheda e nel bonus dedotto per un attacco a distanza. Un valore esplicito prevale. Per Difesa inserisci la CA con armatura prima del bonus e applica il totale. Al cambio di equipaggiamento aggiorna la CA della scheda.
- Per Protezione dichiara prima del tiro scudo e visibilità. Il plugin osserva l’esito dichiarato. L’[avviso](../../src/reactionTriggerCatalog.js) permette di registrare la reazione per un alleato entro 1,5 m e rivedere l’esito prima dell’applicazione. Contro un altro bersaglio usa il comando della scheda.
- [Prove](../../test/fightingStyle.test.js) di selezione da talento e classe, critico, tiro, CA, reazione e annullamento. In Chrome nel VTT di prova un Guerriero con Difesa e Duellare salva CA 17 partendo da 16. Otto danni inseriti diventano dieci sia nell’anteprima sia sui PF, da 30 a 20. Entrambe le build riuscite. Su 7662 test, 7653 superati e 9 saltati per Owlbear, 7661 superati e uno saltato per VTT.

## G3 · Campione

- [Soglie e prove](../../src/fighterCore.js) secondo i [privilegi del Campione](https://dnd5e.wikidot.com/fighter:champion). Sull’arma il critico parte da 19 al 3° e da 18 al 15°. La Maledizione della Lama del Sortilegio vale anche per le magie contro il bersaglio del personaggio. Si usa la soglia migliore. Con il d20 naturale la console seleziona l’esito se ha i dati necessari. Restano disponibili i pulsanti del tavolo.
- Atleta Straordinario mostra i modificatori di For, Des, Cos e iniziativa per prove senza competenza e il cambiamento del salto con rincorsa. Con Factotum si arrotonda per eccesso solo sulle tre caratteristiche fisiche coperte da Atleta. La scelta del secondo stile usa il limite di C1 e gli effetti di G2.
- Sopravvissuto usa il [comando di avanzamento](../../src/effectsMutations.js) e i PF correnti, con controllo su 0, metà, temporanei, divieto di cura e forma alternativa. Nel [registro](Registro-revisione.md) rimane il primo turno senza avanzamento.
- [Prove](../../test/champion.test.js) di soglia, critico, avanzamenti multipli, ripetizione del comando e Annulla. In Chrome nel VTT di prova un Campione di 18° con Cos +3 passa da 20 a 28 PF su 50. Un 18 naturale seleziona Critico e mostra 2d8+3 anche con CA ignota. Entrambe le build riuscite. Su 7667 test, Owlbear ne supera 7658 e ne salta 9, VTT ne supera 7666 e ne salta uno.

## G4a · Maestro di Battaglia

- [Manovre e riserva](../../src/battleMaster.js) secondo i [privilegi](https://dnd5e.wikidot.com/fighter:battle-master) e le [manovre](https://dnd5e.wikidot.com/fighter:battle-master:maneuvers). Per Implacabile conferma il tiro di iniziativa. La riserva deve essere vuota. Per lo strumento di Studioso di Guerra usa le note. Dopo un minuto di osservazione il GM può confrontare due aspetti della creatura selezionata. A parità di modificatore si devono confrontare i punteggi originali.
- Seleziona un alleato per Incoraggiamento o Colpo del Comandante. Conferma al tavolo che ti veda o ti senta. Il primo usa Carisma e mantiene i PF temporanei migliori. Il secondo cede un attacco, usa l’azione bonus e registra la reazione del compagno. Apri subito l’attacco con arma del compagno e inserisci il dado separato. Il comando si esaurisce anche sul mancato.
- Scarto Elusivo modifica la CA. Chiudi l’effetto quando ti fermi, al più tardi scade col turno. Per Parata resta il comando di reazione che usa il dado e Destrezza. Adepto Marziale conserva il proprio d6.
- [Prove](../../test/battleMaster.test.js) di attacco del compagno fino alla conferma, critico, risorse, ripetizione del comando e Annulla. In Chrome nel VTT di prova un 6 con Carisma +2 assegna 8 PF temporanei, registra l’azione bonus e porta i dadi da 5 a 4. La scheda confronta i PF e segnala la CA mancante. Entrambe le build riuscite. Su 7673 test, Owlbear ne supera 7664 e ne salta 9, VTT ne supera 7672 e ne salta uno.

## G4b · Manovre in attacco

- Le 16 opzioni PHB e le 7 di Tasha condividono il limite di 3, 5, 7 e 9 ai livelli 3, 7, 10 e 15. Adepto Marziale ne sceglie due con il proprio dado. Le opzioni aggiuntive restano disattivate finché non vengono scelte.
- In [Attacchi](../../src/pcAttackActivationCatalog.js) 15 manovre. Finta, Affondo, Replica, Prepararsi e Lancio Rapido impegnano le risorse anche sul mancato. Conferma la proprietà da lancio. Con il controllo del movimento acceso, Prepararsi può scattare all’ingresso in portata anche dopo Disimpegno. Verifica la visibilità al tavolo.
- Per Attacco Preciso è disponibile il calcolo del tiro corretto. Per Attacco con Spinta si sceglie la distanza. Per Colpo Afferrante risolvi la prova contrapposta con il dado mostrato e conferma l’esito per applicare la presa.
- [Prove](../../test/maneuverAttacks.test.js) di vincoli, reazione, azione bonus ed esiti. In Chrome nel VTT di prova una finta mancata porta i dadi da 5 a 4 e impegna il bonus. Entrambe le build riuscite. Su 7679 test, Owlbear ne supera 7670 e ne salta 9, VTT ne supera 7678 e ne salta uno.

## G4c · Prove e Scambio

- Per Imboscata, Presenza Autoritaria e Valutazione Tattica inserisci il totale della prova e il dado di superiorità. Scheda e console mostrano la somma. Per l’iniziativa usa quel totale al momento di ordinare il gruppo. Imboscata richiede di poter agire.
- Per [Scambio](../../src/battleMaster.js) seleziona la creatura consenziente, conferma lo spazio e scegli chi guadagna CA fino all’inizio del prossimo turno del Guerriero. Verifica al tavolo i 1,5 m disponibili se il controllo del movimento è spento o non risponde. Il tracker addebita il costo solo a chi usa la manovra. I due spostamenti non provocano attacchi di opportunità.
- [Prove](../../test/battleMaster.test.js) di distanza, incapacità, turno, movimento residuo, CA e Annulla di posizioni, movimento e risorse. In Chrome nel VTT di prova Imboscata mostra 19 da 13 + 6 e Scambio inverte le posizioni, aggiunge 5 alla CA del compagno e consuma 1,5 m. Entrambe le build riuscite. Su 7681 test, Owlbear ne supera 7672 e ne salta 9, VTT ne supera 7680 e ne salta uno.

## G4d · Quattro stili e Versatilità Marziale

- [Opzioni di Tasha](https://dnd5e.wikidot.com/fighter) selezionabili anche tramite Rudimenti da Guerriero per gli stili. Combattere alla Cieca porta la vista cieca ad almeno 3 m nel calcolo dei sensi. Si applicano i limiti dell’host per la visualizzazione. Copertura totale e nascondersi restano al tavolo.
- Per un’arma da lancio indica lo stile sull’attacco a distanza per applicare +2 ai danni. Per Intercettazione conferma equipaggiamento e visibilità. La reazione entro 1,5 m aggiunge la competenza al d10 e si spende con l’attacco.
- [Combattere Senz’Armi](../../src/fightingStyle.js) usa Forza. Scegli il d8 solo senza armi né scudo, altrimenti il d6. A inizio turno seleziona chi tieni afferrato e conferma il d4. Il danno della presa controlla la fonte, le difese e il limite di un uso nel turno.
- Versatilità Marziale ricorda il cambio di uno stile o di una manovra agli aumenti di caratteristica del Guerriero dal 4°. Aggiorna la scelta nella scheda.
- [Prove](../../test/fightingStyle.test.js) di sensi, bonus, reazione, presa, PF temporanei e Annulla. In Chrome nel VTT di prova con Forza +3 il colpo da 1d8+3 registrato con totale 8 porta il bersaglio da 30 a 22 PF. Entrambe le build riuscite. Su 7684 test, Owlbear ne supera 7675 e ne salta 9, VTT ne supera 7683 e ne salta uno.

## G4e · Tecnica Superiore

- Il quinto [stile di Tasha](https://dnd5e.wikidot.com/fighter) completa le 11 opzioni del Guerriero. Scegli una manovra fra le 23 in Modifica → Capacità, accanto allo stile o sotto il talento Rudimenti da Guerriero. I comandi sono gli stessi del Maestro di Battaglia, con un d6 separato recuperato al riposo breve o lungo e CD suggerita usando la migliore fra Forza e Destrezza.
- Le varianti [in catalogo](../../src/classFeatureCatalog.js) conservano fonte e pagina della manovra originale. I contatori PHB non crescono per le manovre prese in prestito. Le 15 in attacco condividono il limite di una per attacco, indipendentemente da classe, stile o talento.
- [Prove](../../test/fightingStyle.test.js) di progressione, riposo, CD e fonte. In Chrome nel VTT di prova un Campione salva Scarto Elusivo e consuma il d6. Un Ladro salva Incoraggiamento tramite il talento e vede il dado e il riferimento al Manuale del Giocatore. Entrambe le build riuscite. Su 7686 test, Owlbear ne supera 7677 e ne salta 9, VTT ne supera 7685 e ne salta uno.

## G5a · Libro e armi vincolate

- Il [Cavaliere Mistico](https://dnd5e.wikidot.com/fighter:eldritch-knight) e il [Mistificatore Arcano](https://dnd5e.wikidot.com/rogue:arcane-trickster) usano la [lista del Mago](https://dnd5e.wikidot.com/spells:wizard). I [196 identificativi locali](../../src/thirdCaster.js) fino al 4° includono le opzioni del Mago di Tasha da approvare col DM. In Modifica → Incantesimi controlla trucchetti, incantesimi, scuole e livello massimo della singola classe. Il controllo esclude le aggiunte marcate manuali. In un libro multiclasse il conteggio è indicativo.
- Il Guerriero usa Abiurazione e Invocazione, il Ladro Ammaliamento e Illusione con Mano Magica fra i trucchetti. Le scelte di scuola libera si guadagnano al 3°, 8°, 14° e 20°. Se cambi una magia, rispetta la provenienza della scelta. Il libro non conserva il livello di acquisizione.
- Dopo il rituale di un’ora indica fino a due armi in Modifica → Attacchi. In Capacità scegli quale richiamare sullo stesso piano. Si registra l’azione bonus, anche dalla console. L’arma non diventa magica per effetto del vincolo. Ricorda l’eccezione al disarmo finché il Guerriero può agire.
- [Prove](../../test/eldritchKnight.test.js) di tutti i livelli da 3 a 20 per entrambe le classi, controlli delle scuole e dei vincoli, conflitti di turno e Annulla. In Chrome nel VTT di prova all’11° il Guerriero richiama la spada e trova Palla di Fuoco segnalata oltre il 2°. Entrambe le build riuscite. Su 7689 test, Owlbear ne supera 7680 e ne salta 9, VTT ne supera 7688 e ne salta uno.

## G5b · Magia da Guerra e Carica Arcana

- In Attacchi scegli l’attacco bonus con arma dopo aver usato l’azione per un trucchetto dal 7° livello o per un incantesimo dal 18°. Conta il lancio anche se manca. La console e il pannello registrano il lancio da un’azione nel turno. Per i lanci risolti al tavolo c’è una conferma esplicita. L’attacco bonus resta fuori dal conteggio dell’azione Attacco.
- Dal 15° con Azione Impetuosa scegli una posizione visibile e libera entro 9 m prima o dopo l’azione aggiuntiva. Il comando sposta solo il Guerriero e registra l’uso nel turno. Il GM controlla visuale e spazio disponibile.
- [Prove del turno](../../test/eldritchKnight.test.js) e [dello spostamento](../../test/fighterVisual.test.js). In Chrome nel VTT di prova un Dardo di Fuoco mancato sblocca Magia da Guerra e il colpo bonus lascia a zero il numero di attacchi ordinari. Entrambe le build riuscite. Su 7692 test, Owlbear ne supera 7683 e ne salta 9, VTT ne supera 7691 e ne salta uno.

## G5c · Colpo Mistico

- Dal 10° il colpo con arma applica [Colpo Mistico](../../src/eldritchStrike.js). Un nuovo colpo dello stesso Guerriero rinnova il segno fino alla fine del suo prossimo turno. Gli altri Guerrieri conservano i propri segni.
- In Attacchi e nel pannello degli incantesimi il GM vede lo svantaggio prima di registrare il TS. Il primo esito, anche un successo senza danni, rimuove il segno per quel lanciatore. Per una magia risolta interamente al tavolo si può togliere il segno a mano. Un tiro per colpire con incantesimo non lo consuma.
- [Prove](../../test/eldritchKnight.test.js) di rinnovo, critico, Schivata, più incantatori, TS individuale e d’area, Annulla e Magia da Guerra con Turbine di Spade. In Chrome nel VTT di prova un colpo di spada fa comparire lo svantaggio su Fiamma Sacra. Dopo il TS superato il segno è sparito e i PF sono rimasti a 22. Entrambe le build riuscite. Su 7696 test, Owlbear ne supera 7687 e ne salta 9, VTT ne supera 7695 e ne salta uno.

## G6a · Arciere Arcano

- In Modifica → Capacità scegli una competenza e un trucchetto delle [Conoscenze dell’Arciere Arcano](https://dnd5e.wikidot.com/fighter:arcane-archer). Il trucchetto entra nel libro. La scheda conta le frecce scelte fra le otto opzioni, da due al 3° a sei al 18°. I due usi di Tiro Arcano tornano al riposo breve o lungo. Dal 15° a riserva vuota conferma il tiro di iniziativa per recuperarne uno.
- Dal 7° spunta Freccia Magica sull’arco corto o lungo. Le frecce superano le difese non magiche anche in linea. Dopo un tiro mancato con l’arco segnato scegli Tiro Curvo e un bersaglio diverso entro 18 m dal primo. Il secondo tiro usa l’azione bonus e conserva il conteggio degli attacchi. Per una freccia speciale o una risoluzione fuori turno resta disponibile il tiro isolato al tavolo.
- [Prove delle scelte e del turno](../../test/arcaneArcher.test.js) e [delle resistenze](../../test/pcAttackMagicWeapon.test.js). In Chrome nel VTT di prova, Tiro Curvo dopo un tiro mancato con arco magico porta il secondo bersaglio da 30 a 22 PF e lascia il turno a un attacco su tre con bonus usato. Entrambe le build riuscite. Su 7699 test, Owlbear ne supera 7690 e ne salta 9, VTT ne supera 7698 e ne salta uno.

## G6b · Le otto frecce

- Le [prove delle otto opzioni](../../test/arcaneArcher.test.js) verificano i dadi al 3°, 17° e 18° e le sei CD basate su Intelligenza. Esiliante termina alla fine del prossimo turno del bersaglio. Indebolente dimezza i danni in Attacchi, anche per un critico magico. Restano al GM la visibilità ridotta da Ombra, il percorso e la posizione rivelata da Cercatrice e la scelta delle creature sulla linea di Perforante. Esplosiva propone i vicini entro 3 m.
- Afferrante riduce la velocità di 3 m e propone i danni da movimento una volta per turno anche per una spinta. Conferma almeno 30 cm, escludi teletrasporti e spostamenti di servizio. Una nuova freccia sostituisce i rovi precedenti dello stesso arciere. Dopo una prova di Atletica riuscita rimuovili.
- Ammaliante collega l’alleato scelto entro 9 m dal bersaglio senza impegnare la reazione. Un suo attacco anche mancato, i danni o il TS imposto alla vittima interrompono l’effetto nelle risoluzioni della console e del pannello. Se gioca senza token seleziona «Alleato al tavolo» e chiudi l’effetto a mano.
- In Chrome nel VTT di prova un colpo da 8 più 4 da veleno porta il bersaglio da 30 a 18 PF e applica i rovi con 2d6 al movimento. La [prova delle animazioni](../../test/fighterVisual.test.js) ha individuato il caso dell’alleato senza token, poi riprovato con esito positivo. Entrambe le build riuscite. Su 7704 test, Owlbear ne supera 7695 e ne salta 9, VTT ne supera 7703 e ne salta uno.

## G7a · Cavaliere Errante

- In Capacità scegli una delle cinque competenze del [Cavaliere Errante](https://dnd5e.wikidot.com/fighter:cavalier) oppure una lingua. Nato in Sella ricorda i TS, l’atterraggio e il costo di 1,5 m per salire o scendere. Dopo almeno 3 m in linea retta puoi selezionare Carica Feroce sul colpo una volta nel tuo turno. Il TS usa Forza e il fallimento applica Prono.
- [Manovra Protettrice](../../src/wardingManeuver.js) appare fra le reazioni su sé o un alleato entro 1,5 m. Conferma visuale e arma o scudo. Aggiungi il d8 alla CA. Se evita il colpo spendi solo la reazione e un uso, poi registra il mancato. Altrimenti registra i danni con resistenza. Usi pari al modificatore di Costituzione, minimo uno, recuperati dopo il riposo lungo.
- [Prove](../../test/cavalier.test.js) di CD, limiti, CA, spesa e Annulla. In Chrome nel VTT di prova Carica Feroce con Forza +4 al 18° mostra CD 18, porta da 30 a 22 PF e applica Prono al TS fallito. Entrambe le build riuscite. Su 7706 test, Owlbear ne supera 7697 e ne salta 9, VTT ne supera 7705 e ne salta uno.

## G7b · Attacchi di opportunità

- Mantenere la Posizione segnala anche il movimento di almeno 1,5 m entro portata quando i suggerimenti di movimento sono attivi. Un attacco di opportunità in mischia a segno azzera la velocità fino a fine turno. Il tavolo conferma l’opportunità, senza includere le azioni preparate.
- Difensore Vigile distingue la reazione speciale per la sola opportunità nel turno altrui dalla reazione ordinaria. Impedisce di usarle entrambe nello stesso turno. [Prove](../../test/cavalier.test.js) di spesa, scadenza, turni virtuali e annullamento. In Chrome su host VTT di prova il colpo porta il bersaglio da 30 a 22 PF e a velocità zero, lasciando disponibile la reazione ordinaria per i turni successivi.
- Entrambe le build riuscite. Su 7709 test, Owlbear ne supera 7700 e ne salta 9, VTT ne supera 7708 e ne salta uno.

## G7c · Marchio Incrollabile

- Applica il marchio sul colpo in mischia, lo rinnova o lo sostituisce e lo toglie quando il Cavaliere è incapacitato. Segnala lo svantaggio contro terzi entro 1,5 m. Le risoluzioni di attacchi e aree che registrano danni a terzi abilitano l’attacco speciale nel prossimo turno del Cavaliere. Per il danno al tavolo c’è una conferma in Attacchi.
- L’attacco in mischia con vantaggio consuma azione bonus e un uso anche a vuoto. Al colpo aggiunge metà del livello da Guerriero arrotondata per difetto. [Prove](../../test/cavalier.test.js) di sostituzione, distanze, danno, risorse, incapacità e Annulla. In Chrome su host VTT di prova un Guerriero di livello 18 marchia con 8 danni e al turno successivo infligge 5 + 9. Il bersaglio passa da 30 a 22 e poi a 8 PF.
- Entrambe le build riuscite. Su 7712 test, Owlbear ne supera 7703 e ne salta 9, VTT ne supera 7711 e ne salta uno.

## G8a · Samurai fino al livello 15

- La scheda conta la competenza o lingua, calcola Persuasione con Saggezza e applica il TS di Cortigiano Elegante. Se Saggezza è già coperta dalla prima classe o da Resiliente avvisa della scelta alternativa.
- Spirito Combattivo usa l’azione bonus, una delle tre cariche e assegna 5, 10 o 15 PF temporanei senza ridurre quelli superiori. Il vantaggio sugli attacchi con arma dura fino a fine turno. Spirito Instancabile recupera un uso su conferma dell’iniziativa a riserva vuota.
- Colpo Rapido conta il tiro senza vantaggio e offre l’attacco aggiuntivo contro lo stesso bersaglio, anche dopo un mancato. Una volta fra le due azioni. La dichiarazione manuale del danno per Marchio Incrollabile attende il prossimo turno del Cavaliere.
- [Prove](../../test/samurai.test.js) di soglie, multiclasse, risorse, turni e Annulla. In Chrome su host VTT di prova Persuasione +10, 15 PF temporanei e attacco aggiuntivo dopo un mancato con il conteggio fermo a 1/3. Entrambe le build riuscite. Su 7716 test, Owlbear ne supera 7707 e ne salta 9, VTT ne supera 7715 e ne salta uno.

## G8b · Forza di Fronte alla Morte

- [Samurai di Xanathar](https://dnd5e.wikidot.com/fighter:samurai) · In Capacità registra direttamente il danno finale che porta a 0 PF e scegli la reazione. Se il danno è già stato registrato altrove, il promemoria segnala la possibilità di reagire. Questo secondo percorso toglie soltanto la perdita di sensi automatica e non ripristina gli effetti già terminati.
- Un solo comando spende reazione e uso e apre un conteggio separato di attacchi e azione bonus. Al tavolo si interrompe il turno corrente. Il GM conclude il turno extra in Capacità prima di riprendere l’iniziativa. I danni a zero contano per i fallimenti. Con la registrazione diretta resta attivo il TS di concentrazione. Alla chiusura si verifica se il Samurai è stato curato o è morto.
- [Prove](../../test/samurai.test.js) di PF temporanei, morte istantanea, concentrazione, terzo fallimento, cura, interruzione del proprio turno e Annulla. In Chrome su host VTT di prova il Samurai a 0 PF ha registrato Attacco 1/3 durante il turno avversario. Alla chiusura sono comparsi Privo di sensi e Prono.
- Entrambe le build riuscite. Su 7721 test, Owlbear ne supera 7712 e ne salta 9, VTT ne supera 7720 e ne salta uno.

## G9a · Intagliatore di Rune e Potenza del Gigante

- [Cavaliere Runico di Tasha](https://dnd5e.wikidot.com/fighter:rune-knight) · 2/3/4/5 rune ai livelli 3/7/10/15. Si segna in scheda quale oggetto si porta. Sei riserve separate da uno o due usi dal 15° livello da Guerriero. Recupero al riposo breve e lungo.
- Gelo aggiunge 2 ai TS di Forza e Costituzione mostrati in scheda, gruppo, attacchi e concentrazione, con le prove in Capacità. Condivide l’azione bonus con Colline, Tempeste e Potenza del Gigante. Il danno del Gigante vale una volta nel proprio turno. Fuoco consuma anche su TS superato. Restano i promemoria di danno e TS delle catene, le resistenze di Colline e la crescita se c’è spazio.
- [Prove](../../test/runeKnight.test.js) di progressione, multiclasse, CD, uso, Annulla e riposi. In Chrome su host VTT di prova un Guerriero di livello 18 usa Gelo e Fuoco. Le due riserve passano ciascuna a 1/2. Fallito il TS Forza CD 17, il bersaglio è Trattenuto e passa da 30 a 16 PF.
- Entrambe le build riuscite. Su 7724 test, Owlbear ne supera 7715 e ne salta 9, VTT ne supera 7723 e ne salta uno.

## G9b · Runa delle Nuvole e Scudo Runico

- Le console degli attacchi e dei boss offrono Nuvole per un colpo sul Cavaliere o su un’altra creatura entro 9 m. Il GM sceglie un nuovo bersaglio entro 9 m dal Cavaliere, esclusi attaccante e bersaglio originale. Si verificano di nuovo le distanze alla conferma. Si conserva il tiro al tavolo e si confronta con la nuova CA. Il critico resta tale.
- Scudo Runico si offre per un’altra creatura entro 18 m. Il GM riporta l’esito del nuovo tiro. [Prove](../../test/runeKnight.test.js) di distanze, cambio bersaglio, riserve, reazione e Annulla. In Chrome su host VTT di prova il Cavaliere ha deviato su di sé il colpo, passando a 1/2 usi e Reazione usata.
- Entrambe le build riuscite. Su 7725 test, Owlbear ne supera 7716 e ne salta 9, VTT ne supera 7724 e ne salta uno.

## G9c · Pietra e Tempeste

- A fine turno, prima di avanzare, Pietra prende la creatura di turno entro 9 m. Il GM conferma la visibilità e l'esito del TS Saggezza. Entrambi gli esiti consumano reazione e runa. Se fallisce, il fascino della runa comporta incapacità e velocità zero, con promemoria per ripetere il TS. Il fascino ordinario resta distinto.
- Durante lo Stato Profetico il Cavaliere può spendere la reazione per dare vantaggio o svantaggio a un tiro entro 18 m. Se diventa incapacitato lo stato termina.
- [Prove](../../test/runeKnight.test.js) di distanze, effetti, risorse, fine stato e Annulla. In Chrome su host VTT di prova Pietra ha mostrato CD 17, registrato Reazione usata e 1/2 usi e applicato Affascinato alla creatura di turno.
- Entrambe le build riuscite. Su 7727 test, Owlbear ne supera 7718 e ne salta 9, VTT ne supera 7726 e ne salta uno.

## G9d · Colosso Runico

- Dal 18° livello si può scegliere di crescere fino a Grande o Enorme. La mappa cerca spazio libero fra le pedine, ripiega su Grande se necessario e conserva la taglia se non c'è spazio. Il tavolo verifica pareti e soffitti. La portata degli attacchi di opportunità aumenta di 1,5 m solo con la taglia Enorme effettiva.
- [Prove](../../test/runeKnight.test.js) di livello, occupazione, portata e ripristino. In Chrome su host VTT di prova il Guerriero è cresciuto a 3×3 con 5/6 usi, è stato spostato e ha ripreso le dimensioni originali nella nuova posizione con i suoi 20 PF.
- Entrambe le build riuscite. Su 7728 test, Owlbear ne supera 7719 e ne salta 9, VTT ne supera 7727 e ne salta uno.

## G9e · Dadi psionici, Campo Protettivo e Scudo Mentale

- Il [Guerriero Psionico](https://dnd5e.wikidot.com/fighter:psi-warrior) usa il doppio della competenza per la riserva e il livello da Guerriero per il dado. Il riposo lungo ripristina la riserva. Un'azione bonus consente di recuperare un dado una volta per riposo breve o lungo.
- Campo Protettivo funziona su di sé e su altre creature visibili entro 9 m. In Attacchi, Boss e Incantesimi il GM inserisce il dado, il plugin applica Intelligenza e il minimo di 1. Con Intelligenza assente si inserisce il totale. La spesa e la riduzione fanno parte del comando del danno.
- Alla resistenza psichica di Scudo Mentale si aggiunge il comando di inizio turno per terminare insieme fascino e paura al costo di un dado. Il giocatore conferma il momento. In Chrome su host VTT di prova sono sparite entrambe le condizioni, con 11/12 dadi e poi 12/12 dopo il recupero, azione bonus occupata.
- [Prove](../../test/psiWarrior.test.js) di progressione, limiti, distanze, riposi e Annulla, inclusa la [riduzione nel danno ad area](../../test/damageReactionIntegration.test.js). Entrambe le build riuscite. Su 7731 test, Owlbear ne supera 7722 e ne salta 9, VTT ne supera 7730 e ne salta uno.

## G9f · Colpo Psionico e Spinta Telecinetica

- In Attacchi il Colpo richiede danni effettivi dall'arma e distanza entro 9 m. Un uso nel proprio turno, con un solo dado anche su critico. Dal 7° livello il danno da forza permette di chiedere il TS Forza contro la CD su Intelligenza. Il TS riuscito evita solo l'effetto aggiuntivo.
- Se il TS fallisce si può scegliere Prono o una destinazione sulla mappa entro 3 m in orizzontale. La destinazione, il danno e il costo fanno parte dello stesso comando. La scheda mantiene la Spinta separata per i tiri risolti al tavolo.
- [Prove](../../test/psiWarrior.test.js) di livello, danno, distanze, direzione e Annulla di posizione, PF e dado. In Chrome su host VTT di prova, con 1d12+2 e CD 16 il bersaglio è passato da 30 a 16 PF ed è caduto prono.
- Entrambe le build riuscite. Su 7734 test, Owlbear ne supera 7725 e ne salta 9, VTT ne supera 7733 e ne salta uno.

## G9g · Movimento Telecinetico e Balzo

- Il Movimento verifica il bersaglio entro 9 m e una destinazione fino a 9 m da esso. Il tavolo verifica consenso, visibilità, oggetto libero e spazio di arrivo. La selezione accetta anche oggetti sulla mappa fino a Grande, sbloccati e senza collegamenti. Per un oggetto Minuscolo da o verso la mano si può registrare il costo senza spostare pedine.
- Il Balzo usa l'azione bonus e concede volo fino a fine turno, con o senza spostamento immediato. Raddoppia la velocità di camminare della scheda e la chiede se manca. I due privilegi hanno ciascuno un uso per riposo breve o lungo, poi consumano un dado a ogni nuovo uso.
- [Prove sulla mappa](../../test/fighterVisual.test.js) e [sulle risorse](../../test/psiWarrior.test.js) con distanze, limiti, condizioni, Annulla e riposi. In Chrome su host VTT di prova sono stati consumati i due usi gratuiti e il Balzo ha concesso 21 m di volo con velocità 10,5 m.
- Entrambe le build riuscite. Su 7736 test, Owlbear ne supera 7727 e ne salta 9, VTT ne supera 7735 e ne salta uno.

## G9h · Baluardo della Forza

- Seleziona entro 9 m fino al modificatore di Intelligenza, minimo una creatura. Il Guerriero può includersi. L'azione bonus consuma prima l'uso per riposo lungo e poi, per i nuovi usi, un dado psionico. La mezza copertura dura dieci round o fino all'incapacità del Guerriero.
- La CA effettiva nella console e i TS Destrezza contano il +2 una volta sola. Le armi a distanza con Tiratore Scelto e gli attacchi magici a distanza con Cecchino Magico ignorano la copertura parziale. Se la mappa propone tre quarti di copertura, il GM valuta se sostituire il +2 con +5.
- [Prove](../../test/psiWarrior.test.js) di selezione, reimpiego, effetti sovrapposti, incapacità, riposo e Annulla. In Chrome su host VTT di prova un unico uso ha protetto insieme il Guerriero e un secondo bersaglio, riservando l'azione bonus.
- Entrambe le build riuscite. Su 7738 test, Owlbear ne supera 7729 e ne salta 9, VTT ne supera 7737 e ne salta uno.

## G9i · Maestro della Telecinesi

- Dal 18° livello il Guerriero Psionico può lanciare Telecinesi con Intelligenza dal pannello incantesimi. Il primo lancio è gratuito dopo il riposo lungo. I successivi spendono un dado psionico, senza consumare slot.
- La concentrazione registra l’origine del lancio. Solo quella del privilegio abilita un attacco con arma come azione bonus, dal turno del lancio e nei successivi. Non consuma gli attacchi ordinari.
- [Prove](../../test/psiWarrior.test.js) su soglia di livello, risorse esaurite, origine, turno e Annulla. In Chrome sul VTT un Guerriero di 18° ha vinto la contesa, consumato l’uso gratuito ed effettuato un attacco bonus con la lancia. Entrambe le build riuscite. Su 7739 test, Owlbear ne supera 7730 e ne salta 9, VTT ne supera 7738 e ne salta uno.

## G10 · Verifica delle tre fonti

Eseguire `node scripts/audit-class2014.mjs guerriero` dalla radice. L’[audit](../../scripts/audit-class2014.mjs) confronta gli otto archetipi dal 1° al 20° e controlla i riferimenti di ogni voce. Con `--json` si leggono anche le note e i file che applicano le regole. Esito su 160 profili, zero problemi rilevati.

| Fonte | Importate | Catalogo | Meccanica | Scelta | Ausilio | Solo scheda |
|---|---:|---:|---:|---:|---:|---:|
| PHB 2014 | 46 | 46 | 41 | 4 | 1 | 0 |
| Xanathar | 26 | 43 | 21 | 21 | 1 | 0 |
| Tasha | 21 | 34 | 31 | 2 | 1 | 0 |
| Totale | 93 | 123 | 93 | 27 | 3 | 0 |

Il catalogo conta separatamente le opzioni aggiunte. Per Xanathar sono quattro scelte dell’Arciere Arcano, sei del Cavaliere, cinque del Samurai e due TS alternativi di Cortigiano Elegante. Per Tasha sono sette manovre, cinque stili e Versatilità Marziale. Una voce meccanica può ancora richiedere un tiro o una scelta al tavolo.

Il controllo ha rilevato che la Runa della Pietra indicava la scurovisione sulla scheda ma non tra i sensi del token. Ora la scelta concede 36 m anche a usi esauriti, rispetta le correzioni esplicite e decade con i requisiti. [Prove](../../test/fighterCompletion.test.js) su sensi, armi legate e audit. In Chrome sul VTT controllate anche la scheda della Pietra e la CD. Entrambe le build riuscite. Su 7742 test, Owlbear ne supera 7733 e ne salta 9, VTT ne supera 7741 e ne salta uno.
