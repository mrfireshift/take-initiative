# Prova: il NAS come archivio di Take Initiative

28 novembre 2026. Serve a sapere, prima di costruire l'archivio online
([STUDIO_ARCHIVIO_ATTORI.md](../../docs/STUDIO_ARCHIVIO_ATTORI.md), alternativa C), se il plugin dentro Owlbear
riesce a parlare con il DS218 dai due computer del GM.

`ciao.php` non è l'archivio. Risponde «ciao», controlla una chiave e scrive un file di prova.
**Non l'ho eseguito:** su questo computer non c'è PHP. Se risponde con una pagina d'errore, mandami il testo.

## Cosa serve

- DSM 7.2 sul DS218, con i pacchetti **Web Station** e **PHP 8.2** (Centro pacchetti).
  Il 28/11 il NAS aveva DSM 6.2.4-25556 Update 7: lì il Centro pacchetti offre solo PHP 7.3 e 7.4, e DSM 6.2 è
  a fine vita dal 1° ottobre 2024 (nginx senza la correzione NGINX2Root, SA-26:20). Prima della prova DSM è stato
  aggiornato a DSM 7, dopo il backup della configurazione (file `.dss`). Da 6.2.4 il salto non compare da solo:
  il percorso si prende dal Download Center (di solito passando per 7.0.1).
- Un nome DDNS di Synology, per esempio `nome.synology.me`.
- L'accesso al router, per inoltrare una porta.

I menu qui sotto vengono dalle guide di Synology per DSM 7. I nomi dei singoli campi possono essere un po'
diversi sul tuo DSM, e in italiano.

## 1. Il file

1. Apri `ciao.php` e cambia `TI_KEY` con una frase lunga a tua scelta. Non usare una password che usi altrove.
   Cambia **solo** la riga `const TI_KEY = …`: la riga `if (TI_KEY === 'CAMBIA-QUESTA-CHIAVE')` più sotto deve
   restare con il segnaposto, perché serve a riconoscere un file caricato senza chiave.
2. In File Station, nella cartella condivisa `web`, crea la cartella `ti-prova` e caricaci `ciao.php`.
3. Dai al gruppo `http` il permesso di lettura e scrittura su `ti-prova` (Proprietà → Autorizzazioni).
   Web Station lavora con quel gruppo; senza la scrittura la prova di salvataggio fallisce, il resto no.

## 2. Il servizio

Conviene fare prima il passo 3.1 (il nome DDNS), così il nome da scrivere nel portale c'è già.

1. **Web Station → Servizio web → Crea → Sito web con linguaggio di script nativo** (*Web Service → Create →
   Native script language website*). Nome `ti-prova`, PHP 8.2 con il profilo predefinito, cartella `web/ti-prova`,
   back-end Nginx. Se propone di creare subito il portale, si può rimandare.
2. **Web Station → Portale web → Crea → Portale del servizio web** (*Web Portal → Create → Web service portal*),
   scegli il servizio appena creato.
   Tipo **Name-based**, hostname `nome.synology.me`, solo **HTTPS** su una porta tua, per esempio `4443`.
   Una porta diversa da 443 lascia fuori da Internet il sito predefinito del NAS.

## 3. Il nome e il certificato

1. **Pannello di controllo → Accesso esterno → DDNS → Aggiungi.** Fornitore Synology, il tuo hostname, e
   spunta **Get a certificate from Let's Encrypt and set it as default**.
2. **Pannello di controllo → Sicurezza → Certificato:** controlla che il portale `nome.synology.me:4443` usi
   il certificato del DDNS. Questo passo lo scrivo a memoria, non l'ho verificato sulla guida.

La guida di Synology dice che Let's Encrypt può chiedere la porta 80 aperta per rilasciare e rinnovare il
certificato. Se DSM lo chiede, inoltrala finché serve.

Sul NAS del GM il DDNS esisteva già da un'altra configurazione, con il certificato **«Synology DDNS Certificate»**
come predefinito (scade il 26/01/2027): Let's Encrypt e la porta 80 non sono serviti. Il portale `:4443` lo ha usato
senza altri passi: la prova 0 non ha dato avvisi e le chiamate del plugin sono passate. Il DDNS registra anche
l'indirizzo IPv6 del NAS.

## 4. Il router

Prima controlla di avere un IP pubblico (niente CGNAT). Con il FASTGate di Fastweb la **Scheda tecnica** non
mostra l'IP WAN ma l'**IP del gateway**: se è pubblico e nella stessa rete dell'IPv4 del DDNS, l'IP è pubblico.
In alternativa, il netname dell'IPv4 nel database RIPE: `NAT-POOL` o `FASTWEB-PAT` vuol dire niente IP pubblico.

Poi inoltra la porta TCP `4443` verso l'indirizzo del NAS, stessa porta (FASTGate: **Port mapping**).
Non inoltrare le porte di DSM (5000, 5001).

## 5. Le prove

**Prova 0, senza Owlbear.** Nella barra degli indirizzi: `https://nome.synology.me:4443/ciao.php`.
Deve comparire `{"ok":false,"errore":"chiave mancante o sbagliata"}` senza avvisi sul certificato.
È giusto così: vuol dire che nome, porta, certificato e PHP funzionano.

**Prove 1–3, dentro Owlbear.** Apri una stanza con il plugin, poi F12 → Console → menu dei contesti (in alto,
dove c'è scritto «top») → **background.html**. Incolla questo, con il tuo indirizzo e la tua chiave:

Cambia anche `da` con il nome del computer. Lo snippet legge prima ciò che c'è (riga `PRIMA`), poi scrive la
sua prova e rilegge (riga `DOPO`): così la riga `PRIMA` del laptop mostra la prova della workstation.

```js
(async () => {
  const url = "https://nome.synology.me:4443/ciao.php";
  const da = "workstation";
  const headers = { "X-TI-Key": "LA-TUA-CHIAVE", "Content-Type": "application/json" };
  try {
    const prima = await fetch(url, { headers });
    console.log("PRIMA", prima.status, JSON.stringify(await prima.json()));
    const put = await fetch(url, { method: "PUT", headers, body: JSON.stringify({ da, ora: new Date().toLocaleString() }) });
    console.log("PUT", put.status, JSON.stringify(await put.json()));
    const dopo = await fetch(url, { headers });
    console.log("DOPO", dopo.status, JSON.stringify(await dopo.json()));
  } catch (error) {
    console.log("FALLITA", String(error));
  }
})();
```

| # | Da dove | Esito atteso |
| --- | --- | --- |
| 1 | workstation, a casa | `PRIMA 200`, `PUT 200` e `DOPO 200` con `"saluto":"ciao"` |
| 2 | laptop, a casa | lo stesso, e in `PRIMA` il campo `salvato` mostra la prova scritta dalla workstation |
| 3 | laptop, fuori casa (basta il telefono come hotspot) | lo stesso |

La prova 2 è quella che conta: un computer legge ciò che ha scritto l'altro.

## Se qualcosa fallisce

| Cosa vedi | Cosa vuol dire |
| --- | --- |
| La prova 0 non si apre da fuori casa | la porta non arriva al NAS: inoltro sbagliato, oppure il fornitore non ti dà un IP pubblico (CGNAT). Nel secondo caso serve il tunnel con il tuo dominio |
| La prova 0 funziona da fuori e non da casa | il router non rimanda verso l'interno le chiamate al proprio IP pubblico |
| Avviso sul certificato | il portale non usa il certificato del DDNS (passo 3.2) |
| `FALLITA TypeError: Failed to fetch` | il browser ha bloccato la chiamata: nella console c'è una riga rossa con il motivo (CORS, rete locale, Content Security Policy). Mandami quella riga |
| `PUT 500` con «manca il permesso di scrittura» | il gruppo `http` non scrive in `ti-prova` (passo 1.3) |
| `401` | la chiave dello snippet non è quella di `ciao.php` |

## Dopo la prova

- Cancella la cartella `ti-prova` e, se non serve ad altro, l'inoltro della porta.
- `dati-prova/prova.json` sta dentro la cartella pubblicata e si legge da Internet: contiene solo il numero
  della prova. L'archivio vero terrà i dati fuori dalla cartella pubblicata.
- Non lasciare la chiave vera in una copia di `ciao.php` dentro il repository.

## Esito

**28 novembre 2026, tra le 02:29 e le 02:32.** Tutte e quattro le prove sono passate.

| # | Da dove | Esito |
| --- | --- | --- |
| 0 | barra degli indirizzi, da casa e dal telefono con i dati mobili | `{"ok":false,"errore":"chiave mancante o sbagliata"}`, nessun avviso sul certificato |
| 1 | workstation, a casa, console di Owlbear (`background.html`, origine di produzione) | `PRIMA 200` con `"salvato":null`, `PUT 200` (49 byte), `DOPO 200` con la prova della workstation. PHP 8.2.36. Chiamante: un indirizzo **IPv6** della rete di casa |
| 2 | laptop, a casa | `PRIMA 200` con la prova scritta dalla workstation alle 02:29:08, poi `PUT 200` e `DOPO 200`. Chiamante: un altro indirizzo IPv6 della rete di casa |
| 3 | laptop sull'hotspot del telefono | `PRIMA 200` con la prova del laptop delle 02:30:06, poi `PUT 200` e `DOPO 200`. Chiamante: un indirizzo **IPv4** dell'operatore mobile, quindi passato dall'inoltro della 4443 |

Unico errore incontrato: `net::ERR_NAME_NOT_RESOLVED` / `FALLITA TypeError: Failed to fetch` alla prima prova 1,
perché nello snippet era rimasto `nome.synology.me`. Con il nome vero è passata. Nelle prove 2 e 3 lo snippet
aveva ancora `da: "workstation"`: il computer si riconosce dal chiamante.

Cosa dicono le prove:

- Chrome non blocca le chiamate dall'iframe del plugin verso il NAS: CORS, preflight con `X-TI-Key` e `PUT`
  funzionano con l'origine `https://take-initiative.onrender.com`. Nessun problema di rete locale, perché si usa
  sempre il nome pubblico.
- Fastweb dà un IP pubblico: niente CGNAT, niente tunnel.
- Da casa il browser raggiunge il NAS via IPv6 (il DDNS registra anche l'AAAA), da fuori via IPv4 e inoltro.
  Il NAT di ritorno IPv4 del FASTGate quindi **non è stato provato**: conta solo se un computer di casa restasse
  senza IPv6.
- La build locale (`http://localhost:5173`) non è stata provata. È nell'elenco delle origini di `ciao.php`.

**Verdetto: il DS218 con il DDNS di Synology va bene per l'archivio online (alternativa C).** Le condizioni:

- DSM aggiornato, con gli aggiornamenti automatici accesi: con DSM 6.2 non andava bene, e il servizio è esposto
  a Internet.
- Una chiave lunga e casuale, non quella corta della prova, e fuori dalla stanza (i giocatori leggono i metadata).
- I dati fuori dalla cartella pubblicata da Web Station.
- La copia nel browser (alternativa B) resta necessaria: se il NAS o la linea di casa sono giù, l'archivio non
  risponde.

Da sistemare sul FASTGate, indipendentemente dalla prova: la 443 va ancora al NAS con il nome «Synology Photo
Station», che in DSM 7 non esiste più; la regola «Synology NAS» va aperta per vedere se espone 5000 o 5001;
«Synology HTTP», WebDAV e OpenVPN vanno tenuti solo se servono.

## Installazione dell'archivio

**28 novembre 2026.** Lo script vero (`server/archive/archivio.php`, lotto A2) è installato sul NAS e passa
**tutti i 15 controlli** di `scripts/check-archive-server.mjs`, DELETE compreso. Lo script non ha avuto bisogno di
correzioni. Il controllo con le date in millisecondi è passato, quindi il PHP del DS218 lavora con interi a 64 bit.

I passi come sono risultati sul DSM del GM (DSM 7, in italiano):

1. **Cartella condivisa per dati e configurazione**, fuori da `web` (la 443 va ancora al NAS e il portale
   predefinito pubblica tutta `web`): **Pannello di controllo → Cartella condivisa → Crea**, nome `ti-archivio`,
   Volume 1, nascosta in Risorse di rete. Nei permessi, menu **Utenti di sistema interni → `http`: Lettura/Scrittura**.
   Dentro, con File Station, la cartella `dati`.
2. **Cartella dello script:** `web/ti-archivio`, con `http` in lettura (ereditata da `web`).
3. **Profilo PHP dedicato:** **Web Station → Impostazioni lingua script → PHP → Crea**, nome `ti-archivio`,
   PHP 8.2; nella scheda **Impostazioni**, `open_basedir` **Personalizzato**:
   `/volume1/web/ti-archivio:/volume1/ti-archivio:/tmp`. Il profilo predefinito non è stato toccato.
4. **Servizio:** **Web Station → Servizio Web → Crea → sito con linguaggio di script nativo**, nome `ti-archivio`,
   cartella `web/ti-archivio`, Nginx, profilo PHP `ti-archivio`.
5. **Portale:** il portale della prova sulla 4443 non c'era più (in **Portale Web** restava solo il **Portale
   predefinito** 80/443). Rifatto: **Portale Web → Crea → Portale servizio web**, servizio `ti-archivio`, basato su
   nome, il nome DDNS, HTTPS 4443. Certificato e inoltro sul FASTGate sono quelli della prova.
6. **`config.php`** creato sul computer in `Documenti\ti-archivio\` (fuori dal repository) da `config.esempio.php`,
   con una chiave casuale di 48 caratteri generata in PowerShell (`RandomNumberGenerator`, senza mostrarla) e
   `data_dir` = `/volume1/ti-archivio/dati`, scritto **senza BOM**. Caricato nella cartella condivisa `ti-archivio`.
7. **`archivio.php`** caricato in `web/ti-archivio` dalla copia `da-caricare/archivio.php`, uguale a quella del
   repository salvo `TI_CONFIG_PATH` = `/volume1/ti-archivio/config.php`. Si rigenera così, dopo ogni modifica
   allo script:
   `sed "s#^const TI_CONFIG_PATH = '.*';#const TI_CONFIG_PATH = '/volume1/ti-archivio/config.php';#" server/archive/archivio.php > test-support/prova-nas/da-caricare/archivio.php`
8. **Controllo dal browser:** `…:4443/archivio.php?ping=1` risponde `{"ok":false,"errore":"chiave mancante o sbagliata"}`:
   vuol dire che PHP legge `config.php` attraverso `open_basedir` e che la chiave è lunga abbastanza.
9. **I 15 controlli**, dalla stessa finestra di PowerShell (la chiave è in `$env:TI_ARCHIVE_KEY`):
   `node scripts/check-archive-server.mjs https://<nome DDNS>:4443/archivio.php` → «Tutti i 15 controlli passati».

Cosa resta da sistemare:

- Cancellare il servizio `ti-prova` (se c'è ancora) e la cartella `web/ti-prova` con `ciao.php` e `dati-prova`.
- `Documenti\ti-archivio\config.php` è l'unica copia della chiave fuori dal NAS: tenerla al sicuro. La stessa
  chiave andrà nelle Opzioni del plugin su ogni computer del GM.
- Copie di riserva della cartella `ti-archivio/dati` (Hyper Backup o altro).
- Le porte vecchie sul FASTGate (443 «Photo Station», «Synology NAS», «Synology HTTP», WebDAV, OpenVPN).
- Gli aggiornamenti automatici di DSM.

**29 novembre 2026.** Caricata la versione 2 dello script (libreria dei contenuti, lotto L1 di `docs/STUDIO_LIBRERIA_CONTENUTI.md`) da `da-caricare/archivio.php` in `web/ti-archivio`: tutti i 22 controlli passati. Lo script si chiama sulla radice del portale, `https://<nome DDNS>:4443/archivio.php`: `/web/ti-archivio/archivio.php` dà «File not found».

**5 dicembre 2026.** Sistemati: la cartella della prova (`web/ti_prova`, il servizio non c'era più) cancellata;
copie di riserva di `ti-archivio` con Hyper Backup su Google Drive, cifrate, ogni giorno alle 04:00 (dal 04/12);
aggiornamenti automatici di DSM accesi (gli importanti, alle 06:00); la chiave di `config.php` nel gestore delle
password. Restano le porte vecchie del FASTGate, lasciate per ora: da rivedere (mai la 4443).
