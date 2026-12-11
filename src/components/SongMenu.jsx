import React, { useEffect, useState } from "react";
import "./SongMenu.css";
import ShareCard from "./ShareCard";
import DedicateModal from "./DedicateModal";
import { artistLabel, durationLabel, originalLink, sourceLabel } from "../lib/songInfo";

// Three-dot ("more") + small "i" (details) buttons and the card they open.
// Used by the player card, the full view, search results and the queue lists.

export const KebabIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" />
  </svg>
);
export const InfoIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><path d="M12 7.5h.01" />
  </svg>
);
const I = ({ children }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const QueueIco = () => <I><path d="M3 6h13" /><path d="M3 12h13" /><path d="M3 18h7" /><path d="M18 14v6" /><path d="M15 17h6" /></I>;
const NextIco = () => <I><path d="M5 4v16l10-8z" /><path d="M19 5v14" /></I>;
const SaveIco = () => <I><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" /><path d="M17 21v-8H7v8" /><path d="M7 3v5h8" /></I>;
const DownIco = () => <I><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></I>;
const LinkIco = () => <I><path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7" /></I>;
const CopyIco = () => <I><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></I>;

const copyText = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fallback below */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
};

export default function SongMenu({
  track, initialDetails = false, queueCount = 0, downloadState = null,
  onClose, onAddToQueue, onPlayNext, onAddToPlaylist, onDownload, onToast,
}) {
  const [details, setDetails] = useState(!!initialDetails);
  const [sharing, setSharing] = useState(false);
  const [dedicating, setDedicating] = useState(false);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!track) return null;
  if (dedicating) return <DedicateModal track={track} onClose={onClose} onToast={onToast} />;
  if (sharing) return <ShareCard track={track} onClose={onClose} onToast={onToast} />;

  const link = originalLink(track);
  const artist = artistLabel(track);
  const dur = durationLabel(track.duration);
  const cover = track.albumCover || track.thumbnailUrl || null;
  const downloading = downloadState && downloadState !== "idle";
  const rows = [
    ["Title", track.title],
    ["Artist", artist],
    ["Album", track.album],
    ["Duration", dur],
    ["Source", sourceLabel(track)],
    ["Media ID", track.id, true],
    ["Original link", link, true],
  ].filter((r) => r[1]);

  const copy = async (v, label) => onToast?.(`${label} ${(await copyText(v)) ? "copied" : "could not be copied"}`, "success", 2200);
  const act = (fn, close = true) => () => { fn?.(track); if (close) onClose?.(); };

  return (
    <div className="sm-overlay" onMouseDown={onClose} role="presentation">
      <div className="sm-card" role="dialog" aria-modal="true" aria-label={`Options for ${track.title}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="sm-head">
          <span className="sm-cover">{cover ? <img src={cover} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}</span>
          <span className="sm-head-text">
            <span className="sm-title line-clamp-2">{track.title}</span>
            <span className="sm-sub">{[artist, dur].filter(Boolean).join(" · ")}</span>
          </span>
          <button type="button" className={`sm-icon-btn ${details ? "is-on" : ""}`} onClick={() => setDetails((v) => !v)} aria-pressed={details} aria-label="Song details" title="Song details"><InfoIcon /></button>
          <button type="button" className="sm-icon-btn" onClick={onClose} aria-label="Close" title="Close">✕</button>
        </div>

        {details && (
          <dl className="sm-details">
            {rows.map(([k, v, canCopy]) => (
              <div className="sm-row" key={k}>
                <dt>{k}</dt>
                <dd className={canCopy ? "sm-mono" : ""}>
                  {k === "Original link" ? <a href={v} target="_blank" rel="noopener noreferrer">{v}</a> : v}
                </dd>
                {canCopy && <button type="button" className="sm-copy" onClick={() => copy(v, k)} aria-label={`Copy ${k}`}><CopyIco /></button>}
              </div>
            ))}
          </dl>
        )}

        <div className="sm-actions">
          <button type="button" className="sm-act" onClick={act(onAddToQueue)}><QueueIco /> <span>Add to queue{queueCount ? <em> · {queueCount} waiting</em> : null}</span></button>
          <button type="button" className="sm-act" onClick={act(onPlayNext)}><NextIco /> <span>Play next</span></button>
          {onAddToPlaylist && <button type="button" className="sm-act" onClick={act(onAddToPlaylist)}><SaveIco /> <span>Save to playlist</span></button>}
          <button type="button" className="sm-act" disabled={downloading} onClick={act(onDownload, false)}>
            <DownIco /> <span>{downloading ? (typeof downloadState === "number" ? `Downloading… ${Math.round(downloadState * 100)}%` : "Preparing download…") : "Download song"}</span>
          </button>
          <button type="button" className="sm-act" onClick={() => setSharing(true)}><DownIco /> <span>Share card (image / video)</span></button>
          <button type="button" className="sm-act" onClick={() => setDedicating(true)}><LinkIco /> <span>Dedicate this song</span></button>
          <a className="sm-act" href={link} target="_blank" rel="noopener noreferrer" onClick={onClose}><LinkIco /> <span>Open original song</span></a>
          <button type="button" className="sm-act" onClick={() => copy(link, "Link")}><CopyIco /> <span>Copy song link</span></button>
        </div>
      </div>
    </div>
  );
}
