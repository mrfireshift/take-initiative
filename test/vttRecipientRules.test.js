// F4-6 of take-initiative-vtt (docs/PIANO_FASE_4B.md, F4-D10): the declaration of who reads and who writes Take
// Initiative's shared data online (src/platform/vtt/recipientRules.js). Its shape, and that no shared key is left out:
// a new room or scene key with an owner in METADATA_OWNERSHIP must be declared before it ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ID } from "../src/constants.js";
import { METADATA_OWNERSHIP, TAKE_INITIATIVE_ROOM_METADATA_KEYS } from "../src/metadataKeyScoped.js";
import { CHANNELS, ITEM_KEYS, PLAYER_KEYS, RECIPIENT_RULES, ROOM_KEYS, SCENE_KEYS } from "../src/platform/vtt/recipientRules.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const READERS = new Set(["all", "gm", "owner", "self"]);
const WRITERS = new Set(["gm", "owner", "self"]);
// Declared ahead of the code that will use them (§12.2 of the VTT's docs/STUDIO_FUNZIONALITA_EVOLUTIVE.md).
const FUTURE = new Set([`${ID}/region`, `${ID}/pin`, `${ID}/encounter`, `${ID}/encounters`]);
// Names the code composes from another constant.
const COMPOSED = { [`${ID}/turn-notice/replay`]: "`${TURN_NOTICE_CHANNEL}/replay`" };

const sources = () => {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|ts)$/.test(entry.name) && !full.endsWith("recipientRules.js")) out.push(readFileSync(full, "utf8"));
    }
  };
  walk(path.join(ROOT, "src"));
  return out.join("\n");
};

test("every rule names its readers and its writers with the known words", () => {
  for (const group of [ITEM_KEYS, SCENE_KEYS, ROOM_KEYS, PLAYER_KEYS]) {
    for (const [key, rule] of Object.entries(group)) {
      assert.ok(key.startsWith(`${ID}/`), key);
      assert.ok(READERS.has(rule.read) || (rule.read && typeof rule.read.reduce === "object"), `${key}: read`);
      const write = rule.write;
      assert.ok(WRITERS.has(write) || (write && write.gm === "all" && Array.isArray(write.owner)), `${key}: write`);
    }
  }
  for (const [channel, rule] of Object.entries(CHANNELS)) {
    assert.ok(channel.startsWith(`${ID}/`), channel);
    assert.ok(["all", "gm"].includes(rule.send) && ["all", "gm"].includes(rule.deliver), channel);
  }
  assert.equal(RECIPIENT_RULES.version, 1);
  assert.deepEqual(RECIPIENT_RULES.owner, { metaKey: `${ID}/meta`, field: ["assignedPlayer", "id"], fallback: "createdUserId" });
});

test("every room and scene key with an owner is declared", () => {
  const declared = new Set([...Object.keys(SCENE_KEYS), ...Object.keys(ROOM_KEYS)]);
  for (const { key } of Object.values(METADATA_OWNERSHIP)) assert.ok(declared.has(key), `${key} non dichiarata`);
  for (const key of TAKE_INITIATIVE_ROOM_METADATA_KEYS) assert.ok(key in ROOM_KEYS, `${key} non dichiarata tra quelle di stanza`);
});

test("every declared key and channel exists in the code, but those declared ahead", () => {
  const code = sources();
  const suffix = (name) => name.slice(ID.length);
  for (const name of [...Object.keys(ITEM_KEYS), ...Object.keys(SCENE_KEYS), ...Object.keys(ROOM_KEYS), ...Object.keys(PLAYER_KEYS), ...Object.keys(CHANNELS)]) {
    if (FUTURE.has(name)) continue;
    if (COMPOSED[name]) { assert.ok(code.includes(COMPOSED[name]), `${name} non trovata nel codice`); continue; }
    assert.ok(code.includes(`\${ID}${suffix(name)}`) || code.includes(`ID + "${suffix(name)}"`) || code.includes(`"${name}"`) || code.includes(`'${name}'`), `${name} non trovata nel codice`);
  }
});

test("a player who does not own a monster never reads its card, its boss state or its resources", () => {
  const reduced = ITEM_KEYS[`${ID}/meta`].read.reduce;
  for (const secret of ["initiativeCard", "bossActionState", "bossLinkResistance", "customAuras", "classFeatureState", "pcAttackState", "sharedHp", "monster"]) {
    assert.ok(!reduced.keep.includes(secret), secret);
  }
  assert.deepEqual(reduced.byPolicy.initiativeCard, { keepFields: ["characterBuild"], onlyAttitudes: ["pc", "ally"] });
  // F4-D16 (a): the HP as «Cosa vedono i giocatori» shows them, never a rule left pending.
  assert.equal(reduced.byPolicy.hp.modes.bar, "proportion100");
  assert.equal(reduced.byPolicy.hp.modes.hidden, "downOrNot");
  assert.deepEqual(reduced.byPolicy.tempHp, { policy: "playerView.hp", onlyMode: "exact" });
  assert.ok(!JSON.stringify(RECIPIENT_RULES).includes("pending"));
  // The owner of a character writes only its height.
  assert.deepEqual(ITEM_KEYS[`${ID}/meta`].write, { gm: "all", owner: ["elevation", "climbing"] });
});
