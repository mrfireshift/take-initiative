// LA-38: pure preparation for the GM. No scene selection, writes, initiative or registry access.
import { ACTOR_META_KEY, createActorProfileId } from "./actorIdentityCore.js";
import { monsterModelFromCard, monsterModelKey } from "./monsterModelCore.js";
import { monsterStatblockTextRecord, monsterStatblockTextView, isMonsterStatblockTextRecord } from "./monsterStatblockTextCore.js";
import { MONSTER_TOKEN_SIZES } from "./tokenSizeCore.js";
import { planHydratedMonsterExtras } from "./monsterHydrationExtrasCore.js";
import { setMonsterLegendary } from "./monsterLegendaryCore.js";
import { sanitizeInitiativeCard } from "./initiativeCards.js";

const keyOk = key => typeof key === "string" && key.length > 0 && key === monsterModelKey(key);
const size = value => new TextEncoder().encode(JSON.stringify(value)).length;
const limit = 512 * 1024;

// Reconstruct only fields that belong to a reusable stat block. Its text never travels on a token.
function snapshot(key, card, text) {
  if (!keyOk(key) || !card || size(card) > limit) return null;
  const model = monsterModelFromCard({ card: sanitizeInitiativeCard(card) }, 1);
  if (!model || model.key !== key) return null;
  let record = null;
  if (text != null) {
    if (!isMonsterStatblockTextRecord(text) || text.key !== key || monsterModelKey(text.ref) !== key) return null;
    record = monsterStatblockTextRecord({ ref: model.ref, name: model.name,
      ...(text.kind === "text" ? { text: text.data } : { fiveTools: text.data }) }, 1);
    if (!record) return null;
  }
  const value = { version: 1, key, card: model.card, text: record };
  return size(value) <= limit ? value : null;
}

function read(value) {
  return value?.version === 1 ? snapshot(value.key, value.card, value.text) : null;
}

export function legacySheetDraft(value) {
  const row=read(value);
  if (!row) return null;
  const {name,ref}=monsterModelFromCard({card:row.card},1);
  return {mode:"new",row:{...row,name,ref},legacy:true};
}

function preview(value) {
  const model = monsterModelFromCard({ card: value.card }, 1);
  const profile = model.card.monster;
  const view = value.text && monsterStatblockTextView(value.text);
  const lines = [
    model.card.armorClass != null ? "CA " + model.card.armorClass : "",
    profile.hitPoints ? "PF " + profile.hitPoints.value : "",
    model.card.notes,
    ...(view?.header || []).map(field => [field.label, field.text].filter(Boolean).join(" ")),
    ...(view?.sections || []).flatMap(section => [section.title,
      ...section.entries.map(entry => [entry.name, entry.text].filter(Boolean).join(" "))]),
  ];
  return { type: "preview", key: model.key, name: model.name, book: model.book,
    cells: MONSTER_TOKEN_SIZES[profile.tokenSize]?.cells ?? null,
    lines: lines.filter(line => typeof line === "string" && line.trim()) };
}

function prepare({ models, tokens }) {
  if (!Array.isArray(tokens) || !tokens.length || tokens.length > 64 ||
      !Array.isArray(models) || !models.length || models.length > tokens.length) return null;
  const copies = models.map(read);
  if (copies.some(value => !value)) return null;
  const ids = new Set();
  const items = [];
  for (const token of tokens) {
    const { id, index } = token ?? {};
    if (typeof id !== "string" || !id.trim() || id.length > 200 || ids.has(id) ||
        !Number.isInteger(index) || !copies[index]) return null;
    ids.add(id);
    const actorProfileId = createActorProfileId();
    const initiativeCard = { ...structuredClone(copies[index].card), actorProfileId, updatedAt: Date.now() };
    items.push({ id, type: "IMAGE", layer: "CHARACTER", metadata: { [ACTOR_META_KEY]: {
      attitude: "enemy", actorProfileId, initiativeCard,
    } } });
  }
  const plan = planHydratedMonsterExtras({ items, hydratedIds: [...ids] });
  const byId = new Map(items.map(item => [item.id, item]));
  for (const { itemId, hp, hpMax } of plan.hitPoints.updates) {
    Object.assign(byId.get(itemId).metadata[ACTOR_META_KEY], { hp, hpMax });
  }
  for (const { id, legendary } of plan.legendary) setMonsterLegendary(byId.get(id), legendary);
  const entries = items.map(({ id, metadata }, i) => {
    const meta = metadata[ACTOR_META_KEY];
    if (meta.initiativeCard.monster.hitPoints && meta.hpMax == null) throw Error("PF non validi");
    return { id, key: copies[tokens[i].index].key, meta: { ...meta, assetMonster: true } };
  });
  return { type: "prepare", entries };
}

// LA-43. Use the same two readers as the card editor. No actor, token or registry entry.
async function pasted(text, allow2024) {
  if (typeof text !== "string" || !text.trim() || text.length > 65536) return null;
  const { statblockTextImport } = await import("./monsterStatblockTextImportCore.js");
  return convertedMonsterCard(statblockTextImport(text, { allow2024 }));
}

export async function convertedMonsterCard(converted) {
  if (converted.error) return { type: "parseText", error: converted.error };
  const { parseCharacterSheetImport } = await import("./characterSheetImportCore.js");
  const { monsterProfileWithImportChoices } = await import("./monsterProfileCore.js");
  const parsed = parseCharacterSheetImport(JSON.stringify(converted.block));
  if (parsed.error || !parsed.monster?.ref) return { type: "parseText", error: parsed.error || "Mostro non riconosciuto." };
  const s = parsed.sections;
  const monster = monsterProfileWithImportChoices({ ...parsed.monster, multiattack: s.multiattack }, {
    hitPoints: parsed.hitPoints ? { value: parsed.hitPoints.average, formula: parsed.hitPoints.formula } : null,
    tokenSize: parsed.tokenSize, legendary: parsed.legendary,
  });
  const card = { ...s.stats, monster, notes: s.notes || "", abilityModifiers: s.abilities, savingThrows: s.saves,
    damageDefenses: s.defenses, characterBuild: s.classes, enabledClassFeatureIds: [], classFeaturesConfigured: true,
    spellbook: s.spells, quickActions: [...(s.attacks || []), ...(s.innate || [])].map((action, i) => ({ ...action, id: "import-" + i })) };
  const record = monsterStatblockTextRecord({ ref: monster.ref, name: parsed.name, fiveTools: converted.monster }, 1);
  const value = record && snapshot(monsterModelKey(monster.ref), card, record);
  return value ? { type: "parseText", value, summary: converted.summary, warnings: [...converted.report, ...parsed.unresolved] }
    : { type: "parseText", error: "Scheda non valida o troppo grande." };
}

export async function assetMonsterAnswer(request, models, getText, options = {}) {
  try {
    if (request?.type === "parseText") return await pasted(request.text, options.allow2024);
    if (request?.type === "saveText") {
      // Re-read the input. A caller cannot submit an arbitrary model to the GM's library.
      const { value } = await pasted(request.text, options.allow2024) || {};
      if (!value || value.key !== request.key) return null;
      const model = monsterModelFromCard({ card: value.card, origin: "import" });
      if ((await models()).some(entry => entry.key === value.key)) return { type: "saveText", status: "exists" };
      return { type: "saveText", status: await options.save(model, value.text) };
    }
    if (request?.type === "export" && keyOk(request.key)) {
      const model = (await models()).find(entry => entry.key === request.key);
      if (!model) return null;
      const value = snapshot(request.key, model.card, Object.hasOwn(model,"sheetText") ? model.sheetText : await getText(model.ref));
      return value && { type: "export", value };
    }
    if (request?.type === "preview") {
      const value = read(request.value);
      return value && preview(value);
    }
    if (request?.type === "prepare") return prepare(request);
  } catch { /* Invalid records and unavailable storage fail the whole request. */ }
  return null;
}
