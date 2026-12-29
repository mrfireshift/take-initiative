// UT-5 of the VTT's docs/STUDIO_POPUP.md (TE-4 and TE-14 of its docs/STUDIO_TEMA.md): the campaign's theme, as the host hands it
// (contract 1.9, `theme()` and `onThemeChange`), becomes Take Initiative's variables. The host's colours are already
// readable (its contrast rules); the tones it does not send are derived here, by fixed rules, so the defaults give the
// values of theme.css exactly. Pure: tested in test/vttThemeTokens.test.js.

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

export function parseHex(value) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(value ?? "").trim());
  if (!match) return null;
  const n = Number.parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// a towards b by t (0 to 1), rounded.
export function mix(a, b, t) {
  return a.map((channel, i) => Math.round(channel + (b[i] - channel) * t));
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const triplet = (rgb) => rgb.join(", ");

// raised-max: the raised paper a step towards the text, but never so light that the accent as text (4.5:1, as the
// host keeps it on its surfaces) stops reading on it.
function raisedMax(raised, text, accent) {
  for (let t = 0.1; t > 0; t -= 0.02) {
    const tone = mix(raised, text, t);
    if (contrast(accent, tone) >= 4.5) return tone;
  }
  return raised;
}

// HostTheme → { "--obrt-…": value }, or null when the theme is unusable (the page keeps theme.css's values).
export function themeVariables(theme) {
  const main = parseHex(theme?.accent?.main);
  const fill = parseHex(theme?.accent?.fill);
  const background = parseHex(theme?.surfaces?.background);
  const paper = parseHex(theme?.surfaces?.paper);
  const raised = parseHex(theme?.surfaces?.raised);
  const field = parseHex(theme?.surfaces?.field);
  const text = parseHex(theme?.text?.primary);
  if (![main, fill, background, paper, raised, field, text].every(Boolean)) return null;
  const vars = {
    // The accent: filled under white text, then darker for hover and pressed; as text, borders and rings, then lighter.
    "--obrt-accent-rgb": triplet(fill),
    "--obrt-accent-strong-rgb": triplet(mix(fill, BLACK, 0.12)),
    "--obrt-accent-deep-rgb": triplet(mix(fill, BLACK, 0.3)),
    "--obrt-accent-mid-rgb": triplet(mix(fill, main, 0.5)),
    "--obrt-accent-light-rgb": triplet(main),
    "--obrt-accent-pale-rgb": triplet(mix(main, WHITE, 0.3)),
    "--obrt-accent-text-rgb": triplet(mix(main, WHITE, 0.55)),
    // The surfaces, darkest to lightest; the neutrals are the text over the paper.
    "--obrt-ground-rgb": triplet(mix(background, BLACK, 0.3)),
    "--obrt-surface-rgb": triplet(field),
    "--obrt-raised-rgb": triplet(paper),
    "--obrt-raised-strong-rgb": triplet(raised),
    "--obrt-raised-max-rgb": triplet(raisedMax(raised, text, main)),
    "--obrt-neutral-rgb": triplet(mix(paper, text, 0.66)),
    "--obrt-neutral-light-rgb": triplet(mix(paper, text, 0.85)),
    "--obrt-neutral-pale-rgb": triplet(mix(paper, text, 0.93)),
  };
  const glassOpacity = finiteIn(theme.glassOpacity, 0.35, 0.96);
  if (glassOpacity !== null) vars["--obrt-popover-glass-alpha"] = String(Math.round(glassOpacity * 100) / 100);
  const family = cssFamily(theme.titleFont);
  vars["--obrt-font-title"] = family ? `${family}, var(--obrt-font-ui)` : "var(--obrt-font-ui)";
  // TE-14 (contract 1.15): the text's family before the interface's own; the titles without a family of their own
  // follow it through --obrt-font-title. With a 1.14 host the field is missing and Take Initiative keeps Figtree.
  const textFamily = cssFamily(theme.textFont);
  if (textFamily) vars["--obrt-font-ui"] = `${textFamily}, ${UI_FONT_STACK}`;
  Object.assign(vars, roleVariables(theme.textRoles));
  const texture = theme.texture;
  const url = texture ? cssUrl(texture.url) : null;
  if (url) {
    const veil = Math.min(1, Math.max(0, Number(texture.veil) || 0));
    const layer = `rgba(${triplet(paper)}, ${Number(veil.toFixed(3))})`;
    vars["--obrt-panel-texture"] = `linear-gradient(${layer}, ${layer}), ${url}`;
    vars["--obrt-panel-texture-size"] = texture.tile ? "auto, auto" : "auto, cover";
    vars["--obrt-panel-texture-repeat"] = texture.tile ? "repeat, repeat" : "no-repeat, no-repeat";
  }
  return vars;
}

// The variables themeVariables may write, so a page can take back the ones a new theme no longer has (a texture taken
// off).
export const THEME_VARIABLES = Object.freeze([
  "--obrt-accent-rgb", "--obrt-accent-strong-rgb", "--obrt-accent-deep-rgb", "--obrt-accent-mid-rgb",
  "--obrt-accent-light-rgb", "--obrt-accent-pale-rgb", "--obrt-accent-text-rgb",
  "--obrt-ground-rgb", "--obrt-surface-rgb", "--obrt-raised-rgb", "--obrt-raised-strong-rgb", "--obrt-raised-max-rgb",
  "--obrt-neutral-rgb", "--obrt-neutral-light-rgb", "--obrt-neutral-pale-rgb",
  "--obrt-popover-glass-alpha",
  "--obrt-font-title", "--obrt-panel-texture", "--obrt-panel-texture-size", "--obrt-panel-texture-repeat",
  "--obrt-font-ui", "--obrt-title-weight", "--obrt-weight-regular",
  "--obrt-type-display", "--obrt-type-panel-title", "--obrt-type-card-title", "--obrt-type-body", "--obrt-type-secondary",
  "--obrt-type-caption", "--obrt-type-tracker-name", "--obrt-type-tracker-meta",
]);

// ui-typography.css's interface stack, behind the campaign's text family.
const UI_FONT_STACK = '"Figtree", "Helvetica Neue", Helvetica, Arial, sans-serif';

// TE-14 (TE-D11 (b) of the VTT's docs/STUDIO_TEMA.md): the six roles of the shell and of Take Initiative. Each role's
// size is PU-3's step (and the tracker's names and details, equal to them with nothing chosen); its other fields go to
// the texts of that role (ROLE_SELECTORS, roleRules). The smallest step (--obrt-type-micro) follows no role: it is for
// the texts in fixed slots, the tools' captions and the badges, which a bigger size would cut.
export const TEXT_ROLES = Object.freeze(["display", "title", "heading", "body", "label", "caption"]);
const ROLE_SIZE_VARIABLES = Object.freeze({
  display: ["--obrt-type-display"],
  title: ["--obrt-type-panel-title"],
  heading: ["--obrt-type-card-title"],
  body: ["--obrt-type-body"],
  label: ["--obrt-type-secondary", "--obrt-type-tracker-name"],
  caption: ["--obrt-type-caption", "--obrt-type-tracker-meta"],
});
// The weights that stand for a role in every page: the panels' titles, the running text.
const ROLE_WEIGHT_VARIABLES = Object.freeze({ title: "--obrt-title-weight", body: "--obrt-weight-regular" });
// Which texts are of which role. The titles are theme.css's titles; the classes are ui-typography.css's.
export const ROLE_SELECTORS = Object.freeze({
  display: ".obrt-text-display",
  title: "h1, .title, .obrt-modal-title, .obrt-text-panel-title, .history-title, .effects-title",
  heading: "h2, .obrt-text-card-title",
  body: "body, .obrt-text-body",
  label: ".obrt-text-secondary",
  caption: ".obrt-text-caption, .obrt-text-micro",
});

const finiteIn = (value, min, max) => (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : null);

// The host's textRoles (only the roles and fields changed) → each role's fields, checked; {} with nothing usable.
export function textRoleChoices(roles) {
  const choices = {};
  if (!roles || typeof roles !== "object") return choices;
  for (const role of TEXT_ROLES) {
    const raw = roles[role];
    if (!raw || typeof raw !== "object") continue;
    const choice = {};
    if (raw.family === "title" || raw.family === "text") choice.family = raw.family;
    const size = finiteIn(raw.size, 8, 48);
    if (size !== null) choice.size = Math.round(size * 2) / 2;
    const weight = finiteIn(raw.weight, 100, 900);
    if (weight !== null) choice.weight = Math.round(weight);
    if (["normal", "small-caps", "upper"].includes(raw.letterCase)) choice.letterCase = raw.letterCase;
    const tracking = finiteIn(raw.tracking, -0.5, 0.5);
    if (tracking !== null) choice.tracking = Math.round(tracking * 1000) / 1000;
    if (Object.keys(choice).length) choices[role] = choice;
  }
  return choices;
}

// The roles' sizes and the weights that stand for them, as variables.
function roleVariables(roles) {
  const vars = {};
  for (const [role, choice] of Object.entries(textRoleChoices(roles))) {
    if (choice.size !== undefined) for (const name of ROLE_SIZE_VARIABLES[role]) vars[name] = `${choice.size}px`;
    if (choice.weight !== undefined && ROLE_WEIGHT_VARIABLES[role]) vars[ROLE_WEIGHT_VARIABLES[role]] = String(choice.weight);
  }
  return vars;
}

// The roles' family, weight, case and spacing on their texts, as CSS rules: only the fields changed, so a role or a
// field not chosen keeps each page's own. "" with nothing changed.
export function roleRules(theme) {
  return Object.entries(textRoleChoices(theme?.textRoles)).map(([role, choice]) => {
    const declarations = [];
    if (choice.family) declarations.push(`font-family: ${choice.family === "title" ? "var(--obrt-font-title)" : "var(--obrt-font-ui)"}`);
    if (choice.weight !== undefined) declarations.push(`font-weight: ${choice.weight}`);
    if (choice.letterCase) {
      declarations.push(`text-transform: ${choice.letterCase === "upper" ? "uppercase" : "none"}`);
      declarations.push(`font-variant-caps: ${choice.letterCase === "small-caps" ? "all-small-caps" : "normal"}`);
    }
    if (choice.tracking !== undefined) declarations.push(`letter-spacing: ${choice.tracking}em`);
    return declarations.length ? `html:root :is(${ROLE_SELECTORS[role]}) { ${declarations.join("; ")}; }` : "";
  }).filter(Boolean).join("\n");
}

// A family's name as a CSS string, or null.
function cssFamily(name) {
  const value = String(name ?? "").trim();
  if (!value || value.length > 120 || /[\u0000-\u001f]/.test(value)) return null;
  return `"${value.replace(/["\\]/g, "")}"`;
}

// An address as CSS url(), or null: data: images, or the host's own server (http, https or a path).
function cssUrl(value) {
  const url = String(value ?? "").trim();
  if (!url || /[\u0000-\u001f]/.test(url)) return null;
  if (!/^(data:image\/|https?:\/\/|\/)/i.test(url)) return null;
  return `url("${url.replace(/["\\]/g, (c) => encodeURIComponent(c))}")`;
}

// The titles' and the text's font files as @font-face rules, "" when there are none.
export function fontFaceRules(theme) {
  return [familyFaceRules(theme?.titleFont, theme?.fontFaces), familyFaceRules(theme?.textFont, theme?.textFontFaces)]
    .filter(Boolean).join("\n");
}

function familyFaceRules(name, faces) {
  const family = cssFamily(name);
  if (!family || !Array.isArray(faces)) return "";
  return faces.map((face) => {
    const url = cssUrl(face?.url);
    const weight = Number(face?.weight);
    if (!url || !Number.isFinite(weight)) return "";
    const style = face.style === "italic" ? "italic" : "normal";
    const range = /^[uU+0-9a-fA-F?,\s-]+$/.test(String(face.range ?? "")) ? `unicode-range: ${face.range}; ` : "";
    return `@font-face { font-family: ${family}; font-style: ${style}; font-weight: ${Math.round(weight)}; font-display: swap; ${range}src: ${url} format("woff2"); }`;
  }).filter(Boolean).join("\n");
}
