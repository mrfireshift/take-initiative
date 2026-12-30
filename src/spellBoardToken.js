import OBR, { buildImage } from "@owlbear-rodeo/sdk";
import { ID } from "./constants.js";
import {
  SPELL_BOARD_TOKEN_META_KEY,
  getSpellBoardTokenRule,
  spellBoardTokenItems,
  spellBoardTokenCanonicalMetadata,
  spellBoardTokenDisplayName,
  spellBoardTokenMetadata,
  spellBoardTokenAssetPath,
  spellBoardTokenAssetPixelSize,
  spellBoardTokenScale,
} from "./spellBoardTokenCore.js";

const META_KEY = `${ID}/meta`;

function assetUrl(path) {
  const origin = String(globalThis.location?.origin || "http://localhost");
  return new URL(path, origin).href;
}

// The temporary PROP uses the same art, scale and anonymous handoff as its CHARACTER.
export function spiritImage(path, cells, position, name) {
  return buildImage({width:512,height:512,url:path.startsWith("/files/")?path:assetUrl(path),mime:path.endsWith(".svg")?"image/svg+xml":"image/webp"},
    {dpi:512,offset:{x:256,y:256}}).position(position).scale({x:cells,y:cells}).rotation(0)
    .name(name).plainText(name).textItemType("LABEL");
}

export function buildSpiritPreview(rule, position, requestId, key, index=0) {
  const {spirit,spaceCells,label} = rule.boardToken;
  return spiritImage(spirit,spaceCells,position,"Anteprima: "+label)
    .layer("PROP").locked(true).disableHit(true).visible(true)
    .metadata({[SPELL_BOARD_TOKEN_META_KEY]:{kind:"spell-board-token",spellId:rule.spellId,
      instanceId:"preview:"+requestId, reviewKey:key+"."+index}}).build();
}

export function buildSpellBoardTokenItem({
  entityId = "",
  reviewKey = "",
  reviewIndex = 0,
  spellId = "",
  instanceId = "",
  casterId = "",
  slotLevel = null,
  casterHpMax = null,
  casterAttitude = "",
  casterName = "",
  objectSize = "",
  position = null,
  number = null,
} = {}) {
  const rule = getSpellBoardTokenRule(spellId);
  if (!rule) throw new Error("spell-board-token-rule-required");
  if (!position || !Number.isFinite(Number(position.x)) || !Number.isFinite(Number(position.y))) {
    throw new Error("spell-board-token-position-required");
  }
  const itemName = spellBoardTokenDisplayName(spellId, casterName, number);
  const boardTokenMetadata = spellBoardTokenMetadata({
    spellId,
    instanceId,
    casterId,
    slotLevel,
    casterHpMax,
    objectSize,
    number,
  });
  if (typeof reviewKey === "string" && /^[0-9a-f]{32}$/.test(reviewKey) && Number.isInteger(reviewIndex)) {
    boardTokenMetadata.reviewKey = reviewKey + "." + reviewIndex;
  }
  const canonicalMetadata = spellBoardTokenCanonicalMetadata({
    spellId,
    casterHpMax,
    objectSize,
    attitude: casterAttitude,
  });
  const assetPath = spellBoardTokenAssetPath(spellId, objectSize);
  const imageSize = spellBoardTokenAssetPixelSize(spellId, objectSize);
  const imageMime = assetPath.toLowerCase().endsWith(".webp")
    ? "image/webp"
    : "image/svg+xml";
  const builder = buildImage(
    {
      width: imageSize,
      height: imageSize,
      url: assetUrl(assetPath),
      mime: imageMime,
    },
    {
      dpi: imageSize,
      offset: { x: imageSize / 2, y: imageSize / 2 },
    },
  );
  if (String(entityId || "").trim()) builder.id(String(entityId).trim());
  return builder
    .position({ x: Number(position.x), y: Number(position.y) })
    .plainText(itemName)
    .textItemType("LABEL")
    .textPadding(0)
    .fontFamily('"Helvetica Neue", Helvetica, Arial, sans-serif')
    .fontSize(16)
    .fontWeight(700)
    .textLineHeight(1)
    .textAlign("CENTER")
    .textAlignVertical("MIDDLE")
    .textFillColor("#f8fafc")
    .textStrokeColor("rgba(2,6,23,.9)")
    .textStrokeWidth(2)
    .scale(spellBoardTokenScale(spellId, objectSize))
    .rotation(0)
    .locked(false)
    .disableHit(false)
    .layer("PROP")
    .visible(true)
    .metadata({
      ...(canonicalMetadata ? { [META_KEY]: canonicalMetadata } : {}),
      [SPELL_BOARD_TOKEN_META_KEY]: boardTokenMetadata,
    })
    .name(itemName)
    .build();
}

export async function getSpellBoardTokenItems(selector = {}) {
  const items = await OBR.scene.items.getItems((item) => (
    item?.layer === "PROP" && !!item?.metadata?.[SPELL_BOARD_TOKEN_META_KEY]
  ));
  return spellBoardTokenItems(items, selector);
}
