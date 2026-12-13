// UR-10 of the VTT (docs/STUDIO_REVISIONE_UI.md, UR-D4 (a)): the token menu's «Boss ›» and «Aure ›», pages inside the
// menu as «Fazione ›». The page asks the menu's background page (contextMenu.js) with a local message: the actions stay
// there, with the initiative state they touch.
import OBR from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import { CTX_LIST_CHANNEL, ctxListRows } from "./ctxListCore.js";

const META_KEY = `${ID}/meta`;
const menu = new URLSearchParams(location.search).get("menu") || "";

function applyTheme(theme) {
  const text = theme?.text?.primary ?? (theme?.mode === "DARK" ? "#fff" : "#111");
  const root = document.documentElement.style;
  root.setProperty("--obrt-text", text);
  root.setProperty("--obrt-hover", theme?.mode === "DARK" ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)");
  document.body.style.color = text;
}

function closeContextMenuSoon() {
  Promise.resolve().then(() => { void OBR.player.deselect().catch(() => {}); });
  setTimeout(() => { void OBR.player.deselect().catch(() => {}); }, 20);
}

async function render() {
  const ids = await OBR.player.getSelection().catch(() => []) || [];
  const items = ids.length ? await OBR.scene.items.getItems(ids).catch(() => []) : [];
  const list = document.getElementById("rows");
  list.replaceChildren();
  for (const row of ctxListRows(menu, items.map((item) => item?.metadata?.[META_KEY] || {}))) {
    const li = document.createElement("li");
    li.textContent = row.label;
    if (row.trailing) {
      const trailing = document.createElement("span");
      trailing.className = "trailing";
      trailing.textContent = row.trailing;
      li.append(trailing);
    }
    if (row.disabled) li.setAttribute("aria-disabled", "true");
    else li.addEventListener("click", () => {
      void OBR.broadcast.sendMessage(CTX_LIST_CHANNEL, { menu, value: row.value, ids }, { destination: "LOCAL" }).catch(() => {});
      closeContextMenuSoon();
    });
    list.append(li);
  }
}

OBR.onReady(async () => {
  if (!OBR.isAvailable) return;
  try {
    applyTheme(await OBR.theme.getTheme());
    OBR.theme.onChange(applyTheme);
  } catch {}
  await render();
  window.addEventListener("keydown", (event) => { if (event.key === "Escape") closeContextMenuSoon(); });
});
