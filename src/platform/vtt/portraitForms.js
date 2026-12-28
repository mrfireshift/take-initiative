// Local transitions from the already visible character before and after a confirmed change.
// The family sets the reveal direction even if its shared release film uses a different take.
import { incomingMedia } from "../../catalogueIncoming.js";
import { radial, rising } from "./portraitReveal.js";

const masks = new Map([
  ["animal-shapes", rising], ["enlarge-reduce", radial], ["giant-insect", rising],
  ["polymorph", radial], ["xanathar-metamorfosi-di-massa", radial],
  ["true-polymorph", rising], ["shapechange", radial],
]);

export function formMotion({ event, caster, layer, target, clip }) {
  const mask = masks.get(event.spellId);
  if (!mask || layer.persistent || layer.oneShot) return [];
  const actor = layer.attachedTo === "caster" ? caster : target;
  const film = incomingMedia[clip];
  if (!actor || !film || !Number.isInteger(film.accent) || film.accent < 10 || film.loop) return [];
  const transition = { from: film.accent-10, to: film.accent+11, side:152, mask };
  return [{ id: actor.id, keys: [[0,0,0], [film.frames,0,0]], transition }];
}
