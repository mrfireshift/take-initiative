# Druido 2014 · audit e piano DR0–DR10

## DR0 · Punto di partenza

[Classe e progressione](https://dnd5e.wikidot.com/druid), [lista degli incantesimi](https://dnd5e.wikidot.com/spells:druid-core) e [opzioni di Tasha](https://www.nerdsandscoundrels.com/tashas-cauldron-of-everything-druid/). Si applicano i limiti di fonte del progetto. Ogni verifica usa i livelli da Druido per la progressione della classe, anche per un personaggio di 20° complessivo.

Il catalogo iniziale comprende 56 voci. Il PHB ne conta 27, otto di classe, quattordici della Terra inclusi i terreni e cinque della Luna. Xanathar ne aggiunge dodici e Tasha diciassette. Le diciassette voci con un adattatore comprendono anche semplici consumi di risorse. Altre voci agiscono già nel libro e nelle trasformazioni. Il solo conteggio dei comandi non misura la copertura.

- **Classe**. Controllare preparazione, trucchetti, rituali, Forma Selvatica, Incantesimi Bestiali e Arcidruido. Aggiungere separatamente le tre opzioni di Tasha. Druidico e Corpo Senza Tempo restano sulla scheda. Incrementi di caratteristica sul personaggio, senza calcolatore.
- **[Terra](https://dnd5e.wikidot.com/druid:land)**. Gli otto terreni concedono le coppie corrette dal 3°, 5°, 7° e 9° dal lotto C2. Verificare trucchetto, recupero, movimento, immunità e protezione dagli attacchi.
- **[Luna](https://dnd5e.wikidot.com/druid:moon)**. Esistono filtri di GS, attacchi magici, trasformazioni elementali e cura con slot. Controllare costo, economia delle azioni, ritorno e Mille Forme.
- **[Sogni](https://dnd5e.wikidot.com/druid:dreams)**. Balsamo, teletrasporti, riposi e lanci di Viandante dei Sogni. Sorveglianza del campo al tavolo.
- **[Pastore](https://dnd5e.wikidot.com/druid:shepherd)**. Distinguere le tre aure, il movimento e le reazioni. Verificare creature evocate, PF e trigger del 14°. Lingua dei Boschi descrittiva.
- **[Spore](https://dnd5e.wikidot.com/druid:spores)**. Nove concessioni corrette. Verificare reazione, danni, PF temporanei, servitori, area e immunità.
- **[Stelle](https://dnd5e.wikidot.com/druid:stars)**. Mancano nel libro le due concessioni della Carta Celeste e gli usi gratuiti di Dardo Tracciante. Verificare le tre forme, i presagi e le difese.
- **[Fiamma](https://dnd5e.wikidot.com/druid:wildfire)**. Dieci concessioni corrette. Verificare spirito, ordine, danni, cure, fiamme e ritorno a zero PF.

[Prove di progressione](../../test/druidProgression.test.js) su sette circoli per venti livelli e otto terreni per venti livelli, con controllo separato di Spore e Fiamma. Confronto nel VTT tra Stelle al 20°, multiclasse e personaggio senza Druido. Per ogni lotto si verificano entrambe le versioni, build e prove automatiche e si confrontano le schede nel VTT. I dubbi residui confluiscono nel [registro comune](Registro-revisione.md).

## Piano

| Lotto | Stato | Perimetro |
|---|---|---|
| DR0 | Completato | Audit iniziale e prove di progressione. |
| DR1 | Completato | Lista, preparazione, trucchetti e opzioni di magia. |
| DR2 | Aperto | Forma Selvatica, Compagno Selvatico, privilegi di classe superiori. |
| DR3 | Aperto | Luna. |
| DR4 | Aperto | Terra. |
| DR5 | Aperto | Sogni. |
| DR6 | Aperto | Pastore. |
| DR7 | Aperto | Spore. |
| DR8 | Aperto | Stelle. |
| DR9 | Aperto | Fiamma. |
| DR10 | Aperto | Verifica finale, multiclasse, importazione e registro dei dubbi. |

## DR1 · Preparazione e lista di classe

Il [libro](../../src/druidSpells.js) propone 110 incantesimi PHB e 40 di Xanathar, inclusi i 18 trucchetti. Le sedici aggiunte di Tasha e Versatilità dei Trucchetti sono [opzioni separate](../../src/druidOptions.js), disattivate in partenza. Il cambio al passaggio di livello si fa nel libro. La sostituzione resta al giocatore, che conosce il momento dell’aumento di caratteristica.

Nel calcolo della preparazione contano livello da Druido e Saggezza. I trucchetti hanno soglie 2, 3, 4 ai livelli 1, 4, 10 e la Terra ne aggiunge uno al 2°. Le magie concesse dal circolo rimangono preparate e libere dal limite. Le eccezioni manuali sono conservate. Il multiclasse usa la classe d’origine già presente nel libro.

[Prove di lista, preparazione e rituali](../../test/druidSpells.test.js). Nel VTT verificati il Druido della Fiamma di 20°, la Terra di 2° con Warlock di 18° e la scheda Ladro e Mago. Salvataggio e rilettura di Individuazione del Magico con origine Druido.
