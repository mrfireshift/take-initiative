import { incomingMedia } from "./catalogueIncoming.js";
import { catalogueMedia } from "./catalogueMedia.js";

// Times relative to T in the approved 30 fps score. A later action gets
// a fresh zero, never a timer counting down from the original cast.
export const phase = (key, anchor, at, rule, options = {}) => {
  const source = "s-" + key;
  // Four revisions have no suffix in the studio manifest, and one older
  // counterspell plate uses underscores. Keep game file names canonical.
  const clip = key === "rev-001_deny_A" ? "s-rev-001-deny-A"
    : ["rev-unweave", "rev-guard", "rev-brace", "rev-rill"].includes(key) ? source + "-R" : source;
  const media = catalogueMedia[clip] ?? incomingMedia[clip];
  if (!media) throw Error("Unknown catalogue clip " + clip);
  const phase = media.loop ? "loop" : anchor === "ray" ? "travel" : anchor === "c" ? "cast" : "impact";
  return { ...media, clip, phase, anchor, at, rule,
    ...(phase === "travel" ? { distance: 6 * media.dpi } : {}), ...options };
};
export const spell = (id, name, level, phases, extra = {}) => ({
  id, name, level, party: true, catalogue: true, areaTargets: true, count: 1, variant: phases[0].clip.slice(-1),
  ...extra, phases: phases.map((p, index) => ({ ...p, id: p.clip + "--" + id + "-" + index })),
});
