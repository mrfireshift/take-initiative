# Persistenza HP tra scene e `actorProfileId`

## Problema attuale

La memoria precedente (`com.thebigpicture.initiative/hpMemory`) identifica un
PG o un alleato con `nome base + URL del ritratto`. Nome e asset possono
cambiare, gli URL possono essere equivalenti ma avere query diverse e due
personaggi possono condividere uno dei due valori. Inoltre il fallback storico
interviene soprattutto quando gli HP del token sono assenti, quindi non
distinguerebbe sempre un valore presente ma vecchio. `localStorage` è inoltre
limitato al browser corrente e la chiave Room ha un budget condiviso.

La nuova architettura introduce un'identità esplicita e non usa l'item ID OBR
come identità cross-scena.

## Identità dell'attore

L'identità è `actorProfileId`, generata con UUID casuale quando manca. È
persistita nei metadata canonici del token:

```json
{
  "hp": 12,
  "hpMax": 27,
  "actorProfileId": "actor_..."
}
```

La stessa stringa vive nel profilo della scheda personaggio e nell'entry del
registry delle schede. Dopo il collegamento, nome e ritratto servono solo per
visualizzazione o compatibilità legacy.

Le funzioni pure di `src/actorIdentityCore.js` gestiscono normalizzazione,
generazione e matching. `src/initiativeCardRegistryCore.js` prova prima
`actorProfileId`; il matching legacy è accettato solo se produce un singolo
risultato. Se nome/asset riconducono a più personaggi, il token resta non
collegato: non viene introdotta una UI automatica per risolvere l'ambiguità.

## Registro `actorVitals`

La chiave Room dedicata è:

```text
com.thebigpicture.initiative/actorVitals
```

Lo schema corrente è versionato e conserva proprietà future sia al top-level
sia nei record:

```json
{
  "schemaVersion": 1,
  "actors": {
    "actor_...": {
      "hp": 12,
      "hpMax": 27,
      "updatedAt": 1234567890,
      "revision": 4
    }
  }
}
```

Una transizione canonica esplicita da HP validi a entrambe le proprietà
`hp`/`hpMax` assenti viene conservata nello stesso registry come invalidazione
versionata:

```json
{
  "hpState": "absent",
  "updatedAt": 1234567891,
  "revision": 5
}
```

Non è una seconda memoria: partecipa allo stesso ordinamento di autorevolezza
dei record HP. Una nuova assegnazione canonica la sostituisce con un normale
record `hp`/`hpMax`.

`updatedAt` è il primo ordinamento di autorevolezza; `revision` risolve i
pareggi. Record corrotti o parziali vengono ignorati o normalizzati senza
interrompere il tracker. La retention Room è deterministica: entro 2.500
byte (il budget della chiave `actorVitals` in `src/roomMetadataBudget.js`, dentro i
16 kB dei metadata della stanza) conserva prima i record HP validi, poi quelli più
recenti e infine usa l'ordinamento dell'ID. La copia locale può restare più completa.

`src/actorVitalsStore.js` usa il writer key-scoped, mantiene un fallback
`com.thebigpicture.initiative/actorVitals/local`, serializza i read-modify-write
nello stesso runtime e ascolta gli aggiornamenti Room. Il bootstrap vive nel
background persistente dell'estensione, così la subscription non dipende dal
pannello tracker aperto. Le chiavi metadata estranee non vengono sostituite.
Nessuna cancellazione usa `undefined`.

## Autorità degli HP

Durante l'uso normale la fonte di verità resta esclusivamente:

```text
com.thebigpicture.initiative/meta.hp
com.thebigpicture.initiative/meta.hpMax
```

Ogni modifica canonica osservata dal dispatcher scena aggiorna il record
`actorVitals` se il token ha `actorProfileId`. Tracker e barre sulla mappa
continuano a leggere gli HP del token; il registro non contiene larghezze o
altri dati visuali.

Il runtime ActorVitals ha autorità esplicita: solo il background GM può
scrivere il registry Room o aggiornare gli HP canonici dei token. Il Player può
leggere e normalizzare la cache locale, ma non esegue scritture ActorVitals.

Il registro è quindi uno snapshot di continuità tra scene, non una seconda
fonte usata per correggere ogni modifica locale.

## PF massimi cambiati dalle pill (CAP-MAXHP)

Regola M0 del 13/11/2026 (`docs/PIANO_CAP_MAXHP.md`): la memoria tiene il PG
senza gli effetti in corso, come se finissero adesso. Vale sia per
`actorVitals` sia per la vecchia `hpMemory`.

Alcune pill alzano o abbassano il massimo e lo dicono in `mechanics.maxHp`
(Aiuto, Banchetto degli eroi, la riduzione di Ferire). Il calcolo è in
`src/maxHpModifierCore.js`:

- **Salvataggio:** la memoria registra la base, cioè il massimo senza il
  bonus delle pill del token (mai sotto 1), e i PF entro quella base.
- **Ripristino:** il token riceve la base più il bonus delle **sue** pill, e
  i PF entro quel massimo.
- **Confronto della hydration:** confronta le basi. Così una ricarica della
  scena non riscrive un token che ha Aiuto.

Il bonus vive dove vive la pill: in una scena dove il token non ha la pill, il
PG ha il massimo base.

`syncHPBatchToMemory` legge i PF e le pill dal token dopo il comando, così
valori e pill sono sempre dello stesso momento. I valori passati dai chiamanti
restano solo per un token che non si legge. Senza pill che cambiano il massimo
la memoria registra i valori di sempre.

## Salvataggio della scheda

Una lettura normale della scheda non genera ID e non scrive metadata. Al
salvataggio esplicito:

1. viene conservato l'ID già presente sul token, nel profilo o nel registry;
2. se non esiste, viene generato un nuovo `actorProfileId`;
3. la scheda viene aggiornata conservando le proprietà sconosciute già
   persistite;
4. lo stesso ID viene scritto nel profilo `initiativeCard` e nel metadata
   canonico del token, fondendo gli oggetti esistenti.

La migrazione automatica all'avvio è limitata a PG/alleati e a risultati
legacy inequivocabili. Non collega automaticamente mostri con lo stesso asset.

## Cambio scena

Il bootstrap cattura l'epoch corrente e scarta ogni lavoro che non appartiene
più a quell'epoch. Per i token già collegati:

1. se esiste un record `actorVitals`, il suo snapshot più autorevole viene
   confrontato con il token e ripristinato anche se il token contiene HP
   presenti ma obsoleti;
2. se il record non esiste, gli HP canonici validi del token inizializzano il
   registro, con la data più vecchia possibile (`updatedAt` 1): sono un ripiego, e
   qualsiasi record vero li batte (dalla prova in stanza di A6 del 28/11/2026);
3. i token senza `actorProfileId` mantengono il comportamento legacy;
4. un token non collegato non può ricevere il record di un altro attore.

Durante la migrazione legacy, la vecchia `hpMemory` viene consultata solo per
token ancora privi di ID, solo dopo un matching inequivocabile e solo se non
esiste già uno snapshot nuovo. La vecchia chiave resta leggibile e non viene
cancellata o riscritta per i token già collegati.

La hydration Room → token è autorizzata soltanto nella baseline GM di una
nuova scena o nella prima hydration GM di un token apparso o collegato dopo la
baseline, al massimo una volta per token/attore. Prima del commit il token viene
riletto: se gli HP sono cambiati dallo snapshot usato per pianificare il restore,
il restore viene scartato e il valore canonico più recente aggiorna il registry.

Dopo la hydration il flusso live è soltanto token → registry. Un normale evento
Room aggiorna la cache normalizzata, ma non avvia un restore sugli item di scena.
L'assenza viene persistita soltanto quando il dispatcher osserva sul token
primario la transizione completa `HP validi → proprietà assenti`; un token
nuovo ancora da idratare, un record parziale o la rimozione dell'item dalla
scena non cancellano la memoria inter-scena.

## Conflitti e duplicati

Due aggiornamenti dello stesso attore vengono serializzati localmente e
confrontati tramite `updatedAt`/`revision`. Un evento con epoch precedente è
scartato. Il dispatcher osserva i commit canonici, quindi un ripristino che
produce lo stesso valore non genera una nuova scrittura.

Se due token attivi nella stessa scena condividono lo stesso `actorProfileId`,
sono considerati due rappresentazioni dello stesso attore: il token con ID
OBR lessicograficamente minore è il primario deterministico, i duplicati
ricevono lo stesso snapshot e non diventano writer concorrenti. La UI non
nasconde il duplicato; il collegamento manuale e la gestione di copie
intenzionali sono estensioni future.

Ogni batch live viene prima ridotto agli `actorProfileId` interessati e poi
risolto contro il primario calcolato sull'intero `allItems`. Di conseguenza
l'ordine dei token nel batch non modifica lo snapshot persistito; anche un
evento contenente soltanto un duplicato legge lo stato del primario corrente.

## Fallback locale e compatibilità

Sono mantenute entrambe le memorie locali:

- `com.thebigpicture.initiative/actorVitals/local` per il nuovo registro;
- `com.thebigpicture.initiative/hpMemory/local` per la compatibilità legacy.

La chiave Room storica
`com.thebigpicture.initiative/hpMemory` resta intatta. È un fallback soltanto
per token privi di `actorProfileId` e per migrazioni legacy inequivocabili. I
mostri, i token non collegati e i profili senza ID non vengono accidentalmente
uniti a un record nuovo.

## Archivio degli attori (lotto A4)

Con l'archivio degli attori acceso nel browser del GM (`docs/PIANO_ARCHIVIO_ATTORI.md`, spento per default), il
registro unisce una terza copia: la sezione `vitals` della voce dell'attore nell'archivio di lavoro della stanza
(IndexedDB), allineata con il server dell'archivio. Il valore è il record di questo registro, così com'è. Le regole non
cambiano: vince il record più recente, il token comanda dentro la scena e il registro all'apertura della scena.

- Ogni scrittura del registro copia nell'archivio i record cambiati e quelli della stanza che l'archivio non ha; la
  stanza e `…/actorVitals/local` si scrivono come prima.
- Verso il server i PF partono dopo due secondi di quiete. In un conflitto tra i due computer resta il valore più
  recente; quando perde quello locale il GM riceve un avviso.
- PF arrivati dal server riallineano i token di quei personaggi nella scena aperta, con la stessa strada
  dell'apertura della scena (`realignActors` → `reconcileSceneItems`).

Dal lotto A5, alla fine di `reconcileSceneItems` l'aggancio `restoreState` porta sugli stessi token lo stato di gioco
dell'archivio (slot e risorse, PF temporanei, tiri salvezza contro la morte; `src/actorStateArchive.js`). Viene dopo
il ripristino dei PF: il conto dei tiri salvezza contro la morte arriva solo a un token che, dopo i PF, è a 0.

## Limiti e lavoro futuro

Il matching legacy non può risolvere in modo sicuro due personaggi che
condividono nome e asset; il caso viene documentato e lasciato da collegare
manualmente. Il registro Room ha un budget finito e la retention può lasciare
fuori record vecchi dalla copia condivisa, mentre il fallback locale resta
più completo. La gestione di più copie intenzionali dello stesso attore e una
UI di collegamento/scollegamento manuale sono ancora integrazioni future.
