export function changeAssignment(assignments, slot, change) {
  if (!Object.hasOwn(assignments, slot)) throw new Error("Pladsen findes ikke.");
  const updated = { ...assignments };
  if (change.type === "replace") {
    if (typeof change.name !== "string") throw new Error("Vælg en person fra navnelisten.");
    updated[slot] = change.name;
  } else if (change.type === "swap") {
    if (change.otherSlot === slot || !Object.hasOwn(assignments, change.otherSlot) || !assignments[slot] || !assignments[change.otherSlot]) {
      throw new Error("Vælg to forskellige bemandede pladser.");
    }
    updated[slot] = assignments[change.otherSlot];
    updated[change.otherSlot] = assignments[slot];
  } else {
    throw new Error("Vælg en udskiftning.");
  }
  return updated;
}
