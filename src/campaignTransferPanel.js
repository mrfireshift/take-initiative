// Lot F3-5 and F3-6 of the VTT (its docs/PIANO_FASE_3.md): Take Initiative's data to a file and back, the same in the two
// versions; the file is downloaded by this page. Moved by DG-2 (docs/STUDIO_DATI_DI_GIOCO.md) from the Options'
// Manutenzione to the centre's «Trasferimento»: the code is the one that was in options-modal.js.
export function mountCampaignTransferPanel(root, { notifyError = async () => {} } = {}) {
  const exportButton = root?.querySelector?.('[data-action="export-campaign-data"]');
  const exportStatus = root?.querySelector?.("[data-campaign-export-status]");
  const importPlan = root?.querySelector?.("[data-campaign-import-plan]");
  const importStatus = root?.querySelector?.("[data-campaign-import-status]");
  const importFile = root?.querySelector?.("[data-campaign-import-file]");
  const importButtons = {
    choose: root?.querySelector?.('[data-action="campaign-import-choose"]'),
    cancel: root?.querySelector?.('[data-action="campaign-import-cancel"]'),
    apply: root?.querySelector?.('[data-action="campaign-import-apply"]'),
  };
  if (!exportButton || !importFile) return { dispose() {} };
  let exporting = false;
  let importing = false;
  let prepared = null;

  function downloadJson(name, json) {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const anchor = root.ownerDocument.createElement("a");
    anchor.href = url;
    anchor.download = name;
    root.ownerDocument.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportData() {
    if (exporting) return;
    exporting = true;
    exportButton.disabled = true;
    if (exportStatus) { exportStatus.dataset.tone = ""; exportStatus.textContent = "Esportazione in corso…"; }
    try {
      const { exportCampaignData } = await import("./campaignTransfer.js");
      const { campaignCountsText } = await import("./campaignTransferCore.js");
      const file = await exportCampaignData();
      downloadJson(file.name, file.json);
      const size = file.json.length >= 1048576 ? `${(file.json.length / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.json.length / 1024))} KB`;
      if (exportStatus) { exportStatus.dataset.tone = "ok"; exportStatus.textContent = `Esportato ${file.name} (${size}): ${campaignCountsText(file.counts)}.`; }
    } catch (error) {
      const message = `Esportazione non riuscita: ${error?.message || error}`;
      if (exportStatus) { exportStatus.dataset.tone = "error"; exportStatus.textContent = message; }
      await notifyError(message);
    } finally {
      exporting = false;
      exportButton.disabled = false;
    }
  }

  function show({ lines = [], status = "", tone = "", ready = false } = {}) {
    if (importPlan) {
      importPlan.replaceChildren(...lines.map((line) => {
        const item = root.ownerDocument.createElement("li");
        item.textContent = line;
        return item;
      }));
      importPlan.hidden = !lines.length;
    }
    if (importStatus) { importStatus.dataset.tone = tone; importStatus.textContent = status; }
    if (importButtons.choose) { importButtons.choose.hidden = ready; importButtons.choose.disabled = importing; }
    if (importButtons.cancel) { importButtons.cancel.hidden = !ready; importButtons.cancel.disabled = importing; }
    if (importButtons.apply) { importButtons.apply.hidden = !ready; importButtons.apply.disabled = importing; }
  }

  // The file chosen: read, planned, shown. Nothing is written yet.
  async function plan(file) {
    if (!file || importing) return;
    importing = true;
    prepared = null;
    show({ status: `Lettura di ${file.name}…` });
    try {
      const { prepareCampaignImport } = await import("./campaignImport.js");
      const next = await prepareCampaignImport({ text: await file.text() });
      importing = false;
      if (!next.ok) { show({ status: next.error, tone: "error" }); return; }
      if (!next.plan.writesSomething) { show({ lines: next.lines, status: "Niente da importare.", tone: "ok" }); return; }
      prepared = next;
      show({ lines: next.lines, status: "«Importa» scarica prima i dati di adesso, poi scrive.", ready: true });
    } catch (error) {
      importing = false;
      show({ status: `Lettura non riuscita: ${error?.message || error}`, tone: "error" });
    }
  }

  // The plan confirmed: the data as they are now downloaded first, then the writes.
  async function apply() {
    const current = prepared;
    if (!current || importing) return;
    importing = true;
    show({ lines: current.lines, status: "Importazione in corso…", ready: true });
    try {
      downloadJson(current.safety.name, current.safety.json);
      const { applyCampaignImport } = await import("./campaignImport.js");
      const result = await applyCampaignImport(current);
      prepared = null;
      importing = false;
      const count = (value, one, many) => `${value} ${value === 1 ? one : many}`;
      const parts = [count(result.room, "registro della stanza", "registri della stanza"), count(result.local, "chiave del browser", "chiavi del browser"), `${result.records} record`];
      if (result.archive?.ok) parts.push(count(result.archive.actors + result.archive.hpOnly + result.archive.cards, "voce dell'archivio degli attori", "voci dell'archivio degli attori"));
      if (result.library) parts.push(count(result.library, "elemento della libreria", "elementi della libreria"));
      show({ status: `Importato: ${parts.join(", ")}. I dati di prima sono in ${current.safety.name}. Ricarica la stanza.`, tone: "ok" });
    } catch (error) {
      importing = false;
      const message = `Importazione non riuscita: ${error?.message || error}`;
      show({ lines: current.lines, status: message, tone: "error", ready: true });
      await notifyError(message);
    }
  }

  const onFile = () => {
    const file = importFile.files?.[0];
    importFile.value = "";
    void plan(file);
  };
  const onClick = (event) => {
    const action = event.target?.closest?.("[data-action]")?.dataset.action;
    if (action === "export-campaign-data") void exportData();
    if (action === "campaign-import-choose") importFile.click();
    if (action === "campaign-import-cancel") { prepared = null; show(); }
    if (action === "campaign-import-apply") void apply();
  };
  importFile.addEventListener("change", onFile);
  root.addEventListener("click", onClick);
  return {
    dispose() {
      importFile.removeEventListener("change", onFile);
      root.removeEventListener("click", onClick);
    },
  };
}
