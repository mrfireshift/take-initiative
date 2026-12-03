// Take Initiative's icons in its own pages (lot IC-3 of the VTT's docs/STUDIO_ICONE.md, decision IC-D7; docs/ICONE.md):
// a file of public/ drawn as a mask of the text's colour, whatever colours the file has. No <img> showing the file's
// colours, no invert filters. The hosts (Owlbear, the VTT) draw the icons of tools, modes and menus from their address:
// those stay addresses.
//
// - buildIconGlyph makes a new element; paintIcon draws an icon on an element that exists, a <span> or an <img> (its
//   picture becomes transparent, the mask is painted on its background), so a page keeps its structure.
// - setPicture is for the places that show a picture or, now and then, one of these icons (a portrait: the lair's,
//   a companion's fallback): the icon as a mask, any other picture as it is.
// - setIconContent puts an icon where a control showed a symbol or an emoji (lot IC-4: × ± ↺ ▾ ⚡…), as tall as the
//   text it replaces (1em), and keeps the control's name for assistive technology.
// - In the HTML of a page, an icon is <span class="ti-icon ti-icon-close"></span> with public/ui-icons.css.

// A transparent pixel: the picture of an <img> that shows an icon as a mask (its "load" still fires).
const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function baseUrl() {
  return import.meta.env?.BASE_URL || "/";
}

export function iconAssetUrl(name, base = baseUrl()) {
  return `${base}${String(name).replace(/^\/+/, "")}`;
}

// The name of one of these icons from an address as the pages write it ("/boss.svg", BASE_URL + "boss.svg",
// "boss.svg"); null for any other picture (a token's image, a WebP, an address elsewhere).
export function ownIconName(url, base = baseUrl()) {
  if (typeof url !== "string" || !url) return null;
  let path = url;
  if (base && base !== "/" && path.startsWith(base)) path = path.slice(base.length);
  const match = /^\/?([a-z0-9][a-z0-9-]*\.svg)$/i.exec(path);
  return match ? match[1] : null;
}

export function paintIcon(element, name, base = baseUrl()) {
  if (!element) return element;
  const url = iconAssetUrl(name, base);
  if (String(element.tagName || "").toUpperCase() === "IMG") {
    element.src = TRANSPARENT_PIXEL;
    if (!element.alt) element.alt = "";
  }
  if (element.dataset) element.dataset.icon = String(name).replace(/^\/+/, "");
  element.style ??= {};
  Object.assign(element.style, {
    backgroundColor: "currentColor",
    WebkitMask: `url("${url}") center / contain no-repeat`,
    mask: `url("${url}") center / contain no-repeat`,
  });
  return element;
}

// size: pixels, or a CSS length ("1em": as tall as the text around it).
export function buildIconGlyph(name, size = 16, documentRef = globalThis.document) {
  const glyph = documentRef.createElement("span");
  glyph.setAttribute?.("aria-hidden", "true");
  const length = typeof size === "number" ? `${size}px` : String(size);
  glyph.style ??= {};
  Object.assign(glyph.style, {
    display: "block",
    flex: "0 0 auto",
    width: length,
    height: length,
    pointerEvents: "none",
  });
  return paintIcon(glyph, name);
}

export function setIconContent(element, name, { size = "1em", label = "", documentRef = element?.ownerDocument || globalThis.document } = {}) {
  if (!element) return element;
  // Without a document (the stand-ins of the tests) the control only says which icon it shows.
  const glyph = typeof documentRef?.createElement === "function" ? buildIconGlyph(name, size, documentRef) : null;
  // In the line of the text it replaces, as .ti-icon of ui-icons.css (a flex or grid control centres it anyway).
  if (glyph) Object.assign(glyph.style, { display: "inline-block", verticalAlign: "-0.125em" });
  if (glyph && typeof element.replaceChildren === "function") element.replaceChildren(glyph);
  else {
    element.textContent = "";
    if (glyph) element.appendChild?.(glyph);
  }
  element.dataset ??= {};
  element.dataset.iconContent = String(name);
  const name_ = label || element.getAttribute?.("aria-label") || element.title || "";
  if (name_ && element.setAttribute) element.setAttribute("aria-label", name_);
  if (label && !element.title) element.title = label;
  return element;
}

// Every element of a page that names its icon (data-icon="statblock-popout.svg"), for icons written in the HTML.
export function paintIcons(root = globalThis.document) {
  for (const element of root?.querySelectorAll?.("[data-icon]") ?? []) paintIcon(element, element.dataset.icon);
}

export function setPicture(image, url) {
  const name = ownIconName(url);
  if (name) return paintIcon(image, name);
  if (image.dataset?.icon) {
    delete image.dataset.icon;
    Object.assign(image.style, { backgroundColor: "", WebkitMask: "", mask: "" });
  }
  image.src = url;
  return image;
}
