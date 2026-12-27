// UR-17a. One question at a time in this plugin window. Keep it outside the
// panel: e.g. the log rebuilds its entire contents on live scene updates.
let pending = null;
let lastField = null;
function rememberField(event) {
  const field = event.target;
  if (field.matches?.("input,textarea,select") && !field.closest("dialog")) lastField = field;
}
globalThis.document?.addEventListener?.("input", rememberField, true);
globalThis.document?.addEventListener?.("change", rememberField, true);

export function dismissQuestion() {
  pending?.(null);
}

export function askValue({ title, subject = "", action, danger = false, field = null, alternate = null, notice = false, returnTo = null }) {
  if (pending) return Promise.resolve(null);
  const opener = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.className = "ti-question";
  dialog.setAttribute("role", field ? "dialog" : "alertdialog");
  dialog.setAttribute("aria-labelledby", "ti-question-title");
  const add = (parent, tag, text = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  add(dialog, "h2", title).id = "ti-question-title";
  if (subject) {
    add(dialog, "p", subject).id = "ti-question-subject";
    dialog.setAttribute("aria-describedby", "ti-question-subject");
  }
  const checks = field?.checks?.map(option => {
    const label=add(dialog,"label");
    label.className="ti-choice";
    const box=add(label,"input");
    box.type="checkbox";
    box.value=option.value;
    add(label,"span",option.label);
    return box;
  });
  const recipient=field?.recipients ? add(add(dialog,"label","Beneficiario"),"select") : null;
  if (recipient) for (const option of field.recipients) add(recipient,"option",option.label).value=option.value;
  const input = field && (!checks || field.integer) ? add(add(dialog, "label", field.label), field.options ? "select" : "input") : null;
  if (input) {
    for (const option of field.options || []) add(input, "option", option.label).value = option.value;
    input.autocomplete = "off";
    input.value = field.value ?? "";
    if (field.limit) input.maxLength = field.limit;
    if (field.integer) {
      input.inputMode = "numeric";
      input.pattern = "[0-9]+";
    }
    input.required = !field.optional;
  }
  const actions = add(dialog, "div");
  const cancel = notice ? null : add(actions, "button", "Annulla");
  const other = alternate && add(actions, "button", alternate);
  const accept = add(actions, "button", action);
  if (cancel) cancel.type = "button";
  if (other) other.type = "button";
  accept.type = "button";
  accept.className = danger ? "danger" : "primary";
  const validate = () => {
    accept.disabled = (!!checks && !field.allowEmptyChecks && !checks.some(box=>box.checked)) || !!input && ((!field.optional && !input.value.trim()) ||
      !input.validity.valid || (field.integer && input.value.trim() && (
        !/^[0-9]+$/.test(input.value) || !Number.isSafeInteger(Number(input.value)) ||
        Number(input.value) < field.min || Number(input.value) > field.max)));
  };
  for (const box of checks || []) box.addEventListener("change",validate);
  if (input) input.addEventListener("input", validate);
  validate();

  return new Promise(resolve => {
    const finish = value => {
      if (pending !== finish) return;
      pending = null;
      window.removeEventListener("pagehide", dismissQuestion);
      dialog.close();
      dialog.remove();
      const target = returnTo?.() ?? opener;
      if (target?.isConnected) target.focus({ preventScroll: true });
      resolve(value);
    };
    const submit = () => {
      validate();
      if (accept.disabled) return;
      if (checks && input) return finish({ids:checks.filter(box=>box.checked).map(box=>box.value),roll:Number(input.value)});
      if (recipient) return finish({id:recipient.value,roll:Number(input.value)});
      finish(checks ? checks.filter(box=>box.checked).map(box=>box.value) : input ? input.value.trim() : true);
    };
    if (cancel) cancel.onclick = () => finish(null);
    if (other) other.onclick = () => finish(false);
    accept.onclick = submit;
    dialog.oncancel = event => { event.preventDefault(); finish(null); };
    dialog.onclose = () => finish(null);
    dialog.onkeydown = event => {
      event.stopPropagation();
      if (event.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); finish(null); }
      if (event.key === "Enter" && (event.target === input || event.repeat)) {
        event.preventDefault();
        if (!event.repeat) submit();
      }
    };
    dialog.onclick = event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) finish(null);
    };
    document.body.append(dialog);
    pending = finish;
    window.addEventListener("pagehide", dismissQuestion);
    dialog.showModal();
    (input || cancel || accept).focus({ preventScroll: true });
    input?.select?.();
  });
}

export function askDiscard(subject) {
  return askValue({ title: "Scartare le modifiche?", subject, action: "Scarta", danger: true,
    returnTo: () => lastField?.isConnected && !lastField.disabled && lastField.getClientRects().length ? lastField : null });
}
