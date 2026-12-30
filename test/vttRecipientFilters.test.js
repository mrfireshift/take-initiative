// F4-11 of take-initiative-vtt (docs/PIANO_FASE_4B.md, F4-D18 (a), contract 1.16): the filters the VTT's server imports
// from dist-vtt/recipient-filters.js (src/platform/vtt/recipientFilters.js). The rules of recipientRules.js applied with
// the room's options and the scene's overrides, as the players' pages project them in the browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ID } from "../src/constants.js";
import {
  RECIPIENT_FILTERS_VERSION, channelRule, itemKeyWrites, itemMetadata, itemOwner, playerMetadata, reprojects, roomKeyWrites, roomMetadata,
  sceneKeyWrites, sceneMetadata,
} from "../src/platform/vtt/recipientFilters.js";

const META = `${ID}/meta`;
const ROOM_OPTIONS = `${ID}/options-room`;
const SCENE_OPTIONS = `${ID}/options-scene`;

const goblin = {
  attitude: "enemy", inInitiative: true, initiative: 12, hp: 13, hpMax: 40, tempHp: 5, epic: false,
  initiativeCard: { ac: 15, notes: "la trappola è a nord", characterBuild: { classes: [] } },
  conditions: { version: 2, instances: [{ id: "prone" }, { id: "hidden", mechanics: { gmOnly: true } }] },
  [`${ID}/spells`]: [{ name: "Scudo", targets: ["goblin"] }],
  deathSaves: { successes: 1 }, legendary: { max: 3, current: 2 }, bossState: { phase: 2 }, auras: ["x"], resources: { slots: 2 },
};

test("La pedina creata condivide solo la chiave anonima della sua anteprima",()=>{
  const reviewKey="b".repeat(32)+".0";
  const marker={reviewKey,casterId:"segreto",instanceId:"lancio",spellId:"tasha-evocare-bestia"};
  const project=spellSpirit=>itemMetadata({[META]:{...goblin,spellSpirit}},{uid:"aria",createdUserId:"gm"})[META];
  assert.deepEqual(project(marker).spellSpirit,{reviewKey});
  assert.equal(project({...marker,reviewKey:"segreto"}).spellSpirit,undefined);
  assert.doesNotMatch(JSON.stringify(project(marker)),/segreto|lancio|tasha-evocare-bestia/);
});

test("the module's version is of contract 1.16's major", () => {
  assert.equal(RECIPIENT_FILTERS_VERSION.split(".")[0], "1");
});

test("an enemy not one's own: what the tracker and the map need, its HP as the options say, never its card, its boss state, its auras", () => {
  const seen = itemMetadata({ [META]: goblin, other: { x: 1 }, [`${ID}/pin`]: { secret: true } }, { uid: "aria", createdUserId: "gm" })[META];
  // Defaults: an enemy's HP «hidden» everywhere, only whether it stands; no temporary HP.
  assert.deepEqual(seen, {
    attitude: "enemy", inInitiative: true, initiative: 12, epic: false, hp: 1, hpMax: 1,
    conditions: { version: 2, instances: [{ id: "prone" }] }, [`${ID}/spells`]: [{ name: "Scudo", targets: ["goblin"] }],
    deathSaves: { successes: 1 }, legendary: { max: 3, current: 2 },
  });
  // Keys of others pass; the GM's pins never.
  const all = itemMetadata({ [META]: goblin, other: { x: 1 }, [`${ID}/pin`]: { secret: true } }, { uid: "aria", createdUserId: "gm" });
  assert.deepEqual(Object.keys(all).sort(), [META, "other"].sort());
  // A down creature: 0 of 1.
  assert.deepEqual(itemMetadata({ [META]: { ...goblin, hp: 0 } }, { uid: "aria" })[META].hp, 0);
});

test("the HP follow the widest mode of the attitude among the surfaces, with the scene's override over the room's", () => {
  const room = { [ROOM_OPTIONS]: { playerView: { hp: { map: { enemy: "bar" } } } } };
  assert.deepEqual(pick(itemMetadata({ [META]: goblin }, { uid: "aria", room })[META]), { hp: 33, hpMax: 100 });
  const exact = { [ROOM_OPTIONS]: { playerView: { hp: { trackerCompact: { enemy: "exact" } } } } };
  assert.deepEqual(pick(itemMetadata({ [META]: goblin }, { uid: "aria", room: exact })[META]), { hp: 13, hpMax: 40, tempHp: 5 });
  const scene = { [SCENE_OPTIONS]: { overrides: { "playerView.hp": { mode: "override", value: {
    trackerClassic: { pc: "exact", ally: "exact", neutral: "hidden", enemy: "hidden" },
    trackerCompact: { pc: "exact", ally: "hidden", neutral: "hidden", enemy: "hidden" },
    map: { pc: "exact", ally: "exact", neutral: "hidden", enemy: "hidden" },
  } } } } };
  assert.deepEqual(pick(itemMetadata({ [META]: goblin }, { uid: "aria", room: exact, scene })[META]), { hp: 1, hpMax: 1 });
  // A creature hurt to almost nothing still stands, one barely hurt is not whole.
  assert.deepEqual(pick(itemMetadata({ [META]: { ...goblin, hp: 1, hpMax: 400 } }, { uid: "aria", room })[META]), { hp: 1, hpMax: 100 });
  assert.deepEqual(pick(itemMetadata({ [META]: { ...goblin, hp: 399, hpMax: 400 } }, { uid: "aria", room })[META]), { hp: 99, hpMax: 100 });
});

const pick = (meta) => Object.fromEntries(["hp", "hpMax", "tempHp"].filter((key) => key in meta).map((key) => [key, meta[key]]));

test("effects and boss details by the options; the class build only of characters and allies", () => {
  const room = { [ROOM_OPTIONS]: { playerView: { effects: { conditions: "hidden", spells: "summary" }, bossDetails: "summary", reminders: { showDeathSaves: false } } } };
  const seen = itemMetadata({ [META]: goblin }, { uid: "aria", room })[META];
  assert.deepEqual(seen.conditions, { version: 2, instances: [] });
  assert.deepEqual(seen[`${ID}/spells`], [{ name: "Incantesimo", targets: ["goblin"] }]);
  assert.equal("legendary" in seen, false);
  assert.equal("deathSaves" in seen, false);
  const ally = itemMetadata({ [META]: { ...goblin, attitude: "ally" } }, { uid: "aria" })[META];
  assert.deepEqual(ally.initiativeCard, { characterBuild: { classes: [] } });
});

test("the owner reads everything of their token: Take Initiative's assignment first, else Owlbear's creator", () => {
  const assigned = { ...goblin, attitude: "pc", assignedPlayer: { id: "aria" } };
  assert.equal(itemOwner({ [META]: assigned }, "gm"), "aria");
  assert.equal(itemOwner({ [META]: goblin }, "bruno"), "bruno");
  assert.deepEqual(itemMetadata({ [META]: assigned }, { uid: "aria", createdUserId: "gm" })[META], assigned);
  assert.deepEqual(itemMetadata({ [META]: goblin }, { uid: "bruno", createdUserId: "bruno" })[META], goblin);
  assert.notDeepEqual(itemMetadata({ [META]: assigned }, { uid: "bruno", createdUserId: "gm" })[META], assigned);
});

test("room, scene and players: the GM's keys never, the clocks only those shown, the others' last roll only", () => {
  const room = roomMetadata({ [ROOM_OPTIONS]: { a: 1 }, [`${ID}/initiativeCards`]: { Goblin: {} }, [`${ID}/hpMemory`]: {}, "altra/chiave": 1 });
  assert.deepEqual(Object.keys(room).sort(), [ROOM_OPTIONS, "altra/chiave"].sort());
  const scene = sceneMetadata({
    [`${ID}/state`]: { order: ["a"] }, [`${ID}/history`]: [1], [`${ID}/clocks`]: { clocks: [{ id: 1, visible: true }, { id: 2, visible: false }, { id: 3 }] },
  });
  assert.deepEqual(scene, { [`${ID}/state`]: { order: ["a"] }, [`${ID}/clocks`]: { clocks: [{ id: 1, visible: true }] } });
  assert.deepEqual(playerMetadata({ [`${ID}/dice/last-roll`]: { total: 7 }, segreto: 1 }), { [`${ID}/dice/last-roll`]: { total: 7 } });
});

test("writes, the options that change everything, the channels", () => {
  assert.deepEqual(itemKeyWrites(META), ["elevation", "climbing"]);
  assert.equal(itemKeyWrites(`${ID}/hpbar`), null);
  assert.equal(itemKeyWrites("altra/chiave"), null);
  assert.equal(roomKeyWrites(ROOM_OPTIONS), false);
  assert.equal(sceneKeyWrites(`${ID}/state`), false);
  assert.equal(reprojects("room", ROOM_OPTIONS), true);
  assert.equal(reprojects("scene", SCENE_OPTIONS), true);
  assert.equal(reprojects("room", `${ID}/ui`), false);
  assert.deepEqual(channelRule(`${ID}/speed-drag`), { send: "all", deliver: "gm" });
  assert.deepEqual(channelRule(`${ID}/effects-mutation-command`), { send: "gm", deliver: "gm" });
  assert.equal(channelRule("altro"), null);
});

test("the tracker's state (the VTT's F4-15): a hidden creature's extra initiatives never, the groups rolled never; the order whole", () => {
  const state = {
    order: ["hidden", "goblin", "aria"], current: 1, round: 2,
    paragonInits: { hidden: [20], goblin: [15, 5] }, seededGroups: { "enemy::Drago": { initiative: true } },
  };
  const seen = (id) => id !== "hidden";
  assert.deepEqual(sceneMetadata({ [`${ID}/state`]: state }, { seen }), {
    [`${ID}/state`]: { order: ["hidden", "goblin", "aria"], current: 1, round: 2, paragonInits: { goblin: [15, 5] } },
  });
  // A VTT older than contract 1.17 gives no `seen`: the extra initiatives stay, the groups still go.
  assert.deepEqual(sceneMetadata({ [`${ID}/state`]: state }, {})[`${ID}/state`].paragonInits, state.paragonInits);
  assert.equal(sceneMetadata({ [`${ID}/state`]: state }, {})[`${ID}/state`].seededGroups, undefined);
});
