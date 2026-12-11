// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the addresses of 5eTools (the archive's data and its images)
// and the 2024 monsters, in the centre's «Fonti», with their «Prova» (moved from the Options' Console attacchi, where
// they were since attacchi dei mostri, fase 3) and a «Salva» of their own: they are this browser's options, written at
// once as the archive's server is. In the VTT the copy of 5eTools comes first (ET-D7 (a)); they stay its fallback.
import { createLocalOptionsStore } from "./options/localOptionsStore.js";
import {
  fiveToolsArchiveIndexUrl, fiveToolsSourceLabel, fiveToolsTokenUrl, normalizeFiveToolsArchiveBase, normalizeFiveToolsImagesBase,
  parseFiveToolsArchiveIndex,
} from "./fiveToolsArchiveCore.js";

const FIELDS = Object.freeze([
  { key: "fiveToolsArchive", label: "Archivio 5eTools", normalize: normalizeFiveToolsArchiveBase },
  { key: "fiveToolsImages", label: "Immagini 5eTools", normalize: normalizeFiveToolsImagesBase },
]);

// The labels of the fields written but not usable: an address that is not https (or a local http) or carries
// credentials would be saved as empty (lot L19), so the save stops and says which.
export function invalidFiveToolsMirrorFields(values = {}) {
  return FIELDS.filter(({ key, normalize }) => {
    const value = String(values[key] ?? "").trim();
    return value && !normalize(value);
  }).map(({ label }) => label);
}

export function mountFiveToolsMirrorPanel(root, {
  store = createLocalOptionsStore(), fetchImpl = (...args) => globalThis.fetch(...args), ImageImpl = globalThis.Image,
  loadSource = () => import("./fiveToolsSource.js").then(({ loadFiveToolsSource }) => loadFiveToolsSource()),
} = {}) {
  const archiveInput = root?.querySelector?.("[data-fivetools-mirror='fiveToolsArchive']");
  const imagesInput = root?.querySelector?.("[data-fivetools-mirror='fiveToolsImages']");
  const rules2024 = root?.querySelector?.("[data-fivetools-mirror='fiveTools2024']");
  const archiveStatus = root?.querySelector?.("[data-fivetools-archive-status]");
  const imagesStatus = root?.querySelector?.("[data-fivetools-images-status]");
  const saveStatus = root?.querySelector?.("[data-fivetools-mirror-status]");
  if (!archiveInput || !imagesInput || !rules2024) return { dispose() {} };
  const setStatus = (node, text, tone = "") => { if (node) { node.textContent = text; node.dataset.tone = tone; } };

  const tools = () => store.readPersisted()?.tools ?? {};
  function fill() {
    const current = tools();
    archiveInput.value = current.fiveToolsArchive || "";
    imagesInput.value = current.fiveToolsImages || "";
    rules2024.checked = current.fiveTools2024 === true;
  }

  async function save() {
    const values = { fiveToolsArchive: archiveInput.value.trim(), fiveToolsImages: imagesInput.value.trim() };
    const invalid = invalidFiveToolsMirrorFields(values);
    if (invalid.length) {
      setStatus(saveStatus, `Indirizzo non valido in «${invalid.join("» e «")}»: serve un indirizzo https completo, senza nome utente né password.`, "error");
      return false;
    }
    try {
      await store.write({ tools: { ...values, fiveTools2024: rules2024.checked } });
      setStatus(saveStatus, "Salvato.", "ok");
      return true;
    } catch (error) {
      setStatus(saveStatus, `Salvataggio non riuscito: ${error?.message || error}`, "error");
      return false;
    }
  }

  // Prova: reads the archive's index at the address written, says how many books it holds.
  async function testArchive() {
    const url = fiveToolsArchiveIndexUrl(archiveInput.value);
    if (!url) { setStatus(archiveStatus, "Indirizzo non valido: serve un indirizzo https della cartella dei dati.", "error"); return; }
    setStatus(archiveStatus, "Leggo l'indice dell'archivio…");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetchImpl(url, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`l'archivio risponde ${response.status}`);
      const books = parseFiveToolsArchiveIndex(await response.json());
      if (!books.length) throw new Error("all'indirizzo non c'è un indice di bestiari di 5eTools");
      setStatus(archiveStatus, `Archivio raggiungibile: ${books.length} libri, ${books.filter((book) => !book.disabled).length} delle regole 2014. Premi Salva.`, "ok");
    } catch (error) {
      setStatus(archiveStatus, `Archivio non raggiungibile: ${error?.name === "AbortError" ? "nessuna risposta in 15 secondi" : error?.message || error}.`, "error");
    } finally {
      clearTimeout(timer);
    }
  }

  // Prova: loads one token image from the folder written (the Goblin of the Monster Manual).
  async function testImages() {
    const url = fiveToolsTokenUrl(imagesInput.value, "bestiary/tokens/MM/Goblin.webp");
    if (!url) { setStatus(imagesStatus, "Indirizzo non valido: serve un indirizzo https della cartella delle immagini.", "error"); return; }
    setStatus(imagesStatus, "Carico un'immagine di prova…");
    const image = new ImageImpl();
    const loaded = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 15000);
      image.onload = () => { clearTimeout(timer); resolve(true); };
      image.onerror = () => { clearTimeout(timer); resolve(false); };
      image.src = url;
    });
    if (loaded) setStatus(imagesStatus, `Immagini raggiungibili (Goblin, ${image.naturalWidth}×${image.naturalHeight}). Premi Salva.`, "ok");
    else setStatus(imagesStatus, "Immagini non raggiungibili: all'indirizzo non c'è bestiary/tokens/MM/Goblin.webp.", "error");
  }

  const onClick = (event) => {
    const action = event.target?.closest?.("[data-action]")?.dataset.action;
    if (action === "test-fivetools-archive") void testArchive();
    if (action === "test-fivetools-images") void testImages();
    if (action === "fivetools-mirrors-save") void save();
  };
  root.addEventListener("click", onClick);
  fill();
  // ET-3 of the VTT: the copy in use, said where the addresses are; read again when the centre says it changed (DG-3).
  const sayCopy = () => Promise.resolve().then(loadSource).then((source) => {
    if (!source) return;
    for (const node of [archiveStatus, imagesStatus]) setStatus(node, `In uso: ${fiveToolsSourceLabel(source)}.`, "ok");
  }).catch((error) => console.warn("[data-center] 5eTools:", error?.message || error));
  void sayCopy();
  return {
    save,
    refresh: () => { fill(); return sayCopy(); },
    dispose() { root.removeEventListener("click", onClick); },
  };
}
