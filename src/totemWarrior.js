import { surgeSize } from "./wildMagicSize.js";
import { ID } from "./constants.js";
import { activeTransformation } from "./transformationFormsCore.js";
import { colossusReach } from "./transformationTokenSizeCore.js";

const path="barbaro-cammino-del-combattente-totemico";
export const WOLF_TRIP=path+"-sintonia-totemica-lupo";
export const EAGLE_SPIRIT=path+"-spirito-totemico-aquila";

export function wolfSizeBlocker(target) {
  const meta=target?.metadata?.[ID+"/meta"] || {};
  const form=activeTransformation(meta);
  // A customised icon's footprint alone does not establish a creature's rules size.
  const size=surgeSize(meta,form ? form.form?.size : meta.initiativeCard?.monster?.tokenSize);
  return ["huge","gargantuan"].includes(size) || colossusReach(target,meta) ? "Serve una creatura di taglia Grande o inferiore." : "";
}
