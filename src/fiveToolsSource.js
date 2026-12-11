// Where Take Initiative's pages read 5eTools (ET-3 of the VTT's docs/STUDIO_5ETOOLS_LOCALE.md, ET-D7 (a)): the copy the
// platform layer gives (on the VTT's server, in the GM's window), else the addresses of this browser's options. The copy
// is asked once per page; until it answers, and wherever there is none (Owlbear), the options hold, as before.
import { fiveToolsSource } from "#platform";

let source = null;
let loading = null;

export function loadFiveToolsSource() {
  loading ||= Promise.resolve()
    .then(() => fiveToolsSource())
    .then((value) => (source = value || null))
    .catch(() => (source = null));
  return loading;
}

// DG-3 of the VTT: the copy changed (the centre «Dati» updated it or wrote its source): the next load asks again.
export function forgetFiveToolsSource() {
  loading = null;
}

// The copy, once it answered: { data, images, version, updatedAt } or null.
export function fiveToolsSourceNow() {
  return source;
}

// The base of the data ("archive") or of the images ("images"): the copy's, else the one of the options given.
export function fiveToolsBase(kind, fromOptions = "") {
  const copy = kind === "images" ? source?.images : source?.data;
  return copy || String(fromOptions || "");
}
