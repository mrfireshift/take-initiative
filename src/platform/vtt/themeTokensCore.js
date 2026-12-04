// UT-5 of the VTT's docs/STUDIO_POPUP.md (TE-4 of its docs/STUDIO_TEMA.md): the campaign's theme, as the host hands it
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
  const family = cssFamily(theme.titleFont);
  vars["--obrt-font-title"] = family ? `${family}, var(--obrt-font-ui)` : "var(--obrt-font-ui)";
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
  "--obrt-font-title", "--obrt-panel-texture", "--obrt-panel-texture-size", "--obrt-panel-texture-repeat",
]);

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

// The titles' font files as @font-face rules, "" when there are none.
export function fontFaceRules(theme) {
  const family = cssFamily(theme?.titleFont);
  if (!family || !Array.isArray(theme?.fontFaces)) return "";
  return theme.fontFaces.map((face) => {
    const url = cssUrl(face?.url);
    const weight = Number(face?.weight);
    if (!url || !Number.isFinite(weight)) return "";
    const style = face.style === "italic" ? "italic" : "normal";
    const range = /^[uU+0-9a-fA-F?,\s-]+$/.test(String(face.range ?? "")) ? `unicode-range: ${face.range}; ` : "";
    return `@font-face { font-family: ${family}; font-style: ${style}; font-weight: ${Math.round(weight)}; font-display: swap; ${range}src: ${url} format("woff2"); }`;
  }).filter(Boolean).join("\n");
}
