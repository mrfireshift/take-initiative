// The question of sourceFollowHost.js: a button for each object or creature the spell may follow.
import OBR from "@owlbear-rodeo/sdk";
import { SOURCE_FOLLOW_POPOVER_ID, SOURCE_SPELLS, attachSource, isCarrier, sourceZoneOf } from "./sourceFollowCore.js";

const box = document.getElementById("source-follow");
const query = new URLSearchParams(location.search);
const close = () => OBR.popover.close(SOURCE_FOLLOW_POPOVER_ID).catch(() => {});
const element = (tag, text = "", className = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};

async function follow(zoneId, carrierId) {
  for (const button of box.querySelectorAll("button")) button.disabled = true;
  try {
    const [carrier] = await OBR.scene.items.getItems([carrierId]);
    if (carrier && await OBR.player.getRole() === "GM") {
      await OBR.scene.items.updateItems([zoneId], ([root]) => { if (root && sourceZoneOf(root) && isCarrier(carrier, root)) attachSource(root, carrier); });
    }
  } catch (error) {
    console.warn("[source-follow]", error?.message || error);
    await OBR.notification.show("Non collegata. Riprova dalla scheda dell'incantatore.", "WARNING").catch(() => {});
  }
  await close();
}

async function render() {
  const zoneId = query.get("zone") || "";
  const ids = (query.get("carriers") || "").split(",").filter(Boolean);
  const [[root], carriers] = await Promise.all([OBR.scene.items.getItems([zoneId]), OBR.scene.items.getItems(ids)]);
  const zone = sourceZoneOf(root);
  const rows = ids.map((id) => carriers.find((item) => item.id === id)).filter((item) => item && isCarrier(item, root));
  if (!zone || !rows.length) return close();
  const head = element("div", "", "reaction-prompt-head");
  const stay = element("button", "Resta ferma", "reaction-prompt-button");
  stay.type = "button";
  stay.addEventListener("click", close);
  head.append(element("span", `${SOURCE_SPELLS[zone.spellId]} segue…`, "cost-tag reaction-prompt-tag"), element("span", "", "reaction-prompt-why"), stay);
  const list = element("div", "", "reaction-list");
  for (const item of rows) {
    const name = String(item.text?.plainText || item.name || "").trim() || "Oggetto";
    const row = element("div", "", "reaction-prompt-row");
    const body = element("div", "", "reaction-prompt-body");
    const use = element("button", "Segui", "reaction-prompt-button reaction-prompt-use");
    use.type = "button";
    use.setAttribute("aria-label", `Segui ${name}`);
    use.addEventListener("click", () => void follow(zoneId, item.id));
    body.append(element("span", name, "reaction-prompt-text"));
    row.append(body, use);
    list.append(row);
  }
  box.replaceChildren(head, list);
}

document.addEventListener("keydown", (event) => { if (event.key === "Escape") void close(); });
OBR.onReady(() => void render().catch(close));
