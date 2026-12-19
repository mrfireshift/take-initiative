// The Owlbear Rodeo SDK as Take Initiative's pages see it in the VTT version (lotto L0 of the VTT's
// docs/STUDIO_VTT.md). `vite build --mode vtt` aliases "@owlbear-rodeo/sdk" to this file, so every page keeps its
// `import OBR, { buildPath, Command } from "@owlbear-rodeo/sdk"` unchanged.
//
// The calls go to the host of take-initiative-vtt, which publishes the base API on its top window (hostContractCore.js).
// Like Owlbear's SDK in an iframe, values crossing into this page are cloned in its realm, and the callbacks this page
// registers carry their window, so the host can drop them when the page goes away. Without a host, or with a host built
// for another contract, every call fails with the reason and OBR.onReady never fires.
import { findHost, hostContractError } from "./hostContractCore.js";

const host = findHost();
const problem = hostContractError(host);

const clone = (value) => {
  try { return structuredClone(value); } catch { return value; }
};

// A callback of this page: the host calls it with values cloned here, and can tell its page from `ownerWindow`.
function ownedCallback(callback) {
  const wrapped = (...args) => callback(...args.map(clone));
  wrapped.ownerWindow = globalThis.window;
  return wrapped;
}

// Updaters (updateItems, interactions) must mutate the host's drafts in place: they are passed through as they are.
const PASS_THROUGH = new Set(["updateItems"]);

function facade(target) {
  return new Proxy(target, {
    get(object, key) {
      const value = object[key];
      if (typeof value === "function") {
        return (...args) => {
          const wrapped = PASS_THROUGH.has(key) ? args : args.map((arg) => (typeof arg === "function" ? ownedCallback(arg) : arg));
          const out = value.apply(object, wrapped);
          return out && typeof out.then === "function" ? out.then(clone) : clone(out);
        };
      }
      return value && typeof value === "object" ? facade(value) : value;
    },
  });
}

// Without a usable host: a namespace where every call rejects with the reason, at any depth.
function unavailable(reason) {
  let told = false;
  const fail = () => {
    if (!told) { told = true; console.error(`[take-initiative] ${reason}`); }
    return Promise.reject(new Error(reason));
  };
  const handler = {
    get(_target, key) {
      if (key === "isAvailable" || key === "isReady") return false;
      if (key === "onReady") return () => { fail().catch(() => {}); };
      if (key === "then") return undefined;
      return new Proxy(fail, handler);
    },
    apply: () => fail(),
  };
  return new Proxy(fail, handler);
}

const OBR = problem ? unavailable(problem) : facade(host.sdk);
export default OBR;

// Owlbear's path commands.
export const Command = Object.freeze({ MOVE: 0, LINE: 1, QUAD: 2, CONIC: 3, CUBIC: 4, CLOSE: 5 });

// The item builders the plugin uses, with the layout and the defaults of Owlbear's builders: style setters in `style`;
// for texts and labels the text's own (font, colours, padding) in `text.style`, and a label's own (background, corners,
// pointer, view limits) in `style`, as the plugin later changes them (item.style.backgroundColor); text setters in
// `text`, everything else on the item. An image gets its `text` (the name the map shows under a token) with the first
// text setter. The host completes the item when it is added.
const STYLE_SETTERS = new Set(["fillColor", "fillOpacity", "strokeColor", "strokeOpacity", "strokeWidth", "strokeDash",
  "fontFamily", "fontSize", "fontWeight", "textAlign", "textAlignVertical", "lineHeight", "padding",
  "backgroundColor", "backgroundOpacity", "cornerRadius", "pointerDirection", "pointerWidth", "pointerHeight",
  "maxViewScale", "minViewScale", "tension", "closed"]);
const TEXT_STYLE_SETTERS = new Set(["fillColor", "fillOpacity", "strokeColor", "strokeOpacity", "strokeWidth",
  "fontFamily", "fontSize", "fontWeight", "textAlign", "textAlignVertical", "lineHeight", "padding"]);
const textStyle = (padding, textAlign, textAlignVertical) => ({
  padding, fontFamily: "Roboto", fontSize: 16, fontWeight: 400, textAlign, textAlignVertical,
  fillColor: "white", fillOpacity: 1, strokeColor: "white", strokeOpacity: 1, strokeWidth: 0, lineHeight: 1.5,
});
const LABEL_STYLE = Object.freeze({ backgroundColor: "#3D4051", backgroundOpacity: 1, cornerRadius: 8, pointerDirection: "DOWN",
  pointerWidth: 4, pointerHeight: 4 });
const TEXT_SETTERS = Object.freeze({ plainText: "plainText", richText: "richText", textType: "type" });
const DEFAULT_LAYERS = Object.freeze({ IMAGE: "PROP", LABEL: "TEXT", TEXT: "TEXT", PATH: "DRAWING", SHAPE: "DRAWING",
  LINE: "DRAWING", CURVE: "DRAWING" });

const newId = () => globalThis.crypto?.randomUUID?.() || `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const builder = (type) => (image, grid) => {
  const textual = type === "TEXT" || type === "LABEL";
  const item = {
    id: newId(), type, name: "", layer: DEFAULT_LAYERS[type], visible: true, locked: false, rotation: 0,
    position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, zIndex: Date.now(), metadata: {},
    ...(type === "IMAGE" ? { image, grid } : {}),
    ...(type === "LABEL" ? { text: { type: "PLAIN", plainText: "", style: textStyle(8, "CENTER", "MIDDLE") }, style: { ...LABEL_STYLE } }
      : type === "TEXT" ? { text: { type: "PLAIN", plainText: "", style: textStyle(0, "LEFT", "TOP") } }
        : { style: {} }),
  };
  const api = new Proxy({}, {
    get: (_target, key) => (key === "build" ? () => item : (value) => {
      if ((textual || type === "IMAGE") && TEXT_SETTERS[key]) {
        item.text ??= { type: "PLAIN", plainText: "", style: {}, width: "AUTO", height: "AUTO" };
        item.text[TEXT_SETTERS[key]] = value;
      }
      else if (textual && (key === "width" || key === "height")) item.text[key] = value;
      else if (textual && TEXT_STYLE_SETTERS.has(key)) item.text.style[key] = value;
      else if (STYLE_SETTERS.has(key) && type !== "IMAGE" && type !== "TEXT") item.style[key] = value;
      else item[key] = value;
      return api;
    }),
  });
  return api;
};

export const buildImage = builder("IMAGE");
export const buildLabel = builder("LABEL");
export const buildText = builder("TEXT");
export const buildPath = builder("PATH");
export const buildShape = builder("SHAPE");
export const buildLine = builder("LINE");
export const buildCurve = builder("CURVE");
