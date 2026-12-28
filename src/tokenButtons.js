import { offerItemButtons } from "#platform";

// The host accepts a single offer. Retain the latest elevation offer, even while a compass covers it.
let elevation = null, compass = null;
function publish() {
  if (!compass) return offerItemButtons(elevation);
  const current = compass;
  const other = elevation;
  const buttons = [...current.buttons, ...(other?.buttons || []).filter(b => b.item !== current.item)];
  return offerItemButtons({buttons,press: button =>
    button.item === current.item ? current.press(button) : other?.press(button)});
}
export function offerElevationButtons(offer) {
  elevation = offer;
  return publish();
}
export function offerCompass(offer) {
  compass = offer;
  return publish();
}
