# Studio: Stabilizzare una creatura, TS contro la morte dei PNG ricorrenti, «Il gruppo» dalle schede

30 novembre 2026. Studio approvato lo stesso giorno (S1–S6 come proposte) e fatto: vedi «Esito» in fondo. La terza richiesta dello stesso messaggio, la tabella delle
caratteristiche nello statblock, è fatta (vedi in fondo). Le richieste dell'utente:

1. «Tra le azioni dei PG extra (assieme a Scatto, Schivata…) dobbiamo aggiungere l'azione Stabilizing a Creature, per
   arrestare i TS contro morte. Inoltre dobbiamo attivare i TS contro morte per gli alleati segnati come PNG
   ricorrenti.»
2. «Ne "Il gruppo" vediamo solo i token PG presenti sul tabellone, sia nel riposo che in Colpo d'occhio. Se la
   rendessimo una risorsa standalone che legge dalle schede in memoria? Sarebbe disponibile anche senza token sul
   tabellone.»

AGENTS.md chiede di spiegare i rischi prima di toccare PF, sincronizzazione e scritture del metadata. La parte 1 tocca
le regole dei PF a 0. La parte 2, se il riposo scrive fuori dai token, tocca l'archivio dei PF.

## 1a. L'azione «Stabilizzare una creatura»

**La regola (PHB 2014, p. 197).** Con un'azione si presta primo soccorso a una creatura morente: prova di Saggezza
(Medicina) con CD 10. Se riesce, la creatura è stabile. Il kit da guaritore stabilizza senza prova (un uso). Il talento
Guaritore aggiunge 1 PF; nel catalogo c'è già, come capacità a parte.

**Oggi.** Le azioni di turno della console sono Scatto, Disimpegno, Schivata, Aiuto, Nascondersi e Preparare
(`pcAttackTurnActionCore.js`). Stabilizzare manca. La stabilizzazione esiste già per Salvare i morenti (CAP-STABILIZE,
`planStabilizeTarget` in `stabilizeSpellRules.js`): aggiunge la pill «Stabile» e azzera i tiri.

**Proposta.** Una settima azione, «Stabilizzare», con la forma dell'Aiuto:
- un selettore **Creatura**, con le sole creature morenti: a 0 PF, che tirano contro la morte, né stabili né morte;
- l'esito con tre pulsanti: **Riuscita** (Medicina CD 10), **Fallita**, **Kit da guaritore** (riesce senza prova);
- con Riuscita o Kit, la stessa scrittura di Salvare i morenti: «Stabile» e tiri azzerati, una voce nella Cronologia;
- con Fallita, solo la voce nella Cronologia.

Gli usi del kit non sono contati: il plugin non tiene l'inventario. La nota lo dice.

**Rischio: basso.** È la strada di scrittura di Salvare i morenti, già provata, non una nuova.

## 1b. TS contro la morte per i PNG ricorrenti

**Oggi.** Tira contro la morte solo chi ha la fazione PG. La regola è centrale
(`shouldPCBeUnconsciousAtZeroHP`, `hpConditionRulesCore.js`) e da lì seguono:
- «Privo di sensi» automatico a 0 PF;
- i danni a 0 PF che contano come fallimenti;
- l'avviso del tiro a inizio turno;
- la stabilizzazione.

Due punti di sola grafica la ripetono: lo stato della card (KO o morto, `trackerVitalStateCore.js`) e i pallini dei
tiri. Un alleato a 0 PF oggi è morto (teschio).

**Proposta.** La regola vale anche per un **alleato con «PNG ricorrente» acceso**. Un nemico ricorrente no: a 0 PF muore
come oggi.
- In `shouldPCBeUnconsciousAtZeroHP` un caso in più: fazione alleato e scheda che segue il personaggio. Il nome della
  funzione resta.
- `planDeathSaveHpChange` (`deathSaveCore.js`) usa la stessa regola invece di guardare solo la fazione PG.
- La voce della card porta un'informazione in più, «tira contro la morte»: lo stato e i pallini la leggono, nelle due
  viste.

**Rischio: medio.** Sono le regole dei PF a 0: condizioni automatiche, conteggio dei danni, avvisi.
- **PNG ricorrenti già a 0 PF.** Un alleato con «PNG ricorrente» che è già a 0 PF quando arriva la modifica riceve
  «Privo di sensi» al primo riallineamento e passa da morto a morente. Se era davvero morto, il GM deve aggiungere
  «Morto» a mano.
- **Test.** Quelli di oggi sui PG e sui mostri a 0 PF non devono cambiare. Ne servono di nuovi per l'alleato ricorrente
  e per l'alleato non ricorrente.

## 2. «Il gruppo» dalle schede in memoria, senza token

**Oggi.** «Il gruppo» elenca i token del tabellone: i PG e i PNG ricorrenti, anche fuori dall'iniziativa. Dal 29/11
collega anche i token trascinati dalla barra (`STUDIO_CARICAMENTO_FUORI_INIZIATIVA.md`). Senza token il personaggio
non c'è.

**Cosa c'è in memoria senza token.**
- **L'archivio degli attori** (IndexedDB del GM, con copia sul server) ha un record per personaggio:
  - la scheda;
  - i PF (registro dei PF);
  - lo stato di gioco: fazione ricordata, slot, risorse, PF temporanei, tiri contro la morte.

  Lo legge già `rememberedActorAttitudesForItems`.
- **Senza archivio** c'è solo il registro delle schede della stanza: niente PF né fazione. La scheda di un PG si
  riconosce dalle classi (la regola di F6).

**Colpo d'occhio, in sola lettura.**
- L'elenco viene dall'archivio: i personaggi con fazione PG, e gli alleati con «PNG ricorrente».
- Chi ha un token in scena si legge dal token, come oggi, perché ha i valori più freschi. Gli altri si leggono
  dall'archivio, con i PF del registro.
- Le righe si dividono in due gruppi: **In scena** e **Fuori scena**.
- **Rischio: basso.** Solo letture.

**Riposo: due strade.**
- **(a) Come oggi.** Il riposo vale solo per chi ha un token in scena. Fuori scena la riga si vede ma la casella è
  spenta, con il motivo nel tooltip. **Rischio: nessuno.**
- **(b) Anche fuori scena.** Il riposo scrive direttamente nell'archivio: PF al massimo nel registro dei PF, slot e
  risorse nello stato. Il token, quando ricompare, prende i valori come oggi.
  - È una **strada di scrittura nuova** sull'archivio, accanto a quella che passa dai token.
  - Va tenuta coerente con la Cronologia: oggi «Annulla» lavora sui token.
  - **Rischio: medio-alto.** Si fa solo se serve davvero, e in un lotto a sé.

**Una domanda di fondo.** L'archivio è della stanza. Se nella stessa stanza giocano più campagne, «Fuori scena» le
elenca tutte. Per ora lo propongo così; un filtro per campagna si può aggiungere poi.

## Decisioni per l'utente

| # | Domanda | Proposta |
| --- | --- | --- |
| **S1** | Nome dell'azione | **«Stabilizzare»** (PHB: «Stabilizzare una creatura») |
| **S2** | Esito: Riuscita / Fallita / Kit da guaritore | **sì**, senza contare gli usi del kit |
| **S3** | Chi si può stabilizzare: solo chi tira contro la morte (PG e PNG ricorrenti a 0 PF) | **sì**; un mostro a 0 PF è morto |
| **S4** | TS contro la morte per gli alleati con «PNG ricorrente», non per i nemici ricorrenti | **sì** |
| **S5** | Colpo d'occhio dalle schede in memoria, con «In scena» e «Fuori scena» | **sì** |
| **S6** | Riposo fuori scena: (a) solo chi ha un token, come oggi; (b) anche fuori scena, scrivendo nell'archivio | **(a)** ora; (b) eventualmente dopo, come lotto a sé |

## Fatto lo stesso giorno: la tabella delle caratteristiche

La riga «STR 14 (+2)  DEX 11 (+0) …» dello statblock è ora una tabella a sei colonne, come nei manuali:
- nella scheda «Statblock» della console;
- in «Statblock originale» della scheda del mostro, che resta uguale alla console.

Il codice è `statblockAbilityScores` in `pcAttackStatblockCore.js`, con test. Prova in stanza: B77.

## Esito (30/11)

**S1–S3, «Stabilizzare».** È la settima azione di turno (`pcAttackTurnActionCore.js`).
- La console riusa il selettore della creatura dell'Aiuto e aggiunge la riga «Esito»: Riuscita, Fallita, Kit da
  guaritore.
- Con Riuscita o Kit:
  - la pill «Stabile», con l'operazione dei tiri contro la morte (`deathSaveConditionOperation`);
  - i tiri azzerati, con una patch che cancella `deathSaves`;
  - un solo comando, una voce nella Cronologia, «Annulla».
- Con Fallita: solo la voce nella Cronologia.
- Chi si può stabilizzare lo dice `isDyingPC`.
- Al banco: Dars stabilizza Mira (1 successo, 1 fallimento). Mira prende «Stabile» e i tiri si azzerano; «Annulla» li
  rimette.

**S4, TS contro la morte dei PNG ricorrenti.** `rollsDeathSaves` (`hpConditionRulesCore.js`) vale per un PG e per un
alleato con «PNG ricorrente».
- `shouldPCBeUnconsciousAtZeroHP` e `planDeathSaveHpChange` la usano. La voce della card porta `rollsDeathSaves`, che
  `trackerVitalState` e `trackerDeathSaves` leggono.
- Al banco, Mira alleata ricorrente a 0 PF: «KO» con i pallini, nelle due viste. Un goblin a 0 PF resta morto.

**S5, «Colpo d'occhio» dall'archivio.** `partyGlanceArchiveItems` (`partyGlanceCore.js`) fa delle righe virtuali, solo
in lettura, per i personaggi dell'archivio senza token in scena; passano dallo stesso filtro del gruppo.
- La pagina le mostra sotto «Fuori scena», dopo «In scena», e il loro nome non apre la scheda.
- Al banco: Sera, salvata e tolta dal tabellone, compare sotto «Fuori scena» con CA 13, CD 15 e PF 38/38.

**S6.** Il riposo resta solo per chi ha un token.

Prove in stanza: B78 e la nuova voce «Fuori scena» di C12.

