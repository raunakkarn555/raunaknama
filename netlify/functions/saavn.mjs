import forge from "node-forge";

// JioSaavn source (alternative to YouTube).
//   GET /api/saavn?action=search&q=<text>  -> { songs: [{ id: "saavn_<id>", title, channel, artists, album, duration, thumbnailUrl, isMusic, saavn: true }] }
//   GET /api/saavn?action=stream&id=saavn_<id> -> { url, type: "direct", client: "SAAVN" }
//
// The audio itself comes from JioSaavn's CDN (saavncdn.com), which is NOT bound to
// a server IP or a User-Agent, so the browser <audio> element plays it directly:
// it keeps playing with the screen locked and the next song loads like any other.
// Primary: JioSaavn's own web API (+ DES decrypt of the media url). Fallback: a
// community JioSaavn API (set SAAVN_API_BASE to your own instance to be safe).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const json = (statusCode, body, extra = {}) => ({
  statusCode,
  headers: { "Content-Type": "application/json", ...CORS, ...extra },
  body: JSON.stringify(body),
});

const UAS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_3_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3.1 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:136.0) Gecko/20100101 Firefox/136.0",
];
const randomUA = () => UAS[Math.floor(Math.random() * UAS.length)];
const API_BASES = [process.env.SAAVN_API_BASE, "https://saavn.dev/api"].filter(Boolean).map((s) => s.replace(/\/+$/, ""));
const cache = new Map(); // key -> { data, expires }
const TTL = 60 * 60 * 1000;
const getC = (k) => { const h = cache.get(k); return h && h.expires > Date.now() ? h.data : null; };
const setC = (k, data) => { if (cache.size > 400) cache.delete(cache.keys().next().value); cache.set(k, { data, expires: Date.now() + TTL }); };

async function getJson(url, ms = 6000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": randomUA(), Accept: "application/json", "Content-Type": "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return JSON.parse(text.slice(text.indexOf("{")));
  } finally { clearTimeout(t); }
}

const decode = (s) => String(s || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const bigImage = (u) => (u ? String(u).replace(/-\d+x\d+\./, "-500x500.").replace(/^http:/, "https:") : null);

function decryptMediaUrl(enc) {
  const key = forge.util.createBuffer("38346591");
  const cipher = forge.cipher.createDecipher("DES-ECB", key);
  cipher.start({ iv: forge.util.createBuffer("") });
  cipher.update(forge.util.createBuffer(forge.util.decode64(enc)));
  cipher.finish();
  return cipher.output.getBytes().replace(/[\x00-\x1f]+$/g, "");
}
const hiQuality = (u) => String(u).replace(/_(?:12|48|96|160)\./, "_320.").replace(/^http:/, "https:");

// ---- direct JioSaavn web API ----
const JIO = "https://www.jiosaavn.com/api.php";
function mapJio(r) {
  const info = r.more_info || {};
  const artists = (info.artistMap?.primary_artists || []).map((a) => decode(a.name)).filter(Boolean);
  const name = artists.length ? artists : [decode(r.subtitle || "").split(" - ")[0]].filter(Boolean);
  return {
    id: `saavn_${r.id}`,
    title: decode(r.title),
    channel: name.join(", "),
    artists: name,
    album: decode(info.album || "") || null,
    duration: Number(info.duration) || null,
    thumbnailUrl: bigImage(r.image),
    isMusic: true,
    saavn: true,
    permaUrl: r.perma_url || null,
    _enc: info.encrypted_media_url || null,
  };
}
async function jioSearch(q) {
  const d = await getJson(`${JIO}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=20&p=1&q=${encodeURIComponent(q)}`);
  return (d?.results || []).map(mapJio);
}
async function jioDetails(id) {
  // Same call the jiosaavn-api project uses (api_version 4 -> { songs: [ { more_info: { encrypted_media_url } } ] }).
  const d = await getJson(`${JIO}?__call=song.getDetails&_format=json&_marker=0&api_version=4&ctx=web6dot0&pids=${encodeURIComponent(id)}`);
  const s = d?.songs?.[0];
  return s?.more_info?.encrypted_media_url || s?.encrypted_media_url || null;
}

// "More like this" (JioSaavn's own song radio): create a station for the song, then read its queue.
async function jioSuggest(id, limit = 15) {
  const entity = encodeURIComponent(JSON.stringify([encodeURIComponent(id)]));
  const st = await getJson(`${JIO}?__call=webradio.createEntityStation&_format=json&_marker=0&api_version=4&ctx=android&entity_id=${entity}&entity_type=queue`);
  if (!st?.stationid) throw new Error("no station");
  const d = await getJson(`${JIO}?__call=webradio.getSong&_format=json&_marker=0&api_version=4&ctx=android&stationid=${encodeURIComponent(st.stationid)}&k=${limit}`);
  const { stationid, ...rest } = d || {};
  return Object.values(rest).map((e) => e?.song).filter(Boolean).map(mapJio).slice(0, limit);
}

// ---- community API fallback ----
function bestDl(list) {
  const arr = Array.isArray(list) ? list : [];
  return (arr.find((x) => /320/.test(x.quality)) || arr[arr.length - 1] || {}).url || null;
}
async function apiSearch(q) {
  let last;
  for (const base of API_BASES) {
    try {
      const d = await getJson(`${base}/search/songs?query=${encodeURIComponent(q)}&limit=20`);
      return (d?.data?.results || []).map((r) => {
        const artists = (r.artists?.primary || []).map((a) => decode(a.name));
        return {
          id: `saavn_${r.id}`, title: decode(r.name), channel: artists.join(", "), artists,
          album: decode(r.album?.name || "") || null, duration: Number(r.duration) || null,
          thumbnailUrl: (r.image || []).slice(-1)[0]?.url || null, isMusic: true, saavn: true,
          permaUrl: r.url || null,
          _url: bestDl(r.downloadUrl),
        };
      });
    } catch (e) { last = e; }
  }
  throw last || new Error("no saavn api");
}
async function apiStream(id) {
  let last;
  for (const base of API_BASES) {
    try {
      const d = await getJson(`${base}/songs/${encodeURIComponent(id)}`);
      const u = bestDl(d?.data?.[0]?.downloadUrl);
      if (u) return u;
    } catch (e) { last = e; }
  }
  throw last || new Error("no saavn stream");
}

async function apiSuggest(id, limit = 15) {
  let last;
  for (const base of API_BASES) {
    try {
      const d = await getJson(`${base}/songs/${encodeURIComponent(id)}/suggestions?limit=${limit}`);
      return (d?.data || []).map((r) => {
        const artists = (r.artists?.primary || []).map((a) => decode(a.name));
        return {
          id: `saavn_${r.id}`, title: decode(r.name), channel: artists.join(", "), artists,
          album: decode(r.album?.name || "") || null, duration: Number(r.duration) || null,
          thumbnailUrl: (r.image || []).slice(-1)[0]?.url || null, isMusic: true, saavn: true,
          permaUrl: r.url || null,
          _url: bestDl(r.downloadUrl),
        };
      });
    } catch (e) { last = e; }
  }
  throw last || new Error("no saavn suggestions");
}

function stash(list) {
  list.forEach((s) => {
    try { if (s._enc) setC(`u|${s.id}`, hiQuality(decryptMediaUrl(s._enc))); } catch { /* resolved on demand */ }
    if (s._url) setC(`u|${s.id}`, s._url);
    delete s._enc; delete s._url;
  });
  return list;
}

async function suggest(fullId) {
  const id = fullId.replace(/^saavn_/, "");
  const key = `g|${id}`;
  const hit = getC(key);
  if (hit) return hit;
  let list = [];
  try { list = await jioSuggest(id); } catch (e) { console.warn("[saavn] jio suggest failed:", e.message); }
  if (!list.length) list = await apiSuggest(id);
  stash(list);
  if (list.length) setC(key, list);
  return list;
}

async function search(q) {
  const key = `s|${q.toLowerCase()}`;
  const hit = getC(key);
  if (hit) return hit;
  let list = [];
  try { list = await jioSearch(q); } catch (e) { console.warn("[saavn] jio search failed:", e.message); }
  if (!list.length) list = await apiSearch(q);
  list.forEach((s) => {
    try { if (s._enc) setC(`u|${s.id}`, hiQuality(decryptMediaUrl(s._enc))); } catch { /* resolved on demand */ }
    if (s._url) setC(`u|${s.id}`, s._url);
    delete s._enc; delete s._url;
  });
  if (list.length) setC(key, list);
  return list;
}

async function stream(fullId) {
  const id = fullId.replace(/^saavn_/, "");
  const hit = getC(`u|saavn_${id}`);
  if (hit) return hit;
  try {
    const enc = await jioDetails(id);
    if (enc) { const u = hiQuality(decryptMediaUrl(enc)); setC(`u|saavn_${id}`, u); return u; }
  } catch (e) { console.warn("[saavn] jio details failed:", e.message); }
  const u = await apiStream(id);
  setC(`u|saavn_${id}`, u);
  return u;
}

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: CORS, body: "" };
  const { action = "search", q = "", id = "" } = event.queryStringParameters || {};
  try {
    if (action === "suggest") {
      if (!id) return json(400, { error: "id required" });
      const songs = await suggest(String(id));
      return json(200, { songs }, { "Cache-Control": songs.length ? "public, max-age=300" : "no-store" });
    }
    if (action === "stream") {
      if (!id) return json(400, { error: "id required" });
      const url = await stream(String(id));
      return json(200, { url, type: "direct", client: "SAAVN", source: "saavn", proxied: false, fallbacks: [] }, { "Cache-Control": "private, max-age=300" });
    }
    const text = String(q).trim().slice(0, 100);
    if (!text) return json(400, { error: "q required" });
    const songs = await search(text);
    return json(200, { query: text, songs }, { "Cache-Control": songs.length ? "public, max-age=300" : "no-store" });
  } catch (err) {
    console.warn("[saavn] failed:", String(err?.message || err).slice(0, 160));
    return json(action === "stream" ? 502 : 200, { error: "JioSaavn unavailable", songs: [] }, { "Cache-Control": "no-store" });
  }
};
