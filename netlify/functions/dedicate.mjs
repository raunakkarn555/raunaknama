// Short dedication links: POST stores the card and returns a short id, GET ?id= reads it back.
// Stored in Netlify Blobs, so no extra setup or database is needed.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
const newId = () => Array.from(crypto.randomBytes(7), (b) => ALPHABET[b % ALPHABET.length]).join("");

// Only known fields, with length limits: the endpoint cannot be used as free storage.
const clean = (b) => ({
  id: str(b.id, 60), t: str(b.t, 200), a: str(b.a, 200), al: str(b.al, 200),
  c: /^https:\/\//.test(b.c) ? str(b.c, 500) : "",
  to: str(b.to, 40), from: str(b.from, 40), msg: str(b.msg, 240),
  du: Math.min(36000, Math.max(0, Number(b.du) || 0)),
  th: ["kagaz", "raat", "gulab"].includes(b.th) ? b.th : "kagaz",
  bg: Math.min(44, Math.max(1, parseInt(b.bg, 10) || 1)),
  ts: Date.now(),
});

export default async (req) => {
  try {
    const store = getStore("dedications");
    if (req.method === "POST") {
      const raw = await req.text();
      if (raw.length > 4000) return json(413, { error: "Too large" });
      const d = clean(JSON.parse(raw));
      if (!d.id || !d.t) return json(400, { error: "Missing song" });
      const id = newId();
      await store.setJSON(id, d);
      return json(200, { id });
    }
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!/^[A-Za-z0-9]{4,12}$/.test(id)) return json(400, { error: "Bad id" });
    const d = await store.get(id, { type: "json" });
    return d ? json(200, d) : json(404, { error: "Not found" });
  } catch (e) {
    console.warn("[dedicate]", e.message);
    return json(500, { error: "Unavailable" });
  }
};
