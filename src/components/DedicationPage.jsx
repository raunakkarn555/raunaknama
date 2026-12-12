import React, { useEffect, useRef, useState } from "react";
import "./Dedication.css";
import { loadDedication } from "../lib/dedication";
import { fetchStream, isSaavnId } from "../streamClient";
import { durationLabel } from "../lib/songInfo";
import { parseLrc } from "./ShareCard";

const API = import.meta.env.VITE_API_BASE_URL || "";

// Opened from a shared link. Deliberately outside the password gate: it shows
// only this card and this one song. "Home" leads to the app, which still asks.
export default function DedicationPage() {
  const [d, setD] = useState(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { loadDedication().then((x) => { setD(x); if (x?.du) setTotal(Number(x.du)); setLoaded(true); }); }, []);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(0);
  const [lines, setLines] = useState([]);
  const audioRef = useRef(null);

  useEffect(() => {
    if (!d) return;
    fetchStream(d.id)
      .then((s) => { if (!s?.url || s.type === "hls" || s.limited) throw new Error("no stream"); setUrl(s.url); })
      .catch(() => setFailed(true));
    const q = new URLSearchParams({ track: d.t, id: d.id });
    if (d.a) q.set("artist", d.a);
    if (d.du) q.set("duration", String(Math.round(d.du)));
    fetch(`${API}/api/lyrics?${q}`).then((r) => r.json()).then((r) => setLines(parseLrc(r?.synced))).catch(() => {});
  }, [d]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  };
  const seek = (s) => { const a = audioRef.current; if (a) { a.currentTime = Math.max(0, Math.min(total, s)); setTime(a.currentTime); } };
  // Opening the letter is a tap, so the song is allowed to start right away.
  const openLetter = () => { setOpen(true); audioRef.current?.play().catch(() => {}); };

  const theme = ["raat", "gulab"].includes(d?.th) ? d.th : "kagaz";
  const bg = Number.isInteger(d?.bg) && d.bg >= 1 && d.bg <= 44 ? d.bg : 1;
  const lyric = lines.filter((l) => l.t <= time).pop()?.text || "";
  const youtube = d && failed && !isSaavnId(d.id);
  const date = d?.ts ? new Date(d.ts).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <main className={`dp-page dp-theme-${theme}`}>
      <div className="dp-bg" style={{ backgroundImage: `url(/bg/mobile/${bg}.jpg)` }} aria-hidden="true" />
      <a className="dp-home" href="/">⌂ Home</a>
      {playing && [8, 24, 45, 66, 84].map((left, i) => <span key={left} className="dp-note" style={{ left: `${left}%`, animationDelay: `${i * 2}s` }} aria-hidden="true">{i % 2 ? "♪" : "♫"}</span>)}
      {url && <audio ref={audioRef} src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setTotal(e.currentTarget.duration)}
        onError={() => { setUrl(null); setFailed(true); }} />}
      {!d ? (
        <article className="dp-card"><p>{loaded ? "Ye link adhoora ya purana hai. Bhejne wale se dobara bhejne ko kaho." : "Chitthi aa rahi hai…"}</p></article>
      ) : !open ? (
        <article className="dp-card">
          <p className="dp-brand">Raunaknama farmaish</p>
          <h1>{d.to ? `${d.to}, tumhare naam ek chitthi` : "Tumhare naam ek chitthi"}</h1>
          <button type="button" className="dp-seal" onClick={openLetter} aria-label="Chitthi kholo">R</button>
          <p>Mohar par tap karke kholo</p>
          {d.from && <p className="dp-from">{d.from} ki taraf se</p>}
        </article>
      ) : (
        <article className="dp-card">
          <p className="dp-brand">Raunaknama farmaish</p>
          {date && <p className="dp-date">{date}</p>}
          <div className="dp-deck">
            <div className={`dp-disc ${playing ? "is-playing" : ""}`}>
              {/^https:\/\//.test(d.c) && <img src={d.c} alt="" referrerPolicy="no-referrer" />}
            </div>
            <span className={`dp-arm ${playing ? "is-down" : ""}`} aria-hidden="true" />
          </div>
          <h1>{d.to ? `${d.to}, ye gaana tumhare liye` : "Ye gaana tumhare liye"}</h1>
          {d.msg && <blockquote>{d.msg}</blockquote>}
          {d.from && <p className="dp-from">{d.from} ki taraf se</p>}
          <p className="dp-song">
            <strong>{d.t}</strong><span>{d.a}</span>
            <small>{[d.al, durationLabel(total || d.du), isSaavnId(d.id) ? "JioSaavn" : "YouTube"].filter(Boolean).join("  |  ")}</small>
          </p>
          {youtube ? (
            <iframe title={d.t} src={`https://www.youtube.com/embed/${encodeURIComponent(d.id)}`} allow="autoplay; encrypted-media" />
          ) : failed ? (
            <p role="alert">Gaana abhi load nahi hua. Page refresh karke dekho.</p>
          ) : (
            <>
              {lines.length > 0 && <p className="dp-lyric" dir="auto">{lyric || "♪"}</p>}
              <div className="dp-seek">
                <span>{durationLabel(time) || "0:00"}</span>
                <input type="range" min="0" max={total || 1} step="1" value={time} disabled={!url} onChange={(e) => seek(Number(e.target.value))} aria-label="Song position" />
                <span>{durationLabel(total) || "0:00"}</span>
              </div>
              <div className="dp-controls">
                <button type="button" disabled={!url} onClick={() => seek(time - 10)} aria-label="10 seconds back">-10</button>
                <button type="button" className="dp-play" disabled={!url} onClick={toggle} aria-label={playing ? "Pause" : "Play"}>{!url ? "…" : playing ? "❚❚" : "▶"}</button>
                <button type="button" disabled={!url} onClick={() => seek(time + 10)} aria-label="10 seconds forward">+10</button>
              </div>
            </>
          )}
        </article>
      )}
    </main>
  );
}
