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
| G2 | Aperto | Sei stili PHB condivisi. Controllare CA, danni, reazioni e bonus già inclusi. |
| G3 | Aperto | Campione. Verificare soglie di critico, prove, secondo stile e recupero dei PF. |
| G4 | Aperto | Maestro di Battaglia. Riprovare le 16 manovre PHB, i dadi, le CD e i recuperi. Includere le opzioni di Tasha e le interazioni con i talenti. |
| G5 | Aperto | Cavaliere Mistico. Controllare armi legate, magia, attacchi bonus e spostamento. |
| G6 | Aperto | Arciere Arcano. Verificare scelte, effetti e recuperi. |
| G7 | Aperto | Cavaliere Errante. Marchio, protezione, reazioni e cavalcatura. |
| G8 | Aperto | Samurai. Vantaggio, competenze, PF temporanei e turno aggiuntivo. |
| G9 | Aperto | Cavaliere Runico e Guerriero Psionico in interventi distinti. |
| G10 | Aperto | Ricontrollo delle tre fonti, multiclasse, importazione, riposi, Annulla e dubbi da discutere a fine revisione. |

## G1 · Classe e progressioni comuni

- [Aumenti](../../src/classProgression.js) per livello nella singola classe, incluse le soglie speciali del Guerriero e del Ladro. Il giocatore sceglie i punteggi o il talento.
- [Attacco Extra](../../src/monkTurn.js) offre il massimo applicabile tra le classi. Con il Guerriero a livello 5, 11 e 20 si contano 2, 3 e 4 attacchi. Si può registrare anche un attacco isolato. Azione Impetuosa apre un secondo conteggio per chi usa l’azione per attaccare. Al 17° ci sono due usi tra i riposi e resta il limite di uno per turno.
- [Recuperare Energie](../../src/classFeatureRuntime.js) dalla scheda e dalla console aggiunge al d10 il livello da Guerriero e applica il limite di PF. [Indomito](../../src/reminderResolutionCore.js) permette di ripetere il TS fallito nel promemoria e conserva la spesa se il secondo tiro fallisce.
- Entrambe le build riuscite. Su 7657 test, Owlbear ne supera 7648 e ne salta 9, VTT ne supera 7656 e ne salta uno.
- [Prove](../../test/fighterBase.test.js) di progressione, multiclasse, conteggio, spesa e annullamento. In Chrome nel VTT di prova un Guerriero di 11° nel proprio turno sale da 20 a 37 PF con un 6. Entrambi gli usi scendono a zero e la console registra tre attacchi ordinari e uno aggiuntivo anche quando mancano il bersaglio.
