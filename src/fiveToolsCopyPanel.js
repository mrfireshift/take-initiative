// DG-3 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md, DG-D5 (b)): the copy of 5eTools of the VTT's server in Dati →
// Fonti. Its source, version, date, last check and its error, «Aggiorna ora», and the source written here (it was the
// portal's line, ET-2 of the VTT's docs/STUDIO_5ETOOLS_LOCALE.md). Only where the platform offers the copy
// (fiveToolsCopyManager of #platform): the GM's window of the VTT. On Owlbear the card stays hidden.

// The state as the host gives it (contract 1.28, FiveToolsState): { source, scope, copy, checkedAt, error, running,
// progress }.
const day = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("it-IT", { day: "numeric", month: "numeric", year: "numeric" });
};
const megabytes = (bytes) => `${(bytes / 1048576).toLocaleString("it-IT", { maximumFractionDigits: bytes < 10 * 1048576 ? 1 : 0 })} MB`;

// The line under the title: few words.
export function fiveToolsCopyLine(state) {
  if (state.running) {
    const progress = state.progress;
    return progress && progress.total ? `Aggiornamento… ${progress.done}/${progress.total}` : "Controllo…";
  }
  if (!state.source) return "Da impostare";
  if (state.error) return state.copy ? `Copia del ${day(state.copy.updatedAt)}, ultimo controllo non riuscito` : "Copia non riuscita";
  if (!state.copy) return "Nessuna copia";
  return `Copia del ${day(state.copy.updatedAt)}`;
}

// The facts of the copy, under the line.
export function fiveToolsCopyFacts(state) {
  const facts = [];
  if (state.source) facts.push(`Fonte: ${state.source.data} · ${state.source.images}`);
  const copy = state.copy;
  if (copy) {
    facts.push(`Versione ${copy.dataVersion.slice(0, 7)} · ${copy.imagesVersion.slice(0, 7)}`);
    facts.push(`${copy.files.toLocaleString("it-IT")} file, ${megabytes(copy.bytes)}`);
    // Which books the copy keeps: all, or only those added in Take Initiative (the copy follows them).
    if (state.scope === "books") facts.push(copy.books.length ? `Solo i libri aggiunti: ${copy.books.join(", ")}` : "Solo i libri aggiunti, per ora nessuno");
    else facts.push("Tutti i libri");
  }
  if (state.checkedAt) {
    const at = new Date(state.checkedAt);
    if (!Number.isNaN(at.getTime())) facts.push(`Controllata il ${day(state.checkedAt)} alle ${at.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}`);
  }
  return facts;
}

// A repository as the GM writes it: owner/name, or its address on GitHub.
export function repoOfInput(value) {
  const trimmed = String(value ?? "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(trimmed) && !trimmed.split("/").some((part) => part === "." || part === "..") ? trimmed : null;
}

// A server's reason as a sentence: capital letter, final stop.
const sentence = (text) => {
  const value = String(text || "").trim();
  if (!value) return "";
  const capital = value[0].toUpperCase() + value.slice(1);
  return /[.!?…]$/.test(capital) ? capital : `${capital}.`;
};

const REFRESH_MS = 1500;

// onCopyChanged: the copy is not the one the page last read (a first copy, an update): the page reads it again.
export function mountFiveToolsCopyPanel(root, { manager, timers = globalThis, onCopyChanged = () => {} } = {}) {
  const card = root?.querySelector("[data-fivetools-copy-card]");
  if (!card || !manager) return { refresh: async () => null, dispose() {} };
  const $ = (selector) => card.querySelector(selector);
  const line = $("[data-fivetools-copy-line]");
  const facts = $("[data-fivetools-copy-facts]");
  const problem = $("[data-fivetools-copy-error]");
  const form = $("[data-fivetools-copy-form]");
  const actions = $("[data-fivetools-copy-actions]");
  const dataInput = $('[data-fivetools-copy-input="data"]');
  const imagesInput = $('[data-fivetools-copy-input="images"]');
  // «Tutti i libri» or «Solo quelli aggiunti»: written with the source (fonte.json's «ambito»); a host that does not
  // know it keeps the server's default.
  const scopeInput = $('[data-fivetools-copy-input="scope"]');
  let state = null;
  let editing = false;
  let busy = false;
  let message = "";
  let timer = null;
  let disposed = false;
  let seenCopy;
  const copyKey = (value) => (value?.copy ? `${value.copy.dataVersion}:${value.copy.imagesVersion}:${value.copy.updatedAt}` : "");
  const noteCopy = () => {
    const key = copyKey(state);
    if (seenCopy !== undefined && key !== seenCopy) onCopyChanged(state);
    seenCopy = key;
  };

  function render() {
    if (!state) { card.hidden = true; return; }
    card.hidden = false;
    if (line) line.textContent = fiveToolsCopyLine(state);
    facts?.replaceChildren(...fiveToolsCopyFacts(state).map((fact) => {
      const item = card.ownerDocument.createElement("li");
      item.textContent = fact;
      return item;
    }));
    const shown = message || (state.error && !state.running ? sentence(state.error) : "");
    if (problem) { problem.textContent = shown; problem.hidden = !shown; }
    const showForm = editing || !state.source;
    if (form) form.hidden = !showForm;
    if (actions) actions.hidden = showForm;
    for (const button of card.querySelectorAll("[data-action^='fivetools-copy-']")) {
      const action = button.dataset.action;
      button.disabled = busy || (state.running && (action === "fivetools-copy-update" || action === "fivetools-copy-edit"));
      if (action === "fivetools-copy-update") button.textContent = state.running ? "Aggiorno…" : "Aggiorna ora";
      if (action === "fivetools-copy-save") button.textContent = busy ? "Salvo…" : "Salva";
      if (action === "fivetools-copy-cancel") button.hidden = !state.source;
    }
    // While a check runs, its progress.
    if (state.running && !timer && !disposed) timer = timers.setTimeout(() => { timer = null; void refresh(); }, REFRESH_MS);
  }

  async function refresh() {
    try { state = await manager.state(); } catch { state = null; }
    if (state) noteCopy();
    if (!disposed) render();
    return state;
  }

  async function work(run) {
    busy = true;
    message = "";
    render();
    try {
      state = await run();
      noteCopy();
      return true;
    } catch (error) {
      message = sentence(error?.message) || "Il server non risponde.";
      return false;
    } finally {
      busy = false;
      if (!disposed) render();
    }
  }

  async function save() {
    const data = repoOfInput(dataInput?.value), images = repoOfInput(imagesInput?.value);
    if (!data || !images) { message = "Scrivi i due repository come proprietario/nome."; render(); return false; }
    const scope = scopeInput ? (scopeInput.value === "books" ? "books" : "all") : null;
    const done = await work(() => manager.setSource({ data, images, branch: state?.source?.branch || "main", ...(scope ? { scope } : {}) }));
    if (done) { editing = false; render(); }
    return done;
  }

  function edit() {
    if (dataInput) dataInput.value = state?.source?.data || "";
    if (imagesInput) imagesInput.value = state?.source?.images || "";
    if (scopeInput) scopeInput.value = state?.scope === "books" ? "books" : "all";
    editing = true;
    message = "";
    render();
  }

  const onClick = (event) => {
    const action = event.target?.closest?.("[data-action^='fivetools-copy-']")?.dataset.action;
    if (action === "fivetools-copy-update") void work(() => manager.update());
    else if (action === "fivetools-copy-edit") edit();
    else if (action === "fivetools-copy-cancel") { editing = false; message = ""; render(); }
    // «Salva» is the form's submit button: onSubmit saves.
  };
  const onSubmit = (event) => { event.preventDefault(); void save(); };
  card.addEventListener("click", onClick);
  form?.addEventListener("submit", onSubmit);
  return {
    refresh,
    update: () => work(() => manager.update()),
    save,
    edit,
    dispose() {
      disposed = true;
      if (timer) timers.clearTimeout(timer);
      card.removeEventListener("click", onClick);
      form?.removeEventListener("submit", onSubmit);
    },
  };
}
