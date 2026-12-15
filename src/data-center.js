// DG-2 of the VTT (its docs/STUDIO_DATI_DI_GIOCO.md): the page of the centre «Dati». It mounts the components that were
// in the Options (the archive of the actors, the library, the addresses of 5eTools, the transfer of Take Initiative's
// data), in the sheet (the books of 5eTools) and in the Enciclopedia (the private packs), each in its section; since
// DG-3 the VTT's copy of 5eTools, which was in the VTT's portal. No datum changes place: the components keep their
// stores. For the GM.
import { bindPanelTabs } from "./panelTabs.js";
import OBR from "@owlbear-rodeo/sdk";
import { fiveToolsCopyManager, platformName } from "#platform";
import { DATA_CENTER_SECTIONS, closeDataCenter } from "./dataCenterPopover.js";

const root = document.getElementById("data-center-app");
const disposers = [];

export function dataCenterSectionOf(search = "") {
  const wanted = new URLSearchParams(search).get("sezione") || "";
  return DATA_CENTER_SECTIONS.includes(wanted) ? wanted : "fonti";
}

let booksPanel = null;
async function mountBooks() {
  if (booksPanel) return booksPanel.refresh?.();
  const container = root?.querySelector("[data-books]");
  if (!container) return null;
  const [{ createFiveToolsArchivePanel }, { createLocalOptionsStore }, { fiveToolsBase, fiveToolsFallbackBases, loadFiveToolsSource }] = await Promise.all([
    import("./fiveToolsArchivePanel.js"), import("./options/localOptionsStore.js"), import("./fiveToolsSource.js"),
  ]);
  const options = createLocalOptionsStore();
  const option = (key) => { try { return options.readPersisted()?.tools?.[key] || ""; } catch { return ""; } };
  booksPanel = createFiveToolsArchivePanel({
    container,
    readBase: () => fiveToolsBase("archive", option("fiveToolsArchive")),
    readFallbackBase: () => fiveToolsFallbackBases("archive", option("fiveToolsArchive")),
    allow2024: () => option("fiveTools2024") === true,
  });
  await loadFiveToolsSource().catch(() => null);
  return booksPanel.refresh();
}

// DG-3: a new copy of the VTT's server (a first copy, an update): the books and the line of the addresses read it again.
let mirrorPanel = null;
async function copyChanged() {
  const { forgetFiveToolsSource, loadFiveToolsSource } = await import("./fiveToolsSource.js");
  forgetFiveToolsSource();
  await loadFiveToolsSource().catch(() => null);
  mirrorPanel?.refresh?.();
  if (booksPanel) await booksPanel.refresh?.();
}

let packsPanel = null;
async function mountPacks() {
  if (packsPanel) return packsPanel.refresh();
  const { mountPrivatePackPanel } = await import("./privatePackPanel.js");
  packsPanel = mountPrivatePackPanel(root?.querySelector("[data-packs]"));
  return packsPanel.refresh();
}

// DG-4b: the monsters' models of the GM's library.
let monstersPanel = null;
async function mountMonsters() {
  if (monstersPanel) return monstersPanel.refresh();
  const { mountMonsterModelPanel } = await import("./monsterModelPanel.js");
  monstersPanel = mountMonsterModelPanel(root?.querySelector("[data-monster-models]"));
  disposers.push(monstersPanel);
  return monstersPanel.refresh();
}

function showSection(section) {
  root.querySelector(".options-scroll").scrollTop = 0;
  if (section === "manuali") void mountPacks().catch((error) => console.warn("[data-center] manuali:", error?.message || error));
  if (section === "mostri") void mountMonsters().catch((error) => console.warn("[data-center] mostri:", error?.message || error));
  if (section === "bestiari") void mountBooks().catch((error) => console.warn("[data-center] bestiari:", error?.message || error));
}

function mountPanels() {
  for (const node of root.querySelectorAll("[data-platform-only]")) node.hidden = node.dataset.platformOnly !== platformName;
  // DG-3 of the VTT: the copy of 5eTools of the VTT's server, where the platform has it.
  const copyManager = fiveToolsCopyManager();
  if (copyManager) {
    import("./fiveToolsCopyPanel.js").then(({ mountFiveToolsCopyPanel }) => {
      const panel = mountFiveToolsCopyPanel(root, { manager: copyManager, onCopyChanged: () => void copyChanged() });
      disposers.push(panel);
      void panel.refresh();
    }, (error) => console.warn("[data-center] copia di 5eTools:", error?.message || error));
  }
  import("./fiveToolsMirrorPanel.js").then(({ mountFiveToolsMirrorPanel }) => {
    mirrorPanel = mountFiveToolsMirrorPanel(root);
    disposers.push(mirrorPanel);
  }, (error) => console.warn("[data-center] 5eTools:", error?.message || error));
  import("./actorArchivePanel.js").then(({ mountActorArchivePanel }) => {
    const panel = mountActorArchivePanel(root, {
      getRoomId: () => OBR.room.id,
      getSceneItems: async () => (await OBR.scene.isReady()) ? OBR.scene.items.getItems() : [],
      mergeIdentities: (args) => import("./actorIdentityMerge.js").then(({ mergeActorIdentities }) => mergeActorIdentities(args)),
    });
    disposers.push(panel);
    panel.refresh?.();
  }, (error) => console.warn("[data-center] archivio degli attori:", error?.message || error));
  import("./contentLibraryPanel.js").then(({ mountContentLibraryPanel }) => {
    disposers.push(mountContentLibraryPanel(root));
  }, (error) => console.warn("[data-center] libreria:", error?.message || error));
  import("./campaignTransferPanel.js").then(({ mountCampaignTransferPanel }) => {
    disposers.push(mountCampaignTransferPanel(root, { notifyError: (message) => OBR.notification.show(message, "ERROR").catch(() => {}) }));
  }, (error) => console.warn("[data-center] trasferimento:", error?.message || error));
}

if (root) {
  root.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="close"]')) void closeDataCenter();
  });
  OBR.onReady(async () => {
    const role = await OBR.player.getRole().catch(() => "");
    if (role !== "GM") { void closeDataCenter(); return; }
    mountPanels();
    const tabs = [...root.querySelectorAll("[data-section-tab]")];
    const select = bindPanelTabs(root.querySelector(".data-tabs"),
      tabs.map(tab => [tab, root.querySelector(`[data-section="${tab.dataset.sectionTab}"]`)]),
      index => showSection(tabs[index].dataset.sectionTab));
    select(tabs.findIndex(tab => tab.dataset.sectionTab === dataCenterSectionOf(location.search)));
  });
  window.addEventListener("pagehide", () => {
    for (const panel of disposers) panel?.dispose?.();
  });
}
