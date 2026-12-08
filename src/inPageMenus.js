// MN-3 of the VTT's docs/STUDIO_MENU.md (MN-D2 (a)): how a menu a page draws closes, the same in every page and on
// both platforms. A page is a window of its own (an iframe, in Owlbear and in the VTT): a press outside it never
// reaches the page, but takes its focus away, so the page's blur closes its menus too.
// - A press in the page outside the menu and its button closes it; a press on another menu's button closes it before
//   that one opens: one open at a time.
// - Escape closes the open menu, with the focus back on its button (`close({ focus: true })`), before the page's own
//   keys see it: the console or the window under it stays.
// - The page losing the focus (a click in the VTT, in Owlbear or in another window of Take Initiative) closes it.
// A page registers each menu once: `isOpen()`, `close(options)` (the page's own setter), `inside` (the elements or the
// selectors, read at each press, that are the menu and its button). A document without a window (the tests' fakes)
// registers nothing.
const pages = new WeakMap();

function listenIn(doc, win, menus) {
  const open = () => [...menus].filter((menu) => menu.isOpen());
  doc.addEventListener("pointerdown", (event) => {
    for (const menu of open()) if (!menu.contains(event.target)) menu.close();
  }, true);
  win.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const shown = open();
    if (!shown.length) return;
    event.preventDefault?.();
    event.stopPropagation?.();
    for (const menu of shown) menu.close({ focus: true });
  }, true);
  win.addEventListener("blur", () => { for (const menu of open()) menu.close(); });
}

export function registerInPageMenu({ isOpen, close, inside, doc = globalThis.document }) {
  const win = doc?.defaultView;
  if (!win?.addEventListener || !doc.addEventListener) return () => {};
  let menus = pages.get(doc);
  if (!menus) {
    menus = new Set();
    pages.set(doc, menus);
    listenIn(doc, win, menus);
  }
  const contains = (target) => {
    const parts = typeof inside === "function" ? inside() : inside;
    return parts.some((part) => (typeof part === "string" ? !!target?.closest?.(part) : !!part?.contains?.(target)));
  };
  const entry = { isOpen, close, contains };
  menus.add(entry);
  return () => menus.delete(entry);
}
