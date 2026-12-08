import { importPlaylist, ImportError } from "./_shared/playlistImport.mjs";

// Playlist importer (reads public playlists only; nothing is stored on the server).
//
//   GET /api/playlist-import?url=<YouTube / YouTube Music / JioSaavn playlist link>
//        -> { source: "youtube"|"saavn", title, tracks: [...] }   (tracks are playable as-is)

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

export const handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: CORS, body: "" };
  const qs = event.queryStringParameters || {};

  try {
    if (event.httpMethod !== "GET") return json(405, { error: "Method not allowed" });
    const data = await importPlaylist(qs.url);
    return json(200, data, { "Cache-Control": "no-store" });
  } catch (err) {
    if (err instanceof ImportError) return json(err.status, { error: err.message });
    console.warn("[playlist-import] failed:", String(err?.message || err).slice(0, 200));
    return json(500, { error: "Playlist import me kuch gadbad hui. Thodi der baad dobara try karo." });
  }
};
