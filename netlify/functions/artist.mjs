// GET /api/artist?q=<search text>
//   -> { artist: { name, image, about, description, url } | null }
//
// Looks the query up on Wikipedia and returns the matching *musician* (photo +
// short bio). Returns { artist: null } when the query is not clearly an
// artist's name — e.g. a song title — so the UI only shows an artist card
// when it is confident.

import { searchArtists } from "./_shared/ytMusic.mjs";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 500;
const cache = new Map(); // normalized query -> { data, expires }

const MUSIC_RE =
  /\b(singer|vocalist|rapper|musician|composer|songwriter|playback|music director|record producer|disc jockey|dj|band|duo|guitarist|pianist|violinist|sitarist|qawwal|ghazal|lyricist)\b/i;
const NOT_PERSON_RE = /\b(song|film|album|single|soundtrack|television|series|ep|discography|tour|festival|award)\b/i;

const WORD_RE = /[\p{L}\p{N}]+/gu;
const tokens = (s) => (String(s || "").toLowerCase().match(WORD_RE) || []);
// Fillers people tack onto an artist search ("arijit singh songs").
const FILLER = new Set(["song", "songs", "gana", "gaane", "hits", "hit", "best", "top", "new", "latest", "mp3", "all", "singer", "music", "official"]);

function titleMatches(query, title) {
  const q = tokens(query).filter((t) => !FILLER.has(t));
  const t = tokens(String(title).replace(/\(.*?\)/g, " "));
  if (!q.length || !t.length) return false;
  if (q.join(" ") === t.join(" ")) return true; // exact name, even a short one ("KK")
  if (q.join("").length < 4) return false;
  // every word of the page title appears in the query ("arijit singh" in "arijit singh songs")
  if (t.every((w) => q.includes(w))) return true;
  // or the query is a (partial) name: "arijit", "lata mangesh"
  return q.every((w, i) => t.some((x) => x === w || (w.length >= 4 && x.startsWith(w) && i === q.length - 1)));
}

const json = (statusCode, body, extra = {}) => ({
  statusCode,
  headers: { "Content-Type": "application/json", ...CORS, ...extra },
  body: JSON.stringify(body),
});

async function wikiLookup(q) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: q,
    gsrlimit: "4",
    redirects: "1",
    prop: "pageimages|extracts|description|info",
    inprop: "url",
    piprop: "thumbnail",
    pithumbsize: "640",
    exintro: "1",
    explaintext: "1",
    exsentences: "6",
    exlimit: "max",
  });
  // Wikimedia asks for a descriptive User-Agent with contact info and is quick
  // to 403/429 anonymous cloud (datacenter) traffic, so identify ourselves
  // properly and retry once on a throttle / server error.
  const UA = "Raunaknama/1.0 (https://raunaknama.netlify.app; personal radio site) node-fetch";
  const headers = { "User-Agent": UA, "Api-User-Agent": UA, Accept: "application/json" };
  let res = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 2 && !(res && res.ok); attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 400));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    try {
      res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { signal: ctrl.signal, headers });
      if (!res.ok) lastErr = new Error(`Wikipedia HTTP ${res.status}`);
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (!res || !res.ok) throw lastErr || new Error("Wikipedia lookup failed");
  try {
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const p of pages) {
      const desc = p.description || "";
      const looksMusical = MUSIC_RE.test(desc) || (!desc && MUSIC_RE.test((p.extract || "").slice(0, 160)));
      if (!looksMusical || NOT_PERSON_RE.test(desc)) continue;
      if (!titleMatches(q, p.title)) continue;
      return {
        name: p.title.replace(/\s*\(.*?\)\s*$/, ""),
        image: p.thumbnail?.source || null,
        about: (p.extract || "").trim(),
        description: desc,
        url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
      };
    }
    return null;
  } finally {
    /* nothing to clean up */
  }
}

const norm = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// Partial names must match too: "ar" -> Arijit Singh AND A. R. Rahman.
function nameMatches(query, name) {
  const q = tokens(query).filter((t) => !FILLER.has(t));
  if (!q.length) return false;
  const nameTokens = tokens(name);
  const joined = norm(name);
  const qj = q.join("");
  if (joined.startsWith(qj) || joined.includes(qj)) return true; // "ar" / "arrah" -> "A. R. Rahman"
  return q.every((w) => nameTokens.some((x) => x.startsWith(w)));
}

async function lookupAll(q) {
  const [wiki, music] = await Promise.allSettled([wikiLookup(q), searchArtists(q)]);
  const out = [];
  const seen = new Set();
  const add = (a) => {
    if (!a?.name) return;
    const k = norm(a.name);
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push(a);
  };
  const w = wiki.status === "fulfilled" ? wiki.value : null;
  const m = music.status === "fulfilled" ? music.value : [];
  // Merge: keep Wikipedia's bio/photo when the same artist is also in the music list.
  m.filter((a) => nameMatches(q, a.name)).forEach((a) => {
    const wk = w && norm(w.name) === norm(a.name) ? w : null;
    add(wk ? { ...a, ...wk, image: wk.image || a.image } : a);
  });
  if (w) add(w);
  return out.slice(0, 5);
}

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: CORS, body: "" };

  const q = String(event.queryStringParameters?.q || "").trim().slice(0, 80);
  if (q.length < 2) return json(200, { artist: null, artists: [] });

  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return json(200, { artist: hit.data[0] || null, artists: hit.data }, { "Cache-Control": "public, max-age=3600" });

  try {
    const artists = await lookupAll(q);
    if (artists.length) {
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, { data: artists, expires: Date.now() + CACHE_TTL_MS });
    }
    return json(200, { artist: artists[0] || null, artists }, { "Cache-Control": artists.length ? "public, max-age=3600" : "no-store" });
  } catch (err) {
    console.warn("[artist] lookup failed:", err.message);
    return json(200, { artist: null, artists: [] });
  }
};
