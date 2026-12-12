// Short links (/d/<id>) are stored by netlify/functions/dedicate.mjs. If that is not reachable the
// whole card is packed into the link after "#" instead, so sharing always works.
const PREFIX = "#dedicate=";
const SHORT = /^\/d\/([A-Za-z0-9]{4,12})\/?$/;
const API = import.meta.env.VITE_API_BASE_URL || "";
export const isDedicationUrl = () => SHORT.test(window.location.pathname) || window.location.hash.startsWith(PREFIX);

export async function createDedicationLink(data) {
  try {
    const res = await fetch(`${API}/api/dedicate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const { id } = await res.json();
    if (res.ok && id) return `${window.location.origin}/d/${id}`;
  } catch { /* fall back to the long link */ }
  return buildDedicationLink(data);
}

// Short link -> fetched from the server; old long links still open from the "#" part.
export async function loadDedication() {
  const m = SHORT.exec(window.location.pathname);
  if (!m) return readDedication();
  try {
    const res = await fetch(`${API}/api/dedicate?id=${m[1]}`);
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

export function buildDedicationLink(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${window.location.origin}/${PREFIX}${b64}`;
}

export function readDedication() {
  try {
    const b64 = window.location.hash.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/");
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    return d?.id && d?.t ? d : null;
  } catch { return null; }
}
