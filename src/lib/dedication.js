// A dedication lives entirely in the link (after "#"), so nothing is stored on a server.
const PREFIX = "#dedicate=";
export const isDedicationUrl = () => window.location.hash.startsWith(PREFIX);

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
