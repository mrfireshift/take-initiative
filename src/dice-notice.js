// Another player's roll, replayed in 3D (docs/PIANO_DADI_ONLINE.md, lot D-4). The background's host
// (diceRollHost.js) opens this window with the roll in its URL and closes it when told the replay is over. The dice
// show the values the roller drew, in the roller's style.
import OBR from "@owlbear-rodeo/sdk";
import { diceRollDetail, normalizeDiceRollRecord } from "./diceCore.js";
import { DICE_NOTICE_DONE_CHANNEL, diceRollHeading } from "./diceTrayCore.js";
import { runtimeOptionsService, startRuntimeOptions } from "./options/optionsRuntime.js";
import { selectDiceSoundsEnabled } from "./options/optionsSelectors.js";

// How long the result stays on screen once the dice stop.
const RESULT_HOLD_MS = 3500;

const $ = (id) => document.getElementById(id);
let record = null;
// TD-4 of the VTT: the table's notice is bigger (diceRollHost.js says by how much).
const noticeScale = Number(new URLSearchParams(location.search).get("scale"));
if (Number.isFinite(noticeScale) && noticeScale > 1 && noticeScale <= 6) document.documentElement.style.setProperty("--notice-scale", String(noticeScale));
try { record = normalizeDiceRollRecord(JSON.parse(new URLSearchParams(location.search).get("roll") || "null")); } catch {}

let doneSent = false;
function done() {
  if (doneSent || !record) return;
  doneSent = true;
  void OBR.broadcast.sendMessage(DICE_NOTICE_DONE_CHANNEL, { id: record.id }, { destination: "LOCAL" }).catch(() => {});
}

if (record) {
  $("who").textContent = diceRollHeading(record);
  $("formula").textContent = record.formula;
  $("formula").title = diceRollDetail(record);
  $("total").textContent = "…";
}
$("shell").addEventListener("click", done);

OBR.onReady(async () => {
  if (!record) return done();
  try {
    await startRuntimeOptions().catch(() => {});
    let soundsOn = true;
    try { soundsOn = runtimeOptionsService.get(selectDiceSoundsEnabled) !== false; } catch {}
    const [{ createDiceTray }, sound] = await Promise.all([
      import("./diceScene.js"),
      // Lot D-5: the others' dice sound too. The browser may keep this window quiet, as nobody clicked in it.
      soundsOn ? import("./diceSound.js").then(({ createDiceSound }) => createDiceSound({ base: import.meta.env.BASE_URL || "/" })) : null,
    ]);
    sound?.unlock();
    const canvas = $("tray");
    // A hidden Owlbear tab draws no animation frames: the dice go straight to where they stop.
    const tray = await createDiceTray({ canvas, base: import.meta.env.BASE_URL || "/", reducedMotion: document.hidden ? true : null });
    tray.resize(canvas.clientWidth, canvas.clientHeight);
    // TD-5 of the VTT: real dice written by hand are laid on their values, with no throw and no sound.
    await tray.roll(record, {
      style: record.style,
      still: record.manual === true,
      ...(sound && record.manual !== true ? { onPrepare: (sounds) => sound.prepare(sounds), onImpact: (impact) => void sound.play(impact) } : {}),
    });
  } catch (error) {
    console.warn("[dice-notice] riproduzione:", error?.message || error);
  }
  $("total").textContent = String(record.total);
  $("formula").textContent = diceRollDetail(record);
  setTimeout(done, RESULT_HOLD_MS);
});
