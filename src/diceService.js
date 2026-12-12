// The dice service of the tray and of the others' rolls (TD-1 of the VTT's docs/STUDIO_TIRADADI.md): diceServiceCore.js
// with Owlbear's SDK and the host's dice of "#platform" (null on Owlbear, the server's in the VTT with serverDice).
import OBR from "@owlbear-rodeo/sdk";
import { canRollToTable, hostManualDice, serverDice } from "#platform";
import { createDiceService } from "./diceServiceCore.js";
import { readDiceSessionHistory } from "./diceTrayCore.js";

export const diceService = createDiceService({ sdk: OBR, serverDice, tableDice: canRollToTable, manualDice: hostManualDice, readSession: () => readDiceSessionHistory() });
