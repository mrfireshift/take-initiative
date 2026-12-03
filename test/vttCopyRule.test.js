// UI-16 of take-initiative-vtt: what the GM may copy in the VTT (src/vttCopyRuleCore.js), and the platform layer that
// hands the rule to the host (offerCopyRule in src/platform/*/index.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyLeftOut, copyRefused, vttCopyVerdict } from "../src/vttCopyRuleCore.js";
import * as obr from "../src/platform/obr/index.js";
import * as vtt from "../src/platform/vtt/index.js";

const META = "com.thebigpicture.initiative/meta";
const token = (id, meta, extra = {}) => ({ id, layer: "CHARACTER", metadata: meta === undefined ? {} : { [META]: meta }, ...extra });
const monster = { monster: { source: "5etools", ref: "Goblin|MM" } };

test("player characters, recurring characters and characters with an identity are not copied", () => {
  assert.equal(copyRefused(token("a", { attitude: "pc" })), true);
  assert.equal(copyRefused(token("a", { attitude: "PC " })), true);
  assert.equal(copyRefused(token("a", { assignedPlayer: "player-1" })), true);
  // A named ally with its identity and no stat block.
  assert.equal(copyRefused(token("a", { actorProfileId: "actor_y", attitude: "ally" })), true);
  // A token in Take Initiative without a card and without an identity is copied.
  assert.equal(copyRefused(token("a", { hp: 4 })), false);
  assert.equal(copyRefused(token("a", { actorProfileId: "actor_x", initiativeCard: { ...monster, followsCharacter: true } })), true);
  // A boss without a stat block, with its identity (shared hit points).
  assert.equal(copyRefused(token("a", { actorProfileId: "actor_x", initiativeCard: {} })), true);
  // A monster with its stat block, a token in the initiative without identity, a bare token: copied.
  assert.equal(copyRefused(token("a", { actorProfileId: "actor_x", attitude: "hostile", initiativeCard: monster })), false);
  assert.equal(copyRefused(token("a", { inInitiative: true })), false);
  assert.equal(copyRefused(token("a")), false);
  assert.equal(copyRefused(null), false);
});

test("Take Initiative's own attachments are left out: it draws them again", () => {
  for (const key of ["condWidgetOf", "concWidgetOf", "hpWidgetOf", "hpbar", "condLabel", "bossSeam"]) {
    assert.equal(copyLeftOut({ id: "w", metadata: { [`com.thebigpicture.initiative/${key}`]: "t" } }), true, key);
  }
  assert.equal(copyLeftOut({ id: "torch", metadata: {} }), false);
  assert.equal(copyLeftOut({ id: "torch" }), false);
});

test("the verdict for the host: refused, left out, the copies' data", () => {
  const verdict = vttCopyVerdict([
    token("hero", { attitude: "pc" }),
    token("orc", { inInitiative: true, hp: 3, initiativeCard: monster }),
    { id: "ring", layer: "ATTACHMENT", attachedTo: "orc", metadata: { "com.thebigpicture.initiative/condWidgetOf": "orc" } },
    { id: "torch", layer: "ATTACHMENT", attachedTo: "orc", metadata: {} },
    // Only what stands on its own is refused: an attachment is left out or copied.
    { id: "pet", layer: "ATTACHMENT", attachedTo: "orc", metadata: { [META]: { attitude: "pc" } } },
  ]);
  // The copy keeps the original's data, as on Owlbear.
  assert.deepEqual(verdict, { refused: ["hero"], leftOut: ["ring"], metadata: {} });
  assert.deepEqual(vttCopyVerdict(null), { refused: [], leftOut: [], metadata: {} });
});

test("the platform layer: Owlbear takes no rule; the VTT hands it to a host of 1.6 and newer", () => {
  assert.equal(obr.offerCopyRule(vttCopyVerdict), false);
  const previous = globalThis.window;
  try {
    assert.equal(vtt.offerCopyRule(vttCopyVerdict), false);
    globalThis.window = { __tivttHost: { contractVersion: "1.5", sdk: {} } };
    assert.equal(vtt.offerCopyRule(vttCopyVerdict), false);
    const offered = [];
    globalThis.window = { __tivttHost: { contractVersion: "1.6", sdk: {}, offerCopyRule: (rule) => offered.push(rule) } };
    assert.equal(vtt.offerCopyRule(vttCopyVerdict), true);
    assert.equal(vtt.offerCopyRule(null), true);
    assert.deepEqual(offered, [vttCopyVerdict, null]);
    globalThis.window = { __tivttHost: { contractVersion: "1.6", sdk: {}, offerCopyRule: () => { throw new Error("no"); } } };
    assert.equal(vtt.offerCopyRule(vttCopyVerdict), false);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
