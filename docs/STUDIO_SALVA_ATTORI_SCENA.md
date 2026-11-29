# Studio: salvare sul server tutti gli attori della scena

29 novembre 2026. Studio, nessun codice. Richiesta dell'utente: un pulsante nelle Opzioni per salvare sul server **tutti**
gli attori della scena aperta. Serve soprattutto per le campagne in corso, nate prima dell'archivio degli attori
([PIANO_ARCHIVIO_ATTORI.md](PIANO_ARCHIVIO_ATTORI.md)): aprire una scena della campagna, premere il pulsante, e ritrovare
i suoi personaggi nell'archivio e sul server.

## Cosa c'è oggi

- **Le schede** vanno nell'archivio quando qualcuno le salva, e quando il registro delle schede della stanza viene
  scritto: in quel momento l'archivio riceve anche le voci che la stanza ha e lui non ancora
  (`initiativeCardArchiveWrites`, la regola «missing» di A1).
- **I PF** vanno nell'archivio a ogni scrittura del registro dei PF, con la stessa regola (`actorVitalsArchiveWrites`).
  Un personaggio agganciato senza PF nel registro li prende dal suo token come **seme** (data 1), all'apertura della
  scena.
- **Lo stato di gioco** (slot, fazione, Aiuto) va nell'archivio quando cambia sul token principale; la prima volta lo
  prende dal token come seme (A5).
- **Il server** riceve tutto ciò che nell'archivio è «da inviare», due secondi dopo l'ultima scrittura, o subito con
  `sync-now`.

Quindi in una scena aperta con l'archivio acceso molto arriva già da sé. Restano fuori:

1. i token **non agganciati** (nessuna identità): nessuna delle tre sezioni;
2. i personaggi la cui scheda è nella stanza o nella vecchia copia del browser ma non è mai stata riscritta dopo
   l'accensione dell'archivio;
3. i personaggi che hanno già PF e stato nel registro della stanza ma nessuna scrittura li ha ancora portati
   all'archivio.

**Una strada da non usare.** `syncInitiativeCardRegistryFromItems` (`initiativeCards.js`), che copia le schede dei
token nel registro, le data **adesso**: una scheda vecchia di un token batterebbe una più recente del registro. A un
token senza scheda scrive una **cancellazione**. Il pulsante ha bisogno di una strada sua.

## La proposta

Opzioni → **Archivio degli attori** → **Scena aperta**, accanto a «Riallinea la scena», un pulsante **«Salva gli attori
della scena»**. Solo GM, con l'archivio acceso. Lo sfondo fa, per i personaggi della scena aperta (PG, alleati e PNG
ricorrenti, cioè i token che il plugin considera personaggi):

1. **Riaggancio** dei token senza identità, con la regola di sempre: una sola scheda per nome e immagine. **Non crea
   identità nuove** (il caso Ezmerelda, [STUDIO_RIUNIRE_IDENTITA.md](STUDIO_RIUNIRE_IDENTITA.md)).
2. **Schede:** per ogni token agganciato con una scheda, la scheda va nel registro e nell'archivio **solo se il registro
   non ne ha una per quel personaggio, o se quella del token è più recente**, con la **data del token** (non adesso).
   Poi le voci che la stanza ha e l'archivio no arrivano all'archivio.
3. **PF:** un personaggio senza PF nel registro li prende dal suo token principale come seme (data 1). Uno che li ha
   resta com'è. Le voci dei PF della stanza che l'archivio non ha arrivano all'archivio.
4. **Stato di gioco:** un personaggio senza stato nell'archivio lo prende dal token principale come seme. Uno che lo ha
   resta com'è.
5. **Server:** `sync-now`.
6. **Esito** sotto il pulsante: «N personaggi nell'archivio (X nuovi). Senza scheda: … (aprila e salvala). Con più
   schede: … (usa Personaggi doppi)».

**Cosa non fa:** non scrive sopra niente di più recente; non tocca i PF né lo stato dei token (non è «Riallinea»); non
salva i mostri (le loro schede vanno già nel registro al salvataggio; i loro PF non seguono il personaggio, regola D1);
non crea identità.

## Lotti proposti

| Lotto | Cosa | File | Tocca |
| --- | --- | --- | --- |
| **SA1** | Il nucleo puro: per i token della scena e i registri, cosa scrivere (schede più recenti o mancanti, semi di PF e stato) e l'esito da mostrare | nuovo `actorSceneSaveCore.js` | niente: solo calcoli, con test |
| **SA2** | Lo sfondo: messaggio `save-scene` dal pannello, riaggancio, scritture del nucleo con le strade di sempre (`updateRoomCards`, `saveCanonicalHP` con `seed`, `writeState` con `seed`), `sync-now`, risposta al pannello | `background.js`, `actorArchiveSyncRuntime.js`, `initiativeCards.js` (una funzione nuova) | registro delle schede e dei PF (stanza, archivio), stato nell'archivio; **nessun token** |
| **SA3** | Il pulsante e l'esito nel pannello | `actorArchivePanel.js`, `options-modal.html` | niente |

**Rischi:**

| Cosa | Rischio | Come lo tengo |
| --- | --- | --- |
| Una scheda vecchia sopra una nuova | medio | si scrive solo una scheda più recente (data del token contro data del registro) o mancante |
| PF o stato vecchi sopra i nuovi | basso | solo semi (data 1), per chi non ne ha: qualunque valore vero li batte |
| Budget della stanza | basso | il registro delle schede misura il budget come sempre; i semi dei PF sono poche righe |
| Identità duplicate | basso | niente identità nuove: chi non ha una scheda sola resta nell'esito |
| Token | nessuno | il pulsante non scrive sui token, salvo l'identità del riaggancio (la stessa di sempre) |

## Decisioni

| # | Domanda | Proposta |
| --- | --- | --- |
| SA-D1 | Quali token: PG, alleati e PNG ricorrenti (i personaggi dell'archivio), non i mostri | **sì** |
| SA-D2 | Mai sopra un valore più recente: schede solo se mancanti o più nuove, PF e stato solo come semi | **sì** |
| SA-D3 | Nessuna identità nuova: i token senza scheda sola vanno nell'esito con il consiglio | **sì** |
| SA-D4 | Il pulsante sta in «Scena aperta», accanto a «Riallinea la scena» | **sì** |
| SA-D5 | Per una campagna con molte scene: si preme in ogni scena, una per volta (Owlbear legge solo la scena aperta) | **sì**: un giro di scene una volta sola |

## Prova in stanza dopo SA1–SA3

In una scena di una campagna nata prima dell'archivio: premere il pulsante. L'esito dice quanti personaggi sono
nell'archivio; «Esporta su file» li conta; sul secondo computer, dopo la sincronizzazione, una scena nuova con quei PG
li ha con scheda, PF e stato. Un token senza scheda compare nell'esito e non riceve un'identità.

## Esito di SA1–SA3

29 novembre 2026, decisioni SA-D1–SA-D5 approvate dall'utente.

- **SA1** (`src/actorSceneSaveCore.js`, `actorSceneSavePlan`, `actorSceneSaveText`): per i personaggi della scena, il
  token principale di ognuno; le schede mancanti o più vecchie nel registro, con la data del token; i semi dei PF (con la
  regola dei PF interi, `maxHpBaseValues`) e dello stato per chi non ne ha; i PF del registro che l'archivio non ha; i PG e
  alleati senza scheda o con più schede. Test `test/actorSceneSave.test.js`.
- **SA2**: `saveSceneCardsToRegistry` in `initiativeCards.js` (scrive la scheda del token con la sua data e non tocca i
  token; una voce più recente scritta nel frattempo resta); nello sfondo il messaggio `save-scene` (riaggancio, piano,
  scritture con le strade di sempre, riga `[actor-archive] attori della scena salvati`), la risposta `save-scene-done` e
  subito il giro col server.
- **SA3**: «Salva gli attori della scena» accanto a «Riallinea la scena»; mentre lavora il pulsante è spento e la riga
  dice «Salvo…»; poi l'esito; senza risposta in 20 secondi, il consiglio di ricaricare la stanza. Provato in un banco
  con uno sfondo finto.
