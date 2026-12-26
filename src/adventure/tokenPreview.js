import { hasCapability, monsterTokenImage } from "#platform";
import { monsterModelBook } from "../monsterModelCore.js";
import { el } from "./ui.js";

// Looking at a draft must neither contact an external host nor keep a new
// picture. Only known local asset routes are safe to display immediately.
export function localPortrait(url,origin) {
  if (!origin || typeof url!=="string") return "";
  const path=url.startsWith(origin+"/") ? url.slice(origin.length) : url;
  return /^\/(?:raccolta\/)?files\/[0-9a-f]{64}$/.test(path) ? path : "";
}

export function originOf(model) {
  const ref=model.originRef;
  if (typeof ref!=="string" || !ref || ref===model.ref) return null;
  const book=monsterModelBook(ref,model.source);
  const name=ref.split("|")[0].trim();
  return name && book ? {name,book} : null;
}

export function portraitRow(model,content,origin=hasCapability("serverStorage")?globalThis.location?.origin:"") {
  const image=el("img","token-face");
  image.draggable=false;
  image.referrerPolicy="no-referrer";
  const caption=el("small","portrait-status");
  const box=el("div","token-info",image,el("div","grow",content,caption));
  function describe(label,status="") {
    image.alt=image.title=label;
    caption.textContent=status;
    caption.hidden=!status;
  }
  function substitute(label) {
    image.onload=image.onerror=null;
    describe(label,label);
    image.src=monsterTokenImage(model.name).url;
  }
  const path=localPortrait(model.portrait,origin);
  if (!path) {
    substitute(model.portrait?"Ritratto da verificare alla posa":"Segnaposto");
  } else {
    describe("Controllo ritratto");
    image.onload=()=>describe("Ritratto");
    image.onerror=()=>substitute("Ritratto assente · segnaposto");
    image.src=path;
  }
  return box;
}
