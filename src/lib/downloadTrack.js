// Saves a song to the listener's device.
// The stream url the player already uses (same-origin audio proxy / JioSaavn CDN) is fetched into a
// Blob and handed to the browser as a normal file download.
import { fetchStream } from "../streamClient";
import { trackCache } from "./trackCache";
import { artistLabel } from "./songInfo";

const EXT = [
  [/mpeg|mp3/, "mp3"], [/webm/, "webm"], [/ogg|opus/, "ogg"], [/aac/, "aac"], [/mp4|m4a/, "m4a"],
];
const extFor = (type, url) => {
  const t = String(type || "").toLowerCase();
  for (const [re, ext] of EXT) if (re.test(t)) return ext;
  const m = /\.(mp3|m4a|mp4|webm|ogg|aac)(?:\?|$)/i.exec(url || "");
  return m ? (m[1].toLowerCase() === "mp4" ? "m4a" : m[1].toLowerCase()) : "m4a";
};
const safeName = (s) => String(s || "song").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "song";

const saveBlob = (blob, name) => {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
};

/**
 * @returns {Promise<{ ok: boolean, openedInTab?: boolean }>} rejects with Error(message) on failure
 */
export async function downloadTrack(track, { onProgress } = {}) {
  if (!track?.id) throw new Error("Song not available");
  const base = `${safeName(track.title)}${artistLabel(track) ? ` - ${safeName(artistLabel(track))}` : ""}`;

  // 1. already sitting in the temporary on-device cache -> instant
  try {
    const cached = await trackCache.getUrl(track.id);
    if (cached) {
      const blob = await (await fetch(cached)).blob();
      if (blob.size) { saveBlob(blob, `${base}.${extFor(blob.type)}`); return { ok: true }; }
    }
  } catch { /* fall through */ }

  // 2. resolve the stream like the player does
  const data = await fetchStream(track.id);
  if (!data?.url) throw new Error("No stream available for this song");
  if (data.type === "hls") throw new Error("This song is only available as a live stream, so it can't be saved as a file");
  if (data.limited) throw new Error("The server can only give a partial stream for this song right now, so a full download isn't possible. Try again later or switch the music source.");

  let res;
  try {
    res = await fetch(data.url);
  } catch {
    // cross-origin CDN without CORS: let the browser open it so the user can save from there
    window.open(data.url, "_blank", "noopener");
    return { ok: true, openedInTab: true };
  }
  if (!res.ok || res.status === 206) throw new Error(`Download failed (${res.status})`);

  const total = Number(res.headers.get("content-length")) || 0;
  let blob;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onProgress(Math.min(1, got / total));
    }
    blob = new Blob(chunks, { type: res.headers.get("content-type") || "audio/mp4" });
  } else {
    blob = await res.blob();
  }
  if (!blob.size) throw new Error("Downloaded file was empty");
  saveBlob(blob, `${base}.${extFor(res.headers.get("content-type") || blob.type, data.url)}`);
  return { ok: true };
}
