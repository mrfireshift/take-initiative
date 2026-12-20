# Capacità del Manuale del Giocatore 2014

[Audit e piano](Piano-classi-2014.md) · [Registro interattivo iniziale](Registro-classi-2014.html) · [Warlock](Audit-Warlock-2014.md)

I documenti e i dati iniziali fotografano il commit `6e7a4464`. Per misurare il codice corrente eseguire `npm run audit:phb` dalla radice. Per l’esportazione completa usare `node scripts/audit-phb2014.mjs --json`. Il programma termina con un errore se trova discrepanze. I conteggi per gruppo in `groups` misurano le opzioni contemporaneamente conservabili anche in deroga, non il numero di opzioni permesse dalle regole.

## Avanzamento

- **C0.** La scheda indica dove si applicano gli effetti. Il registro e la scheda usano le stesse regole di classificazione in `src/phbCoverage.js`. Per i testi assenti resta il rimando al pacchetto privato. Verifiche in `test/phbCoverage.test.js`.
- **C1.** In Modifica → Capacità, ogni gruppo interessato mostra selezioni, limite e prerequisiti mancanti. Il numero dipende dal livello di classe. I controlli lasciano salvare deroghe del GM. Le suppliche contano anche Xanathar. Prove in `test/classChoiceCore.test.js`.
- **C2.** Gli otto terreni del Circolo della Terra concedono le coppie di incantesimi al 3°, 5°, 7° e 9° livello secondo le [regole del 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#CircleoftheLand). Il libro e la scheda seguono la scelta senza scrivere sulla lista manuale. Prove in `test/landCircleSpells.test.js`.
- **W1.** Tasha aggiunge otto suppliche, il Talismano, la lista facoltativa di 20 incantesimi e il promemoria di Versatilità Occulta. Le scelte restano del giocatore. La scheda suggerisce le magie del Genio secondo il tipo scelto. Patto, Protezione, Legame e Dono del Protettore hanno contatori indipendenti. Mente Occulta entra nel promemoria di concentrazione. Vista del Diavolo funziona sulla mappa anche tramite Adepto Occulto. Prove in `test/warlockTasha.test.js` e `test/featBorrowedOptions.test.js`.
- **W1, lancio delle suppliche.** Per le 19 suppliche del [Manuale 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#EldritchInvocations), tre di Xanathar e due di Tasha, il pulsante Lancia apre il pannello al livello previsto. Sette spendono insieme l’uso e lo slot del Patto, tre consumano solo un uso. Il giocatore controlla ancora il tipo e lo storico dei bersagli di Catene di Carceri, i firmatari del Tomo e gli effetti non gestiti dal singolo incantesimo. Prove in `test/warlockSpells.test.js`.
