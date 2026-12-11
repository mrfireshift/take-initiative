// L2 of the VTT (docs/PIANO_FASE_5.md): with addressed messages a death save of an assigned character goes to its
// player alone; every other reminder still goes to everybody, and a screen keeps its reminders as with one payload.
import assert from "node:assert/strict";
import test, { mock } from "node:test";

const broadcasts = [];
mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: {
      onReady() {},
      broadcast: { sendMessage: async (channel, data, options) => { broadcasts.push({ channel, data, destination: options?.destination }); } },
    },
  },
});

const { sendPlayerNotices } = await import("../src/options/reminderProjectionBroadcast.js");

const CHANNEL = "canale";
const heroSave = { activationId: "hero:death-save:1", targetPlayerIds: ["user-mario"] };
const mageSave = { activationId: "mage:death-save:1", targetPlayerIds: ["user-anna"] };
const npcSave = { activationId: "npc:death-save:1" };
const bless = { activationId: "bless:1", targetPlayerIds: ["user-anna"] };

test("L2: a death save to its player alone, the rest to everybody marked; without the capability one payload as before", async () => {
  const addressed = [];
  const send = async (recipients, channel, data) => { addressed.push({ recipients, channel, data }); return true; };
  broadcasts.length = 0;
  await sendPlayerNotices(CHANNEL, { type: "show-effect-save-notices", round: 2 }, [heroSave, bless, mageSave, npcSave], { available: () => true, send });
  assert.deepEqual(broadcasts.map(({ data, destination }) => [destination, data.deathSavesElsewhere, data.notices.map((notice) => notice.activationId)]),
    [["REMOTE", true, ["bless:1", "npc:death-save:1"]]], "an unassigned death save still goes to all");
  assert.deepEqual(addressed.map(({ recipients, data }) => [recipients.players, data.round, data.notices.map((notice) => notice.activationId)]),
    [[["user-mario"], 2, ["hero:death-save:1"]], [["user-anna"], 2, ["mage:death-save:1"]]]);
  // Death saves alone: nothing to everybody, so no screen closes its reminders.
  broadcasts.length = 0;
  addressed.length = 0;
  await sendPlayerNotices(CHANNEL, { type: "show-effect-save-notices" }, [heroSave], { available: () => true, send });
  assert.deepEqual(broadcasts, []);
  assert.equal(addressed.length, 1);
  // Owlbear: one payload to everybody, as before.
  broadcasts.length = 0;
  await sendPlayerNotices(CHANNEL, { type: "show-effect-save-notices" }, [heroSave, bless], { available: () => false, send });
  assert.deepEqual(broadcasts.map(({ data, destination }) => [destination, "deathSavesElsewhere" in data, data.notices.length]), [["REMOTE", false, 2]]);
});
