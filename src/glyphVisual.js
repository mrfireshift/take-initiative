// The glyph itself has no visible state. The table decides when the trap fires.
// This control only selects a visual for the confirmed trigger. It never deals damage.
const modes = [
  ["", "Nessun innesco visibile"], ["fire","Fuoco"], ["acid","Acido"], ["ice","Freddo"],
  ["shock","Fulmine"], ["peal","Tuono"], ["stored","Magia custodita"],
];
export function glyphControls(document, root, selection, onChange, release) {
  const parent = root.querySelector?.("#spell-unified-slot")?.parentElement;
  if (!parent) return;
  const label = document.createElement("label");
  label.textContent = "Innesco confermato dal GM";
  const select = document.createElement("select");
  select.id = "glyph-visual";
  for (const [value,name] of modes) {
    const option = document.createElement("option");
    option.textContent = name;
    option.value = value;
    select.append(option);
  }
  select.value = selection;
  select.onchange = () => onChange(select.value);
  label.append(select);
  parent.after(label);
  if (selection !== "stored") return;
  const button = document.createElement("button");
  button.type = "button";
  button.id = "glyph-release";
  button.textContent = "Libera sull’intruso selezionato e scegli magia";
  button.onclick = async () => {
    button.disabled = true;
    try { await release(); }
    catch (error) { button.textContent = error.message; button.disabled = false; }
  };
  label.after(button);
  // Never apply the explosive-runes damage for a stored spell.
  for (const b of root.querySelectorAll(".unified-primary-button:not(.unified-placement-action)")) b.disabled = true;
}
