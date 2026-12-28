import OBR from "@owlbear-rodeo/sdk";

// Lot L16: a token the GM keeps hidden never shows up on the players' screens, and neither does an animation that
// starts from it or reaches it. Such a broadcast stays on this client (the GM's): "LOCAL" instead of "ALL".
export async function broadcastDestinationForTokens(ids, permitted = token => token.visible !== false) {
  const wanted = [...new Set((Array.isArray(ids) ? ids : [ids]).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!wanted.length) return "ALL";
  try {
    const items = await OBR.scene.items.getItems(wanted);
    return wanted.every(id => items.some(item => item?.id === id && permitted(item))) ? "ALL" : "LOCAL";
  } catch {
    return "LOCAL";
  }
}
