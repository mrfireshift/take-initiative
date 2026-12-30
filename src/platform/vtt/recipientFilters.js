// What the VTT's server leaves a player of Take Initiative's shared data (F4-11 of the VTT's docs/PIANO_FASE_4B.md,
// decision F4-D18 (a), contract 1.16; `seen` in the context since 1.17): the rules of recipientRules.js applied with Take Initiative's own options
// («Cosa vedono i giocatori», the room's options with the scene's overrides, src/options/), so that the logic stays
// here and the VTT only calls it. `npm run build:vtt` bundles this module alone into dist-vtt/recipient-filters.js; the
// server imports it at start. Pure, without the SDK or a window: it runs in Node.
//
// The VTT's own filters come first (hidden items and what is attached to them, the scenes not active, the library): what
// reaches these functions is already an entity the player may see. Each function answers the metadata of one entity as
// the player `uid` reads it. Keys nobody declared pass as they are on items, the room and the scenes (another
// extension's, the VTT's own); of another player's entry only the declared ones pass.
import { ID } from "../../constants.js";
import { ROOM_OPTIONS_KEY, SCENE_OPTIONS_KEY } from "../../options/optionsDefaults.js";
import { resolveOptions } from "../../options/optionsResolve.js";
import { projectSceneItemEffects } from "../../options/optionsProjection.js";
import { RECIPIENT_RULES, RECIPIENT_RULES_VERSION } from "./recipientRules.js";

// The module's own version: the VTT reads its major (contract 1.16). The rules' version comes along.
export const RECIPIENT_FILTERS_VERSION = "1.0";
export { RECIPIENT_RULES_VERSION };

const META = `${ID}/meta`;
const SPELLS = `${ID}/spells`;
const CONCENTRATION = `${ID}/concentration`;
const ATTITUDES = new Set(["pc", "ally", "neutral", "enemy"]);

const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const objectOf = (value) => (isObject(value) ? value : {});

// The player who owns a token: Take Initiative's assignment first, else Owlbear's creator.
export function itemOwner(metadata, createdUserId) {
  const { metaKey, field, fallback } = RECIPIENT_RULES.owner;
  let value = objectOf(metadata)[metaKey];
  for (const part of field) value = isObject(value) ? value[part] : undefined;
  if (typeof value === "string" && value) return value;
  return fallback === "createdUserId" && typeof createdUserId === "string" ? createdUserId : null;
}

// «Cosa vedono i giocatori» as it applies now: the room's options with the active scene's overrides.
function playerView(context) {
  const room = objectOf(objectOf(context?.room)[ROOM_OPTIONS_KEY]);
  const scene = objectOf(context?.scene)[SCENE_OPTIONS_KEY];
  return resolveOptions({ room, scene }).shared.playerView;
}

// F4-D16 (a): the widest HP mode of the creature's attitude among the surfaces.
function hpMode(view, attitude, modes) {
  const found = modes.surfaces.map((surface) => view.hp?.[surface]?.[attitude]).filter((mode) => modes.order.includes(mode));
  return found.sort((a, b) => modes.order.indexOf(a) - modes.order.indexOf(b))[0] ?? "hidden";
}

function reducedHp(meta, mode) {
  const hp = Number(meta.hp);
  const hpMax = Number(meta.hpMax);
  if (mode === "exact") return { hp: meta.hp, hpMax: meta.hpMax };
  const down = !(Number.isFinite(hp) && hp > 0);
  if (mode === "hidden" || !(Number.isFinite(hpMax) && hpMax > 0)) return { hp: down ? 0 : 1, hpMax: 1 };
  // A proportion of 100, never 0 while the creature stands, never 100 while it is hurt.
  const share = Math.max(0, Math.min(1, (Number.isFinite(hp) ? hp : 0) / hpMax));
  let hundredth = Math.round(share * 100);
  if (!down && hundredth === 0) hundredth = 1;
  if (share < 1 && hundredth === 100) hundredth = 99;
  return { hp: hundredth, hpMax: 100 };
}

// A token's `${ID}/meta` for a player who does not own it.
function reduceTokenMeta(meta, reduce, context) {
  const view = playerView(context);
  const attitude = ATTITUDES.has(String(meta.attitude ?? "").toLowerCase()) ? String(meta.attitude).toLowerCase() : "neutral";
  const out = {};
  for (const field of reduce.keep) if (Object.hasOwn(meta, field)) out[field] = meta[field];
  // Only the anonymous preview handoff is public. Do not expose the caster or the cast.
  const reviewKey = meta.spellSpirit?.reviewKey;
  const pack=meta.spellPack;
  if (typeof pack?.reviewKey==="string" && /^[a-f0-9]{32}\.\d{1,2}$/.test(pack.reviewKey)) {
    out.spellPack={reviewKey:pack.reviewKey};
    if (/^[a-f0-9]{32}$/.test(pack.group)) out.spellPack.group=pack.group;
  }
  if (typeof reviewKey==="string" && /^[a-f0-9]{32}\.0$/.test(reviewKey)) out.spellSpirit = {reviewKey};
  const { byPolicy } = reduce;
  if (Object.hasOwn(meta, "hp") || Object.hasOwn(meta, "hpMax")) {
    const mode = hpMode(view, attitude, byPolicy.hp.modes);
    const hp = reducedHp(meta, mode);
    if (Object.hasOwn(meta, "hp")) out.hp = hp.hp;
    if (Object.hasOwn(meta, "hpMax")) out.hpMax = hp.hpMax;
    if (mode === byPolicy.tempHp.onlyMode && Object.hasOwn(meta, "tempHp")) out.tempHp = meta.tempHp;
  }
  // Conditions without the GM's own, spells and concentration: as the players' map shows them.
  const effects = projectSceneItemEffects({ metadata: { [META]: meta } }, {
    role: "PLAYER", policy: view.effects ?? {}, metaKey: META, spellsKey: SPELLS, concentrationKey: CONCENTRATION,
  }).metadata[META];
  for (const field of ["conditions", SPELLS, CONCENTRATION]) if (Object.hasOwn(effects, field)) out[field] = effects[field];
  if (view.reminders?.showDeathSaves !== false && Object.hasOwn(meta, "deathSaves")) out.deathSaves = meta.deathSaves;
  if (view.bossDetails === "full") {
    for (const field of ["legendary", "legendaryResistances", "paragon"]) if (Object.hasOwn(meta, field)) out[field] = meta[field];
  }
  const card = byPolicy.initiativeCard;
  if (isObject(meta.initiativeCard) && card.onlyAttitudes.includes(attitude)) {
    const kept = Object.fromEntries(card.keepFields.filter((field) => Object.hasOwn(meta.initiativeCard, field)).map((field) => [field, meta.initiativeCard[field]]));
    if (Object.keys(kept).length) out.initiativeCard = kept;
  }
  return out;
}

// One key's value under its read rule; undefined: the key does not reach the player.
function readKey(rule, value, { owner }, context) {
  const read = rule?.read ?? "all";
  if (read === "all") return value;
  if (read === "gm") return undefined;
  if (read === "owner" || read === "self") return owner ? value : undefined;
  if (isObject(read) && isObject(read.reduce)) {
    if (owner) return value;
    const { reduce } = read;
    if (reduce.keep) return isObject(value) ? reduceTokenMeta(value, reduce, context) : value;
    // Fields keyed by item id keep only the items the player sees (all of them with a VTT older than 1.17, which gives
    // no `seen`); fields the players never need go.
    if ((reduce.onlySeenKeys || reduce.drop) && isObject(value)) {
      const out = { ...value };
      for (const field of reduce.drop ?? []) delete out[field];
      const seen = typeof context?.seen === "function" ? context.seen : null;
      for (const field of reduce.onlySeenKeys ?? []) {
        if (seen && isObject(out[field])) out[field] = Object.fromEntries(Object.entries(out[field]).filter(([id]) => seen(id)));
      }
      return out;
    }
    if (reduce.listField && isObject(value) && Array.isArray(value[reduce.listField])) {
      const where = Object.entries(reduce.onlyWhere ?? {});
      return { ...value, [reduce.listField]: value[reduce.listField].filter((entry) => isObject(entry) && where.every(([field, wanted]) => entry[field] === wanted)) };
    }
    return value;
  }
  return undefined;
}

function filterKeys(metadata, rules, facts, context, undeclared) {
  const out = {};
  for (const [key, value] of Object.entries(objectOf(metadata))) {
    const rule = rules[key];
    const kept = rule ? readKey(rule, value, facts, context) : undeclared ? value : undefined;
    if (kept !== undefined) out[key] = kept;
  }
  return out;
}

// `context`: { room, scene }, the metadata of the room and of the active scene, for the options.
export function itemMetadata(metadata, { uid, createdUserId, room, scene } = {}) {
  const owner = !!uid && itemOwner(metadata, createdUserId) === uid;
  return filterKeys(metadata, RECIPIENT_RULES.items, { owner }, { room, scene }, true);
}

export function roomMetadata(metadata, { room, scene } = {}) {
  return filterKeys(metadata, RECIPIENT_RULES.room, { owner: false }, { room, scene }, true);
}

export function sceneMetadata(metadata, { room, scene, seen } = {}) {
  return filterKeys(metadata, RECIPIENT_RULES.scene, { owner: false }, { room, scene, seen }, true);
}

// Another player's entry (the own one reaches its player whole).
export function playerMetadata(metadata, { room, scene } = {}) {
  return filterKeys(metadata, RECIPIENT_RULES.player, { owner: false }, { room, scene }, false);
}

// A key of the room or of the active scene whose change may change how every token is seen: the options.
export function reprojects(col, key) {
  return (col === "room" && key === ROOM_OPTIONS_KEY) || (col === "scene" && key === SCENE_OPTIONS_KEY);
}

// What a player writes: of a token they own, "all" of a key or only these fields of it; null: nothing. Keys nobody
// declared: nothing.
export function itemKeyWrites(key) {
  const owner = RECIPIENT_RULES.items[key]?.write?.owner;
  return owner === "all" ? "all" : Array.isArray(owner) ? [...owner] : null;
}

const playersWrite = (rule) => rule?.write === "all";
export const roomKeyWrites = (key) => playersWrite(RECIPIENT_RULES.room[key]);
export const sceneKeyWrites = (key) => playersWrite(RECIPIENT_RULES.scene[key]);

// Who may send on a channel and who receives it: { send, deliver }, "all" or "gm"; null for a channel nobody declared.
export function channelRule(channel) {
  const rule = RECIPIENT_RULES.channels[channel];
  return rule ? { send: rule.send, deliver: rule.deliver } : null;
}
