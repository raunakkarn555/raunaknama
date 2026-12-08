// Playlist importer: turns a pasted playlist link into a list of songs this app can play.
//
//   YouTube / YouTube Music  -> playable tracks straight away (real video ids)
//   JioSaavn                 -> playable tracks straight away (saavn_<id> ids)
//
// NOTHING is stored here. The server only reads the public playlist and answers; the browser
// keeps the result in its own localStorage (see Player.jsx), so it uses no server space.

import { getYtClient } from "./ytMusic.mjs";

export const MAX_TRACKS = 500;

export class ImportError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

const withTimeout = (p, ms, label) => {
  let t;
  return Promise.race([
    p,
    new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${label} timed out after ${ms}ms`)), ms); }),
  ]).finally(() => clearTimeout(t));
};

const decode = (s) =>
  String(s || "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#039;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

const hiRes = (url) =>
  typeof url === "string"
    ? url.replace(/=w\d+-h\d+[^/?]*$/, "=w544-h544-l90-rj").replace(/=s\d+[^/?]*$/, "=s544")
    : null;

// ------------------------------------------------------------------ link parsing

const SPOTIFY_MSG = "Spotify playlist import abhi support nahi hai. YouTube Music ya JioSaavn playlist ka link paste karo.";

/** -> { source: "youtube" | "saavn", id, url } (throws ImportError for anything else) */
export function parsePlaylistLink(raw) {
  const input = String(raw || "").trim();
  if (!input) throw new ImportError("Playlist link paste karo.");

  if (/^spotify:/i.test(input)) throw new ImportError(SPOTIFY_MSG);

  let u;
  try {
    u = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    throw new ImportError("Ye link sahi nahi lag raha. Poora playlist link paste karo.");
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com" || host === "youtu.be") {
    const list = u.searchParams.get("list");
    if (!list || !/^[\w-]{10,64}$/.test(list)) {
      throw new ImportError("Is YouTube link me playlist nahi hai (list=...). Playlist ka link paste karo, single video ka nahi.");
    }
    return { source: "youtube", id: list };
  }

  if (host.endsWith("spotify.com") || host.startsWith("spotify.")) throw new ImportError(SPOTIFY_MSG);

  if (host === "jiosaavn.com" || host.endsWith(".jiosaavn.com") || host === "saavn.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    const isPlaylist = parts.some((p) => p === "featured" || p === "playlist");
    const token = parts[parts.length - 1];
    if (!isPlaylist || !token || parts.length < 2) {
      throw new ImportError("Ye JioSaavn link playlist ka nahi hai. Playlist ka share link paste karo.");
    }
    return { source: "saavn", id: token, url: u.toString() };
  }

  throw new ImportError("Abhi sirf YouTube / YouTube Music aur JioSaavn playlist links support hain.");
}

// ------------------------------------------------------------------ YouTube / YouTube Music

const YT_ID = /^[\w-]{11}$/;
const textOf = (t) => (t && typeof t === "object" ? String(t.text ?? t.toString?.() ?? "") : String(t || "")).trim();

function fromMusicItem(item) {
  const id = item?.id;
  if (!id || !YT_ID.test(id)) return null;
  const type = item.item_type;
  if (type && !["song", "video", "non_music_track"].includes(type)) return null;
  let artists = (item.artists || []).map((a) => String(a?.name || "").trim()).filter(Boolean);
  if (!artists.length && item.author?.name) artists = [String(item.author.name).trim()];
  const secs = Number(item.duration?.seconds) || 0;
  const thumbs = item.thumbnails || [];
  return {
    id,
    title: String(item.title || "").trim() || "Untitled",
    channel: artists.join(", "),
    artists,
    album: item.album?.name || null,
    duration: secs || null,
    thumbnailUrl: hiRes(thumbs[thumbs.length - 1]?.url),
    isMusic: true,
  };
}

function fromVideoItem(item) {
  const id = item?.id;
  if (!id || !YT_ID.test(id)) return null;
  const secs = Number(item.duration?.seconds) || 0;
  return {
    id,
    title: textOf(item.title) || "Untitled",
    channel: String(item.author?.name || "").trim(),
    duration: secs || null,
  };
}

async function readAllPages(first, pick, max) {
  const out = [];
  const seen = new Set();
  let page = first;
  for (let i = 0; i < 25 && page; i += 1) {
    for (const item of page.items || []) {
      const t = pick(item);
      if (t && !seen.has(t.id)) { seen.add(t.id); out.push(t); }
    }
    if (out.length >= max || !page.has_continuation) break;
    page = await page.getContinuation();
  }
  return out.slice(0, max);
}

async function youtubeViaMusic(yt, listId) {
  const pl = await yt.music.getPlaylist(listId);
  const title = textOf(pl.header?.title) || null;
  const tracks = await readAllPages(pl, fromMusicItem, MAX_TRACKS);
  return { title, tracks };
}

async function youtubeViaWeb(yt, listId) {
  const pl = await yt.getPlaylist(listId);
  const title = pl.info?.title || null;
  const tracks = await readAllPages(pl, fromVideoItem, MAX_TRACKS);
  return { title, tracks };
}

async function importYouTube(listId) {
  let lastErr;
  // Same order the rest of the app uses: light local session first, a real network session second.
  for (const network of [false, true]) {
    let yt;
    try { yt = await withTimeout(getYtClient({ network }), 8000, "youtube session"); } catch (e) { lastErr = e; continue; }
    for (const run of [youtubeViaMusic, youtubeViaWeb]) {
      try {
        const r = await withTimeout(run(yt, listId), 15000, "youtube playlist");
        if (r.tracks.length) return r;
      } catch (e) { lastErr = e; }
    }
  }
  console.warn("[playlist-import] youtube failed:", String(lastErr?.message || lastErr).slice(0, 200));
  throw new ImportError(
    "Ye YouTube playlist nahi khul paayi. Check karo ki playlist Public ya Unlisted hai (Private playlist import nahi hoti) aur link sahi hai.",
    404
  );
}

// ------------------------------------------------------------------ JioSaavn

const JIO = "https://www.jiosaavn.com/api.php";
const API_BASES = [process.env.SAAVN_API_BASE, "https://saavn.dev/api"].filter(Boolean).map((s) => s.replace(/\/+$/, ""));

async function getJson(url, ms = 8000, headers = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const i = text.search(/[{[]/);
    return JSON.parse(i > 0 ? text.slice(i) : text);
  } finally { clearTimeout(t); }
}

const bigImage = (u) => (u ? String(u).replace(/-\d+x\d+\./, "-500x500.").replace(/^http:/, "https:") : null);

export function mapJio(r) {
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
  };
}

async function saavnViaWebApi(token) {
  const PAGE = 100;
  let title = null;
  const out = [];
  for (let p = 1; p <= 5; p += 1) {
    const d = await getJson(
      `${JIO}?__call=webapi.get&token=${encodeURIComponent(token)}&type=playlist&p=${p}&n=${PAGE}&includeMetaTags=0&ctx=web6dot0&api_version=4&_format=json&_marker=0`
    );
    if (!d || d.status === "failure") throw new Error("jiosaavn: no such playlist");
    title = title || decode(d.title || d.listname || "") || null;
    const list = Array.isArray(d.list) ? d.list : [];
    out.push(...list.filter((s) => s && s.id).map(mapJio));
    const total = Number(d.list_count || d.more_info?.song_count) || 0;
    if (!list.length || list.length < PAGE || (total && out.length >= total)) break;
  }
  return { title, tracks: out };
}

async function saavnViaCommunityApi(url) {
  let last;
  for (const base of API_BASES) {
    try {
      const d = await getJson(`${base}/playlists?link=${encodeURIComponent(url)}&limit=100`);
      const data = d?.data;
      const songs = data?.songs || [];
      if (!songs.length) throw new Error("empty");
      return {
        title: decode(data.name || "") || null,
        tracks: songs.map((r) => {
          const artists = (r.artists?.primary || []).map((a) => decode(a.name));
          return {
            id: `saavn_${r.id}`, title: decode(r.name), channel: artists.join(", "), artists,
            album: decode(r.album?.name || "") || null, duration: Number(r.duration) || null,
            thumbnailUrl: (r.image || []).slice(-1)[0]?.url || null, isMusic: true, saavn: true,
          };
        }),
      };
    } catch (e) { last = e; }
  }
  throw last || new Error("no community api");
}

async function importSaavn({ id: token, url }) {
  let r = null;
  try { r = await saavnViaWebApi(token); } catch (e) { console.warn("[playlist-import] jiosaavn web api:", e.message); }
  if (!r?.tracks?.length) {
    try { r = await saavnViaCommunityApi(url); } catch (e) { console.warn("[playlist-import] jiosaavn community api:", e.message); }
  }
  if (!r?.tracks?.length) {
    throw new ImportError("Ye JioSaavn playlist nahi mili ya khaali hai. Link dobara check karo.", 404);
  }
  return { title: r.title, tracks: r.tracks.slice(0, MAX_TRACKS) };
}

// ------------------------------------------------------------------ public entry

const cache = new Map(); // key -> { data, expires }
const TTL = 10 * 60 * 1000;

/** Link -> { source: "youtube" | "saavn", title, tracks } */
export async function importPlaylist(link) {
  const parsed = parsePlaylistLink(link);
  const key = `${parsed.source}|${parsed.id}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.data;

  let data;
  if (parsed.source === "youtube") {
    const r = await importYouTube(parsed.id);
    data = { source: "youtube", title: r.title || "YouTube playlist", tracks: r.tracks };
  } else {
    const r = await importSaavn(parsed);
    data = { source: "saavn", title: r.title || "JioSaavn playlist", tracks: r.tracks };
  }

  if (cache.size > 40) cache.delete(cache.keys().next().value);
  cache.set(key, { data, expires: Date.now() + TTL });
  return data;
}
