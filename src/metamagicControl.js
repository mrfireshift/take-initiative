// The reroll and its cost stay together even when the row wraps.
export function rollMetamagicControl(documentRef, button, option) {
  const group=documentRef.createElement("span");
  group.style.display="inline-flex";
  group.style.alignItems="center";
  group.style.gap="4px";
  group.style.whiteSpace="nowrap";
  const price=documentRef.createElement("small");
  price.textContent=option.amount+(option.amount===1?" punto":" punti");
  const name=button.getAttribute("aria-label") || button.textContent;
  button.setAttribute("aria-label",name+" · "+price.textContent);
  price.setAttribute("aria-hidden","true");
  group.append(button,price);
  return group;
}
