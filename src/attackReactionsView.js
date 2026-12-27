// CAP-REACTION, lotto 1: the target's reactions under the target of the PC attack console and the Boss console
// (attackReactionsCore.js). Rebuilt only when what it shows changes, so a retaliation amount being typed stays.
import { attackTargetReactions } from "./attackReactionsCore.js";

function element(documentRef, tag, text = "", className = "") {
  const node = documentRef.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// box: the container; context: attackTargetReactions' input; handlers: retaliate(row, amount), cast(offer);
// buttonClass: the console's own small button; compact: the datum that counts on one line, the whole rule in its tooltip.
export function renderAttackReactions(box, context = {}, {
  busy = false, retaliate = null, cast = null, majesty = null, natureSanctuary = null, buttonClass = "mini-button", documentRef = globalThis.document, compact = false,
} = {}) {
  if (!box) return;
  const model = attackTargetReactions(context);
  const signature = JSON.stringify([context.target?.id || "", model, busy]);
  if (box.dataset.signature === signature) return;
  box.dataset.signature = signature;
  box.replaceChildren();
  const note = (row) => {
    const paragraph = element(documentRef, "p", compact ? row.short : row.text, "attack-reaction-note");
    if (compact) paragraph.title = row.text;
    return paragraph;
  };
  const rows = [];
  if (model.sanctuary) rows.push(note(model.sanctuary));
  for (const [row,resolve] of [[model.majesty,majesty],[model.natureSanctuary,natureSanctuary]]) {
    if (!row || (row.blocked && context.majestyInPreview)) continue;
    const line=element(documentRef,"div","","attack-reaction");
    line.append(note(row));
    if (resolve && (row.key || row===model.natureSanctuary)) for (const [label,success] of [["Fallito",false],["Superato",true]]) {
      const button=element(documentRef,"button",label,buttonClass);
      button.type="button";
      button.disabled=busy;
      button.addEventListener("click",()=>void resolve(row,success));
      line.append(button);
    }
    rows.push(line);
  }
  for (const row of model.retaliations) {
    const line = element(documentRef, "div", "", "attack-reaction");
    // A fixed amount (Armor of Agathys) asks no roll: the button applies it.
    const fixed = Number.isFinite(Number(row.amount)) && Number(row.amount) > 0;
    const input = fixed ? null : element(documentRef, "input", "", "attack-reaction-amount");
    if (input) {
      input.type = "number";
      input.min = "0";
      input.placeholder = row.dice;
      input.setAttribute("aria-label", `Danni di ${row.label}`);
      input.dataset.retaliation = row.instanceId;
    }
    const button = element(documentRef, "button", fixed ? `Applica ${row.amount}` : "Applica", buttonClass);
    button.type = "button";
    button.disabled = busy;
    button.dataset.retaliationApply = row.instanceId;
    button.addEventListener("click", () => {
      if (typeof retaliate === "function") void retaliate(row, fixed ? row.amount : input.value);
    });
    // Enter in the amount applies this retaliation only (lot L17, AT-03): it does not reach the console's own Enter
    // (the PC console's main button) nor submit the Boss console's form with its average damage.
    input?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!button.disabled) button.click();
    });
    line.append(note(row), ...(input ? [input] : []), button);
    rows.push(line);
  }
  for (const offer of model.offers) {
    const line = element(documentRef, "div", "", "attack-reaction");
    const button = element(documentRef, "button", offer.direct ? offer.label : `${offer.label} ›`, buttonClass);
    button.type = "button";
    button.disabled = busy;
    button.dataset.reactionSpell = offer.spellId;
    button.addEventListener("click", () => {
      if (typeof cast === "function") void cast(offer);
    });
    line.append(note(offer), button);
    rows.push(line);
  }
  box.append(...rows);
  box.hidden = !rows.length;
}
