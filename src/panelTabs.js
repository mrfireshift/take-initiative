// Static panels stay mounted while hidden so search, drafts and scroll positions survive.
export function bindPanelTabs(list, entries, activate) {
  function select(index) {
    entries.forEach(([tab, panel], i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute("aria-selected", String(i === index));
      panel.hidden = i !== index;
    });
    activate(index);
  }
  entries.forEach(([tab, panel], index) => {
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => select(index));
  });
  list.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const i = entries.findIndex(([tab]) => tab === event.target);
    if (i < 0) return;
    const last = entries.length - 1;
    const next = { ArrowLeft: i ? i - 1 : last, ArrowRight: i === last ? 0 : i + 1, Home: 0, End: last }[event.key];
    if (!entries[next]) return;
    event.preventDefault();
    entries[next][0].focus();
    select(next);
  });
  return select;
}
