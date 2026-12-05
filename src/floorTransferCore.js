// ME-3 of take-initiative-vtt (docs/PIANO_MULTIPIANO_EVOLUTIVO.md in the VTT, contract 1.18): Take Initiative's answer
// when a token takes a link from one floor to another (a stair, a ladder, a trapdoor, a portal, a lift, a passage). The
// GM's window of the VTT asks before the transfer, with the arrival already computed; the answer is pure here, the
// background (floorTransfer.js) hands it to the host.
// - A question without the shape of the contract is refused, with a reason the GM reads.
// - ME-3 answers «nothing to pay»: accepted, no charge, no patch. The cost of the link with the token's mode and its
//   remaining movement, and its entry in the History and the Combat Log («Scala 4,5 m», keyed by `rid`), are ME-6's.
// - relocations(): the tokens whose position in the plane changes (an arrival at the end's centre, or on a free square),
//   which the background announces before the commit as relocations: the speed check does not charge them and the
//   History does not record them as walked (suppressMovementHistory, as for a teleport).

const isPoint = (value) => !!value && typeof value === "object" && Number.isFinite(value.x) && Number.isFinite(value.y);
const isEnd = (value) => !!value && typeof value === "object" && typeof value.floor === "string" && typeof value.region === "string" && isPoint(value.position);

// Why a question cannot be answered, or null.
export function transferQueryProblem(query) {
  if (!query || typeof query !== "object") return "Richiesta di passaggio non valida.";
  if (typeof query.rid !== "string" || !query.rid) return "Richiesta di passaggio senza codice.";
  if (!Array.isArray(query.items) || !query.items.length || query.items.some((id) => typeof id !== "string" || !id)) return "Nessun token da spostare.";
  const link = query.link;
  if (!link || typeof link !== "object" || typeof link.id !== "string" || typeof link.kind !== "string" || !Number.isFinite(link.length)) return "Collegamento non valido.";
  if (!isEnd(query.from) || !isEnd(query.to)) return "Capi del collegamento non validi.";
  return null;
}

// The decision for the host (TransferDecision of the contract).
export function decideFloorTransfer(query) {
  const problem = transferQueryProblem(query);
  if (problem) return { accept: false, reason: problem };
  return { accept: true, charge: null };
}

// The tokens that change place in the plane: [{ id, position }] (one per item of the question).
export function transferRelocations(query) {
  if (transferQueryProblem(query)) return [];
  const { from, to } = query;
  if (from.position.x === to.position.x && from.position.y === to.position.y) return [];
  return query.items.map((id) => ({ id, position: { x: to.position.x, y: to.position.y } }));
}

// The answer, with the relocations announced through `relocate` (suppressMovementHistory) before it says yes.
export function answerFloorTransfer(query, relocate) {
  const decision = decideFloorTransfer(query);
  if (decision.accept) {
    for (const { id, position } of transferRelocations(query)) relocate(id, position, 5000, { relocation: true });
  }
  return decision;
}
