import { bearing } from "./catalogueWindEscape.js";

// The table resolves 3d6 and the random bearing. Blanks have no default:
// Apply (or the reminder's Superato) confirms only the values actually given.
export function windControls(parent, targetId) {
  if (!parent) return;
  const previous = parent.querySelector("[data-wind-escape]");
  if (previous?.dataset.windEscape === targetId) return;
  previous?.remove();
  if (!targetId) return;
  const doc = parent.ownerDocument;
  const row = doc.createElement("div");
  row.dataset.windEscape = targetId;
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;font-size:11px;margin:6px 0";
  const title = doc.createElement("span");
  title.style.flexBasis = "100%";
  title.textContent = "Espulsione facoltativa del ritratto · la pedina resta sulla casella";
  row.append(title);
  function input(key, label, min, max, placeholder) {
    const field = doc.createElement("label");
    field.style.cssText = "display:flex;gap:4px;align-items:center";
    field.textContent = label;
    const element = doc.createElement("input");
    element.type = "number";
    element.inputMode = "numeric";
    element.dataset.windField = key;
    element.placeholder = placeholder;
    element.min = String(min);
    element.max = String(max);
    element.step = "1";
    element.style.cssText = "width:66px;max-width:66px;height:26px;padding:2px 3px";
    field.append(element);
    row.append(field);
  }
  input("total", "3d6", 3, 18, "3–18");
  input("degrees", "Gradi (N 0°, E 90°)", 0, 359, "0–359");
  parent.append(row);
}

export function readWind(parent, targetId) {
  const box = parent?.querySelector("[data-wind-escape]");
  if (!targetId || box?.dataset.windEscape !== targetId) return;
  const field = name => box.querySelector('[data-wind-field="' + name + '"]')?.valueAsNumber;
  const choice = { targetId, total:field("total"), degrees:field("degrees") };
  if (bearing(choice)) return choice;
}
