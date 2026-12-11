// La libreria dei contenuti (docs/STUDIO_LIBRERIA_CONTENUTI.md), lotto L5: the switch «Libreria» in the Options and the
// line that says how the last round went. The round itself is the GM's background's (contentLibrarySyncRuntime.js):
// this panel only turns it on or off in this browser and asks it to start.
import { readActorArchiveServer } from "./actorArchiveConfig.js";
import { actorArchiveExternalServerAllowed } from "./actorArchiveStore.js";
import {
  CONTENT_LIBRARY_FLAG_KEY,
  CONTENT_LIBRARY_STATUS_KEY,
  contentLibraryEnabled,
  notifyContentLibraryDirty,
  readContentLibraryStatus,
} from "./contentLibraryCore.js";

function timeLabel(at) {
  const date = new Date(Number(at) || 0);
  return Number(at) > 0 ? date.toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "";
}

// The status line: off, waiting for the server, or the last round.
export function contentLibraryStatusText({ enabled, server, status }) {
  if (!enabled) return "Spenta: gli statblock restano solo in questo browser.";
  if (!server) return "Imposta qui sopra indirizzo e chiave del server dell'archivio.";
  if (!status?.at) return "Accesa: il primo allineamento parte tra un attimo.";
  const when = timeLabel(status.at);
  if (!status.ok) return `Non allineata (${when}): ${status.error || "errore"}`;
  const count = Number(status.statblocks) || 0;
  const pending = Number(status.pending) || 0;
  return `Allineata alle ${when}: ${count === 1 ? "1 statblock" : `${count} statblock`} nella libreria${pending ? `, ${pending} ancora da mandare` : ""}.`;
}

export function mountContentLibraryPanel(root, { host = globalThis } = {}) {
  const enabledInput = root?.querySelector?.("[data-content-library-enabled]");
  const statusNode = root?.querySelector?.("[data-content-library-status]");
  if (!enabledInput || !statusNode) return { dispose() {} };
  // DG-0 of the VTT (docs/STUDIO_DATI_DI_GIOCO.md): where no outside server is used, the library has nothing to do (its
  // stat blocks already live in the VTT's server memory), and its card leaves.
  const card = enabledInput.closest?.("[data-content-library-card]");
  if (card) card.hidden = !actorArchiveExternalServerAllowed();

  function render() {
    const enabled = contentLibraryEnabled(host.localStorage);
    enabledInput.checked = enabled;
    statusNode.textContent = contentLibraryStatusText({ enabled, server: readActorArchiveServer(), status: readContentLibraryStatus(host.localStorage) });
  }

  const onChange = () => {
    try {
      if (enabledInput.checked) host.localStorage.setItem(CONTENT_LIBRARY_FLAG_KEY, "1");
      else host.localStorage.removeItem(CONTENT_LIBRARY_FLAG_KEY);
    } catch {}
    notifyContentLibraryDirty("sync-now");
    render();
  };
  const onStorage = (event) => {
    if (!event?.key || event.key === CONTENT_LIBRARY_STATUS_KEY || event.key === CONTENT_LIBRARY_FLAG_KEY || /actor-archive\/server$/.test(event.key)) render();
  };
  // «Salva e prova» of the archive writes the server in this same page, where no storage event comes.
  const saveButton = root.querySelector?.('[data-action="actor-archive-save"]');
  const onSave = () => setTimeout(render, 600);
  enabledInput.addEventListener("change", onChange);
  saveButton?.addEventListener?.("click", onSave);
  host.addEventListener?.("storage", onStorage);
  render();

  return {
    refresh: render,
    dispose() {
      enabledInput.removeEventListener("change", onChange);
      saveButton?.removeEventListener?.("click", onSave);
      host.removeEventListener?.("storage", onStorage);
    },
  };
}
