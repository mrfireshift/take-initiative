// The GM confirms cleared rubble. These controls affect only the illustration.
import { eraseGround, groundRemains } from "./catalogueGround.js";

export function appendGroundControls(list, token, current, api) {
  for (const [i, state] of groundRemains(token).entries()) {
    const row = document.createElement("div"), pick = document.createElement("select");
    const button = document.createElement("button"), hint = document.createElement("small");
    const stone = state.spellId === "xanathar-trasmutare-roccia";
    const ice = state.spellId === "freezing-sphere";
    const title = ice ? "Sfera congelante" : stone ? "Trasmutare Roccia" : "Eruzione Terrestre";
    row.className = "rest-actions";
    button.type = "button";
    button.dataset.ground = state.lifecycleId;
    button.textContent = ice ? "Rimuovi lastra" : "Rimuovi deposito";
    hint.textContent = title + " · deposito " + (i+1) + " · solo VFX";
    if (ice) hint.textContent = title + (state.facts.frozenAt ? " · disgelo al round " + (state.facts.frozenAt+10) : " · disgelo manuale") + " · solo VFX";
    if (!stone && !ice) {
      pick.setAttribute("aria-label","Detriti rimossi in mappa");
      pick.add(new Option("Tutto il deposito",""));
      for (let k=0;k<16;k++) if (!state.facts.clearedCells.includes(k)) {
        const label = "Riga " + (1+Math.floor(k/4)) + " · colonna " + (1+k%4);
        pick.add(new Option(label,String(k)));
      }
      pick.title = "Dall’alto verso il basso, da sinistra a destra";
      row.append(pick);
    }
    button.onclick = async () => {
      if (!current()) return;
      button.disabled = true;
      try {
        if (await api.player.getRole() !== "GM" || !current()) return;
        const [owner] = await api.scene.items.getItems([token.id]);
        const patch = eraseGround(owner,state.lifecycleId,pick.value ? Number(pick.value) : undefined);
        if (!patch) throw Error("Deposito già rimosso.");
        const { runEffectsMutation, requireAppliedEffectsMutation } = await import("./effectsMutations.js");
        if (!current()) return;
        const label = title + (ice ? " · lastra rimossa" : " · detriti rimossi");
        const result = await runEffectsMutation([], { kind:"spell", label, targetIds:[token.id],
          metadataPatches:[patch], history:{ kind:"spell",label } });
        requireAppliedEffectsMutation(result);
      } catch (error) {
        if (current()) hint.textContent = error.message || "Verifica il terreno.";
      } finally { button.disabled = false; }
    };
    row.append(button,hint);
    list.append(row);
  }
}
