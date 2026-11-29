# Studio: la libreria dei contenuti sul server dell'archivio

Stato: studio, 29/11. Nessun codice del plugin scritto. Decisioni L-D1…L-D7 approvate dal GM il 29/11 come proposte.
L0 fatto il 29/11 (§9, «Esito di L0»): buff e aure vuoti, statblock e profili dei boss diversi tra i due computer,
pacchetti uguali. Il 29/11 il GM ha approvato l'ordine nuovo dei lotti e L-D8 (128 kB per valore nella libreria).
Primo giro (L1 + L2 + L5) approvato e fatto il 29/11 (§10, «Esito del primo giro»); lo script del server è alla versione
2 e passa i 22 controlli. Restano il deploy e la prova in stanza D6.

Continua `docs/STUDIO_ARCHIVIO_ATTORI.md` e `docs/PIANO_ARCHIVIO_ATTORI.md`: lì il server tiene i dati degli attori di
una stanza, qui si chiede se può tenere anche ciò che il GM prepara una volta e usa in ogni stanza.

## 1. Il problema

Il GM prepara i contenuti su un computer e gioca da un altro. Quello che prepara resta nel browser in cui l'ha
preparato: sull'altro computer non c'è, e una pulizia dei dati del sito lo cancella senza avviso.

Non è il problema dell'archivio degli attori. Quello riguarda i dati di una stanza (schede, PF, stato di gioco);
questo riguarda dati personali del GM, uguali in tutte le stanze e in tutte le campagne.

## 2. Che cosa c'è oggi

Letto nel codice il 29/11. I pesi dei pacchetti sono misurati sui file costruiti; gli altri pesi non sono misurati
(servono i browser del GM, lotto L0). I pesi veri dei due computer sono nel §9, «Esito di L0».

| Contenuto | Dove sta | Un elemento | Peso | Sull'altro computer |
|---|---|---|---|---|
| Statblock dei mostri importati | IndexedDB `<ID>.monster-statblocks` (`monsterStatblockTextStore.js`) | uno per riferimento (nome e fonte del mostro), con `savedAt`; l'ultimo import vince | al più 64 kB l'uno, testo al più 20.000 caratteri | il riquadro «Testo dello statblock» resta vuoto, salvo che il libro 5eTools sia in quel browser |
| Profili delle azioni dei boss | localStorage, una chiave sola (`bossActionProfileStore.js`) | una revisione immutabile (`profileId` + `profileRevision`) | non misurato | un token legato a una revisione assente non esegue l'azione: va reimportata |
| Buff salvati | localStorage, una lista (`buffPresetStore.js`) | `{ id, updatedAt, definition }`; chi è tolto sparisce dalla lista | piccolo | la lista è vuota |
| Preset di aure personalizzate | localStorage, una lista (`customAuraPresetStore.js`) | preset con `updatedAt`; chi è tolto resta come segnaposto `deleted` | piccolo | la lista è vuota |
| Pacchetti privati delle regole | IndexedDB `<ID>.private-packs` (`privatePackStore.js`) | un pacchetto per manuale | 17 kB, 365 kB, 460 kB, 463 kB: 1,3 MB in quattro | enciclopedia, libro degli incantesimi e descrizioni delle capacità senza i testi privati |
| Libri dell'archivio 5eTools | IndexedDB `<ID>.fivetools-archive` (`fiveToolsArchiveStore.js`) | un libro scaricato dall'indirizzo delle Opzioni | non misurato, i più grossi di tutti | la lista è vuota, ma ogni libro si riscarica |
| Opzioni locali | localStorage `…/options-local` | un documento solo | piccolo | valori predefiniti |

Che cosa hanno in comune:

- sono del GM e valgono in ogni stanza;
- si scrivono di rado (un import, un salvataggio) e si leggono all'apertura di una pagina;
- nessuno tocca scena, stanza o token: niente PF, niente turno, niente barre;
- le liste in localStorage si leggono in modo sincrono, da più pagine del plugin.

Fuori da questo studio, perché sono dati di una stanza e appartengono all'archivio degli attori (lotto A7): le copie
locali di `hpMemory`, `actorVitals`, `factionRegistry`, i nomi dei giocatori assegnati. Fuori anche Cronologia e
registro dei combattimenti, che hanno un altro ritmo di scrittura.

## 3. Che cosa permette il server di oggi

`server/archive/archivio.php` serve già chiave, origini ammesse, revisioni per sezione e rifiuto con 409. Per la
libreria ha quattro limiti:

1. **Tipi chiusi.** Accetta solo `actor` e `card-key` (`TI_SECTIONS`). Un tipo nuovo chiede uno script aggiornato:
   il GM lo reinstalla una volta sul suo server.
2. **64 kB per valore, 128 kB per richiesta.** Tre pacchetti su quattro non entrano; uno statblock entra sempre.
3. **Un file per stanza, riletto e riscritto intero a ogni scrittura.** Va bene per elementi piccoli. Con 1,3 MB di
   pacchetti nello stesso file, ogni salvataggio di un buff riscriverebbe tutto.
4. **Lo spazio è una stanza.** Serve un nome riservato per la libreria, che non possa essere una stanza vera.

Il motore di sincronizzazione (`actorArchiveSync.js`) e la copia di lavoro (`actorArchiveStore.js`) lavorano per
«stanza» e per tipo: con un nome di stanza riservato e tipi nuovi si riusano così come sono.

## 4. Alternative

### A. La libreria come spazio riservato dello stesso server

Uno spazio `libreria` accanto alle stanze, con tipi nuovi: `statblock`, `boss-profile`, `buff`, `aura`. Un record per
elemento, una sezione sola. Stessa chiave, stesso indirizzo, stesso motore.

Nel browser i depositi restano quelli di oggi e nessuna pagina cambia. Un servizio nello sfondo del GM, lo «specchio»,
fa le due direzioni:

- quando una lista cambia (evento `storage` per localStorage, un avviso sul canale già usato dall'archivio per
  IndexedDB) confronta gli elementi con i record e mette in uscita quelli diversi;
- quando dal server arriva un elemento più recente lo unisce al deposito locale, per `id`, senza sostituire la lista.

Copre statblock, profili dei boss, buff e aure. Non copre i pacchetti (limite 2 e 3).

- Pro: patch piccole, depositi intatti, protocollo già provato in stanza, server cambiato di poche righe.
- Contro: i pacchetti restano fuori; il GM deve reinstallare lo script.

### B. A più un deposito per gli oggetti grandi

Un secondo servizio dello stesso script: un file per oggetto, fino a qualche megabyte, letto solo su richiesta. Il
record della libreria porta titolo, peso e impronta; il contenuto si scarica quando manca.

Copre i pacchetti e, volendo, i libri 5eTools.

- Pro: tutto ciò che il GM prepara lo segue.
- Contro: protocollo nuovo, quindi server di riferimento, verifica e prove nuovi; caricamenti da 460 kB dalla linea
  di casa; testi dei manuali che lasciano il browser (verso il server del GM, protetti dalla chiave).

### C. Un file della libreria, senza server

«Esporta libreria» e «Importa libreria» nelle Opzioni, come già fa l'archivio degli attori (lotto A6). Il GM porta il
file da un computer all'altro.

- Pro: funziona anche a server spento, ed è una copia di sicurezza.
- Contro: è a mano, quindi si dimentica; non risolve il problema, lo rende rimediabile.

### Raccomandazione

**A subito, C insieme come copia di sicurezza, B solo se dopo A i pacchetti pesano ancora.**

- I pacchetti sono già file sul disco del GM e si importano in un minuto: il fastidio è piccolo e raro.
- I libri 5eTools si riscaricano: basta sincronizzare l'elenco dei libri scelti e offrire «Scarica quelli che hai
  sull'altro computer». Niente megabyte sul server.
- Le opzioni locali restano locali: tengono scelte che cambiano da un computer all'altro (finestre, vista del
  tracker per lo schermo del tavolo).

## 5. Regole proposte

1. **Unione, mai sostituzione.** Alla prima sincronizzazione la libreria è l'unione dei due computer. Niente si
   cancella da solo.
2. **Per elemento vince il più recente**, con le date che i depositi hanno già: `updatedAt` per buff e aure,
   `savedAt` per gli statblock. È la regola delle schede (lotto A3), non la E4.
3. **Le revisioni dei boss non hanno conflitti.** Una revisione è immutabile: stesso identificativo, stesso contenuto.
4. **Una cancellazione è un segnaposto.** Le aure lo hanno già. Buff, statblock e profili dei boss no: senza
   segnaposto un elemento tolto tornerebbe dal server al giro dopo. Lo specchio lo scrive nel record, non nel deposito.
5. **Il browser resta la copia di lavoro.** Server spento o irraggiungibile: tutto funziona come oggi e l'uscita
   aspetta.
6. **Solo il GM.** I giocatori non hanno la chiave e non ricevono nulla: come oggi.

## 6. Rischi

- **Nessuno sulle zone fragili.** Niente metadata di scena, stanza o token; `src/initiativeList.js` non si tocca.
- **Scrittura durante una modifica.** Un elemento arrivato dal server mentre il GM ha aperto il compositore dei buff:
  l'unione per `id` lascia stare ciò che il GM sta scrivendo; va provato al banco.
- **Doppioni.** Lo stesso buff creato a mano sui due computer ha due `id`: restano entrambi e il GM ne toglie uno.
- **Spazio di localStorage.** I profili dei boss stanno in una chiave sola: l'unione dei due computer la fa crescere.
  Da misurare (L0) prima di L4.
- **Profilo tolto e token legato.** Un token di un'altra scena può essere legato a una revisione che il GM toglie
  dalla libreria. Succede già oggi e il messaggio lo dice; con la libreria la cancellazione arriva anche sull'altro
  computer.

## 7. Lotti

| Lotto | Che cosa | Tocca | Rischio |
|---|---|---|---|
| **L0** | Misura: quanti elementi e quanto pesano nei due browser del GM (righe da incollare nella console) | niente codice | nullo |
| **L1** | Server: spazio `libreria` e tipi nuovi; server di riferimento, verifica, istruzioni. Il GM reinstalla lo script | `server/archive/`, `test-support/`, `scripts/` | basso |
| **L2** | Tipi della libreria nella copia di lavoro e nel motore, con le prove | `actorArchiveCore.js`, moduli nuovi | basso |
| **L3** | Specchio per buff e aure, con il segnaposto di cancellazione dei buff | modulo nuovo, `background.js` (una chiamata) | basso |
| **L4** | Specchio per i profili dei boss | modulo nuovo | medio (spazio, token legati) |
| **L5** | Specchio per gli statblock dei mostri, con l'avviso al salvataggio | modulo nuovo, `monsterStatblockTextLoader.js` (una riga) | basso |
| **L6** | Opzioni: interruttore «Libreria», stato dell'ultimo allineamento, «Esporta» e «Importa» (alternativa C) | `actorArchivePanel.js`, `options-modal.html` | basso |
| **L7** | Elenco dei libri 5eTools e «Scarica quelli che mancano» | `fiveToolsArchivePanel.js` | basso |
| **L8** | Pacchetti privati con il deposito degli oggetti grandi (alternativa B). Solo se serve dopo L1–L7 | server e moduli nuovi | medio |

Ordine proposto: L0, poi L1–L3 insieme (il primo giro completo, sui contenuti più piccoli), poi L5, L4, L6, L7.

## 8. Decisioni per il GM

| | Domanda | Proposta |
|---|---|---|
| **L-D1** | Che cosa entra nella libreria? | Statblock, profili dei boss, buff, aure. Dei libri 5eTools solo l'elenco. Opzioni locali no |
| **L-D2** | Tra due versioni dello stesso elemento? | Vince la più recente; una cancellazione più recente vince |
| **L-D3** | Prima sincronizzazione di due computer con librerie diverse? | Unione: niente si cancella |
| **L-D4** | I pacchetti privati? | Restano all'import da file; L8 solo se dopo il resto pesa ancora |
| **L-D5** | Interruttore? | Stesso server e stessa chiave dell'archivio, casella «Libreria» a parte, spenta finché non è provata |
| **L-D6** | Reinstallare lo script sul server una volta? | Sì: senza, i tipi nuovi sono rifiutati |
| **L-D7** | «Esporta» e «Importa» della libreria in un file? | Sì, come copia di sicurezza anche a server spento |
| **L-D8** | Limite per valore nello spazio `libreria` (aggiunta dopo L0, approvata il 29/11)? | 128 kB per valore e 256 kB per richiesta, solo per la libreria; le stanze restano come sono |

## 9. L0: la misura

Righe da incollare nella console del browser, sui due computer del GM. Leggono soltanto: `localStorage.getItem`,
transazioni IndexedDB `readonly`, `navigator.storage.estimate()`. Un database che non c'è non viene aperto (lo dice
`indexedDB.databases()`), e se sparisse nel frattempo l'apertura è annullata prima di crearlo. Non stampano i
contenuti: per ogni deposito il numero di elementi e i byte (JSON serializzato, UTF-8), poi un elemento per riga con
chiave, nome e data, per confrontare i due computer. Non stampano gli indirizzi dei libri né i valori delle altre
chiavi di localStorage, solo i loro nomi e le loro misure.

Che cosa misurano:

| Deposito | Dove | Che cosa stampa |
|---|---|---|
| Statblock dei mostri | IndexedDB `com.thebigpicture.initiative.monster-statblocks`, store `statblocks` | quanti, byte, quanti per tipo (`5etools`, `text`); per riga chiave, tipo, `savedAt`, byte |
| Pacchetti privati | IndexedDB `….private-packs`, store `packInfo` e `packData` | quanti, byte dei due store; per riga id, sigla, titolo, `importedAt`, byte dei dati e del file |
| Libri 5eTools | IndexedDB `….fivetools-archive`, store `bookInfo` e `bookData` | quanti, byte dei due store; per riga codice, `fetchedAt`, mostri, byte dei dati e del file |
| Profili dei boss | localStorage `com.thebigpicture.initiative/bossActionProfiles/v1` | profili, revisioni, caratteri della chiave, la revisione più grande; per profilo id, nome, revisioni (prime 8 cifre, versione, byte). I profili non hanno una data |
| Buff salvati | localStorage `…/customBuffPresets` | quanti, caratteri della chiave; per riga id, nome, `updatedAt`, byte |
| Preset di aure | localStorage `…/customAuraPresets` | preset e segnaposto `deleted`, caratteri della chiave; per riga id, nome, `updatedAt`, byte |
| localStorage dell'origine | tutte le chiavi | caratteri in tutto (chiave + valore) e la quota sui circa 5 milioni che Chrome concede; le dodici chiavi più grandi, solo il nome |
| Spazio del browser | `navigator.storage` | usato e quota, se è persistente, i database del plugin |

### Passi, da fare sul laptop e poi sulla workstation

1. In Chrome apri come GM una stanza di Owlbear Rodeo con Take Initiative (la versione di produzione, non «LOCALE»)
   e aspetta che il tracker sia caricato.
2. Premi F12 e scegli la scheda **Console**.
3. In alto a sinistra nella console c'è un menu con scritto **top**: aprilo e scegli **background.html** di Take
   Initiative (passandoci sopra col mouse si vede l'indirizzo del plugin). Se ce ne sono due, uno è la build LOCALE:
   prendi quello di produzione. Il contesto conta: lo spazio del plugin è separato da quello di Owlbear, e da «top» le
   righe vedrebbero solo depositi vuoti.
4. Se Chrome avvisa che incollare codice è pericoloso, scrivi la frase che l'avviso indica (in inglese
   `allow pasting`) e premi Invio.
5. Incolla tutto il blocco qui sotto e premi Invio. Dopo un attimo compare un testo che comincia con «L0 libreria».
   `copy()` lì non funziona: seleziona il testo col mouse e copialo, oppure clic destro sul messaggio e «Copy
   message» se c'è.
6. Incollalo in chat dicendo da quale computer viene. Poi lo stesso sull'altro computer.

```js
(async () => {
  // L0 della libreria: legge soltanto (getItem, transazioni readonly), non stampa i contenuti.
  const ID = "com.thebigpicture.initiative";
  const enc = new TextEncoder();
  const size = (v) => { try { return enc.encode(typeof v === "string" ? v : JSON.stringify(v) ?? "").length; } catch { return -1; } };
  const kb = (n) => n < 0 ? "?" : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} kB` : `${(n / 1048576).toFixed(2)} MB`;
  const when = (t) => { const d = new Date(typeof t === "string" ? t : Number(t)); return !t || isNaN(d) ? "—" : d.toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }); };
  const sum = (rows, f = (r) => r.bytes) => rows.reduce((s, r) => s + Math.max(0, f(r)), 0);
  const out = [`L0 libreria · ${location.origin} · ${when(Date.now())}`];

  const dbNames = typeof indexedDB?.databases === "function" ? (await indexedDB.databases()).map((d) => d.name) : null;
  async function readDb(name, stores) {
    if (!dbNames) return { error: "indexedDB.databases() non disponibile" };
    if (!dbNames.includes(name)) return { missing: true };
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(name); // senza versione: nessun aggiornamento
      req.onupgradeneeded = () => req.transaction.abort(); // non esiste più: non crearlo
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("blocked"));
    });
    try {
      const result = {};
      for (const [store, pick] of Object.entries(stores)) {
        if (!db.objectStoreNames.contains(store)) { result[store] = null; continue; }
        result[store] = await new Promise((resolve, reject) => {
          const rows = [];
          const req = db.transaction([store], "readonly").objectStore(store).openCursor();
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return resolve(rows);
            rows.push({ key: String(cursor.key), bytes: size(cursor.value), ...pick(cursor.value || {}) });
            cursor.continue();
          };
          req.onerror = () => reject(req.error);
        });
      }
      return result;
    } finally { db.close(); }
  }
  const section = async (title, fn) => { out.push("", `## ${title}`); try { await fn(); } catch (e) { out.push(`  errore: ${e?.name || ""} ${e?.message || e}`); } };

  await section("Statblock dei mostri (IndexedDB monster-statblocks/statblocks)", async () => {
    const r = await readDb(`${ID}.monster-statblocks`, { statblocks: (v) => ({ kind: v.kind, name: v.name, savedAt: v.savedAt }) });
    if (r.missing || r.error) return out.push(`  ${r.error || "database assente"}`);
    const rows = r.statblocks || [];
    out.push(`  ${rows.length} statblock, ${kb(sum(rows))}; il più grande ${kb(Math.max(0, ...rows.map((x) => x.bytes)))}`);
    out.push(`  per tipo: ${Object.entries(rows.reduce((m, x) => (m[x.kind] = (m[x.kind] || 0) + 1, m), {})).map(([k, n]) => `${k} ${n}`).join(", ") || "—"}`);
    rows.sort((a, b) => a.key.localeCompare(b.key)).forEach((x) => out.push(`  - ${x.key} · ${x.kind} · ${when(x.savedAt)} · ${kb(x.bytes)}`));
  });

  await section("Pacchetti privati (IndexedDB private-packs/packInfo, packData)", async () => {
    const r = await readDb(`${ID}.private-packs`, { packInfo: (v) => ({ title: v.title, badge: v.badge, importedAt: v.importedAt, fileBytes: v.bytes }), packData: () => ({}) });
    if (r.missing || r.error) return out.push(`  ${r.error || "database assente"}`);
    const info = r.packInfo || [], data = new Map((r.packData || []).map((x) => [x.key, x.bytes]));
    out.push(`  ${info.length} pacchetti (packInfo ${kb(sum(info))}, packData ${kb(sum([...data.values()], (n) => n))})`);
    info.forEach((x) => out.push(`  - ${x.key} · ${x.badge || ""} ${x.title || ""} · ${when(x.importedAt)} · dati ${kb(data.get(x.key) ?? -1)} (file ${kb(x.fileBytes || 0)})`));
    const orphans = [...data.keys()].filter((k) => !info.some((x) => x.key === k));
    if (orphans.length) out.push(`  packData senza packInfo: ${orphans.join(", ")}`);
  });

  await section("Libri 5eTools (IndexedDB fivetools-archive/bookInfo, bookData)", async () => {
    const r = await readDb(`${ID}.fivetools-archive`, { bookInfo: (v) => ({ code: v.code, fetchedAt: v.fetchedAt, fileBytes: v.bytes, monsters: v.monsters }), bookData: () => ({}) });
    if (r.missing || r.error) return out.push(`  ${r.error || "database assente"}`);
    const info = r.bookInfo || [], data = new Map((r.bookData || []).map((x) => [x.key, x.bytes]));
    out.push(`  ${info.length} libri (bookInfo ${kb(sum(info))}, bookData ${kb(sum([...data.values()], (n) => n))})`);
    info.forEach((x) => out.push(`  - ${x.code || x.key} · ${when(x.fetchedAt)} · ${x.monsters ?? "?"} mostri · dati ${kb(data.get(x.key) ?? -1)} (file ${kb(x.fileBytes || 0)})`));
    const orphans = [...data.keys()].filter((k) => !info.some((x) => x.key === k));
    if (orphans.length) out.push(`  bookData senza bookInfo: ${orphans.join(", ")}`);
  });

  const readJson = (key) => { const raw = localStorage.getItem(key); if (raw === null) return { raw: null }; try { return { raw, value: JSON.parse(raw) }; } catch { return { raw, broken: true }; } };

  await section("Profili delle azioni dei boss (localStorage bossActionProfiles/v1)", async () => {
    const { raw, value, broken } = readJson(`${ID}/bossActionProfiles/v1`);
    if (raw === null) return out.push("  chiave assente");
    if (broken || !Array.isArray(value?.profiles)) return out.push(`  chiave illeggibile, ${raw.length} caratteri`);
    const revs = value.profiles;
    const byProfile = new Map();
    revs.forEach((p) => { const list = byProfile.get(p.profileId) || []; list.push(p); byProfile.set(p.profileId, list); });
    out.push(`  ${byProfile.size} profili, ${revs.length} revisioni, chiave di ${raw.length} caratteri (${kb(size(raw))}); la revisione più grande ${kb(Math.max(0, ...revs.map(size)))}`);
    [...byProfile].sort(([a], [b]) => a.localeCompare(b)).forEach(([id, list]) => out.push(`  - ${id} · ${list[list.length - 1]?.name || ""} · ${list.length} rev. ${list.map((p) => `${String(p.profileRevision).slice(0, 8)} v${p.profileVersion} ${kb(size(p))}`).join(", ")}`));
  });

  await section("Buff salvati (localStorage customBuffPresets)", async () => {
    const { raw, value, broken } = readJson(`${ID}/customBuffPresets`);
    if (raw === null) return out.push("  chiave assente");
    if (broken || !Array.isArray(value)) return out.push(`  chiave illeggibile, ${raw.length} caratteri`);
    out.push(`  ${value.length} buff, chiave di ${raw.length} caratteri (${kb(size(raw))})`);
    value.forEach((b) => out.push(`  - ${b?.id} · ${b?.definition?.name || ""} · ${when(b?.updatedAt)} · ${kb(size(b))}`));
  });

  await section("Preset di aure (localStorage customAuraPresets)", async () => {
    const { raw, value, broken } = readJson(`${ID}/customAuraPresets`);
    if (raw === null) return out.push("  chiave assente");
    if (broken || !Array.isArray(value)) return out.push(`  chiave illeggibile, ${raw.length} caratteri`);
    const deleted = value.filter((a) => a?.deleted === true).length;
    out.push(`  ${value.length - deleted} preset e ${deleted} segnaposto deleted, chiave di ${raw.length} caratteri (${kb(size(raw))})`);
    value.forEach((a) => out.push(`  - ${a?.id} · ${a?.deleted ? "(deleted)" : a?.name || ""} · ${when(a?.updatedAt)} · ${kb(size(a))}`));
  });

  await section("localStorage di questa origine", async () => {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); keys.push({ k, chars: k.length + (localStorage.getItem(k) || "").length }); }
    const total = sum(keys, (x) => x.chars), mine = sum(keys.filter((x) => x.k.startsWith(ID)), (x) => x.chars);
    out.push(`  ${keys.length} chiavi, ${total.toLocaleString("it-IT")} caratteri (${(total / 50000).toFixed(1)}% di circa 5.000.000); del plugin ${mine.toLocaleString("it-IT")}`);
    keys.sort((a, b) => b.chars - a.chars).slice(0, 12).forEach((x) => out.push(`  - ${x.k} · ${x.chars.toLocaleString("it-IT")} caratteri`));
  });

  await section("Spazio del browser (navigator.storage)", async () => {
    const est = await navigator.storage?.estimate?.();
    const persisted = await navigator.storage?.persisted?.();
    out.push(`  usato ${kb(est?.usage ?? -1)} su ${kb(est?.quota ?? -1)}; persistente: ${persisted === undefined ? "?" : persisted ? "sì" : "no"}`);
    if (dbNames) out.push(`  database IndexedDB: ${dbNames.filter((n) => n?.startsWith(ID)).map((n) => n.slice(ID.length + 1)).sort().join(", ") || "—"}`);
  });

  console.log(out.join("\n"));
})();
```

### Prova al banco (29/11)

Nel browser del banco, su `localhost:5173` della build locale, con i depositi veri del plugin e dati finti (due
statblock di testo, un pacchetto inventato, il bestiario SRD dei test, due revisioni del profilo di Auril dalle prove,
un buff, due aure di cui una tolta, una chiave estranea):

- a depositi vuoti stampa «database assente» e «chiave assente» e non crea niente (`indexedDB.databases()` resta
  vuoto); l'apertura annullata di un database inesistente finisce in `AbortError` senza crearlo;
- con i dati conta e pesa tutto come atteso, e localStorage resta identico prima e dopo;
- i dati finti sono stati tolti dopo la prova.

Una cosa la prova l'ha già detta: **una revisione del profilo di Auril (fase 2) pesa 48,7 kB**, due revisioni fanno
una chiave di 99.000 caratteri. È vicino al limite di 64 kB per valore del server (§3, limite 2): un boss più ricco
potrebbe non entrare in un record. Da guardare con i pesi veri prima di L1, perché decide se il tipo `boss-profile`
chiede un limite più alto o un record diviso.

### Esito di L0 (29/11)

Misurato nei due browser del GM, nel contesto `background.html` del plugin di produzione, alle 10:34 e 10:35.

| Deposito | Laptop | Workstation | In comune | Unione |
|---|---|---|---|---|
| Statblock dei mostri | 14, 29,7 kB, il più grande 4,7 kB | 3, 6,4 kB | nessuno | 17, circa 36 kB |
| Profili dei boss | 3 profili, 3 revisioni, 108,5 kB | 2 profili, 2 revisioni, 80,8 kB | Auril F2 e F3, stesse revisioni | 3 revisioni, 108,5 kB: alla workstation manca Shothragoth (27,7 kB) |
| Buff salvati | nessuno | nessuno | | 0 |
| Preset di aure | nessuno | nessuno | | 0 |
| Pacchetti privati | PHB, Tasha, Xanathar, 1,23 MB | gli stessi, 1,23 MB | tutti e tre | |
| Libri 5eTools | BGDIA, MM, MTF, XMM: 2,47 MB | MM, XMM: 2,02 MB | MM, XMM | alla workstation mancano BGDIA e MTF |
| localStorage dell'origine | 350.887 caratteri, 7,0% | 236.050 caratteri, 4,7% | | |
| Spazio del browser | 4,7 MB, non persistente | 5,2 MB, non persistente | | |

Che cosa dice:

1. **Il problema è reale per statblock e profili dei boss.** Dei 17 statblock nessuno è su tutti e due i computer.
   Shothragoth c'è solo sul laptop. Tutti gli statblock sono di tipo `5etools`, anche quelli importati da testo
   (riferimento `…|testo`): lo stesso mostro importato da testo sui due computer ha la stessa chiave e vince il
   `savedAt` più recente, come vuole la regola 2.
2. **Buff e aure sono vuoti su tutti e due.** Lo specchio di L3 oggi non porterebbe niente. Era il primo giro solo
   perché erano i contenuti più piccoli, non perché servissero.
3. **Lo spazio di localStorage non è un rischio per L4.** L'unione dei profili aggiunge 27,7 kB alla workstation e
   niente al laptop. La chiave dei profili è sotto i 111.000 caratteri, contro i circa 5 milioni concessi. La chiave
   più grande è `initiativeCards/local` (186.000 caratteri sul laptop), che appartiene all'archivio degli attori.
4. **Il limite per valore del server sì.** La revisione più grande, Auril F2, pesa 49.791 byte: il 76% dei 65.536
   ammessi. La richiesta intera, con il valore escapato dentro il corpo, fa 52.210 byte, sotto i 131.072. Il JSON è
   annidato a 8 livelli contro i 64 del server (misurato sulla stessa revisione nelle prove). Entra oggi. Un boss con
   più azioni potrebbe non entrare, e il valore rifiutato resterebbe solo su quel computer.
5. **I pacchetti privati sono già su tutti e due i computer.** L-D4 è confermata: L8 non serve. Fa eccezione Tasha,
   reimportato sul laptop il 16/11 (449,7 kB) e fermo al 30/10 sulla workstation (449,5 kB). Basta reimportare il
   file sulla workstation.
6. **I libri 5eTools pesano da 70 kB a 1,12 MB l'uno**, 2,47 MB sul laptop: conferma di sincronizzarne solo l'elenco
   (L7). Gli statblock salvati portano già i loro dati, quindi la console mostra il testo anche senza il libro.
7. **La libreria sul server sarebbe piccola.** Oggi sono 20 record e circa 145 kB, riscritti interi a ogni
   salvataggio: un file della stessa taglia di quello di una stanza.
8. **Lo spazio del browser non è persistente** su nessuno dei due computer. Con 5 MB usati su 10 GB uno sfratto è
   improbabile: il rischio vero resta la pulizia dei dati del sito, ed è quello che la libreria copre.

Che cosa cambia nella raccomandazione:

- **A e C restano.** B (L8) cade.
- **Ordine nuovo (approvato il 29/11):** L1 + L2 + L5 (server, tipi, specchio degli statblock), con l'interruttore «Libreria» già in
  questo primo giro (L-D5); poi L4 (profili dei boss), L7 (elenco dei libri), L6 («Esporta», «Importa», stato), e
  L3 (buff e aure) per ultimo. I tipi `buff` e `aura` entrano comunque nel server con L1, così L3 non chiede una
  seconda reinstallazione.
- **Decisione nuova, L-D8:** il limite per valore nello spazio `libreria`. Proposta: 128 kB per valore e 256 kB per
  richiesta, solo per `libreria` (le stanze restano a 64 e 128 kB). Sono due costanti nello script che il GM
  reinstalla comunque con L1, e il profilo più grande arriverebbe al 38%. L'alternativa è tenere 64 kB e far dire
  allo specchio «profilo troppo grande per il server: resta su questo computer».

## 10. Patch prevista del primo giro: L1 + L2 + L5

Scritta il 29/11, prima del codice. Il primo giro porta gli statblock dei mostri da un computer all'altro, dietro
l'interruttore «Libreria», spento finché non è provato (L-D5). Profili dei boss (L4), elenco dei libri (L7), «Esporta»
e «Importa» (L6) e buff e aure (L3) vengono dopo, ciascuno con la sua patch scritta qui.

Non tocca: `src/initiativeList.js`, metadata di scena, stanza o token, PF, turno, barre, il formato dei depositi
esistenti, il motore `actorArchiveSync.js`, il servizio dell'archivio `actorArchiveSyncRuntime.js` e il pannello
`actorArchivePanel.js`, sui quali lavora un'altra sessione.

### L1: il server

**Lo spazio della libreria.** Il parametro `room` accetta, oltre ai nomi di stanza di oggi
(`[A-Za-z0-9_-]{1,80}`), un nome che comincia con `~`: `~libreria` per la libreria vera, `~prova-…` per il programma
di verifica. Una stanza di Owlbear non può chiamarsi così, perché il suo nome non ha mai `~`. Il file è `~libreria.json`
accanto a quelli delle stanze, con lo stesso blocco e la stessa scrittura per intero.

**I tipi.** Nella libreria i tipi `statblock`, `boss-profile`, `buff` e `aura`, ognuno con una sezione sola, `item`.
Entrano tutti e quattro ora, così L3 e L4 non chiedono di reinstallare lo script. Nelle stanze restano solo `actor` e
`card-key`: un tipo della libreria in una stanza, o uno delle stanze nella libreria, riceve 400 «tipo o sezione non
validi».

**I limiti (L-D8).** Nella libreria 131.072 byte per valore e 262.144 per richiesta. Nelle stanze restano 65.536 e
131.072. Cancellare si può solo `~prova-…`, come oggi solo `prova-…`.

**Il protocollo** passa da 1 a 2. La risposta a `?ping=1` lo dice. Uno script vecchio, interrogato sulla libreria,
risponde 400 «stanza non valida»: il plugin lo traduce in «Il server dell'archivio va aggiornato».

File:

- `server/archive/archivio.php`: costanti `TI_PROTOCOL` = 2, `TI_LIBRARY_SECTIONS`, `TI_LIBRARY_MAX_VALUE_BYTES`,
  `TI_LIBRARY_MAX_BODY_BYTES`; il controllo del nome di `room` riconosce `~`; tipi, limiti e cancellazione scelti
  dallo spazio. Il resto dello script non cambia.
- `test-support/archiveServerReference.js`: le stesse regole, risposta per risposta.
- `scripts/archiveServerCheckCore.mjs`: controlli nuovi in uno spazio `~prova-…`, cancellato alla fine. Uno
  statblock entra; un valore da 100 kB entra nella libreria ed è rifiutato in una stanza; `actor` è rifiutato nella
  libreria e `statblock` in una stanza; un 409 nella libreria come nelle stanze; il protocollo è 2.
- `server/archive/LEGGIMI.md`: la libreria, la versione 2 e come aggiornare lo script.

Rischio: basso. Le stanze rispondono come prima, e i controlli di oggi restano tutti.

### L2: i tipi della libreria nel browser

- `src/actorArchiveCore.js`: `ACTOR_ARCHIVE_SECTIONS` aggiunge i quattro tipi, con la sola sezione `item`. Sono
  quattro righe e nessun'altra funzione cambia. La copia di lavoro (`actorArchiveStore.js`) e il motore li tengono
  così come sono, con `roomId` = `~libreria`. Ogni elenco dell'archivio degli attori è per stanza (`list(roomId)`),
  quindi pannello, esportazione e «Riunisci» non vedono mai i record della libreria.
- `src/contentLibraryCore.js` (nuovo, puro):
  - `CONTENT_LIBRARY_SPACE` = `~libreria`;
  - `CONTENT_LIBRARY_FLAG_KEY` = `${ID}/content-library`, acceso con `"1"` come l'archivio, e
    `contentLibraryEnabled()`;
  - `CONTENT_LIBRARY_STATUS_KEY`;
  - `contentLibraryPrefersLocal(section, local, server)`: vince la data più recente del valore (`savedAt` degli
    statblock, poi `updatedAt` di buff e aure), e a parità quella del server. È la regola 2 e la L-D2;
  - `contentLibraryServerError(text)`: «stanza non valida» diventa «Il server dell'archivio va aggiornato:
    reinstalla lo script».

Rischio: basso. Il file `actorArchiveCore.js` lo tocca anche l'altra sessione: nel commit vanno solo le mie quattro
righe.

### L5: lo specchio degli statblock

- `src/monsterStatblockTextStore.js`: due metodi nuovi, gli unici cambi del deposito. Il formato resta quello di oggi.
  - `list()` legge tutti i record con `getAll`, solo in lettura.
  - `putIfNewer(record)` legge e scrive nella stessa transazione: scrive solo se la chiave manca o se il `savedAt`
    tenuto è più vecchio. Così un record arrivato dal server non copre mai un import fatto nello stesso istante.
- `src/monsterStatblockTextLoader.js`, in `put`: una riga dopo il salvataggio, `notifyContentLibraryDirty()`.
  È l'unica strada da cui oggi un import arriva al deposito (`initiative-card-modal.js`).
- `src/contentLibrarySyncRuntime.js` (nuovo): `mountContentLibrarySync({ store, statblocks, fetch, host, … })`, sul
  modello del servizio dell'archivio ma separato da lui. Usa un motore `createActorArchiveSync` suo, con
  `contentLibraryPrefersLocal`.
  - Quando parte: all'avvio, quando cambia l'interruttore o l'indirizzo del server, a un avviso del canale nativo
    `${ID}/content-library` (BroadcastChannel, niente broadcast di Owlbear), quando torna la rete, e ogni 30 secondi
    finché resta qualcosa da mandare.
  - Un giro: niente se l'interruttore è spento o il server non è configurato. Poi tre passi.
    1. Ogni statblock locale più recente del suo record (o senza record) va nella posta in uscita, con
       `writeSection("~libreria", "statblock", key, "item", record, { name })`.
    2. `sync("~libreria", server)`.
    3. Ogni record della libreria valido (`isMonsterStatblockTextRecord`) va nel deposito con `putIfNewer`.
  - Ogni giro confronta tutti gli statblock nelle due direzioni, non solo quelli appena arrivati: sono 17, e un
    salvataggio fallito si ripara al giro dopo.
  - Lo stato va in `CONTENT_LIBRARY_STATUS_KEY`: quando, se è riuscito, cosa resta da mandare, quanti arrivati e
    quanti mandati, l'errore tradotto.
  - Mai una notifica di Owlbear a ogni errore. Una sola, come fa l'archivio, finché un giro non riesce.
- `src/background.js`: una chiamata a `mountContentLibrarySync` e il suo `stop` in `pagehide`, accanto a quella
  dell'archivio. Non dipende dall'interruttore dell'archivio degli attori: usa lo stesso server e la stessa chiave,
  ma ha la sua casella.
- Opzioni: `options-modal.html` aggiunge, sotto l'archivio, la casella «Libreria: gli statblock dei mostri su tutti i
  tuoi computer» e una riga di stato. `src/contentLibraryPanel.js` (nuovo) la gestisce, montato da
  `src/options-modal.js` accanto a `mountActorArchivePanel`, con una riga. `actorArchivePanel.js` non si tocca.

Rischi:

- **Console già aperta.** Il caricatore tiene in memoria le letture per riferimento. Una console aperta prima che lo
  statblock arrivasse resta senza «Testo dello statblock» fino alla riapertura. Di solito non succede: il giro parte
  all'avvio dello sfondo, prima delle console.
- **Due schede di Owlbear aperte dal GM.** Due specchi fanno due giri. Le transazioni del deposito e i 409 del server
  li tengono in ordine, come per l'archivio di oggi.
- **Script non aggiornato.** La libreria resta ferma e lo stato lo dice. L'archivio degli attori non se ne accorge:
  usa le stanze, che rispondono come prima.
- **Cancellazioni.** Il deposito degli statblock non ne ha: niente segnaposto in questo giro. Arriveranno con il primo
  deposito che toglie elementi (L3, L4).

### Prove automatiche

- `test/archiveServerCheck.test.js`: il server di riferimento passa tutti i controlli, i vecchi e i nuovi.
- `test/contentLibrary.test.js` (nuovo), con `test-support/fakeVersionedIndexedDb.js` e il server di riferimento:
  - due «computer» con 14 e 3 statblock finiscono entrambi con 17;
  - uno statblock reimportato sull'uno vince sull'altro, e uno più vecchio non copre il più recente;
  - con l'interruttore spento non parte nessuna richiesta;
  - uno script vecchio (il riferimento senza `~`) lascia la posta in uscita intatta e lo stato «va aggiornato»;
  - `putIfNewer` non scrive un record più vecchio;
  - il servizio non riceve Owlbear e non scrive niente fuori dai due depositi.
- Le prove di oggi dell'archivio (`actorArchive*.test.js`) passano senza cambiamenti.
- Build: `npx vite build --outDir <scratchpad> --emptyOutDir`.

### Che cosa fa il GM, dopo il commit e il deploy

1. Reinstalla `archivio.php` sul server dell'archivio, rimettendo la sua riga `TI_CONFIG_PATH`. Lo guido passo per
   passo, con L-D6.
2. Fa girare `scripts/check-archive-server.mjs`: tutti i controlli devono passare.
3. Accende la casella «Libreria» sul laptop, poi sulla workstation, e controlla nelle Opzioni che tutti e due
   dicano 17 statblock.
4. Le prove in stanza vanno in `docs/PROVE_IN_STANZA.md`:
   - uno statblock importato sull'uno compare nella console dell'altro;
   - a server spento l'import funziona e parte al ritorno della rete;
   - spegnendo la casella non parte più niente.

### Esito del primo giro (29/11)

Approvato dal GM il 29/11 e fatto come scritto sopra, senza deviazioni.

- **L1.** `archivio.php` e il server di riferimento parlano il protocollo 2: lo spazio `~…`, i quattro tipi della
  libreria, 128 kB per valore e 256 kB per richiesta, la cancellazione solo di `~prova-…`. Il programma di verifica
  ha 22 controlli: i 15 di prima e 7 della libreria. Su uno script della versione 1 il primo controllo dice di
  reinstallarlo. Il `LEGGIMI.md` del server spiega la libreria e come aggiornare lo script.
- **L2.** I quattro tipi in `ACTOR_ARCHIVE_SECTIONS`, e il modulo nuovo `contentLibraryCore.js`.
- **L5.** Questi i pezzi:
  - nel deposito degli statblock, `list` e `putIfNewer`;
  - nel caricatore, l'avviso sul canale;
  - il servizio `contentLibrarySyncRuntime.js`, montato nello sfondo del GM;
  - la scheda «Libreria» nelle Opzioni (`contentLibraryPanel.js`), provata al banco: accesa senza server dice di
    impostarlo, spenta torna «Spenta».
- **Prove automatiche.**
  - Le prove nuove sono 10: 8 in `test/contentLibrary.test.js` e 2 in `test/archiveServerCheck.test.js`.
    Coprono l'unione 14 + 3 = 17, la versione più recente anche dopo un 409, la libreria spenta, lo script vecchio,
    il server irraggiungibile, `putIfNewer` e l'avviso del caricatore.
  - In una copia pulita (HEAD più questi file) passano tutte le 6.756 prove.
  - Nella cartella condivisa ne fallisce una, A4 dei PF: viene da `actorVitalsStore.js`, che un'altra sessione sta
    cambiando, non da questi file.
- **Build** riuscita, fuori da `dist`.
- **Prove in stanza:** D6 in `docs/PROVE_IN_STANZA.md`, sei voci.

Una cosa da sapere: lo specchio fa un giro all'avvio dello sfondo, quando salvi uno statblock o cambi l'interruttore, e
quando torna la rete. Uno statblock importato sull'altro computer arriva quindi al prossimo caricamento della stanza,
non mentre giochi. Se dopo la prova serve prima, basta un giro anche a ogni apertura di scena, come fa l'archivio
degli attori: è una riga.

Resta:

- ~~il GM reinstalla lo script sul server (L-D6) e fa girare la verifica~~: fatto il 29/11, tutti i 22 controlli passati
  sul server dell'archivio;
- la prova in stanza D6;
- poi L4, i profili dei boss, con la sua patch scritta qui prima del codice.
