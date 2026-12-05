import { paintIcon } from "./iconGlyph.js";
function toolbarDocument(documentRef) {
  if (!documentRef?.createElement) {
    throw new TypeError("A document with createElement is required");
  }
  return documentRef;
}

export function buildToolbarButton(
  text,
  { documentRef = globalThis.document } = {},
) {
  const button = toolbarDocument(documentRef).createElement("button");
  button.textContent = text;
  button.style.width = "100%";
  button.style.height = "28px";
  button.style.padding = "0 6px";
  button.style.border = "none";
  button.style.borderRadius = "6px";
  button.style.cursor = "pointer";
  button.style.background = "transparent";
  button.style.color = "white";
  button.style.fontSize = "18px";
  button.style.userSelect = "none";
  button.type = "button";
  button.tabIndex = -1;
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.style.outline = "none";
  button.onmouseenter = () => (button.style.background = "rgba(255,255,255,0.08)");
  button.onmouseleave = () => (button.style.background = "transparent");
  return button;
}

export function buildToolbarSection(
  title,
  content,
  { documentRef = globalThis.document } = {},
) {
  const document = toolbarDocument(documentRef);
  const section = document.createElement("section");
  const heading = document.createElement("div");
  heading.textContent = title;
  heading.dataset.toolbarHeading = "1";
  Object.assign(section.style, {
    minWidth: "0",
    display: "flex",
    alignItems: "center",
  });
  Object.assign(heading.style, {
    display: "none",
    color: "rgba(255,255,255,.58)",
    fontSize: "var(--obrt-type-caption, 10px)",
    fontWeight: "700",
    letterSpacing: ".08em",
    textTransform: "uppercase",
  });
  section.append(heading, content);
  return { section, heading };
}

export function decorateToolbarControl(
  control,
  label,
  { documentRef = globalThis.document } = {},
) {
  control.dataset.toolbarControl = "1";
  const caption = toolbarDocument(documentRef).createElement("span");
  caption.dataset.toolbarCaption = "1";
  caption.textContent = label;
  Object.assign(caption.style, {
    display: "none",
    maxWidth: "100%",
    overflow: "hidden",
    color: "rgba(255,255,255,.88)",
    // TE-14: the captions under the tools fill a fixed slot, so they stay on the smallest step and do not follow the roles.
    fontSize: "var(--obrt-type-micro, 10px)",
    fontWeight: "600",
    lineHeight: "1.1",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  });
  control.appendChild(caption);
  return control;
}

// Off, the toggle keeps a faint fill and border in both layouts: in the compact panel it has no checkbox, so without
// them an off toggle would read as plain text.
export function setToolbarToggleVisual(wrap, active, { compact } = {}) {
  wrap.setAttribute("aria-pressed", active ? "true" : "false");
  wrap.style.background = active
    ? "linear-gradient(180deg, rgba(var(--obrt-accent-rgb), .88), rgba(var(--obrt-accent-deep-rgb), .72))"
    : "linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.025))";
  wrap.style.borderColor = active ? "rgba(var(--obrt-accent-pale-rgb), .8)" : "rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)";
  wrap.style.boxShadow = active
    ? "inset 0 1px 0 rgba(255,255,255,.2), 0 5px 14px rgba(var(--obrt-accent-deep-rgb), .26)"
    : compact ? "none" : "inset 0 1px 0 rgba(255,255,255,.04)";
}

export function buildGlobalPanelButton(
  title,
  iconPath,
  {
    invert = false,
    baseUrl = "/",
    documentRef = globalThis.document,
  } = {},
) {
  const document = toolbarDocument(documentRef);
  const button = document.createElement("button");
  button.type = "button";
  button.title = title;
  button.setAttribute("aria-label", title);
  Object.assign(button.style, {
    width: "28px",
    minWidth: "28px",
    height: "28px",
    padding: "0",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    border: "1px solid transparent",
    background: "transparent",
    boxShadow: "none",
    cursor: "pointer",
    // A <button> does not inherit the text's colour: the icon, a mask of this colour, would be black on the dark bar.
    color: "rgba(255,255,255,.88)",
  });
  // The icon as a mask of the button's colour (docs/ICONE.md, IC-D7): `invert` is no longer used.
  const icon = document.createElement("img");
  icon.alt = "";
  Object.assign(icon.style, {
    width: "15px",
    height: "15px",
    display: "block",
    pointerEvents: "none",
  });
  paintIcon(icon, iconPath, baseUrl);
  button.appendChild(icon);
  decorateToolbarControl(button, title, { documentRef });
  return button;
}

export function applyToolbarLayoutPresentation(
  compact,
  {
    isGM,
    viewOptionsRow,
    encounterToolbar,
    trackersToolbar,
    sceneOptionsGroup,
    toolOptionsGroup,
    globalPanelsWrap,
  },
) {
  if (!isGM) {
    viewOptionsRow.style.display = "none";
    return;
  }
  const classic = !compact;

  Object.assign(viewOptionsRow.style, classic ? {
    display: "grid",
    flex: "0 0 auto",
    width: "100%",
    maxWidth: "none",
    height: "auto",
    minHeight: "68px",
    // PU-3 of the VTT: with the captions at 10px the four tools need about 212px; the view options keep 88px.
    gridTemplateColumns: "minmax(88px, 1fr) minmax(0, 2.4fr)",
    gridAutoRows: "auto",
    alignItems: "stretch",
    justifyItems: "stretch",
    alignContent: "normal",
    justifyContent: "stretch",
    gap: "4px",
    padding: "4px",
    overflow: "hidden",
    boxSizing: "border-box",
    border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .22)",
    borderRadius: "14px",
    background: "linear-gradient(180deg, rgba(var(--obrt-surface-rgb, 16, 21, 31), .78), rgba(var(--obrt-ground-rgb, 7, 11, 18), .72))",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.05)",
  } : {
    display: "flex",
    flex: "0 0 116px",
    width: "116px",
    maxWidth: "116px",
    height: "100%",
    minHeight: "0",
    flexDirection: "column",
    alignItems: "stretch",
    justifyContent: "flex-start",
    gap: "5px",
    // 4px at the sides: the two tool columns get 52px, enough for "Incantesimi" at 10px under its icon.
    padding: "6px 4px",
    overflow: "hidden",
    boxSizing: "border-box",
    border: "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
    borderRadius: "14px",
    background: "linear-gradient(180deg, rgba(var(--obrt-raised-rgb, 31, 39, 51), .82), rgba(var(--obrt-surface-rgb, 18, 24, 34), .78))",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.07), 0 8px 20px rgba(0,0,0,.22)",
  });

  for (const toolbar of [encounterToolbar, trackersToolbar]) {
    Object.assign(toolbar.section.style, {
      display: classic ? "flex" : "contents",
      flex: classic ? "1 1 0" : "0 0 auto",
      width: classic ? "100%" : "auto",
      minWidth: "0",
      flexDirection: "column",
      alignItems: "stretch",
      gap: classic ? "4px" : "0",
      overflow: classic ? "hidden" : "visible",
    });
    toolbar.heading.style.display = classic ? "block" : "none";
    toolbar.heading.style.textAlign = "center";
  }

  Object.assign(sceneOptionsGroup.style, {
    width: classic ? "100%" : "100%",
    minWidth: "0",
    display: classic ? "grid" : "flex",
    gridTemplateColumns: classic ? "repeat(2, minmax(0, 1fr))" : "none",
    flexDirection: classic ? "row" : "column",
    alignItems: classic ? "center" : "stretch",
    justifyContent: classic ? "center" : "flex-start",
    gap: classic ? "3px" : "4px",
  });
  Object.assign(toolOptionsGroup.style, {
    width: classic ? "100%" : "100%",
    minWidth: "0",
    display: "grid",
    gridTemplateColumns: classic
      ? "repeat(4, minmax(0, 1fr))"
      : "repeat(2, minmax(0, 1fr))",
    alignItems: "center",
    justifyContent: classic ? "center" : "stretch",
    gap: classic ? "2px" : "4px",
    padding: classic ? "0 0 0 4px" : "5px 0 0",
    boxSizing: "border-box",
    borderLeft: classic ? "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)" : "none",
    borderTop: classic ? "none" : "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
  });
  Object.assign(globalPanelsWrap.style, {
    display: "contents",
    width: "auto",
    minWidth: "0",
    alignItems: "center",
    flexDirection: "row",
    gap: "0",
  });

  viewOptionsRow.querySelectorAll("[data-toolbar-control='1']").forEach((control) => {
    const active = control.getAttribute("aria-pressed") === "true";
    Object.assign(control.style, {
      width: "100%",
      minWidth: "0",
      maxWidth: "100%",
      boxSizing: "border-box",
      // In the compact panel too the icon carries its caption under it, so the four tools read without a hover.
      height: classic ? "46px" : "42px",
      minHeight: classic ? "46px" : "42px",
      flexDirection: "column",
      justifyContent: "center",
      gap: classic ? "3px" : "2px",
      // No side padding in either layout: the caption gets the whole width ("Incantesimi" touched the edges).
      padding: "0",
      overflow: "hidden",
      borderRadius: classic ? "10px" : "9px",
      border: active
        ? "1px solid rgba(var(--obrt-accent-pale-rgb), .8)"
        : "1px solid rgba(var(--obrt-neutral-rgb, 148, 163, 184), .24)",
      background: active
        ? "linear-gradient(180deg, rgba(var(--obrt-accent-rgb), .88), rgba(var(--obrt-accent-deep-rgb), .72))"
        : "linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.025))",
      boxShadow: active
        ? "inset 0 1px 0 rgba(255,255,255,.2), 0 5px 14px rgba(var(--obrt-accent-deep-rgb), .26)"
        : "inset 0 1px 0 rgba(255,255,255,.04)",
    });
    const icon = control.querySelector("img");
    if (icon) {
      icon.style.width = classic ? "18px" : "17px";
      icon.style.height = classic ? "18px" : "17px";
      icon.style.flex = "0 0 auto";
    }
    const caption = control.querySelector("[data-toolbar-caption='1']");
    if (caption) {
      caption.style.display = "block";
      caption.style.fontSize = "var(--obrt-type-micro, 10px)";
      caption.style.fontWeight = "500";
      caption.style.lineHeight = "1";
      // Lot L7 of the tracker UI study: in Figtree "Incantesimi" misses the compact square by a pixel at -.02em. PU-3
      // of the VTT: the extended layout too, and its caption may use the button's 1px borders («Movimento» is 48px).
      caption.style.letterSpacing = "-.04em";
      caption.style.margin = classic ? "0 -1px" : "";
      caption.style.width = classic ? "calc(100% + 2px)" : "100%";
      caption.style.maxWidth = classic ? "none" : "100%";
      caption.style.whiteSpace = "nowrap";
      caption.style.overflow = "hidden";
      caption.style.textOverflow = "ellipsis";
      caption.style.textAlign = "center";
    }
  });
}
