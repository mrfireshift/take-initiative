// Where Take Initiative's pages read 5eTools (ET-3 of the VTT's docs/STUDIO_5ETOOLS_LOCALE.md, ET-D7 (a)): the copy the
// platform layer gives (on the VTT's server, in the GM's window), else the addresses of this browser's options. The copy
// is asked once per page; until it answers, and wherever there is none (Owlbear), the options hold, as before.
import { fiveToolsCopyManager, fiveToolsSource } from "#platform";
import { fiveToolsGithubBases } from "./fiveToolsArchiveCore.js";

let source = null;
let github = null;
let loading = null;

// The copy's source on GitHub: the fallback of a book the copy does not keep yet (a server with the scope «libri»).
async function loadGithubBases() {
  try {
    const manager = fiveToolsCopyManager();
    const state = manager ? await manager.state() : null;
    return fiveToolsGithubBases(state?.source);
  } catch {
    return null;
  }
}

export function loadFiveToolsSource() {
  loading ||= Promise.all([
    Promise.resolve().then(() => fiveToolsSource()).then((value) => value || null).catch(() => null),
    loadGithubBases(),
  ]).then(([copy, bases]) => {
    source = copy;
    github = bases;
    return source;
  });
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

// What is tried when the copy fails, in order: the options' address, then the copy's source on GitHub (only with a copy
// that has a source: the GM's window of the VTT; on Owlbear nothing more than the options, decision D1).
export function fiveToolsFallbackBases(kind, fromOptions = "") {
  const fromGithub = source && github ? (kind === "images" ? github.images : github.data) : "";
  return [...new Set([String(fromOptions || ""), fromGithub].filter(Boolean))];
}
