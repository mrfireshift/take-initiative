// TE-7 of the VTT's docs/STUDIO_TEMA.md: the window's «Riduci le animazioni» for Take Initiative's pages in the VTT.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { REDUCE_MOTION_CSS, REDUCED_MOTION_QUERY, asksReducedMotion, hostReducesMotion, reducedMotionMatchMedia } from "../src/platform/vtt/displayCore.js";

const viteConfig = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");

test("the host's answer: only a display() of contract 1.11 that says so reduces", () => {
  assert.equal(hostReducesMotion({ display: () => ({ scale: 1.3, reduceMotion: true }) }), true);
  assert.equal(hostReducesMotion({ display: () => ({ scale: 1, reduceMotion: false }) }), false);
  assert.equal(hostReducesMotion({}), false, "a host older than 1.11");
  assert.equal(hostReducesMotion({ display: () => { throw new Error("no"); } }), false);
  assert.equal(hostReducesMotion(null), false);
});

test("matchMedia answers the reduced motion query with the window's choice, every other query as before", () => {
  const asked = [];
  const listener = () => {};
  const system = (reduce) => (query) => {
    asked.push(query);
    return { media: query, matches: asksReducedMotion(query) ? reduce : query === "(min-width: 1px)", addEventListener(type, fn) { asked.push([type, fn]); } };
  };
  let reduces = true;
  const matchMedia = reducedMotionMatchMedia(system(false), () => reduces);
  const list = matchMedia(REDUCED_MOTION_QUERY);
  assert.equal(list.matches, true);
  assert.equal(list.media, REDUCED_MOTION_QUERY);
  list.addEventListener("change", listener);
  assert.deepEqual(asked.at(-1), ["change", listener], "the real list's methods");
  assert.equal(matchMedia("( prefers-reduced-motion : reduce )").matches, true, "written another way");
  assert.equal(matchMedia("(min-width: 1px)").matches, true);
  assert.equal(matchMedia("(prefers-color-scheme: dark)").matches, false);
  reduces = false;
  assert.equal(matchMedia(REDUCED_MOTION_QUERY).matches, false, "the window's choice off: the system's");
  // The system's «reduce» stays, whatever the window says.
  assert.equal(reducedMotionMatchMedia(system(true), () => false)(REDUCED_MOTION_QUERY).matches, true);
});

test("the pages of the VTT build get the module before their own scripts, with the stylesheet's rule", () => {
  assert.match(viteConfig, /<script type="module" src="\/src\/platform\/vtt\/displayLive\.js"><\/script>[^]*themeLive\.js/);
  assert.match(REDUCE_MOTION_CSS, /:root\[data-reduce-motion\] \*/);
  assert.match(REDUCE_MOTION_CSS, /transition-duration: 0\.01ms !important/);
  assert.match(REDUCE_MOTION_CSS, /animation-duration: 0\.01ms !important/);
});
