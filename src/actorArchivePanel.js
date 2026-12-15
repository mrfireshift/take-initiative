import { askValue } from "./pluginDialog.js";
// Archivio degli attori (docs/PIANO_ARCHIVIO_ATTORI.md), lotto A3: the «Archivio degli attori» section of the Options.
// The switch of this browser (decision E9), the archive server's address and key, «Salva e prova» and the outcome of
// the last synchronization. Outside the options' draft and their «Salva», as the «Giocatori» panel: it writes at once,
// in this browser only. The key is never shown again once saved.
// Lot A6: the room's archive exported to a file and imported from one, how much the archive holds, the last conflict.
import {
  ACTOR_ARCHIVE_FLAG_KEY,
  actorArchiveAlwaysOn,
  actorArchiveEnabled,
  actorArchiveExternalServerAllowed,
  createActorArchiveStore,
  notifyActorArchiveDirty,
  openActorArchiveChannel,
} from "./actorArchiveStore.js";
import { actorSceneSaveText } from "./actorSceneSaveCore.js";
import { ACTOR_ARCHIVE_KIND_ACTOR, withLocalActorArchiveSection } from "./actorArchiveCore.js";
import {
  actorArchiveContentCounts,
  actorArchiveFileContent,
  actorArchiveFileName,
  actorArchiveImportAccepts,
  actorArchiveImportedValue,
  actorArchiveImportPlan,
  parseActorArchiveFile,
} from "./actorArchiveFileCore.js";
import {
  actorIdentityDuplicateLines,
  actorIdentityDuplicates,
  actorIdentityMergeConfirmText,
} from "./actorIdentityDuplicatesCore.js";
import {
  ACTOR_ARCHIVE_MIN_KEY_LENGTH,
  ACTOR_ARCHIVE_STATUS_KEY,
  normalizeActorArchiveUrl,
  readActorArchiveServer,
  readActorArchiveStatus,
  writeActorArchiveServer,
} from "./actorArchiveConfig.js";
import { createActorArchiveSync } from "./actorArchiveSync.js";

function clockTime(at) {
  const date = new Date(Number(at) || 0);
  return Number.isFinite(date.getTime()) ? date.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "";
}

// What the status line says of the last synchronization; pure, for the tests. roomId: the room open (lot A6), whose
// status alone the line tells.
// alwaysOn (DG-0 of the VTT): the archive the VTT keeps on, on its own server.
export function actorArchiveStatusText({ enabled, server, status, roomId = "", alwaysOn = false } = {}) {
  if (alwaysOn) return "Sempre acceso, sul server del VTT.";
  if (!enabled) return "Spento: il plugin lavora come prima, con le schede in questo browser e nella stanza.";
  if (!server) return "Acceso senza server: schede, PF e stato di gioco restano solo in questo browser. Esporta un file per averne una copia.";
  if (!status) return "Server impostato: la prima sincronizzazione parte tra poco.";
  if (roomId && status.roomId && status.roomId !== roomId) return "Server impostato: la prima sincronizzazione di questa stanza parte tra poco.";
  const pending = Number(status.pending) || 0;
  const queue = pending === 0 ? "Niente in coda." : pending === 1 ? "Una scrittura in coda." : `${pending} scritture in coda.`;
  const time = clockTime(status.at);
  const line = status.ok
    ? `Ultima sincronizzazione${time ? ` alle ${time}` : ""}: a posto. ${queue}`
    : `Ultima sincronizzazione${time ? ` alle ${time}` : ""} non riuscita (${String(status.error || "errore")}). ${queue}`;
  // Decision G4: the notice of a conflict goes away after a few seconds, the Options keep the last one.
  const conflictText = String(status.conflict?.text || "").replace(/Archivio: /g, "").trim();
  if (!conflictText) return line;
  const conflictTime = clockTime(status.conflict.at);
  return `${line} Ultimo conflitto${conflictTime ? ` alle ${conflictTime}` : ""}: ${conflictText}`;
}

function counted(count, one, many) {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

function italianJoin(parts) {
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : parts.join("");
}

// How much this room's archive holds (lot A6). The actors with hit points only are told apart from the characters.
export function actorArchiveCountsText({ actors = 0, hpOnly = 0, cards = 0 } = {}) {
  if (!actors && !hpOnly && !cards) return "In questa stanza l'archivio è vuoto.";
  const parts = [counted(actors, "personaggio", "personaggi")];
  if (hpOnly) parts.push(`${hpOnly} con i soli PF`);
  parts.push(counted(cards, "scheda senza personaggio", "schede senza personaggio"));
  return `In questa stanza: ${italianJoin(parts)}.`;
}

// What the GM reads after an import (lot A6).
export function actorArchiveImportText(result) {
  if (!result?.ok) return String(result?.error || "Importazione non riuscita.");
  const parts = [];
  const imported = result.actors || result.hpOnly || result.cards;
  if (imported) {
    const taken = [];
    if (result.actors) taken.push(counted(result.actors, "personaggio", "personaggi"));
    if (result.hpOnly) taken.push(`${result.hpOnly} con i soli PF`);
    if (result.cards) taken.push(counted(result.cards, "scheda senza personaggio", "schede senza personaggio"));
    parts.push(`Importati ${italianJoin(taken)}.`);
  } else {
    parts.push("Niente di nuovo da importare.");
  }
  if (result.older) {
    parts.push(`${counted(result.older, "sezione più vecchia", "sezioni più vecchie")} di quelle di questa stanza ${result.older === 1 ? "lasciata" : "lasciate"} stare.`);
  }
  if (result.skipped) parts.push(`${counted(result.skipped, "voce non leggibile saltata", "voci non leggibili saltate")}.`);
  // Lot A6 bis (decisions H1, H2): the GM's background relinks the open scene at once, the others when they open.
  if (imported) parts.push("I token della scena aperta li prendono adesso, quelli delle altre scene alla loro apertura.");
  return parts.join(" ");
}

// Lot A6: the file of a room's archive. { name, json, counts }.
export async function exportActorArchiveRoomFile({ store, roomId, now = Date.now } = {}) {
  const records = await store.list(roomId);
  const at = now();
  return {
    name: actorArchiveFileName(at),
    json: JSON.stringify(actorArchiveFileContent(records, { roomId, now: at }), null, 2),
    counts: actorArchiveContentCounts(records),
  };
}

// Lot A6: a file into a room's archive, section by section, the newer one staying (decision G1). Each section taken is a
// write of this computer: it goes into the outbox and, with a server, to the other computer. The tokens are not
// written (decision G3). { ok, actors, hpOnly, cards, older, same, skipped, sameRoom } or { ok: false, error }.
export async function importActorArchiveRoomFile({ store, roomId, text, notifyDirty = notifyActorArchiveDirty, now = Date.now } = {}) {
  const parsed = parseActorArchiveFile(text);
  if (!parsed.ok) return parsed;
  const current = await store.list(roomId);
  const plan = actorArchiveImportPlan(current, parsed.records);
  // A character has a card, in the file or already in the room; an actor without is one with hit points only.
  const withCard = new Set([...current, ...parsed.records]
    .filter((record) => record.kind === ACTOR_ARCHIVE_KIND_ACTOR && record.sections?.card)
    .map((record) => record.id));
  const actors = new Set();
  const hpOnly = new Set();
  const cards = new Set();
  let older = plan.older;
  for (const write of plan.writes) {
    let changed = false;
    // Checked again inside the transaction: the archive may have changed since the plan was read.
    await store.update(roomId, write.kind, write.id, (record) => {
      const currentValue = record.sections[write.section]?.value ?? null;
      if (!actorArchiveImportAccepts(write.section, currentValue, write.value)) return record;
      const value = actorArchiveImportedValue(write.section, write.kind, currentValue, write.value);
      const name = write.name && (write.section === "card" || !record.name) ? write.name : undefined;
      const result = withLocalActorArchiveSection(record, write.section, value, { name, now });
      changed = result.changed;
      return result.changed ? result.record : record;
    });
    if (!changed) older += 1;
    else if (write.kind !== ACTOR_ARCHIVE_KIND_ACTOR) cards.add(write.id);
    else (withCard.has(write.id) ? actors : hpOnly).add(write.id);
  }
  // Lot A6 bis: «imported» also tells the GM's background to relink the open scene's tokens (decision H1); the
  // background synchronizes at once on it, as on «sync-now». After every import that read the file, also one that took
  // nothing: the scene may hold tokens not linked yet whose characters the archive already has (room test, 28/11).
  notifyDirty("imported");
  return {
    ok: true,
    actors: actors.size,
    hpOnly: hpOnly.size,
    cards: cards.size,
    older,
    same: plan.same,
    skipped: parsed.skippedRecords + parsed.skippedSections,
    sameRoom: !!parsed.roomId && parsed.roomId === roomId,
  };
}

function downloadText(host, name, content) {
  const document = host.document;
  const url = host.URL.createObjectURL(new host.Blob([content], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  host.setTimeout(() => host.URL.revokeObjectURL(url), 1000);
}

/**
 * root: the section's element, with [data-actor-archive-enabled], [data-actor-archive-url], [data-actor-archive-key],
 * [data-action="actor-archive-save"] and [data-actor-archive-status]; for lot A6 also
 * [data-action="actor-archive-export"], [data-action="actor-archive-import"], [data-actor-archive-file] and
 * [data-actor-archive-file-status]. getRoomId: the room open. Returns { refresh, dispose }.
 */
export function mountActorArchivePanel(root, {
  fetch = globalThis.fetch,
  host = globalThis,
  getRoomId = () => "",
  createStore = createActorArchiveStore,
  notifyDirty = notifyActorArchiveDirty,
  openChannel = openActorArchiveChannel,
  getSceneItems = async () => [],
  // Lot R2: «Riunisci» ({ fromId, intoId } → { tokens }); null: the list stays read-only.
  mergeIdentities = null,
} = {}) {
  const enabledInput = root?.querySelector("[data-actor-archive-enabled]");
  const urlInput = root?.querySelector("[data-actor-archive-url]");
  const keyInput = root?.querySelector("[data-actor-archive-key]");
  const saveButton = root?.querySelector('[data-action="actor-archive-save"]');
  const statusNode = root?.querySelector("[data-actor-archive-status]");
  const exportButton = root?.querySelector('[data-action="actor-archive-export"]');
  const importButton = root?.querySelector('[data-action="actor-archive-import"]');
  const fileInput = root?.querySelector("[data-actor-archive-file]");
  const fileStatusNode = root?.querySelector("[data-actor-archive-file-status]");
  const duplicatesNode = root?.querySelector("[data-actor-archive-duplicates]");
  // Lot V0 of docs/STUDIO_VALORI_VECCHI_IN_STANZA.md: the open scene's characters take again their card, hit points and
  // play state from the registry and the archive, by the road an import takes (no file); the remedy without a reload.
  const realignButton = root?.querySelector('[data-action="actor-archive-realign"]');
  // «Salva gli attori della scena» (docs/STUDIO_SALVA_ATTORI_SCENA.md, SA3): the background saves, the line says how it went.
  const saveSceneButton = root?.querySelector('[data-action="actor-archive-save-scene"]');
  const realignStatusNode = root?.querySelector("[data-actor-archive-realign-status]");
  if (!enabledInput || !urlInput || !keyInput || !saveButton || !statusNode) return { dispose() {} };
  const fileControls = !!(exportButton && importButton && fileInput && fileStatusNode);

  // data-tone is what the stylesheet colours.
  const sayOn = (node, text, kind = "") => {
    node.textContent = text;
    node.dataset.state = kind;
    node.dataset.tone = kind;
  };
  const say = (text, kind = "") => sayOn(statusNode, text, kind);
  const roomId = () => {
    try { return String(getRoomId() || ""); } catch { return ""; }
  };
  let store = null;
  const archiveStore = () => (store ||= createStore());
  let fileBusy = false;
  // What an export or an import just said, in which room; null: the line tells how much the archive holds.
  let fileMessage = null;
  const sayFile = (text, kind, room) => { fileMessage = { text, kind, room }; };

  async function renderFileLine() {
    if (!fileControls) return;
    const enabled = actorArchiveEnabled();
    const room = roomId();
    exportButton.disabled = fileBusy || !enabled || !room;
    importButton.disabled = fileBusy || !enabled || !room;
    if (realignButton) realignButton.disabled = !enabled || !room;
    if (saveSceneButton) saveSceneButton.disabled = !enabled || !room || saveSceneBusy;
    if (realignStatusNode && !enabled) sayOn(realignStatusNode, "Accendi l'archivio per riallineare la scena.");
    else if (realignStatusNode && realignStatusNode.textContent === "Accendi l'archivio per riallineare la scena.") sayOn(realignStatusNode, "");
    if (fileMessage && fileMessage.room !== room) fileMessage = null;
    if (fileMessage) {
      sayOn(fileStatusNode, fileMessage.text, fileMessage.kind);
      return;
    }
    if (!enabled) {
      sayOn(fileStatusNode, "Accendi l'archivio per esportarlo o importarlo.");
      return;
    }
    if (!room) {
      sayOn(fileStatusNode, "");
      return;
    }
    try {
      const records = await archiveStore().list(room);
      sayOn(fileStatusNode, actorArchiveCountsText(actorArchiveContentCounts(records)));
    } catch {
      sayOn(fileStatusNode, "L'archivio di questo browser non si legge.", "error");
    }
  }

  // Lot R1: the characters with more than one identity, one line per identity; the scene's tokens are counted when the
  // scene is read. Lot R2: a choice of the identity that stays (the proposed one first) and «Riunisci», confirmed.
  const mergeChoice = new Map();
  let mergeConfirming = false;
  let disposed = false;
  let mergeBusy = false;
  let mergeMessage = null;
  const element = (tag, attributes = {}, text = "") => {
    const node = host.document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text) node.textContent = text;
    return node;
  };
  async function renderDuplicates() {
    if (!duplicatesNode || !host.document) return;
    const room = roomId();
    if (!actorArchiveEnabled() || !room) {
      duplicatesNode.replaceChildren(element("small", { class: "five-tools-archive-status" },
        actorArchiveEnabled() ? "" : "Accendi l'archivio per vedere i personaggi doppi."));
      return;
    }
    let records = [];
    let items = [];
    try { records = await archiveStore().list(room); } catch { return; }
    try { items = await getSceneItems(); } catch {}
    const groups = actorIdentityDuplicates(records, { items });
    const children = [];
    if (mergeMessage) {
      const note = element("small", { class: "five-tools-archive-status", role: "status" }, mergeMessage.text);
      note.dataset.tone = mergeMessage.kind;
      note.dataset.state = mergeMessage.kind;
      children.push(note);
    }
    if (!groups.length) {
      children.push(element("small", { class: "five-tools-archive-status" }, actorIdentityDuplicateLines([])[0]));
      duplicatesNode.replaceChildren(...children);
      return;
    }
    groups.forEach((group, index) => {
      const lines = actorIdentityDuplicateLines([group]);
      const box = element("fieldset", { class: "actor-archive-duplicate" });
      box.append(element("legend", {}, lines[0]));
      const chosen = group.identities.some((identity) => identity.id === mergeChoice.get(group.name))
        ? mergeChoice.get(group.name) : group.proposedId;
      group.identities.forEach((identity, position) => {
        const label = element("label", { class: "actor-archive-duplicate-choice" });
        const radio = element("input", { type: "radio", name: `actor-archive-duplicate-${index}`, value: identity.id });
        radio.checked = identity.id === chosen;
        radio.disabled = !mergeIdentities || mergeBusy;
        radio.addEventListener("change", () => {
          mergeChoice.set(group.name, identity.id);
          void renderDuplicates();
        });
        label.append(radio, element("span", {}, lines[position + 1].trim()));
        box.append(label);
      });
      if (mergeIdentities) {
        const row = element("div", { class: "five-tools-archive-row" });
        const button = element("button", { class: "secondary", type: "button" }, "Riunisci");
        button.disabled = mergeBusy;
        button.addEventListener("click", () => { void onMerge(group, chosen); });
        row.append(button);
        box.append(row);
      }
      children.push(box);
    });
    duplicatesNode.replaceChildren(...children);
  }

  async function onMerge(group, survivorId) {
    if (disposed || mergeBusy || mergeConfirming || !mergeIdentities) return;
    const room = roomId();
    mergeConfirming = true;
    try {
      const confirmed = await askValue({ title: `Riunire le identità di ${group.name}?`,
        subject: actorIdentityMergeConfirmText(group, survivorId), action: "Riunisci", danger: true });
      if (!confirmed || disposed || !room || room !== roomId()) return;
      const records = await archiveStore().list(room);
      const current = actorIdentityDuplicates(records, { items: await getSceneItems() }).find(entry => entry.name === group.name);
      if (disposed || room !== roomId()) return;
      if (!actorArchiveEnabled() || JSON.stringify(current) !== JSON.stringify(group)) {
        mergeMessage = { text: "Le identità sono cambiate. Verifica la scelta.", kind: "error" };
        await renderDuplicates();
        return;
      }
    } catch {
      mergeMessage = { text: "Impossibile verificare le identità. Riprova.", kind: "error" };
      await renderDuplicates();
      return;
    } finally {
      mergeConfirming = false;
    }
    mergeBusy = true;
    mergeMessage = { text: `Riunisco ${group.name}…`, kind: "" };
    await renderDuplicates();
    try {
      let tokens = 0;
      for (const identity of group.identities) {
        if (identity.id === survivorId) continue;
        tokens += (await mergeIdentities({ fromId: identity.id, intoId: survivorId }))?.tokens || 0;
      }
      mergeMessage = {
        text: `${group.name}: riunita in …${String(survivorId).slice(-8)}.${tokens ? ` ${tokens} token della scena ${tokens === 1 ? "aggiornato" : "aggiornati"}.` : ""} I token delle altre scene restano com'erano.`,
        kind: "ok",
      };
    } catch (error) {
      mergeMessage = { text: `Riunione non riuscita: ${error?.message || error}`, kind: "error" };
    } finally {
      mergeBusy = false;
      mergeChoice.delete(group.name);
      await renderFileLine();
      await renderDuplicates();
    }
  }

  // DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md): an archive the platform keeps on has no switch to turn, and the
  // server's fields leave where no outside server is used. What the browser stored stays, for Owlbear.
  for (const node of root.querySelectorAll?.("[data-actor-archive-server-field]") ?? []) {
    node.hidden = !actorArchiveExternalServerAllowed();
  }
  const render = () => {
    const server = readActorArchiveServer();
    const alwaysOn = actorArchiveAlwaysOn();
    enabledInput.checked = actorArchiveEnabled();
    enabledInput.disabled = alwaysOn;
    // UR-2 of the VTT (B6): an archive always on has no switch to show.
    const toggle = enabledInput.closest("label");
    if (toggle) toggle.hidden = alwaysOn;
    if (host.document?.activeElement !== urlInput) urlInput.value = server?.url || urlInput.value || "";
    keyInput.placeholder = server ? "Salvata: lascia vuoto per tenerla" : `Almeno ${ACTOR_ARCHIVE_MIN_KEY_LENGTH} caratteri`;
    say(actorArchiveStatusText({ enabled: enabledInput.checked, server, status: readActorArchiveStatus(), roomId: roomId(), alwaysOn }));
    void renderFileLine();
    if (!mergeBusy && !mergeConfirming) void renderDuplicates();
  };

  const onExport = async () => {
    const room = roomId();
    if (fileBusy || !room || !actorArchiveEnabled()) return;
    fileBusy = true;
    sayFile("Esporto…", "", room);
    await renderFileLine();
    try {
      const file = await exportActorArchiveRoomFile({ store: archiveStore(), roomId: room });
      if (!file.counts.actors && !file.counts.hpOnly && !file.counts.cards) {
        sayFile("In questa stanza l'archivio è vuoto: niente da esportare.", "error", room);
      } else {
        downloadText(host, file.name, file.json);
        sayFile(`Esportato in ${file.name}. ${actorArchiveCountsText(file.counts)}`, "ok", room);
      }
    } catch (error) {
      sayFile(`Esportazione non riuscita: ${error?.message || error}`, "error", room);
    } finally {
      fileBusy = false;
      await renderFileLine();
    }
  };

  const onImportClick = () => {
    if (fileBusy || !roomId() || !actorArchiveEnabled()) return;
    fileInput.click();
  };

  const onFileChosen = async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    const room = roomId();
    if (!file || fileBusy || !room || !actorArchiveEnabled()) return;
    fileBusy = true;
    sayFile("Importo…", "", room);
    await renderFileLine();
    try {
      const result = await importActorArchiveRoomFile({ store: archiveStore(), roomId: room, text: await file.text() });
      sayFile(actorArchiveImportText(result), result.ok ? "ok" : "error", room);
    } catch (error) {
      sayFile(`Importazione non riuscita: ${error?.message || error}`, "error", room);
    } finally {
      fileBusy = false;
      await renderFileLine();
    }
  };

  let saveSceneBusy = false;
  let saveSceneTimer = null;
  const saveSceneChannel = saveSceneButton ? openChannel() : null;
  const onSaveSceneDone = (event) => {
    if (event?.data?.type !== "save-scene-done" || !saveSceneBusy) return;
    saveSceneBusy = false;
    if (saveSceneTimer !== null) host.clearTimeout?.(saveSceneTimer);
    saveSceneTimer = null;
    const result = event.data.result || {};
    if (realignStatusNode) {
      sayOn(realignStatusNode, result.ok === false ? `Salvataggio non riuscito: ${result.error || "errore"}.` : actorSceneSaveText(result),
        result.ok === false ? "error" : "ok");
    }
    void renderFileLine();
  };
  saveSceneChannel?.addEventListener?.("message", onSaveSceneDone);
  const onSaveScene = () => {
    if (saveSceneBusy || !roomId() || !actorArchiveEnabled()) return;
    saveSceneBusy = true;
    if (saveSceneButton) saveSceneButton.disabled = true;
    if (realignStatusNode) sayOn(realignStatusNode, "Salvo i personaggi della scena aperta…");
    notifyDirty("save-scene");
    // No answer (the background of an older version, or closed): the button comes back.
    saveSceneTimer = host.setTimeout?.(() => {
      if (!saveSceneBusy) return;
      saveSceneBusy = false;
      if (realignStatusNode) sayOn(realignStatusNode, "Nessuna risposta dallo sfondo: ricarica la stanza (F5) e riprova.", "error");
      void renderFileLine();
    }, 20000) ?? null;
  };

  const onRealign = () => {
    if (!roomId() || !actorArchiveEnabled()) return;
    notifyDirty("imported");
    if (realignStatusNode) {
      sayOn(realignStatusNode, "Riallineo i personaggi della scena aperta: schede, PF e stato di gioco dal registro e dall'archivio.", "ok");
    }
  };

  const onToggle = () => {
    try {
      if (enabledInput.checked) host.localStorage.setItem(ACTOR_ARCHIVE_FLAG_KEY, "1");
      else host.localStorage.removeItem(ACTOR_ARCHIVE_FLAG_KEY);
    } catch {
      say("Questo browser non lascia salvare l'impostazione.", "error");
      return;
    }
    notifyActorArchiveDirty("sync-now");
    fileMessage = null;
    render();
  };

  const onSave = async () => {
    const url = normalizeActorArchiveUrl(urlInput.value);
    const key = keyInput.value.trim() || readActorArchiveServer()?.key || "";
    if (!urlInput.value.trim() && !keyInput.value.trim() && !readActorArchiveServer()) {
      say("Scrivi l'indirizzo del server e la sua chiave.", "error");
      return;
    }
    if (!url) {
      say("Indirizzo non valido: deve cominciare con https://", "error");
      return;
    }
    if (key.length < ACTOR_ARCHIVE_MIN_KEY_LENGTH) {
      say(`La chiave deve avere almeno ${ACTOR_ARCHIVE_MIN_KEY_LENGTH} caratteri.`, "error");
      return;
    }
    // The key travels in a header: a character a header cannot carry (a typographic quote, a line break copied with
    // it) makes the browser refuse the call before it leaves, and it would look like a server that does not answer.
    const badCharacter = [...key].find((character) => !/[\x21-\x7E]/.test(character));
    if (badCharacter !== undefined) {
      say(`La chiave contiene un carattere che non va (${badCharacter === " " ? "uno spazio" : `«${badCharacter}», codice ${badCharacter.codePointAt(0)}`}): ricopia solo ciò che sta tra gli apici. Non ho salvato.`, "error");
      return;
    }
    saveButton.disabled = true;
    say("Provo il collegamento…");
    const answer = await createActorArchiveSync({ fetch }).ping({ url, key }, { roomId: roomId() });
    saveButton.disabled = false;
    if (!answer.ok) {
      if (!answer.status) console.warn("[actor-archive] prova del collegamento:", answer.error);
      say(answer.status === 401 ? "Il server risponde, ma la chiave non è la sua. Non ho salvato."
        : answer.status ? `Il server risponde ${answer.status} (${answer.error}). Non ho salvato.`
          : `Il server non risponde (${answer.error}): controlla indirizzo, porta e certificato. Non ho salvato.`, "error");
      return;
    }
    if (!writeActorArchiveServer({ url, key })) {
      say("Questo browser non lascia salvare l'impostazione.", "error");
      return;
    }
    keyInput.value = "";
    urlInput.value = url;
    notifyActorArchiveDirty("sync-now");
    render();
    say(enabledInput.checked ? "Collegato e salvato. La sincronizzazione parte adesso." : "Collegato e salvato. Accendi l'archivio per usarlo.", "ok");
  };

  const onStorage = (event) => {
    if (event?.key === ACTOR_ARCHIVE_STATUS_KEY || event?.key === ACTOR_ARCHIVE_FLAG_KEY) render();
  };
  enabledInput.addEventListener("change", onToggle);
  saveButton.addEventListener("click", onSave);
  if (fileControls) {
    exportButton.addEventListener("click", onExport);
    importButton.addEventListener("click", onImportClick);
    fileInput.addEventListener("change", onFileChosen);
  }
  realignButton?.addEventListener("click", onRealign);
  saveSceneButton?.addEventListener("click", onSaveScene);
  host.addEventListener?.("storage", onStorage);
  render();

  return {
    // Lot A6: once the room is known (OBR ready).
    refresh: render,
    dispose() {
      disposed = true;
      enabledInput.removeEventListener("change", onToggle);
      saveButton.removeEventListener("click", onSave);
      if (fileControls) {
        exportButton.removeEventListener("click", onExport);
        importButton.removeEventListener("click", onImportClick);
        fileInput.removeEventListener("change", onFileChosen);
      }
      realignButton?.removeEventListener("click", onRealign);
      saveSceneButton?.removeEventListener("click", onSaveScene);
      saveSceneChannel?.removeEventListener?.("message", onSaveSceneDone);
      saveSceneChannel?.close?.();
      host.removeEventListener?.("storage", onStorage);
    },
  };
}
