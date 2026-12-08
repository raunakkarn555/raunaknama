// Small helpers shared by the song menu, the details card and the download button.
import { isSaavnId } from "../streamClient";

export const sourceLabel = (track) => {
  if (!track) return "";
  if (isSaavnId(track.id)) return "JioSaavn";
  return track.isMusic ? "YouTube Music" : "YouTube";
};

/** Link of the ORIGINAL song on the site it comes from. */
export const originalLink = (track) => {
  if (!track?.id) return "";
  if (isSaavnId(track.id)) {
    if (track.permaUrl) return track.permaUrl;
    const q = [track.title, track.artists?.join?.(" ") || track.channel].filter(Boolean).join(" ");
    return `https://www.jiosaavn.com/search/${encodeURIComponent(q)}`;
  }
  return track.isMusic
    ? `https://music.youtube.com/watch?v=${encodeURIComponent(track.id)}`
    : `https://www.youtube.com/watch?v=${encodeURIComponent(track.id)}`;
};

export const artistLabel = (track) => {
  if (!track) return "";
  if (Array.isArray(track.artists) && track.artists.length) return track.artists.join(", ");
  return track.artist || track.channel || "";
};

export const durationLabel = (d) => {
  const n = typeof d === "string" && /^\d+:\d{2}/.test(d) ? null : Number(d);
  if (n === null) return d;
  if (!Number.isFinite(n) || n <= 0) return "";
  const s = Math.round(n);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
