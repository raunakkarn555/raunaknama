import React, { useEffect, useRef, useState } from "react";
import "./ShareCard.css";
import { fetchStream } from "../streamClient";
import { trackCache } from "../lib/trackCache";
import { artistLabel, durationLabel, sourceLabel } from "../lib/songInfo";

const API = import.meta.env.VITE_API_BASE_URL || "";
const W = 720, H = 1280;
const proxied = (u) => `${API}/api/media-proxy?u=${encodeURIComponent(u)}`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const PHOTOS = Array.from({ length: 44 }, (_, i) => `/bg/mobile/${i + 1}.jpg`);
const SERIF = "Georgia, 'Noto Serif Devanagari', serif";
// "1:05" or "65" -> seconds
const toSeconds = (v) => {
  const m = /^\s*(?:(\d+):)?(\d+)\s*$/.exec(v);
  return m ? Number(m[1] || 0) * 60 + Number(m[2]) : null;
};

export function parseLrc(raw) {
  const out = [];
  String(raw || "").split("\n").forEach((line) => {
    const text = line.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of line.matchAll(/\[(\d{1,2}):(\d{2}(?:[.:]\d{1,3})?)\]/g)) out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(":", ".")), text });
  });
  return out.sort((a, b) => a.t - b.t);
}

const loadImage = (src) => new Promise((res) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => res(img);
  img.onerror = () => res(null);
  img.src = src;
});

function wrap(ctx, text, maxW) {
  const lines = [""];
  String(text).split(/\s+/).forEach((w) => {
    const next = `${lines[lines.length - 1]} ${w}`.trim();
    if (ctx.measureText(next).width > maxW && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = next;
  });
  return lines;
}

// Largest font (between max and min) at which every paragraph fits in maxLines.
function fit(ctx, text, { maxW, maxLines, max, min, font }) {
  let size = max, lines;
  for (;;) {
    ctx.font = font(size);
    lines = String(text).split("\n").filter((l) => l.trim()).flatMap((p) => wrap(ctx, p, maxW));
    if (lines.length <= maxLines || size <= min) break;
    size -= 2;
  }
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] += "…"; }
  return { lines, font: font(size), lh: Math.round(size * 1.35) };
}

function coverFit(ctx, img, x, y, w, h, zoom = 1) {
  const k = Math.max(w / img.width, h / img.height) * zoom;
  const sw = w / k, sh = h / k;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

const rounded = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };

// Loudness in small slices after time t, so the bars move with the music.
function levels(audio, t, n) {
  if (!audio) return Array.from({ length: n }, (_, i) => 0.25 + 0.2 * Math.abs(Math.sin(t * 3 + i * 0.7)));
  const d = audio.getChannelData(0), rate = audio.sampleRate, step = Math.floor(rate * 0.006);
  return Array.from({ length: n }, (_, i) => {
    const from = Math.floor(t * rate) + i * step;
    let sum = 0;
    for (let j = from; j < from + step; j += 8) sum += Math.abs(d[j] || 0);
    return Math.min(1, (sum / (step / 8)) * 3);
  });
}

function draw(ctx, o) {
  const { cover, photo, place, track, video, time, now, lyric, lyricAge, hasLyrics, shayari, progress, logo, audio, playing } = o;
  ctx.globalAlpha = 1;
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#3a1418"); bg.addColorStop(1, "#150a0d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const zoom = video ? 1.04 + 0.04 * Math.sin(now / 4) : 1;
  if (photo && place === "back") {
    coverFit(ctx, photo, 0, 0, W, H, zoom);
    ctx.fillStyle = "rgba(112,66,20,.28)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(14,6,8,.58)"; ctx.fillRect(0, 0, W, H);
  }
  ctx.strokeStyle = "rgba(226,171,63,.45)"; ctx.lineWidth = 2;
  rounded(ctx, 24, 24, W - 48, H - 48, 28); ctx.stroke();

  // brand: spinning logo + name
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.font = `italic 700 46px ${SERIF}`;
  const bw = ctx.measureText("Raunaknama").width, bx = (W - bw - 86) / 2;
  if (logo) {
    ctx.save();
    ctx.translate(bx + 34, 92); ctx.rotate(video ? now * 1.6 : 0);
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(logo, -36, -36, 72, 72);
    ctx.restore();
  }
  ctx.fillStyle = "#e2ab3f"; ctx.fillText("Raunaknama", bx + 86, 94);
  ctx.textAlign = "center"; ctx.textBaseline = "top";

  const title = fit(ctx, track.title, { maxW: W - 120, maxLines: 2, max: 44, min: 32, font: (n) => `800 ${n}px system-ui` });
  const verse = shayari.trim() ? fit(ctx, shayari, { maxW: W - 140, maxLines: 6, max: 34, min: 22, font: (n) => `italic ${n}px ${SERIF}` }) : null;
  const titleH = title.lines.length * title.lh;
  const verseH = verse ? verse.lines.length * verse.lh + 30 : 0;
  const liveH = video ? 170 : 0;
  // the picture takes whatever height the text leaves free
  const S = Math.max(260, Math.min(560, H - 150 - 30 - titleH - 90 - verseH - liveH - 90));
  const X = (W - S) / 2;
  let y = 150 + Math.max(0, (H - 150 - 90 - (S + 30 + titleH + 90 + verseH + liveH)) / 2);

  const vintage = photo && place === "middle";
  if (video && !hasLyrics) {
    ctx.strokeStyle = "rgba(226,171,63,.55)"; ctx.lineWidth = 4;
    const grow = 6 + levels(audio, time, 1)[0] * 22;
    rounded(ctx, X - grow, y - grow, S + grow * 2, S + grow * 2, 36); ctx.stroke();
  }
  if (vintage) { ctx.fillStyle = "#f0e2c8"; rounded(ctx, X, y, S, S, 12); ctx.fill(); }
  const pad = vintage ? 18 : 0;
  ctx.save();
  rounded(ctx, X + pad, y + pad, S - pad * 2, S - pad * 2, vintage ? 4 : 32); ctx.clip();
  ctx.fillStyle = "#5a2228"; ctx.fillRect(X, y, S, S);
  const art = vintage ? photo : cover;
  if (art) coverFit(ctx, art, X + pad, y + pad, S - pad * 2, S - pad * 2, zoom);
  if (vintage) {
    ctx.fillStyle = "rgba(150,100,40,.24)"; ctx.fillRect(X, y, S, S);
    const v = ctx.createRadialGradient(W / 2, y + S / 2, S * 0.3, W / 2, y + S / 2, S * 0.72);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(30,12,4,.6)");
    ctx.fillStyle = v; ctx.fillRect(X, y, S, S);
  }
  ctx.restore();
  y += S + 30;

  const write = (block, color) => {
    ctx.font = block.font; ctx.fillStyle = color;
    block.lines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * block.lh, W - 100));
    y += block.lines.length * block.lh;
  };
  const one = (str, font, color, h) => {
    if (str) write(fit(ctx, str, { maxW: W - 120, maxLines: 1, max: font, min: font, font: (n) => `500 ${n}px system-ui` }), color);
    y += Math.max(0, h - (str ? Math.round(font * 1.35) : 0));
  };
  write(title, "#f4e8d8");
  one(artistLabel(track), 30, "#e0bfae", 46);
  one([track.album, durationLabel(track.duration), sourceLabel(track)].filter(Boolean).join("  |  "), 22, "#b99a8c", 44);
  if (verse) { y += 24; write(verse, "#fff0d0"); y += 6; }

  if (video) {
    if (hasLyrics && lyric) {
      const block = fit(ctx, lyric, { maxW: W - 120, maxLines: 3, max: 40, min: 28, font: (n) => `700 ${n}px system-ui` });
      const k = playing ? Math.min(1, lyricAge / 0.35) : 1;
      ctx.globalAlpha = k; y += 14 + (1 - k) * 18;
      write(block, "#ffd77a");
      ctx.globalAlpha = 1;
    } else if (!hasLyrics) {
      const mid = y + 85;
      ctx.fillStyle = "#e2ab3f";
      levels(audio, time, 32).forEach((v, i) => { const h = 8 + v * 110; ctx.fillRect(104 + i * 16.2, mid - h / 2, 9, h); });
    }
    // drifting music notes
    ctx.font = "36px system-ui"; ctx.fillStyle = "#e2ab3f";
    for (let i = 0; i < 8; i++) {
      const k = (now * 0.09 + i / 8) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.7;
      ctx.fillText(i % 2 ? "♪" : "♫", (i % 2 ? W - 70 : 70) + Math.sin(now + i) * 18, H - 120 - k * 900);
    }
    ctx.globalAlpha = 1;
  }
  if (progress != null) {
    ctx.fillStyle = "rgba(244,232,216,.2)"; ctx.fillRect(100, H - 70, W - 200, 8);
    ctx.fillStyle = "#e2ab3f"; ctx.fillRect(100, H - 70, (W - 200) * progress, 8);
  }
}

const save = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};

async function loadAudio(track) {
  let url = await trackCache.getUrl(track.id).catch(() => null);
  if (!url) {
    const data = await fetchStream(track.id);
    if (!data?.url || data.type === "hls" || data.limited) throw new Error("no full stream");
    url = data.url;
  }
  const res = await fetch(url).catch(() => fetch(proxied(url)));
  if (!res.ok) throw new Error("audio fetch failed");
  const bytes = await res.arrayBuffer();
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const decoder = new Ctx(2, 1, 44100);
  return new Promise((ok, bad) => decoder.decodeAudioData(bytes, ok, bad));
}

function TimeInput({ label, value, disabled, onCommit }) {
  const [text, setText] = useState(clock(value));
  useEffect(() => setText(clock(value)), [value]);
  const commit = () => {
    const n = toSeconds(text);
    if (n == null) setText(clock(value)); else { onCommit(n); setText(clock(value)); }
  };
  return (
    <label className="sc-time">{label}
      <input value={text} disabled={disabled} inputMode="text" placeholder="m:ss" onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </label>
  );
}

export default function ShareCard({ track, onClose, onToast }) {
  const [mode, setMode] = useState("image");
  const [cover, setCover] = useState(null);
  const [logo, setLogo] = useState(null);
  const [photoSrc, setPhotoSrc] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [place, setPlace] = useState("middle");
  const [shayari, setShayari] = useState("");
  const [lines, setLines] = useState([]);
  const [audio, setAudio] = useState(null);
  const [audioError, setAudioError] = useState(false);
  const [range, setRange] = useState([0, 15]);
  const [busy, setBusy] = useState(null); // "preview" | "record"
  const canvasRef = useRef(null);
  const stopRef = useRef(null);
  const playRef = useRef(null); // current song time while preview / record runs
  const paintRef = useRef(null);

  const canVideo = typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
  const total = audio ? audio.duration : 15;
  const start = Math.max(0, Math.min(range[0], total - 1));
  const end = Math.min(total, Math.max(range[1], start + 1));
  const clip = end - start;

  paintRef.current = () => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const playing = playRef.current != null;
    const time = playing ? playRef.current : start;
    let line = null;
    for (const l of lines) { if (l.t > time) break; line = l; }
    draw(ctx, {
      cover, photo, place, track, logo, audio, shayari, time, playing,
      video: mode === "video", now: performance.now() / 1000,
      lyric: line?.text || "", lyricAge: line ? time - line.t : 0, hasLyrics: lines.length > 0,
      progress: playing ? Math.min(1, (time - start) / clip) : null,
    });
  };

  // One drawing loop keeps the preview (and the recording) moving.
  useEffect(() => {
    let raf = 0;
    const loop = () => { paintRef.current(); raf = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => { loadImage("/icon-192.png").then(setLogo); }, []);
  useEffect(() => {
    let live = true;
    if (!photoSrc) setPhoto(null); else loadImage(photoSrc).then((img) => live && setPhoto(img));
    return () => { live = false; };
  }, [photoSrc]);

  useEffect(() => {
    let live = true;
    let src = track.albumCover || track.thumbnailUrl;
    if (src) {
      src = src.replace("150x150", "500x500");
      loadImage(proxied(src)).then((img) => img || loadImage(src)).then((img) => live && setCover(img));
    }
    const q = new URLSearchParams({ track: track.title, id: track.id });
    if (artistLabel(track)) q.set("artist", track.channel || artistLabel(track));
    if (Number(track.duration)) q.set("duration", String(Math.round(track.duration)));
    fetch(`${API}/api/lyrics?${q}`).then((r) => r.json()).then((d) => live && setLines(parseLrc(d?.synced))).catch(() => {});
    return () => { live = false; stopRef.current?.(); };
  }, [track]);

  // Audio is only fetched once the listener picks Video.
  useEffect(() => {
    if (mode !== "video" || audio) return undefined;
    let live = true;
    setAudioError(false);
    loadAudio(track).then((b) => live && setAudio(b)).catch(() => live && setAudioError(true));
    return () => { live = false; };
  }, [mode, track, audio]);

  const run = (record) => {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    const node = ac.createBufferSource();
    node.buffer = audio;
    let rec = null, raf = 0, cancelled = false;
    const chunks = [];
    playRef.current = start;
    paintRef.current();
    if (record) {
      const out = ac.createMediaStreamDestination();
      node.connect(out);
      const stream = canvasRef.current.captureStream(30);
      out.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 4000000 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        if (cancelled) return;
        const mime = rec.mimeType || type || "video/webm";
        save(new Blob(chunks, { type: mime }), `${track.title.replace(/[\\/:*?"<>|]+/g, " ")}.${mime.includes("mp4") ? "mp4" : "webm"}`);
        onToast?.("Video download ho gaya", "success", 2500);
      };
    } else node.connect(ac.destination);

    const finish = (cancel) => {
      if (!stopRef.current) return;
      stopRef.current = null;
      playRef.current = null;
      cancelled = cancel;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onHide);
      if (rec && rec.state !== "inactive") rec.stop();
      try { node.stop(); } catch { /* already stopped */ }
      ac.close();
      setBusy(null);
    };
    const onHide = () => { if (document.hidden) { finish(true); onToast?.("Screen band hui, video dobara banao", "warning", 3500); } };
    document.addEventListener("visibilitychange", onHide);
    stopRef.current = () => finish(true);
    setBusy(record ? "record" : "preview");
    rec?.start();
    const t0 = ac.currentTime;
    node.start(0, start, clip);
    const tick = () => {
      const gone = ac.currentTime - t0;
      playRef.current = start + Math.min(gone, clip);
      if (gone >= clip) finish(false); else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const seek = (s) => {
    if (!audio) return;
    const from = Math.max(0, Math.min(total - clip, s));
    setRange([from, from + clip]);
  };
  const drag = (e) => {
    if (!audio || busy || (e.type === "pointermove" && !e.buttons)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * audio.duration - clip / 2);
  };
  const bars = React.useMemo(() => {
    if (!audio) return [];
    const d = audio.getChannelData(0), step = Math.floor(d.length / 70);
    const peaks = Array.from({ length: 70 }, (_, i) => { let s = 0; for (let j = i * step; j < (i + 1) * step; j += 50) s += Math.abs(d[j]); return s; });
    const max = Math.max(...peaks) || 1;
    return peaks.map((p) => 15 + (p / max) * 85);
  }, [audio]);

  return (
    <div className="sc-overlay" onMouseDown={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="sc-card" role="dialog" aria-modal="true" aria-label="Share card" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sc-row">
          <strong>Share card</strong>
          <button type="button" className="sc-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="sc-canvas" />
        <div className="sc-photos">
          <button type="button" className={`sc-thumb ${!photoSrc ? "is-on" : ""}`} onClick={() => setPhotoSrc(null)}>Default</button>
          {PHOTOS.map((src, i) => (
            <button key={src} type="button" className={`sc-thumb ${photoSrc === src ? "is-on" : ""}`} onClick={() => setPhotoSrc(src)} aria-label={`Photo ${i + 1}`}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        {photoSrc && (
          <div className="sc-row">
            {[["middle", "Photo beech me"], ["back", "Photo peeche"]].map(([id, label]) => (
              <button key={id} type="button" className={`sc-btn sc-grow ${place === id ? "is-on" : ""}`} onClick={() => setPlace(id)}>{label}</button>
            ))}
          </div>
        )}
        <textarea className="sc-verse" rows={4} maxLength={180} value={shayari} disabled={busy === "record"} aria-label="Shayari"
          placeholder="Apni shayari ya line likho (max 4 line, zaroori nahi)"
          onChange={(e) => setShayari(e.target.value.split("\n").slice(0, 4).join("\n"))} />
        <div className="sc-row">
          {["image", "video"].map((m) => (
            <button key={m} type="button" className={`sc-btn sc-grow ${mode === m ? "is-on" : ""}`} disabled={!!busy || (m === "video" && !canVideo)} onClick={() => setMode(m)}>
              {m === "image" ? "Image" : "Video"}
            </button>
          ))}
        </div>

        {mode === "video" && (audio ? (
          <>
            <div className="sc-wave" role="slider" tabIndex={0} aria-label="Clip start" aria-valuemin={0} aria-valuemax={Math.round(audio.duration)} aria-valuenow={Math.round(start)} aria-valuetext={clock(start)}
              onPointerDown={drag} onPointerMove={drag}
              onKeyDown={(e) => { if (e.key === "ArrowLeft") seek(start - 1); if (e.key === "ArrowRight") seek(start + 1); }}>
              {bars.map((h, i) => {
                const t = (i / bars.length) * audio.duration;
                return <i key={i} style={{ height: `${h}%` }} className={t >= start && t <= end ? "in" : ""} />;
              })}
            </div>
            <div className="sc-row">
              <TimeInput label="Start" value={start} disabled={!!busy} onCommit={(n) => { const from = Math.max(0, Math.min(n, total - 1)); setRange([from, Math.min(total, from < end ? end : from + clip)]); }} />
              <TimeInput label="End" value={end} disabled={!!busy} onCommit={(n) => { const to = Math.max(1, Math.min(n, total)); setRange([to > start ? start : Math.max(0, to - clip), to]); }} />
              <span>{Math.round(clip)}s</span>
            </div>
            <div className="sc-row">
              {[15, 30, 60].map((n) => (
                <button key={n} type="button" className={`sc-btn sc-grow ${Math.round(clip) === n ? "is-on" : ""}`} disabled={!!busy} onClick={() => { const from = Math.max(0, Math.min(start, total - n)); setRange([from, from + n]); }}>{n}s</button>
              ))}
            </div>
            <p className="sc-note">{lines.length ? "Synced lyrics video me dikhenge." : "Synced lyrics nahi mile, to music animation chalega."} Preview se pehle player pause kar lo.</p>
            <div className="sc-row">
              <button type="button" className="sc-btn sc-grow" onClick={() => (busy ? stopRef.current?.() : run(false))}>{busy ? "Stop" : "Preview"}</button>
              <button type="button" className="sc-btn sc-grow is-on" disabled={!!busy} onClick={() => run(true)}>{busy === "record" ? "Ban raha hai…" : "Download video"}</button>
            </div>
          </>
        ) : (
          <p className="sc-note">{audioError ? "Is gaane ka audio nahi mil paya. JioSaavn source se gaana chuno, ya Image download karo." : "Audio load ho raha hai…"}</p>
        ))}

        {mode === "image" && (
          <button type="button" className="sc-btn is-on" onClick={() => canvasRef.current.toBlob((b) => b && save(b, `${track.title.replace(/[\\/:*?"<>|]+/g, " ")}.png`))}>Download image</button>
        )}
      </div>
    </div>
  );
}
