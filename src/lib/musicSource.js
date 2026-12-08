import { useSyncExternalStore } from "react";

// Which catalogue plays the music: "youtube" (default) or "saavn" (JioSaavn).
// One tiny shared store so the Player, the full view and the Recommended page always agree.
const KEY = "rn_music_source";
const listeners = new Set();

const read = () => {
  try { return localStorage.getItem(KEY) === "saavn" ? "saavn" : "youtube"; } catch { return "youtube"; }
};
let current = read();

export const getMusicSource = () => current;

export function setMusicSource(next) {
  const v = next === "saavn" ? "saavn" : "youtube";
  if (v === current) return;
  current = v;
  try { localStorage.setItem(KEY, v); } catch { /* private mode */ }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  const onStorage = (e) => { if (e.key === KEY) { current = read(); fn(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
};

export const useMusicSource = () => useSyncExternalStore(subscribe, getMusicSource, () => "youtube");
