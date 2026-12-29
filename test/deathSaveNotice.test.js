// The death saves leave the shared reminder popover for a popup of their own; the table screen can be spared them.
import assert from "node:assert/strict";
import test, { mock } from "node:test";

const opened = [];
const closed = [];
mock.module("@owlbear-rodeo/sdk", {
  exports: {
    default: {
      viewport: { getWidth: async () => 1200, getHeight: async () => 800 },
      popover: { open: async (options) => { opened.push(options); }, close: async (id) => { closed.push(id); } },
      broadcast: { onMessage: () => () => {} },
    },
  },
});
const { receiveDeathSaveNotices, splitDeathSaveNotices, withdrawHistoryReplayDeathSaves } = await import("../src/deathSaveNoticeHost.js");
const { projectReminderNotice } = await import("../src/options/optionsProjection.js");
const { deathSaveDisplayState } = await import("../src/deathSaveCore.js");

const deathSave = (id = "aria:death-save:2:0:aria") => ({
  activationId: id, effectName: "TS contro la morte", saveLabel: "Successi ○○○ · Fallimenti ○○○",
  kind: "effect-reminder", resolution: { version: 1, mode: "death-save", target: { id: "aria" } },
  target: { id: "aria", name: "Aria" },
});
const concentration = { activationId: "mira:concentration:2:0:aria", effectName: "Concentrazione", saveLabel: "TS COS" };

test("the death saves are taken out of the shared reminder payload", () => {
  const { deathSaves, rest } = splitDeathSaveNotices({ type: "show-effect-save-notices", notices: [concentration, deathSave()] });
  assert.deepEqual(deathSaves.map((notice) => notice.activationId), ["aria:death-save:2:0:aria"]);
  assert.deepEqual(rest.notices, [concentration]);
  const plain = { type: "show-effect-save-notices", notices: [concentration] };
  assert.equal(splitDeathSaveNotices(plain).rest, plain, "a payload without death saves goes on untouched");
});

test("one popup per death save: a reconcile does not reopen it, an Undo re-arm does", async () => {
  opened.length = 0;
  await receiveDeathSaveNotices([deathSave("bran:death-save:3:1:bran")]);
  await receiveDeathSaveNotices([deathSave("bran:death-save:3:1:bran")]);
  assert.equal(opened.length, 1);
  assert.match(opened[0].url, /^\/death-save-notice\.html\?payload=/u);
  await receiveDeathSaveNotices([deathSave("bran:death-save:3:1:bran")], ["bran:death-save:3:1:bran"]);
  assert.equal(opened.length, 2);
});

test("the table screen can be spared the death saves; the GM always gets them", () => {
  const policy = { visibility: "full", showDc: true, showCaster: true, showDeathSaves: false };
  assert.equal(projectReminderNotice(deathSave(), { role: "PLAYER", policy }), null);
  assert.ok(projectReminderNotice(concentration, { role: "PLAYER", policy }), "other reminders still reach players");
  assert.ok(projectReminderNotice(deathSave(), { role: "GM", policy }).resolution, "the GM keeps the buttons");
  const shown = projectReminderNotice(deathSave(), { role: "PLAYER", policy: { ...policy, showDeathSaves: true } });
  assert.equal(shown.resolution, undefined, "players never get the buttons");
});

test("the next Undo closes the death save the previous Undo reopened, unless it reopens it again", async () => {
  const id = "cara:death-save:4:2:cara";
  const undo = (activationIds) => withdrawHistoryReplayDeathSaves({ type: "history-undo-reminders", activationIds });
  await undo([id]);
  await receiveDeathSaveNotices([deathSave(id)], [id]);
  closed.length = 0;
  await undo([id]);
  assert.equal(closed.length, 0, "the same Undo replay keeps it");
  await undo([]);
  assert.deepEqual(closed, ["com.thebigpicture.initiative/death-save-notice"]);
  closed.length = 0;
  await undo([]);
  assert.equal(closed.length, 0, "nothing left to close");
});

test("hidden death save veils tally and outcome on table/player, stays visible on GM, and reveals on natural 20", () => {
  const gmHidden = deathSaveDisplayState({ role: "GM", hideOutcome: true, successes: 2, failures: 1, resolved: true });
  assert.equal(gmHidden.veiled, false);
  assert.equal(gmHidden.shownSuccesses, 2);
  assert.equal(gmHidden.shownFailures, 1);

  const playerHidden = deathSaveDisplayState({ role: "PLAYER", hideOutcome: true, successes: 2, failures: 1, resolved: true });
  assert.equal(playerHidden.veiled, true);
  assert.equal(playerHidden.shownSuccesses, 0);
  assert.equal(playerHidden.shownFailures, 0);
  assert.equal(playerHidden.cardResult, "");
  assert.equal(playerHidden.statusText, "Esito nascosto dal GM");
  assert.equal(playerHidden.shouldAutoClose, true);

  const playerDeadHidden = deathSaveDisplayState({ role: "PLAYER", hideOutcome: true, failures: 3, dead: true });
  assert.equal(playerDeadHidden.veiled, true);
  assert.equal(playerDeadHidden.cardResult, "", "dead border never leaks while hidden");
  assert.equal(playerDeadHidden.statusText, "Esito nascosto dal GM");

  const playerNat20 = deathSaveDisplayState({ role: "PLAYER", hideOutcome: true, revived: true });
  assert.equal(playerNat20.veiled, false, "natural 20 always reveals on the table");
  assert.equal(playerNat20.cardResult, "revived");
  assert.equal(playerNat20.shownSuccesses, 3);
  assert.match(playerNat20.statusText, /20 naturale/);
});
