export function isPlanesPreview(search = globalThis.location?.search ?? "") {
  if (!search) return false;
  return new URLSearchParams(search).get("planos") === "1";
}
