// UT-5 of the VTT's docs/STUDIO_POPUP.md (TE-4 of its docs/STUDIO_TEMA.md): every page of Take Initiative in the VTT
// follows the campaign's theme, live. The VTT build alone adds this module to every page (vite.config.js); before the
// host answers, and with a host older than contract 1.9, the page keeps theme.css's values, the shell's own.
import { findHost, hostContractError } from "./hostContractCore.js";
import { THEME_VARIABLES, fontFaceRules, roleRules, themeVariables } from "./themeTokensCore.js";

// The campaign's font files and the text roles' rules (TE-14).
const FONT_STYLE_ID = "take-initiative-vtt-theme-texts";

function applyTheme(theme) {
  const vars = themeVariables(theme);
  if (!vars) return;
  const root = document.documentElement;
  for (const name of THEME_VARIABLES) {
    if (name in vars) root.style.setProperty(name, vars[name]);
    else root.style.removeProperty(name);
  }
  const rules = [fontFaceRules(theme), roleRules(theme)].filter(Boolean).join("\n");
  let style = document.getElementById(FONT_STYLE_ID);
  if (!rules) {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = FONT_STYLE_ID;
    document.head.append(style);
  }
  if (style.textContent !== rules) style.textContent = rules;
}

function followTheme() {
  const host = findHost();
  if (!host || hostContractError(host) || typeof host.theme !== "function") return;
  try {
    applyTheme(host.theme());
  } catch {
    return;
  }
  if (typeof host.onThemeChange !== "function") return;
  let stop = () => {};
  try {
    const off = host.onThemeChange((theme) => applyTheme(theme));
    if (typeof off === "function") stop = off;
  } catch {
    return;
  }
  // The host outlives the page: a closed window stops listening.
  globalThis.addEventListener?.("pagehide", () => stop(), { once: true });
}

if (typeof document !== "undefined") followTheme();
