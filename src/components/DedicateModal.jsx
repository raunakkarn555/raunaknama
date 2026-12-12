import React, { useState } from "react";
import "./Dedication.css";
import { createDedicationLink } from "../lib/dedication";
import { artistLabel } from "../lib/songInfo";

export default function DedicateModal({ track, onClose, onToast }) {
  const [to, setTo] = useState("");
  const [from, setFrom] = useState("");
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");
  const [theme, setTheme] = useState("kagaz");
  const [photo, setPhoto] = useState(1);

  const [busy, setBusy] = useState(false);

  const share = async () => {
    setBusy(true);
    const url = await createDedicationLink({
      id: track.id, t: track.title, a: artistLabel(track),
      c: (track.albumCover || track.thumbnailUrl || "").replace("150x150", "500x500"),
      to: to.trim(), from: from.trim(), msg: msg.trim(),
      al: track.album || "", du: Number(track.duration) || 0, th: theme, bg: photo, ts: Date.now(),
    });
    setBusy(false);
    setLink(url);
    if (navigator.share && window.matchMedia?.("(pointer: coarse)").matches) {
      try { await navigator.share({ title: "A song for you", text: `${to.trim()}, tumhare liye ek gaana 🎶`, url }); return; }
      catch (e) { if (e?.name === "AbortError") return; /* share sheet refused: copy instead */ }
    }
    try { await navigator.clipboard.writeText(url); onToast?.("Dedication link copy ho gaya", "success", 2500); }
    catch { onToast?.("Neeche se link copy kar lo", "warning", 3000); }
  };

  return (
    <div className="dd-overlay" onMouseDown={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="dd-modal" role="dialog" aria-modal="true" aria-label="Dedicate this song" onMouseDown={(e) => e.stopPropagation()}>
        <h3>Dedicate this song</h3>
        <p className="dd-sub">{track.title}</p>
        <label>Kiske liye<input value={to} maxLength={40} onChange={(e) => { setTo(e.target.value); setLink(""); }} placeholder="Unka naam" /></label>
        <label>Tumhara naam<input value={from} maxLength={40} onChange={(e) => { setFrom(e.target.value); setLink(""); }} placeholder="Tumhara naam" /></label>
        <label>Message<textarea value={msg} maxLength={240} rows={4} onChange={(e) => { setMsg(e.target.value); setLink(""); }} placeholder="Dil ki baat likho…" /></label>
        <div className="dd-themes">
          {[["kagaz", "Purani chitthi"], ["raat", "Chandni raat"], ["gulab", "Gulab"]].map(([id, name]) => (
            <button key={id} type="button" className={`dd-theme dp-theme-${id} ${theme === id ? "is-on" : ""}`} onClick={() => { setTheme(id); setLink(""); }}>{name}</button>
          ))}
        </div>
        <div className="dd-photos">
          {Array.from({ length: 44 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" className={photo === n ? "is-on" : ""} onClick={() => { setPhoto(n); setLink(""); }} aria-label={`Background ${n}`}>
              <img src={`/bg/mobile/${n}.jpg`} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <button type="button" className="dd-primary" disabled={!to.trim() || busy} onClick={share}>{busy ? "Link ban raha hai…" : "Share dedication"}</button>
        {link && <input readOnly value={link} aria-label="Dedication link" onFocus={(e) => e.target.select()} />}
        <button type="button" className="dd-ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
